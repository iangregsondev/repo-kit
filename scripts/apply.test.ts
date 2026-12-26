import assert from "node:assert/strict";
import {
  chmodSync,
  existsSync,
  lstatSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

import { test } from "vite-plus/test";

import { formatRecord } from "./record.ts";
import {
  assertExplains,
  blockedMessage,
  commit,
  git,
  ignoresCapitals,
  isRunnable,
  keepBlocked,
  makeBlockedRepo,
  makeKit,
  makeRepo,
  readFiles,
  runScript,
} from "./test-repos.ts";

test("apply copies a profile's files and records it", () => {
  const { github, kit } = makeKit();
  commit(github, "Add a profile", {
    "profiles/example/profile.md": "# Example\n",
    "profiles/example/files/.github/workflows/check.yml": "on: push\n",
    "profiles/example/files/notes.md": "Notes\n",
    "profiles/example/parts/section.md": "## Section\n",
  });
  git(github, "tag", "v1.0.0");
  const repo = makeRepo();

  const result = runScript(kit, repo, "apply", "example");

  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(readFiles(repo), {
    ".github/workflows/check.yml": "on: push\n",
    ".repo-kit.yml": formatRecord(new Map([["example", "v1.0.0"]])),
    "notes.md": "Notes\n",
  });
  assert.equal(
    result.stdout,
    `Applied "example" at v1.0.0. Copied:
  .github/workflows/check.yml
  notes.md
There may be more to do. To see what, run: show example profile.md
`,
  );
});

test("apply records a profile without files, and keeps the others", () => {
  const { github, kit } = makeKit();
  commit(github, "Add a profile", { "profiles/settings/profile.md": "# Settings\n" });
  git(github, "tag", "v1.0.0");
  const repo = makeRepo();
  commit(repo, "Apply another", { ".repo-kit.yml": "profiles:\n  example: v0.9.0\n" });

  const result = runScript(kit, repo, "apply", "settings");

  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(readFiles(repo), {
    ".repo-kit.yml": formatRecord(
      new Map([
        ["example", "v0.9.0"],
        ["settings", "v1.0.0"],
      ]),
    ),
  });
  assert.equal(
    result.stdout,
    `Applied "settings" at v1.0.0. It has no files to copy.
There may be more to do. To see what, run: show settings profile.md
`,
  );
});

test("apply stops on a profile that's already recorded", () => {
  const { github, kit } = makeKit();
  commit(github, "Add a profile", { "profiles/example/files/notes.md": "Notes\n" });
  const repo = makeRepo();
  commit(repo, "Apply the profile, then edit it", {
    ".repo-kit.yml": "profiles:\n  example: v1.0.0\n",
    "notes.md": "Our own notes\n",
  });
  const before = readFiles(repo);

  const result = runScript(kit, repo, "apply", "example");

  assertExplains(result, /already applied.*update example/);
  assert.deepEqual(readFiles(repo), before);
});

test("apply stops on a folder without a profile.md", () => {
  const { github, kit } = makeKit();
  commit(github, "Add a folder", { "profiles/example/files/notes.md": "Notes\n" });
  const repo = makeRepo();

  const result = runScript(kit, repo, "apply", "example");

  assertExplains(result, /"example" has no profile\.md/);
  assert.deepEqual(readFiles(repo), {});
});

test("apply keeps a script runnable", () => {
  const { github, kit } = makeKit();
  commit(github, "Add a profile", {
    "profiles/example/profile.md": "# Example\n",
    "profiles/example/files/notes.md": "Notes\n",
    "profiles/example/files/run.sh": "#!/bin/sh\n",
  });
  chmodSync(join(github, "profiles/example/files/run.sh"), 0o755);
  commit(github, "Make the script runnable");
  const repo = makeRepo();

  const result = runScript(kit, repo, "apply", "example");

  assert.equal(result.status, 0, result.stderr);
  assert.equal(isRunnable(join(repo, "run.sh")), true);
  assert.equal(isRunnable(join(repo, "notes.md")), false);
});

test("apply stops before copying anything if a file clashes", () => {
  const { github, kit } = makeKit();
  commit(github, "Add a profile", {
    "profiles/example/profile.md": "# Example\n",
    "profiles/example/files/different.md": "From the profile\n",
    "profiles/example/files/missing.md": "Missing\n",
    "profiles/example/files/same.md": "Same\n",
  });
  git(github, "tag", "v1.0.0");
  const repo = makeRepo();
  commit(repo, "Our own files", { "different.md": "Our own\n", "same.md": "Same\n" });
  const before = readFiles(repo);

  const result = runScript(kit, repo, "apply", "example");

  assert.equal(result.status, 1);
  assert.equal(
    result.stderr,
    `Nothing was changed, because this repo has its own version of:
  different.md
For each file, add --overwrite <path> or --keep <path>.
To see the profile's version, run: show example files/<path> --version v1.0.0
`,
  );
  assert.deepEqual(readFiles(repo), before);
});

test("apply overwrites or keeps each clashing file, as you decide", () => {
  const { kit, repo } = makeClashes();

  const args = ["apply", "example", "--overwrite", "first.md", "--keep", "second.md"];
  const result = runScript(kit, repo, ...args);

  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(readFiles(repo), {
    ".repo-kit.yml": formatRecord(new Map([["example", "v1.0.0"]])),
    "first.md": "From the profile\n",
    "missing.md": "From the profile\n",
    "second.md": "Our own\n",
  });
  assert.equal(
    result.stdout,
    `Applied "example" at v1.0.0. Copied:
  first.md (overwritten)
  missing.md
Kept this repo's version of:
  second.md
There may be more to do. To see what, run: show example profile.md
`,
  );
});

test("apply still stops if you decide about only some of the clashes", () => {
  const { kit, repo } = makeClashes();
  const before = readFiles(repo);

  const result = runScript(kit, repo, "apply", "example", "--overwrite", "first.md");

  assertExplains(result, /its own version of:\n {2}second\.md\nFor each file/);
  assert.deepEqual(readFiles(repo), before);
});

test("apply says so if you keep every file", () => {
  const { github, kit } = makeKit();
  commit(github, "Add a profile", {
    "profiles/example/profile.md": "# Example\n",
    "profiles/example/files/notes.md": "From the profile\n",
  });
  git(github, "tag", "v1.0.0");
  const repo = makeRepo();
  commit(repo, "Our own notes", { "notes.md": "Our own\n" });

  const result = runScript(kit, repo, "apply", "example", "--keep", "notes.md");

  assert.equal(result.status, 0, result.stderr);
  assert.equal(
    result.stdout,
    `Applied "example" at v1.0.0. Nothing was copied.
Kept this repo's version of:
  notes.md
There may be more to do. To see what, run: show example profile.md
`,
  );
});

const uncommitted = [
  { problem: "an uncommitted edit", prepare: () => {} },
  { problem: "a staged edit", prepare: (repo: string) => git(repo, "add", "first.md") },
  {
    problem: "an edit git was told to hide",
    prepare: (repo: string) => git(repo, "update-index", "--skip-worktree", "first.md"),
  },
  {
    problem: "a file git doesn't track",
    prepare: (repo: string) => {
      git(repo, "rm", "--cached", "first.md");
      git(repo, "commit", "--quiet", "--message", "Stop tracking a file");
    },
  },
  {
    problem: "a file git ignores",
    prepare: (repo: string) => {
      git(repo, "rm", "--cached", "first.md");
      commit(repo, "Ignore a file", { ".gitignore": "first.md\n" });
    },
  },
];

for (const { problem, prepare } of uncommitted) {
  test(`apply never overwrites ${problem}`, () => {
    const { kit, repo } = makeClashes();
    writeFileSync(join(repo, "first.md"), "Not committed\n");
    prepare(repo);
    const before = readFiles(repo);

    const args = ["apply", "example", "--overwrite", "first.md", "--overwrite", "second.md"];
    const result = runScript(kit, repo, ...args);

    assertExplains(result, /aren't committed:\n {2}first\.md\nCommit or move/);
    assert.deepEqual(readFiles(repo), before);
  });
}

test("apply ignores Windows line endings only if git converts them", () => {
  const { github, kit } = makeKit();
  commit(github, "Add a profile", {
    "profiles/example/profile.md": "# Example\n",
    "profiles/example/files/notes.md": "One\nTwo\n",
  });
  git(github, "tag", "v1.0.0");
  const repo = makeRepo();
  commit(repo, "The same notes, from Windows", { "notes.md": "One\r\nTwo\r\n" });

  assertExplains(runScript(kit, repo, "apply", "example"), /its own version of:\n {2}notes\.md/);

  git(repo, "config", "core.autocrlf", "true");
  const result = runScript(kit, repo, "apply", "example");

  assert.equal(result.status, 0, result.stderr);
});

const wrongDecisions = [
  {
    problem: "a mistyped path after --overwrite",
    args: ["--overwrite", "frist.md"],
    error: /"example" has no files\/frist\.md/,
  },
  {
    problem: "a mistyped path after --keep",
    args: ["--keep", "frist.md"],
    error: /"example" has no files\/frist\.md/,
  },
  {
    problem: "a file in both options",
    args: ["--overwrite", "first.md", "--keep", "first.md"],
    error: /both --overwrite and --keep for first\.md/,
  },
  {
    problem: "keeping a file this repo doesn't have",
    args: ["--keep", "missing.md"],
    error: /no missing\.md to keep/,
  },
];

for (const { problem, args, error } of wrongDecisions) {
  test(`apply explains ${problem}`, () => {
    const { kit, repo } = makeClashes();
    const before = readFiles(repo);

    const result = runScript(kit, repo, "apply", "example", ...args);

    assertExplains(result, error);
    assert.deepEqual(readFiles(repo), before);
  });
}

test("apply lists the gaps still to fill in", () => {
  const { github, kit } = makeKit();
  commit(github, "Add a profile", {
    "profiles/example/profile.md": "# Example\n",
    "profiles/example/files/check.yml": "run: echo ${{ github.actor }}\n",
    "profiles/example/files/notes.md": "# {{gap: the project's name}}\n",
    "profiles/example/files/page.md":
      "# {{gap: the title}}\n\nBy {{gap:the author}}, since {{gap: the year}}\n",
  });
  git(github, "tag", "v1.0.0");
  const repo = makeRepo();
  commit(repo, "Our own notes", { "notes.md": "# Our own\n\n{{gap: what it's for}}\n" });

  const result = runScript(kit, repo, "apply", "example", "--keep", "notes.md");

  assert.equal(result.status, 0, result.stderr);
  assert.equal(
    result.stdout,
    `Applied "example" at v1.0.0. Copied:
  check.yml
  page.md
Kept this repo's version of:
  notes.md
Gaps to fill in:
  notes.md, line 3: what it's for
  page.md, line 1: the title
  page.md, line 3: the author
  page.md, line 3: the year
There may be more to do. To see what, run: show example profile.md
`,
  );
});

/** Makes a profile with three files, and a repo that has its own version of two of them. */
function makeClashes(): { kit: string; repo: string } {
  const { github, kit } = makeKit();
  commit(github, "Add a profile", {
    "profiles/example/profile.md": "# Example\n",
    "profiles/example/files/first.md": "From the profile\n",
    "profiles/example/files/missing.md": "From the profile\n",
    "profiles/example/files/second.md": "From the profile\n",
  });
  git(github, "tag", "v1.0.0");
  const repo = makeRepo();
  commit(repo, "Our own files", { "first.md": "Our own\n", "second.md": "Our own\n" });

  return { kit, repo };
}

const wrongTops = [
  { problem: "a value that isn't true", top: "---\none-time: yes\n---\n" },
  { problem: "a mistyped name", top: "---\nonetime: true\n---\n" },
  { problem: "no closing line", top: "---\none-time: true\n" },
  { problem: "a space after the first line", top: "--- \none-time: true\n---\n" },
  { problem: "a hidden mark before the first line", top: "\uFEFF---\none-time: true\n---\n" },
];

for (const { problem, top } of wrongTops) {
  test(`apply stops if the top of profile.md has ${problem}`, () => {
    const { github, kit } = makeKit();
    commit(github, "Add a profile", {
      "profiles/outline/profile.md": `${top}\n# Outline\n`,
      "profiles/outline/files/README.md": "Write about your project here\n",
    });
    git(github, "tag", "v1.0.0");
    const repo = makeRepo();

    const result = runScript(kit, repo, "apply", "outline");

    assertExplains(result, /outline\/profile\.md .*"one-time: true"/);
    assert.deepEqual(readFiles(repo), {});
  });
}

test("apply treats a link as the repo's own version, and never writes through it", () => {
  const { github, kit } = makeKit();
  commit(github, "Add a profile", {
    "profiles/example/profile.md": "# Example\n",
    "profiles/example/files/kept.md": "From the profile\n",
    "profiles/example/files/replaced.md": "From the profile\n",
  });
  git(github, "tag", "v1.0.0");
  const repo = makeRepo();
  const missing = join(makeRepo(), "missing.md");
  symlinkSync(missing, join(repo, "kept.md"));
  symlinkSync("ours.md", join(repo, "replaced.md"));
  commit(repo, "Our own file, and two links", { "ours.md": "Our own\n" });

  const stopped = runScript(kit, repo, "apply", "example");

  assertExplains(stopped, /its own version of:\n {2}kept\.md\n {2}replaced\.md\n/);
  assert.equal(existsSync(missing), false);

  const args = ["--keep", "kept.md", "--overwrite", "replaced.md"];
  const applied = runScript(kit, repo, "apply", "example", ...args);

  assert.equal(applied.status, 0, applied.stderr);
  assert.equal(lstatSync(join(repo, "kept.md")).isSymbolicLink(), true);
  assert.equal(existsSync(missing), false);
  assert.equal(lstatSync(join(repo, "replaced.md")).isFile(), true);
  assert.equal(readFileSync(join(repo, "replaced.md"), "utf8"), "From the profile\n");
  assert.equal(readFileSync(join(repo, "ours.md"), "utf8"), "Our own\n");
});

test("apply stops before copying anything if something is in the way", () => {
  const { kit, repo, outside } = makeBlockedRepo();

  const stopped = runScript(kit, repo, "apply", "example");

  assert.equal(stopped.status, 1);
  assert.equal(stopped.stderr, blockedMessage);
  assert.equal(existsSync(join(repo, "a.md")), false);

  const applied = runScript(kit, repo, "apply", "example", ...keepBlocked);

  assert.equal(applied.status, 0, applied.stderr);
  assert.equal(readFileSync(join(repo, "a.md"), "utf8"), "New\n");
  assert.equal(readFileSync(join(repo, "docs"), "utf8"), "Our own\n");
  assert.equal(existsSync(join(outside, "guide.md")), false);
});

test("apply treats a file that's only runnable on one side as a clash", () => {
  const { github, kit } = makeKit();
  commit(github, "Add a profile", {
    "profiles/example/profile.md": "# Example\n",
    "profiles/example/files/build.sh": "echo hi\n",
    "profiles/example/files/notes.md": "Notes\n",
  });
  chmodSync(join(github, "profiles/example/files/build.sh"), 0o755);
  commit(github, "Make a script runnable");
  git(github, "tag", "v1.0.0");
  const repo = makeRepo();
  writeFileSync(join(repo, "notes.md"), "Notes\n", { mode: 0o755 });
  commit(repo, "The same files", { "build.sh": "echo hi\n" });

  const stopped = runScript(kit, repo, "apply", "example");

  assertExplains(
    stopped,
    /of:\n {2}build\.sh \(runnable only in the profile\)\n {2}notes\.md \(runnable only in this repo\)\n/,
  );

  const args = ["--overwrite", "build.sh", "--overwrite", "notes.md"];
  const applied = runScript(kit, repo, "apply", "example", ...args);

  assert.equal(applied.status, 0, applied.stderr);
  assert.equal(isRunnable(join(repo, "build.sh")), true);
  assert.equal(isRunnable(join(repo, "notes.md")), false);
});

test("apply stops if a name only differs in its capitals", { skip: !ignoresCapitals }, () => {
  const { github, kit } = makeKit();
  commit(github, "Add a profile", {
    "profiles/example/profile.md": "# Example\n",
    "profiles/example/files/README.md": "From the profile\n",
    "profiles/example/files/docs/guide.md": "From the profile\n",
  });
  git(github, "tag", "v1.0.0");
  const repo = makeRepo();
  commit(repo, "Our own files", { "Docs/ours.md": "Our own\n", "readme.md": "Our own\n" });

  const stopped = runScript(kit, repo, "apply", "example", "--overwrite", "README.md");

  assertExplains(
    stopped,
    /in the way of:\n {2}README\.md: this repo has readme\.md, not README\.md\n {2}docs\/guide\.md: this repo has Docs, not docs\n/,
  );

  git(repo, "mv", "readme.md", "README.md");
  git(repo, "commit", "--quiet", "--message", "Rename the readme");
  const args = ["--overwrite", "README.md", "--keep", "docs/guide.md"];
  const applied = runScript(kit, repo, "apply", "example", ...args);

  assert.equal(applied.status, 0, applied.stderr);
  assert.deepEqual(readFiles(repo), {
    ".repo-kit.yml": formatRecord(new Map([["example", "v1.0.0"]])),
    "Docs/ours.md": "Our own\n",
    "README.md": "From the profile\n",
  });
});

test("apply stops on a link inside a profile", () => {
  const { github, kit } = makeKit();
  commit(github, "Add a profile", {
    "profiles/example/profile.md": "# Example\n",
    "profiles/example/files/a.md": "Notes\n",
  });
  symlinkSync("a.md", join(github, "profiles/example/files/b.md"));
  commit(github, "Add a link");
  git(github, "tag", "v1.0.0");
  const repo = makeRepo();

  const result = runScript(kit, repo, "apply", "example");

  assertExplains(result, /"example" has a link, files\/b\.md, at version v1\.0\.0/);
  assert.deepEqual(readFiles(repo), {});
});

test("apply overwrites or keeps a committed file with Windows line endings", () => {
  const { github, kit } = makeKit();
  commit(github, "Add a profile", {
    "profiles/example/profile.md": "# Example\n",
    "profiles/example/files/kept.md": "The same\n",
    "profiles/example/files/replaced.md": "From the profile\n",
  });
  git(github, "tag", "v1.0.0");
  const repo = makeRepo();
  commit(repo, "Our own", { "kept.md": "The same\r\n", "replaced.md": "Our own\r\n" });
  git(repo, "config", "core.autocrlf", "true");

  const args = ["--overwrite", "replaced.md", "--keep", "kept.md"];
  const result = runScript(kit, repo, "apply", "example", ...args);

  assert.equal(result.status, 0, result.stderr);
  assert.match(
    result.stdout,
    /Copied:\n {2}replaced\.md \(overwritten\)\nKept .*:\n {2}kept\.md\n/,
  );
  assert.equal(readFileSync(join(repo, "kept.md"), "utf8"), "The same\r\n");
  assert.equal(readFileSync(join(repo, "replaced.md"), "utf8"), "From the profile\n");
});
