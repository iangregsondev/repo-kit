# AI Label

A workflow, `.github/workflows/ai-label.yml`, puts the label `bot:ai-assisted` on PRs whose author says AI was used. The label is only information: it doesn't mean that a PR is better or worse, and the workflow never fails a PR.

## The `**AI:**` line

The workflow reads this line in the PR's description. Answer on the same line:

| Line                                   | What happens to the label |
| -------------------------------------- | ------------------------- |
| `**AI:** Claude Code: wrote the tests` | Added                     |
| `**AI:** None`                         | Removed                   |
| `**AI:**` with no answer, or no line   | Nothing                   |

- **If AI did any of the work, say which tool and what it did.** An agent that opens a PR always fills this in, because it's AI itself.
- **Only "None" means that no AI was used.** Any other answer adds the label, even "No" or "N/A".
- **If the line has no answer, the first text below it counts**, up to the next heading that starts with `#`, such as `## Evidence`.
- **If there are two of these lines, the first one counts.** Lines in fenced code blocks (between ``` or `~~~`) and in HTML comments don't.

## Changing the label

**Never add or remove `bot:ai-assisted` by hand.** Correct the `**AI:**` line instead, and the workflow changes the label. It runs when a PR is opened, reopened, or its title or description is edited.

If the label is still wrong after a minute or two, look for a warning in the workflow's newest run. Then edit the description again, or press "Re-run", which needs write access to the repo.
