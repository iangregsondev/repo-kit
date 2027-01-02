# protect-main

Protects a repo's main branch and its release tags with two GitHub rulesets. After that, the main branch only changes through a pull request that passed its checks, and nobody can move or delete a release tag. A script sets the rulesets, and can check later whether anyone changed them.

It's for public repos, and for private ones with a paid GitHub plan. GitHub doesn't offer rulesets on other private repos: there, the script says so and changes nothing.

## What it sets

It copies no files. The script sets these rulesets, and nobody can bypass them, not even an admin.

**Protect main** covers the default branch, whatever its name is:

| Rule                       | Why                                                                               |
| -------------------------- | --------------------------------------------------------------------------------- |
| It can't be deleted        | Nobody loses it by accident                                                       |
| It can't be force-pushed   | Its history never changes under other people's work                               |
| Changes need a PR          | Every change can be checked and read before it counts                             |
| PRs can only be squashed   | Each pull request becomes one commit, so the history is easy to read and undo     |
| No approvals are needed    | Someone who works alone can't approve their own pull request, so they'd get stuck |
| The checks you choose pass | A pull request that fails one can't be merged                                     |

**Protect release tags** covers tags such as `v1.2.0`. They can't be moved or deleted, because people and tools rely on a version staying the same. New ones can still be created, so releases keep working. Short tags such as `v1` aren't covered, because some repos move those to each new release.

A pull request doesn't have to include the newest commits of the main branch. Otherwise, each merge would make every other open pull request run its checks again. The risk is small: two pull requests that each pass can break something together. Run the checks on the main branch too, as the [`vite-plus`](../vite-plus/profile.md) profile does, to find out quickly.

## Before you start

