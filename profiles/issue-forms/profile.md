# issue-forms

Adds forms that GitHub shows when someone opens an issue: one for bugs, one for features and one for tasks. Every issue opened with a form then starts with the details needed to triage it, and with the label `needs-triage`.

It's for repos that keep their issues on GitHub.

## What it adds

These files are copied whole, into `.github/ISSUE_TEMPLATE/`:

| File          | What it does                                                        | Gaps |
| ------------- | ------------------------------------------------------------------- | ---- |
| `bug.yml`     | The form for something that's broken                                | 4    |
| `feature.yml` | The form for something new, or an improvement                       | None |
| `task.yml`    | The form for maintenance, such as docs, dependencies or refactoring | None |
| `config.yml`  | Turns off blank issues, except for people with write access         | None |

The forms ask for:

| Form    | Must be answered                                                     | Can be left empty                                                     | Labels it adds                   |
| ------- | -------------------------------------------------------------------- | --------------------------------------------------------------------- | -------------------------------- |
| Bug     | What happened, what you expected, steps to reproduce and environment | Effect (starts as "Not sure"), version or commit, logs or screenshots | `bug` and `needs-triage`         |
| Feature | Problem and proposed solution                                        | Acceptance criteria, current workaround and notes                     | `enhancement` and `needs-triage` |
| Task    | Goal and acceptance criteria                                         | Notes                                                                 | `needs-triage`                   |

A feature's acceptance criteria can be left empty, because the person asking may not know them. A task usually comes from someone who works on the repo, so there they're required.

## Before you start

