import assert from "node:assert/strict";
import {
  chmodSync,
  existsSync,
  lstatSync,
  readFileSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";

import { formatRecord } from "./record.ts";
import { commit, git, makeKit, makeRepo, readFiles, runScript } from "./test-repos.ts";

test("show prints a file as received, from any folder in the repo", () => {
  const { kit } = makeKit();
  const version = commit(kit, "Add a profile", { "profiles/example/files/notes.md": "Old\n" });
  commit(kit, "Change it", { "profiles/example/files/notes.md": "New\n" });
  const repo = makeRepo();
  commit(repo, "Apply the profile", {
    ".repo-kit.yml": `profiles:\n  example: ${version}\n`,
    "docs/guide.md": "Guide\n",
  });

  const result = runScript(kit, join(repo, "docs"), "show", "example", "files/notes.md");

  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, "Old\n");
});

test("show --version prints a file at the version you name", () => {
  const { github, kit } = makeKit();
  commit(github, "Add a profile", { "profiles/example/files/notes.md": "Old\n" });
  git(github, "tag", "v1.0.0");
  commit(github, "Change it", { "profiles/example/files/notes.md": "New\n" });
  git(github, "tag", "v1.1.0");
  git(kit, "fetch", "--quiet");
  const repo = makeRepo();
  commit(repo, "Apply the profile", { ".repo-kit.yml": "profiles:\n  example: v1.0.0\n" });

  const result = runScript(kit, repo, "show", "example", "files/notes.md", "--version", "v1.1.0");

  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, "New\n");
});

test("show --version works in a repo without a record", () => {
  const { github, kit } = makeKit();
  commit(github, "Add a profile", { "profiles/example/files/notes.md": "Notes\n" });
  git(github, "tag", "v1.0.0");

  const args = ["show", "example", "files/notes.md", "--version", "v1.0.0"];
  const result = runScript(kit, makeRepo(), ...args);

  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, "Notes\n");
});

test("show fetches a recorded version it doesn't have yet", () => {
  const { github, kit } = makeKit();
  commit(github, "Add a profile", { "profiles/example/files/notes.md": "Notes\n" });
  git(github, "tag", "v1.0.0");
  const repo = makeRepo();
  commit(repo, "Apply the profile", { ".repo-kit.yml": "profiles:\n  example: v1.0.0\n" });

  const result = runScript(kit, repo, "show", "example", "files/notes.md");

  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, "Notes\n");
});

const mistakes = [
  { problem: "no command", args: [], error: /Usage:/ },
  {
    problem: "a command it doesn't know",
    args: ["shwo", "example", "files/notes.md"],
    error: /Usage:/,
  },
  {
    problem: "a profile that isn't in the record",
    args: ["show", "other", "files/notes.md"],
    error: /"other" isn't in this repo's \.repo-kit\.yml/,
  },
  {
    problem: "a recorded version that doesn't exist",
    args: ["show", "example", "files/notes.md"],
    error: /no version "1\.0\.0"/,
  },
  {
    problem: "--version without a version",
    args: ["show", "example", "files/notes.md", "--version"],
    error: /Usage:/,
  },
  { problem: "two profiles at once", args: ["apply", "example", "other"], error: /Usage:/ },
  {
    problem: "two files at once",
    args: ["show", "example", "files/notes.md", "files/other.md"],
    error: /Usage:/,
  },
  {
    problem: "--overwrite with show",
    args: ["show", "example", "files/notes.md", "--overwrite", "notes.md"],
    error: /Usage:/,
  },
  {
    problem: "--keep with show",
    args: ["show", "example", "files/notes.md", "--keep", "notes.md"],
    error: /Usage:/,
  },
  {
    problem: "checking a profile that isn't in the record",
    args: ["check", "other"],
    error: /"other" isn't in this repo's \.repo-kit\.yml/,
  },
  { problem: "a name with a space", args: ["apply", "my profile"], error: /spaces or slashes/ },
  { problem: "a name with a slash", args: ["apply", "example/"], error: /spaces or slashes/ },
  { problem: "a name with a dot first", args: ["update", "./example"], error: /spaces or slashes/ },
  { problem: "checking two profiles", args: ["check", "example", "other"], error: /Usage:/ },
  { problem: "--version with check", args: ["check", "--version", "v2.0.0"], error: /Usage:/ },
  { problem: "--overwrite with check", args: ["check", "--overwrite", "a.md"], error: /Usage:/ },
  { problem: "--keep with check", args: ["check", "--keep", "a.md"], error: /Usage:/ },
];

