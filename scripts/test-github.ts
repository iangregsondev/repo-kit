import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";

import { afterEach } from "vite-plus/test";

const profiles = join(import.meta.dirname, "../profiles");

/** A check on a PR. GitHub doesn't name the app for the older kind of check. */
export type FakeCheck = { name: string; app?: number };

export type FakeRuleset = {
  id: number;
  name: string;
  target: string;
  source_type: string;
  source: string;
  enforcement: string;
  /** GitHub leaves out ref_name if nobody chose any branches or tags. */
  conditions: { ref_name?: { include: string[]; exclude: string[] } };
  rules: { type: string; parameters?: Record<string, unknown> }[];
  bypass_actors: { actor_type: string; actor_id: number | null }[];
};

/** What the fake GitHub knows about its one repo. */
export type FakeRepo = {
  /** What `repos/<owner>/<repo>` returns. */
  repo: Record<string, unknown>;
  workflow: { default_workflow_permissions: string; can_approve_pull_request_reviews: boolean };
  alerts: boolean;
  securityUpdates: boolean;
  reporting: boolean;
  /** Whether GitHub offers rulesets here. */
  hasRulesets: boolean;
  rulesets: FakeRuleset[];
  /** GitHub's older branch protection on main, or whether main doesn't exist yet. */
  mainBranch: "protected" | "unprotected" | "missing";
  /** The PRs into main, newest first. */
  pulls: { number: number; checks: FakeCheck[] }[];
  /** Changes to refuse, such as "PATCH repos/owner/example". */
  refused: string[];
  /** Changes that GitHub makes, but whose answer never arrives. */
  dropped: string[];
  /** The remotes of the folder the script runs in. */
  remotes: Record<string, string>;
  /** Extra environment variables for the script. */
  env: Record<string, string>;
  /** Every change that was asked for, such as "PATCH repos/owner/example". */
  changes: string[];
};

/** A public repo with every setting as the profile wants it, and nothing to note. */
export function makeMatchingRepo(): FakeRepo {
  return {
    repo: {
      full_name: "owner/example",
      default_branch: "main",
      private: false,
      description: "An example.",
      topics: ["example"],
      permissions: { admin: true },
      allow_squash_merge: true,
      allow_merge_commit: false,
      allow_rebase_merge: false,
      allow_auto_merge: false,
      squash_merge_commit_title: "PR_TITLE",
      squash_merge_commit_message: "BLANK",
      delete_branch_on_merge: true,
      has_projects: false,
      has_wiki: false,
      security_and_analysis: {
        secret_scanning: { status: "enabled" },
        secret_scanning_push_protection: { status: "enabled" },
      },
    },
    workflow: { default_workflow_permissions: "read", can_approve_pull_request_reviews: false },
    alerts: true,
    securityUpdates: false,
    reporting: true,
    hasRulesets: true,
    rulesets: [],
    mainBranch: "unprotected",
    pulls: [],
    refused: [],
    dropped: [],
    remotes: { origin: "git@github.com:owner/example.git" },
    env: {},
    changes: [],
  };
}

/** A public repo with no setting as the profile wants it, apart from squash merging. */
export function makeDifferentRepo(): FakeRepo {
  const matching = makeMatchingRepo();

  return {
    ...matching,
    repo: {
      ...matching.repo,
      allow_merge_commit: true,
      allow_rebase_merge: true,
      allow_auto_merge: true,
      squash_merge_commit_title: "COMMIT_OR_PR_TITLE",
      squash_merge_commit_message: "COMMIT_MESSAGES",
      delete_branch_on_merge: false,
      has_projects: true,
      has_wiki: true,
      security_and_analysis: {
        secret_scanning: { status: "disabled" },
        secret_scanning_push_protection: { status: "disabled" },
      },
    },
    workflow: { default_workflow_permissions: "write", can_approve_pull_request_reviews: false },
    alerts: false,
    reporting: false,
  };
}

/** Makes a repo private. GitHub then leaves out the settings that it doesn't offer there. */
export function makePrivate(fake: FakeRepo): FakeRepo {
  const { security_and_analysis: _, ...repo } = fake.repo;

  return { ...fake, repo: { ...repo, private: true } };
}

