# claude-md

Adds a starter `CLAUDE.md`, the file Claude Code reads at the start of every chat. It tells Claude how work is done in the repo, so it follows the same workflow in every repo from its first chat. It also keeps each person's own Claude Code files out of git. When the workflow here improves, an [update](#update-it) brings the changes to your repo.

It's for repos on GitHub that also use the [`agent-skills`](../agent-skills/profile.md) profile.

## What it adds

You add both parts by hand, because each repo has its own version of these files:

| Part              | Goes in                                        |
| ----------------- | ---------------------------------------------- |
| `parts/CLAUDE.md` | `CLAUDE.md`, or the file the repo uses instead |
| `parts/gitignore` | `.gitignore`                                   |

The starter has these sections:

| Section             | What it says                                                                                                                                                | Why                                                                             |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Workflow            | Start from an approved issue, assign it, work in a worktree, and wait for review to commit. Small wording fixes can skip the issue if the maintainer agrees | The maintainer decides what gets worked on, and sees each change before it's in |
| Problems you notice | Report a problem the task doesn't cover, instead of fixing it in passing. Search the issues first, and create one only if the maintainer agrees             | Problems don't get lost, and each change stays about one thing                  |
| Architecture        | Which page to read before writing code, and to keep it right                                                                                                | New code goes where it belongs, and the page doesn't fall behind                |
| Tests               | Write each test before its code, and what doesn't need one first                                                                                            | A test that has never failed may not test anything                              |
| The repo's own ones | Whatever only this repo needs, such as rules for its language. This section is a gap                                                                        | The other sections can stay the same in every repo                              |

## Before you start

- **Apply [`agent-skills`](../agent-skills/profile.md) too**, before this profile or in the same pull request. The starter uses its `needs-triage`, `ready-for-agent` and `ready-for-human` labels, and points to its `docs/agents/triage-labels.md`.
- **Install [GitHub's command line tool](https://cli.github.com)**, `gh`, and sign in with `gh auth login`. The starter uses it to search, create and assign issues, and to open pull requests.
- **Check the name of the main branch.** The workflow says `origin/main`. If yours has another name, change it there.

## Apply it

1. **Note the profile and its version in `.repo-kit.yml`**, from the root of the repo you're setting up:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts apply claude-md
   ```

   It says there are no files to copy, which is expected.

2. **Add the starter to `CLAUDE.md`.** If the repo has no `CLAUDE.md`, `.claude/CLAUDE.md` or `AGENTS.md`, this creates it:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts show claude-md parts/CLAUDE.md > CLAUDE.md
   ```

   If it has one of them, don't run that: it would replace the file, or add a second one with its own rules. Print the starter instead, and add its sections to the file by hand:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts show claude-md parts/CLAUDE.md
   ```

   - **Title:** keep the one the file has. If it has none, such as when `agent-skills` created the file, add the starter's.
   - **Order:** put the starter's sections above "Agent skills".
   - **The file already covers a subject**, such as tests: don't add a second set of rules. Compare the two, and let the maintainer decide which to keep.
   - **The repo has `AGENTS.md`:** add the sections there, so that other agents see them too. Then make sure Claude Code loads that file, because by default it ignores `AGENTS.md` in a repo with a `CLAUDE.md` or `.claude/CLAUDE.md`, and for anyone who has a `CLAUDE.local.md`:

     - **It has `CLAUDE.md`:** add the line `@AGENTS.md` at the top.
     - **It has only `.claude/CLAUDE.md`:** add the line `@../AGENTS.md` at the top.
     - **It has neither:** create a `CLAUDE.md` that loads it:

       ```sh
       echo '@AGENTS.md' > CLAUDE.md
       ```

     Skip this if one of them already loads `AGENTS.md`, with a line like these or as a symlink. Before you add a line, compare the two files, because Claude then reads both. If they disagree, let the maintainer decide which rule to keep.

3. **Fill in the gaps.** Replace each one whole, braces included:
   - **The project's name**, in the title.
   - **The page that describes the architecture**, such as `docs/architecture.md`. If there's no such page yet, leave out the "Architecture" section, and add it when there is one.
   - **A subject only this repo has rules for, and its rules.** Repeat the section for each subject, or leave it out if there are none. For example:

     ```markdown
     ## Python

     Use `uv` to add packages and run commands, never `pip`.
     ```

4. **Add the lines to `.gitignore`.** If the repo has no `.gitignore`, this creates it:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts show claude-md parts/gitignore > .gitignore
   ```

   If it has one, print the lines instead, and add each one that isn't already there:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts show claude-md parts/gitignore
   ```

## Check that it worked

- **No gaps are left.** The script doesn't list gaps in parts, so check them yourself. This must print nothing, unless your `CLAUDE.md` mentions gaps for another reason. If your sections are in `.claude/CLAUDE.md` or `AGENTS.md`, use that name:

  ```sh
  grep -n '{{gap' CLAUDE.md
  ```

- **None of the personal files is in git already.** Git keeps tracking a file that was committed before it was ignored. This must print nothing:

  ```sh
  git ls-files CLAUDE.local.md CLAUDE.repo.local.md .claude/settings.local.json .claude/worktrees
  ```

  If it lists a file, `git rm --cached <file>` takes it out of git and leaves it on your computer. The repo's history still has it. Do this before the next check, which leaves out files that git tracks.

- **The repo ignores the personal files.** Each of the four must be listed with `.gitignore` in front. Another path there means that only your own computer ignores it:

  ```sh
  git check-ignore -v CLAUDE.local.md CLAUDE.repo.local.md .claude/settings.local.json .claude/worktrees/
  ```

- **Claude follows the workflow.** Start a new chat in the repo, and ask "How do I start a change here?" It should say to open an issue, wait until it's labelled `ready-for-agent` or `ready-for-human`, and work in a worktree on a branch numbered after it.

## Good to know

- **You can keep your own instructions in `CLAUDE.local.md`**, beside `CLAUDE.md`. Claude Code reads both. Git ignores it, so nobody else gets it, and it isn't part of repo-kit. Git doesn't copy ignored files into new worktrees, so add it there yourself.
- **Claude Code doesn't read `CLAUDE.repo.local.md` by itself.** It's for people whose `CLAUDE.local.md` links to instructions they use in several repos, and who want a separate file for one repo. Link to it with a line in `CLAUDE.local.md` that says `@CLAUDE.repo.local.md`.
- **These are instructions, not checks.** Claude can miss one, and nothing here stops a pull request that has no issue. The [`issue-approved`](../issue-approved/profile.md) profile adds a check that fails one, and [`protect-main`](../protect-main/profile.md) can then block the merge.
- **A profile that checks part of the workflow explains itself** in a file in `docs/agents/`, such as which label a small fix needs. `triage-labels.md` tells agents to read those files, so the starter doesn't mention them.
- **Keep `CLAUDE.md` short.** Claude reads all of it in every chat. Put longer explanations on their own page, and say when to read it.

## Update it

1. **Note the version the repo has now**, which is beside `claude-md` in `.repo-kit.yml`.

2. **Get the newest version, and note it in `.repo-kit.yml`:**

   ```sh
   git -C ~/repo-kit pull
   node ~/repo-kit/scripts/repo-kit.ts update claude-md
   ```

3. **See what changed in the parts and the instructions.** Use the version you noted, and the one that's in `.repo-kit.yml` now:

   ```sh
   git -C ~/repo-kit diff <old version> <new version> -- profiles/claude-md
   ```

   Make the same changes in your own files, but keep what the repo changed on purpose.
