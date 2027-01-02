// Finds test files that Nx never runs, because no project has a `test` task for them. Nothing
// else warns about them. It reads the projects from Nx:
//
//   vp exec nx graph --print | node .github/scripts/forgotten-tests.mjs

import { execFileSync } from "node:child_process";
import { text } from "node:stream/consumers";

// The names that `vp test` looks for.
const TEST_FILE = /\.(test|spec)\.[cm]?[jt]sx?$/;

const { graph } = JSON.parse(await text(process.stdin));
// The longest folder comes first, so that each file goes to the closest project. The root's is
// empty, because every file is in it.
const projects = Object.values(graph.nodes)
  .map(({ data }) => ({
    folder: data.root === "." ? "" : `${data.root}/`,
    targets: data.targets,
  }))
  .sort((a, b) => b.folder.length - a.folder.length);

const tests = execFileSync("git", ["ls-files", "-z", "*.test.*", "*.spec.*"], { encoding: "utf8" })
  .split("\0")
  .filter((file) => TEST_FILE.test(file))
  .map((file) => ({ file, project: findProject(file) }));

report(
  "Nx never runs these tests, because their project has no `test` task. Add one, such as a\n" +
    "`test` script in its package.json:",
  tests.filter(({ project }) => project !== undefined && !project.targets.test),
);
report(
  "Nx never runs these tests, because they're outside every project. Move them into one, or\n" +
    "make the root of the repo a project with a `test` task:",
  tests.filter(({ project }) => project === undefined),
);

function findProject(file) {
  return projects.find(({ folder }) => file.startsWith(folder));
}

function report(problem, forgotten) {
  if (forgotten.length === 0) return;

  console.error(problem);
  for (const { file } of forgotten) console.error(`  ${file}`);
  process.exitCode = 1;
}
