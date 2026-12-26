import assert from "node:assert/strict";
import { chmodSync } from "node:fs";
import { join } from "node:path";

import { test } from "vite-plus/test";

import { formatRecord } from "./record.ts";
import {
  commit,
  git,
  keepBlocked,
  makeBlockedRepo,
  makeKit,
  makeRepo,
  makeRunnableUpdate,
  runScript,
} from "./test-repos.ts";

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
