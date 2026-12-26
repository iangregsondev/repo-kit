# repo-kit

Everything needed to set up a GitHub repo the same way every time, and to bring existing repos up to date when something here improves.

Each **profile** sets up one thing, such as the repo's GitHub settings, its issue labels or a workflow. A profile explains what it does and why, holds the files it copies, and says how to check that it worked. Claude Code can follow it for you, or you can follow it yourself.

**Status:** being built. There are no profiles yet.

## Applying a profile

Coming soon. Work from the repo you're setting up, not from repo-kit, so that its own rules and checks apply:

- Files go in through a pull request, so they're reviewed like any other change.
- GitHub settings, labels and rulesets are changed directly, because they aren't files.

## Updating a profile

Coming soon. An update compares each file as the repo received it, as it is now, and as it is in repo-kit's newest version, so the repo keeps its own changes. Some profiles, such as a README, are only a starting point and are never updated.

## Profiles

Coming soon.

## Learn more

- [Glossary](GLOSSARY.md): what the words used here mean.
- [Decisions](docs/adr/): why repo-kit works this way.

## License

[MIT](LICENSE), with one exception: you may use the files a profile copies into your repo without keeping the licence notice, unless its `profile.md` says to keep it.
