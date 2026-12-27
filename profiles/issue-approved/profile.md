# issue-approved

Fails a pull request to `main` unless every issue it closes is approved: open, and labelled `ready-for-agent` or `ready-for-human`. Without it, "agree the issue first" is only a rule in a document. People and agents can miss it, and you find out when the work is already done.

These pull requests pass without an issue:

- **Ones you label `no-issue-needed`**, such as a small wording fix, or one part of a bigger issue.
- **Ones opened by [Renovate](https://docs.renovatebot.com) or Dependabot**, which keep dependencies up to date.
- **The release pull request** of the [`changesets`](../changesets/profile.md) profile.

It's for repos on GitHub whose main branch is called `main`, and that also use the [`agent-skills`](../agent-skills/profile.md) profile.

## What it adds

These files are copied whole, and have no gaps to fill in:

| File                                   | What it does                                                                |
| -------------------------------------- | --------------------------------------------------------------------------- |
| `.github/workflows/issue-approved.yml` | The workflow with the check, which is called `Issue approved`               |
| `docs/agents/issue-approved.md`        | Tells people and agents what the check wants, and when to suggest the label |

It also adds two things on GitHub:

- **The label `no-issue-needed`.** It's for pull requests only, and only the maintainer decides who gets it.
- **An Actions policy, in a public repo.** The workflow runs on the event `pull_request_target`, so that GitHub uses the version of the workflow on `main`, and a pull request can't change its own check. GitHub blocks that event in public repos by default, because it's dangerous in a workflow that runs code from the pull request. This one never does, and can only read issues and pull requests. The policy allows the event for this file only.

## Before you start

- **Apply [`agent-skills`](../agent-skills/profile.md) too**, before this profile or in the same pull request. It creates the `ready-for-agent` and `ready-for-human` labels, and its `docs/agents/triage-labels.md` tells agents to read this profile's file.
- **Install [GitHub's command line tool](https://cli.github.com)**, `gh`, and sign in with `gh auth login`. You need admin access to the repo.
- **Check whether the repo already has Actions policies:**

  ```sh
  gh api "repos/{owner}/{repo}/actions/policies" --jq '.policies[] | "\(.id) \(.source_type) \(.source): \(.name)"'
  ```

  If it prints nothing, there are none. Otherwise, each line has the policy's ID, who it belongs to and its name. Look at each one with its ID:

  ```sh
  gh api "repos/{owner}/{repo}/actions/policies/<id>"
  ```

  If one already allows `pull_request_target` for `.github/workflows/issue-approved.yml`, skip the step below that creates the policy. Another one can still block this check, if it covers this file and leaves out `pull_request_target`, or limits who can start workflows:

  - **It belongs to the repo:** change it, but add `pull_request_target` only if you want to allow that for every workflow it covers.
  - **It belongs to an organization or enterprise:** only their owners can change it, so ask them first. The policy you create below may not be enough.

## Apply it

1. **Copy the files**, from the repo you're setting up:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts apply issue-approved
   ```

2. **Create the label.** It appears on GitHub straight away, not when a pull request is merged:

   ```sh
   gh label create no-issue-needed --color c2e0c6 --description "For PRs: doesn't have to close an approved issue. Only the maintainer decides."
   ```

   If the label already exists, the command fails with "already exists" and changes nothing. To change its colour and description to these, run it again with `--force` at the end.

3. **In a public repo, create the policy.** It takes effect straight away too:

   ```sh
   gh api --method POST "repos/{owner}/{repo}/actions/policies" --input - <<'JSON'
   {
     "name": "Allow pull_request_target for issue-approved.yml",
     "enforcement": "active",
     "conditions": {
       "workflow_path": {
         "include": [".github/workflows/issue-approved.yml"],
         "exclude": []
       }
     },
     "rules": [
       {
         "type": "restrict_action_events",
         "parameters": { "allowed_events": ["pull_request_target"] }
       }
     ]
   }
   JSON
   ```

   You can also do this on GitHub's website, under Settings → Actions → Policies: create an active policy for that workflow file, which allows only the event `pull_request_target`.

   A private repo doesn't need the policy, because GitHub doesn't block the event there.

4. **Merge the files into `main`.** The check doesn't run on the pull request that adds it, because GitHub uses the workflow on `main`.

## Check that it worked

Do this after the files are merged. It opens a test pull request and closes it again.

1. **Open a pull request without an issue:**

   ```sh
   git fetch origin
   git switch --no-track -c test/issue-approved origin/main
   git commit --allow-empty -m "test: issue approved"
   git push -u origin test/issue-approved
   gh pr create --base main --title "test: issue approved" --body "Tests the check."
   ```

2. **Wait for the check.** `Issue approved` must fail. If it isn't in the list yet, run this again after a few seconds:

   ```sh
   gh pr checks --watch
   ```

3. **Add the label, and wait again.** The check must now pass. If it still shows the old result, run the second command again after a few seconds:

   ```sh
   gh pr edit --add-label no-issue-needed
   gh pr checks --watch
   ```

4. **Close the pull request**, and delete its branch, on GitHub and on your computer:

   ```sh
   gh pr close test/issue-approved
   git push origin --delete test/issue-approved
   git switch -
   git branch -D test/issue-approved
   ```

**If the check never appears**, look at the workflow's latest runs:

```sh
gh run list --workflow issue-approved.yml --limit 3
```

A run that failed with "This run likely failed because of a workflow file issue" usually means that GitHub blocked the event. Check that the policy is there, is active and has the right path, and that no other policy blocks it.

## Good to know

- **Changing an issue's label doesn't run the check again.** After you approve an issue, press "Re-run" on the check of each open pull request that closes it, or edit the pull request's description. Do the same after you take an approval away, because the old result stays.
- **The check only sees issues linked from the description or the sidebar.** "Fixes #2" in a commit message also closes #2 on merge, and so does a pull request's title, if it becomes the commit's title. The check doesn't notice, although the pull request still needs an approved issue of its own. Look at the title before you merge.
- **Pull requests that were already open don't have the check yet.** Editing one, pushing to it or changing its labels starts it.
- **A failed check doesn't stop a merge until you require it.** The [`protect-main`](../protect-main/profile.md) profile does that. Its script only accepts a check that already ran on a recent pull request, so finish the test above first.
- **Without a release bot, the check doesn't start by itself on the release pull request.** GitHub doesn't start this kind of workflow for changes made with its built-in token. If you require the check, edit that pull request's description just before you merge it, which starts the check. Or set up a release bot, as the [`changesets`](../changesets/profile.md) profile describes.
- **Anyone who can add labels or push branches can get around the check**, with `no-issue-needed` or the release pull request's branch name. People who send a pull request from a fork can do neither.
- **If you don't want Renovate's or Dependabot's pull requests to pass**, take the name, `renovate[bot]` or `dependabot[bot]`, out of the workflow, and out of the list in `docs/agents/issue-approved.md`. If you run Renovate yourself, under another account, change `renovate[bot]` to that account's name instead. The files can then clash when you update.
- **If you rename the workflow's file, change the path in the policy too.** Otherwise GitHub blocks the check.
- **If a private repo becomes public**, create the policy then.
- **If the check breaks and blocks an urgent pull request**, stop requiring it for a moment. With the [`protect-main`](../protect-main/profile.md) profile, first list the checks that are required now:

  ```sh
  node ~/repo-kit/profiles/protect-main/ruleset.ts --check
  ```

  Then name every one except `Issue approved`, because the names replace the whole list. If it's the only one, use `--no-checks` instead:

  ```sh
  node ~/repo-kit/profiles/protect-main/ruleset.ts --require "<check>" --require "<check>"
  ```

  Merge the pull request, then require them all again:

  ```sh
  node ~/repo-kit/profiles/protect-main/ruleset.ts --require "<check>" --require "<check>" --require "Issue approved"
  ```

## Update it

1. **Note the version the repo has now**, which is beside `issue-approved` in `.repo-kit.yml`.

2. **Update the files:**

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts update issue-approved
   ```

3. **See what changed in the instructions**, such as the label or the policy. Use the version you noted, and the one that's in `.repo-kit.yml` now:

   ```sh
   git -C ~/repo-kit diff <old version> <new version> -- profiles/issue-approved/profile.md
   ```
