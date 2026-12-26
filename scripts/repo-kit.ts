import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  type Stats,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join } from "node:path";
import { parseArgs } from "node:util";

import { git, gitWithInput } from "./git.ts";
import { isOneTime, listProfileFiles, type ProfileFile, readProfileFile } from "./profile.ts";
import { formatRecord, parseRecord } from "./record.ts";
import { chooseVersion, findCommit, isOlder } from "./version.ts";

const kit = join(import.meta.dirname, "..");
const usage = `Usage:
  repo-kit.ts apply <profile> [--version <version>] [--overwrite <path>]... [--keep <path>]...
  repo-kit.ts check [<profile>]
  repo-kit.ts show <profile> <path> [--version <version>]
  repo-kit.ts update <profile> [--version <version>] [--overwrite <path>]... [--keep <path>]...`;

function main(): void {
  const { positionals, values } = readArguments();
  const [command, profile, path, ...extra] = positionals;
  const hasDecisions = values.overwrite !== undefined || values.keep !== undefined;
  const hasOptions = Object.keys(values).length > 0;
  if (profile !== undefined && !/^[^\s/\\.][^\s/\\]*$/.test(profile)) {
    throw new Error(
      `"${profile}" can't be a profile. Use its folder's name, which has no spaces or slashes and doesn't start with a dot`,
    );
  }

  if (command === "apply" && profile && path === undefined) {
    apply(profile, values);
  } else if (command === "check" && path === undefined && !hasOptions) {
    check(profile);
  } else if (command === "show" && profile && path && extra.length === 0 && !hasDecisions) {
    show(profile, path, values.version);
  } else if (command === "update" && profile && path === undefined) {
    update(profile, values);
  } else {
    throw new Error(usage);
  }
}

function readArguments() {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        version: { type: "string" },
        overwrite: { type: "string", multiple: true },
        keep: { type: "string", multiple: true },
      },
    });
  } catch (error) {
    throw new Error(`${(error as Error).message}\n${usage}`);
  }
}

type CopyOptions = { version?: string; overwrite?: string[]; keep?: string[] };

function apply(profile: string, options: CopyOptions): void {
  const { version: wanted, overwrite = [], keep = [] } = options;
  const repo = findRepo();
  const recordFile = join(repo, ".repo-kit.yml");
  const record = existsSync(recordFile) ? readRecord(repo) : new Map<string, string>();
  if (record.has(profile)) {
    throw new Error(
      `The profile "${profile}" is already applied. To update it, run: update ${profile}`,
    );
  }

  const version = chooseVersion(kit, wanted);
  const files = readNewFiles(repo, version, profile);

  const canKeep = (path: string) => isInRepo(repo, path) || findBlocker(repo, path) !== undefined;
  checkDecisions(options, { profile, version, files, canKeep });
  stopIfBlocked(
    repo,
    files.filter(({ path }) => !keep.includes(path)),
  );

  const clashes = files
    .filter((file) => {
      const ours = readState(repo, file.path);
      const differs = ours !== undefined && !isSame(ours, file);
      return differs || findBlocker(repo, file.path) !== undefined;
    })
    .map(({ path }) => path);
  const undecided = clashes.filter((path) => !overwrite.includes(path) && !keep.includes(path));
  if (undecided.length > 0) {
    throw new Error(
      [
        "Nothing was changed, because this repo has its own version of:",
        ...files
          .filter(({ path }) => undecided.includes(path))
          .map((file) => `  ${file.path}${runnableNote(repo, file)}`),
        "For each file, add --overwrite <path> or --keep <path>.",
        `To see the profile's version, run: show ${profile} files/<path> --version ${version}`,
      ].join("\n"),
    );
  }

  const kept = files.map(({ path }) => path).filter((path) => keep.includes(path));
  const overwritten = clashes.filter((path) => !kept.includes(path));
  stopIfUncommitted(repo, overwritten);

  const copied = files.filter(({ path }) => !kept.includes(path));
  copyFiles(repo, copied);

  // Last, so a copy that fails partway isn't recorded.
  writeFileSync(recordFile, formatRecord(record.set(profile, version)));

  report(profile, {
    done: `Applied "${profile}" at ${version}.`,
    copied: copied.map(({ path }) => (overwritten.includes(path) ? `${path} (overwritten)` : path)),
    kept,
    dropped: [],
    ignored: findIgnored(repo, copied),
    gaps: findGaps(repo, files),
    nothingCopied: files.length === 0 ? "It has no files to copy." : "Nothing was copied.",
  });
}

