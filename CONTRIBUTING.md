# Contributing to repo-kit

Bug reports, ideas and pull requests (PRs) are welcome. Replies may take a while.

## Security problems

Never report a security problem in a public issue, PR or comment. [Report it privately](https://github.com/iangregsondev/repo-kit/security/advisories/new) instead.

## Opening an issue

[Open an issue](https://github.com/iangregsondev/repo-kit/issues/new/choose) and choose the form that fits:

- **Bug report:** something is broken or gives the wrong result.
- **Feature request:** you want something new, or an improvement. Start with the problem: what you're trying to do, and what gets in the way.
- **Task:** maintenance, such as docs or tooling.

**Issues are public.** Leave out anything private, including in screenshots and files, such as tokens, and the names of private repos, projects and people.

Write issues and PRs in English.

## What happens next

Labels show where your issue stands:

| Label             | What it means for you                                                                                                                                                               |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `needs-triage`    | The maintainer hasn't decided yet. There's nothing you need to do.                                                                                                                  |
| `needs-info`      | There's a question for you. Answer it in a comment. If there's no reply for 14 days, the issue closes. You can still reply there, but it only reopens if the maintainer reopens it. |
| `ready-for-agent` | The idea is agreed, and anyone can ask to take it. It's also clear enough for an AI agent to do alone.                                                                              |
| `ready-for-human` | The idea is agreed, and anyone can ask to take it. It needs a person, so an AI agent can't do it alone.                                                                             |
| `wontfix`         | It won't go ahead. A comment says why.                                                                                                                                              |

The [triage lifecycle](docs/agents/triage-labels.md#lifecycle) has the full details.

## Before you open a PR

Small wording fixes, such as typos and broken links, don't need an issue. Go straight to a PR. The `Issue approved` check will fail at first, which is expected: it passes once the maintainer adds the `no-issue-needed` label.

Every other PR starts from an issue labelled `ready-for-agent` or `ready-for-human`. That way the idea is agreed first, and nobody wastes their work.

1. Find an issue with one of those labels, or open one and wait for it to get one.
2. Comment to ask if you can take it.
3. Start once it's assigned to you.

Your PR must complete the whole issue and close it, with "Closes #123" in the description. If you want to do only part of an issue, ask in a comment for that part to get its own issue first.

## Setting up the project

You need [Node.js](https://nodejs.org) 22.18 or newer in version 22, 24.11 or newer in version 24, or 26 or newer. You also need [Vite+](https://viteplus.dev/guide/), which gives you the `vp` command. Then run this in your copy of the repo:

```sh
vp install
```

Before you open a PR, check the formatting, linting and types, and run the tests:

```sh
vp check
vp test
```

If you change a profile or the script, add a changeset with `vp exec changeset`. It says what's different for people who update. [CLAUDE.md](CLAUDE.md#changesets) explains how to write one, and how the repo works.

## Opening a PR

Fill in the [PR template](.github/pull_request_template.md), which appears when you open one.

Every change in behaviour needs a test.

The maintainer can turn down any PR, even one that follows this guide.

### Using AI

You can use AI. If you do:

- Say which tool you used and what it did, on the `**AI:**` line in the PR's Summary section.
- Read, test and understand every line before you open the PR.
- Answer questions about it in your own words.

If you didn't use AI, write only "None" on that line.

A PR its author can't explain may be closed.

## License

Your contributions come under the project's [license](LICENSE). There's nothing extra to sign.