for (const { problem, args, error } of mistakes) {
  test(`explains ${problem}`, () => {
    const { kit } = makeKit();
    const repo = makeRepo();
    commit(repo, "Apply a profile", { ".repo-kit.yml": "profiles:\n  example: 1.0.0\n" });

    assertExplains(runScript(kit, repo, ...args), error);
  });
}

test("explains a repo without a record", () => {
  const { kit } = makeKit();

  const result = runScript(kit, makeRepo(), "show", "example", "files/notes.md");

  assertExplains(result, /has no \.repo-kit\.yml/);
});

test("explains a folder that isn't in a git repo", () => {
  const { kit } = makeKit();

  const result = runScript(kit, dirname(kit), "show", "example", "files/notes.md");

  assertExplains(result, /isn't in a git repo/);
});

function assertExplains(result: ReturnType<typeof runScript>, error: RegExp): void {
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, error);
  assert.doesNotMatch(result.stderr, /\n +at /);
}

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

function isRunnable(file: string): boolean {
  return (statSync(file).mode & 0o100) !== 0;
}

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

test("check lists the files that differ from what each profile copied", () => {
  const { github, kit } = makeKit();
  commit(github, "Add two profiles", {
    "profiles/example/profile.md": "# Example\n",
    "profiles/example/files/changed.md": "From the profile\n",
    "profiles/example/files/deleted.md": "From the profile\n",
    "profiles/example/files/same.md": "From the profile\n",
    "profiles/other/profile.md": "# Other\n",
    "profiles/other/files/notes.md": "From the profile\n",
  });
  git(github, "tag", "v1.0.0");
  commit(github, "Change a file later", { "profiles/other/files/notes.md": "Newer\n" });
  git(github, "tag", "v1.1.0");
  const repo = makeRepo();
  commit(repo, "Apply both profiles, then change some files", {
    ".repo-kit.yml": "profiles:\n  example: v1.0.0\n  other: v1.0.0\n",
    "changed.md": "Our own\n",
    "notes.md": "From the profile\n",
    "same.md": "From the profile\n",
  });

  const result = runScript(kit, repo, "check");

  assert.equal(result.status, 0, result.stderr);
  assert.equal(
    result.stdout,
    `example at v1.0.0:
  changed.md (changed)
  deleted.md (deleted)
other at v1.0.0:
  no differences
`,
  );
});

test("check looks at only the profile you name", () => {
  const { github, kit } = makeKit();
  commit(github, "Add two profiles", {
    "profiles/example/profile.md": "# Example\n",
    "profiles/example/files/notes.md": "Notes\n",
    "profiles/other/profile.md": "# Other\n",
    "profiles/other/files/settings.json": "{}\n",
  });
  git(github, "tag", "v1.0.0");
  const repo = makeRepo();
  commit(repo, "Apply both profiles, then delete their files", {
    ".repo-kit.yml": "profiles:\n  example: v1.0.0\n  other: v1.0.0\n",
  });

  const result = runScript(kit, repo, "check", "other");

  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, "other at v1.0.0:\n  settings.json (deleted)\n");
});

test("check leaves out a one-time profile's files", () => {
  const { github, kit } = makeKit();
  commit(github, "Add two profiles", {
    "profiles/example/profile.md": "# Example\n",
    "profiles/example/files/notes.md": "Notes\n",
    "profiles/outline/profile.md": "---\none-time: true\n---\n\n# Outline\n",
    "profiles/outline/files/README.md": "Write about your project here\n",
  });
  git(github, "tag", "v1.0.0");
  const repo = makeRepo();
  commit(repo, "Apply both profiles, then change their files", {
    ".repo-kit.yml": "profiles:\n  example: v1.0.0\n  outline: v1.0.0\n",
    "README.md": "Our own\n",
    "notes.md": "Our own\n",
  });

  const result = runScript(kit, repo, "check");

  assert.equal(result.status, 0, result.stderr);
  assert.equal(
    result.stdout,
    `example at v1.0.0:
  notes.md (changed)
outline at v1.0.0:
  one-time, so its files aren't checked
`,
  );
});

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

