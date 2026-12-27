import assert from "node:assert/strict";

import { test } from "vite-plus/test";

import { makeDifferentRepo, makeMatchingRepo, makePrivate, runSettings } from "./test-github.ts";

test("--check passes when every setting matches", () => {
  const result = runSettings(makeMatchingRepo(), "--check");

  assert.equal(result.status, 0, result.stderr);
  assert.equal(
    result.stdout,
    `Settings of owner/example:
ok       squash merging: on
ok       merge commits: off
ok       rebase merging: off
ok       auto-merge: off
ok       squash commit title: PR_TITLE
ok       squash commit description: BLANK
ok       delete branches on merge: on
ok       Projects: off
ok       wiki: off
ok       secret scanning: on
ok       push protection: on
ok       private vulnerability reporting: on
ok       Dependabot alerts: on
ok       default permissions for Actions: read
Every setting matches in owner/example.
`,
  );
  assert.deepEqual(result.after.changes, []);
});

test("--check lists what differs, changes nothing and exits with 1", () => {
  const result = runSettings(makeDifferentRepo(), "--check");

  assert.equal(result.status, 1, result.stderr);
  assert.equal(
    result.stdout,
    `Settings of owner/example:
ok       squash merging: on
differs  merge commits: on, should be off
differs  rebase merging: on, should be off
differs  auto-merge: on, should be off
differs  squash commit title: COMMIT_OR_PR_TITLE, should be PR_TITLE
differs  squash commit description: COMMIT_MESSAGES, should be BLANK
differs  delete branches on merge: off, should be on
differs  Projects: on, should be off
differs  wiki: on, should be off
differs  secret scanning: off, should be on
differs  push protection: off, should be on
differs  private vulnerability reporting: off, should be on
differs  Dependabot alerts: off, should be on
differs  default permissions for Actions: write, should be read
Some settings differ in owner/example. Nothing was changed.
`,
  );
  assert.deepEqual(result.after, makeDifferentRepo());
});

test("without admin access, it stops before changing anything", () => {
  const fake = makeDifferentRepo();
  fake.repo.permissions = { admin: false };

  for (const args of [[], ["--check"]]) {
    const result = runSettings(fake, ...args);

    assert.equal(result.status, 2);
    assert.equal(result.stdout, "");
    assert.equal(result.stderr, "You need admin access to owner/example to see its settings.\n");
    assert.deepEqual(result.after.changes, []);
  }
});

test("if GitHub leaves out a setting, it stops before changing anything", () => {
  const fake = makeDifferentRepo();
  delete fake.repo.security_and_analysis;

  for (const args of [[], ["--check"]]) {
    const result = runSettings(fake, ...args);

    assert.equal(result.status, 2);
    assert.equal(result.stdout, "");
    assert.equal(
      result.stderr,
      'GitHub didn\'t say what "secret scanning" is set to in owner/example, so nothing was changed.\n',
    );
    assert.deepEqual(result.after.changes, []);
  }
});

test("a repo it can't read exits with 2, not the 1 that means a difference", () => {
  const result = runSettings(makeMatchingRepo(), "--check", "owner/missing");

  assert.equal(result.status, 2);
  assert.equal(result.stdout, "");
  assert.equal(
    result.stderr,
    "Couldn't read repos/owner/missing from GitHub: gh: Not Found (HTTP 404)\n",
  );
});

test("an error reading Dependabot alerts isn't taken to mean they're off", () => {
  const fake = makeMatchingRepo();
  fake.refused = ["GET repos/owner/example/vulnerability-alerts"];

  const result = runSettings(fake, "--check");

  assert.equal(result.status, 2);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /vulnerability-alerts from GitHub: gh: Forbidden \(HTTP 403\)/);
});

