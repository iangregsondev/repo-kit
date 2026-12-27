# repo-kit

## 0.2.0

### Minor Changes

- [#32](https://github.com/iangregsondev/repo-kit/pull/32) [`625eaed`](https://github.com/iangregsondev/repo-kit/commit/625eaed947c3d1c331827f9ad713581e4816df40) - **agent-skills:** a new profile that sets a repo up for Matt Pocock's skills for coding agents. It adds the files they read, five triage labels, and a lifecycle that says what happens to an issue's label and who decides.

- [#40](https://github.com/iangregsondev/repo-kit/pull/40) [`02d19d3`](https://github.com/iangregsondev/repo-kit/commit/02d19d3ac2d782adf68a87c35c3bf71715fa0a33) - **claude-md:** a new profile with a starter `CLAUDE.md`, so Claude Code follows the same workflow in every repo: an approved issue first, a worktree for each change, tests before code, and a review before anything is committed. It also adds the lines to `.gitignore` that keep each person's own Claude Code files out of git. It needs `agent-skills`.

- [#37](https://github.com/iangregsondev/repo-kit/pull/37) [`57a30f0`](https://github.com/iangregsondev/repo-kit/commit/57a30f01841706c9c5d06a928356ca939d8369ae) - **license:** a new profile that adds a licence to a repo: MIT, GPL-3.0-or-later or AGPL-3.0-or-later. It says when to choose each one, has the standard text for `LICENSE`, and shows how to check that GitHub recognises it. It also covers repos that already have a licence.

- [#35](https://github.com/iangregsondev/repo-kit/pull/35) [`23b1714`](https://github.com/iangregsondev/repo-kit/commit/23b1714beb16c4f9bb2055edf9dac6a10e32a5cc) - **protect-main:** a new profile that protects the main branch and release tags with GitHub rulesets. Changes to the main branch need a squash-merged pull request that passed the checks you choose, and tags such as `v1.2.0` can't be moved or deleted. Its script can check later whether anyone changed the rules.

- [#29](https://github.com/iangregsondev/repo-kit/pull/29) [`a9c5b49`](https://github.com/iangregsondev/repo-kit/commit/a9c5b4910696b802d987a5c025dae5aaf0cbb155) - **github-settings:** a new profile for a repo's settings on GitHub. Its script turns on squash merging only, secret scanning, Dependabot alerts and more, and can check later whether any of them were changed.

## 0.1.0

### Minor Changes

- [#25](https://github.com/iangregsondev/repo-kit/pull/25) [`69823e4`](https://github.com/iangregsondev/repo-kit/commit/69823e424e769429c76e1cd1895a73f0f7453057) - **changesets:** a new profile for releases with Changesets. It adds a check that each pull request says what it changed, and a workflow that makes the changelog, the tag and the GitHub release.

- [#21](https://github.com/iangregsondev/repo-kit/pull/21) [`e848f39`](https://github.com/iangregsondev/repo-kit/commit/e848f39c002d0b9b90a5163f5faf63fa10b34a2e) - **script:** the first version of `scripts/repo-kit.ts`, which applies, checks and updates profiles, and records their versions in `.repo-kit.yml`.

- [#22](https://github.com/iangregsondev/repo-kit/pull/22) [`6fa0136`](https://github.com/iangregsondev/repo-kit/commit/6fa01368ac58ca3158719698680c1e22250c3f42) - **vite-plus:** a new profile for formatting, linting, type checks and tests with Vite+. It adds a pre-commit hook and a workflow that checks each pull request.
