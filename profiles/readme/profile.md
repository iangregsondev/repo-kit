---
one-time: true
---

# readme

Adds a README that tells a visitor three things within seconds: what the project is, whether they can use it yet, and how to start. It's a short core that suits any project, and you add only the extra sections yours needs.

It's for any repo. The README is written once and then belongs to the repo, so repo-kit never updates it. You can still [add newer sections](#add-something-later) yourself.

## What it adds

`README.md` is copied whole, and has gaps to fill in:

| Section      | What it tells a visitor                                       |
| ------------ | ------------------------------------------------------------- |
| Name         | What the project is called                                    |
| One sentence | What it is, who it's for and what it lets them do             |
| Status       | Whether they can use it yet                                   |
| What it does | Three reasons to use it                                       |
| Quick start  | The fewest steps to a first result, and how to know it worked |

These sections are optional. You add the ones that fit by hand, in this order:

| Section       | Add it when                                                   | Goes                 | Part                                              |
| ------------- | ------------------------------------------------------------- | -------------------- | ------------------------------------------------- |
| Badges        | They tell a visitor something useful. Use three at most       | Below the status     | `parts/badges.md`                                 |
| Image         | Seeing it helps people understand the project                 | Above "What it does" | `parts/image.md` or `parts/image-light-dark.md`   |
| Install       | There's more than one way, or it's too long for "Quick start" | Below "Quick start"  | `parts/install.md`                                |
| Usage         | One example isn't enough                                      | After those above    | `parts/usage.md`                                  |
| Settings      | People can change how it behaves                              | After those above    | `parts/settings.md`                               |
| How it works  | People need to understand or trust it before they use it      | After those above    | `parts/how-it-works.md`                           |
| Documentation | The repo or a website has more to read                        | After those above    | `parts/documentation.md`                          |
| Help          | There's somewhere to ask                                      | After those above    | `parts/help.md`                                   |
| Contributing  | The repo has a `CONTRIBUTING.md`                              | After those above    | `parts/contributing.md`                           |
| Security      | The repo has a `SECURITY.md`                                  | After those above    | `parts/security.md`                               |
| License       | The repo has a `LICENSE`                                      | Last                 | In the [`license`](../license/profile.md) profile |

You can add a section that isn't listed, too.

## Before you start

**Check whether the repo already has a README**, from the root of the repo you're setting up:

```sh
git ls-files --cached --others --exclude-standard | grep -iE '^((\.github|docs)/)?readme(\.[a-z-]+)*$'
```

