# changesets

Sets up releases with [Changesets](https://changesets.dev). Each pull request that changes something people use adds a **changeset**: a small file that says what changed, and whether the change is major, minor or patch. A release turns those files into a new version, an entry in `CHANGELOG.md`, a tag such as `v1.2.0` and a GitHub release.

It works like this:

1. **A pull request adds a changeset.** A check called "Changeset" fails if one is missing.
2. **After it's merged, a workflow opens the release PR**, called "chore: release". It has the new version and its changelog. Later changesets are added to the same PR, so it can stay open as long as you like.
3. **You merge the release PR when you want a release.** The workflow then makes the tag and the GitHub release.

It's for repos with one version for everything, in any language. A repo without JavaScript gets a small `package.json` too, which holds the version. If the version is also in another file, such as `pyproject.toml`, [keep the two the same](#good-to-know). It doesn't work [yet](https://github.com/iangregsondev/repo-kit/issues/84) in a monorepo that lists its packages in `pnpm-workspace.yaml`, such as one with the [nx](../nx/profile.md) profile, and it never publishes to npm.

## What it adds

These files are copied whole:

| File                              | What it does                                          |
| --------------------------------- | ----------------------------------------------------- |
| `.changeset/config.json`          | The settings for Changesets, with one gap to fill in  |
| `.github/workflows/changeset.yml` | The check on each pull request                        |
| `.github/workflows/release.yml`   | The workflow that opens the release PR and makes tags |

You add these parts by hand, because each repo has its own version of the file:

| Part                        | Goes in               |
| --------------------------- | --------------------- |
| `parts/package.json`        | `package.json`        |
| `parts/pnpm-workspace.yaml` | `pnpm-workspace.yaml` |

## Before you start

- **Apply the [`vite-plus`](../vite-plus/profile.md) profile first.** The workflows use it to install everything.
- **Check for tags that look like versions:**

  ```sh
  git ls-remote --tags origin
  ```

  This profile makes tags like `v1.2.0`. If the repo has ones like `1.2.0`, anything that reads them must understand both.

- **Decide which files people use.** Only changes to those need a changeset. For a library that's usually `src/**`, but not its tests or docs.
- **Decide who opens the release PR.** The same workflow works with either:

  |                               | Release bot, a GitHub App of your own | GitHub's built-in token                           |
  | ----------------------------- | ------------------------------------- | ------------------------------------------------- |
  | Setup                         | Create an App, and store its key      | Turn on one setting                               |
  | Checks on the release PR      | Start by themselves                   | Start when you click "Approve workflows to run"   |
  | Workflows that run on a tag   | Start by themselves                   | Don't start                                       |
  | What you have to keep in mind | The key can write to the repo         | The setting applies to every workflow in the repo |

  The built-in token is enough for most repos. You can add a release bot later.

## Apply it

1. **Copy the files**, from the repo you're setting up:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts apply changesets
   ```

2. **Fill in the gap in `.changeset/config.json`** with the files people use. Patterns that start with `!` leave files out, and go last:

   ```json
   "changedFilePatterns": ["src/**", "!src/**/*.test.ts"],
   ```

   **`**` skips files and folders whose names start with a dot**, such as `.github`. If people use some of those, add patterns for them too:

   ```json
   "changedFilePatterns": [
     "templates/**",
     "templates/**/.*",
     "templates/**/.*/**",
     "templates/**/.*/**/.*"
   ],
   ```

   These also match a hidden file inside a hidden folder, but not files in a hidden folder that's inside another one, such as `.a/.b/file`. Add a pattern for those if you have any.

3. **Add the parts.** These print them:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts show changesets parts/package.json
   node ~/repo-kit/scripts/repo-kit.ts show changesets parts/pnpm-workspace.yaml
   ```

   - **`package.json`:** add each setting, and keep your own beside them. It also needs a `name`, such as the repo's name.
     - **If the repo already has version tags,** set `version` to the newest one, without the `v`. Otherwise the next release could get a lower number, or one that's already taken.
     - If it has none, keep the `version` you have, or start with `0.0.0`.
     - `"private": true` stops anyone publishing the package to npm by mistake. Leave it out if you publish the package in some other way, because npm refuses private packages. Then make the release here before you publish: a version that's already on npm doesn't get a tag.
   - **`pnpm-workspace.yaml`:** add the two lines to your own `catalog`. Don't add a `packages` list. Without the root in it, Changesets fails, because the root's `package.json` holds the version. With the root in it, the tags would look like `name@1.2.0`.

4. **Install Changesets:**

   ```sh
   vp install
   ```

5. **If the main branch isn't called `main`**, change its name in `.changeset/config.json` and `release.yml`.

6. **Add the first changeset, in the same pull request.** Without one, the workflow makes a tag for the version that's in `package.json` now, even if that's `0.0.0`:

   ```sh
   vp exec changeset
   ```

   From `0.0.0`, choose minor to make the first release `0.1.0`, or major to make it `1.0.0`.

7. **Set up the release bot, or GitHub's built-in token**, before you merge the pull request.

   **For the built-in token,** let workflows open pull requests:

   ```sh
   gh api --method PUT "repos/{owner}/{repo}/actions/permissions/workflow" -F can_approve_pull_request_reviews=true
   ```

   It's the same as "Allow GitHub Actions to create and approve pull requests" in the repo's settings, under Actions > General.

   **For a release bot:**
   - [Create a GitHub App](https://github.com/settings/apps/new). If an organization owns the repo, create it there instead, at `https://github.com/organizations/<organization>/settings/apps/new`. Give it a name and any homepage URL, and turn off "Active" under Webhook. Under "Repository permissions", set Contents and Pull requests to "Read and write".
   - On the App's page, copy its client ID, then generate a private key, which downloads a `.pem` file.
   - Under "Install App", install it on this repo only.
   - Add both to the repo. The key can write to the repo, so delete the file afterwards:

     ```sh
     gh variable set RELEASE_BOT_CLIENT_ID --body "<client ID>"
     gh secret set RELEASE_BOT_PRIVATE_KEY < <the .pem file>
     ```

## Check that it worked

- **The check stops a change without a changeset.** On a new branch from the main branch, after this profile is merged, change one of the files people use and commit it. This must fail with "no changesets were found":

  ```sh
  git fetch origin
  vp exec changeset status --since=origin/main
  ```

  If it passes, the patterns in `.changeset/config.json` don't match that file. Then add a changeset with `vp exec changeset`, commit it, and run the check again. It must pass. Delete the branch when you're done.

- **The release PR opens.** After you merge the pull request that applies this profile, look for one called "chore: release". The "Release" workflow says which token it used.

- **A release is made.** Merge the release PR when you're ready, then look for the new version:

  ```sh
  gh release list
  ```

## Good to know

- **Write changesets for the people who use the repo.** Each one becomes a line in the changelog, with a link to its pull request. Say what's different for them, not how you did it.
- **Agree what major, minor and patch mean here**, and write it down where contributors look. Usually a major change breaks something for people, a minor one adds something, and a patch fixes something.
- **When a change needs no release**, such as a new comment in the code, add an empty changeset:

  ```sh
  vp exec changeset --empty
  ```

- **Wait for the "Release" workflow to finish before you merge the release PR**, so the PR has every changeset. If one is left on the main branch, the workflow starts the next version and never makes the tag for this one. If that happens, make it yourself, with the commit that merged the release PR:

  ```sh
  gh release create v1.2.0 --target <commit> --title v1.2.0 --notes "See CHANGELOG.md"
  ```

- **If a tag has no GitHub release**, because GitHub had an error in between, running the workflow again doesn't help. Make the release yourself, which uses the tag that's there:

  ```sh
  gh release create v1.2.0 --verify-tag --title v1.2.0 --notes "See CHANGELOG.md"
  ```

- **The release PR says that packages will be published to npm.** That text comes from Changesets, and is wrong here.
- **The check also passes if a pull request only edits a changeset that's already on the main branch.** Look out for that when you review.
- **A release changes the version only in `package.json`.** Go uses the tag, so it needs nothing more. If another file has the version too, update it in the release PR. For example, save this as `scripts/sync-version.sh` for a `pyproject.toml`. It changes the first line that starts with `version =`:

  ```sh
  VERSION=$(node -p 'require("./package.json").version') || exit 1
  export VERSION
  perl -0pi -e 's/^version = .*/version = "$ENV{VERSION}"/m' pyproject.toml
  ```

  Then run it in `release.yml`, in the step "Open or update the release PR", by changing `script` to this:

  ```yaml
  script: bash -c "vp exec changeset version && bash scripts/sync-version.sh && vp fmt --no-error-on-unmatched-pattern CHANGELOG.md"
  ```

  If a lock file has the version as well, update that in the same script.

- **Never move or delete a release's tag.** People and tools may rely on it.

## Update it

1. **Note the version the repo has now**, which is beside `changesets` in `.repo-kit.yml`.

2. **Update the files:**

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts update changesets
   ```

   `.changeset/config.json` has your own patterns, so it clashes if repo-kit changed it too. Keep yours, and add repo-kit's changes by hand.

3. **See what changed in the parts**, which the script doesn't update. Use the version you noted, and the one that's in `.repo-kit.yml` now:

   ```sh
   git -C ~/repo-kit diff <old version> <new version> -- profiles/changesets/parts
   ```

   Make the same changes in your own files. If your repo already has a newer version of a package, keep yours.

4. **Install, then check that Changesets still works:**

   ```sh
   vp install
   git fetch origin
   vp exec changeset status --since=origin/main
   ```
