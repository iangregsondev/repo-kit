# Renovate

[Renovate](https://docs.renovatebot.com) keeps this repo's dependencies up to date. It opens PRs, and one issue that lists what it's doing. Its settings are in `renovate.json`, which explains each of them.

## The "Dependency Dashboard" issue

Renovate opens this issue and keeps rewriting it. It isn't a task, so the lifecycle in `triage-labels.md` doesn't apply to it:

- **Give it no triage label**, and don't suggest one when you list issues that need a decision.
- **Don't close it, edit its text or start work on it.** Its checkboxes are the exception.

Ticking a checkbox tells Renovate to do something, such as open the PR for a major update. Only the maintainer decides that. An agent can suggest it, but ticks one only after the maintainer agrees.

## The `bot:renovate` label

Renovate adds this label to its own PRs. Don't add it to issues or to other PRs, and don't remove it.

## Its PRs

- **Don't push to a Renovate branch unless the maintainer asks.** Renovate then stops updating that PR, so it doesn't overwrite the change. When a PR needs something extra, such as a fix for a breaking change, tell the maintainer first.
- **Don't open a PR for an update that Renovate already has one for.** Look first:

  ```sh
  gh pr list --label bot:renovate
  ```

- **An update that isn't there may be waiting on purpose.** Minor and patch updates come once a week, most new versions wait 3 days, and a major one waits for the maintainer's approval. The dashboard shows which. Security fixes for packages skip all three.
- **Titles start with `chore(deps)`.** The exception is a PR that updates `renovate.json` itself, when Renovate renames a setting. That one starts with `chore(config)`.
