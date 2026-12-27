# github-settings

Sets a repo's settings on GitHub, so every repo works the same way: how pull requests are merged, which security features are on, and what GitHub Actions may do. A script changes them, and can also check them later, because nothing in a repo's files shows when someone changes a setting.

It's for any repo on GitHub, public or private. It doesn't protect the main branch: the [`protect-main`](../protect-main/profile.md) profile does.

## What it sets

It copies no files. The script changes these:

| Setting                         | Set to   | Why                                                                                       |
| ------------------------------- | -------- | ----------------------------------------------------------------------------------------- |
| Squash merging                  | On       | Each pull request becomes one commit, so the history is easy to read and undo             |
| Merge commits, rebase merging   | Off      | Leaves squash merging as the only way to merge                                            |
| Auto-merge                      | Off      | A person decides when to merge                                                            |
| Squash commit title             | PR title | The history reads like a list of pull requests                                            |
| Squash commit description       | Blank    | GitHub would otherwise fill it with every small commit's message                          |
| Delete branches on merge        | On       | Old branches don't pile up. GitHub can restore one from its pull request                  |
| Projects, wiki                  | Off      | Hides tabs that nobody uses                                                               |
| Secret scanning                 | On       | GitHub warns you about passwords and keys in the repo                                     |
| Push protection                 | On       | GitHub stops a push that contains one, before anyone can see it                           |
| Private vulnerability reporting | On       | People can report a security problem without making it public                             |
| Dependabot alerts               | On       | GitHub warns you when a dependency has a known vulnerability                              |
| Default permissions for Actions | Read     | A workflow can only change something if its own file asks to, which you can see in review |

**On a private repo, it skips** secret scanning, push protection and private vulnerability reporting, and says so. GitHub doesn't offer them on a personal account's private repos. Some organizations can pay for secret scanning and push protection: turn those on yourself, because they can add to the bill.

## What it only points out

The right choice for these depends on the repo, so the script never changes them. It prints a note if one needs a look:

- **Actions can create and approve pull requests.** Leave this on if a workflow opens pull requests with GitHub's built-in token, as the [`changesets`](../changesets/profile.md) profile does without a release bot. Otherwise, turn it off:

  ```sh
  gh api --method PUT "repos/{owner}/{repo}/actions/permissions/workflow" -f default_workflow_permissions=read -F can_approve_pull_request_reviews=false
  ```

- **Dependabot is set to open pull requests with security fixes.** Leave this on if nothing else does that. If the repo uses [Renovate](https://docs.renovatebot.com), which can open the same fixes, turn it off:

  ```sh
  gh api --method DELETE "repos/{owner}/{repo}/automated-security-fixes"
  ```

- **There's no description, or no topics.** You add these when you apply the profile.

## Before you start

- **Install [GitHub's command line tool](https://cli.github.com)**, `gh`, and sign in with `gh auth login`. You need admin access to the repo.
- **Check that nobody uses the Projects tab or the wiki.** This profile hides both. It deletes nothing, so what's in them comes back if you turn them on again.
- **Look for pull requests that are set to merge automatically**, because this turns auto-merge off:

  ```sh
  gh pr list --limit 1000 --json number,title,autoMergeRequest --jq '.[] | select(.autoMergeRequest) | "#\(.number) \(.title)"'
  ```

## Apply it

Run these from the repo you're setting up.

1. **Get the newest repo-kit, and note the profile in `.repo-kit.yml`:**

   ```sh
   git -C ~/repo-kit pull
   node ~/repo-kit/scripts/repo-kit.ts apply github-settings
   ```

2. **See what would change.** This changes nothing:

   ```sh
   node ~/repo-kit/profiles/github-settings/settings.ts --check
   ```

3. **Change the settings.** They take effect straight away, not when a pull request is merged:

   ```sh
   node ~/repo-kit/profiles/github-settings/settings.ts
   ```

   It's safe to run again. If GitHub refuses a change, the script stops and says what it had already changed. Fix the problem and run it again to do the rest.

4. **Add a description and topics**, if the repo has none. The description is one sentence that says what the repo is for. Topics help people find it: use lowercase words, with hyphens instead of spaces.

   ```sh
   gh repo edit --description "<one sentence>" --add-topic <topic>,<topic>
   ```

   **If you're Claude**, suggest both from the repo's README, and let the person decide.

The script uses the repo that the folder's `origin` remote points to, and prints its name first. To use it on a repo that you don't have a copy of, add the repo's name:

```sh
node ~/repo-kit/profiles/github-settings/settings.ts --check <owner>/<repo>
```

It only works with github.com, not with GitHub Enterprise Server.

## Check that it worked

```sh
node ~/repo-kit/profiles/github-settings/settings.ts --check
```

It must end with "Every setting matches", or "Every other setting matches" on a private repo. Then read the notes below that, if there are any.

For use in another script, it exits with 0 if everything matches, 1 if a setting differs, and 2 if it couldn't check. Notes and skipped settings don't count as differences. Node.js also exits with 1 if it can't start the script, such as when the path is wrong, so read what it printed too.

## Good to know

- **Run the check again now and then.** Anyone with admin access can change a setting, and nothing tells you.
- **The script always uses the settings in your copy of repo-kit**, not the version in `.repo-kit.yml`. After you run `git pull` there, it can list a difference that's really a new setting.
- **If you want one setting to be different in your repo**, the script has no option for that: it changes the setting back each time you run it. Use `--check` there, and make the other changes by hand.
- **If a private repo becomes public**, run the script again to turn on the settings it skipped.

## Update it

1. **Get the newest version, and note it in `.repo-kit.yml`:**

   ```sh
   git -C ~/repo-kit pull
   node ~/repo-kit/scripts/repo-kit.ts update github-settings
   ```

2. **See what would change, then change it:**

   ```sh
   node ~/repo-kit/profiles/github-settings/settings.ts --check
   node ~/repo-kit/profiles/github-settings/settings.ts
   ```
