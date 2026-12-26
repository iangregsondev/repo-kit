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
- **Gaps** in `files/` look like `{{gap: the project's name}}`, on one line. The script lists the ones not filled in yet. Use as few files as possible for them: once a gap is filled in, that file clashes whenever repo-kit changes it. In YAML, put a gap in quotes, such as `name: "{{gap: the project's name}}"`, or the formatter breaks it.
- **A one-time profile** is only a starting point, so it's never updated. Its `profile.md` starts with exactly these lines:

  ```markdown
  ---
  one-time: true
  ---
  ```

  No other setting can go there, and any other `profile.md` can't start with `---`.

- **When you add a profile**, add a line for it under "Profiles" in `README.md`.
- **To apply a new profile to repo-kit itself**, use two PRs: one that adds the profile, then one that applies it. The script only uses profiles merged on `main`.

**Before opening a PR**, run `vp check`, and `vp test` if you changed the script. To set them up, install Vite+ as described under "Before you start" in `profiles/vite-plus/profile.md`, then run `vp install`.
