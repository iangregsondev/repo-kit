import assert from "node:assert/strict";

import { test } from "vite-plus/test";

import {
  type FakeRepo,
  type FakeRuleset,
  makeMatchingRepo,
  makePrivate,
  runRuleset,
} from "./test-github.ts";

const actions = 15368;

/** A repo without rulesets. Its last three PRs ran "Build", and the newest two also "Lint". */
function makeRepo(): FakeRepo {
  const build = { name: "Build", app: actions };
  const lint = { name: "Lint", app: actions };

  return {
    ...makeMatchingRepo(),
    pulls: [
      { number: 3, checks: [build, lint] },
      { number: 2, checks: [build, lint] },
      { number: 1, checks: [build] },
    ],
  };
}

/** The same repo, after the script protected it. */
function makeProtected(...args: string[]): FakeRepo {
  const { status, stderr, after } = runRuleset(makeRepo(), ...args);
  assert.equal(status, 0, stderr);

  return { ...after, changes: [] };
}

/** A ruleset that isn't the script's own. */
function makeOther(ruleset: Partial<FakeRuleset>): FakeRuleset {
  return {
    id: 90,
    name: "Old rules",
    target: "branch",
    source_type: "Repository",
    source: "owner/example",
    enforcement: "active",
    conditions: { ref_name: { include: ["~DEFAULT_BRANCH"], exclude: [] } },
    rules: [{ type: "required_signatures" }],
    bypass_actors: [],
    ...ruleset,
  };
}

function find(fake: FakeRepo, name: string): FakeRuleset {
  const ruleset = fake.rulesets.find((ruleset) => ruleset.name === name);
  assert.ok(ruleset, `There's no ruleset called ${name}`);

  return ruleset;
}

function requiredChecks(fake: FakeRepo): unknown {
  const rule = find(fake, "Protect main").rules.find(
    ({ type }) => type === "required_status_checks",
  );

  return rule?.parameters?.required_status_checks;
}

test("it creates both rulesets, and lists what they do", () => {
  const result = runRuleset(makeRepo(), "--require", "Build");

  assert.equal(result.status, 0, result.stderr);
  assert.equal(
    result.stdout,
    `Rulesets of owner/example:

Protect main
changed  status: not set -> active
changed  applies to: not set -> branch ~DEFAULT_BRANCH
changed  who can bypass it: not set -> no one
changed  deleting the branch: not set -> blocked
changed  force pushes: not set -> blocked
changed  changes without a PR: not set -> blocked
changed  ways to merge: not set -> squash
changed  approvals needed: not set -> 0
changed  other PR rules: not set -> none
changed  required checks: not set -> "Build" from GitHub Actions
changed  PR must be up to date: not set -> no
changed  other rules: not set -> none

Protect release tags
changed  status: not set -> active
changed  applies to: not set -> tag refs/tags/v*.*.*
changed  who can bypass it: not set -> no one
changed  deleting a tag: not set -> blocked
changed  moving a tag: not set -> blocked
changed  other rules: not set -> none

Changed the rulesets of owner/example.
`,
  );
  assert.deepEqual(result.after.changes, [
    "POST repos/owner/example/rulesets",
    "POST repos/owner/example/rulesets",
  ]);
  const main = find(result.after, "Protect main");
  assert.equal(main.target, "branch");
  assert.equal(main.enforcement, "active");
  assert.deepEqual(main.bypass_actors, []);
  assert.deepEqual(main.conditions, { ref_name: { include: ["~DEFAULT_BRANCH"], exclude: [] } });
  assert.deepEqual(
    main.rules.map(({ type }) => type),
    ["deletion", "non_fast_forward", "pull_request", "required_status_checks"],
  );
  assert.deepEqual(requiredChecks(result.after), [{ context: "Build", integration_id: actions }]);
  const tags = find(result.after, "Protect release tags");
  assert.equal(tags.target, "tag");
  assert.deepEqual(tags.rules, [{ type: "deletion" }, { type: "update" }]);
});

