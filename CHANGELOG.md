# repo-kit

## 0.1.0

### Minor Changes

- [#25](https://github.com/iangregsondev/repo-kit/pull/25) [`69823e4`](https://github.com/iangregsondev/repo-kit/commit/69823e424e769429c76e1cd1895a73f0f7453057) - **changesets:** a new profile for releases with Changesets. It adds a check that each pull request says what it changed, and a workflow that makes the changelog, the tag and the GitHub release.

- [#21](https://github.com/iangregsondev/repo-kit/pull/21) [`e848f39`](https://github.com/iangregsondev/repo-kit/commit/e848f39c002d0b9b90a5163f5faf63fa10b34a2e) - **script:** the first version of `scripts/repo-kit.ts`, which applies, checks and updates profiles, and records their versions in `.repo-kit.yml`.

- [#22](https://github.com/iangregsondev/repo-kit/pull/22) [`6fa0136`](https://github.com/iangregsondev/repo-kit/commit/6fa01368ac58ca3158719698680c1e22250c3f42) - **vite-plus:** a new profile for formatting, linting, type checks and tests with Vite+. It adds a pre-commit hook and a workflow that checks each pull request.
