# repo-kit

## 0.4.0

### Minor Changes

- [#85](https://github.com/iangregsondev/repo-kit/pull/85) [`331be8e`](https://github.com/iangregsondev/repo-kit/commit/331be8e7cd1d960fb8db65773ce41a0ed7e8e693) - **nx:** this new profile sets up Nx, for repos with several apps or packages. On each pull request, it runs only the tests and builds of the projects that the change affects, and on `main` it runs them all. It suits repos with more than one language, such as a Next.js app beside a Go service, or with slow tests. Its page says how to add projects, and how to choose Nx plugins.

- [#85](https://github.com/iangregsondev/repo-kit/pull/85) [`331be8e`](https://github.com/iangregsondev/repo-kit/commit/331be8e7cd1d960fb8db65773ce41a0ed7e8e693) - **vite-plus:** Action needed: if the repo already has its own `.github/workflows/nx.yml` that doesn't run the tests, give it another name before you update. `check.yml` now leaves the tests to that file, so they don't run twice beside the new nx profile. Repos without an `nx.yml` have nothing to do.

### Patch Changes

- [#77](https://github.com/iangregsondev/repo-kit/pull/77) [`cb14890`](https://github.com/iangregsondev/repo-kit/commit/cb1489064426faced127337cd831766ee9f561ce) - **changesets:** its page now says that it works for repos in any language, and how to update a version that's also in another file, such as `pyproject.toml`.

- [#85](https://github.com/iangregsondev/repo-kit/pull/85) [`331be8e`](https://github.com/iangregsondev/repo-kit/commit/331be8e7cd1d960fb8db65773ce41a0ed7e8e693) - **changesets:** its page now says that it doesn't work yet in a monorepo that lists its packages in `pnpm-workspace.yaml`, and why.

- [#85](https://github.com/iangregsondev/repo-kit/pull/85) [`331be8e`](https://github.com/iangregsondev/repo-kit/commit/331be8e7cd1d960fb8db65773ce41a0ed7e8e693) - **protect-main:** its page now lists `Nx`, the check from the new nx profile, among the ones that are safe to require. In a repo with that profile, require it beside `Check`, which then no longer runs the tests.

- [#77](https://github.com/iangregsondev/repo-kit/pull/77) [`cb14890`](https://github.com/iangregsondev/repo-kit/commit/cb1489064426faced127337cd831766ee9f561ce) - **vite-plus:** its page now says that it suits any repo, because it also formats files such as Markdown and YAML, but doesn't check code in other languages, such as Go. It also says what to change for code that runs in a browser, and how to leave out files it shouldn't touch, such as `vendor/` or Helm templates.

## 0.3.0

### Minor Changes

- [#42](https://github.com/iangregsondev/repo-kit/pull/42) [`eb2d7db`](https://github.com/iangregsondev/repo-kit/commit/eb2d7db370b03a1def35c8790f8d8ef08f3755c3) - **agent-skills:** Action needed: if the repo has an `AGENTS.md`, the "Agent skills" section now goes there, so move it if it's in another file. Then make sure Claude Code loads `AGENTS.md`. By default, it ignores that file in a repo with a `CLAUDE.md` or `.claude/CLAUDE.md`, and for anyone who has a `CLAUDE.local.md`. Add the line `@AGENTS.md` to `CLAUDE.md`, or `@../AGENTS.md` to `.claude/CLAUDE.md`. If the repo has neither file, create a `CLAUDE.md` with that first line. Repos without an `AGENTS.md` have nothing to do.

- [#53](https://github.com/iangregsondev/repo-kit/pull/53) [`a5e73a6`](https://github.com/iangregsondev/repo-kit/commit/a5e73a6f671981287f522e79fe96a65fa24ada89) - **ai-label:** a new profile with a workflow that labels a pull request `bot:ai-assisted` when the `**AI:**` line in its description says that AI was used, and removes the label when the answer is "None". It also adds a workflow that tests the scripts in `.github/scripts/`. It needs an `**AI:**` line, such as from `pr-template`, and a public repo also needs an Actions policy, which `profile.md` has the command for.

- [#57](https://github.com/iangregsondev/repo-kit/pull/57) [`d1d0a08`](https://github.com/iangregsondev/repo-kit/commit/d1d0a0882578a4f902e20ae51f4a801166f1ebd6) - **claude-md:** the starter has a new section, "Problems you notice". It tells agents to report a problem that their task doesn't cover, instead of ignoring it or fixing it in passing. They search the issues first, and create one only once the maintainer agrees. To get it, add the section after "Workflow", in the file that has the starter's sections.

- [#66](https://github.com/iangregsondev/repo-kit/pull/66) [`ca1aa15`](https://github.com/iangregsondev/repo-kit/commit/ca1aa1511303c73bcb7064fa0c5b52a13f8e0d09) - **codeowners:** a new profile with a `CODEOWNERS` file, so GitHub asks the maintainer to review each pull request that someone else opens. It only asks: `profile.md` says how to require the review, and why someone who works alone shouldn't. One gap names who reviews.

- [#66](https://github.com/iangregsondev/repo-kit/pull/66) [`ca1aa15`](https://github.com/iangregsondev/repo-kit/commit/ca1aa1511303c73bcb7064fa0c5b52a13f8e0d09) - **contributing:** a new profile with a contributing guide, `CONTRIBUTING.md`. It covers opening an issue first, what the triage labels mean, filling in the pull request template and saying whether AI was used. Six gaps fit it to your repo. It needs `agent-skills`, `issue-forms` and `pr-template`, and `profile.md` says what to change if you don't use `needs-info` or `issue-approved`.

- [#48](https://github.com/iangregsondev/repo-kit/pull/48) [`05e831b`](https://github.com/iangregsondev/repo-kit/commit/05e831b849a28f36ceb0bd06bf8f364a72fd938c) - **issue-approved:** a new profile with a check that fails a pull request to `main` unless every issue it closes is open and labelled `ready-for-agent` or `ready-for-human`. Pull requests that you label `no-issue-needed` pass without one, and so do the release pull request and the ones opened by Renovate or Dependabot. It needs `agent-skills`, and a public repo also needs an Actions policy, which `profile.md` has the command for.

- [#60](https://github.com/iangregsondev/repo-kit/pull/60) [`a3aa101`](https://github.com/iangregsondev/repo-kit/commit/a3aa10140a3b5ccea8b5812bef9d21ed111a6704) - **issue-forms:** a new profile with forms for bug reports, feature requests and tasks. Each asks for what you need to triage the issue, and adds the label `needs-triage`. Only people with write access can still open a blank issue. Four gaps fit the bug form to your repo. It needs `agent-skills`, for the label.

- [#44](https://github.com/iangregsondev/repo-kit/pull/44) [`f40b90e`](https://github.com/iangregsondev/repo-kit/commit/f40b90ed7a43a00e6c45387b9717e249983c036d) - **needs-info:** a new profile for issues that wait for an answer. Its daily workflow moves an issue back to `needs-triage` after a reply, and closes it after 14 days without one. It also removes `needs-info` and `needs-triage` from closed issues, and tells agents how to ask a question so that the workflow sees the reply. It needs `agent-skills`.

- [#51](https://github.com/iangregsondev/repo-kit/pull/51) [`c97b468`](https://github.com/iangregsondev/repo-kit/commit/c97b468a9eff576e57cadecf75d5ec086aad8d9e) - **pr-template:** a new profile with a template for pull request descriptions. It asks what changed, whether AI helped, for evidence that it works, how hard it is to undo, what could break, and which issues it closes. Three gaps fit it to your repo, and a line for `CLAUDE.md` tells agents to use it.

- [#74](https://github.com/iangregsondev/repo-kit/pull/74) [`9b2b3a3`](https://github.com/iangregsondev/repo-kit/commit/9b2b3a3803b633a9d69122fbab5a6e0efe3a98ab) - **readme:** a new profile with a README that tells visitors what the project is, whether they can use it yet and how to start. It's a short core that suits any project, plus optional sections such as an image, install steps, settings, help and security. It also says how to bring the content of an existing README across. The README then belongs to your repo, so updates never change it.

- [#68](https://github.com/iangregsondev/repo-kit/pull/68) [`544d936`](https://github.com/iangregsondev/repo-kit/commit/544d93612dc0a79ca3424c6e1c1c0d23a4cecd8d) - **renovate:** a new profile that keeps dependencies up to date with Renovate. Minor and patch updates come in one pull request a week, and major ones wait for your approval. GitHub Actions are pinned to commits. Most new versions wait 3 days, but security fixes for packages don't. A workflow checks `renovate.json` with Renovate's own validator. One gap is your time zone, and you install the Renovate App yourself.

- [#66](https://github.com/iangregsondev/repo-kit/pull/66) [`ca1aa15`](https://github.com/iangregsondev/repo-kit/commit/ca1aa1511303c73bcb7064fa0c5b52a13f8e0d09) - **security:** a new profile with a security policy, `SECURITY.md`. It sends people to GitHub's private vulnerability reporting, and says which versions get fixes, how soon you reply and what happens next. Three gaps fit it to your repo. It's for public repos.

- [#68](https://github.com/iangregsondev/repo-kit/pull/68) [`544d936`](https://github.com/iangregsondev/repo-kit/commit/544d93612dc0a79ca3424c6e1c1c0d23a4cecd8d) - **vite-plus:** pnpm now waits 3 days before it installs a new version, instead of a week, to match the new `renovate` profile. To get it, set `minimumReleaseAge: 4320` in `pnpm-workspace.yaml`. If you use Renovate with a 3-day wait and keep the week, its pull requests can fail until the week is over.

### Patch Changes

- [#44](https://github.com/iangregsondev/repo-kit/pull/44) [`f40b90e`](https://github.com/iangregsondev/repo-kit/commit/f40b90ed7a43a00e6c45387b9717e249983c036d) - **agent-skills:** the instructions now link to the new `needs-info` profile, which checks for replies every day.

- [#42](https://github.com/iangregsondev/repo-kit/pull/42) [`eb2d7db`](https://github.com/iangregsondev/repo-kit/commit/eb2d7db370b03a1def35c8790f8d8ef08f3755c3) - **claude-md:** the instructions now say where the starter's sections go in any repo with an `AGENTS.md`: in that file, which `CLAUDE.md` or `.claude/CLAUDE.md` then loads.

- [#48](https://github.com/iangregsondev/repo-kit/pull/48) [`05e831b`](https://github.com/iangregsondev/repo-kit/commit/05e831b849a28f36ceb0bd06bf8f364a72fd938c) - **claude-md:** the instructions now point to the new `issue-approved` profile, whose check fails a pull request that has no approved issue.

- [#66](https://github.com/iangregsondev/repo-kit/pull/66) [`ca1aa15`](https://github.com/iangregsondev/repo-kit/commit/ca1aa1511303c73bcb7064fa0c5b52a13f8e0d09) - **needs-info:** the instructions for changing the 14 days now include your contributing guide, which may mention them too.

- [#53](https://github.com/iangregsondev/repo-kit/pull/53) [`a5e73a6`](https://github.com/iangregsondev/repo-kit/commit/a5e73a6f671981287f522e79fe96a65fa24ada89) - **pr-template:** the instructions now link to `ai-label`, the profile that reads the `**AI:**` line. The template itself hasn't changed.

- [#48](https://github.com/iangregsondev/repo-kit/pull/48) [`05e831b`](https://github.com/iangregsondev/repo-kit/commit/05e831b849a28f36ceb0bd06bf8f364a72fd938c) - **protect-main:** the instructions now list `Issue approved`, from the new `issue-approved` profile, as a check that's safe to require. They also say how to start it on the release pull request if you have no release bot.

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
