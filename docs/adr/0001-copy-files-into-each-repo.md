# Copy files into each repo instead of sharing them

A profile's files are copied into each repo, which then owns them. GitHub has no way to share many of them, such as `LICENSE`, `CLAUDE.md` and `CODEOWNERS`, and one system is simpler than two. A copy can also differ where a repo needs it to, and everyone can read the real files in the repo itself.

## Considered Options

- **A `.github` repo with default files:** covers only some files, such as issue forms and contributing guides. A repo that adds one issue form of its own loses all the shared ones.
- **Reusable workflows:** a fix reaches every repo that follows the latest version, but so does a mistake. Pinning a version avoids that, but then each repo needs updating anyway. They also cover only workflows.

## Consequences

A fix in repo-kit reaches a repo only when that repo is updated, so repos can fall behind. The record shows which version each of its profiles is at, and the changelog says whether they have changed since.
