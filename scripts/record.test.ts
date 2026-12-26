import assert from "node:assert/strict";

import { test } from "vite-plus/test";

import { formatRecord, parseRecord } from "./record.ts";

test("reads each profile and its version", () => {
  const text = `# Profiles from https://github.com/iangregsondev/repo-kit, and the version each came from.
# The copy script updates this file. Don't edit it by hand.
profiles:
  agent-skills: 1.2.0
  vite-plus: eb9903755c8b3092716e80839e0b4086baa49d81
`;

  assert.deepEqual(
    parseRecord(text),
    new Map([
      ["agent-skills", "1.2.0"],
      ["vite-plus", "eb9903755c8b3092716e80839e0b4086baa49d81"],
    ]),
  );
});

test("reads a record with Windows line endings", () => {
  const text = "profiles:\r\n  vite-plus: 1.2.0\r\n";

  assert.deepEqual(parseRecord(text), new Map([["vite-plus", "1.2.0"]]));
});

const unreadable = [
  {
    problem: "a line with the wrong indentation",
    text: "profiles:\n    vite-plus: 1.2.0\n",
    error: /line 2/,
  },
  {
    problem: "a profile without a version",
    text: "profiles:\n  vite-plus:\n",
    error: /line 2/,
  },
  {
    problem: "a setting it doesn't know",
    text: "profiles:\n  vite-plus: 1.2.0\nowner: someone\n",
    error: /line 3/,
  },
  {
    problem: "a profile listed twice",
    text: "profiles:\n  vite-plus: 1.2.0\n  vite-plus: 1.3.0\n",
    error: /line 3.*vite-plus/,
  },
  {
    problem: "a profile above the profiles: line",
    text: "  vite-plus: 1.2.0\nprofiles:\n",
    error: /line 1/,
  },
  {
    problem: "a record without a profiles: line",
    text: "# Only a comment.\n",
    error: /profiles:/,
  },
];

for (const { problem, text, error } of unreadable) {
  test(`stops on ${problem}`, () => {
    assert.throws(() => parseRecord(text), error);
  });
}

test("writes the header, then the profiles in alphabetical order", () => {
  const profiles = new Map([
    ["vite-plus", "eb9903755c8b3092716e80839e0b4086baa49d81"],
    ["agent-skills", "1.2.0"],
  ]);

  assert.equal(
    formatRecord(profiles),
    `# Profiles from https://github.com/iangregsondev/repo-kit, and the version each came from.
# The copy script updates this file. Don't edit it by hand.
profiles:
  agent-skills: 1.2.0
  vite-plus: eb9903755c8b3092716e80839e0b4086baa49d81
`,
  );
});
