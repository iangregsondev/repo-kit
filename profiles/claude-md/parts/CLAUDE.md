# {{gap: the project's name}}

## Workflow

For every change to files in this repo:

1. Open a GitHub issue first.
2. Check the issue is labelled `ready-for-agent` or `ready-for-human`. If it has neither, stop and tell the maintainer. See `docs/agents/triage-labels.md`.
3. Work in a worktree, on a branch from `origin/main` numbered after the issue, such as `chore/1-short-name`. When work starts, assign the issue: `gh issue edit <n> --add-assignee @me`.
4. Leave changes uncommitted until the maintainer has reviewed them. Commit, push and open a PR only after they say so. Assign the PR too: `gh pr create --assignee @me`.

If you don't have permission to assign, start only once the maintainer has assigned the issue to you, and leave out `--assignee @me`.

Small wording fixes, such as typos and broken links, don't need an issue if the maintainer agrees. Skip steps 1 and 2, don't assign an issue, and leave the number out of the branch name, such as `docs/fix-typo`.

## Architecture

Read `{{gap: the page that describes the architecture, such as docs/architecture.md}}` before writing code or deciding where a file goes. If a change makes it wrong, update it in the same PR.

## Tests

Write the test first, one behaviour at a time: run it and see it fail for the expected reason, then write the code that makes it pass. Never write all the tests up front, or the code before its test.

For a bug, start with a test that reproduces it. Generated code, settings and purely visual changes don't need a test first. If anything else isn't worth testing, say why in the PR.

## {{gap: a subject only this repo has rules for, such as its language}}

{{gap: the rules for that subject}}
