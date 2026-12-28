---
"repo-kit": minor
---

**ai-label:** a new profile with a workflow that labels a pull request `bot:ai-assisted` when the `**AI:**` line in its description says that AI was used, and removes the label when the answer is "None". It also adds a workflow that tests the scripts in `.github/scripts/`. It needs an `**AI:**` line, such as from `pr-template`, and a public repo also needs an Actions policy, which `profile.md` has the command for.