test("update copies what repo-kit changed, and keeps what the repo changed", () => {
  const { github, kit } = makeKit();
  commit(github, "Add a profile", {
    "profiles/example/profile.md": "# Example\n",
    "profiles/example/files/deleted-here.md": "Old\n",
    "profiles/example/files/changed-here.md": "Old\n",
    "profiles/example/files/changed-in-kit.md": "Old\n",
    "profiles/example/files/same.md": "Old\n",
  });
  git(github, "tag", "v1.0.0");
  commit(github, "Change one file and add another", {
    "profiles/example/files/added-in-kit.md": "New\n",
    "profiles/example/files/changed-in-kit.md": "New\n",
  });
  git(github, "tag", "v1.1.0");
  const repo = makeRepo();
  commit(repo, "Apply the profile, then change some files", {
    ".repo-kit.yml": formatRecord(new Map([["example", "v1.0.0"]])),
    "changed-here.md": "Our own\n",
    "changed-in-kit.md": "Old\n",
    "same.md": "Old\n",
  });

  const result = runScript(kit, repo, "update", "example");

  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(readFiles(repo), {
    ".repo-kit.yml": formatRecord(new Map([["example", "v1.1.0"]])),
    "added-in-kit.md": "New\n",
    "changed-here.md": "Our own\n",
    "changed-in-kit.md": "New\n",
    "same.md": "Old\n",
  });
  assert.equal(
    result.stdout,
    `Updated "example" from v1.0.0 to v1.1.0. Copied:
  added-in-kit.md
  changed-in-kit.md
Kept this repo's version of:
  changed-here.md
  deleted-here.md (deleted)
There may be more to do. To see what, run: show example profile.md
`,
  );
});

test("update says so if there's nothing to copy", () => {
  const { github, kit } = makeKit();
  commit(github, "Add a profile", {
    "profiles/example/profile.md": "# Example\n",
    "profiles/example/files/notes.md": "Notes\n",
  });
  git(github, "tag", "v1.0.0");
  commit(github, "Change only the instructions", {
    "profiles/example/profile.md": "# A better example\n",
  });
  git(github, "tag", "v1.1.0");
  const repo = makeRepo();
  commit(repo, "Apply the profile", {
    ".repo-kit.yml": formatRecord(new Map([["example", "v1.0.0"]])),
    "notes.md": "Notes\n",
  });

  const result = runScript(kit, repo, "update", "example");

  assert.equal(result.status, 0, result.stderr);
  assert.equal(
    result.stdout,
    `Updated "example" from v1.0.0 to v1.1.0. Nothing was copied.
There may be more to do. To see what, run: show example profile.md
`,
  );
});

test("update stops if both sides changed a file, and says how to compare", () => {
  const { kit, repo } = makeUpdateClashes();
  const before = readFiles(repo);

  const result = runScript(kit, repo, "update", "example");

  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.equal(
    result.stderr,
    `Nothing was changed, because both this repo and repo-kit have changed:
  added.md
  changed.md
  deleted.md (deleted)
For each file, add --overwrite <path> or --keep <path>.
To see the profile's versions, run:
  show example files/added.md --version v1.1.0
  show example files/changed.md --version v1.0.0
  show example files/changed.md --version v1.1.0
  show example files/deleted.md --version v1.0.0
  show example files/deleted.md --version v1.1.0
`,
  );
  assert.deepEqual(readFiles(repo), before);
});

test("update overwrites the files you choose", () => {
  const { kit, repo } = makeUpdateClashes();

  const args = ["added.md", "changed.md", "deleted.md"].flatMap((path) => ["--overwrite", path]);
  const result = runScript(kit, repo, "update", "example", ...args);

  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(readFiles(repo), {
    ".repo-kit.yml": formatRecord(new Map([["example", "v1.1.0"]])),
    "added.md": "New\n",
    "changed.md": "New\n",
    "deleted.md": "New\n",
    "safe.md": "New\n",
  });
  assert.equal(
    result.stdout,
    `Updated "example" from v1.0.0 to v1.1.0. Copied:
  added.md (overwritten)
  changed.md (overwritten)
  deleted.md
  safe.md
There may be more to do. To see what, run: show example profile.md
`,
  );
});

test("update keeps the files you choose", () => {
  const { kit, repo } = makeUpdateClashes();

  const args = ["added.md", "changed.md", "deleted.md"].flatMap((path) => ["--keep", path]);
  const result = runScript(kit, repo, "update", "example", ...args);

  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(readFiles(repo), {
    ".repo-kit.yml": formatRecord(new Map([["example", "v1.1.0"]])),
    "added.md": "Our own\n",
    "changed.md": "Our own\n",
    "safe.md": "New\n",
  });
  assert.equal(
    result.stdout,
    `Updated "example" from v1.0.0 to v1.1.0. Copied:
  safe.md
Kept this repo's version of:
  added.md
  changed.md
  deleted.md (deleted)
There may be more to do. To see what, run: show example profile.md
`,
  );
});

