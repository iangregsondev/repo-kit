import { execFileSync } from "node:child_process";

/** Runs git in a folder, and returns its output as text. Throws if git fails. */
export function git(folder: string, ...args: string[]): string {
  return gitBytes(folder, ...args)
    .toString()
    .trim();
}

/** Like `git`, but returns the output exactly as it is, for a file's content. */
export function gitBytes(folder: string, ...args: string[]): Buffer {
  return run(folder, args);
}

/** Like `git`, but gives git some text or bytes to read. */
export function gitWithInput(folder: string, input: string | Buffer, ...args: string[]): string {
  return run(folder, args, input).toString().trim();
}

function run(folder: string, args: string[], input?: string | Buffer): Buffer {
  // A git hook sets these to its own repo, and git would use them instead of `folder`.
  const env = {
    ...process.env,
    GIT_DIR: undefined,
    GIT_WORK_TREE: undefined,
    GIT_INDEX_FILE: undefined,
    GIT_OBJECT_DIRECTORY: undefined,
    GIT_COMMON_DIR: undefined,
  };

  return execFileSync("git", ["-C", folder, ...args], { env, input, maxBuffer: Infinity });
}
