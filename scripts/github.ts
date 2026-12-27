// What the profiles' own scripts share: finding a repo on GitHub, and reading and changing it.
import { spawnSync } from "node:child_process";

export type Json = Record<string, unknown>;

type Result = { ok: boolean; output: string; error: string };

/** Runs a script. If it can't finish, it prints why and exits with 2. */
export function runMain(main: () => void): void {
  try {
    main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    // Not 1, which means that --check found a difference.
    process.exitCode = 2;
  }
}

/** Takes the repo's name from what was typed after the options, if there is one. */
export function readRepoName(positionals: string[]): string | undefined {
  const [name, ...extra] = positionals;
  if (extra.length > 0) {
    throw new Error("You can only name one repo.");
  }
  // An empty name is probably a variable that isn't set, so it doesn't mean this folder's repo.
  if (name !== undefined && !/^[\w-]+\/(?!\.{1,2}$)[\w.-]+$/.test(name)) {
    throw new Error(`"${name}" isn't a repo's name, such as "owner/repo".`);
  }

  return name;
}

/** Finds the repo that this folder's `origin` points to. */
export function findRepo(usage: string): string {
  const origin = run("git", ["remote", "get-url", "origin"]);
  if (!origin.ok) {
    throw new Error(
      `This folder has no remote called "origin", so say which repo you mean.\n${usage}`,
    );
  }

  // Given the address, because in a clone of a fork gh may choose the original repo instead.
  const address = origin.output.trim();
  const { ok, output, error } = gh(["repo", "view", address, "--json", "nameWithOwner,url"]);
  if (!ok) {
    throw new Error(`Couldn't find ${address} on GitHub, so say which repo you mean: ${error}`);
  }

  const { nameWithOwner, url } = JSON.parse(output) as { nameWithOwner: string; url: string };
  const { host } = new URL(url);
  if (host !== "github.com") {
    throw new Error(`This only works with github.com, not ${host}.`);
  }

  return nameWithOwner;
}

/** Reads a repo's details, and stops if you can't change its settings. */
export function readAsAdmin(name: string): { repo: string; details: Json } {
  const details = read(`repos/${name}`);
  // GitHub also finds a renamed repo by its old name, but only its new name is safe to change.
  const repo = String(details.full_name);
  if (pick(details, "permissions.admin") !== true) {
    throw new Error(`You need admin access to ${repo} to see its settings.`);
  }

  return { repo, details };
}

export function read<T = Json>(path: string): T {
  const { ok, output, error } = api(path);
  if (!ok) {
    throw new Error(`Couldn't read ${path} from GitHub: ${error}`);
  }

  return JSON.parse(output) as T;
}

/** Reads a list to its end. GitHub gives 100 items at most in one answer. */
export function readAll<T>(path: string): T[] {
  const items: T[] = [];
  for (let page = 1; ; page += 1) {
    const separator = path.includes("?") ? "&" : "?";
    const next = read<T[]>(`${path}${separator}per_page=100&page=${page}`);
    items.push(...next);
    if (next.length < 100) {
      return items;
    }
  }
}

/** Asks GitHub to change something. */
export function send(method: "PATCH" | "POST" | "PUT", path: string, body?: Json): Result {
  const args = ["--method", method];

  return body === undefined
    ? api(path, args)
    : api(path, [...args, "--input", "-"], JSON.stringify(body));
}

/** Runs `gh api`. It names the server, because gh may be set to use another one. */
export function api(path: string, args: string[] = [], input?: string): Result {
  return gh(["api", path, "--hostname", "github.com", ...args], input);
}

/** Explains a change that failed. `names` are the things it would have changed. */
export function explainFailure(
  repo: string,
  error: string,
  names: string[],
  isChanged: boolean,
): Error {
  // Without a clear refusal, such as if the connection dropped, only GitHub knows.
  const isRefused = /\(HTTP 4\d\d\)/.test(error);
  const outcome = isChanged
    ? "The changes listed above were made. Once this is fixed, run it again to do the rest."
    : "Nothing was changed.";

  return new Error(
    [
      `Couldn't change these in ${repo}: ${error}`,
      ...names.map((name) => `  ${name}`),
      isRefused ? outcome : "These may have been changed anyway. To see, run it with --check.",
    ].join("\n"),
  );
}

/** Gets a value from inside an object, such as "permissions.admin". */
export function pick(source: unknown, path: string): unknown {
  let value = source;
  for (const key of path.split(".")) {
    value = (value as Json | null | undefined)?.[key];
  }

  return value;
}

function gh(args: string[], input?: string): Result {
  return run("gh", args, input);
}

function run(command: "gh" | "git", args: string[], input?: string): Result {
  // These make gh add colors to its JSON, which then can't be read.
  const env = { ...process.env, CLICOLOR_FORCE: undefined, GH_FORCE_TTY: undefined };
  const { status, stdout, stderr, error } = spawnSync(command, args, {
    env,
    input,
    encoding: "utf8",
  });
  if (error) {
    throw new Error(`Couldn't run ${command}: ${error.message}`);
  }

  return { ok: status === 0, output: stdout, error: stderr.trim() };
}
