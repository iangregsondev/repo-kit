// Sets a GitHub repo's settings, or checks them with --check. See profile.md beside it.
import { spawnSync } from "node:child_process";
import { parseArgs } from "node:util";

/** Settings that are changed together, in one request to GitHub. */
type Group = { settings: Setting[]; method: "PATCH" | "PUT"; path: string; body?: Json };

type Setting = { name: string; now: string; wanted: string };

type Repo = { repo: string; groups: Group[]; skipped: string[]; notes: string[] };

const usage = "Usage: settings.ts [--check] [<owner>/<repo>]";

function main(): void {
  const { isCheck, name } = readArguments();
  const { repo, groups, skipped, notes } = readRepo(name ?? findRepo());

  console.log(`Settings of ${repo}:`);
  const isMatch = groups.every(({ settings }) => settings.every(isRight));
  if (isCheck) {
    report(groups, "differs", ({ name, now, wanted }) => `${name}: ${now}, should be ${wanted}`);
  } else {
    change(repo, groups);
  }

  for (const setting of skipped) {
    console.log(`skipped  ${setting}: only set on public repos`);
  }

  if (isMatch) {
    console.log(`Every ${skipped.length > 0 ? "other " : ""}setting matches in ${repo}.`);
  } else if (isCheck) {
    console.log(`Some settings differ in ${repo}. Nothing was changed.`);
    process.exitCode = 1;
  } else {
    console.log(`Changed the settings of ${repo}.`);
  }
  if (notes.length > 0) {
    console.log("\nNot changed, but worth a look:");
    for (const note of notes) {
      console.log(`- ${note}`);
    }
  }
}

function readArguments(): { isCheck: boolean; name: string | undefined } {
  try {
    const { values, positionals } = parseArgs({
      allowPositionals: true,
      options: { check: { type: "boolean", default: false } },
    });
    const [name, ...extra] = positionals;
    if (extra.length > 0) {
      throw new Error("You can only name one repo.");
    }
    // An empty name is probably a variable that isn't set, so it doesn't mean this folder's repo.
    if (name !== undefined && !/^[\w-]+\/(?!\.{1,2}$)[\w.-]+$/.test(name)) {
      throw new Error(`"${name}" isn't a repo's name, such as "owner/repo".`);
    }

    return { isCheck: values.check, name };
  } catch (error) {
    throw new Error(`${(error as Error).message}\n${usage}`);
  }
}

function change(repo: string, groups: Group[]): void {
  let isChanged = false;
  for (const group of groups) {
    const wrong = group.settings.filter((setting) => !isRight(setting));
    if (wrong.length > 0) {
      const { ok, error } = send(group);
      if (!ok) {
        // Without a clear refusal, such as if the connection dropped, only GitHub knows.
        const isRefused = /\(HTTP 4\d\d\)/.test(error);
        const outcome = isChanged
          ? "The changes listed above were made. Once this is fixed, run it again to do the rest."
          : "Nothing was changed.";
        throw new Error(
          [
            `Couldn't change these in ${repo}: ${error}`,
            ...wrong.map(({ name }) => `  ${name}`),
            isRefused
              ? outcome
              : "These may have been changed anyway. To see, run it with --check.",
          ].join("\n"),
        );
      }
      isChanged = true;
    }
    // Only now, so that a change that failed is never listed as made.
    report([group], "changed", ({ name, now, wanted }) => `${name}: ${now} -> ${wanted}`);
  }
}

/** Prints a line for each setting. `label` and `explain` are for the ones that aren't right. */
function report(groups: Group[], label: string, explain: (setting: Setting) => string): void {
  for (const setting of groups.flatMap(({ settings }) => settings)) {
    const isOk = isRight(setting);
    const text = isOk ? `${setting.name}: ${setting.now}` : explain(setting);
    console.log(`${(isOk ? "ok" : label).padEnd(9)}${text}`);
  }
}

function isRight({ now, wanted }: Setting): boolean {
  return now === wanted;
}