- **Install [GitHub's command line tool](https://cli.github.com)**, `gh`, and sign in with `gh auth login`. You need permission to manage the repo's labels.
- **Apply [`agent-skills`](../agent-skills/profile.md) first.** It creates the label `needs-triage`, and explains what happens to an issue after that.
- **Check that the labels exist.** If one doesn't, GitHub opens the issue without it, and shows no error:

  ```sh
  gh label list --limit 1000
  ```

  Look for `needs-triage`, `bug` and `enhancement`. GitHub adds the last two to most new repos. If one of those is missing, create it:

  ```sh
  gh label create bug --color d73a4a --description "Something isn't working"
  gh label create enhancement --color a2eeef --description "New feature or request"
  ```

  If the repo uses another name for one, such as `feature` for `enhancement`, change the `labels` line in the form instead, once you've copied it. Put quotes around the name, because a name such as `type: bug` breaks the form without them:

  ```yaml
  labels: ["type: bug", needs-triage]
  ```

- **Check whether the repo already has issue templates:**

  ```sh
  git ls-files | grep -i 'issue_template'
  ```

  - **It prints nothing:** go on. If the repo's owner has a repo called `.github` with issue templates in it, new issues here use those now. GitHub ignores all of them once this repo has its own, so copy over any you still need.
  - **It prints `bug.yml`, `feature.yml`, `task.yml` or `config.yml` in `.github/ISSUE_TEMPLATE/`:** if one differs, the script stops when you apply the profile, and asks which version to keep.
  - **It prints a folder in other capitals**, such as `.github/issue_template/`: rename it and commit that first, because macOS and Windows treat the two names as one folder, and the script can't copy into it. It takes two steps, because renaming it directly fails there. Use the name it printed:

    ```sh
    git mv .github/issue_template .github/issue-forms-temporary
    git mv .github/issue-forms-temporary .github/ISSUE_TEMPLATE
    git commit -m "chore: rename the issue template folder"
    ```

    Then look at the files in it, as in the other cases here.

  - **It prints other files**, such as `.github/ISSUE_TEMPLATE/bug_report.md`: GitHub shows them beside the new forms, so people could see two for bugs. After you apply the profile, move any questions you want to keep into the new form, and delete the old file.

## Apply it

1. **Copy the files**, from the root of the repo you're setting up:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts apply issue-forms
   ```

2. **Fill in the gaps** in `.github/ISSUE_TEMPLATE/bug.yml`. Answer these questions, and replace each gap whole, braces included. If there are quotes around the line, keep them, and don't use `"` or `\` in your answer, because they break the form.

   - **What must people hide in a bug report?** For example, "customers' names and email addresses". If nothing comes to mind, delete ", such as" and the gap.
   - **Which steps could lead to a bug in this project?** They show people how much detail to give. Write two or three, each on its own line, lined up with the first:

     ```yaml
     placeholder: |
       1. Open the settings page
       2. Change the language to French
       3. The page is empty
     ```

   - **What's the most serious effect a bug can have in this project?** For example, "Data is lost or changed". It helps you decide what to look at first. You can add more, each on its own line and in quotes, with the most serious first. Keep "Not sure" above them all, because GitHub preselects the first option. Otherwise, someone who skips the question reports an effect they didn't choose.
   - **What can a bug here depend on?** Give an example of the details you need, such as "macOS 27, Firefox 150" for a website, or "Node.js 26, Ubuntu 26.04" for a command line tool.

3. **Check where the start of `bug.yml` sends security problems.** It says to use the repo's "Security and quality" tab, which works if private vulnerability reporting is on. The [`github-settings`](../github-settings/profile.md) profile turns that on in a public repo. If it's off, say where to report them instead, such as an email address.

4. **In a private repo, change the start of `bug.yml` too.** It says "This issue is public", so delete that sentence. Keep the rest if some people who can see the issues shouldn't see private details. Otherwise, delete the whole `- type: markdown` block.

5. **Merge the files into the main branch.** GitHub only uses the forms from there.

## Check that it worked

- **No gaps are left.** This must print nothing:

  ```sh
  grep -rn '{{gap' .github/ISSUE_TEMPLATE
  ```

- **GitHub shows the forms.** Do this after the merge. Look in the browser, because GitHub's API doesn't list issue forms. This prints the address to open:

  ```sh
  gh repo view --json url --jq '.url + "/issues/new/choose"'
  ```

  You should see "Bug report", "Feature request" and "Task". You also see "Blank issue" if you have write access, marked "Maintainers only". Open each form, and check that your answers are in it.

  If a form is missing, its file has a mistake. Compare it with [GitHub's list of common mistakes](https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/common-validation-errors-when-creating-issue-forms).

- **The labels are added.** Open the next real issue with a form, and check that it has `needs-triage`. You don't need a test issue for this.

## Change the forms

The forms are yours once they're copied, so change them to fit the repo. Each question is one `- type:` block, and [GitHub's guide](https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/syntax-for-githubs-form-schema) lists the types.

- **To ask something else**, add a block where you want it. For example, this asks about screens, in an app that behaves differently with more than one:

  ```yaml
  body:
    # The form's other questions
    - type: textarea
      id: screens
      attributes:
        label: Screens
        description: How many screens do you use, and how are they arranged?
  ```

  Line it up with the other questions, or the form breaks. Give it an `id` and a `label` that no other question in the form has. Add it only if you often have to ask for it, because a long form puts people off.

- **To send people somewhere else**, such as for questions, add a link to `config.yml`. It appears beside the forms:

  ```yaml
  blank_issues_enabled: false
  contact_links:
    - name: Question
      url: https://github.com/<owner>/<repo>/discussions
      about: Ask how to do something
  ```

- **To let everyone open a blank issue**, change `blank_issues_enabled` to `true`. Those issues have no label either.

## Good to know

- **`gh issue create --body` doesn't use the forms**, so it asks nothing and adds no label. Agents usually open issues this way. `docs/agents/triage-labels.md`, from `agent-skills`, tells them to add `--label needs-triage`.
- **Blank issues get no label.** If you open one, add `needs-triage` yourself, or it can be missed.
- **If private vulnerability reporting is on, you don't need to add a link for security problems.** GitHub shows "Report a security vulnerability" beside the forms by itself. If it's off, and you have a web page that says where to report them, you can add a link to it in `config.yml`, as above.
- **Issues that are already open don't change.**

## Update it

1. **Note the version the repo has now**, which is beside `issue-forms` in `.repo-kit.yml`.

2. **Update the files:**

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts update issue-forms
   ```

   Your answers to the gaps are in `bug.yml`, so it clashes whenever repo-kit changed it too. So does any other form you changed. Keep yours, and add repo-kit's changes by hand in the next step:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts update issue-forms --keep .github/ISSUE_TEMPLATE/bug.yml
   ```

3. **See what changed in the forms and the instructions.** Use the version you noted, and the one that's in `.repo-kit.yml` now:

   ```sh
   git -C ~/repo-kit diff <old version> <new version> -- profiles/issue-forms
   ```

   Make the same changes in the files you kept, except where the repo differs on purpose.
