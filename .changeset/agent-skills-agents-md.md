---
"repo-kit": minor
---

**agent-skills:** Action needed: if the repo has an `AGENTS.md`, the "Agent skills" section now goes there, so move it if it's in another file. Then make sure Claude Code loads `AGENTS.md`. By default, it ignores that file in a repo with a `CLAUDE.md` or `.claude/CLAUDE.md`, and for anyone who has a `CLAUDE.local.md`. Add the line `@AGENTS.md` to `CLAUDE.md`, or `@../AGENTS.md` to `.claude/CLAUDE.md`. If the repo has neither file, create a `CLAUDE.md` with that first line. Repos without an `AGENTS.md` have nothing to do.
