import assert from "node:assert/strict";

import { test } from "vite-plus/test";

import { readProfileFile } from "./profile.ts";
import { commit, makeKit } from "./test-repos.ts";

test("reads a profile's file as it was at a version", () => {
  const { kit } = makeKit();
  const version = commit(kit, "Add a profile", { "profiles/example/files/notes.md": "Old\n" });
  commit(kit, "Change it", { "profiles/example/files/notes.md": "New\n" });

  const content = readProfileFile(kit, version, "example", "files/notes.md");

  assert.equal(content.toString(), "Old\n");
});

test("reads a file that isn't text without changing it", () => {
  const { kit } = makeKit();
  const image = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0xff, 0x0a]);
  const version = commit(kit, "Add a profile", { "profiles/example/files/logo.png": image });

  assert.deepEqual(readProfileFile(kit, version, "example", "files/logo.png"), image);
});

test("stops on a profile that doesn't exist at that version", () => {
  const { kit } = makeKit();
  const version = commit(kit, "Before the profile");
  commit(kit, "Add a profile", { "profiles/example/files/notes.md": "Notes\n" });

  assert.throws(
    () => readProfileFile(kit, version, "example", "files/notes.md"),
    new RegExp(`no profile "example" at version ${version}`),
  );
});

test("stops on a path the profile doesn't have", () => {
  const { kit } = makeKit();
  const version = commit(kit, "Add a profile", { "profiles/example/files/notes.md": "Notes\n" });

  assert.throws(
    () => readProfileFile(kit, version, "example", "files/note.md"),
    /profile "example" has no file "files\/note\.md"/,
  );
});
