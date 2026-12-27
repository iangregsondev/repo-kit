# license

Adds a licence to a repo: the standard text in `LICENSE`, and a sentence in the README that says which licence it is. Without one, people can read a public repo's code, but have no clear permission to use, change or share it. GitHub shows the licence on the repo's page if it recognises the text, so the text has to be the standard one.

It's for repos whose code others may use, under one licence for the whole repo. It doesn't cover notices for text or code copied from other projects: each repo writes its own.

## Choose a licence

| Licence             | Choose it when                                                                                                                             | Part             |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ---------------- |
| `MIT`               | Anyone may use the code, even in products whose own code is secret, as long as they keep the copyright notice                              | `parts/MIT`      |
| `GPL-3.0-or-later`  | Anyone who gives others a program built on the code must offer them its source too, under the same licence                                 | `parts/GPL-3.0`  |
| `AGPL-3.0-or-later` | The same as the GPL, and anyone who runs a changed version as an online service must offer its users the source. Often chosen for web apps | `parts/AGPL-3.0` |

"Or later" means people may also follow a newer version of the licence, if one is published.

These are short summaries, not legal advice. [choosealicense.com](https://choosealicense.com) explains these licences and others.

## What it adds

You add everything by hand, because it depends on the licence you choose:

- **`LICENSE`**, from the part for your licence.
- **A sentence in `README.md`** that names the licence.
- **The licence's name in the repo's package file**, such as `package.json`, `Cargo.toml` or `pyproject.toml`, if it has one.

## Before you start

- **Install [GitHub's command line tool](https://cli.github.com)**, `gh`, and sign in with `gh auth login`. It's used to check the result.
- **Check that you may choose the licence.** The code may belong partly to your employer or to other contributors. Code copied from another project keeps its own licence, which has to allow the one you choose.
- **Look for a licence the repo already has**, from the root of the repo you're setting up:

  ```sh
  git ls-files | grep -iE '(licen[cs]e|copying)[^/]*$'
  git grep -niE 'licen[cs]e' -- '*README*' '*package.json' '*Cargo.toml' '*pyproject.toml'
  ```

  The first command can also list files that aren't licences, such as `src/license.ts`. If the repo has a licence for the whole repo, follow [If the repo already has a licence](#if-the-repo-already-has-a-licence) instead of step 2 below. A licence in a folder inside the repo usually covers only what's in that folder, so leave it there.

## Apply it

1. **Note the profile and its version in `.repo-kit.yml`**, from the root of the repo you're setting up:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts apply license
   ```

   It says there are no files to copy, which is expected.

2. **Create `LICENSE`** with the command for your licence. Each one replaces any `LICENSE` that's already there. If a command fails, `LICENSE` stays as it was: delete `LICENSE.new`, and fix the problem before you try again.

   MIT:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts show license parts/MIT > LICENSE.new && mv LICENSE.new LICENSE
   ```

   GPL-3.0-or-later:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts show license parts/GPL-3.0 > LICENSE.new && mv LICENSE.new LICENSE
   ```

   AGPL-3.0-or-later:

   ```sh
   node ~/repo-kit/scripts/repo-kit.ts show license parts/AGPL-3.0 > LICENSE.new && mv LICENSE.new LICENSE
   ```

3. **For MIT, fill in the two gaps** on the line that starts with "Copyright". Replace each one whole, braces included:
   - **The year:** the year the code was first published, such as `2026`.
   - **The copyright holder's name:** the person or company that owns the code.

   The script doesn't list these gaps, so check that none are left. This must print nothing:

   ```sh
   grep -n '{{gap' LICENSE
   ```

   **For the GPL and AGPL, change nothing in `LICENSE`.** The `<year>` and `<name of author>` near the end are part of its instructions, not gaps.

4. **Name the licence in `README.md`**, in a "License" section. Use the line for your licence:

   ```markdown
   [MIT](LICENSE)
   ```

   ```markdown
   Licensed under the [GNU General Public License](LICENSE), version 3 or later (`GPL-3.0-or-later`).
   ```

   ```markdown
   Licensed under the [GNU Affero General Public License](LICENSE), version 3 or later (`AGPL-3.0-or-later`).
   ```

   For the GPL and AGPL, this is what says "or later". The text in `LICENSE` is the same with or without it.

5. **If the repo has a package file, name the licence there too.** Use the name in the first column of the table. In `package.json`:

   ```json
   "license": "AGPL-3.0-or-later",
   ```

   In `Cargo.toml`, under `[package]`, or `pyproject.toml`, under `[project]`:

   ```toml
   license = "AGPL-3.0-or-later"
   ```

## If the repo already has a licence

Do step 1 above first, because the commands here need it. Then, if the licence file has another name, such as `LICENSE.md` or `COPYING`, rename it and change any links to it. Otherwise the repo can end up with two licences:

```sh
git mv LICENSE.md LICENSE
```

What to do next depends on which licence it is:

- **It's the one you want:** compare it with the part, such as `parts/MIT`:

  ```sh
  node ~/repo-kit/scripts/repo-kit.ts show license parts/MIT | diff - LICENSE
  ```

  - **MIT:** the copyright line differs. Keep the repo's years and names.
  - **GPL or AGPL:** nothing should differ.
  - **Harmless differences:** spacing, line breaks, web addresses, or a title such as "The MIT License (MIT)". You can leave them if GitHub recognises the file, or replace it with the command in step 2. For MIT, put the repo's own years and names back.
  - **If the wording differs in any other way**, find out why before you change it. Someone may have added terms on purpose.

  Then carry on from step 4.

- **It's the GPL or AGPL, but not clearly "or later":** treat "or later" as a different licence, because it gives people an extra permission. `GPL-3.0-only`, `AGPL-3.0-only`, and the older names `GPL-3.0` and `AGPL-3.0` all mean version 3 only. If the repo doesn't say which it means, ask the copyright holders.

- **It's a different one:** stop, and don't replace it yet. Everyone who holds copyright in the code has to agree to the change, including people whose contributions were merged. Versions that are already published stay available under the old licence. Once everyone has agreed, carry on from step 2.

## Check that it worked

1. **Push your branch, then ask GitHub which licence it finds there:**

   ```sh
   gh api --method GET "repos/{owner}/{repo}/license" -f ref="$(git branch --show-current)" --jq .license.spdx_id
   ```

   Type `{owner}` and `{repo}` exactly like that: `gh` fills them in. It must print the name for your licence:

   | Licence             | What it prints |
   | ------------------- | -------------- |
   | `MIT`               | `MIT`          |
   | `GPL-3.0-or-later`  | `GPL-3.0`      |
   | `AGPL-3.0-or-later` | `AGPL-3.0`     |

   GitHub leaves out "or later", because it only reads `LICENSE`. If it prints `NOASSERTION`, it found a file but didn't recognise the text, so compare the file with the part. "Not Found" means there's no licence file on that branch, or the branch isn't pushed. If you work in a fork, `gh` may be asking about the original repo: write your fork's owner and name instead of `{owner}` and `{repo}`.

2. **Read the sentence in `README.md`.** For the GPL and AGPL, it must say "version 3 or later".

3. **After merging, look at the repo's page on GitHub.** The licence is listed under "About".

## Good to know

- **The year doesn't need changing every January.** The first year is enough.
- **The GPL and AGPL suggest a short notice at the top of each source file**, so that a file copied on its own still says which licence it has. This profile doesn't add them. The end of `LICENSE` has the text to use.
- **If you choose the AGPL for a web app, give its users a way to get the source**, such as a "Source" link. Section 13 of the licence says when that's required.
- **The Free Software Foundation owns the texts of the GPL and AGPL.** Anyone may copy them, but not change them.

## Update it

1. **Note the version the repo has now**, which is beside `license` in `.repo-kit.yml`.

2. **Get the newest version, and note it in `.repo-kit.yml`:**

   ```sh
   git -C ~/repo-kit pull
   node ~/repo-kit/scripts/repo-kit.ts update license
   ```

3. **See what changed in the texts and the instructions.** Use the version you noted, and the one that's in `.repo-kit.yml` now:

   ```sh
   git -C ~/repo-kit diff <old version> <new version> -- profiles/license
   ```

4. **Compare `LICENSE` with the part for the licence the repo uses**, as described under [If the repo already has a licence](#if-the-repo-already-has-a-licence). The record doesn't say which licence that is, but the README does.

An update never changes which licence a repo has.

## Where the texts come from

This is for people who maintain repo-kit. The GPL and AGPL are exact copies from gnu.org. From repo-kit's folder, these must print nothing:

```sh
curl -fsSL https://www.gnu.org/licenses/gpl-3.0.txt | diff - profiles/license/parts/GPL-3.0
curl -fsSL https://www.gnu.org/licenses/agpl-3.0.txt | diff - profiles/license/parts/AGPL-3.0
```

The MIT text is GitHub's template, with our gaps in place of its own. Only the copyright line should differ, and possibly empty lines at the end:

```sh
gh api licenses/mit --jq .body | diff - profiles/license/parts/MIT
```