test("it changes what differs, and lists every setting", () => {
  const result = runSettings(makeDifferentRepo());

  assert.equal(result.status, 0, result.stderr);
  assert.equal(
    result.stdout,
    `Settings of owner/example:
ok       squash merging: on
changed  merge commits: on -> off
changed  rebase merging: on -> off
changed  auto-merge: on -> off
changed  squash commit title: COMMIT_OR_PR_TITLE -> PR_TITLE
changed  squash commit description: COMMIT_MESSAGES -> BLANK
changed  delete branches on merge: off -> on
changed  Projects: on -> off
changed  wiki: on -> off
changed  secret scanning: off -> on
changed  push protection: off -> on
changed  private vulnerability reporting: off -> on
changed  Dependabot alerts: off -> on
changed  default permissions for Actions: write -> read
Changed the settings of owner/example.
`,
  );
  assert.deepEqual({ ...result.after, changes: [] }, makeMatchingRepo());
});

test("a second run changes nothing", () => {
  const first = runSettings(makeDifferentRepo());

  const second = runSettings({ ...first.after, changes: [] });

  assert.equal(second.status, 0, second.stderr);
  assert.match(second.stdout, /Every setting matches in owner\/example\.\n$/);
  assert.deepEqual(second.after.changes, []);
});

test("it sends only the requests that something needs", () => {
  const fake = makeMatchingRepo();
  fake.repo.has_wiki = true;
  fake.alerts = false;

  const result = runSettings(fake);

  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(result.after.changes, [
    "PATCH repos/owner/example",
    "PUT repos/owner/example/vulnerability-alerts",
  ]);
});

test("if GitHub refuses the first change, it says that nothing was changed", () => {
  const fake = makeDifferentRepo();
  fake.refused = ["PATCH repos/owner/example"];

  const result = runSettings(fake);

  assert.equal(result.status, 2);
  assert.equal(result.stdout, "Settings of owner/example:\n");
  assert.equal(
    result.stderr,
    `Couldn't change these in owner/example: gh: Forbidden (HTTP 403)
  merge commits
  rebase merging
  auto-merge
  squash commit title
  squash commit description
  delete branches on merge
  Projects
  wiki
Nothing was changed.
`,
  );
});

test("if GitHub refuses a later change, a second run finishes the rest", () => {
  const fake = makeDifferentRepo();
  fake.refused = ["PUT repos/owner/example/vulnerability-alerts"];

  const first = runSettings(fake);

  assert.equal(first.status, 2);
  assert.match(first.stdout, /changed {2}private vulnerability reporting: off -> on\n$/);
  assert.equal(
    first.stderr,
    `Couldn't change these in owner/example: gh: Forbidden (HTTP 403)
  Dependabot alerts
The changes listed above were made. Once this is fixed, run it again to do the rest.
`,
  );

  const second = runSettings({ ...first.after, refused: [], changes: [] });

  assert.equal(second.status, 0, second.stderr);
  assert.deepEqual({ ...second.after, changes: [] }, makeMatchingRepo());
});

test("changing the permissions for Actions keeps whether they can open PRs", () => {
  for (const canOpen of [true, false]) {
    const fake = makeMatchingRepo();
    fake.workflow = {
      default_workflow_permissions: "write",
      can_approve_pull_request_reviews: canOpen,
    };

    const result = runSettings(fake);

    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(result.after.workflow, {
      default_workflow_permissions: "read",
      can_approve_pull_request_reviews: canOpen,
    });
  }
});

const skipped = `skipped  secret scanning: only set on public repos
skipped  push protection: only set on public repos
skipped  private vulnerability reporting: only set on public repos
`;

test("on a private repo, it lists what it skips and sets the rest", () => {
  const result = runSettings(makePrivate(makeDifferentRepo()));

  assert.equal(result.status, 0, result.stderr);
  assert.ok(result.stdout.includes(skipped), result.stdout);
  assert.match(result.stdout, /changed {2}Dependabot alerts: off -> on\n/);
  assert.deepEqual(
    { ...result.after, changes: [] },
    { ...makePrivate(makeMatchingRepo()), reporting: false },
  );
});

test("on a private repo, --check passes even though it skips some settings", () => {
  const result = runSettings(makePrivate(makeMatchingRepo()), "--check");

  assert.equal(result.status, 0, result.stderr);
  assert.ok(result.stdout.includes(skipped), result.stdout);
  assert.match(result.stdout, /Every other setting matches in owner\/example\.\n$/);
});

