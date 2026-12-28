import { spawnSync } from "node:child_process";
import { join } from "node:path";

import { expect, test } from "vite-plus/test";

// The profile's tests are written for `node --test`, so that they run in any repo. Vite+ leaves
// them out, so this runs them the same way as the profile's workflow.
test("the ai-label profile's own tests pass", () => {
  const { NODE_TEST_CONTEXT: _, ...env } = process.env;
  const result = spawnSync(
    process.execPath,
    ["--test", "--test-reporter=tap", ".github/scripts/*-test.mjs"],
    { cwd: join(import.meta.dirname, "../profiles/ai-label/files"), encoding: "utf8", env },
  );
  // With no test files, `node --test` can pass without testing anything.
  expect(result.stdout).toMatch(/^# pass [1-9]/m);
  expect(result.status, result.stdout + result.stderr).toBe(0);
});
