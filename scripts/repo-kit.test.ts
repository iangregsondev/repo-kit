import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { test } from "vite-plus/test";

import { assertExplains, commit, git, makeKit, makeRepo, runScript } from "./test-repos.ts";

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