test("after that, --check passes and a second run changes nothing", () => {
  const fake = makeProtected("--require", "Build", "--require", "Lint");

  for (const args of [[], ["--check"]]) {
    const result = runRuleset(fake, ...args);

    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /\nBoth rulesets match in owner\/example\.\n/);
    assert.match(
      result.stdout,
      /ok {7}required checks: "Build" from GitHub Actions, "Lint" from GitHub Actions\n/,
    );
    assert.deepEqual(result.after, fake);
  }
});

test("--check lists what differs, changes nothing and exits with 1", () => {
  const fake = makeProtected("--require", "Build");
  const main = find(fake, "Protect main");
  main.enforcement = "disabled";
  main.bypass_actors = [{ actor_type: "RepositoryRole", actor_id: 5 }];
  main.rules = main.rules.filter(({ type }) => type !== "deletion");
  main.rules.push({ type: "required_signatures" });
  const pull = main.rules.find(({ type }) => type === "pull_request");
  Object.assign(pull?.parameters ?? {}, {
    required_approving_review_count: 1,
    require_code_owner_review: true,
    allowed_merge_methods: ["merge", "squash"],
  });
  find(fake, "Protect release tags").conditions = {
    ref_name: { include: ["refs/tags/v*"], exclude: [] },
  };

  const result = runRuleset(fake, "--check");

  assert.equal(result.status, 1, result.stderr);
  const differences = result.stdout.split("\n").filter((line) => line.startsWith("differs"));
  assert.deepEqual(differences, [
    "differs  status: disabled, should be active",
    "differs  who can bypass it: RepositoryRole 5, should be no one",
    "differs  deleting the branch: allowed, should be blocked",
    "differs  ways to merge: merge, squash, should be squash",
    "differs  approvals needed: 1, should be 0",
    "differs  other PR rules: require_code_owner_review, should be none",
    "differs  other rules: required_signatures, should be none",
    "differs  applies to: tag refs/tags/v*, should be tag refs/tags/v*.*.*",
  ]);
  assert.match(result.stdout, /\nSome rules differ in owner\/example\. Nothing was changed\.\n$/);
  assert.deepEqual(result.after, fake);
});

test("it corrects only the ruleset that differs, and keeps its checks", () => {
  const fake = makeProtected("--require", "Build");
  const main = find(fake, "Protect main");
  main.rules = main.rules.filter(({ type }) => type !== "non_fast_forward");

  const result = runRuleset(fake);

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /changed {2}force pushes: allowed -> blocked\n/);
  assert.deepEqual(result.after.changes, [`PUT repos/owner/example/rulesets/${main.id}`]);
  assert.deepEqual(requiredChecks(result.after), [{ context: "Build", integration_id: actions }]);
});

test("naming checks again replaces the whole list", () => {
  const fake = makeProtected("--require", "Build");

  const result = runRuleset(fake, "--require", "Lint", "--require", "Lint");

  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(requiredChecks(result.after), [{ context: "Lint", integration_id: actions }]);
});

test("--check with names shows what they would change", () => {
  const fake = makeProtected("--require", "Build");

  const result = runRuleset(fake, "--check", "--require", "Lint");

  assert.equal(result.status, 1, result.stderr);
  assert.match(
    result.stdout,
    /differs {2}required checks: "Build" from GitHub Actions, should be "Lint" from GitHub Actions\n/,
  );
  assert.deepEqual(result.after, fake);
});

test("a check is tied to the app that reported it, if GitHub says which", () => {
  const fake = makeRepo();
  fake.pulls = [{ number: 1, checks: [{ name: "Preview", app: 42 }, { name: "Old kind" }] }];

  const result = runRuleset(fake, "--require", "Preview", "--require", "Old kind");

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /"Old kind" from any app, "Preview" from app 42\n/);
  assert.deepEqual(requiredChecks(result.after), [
    { context: "Old kind" },
    { context: "Preview", integration_id: 42 },
  ]);
});

test("on the tags too, a rule that someone added is shown and removed", () => {
  const fake = makeProtected("--require", "Build");
  find(fake, "Protect release tags").rules.push({
    type: "required_status_checks",
    parameters: { required_status_checks: [{ context: "Build" }] },
  });

  const check = runRuleset(fake, "--check");
  assert.equal(check.status, 1, check.stderr);
  assert.match(
    check.stdout,
    /differs {2}other rules: required_status_checks, should be none\n\nSome rules differ/,
  );

  const result = runRuleset(fake);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(find(result.after, "Protect release tags").rules, [
    { type: "deletion" },
    { type: "update" },
  ]);
});