function update(profile: string, options: CopyOptions): void {
  const { version: wanted, overwrite = [], keep = [] } = options;
  const repo = findRepo();
  const record = readRecord(repo);
  if (!record.has(profile)) {
    throw new Error(
      `The profile "${profile}" isn't applied to this repo yet. To apply it, run: apply ${profile}`,
    );
  }

  const oldVersion = recordedVersion(profile);
  const newVersion = chooseVersion(kit, wanted);
  const oldFiles = readFilesToCopy(repo, oldVersion, profile);
  const oldStates = new Map(oldFiles.map((file) => [file.path, file]));
  const newFiles = readNewFiles(repo, newVersion, profile);

  if (isOneTime(kit, newVersion, profile)) {
    throw new Error(
      `The profile "${profile}" is one-time: its files are meant to be rewritten, so they're never updated`,
    );
  }
  if (isOlder(kit, newVersion, oldVersion)) {
    throw new Error(`${newVersion} is older than ${oldVersion}, which this repo already has`);
  }
  // A file this repo deleted can be kept too, which leaves it deleted.
  const canKeep = (path: string) =>
    isInRepo(repo, path) || oldStates.has(path) || findBlocker(repo, path) !== undefined;
  checkDecisions(options, { profile, version: newVersion, files: newFiles, canKeep });
  if (newVersion === oldVersion) {
    console.log(`"${profile}" is already at ${newVersion}, so nothing was changed.`);
    return;
  }

  // A file that repo-kit hasn't changed is only copied if you choose to overwrite it.
  const mayBeCopied = newFiles.filter(
    (file) =>
      !keep.includes(file.path) &&
      (!isSame(file, oldStates.get(file.path)) || overwrite.includes(file.path)),
  );
  stopIfBlocked(repo, mayBeCopied);

  const copied: FileToCopy[] = [];
  const overwritten: string[] = [];
  const kept: string[] = [];
  const clashes: string[] = [];
  const showCommands: string[] = [];
  for (const file of newFiles) {
    const { path } = file;
    const old = oldStates.get(path);
    const ours = readState(repo, path);
    const isDeleted = ours === undefined && old !== undefined;
    const label = isDeleted ? `${path} (deleted)` : path;

    if (isSame(ours, file)) {
      continue;
    } else if (keep.includes(path)) {
      kept.push(label);
    } else if (isSame(ours, old)) {
      copied.push(file);
    } else if (overwrite.includes(path)) {
      copied.push(file);
      if (ours !== undefined) {
        overwritten.push(path);
      }
    } else if (isSame(file, old)) {
      kept.push(label);
    } else {
      clashes.push(`${label}${runnableNote(repo, file)}`);
      const versions = old === undefined ? [newVersion] : [oldVersion, newVersion];
      for (const version of versions) {
        showCommands.push(`show ${profile} files/${path} --version ${version}`);
      }
    }
  }
  if (clashes.length > 0) {
    throw new Error(
      [
        "Nothing was changed, because both this repo and repo-kit have changed:",
        ...clashes.map((label) => `  ${label}`),
        "For each file, add --overwrite <path> or --keep <path>.",
        "To see the profile's versions, run:",
        ...showCommands.map((command) => `  ${command}`),
      ].join("\n"),
    );
  }
  stopIfUncommitted(repo, overwritten);

  copyFiles(repo, copied);

  // Last, so an update that fails partway isn't recorded.
  writeFileSync(join(repo, ".repo-kit.yml"), formatRecord(record.set(profile, newVersion)));

  const newPaths = newFiles.map(({ path }) => path);
  // If something blocks a path, what's there now isn't the dropped file, so it's never listed.
  const dropped = oldFiles
    .map(({ path }) => path)
    .filter((path) => !newPaths.includes(path) && isInRepo(repo, path))
    .filter((path) => findBlocker(repo, path) === undefined);

  report(profile, {
    done: `Updated "${profile}" from ${oldVersion} to ${newVersion}.`,
    copied: copied.map(({ path }) => (overwritten.includes(path) ? `${path} (overwritten)` : path)),
    kept,
    dropped,
    ignored: findIgnored(repo, copied),
    gaps: findGaps(repo, newFiles),
    nothingCopied: "Nothing was copied.",
  });
}

