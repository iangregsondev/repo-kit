// Sets the rulesets that protect a repo's main branch and release tags, or checks them with
// --check. See profile.md beside it.
import { parseArgs } from "node:util";

import {
  api,
  explainFailure,
  findRepo,
  type Json,
  read,
  readAll,
  readAsAdmin,
  readRepoName,
  runMain,
  send,
} from "../../scripts/github.ts";

/** What this script asks GitHub for, and what GitHub answers. */
type Ruleset = {
  name: string;
  target: "branch" | "tag";
  enforcement: string;
  bypass_actors: { actor_type: string; actor_id?: number | null }[];
  /** GitHub leaves out ref_name if nobody chose any branches or tags. */
  conditions?: { ref_name?: { include: string[]; exclude: string[] } };
  rules: { type: string; parameters?: Json }[];
};

/** A ruleset in GitHub's list, which leaves out what it does. */
type Listed = {
  id: number;
  name: string;
  target: string;
  enforcement: string;
  source_type: string;
  source: string;
};

/** A required check. Without an app, any app can report it. */
type Check = { context: string; integration_id?: number | null };

type Pull = { number: number; checks: Check[] };

type Line = { name: string; now: string; wanted: string };

/** A ruleset to create, or to correct if it has an ID. */
type Plan = { wanted: Ruleset; id: number | undefined; lines: Line[] };

type Options = { isCheck: boolean; required: string[] | undefined; name: string | undefined };

const usage = 'Usage: ruleset.ts [--check] [--require "<check>"]... [--no-checks] [<owner>/<repo>]';

const mainName = "Protect main";
const tagsName = "Protect release tags";

/** How many PRs to look at, to see which checks a repo has. */
const pullCount = 10;

const strictest = "GitHub enforces both, and the strictest wins.";

function main(): void {
  const { isCheck, required, name } = readArguments();
  const { repo, details } = readAsAdmin(name ?? findRepo(usage));
  const branch = String(details.default_branch);

  // Reads everything first, so that nothing is changed if something can't be read.
  const listed = readList(repo);
  const hasOldProtection = readOldProtection(repo, branch);
  const canSquash = details.allow_squash_merge !== false;
  if (!canSquash && !isCheck) {
    throw new Error(
      `Squash merging is off in ${repo}, and this only allows squash merging, so no PR could be merged. Turn it on first. Nothing was changed.`,
    );
  }
  const pulls = readPulls(repo, branch);
  const own = (wantedName: string) =>
    listed.find(({ name, source_type }) => name === wantedName && source_type === "Repository")?.id;
  const mainNow = readRuleset(repo, own(mainName));
  const tagsNow = readRuleset(repo, own(tagsName));

  const checks = required ? findChecks(required, pulls) : mainNow && getChecks(mainNow);
  if (checks === undefined && !isCheck) {
    throw new Error(
      `Say which checks a PR must pass, with --require "<check>" for each one. If there are none, use --no-checks. Nothing was changed.\n${listChecks(pulls)}`,
    );
  }

  const plans: Plan[] = [
    { wanted: protectMain(checks ?? []), id: own(mainName), now: mainNow },
    { wanted: protectTags(), id: own(tagsName), now: tagsNow },
  ].map(({ wanted, id, now }) => ({ wanted, id, lines: compare(now, wanted) }));
  if (checks === undefined) {
    const line = plans[0].lines.find(({ name }) => name === "required checks");
    Object.assign(line ?? {}, { wanted: "the ones you choose" });
  }

  const others = readOthers(repo, branch, listed, [own(mainName), own(tagsName)]);
  const isMatch = plans.every(({ lines }) => lines.every(isRight));

  console.log(`Rulesets of ${repo}:`);
  if (isCheck) {
    for (const plan of plans) {
      report(plan, "differs", ({ name, now, wanted }) => `${name}: ${now}, should be ${wanted}`);
    }
  } else {
    change(repo, plans);
  }

  if (isMatch) {
    console.log(`\nBoth rulesets match in ${repo}.`);
  } else if (isCheck) {
    console.log(`\nSome rules differ in ${repo}. Nothing was changed.`);
    process.exitCode = 1;
  } else {
    console.log(`\nChanged the rulesets of ${repo}.`);
  }
  if (checks === undefined) {
    console.log(`\n${listChecks(pulls)}`);
  }

  const notes = [...(checks ? noteChecks(checks, pulls) : []), ...others];
  if (hasOldProtection) {
    notes.push(`${branch} also has GitHub's older branch protection. ${strictest}`);
  }
  if (!canSquash) {
    notes.push("Squash merging is off, so no PR can be merged. Turn it on.");
  }
  if (notes.length > 0) {
    console.log("\nWorth a look:");
    for (const note of notes) {
      console.log(`- ${note}`);
    }
  }
}

