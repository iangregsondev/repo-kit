# pr-template

Adds a template that GitHub puts in the description of each new pull request. Reviewers then find the same things in the same place every time: what changed, whether AI helped, the evidence that it works, how risky it is, and which issues it closes.

It's for repos on GitHub.

## What it adds

This file is copied whole, and has three gaps to fill in:

| File                               | What it does                                           |
| ---------------------------------- | ------------------------------------------------------ |
| `.github/pull_request_template.md` | The text that each new pull request's description gets |

You add this part by hand, because each repo has its own version of the file:

| Part              | Goes in                                        |
| ----------------- | ---------------------------------------------- |
| `parts/CLAUDE.md` | `CLAUDE.md`, or the file the repo uses instead |

The template asks for:

| Section        | What it asks                                                                                             | Why                                                                 |
| -------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Summary        | What changed and why. On the `**AI:**` line, which AI tool was used and what it did, or "None"           | Reviewers know what to look for before they read the code           |
| Evidence       | What happened before the change, and what happens after it                                               | "It works" is easy to write, and hard to check without proof        |
| Merge Danger   | **Door:** whether the change is easy to undo. **Blast Radius:** who or what is affected if it goes wrong | A change that's hard to undo, or affects a lot, needs a closer look |
| Related issues | The issues it closes, does part of or relates to                                                         | GitHub closes the finished ones when the pull request is merged     |

Each section has a hint in an HTML comment, `<!-- like this -->`. People see it while they write, but not in the finished description.

## Before you start

- **Install [GitHub's command line tool](https://cli.github.com)**, `gh`, and sign in with `gh auth login`. The last check uses it.
- **Check whether the repo already has a template.** GitHub also accepts other names and folders:

  ```sh
  git ls-files | grep -i 'pull_request_template'
  ```

  - **It prints nothing:** go on. If the repo's owner has a repo called `.github` with a template in it, new pull requests here use that one now, and this profile's file replaces it. Copy over anything you still need, such as questions that your organization requires.
  - **It prints `.github/pull_request_template.md`:** the script stops when you apply the profile, and asks which version to keep.
  - **It prints the same path in other capitals**, such as `.github/PULL_REQUEST_TEMPLATE.md`: rename it and commit that first, because macOS and Windows treat the two names as one file, and the script can't copy over it. Use the name it printed:

    ```sh
    git mv .github/PULL_REQUEST_TEMPLATE.md .github/pull_request_template.md
    git commit -m "chore: rename the pull request template"
    ```

    The script then asks which version to keep, as above.

  - **It prints files in a `PULL_REQUEST_TEMPLATE` folder:** they can stay. People choose one of those with `?template=<name>.md` in a link, and this profile's file is used when they don't.
  - **It prints a file somewhere else**, such as `docs/pull_request_template.md`: after you apply the profile, move what you want to keep into the new file, and delete the old one. With two, it isn't clear which one GitHub uses.

## Apply it

1. **Copy the file**, from the root of the repo you're setting up:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts apply pr-template
   ```

2. **Fill in the gaps** in `.github/pull_request_template.md`. Answer these questions, and replace each gap whole, braces included:
   - **Evidence: what must never appear in a pull request's evidence?** For example, "customers' names, email addresses and real orders". In a public repo, everyone can see it. If there's nothing, delete the "Keep private" line, but keep the `-->` at its end.
   - **Door: which changes in this project are hard to undo?** For example, "deleting stored data, or renaming a command that people's scripts use". If you can't think of any, delete ", such as" and the gap.
   - **Blast Radius: which part of this project does the most harm if it breaks, and what should a pull request that changes it explain?** Write it as an instruction, such as "If sign-in changes, say how people get back in." If no part stands out, delete the gap, but keep the `-->` after it.

3. **Add the part to `CLAUDE.md`**, or to the file the repo uses instead. Agents usually open pull requests with `gh pr create --body`, which leaves the template out, so this line tells them to use it. This prints it:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts show pr-template parts/CLAUDE.md
   ```

   Put it where the file says how to open a pull request, such as the end of the "Workflow" section from the [`claude-md`](../claude-md/profile.md) profile.

   - **The repo has `AGENTS.md`:** add it there, so that other agents see it too. Then make sure Claude Code loads that file, because by default it ignores `AGENTS.md` in a repo with a `CLAUDE.md` or `.claude/CLAUDE.md`, and for anyone who has a `CLAUDE.local.md`:

     - **It has `CLAUDE.md`:** add the line `@AGENTS.md` at the top.
     - **It has only `.claude/CLAUDE.md`:** add the line `@../AGENTS.md` at the top.
     - **It has neither:** create a `CLAUDE.md` that loads it:

       ```sh
       echo '@AGENTS.md' > CLAUDE.md
       ```

     Skip this if one of them already loads `AGENTS.md`, with a line like these or as a symlink. Before you add a line, compare the two files, because Claude then reads both. If they disagree, let the maintainer decide which rule to keep.

   - **It has no `AGENTS.md`, but has `CLAUDE.md` or `.claude/CLAUDE.md`:** add it to that file.
   - **It has none of them:** create `CLAUDE.md` with it:

     ```sh
     node ~/repo-kit/scripts/repo-kit.ts show pr-template parts/CLAUDE.md > CLAUDE.md
     ```

4. **Merge the changes into the main branch.** GitHub only uses the template from there, so the pull request that adds it doesn't get it.

## Check that it worked

- **No gaps are left.** People don't see the hints in a finished description, so a forgotten gap is easy to miss. This must print nothing:

  ```sh
  grep -n '{{gap' .github/pull_request_template.md
  ```

- **GitHub found the template.** Do this after the merge. It must print the template once, with your answers in it:

  ```sh
  gh api graphql -F owner='{owner}' -F name='{repo}' -f query='
    query($owner: String!, $name: String!) {
      repository(owner: $owner, name: $name) {
        pullRequestTemplates { filename body }
      }
    }' --jq '.data.repository.pullRequestTemplates[] | "\(.filename)\n\(.body)"'
  ```

- **An agent uses it.** Start a new chat in the repo, and ask "What goes in a pull request's description here?" It should name the template and its sections.

## Good to know

- **Nothing checks that people fill it in.** They can delete a section or leave it empty, so look at the description when you review.
- **Keep the `**AI:**` line as it is**, with the answer after it on the same line. The [`ai-label`](../ai-label/profile.md) profile reads it, and labels the pull requests that used AI. "None" is the only answer that means no AI was used.
- **"Closes #123" only closes the issue when the pull request is merged into the default branch.** "Part of #123" never closes it.
- **To require an approved issue**, apply the [`issue-approved`](../issue-approved/profile.md) profile too. The template only asks for one.
- **The hints can end up in the main branch's history.** If the repo uses the description as the message of a squash commit, the message includes the hidden hints too. The [`github-settings`](../github-settings/profile.md) profile leaves that message empty.
- **Pull requests that are already open don't change.**

## Update it

1. **Note the version the repo has now**, which is beside `pr-template` in `.repo-kit.yml`.

2. **Update the file:**

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts update pr-template
   ```

   Your answers to the gaps are in this file, so it clashes whenever repo-kit changed it too. Keep yours, and add repo-kit's changes by hand in the next step:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts update pr-template --keep .github/pull_request_template.md
   ```

3. **See what changed in the template, the part and the instructions.** Use the version you noted, and the one that's in `.repo-kit.yml` now:

   ```sh
   git -C ~/repo-kit diff <old version> <new version> -- profiles/pr-template
   ```

   Make the same changes in your own files, but keep what the repo changed on purpose.
