# ai-label

Labels each pull request whose author says AI was used, so you can see it in the list of pull requests, and filter on it, without opening each one. It reads the answer from the `**AI:**` line in the description:

| Answer                     | What happens to the label `bot:ai-assisted` |
| -------------------------- | ------------------------------------------- |
| "None"                     | Removed                                     |
| Anything else, even "No"   | Added                                       |
| No answer, or no such line | Nothing                                     |

It believes what the author says, and can't detect AI by itself. It never fails a pull request.

It's for repos on GitHub whose main branch is called `main`, and whose pull requests have an `**AI:**` line, such as from the [`pr-template`](../pr-template/profile.md) profile.

## What it adds

These files are copied whole, and have no gaps to fill in:

| File                                 | What it does                                                               |
| ------------------------------------ | -------------------------------------------------------------------------- |
| `.github/workflows/ai-label.yml`     | The workflow that runs when a pull request is opened, reopened or edited   |
| `.github/scripts/ai-label.mjs`       | The script it runs, which reads the line and changes the label             |
| `.github/scripts/ai-label-test.mjs`  | The script's tests                                                         |
| `.github/workflows/test-scripts.yml` | A workflow that runs the tests in `.github/scripts/` on every pull request |
| `docs/agents/ai-label.md`            | Tells people and agents how to answer, and not to change the label by hand |

It also adds two things on GitHub:

- **The label `bot:ai-assisted`.** Only the workflow adds or removes it.
- **An Actions policy, in a public repo.** The workflow runs on the event `pull_request_target`, because it couldn't change labels on pull requests from forks otherwise. GitHub blocks that event in public repos by default, because it's dangerous in a workflow that runs code from the pull request. This one never does: it only runs the script from `main`. The policy allows the event for this file only.

## Before you start

- **Make sure that pull requests get an `**AI:**` line.** Apply [`pr-template`](../pr-template/profile.md) too, before this profile or in the same pull request, or add the line to your own template. Without it, the workflow changes nothing.
- **Make sure that agents read `docs/agents/ai-label.md`.** The [`agent-skills`](../agent-skills/profile.md) profile does that. Without it, add this line to `CLAUDE.md`, or to the file the repo uses instead:

  ```markdown
  - **AI label:** read `docs/agents/ai-label.md` before opening or labelling a PR.
  ```