/** `required` is empty for --no-checks, and undefined if neither option was used. */
function readArguments(): Options {
  try {
    const { values, positionals } = parseArgs({
      allowPositionals: true,
      options: {
        check: { type: "boolean", default: false },
        require: { type: "string", multiple: true },
        "no-checks": { type: "boolean", default: false },
      },
    });
    if (values.require && values["no-checks"]) {
      throw new Error("Use --require or --no-checks, not both.");
    }

    return {
      isCheck: values.check,
      required: values["no-checks"] ? [] : values.require,
      name: readRepoName(positionals),
    };
  } catch (error) {
    throw new Error(`${(error as Error).message}\n${usage}`);
  }
}

function protectMain(checks: Check[]): Ruleset {
  const rules: Ruleset["rules"] = [
    { type: "deletion" },
    { type: "non_fast_forward" },
    {
      type: "pull_request",
      parameters: {
        allowed_merge_methods: ["squash"],
        required_approving_review_count: 0,
        dismiss_stale_reviews_on_push: false,
        require_code_owner_review: false,
        require_last_push_approval: false,
        required_review_thread_resolution: false,
        required_reviewers: [],
      },
    },
  ];
  // GitHub has no use for this rule without any checks.
  if (checks.length > 0) {
    rules.push({
      type: "required_status_checks",
      parameters: { required_status_checks: checks, strict_required_status_checks_policy: false },
    });
  }

  return makeRuleset(mainName, "branch", "~DEFAULT_BRANCH", rules);
}

function protectTags(): Ruleset {
  // Not v*, because some repos move a short tag such as v1 to each new release. The "update" rule
  // stops a tag from being moved. Creating one is a separate rule, so releases still work.
  const rules = [{ type: "deletion" }, { type: "update" }];

  return makeRuleset(tagsName, "tag", "refs/tags/v*.*.*", rules);
}

function makeRuleset(
  name: string,
  target: Ruleset["target"],
  include: string,
  rules: Ruleset["rules"],
): Ruleset {
  return {
    name,
    target,
    enforcement: "active",
    bypass_actors: [],
    conditions: { ref_name: { include: [include], exclude: [] } },
    rules,
  };
}

function compare(now: Ruleset | undefined, wanted: Ruleset): Line[] {
  const before = now && describe(now, wanted);

  return Object.entries(describe(wanted, wanted)).map(([name, value]) => ({
    name,
    now: before?.[name] ?? "not set",
    wanted: value,
  }));
}

/** Says what a ruleset does, in words. `wanted` decides which rules have a line of their own. */
function describe(ruleset: Ruleset, wanted: Ruleset): Record<string, string> {
  const rules = new Map(ruleset.rules.map(({ type, parameters }) => [type, parameters ?? {}]));
  const block = (type: string) => (rules.has(type) ? "blocked" : "allowed");
  const { include, exclude } = ruleset.conditions?.ref_name ?? { include: [], exclude: [] };
  const refs = [...include, ...exclude.map((ref) => `not ${ref}`)];
  const known = new Set(wanted.rules.map(({ type }) => type));
  if (wanted.target === "branch") {
    // It has a line of its own there, even if no checks are wanted.
    known.add("required_status_checks");
  }

  const start = {
    status: ruleset.enforcement,
    "applies to": refs.length > 0 ? `${ruleset.target} ${list(refs)}` : "nothing",
    "who can bypass it": list(
      ruleset.bypass_actors.map(({ actor_type, actor_id }) => `${actor_type} ${actor_id ?? ""}`),
      "no one",
    ),
  };
  const end = { "other rules": list([...rules.keys()].filter((type) => !known.has(type))) };
  if (wanted.target === "tag") {
    return {
      ...start,
      "deleting a tag": block("deletion"),
      "moving a tag": block("update"),
      ...end,
    };
  }

  const pull = rules.get("pull_request") ?? {};
  // The other settings of this rule that are on, or that list someone. GitHub's extra approval for
  // Copilot's PRs is left out, because it does nothing when no approvals are needed.
  const extra = [
    "dismiss_stale_reviews_on_push",
    "require_code_owner_review",
    "require_last_push_approval",
    "required_review_thread_resolution",
    "required_reviewers",
  ].filter((key) => (Array.isArray(pull[key]) ? pull[key].length > 0 : pull[key] === true));
  const isStrict = rules.get("required_status_checks")?.strict_required_status_checks_policy;

  return {
    ...start,
    "deleting the branch": block("deletion"),
    "force pushes": block("non_fast_forward"),
    "changes without a PR": block("pull_request"),
    "ways to merge": list((pull.allowed_merge_methods as string[] | undefined) ?? ["any"]),
    "approvals needed": String((pull.required_approving_review_count as number | undefined) ?? 0),
    "other PR rules": list(extra),
    "required checks": list(getChecks(ruleset).map(describeCheck)),
    "PR must be up to date": isStrict === true ? "yes" : "no",
    ...end,
  };
}

