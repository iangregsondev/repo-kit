# needs-info

Looks after issues that wait for an answer. When you ask a question on an issue, you label it `needs-info`. Without this profile, someone has to remember to look for the reply, and issues that never get one pile up.

Once a day, a workflow checks the issues with that label:

- **After a reply**, it replaces `needs-info` with `needs-triage`, so the issue comes back to you.
- **After 14 days with no reply**, it closes the issue as not planned. A comment says why, and asks the person to reply if they can still add the details. If the repo has a contributing guide, the comment links to it.
- **On closed issues**, it removes any `needs-info` or `needs-triage` label that's left.

It leaves pull requests alone.

It's for repos on GitHub that also use the [`agent-skills`](../agent-skills/profile.md) profile, and helps most when people outside the project open issues.

## What it adds

These files are copied whole, and have no gaps to fill in:

| File                               | What it does                                                        |
| ---------------------------------- | ------------------------------------------------------------------- |
| `.github/workflows/needs-info.yml` | The workflow. It uses GitHub's own `actions/stale` to find replies  |
| `docs/agents/needs-info.md`        | Tells people and agents how to ask a question so the workflow works |

## Before you start

- **Apply [`agent-skills`](../agent-skills/profile.md) too**, before this profile or in the same pull request. It creates the `needs-info` and `needs-triage` labels, and its `docs/agents/triage-labels.md` tells agents to read this profile's file.
- **Install [GitHub's command line tool](https://cli.github.com)**, `gh`, and sign in with `gh auth login`. The checks below use it.
- **Look through the issues that already have the label.** The first run closes any that have had no reply or other change for 14 days:

  ```sh
  gh issue list --label needs-info --limit 1000
  ```

  An answer from before the label was added doesn't count. If an issue has one, replace its label now:

  ```sh
  gh issue edit <number> --remove-label needs-info --add-label needs-triage
  ```

- **If `needs-info` used to have another name**, such as `question`, the workflow can't tell when the label was added to the issues that already have it, and can miss a reply. Check each of those for an answer. If there's none, remove the label and add it again, which restarts the 14 days:

  ```sh
  gh issue edit <number> --remove-label needs-info
  gh issue edit <number> --add-label needs-info
  ```

- **Check for another workflow that uses `actions/stale`:**

  ```sh
  git grep -n "actions/stale" -- .github/workflows
  ```

  If there is one, its own label would look like a reply to this workflow. Make it leave these issues alone, by adding this under its `with:`. If it already has that setting, add `needs-info` to the list, after a comma:

  ```yaml
  exempt-issue-labels: needs-info
  ```

  Both save their progress in the same place. If the other one stops before it has checked every issue, this one can skip some that day, and gets to them on a later day.

## Apply it

1. **Copy the files**, from the repo you're setting up:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts apply needs-info
   ```

2. **Merge them into the main branch.** GitHub only runs a scheduled workflow from there.

## Check that it worked

This checks everything except closing an issue, which takes 14 days. It also handles the repo's real issues, as the daily run does.

1. **Create an issue with a reply.** Use the number from the first command in the second:

   ```sh
   gh issue create --title "Test: needs-info with a reply" --body "Tests the needs-info workflow." --label needs-info
   gh issue comment <number> --body "This is the reply."
   ```

2. **Create a closed issue that still has the label:**

   ```sh
   gh issue create --title "Test: closed with needs-info" --body "Tests the needs-info workflow." --label needs-info
   gh issue close <number>
   ```

3. **Start the workflow:**

   ```sh
   gh workflow run needs-info.yml
   ```

   After a few seconds, find the new run. It says `workflow_dispatch`, and started less than a minute ago. If it isn't there yet, run this again:

   ```sh
   gh run list --workflow needs-info.yml --limit 3
   ```

   Wait until it's finished, with the ID from that list:

   ```sh
   gh run watch <run ID>
   ```

4. **Look at both issues.** The first must have `needs-triage` instead of `needs-info`, and the second must have neither:

   ```sh
   gh issue view <number> --json state,labels
   ```

5. **Close the first issue.** The next run removes its `needs-triage` label:

   ```sh
   gh issue close <number>
   ```

## Good to know

- **GitHub turns off scheduled workflows in a public repo after 60 days without activity.** Issues then stay as they are, and nothing in the repo tells you. This shows whether it's still on:

  ```sh
  gh workflow list --all
  ```

  If the list says `disabled_inactivity`, turn it back on:

  ```sh
  gh workflow enable needs-info.yml
  ```

  You can do the same on the repo's Actions tab: choose "Needs info", then "Enable workflow".

- **Add the label last, after the question.** The workflow only sees replies made after that. `docs/agents/needs-info.md` has all the rules.
- **The workflow skips locked issues**, even after a reply. Change their labels by hand.
- **A fork doesn't get the link to its contributing guide**, because GitHub doesn't look for one there. The step "Look for a contributing guide" then shows an error on each run, but everything else works.
- **It can run hours late.** It's planned for 01:30 UTC, but GitHub starts scheduled workflows when it has room.
- **An issue the workflow closes usually keeps `needs-info` for another day.** GitHub's list of closed issues isn't up to date yet when the cleanup runs, so the next run removes the label.
- **A reply on a closed issue doesn't reopen it.** GitHub notifies the people who follow the issue, and the maintainer decides.
- **To wait longer or shorter than 14 days**, change `days-before-issue-close` in the workflow, and the number in its comments, in the closing message and in `docs/agents/needs-info.md`. Those files can then clash when you update. If the repo has a contributing guide that mentions the 14 days, such as from the [`contributing`](../contributing/profile.md) profile, change it there too.

## Update it

1. **Note the version the repo has now**, which is beside `needs-info` in `.repo-kit.yml`.

2. **Update the files:**

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts update needs-info
   ```

3. **See what changed in the instructions.** Use the version you noted, and the one that's in `.repo-kit.yml` now:

   ```sh
   git -C ~/repo-kit diff <old version> <new version> -- profiles/needs-info/profile.md
   ```