/** Reads every setting first, so that nothing is changed if one of them can't be read. */
function readRepo(name: string): Repo {
  const details = read(`repos/${name}`);
  // GitHub also finds a renamed repo by its old name, but only its new name is safe to change.
  const repo = String(details.full_name);
  if (pick(details, "permissions.admin") !== true) {
    throw new Error(`You need admin access to ${repo} to see its settings.`);
  }

  const setting = (name: string, source: Json, path: string, wanted: unknown): Setting => {
    const value = pick(source, path);
    if (value === undefined || value === null) {
      throw new Error(
        `GitHub didn't say what "${name}" is set to in ${repo}, so nothing was changed.`,
      );
    }

    return { name, now: describe(value), wanted: describe(wanted) };
  };

  const wanted: [name: string, field: string, value: boolean | string][] = [
    ["squash merging", "allow_squash_merge", true],
    ["merge commits", "allow_merge_commit", false],
    ["rebase merging", "allow_rebase_merge", false],
    ["auto-merge", "allow_auto_merge", false],
    ["squash commit title", "squash_merge_commit_title", "PR_TITLE"],
    ["squash commit description", "squash_merge_commit_message", "BLANK"],
    ["delete branches on merge", "delete_branch_on_merge", true],
    ["Projects", "has_projects", false],
    ["wiki", "has_wiki", false],
  ];
  const general: Group = {
    settings: wanted.map(([name, field, value]) => setting(name, details, field, value)),
    method: "PATCH",
    path: `repos/${repo}`,
    // All of them, because GitHub checks the merge settings against each other.
    body: Object.fromEntries(wanted.map(([, field, value]) => [field, value])),
  };

  const alertsPath = `repos/${repo}/vulnerability-alerts`;
  const alerts: Group = {
    settings: [
      { name: "Dependabot alerts", now: describe(readAlerts(alertsPath)), wanted: describe(true) },
    ],
    method: "PUT",
    path: alertsPath,
  };

  const workflowPath = `repos/${repo}/actions/permissions/workflow`;
  const workflow = read(workflowPath);
  const actions: Group = {
    settings: [
      setting("default permissions for Actions", workflow, "default_workflow_permissions", "read"),
    ],
    method: "PUT",
    path: workflowPath,
    body: {
      default_workflow_permissions: "read",
      // Sent back as it is, because GitHub doesn't say what happens if it's left out.
      can_approve_pull_request_reviews: workflow.can_approve_pull_request_reviews,
    },
  };

  const notes: string[] = [];
  if (workflow.can_approve_pull_request_reviews === true) {
    notes.push(
      "Actions can create and approve PRs. Only a workflow that opens PRs with GitHub's built-in token needs that.",
    );
  }
  if (read(`repos/${repo}/automated-security-fixes`).enabled === true) {
    notes.push(
      "Dependabot is set to open PRs with security fixes. If the repo uses Renovate, turn that off, or you get two PRs for each fix.",
    );
  }
  if (!details.description) {
    notes.push("The repo has no description.");
  }
  if ((details.topics as string[]).length === 0) {
    notes.push("The repo has no topics.");
  }

  const groups = [general, alerts, actions];
  // GitHub offers these on some organizations' private repos, but they can cost money there.
  if (details.private !== false) {
    const skipped = ["secret scanning", "push protection", "private vulnerability reporting"];

    return { repo, groups, skipped, notes };
  }

  const secrets = "security_and_analysis.secret_scanning";
  const scanning: Group = {
    settings: [
      setting("secret scanning", details, `${secrets}.status`, true),
      setting("push protection", details, `${secrets}_push_protection.status`, true),
    ],
    method: "PATCH",
    path: `repos/${repo}`,
    body: {
      security_and_analysis: {
        secret_scanning: { status: "enabled" },
        secret_scanning_push_protection: { status: "enabled" },
      },
    },
  };

  const reportingPath = `repos/${repo}/private-vulnerability-reporting`;
  const reporting: Group = {
    settings: [setting("private vulnerability reporting", read(reportingPath), "enabled", true)],
    method: "PUT",
    path: reportingPath,
  };

  return { repo, groups: [general, scanning, reporting, alerts, actions], skipped: [], notes };
}

/** GitHub uses true, "enabled" and their opposites for the same thing. */
function describe(value: unknown): string {
  if (value === true || value === "enabled") {
    return "on";
  }

  return value === false || value === "disabled" ? "off" : String(value);
}

type Json = Record<string, unknown>;

/** Gets a value from inside an object, such as "permissions.admin". */
function pick(source: unknown, path: string): unknown {
  let value = source;
  for (const key of path.split(".")) {
    value = (value as Json | null | undefined)?.[key];
  }

  return value;
}

function findRepo(): string {
  const origin = run("git", ["remote", "get-url", "origin"]);
  if (!origin.ok) {
    throw new Error(
      `This folder has no remote called "origin", so say which repo you mean.\n${usage}`,
    );
  }

  // Given the address, because in a clone of a fork gh may choose the original repo instead.
  const address = origin.output.trim();
  const { ok, output, error } = gh(["repo", "view", address, "--json", "nameWithOwner,url"]);
  if (!ok) {
    throw new Error(`Couldn't find ${address} on GitHub, so say which repo you mean: ${error}`);
  }

  const { nameWithOwner, url } = JSON.parse(output) as { nameWithOwner: string; url: string };
  const { host } = new URL(url);
  if (host !== "github.com") {
    throw new Error(`This only works with github.com, not ${host}.`);
  }

  return nameWithOwner;
}

function read(path: string): Json {
  const { ok, output, error } = gh(["api", path]);
  if (!ok) {
    throw new Error(`Couldn't read ${path} from GitHub: ${error}`);
  }

  return JSON.parse(output) as Json;
}

/** GitHub answers this with only a status: an empty answer for on, and an error for off. */
function readAlerts(path: string): boolean {
  const { ok, error } = gh(["api", path]);
  if (!ok && !error.includes("Vulnerability alerts are disabled")) {
    throw new Error(`Couldn't read ${path} from GitHub: ${error}`);
  }

  return ok;
}

function send({ method, path, body }: Group) {
  const args = ["api", path, "--method", method];

  return body === undefined ? gh(args) : gh([...args, "--input", "-"], JSON.stringify(body));
}

function gh(args: string[], input?: string) {
  return run("gh", args, input);
}

type Result = { ok: boolean; output: string; error: string };

function run(command: "gh" | "git", args: string[], input?: string): Result {
  // These make gh add colors to its JSON, which then can't be read.
  const env = { ...process.env, CLICOLOR_FORCE: undefined, GH_FORCE_TTY: undefined };
  const { status, stdout, stderr, error } = spawnSync(command, args, {
    env,
    input,
    encoding: "utf8",
  });
  if (error) {
    throw new Error(`Couldn't run ${command}: ${error.message}`);
  }

  return { ok: status === 0, output: stdout, error: stderr.trim() };
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  // Not 1, which means that --check found a difference.
  process.exitCode = 2;
}
