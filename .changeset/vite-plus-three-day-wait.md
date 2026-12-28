---
"repo-kit": minor
---

**vite-plus:** pnpm now waits 3 days before it installs a new version, instead of a week, to match the new `renovate` profile. To get it, set `minimumReleaseAge: 4320` in `pnpm-workspace.yaml`. If you use Renovate with a 3-day wait and keep the week, its pull requests can fail until the week is over.