test("update never overwrites an uncommitted edit", () => {
  const { kit, repo } = makeUpdateClashes();
  writeFileSync(join(repo, "changed.md"), "Not committed\n");
  const before = readFiles(repo);

  const args = ["added.md", "changed.md", "deleted.md"].flatMap((path) => ["--overwrite", path]);
  const result = runScript(kit, repo, "update", "example", ...args);

  assertExplains(result, /aren't committed:\n {2}changed\.md\nCommit or move/);
  assert.deepEqual(readFiles(repo), before);
});

test("update does what you choose, even if only one side changed a file", () => {
  const { github, kit } = makeKit();
  commit(github, "Add a profile", {
    "profiles/example/profile.md": "# Example\n",
    "profiles/example/files/changed-here.md": "Old\n",
    "profiles/example/files/changed-in-kit.md": "Old\n",
  });
  git(github, "tag", "v1.0.0");
  commit(github, "Change a file", { "profiles/example/files/changed-in-kit.md": "New\n" });
  git(github, "tag", "v1.1.0");
  const repo = makeRepo();
  commit(repo, "Apply the profile, then change a file", {
    ".repo-kit.yml": formatRecord(new Map([["example", "v1.0.0"]])),
    "changed-here.md": "Our own\n",
    "changed-in-kit.md": "Old\n",
  });

  const args = ["--overwrite", "changed-here.md", "--keep", "changed-in-kit.md"];
  const result = runScript(kit, repo, "update", "example", ...args);

  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(readFiles(repo), {
    ".repo-kit.yml": formatRecord(new Map([["example", "v1.1.0"]])),
    "changed-here.md": "Old\n",
    "changed-in-kit.md": "Old\n",
  });
});

test("update lists files dropped from the profile, but never deletes them", () => {
  const { github, kit } = makeKit();
  commit(github, "Add a profile", {
    "profiles/example/profile.md": "# Example\n",
    "profiles/example/files/already-deleted.md": "Old\n",
    "profiles/example/files/dropped.md": "Old\n",
    "profiles/example/files/notes.md": "Old\n",
  });
  git(github, "tag", "v1.0.0");
  git(github, "rm", "--quiet", "profiles/example/files/already-deleted.md");
  git(github, "rm", "--quiet", "profiles/example/files/dropped.md");
  commit(github, "Drop two files");
  git(github, "tag", "v1.1.0");
  const repo = makeRepo();
  commit(repo, "Apply the profile, then delete a file", {
    ".repo-kit.yml": formatRecord(new Map([["example", "v1.0.0"]])),
    "dropped.md": "Old\n",
    "notes.md": "Old\n",
  });

  const result = runScript(kit, repo, "update", "example");

  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(readFiles(repo), {
    ".repo-kit.yml": formatRecord(new Map([["example", "v1.1.0"]])),
    "dropped.md": "Old\n",
    "notes.md": "Old\n",
  });
  assert.equal(
    result.stdout,
    `Updated "example" from v1.0.0 to v1.1.0. Nothing was copied.
No longer in the profile, so delete them if this repo doesn't need them:
  dropped.md
There may be more to do. To see what, run: show example profile.md
`,
  );
});

/** Makes a repo with three files that both it and the profile's new version changed. */
function makeUpdateClashes(): { kit: string; repo: string } {
  const { github, kit } = makeKit();
  commit(github, "Add a profile", {
    "profiles/example/profile.md": "# Example\n",
    "profiles/example/files/changed.md": "Old\n",
    "profiles/example/files/deleted.md": "Old\n",
    "profiles/example/files/safe.md": "Old\n",
  });
  git(github, "tag", "v1.0.0");
  commit(github, "Change every file, and add one", {
    "profiles/example/files/added.md": "New\n",
    "profiles/example/files/changed.md": "New\n",
    "profiles/example/files/deleted.md": "New\n",
    "profiles/example/files/safe.md": "New\n",
  });
  git(github, "tag", "v1.1.0");
  const repo = makeRepo();
  commit(repo, "Apply the profile, then change some files", {
    ".repo-kit.yml": formatRecord(new Map([["example", "v1.0.0"]])),
    "added.md": "Our own\n",
    "changed.md": "Our own\n",
    "safe.md": "Old\n",
  });

  return { kit, repo };
}

const updateMistakes = [
  {
    problem: "a profile that isn't applied yet",
    args: ["other"],
    error: /"other" isn't applied to this repo yet\. To apply it, run: apply other/,
  },
  { problem: "a one-time profile", args: ["outline"], error: /"outline" is one-time/ },
  {
    problem: "an older version",
    args: ["example", "--version", "v1.0.0"],
    error: /v1\.0\.0 is older than v1\.1\.0/,
  },
  {
    problem: "a mistyped path",
    args: ["example", "--overwrite", "ntoes.md"],
    error: /"example" has no files\/ntoes\.md/,
  },
  {
    problem: "a file in both options",
    args: ["example", "--overwrite", "notes.md", "--keep", "notes.md"],
    error: /both --overwrite and --keep for notes\.md/,
  },
  {
    problem: "keeping a file this repo never had",
    args: ["example", "--keep", "added.md"],
    error: /no added\.md to keep/,
  },
];

for (const { problem, args, error } of updateMistakes) {
  test(`update explains ${problem}`, () => {
    const { kit, repo } = makeRepoToUpdate();
    const before = readFiles(repo);

    const result = runScript(kit, repo, "update", ...args);

    assertExplains(result, error);
    assert.deepEqual(readFiles(repo), before);
  });
}

test("update says so if the repo already has that version", () => {
  const { kit, repo } = makeRepoToUpdate();
  const before = readFiles(repo);

  const result = runScript(kit, repo, "update", "example", "--version", "v1.1.0");

  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, '"example" is already at v1.1.0, so nothing was changed.\n');
  assert.deepEqual(readFiles(repo), before);
});

