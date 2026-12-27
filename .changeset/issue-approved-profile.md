---
"repo-kit": minor
---

**issue-approved:** a new profile with a check that fails a pull request to `main` unless every issue it closes is open and labelled `ready-for-agent` or `ready-for-human`. Pull requests that you label `no-issue-needed` pass without one, and so do the release pull request and the ones opened by Renovate or Dependabot. It needs `agent-skills`, and a public repo also needs an Actions policy, which `profile.md` has the command for.
