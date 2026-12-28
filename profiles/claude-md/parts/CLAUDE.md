# {{gap: the project's name}}

## Workflow

For every change to files in this repo:

1. Open a GitHub issue first.
2. Check the issue is labelled `ready-for-agent` or `ready-for-human`. If it has neither, stop and tell the maintainer. See `docs/agents/triage-labels.md`.
3. Work in a worktree, on a branch from `origin/main` numbered after the issue, such as `chore/1-short-name`. When work starts, assign the issue: `gh issue edit <n> --add-assignee @me`.
4. Leave changes uncommitted until the maintainer has reviewed them. Commit, push and open a PR only after they say so. Assign the PR too: `gh pr create --assignee @me`.

If you don't have permission to assign, start only once the maintainer has assigned the issue to you, and leave out `--assignee @me`.

Small wording fixes, such as typos and broken links, don't need an issue if the maintainer agrees. Skip steps 1 and 2, don't assign an issue, and leave the number out of the branch name, such as `docs/fix-typo`.

## Problems you notice

If you notice a problem that your current task doesn't cover, don't fix it as part of that change, and don't ignore it. If you can't finish your task without a fix, say so and wait.

**If it could be a security problem, tell the maintainer privately and stop**, even if it's in another project. Don't put it in an issue, PR or comment, because those may be public. The maintainer decides how to report it.

For any other problem:

1. Tell the maintainer what you found and how to reproduce it. If it only needs a small wording fix, offer to make that separately without an issue, as "Workflow" says, and skip the next steps.
2. Search the issues, including closed ones: `gh issue list --state all --search "<words>"`. If an open one covers it, offer to add a comment with what's new. If a closed one does, tell the maintainer why it was closed, and let them decide.
3. Otherwise, draft an issue: what's wrong, how to reproduce it, and what you expected. Create it only once the maintainer agrees, with `--label needs-triage` or the label they agreed.
4. Once it's labelled `ready-for-agent` or `ready-for-human`, offer to work on it, following "Workflow".

If the problem is in something this repo gets from elsewhere, such as a repo-kit profile listed in `.repo-kit.yml`, search and draft the issue for that project instead: add `-R <owner>/<repo>` to the `gh` commands. Leave out anything about this repo that isn't public. Create it only if the project is the maintainer's too, and they agree. Follow that project's own rules for labels. If it isn't theirs, give them the draft to post.

## Architecture

Read `{{gap: the page that describes the architecture, such as docs/architecture.md}}` before writing code or deciding where a file goes. If a change makes it wrong, update it in the same PR.

## Tests

Write the test first, one behaviour at a time: run it and see it fail for the expected reason, then write the code that makes it pass. Never write all the tests up front, or the code before its test.

For a bug, start with a test that reproduces it. Generated code, settings and purely visual changes don't need a test first. If anything else isn't worth testing, say why in the PR.

## {{gap: a subject only this repo has rules for, such as its language}}

{{gap: the rules for that subject}}