test("it corrects a ruleset that covers no branches or tags", () => {
  const fake = makeProtected("--require", "Build");
  for (const ruleset of fake.rulesets) {
    ruleset.conditions = {};
  }

  const result = runRuleset(fake);

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /changed {2}applies to: nothing -> branch ~DEFAULT_BRANCH\n/);
  assert.match(result.stdout, /changed {2}applies to: nothing -> tag refs\/tags\/v\*\.\*\.\*\n/);
  assert.equal(result.after.changes.length, 2);
});

test("it says which app it chose if two report the same check", () => {
  const fake = makeRepo();
  fake.pulls[0].checks.push({ name: "Build", app: 42 });

  const result = runRuleset(fake, "--require", "Build");

  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(requiredChecks(result.after), [{ context: "Build", integration_id: actions }]);
  assert.ok(
    result.stdout.endsWith(`
Worth a look:
- More than one app reports "Build": GitHub Actions, app 42. Only the one from GitHub Actions is required. If that's the wrong one, rename one of the checks.
`),
    result.stdout,
  );
});

test("it reads every page of a long list", () => {
  const fake = makeRepo();
  const many = Array.from({ length: 230 }, (_, index) => ({ name: `Job ${index}`, app: actions }));
  fake.pulls[0].checks = [...many, { name: "Last", app: actions }];
  fake.pulls = fake.pulls.slice(0, 1);
  const rules = Array.from({ length: 101 }, () => ({ type: "required_signatures" }));
  fake.rulesets = [
    ...Array.from({ length: 100 }, (_, index) =>
      makeOther({ id: 200 + index, name: `Off ${index}`, enforcement: "disabled" }),
    ),
    makeOther({ id: 300, name: "Long", rules }),
    makeOther({ id: 301, name: "After the long one" }),
  ];

  const result = runRuleset(fake, "--require", "Last");

  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(requiredChecks(result.after), [{ context: "Last", integration_id: actions }]);
  assert.match(result.stdout, /- The ruleset "Long" also applies to main\./);
  assert.match(result.stdout, /- The ruleset "After the long one" also applies to main\./);
});

test("it always uses github.com, even if gh is set to another server", () => {
  const fake = makeRepo();
  fake.env = { GH_HOST: "github.example.com" };

  const result = runRuleset(fake, "--require", "Build", "owner/example");

  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.after.changes.length, 2);
});

const found = `Checks on the last 3 PRs:
  "Build" on 3
  "Lint" on 2
`;

test("the first run needs to know which checks to require", () => {
  const result = runRuleset(makeRepo());

  assert.equal(result.status, 2);
  assert.equal(result.stdout, "");
  assert.equal(
    result.stderr,
    `Say which checks a PR must pass, with --require "<check>" for each one. If there are none, use --no-checks. Nothing was changed.
${found}`,
  );
  assert.deepEqual(result.after.changes, []);
});

test("on the first run, --check without names lists everything and exits with 1", () => {
  const result = runRuleset(makeRepo(), "--check");

  assert.equal(result.status, 1, result.stderr);
  assert.match(
    result.stdout,
    /differs {2}required checks: not set, should be the ones you choose\n/,
  );
  assert.ok(result.stdout.includes(found), result.stdout);
  assert.deepEqual(result.after.changes, []);
});

test("it refuses a check that no recent PR has", () => {
  for (const args of [[], ["--check"]]) {
    const result = runRuleset(makeRepo(), ...args, "--require", "Build", "--require", "build");

    assert.equal(result.status, 2);
    assert.equal(result.stdout, "");
    assert.equal(
      result.stderr,
      `"build" isn't on any of the last 3 PRs, so requiring it could block every PR. Nothing was changed.
${found}`,
    );
    assert.deepEqual(result.after.changes, []);
  }
});

