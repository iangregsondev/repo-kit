# codeowners

Adds a file that makes GitHub ask the maintainer to review each pull request that someone else opens. Nobody has to remember to add a reviewer, and a contributor doesn't need to know who that is.

It's for public repos on GitHub, and for private ones with a paid GitHub plan.

## What it adds

This file is copied whole, and has one gap to fill in:

| File                 | What it does                                          |
| -------------------- | ----------------------------------------------------- |
| `.github/CODEOWNERS` | Says who GitHub asks to review a change, and for what |

It has one rule. The `*` means every file, so it covers every pull request:

- **From someone else, or a bot:** GitHub asks the people in the file for a review. If a pull request is a draft, it asks once it's marked as ready.
- **From someone in the file:** GitHub doesn't ask them, because nobody can review their own pull request. If they're the only one in the file, nobody is asked. This includes pull requests that an agent opens with their account.

**It only asks.** Anyone with write access can still merge without that review. ["Require the review"](#require-the-review) says how to change that, and why someone who works alone shouldn't.

## Before you start

- **Install [GitHub's command line tool](https://cli.github.com)**, `gh`, and sign in with `gh auth login`. The checks use it.
- **Check that the people you'll name can write to the repo.** GitHub ignores anyone who can't:

  ```sh
  gh api "repos/{owner}/{repo}/collaborators?permission=push" --paginate --jq '.[].login'
  ```

  A team needs write access of its own, even if everyone in it already has it, and it must be visible to the organization.

- **Check whether the repo already has a `CODEOWNERS` file:**

  ```sh
  git ls-files | grep -iE '(^|/)codeowners$'
  ```

  - **It prints nothing:** go on.
  - **It prints `.github/CODEOWNERS`:** the script stops when you apply the profile, and asks which version to keep. If it has rules for certain files, keep yours. To also cover everything else, add this profile's rule above them, because the last rule that matches a file wins.
  - **It prints `CODEOWNERS` or `docs/CODEOWNERS`:** GitHub only uses the first one it finds, and looks in `.github/` first. After you apply the profile, move the rules you want to keep into the new file, below its own rule, and delete the old file.

## Apply it

1. **Copy the file**, from the root of the repo you're setting up:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts apply codeowners
   ```

2. **Fill in the gap** in `.github/CODEOWNERS`, and replace it whole, braces included:
   - **Who should review changes to this repo?** Write their GitHub name with `@` in front, such as `@octocat`. A team is `@<organization>/<team>`. For more than one, put them on the same line with a space between them: `* @octocat @hubot`. GitHub then asks all of them.

3. **Merge the file into the main branch.** GitHub uses the file from the branch that a pull request goes into, so the pull request that adds it doesn't ask anyone yet.

## Check that it worked

- **No gap is left.** This must print nothing:

  ```sh
  grep -n '{{gap' .github/CODEOWNERS
  ```

- **GitHub finds no mistakes in it.** Do this after the merge. It must print nothing. If it says "Not Found", the file isn't on the main branch yet:

  ```sh
  gh api "repos/{owner}/{repo}/codeowners/errors" --jq '.errors[] | "Line \(.line): \(.message)"'
  ```

  To check it before the merge, push your branch and use its name:

  ```sh
  gh api "repos/{owner}/{repo}/codeowners/errors?ref=<branch>" --jq '.errors[] | "Line \(.line): \(.message)"'
  ```

- **GitHub asks for the review.** Open the next pull request from someone else or a bot, and look under "Reviewers". You don't need a test pull request for this.

## Good to know

- **Expect a notification for each pull request from a bot**, such as Renovate or a release bot.
- **Pull requests that are already open** may not ask anyone. Add the reviewer to those yourself.
- **When a maintainer joins or leaves, change the file.** GitHub ignores someone who lost access, and you get no notification. Then check again that it has no mistakes, as above.

### Require the review

GitHub can also refuse to merge a pull request until someone in the file approves it. This profile leaves that off, because someone who works alone can't approve their own pull request, so they'd get stuck.

Turn it on only if the file names at least two people. Each one's pull requests then need the approval of another:

1. In the repo's settings on GitHub, open "Rules", then "Rulesets", and create a new branch ruleset. Don't use the name "Protect main": the [`protect-main`](../protect-main/profile.md) profile would change it back.
2. Set its enforcement to "Active", and its target to the default branch.
3. Turn on "Require a pull request before merging". Set "Required approvals" to 1, and turn on "Require review from Code Owners".

One approval is enough, even if the line in the file names more people.

## Update it

1. **Note the version the repo has now**, which is beside `codeowners` in `.repo-kit.yml`.

2. **Update the file:**

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts update codeowners
   ```

   The names you filled in are in this file, so it clashes whenever repo-kit changed it too. Keep yours, and add repo-kit's changes by hand in the next step:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts update codeowners --keep .github/CODEOWNERS
   ```

3. **See what changed in the file and the instructions.** Use the version you noted, and the one that's in `.repo-kit.yml` now:

   ```sh
   git -C ~/repo-kit diff <old version> <new version> -- profiles/codeowners
   ```

   Make the same changes in your own file, but keep what the repo changed on purpose.
