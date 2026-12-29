# CLAUDE.md

repo-kit holds profiles: folders that each set up one thing in a repo. `docs/using-repo-kit.md` says how they're used.

- **Words:** before writing docs, issues or a profile, read `GLOSSARY.md` and use its terms.
- **Decisions:** before changing how profiles are built, copied, recorded or versioned, read `docs/adr/`.
- **Write each profile for a stranger's repo.** Names of projects, people and accounts are gaps to fill in, listed in `profile.md`. The only names to keep are repo-kit's own, those of tools, and those in copyright notices of files copied from elsewhere.
- **Write each `profile.md` so a person can follow it without Claude:** give every command in full, and list every gap to fill in.

## Workflow

For every change to files in this repo:

1. Open a GitHub issue first.
2. Check the issue is labelled `ready-for-agent` or `ready-for-human`. If it has neither, stop and tell the maintainer. See `docs/agents/triage-labels.md`.
3. Work in a worktree, on a branch from `origin/main` numbered after the issue, such as `chore/1-short-name`. When work starts, assign the issue: `gh issue edit <n> --add-assignee @me`.
4. Leave changes uncommitted until the maintainer has reviewed them. Commit, push and open a PR only after they say so. Assign the PR too: `gh pr create --assignee @me`.

If you don't have permission to assign, start only once the maintainer has assigned the issue to you, and leave out `--assignee @me`.

Small wording fixes, such as typos and broken links, don't need an issue if the maintainer agrees. Skip steps 1 and 2, don't assign an issue, and leave the number out of the branch name, such as `docs/fix-typo`.

- **PR descriptions:** start from `.github/pull_request_template.md` and fill in every section. `gh pr create --body` doesn't add the template by itself.

## Problems you notice

If you notice a problem that your current task doesn't cover, don't fix it as part of that change, and don't ignore it. If you can't finish your task without a fix, say so and wait.

**If it could be a security problem, tell the maintainer privately and stop**, even if it's in another project. Don't put it in an issue, PR or comment, because those may be public. The maintainer decides how to report it.

For any other problem:

1. Tell the maintainer what you found and how to reproduce it. If it only needs a small wording fix, offer to make that separately without an issue, as "Workflow" says, and skip the next steps.
2. Search the issues, including closed ones: `gh issue list --state all --search "<words>"`. If an open one covers it, offer to add a comment with what's new. If a closed one does, tell the maintainer why it was closed, and let them decide.
3. Otherwise, draft an issue: what's wrong, how to reproduce it, and what you expected. Create it only once the maintainer agrees, with `--label needs-triage` or the label they agreed.
4. Once it's labelled `ready-for-agent` or `ready-for-human`, offer to work on it, following "Workflow".

If the problem is in something this repo gets from elsewhere, such as a repo-kit profile listed in `.repo-kit.yml`, search and draft the issue for that project instead: add `-R <owner>/<repo>` to the `gh` commands. Leave out anything about this repo that isn't public. Create it only if the project is the maintainer's too, and they agree. Follow that project's own rules for labels. If it isn't theirs, give them the draft to post.

## What the script expects

`scripts/repo-kit.ts` applies, checks and updates profiles. Each one is a folder, `profiles/<profile>/`:

- **`profile.md`** is required. Without it, the script doesn't treat the folder as a profile.
- **`files/`** holds files to copy whole, at the paths they'll have in the repo: `files/.github/labels.yml` becomes `.github/labels.yml`.
- **`parts/`** holds text that goes into a file the repo already has. The script never copies it, so `profile.md` says where each part goes, and how to compare it when updating.
- **A script of the profile's own**, such as `settings.ts`, goes beside `profile.md`. It's never copied: people run it from their copy of repo-kit, so it always does what the newest version says. What several of these scripts need, such as reading from GitHub, is in `scripts/github.ts`. Their tests go in `scripts/`, because the test setup leaves out `profiles/`.
- **Gaps** in `files/` look like `{{gap: the project's name}}`, on one line. The script lists the ones not filled in yet. Use as few files as possible for them: once a gap is filled in, that file clashes whenever repo-kit changes it. In YAML, put a gap in quotes, such as `name: "{{gap: the project's name}}"`, or the formatter breaks it.
- **A one-time profile** is only a starting point, so it's never updated. Its `profile.md` starts with exactly these lines:

  ```markdown
  ---
  one-time: true
  ---
  ```

  No other setting can go there, and any other `profile.md` can't start with `---`.

- **When you add a profile**, add a short line for it under the heading that fits, in "Profiles" in `README.md`. Then decide which groups it belongs in, and add it to each one in `docs/groups.md`, with why. A test fails if it's in none.
- **To apply a new profile to repo-kit itself**, use two PRs: one that adds the profile, then one that applies it. The script only uses profiles merged on `main`. Apply it with `--version origin/main`, because the script otherwise uses the newest release, which may not have it yet.

## Tests

Write the test first, one behaviour at a time: run it and see it fail for the expected reason, then write the code that makes it pass. Never write all the tests up front, or the code before its test.

For a bug, start with a test that reproduces it. Generated code, settings and purely visual changes don't need a test first. If anything else isn't worth testing, say why in the PR.

## Changesets

A PR that changes a profile or the script needs a changeset, which becomes a line in the changelog. Add one with `vp exec changeset`. If the change needs no release, such as a new comment in the script, run `vp exec changeset --empty`.

- **Start it with what changed**, in bold: the profile's name, or `script`. For example, `**vite-plus:** the workflow now also runs on Node.js 26.` If a PR changes two profiles, add a changeset for each.
- **Write it for someone deciding whether to update.** Say what's different for their repo.
- **Choose the size by how much work the update is for them:**

  | Size  | Meaning                                                                   | Example                                                   |
  | ----- | ------------------------------------------------------------------------- | --------------------------------------------------------- |
  | Major | A repo that updates has to do something extra, or something stops working | A profile is renamed, or the script needs a newer Node.js |
  | Minor | Something new                                                             | A new profile, or a new file or setting in one            |
  | Patch | A fix or clearer words                                                    | A corrected command in `profile.md`                       |

- **Until `v1.0.0`, choose minor for a major change**, and start its text with "Action needed:", after the name: `**vite-plus:** Action needed: …`

## Before opening a PR

Run `vp check`, and `vp test` if you changed the script. To set them up, install Vite+ as described under "Before you start" in `profiles/vite-plus/profile.md`, then run `vp install`.

## Agent skills

### Issue tracker

Issues and specs live in this repo's GitHub Issues, managed with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human` and `wontfix`. Read `docs/agents/triage-labels.md` before opening, labelling or closing an issue, before opening or labelling a PR, after merging a PR that closes an issue, or before suggesting what to work on next.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root, created when first needed. See `docs/agents/domain.md`.
