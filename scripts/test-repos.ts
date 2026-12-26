import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach } from "node:test";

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

function makeFolder(): string {
  const folder = mkdtempSync(join(tmpdir(), "repo-kit-test-"));
  folders.push(folder);

  return folder;
}
