# Issue Approved

A check, `.github/workflows/issue-approved.yml`, makes sure that work only starts on issues the maintainer approved. It enforces part of the lifecycle in `triage-labels.md`. Where the two files differ, follow this one.

## What the check does

It runs on every PR to `main`, and fails unless every issue the PR closes is open and labelled `ready-for-agent` or `ready-for-human`. It only looks at issues in this repo.

To link the issue, write "Closes #123" in the PR's description. **Don't write "closes" or "fixes" with an issue's number in the PR's title or a commit message.** Merging can close that issue too, but the check doesn't see it.

These PRs pass without an issue:

- PRs labelled `no-issue-needed`.
- PRs opened by the Renovate app or Dependabot, which keep dependencies up to date.
- The release PR that Changesets opens, from the branch `changeset-release/main`.

## The `no-issue-needed` label

This label is for PRs, not issues. It fits three kinds:

- **A small wording fix**, such as a typo or a broken link.
- **A PR that's only part of an approved issue**, when a later PR closes it. Write "Part of #123" in the description. The check doesn't look at that issue, so make sure it's open and approved before suggesting the label.
- **A PR that closes an issue with a `wayfinder:` label**, because those issues never get a triage label.

Only the maintainer decides whether a PR gets it. An agent can suggest it, but adds it only after the maintainer agrees:

```sh
gh pr edit <number> --add-label no-issue-needed
```

Until then, the check fails, which is expected. Adding the label runs it again.

## Running the check again

Editing the PR, pushing to it or changing its labels runs the check again. **Changing an issue doesn't**, such as adding `ready-for-agent` to it, or closing it. Linking an issue from the PR's sidebar may not either.

After a change like that, run the check again on each open PR that closes the issue. Do this too when an issue loses its approval, because the PR keeps its old result. Either:

- Press "Re-run" on the check, which needs write access to the repo.
- Find the run's ID in the check's link, then run it again:

  ```sh
  gh pr checks <number>
  gh run rerun <run ID>
  ```

- Edit the PR's description. The PR's author can do this too.

## When it fails

The error says what's wrong. Never change an issue's triage label only to make the check pass: the maintainer decides those, as `triage-labels.md` says.

- **The PR doesn't close an issue:** add "Closes #123" to its description, or suggest the label.
- **An issue isn't approved:** stop and tell the maintainer. If it has a `wayfinder:` label, suggest `no-issue-needed` instead.
- **An issue is already closed:** use an open one, or ask the maintainer to reopen it.
- **GitHub didn't return the labels and issues:** run the check again.
