---
"repo-kit": minor
---

**protect-main:** a new profile that protects the main branch and release tags with GitHub rulesets. Changes to the main branch need a squash-merged pull request that passed the checks you choose, and tags such as `v1.2.0` can't be moved or deleted. Its script can check later whether anyone changed the rules.
