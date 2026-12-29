# One version for all of repo-kit, recorded in each repo

repo-kit has a single version, with one tag and one changelog, and each changelog entry names the profiles it changed. Each repo lists its profiles in `.repo-kit.yml` at its root, with the repo-kit version each one was last applied or updated at. That is enough to find any file as received in repo-kit's history, so nothing else needs storing.

A version is a release or, for work that isn't released yet, the full hash of a commit on `main`. Files are always read from git at that version, never from the folder repo-kit is checked out in, so the record can't name a version the files didn't come from.

## Considered Options

- **A version for each profile:** the number alone would show whether a profile changed, but every profile would need its own tags, changelog and releases.
- **One version for the whole repo in the record:** simpler, but a repo couldn't update one profile and leave the others for later.
- **Storing the as-received files in each repo:** comparing wouldn't need repo-kit's history, but every file would be there twice.
- **No record:** nobody could tell which profiles a repo has, or what to compare its files with.
- **Recording a repo's groups too:** `check` could say when a group has gained a profile that the repo doesn't have. But the repo itself already shows most of what decides its groups, such as whether it's public, and a recorded group can go out of date. Claude works them out again when someone asks what's missing, so it may suggest a profile that was left out on purpose.

## Consequences

A profile can only be applied once it's merged. repo-kit's own PRs are squash-merged, so a PR can't add a profile and also record it in repo-kit: that takes a second PR.

The record doesn't say which options a repo chose in a profile that offers them. An update works that out from the repo's files.

An older version in the record doesn't mean a repo is behind: the changelog says whether that profile has changed since. repo-kit's released tags must never be moved or deleted, because updates rely on them.