// Stands in for `gh`, and keeps the repo in a file beside it. It answers like GitHub does, with
// the same errors, and fails on anything the script isn't expected to ask for.
const fakeGh = `#!${process.execPath}
const { readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const file = join(__dirname, "repo.json");
const fake = JSON.parse(readFileSync(file, "utf8"));
const args = process.argv.slice(2);

// Like gh, adds colours to JSON when something asks for them.
function print(value) {
  const isColored = process.env.CLICOLOR_FORCE || process.env.GH_FORCE_TTY;
  console.log(isColored ? "\\u001b[1;37m" + JSON.stringify(value) : JSON.stringify(value));
}

function fail(message, status) {
  print({ message, status: String(status) });
  console.error("gh: " + message + " (HTTP " + status + ")");
  process.exit(1);
}

if (args[0] === "repo" && args[1] === "view") {
  // Without a repo's address, gh prefers a remote called upstream.
  const isNamed = !args[2].startsWith("--");
  const address = isNamed ? args[2] : (fake.remotes.upstream ?? fake.remotes.origin);
  const [, host, nameWithOwner] = address.match(/([\\w.-]+)[:\\/]([\\w-]+\\/[\\w-]+)(?:\\.git)?$/);
  print({ nameWithOwner, url: "https://" + host + "/" + nameWithOwner });
  process.exit();
}
if (args[0] !== "api") {
  throw new Error("Unexpected: gh " + args.join(" "));
}

// Like gh, uses another server if GH_HOST says so and the command doesn't.
const host = args.includes("--hostname")
  ? args[args.indexOf("--hostname") + 1]
  : (process.env.GH_HOST ?? "github.com");
if (host !== "github.com") {
  console.error("error connecting to " + host);
  process.exit(1);
}

// Gives one page of the checks on a PR's last commit, 100 at most.
function listCommits(checks, after = 0) {
  const nodes = checks.slice(after, after + 100).map(({ name, app }) =>
    app === undefined
      ? { __typename: "StatusContext", context: name }
      : { __typename: "CheckRun", name, checkSuite: { app: { databaseId: app } } },
  );
  const pageInfo = { hasNextPage: after + 100 < checks.length, endCursor: String(after + 100) };
  // A commit without any checks has no list at all.
  const statusCheckRollup = checks.length > 0 ? { contexts: { nodes, pageInfo } } : null;
  return { nodes: [{ commit: { statusCheckRollup } }] };
}

if (args[1] === "graphql") {
  const query = args.find((arg) => arg.startsWith("query="));
  const field = (name) => args.find((arg) => arg.startsWith(name + "="))?.slice(name.length + 1);
  if (field("number") !== undefined) {
    const pull = fake.pulls.find(({ number }) => number === Number(field("number")));
    const commits = listCommits(pull.checks, Number(field("after")));
    print({ data: { repository: { pullRequest: { commits } } } });
    process.exit();
  }
  const count = Number(query.match(/pullRequests\\(first: (\\d+)/)[1]);
  const nodes = fake.pulls
    .slice(0, count)
    .map(({ number, checks }) => ({ number, commits: listCommits(checks) }));
  print({ data: { repository: { pullRequests: { nodes } } } });
  process.exit();
}

const [path, search] = args[1].split("?");
const page = Number(new URLSearchParams(search).get("page") ?? 1);
const paginate = (items) => items.slice((page - 1) * 100, page * 100);
const method = args.includes("--method") ? args[args.indexOf("--method") + 1] : "GET";
const body = args.includes("--input") ? JSON.parse(readFileSync(0, "utf8")) : {};
const base = "repos/" + fake.repo.full_name;
if (method !== "GET") {
  fake.changes.push(method + " " + path);
  writeFileSync(file, JSON.stringify(fake));
}
if (fake.refused.includes(method + " " + path)) {
  fail("Forbidden", 403);
}

const upgrade = "Upgrade to GitHub Pro or make this repository public to enable this feature.";
if (!fake.hasRulesets && /\\/(rulesets|rules|branches)\\b/.test(path)) {
  fail(upgrade, 403);
}

// Like GitHub, adds what a request leaves out.
function complete(ruleset) {
  const rules = ruleset.rules.map((rule) =>
    rule.type === "pull_request"
      ? {
          ...rule,
          parameters: {
            required_reviewers: [],
            require_extra_approval_for_unattributed_changes: true,
            ...rule.parameters,
          },
        }
      : rule,
  );
  return { source_type: "Repository", source: fake.repo.full_name, ...ruleset, rules };
}

let answer;
const rulesetId = Number(path.match(/\\/rulesets\\/(\\d+)$/)?.[1]);
const ruleset = fake.rulesets.find(({ id }) => id === rulesetId);
if (ruleset !== undefined) {
  if (method === "PUT") {
    Object.assign(ruleset, complete(body));
    writeFileSync(file, JSON.stringify(fake));
  }
  if (!fake.dropped.includes(method + " " + path)) {
    print(ruleset);
    process.exit();
  }
}
switch (method + " " + path) {
  case "GET " + base:
    answer = fake.repo;
    break;
  case "PATCH " + base: {
    const { security_and_analysis: security, ...rest } = body;
    Object.assign(fake.repo, rest);
    if (security !== undefined) {
      Object.assign(fake.repo.security_and_analysis, security);
    }
    answer = fake.repo;
    break;
  }
  case "GET " + base + "/actions/permissions/workflow":
    answer = fake.workflow;
    break;
  case "PUT " + base + "/actions/permissions/workflow":
    // GitHub's docs don't say what happens to a setting that's left out, so this loses it.
    fake.workflow = body;
    break;
  case "GET " + base + "/vulnerability-alerts":
    if (!fake.alerts) {
      fail("Vulnerability alerts are disabled.", 404);
    }
    break;
  case "PUT " + base + "/vulnerability-alerts":
    fake.alerts = true;
    break;
  case "GET " + base + "/automated-security-fixes":
    answer = { enabled: fake.securityUpdates, paused: false };
    break;
  case "GET " + base + "/private-vulnerability-reporting":
    if (fake.repo.private) {
      fail("Not Found", 404);
    }
    answer = { enabled: fake.reporting };
    break;
  case "PUT " + base + "/private-vulnerability-reporting":
    fake.reporting = true;
    break;
  case "GET " + base + "/rulesets":
    // The list leaves out what each ruleset does.
    answer = paginate(
      fake.rulesets.map(({ conditions, rules, bypass_actors, ...rest }) => rest),
    );
    break;
  case "POST " + base + "/rulesets":
    if (fake.rulesets.some(({ name }) => name === body.name)) {
      fail("Validation Failed", 422);
    }
    answer = { id: fake.rulesets.length + 1, ...complete(body) };
    fake.rulesets.push(answer);
    break;
  case "GET " + base + "/rules/branches/main":
    answer = paginate(fake.rulesets
      .filter(({ target, enforcement }) => target === "branch" && enforcement === "active")
      .filter(({ conditions }) =>
        (conditions.ref_name?.include ?? []).some((ref) => ["~DEFAULT_BRANCH", "refs/heads/main"].includes(ref)),
      )
      .flatMap(({ id, rules }) => rules.map((rule) => ({ ...rule, ruleset_id: id }))));
    break;
  case "GET " + base + "/branches/main/protection":
    if (fake.mainBranch !== "protected") {
      fail(fake.mainBranch === "missing" ? "Branch not found" : "Branch not protected", 404);
    }
    answer = {};
    break;
  case "GET " + base + "/rulesets/" + rulesetId:
  case "PUT " + base + "/rulesets/" + rulesetId:
    if (ruleset === undefined) {
      fail("Not Found", 404);
    }
    break;
  default:
    fail("Not Found", 404);
}
writeFileSync(file, JSON.stringify(fake));
if (fake.dropped.includes(method + " " + path)) {
  console.error("error connecting to api.github.com");
  process.exit(1);
}
if (answer !== undefined) {
  print(answer);
}
`;

