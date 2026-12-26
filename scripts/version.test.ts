import assert from "node:assert/strict";
import { join } from "node:path";

import { test } from "vite-plus/test";

import { commit, git, makeKit } from "./test-repos.ts";
import { chooseVersion } from "./version.ts";

test("without releases, picks the newest commit on GitHub's main", () => {
  const { github, kit } = makeKit();
  const newest = commit(github, "Add a profile");
  commit(kit, "Not on GitHub");

  assert.equal(chooseVersion(kit), newest);
});

test("ignores the repo a git hook is running in", () => {
  const { github, kit } = makeKit();
  const newest = git(github, "rev-parse", "main");

  process.env.GIT_DIR = join(github, ".git");
  try {
    assert.equal(chooseVersion(kit), newest);
  } finally {
    delete process.env.GIT_DIR;
  }
});

test("picks the newest release, even when main has newer commits", () => {
  const { github, kit } = makeKit();
  git(github, "tag", "v1.9.0");
  commit(github, "Add a profile");
  git(github, "tag", "v1.10.0");
  commit(github, "Not released yet");

  assert.equal(chooseVersion(kit), "v1.10.0");
});

test("only counts version tags on main as releases", () => {
  const { github, kit } = makeKit();
  git(github, "tag", "1.0.0");
  git(github, "tag", "something-else@3.0.0");
  git(github, "switch", "--quiet", "--create", "experiment");
  commit(github, "Not on main");
  git(github, "tag", "2.0.0");

  assert.equal(chooseVersion(kit), "1.0.0");
});

test("uses a release you name", () => {
  const { github, kit } = makeKit();
  git(github, "tag", "v1.0.0");
  commit(github, "Add a profile");
  git(github, "tag", "v1.1.0");

  assert.equal(chooseVersion(kit, "v1.0.0"), "v1.0.0");
});

test("turns a commit you name into its full hash", () => {
  const { github, kit } = makeKit();
  const wanted = commit(github, "Add a profile");
  commit(github, "Add another profile");

  assert.equal(chooseVersion(kit, wanted.slice(0, 10)), wanted);
});

test("stops on a commit that isn't on GitHub's main", () => {
  const { kit } = makeKit();
  const local = commit(kit, "Not on GitHub");

  assert.throws(() => chooseVersion(kit, local), /isn't on GitHub's main/);
});

test("stops on a version that doesn't exist", () => {
  const { kit } = makeKit();

  assert.throws(() => chooseVersion(kit, "9.9.9"), /no version "9\.9\.9"/);
});

test("offline, warns and uses the newest version it already has", () => {
  const { kit } = makeKit();
  const known = git(kit, "rev-parse", "origin/main");
  git(kit, "remote", "set-url", "origin", join(kit, "missing"));

  const warnings: string[] = [];
  const realWarn = console.warn;
  console.warn = (message: string) => warnings.push(message);
  try {
    assert.equal(chooseVersion(kit), known);
  } finally {
    console.warn = realWarn;
  }

  assert.equal(warnings.length, 1);
  assert.match(warnings[0] ?? "", /couldn't reach GitHub/);
});