- **Install [GitHub's command line tool](https://cli.github.com)**, `gh`, and sign in with `gh auth login`. You need admin access to the repo.
- **Check whether the repo already has Actions policies:**

  ```sh
  gh api "repos/{owner}/{repo}/actions/policies" --jq '.policies[] | "\(.id) \(.source_type) \(.source): \(.name)"'
  ```

  If it prints nothing, there are none. Otherwise, each line has the policy's ID, who it belongs to and its name. Look at each one with its ID:

  ```sh
  gh api "repos/{owner}/{repo}/actions/policies/<id>"
  ```

  If one already allows `pull_request_target` for `.github/workflows/ai-label.yml`, skip the step below that creates the policy. One that covers only other files, such as the policy from the [`issue-approved`](../issue-approved/profile.md) profile, can stay as it is. Another one can still block this workflow, if it covers this file and leaves out `pull_request_target`, or limits who can start workflows:

  - **It belongs to the repo:** change it, but add `pull_request_target` only if you want to allow that for every workflow it covers.
  - **It belongs to an organization or enterprise:** only their owners can change it, so ask them first. The policy you create below may not be enough.

## Apply it

1. **Copy the files**, from the root of the repo you're setting up:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts apply ai-label
   ```

2. **Create the label.** It appears on GitHub straight away, not when a pull request is merged:

   ```sh
   gh label create bot:ai-assisted --color 5319e7 --description "For PRs: added automatically when the **AI:** line says AI was used. Don't change it by hand."
   ```

   If the label already exists, the command fails with "already exists" and changes nothing. To change its colour and description to these, run it again with `--force` at the end.

3. **In a public repo, create the policy.** It takes effect straight away too:

   ```sh
   gh api --method POST "repos/{owner}/{repo}/actions/policies" --input - <<'JSON'
   {
     "name": "Allow pull_request_target for ai-label.yml",
     "enforcement": "active",
     "conditions": {
       "workflow_path": {
         "include": [".github/workflows/ai-label.yml"],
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

4. **Merge the files into `main`.** `Test scripts` already runs on the pull request that adds them, and must pass. `AI label` doesn't run there yet, because GitHub uses the workflow on `main`.

## Check that it worked

Do this after the files are merged. It opens a test pull request and closes it again. Other checks can fail on it, such as `Issue approved`, and that's fine.

1. **Open a pull request that says AI was used:**

   ```sh
   git fetch origin
   git switch --no-track -c test/ai-label origin/main
   git commit --allow-empty -m "test: AI label"
   git push -u origin test/ai-label
   gh pr create --base main --title "test: AI label" --body "**AI:** Claude Code: opened this test"
   ```

2. **Wait until the workflow has finished.** Run this again every few seconds, until it lists one run and that's "completed":

   ```sh
   gh run list --workflow ai-label.yml --branch test/ai-label
   ```

3. **Look at the labels.** This must print `bot:ai-assisted`:

   ```sh
   gh pr view --json labels --jq '.labels[].name'
   ```

4. **Change the answer to "None":**

   ```sh
   gh pr edit --body "**AI:** None"
   ```

   Then repeat the two steps above, but wait until there are two runs and both are "completed". Until the second one appears, you still see the old label. `bot:ai-assisted` must now be gone.

5. **If other workflows in the repo use `pull_request_target`**, such as `Issue approved`, check that they ran too, so you know that the new policy didn't block them:

   ```sh
   gh run list --branch test/ai-label --event pull_request_target
   ```

6. **Close the pull request**, and delete its branch, on GitHub and on your computer:

   ```sh
   gh pr close test/ai-label
   git push origin --delete test/ai-label
   git switch -
   git branch -D test/ai-label
   ```

**If the label is wrong**, open the workflow's newest run. It passes even when something went wrong, but then shows a warning or an error that says what.

**If the workflow never runs**, or its run failed with "This run likely failed because of a workflow file issue", GitHub probably blocked the event. Check that the policy is there, is active and has the right path, and that no other policy blocks it.

## Good to know

- **It ignores examples.** An `**AI:**` line in a fenced code block (between ``` or `~~~`) or an HTML comment doesn't count, so the hints in a template can't set the label.
- **`**AI**:` counts too**, and so do up to three spaces before the line, because GitHub shows them the same.
- **If the line has no answer, the first text below it counts**, up to the next heading that starts with `#`, such as `## Evidence`. In your own template, put a heading like that, or nothing, after the line and its hint. A line such as `---` counts as an answer.
- **Pull requests that were already open get the label when someone edits them.** Until then, nothing changes.
- **Pull requests from bots**, such as Renovate, usually have no `**AI:**` line, so they don't get the label.
- **Don't make `AI label` a required check.** It's only information, and passes whatever the answer is. You can require `Test scripts`, because it runs on every pull request.
- **The tests end in `-test.mjs`, not `.test.mjs`**, so that Vitest and Vite+ leave them alone. They're written for Node.js's own test runner. Name the tests of your own scripts in `.github/scripts/` the same way, and `test-scripts.yml` runs them too.
- **If you rename the workflow's file, change the path in the policy too.** Otherwise GitHub blocks the workflow.
- **If a private repo becomes public**, create the policy then.

## Update it

1. **Note the version the repo has now**, which is beside `ai-label` in `.repo-kit.yml`.

2. **Update the files:**

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts update ai-label
   ```

3. **See what changed in the instructions**, such as the label or the policy. Use the version you noted, and the one that's in `.repo-kit.yml` now:

   ```sh
   git -C ~/repo-kit diff <old version> <new version> -- profiles/ai-label/profile.md
   ```
