---
"repo-kit": minor
---

**nx:** this new profile sets up Nx, for repos with several apps or packages. On each pull request, it runs only the tests and builds of the projects that the change affects, and on `main` it runs them all. It suits repos with more than one language, such as a Next.js app beside a Go service, or with slow tests. Its page says how to add projects, and how to choose Nx plugins.
