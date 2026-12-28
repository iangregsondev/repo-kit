# renovate

Keeps a repo's dependencies up to date with [Renovate](https://docs.renovatebot.com). Without it, packages and GitHub Actions stay at the version someone once chose, until a security problem or a broken build makes you look.

Renovate runs as a GitHub App, so nothing runs on your computer. It looks at the repo several times a day:

- **Minor and patch updates** arrive together in one pull request, early on Monday.
- **Major updates** wait until you approve each one, because they can break things.
- **A refreshed lock file**, if the repo has one, arrives in a weekly pull request of its own. It also updates the packages that your packages depend on.
- **Security fixes** for packages arrive as soon as Renovate finds them, each in its own pull request.
- **An issue called "Dependency Dashboard"** lists everything that's open or waiting.

It never merges anything itself.

It's for any repo on GitHub, in any language that Renovate supports, such as JavaScript, Go, Python and Rust. It doesn't need any other profile.

## What it adds

These files are copied whole, and `renovate.json` has one gap to fill in:

| File                                    | What it does                                                                |
| --------------------------------------- | --------------------------------------------------------------------------- |
| `renovate.json`                         | Renovate's settings                                                         |
| `.github/workflows/renovate-config.yml` | Checks `renovate.json` with Renovate's own validator, when it changes       |
| `docs/agents/renovate.md`               | Tells people and agents what to do with Renovate's issue, label and updates |

It also adds the label `bot:renovate` on GitHub, which Renovate puts on its pull requests.

## What the settings do

`renovate.json` explains each setting too, under `description`.

| Setting                                                                                 | What it does                                                                                                | Why                                                                                             |
| --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `config:best-practices`                                                                 | Starts from the settings that Renovate's maintainers recommend, and opens the dashboard                     | You only have to maintain what's different                                                      |
| `group:allNonMajor`                                                                     | Puts all minor and patch updates in one pull request                                                        | There are fewer to review                                                                       |
| `helpers:pinGitHubActionDigestsToSemver`                                                | Pins each GitHub Action to a commit, with its full version beside it, such as `# v7.0.1`                    | Nobody can change what a commit contains, but a tag can be moved. The version keeps it readable |
| `customManagers:githubActionsVersions`                                                  | Also updates versions in workflows that have a `# renovate:` comment above them                             | Renovate can't recognise those by itself. The validator's own version is one                    |
| `schedule:weekly`, `timezone`                                                           | Opens pull requests on Monday, before 4:00 in your time zone                                                | They're ready when the week starts. One that's still open can change later in the week          |
| `:semanticCommits`, `:semanticCommitTypeAll(chore)`                                     | Starts the title and commits of every dependency update with `chore(deps)`                                  | They're easy to recognise in the history                                                        |
| `labels`                                                                                | Adds `bot:renovate` to each pull request                                                                    | You can filter them                                                                             |
| `minimumReleaseAge`                                                                     | Waits until a version has been out for 3 days                                                               | A harmful release has time to be found and removed                                              |
| `minimumReleaseAgeBehaviour`, for some kinds of update, and for Docker, Python and Java | Doesn't wait if the update has no release date                                                              | It would otherwise wait forever                                                                 |
| `toolSettings.minimumReleaseAgeExcludeSecurityUpdates`                                  | Lets a security fix past the package manager's own wait too                                                 | The pull request with the fix would otherwise fail until that wait is over                      |
| `dependencyDashboardApproval`, for major updates                                        | Waits for you to tick a box on the dashboard                                                                | You choose when to deal with a change that can break things                                     |
| `postUpdateOptions`                                                                     | In Go repos, tidies `go.mod` and corrects import paths after a major update. It does nothing in other repos | The update would otherwise be incomplete                                                        |

## Before you start

