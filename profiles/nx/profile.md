# nx

Sets up [Nx](https://nx.dev), which knows the projects in a monorepo and how they depend on each other. On each pull request, it runs only the tests and builds of the projects that changed, and of the ones that use them. On `main` it runs them all, in case a pull request missed one.

It's for repos with several apps or packages, if at least one of these is true:

- **The projects are in more than one language**, such as a Next.js app beside a Go service.
- **The tests or builds are slow**, so running all of them on each pull request takes too long.

For any other monorepo, the [vite-plus](../vite-plus/profile.md) profile is enough: Vite+ can run tasks across packages in the right order too, with [`vp run`](https://viteplus.dev/guide/run).

The two tools share the work:

- **Vite+ checks the format, lint rules and types of the whole repo**, before each commit and in the "Check" workflow. That doesn't change.
- **Nx runs what belongs to one project:** its tests and builds, in any language.

This profile doesn't move any code. If the repo isn't a monorepo yet, move its code into folders such as `apps/` and `packages/` first.

## What it adds

These files are copied whole, and have no gaps to fill in:

| File                                  | What it does                                                          |
| ------------------------------------- | --------------------------------------------------------------------- |
| `.github/workflows/nx.yml`            | The workflow that runs the tests and builds                           |
| `.github/scripts/forgotten-tests.mjs` | Used by the workflow: fails if there's a test file that Nx never runs |

You add these parts by hand, because each repo has its own version of the file:

| Part                        | Goes in               |
| --------------------------- | --------------------- |
| `parts/nx.json`             | `nx.json`             |
| `parts/package.json`        | `package.json`        |
| `parts/pnpm-workspace.yaml` | `pnpm-workspace.yaml` |
| `parts/gitignore`           | `.gitignore`          |

## Before you start

- **Apply the [vite-plus](../vite-plus/profile.md) profile first**, or update it if the repo already has it. Its `check.yml` must leave the tests to `nx.yml`, or they run twice. This prints a line if it does:

  ```sh
  grep nx.yml .github/workflows/check.yml
  ```

- **Check whether the repo uses the [changesets](../changesets/profile.md) profile.** It doesn't work [yet](https://github.com/iangregsondev/repo-kit/issues/84) in a repo that lists its packages in `pnpm-workspace.yaml`, which this profile needs. If you need its releases, don't apply this one.
- **Check for an `nx.yml` in `.github/workflows/`.** If the repo already has one, the script in step 1 stops and asks you which to keep.

## Apply it

1. **Copy the files**, from the repo you're setting up:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts apply nx
   ```

2. **Add the parts.** If the repo doesn't have an `nx.json` yet, create it from the part:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts show nx parts/nx.json > nx.json
   ```

   For the other files, and for an `nx.json` you already have, print the part and add it to yours:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts show nx parts/nx.json
   node ~/repo-kit/scripts/repo-kit.ts show nx parts/package.json
   node ~/repo-kit/scripts/repo-kit.ts show nx parts/pnpm-workspace.yaml
   node ~/repo-kit/scripts/repo-kit.ts show nx parts/gitignore
   ```

   - **`nx.json`:** if other files outside the projects can change the result of a test or build, add them to `sharedFiles`. [The settings in `nx.json`](#the-settings-in-nxjson) says why that matters.
   - **`package.json`:** add `nx` to your own `devDependencies`.
   - **`pnpm-workspace.yaml`:** list the folders that hold your projects under `packages`. Add `nx` to your own `catalog`, and `allowBuilds` beside your other settings.
   - **`.gitignore`:** add the line.

3. **Install everything:**

   ```sh
   vp install
   ```

4. **Give each project its tasks**, as [Add a project](#add-a-project) says. Nx finds the `test` and `build` scripts in each `package.json` by itself.

5. **If there are tests outside the projects**, such as in a `scripts/` folder, make the root of the repo a project too. Nx then runs them as well. Add these to the root `package.json`, with your own folders after `--exclude`:

   ```json
   "name": "root",
   "scripts": {
     "test": "vp test --exclude \"apps/**\" --exclude \"packages/**\""
   },
   "nx": {
     "includedScripts": ["test"]
   }
   ```

   Keep your own `name` if it has one. `includedScripts` stops Nx from using the root's other scripts as tasks.

6. **If the main branch isn't called `main`**, change its name in `nx.yml`, and add it to `nx.json` as `"defaultBase": "<branch>"`.

7. **If you use the [protect-main](../protect-main/profile.md) profile**, require the new check too, once it has run on a pull request. The new list replaces the old one, so name every check you want to require:

   ```sh
   node ~/repo-kit/profiles/protect-main/ruleset.ts --require "Check" --require "Nx"
   ```

## Add a project

A project is a folder with a `package.json` or a `project.json`. Most need no Nx plugin: a script or a command is enough.

### TypeScript or JavaScript

Add the scripts to the project's `package.json`. Nx finds out by itself which of the repo's packages it uses, from its `dependencies`:

```json
"scripts": {
  "test": "vp test"
}
```

**If the root `vite.config.ts` has settings under `test`**, such as `exclude` or `setupFiles`, point each project to them. `vp test` only reads the settings in the folder it runs in, so without this it ignores them, and nothing warns you:

```json
"test": "vp test --config ../../vite.config.ts"
```

Paths in those settings are then read from the project's folder. Start the ones that belong to the root with `import.meta.dirname`, such as `` `${import.meta.dirname}/testing/setup.ts` ``.

### Next.js

`next build` works as a normal `build` script in the app's `package.json`:

```json
"scripts": {
  "build": "next build"
}
```

Nx builds the app again each time. To let it reuse a build on your own computer when nothing changed, add this beside `scripts`:

```json
"nx": {
  "targets": {
    "build": {
      "cache": true,
      "inputs": ["default", "^default", { "env": "NEXT_PUBLIC_API_URL" }],
      "outputs": ["{projectRoot}/.next", "!{projectRoot}/.next/cache"]
    }
  }
}
```

**Only do this if you're sure what the build depends on.** Otherwise Nx gives back an old build without a warning:

- **List every environment variable that the build uses** under `inputs`, each with its full name. A pattern such as `NEXT_PUBLIC_*` does nothing.
- **Don't reuse builds of an app with a `.env` file that git ignores**, such as `.env.local`. Next.js puts its values into the build, but Nx doesn't see when they change.
- **`outputs` must be the folder that the build makes.** If it's wrong, the build says that it succeeded, but the folder is missing.

It's the same for other frameworks, with their own variables and folder.

### Go

Add a `project.json` beside each `go.mod`:

```json
{
  "$schema": "../../node_modules/nx/schemas/project-schema.json",
  "name": "api",
  "implicitDependencies": ["greet"],
  "targets": {
    "test": { "command": "go test ./...", "options": { "cwd": "{projectRoot}" } },
    "build": { "command": "go build -o dist/ ./...", "options": { "cwd": "{projectRoot}" } }
  }
}
```

- **`implicitDependencies` names the projects that this one uses**, here another Go module called `greet`. Nx can't see that by itself in Go. **If you forget one, a change there doesn't run this project's tests on the pull request**, only later on `main`. Leave the line out if it uses none.
- **Only a program needs `build`.** Leave it out for a library, because Go then fails with "no main packages to build".
- **Add `dist/` to `.gitignore`.** Without `-o dist/`, Go can put the program between the source files. Nx takes that for a change, and runs the tests again.

Other languages work the same way, with their own commands.

## Choose a plugin

A plugin adds tasks for a framework or language, and can find out which projects use each other. Each one is also something more to install and update, so add one only if it helps. Ask these first:

1. **Does it do something you'd otherwise write by hand**, such as creating new projects? If a script or a `project.json` is enough, you don't need it.
2. **Is it made by the Nx team?** Those are called `@nx/…`, and have the same version as Nx. Others, such as `@nx-go/nx-go`, have their own, and can take a while to support a new Nx.
3. **Does a change still run the tests of every project it affects?** Test that after you add it, as below.

To add one, such as the plugin for Next.js:

1. **Find the version of Nx you have:**

   ```sh
   vp exec nx --version
   ```

2. **Add the plugin at the same version.** For one that isn't from the Nx team, choose the version that supports yours:

   ```sh
   vp exec nx add @nx/next@<version>
   ```

3. **Look at what it changed**, before you commit it. This one also adds `next` and `react` to the root `package.json`, for example:

   ```sh
   git diff
   ```

4. **Test that Nx still sees who uses what.** Name a file in a project that others use. This only lists the tasks that the workflow would run. It must show the ones of that project, and of every project that uses it. If it cuts the list short, add `--verbose`:

   ```sh
   vp exec nx affected --targets=test,build --files=packages/greet/greet.go --explain
   ```

   If a whole project is missing, add it by hand with `implicitDependencies`, or remove the plugin. If only a task is missing, its `inputs` leave something out: [the settings in `nx.json`](#the-settings-in-nxjson) says what it needs.

## Check that it worked

- **Nx knows every project.** This lists them:

  ```sh
  vp exec nx show projects
  ```

- **The tests and builds pass:**

  ```sh
  vp exec nx run-many --targets=test,build
  ```

- **A change to a shared file runs everything.** This only counts the tasks that the workflow would run. Both numbers in its first line must be the same, such as "6 out of 6":

  ```sh
  vp exec nx affected --targets=test,build --files=vite.config.ts --explain
  ```

- **No test is forgotten.** This prints nothing if all is well. It only sees files that git knows, so run `git add` on new ones first:

  ```sh
  vp exec nx graph --print | node .github/scripts/forgotten-tests.mjs
  ```

- **The workflow runs.** Open a pull request, and look for a check called "Nx".

## Good to know

- **To run only what your branch changes**, as the workflow does, compare it with `main`:

  ```sh
  vp exec nx affected --targets=test,build
  ```

- **The workflow only runs tasks called `test` and `build`.** To run others, such as `lint` for another language, add them after `--targets=` in `nx.yml`, in both places. They also need settings in `nx.json`, as the next section says.
- **If a language needs its tools installed first**, add a step for that to `nx.yml`. Once you change that file, updating this profile stops and asks you whenever repo-kit has changed it too.
- **The check for forgotten tests has limits.** It knows only the names that `vp test` looks for, such as `a.test.ts`, so not those of other languages. It also sees only that a project has a `test` task, not which files that task runs.
- **If Nx leaves a project's tests out on purpose**, such as browser tests that another workflow runs, give that project a `test` script that only says so: `"test": "echo 'e2e.yml runs these tests'"`. Otherwise the check for forgotten tests fails.

### The settings in `nx.json`

- **`sharedFiles`** lists files outside the projects that can change any result, such as the settings for the tests. When one of them changes, Nx runs everything. It's fine if the repo doesn't have some of them, such as `go.work`, which links Go modules.
- **`inputs`** is what makes a task use that list. **Every kind of task needs it:** without it, a change to a shared file doesn't run the task, and nothing warns you. For a new kind, such as `lint`, copy the settings of `test` under `targetDefaults`.
- **`cache`** lets Nx reuse a result from before, if nothing that the task depends on has changed. Only use it for tasks that always give the same result for the same files.
- **`dependsOn: ["^build"]`** builds the projects that a project uses before the project itself. If your tests need those builds too, add the same line to `test`.
- **`analytics`** is off, so Nx doesn't collect data about how you use it.
- **`neverConnectToCloud`** stops anyone connecting the repo to Nx Cloud by accident.

### Sharing results with Nx Cloud

Nx reuses results only on the computer they come from, so each run of the workflow starts with none. [Nx Cloud](https://nx.dev/docs/features/ci-features/remote-cache) shares them between computers and the workflow. It's a paid service with a free plan, and the results and logs of your tasks are stored there.

To use it, remove `neverConnectToCloud` from `nx.json`, and change `nx` to `true` under `allowBuilds` in `pnpm-workspace.yaml`. Then follow [Nx's guide](https://nx.dev/docs/features/ci-features/remote-cache).

**Let only the main branch save results that others use.** Give pull requests a token that can only read. Otherwise a pull request could save a false result, and `main` would trust it.

## Update it

1. **Note the version the repo has now**, which is beside `nx` in `.repo-kit.yml`.

2. **Update the files:**

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts update nx
   ```

3. **See what changed in the parts**, which the script doesn't update. Use the version you noted, and the one that's in `.repo-kit.yml` now:

   ```sh
   git -C ~/repo-kit diff <old version> <new version> -- profiles/nx/parts
   ```

   Make the same changes in your own files. If your repo already has a newer version of Nx, keep yours.

4. **Install, then check again**, as [Check that it worked](#check-that-it-worked) says:

   ```sh
   vp install
   ```

### A new version of Nx

Nx and its own plugins must always have the same version. A new version can also need changes in your settings, which Nx makes itself:

1. **Start from a branch without changes**, and prepare the update. This changes the versions, and writes what it has to do in `migrations.json`. If it doesn't create that file, nothing else is needed after step 2:

   ```sh
   vp exec nx migrate <new version>
   ```

2. **Install the new version:**

   ```sh
   vp install
   ```

3. **Make the changes.** `CI=true` also makes this work when a coding agent such as Claude runs it. Without it, Nx only prints instructions for the agent:

   ```sh
   CI=true vp exec nx migrate --run-migrations
   ```

   It must say how many migrations it applied, such as "6 migrations applied". If it doesn't, nothing was changed, even if there's no error. If it lists an AI step that's still needed, follow the file it names in `tools/ai-migrations/`, yourself or with Claude.

4. **Delete what Nx needed for this**, but only once all of that is done:

   ```sh
   rm -rf migrations.json tools/ai-migrations
   ```

5. **Format and check everything**, because Nx also changes the layout of `nx.json`:

   ```sh
   vp check --fix
   vp exec nx run-many --targets=test,build
   ```

Renovate only changes the version, and doesn't make those other changes:

- **For a major version, use the steps above** on a branch of your own, instead of Renovate's pull request. If you push to Renovate's branch, it stops updating it.
- **For a smaller one, merge Renovate's pull request first.** Then see whether there's anything left to do, on a new branch. If this creates `migrations.json`, go on from step 2:

  ```sh
  vp exec nx migrate <new version> --from=nx@<old version>
  ```

Plugins that aren't from the Nx team have their own versions. Check that they support the new Nx before you update.
