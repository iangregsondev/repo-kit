# repo-kit

Everything needed to set up a GitHub repo the same way every time, and to bring existing repos up to date.

## Language

**Profile**:
A folder in repo-kit that sets up one thing in a repo, such as its issue labels or a workflow.
_Avoid_: Kit, role, template

**Record**:
The `.repo-kit.yml` file at the root of a repo, listing its **profiles** and the repo-kit version each one is at.
_Avoid_: Config, manifest, lock file

**Gap**:
A place in a **profile**'s file that each repo fills in with its own details.
_Avoid_: Placeholder, variable

**As received**:
A file exactly as its **profile** provides it at the version in the **record**, before the repo changes anything in it.

**Applying**:
Setting up a repo with a **profile** for the first time: copying its files, filling in their gaps, changing any settings, and checking that it worked.

**Updating**:
Bringing an applied **profile** to a newer version of repo-kit, while keeping the changes the repo made itself.

**One-time profile**:
A **profile** that is only a starting point, such as a README: once applied, it is never updated.