const folders: string[] = [];

afterEach(() => {
  for (const folder of folders.splice(0)) {
    rmSync(folder, { recursive: true, force: true });
  }
});

export function runSettings(fake: FakeRepo, ...args: string[]) {
  return runScript("github-settings/settings.ts", fake, args);
}

export function runRuleset(fake: FakeRepo, ...args: string[]) {
  return runScript("protect-main/ruleset.ts", fake, args);
}

/** Runs the real script against a fake GitHub. `after` is the repo as the script left it. */
function runScript(script: string, fake: FakeRepo, args: string[]) {
  const folder = mkdtempSync(join(tmpdir(), "repo-kit-test-"));
  folders.push(folder);
  const file = join(folder, "repo.json");
  writeFileSync(join(folder, "gh"), fakeGh, { mode: 0o755 });
  writeFileSync(file, JSON.stringify(fake));

  const env = { PATH: [folder, process.env.PATH].join(delimiter), ...fake.env };
  execFileSync("git", ["init", "--quiet", folder], { env });
  for (const [name, address] of Object.entries(fake.remotes)) {
    execFileSync("git", ["-C", folder, "remote", "add", name, address], { env });
  }
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    [join(profiles, script), ...args],
    {
      cwd: folder,
      env,
      encoding: "utf8",
    },
  );
  const after = JSON.parse(readFileSync(file, "utf8")) as FakeRepo;

  return { status, stdout, stderr, after };
}
