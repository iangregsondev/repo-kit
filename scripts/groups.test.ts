import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { test } from "vite-plus/test";

const kit = join(import.meta.dirname, "..");

test("every profile is in a group", () => {
  const inGroups = readProfilesInGroups();

  assert.deepEqual(
    listProfiles().filter((profile) => !inGroups.includes(profile)),
    [],
    "add these profiles to a group in docs/groups.md",
  );
});

test("every profile in a group exists", () => {
  const profiles = listProfiles();

  assert.deepEqual(
    readProfilesInGroups().filter((profile) => !profiles.includes(profile)),
    [],
    "remove these from docs/groups.md, or correct their names",
  );
});

test("every row in a group links to the profile it names", () => {
  assert.deepEqual(
    readRows().filter(
      (row) => !/^\| \[([^\]]+)\]\(\.\.\/profiles\/\1\/profile\.md\) +\|/.test(row),
    ),
    [],
    "start these rows of docs/groups.md with [<profile>](../profiles/<profile>/profile.md)",
  );
});

function listProfiles(): string[] {
  return readdirSync(join(kit, "profiles")).filter((name) =>
    existsSync(join(kit, "profiles", name, "profile.md")),
  );
}

/** Finds the profile that each row of the tables in `docs/groups.md` names. */
function readProfilesInGroups(): string[] {
  return readRows().map((row) => /^\| \[([^\]]+)\]/.exec(row)?.[1] ?? row);
}

/** Reads the tables' rows, without the headings and the lines below them. */
function readRows(): string[] {
  const page = readFileSync(join(kit, "docs/groups.md"), "utf8");

  return page.split("\n").filter((line) => line.startsWith("|") && !/^\| (Profile |-)/.test(line));
}