/** Makes a repo with two profiles at v1.1.0, when repo-kit also has v1.0.0 and v1.2.0. */
function makeRepoToUpdate(): { kit: string; repo: string } {
  const { github, kit } = makeKit();
  commit(github, "Add three profiles", {
    "profiles/example/profile.md": "# Example\n",
    "profiles/example/files/notes.md": "First\n",
    "profiles/other/profile.md": "# Other\n",
    "profiles/outline/profile.md": "---\none-time: true\n---\n\n# Outline\n",
    "profiles/outline/files/README.md": "Write about your project here\n",
  });
  git(github, "tag", "v1.0.0");
  commit(github, "Change a file", { "profiles/example/files/notes.md": "Second\n" });
  git(github, "tag", "v1.1.0");
  commit(github, "Change a file and add another", {
    "profiles/example/files/added.md": "Third\n",
    "profiles/example/files/notes.md": "Third\n",
  });
  git(github, "tag", "v1.2.0");
  const repo = makeRepo();
  commit(repo, "Apply two profiles", {
    ".repo-kit.yml": formatRecord(
      new Map([
        ["example", "v1.1.0"],
        ["outline", "v1.1.0"],
      ]),
    ),
    "README.md": "Our own\n",
    "notes.md": "Second\n",
  });

  return { kit, repo };
}

test("update lists the gaps still to fill in", () => {
  const { github, kit } = makeKit();
  commit(github, "Add a profile", {
    "profiles/example/profile.md": "# Example\n",
    "profiles/example/files/deleted.md": "# {{gap: the title}}\n",
    "profiles/example/files/notes.md": "# {{gap: the title}}\n\nSince {{gap: the year}}\n",
  });
  git(github, "tag", "v1.0.0");
  commit(github, "Add a file", {
    "profiles/example/files/added.md": "By {{gap: the author}}\n",
  });
  git(github, "tag", "v1.1.0");
  const repo = makeRepo();
  commit(repo, "Apply the profile, fill in one gap and delete a file", {
    ".repo-kit.yml": formatRecord(new Map([["example", "v1.0.0"]])),
    "notes.md": "# Our notes\n\nSince {{gap: the year}}\n",
  });

  const result = runScript(kit, repo, "update", "example");

  assert.equal(result.status, 0, result.stderr);
  assert.equal(
    result.stdout,
    `Updated "example" from v1.0.0 to v1.1.0. Copied:
  added.md
Kept this repo's version of:
  deleted.md (deleted)
  notes.md
Gaps to fill in:
  added.md, line 1: the author
  notes.md, line 3: the year
There may be more to do. To see what, run: show example profile.md
`,
  );
});

