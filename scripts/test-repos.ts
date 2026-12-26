import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach } from "vite-plus/test";

import { formatRecord } from "./record.ts";

// Leaves out the settings of whoever runs the tests, and of any git hook they run in.
const env = {
  PATH: process.env.PATH,
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_AUTHOR_NAME: "Test",
  GIT_AUTHOR_EMAIL: "test@example.com",
  GIT_COMMITTER_NAME: "Test",
  GIT_COMMITTER_EMAIL: "test@example.com",
};

const folders: string[] = [];

afterEach(() => {
  for (const folder of folders.splice(0)) {
    rmSync(folder, { recursive: true, force: true });
  }
});

/** Runs git in a folder, and returns its output. */
export function git(folder: string, ...args: string[]): string {
  return execFileSync("git", ["-C", folder, ...args], { env, encoding: "utf8" }).trim();
}

/** Writes files, if any, and commits them. Returns the commit's full hash. */
export function commit(
  folder: string,
  message: string,
  files: Record<string, string | Uint8Array> = {},
): string {
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, path)), { recursive: true });
    writeFileSync(join(folder, path), content);
  }

  git(folder, "add", "--all");
  git(folder, "commit", "--quiet", "--allow-empty", "--message", message);

  return git(folder, "rev-parse", "HEAD");
}

/** Makes a pretend repo-kit: `kit` is the local copy, and `github` is where it was cloned from. */
export function makeKit(): { github: string; kit: string } {
  const root = makeFolder();
  const github = join(root, "github");
  const kit = join(root, "kit");
  git(root, "init", "--quiet", "--initial-branch=main", github);
  commit(github, "First commit");
  git(root, "clone", "--quiet", github, kit);

  return { github, kit };
}

/** Makes a pretend repo to set up with repo-kit. `options` are extra ones for `git init`. */
export function makeRepo(...options: string[]): string {
  const repo = makeFolder();
  git(repo, "init", "--quiet", "--initial-branch=main", ...options);

  return repo;
}

/** Reads every file in a repo, by its path. */
export function readFiles(repo: string): Record<string, string> {
  const paths = git(repo, "ls-files", "--cached", "--others", "-z").split("\0").filter(Boolean);

  return Object.fromEntries(paths.map((path) => [path, readFileSync(join(repo, path), "utf8")]));
}

/** Runs the real script from a pretend repo-kit, in a folder of the repo being set up. */
export function runScript(kit: string, folder: string, ...args: string[]) {
  cpSync(import.meta.dirname, join(kit, "scripts"), { recursive: true });
  cpSync(join(import.meta.dirname, "..", "package.json"), join(kit, "package.json"));
  const script = join(kit, "scripts", "repo-kit.ts");

  return spawnSync(process.execPath, [script, ...args], { cwd: folder, env, encoding: "utf8" });
}

export function assertExplains(result: ReturnType<typeof runScript>, error: RegExp): void {
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, error);
  assert.doesNotMatch(result.stderr, /\n +at /);
}

export function isRunnable(file: string): boolean {
  return (statSync(file).mode & 0o100) !== 0;
}

/** Makes a repo where a file, a folder and a link are in the way of a profile's files. */
export function makeBlockedRepo(): { kit: string; repo: string; outside: string } {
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

export const blockedMessage = `Nothing was changed, because something is in the way of:
  docs/guide.md: docs is a file, not a folder
  linked/guide.md: linked is a link, not a folder
  notes.md: this repo has a folder there
Move or rename what's in the way, or add --keep <path> to go without the profile's file.
`;

export const keepBlocked = ["docs/guide.md", "linked/guide.md", "notes.md"].flatMap((path) => [
  "--keep",
  path,
]);

/** Makes a repo at v1.0.0, when v1.1.0 only changes which files are runnable. */
export function makeRunnableUpdate(): { kit: string; repo: string } {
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

// Linux treats these as different names, so there the profile's files don't clash.
export const ignoresCapitals = existsSync(import.meta.dirname.toUpperCase());

function makeFolder(): string {
  const folder = mkdtempSync(join(tmpdir(), "repo-kit-test-"));
  folders.push(folder);

  return folder;
}
