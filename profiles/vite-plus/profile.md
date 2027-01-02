# vite-plus

Sets up formatting, linting, type checks and tests with [Vite+](https://viteplus.dev), which does all four with one tool. They run in two places:

- **Before each commit:** a git hook formats the files in the commit and fixes what it can. It stops the commit if a lint or type error is left.
- **On each pull request, and on `main`:** a workflow called "Check" does the same checks on the whole repo, without fixing anything, and runs the tests. It catches what the hook can't, such as a change that breaks a file outside the commit.

It's for any repo, because it also formats files such as Markdown, YAML and JSON. The other checks are for TypeScript and JavaScript that runs on Node.js, or in a browser if you change a few settings in step 1. It doesn't check code in other languages, such as Go, so keep using their own tools for that. Everyone who works on the repo needs Vite+, whatever its language.

Only TypeScript files get type checks, unless you [turn them on for JavaScript](#good-to-know) too. It uses [pnpm](https://pnpm.io) to install packages.

## What it adds

These files are copied whole, and have no gaps to fill in:

| File                          | What it does                                                    |
| ----------------------------- | --------------------------------------------------------------- |
| `vite.config.ts`              | The settings for the formatter, linter, tests and hook          |
| `tsconfig.json`               | Strict type checks, for code that Node.js runs without building |
| `.vite-hooks/pre-commit`      | The git hook                                                    |
| `.github/workflows/check.yml` | The workflow                                                    |

You add these parts by hand, because each repo has its own version of the file:

| Part                        | Goes in               |
| --------------------------- | --------------------- |
| `parts/package.json`        | `package.json`        |
| `parts/pnpm-workspace.yaml` | `pnpm-workspace.yaml` |
| `parts/gitignore`           | `.gitignore`          |

## Before you start

- **Install Vite+**, which gives you the `vp` command. On macOS or Linux:

  ```sh
  curl -fsSL https://vite.plus | bash
  ```

  For Windows, see [its guide](https://viteplus.dev/guide/).

- **Check for another git hook tool**, such as Husky:

  ```sh
  git config core.hooksPath
  ```

  If that prints nothing, look in git's own folder instead. Files that end in `.sample` are only examples:

  ```sh
  ls "$(git rev-parse --git-path hooks)"
  ```

  This profile switches off any hooks you find in either place, without a warning. Move the ones you want to keep into `.vite-hooks/`, and remove the other tool. If the first command prints `.vite-hooks/_`, Vite+ already runs the hooks.

- **Check for another package manager.** If the repo has a `package-lock.json`, `yarn.lock` or `bun.lock`, applying this profile means moving to pnpm. Step 3 says how.

## Apply it

1. **Copy the files**, from the repo you're setting up:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts apply vite-plus
   ```

   If the repo already has its own `tsconfig.json`, for example for a web app, you can keep it with `--keep tsconfig.json`. Make sure it has `"strict": true`.

   **If the repo has code that runs in a browser**, such as a frontend app, and you use the profile's `tsconfig.json`, change these settings in it. The profile's own are for Node.js, so without this `vp check` fails on browser code, with errors such as "Cannot find name 'document'":

   ```json
   "module": "esnext",
   "moduleResolution": "bundler",
   "lib": ["ES2022", "DOM", "DOM.Iterable"],
   "types": ["node", "vite-plus/client"],
   ```

   Add what your framework needs too, such as `"jsx": "react-jsx"` for React.

2. **Add the parts.** If the repo doesn't have one of these files yet, create it from the part:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts show vite-plus parts/package.json > package.json
   node ~/repo-kit/scripts/repo-kit.ts show vite-plus parts/pnpm-workspace.yaml > pnpm-workspace.yaml
   node ~/repo-kit/scripts/repo-kit.ts show vite-plus parts/gitignore > .gitignore
   ```

   **Run only the lines for files that don't exist, because `>` replaces the whole file.** For a file that does exist, run its line without the `>` and the name after it, then add what it prints to yours:
   - **`package.json`:** add each setting, and keep your own beside them.
     - Leave out `"private": true` if you publish the package to npm.
     - If you already have a `prepare` script, join the two with `&&`.
     - If you publish the package, set `engines.node` to the versions the package itself supports. The ones in the part are what Vite+ needs.
     - `"type": "module"` changes how Node.js reads every `.js` file. If yours use `require`, leave it out, and remove `verbatimModuleSyntax` from `tsconfig.json`.
     - If you have a `packageManager` field, remove it: `devEngines` replaces it.
   - **`pnpm-workspace.yaml`:** add each setting, and keep your own `packages`, `catalog` and `overrides` entries beside the new ones.
   - **`.gitignore`:** add each line that isn't already there.

3. **Install everything.** This also creates `pnpm-lock.yaml` and turns on the hook:

   ```sh
   vp install
   ```

   If you're moving from npm or Yarn, run these instead, so your packages stay at the versions they have now. Then delete the old lock file. `pnpm import` can't read Bun's, so from Bun, check the versions in `pnpm-lock.yaml` yourself:

   ```sh
   vp exec pnpm import
   vp install
   ```

4. **Format the repo, and fix what can be fixed.**

   **First leave out the files that Vite+ shouldn't touch**, because it checks every file it supports unless `.gitignore` lists it. Look for code copied from other projects, such as Go's `vendor/`, and templates that only look like YAML or JSON, such as a Helm chart's, which make the check fail. If there are any, change `vite.config.ts` like this, with your own paths:

   ```ts
   const ignorePatterns = ["vendor/**", "chart/templates/**"];

   export default defineConfig({
     // …
     fmt: { ignorePatterns },
     lint: {
       ignorePatterns,
       // …
     },
   });
   ```

   Then run:

   ```sh
   vp check --fix
   ```

   In an existing repo this can change many files. Commit those changes separately, so the real ones stay easy to review. The hook refuses that commit if any of the files still has an error, so skip the hook this once:

   ```sh
   git commit --no-verify
   ```

   Then fix the errors that are left by hand.

5. **Move existing tests**, if there are any. `vp test` runs every file with a name like `*.test.ts` or `*.spec.js`, in any folder, and fails on ones written for another test tool, such as `node --test`. Change them to import from `vite-plus/test`, or leave them out in `vite.config.ts`:

   ```ts
   import { configDefaults, defineConfig } from "vite-plus";
   ```

   ```ts
   test: {
     exclude: [...configDefaults.exclude, "path/to/tests/**"],
   },
   ```

6. **If the main branch isn't called `main`**, change its name in `check.yml`.

7. **If the repo already has a workflow for its checks**, you may not want both. Add the steps from `check.yml` to yours, then delete `check.yml`.

## Check that it worked

- **The checks and tests pass.** If the repo has no tests yet, `vp test` fails with "No test files found". That's expected, and the workflow skips the tests until there are some:

  ```sh
  vp check
  vp test
  ```

- **The hook is on.** This prints `.vite-hooks/_`:

  ```sh
  git config core.hooksPath
  ```

- **The hook stops a mistake.** This commit must fail with a type error:

  ```sh
  echo 'export const wrong: number = "text";' > hook-test.ts
  git add hook-test.ts
  git commit -m "test: this must fail" -- hook-test.ts
  ```

  Then remove the file:

  ```sh
  git rm --cached --quiet hook-test.ts
  rm hook-test.ts
  ```

- **The workflow runs.** Open a pull request, and look for a check called "Check".

## Good to know

- **Each copy of the repo needs `vp install` once**, and so does each git worktree. Until then the hook doesn't run there, and nothing warns you.
- **New versions of packages wait 3 days** before pnpm installs them, so a harmful release has time to be found and removed. To let one in sooner, such as an urgent security fix, add it to `pnpm-workspace.yaml`, and remove it after 3 days:

  ```yaml
  minimumReleaseAgeExclude:
    - some-package@1.2.3
  ```

- **pnpm's own version is in `package.json`**, under `devEngines`. When you change it, choose one that has been out for 3 days.
- **The workflow uses Node.js 24.** When you change that in `check.yml`, change `@types/node` in `pnpm-workspace.yaml` to match.
- **In a repo with the [nx](../nx/profile.md) profile, its workflow runs the tests instead.** `check.yml` skips them if there's a file called `.github/workflows/nx.yml`, even one you wrote yourself. If yours doesn't run the tests, give it another name.
- **Lint warnings fail the checks**, so a new version of Vite+ can bring new failures. To turn off a rule you disagree with, set it to `"off"` under `rules` in `vite.config.ts`.
- **To check types in JavaScript files too**, add these to `compilerOptions` in `tsconfig.json`. Older code can show many errors at first:

  ```json
  "allowJs": true,
  "checkJs": true,
  ```

- **To be stricter**, add these under `rules`. The first bans `any`, which turns type checks off for a value. The second bans `!`, which claims that a value is never missing:

  ```ts
  "typescript/no-explicit-any": "error",
  "typescript/no-non-null-assertion": "error",
  ```

## Update it

1. **Note the version the repo has now**, which is beside `vite-plus` in `.repo-kit.yml`.

2. **Update the files:**

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts update vite-plus
   ```

3. **See what changed in the parts**, which the script doesn't update. Use the version you noted, and the one that's in `.repo-kit.yml` now:

   ```sh
   git -C ~/repo-kit diff <old version> <new version> -- profiles/vite-plus/parts
   ```

   Make the same changes in your own files. If your repo already has a newer version of a package, keep yours. Always change `vite` and `vite-plus` together, as the note in `pnpm-workspace.yaml` says.

4. **Install, then check again:**

   ```sh
   vp install
   vp check --fix
   vp test
   ```