function check(only?: string): void {
  const repo = findRepo();
  const profiles = only === undefined ? readRecord(repo).keys() : [only];
  for (const profile of profiles) {
    const version = recordedVersion(profile);
    const files = readFilesToCopy(repo, version, profile);
    const differences = isOneTime(kit, version, profile)
      ? ["one-time, so its files aren't checked"]
      : listDifferences(repo, files);
    const gaps = findGaps(repo, files).map((gap) => `gap in ${gap}`);

    console.log(`${profile} at ${version}:`);
    for (const line of [...differences, ...gaps]) {
      console.log(`  ${line}`);
    }
  }
}

function listDifferences(repo: string, files: FileToCopy[]): string[] {
  const differences: string[] = [];
  for (const file of files) {
    const blocker = findBlocker(repo, file.path);
    const ours = readState(repo, file.path);
    if (blocker !== undefined) {
      differences.push(`${file.path}: ${blocker}`);
    } else if (ours === undefined) {
      differences.push(`${file.path} (deleted)`);
    } else if (ours.hash !== file.hash) {
      differences.push(`${file.path} (changed)${runnableNote(repo, file)}`);
    } else if (!isSame(ours, file)) {
      differences.push(`${file.path}${runnableNote(repo, file)}`);
    }
  }

  return differences.length > 0 ? differences : ["no differences"];
}

type FileToCopy = ProfileFile & { hash: string; content: Buffer };

/** Reads the files to copy now. Stops if `profile.md` is missing or has a mistake. */
function readNewFiles(repo: string, version: string, profile: string): FileToCopy[] {
  if (!listProfileFiles(kit, version, profile).some(({ path }) => path === "profile.md")) {
    throw new Error(`"${profile}" has no profile.md at version ${version}, so it isn't a profile`);
  }
  // Stops on a mistake in profile.md now, instead of in every check after it's recorded.
  isOneTime(kit, version, profile);

  return readFilesToCopy(repo, version, profile);
}

/** Reads the files in a profile's `files/`, each with the path it's copied to. */
function readFilesToCopy(repo: string, version: string, profile: string): FileToCopy[] {
  return listProfileFiles(kit, version, profile)
    .filter((file) => file.path.startsWith("files/"))
    .map(({ path: from, runnable }) => {
      const path = from.slice("files/".length);
      const content = readProfileFile(kit, version, profile, from);
      // Hashed by this repo's rules, such as for line endings, so it matches the repo's own files.
      const hash = gitWithInput(repo, content, "hash-object", `--path=${path}`, "--stdin");

      return { path, runnable, hash, content };
    });
}

function copyFiles(repo: string, files: FileToCopy[]): void {
  for (const { path, content, runnable } of files) {
    const target = join(repo, path);
    mkdirSync(dirname(target), { recursive: true });
    if (isLink(target)) {
      rmSync(target);
    }
    writeFileSync(target, content);
    // Overwriting a file doesn't change whether it's runnable, so set that too.
    chmodSync(target, runnable ? 0o755 : statSync(target).mode & 0o666);
  }
}

type Result = {
  done: string;
  copied: string[];
  kept: string[];
  dropped: string[];
  ignored: string[];
  gaps: string[];
  nothingCopied: string;
};

/** Prints what `apply` or `update` did. */
function report(profile: string, result: Result): void {
  const { done, copied, kept, dropped, ignored, gaps, nothingCopied } = result;
  console.log(`${done} ${copied.length > 0 ? "Copied:" : nothingCopied}`);
  for (const line of copied) {
    console.log(`  ${line}`);
  }
  if (kept.length > 0) {
    console.log("Kept this repo's version of:");
    for (const line of kept) {
      console.log(`  ${line}`);
    }
  }
  if (dropped.length > 0) {
    console.log("No longer in the profile, so delete them if this repo doesn't need them:");
    for (const line of dropped) {
      console.log(`  ${line}`);
    }
  }
  if (ignored.length > 0) {
    console.log("Git ignores these files here, so adding them needs `git add --force`:");
    for (const line of ignored) {
      console.log(`  ${line}`);
    }
  }
  if (gaps.length > 0) {
    console.log("Gaps to fill in:");
    for (const line of gaps) {
      console.log(`  ${line}`);
    }
  }
  console.log(`There may be more to do. To see what, run: show ${profile} profile.md`);
}

