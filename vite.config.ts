import { configDefaults, defineConfig } from "vite-plus";

export default defineConfig({
  // The pre-commit hook runs this on the files in the commit.
  staged: {
    "*": "vp check --fix",
  },
  // Formats everything Oxfmt supports, Markdown and YAML included, except what .gitignore lists.
  // To leave out more files, add `ignorePatterns` here.
  fmt: {},
  test: {
    // Tests inside a profile are for the repos that use it, and may need another test tool.
    exclude: [...configDefaults.exclude, "profiles/**"],
    // Each test runs git many times, which can be slow on a busy computer.
    testTimeout: 30_000,
  },
  lint: {
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: { "vite-plus/prefer-vite-plus-imports": "error" },
    // Warnings fail too. Otherwise nobody would notice them in CI.
    options: { typeAware: true, typeCheck: true, denyWarnings: true },
  },
});
