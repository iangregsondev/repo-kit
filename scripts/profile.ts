import { git, gitBytes } from "./git.ts";

export type ProfileFile = {
  /** Where the file is, inside the profile's folder. */
  path: string;
  runnable: boolean;
};

/** Lists every file in a profile's folder at a version. */
export function listProfileFiles(kit: string, version: string, profile: string): ProfileFile[] {
  const folder = `profiles/${profile}/`;
  const list = git(kit, "ls-tree", "-r", "-z", version, folder);
  if (list === "") {
    throw new Error(`repo-kit has no profile "${profile}" at version ${version}`);
  }

  // Each entry looks like "100755 blob <hash>\t<name>". 100755 means it can be run, and 120000
  // that it's a link.
  return list
    .split("\0")
    .filter(Boolean)
    .map((entry) => {
      const tab = entry.indexOf("\t");
      const path = entry.slice(tab + 1 + folder.length);
      if (entry.startsWith("120000 ")) {
        throw new Error(
          `The profile "${profile}" has a link, ${path}, at version ${version}, but the script can't copy links`,
        );
      }

      return { path, runnable: entry.startsWith("100755 ") };
    });
}

/** Reads one of a profile's files at a version. `path` is inside the profile's folder. */
export function readProfileFile(
  kit: string,
  version: string,
  profile: string,
  path: string,
): Buffer {
  if (!listProfileFiles(kit, version, profile).some((file) => file.path === path)) {
    throw new Error(`The profile "${profile}" has no file "${path}" at version ${version}`);
  }

  return gitBytes(kit, "cat-file", "blob", `${version}:profiles/${profile}/${path}`);
}

/** Whether a profile is only a starting point, which it says at the top of its `profile.md`. */
export function isOneTime(kit: string, version: string, profile: string): boolean {
  const text = readProfileFile(kit, version, profile, "profile.md").toString();
  const [first, second, third] = text.split(/\r?\n/);
  // Trimmed, so a stray space or byte order mark is a mistake instead of being ignored.
  if (first.trim() !== "---") {
    return false;
  }

  if (first !== "---" || second !== "one-time: true" || third !== "---") {
    throw new Error(
      `${profile}/profile.md at version ${version} starts with "---", so its first three lines must be exactly "---", "one-time: true" and "---"`,
    );
  }

  return true;
}
