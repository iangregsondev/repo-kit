import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";

import { afterEach, expect, test } from "vite-plus/test";

const workflow = join(
  import.meta.dirname,
  "../profiles/issue-approved/files/.github/workflows/issue-approved.yml",
);

type Issue = { number: number; state: "OPEN" | "CLOSED"; labels: string[]; repo: string };

type PullRequest = {
  author: string;
  headRepo: string;
  headBranch: string;
  merged: boolean;
  labels: string[];
  issues: Issue[];
};

const approved: Issue = {
  number: 1,
  state: "OPEN",
  labels: ["ready-for-agent"],
  repo: "owner/example",
};

if (spawnSync("jq", ["--version"]).error) {
  throw new Error("These tests need jq. Install it from https://jqlang.org, then run them again.");
}

const folders: string[] = [];

afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true });
});

/** The script in the workflow's only `run: |` block, without its indentation. */
function readScript(): string {
  const lines = readFileSync(workflow, "utf8").split("\n");
  const starts = lines.flatMap((line, index) => (/^ *run: \|$/.test(line) ? [index] : []));
  const [start] = starts;
  if (start === undefined || starts.length > 1) throw new Error("Expected one `run: |` block");
  const indent = " ".repeat(lines[start].search(/\S/) + 2);
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => line !== "" && !line.startsWith(indent));
  return rest
    .slice(0, end === -1 ? undefined : end)
    .map((line) => line.slice(indent.length))
    .join("\n");
}

/** What GitHub's GraphQL API returns for the PR. */
function toAnswer(pr: PullRequest) {
  const toLabels = (labels: string[]) => ({ nodes: labels.map((name) => ({ name })) });
  return {
    data: {
      repository: {
        pullRequest: {
          merged: pr.merged,
          labels: toLabels(pr.labels),
          closingIssuesReferences: {
            nodes: pr.issues.map(({ number, state, labels, repo }) => ({
              number,
              state,
              repository: { nameWithOwner: repo },
              labels: toLabels(labels),
            })),
          },
        },
      },
    },
  };
}

/**
 * Runs the check with a fake `gh`, on a PR that closes one approved issue unless `change` says
 * otherwise.
 */
function runCheck(
  change: Partial<PullRequest> = {},
  options: {
    /**
     * What GitHub says to each request for the issues: a changed PR, or "error". The last one is
     * repeated.
     */
    answers?: (Partial<PullRequest> | "error")[];
    /** Whether the separate request for the PR's labels fails. */
    labelsFail?: boolean;
    /** What happened to the PR, such as "edited". */
    action?: string;
  } = {},
) {
  const pr: PullRequest = {
    author: "someone",
    headRepo: "owner/example",
    headBranch: "feat/1-example",
    merged: false,
    labels: [],
    issues: [approved],
    ...change,
  };
  const folder = mkdtempSync(join(tmpdir(), "issue-approved-"));
  folders.push(folder);
  const list = (options.answers ?? [{}]).map((answer) =>
    answer === "error" ? "error" : toAnswer({ ...pr, ...answer }),
  );
  list.forEach((answer, index) => {
    writeFileSync(join(folder, `answer-${index + 1}`), JSON.stringify(answer));
  });
  const labels = options.labelsFail ? "error" : pr.labels.map((name) => ({ name }));
  writeFileSync(join(folder, "labels"), JSON.stringify(labels));
  // Like the real one, `gh` applies the filter in `--jq` itself.
  writeFileSync(
    join(folder, "gh"),
    `#!/usr/bin/env bash
if [ "$2" = "graphql" ]; then
  echo "issues" >> "$FAKE/calls"
  count=$(grep -c "issues" "$FAKE/calls")
  if [ "$count" -gt ${list.length} ]; then count=${list.length}; fi
  answer="$FAKE/answer-$count"
elif [ "$2" = "repos/owner/example/issues/7/labels" ]; then
  echo "labels" >> "$FAKE/calls"
  answer="$FAKE/labels"
else
  echo "Unexpected request: $2" >&2
  exit 1
fi
if [ "$(cat "$answer")" = '"error"' ]; then echo "gh: HTTP 502" >&2; exit 1; fi
while [ "$1" != "--jq" ]; do shift; done
jq -rc "$2" "$answer"
`,
    { mode: 0o755 },
  );
  writeFileSync(join(folder, "sleep"), '#!/usr/bin/env bash\necho "wait" >> "$FAKE/calls"\n', {
    mode: 0o755,
  });
  writeFileSync(join(folder, "calls"), "");
  writeFileSync(join(folder, "script.sh"), readScript());

  // GitHub runs a step with `bash -e` too.
  const result = spawnSync("bash", ["-e", join(folder, "script.sh")], {
    encoding: "utf8",
    env: {
      ...process.env,
      PATH: `${folder}${delimiter}${process.env.PATH}`,
      FAKE: folder,
      GH_TOKEN: "fake",
      GH_REPO: "owner/example",
      PR_NUMBER: "7",
      PR_AUTHOR: pr.author,
      EVENT_ACTION: options.action ?? "opened",
      HEAD_REPO: pr.headRepo,
      HEAD_BRANCH: pr.headBranch,
    },
  });
  const calls = readFileSync(join(folder, "calls"), "utf8").split("\n").filter(Boolean);
  return {
    status: result.status,
    output: result.stdout + result.stderr,
    calls,
    requests: calls.filter((call) => call === "issues").length,
  };
}