- **Install [GitHub's command line tool](https://cli.github.com)**, `gh`, and sign in with `gh auth login`. You need admin access to the repo.
- **Check that the repo has issues turned on.** The dashboard is an issue. This must print `true`:

  ```sh
  gh repo view --json hasIssuesEnabled --jq .hasIssuesEnabled
  ```

- **Check that Dependabot alerts are on.** Renovate reads them to find security fixes. The [`github-settings`](../github-settings/profile.md) profile turns them on:

  ```sh
  gh api "repos/{owner}/{repo}/vulnerability-alerts" --silent && echo "on"
  ```

  If it says "Vulnerability alerts are disabled", turn them on:

  ```sh
  gh api --method PUT "repos/{owner}/{repo}/vulnerability-alerts"
  ```

- **Make your package manager wait 3 days too**, if the repo has a lock file. Renovate checks the age of the versions it updates itself, but leaves the weekly refresh of the lock file to the package manager. Without a wait there, that pull request can install something released an hour ago.
  - **pnpm:** the [`vite-plus`](../vite-plus/profile.md) profile already does this. Otherwise, add it to `pnpm-workspace.yaml`. The value is in minutes:

    ```yaml
    minimumReleaseAge: 4320
    ```

  - **npm 11.10 or newer:** add it to `.npmrc`. The value is in days:

    ```ini
    min-release-age=3
    ```

  - **Anything else:** see whether it has a setting like this, in its own documentation or [Renovate's](https://docs.renovatebot.com/key-concepts/minimum-release-age/). If it doesn't, turn the weekly refresh off when you apply the profile, by adding this to `renovate.json`:

    ```json
    "lockFileMaintenance": { "enabled": false }
    ```

- **Look for settings that are already there**, for Renovate or for Dependabot:

  ```sh
  git ls-files | grep -iE '(^|/)(\.?renovate(rc)?(\.json[c5]?)?|dependabot\.ya?ml)$'
  ```

  - **It prints nothing:** go on.
  - **It prints `renovate.json`:** the script stops when you apply the profile, and asks which version to keep.
  - **It prints another Renovate file**, such as `.github/renovate.json`: move the settings you want to keep into the new `renovate.json`, and delete the old file. Renovate reads only one.
  - **It prints `.github/dependabot.yml`:** delete it in the same pull request, or you get two pull requests for each update.

  Renovate's settings can also be in `package.json`. If this prints anything but `null`, move them into the new `renovate.json` in the same way:

  ```sh
  [ ! -f package.json ] || node -p 'JSON.parse(fs.readFileSync("package.json", "utf8")).renovate ?? null'
  ```

- **Make sure that agents read `docs/agents/renovate.md`.** The [`agent-skills`](../agent-skills/profile.md) profile does that. Without it, add this line to `CLAUDE.md`, or to the file the repo uses instead:

  ```markdown
  - **Renovate:** read `docs/agents/renovate.md` before working with its issue, label or PRs.
  ```

  Then, once the files are copied, remove the mention of `triage-labels.md` from `docs/agents/renovate.md`, because the repo doesn't have that file.

## Apply it

The order matters. If Renovate is installed before its settings are on the main branch, it opens a pull request with settings of its own.

1. **Copy the files**, from the root of the repo you're setting up:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts apply renovate
   ```

2. **Fill in the gap** in `renovate.json`, and replace it whole, braces included:
   - **Which time zone are you in?** Use its name from the [list of time zones](https://en.wikipedia.org/wiki/List_of_tz_database_time_zones), such as `Europe/Paris` or `America/New_York`.

3. **Create the label.** It appears on GitHub straight away, not when a pull request is merged:

   ```sh
   gh label create bot:renovate --color 1f6feb --description "For PRs: opened by Renovate, which keeps dependencies up to date."
   ```

   If the label already exists, the command fails with "already exists" and changes nothing. To change its colour and description to these, run it again with `--force` at the end.

4. **Open a pull request with the files**, and wait for the check "Renovate config" to pass. Then merge it into the main branch.

5. **Install the Renovate App.** Open [github.com/apps/renovate](https://github.com/apps/renovate), press "Install" (or "Configure", if your account already has it), choose "Only select repositories" and add this one. `gh` can't do this step.

   If Renovate had already opened a pull request called "Configure Renovate", close it. Your own settings replace it.

6. **Turn off Dependabot's security fixes**, once the dashboard issue is there. Otherwise you get two pull requests for each fix:

   ```sh
   gh api --method DELETE "repos/{owner}/{repo}/automated-security-fixes"
   ```

   This leaves Dependabot _alerts_ on, which Renovate needs.

## Check that it worked

- **No gap is left.** This must print nothing:

  ```sh
  grep -n '{{gap' renovate.json
  ```

- **The dashboard is there.** The first run can take a while after you install the App. This must print an issue called "Dependency Dashboard":

  ```sh
  gh issue list --search "Dependency Dashboard in:title"
  ```

  If there's an issue about a problem with Renovate's settings instead, it says what's wrong. A misspelt name under `extends` is one that the workflow can't catch.

- **Renovate opens a pull request with the label.** The first can wait until Monday. To get one sooner, tick its box on the dashboard, if one is listed. Then this must print it:

  ```sh
  gh pr list --label bot:renovate
  ```

- **Dependabot's security fixes are off.** This must print `false`:

  ```sh
  gh api "repos/{owner}/{repo}/automated-security-fixes" --jq .enabled
  ```

## Good to know

- **Expect a larger pull request at first.** Renovate also pins what isn't pinned yet, such as GitHub Actions.
- **Security fixes are installed without a wait.** The checks on the pull request install the new version before you've looked at it, so keep them on `pull_request` with read-only access. If you'd rather wait 3 days for these too, remove `toolSettings` from `renovate.json`, and add this:

  ```json
  "vulnerabilityAlerts": { "minimumReleaseAge": "3 days" }
  ```

  You need both changes: the first is about the package manager's wait, and the second about Renovate's own. If you keep `toolSettings`, know how much it lets through. With pnpm, only the fixed version skips the wait. With npm and Cargo, the exception is wider: [Renovate's documentation](https://docs.renovatebot.com/configuration-options/#toolsettingsminimumreleaseageexcludesecurityupdates) says how.

- **Look at the latest changes just before you merge.** Renovate can add a newer version to an open pull request on any day, even after you reviewed it.
- **Python and Java versions, and Docker images outside Docker Hub, don't wait.** They have no release date, so they'd otherwise wait forever. Anything else without a date stays under "Pending Status Checks" on the dashboard until you tick its box.
- **Renovate can also open a pull request that changes `renovate.json`**, when one of its settings gets a new name. Its title starts with `chore(config)`.
- **GitHub Actions always wait 3 days, even for a security fix.** They're pinned to commits, and GitHub sends no alerts for those.
- **If your package manager has a wait of its own, set it to 3 days or less.** If it's longer, Renovate opens pull requests that can't be installed yet. The [`vite-plus`](../vite-plus/profile.md) profile sets 3 days for pnpm.
- **With `vite-plus`, check that `vite` and `vite-plus` change together.** They normally arrive in the same pull request. They'd only be apart if one has a major update and the other doesn't.
- **With [`changesets`](../changesets/profile.md), an update can need a changeset**, if it changes a file that people use. Add it just before you merge, because Renovate stops updating a pull request once someone else pushes to it.
- **With [`issue-approved`](../issue-approved/profile.md), these pull requests pass** without an issue.
- **Don't require the check "Renovate config"**, such as with [`protect-main`](../protect-main/profile.md). It only runs when `renovate.json` or its own workflow changes, so every other pull request would wait for it forever.
- **To stop Renovate for a while**, add `"enabled": false` to `renovate.json`. To stop it for good, remove the repo from the App, then turn Dependabot's security fixes back on:

  ```sh
  gh api --method PUT "repos/{owner}/{repo}/automated-security-fixes"
  ```

## Update it

1. **Note the version the repo has now**, which is beside `renovate` in `.repo-kit.yml`.

2. **Update the files:**

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts update renovate
   ```

   Three files can clash, if repo-kit changed them too: `renovate.json`, which has your time zone, the workflow, whose versions Renovate updates, and `docs/agents/renovate.md`, if you changed it because the repo doesn't use `agent-skills`. Keep yours, and add repo-kit's changes by hand in the next step. Name only the files that clash:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts update renovate --keep renovate.json --keep .github/workflows/renovate-config.yml --keep docs/agents/renovate.md
   ```

3. **See what changed in the files and the instructions.** Use the version you noted, and the one that's in `.repo-kit.yml` now:

   ```sh
   git -C ~/repo-kit diff <old version> <new version> -- profiles/renovate
   ```

   Make the same changes in the files you kept, but leave your time zone and any newer versions as they are.
