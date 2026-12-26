# Profiles are folders of instructions, not Copier templates

A profile is a folder with a `profile.md`, which says what it sets up, why and how to check it, and a `files/` folder with the files to copy whole. Pieces that can't be copied whole, such as a section for a file the repo already has or a choice of licences, go in a `parts/` folder, and `profile.md` says how to add them. Claude usually follows it, but a person can too. Setting up a repo is more than files: it also means settings, labels and rulesets, and fitting into what the repo already has, which takes judgement.

Everything is a profile, including single templates such as a README or PR template, so there is one way to find, apply and record things. A one-time profile, such as a README, is never updated after that.

## Considered Options

- **Copier templates:** Copier merges updates into a repo's files automatically, which we give up. But it is built around files, so settings and labels would need scripts beside it, and files with gaps become templates that are harder to read and test.
- **Templates kept apart from profiles:** a second kind of thing, with its own rules for copying and updating, for no gain.
- **A settings file in each profile, so a script adds the parts too:** the script could also check them later, but each kind of part needs its own method, and editing files the repo wrote is where mistakes are most likely.

## Consequences

A script can update a file that only repo-kit changed. When the repo changed it too, someone, usually Claude, has to compare the versions and decide what to keep. Copier could return for profiles that only copy files, if automatic merging is missed.

No script can tell whether a repo's parts have changed, so `profile.md` must say how to compare them.