- **Install [GitHub's command line tool](https://cli.github.com)**, `gh`, and sign in with `gh auth login`. You need admin access to the repo.
- **Check that squash merging is on.** Otherwise the script stops, because no pull request could be merged. This says `true` if it's on:

  ```sh
  gh api "repos/{owner}/{repo}" --jq .allow_squash_merge
  ```

  The [`github-settings`](../github-settings/profile.md) profile turns it on, along with other settings. To turn on only this one:

  ```sh
  gh repo edit --enable-squash-merge
  ```

- **Look for anything that pushes straight to the main branch**, such as a workflow that commits a new version number. GitHub will refuse those pushes, so change it to open a pull request first.
- **Look for other rules that already protect the branch or tags.** This lists the rulesets:

  ```sh
  gh ruleset list
  ```

  The script leaves them alone and points them out. If you already have one called "Protect main" or "Protect release tags", the script changes it to match this profile. To keep rules of your own, put them in a ruleset with another name.

- **Get a pull request with checks.** The script only accepts a check that ran on one of the last 10 pull requests into the main branch, because a name with a typo would block every pull request. In a new repo, open the pull request that adds the workflows and let its checks run. You can set the rulesets before you merge it.

### Choose the checks to require

**A required check must run on every pull request.** If it doesn't report, GitHub waits for it forever, and the pull request can't be merged:

- **Don't require a check whose workflow only runs for some files or branches**, with `paths`, `paths-ignore` or `branches` in the workflow's `on:` section. It blocks each pull request it skips.
- **You can require a job that's skipped by its own `if:`.** GitHub counts that as passed. So to require a check that isn't always needed, let its workflow run every time and use `if:` on the job.
- **If a job runs once for each value in a `matrix`, put the `if:` on its steps instead.** When the whole job is skipped, its name isn't filled in: GitHub reports `Test (Node ${{ matrix.node }})`, so a required `Test (Node 24)` never reports.
- **Don't require only a last job that waits for others with `needs:`.** If one of those fails, GitHub skips the last job and counts it as passed, so the pull request can be merged. Require the earlier jobs too.

If you use these profiles, their checks are safe to require:

| Profile                                          | Checks           |
| ------------------------------------------------ | ---------------- |
| [`vite-plus`](../vite-plus/profile.md)           | `Check`          |
| [`nx`](../nx/profile.md)                         | `Nx`             |
| [`changesets`](../changesets/profile.md)         | `Changeset`      |
| [`issue-approved`](../issue-approved/profile.md) | `Issue approved` |

**With `nx`, require both `Nx` and `Check`.** `Check` then leaves the tests to `Nx`, so on its own it lets a pull request with failing tests through.

The workflow of `issue-approved` has `branches: [main]`, but it's still safe if `main` is your default branch: it runs on every pull request into the branch that the ruleset protects.

If your repo changed a workflow, the names can differ. The script lists the ones it finds.

## Apply it

Run these from the repo you're setting up.

1. **Get the newest repo-kit, and note the profile in `.repo-kit.yml`:**

   ```sh
   git -C ~/repo-kit pull
   node ~/repo-kit/scripts/repo-kit.ts apply protect-main
   ```

2. **See which checks the repo has, and what would change.** This changes nothing:

   ```sh
   node ~/repo-kit/profiles/protect-main/ruleset.ts --check
   ```

3. **Set the rulesets**, with `--require` for each check you chose. They take effect straight away, not when a pull request is merged:

   ```sh
   node ~/repo-kit/profiles/protect-main/ruleset.ts --require "<check>" --require "<check>"
   ```

   If the repo has no checks, use `--no-checks` instead. You get everything except the last rule:

   ```sh
   node ~/repo-kit/profiles/protect-main/ruleset.ts --no-checks
   ```

   **If you're Claude**, suggest which checks to require, say why, and let the person decide.

4. **Read the notes at the end**, if there are any. One says if a check is missing from some of the recent pull requests. That's fine if the check was only added recently, but not if its workflow skips some pull requests.

The rulesets remember the checks, so you only name them once. If you name checks again, they replace the whole list.

The script uses the repo that the folder's `origin` remote points to, and prints its name first. To use it on a repo that you don't have a copy of, add the repo's name:

```sh
node ~/repo-kit/profiles/protect-main/ruleset.ts --check <owner>/<repo>
```

It only works with github.com, not with GitHub Enterprise Server.

## Check that it worked

```sh
node ~/repo-kit/profiles/protect-main/ruleset.ts --check
```

It must end with "Both rulesets match". Check that "required checks" lists the ones you chose, and read the notes below that, if there are any.

For use in another script, it exits with 0 if everything matches, 1 if a rule differs, and 2 if it couldn't check. Notes don't count as differences. Node.js also exits with 1 if it can't start the script, such as when the path is wrong, so read what it printed too.

## Good to know

- **Run the check again now and then.** An admin can still change or delete a ruleset, and nothing tells you. If someone removes a required check, `--check` still passes, because only you know which ones you chose. Look at the list it prints.
- **When a check gets a new name, require that name just before you merge the pull request that changes it.** Otherwise that pull request is blocked, because the old name no longer reports. This also happens when the name has a version in it, such as `Test (Node 24)`. Name every check you want to require, not only the new one. Other open pull requests then need the newest commits of the main branch, so that they run the new check too.
- **Someone still has to read each pull request.** A pull request can change the workflow that checks it, and make it pass.
- **If you use the `changesets` profile without a release bot**, the checks on the release pull request only start when you click "Approve workflows to run". Until then, it can't be merged. `Issue approved` doesn't start with that button: edit the pull request's description instead, just before you merge it.
- **If you're stuck and must turn a ruleset off for a moment**, find its ID with `gh ruleset list`, then run:

  ```sh
  gh api --method PUT "repos/{owner}/{repo}/rulesets/<id>" -f enforcement=disabled
  ```

  Run the script without options to turn it on again. It keeps the required checks.

- **The script always sets the rules in your copy of repo-kit**, not the version in `.repo-kit.yml`. After you run `git pull` there, `--check` can list a difference that's really a new rule.
- **If you want one of these rules to be different in your repo**, the script has no option for that: it changes the rule back each time you run it.

## Update it

1. **Get the newest version, and note it in `.repo-kit.yml`:**

   ```sh
   git -C ~/repo-kit pull
   node ~/repo-kit/scripts/repo-kit.ts update protect-main
   ```

2. **See what would change, then change it.** It keeps the required checks:

   ```sh
   node ~/repo-kit/profiles/protect-main/ruleset.ts --check
   node ~/repo-kit/profiles/protect-main/ruleset.ts
   ```