- **It prints nothing:** go on.
- **It prints `README.md`:** follow [If the repo already has a README](#if-the-repo-already-has-a-readme) instead of step 1 below.
- **It prints the same name in other capitals**, such as `readme.md`: rename it and commit that first, because macOS and Windows treat the two names as one file. Then follow the same section. Use the name it printed:

  ```sh
  git mv readme.md README.md
  git commit -m "docs: rename the README"
  ```

- **It prints one with another ending**, such as `README.rst`: follow "It's anything else" in the same section, which also deletes the old file, so the repo doesn't have two.
- **It prints one in `.github/` or `docs/`:** GitHub shows one in `.github/` before the one at the root, and one in `docs/` only if there's no other. If it's the project's README, treat it like one with another ending. If it's only about that folder, one in `docs/` can stay, but give one in `.github/` another name.
- **It prints a translation**, such as `README.zh-CN.md`: leave it, and update it once the new README is finished.

## Apply it

1. **Copy the file**, from the root of the repo:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts apply readme
   ```

2. **Fill in the gaps** in `README.md`. Answer these questions, and replace each gap whole, braces included:
   - **What's the project called?**
   - **What is it, who is it for, and what does it let them do?** Say it in one sentence, in words that someone new to the subject knows. Many visitors read nothing else. For example, "A command-line tool that helps photographers find and delete duplicate photos."
   - **Can people use it yet?** For example:

     | The project is         | Status                                                     |
     | ---------------------- | ---------------------------------------------------------- |
     | Ready                  | "Ready to use."                                            |
     | Usable, but changing   | "Early. It works, but expect changes."                     |
     | Not usable yet         | "Being built. You can't use it yet."                       |
     | Finished               | "Finished. It gets fixes, but no new features."            |
     | No longer looked after | "No longer maintained." Name a replacement if you know one |

   - **What are the three best reasons to use it?** Write what people get, not how it's built: "Finds resized copies too", not "Uses perceptual hashing". Two or four is fine.
   - **What must people have before they start?** Such as a program and its version, or an account. If they need nothing, delete the line.
   - **What are the fewest steps to a first result?** Put commands in a code block, so people can copy them. Try them in a new copy of the repo, because it's easy to forget something you installed long ago.
   - **What do people see when it worked?** Such as a line of output, or a page that opens.

   If the project can't be used yet, delete "Quick start".

3. **Choose the optional sections.** Go through the table above and pick the ones whose "Add it when" is true. If you aren't sure about one, leave it out: you can add it later.

   **If you're Claude**, look through the repo first. Then show one list of the sections you'd add and the ones you'd leave out, each with the reason, and let the person decide. For the image, follow [Add an image](#add-an-image).

4. **Add each section you chose.** Print its part, copy it to the place the table gives, and fill in its gaps:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts show readme parts/<part>.md
   ```

   - **Badges:** there's one for tests and one for the newest release. Keep only those that fit. In a private repo, leave out the release badge: it comes from another site, which can't see the repo.
     - **The repo's owner and name**, such as `octocat/hello-world`. They're in each address, and also in the Help section. This prints them:

       ```sh
       gh repo view --json nameWithOwner --jq .nameWithOwner
       ```

       It needs [GitHub's command line tool](https://cli.github.com). You can also copy them from the address of the repo's page.

     - **The workflow's file name**, such as `test.yml`. `ls .github/workflows` lists them.

   - **Image:** the path of the image, or of the light and dark ones, and what it shows. See [Add an image](#add-an-image).
   - **Install:** a system or package manager, and the steps for it. Repeat both for each one.
   - **Usage:** a common task, and an example with what it gives. Repeat both for each task.
   - **Settings:** where people change the settings, then each setting's name, its default and what it changes. Add a row for each one.
   - **How it works:** a short explanation of what happens, in order. If the project handles people's data, say where it goes.
   - **Documentation:** a page's title, its path or address, and what people find there. Add a line for each page.
   - **Help:** where to ask questions, such as a link to the repo's discussions. If there's no such place, delete that line. The other gap is the repo's owner and name.
   - **Contributing and Security:** these have no gaps. If the file isn't at the root, change the link, such as to `.github/CONTRIBUTING.md`.
   - **License:** use the sentence for your licence from step 4 of the [`license`](../license/profile.md) profile, below a "License" heading. If that profile already added it, leave it as it is.

5. **Keep it short.** If a section grows past a screen, move the details to their own page, such as `docs/settings.md`, and link to it.

## If the repo already has a README

First, commit any changes to it, so git keeps the old version. Then read it, and choose what fits:

- **It's only a placeholder:** nobody has written anything for this project in it. It holds just the project's name or description, or the text a tool generated. Replace it, then carry on from step 2:

  ```sh
  node ~/repo-kit/scripts/repo-kit.ts apply readme --overwrite README.md
  ```

- **It's already good:** it answers the three questions at the top of this page, in a clear order. Keep it, then carry on from step 3 to add what's missing:

  ```sh
  node ~/repo-kit/scripts/repo-kit.ts apply readme --keep README.md
  ```

- **It's anything else**, even if it has only one useful command: start from the template, and bring the old content across.

  1. Replace the file with the same command as for a placeholder. If the old one has another name, such as `README.rst`, use the command in step 1 above instead. Don't commit the new one yet.
  2. Print the old one, using its own path:

     ```sh
     git show HEAD:<the old file, such as README.md>
     ```

  3. Follow steps 2 to 5 above, and use what the old one says.
  4. List every section of the old README, and say what happened to it: **kept** in the README, **moved** to another page, or **left out**, with the reason. Check the list before you commit, so nothing useful gets lost.
  5. Look for links to headings, because an old heading may be gone or have a new name. The first command searches the new README, and the second searches the whole repo. Check each line they print:

     ```sh
     grep -nE '(\]\(|href=")#' README.md
     git grep -nE 'README\.[A-Za-z]+#|github\.com/<owner>/<repo>/?#'
     ```

  6. If the old file has another name, find what links to it, change those links, then delete the file:

     ```sh
     git grep -nF '<the old file, such as README.rst>'
     ```

**If you're Claude**, say which of the three it is and why before you change it. For a placeholder, one line is enough. For anything else, show the list, and wait for the person's yes before you commit.

## Add an image

**First decide whether one helps.** If a visitor can understand the project faster by seeing it, add one. If it would only decorate the page, leave it out.

Then choose a way to get it:

- **Show the real thing:** a screenshot, or a recording of a few seconds as a GIF. This is the best choice for anything people can see, because it proves that the project works. Use made-up data, never real names, email addresses or keys.
- **Let Claude draw it:** a diagram or a banner, for a project with nothing to look at. Claude can draw shapes and text with code, but not photos or detailed illustrations.
- **Supply your own**, made by you or with another tool. An image tool needs a description such as this one, with your own details:

  ```text
  A wide banner for the README of <name>, which <what it does>.
  Show <the one idea people should get>. Use simple shapes, few colours
  and no small text. 1600 x 800 pixels, readable on white and on black.
  ```

**If you're Claude**, ask whether the person wants an image, and say what you'd suggest and why. Then ask which of the three ways they'd like. If you draw it or take a screenshot, show it to them, and change it until they're happy. Never add an image to the README without their yes. If they'll make it elsewhere, write the description for them.

Whichever way you choose:

- **Save it in the repo**, in `docs/images/` unless the repo has another place for images. An image on another site can disappear.
- **Make it about 1,600 pixels wide**, so it stays sharp, and keep the file under 1 MB, or 5 MB for a recording.
- **Use PNG if it has text.** An SVG uses the fonts on each visitor's computer, so its text can look different.
- **Check that you may use it.** An image from somewhere else needs a licence that allows it.
- **Make it readable in GitHub's light and dark modes.** If one image can't do both, make two and use `parts/image-light-dark.md`. Otherwise, use `parts/image.md`.
- **Say what it shows** in the alt text, for people who can't see it. "Diagram" isn't enough: say what someone would learn from it.

## Check that it worked

- **No gaps are left.** This must print nothing:

  ```sh
  grep -n '{{gap' README.md
  ```

- **The files it links to exist.** This prints the links and images whose file it can't find, with capitals compared exactly, as GitHub does. Look at each line it prints:

  ```sh
  {
    grep -oE "\]\([^) ]+|(href|src|srcset)=[\"'][^\"' ]+" README.md | sed -E "s/^(\]\(|[a-z]+=[\"'])//"
    grep -E '^\[[^]]+\]: ' README.md | sed -E 's/^\[[^]]+\]: *//; s/ .*//'
  } | sed -E 's/[#?].*//; s/%20/ /g; s|^\./||; s|^/||; s|/$||' | grep -viE -e '^$' -e '^[a-z]+:' | sort -u | while read -r file; do
    test -e "$file" && git -c core.quotePath=false ls-files --cached --others --exclude-standard |
      awk -v file="$file/" 'index($0 "/", file) == 1 { found = 1 } END { exit !found }' || echo "$file"
  done
  ```

  It can print a link that works, such as one with brackets in the file's name, or code that looks like a link. It doesn't check headings or other websites, so try those links on GitHub, as below.

- **The quick start works.** Follow it word for word in a new copy of the repo.
- **It looks right on GitHub.** Push your branch and open `README.md` there. Look at it in light and dark mode, and at the width of a phone. Try every link, including the ones to headings.
- **It makes sense to a stranger.** Ask someone who doesn't know the project to read it for ten seconds, then say what it is, who it's for and whether they can use it. If they can't, change the top of the page.

## Good to know

- **Nothing checks that the README stays true.** When the project changes, update the status, the quick start and the image in the same pull request.
- **`check` lists only the gaps still in the README**, and `update` refuses to run, because the README is yours to rewrite.
- **Some package sites show the README too**, such as npm and PyPI. They may not show images or links that point to files in the repo. If you publish there, use full addresses that start with `https://`.

## Add something later

When your project grows, or repo-kit gets a new section, add it by hand. Get the newest repo-kit first:

```sh
git -C ~/repo-kit pull
```

To see what's new, compare the version beside `readme` in `.repo-kit.yml` with repo-kit's [newest release](https://github.com/iangregsondev/repo-kit/releases/latest):

```sh
git -C ~/repo-kit diff <the repo's version> <newest version> -- profiles/readme
```

Then print the part you want, and add it as step 4 says:

```sh
node ~/repo-kit/scripts/repo-kit.ts show readme parts/<part>.md
```

The version in `.repo-kit.yml` stays the same, because it says which version the README started from.