test("check lists the gaps still to fill in, even in a one-time profile", () => {
  const { github, kit } = makeKit();
  commit(github, "Add two profiles", {
    "profiles/example/profile.md": "# Example\n",
    "profiles/example/files/deleted.md": "# {{gap: the title}}\n",
    "profiles/example/files/notes.md": "# {{gap: the title}}\n",
    "profiles/outline/profile.md": "---\none-time: true\n---\n\n# Outline\n",
    "profiles/outline/files/README.md": "# {{gap: the project's name}}\n",
  });
  git(github, "tag", "v1.0.0");
  const repo = makeRepo();
  commit(repo, "Apply both profiles, then delete a file", {
    ".repo-kit.yml": formatRecord(
      new Map([
        ["example", "v1.0.0"],
        ["outline", "v1.0.0"],
      ]),
    ),
    "README.md": "# {{gap: the project's name}}\n",
    "notes.md": "# {{gap: the title}}\n",
  });

  const result = runScript(kit, repo, "check");

  assert.equal(result.status, 0, result.stderr);
  assert.equal(
    result.stdout,
    `example at v1.0.0:
  deleted.md (deleted)
  gap in notes.md, line 1: the title
outline at v1.0.0:
  one-time, so its files aren't checked
  gap in README.md, line 1: the project's name
`,
  );
});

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

test("check and update notice a file that the repo replaced with a link", () => {
  const { github, kit } = makeKit();
  commit(github, "Add a profile", {
    "profiles/example/profile.md": "# Example\n",
    "profiles/example/files/notes.md": "Old\n",
  });
  git(github, "tag", "v1.0.0");
  commit(github, "Change a file", { "profiles/example/files/notes.md": "New\n" });
  git(github, "tag", "v1.1.0");
  const repo = makeRepo();
  symlinkSync("moved.md", join(repo, "notes.md"));
  commit(repo, "Apply the profile, then move a file and link to it", {
    ".repo-kit.yml": formatRecord(new Map([["example", "v1.0.0"]])),
    "moved.md": "Old\n",
  });

  const checked = runScript(kit, repo, "check");
  const updated = runScript(kit, repo, "update", "example");

  assert.equal(checked.stdout, "example at v1.0.0:\n  notes.md (changed)\n");
  assertExplains(updated, /both this repo and repo-kit have changed:\n {2}notes\.md\n/);
  assert.equal(readFileSync(join(repo, "moved.md"), "utf8"), "Old\n");
});

/** Makes a repo where a file, a folder and a link are in the way of a profile's files. */
function makeBlockedRepo(): { kit: string; repo: string; outside: string } {
  const { github, kit } = makeKit();
  commit(github, "Add a profile", {
    "profiles/example/profile.md": "# Example\n",
    "profiles/example/files/a.md": "Old\n",
  });
  git(github, "tag", "v1.0.0");
  commit(github, "Change a file and add three", {
    "profiles/example/files/a.md": "New\n",
    "profiles/example/files/docs/guide.md": "New\n",
    "profiles/example/files/linked/guide.md": "New\n",
    "profiles/example/files/notes.md": "New\n",
  });
  git(github, "tag", "v1.1.0");
  const repo = makeRepo();
  const outside = makeRepo();
  symlinkSync(outside, join(repo, "linked"));
  commit(repo, "Our own files", { docs: "Our own\n", "notes.md/monday.md": "Our own\n" });

  return { kit, repo, outside };
}

const blockedMessage = `Nothing was changed, because something is in the way of:
  docs/guide.md: docs is a file, not a folder
  linked/guide.md: linked is a link, not a folder
  notes.md: this repo has a folder there
Move or rename what's in the way, or add --keep <path> to go without the profile's file.
`;
const keepBlocked = ["docs/guide.md", "linked/guide.md", "notes.md"].flatMap((path) => [
  "--keep",
  path,
]);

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

test("update stops before copying anything if something is in the way", () => {
  const { kit, repo, outside } = makeBlockedRepo();
  commit(repo, "Apply the profile", {
    ".repo-kit.yml": formatRecord(new Map([["example", "v1.0.0"]])),
    "a.md": "Old\n",
  });

  const stopped = runScript(kit, repo, "update", "example");

  assert.equal(stopped.status, 1);
  assert.equal(stopped.stderr, blockedMessage);
  assert.equal(readFileSync(join(repo, "a.md"), "utf8"), "Old\n");

  const updated = runScript(kit, repo, "update", "example", ...keepBlocked);

  assert.equal(updated.status, 0, updated.stderr);
  assert.equal(readFileSync(join(repo, "a.md"), "utf8"), "New\n");
  assert.equal(existsSync(join(outside, "guide.md")), false);
});

