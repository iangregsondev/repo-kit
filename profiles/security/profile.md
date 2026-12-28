# security

Adds a security policy, which tells people how to report a vulnerability privately and what happens after that. Without one, someone who finds a problem may post it in a public issue, where others can use it before it's fixed.

It's for public repos on GitHub. GitHub only offers private vulnerability reporting, which the policy relies on, in public repos.

## What it adds

This file is copied whole, and has three gaps to fill in:

| File          | What it does                                                                                            |
| ------------- | ------------------------------------------------------------------------------------------------------- |
| `SECURITY.md` | The policy. GitHub shows it in the repo's "Security and quality" tab, and links to it from other places |

The policy says:

| Section                   | What it says                                                                     |
| ------------------------- | -------------------------------------------------------------------------------- |
| Reporting a vulnerability | Where to report it, and what to include. Never in public                         |
| Versions that get fixes   | Which versions you still fix                                                     |
| What happens next         | How soon you reply, that the fix is prepared in private, and who gets the credit |

It promises a reply by a certain time, but no date for a fix, because that depends on the problem.

## Before you start

- **Install [GitHub's command line tool](https://cli.github.com)**, `gh`, and sign in with `gh auth login`. You need admin access to the repo.
- **Check that private vulnerability reporting is on.** Otherwise the link in the policy doesn't work. This says `true` if it's on:

  ```sh
  gh api "repos/{owner}/{repo}/private-vulnerability-reporting" --jq .enabled
  ```

  The [`github-settings`](../github-settings/profile.md) profile turns it on, along with other settings. To turn on only this one:

  ```sh
  gh api --method PUT "repos/{owner}/{repo}/private-vulnerability-reporting"
  ```

- **Make sure GitHub tells you about a report.** It only notifies admins and security managers who watch the repo for this. On the repo's page, open "Watch", then choose "All Activity", or "Custom" and "Security alerts". To get an email too, choose "Email" under "Watching" in your [notification settings](https://github.com/settings/notifications).

- **Check whether the repo already has a policy:**

  ```sh
  git ls-files | grep -iE '(^|/)security\.[a-z]+$'
  ```

  - **It prints nothing:** go on. If the repo's owner has a repo called `.github` with a security policy in it, this repo uses that one now, and this profile's file replaces it. Copy over anything you still need.
  - **It prints `SECURITY.md`:** the script stops when you apply the profile, and asks which version to keep.
  - **It prints the same name in other capitals**, such as `security.md`: rename it and commit that first, because macOS and Windows treat the two names as one file, and the script can't copy over it. Use the name it printed:

    ```sh
    git mv security.md SECURITY.md
    git commit -m "docs: rename the security policy"
    ```

    The script then asks which version to keep, as above.

  - **It prints `.github/SECURITY.md` or `docs/SECURITY.md`:** after you apply the profile, move what you want to keep into the new file, and delete the old one. With two, people may see the wrong one.
  - **It prints something else**, such as `src/security.ts`: that's not a policy, so leave it.

## Apply it

1. **Copy the file**, from the root of the repo you're setting up:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts apply security
   ```

2. **Fill in the gaps** in `SECURITY.md`. Answer these questions, and replace each gap whole, braces included:
   - **What are the repo's owner and name?** This prints them:

     ```sh
     gh repo view --json nameWithOwner --jq .nameWithOwner
     ```

   - **Which versions get security fixes?** Name only those you'll really fix, such as "Only the newest release." If the project has no releases, write "Only the newest commit on the main branch."
   - **How soon can you always reply?** This is a public promise, so choose a time you can keep on holiday too, such as "14 days". It covers only the first reply, even if that just says you've seen the report.

3. **Merge the file into the main branch.** GitHub only shows the policy from there.

## Check that it worked

- **No gaps are left.** This must print nothing:

  ```sh
  grep -n '{{gap' SECURITY.md
  ```

- **The link goes to this repo.** This prints the address in the policy. Open it in a browser: you should see a form for a new advisory. Don't send it:

  ```sh
  grep -oE 'https://github\.com/[^)]+/security/advisories/new' SECURITY.md
  ```

- **The policy is on the main branch.** Do this after the merge. It must print the address of `SECURITY.md` in this repo:

  ```sh
  gh api "repos/{owner}/{repo}/contents/SECURITY.md" --jq .html_url
  ```

  Then open the repo's "Security and quality" tab, and check that it shows this policy.

## When a report arrives

You find it in the repo's "Security and quality" tab, under "Advisories". GitHub may hide that tab in the "..." menu. Only you, the other people who look after the repo's security, and the person who reported it can see it.

1. **Reply within the time you promised**, in a comment on the report.
2. **Decide whether it's a vulnerability.** If it isn't, say why and close the report.
3. **If it is, accept the report and fix it in private.** Choose "Start a temporary private fork" in the report, and work on the fix there. An ordinary pull request would show the problem to everyone.

   **Run the repo's checks and tests on your own computer before you merge it.** GitHub doesn't run any checks in a temporary private fork, and it ignores the main branch's rules when you merge from one. A mistake could go straight into the main branch.

4. **Release the fix, then publish the advisory.** Credit the person who reported it, unless they'd rather not be named.

## Good to know

- **The link names the repo in full on purpose.** A shorter link would point to the fork when someone reads the policy there, and the report wouldn't reach you.
- **If the repo gets a new name or owner, change the link.** GitHub redirects the old address, but only until someone else uses it.
- **If you turn private vulnerability reporting off, the link stops working.** Say in the policy where to report problems instead, such as an email address.

## Update it

1. **Note the version the repo has now**, which is beside `security` in `.repo-kit.yml`.

2. **Update the file:**

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts update security
   ```

   Your answers to the gaps are in this file, so it clashes whenever repo-kit changed it too. Keep yours, and add repo-kit's changes by hand in the next step:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts update security --keep SECURITY.md
   ```

3. **See what changed in the policy and the instructions.** Use the version you noted, and the one that's in `.repo-kit.yml` now:

   ```sh
   git -C ~/repo-kit diff <old version> <new version> -- profiles/security
   ```

   Make the same changes in your own file, but keep what the repo changed on purpose.
