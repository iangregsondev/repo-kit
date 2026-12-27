# agent-skills

Sets a repo up for [Matt Pocock's skills](https://github.com/mattpocock/skills) for coding agents, such as `/triage` and `/grill-with-docs`. The skills need to know where the repo keeps its issues, what its labels mean, and where its glossary and decisions are. This profile adds files that tell them, and creates the labels.

Use it instead of the skills' own setup, `/setup-matt-pocock-skills`, which asks these questions in every repo. This profile gives every repo the same answers, and adds a **lifecycle**: what happens to an issue's label from opening the issue to reopening it, and who decides.

It's for repos that keep their issues on GitHub. For GitLab, or issues kept in local files, use the skills' own setup.

## What it adds

These files are copied whole, and have no gaps to fill in:

| File                           | What it does                                                                 |
| ------------------------------ | ---------------------------------------------------------------------------- |
| `docs/agents/issue-tracker.md` | How to read, create and change issues with GitHub's command line tool        |
| `docs/agents/triage-labels.md` | What the five labels mean, who decides them, and the lifecycle               |
| `docs/agents/domain.md`        | Where the glossary and decisions are, and how to use them                    |
| `docs/agents/LICENSE`          | The licence of the text that comes from the skills. **Keep it in your repo** |

You add this part by hand, because each repo has its own version of the file:

| Part              | Goes in                                        |
| ----------------- | ---------------------------------------------- |
| `parts/CLAUDE.md` | `CLAUDE.md`, or the file the repo uses instead |

It also creates five labels on GitHub: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human` and `wontfix`.

## Before you start

- **Install [GitHub's command line tool](https://cli.github.com)**, `gh`, and sign in with `gh auth login`. You need permission to manage the repo's labels.
- **Install the skills.** Each person who works on the repo needs them. In Claude Code:

  ```sh
  claude plugin install mattpocock-skills@claude-plugins-official
  ```

  For other agents, see [the skills' README](https://github.com/mattpocock/skills#readme).

- **Check whether the repo already uses other names for these labels**, such as `triage` for `needs-triage`:

  ```sh
  gh label list --limit 1000
  ```

  If it does, rename them, and their issues keep them. First search the repo for the old name, because a workflow or an issue form that uses it needs the new one too:

  ```sh
  git grep -n "<old name>"
  gh label edit "<old name>" --name <new name>
  ```

## Apply it

1. **Copy the files**, from the repo you're setting up:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts apply agent-skills
   ```

   If the skills' own setup already made some of these files, the script stops and asks you to choose. Compare them first. Then run the command again and choose for each file it listed: `--overwrite` takes the profile's version, and `--keep` keeps yours, if it has rules you want. For example:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts apply agent-skills --overwrite docs/agents/domain.md --keep docs/agents/issue-tracker.md
   ```

2. **Add the part to `CLAUDE.md`**, or to the file the repo uses instead. This prints it:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts show agent-skills parts/CLAUDE.md
   ```

   - **The repo has `AGENTS.md`:** add it there, so that other agents see it too. Then make sure Claude Code loads that file, because by default it ignores `AGENTS.md` in a repo with a `CLAUDE.md` or `.claude/CLAUDE.md`, and for anyone who has a `CLAUDE.local.md`:

     - **It has `CLAUDE.md`:** add the line `@AGENTS.md` at the top.
     - **It has only `.claude/CLAUDE.md`:** add the line `@../AGENTS.md` at the top.
     - **It has neither:** create a `CLAUDE.md` that loads it:

       ```sh
       echo '@AGENTS.md' > CLAUDE.md
       ```

     Skip this if one of them already loads `AGENTS.md`, with a line like these or as a symlink. Before you add a line, compare the two files, because Claude then reads both. If they disagree, let the maintainer decide which rule to keep.

   - **It has no `AGENTS.md`, but has `CLAUDE.md` or `.claude/CLAUDE.md`:** add it to that file.
   - **It has none of them:** create `CLAUDE.md` with this section in it:

     ```sh
     node ~/repo-kit/scripts/repo-kit.ts show agent-skills parts/CLAUDE.md > CLAUDE.md
     ```

   If the file already has an "Agent skills" section, replace that section. If another of these files has a copy, remove it, so there's only one to keep up to date.

3. **Create the labels.** They appear on GitHub straight away, not when a pull request is merged:

   ```sh
   gh label create needs-triage --color fbca04 --description "Maintainer needs to evaluate this issue"
   gh label create needs-info --color d4c5f9 --description "Waiting on reporter for more information"
   gh label create ready-for-agent --color 0e8a16 --description "Fully specified, ready for an AFK agent"
   gh label create ready-for-human --color 1d76db --description "Requires human implementation"
   gh label create wontfix --color ffffff --description "This will not be worked on"
   ```

   If a label already exists, its command fails with "already exists" and changes nothing. That's expected for `wontfix`, which GitHub adds to most new repos. Run the other commands anyway.

4. **If the repo has several glossaries**, one for each part of a large codebase, change the text under "Domain docs" in the section you added to say so:

   ```markdown
   Multi-context: `GLOSSARY-MAP.md` at the repo root points to each `GLOSSARY.md`. See `docs/agents/domain.md`.
   ```

5. **If people outside the project send pull requests as requests**, and you want `/triage` to include those, change "PRs as a request surface: no" to "yes" in `docs/agents/issue-tracker.md`.

## Check that it worked

- **The labels exist.** Look for all five, and compare their colours and descriptions with the commands above:

  ```sh
  gh label list --limit 1000
  ```

  To make a label that already existed match, run its command again with `--force` at the end.

- **An agent finds the rules.** Start a new chat in the repo, and ask "Which label does a new issue get here, and who can change it?" It should read `docs/agents/triage-labels.md`, and answer `needs-triage` and the maintainer.

## Good to know

- **The lifecycle is done by hand.** Nothing on GitHub enforces it. When someone asks an agent what to work on next, it also looks for replies to questions, and for issues that have had no reply for 14 days. Until someone asks, a reply can go unnoticed. If many people outside the project open issues, apply the [`needs-info`](../needs-info/profile.md) profile too: its workflow checks every day.
- **A workflow that does part of the lifecycle gets its own file in `docs/agents/`**, such as `needs-info.md`. `triage-labels.md` tells agents to read those too. If you add a workflow of your own, describe it in a file there, and leave `triage-labels.md` as it is, so updates don't clash.
- **Issues you already have don't get a label.** This lists the open ones without a triage label, so you can decide each one:

  ```sh
  gh issue list --limit 1000 --search '-label:needs-triage -label:needs-info -label:ready-for-agent -label:ready-for-human -label:wontfix'
  ```

  Leave out any with a `wayfinder:` label, which the `/wayfinder` skill manages itself.

- **Don't run `/setup-matt-pocock-skills` afterwards.** It can replace these files with the skills' own versions, without the lifecycle.
- **`GLOSSARY.md` and `docs/adr/` don't have to exist yet.** The skills create them when there's something to write down.

## Update it

1. **Note the version the repo has now**, which is beside `agent-skills` in `.repo-kit.yml`.

2. **Update the files:**

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts update agent-skills
   ```

   If you changed a file and repo-kit did too, it clashes. Keep yours, and add repo-kit's changes by hand.

3. **See what changed in the part and the instructions**, which the script doesn't update. Use the version you noted, and the one that's in `.repo-kit.yml` now:

   ```sh
   git -C ~/repo-kit diff <old version> <new version> -- profiles/agent-skills/parts profiles/agent-skills/profile.md
   ```

   Make the same changes to the section in your own file. If a label changed, run its new command with `--force` at the end.

## Refresh the skills' files

This is for people who maintain repo-kit. Everyone else gets the result with an update.

`issue-tracker.md` and `domain.md` are exact copies from mattpocock/skills, and so is the start of `triage-labels.md`, up to and including the sentence after its table. They come from this commit, which calls itself version 1.3.2:

```text
349eb107553f051004ac8fb48323ba4e0e804193
```

Compare commits, not version numbers. The skills' files can change without a new version, so these are newer than the ones in the `v1.3.2` tag.

1. **See what changed since then.** The commands below use a new copy of the skills in `~/mattpocock-skills`. If you already have one, run `git -C ~/mattpocock-skills pull` instead of the first line:

   ```sh
   git clone https://github.com/mattpocock/skills.git ~/mattpocock-skills
   git -C ~/mattpocock-skills diff 349eb107553f051004ac8fb48323ba4e0e804193 HEAD -- skills/engineering/setup-matt-pocock-skills LICENSE
   ```

   If that prints nothing, or only changes to the GitLab or local versions of the issue tracker file, there's nothing to refresh. This profile doesn't use those.

2. **Copy the two files**, from a new branch in repo-kit:

   ```sh
   cp ~/mattpocock-skills/skills/engineering/setup-matt-pocock-skills/issue-tracker-github.md profiles/agent-skills/files/docs/agents/issue-tracker.md
   cp ~/mattpocock-skills/skills/engineering/setup-matt-pocock-skills/domain.md profiles/agent-skills/files/docs/agents/domain.md
   ```

3. **Make the other changes by hand:**
   - `triage-labels.md` there: make the same changes at the start of ours, and check that the lifecycle still fits.
   - `LICENSE`: copy the new text into `docs/agents/LICENSE`, below our note at the top.
   - `SKILL.md`: it's the skills' own setup. Look for new files, labels or wording for the `CLAUDE.md` section, and add what this profile needs.

4. **Write the new commit and version in this section**, in the text and in the command. This prints the commit:

   ```sh
   git -C ~/mattpocock-skills rev-parse HEAD
   ```

5. **Add a changeset**, so that other repos hear about it:

   ```sh
   vp exec changeset
   ```
