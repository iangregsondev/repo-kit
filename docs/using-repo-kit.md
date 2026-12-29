# Using repo-kit

How to apply profiles to a repo and update them later. You can ask Claude Code to do it, or do it yourself. To see which profiles there are, look at [Profiles](../README.md#profiles) in the README.

## Ask Claude

Set this up once, as the [quick start](../README.md#quick-start) says. Then ask for what you want in your own words, such as:

- "Which profiles are there, and which ones does this repo have?"
- "What would the issue-forms profile change here?"
- "Set up the issue forms with repo-kit."
- "Is this repo up to date with repo-kit?"
- "The update stopped because both sides changed a file. What should I do?"

## If you're Claude

Run `git pull` in repo-kit first, then:

- **For a question, change nothing in the repo.**
  - **What's available:** [Profiles](../README.md#profiles) lists them, and each one's `profiles/<profile>/profile.md` explains it, including which others it needs.
  - **What the repo has:** its `.repo-kit.yml` lists the profiles and their versions, and `check` shows what differs.
  - **Whether it's up to date:** compare each version with repo-kit's newest release, or its newest commit if there are no releases. `git -C ~/repo-kit diff <repo's version> <newest version> -- profiles/<profile>` shows what changed. Two cases are already up to date:
    - **The repo's version is newer than that release**, because it's a later commit. This prints "newer" if so: `git -C ~/repo-kit merge-base --is-ancestor <newest version> <repo's version> && echo newer`
    - **The profile is one-time**, such as `readme`: `check` says so. It's never updated, but its `profile.md` can say how to add something newer by hand.
- **To apply or update a profile, follow the steps under [Applying a profile](#applying-a-profile) or [Updating a profile](#updating-a-profile).** Say what you're going to change before you change it.
- **When a file clashes, don't choose yourself.** Show how the versions differ, suggest one, and let the person decide.

## Applying a profile

You need git, [Node.js](https://nodejs.org) 22.18 or newer (or 23.6 or newer, if you use Node 23), and a copy of repo-kit on your computer. The examples here assume it's in `~/repo-kit`:

```sh
git clone https://github.com/iangregsondev/repo-kit.git ~/repo-kit
```

Work from the repo you're setting up, not from repo-kit, so that its own rules and checks apply. Start a new branch there, then:

1. **Copy the profile's files.** This also notes the profile and its version in `.repo-kit.yml`:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts apply <profile>
   ```

   If your repo already has a different version of a file, nothing is changed. Run the command again and choose for each file: `--overwrite <path>` takes the profile's version, and `--keep <path>` keeps yours. A file with changes you haven't committed is never overwritten.

2. **Fill in the gaps.** The script lists each one with its file and line. A gap looks like `{{gap: the project's name}}`: replace all of it, braces included.

3. **Follow the profile's instructions** for anything the script can't do, such as changing GitHub settings:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts show <profile> profile.md
   ```

4. **Open a pull request** with the files, including `.repo-kit.yml`, so they're reviewed like any other change. GitHub settings, labels and rulesets aren't files, so they're changed directly.

The script's own messages leave out the start of the command. When one says `run: show license profile.md`, put `node ~/repo-kit/scripts/repo-kit.ts` in front.

`apply` uses repo-kit's newest release, or its newest commit if there are no releases yet. To use another version, add `--version <version>`.

## Updating a profile

Get the newest script first, with `git pull` in your copy of repo-kit. Then work from the repo you're updating, on a new branch.

1. **See what your repo has.** This lists each profile's version, the files that differ from what it copied, and any gaps still to fill in. It changes nothing:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts check
   ```

   Differences are normal: they're your repo's own changes. "No differences" covers only the files a profile copied, not parts of files that were added by hand.

2. **Update a profile:**

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts update <profile>
   ```

   It compares each file as your repo received it, as it is now, and as it is in the new version:

   | Changed by     | What happens                        |
   | -------------- | ----------------------------------- |
   | Only repo-kit  | The new version replaces it         |
   | Only your repo | Your version stays                  |
   | Both           | Nothing is changed until you choose |

   When both changed a file, the script prints the `show` commands that let you compare the versions. Then run the update again with `--overwrite <path>` or `--keep <path>` for each file. To combine the two, keep yours and add repo-kit's changes by hand.

3. **Follow the profile's instructions again**, because a new version can also change settings, or parts of files that were added by hand:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts show <profile> profile.md
   ```

4. **Open a pull request** with the changes, including `.repo-kit.yml`.

Files that a profile no longer has are listed, but never deleted. Some profiles, such as a README, are only a starting point: they're never updated, and `check` lists only their gaps.
