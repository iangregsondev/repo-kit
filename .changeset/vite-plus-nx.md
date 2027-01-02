---
"repo-kit": minor
---

**vite-plus:** Action needed: if the repo already has its own `.github/workflows/nx.yml` that doesn't run the tests, give it another name before you update. `check.yml` now leaves the tests to that file, so they don't run twice beside the new nx profile. Repos without an `nx.yml` have nothing to do.
