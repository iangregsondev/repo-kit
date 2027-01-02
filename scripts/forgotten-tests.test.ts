import { spawnSync } from "node:child_process";
import { join } from "node:path";

import { expect, test } from "vite-plus/test";

import { commit, makeRepo } from "./test-repos.ts";

const script = join(
  import.meta.dirname,
  "../profiles/nx/files/.github/scripts/forgotten-tests.mjs",
);

test("a test file fails the check if its project has no test task", () => {
  const repo = makeRepo();
  commit(repo, "Add a package", { "packages/a/src/a.test.ts": "" });

  const result = findForgottenTests(repo, {
    a: { root: "packages/a", targets: { build: {} } },
  });

  expect(result.stderr).toContain("packages/a/src/a.test.ts");
  expect(result.status).toBe(1);
});

test("a test file outside every project fails the check", () => {
  const repo = makeRepo();
  commit(repo, "Add a script", { "scripts/build.test.ts": "" });

  const result = findForgottenTests(repo, {
    a: { root: "packages/a", targets: { test: {} } },
  });

  expect(result.stderr).toContain("outside every project");
  expect(result.stderr).toContain("scripts/build.test.ts");
  expect(result.status).toBe(1);
});

test("the closest project decides, if the root is a project too", () => {
  const repo = makeRepo();
  commit(repo, "Add a script and a package", {
    "scripts/build.test.ts": "",
    "packages/a/src/a.test.ts": "",
  });

  const result = findForgottenTests(repo, {
    root: { root: ".", targets: { test: {} } },
    a: { root: "packages/a", targets: {} },
  });

  expect(result.stderr).not.toContain("scripts/build.test.ts");
  expect(result.stderr).toContain("packages/a/src/a.test.ts");
  expect(result.status).toBe(1);
});

test("the check passes if a task runs every test file", () => {
  const repo = makeRepo();
  commit(repo, "Add a package and some notes", {
    "packages/a/src/a.test.ts": "",
    "docs/notes.test.md": "",
  });

  const result = findForgottenTests(repo, {
    a: { root: "packages/a", targets: { test: {} } },
  });

  expect(result.stdout + result.stderr).toBe("");
  expect(result.status).toBe(0);
});

type Project = { root: string; targets: Record<string, object> };

/** Runs the script in a repo, with the projects in the form that `nx graph --print` gives. */
function findForgottenTests(repo: string, projects: Record<string, Project>) {
  const nodes = Object.fromEntries(
    Object.entries(projects).map(([name, data]) => [name, { name, data }]),
  );

  return spawnSync(process.execPath, [script], {
    cwd: repo,
    encoding: "utf8",
    env: { PATH: process.env.PATH },
    input: JSON.stringify({ graph: { nodes } }),
  });
}
