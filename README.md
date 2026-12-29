# repo-kit

Everything needed to set up a GitHub repo the same way every time, and to bring existing repos up to date when something here improves.

Each **profile** sets up one thing, such as the repo's GitHub settings, its issue labels or a workflow. A profile explains what it does and why, holds the files it copies, and says how to check that it worked. Claude Code can follow it for you, or you can follow it yourself.

**Status:** being built. More [profiles](#profiles) are on the way.

## Ask Claude

The easiest way to use repo-kit is to ask [Claude Code](https://claude.com/product/claude-code), from the repo you're setting up. Tell it once where your copy of repo-kit is, by adding this to your own `~/.claude/CLAUDE.md`:

```markdown
`~/repo-kit` is my copy of repo-kit, which sets up GitHub repos. When I mention it, or ask to set up a repo or bring one up to date, read `~/repo-kit/README.md` first.
```

Then ask for what you want in your own words, such as:

- "Which profiles are there, and which ones does this repo have?"
- "What would the labels profile change here?"
- "Set up the labels with repo-kit."
- "Is this repo up to date with repo-kit?"
- "The update stopped because both sides changed a file. What should I do?"

**If you're Claude**, run `git pull` in repo-kit first, then:

- **For a question, change nothing in the repo.**
  - **What's available:** [Profiles](#profiles) lists them, and each one's `profiles/<profile>/profile.md` explains it.
  - **What the repo has:** its `.repo-kit.yml` lists the profiles and their versions, and `check` shows what differs.
  - **Whether it's up to date:** compare each version with repo-kit's newest release, or its newest commit if there are no releases. `git -C ~/repo-kit diff <repo's version> <newest version> -- profiles/<profile>` shows what changed.
- **To apply or update a profile, follow the steps below.** Say what you're going to change before you change it.
- **When a file clashes, don't choose yourself.** Show how the versions differ, suggest one, and let the person decide.

## Applying a profile

You need git, [Node.js](https://nodejs.org) 22.18 or newer (or 23.6 or newer, if you use Node 23), and a copy of repo-kit on your computer. The examples here assume it's in `~/repo-kit`:

```sh
git clone https://github.com/iangregsondev/repo-kit.git ~/repo-kit
```

Work from the repo you're setting up, not from repo-kit, so that its own rules and checks apply. Start a new branch there, then:

1. **Copy the profile's files.** This also notes the profile and its version in `.repo-kit.yml`:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts apply <profile>
   ```

   If your repo already has a different version of a file, nothing is changed. Run the command again and choose for each file: `--overwrite <path>` takes the profile's version, and `--keep <path>` keeps yours. A file with changes you haven't committed is never overwritten.

2. **Fill in the gaps.** The script lists each one with its file and line. A gap looks like `{{gap: the project's name}}`: replace all of it, braces included.

3. **Follow the profile's instructions** for anything the script can't do, such as changing GitHub settings:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts show <profile> profile.md
   ```

4. **Open a pull request** with the files, including `.repo-kit.yml`, so they're reviewed like any other change. GitHub settings, labels and rulesets aren't files, so they're changed directly.

The script's own messages leave out the start of the command. When one says `run: show labels profile.md`, put `node ~/repo-kit/scripts/repo-kit.ts` in front.

`apply` uses repo-kit's newest release, or its newest commit if there are no releases yet. To use another version, add `--version <version>`.

## Updating a profile

Get the newest script first, with `git pull` in your copy of repo-kit. Then work from the repo you're updating, on a new branch.

1. **See what your repo has.** This lists each profile's version, the files that differ from what it copied, and any gaps still to fill in. It changes nothing:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts check
   ```

   Differences are normal: they're your repo's own changes. "No differences" covers only the files a profile copied, not parts of files that were added by hand.

2. **Update a profile:**

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts update <profile>
   ```

   It compares each file as your repo received it, as it is now, and as it is in the new version:

   | Changed by     | What happens                        |
   | -------------- | ----------------------------------- |
   | Only repo-kit  | The new version replaces it         |
   | Only your repo | Your version stays                  |
   | Both           | Nothing is changed until you choose |

   When both changed a file, the script prints the `show` commands that let you compare the versions. Then run the update again with `--overwrite <path>` or `--keep <path>` for each file. To combine the two, keep yours and add repo-kit's changes by hand.

3. **Follow the profile's instructions again**, because a new version can also change settings, or parts of files that were added by hand:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts show <profile> profile.md
   ```

4. **Open a pull request** with the changes, including `.repo-kit.yml`.

Files that a profile no longer has are listed, but never deleted. Some profiles, such as a README, are only a starting point: they're never updated, and `check` lists only their gaps.

## Profiles

- **[vite-plus](profiles/vite-plus/profile.md):** formatting, linting, type checks and tests with Vite+. A pre-commit hook checks the files in each commit, and a workflow checks the whole repo and runs the tests. For TypeScript and JavaScript on Node.js.
- **[changesets](profiles/changesets/profile.md):** releases with Changesets. Each pull request says what it changed, and merging a release PR makes the changelog entry, the tag and the GitHub release. For repos with one version, and it needs `vite-plus`.
- **[github-settings](profiles/github-settings/profile.md):** the repo's settings on GitHub, such as squash merging only, secret scanning, Dependabot alerts and read-only GitHub Actions. A script sets them, and can check later whether any were changed. For any repo.
- **[protect-main](profiles/protect-main/profile.md):** rulesets for the main branch and release tags. The main branch only changes through a squash-merged pull request that passed the checks you choose, and a tag such as `v1.2.0` can't be moved or deleted. A script sets them, and can check them later. For public repos, and private ones on a paid plan.
- **[agent-skills](profiles/agent-skills/profile.md):** what Matt Pocock's skills for coding agents need to know about a repo: where its issues are, what its triage labels mean and who decides them, and where its glossary is. It also creates the labels. For repos that keep their issues on GitHub.
- **[needs-info](profiles/needs-info/profile.md):** a daily workflow for issues that wait for an answer. After a reply, it moves the issue back to triage. After 14 days without one, it closes the issue and says how to continue. For repos on GitHub, and it needs `agent-skills`.
- **[issue-approved](profiles/issue-approved/profile.md):** a check that fails a pull request to `main` unless every issue it closes is approved. A label lets small wording fixes through, and pull requests from Renovate, Dependabot and Changesets pass by themselves. For repos on GitHub, and it needs `agent-skills`.
- **[issue-forms](profiles/issue-forms/profile.md):** forms for bug reports, feature requests and tasks, so every issue opened with one starts with the details needed to triage it. Each form adds the label `needs-triage`, and only people with write access can open a blank issue. For repos on GitHub, and it needs `agent-skills`.
- **[pr-template](profiles/pr-template/profile.md):** a template for pull request descriptions. It asks what changed, whether AI helped, for evidence that it works, how risky it is, and which issues it closes. For repos on GitHub.
- **[ai-label](profiles/ai-label/profile.md):** a workflow that labels each pull request whose description says that AI was used. It reads the `**AI:**` line and never fails a pull request. For repos on GitHub, and it needs an `**AI:**` line, such as from `pr-template`.
- **[readme](profiles/readme/profile.md):** a README that tells visitors what the project is, whether they can use it yet and how to start. It has a short core, optional sections such as an image or install steps, and help for bringing an existing README across. It's written once, and updates never change it. For any repo.
- **[contributing](profiles/contributing/profile.md):** a contributing guide, `CONTRIBUTING.md`. It covers opening an issue first, what the triage labels mean, and what a pull request needs, such as saying whether AI was used. For public repos on GitHub, and private ones with a few changes. It needs `agent-skills`, `issue-forms` and `pr-template`.
- **[security](profiles/security/profile.md):** a security policy, `SECURITY.md`. It says how to report a vulnerability privately, how soon you reply, and what happens next. For public repos on GitHub.
- **[codeowners](profiles/codeowners/profile.md):** a `CODEOWNERS` file, so GitHub asks the maintainer to review each pull request that someone else opens. For public repos on GitHub, and private ones on a paid plan.
- **[claude-md](profiles/claude-md/profile.md):** a starter `CLAUDE.md`, so Claude Code follows the same workflow in every repo: an approved issue first, a worktree for each change, tests before code, and a review before anything is committed. It also keeps each person's own Claude Code files out of git. For repos on GitHub, and it needs `agent-skills`.
- **[renovate](profiles/renovate/profile.md):** dependency updates with Renovate. Minor and patch updates come in one pull request a week, major ones wait for your approval, and most new versions wait 3 days, but security fixes don't. A workflow checks its settings. For repos on GitHub, in any language that Renovate supports.
- **[license](profiles/license/profile.md):** a licence for the repo: MIT, GPL-3.0-or-later or AGPL-3.0-or-later. It helps you choose, has the standard text for `LICENSE`, and checks that GitHub recognises it. For repos whose code others may use.

## Learn more

- [Glossary](GLOSSARY.md): what the words used here mean.
- [Decisions](docs/adr/): why repo-kit works this way.

## License

[MIT](LICENSE), with one exception: you may use the files a profile copies into your repo without keeping the licence notice, unless its `profile.md` says to keep it.

The licence texts in `profiles/license/parts/` aren't covered by repo-kit's licence. The GPL and AGPL belong to the Free Software Foundation: you may copy them, but not change them. You may use the MIT text without repo-kit's notice.
