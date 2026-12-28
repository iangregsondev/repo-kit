# contributing

Adds a guide for people who want to help with the project. It says how to report a problem, what the labels on their issue mean, when they can start work, and what their pull request needs. People then find out before they start, not when their pull request is turned down.

It's for public repos on GitHub that use the [`agent-skills`](../agent-skills/profile.md), [`issue-forms`](../issue-forms/profile.md) and [`pr-template`](../pr-template/profile.md) profiles. A private repo can use it too, with a few changes.

## What it adds

This file is copied whole, and has six gaps to fill in:

| File              | What it does                                                                |
| ----------------- | --------------------------------------------------------------------------- |
| `CONTRIBUTING.md` | The guide. GitHub links to it when someone opens an issue or a pull request |

The guide describes what other profiles set up:

| Profile                                          | What the guide says about it                                                     | Needed |
| ------------------------------------------------ | -------------------------------------------------------------------------------- | ------ |
| [`agent-skills`](../agent-skills/profile.md)     | What the five triage labels mean, and that work starts once an issue is approved | Yes    |
| [`issue-forms`](../issue-forms/profile.md)       | Which form to choose                                                             | Yes    |
| [`pr-template`](../pr-template/profile.md)       | To fill in the template, and say on its `**AI:**` line whether AI was used       | Yes    |
| [`needs-info`](../needs-info/profile.md)         | That an issue closes after 14 days without an answer                             | No     |
| [`issue-approved`](../issue-approved/profile.md) | That the check `Issue approved` fails at first on a small wording fix            | No     |