function list(items: string[], none = "none"): string {
  return items.length > 0 ? items.map((item) => item.trim()).join(", ") : none;
}

function describeCheck({ context, integration_id: app }: Check): string {
  return `"${context}" from ${describeApp(app)}`;
}

function describeApp(app: Check["integration_id"]): string {
  if (app === undefined || app === null) {
    return "any app";
  }

  return app === 15368 ? "GitHub Actions" : `app ${app}`;
}

/** Gets the checks that a ruleset requires, sorted by name, so that their order never differs. */
function getChecks({ rules }: Ruleset): Check[] {
  const rule = rules.find(({ type }) => type === "required_status_checks");
  const checks = (rule?.parameters?.required_status_checks ?? []) as Check[];

  return sortChecks(checks);
}

function sortChecks(checks: Check[]): Check[] {
  return [...checks].sort((a, b) => (a.context < b.context ? -1 : 1));
}

/** Finds each check on the recent PRs, which also say which app reports it. */
function findChecks(names: string[], pulls: Pull[]): Check[] {
  const recent = pulls.flatMap(({ checks }) => checks);
  const checks = [...new Set(names)].map((name) => {
    if (pulls.length === 0) {
      throw new Error(
        `There are no PRs yet, so "${name}" can't be checked. Open one, let its checks run, then try again. Nothing was changed.`,
      );
    }
    // The newest PR comes first, in case another app reported it before.
    const check = recent.find(({ context }) => context === name);
    if (check === undefined) {
      throw new Error(
        `"${name}" isn't on ${describeAny(pulls)}, so requiring it could block every PR. Nothing was changed.\n${listChecks(pulls)}`,
      );
    }

    return check;
  });

  return sortChecks(checks);
}