test.each(["ready-for-agent", "ready-for-human"])("passes if the issue is %s", (label) => {
  const { status, output } = runCheck({ issues: [{ ...approved, labels: ["bug", label] }] });

  expect(output).toContain("Passed: every issue this PR closes is open and approved.");
  expect(status).toBe(0);
});

test("fails if the PR closes no issue", () => {
  const { status, output } = runCheck({ issues: [] });

  expect(output).toContain("::error::This PR doesn't close an issue in this repo.");
  expect(status).toBe(1);
});

test("fails if the only approved issue is in another repo", () => {
  const { status, output } = runCheck({ issues: [{ ...approved, repo: "owner/other" }] });

  expect(output).toContain("::error::This PR doesn't close an issue in this repo.");
  expect(status).toBe(1);
});

test("fails if one of the issues isn't approved, and names it", () => {
  const issues = [approved, { ...approved, number: 2, labels: ["needs-triage"] }];
  const { status, output } = runCheck({ issues });

  expect(output).toContain("::error::This PR closes issues that aren't approved: #2.");
  expect(status).toBe(1);
});

test("fails if one of the issues is already closed, and names it", () => {
  const issues = [approved, { ...approved, number: 2, state: "CLOSED" as const }];
  const { status, output } = runCheck({ issues });

  expect(output).toContain("::error::This PR closes issues that are already closed: #2.");
  expect(status).toBe(1);
});

test("passes without an issue if the PR is labelled no-issue-needed", () => {
  const { status, output } = runCheck({ issues: [], labels: ["no-issue-needed"] });

  expect(output).toContain("Passed: this PR is labelled no-issue-needed.");
  expect(status).toBe(0);
});

test("passes if the PR is already merged, which closed its issue", () => {
  const { status, output } = runCheck({
    merged: true,
    issues: [{ ...approved, state: "CLOSED" }],
  });

  expect(output).toContain("Skipped: this PR is already merged.");
  expect(status).toBe(0);
});

test.each(["renovate[bot]", "dependabot[bot]"])(
  "passes without an issue if %s opened it",
  (author) => {
    const { status, output } = runCheck({ issues: [], author });

    expect(output).toContain(`Passed: ${author} opened this PR`);
    expect(status).toBe(0);
  },
);

test("passes without an issue if it's the release PR", () => {
  const { status, output } = runCheck({ issues: [], headBranch: "changeset-release/main" });

  expect(output).toContain("Passed: this is the release PR");
  expect(status).toBe(0);
});

test("fails if a fork uses the release PR's branch name", () => {
  const { status, output } = runCheck({
    issues: [],
    headBranch: "changeset-release/main",
    headRepo: "stranger/example",
  });

  expect(output).toContain("::error::This PR doesn't close an issue in this repo.");
  expect(status).toBe(1);
});

test("asks again if GitHub hasn't linked the issue yet", () => {
  const { status, requests } = runCheck({}, { answers: [{ issues: [] }, {}] });

  expect(status).toBe(0);
  expect(requests).toBe(2);
});

test("asks again after an error", () => {
  const { status, requests } = runCheck({}, { answers: ["error", {}] });

  expect(status).toBe(0);
  expect(requests).toBe(2);
});

test("fails after three errors, and says that no label is missing", () => {
  const { status, output, requests } = runCheck({}, { answers: ["error"] });

  expect(output).toContain("::error::Couldn't check this PR");
  expect(status).toBe(1);
  expect(requests).toBe(3);
});

test("still sees no-issue-needed if the request for the labels fails, without waiting", () => {
  const { status, calls } = runCheck(
    { issues: [], labels: ["no-issue-needed"] },
    { labelsFail: true },
  );

  expect(status).toBe(0);
  expect(calls).toEqual(["labels", "issues"]);
});

test("passes a PR labelled no-issue-needed even if GitHub can't return its issues", () => {
  const { status, output } = runCheck({ labels: ["no-issue-needed"] }, { answers: ["error"] });

  expect(output).toContain("Passed: this PR is labelled no-issue-needed.");
  expect(status).toBe(0);
});

test("waits after an edit, because GitHub may still return the old issues", () => {
  const { status, calls } = runCheck({}, { action: "edited" });

  expect(status).toBe(0);
  expect(calls).toEqual(["labels", "wait", "issues"]);
});

test("says that the issue is missing, even if the last request fails", () => {
  const { status, output } = runCheck({}, { answers: [{ issues: [] }, { issues: [] }, "error"] });

  expect(output).toContain("::error::This PR doesn't close an issue in this repo.");
  expect(status).toBe(1);
});