test("it words the refusal for a repo with only one PR", () => {
  const fake = makeRepo();
  fake.pulls = fake.pulls.slice(0, 1);

  const result = runRuleset(fake, "--require", "build");

  assert.equal(result.status, 2);
  assert.match(result.stderr, /^"build" isn't on the last PR, so requiring it/);
});

test("it only looks at the last 10 PRs", () => {
  const fake = makeRepo();
  const checks = [{ name: "New", app: actions }];
  const recent = Array.from({ length: 10 }, (_, index) => ({ number: 20 - index, checks }));
  fake.pulls = [...recent, ...fake.pulls];

  const result = runRuleset(fake, "--require", "Build");

  assert.equal(result.status, 2);
  assert.match(result.stderr, /^"Build" isn't on any of the last 10 PRs/);
});

test("in a repo without PRs, it says to open one first", () => {
  const fake = makeRepo();
  fake.pulls = [];

  const result = runRuleset(fake, "--require", "Build");

  assert.equal(result.status, 2);
  assert.equal(
    result.stderr,
    `There are no PRs yet, so "Build" can't be checked. Open one, let its checks run, then try again. Nothing was changed.\n`,
  );
  assert.deepEqual(result.after.changes, []);
});

test("it warns about a check that some recent PRs don't have", () => {
  const result = runRuleset(makeRepo(), "--require", "Lint");

  assert.equal(result.status, 0, result.stderr);
  assert.ok(
    result.stdout.endsWith(`
Worth a look:
- "Lint" isn't on 1 of the last 3 PRs: #1. A required check blocks every PR it doesn't report on.
`),
    result.stdout,
  );
});

test("--check warns if a required check has stopped reporting", () => {
  const fake = makeProtected("--require", "Build");
  // The same name from another app doesn't count.
  fake.pulls = [{ number: 4, checks: [{ name: "Build", app: 42 }] }];

  const result = runRuleset(fake, "--check");

  assert.equal(result.status, 0, result.stderr);
  assert.match(
    result.stdout,
    /- "Build" isn't on the last PR\. If it was renamed, it blocks every PR until you require its new name\.\n$/,
  );
});

test("--no-checks protects a repo without checks, and --check keeps saying so", () => {
  const fake = makeRepo();
  fake.pulls = [];
  const first = runRuleset(fake, "--no-checks");
  assert.equal(first.status, 0, first.stderr);
  assert.equal(requiredChecks(first.after), undefined);

  const second = runRuleset({ ...first.after, changes: [] }, "--check");

  assert.equal(second.status, 0, second.stderr);
  for (const { stdout } of [first, second]) {
    assert.match(stdout, /required checks: (not set -> )?none\n/);
    assert.match(
      stdout,
      /- No checks are required, so a PR can be merged even if its checks fail\.\n$/,
    );
  }
});

test("--no-checks also removes the checks that were required", () => {
  const result = runRuleset(makeProtected("--require", "Build"), "--no-checks");

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /changed {2}required checks: "Build" from GitHub Actions -> none\n/);
  assert.equal(requiredChecks(result.after), undefined);
});

test("it points out other protection, and leaves it alone", () => {
  const fake = makeProtected("--require", "Build");
  fake.mainBranch = "protected";
  fake.rulesets.push(
    makeOther({}),
    // An organization's ruleset can have the same name as the script's own.
    makeOther({ id: 91, name: "Protect main", source_type: "Organization", source: "owner" }),
    makeOther({ id: 92, name: "Old tags", target: "tag" }),
    makeOther({ id: 93, name: "Off", enforcement: "disabled" }),
    makeOther({ id: 94, name: "Off tags", target: "tag", enforcement: "disabled" }),
    makeOther({
      id: 95,
      name: "Other branch",
      conditions: { ref_name: { include: ["refs/heads/next"], exclude: [] } },
    }),
  );

  for (const args of [[], ["--check"]]) {
    const result = runRuleset(fake, ...args);

    assert.equal(result.status, 0, result.stderr);
    assert.ok(
      result.stdout.endsWith(`
Worth a look:
- The ruleset "Old rules" also applies to main. GitHub enforces both, and the strictest wins.
- The ruleset "Protect main" of owner also applies to main. GitHub enforces both, and the strictest wins.
- The ruleset "Old tags" is also for tags. If it covers the same ones, the strictest wins.
- main also has GitHub's older branch protection. GitHub enforces both, and the strictest wins.
`),
      result.stdout,
    );
    assert.deepEqual(result.after, fake);
  }
});

test("if squash merging is off, it stops, because no PR could be merged", () => {
  const fake = makeRepo();
  fake.repo.allow_squash_merge = false;

  const result = runRuleset(fake, "--require", "Build");

  assert.equal(result.status, 2);
  assert.equal(result.stdout, "");
  assert.equal(
    result.stderr,
    "Squash merging is off in owner/example, and this only allows squash merging, so no PR could be merged. Turn it on first. Nothing was changed.\n",
  );
  assert.deepEqual(result.after.changes, []);
});

test("--check points out that squash merging is off", () => {
  const fake = makeProtected("--require", "Build");
  fake.repo.allow_squash_merge = false;

  const result = runRuleset(fake, "--check");

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /- Squash merging is off, so no PR can be merged\. Turn it on\.\n$/);
});