function listChecks(pulls: Pull[]): string {
  const counts = new Map<string, number>();
  for (const { checks } of pulls) {
    for (const name of new Set(checks.map(({ context }) => context))) {
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
  }
  if (counts.size === 0) {
    return pulls.length === 0
      ? "There are no PRs yet, so there are no checks to list."
      : `There are no checks on ${describePulls(pulls)}.`;
  }

  return [
    `Checks on ${describePulls(pulls)}:`,
    ...[...counts].map(([name, count]) => `  "${name}" on ${count}`),
  ].join("\n");
}

function describePulls({ length }: Pull[]): string {
  return length === 1 ? "the last PR" : `the last ${length} PRs`;
}

function describeAny(pulls: Pull[]): string {
  return pulls.length === 1 ? "the last PR" : `any of ${describePulls(pulls)}`;
}

function noteChecks(checks: Check[], pulls: Pull[]): string[] {
  if (checks.length === 0) {
    return ["No checks are required, so a PR can be merged even if its checks fail."];
  }

  return [...checks.flatMap((check) => noteApps(check, pulls)), ...noteMissing(checks, pulls)];
}

/** Points out a check that another app reports too, because only one of them counts. */
function noteApps({ context, integration_id: app }: Check, pulls: Pull[]): string[] {
  const same = pulls.flatMap(({ checks }) => checks).filter((check) => check.context === context);
  const apps = new Set(same.map((check) => check.integration_id));
  if (app === undefined || app === null || !apps.has(app) || apps.size === 1) {
    return [];
  }
  const names = [...apps].map((other) => (other ? describeApp(other) : "an unnamed app"));

  return [
    `More than one app reports "${context}": ${list(names)}. Only the one from ${describeApp(app)} is required. If that's the wrong one, rename one of the checks.`,
  ];
}

/** Points out checks that some recent PRs don't have. */
function noteMissing(checks: Check[], pulls: Pull[]): string[] {
  return checks.flatMap(({ context, integration_id: app }) => {
    const without = pulls.filter(
      (pull) =>
        !pull.checks.some(
          (check) =>
            check.context === context &&
            (app === undefined || app === null || check.integration_id === app),
        ),
    );
    if (without.length === 0) {
      return [];
    }
    if (without.length === pulls.length) {
      return [
        `"${context}" isn't on ${describeAny(pulls)}. If it was renamed, it blocks every PR until you require its new name.`,
      ];
    }
    const numbers = without.map(({ number }) => `#${number}`).join(", ");

    return [
      `"${context}" isn't on ${without.length} of ${describePulls(pulls)}: ${numbers}. A required check blocks every PR it doesn't report on.`,
    ];
  });
}

function change(repo: string, plans: Plan[]): void {
  let isChanged = false;
  for (const plan of plans) {
    const { wanted, id, lines } = plan;
    if (!lines.every(isRight)) {
      const path = `repos/${repo}/rulesets`;
      const { ok, error } =
        id === undefined ? send("POST", path, wanted) : send("PUT", `${path}/${id}`, wanted);
      if (!ok) {
        throw explainFailure(repo, error, [wanted.name], isChanged);
      }
      isChanged = true;
    }
    // Only now, so that a change that failed is never listed as made.
    report(plan, "changed", ({ name, now, wanted }) => `${name}: ${now} -> ${wanted}`);
  }
}

/** Prints a line for each rule. `label` and `explain` are for the ones that aren't right. */
function report({ wanted, lines }: Plan, label: string, explain: (line: Line) => string): void {
  console.log(`\n${wanted.name}`);
  for (const line of lines) {
    const isOk = isRight(line);
    console.log(
      `${(isOk ? "ok" : label).padEnd(9)}${isOk ? `${line.name}: ${line.now}` : explain(line)}`,
    );
  }
}

function isRight({ now, wanted }: Line): boolean {
  return now === wanted;
}

/** Lists the repo's rulesets, and those its organization sets for it. */
function readList(repo: string): Listed[] {
  try {
    return readAll<Listed>(`repos/${repo}/rulesets?includes_parents=true`);
  } catch (error) {
    if ((error as Error).message.includes("Upgrade to GitHub")) {
      throw new Error(
        `GitHub only offers rulesets on public repos, and on private ones with a paid plan. ${repo} is private, without one, so nothing was changed.`,
      );
    }
    throw error;
  }
}

function readRuleset(repo: string, id: number | undefined): Ruleset | undefined {
  if (id === undefined) {
    return undefined;
  }
  const ruleset = read<Ruleset>(`repos/${repo}/rulesets/${id}`);
  // GitHub leaves this out if you may not see it, which must not look like "no one".
  if (!Array.isArray(ruleset.bypass_actors)) {
    throw new Error(
      `GitHub didn't say who can bypass "${ruleset.name}" in ${repo}, so nothing was changed.`,
    );
  }

  return ruleset;
}

/** Reads whether the branch has the kind of protection that GitHub had before rulesets. */
function readOldProtection(repo: string, branch: string): boolean {
  const path = `repos/${repo}/branches/${encodeURIComponent(branch)}/protection`;
  const { ok, error } = api(path);
  if (error.includes("Branch not found")) {
    throw new Error(
      `${repo} has no ${branch} branch yet. Push the first commit, then try again. Nothing was changed.`,
    );
  }
  if (!ok && !error.includes("Branch not protected")) {
    throw new Error(`Couldn't read ${path} from GitHub: ${error}`);
  }

  return ok;
}

/** Points out other rulesets that are on, and may cover the same branch or tags. */
function readOthers(
  repo: string,
  branch: string,
  listed: Listed[],
  own: (number | undefined)[],
): string[] {
  const path = `repos/${repo}/rules/branches/${encodeURIComponent(branch)}`;
  const active = new Set(readAll<{ ruleset_id: number }>(path).map((rule) => rule.ruleset_id));

  return listed
    .filter(({ id }) => !own.includes(id))
    .flatMap(({ id, name, target, enforcement, source_type, source }) => {
      const title = `"${name}"${source_type === "Repository" ? "" : ` of ${source}`}`;
      if (active.has(id)) {
        return [`The ruleset ${title} also applies to ${branch}. ${strictest}`];
      }

      // GitHub doesn't say which tags a ruleset covers without reading its patterns.
      return target === "tag" && enforcement === "active"
        ? [`The ruleset ${title} is also for tags. If it covers the same ones, the strictest wins.`]
        : [];
    });
}

/** The checks on a PR's last commit, as GitHub answers. */
type Commits = {
  nodes: {
    commit: {
      statusCheckRollup: {
        contexts: {
          nodes: {
            name?: string;
            context?: string;
            checkSuite?: { app: { databaseId: number } | null };
          }[];
          pageInfo: { hasNextPage: boolean; endCursor: string };
        };
      } | null;
    };
  }[];
};

/** Asks for up to 100 checks, which is the most that GitHub gives at once. */
function askForChecks(after = ""): string {
  return `commits(last: 1) {
    nodes {
      commit {
        statusCheckRollup {
          contexts(first: 100${after}) {
            nodes {
              ... on CheckRun { name checkSuite { app { databaseId } } }
              ... on StatusContext { context }
            }
            pageInfo { hasNextPage endCursor }
          }
        }
      }
    }
  }`;
}

/** Reads the newest PRs into the branch, and the checks on each one's last commit. */
function readPulls(repo: string, branch: string): Pull[] {
  const query = `query($owner: String!, $name: String!, $branch: String!) {
    repository(owner: $owner, name: $name) {
      pullRequests(first: ${pullCount}, baseRefName: $branch, orderBy: { field: CREATED_AT, direction: DESC }) {
        nodes { number ${askForChecks()} }
      }
    }
  }`;
  type Answer = { pullRequests: { nodes: { number: number; commits: Commits }[] } };
  const { pullRequests } = ask<Answer>(repo, query, ["-f", `branch=${branch}`]);

  return pullRequests.nodes.map(({ number, commits }) => ({
    number,
    checks: readChecks(repo, number, commits),
  }));
}

/** Takes the checks from an answer, and asks for the rest if there are more. */
function readChecks(repo: string, number: number, commits: Commits): Check[] {
  const contexts = commits.nodes[0]?.commit.statusCheckRollup?.contexts;
  if (contexts === undefined) {
    return [];
  }
  const checks = contexts.nodes.map(({ name, context, checkSuite }): Check => {
    const app = checkSuite?.app?.databaseId;

    return { context: name ?? context ?? "", ...(app && { integration_id: app }) };
  });
  if (!contexts.pageInfo.hasNextPage) {
    return checks;
  }

  const query = `query($owner: String!, $name: String!, $number: Int!, $after: String!) {
    repository(owner: $owner, name: $name) {
      pullRequest(number: $number) { ${askForChecks(", after: $after")} }
    }
  }`;
  const { pullRequest } = ask<{ pullRequest: { commits: Commits } }>(repo, query, [
    "-F",
    `number=${number}`,
    "-f",
    `after=${contexts.pageInfo.endCursor}`,
  ]);

  return [...checks, ...readChecks(repo, number, pullRequest.commits)];
}

/** Asks GitHub's other API, GraphQL, which can read many PRs with their checks at once. */
function ask<T>(repo: string, query: string, variables: string[]): T {
  const [owner, name] = repo.split("/");
  const { ok, output, error } = api("graphql", [
    "-f",
    `query=${query}`,
    "-f",
    `owner=${owner}`,
    "-f",
    `name=${name}`,
    ...variables,
  ]);
  if (!ok) {
    throw new Error(`Couldn't read the PRs of ${repo} from GitHub: ${error}`);
  }

  return (JSON.parse(output) as { data: { repository: T } }).data.repository;
}

runMain(main);