test("check and update leave a file that the repo replaced with a folder", () => {
  const { github, kit } = makeKit();
  commit(github, "Add a profile", {
    "profiles/example/profile.md": "# Example\n",
    "profiles/example/files/notes.md": "Notes\n",
  });
  git(github, "tag", "v1.0.0");
  commit(github, "Add a file", { "profiles/example/files/added.md": "Added\n" });
  git(github, "tag", "v1.1.0");
  const repo = makeRepo();
  commit(repo, "Apply the profile, then turn a file into a folder", {
    ".repo-kit.yml": formatRecord(new Map([["example", "v1.0.0"]])),
    "notes.md/monday.md": "Our own\n",
  });

  const checked = runScript(kit, repo, "check");
  const updated = runScript(kit, repo, "update", "example");

  assert.equal(checked.stdout, "example at v1.0.0:\n  notes.md: this repo has a folder there\n");
  assert.equal(updated.status, 0, updated.stderr);
  assert.match(
    updated.stdout,
    /Copied:\n {2}added\.md\nKept this repo's version of:\n {2}notes\.md\n/,
  );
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

/** Makes a repo at v1.0.0, when v1.1.0 only changes which files are runnable. */
function makeRunnableUpdate(): { kit: string; repo: string } {
  const { github, kit } = makeKit();
  commit(github, "Add a profile", {
    "profiles/example/profile.md": "# Example\n",
    "profiles/example/files/build.sh": "echo hi\n",
    "profiles/example/files/notes.md": "Notes\n",
  });
  chmodSync(join(github, "profiles/example/files/notes.md"), 0o755);
  commit(github, "Make the wrong file runnable");
  git(github, "tag", "v1.0.0");
  chmodSync(join(github, "profiles/example/files/notes.md"), 0o644);
  chmodSync(join(github, "profiles/example/files/build.sh"), 0o755);
  commit(github, "Make the right file runnable");
  git(github, "tag", "v1.1.0");
  const repo = makeRepo();
  writeFileSync(join(repo, "notes.md"), "Notes\n", { mode: 0o755 });
  commit(repo, "Apply the profile", {
    ".repo-kit.yml": formatRecord(new Map([["example", "v1.0.0"]])),
    "build.sh": "echo hi\n",
  });

  return { kit, repo };
}

test("update copies a change to whether a file is runnable", () => {
  const { kit, repo } = makeRunnableUpdate();

  const result = runScript(kit, repo, "update", "example");

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Copied:\n {2}build\.sh\n {2}notes\.md\n/);
  assert.equal(isRunnable(join(repo, "build.sh")), true);
  assert.equal(isRunnable(join(repo, "notes.md")), false);
});

test("check lists a file that's only runnable on one side, unless git ignores that", () => {
  const { kit, repo } = makeRunnableUpdate();
  chmodSync(join(repo, "build.sh"), 0o755);
  chmodSync(join(repo, "notes.md"), 0o644);

  const noticed = runScript(kit, repo, "check");
  git(repo, "config", "core.fileMode", "false");
  const ignored = runScript(kit, repo, "check");

  assert.equal(
    noticed.stdout,
    `example at v1.0.0:
  build.sh (runnable only in this repo)
  notes.md (runnable only in the profile)
`,
  );
  assert.equal(ignored.stdout, "example at v1.0.0:\n  no differences\n");
});

// Linux treats these as different names, so there the profile's files don't clash.
const ignoresCapitals = existsSync(import.meta.dirname.toUpperCase());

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

const gitRules = [
  { rule: "converts line endings", options: [], attributes: "* text=auto\n" },
  { rule: "uses longer hashes", options: ["--object-format=sha256"], attributes: "" },
];

for (const { rule, options, attributes } of gitRules) {
  test(`doesn't mistake an untouched file for a changed one if git ${rule}`, () => {
    const { github, kit } = makeKit();
    commit(github, "Add a profile", {
      "profiles/example/profile.md": "# Example\n",
      "profiles/example/files/run.bat": "echo old\r\n",
    });
    git(github, "tag", "v1.0.0");
    const repo = makeRepo(...options);
    commit(repo, "First commit", { ".gitattributes": attributes });
    const applied = runScript(kit, repo, "apply", "example");
    commit(repo, "Apply the profile");

    const checked = runScript(kit, repo, "check");
    commit(github, "Change a file", { "profiles/example/files/run.bat": "echo new\r\n" });
    git(github, "tag", "v1.1.0");
    const updated = runScript(kit, repo, "update", "example");

    assert.equal(applied.status, 0, applied.stderr);
    assert.equal(checked.stdout, "example at v1.0.0:\n  no differences\n");
    assert.equal(updated.status, 0, updated.stderr);
    assert.equal(readFileSync(join(repo, "run.bat"), "utf8"), "echo new\r\n");
  });
}

test("starts even if a folder above repo-kit has settings for older JavaScript", () => {
  const { github, kit } = makeKit();
  commit(github, "Add a profile", { "profiles/example/profile.md": "# Example\n" });
  writeFileSync(join(dirname(kit), "package.json"), '{ "type": "commonjs" }\n');

  const result = runScript(kit, makeRepo(), "apply", "example");

  assert.equal(result.status, 0, result.stderr);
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

test("update never says to delete a folder that the profile still uses", () => {
  const { github, kit } = makeKit();
  commit(github, "Add a profile", {
    "profiles/example/profile.md": "# Example\n",
    "profiles/example/files/docs": "Old\n",
  });
  git(github, "tag", "v1.0.0");
  git(github, "rm", "--quiet", "profiles/example/files/docs");
  commit(github, "Turn a file into a folder", { "profiles/example/files/docs/guide.md": "New\n" });
  git(github, "tag", "v1.1.0");
  const repo = makeRepo();
  commit(repo, "Apply the profile, then move the old file away", {
    ".repo-kit.yml": formatRecord(new Map([["example", "v1.0.0"]])),
  });

  const result = runScript(kit, repo, "update", "example");

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Copied:\n {2}docs\/guide\.md\n/);
  assert.doesNotMatch(result.stdout, /No longer in the profile/);
});

test("update and check use a file's real name", { skip: !ignoresCapitals }, () => {
  const { github, kit } = makeKit();
  commit(github, "Add a profile", {
    "profiles/example/profile.md": "# Example\n",
    "profiles/example/files/readme.md": "Old\n",
  });
  git(github, "tag", "v1.0.0");
  git(github, "mv", "profiles/example/files/readme.md", "profiles/example/files/README.md");
  commit(github, "Rename a file");
  git(github, "tag", "v1.1.0");
  const repo = makeRepo();
  commit(repo, "Apply the profile, then rename the file", {
    ".repo-kit.yml": formatRecord(new Map([["example", "v1.0.0"]])),
    "README.md": "Old\n",
  });

  const checked = runScript(kit, repo, "check");
  const updated = runScript(kit, repo, "update", "example");

  assert.equal(
    checked.stdout,
    "example at v1.0.0:\n  readme.md: this repo has README.md, not readme.md\n",
  );
  assert.equal(updated.status, 0, updated.stderr);
  assert.doesNotMatch(updated.stdout, /No longer in the profile/);
});

test("check says what is in the way of a file that was never copied", () => {
  const { kit, repo } = makeBlockedRepo();
  runScript(kit, repo, "apply", "example", ...keepBlocked);

  const result = runScript(kit, repo, "check");

  assert.equal(
    result.stdout,
    `example at v1.1.0:
  docs/guide.md: docs is a file, not a folder
  linked/guide.md: linked is a link, not a folder
  notes.md: this repo has a folder there
`,
  );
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

test("apply and update list the copied files that git ignores", () => {
  const { github, kit } = makeKit();
  commit(github, "Add a profile", {
    "profiles/example/profile.md": "# Example\n",
    "profiles/example/files/.vscode/settings.json": "{}\n",
    "profiles/example/files/notes.md": "Notes\n",
  });
  git(github, "tag", "v1.0.0");
  const repo = makeRepo();
  commit(repo, "Ignore a folder", { ".gitignore": ".vscode/\n" });
  const ignored = /needs `git add --force`:\n {2}\.vscode\/settings\.json\nThere may/;

  const applied = runScript(kit, repo, "apply", "example");
  commit(github, "Change a file", {
    "profiles/example/files/.vscode/settings.json": '{ "new": true }\n',
  });
  git(github, "tag", "v1.1.0");
  const updated = runScript(kit, repo, "update", "example");
  git(repo, "add", "--force", ".vscode/settings.json");
  commit(github, "Change it again", { "profiles/example/files/.vscode/settings.json": "[]\n" });
  git(github, "tag", "v1.2.0");
  const tracked = runScript(kit, repo, "update", "example");

  assert.match(applied.stdout, ignored);
  assert.match(updated.stdout, ignored);
  assert.equal(tracked.status, 0, tracked.stderr);
  assert.doesNotMatch(tracked.stdout, /--force/);
});