test("on a private repo without a paid plan, it explains why it can't", () => {
  const fake = makePrivate(makeRepo());
  fake.hasRulesets = false;

  for (const args of [["--require", "Build"], ["--check"]]) {
    const result = runRuleset(fake, ...args);

    assert.equal(result.status, 2);
    assert.equal(result.stdout, "");
    assert.equal(
      result.stderr,
      "GitHub only offers rulesets on public repos, and on private ones with a paid plan. owner/example is private, without one, so nothing was changed.\n",
    );
    assert.deepEqual(result.after.changes, []);
  }
});

test("before the first commit, it stops, because main could never be created", () => {
  const fake = makeRepo();
  fake.mainBranch = "missing";
  fake.pulls = [];

  const result = runRuleset(fake, "--no-checks");

  assert.equal(result.status, 2);
  assert.equal(
    result.stderr,
    "owner/example has no main branch yet. Push the first commit, then try again. Nothing was changed.\n",
  );
  assert.deepEqual(result.after.changes, []);
});

test("without admin access, it stops before changing anything", () => {
  const fake = makeRepo();
  fake.repo.permissions = { admin: false };

  const result = runRuleset(fake, "--require", "Build");

  assert.equal(result.status, 2);
  assert.equal(result.stderr, "You need admin access to owner/example to see its settings.\n");
  assert.deepEqual(result.after.changes, []);
});

test("if GitHub refuses the second ruleset, a second run finishes the rest", () => {
  const fake = makeProtected("--require", "Build");
  const [main, tags] = fake.rulesets;
  main.enforcement = "disabled";
  tags.enforcement = "disabled";
  fake.refused = [`PUT repos/owner/example/rulesets/${tags.id}`];

  const first = runRuleset(fake);

  assert.equal(first.status, 2);
  assert.match(first.stdout, /changed {2}status: disabled -> active\n/);
  assert.equal(
    first.stderr,
    `Couldn't change these in owner/example: gh: Forbidden (HTTP 403)
  Protect release tags
The changes listed above were made. Once this is fixed, run it again to do the rest.
`,
  );

  const second = runRuleset({ ...first.after, refused: [], changes: [] });

  assert.equal(second.status, 0, second.stderr);
  assert.deepEqual(second.after.changes, [`PUT repos/owner/example/rulesets/${tags.id}`]);
});

test("if GitHub's answer is lost, it doesn't claim that nothing was changed", () => {
  const fake = makeRepo();
  fake.dropped = ["POST repos/owner/example/rulesets"];

  const result = runRuleset(fake, "--require", "Build");

  assert.equal(result.status, 2);
  assert.match(
    result.stderr,
    / {2}Protect main\nThese may have been changed anyway\. To see, run it with --check\.\n$/,
  );
});

test("it explains arguments it can't use, and changes nothing", () => {
  const mistakes = [
    ["--chek"],
    ["--require"],
    ["--require", "Build", "Lint"],
    ["--require", "Build", "--no-checks"],
    ["owner/example", "owner/other"],
  ];
  for (const args of mistakes) {
    const result = runRuleset(makeRepo(), ...args);

    assert.equal(result.status, 2, args.join(" "));
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /\nUsage: ruleset\.ts \[--check\] /);
    assert.deepEqual(result.after.changes, []);
  }
});

test("it uses the repo you name", () => {
  const result = runRuleset(makeRepo(), "--require", "Build", "owner/example");

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /^Rulesets of owner\/example:\n/);
});