/** Lists the files that git would leave out of a commit, such as because of `.gitignore`. */
function findIgnored(repo: string, files: ProfileFile[]): string[] {
  if (files.length === 0) {
    return [];
  }

  const options = ["--others", "--ignored", "--exclude-standard", "-z"];
  const paths = files.map(({ path }) => path);

  return git(repo, "--literal-pathspecs", "ls-files", ...options, "--", ...paths)
    .split("\0")
    .filter(Boolean);
}

/** Lists the gaps still in a profile's files, as those files are in the repo now. */
function findGaps(repo: string, files: ProfileFile[]): string[] {
  const gaps: string[] = [];
  const existing = files.filter(({ path }) => look(join(repo, path))?.isFile());
  for (const { path } of existing) {
    const lines = readFileSync(join(repo, path), "utf8").split("\n");
    for (const [index, line] of lines.entries()) {
      for (const [, hint] of line.matchAll(/\{\{\s*gap:\s*(.*?)\s*\}\}/g)) {
        gaps.push(`${path}, line ${index + 1}: ${hint}`);
      }
    }
  }

  return gaps;
}

type Copy = {
  profile: string;
  version: string;
  files: FileToCopy[];
  canKeep: (path: string) => boolean;
};

/** Stops if `--overwrite` or `--keep` was given a path it can't be used for. */
function checkDecisions(
  { overwrite = [], keep = [] }: CopyOptions,
  { profile, version, files, canKeep }: Copy,
): void {
  for (const path of [...overwrite, ...keep]) {
    if (!files.some((file) => file.path === path)) {
      throw new Error(`"${profile}" has no files/${path} at version ${version}`);
    }
    if (overwrite.includes(path) && keep.includes(path)) {
      throw new Error(`You gave both --overwrite and --keep for ${path}, so choose one`);
    }
    if (keep.includes(path) && !canKeep(path)) {
      throw new Error(`This repo has no ${path} to keep`);
    }
  }
}

/** Stops if something in the repo, such as a folder with a file's name, blocks any of these files. */
function stopIfBlocked(repo: string, files: ProfileFile[]): void {
  const blocked: string[] = [];
  for (const { path } of files) {
    const blocker = findBlocker(repo, path);
    if (blocker !== undefined) {
      blocked.push(`  ${path}: ${blocker}`);
    }
  }
  if (blocked.length > 0) {
    throw new Error(
      [
        "Nothing was changed, because something is in the way of:",
        ...blocked,
        "Move or rename what's in the way, or add --keep <path> to go without the profile's file.",
      ].join("\n"),
    );
  }
}

/** Says what stops a file being copied to a path, if anything does. */
function findBlocker(repo: string, path: string): string | undefined {
  const parts = path.split("/");
  for (let count = 1; count < parts.length; count++) {
    const parent = parts.slice(0, count).join("/");
    const found = look(join(repo, parent));
    if (found === undefined) {
      return undefined;
    }
    const otherName = findOtherName(join(repo, parent));
    if (otherName !== undefined) {
      return `this repo has ${otherName}, not ${basename(parent)}`;
    }
    if (!found.isDirectory()) {
      // A link can lead outside the repo, so a file is never copied through one.
      return `${parent} is a ${found.isSymbolicLink() ? "link" : "file"}, not a folder`;
    }
  }

  const otherName = findOtherName(join(repo, path));
  if (otherName !== undefined) {
    return `this repo has ${otherName}, not ${basename(path)}`;
  }

  return look(join(repo, path))?.isDirectory() ? "this repo has a folder there" : undefined;
}

/**
 * Finds the real name of a file or folder if its capitals differ from the path's. macOS and
 * Windows open `readme.md` when asked for `README.md`, but git treats them as two files.
 */
function findOtherName(file: string): string | undefined {
  if (look(file) === undefined) {
    return undefined;
  }
  const names = readdirSync(dirname(file));
  const wanted = basename(file);
  if (names.includes(wanted)) {
    return undefined;
  }

  return names.find((name) => name.toLowerCase() === wanted.toLowerCase());
}

/** Stops if overwriting any of these files would lose changes that aren't committed. */
function stopIfUncommitted(repo: string, paths: string[]): void {
  const uncommitted = paths.filter((path) => hasUncommittedChanges(repo, path));
  if (uncommitted.length > 0) {
    throw new Error(
      [
        "Nothing was changed, because these files have changes that aren't committed:",
        ...uncommitted.map((path) => `  ${path}`),
        "Commit or move them first, then try again.",
      ].join("\n"),
    );
  }
}

