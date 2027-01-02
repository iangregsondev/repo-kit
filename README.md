# repo-kit

Profiles that set up your GitHub repos the same way every time, and keep them up to date, with Claude Code or by hand.

**Status:** Early. It works, but expect changes.

**If you're Claude:** read [Using repo-kit](docs/using-repo-kit.md) before you answer a question about repo-kit or change anything.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/overview-dark.png">
  <img alt="repo-kit's profiles, such as settings, labels, workflows and guides, are applied to your repo. Later updates bring improvements, and your own changes stay." src="docs/images/overview-light.png">
</picture>

## What it does

- **Sets up a repo in small steps:** each profile adds one thing, such as issue labels, a release workflow or a security policy. Choose only the ones you want.
- **Brings improvements to repos you already have:** an update compares versions and keeps your own changes. If both sides changed a file, you choose.
- **Leaves you in charge:** files are copied into your repo, so you can read them, change them and stop using repo-kit whenever you like.

## Quick start

You need git, [Node.js](https://nodejs.org) 22.18 or newer (or 23.6 or newer, if you use Node 23), and [Claude Code](https://claude.com/product/claude-code). To do it without Claude, follow [Applying a profile](docs/using-repo-kit.md#applying-a-profile) instead.

1. Get a copy of repo-kit:

   ```sh
   git clone https://github.com/iangregsondev/repo-kit.git ~/repo-kit
   ```

2. Tell Claude where it is, by adding this to your own `~/.claude/CLAUDE.md`:

   ```markdown
   `~/repo-kit` is my copy of repo-kit, which sets up GitHub repos. When I mention it, or ask to set up a repo or bring one up to date, read `~/repo-kit/README.md` first.
   ```

3. Start Claude Code in the repo you want to set up, and ask:

   ```text
   Which repo-kit profiles would suit this repo?
   ```

Claude lists the profiles that fit, and why. Nothing changes until you ask it to apply one.

## Profiles

Not sure which ones you need? [Groups](docs/groups.md) list the profiles that suit every repo, public repos, repos that make releases, and monorepos. Tell Claude what kind of repo you have, and it suggests a list for you to change before anything is applied.

**Code and releases**

| Profile                                      | What it sets up                                                              |
| -------------------------------------------- | ---------------------------------------------------------------------------- |
| [vite-plus](profiles/vite-plus/profile.md)   | Formatting for any repo, and checks and tests for TypeScript and JavaScript  |
| [nx](profiles/nx/profile.md)                 | Tests and builds for monorepos, only for the projects a change affects       |
| [changesets](profiles/changesets/profile.md) | A changelog, version tags and GitHub releases                                |
| [renovate](profiles/renovate/profile.md)     | Dependency updates, with the small ones grouped into one pull request a week |

**GitHub settings**

| Profile                                                | What it sets up                                                     |
| ------------------------------------------------------ | ------------------------------------------------------------------- |
| [github-settings](profiles/github-settings/profile.md) | Safe repo settings, such as squash merging only and secret scanning |
| [protect-main](profiles/protect-main/profile.md)       | Rules that protect the main branch and release tags                 |

**Issues and pull requests**

| Profile                                              | What it sets up                                                            |
| ---------------------------------------------------- | -------------------------------------------------------------------------- |
| [issue-forms](profiles/issue-forms/profile.md)       | Forms for bug reports, feature requests and tasks                          |
| [needs-info](profiles/needs-info/profile.md)         | A daily workflow for issues that wait for an answer                        |
| [issue-approved](profiles/issue-approved/profile.md) | A check that each pull request closes an approved issue                    |
| [pr-template](profiles/pr-template/profile.md)       | A template for pull request descriptions                                   |
| [ai-label](profiles/ai-label/profile.md)             | A label on pull requests that say AI was used                              |
| [codeowners](profiles/codeowners/profile.md)         | A review request to the maintainer for each pull request from someone else |

**Pages for visitors**

| Profile                                          | What it sets up                                                     |
| ------------------------------------------------ | ------------------------------------------------------------------- |
| [readme](profiles/readme/profile.md)             | A README with a short core and optional sections, such as this one  |
| [contributing](profiles/contributing/profile.md) | A contributing guide                                                |
| [security](profiles/security/profile.md)         | A security policy that says how to report a vulnerability privately |
| [license](profiles/license/profile.md)           | A licence: MIT, GPL-3.0-or-later or AGPL-3.0-or-later               |

**Coding agents**

| Profile                                          | What it sets up                                                               |
| ------------------------------------------------ | ----------------------------------------------------------------------------- |
| [claude-md](profiles/claude-md/profile.md)       | A starter `CLAUDE.md`, so Claude Code follows the same workflow in every repo |
| [agent-skills](profiles/agent-skills/profile.md) | Triage labels, and what Matt Pocock's skills need to know about the repo      |

Each profile's page says which repos it's for and which other profiles it needs.

## Documentation

- [Using repo-kit](docs/using-repo-kit.md): how to apply and update profiles, with Claude or by hand.
- [Groups](docs/groups.md): which profiles suit which repos, and why.
- [Changelog](CHANGELOG.md): what changed in each release.
- [Glossary](GLOSSARY.md): what the words used here mean.
- [Decisions](docs/adr/): why repo-kit works this way.

## Contributing

Bug reports, ideas and pull requests are welcome. Read the [contributing guide](CONTRIBUTING.md) first.

## Security

If you find a vulnerability, don't open a public issue. The [security policy](SECURITY.md) says how to report it privately.

## License

[MIT](LICENSE), with one exception: you may use the files a profile copies into your repo without keeping the licence notice, unless its `profile.md` says to keep it.

The licence texts in `profiles/license/parts/` aren't covered by repo-kit's licence. The GPL and AGPL belong to the Free Software Foundation: you may copy them, but not change them. You may use the MIT text without repo-kit's notice.
