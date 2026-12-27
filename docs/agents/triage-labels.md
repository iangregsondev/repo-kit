# Triage Labels

The skills speak in terms of five canonical triage roles. This file maps those roles to the actual label strings used in this repo's issue tracker.

| Label in mattpocock/skills | Label in our tracker | Meaning                                  |
| -------------------------- | -------------------- | ---------------------------------------- |
| `needs-triage`             | `needs-triage`       | Maintainer needs to evaluate this issue  |
| `needs-info`               | `needs-info`         | Waiting on reporter for more information |
| `ready-for-agent`          | `ready-for-agent`    | Fully specified, ready for an AFK agent  |
| `ready-for-human`          | `ready-for-human`    | Requires human implementation            |
| `wontfix`                  | `wontfix`            | Will not be actioned                     |

When a skill mentions a role (e.g. "apply the AFK-ready triage label"), use the corresponding label string from this table.

**Read the other files in this folder too, if they cover issues, PRs or labels.** The lifecycle below is what people and agents do by hand. A repo can also have workflows that do or check some of it, and labels of their own. Each of those has its own file here, such as `needs-info.md`. Where it differs from this file, follow the workflow's file.

## Lifecycle

An open issue has exactly one of the five triage labels at a time. Issues with a `wayfinder:` label are the exception: the `/wayfinder` skill manages them, so they get no triage label and this lifecycle doesn't apply to them.

Only the maintainer decides which triage label an issue gets. An agent can suggest one, but adds or changes it only after the maintainer agrees. Two changes decide nothing, so an agent makes them without asking: adding `needs-triage` to a new issue, and removing `needs-triage` or `needs-info` from a closed one.

1. **Opening**: a new issue starts at `needs-triage`. `gh issue create` doesn't add it by itself, so use `--label needs-triage`. If the maintainer has already agreed the issue's content and label, use that label instead.
2. **Triage**: the maintainer replaces `needs-triage` with one of the other four labels. If that is `wontfix`, close the issue with a comment giving the reason.
3. **Starting work**: work starts only on `ready-for-agent` or `ready-for-human`. If an issue has neither, stop and tell the maintainer. A small wording fix, such as a typo or a broken link, doesn't need an issue if the maintainer agrees.
4. **Waiting for information**: ask the question in a comment, and ask for the answer as a comment too, because an edited description can be missed. Then replace the issue's triage label with `needs-info`. When the answer comes, the maintainer replaces that with `needs-triage`, or with another label if the answer settles it.
5. **Closing**: a closed issue keeps no `needs-*` label, so remove `needs-triage` or `needs-info`. The other labels stay, as a record of the decision.

   If the issue was finished, not closed as `wontfix` or for lack of a reply, its acceptance criteria also get checked off after it closes. Merging its PR usually closes it automatically, so this step is easy to miss. The maintainer checks them off, or an agent does once the maintainer agrees. If the issue has an agent brief (a comment written during triage), use only the brief's list. Any boxes in the issue body then stay empty, which is expected. Otherwise, use the list in the issue body. If there's no list, there's nothing to check off.

   - Check a box only once that point has been verified. A merged PR isn't proof on its own.
   - If a point can only be verified after merging, check it off then, even though the issue is already closed.
   - If a point was dropped, not met or is still waiting to be verified, leave its box empty and say why in a comment.

6. **Reopening**: only the maintainer reopens an issue, such as after a late reply. Remove any triage label it still has, add `needs-triage`, and uncheck any point that no longer holds. An old label was for the earlier decision, so the issue has to be triaged again.

## What to work on next

When asked what to work on next, an agent lists the `ready-for-agent` and `ready-for-human` issues, and also the ones that need a decision:

- **No triage label**, such as an issue opened on GitHub's website: suggest a label for each. Leave out issues with a `wayfinder:` label.
- **`needs-triage`**: suggest a label for each.
- **`needs-info`, with a reply since the question was asked**: suggest moving it back to `needs-triage`.
- **`needs-info`, with no reply for 14 days**: suggest closing it, with a comment that says why, and that the maintainer can reopen it after a reply.

The maintainer decides each one.