/** Whether a file differs from the last commit, or isn't in it. */
function hasUncommittedChanges(repo: string, path: string): boolean {
  let committed: string;
  try {
    committed = git(repo, "rev-parse", "--verify", "--quiet", `HEAD:${path}`);
  } catch {
    return true;
  }

  // Not `git status`, which can be told to hide changes to a file.
  if (hashFile(repo, path) === committed) {
    return false;
  }

  // A file committed before git converted its line endings only matches without converting them.
  const isRegularFile = look(join(repo, path))?.isFile();
  return !isRegularFile || git(repo, "hash-object", "--no-filters", "--", path) !== committed;
}

/** Whether a repo has something at a path, even a link that leads nowhere. */
function isInRepo(repo: string, path: string): boolean {
  return look(join(repo, path)) !== undefined;
}

function isLink(file: string): boolean {
  return look(file)?.isSymbolicLink() ?? false;
}

/** Says what is at a path, without following a link there. Returns undefined if nothing is there. */
function look(file: string): Stats | undefined {
  try {
    return lstatSync(file);
  } catch (error) {
    // ENOTDIR means that a folder on the way there is really a file.
    if (["ENOENT", "ENOTDIR"].includes((error as NodeJS.ErrnoException).code ?? "")) {
      return undefined;
    }
    throw error;
  }
}

/** What git compares about a file. `runnable` is undefined if git ignores it in this repo. */
type FileState = { hash: string; runnable: boolean | undefined };

/** Reads the state of a file in the repo. Returns undefined if nothing is there. */
function readState(repo: string, path: string): FileState | undefined {
  const found = look(join(repo, path));
  if (found === undefined) {
    return undefined;
  }

  // Windows can't mark a file as runnable, so git turns this setting off there.
  const seesRunnable = git(repo, "config", "--type=bool", "--default=true", "core.fileMode");
  const runnable = found.isFile() && (found.mode & 0o100) !== 0;

  return { hash: hashFile(repo, path), runnable: seesRunnable === "true" ? runnable : undefined };
}

function isSame(one: FileState | undefined, other: FileState | undefined): boolean {
  if (one === undefined || other === undefined) {
    return one === other;
  }
  const ignoresRunnable = one.runnable === undefined || other.runnable === undefined;

  return one.hash === other.hash && (ignoresRunnable || one.runnable === other.runnable);
}

/** Says so if only one of the repo's file and the profile's is runnable, as `show` can't. */
function runnableNote(repo: string, file: ProfileFile): string {
  const ours = readState(repo, file.path);
  if (ours?.runnable === undefined || ours.runnable === file.runnable) {
    return "";
  }

  return ours.runnable ? " (runnable only in this repo)" : " (runnable only in the profile)";
}

/** Git's hash of a file as it would commit it, so line endings that git converts don't matter. */
function hashFile(repo: string, path: string): string {
  const file = join(repo, path);
  if (look(file)?.isDirectory()) {
    // Git has no hash for a folder, and this never matches a file's.
    return "folder";
  }
  if (isLink(file)) {
    // Git stores a link as the path it points to.
    return gitWithInput(repo, readlinkSync(file), "hash-object", "--stdin");
  }

  return git(repo, "hash-object", "--", path);
}

function show(profile: string, path: string, wanted?: string): void {
  const version = wanted === undefined ? recordedVersion(profile) : chooseVersion(kit, wanted);

  process.stdout.write(readProfileFile(kit, version, profile, path));
}

function recordedVersion(profile: string): string {
  const version = readRecord(findRepo()).get(profile);
  if (version === undefined) {
    throw new Error(`The profile "${profile}" isn't in this repo's .repo-kit.yml`);
  }

  // chooseVersion fetches first, so it finds a version that's newer than this copy of repo-kit.
  return findCommit(kit, version) === undefined ? chooseVersion(kit, version) : version;
}

function findRepo(): string {
  try {
    return git(process.cwd(), "rev-parse", "--show-toplevel");
  } catch {
    throw new Error(`${process.cwd()} isn't in a git repo`);
  }
}

function readRecord(repo: string): Map<string, string> {
  const file = join(repo, ".repo-kit.yml");
  if (!existsSync(file)) {
    throw new Error(`${repo} has no .repo-kit.yml, so no profile has been applied to it yet`);
  }

  return parseRecord(readFileSync(file, "utf8"));
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
