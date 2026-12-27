# CLAUDE.md

repo-kit holds profiles: folders that each set up one thing in a repo. `README.md` says how they're used.

- **Words:** before writing docs, issues or a profile, read `GLOSSARY.md` and use its terms.
- **Decisions:** before changing how profiles are built, copied, recorded or versioned, read `docs/adr/`.
- **Write each profile for a stranger's repo.** Names of projects, people and accounts are gaps to fill in, listed in `profile.md`. The only names to keep are repo-kit's own, those of tools, and those in copyright notices of files copied from elsewhere.
- **Write each `profile.md` so a person can follow it without Claude:** give every command in full, and list every gap to fill in.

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

- **When you add a profile**, add a line for it under "Profiles" in `README.md`.
- **To apply a new profile to repo-kit itself**, use two PRs: one that adds the profile, then one that applies it. The script only uses profiles merged on `main`. Apply it with `--version origin/main`, because the script otherwise uses the newest release, which may not have it yet.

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