test("on a private repo, it skips those settings even if GitHub offers them", () => {
  const fake = makeDifferentRepo();
  fake.repo.private = true;

  const result = runSettings(fake);

  assert.equal(result.status, 0, result.stderr);
  assert.ok(result.stdout.includes(skipped), result.stdout);
  assert.deepEqual(
    result.after.repo.security_and_analysis,
    makeDifferentRepo().repo.security_and_analysis,
  );
});

test("it notes what it never changes, and --check still passes", () => {
  const fake = makeMatchingRepo();
  fake.workflow.can_approve_pull_request_reviews = true;
  fake.securityUpdates = true;
  fake.repo.description = null;
  fake.repo.topics = [];

  for (const args of [[], ["--check"]]) {
    const result = runSettings(fake, ...args);

    assert.equal(result.status, 0, result.stderr);
    assert.ok(
      result.stdout.endsWith(`Every setting matches in owner/example.

Not changed, but worth a look:
- Actions can create and approve PRs. Only a workflow that opens PRs with GitHub's built-in token needs that.
- Dependabot is set to open PRs with security fixes. If the repo uses Renovate, turn that off, or you get two PRs for each fix.
- The repo has no description.
- The repo has no topics.
`),
      result.stdout,
    );
    assert.deepEqual(result.after, fake);
  }
});

test("it uses the repo you name, or the one the folder belongs to", () => {
  for (const args of [[], ["owner/example"]]) {
    const result = runSettings(makeMatchingRepo(), "--check", ...args);

    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /in owner\/example\.\n$/);
  }
});

test("it explains arguments it can't use, and changes nothing", () => {
  const mistakes = [
    ["--chek"],
    ["example"],
    [""],
    ["owner/.."],
    ["https://github.com/owner/example"],
    ["owner/example", "owner/other"],
  ];
  for (const args of mistakes) {
    const result = runSettings(makeDifferentRepo(), ...args);

    assert.equal(result.status, 2, args.join(" "));
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /Usage: settings\.ts \[--check\] \[<owner>\/<repo>\]\n$/);
    assert.deepEqual(result.after.changes, []);
  }
});

test("in a clone of a fork, it uses the fork", () => {
  const fake = makeDifferentRepo();
  fake.remotes = {
    origin: "https://github.com/owner/example.git",
    upstream: "https://github.com/original/example.git",
  };

  const result = runSettings(fake);

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /^Settings of owner\/example:\n/);
});

test("in a folder without an origin, it asks for the repo's name", () => {
  const fake = makeDifferentRepo();
  fake.remotes = { upstream: "https://github.com/original/example.git" };

  const result = runSettings(fake);

  assert.equal(result.status, 2);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /no remote called "origin".*\nUsage: /);
  assert.deepEqual(result.after.changes, []);
});

test("in a clone from another GitHub server, it stops", () => {
  const fake = makeDifferentRepo();
  fake.remotes = { origin: "git@github.example.com:owner/example.git" };

  const result = runSettings(fake);

  assert.equal(result.status, 2);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /only works with github\.com, not github\.example\.com/);
  assert.deepEqual(result.after.changes, []);
});

test("it works when something makes gh print colors", () => {
  for (const name of ["CLICOLOR_FORCE", "GH_FORCE_TTY"]) {
    const fake = makeMatchingRepo();
    fake.env = { [name]: "1" };

    const result = runSettings(fake, "--check");

    assert.equal(result.status, 0, result.stderr);
  }
});

test("it always uses github.com, even if gh is set to another server", () => {
  const fake = makeDifferentRepo();
  fake.env = { GH_HOST: "github.example.com" };

  const result = runSettings(fake, "owner/example");

  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual({ ...result.after, changes: [], env: {} }, makeMatchingRepo());
});

test("if GitHub's answer is lost, it doesn't claim that nothing was changed", () => {
  const fake = makeDifferentRepo();
  fake.dropped = ["PATCH repos/owner/example"];

  const result = runSettings(fake);

  assert.equal(result.status, 2);
  assert.match(
    result.stderr,
    / {2}wiki\nThese may have been changed anyway\. To see, run it with --check\.\n$/,
  );
  assert.equal(result.after.repo.has_wiki, false);
});
