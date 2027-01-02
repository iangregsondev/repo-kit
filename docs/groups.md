# Groups

A group lists the profiles that suit every repo with one thing in common, such as being public. A repo can be in several: a public app that makes releases is in the first three below. Together, they're a starting point, so add or leave out any profile you like.

[Choosing profiles](using-repo-kit.md#choosing-profiles) says how to go from groups to a set-up repo.

## Every repo

For any repo on GitHub, in any language, public or private.

| Profile                                                   | Why it's here                                                                                            |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| [github-settings](../profiles/github-settings/profile.md) | Safe settings and squash merging suit any repo                                                           |
| [agent-skills](../profiles/agent-skills/profile.md)       | It adds the labels, and the steps an issue goes through, that other profiles rely on                     |
| [claude-md](../profiles/claude-md/profile.md)             | Claude Code follows the same workflow in every repo                                                      |
| [issue-forms](../profiles/issue-forms/profile.md)         | Every issue starts with the details needed to act on it                                                  |
| [pr-template](../profiles/pr-template/profile.md)         | Every pull request says what changed and how it was tested                                               |
| [issue-approved](../profiles/issue-approved/profile.md)   | People and agents can forget to agree an issue first, even in a repo with one maintainer                 |
| [readme](../profiles/readme/profile.md)                   | Every project needs a page that says what it is and how to start                                         |
| [vite-plus](../profiles/vite-plus/profile.md)             | It formats Markdown, YAML and JSON, which every repo has, and checks and tests TypeScript and JavaScript |
| [renovate](../profiles/renovate/profile.md)               | Every repo has dependencies, even if they're only GitHub Actions                                         |

## Public

For repos that anyone can see, where people you don't know can open issues and pull requests.

| Profile                                             | Why it's here                                                                                 |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| [license](../profiles/license/profile.md)           | Without a licence, others have no clear permission to use the code                            |
| [security](../profiles/security/profile.md)         | People need a private way to report a vulnerability, which GitHub only offers in public repos |
| [contributing](../profiles/contributing/profile.md) | People outside the project find out how to help before they start                             |
| [codeowners](../profiles/codeowners/profile.md)     | The maintainer is asked to review each pull request from someone else                         |
| [needs-info](../profiles/needs-info/profile.md)     | People outside the project don't always answer questions, so their issues would pile up       |
| [ai-label](../profiles/ai-label/profile.md)         | It shows which pull requests from other people used AI                                        |
| [protect-main](../profiles/protect-main/profile.md) | Nobody can change the main branch without a pull request that passed its checks               |

`codeowners` and `protect-main` also suit private repos with a paid GitHub plan.

## Makes releases

For repos whose users need to know which version they have and what changed in it, such as a library, a command line tool or an app people install.

| Profile                                         | Why it's here                                                                       |
| ----------------------------------------------- | ----------------------------------------------------------------------------------- |
| [changesets](../profiles/changesets/profile.md) | Each release gets a version tag and a changelog, in the same way for every language |

## Monorepo

For repos that hold several apps or packages.

| Profile                         | Why it's here                                                                    |
| ------------------------------- | -------------------------------------------------------------------------------- |
| [nx](../profiles/nx/profile.md) | Each pull request runs only the tests and builds of the projects that it affects |

Add `nx` only if the repo has projects in more than one language, or its tests and builds are slow. Otherwise `vite-plus` is enough, because Vite+ can run tasks across packages too, with `vp run`. The `changesets` profile doesn't work in a monorepo [yet](https://github.com/iangregsondev/repo-kit/issues/84).
