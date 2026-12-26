import assert from "node:assert/strict";
import { existsSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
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
  makeRunnableUpdate,
  readFiles,
  runScript,
} from "./test-repos.ts";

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

test("update copies a change to whether a file is runnable", () => {
  const { kit, repo } = makeRunnableUpdate();

  const result = runScript(kit, repo, "update", "example");

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Copied:\n {2}build\.sh\n {2}notes\.md\n/);
  assert.equal(isRunnable(join(repo, "build.sh")), true);
  assert.equal(isRunnable(join(repo, "notes.md")), false);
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