Without one of the last two, you change a sentence, as described under ["Apply it"](#apply-it).

## Before you start

- **Install [GitHub's command line tool](https://cli.github.com)**, `gh`, and sign in with `gh auth login`. The checks use it.
- **Apply the three profiles it needs**, before this one or in the same pull request.
- **Check that private vulnerability reporting is on**, because the guide sends security problems there. This says `true` if it's on:

  ```sh
  gh api "repos/{owner}/{repo}/private-vulnerability-reporting" --jq .enabled
  ```

  The [`github-settings`](../github-settings/profile.md) profile turns it on in a public repo. The [`security`](../security/profile.md) profile adds a full security policy.

- **Check that the repo has a `LICENSE` file**, because the guide says contributions come under it. If it has another name, such as `LICENSE.md`, change the link at the end of the guide once you've copied it. If there's none, the [`license`](../license/profile.md) profile adds one.
- **Check whether the repo already has a guide:**

  ```sh
  git ls-files | grep -iE '(^|/)contributing(\.[a-z]+)?$'
  ```

  - **It prints nothing:** go on. If the repo's owner has a repo called `.github` with a guide in it, this repo uses that one now, and this profile's file replaces it. Copy over anything you still need.
  - **It prints `CONTRIBUTING.md`:** the script stops when you apply the profile, and asks which version to keep.
  - **It prints the same name in other capitals**, such as `contributing.md`: rename it and commit that first, because macOS and Windows treat the two names as one file, and the script can't copy over it. Use the name it printed:

    ```sh
    git mv contributing.md CONTRIBUTING.md
    git commit -m "docs: rename the contributing guide"
    ```

    The script then asks which version to keep, as above.

  - **It prints a guide with another ending or in another folder**, such as `CONTRIBUTING.rst` or `.github/CONTRIBUTING.md`: after you apply the profile, move what you want to keep into the new file, and delete the old one. GitHub links to only one, and one in `.github/` wins over this one.
  - **It prints something else**, such as `src/contributing.ts`: that's not a guide, so leave it.

## Apply it

1. **Copy the file**, from the root of the repo you're setting up:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts apply contributing
   ```

2. **Fill in the gaps** in `CONTRIBUTING.md`. Answer these questions, and replace each gap whole, braces included:
   - **What's the project called?**
   - **What are the repo's owner and name?** They go in two links. This prints them:

     ```sh
     gh repo view --json nameWithOwner --jq .nameWithOwner
     ```

   - **What must people leave out of a public issue?** For example, "customers' names and email addresses". Use the same answer as in the bug form from `issue-forms`. If nothing comes to mind, delete ", such as" and the gap.
   - **Which language should people write in?** For example, "English", or "English or Spanish".
   - **How does someone set up the project and check a change?** Say what to install first, then give the commands to set it up, run the checks and run the tests. Try them in a new copy of the repo, because it's easy to forget something you installed long ago.

3. **Check whether the repo has `needs-info`:**

   ```sh
   ls .github/workflows/needs-info.yml
   ```

   If it says there's no such file, nothing closes an issue by itself. In the row for `needs-info`, replace everything after "Answer it in a comment." with this:

   ```markdown
   If there's no reply, the maintainer may close the issue.
   ```

4. **Check whether the repo has `issue-approved`:**

   ```sh
   ls .github/workflows/issue-approved.yml
   ```

   If it says there's no such file, no check fails. Under "Before you open a PR", delete this sentence:

   ```markdown
   The `Issue approved` check will fail at first, which is expected: it passes once the maintainer adds the `no-issue-needed` label.
   ```

5. **If private vulnerability reporting is off, or the repo is private**, change the "Security problems" section to say where to report them instead, such as an email address. In a private repo, also delete the paragraph that starts with "**Issues are public.**"

6. **Read the whole guide once.** It sets rules and makes promises for you, so change what doesn't fit the project:

   - Every change in behaviour needs a test.
   - AI is allowed, if people say so and understand the result.
   - A pull request completes a whole issue. This is for contributors, so that no work is left half done. You can still split an issue over several pull requests yourself, with "Part of #123" from the pull request template.
   - There's nothing extra to sign. Delete that sentence if contributors must accept an agreement, such as a CLA or DCO.

7. **Merge the file into the main branch.** GitHub only links to it from there.

## Check that it worked

- **No gaps are left.** This must print nothing:

  ```sh
  grep -n '{{gap' CONTRIBUTING.md
  ```

- **It doesn't describe a workflow the repo doesn't have.** This must print nothing. If it prints a line, go back to step 3 or 4:

  ```sh
  test -f .github/workflows/needs-info.yml || grep -n '14 days' CONTRIBUTING.md
  test -f .github/workflows/issue-approved.yml || grep -n 'no-issue-needed' CONTRIBUTING.md
  ```

- **The files it links to exist.** This must list all three, with no error. If your licence file has another name, use that:

  ```sh
  ls LICENSE .github/pull_request_template.md docs/agents/triage-labels.md
  ```

- **GitHub found the guide.** Do this after the merge. It must print the address of `CONTRIBUTING.md` in this repo:

  ```sh
  gh api graphql -F owner='{owner}' -F name='{repo}' -f query='
    query($owner: String!, $name: String!) {
      repository(owner: $owner, name: $name) { contributingGuidelines { url } }
    }' --jq .data.repository.contributingGuidelines.url
  ```

  Open it, and try both links that start with `https://github.com/`. They should open a private security report and the list of issue forms. Don't send anything.

## Good to know

- **When you change how the repo works, change the guide too.** Nothing checks that it still matches, such as after you rename a label or change the 14 days.
- **The two links name the repo in full on purpose.** Shorter ones would point to the fork when someone reads the guide there. If the repo gets a new name or owner, change them.
- **Agents may not read this file.** Rules for them go in `CLAUDE.md`, such as from the [`claude-md`](../claude-md/profile.md) profile.
- **`needs-info` links to the guide** in the comment it leaves when it closes an issue. That starts by itself once the guide is on the main branch.

## Update it

1. **Note the version the repo has now**, which is beside `contributing` in `.repo-kit.yml`.

2. **Update the file:**

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts update contributing
   ```

   Your answers to the gaps are in this file, so it clashes whenever repo-kit changed it too. Keep yours, and add repo-kit's changes by hand in the next step:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts update contributing --keep CONTRIBUTING.md
   ```

3. **See what changed in the guide and the instructions.** Use the version you noted, and the one that's in `.repo-kit.yml` now:

   ```sh
   git -C ~/repo-kit diff <old version> <new version> -- profiles/contributing
   ```

   Make the same changes in your own file, but keep what the repo changed on purpose.
