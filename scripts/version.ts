import { git } from "./git.ts";

/**
 * Picks the repo-kit version to use: a release, or the full hash of a commit on GitHub's main.
 * `kit` is the folder of the local copy of repo-kit. `wanted` is the version someone named, if any.
 */
export function chooseVersion(kit: string, wanted?: string): string {
  try {
    git(kit, "fetch", "--quiet", "origin");
  } catch {
    // Git has already printed why.
    console.warn("Warning: couldn't reach GitHub, so newer versions of repo-kit may be missing.");
  }

  const tags = git(kit, "tag", "--merged", "origin/main", "--sort=-version:refname").split("\n");
  const releases = tags.filter((tag) => /^v?\d+\.\d+\.\d+$/.test(tag));

  if (wanted === undefined) {
    return releases[0] ?? git(kit, "rev-parse", "origin/main");
  }

  return releases.includes(wanted) ? wanted : findCommitOnMain(kit, wanted);
}

/** Finds the full hash of a release or commit, if this copy of repo-kit has it. */
export function findCommit(kit: string, name: string): string | undefined {
  try {
    return git(kit, "rev-parse", "--verify", "--quiet", "--end-of-options", `${name}^{commit}`);
  } catch {
    return undefined;
  }
}

/** Whether a version came before another one. Both must exist in this copy of repo-kit. */
export function isOlder(kit: string, version: string, other: string): boolean {
  if (findCommit(kit, version) === findCommit(kit, other)) {
    return false;
  }

  try {
    git(kit, "merge-base", "--is-ancestor", version, other);
    return true;
  } catch {
    return false;
  }
}

function findCommitOnMain(kit: string, name: string): string {
  const hash = findCommit(kit, name);
  if (hash === undefined) {
    throw new Error(`repo-kit has no version "${name}"`);
  }

  try {
    git(kit, "merge-base", "--is-ancestor", hash, "origin/main");
  } catch {
    throw new Error(`"${name}" isn't on GitHub's main, so nobody else could find it`);
  }

  return hash;
}
