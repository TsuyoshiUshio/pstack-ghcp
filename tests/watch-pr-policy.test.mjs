import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  changedFacts, decide, EXIT, exitCode, noChecksConfirmer, parseArgs, queryBackoffSeconds, QueryError, readSnapshot, watch,
} from "../plugins/pstack-ghcp/skills/poteto-mode/scripts/watch-pr-policy.mjs";

const cli = fileURLToPath(new URL("../plugins/pstack-ghcp/skills/poteto-mode/scripts/watch-pr-policy.mjs", import.meta.url));
const HEAD = "a".repeat(40);
const BASE = "b".repeat(40);

const pr = (overrides = {}) => ({
  state: "OPEN", mergedAt: null, isDraft: false, mergeable: "MERGEABLE", mergeStateStatus: "CLEAN", reviewDecision: "APPROVED",
  headRefOid: HEAD, headRefName: "feature", baseRefName: "main", baseRefOid: BASE,
  reviewThreads: { pageInfo: { hasNextPage: false }, nodes: [] },
  checks: [{ __typename: "CheckRun", name: "build", status: "COMPLETED", conclusion: "SUCCESS" }],
  rollupState: "SUCCESS",
  ...overrides,
});

// Serves one GraphQL response per call, so each test scripts every read the watcher makes.
function fakeGh(...reads) {
  const calls = [];
  const gh = (args) => {
    calls.push(args);
    const read = reads[Math.min(calls.length - 1, reads.length - 1)];
    if (read instanceof Error) throw read;
    const { checks, rollupState, commitOid, baseRefOid, history = [], suites = [], ...fields } = read;
    const statusCheckRollup = checks === null ? null
      : { state: rollupState, contexts: { pageInfo: { hasNextPage: false }, nodes: checks } };
    return JSON.stringify({ data: { repository: { pullRequest: {
      ...fields, baseRef: baseRefOid ? { target: { oid: baseRefOid } } : null,
      history: { nodes: history.map(([oid, state]) => ({ commit: { oid, statusCheckRollup: state && { state } } })) },
      commits: { nodes: [{ commit: {
        oid: commitOid ?? fields.headRefOid, statusCheckRollup, checkSuites: { pageInfo: { hasNextPage: false }, nodes: suites },
      } }] },
    } } } });
  };
  gh.calls = calls;
  return gh;
}

const never = () => false;
const snapshot = (gh, number = 1, confirmNoChecks = never) => readSnapshot({ gh, repo: "o/r", number, confirmNoChecks });

test("a clean, approved, mergeable PR is ready with its landing revision", () => {
  const decision = decide([snapshot(fakeGh(pr()))]);
  assert.equal(decision.verdict, "READY");
  assert.deepEqual(decision.landingRevision, { repo: "o/r", pr: 1, headOid: HEAD, baseBranch: "main", baseOid: BASE });
  assert.equal(exitCode(decision), EXIT.ready);
});

test("missing checks wait as unreported until the same head stays unreported for a minute", () => {
  let clock = 1000;
  const confirm = noChecksConfirmer(() => clock);
  const gh = fakeGh(pr({ checks: null }));
  assert.deepEqual(decide([snapshot(gh, 1, confirm)]).reason, { kind: "checks-unreported" });
  clock += 59;
  assert.equal(decide([snapshot(gh, 1, confirm)]).verdict, "WAITING");
  clock += 1;
  assert.equal(decide([snapshot(gh, 1, confirm)]).verdict, "READY");
  // A new head starts its own minute.
  const moved = fakeGh(pr({ checks: null, headRefOid: "c".repeat(40) }));
  assert.equal(decide([snapshot(moved, 1, confirm)]).verdict, "WAITING");
});

test("checks reported for an older commit are stale and the read retries", () => {
  assert.throws(() => snapshot(fakeGh(pr({ commitOid: "d".repeat(40) }))),
    (error) => error instanceof QueryError && error.kind === "snapshot-changed" && error.retryable);
});

test("a pending check waits, and a pending review gate is deferred behind it", () => {
  const gh = fakeGh(pr({
    reviewDecision: "REVIEW_REQUIRED", mergeStateStatus: "BLOCKED",
    checks: [{ __typename: "CheckRun", name: "Bugbot", status: "IN_PROGRESS", conclusion: null }],
  }));
  const row = snapshot(gh);
  assert.equal(row.reviewAutomationRunning, true);
  assert.deepEqual(decide([row]), { verdict: "WAITING", pr: 1, reason: { kind: "pending-checks", pending: ["Bugbot"] } });
});

test("a required review with settled checks is a merge-gate blocker", () => {
  const decision = decide([snapshot(fakeGh(pr({ reviewDecision: "REVIEW_REQUIRED", mergeStateStatus: "BLOCKED" })))]);
  assert.deepEqual(decision.blocker, { kind: "merge-gate", reason: "review-required" });
  assert.equal(exitCode(decision), EXIT["merge-gate"]);
});

test("blockers report in order: conflicts, then threads, then CI", () => {
  const failing = [{ __typename: "StatusContext", context: "ci/legacy", state: "FAILURE" }];
  const thread = { pageInfo: { hasNextPage: false }, nodes: [{ isResolved: false }, { isResolved: true }] };
  const all = pr({ mergeable: "CONFLICTING", reviewThreads: thread, checks: failing });
  assert.equal(decide([snapshot(fakeGh(all))]).blocker.kind, "merge-conflicts");
  assert.deepEqual(decide([snapshot(fakeGh({ ...all, mergeable: "MERGEABLE" }))]).blocker, { kind: "review-threads", unresolved: 1 });
  const ci = decide([snapshot(fakeGh(pr({ checks: failing })))]);
  assert.deepEqual(ci.blocker, { kind: "failing-checks", failed: ["ci/legacy"] });
  assert.equal(exitCode(ci), EXIT["failing-checks"]);
});

test("a stack reports the lowest-tier blocker anywhere before a gate lower in the stack", () => {
  const bottom = snapshot(fakeGh(pr({ isDraft: true })), 1);
  const top = snapshot(fakeGh(pr({ mergeStateStatus: "DIRTY" })), 2);
  assert.deepEqual(decide([bottom, top]), { verdict: "BLOCKER", pr: 2, blocker: { kind: "merge-conflicts" } });
});

test("a stack is complete only when every PR merged", () => {
  const merged = snapshot(fakeGh(pr({ state: "MERGED", mergedAt: "2026-01-01T00:00:00Z" })), 1);
  assert.equal(decide([merged, snapshot(fakeGh(pr()), 2)]).pr, 2);
  assert.deepEqual(decide([merged]), { verdict: "COMPLETE" });
});

test("a head or base that moves between the two reads discards the snapshot", () => {
  for (const moved of [{ headRefOid: "e".repeat(40) }, { baseRefOid: "f".repeat(40) }, { baseRefName: "release" }]) {
    assert.throws(() => snapshot(fakeGh(pr(), pr(moved))),
      (error) => error.kind === "snapshot-changed" && error.retryable);
  }
});

test("a completed check passes only on success, neutral, or skipped", () => {
  for (const conclusion of ["CANCELLED", "STALE", "STARTUP_FAILURE", "TIMED_OUT"]) {
    const row = snapshot(fakeGh(pr({ checks: [{ __typename: "CheckRun", name: "build", status: "COMPLETED", conclusion }] })));
    assert.equal(decide([row]).blocker?.kind, "failing-checks", conclusion);
  }
  const skipped = snapshot(fakeGh(pr({ checks: [{ __typename: "CheckRun", name: "lint", status: "COMPLETED", conclusion: "SKIPPED" }] })));
  assert.equal(decide([skipped]).verdict, "READY");
});

test("an unreported head never counts as having no CI when an earlier commit passed CI", () => {
  const always = () => true;
  const fresh = pr({ checks: null });
  assert.equal(snapshot(fakeGh(fresh), 1, always).ci.kind, "ci-none");
  for (const state of ["SUCCESS", "FAILURE", "PENDING"]) {
    const pushed = pr({ checks: null, history: [["0".repeat(40), state], [HEAD, null]] });
    assert.equal(decide([snapshot(fakeGh(pushed), 1, always)]).verdict, "WAITING", state);
  }
});

const suite = (slug, status, conclusion = null, runs = 0) => ({ status, conclusion, app: { slug, name: slug }, checkRuns: { totalCount: runs } });

test("a check suite with no runs yet is CI the rollup does not show", () => {
  const always = () => true;
  const approval = pr({ suites: [suite("github-actions", "COMPLETED", "ACTION_REQUIRED")] });
  assert.equal(decide([snapshot(fakeGh(approval))]).blocker?.kind, "failing-checks");
  const queuedActions = pr({ checks: null, suites: [suite("github-actions", "QUEUED")] });
  assert.equal(decide([snapshot(fakeGh(queuedActions), 1, always)]).reason?.kind, "pending-checks");
  const idleApp = pr({ checks: null, suites: [suite("some-bot", "QUEUED")] });
  assert.equal(snapshot(fakeGh(idleApp), 1, always).ci.kind, "ci-none");
  const ranSuite = pr({ suites: [suite("github-actions", "COMPLETED", "FAILURE", 3)] });
  assert.equal(decide([snapshot(fakeGh(ranSuite))]).verdict, "READY");
});

test("a stack is ready only when every PR is, but --until-merged waits only on the lowest", () => {
  const pendingTop = pr({ checks: [{ __typename: "CheckRun", name: "build", status: "IN_PROGRESS", conclusion: null }] });
  const rows = [snapshot(fakeGh(pr()), 1), snapshot(fakeGh(pendingTop), 2)];
  assert.deepEqual([decide(rows).verdict, decide(rows).pr], ["WAITING", 2]);
  assert.deepEqual([decide(rows, { untilMerged: true }).verdict, decide(rows, { untilMerged: true }).pr], ["READY", 1]);
});

test("repository discovery runs inside the deadline", async () => {
  const budgets = [];
  const reads = fakeGh(pr());
  let clock = 0;
  await watch({
    gh: (args, seconds) => { budgets.push([args[0], seconds]); clock += 1; return args[0] === "repo" ? "o/r\n" : reads(args); },
    options: { prs: [1], interval: 60, timeout: 100 }, now: () => clock, sleep: async () => {}, emit: () => {},
  });
  assert.deepEqual(budgets[0], ["repo", 100]);
  assert.ok(reads.calls[0].includes("owner=o") && reads.calls[0].includes("repo=r"));
});

test("a Code Review Gate waiting on an owner is a merge gate, not failing or pending CI", () => {
  for (const gate of [
    { __typename: "CheckRun", name: "Code Review Gate", status: "COMPLETED", conclusion: "ACTION_REQUIRED" },
    { __typename: "StatusContext", context: "Code Review Gate", state: "PENDING" },
  ]) {
    const blocked = pr({ mergeStateStatus: "BLOCKED", rollupState: "FAILURE", checks: [pr().checks[0], gate] });
    assert.deepEqual(decide([snapshot(fakeGh(blocked))]).blocker, { kind: "merge-gate", reason: "merge-blocked" });
  }
});

test("review threads past the first page are counted, and resolved ones are not", () => {
  const resolved = Array.from({ length: 100 }, () => ({ isResolved: true }));
  const first = pr({ reviewThreads: { pageInfo: { hasNextPage: true, endCursor: "c1" }, nodes: resolved } });
  const gh = fakeGh(first, pr({ reviewThreads: { pageInfo: { hasNextPage: false }, nodes: [{ isResolved: false }] } }), pr());
  assert.deepEqual(decide([snapshot(gh)]).blocker, { kind: "review-threads", unresolved: 1 });
  assert.ok(gh.calls[1].includes("after=c1"));
});

test("repository discovery that outlives the deadline reports a timeout", async () => {
  let clock = 0;
  const verdicts = [];
  const code = await watch({
    gh: () => { clock += 20; throw new Error("ETIMEDOUT"); },
    options: { prs: [1], interval: 60, timeout: 10 }, now: () => clock, sleep: async () => {}, emit: (v) => verdicts.push(v),
  });
  assert.equal(code, EXIT.timeout);
  assert.deepEqual(verdicts.map((v) => v.verdict), ["TIMEOUT"]);
});

test("an open PR whose base tip cannot be read is a status-query failure", () => {
  assert.throws(() => snapshot(fakeGh(pr({ baseRefOid: null }))), (error) => error.kind === "status-query");
});

test("an observation that ends after the deadline reports a timeout, not its verdict", async () => {
  let clock = 0;
  const verdicts = [];
  const slow = (args, seconds) => { clock += 40; return fakeGh(pr())(args, seconds); };
  const code = await watch({
    gh: slow, options: { repo: "o/r", prs: [1], interval: 60, timeout: 10 },
    now: () => clock, sleep: async () => assert.fail("no sleep after the deadline"), emit: (v) => verdicts.push(v),
  });
  assert.equal(code, EXIT.timeout);
  assert.deepEqual(verdicts.map((v) => v.verdict), ["TIMEOUT"]);
});

test("each gh call gets the time left before the deadline", async () => {
  let clock = 0;
  const budgets = [];
  const gh = fakeGh(pr());
  await watch({
    gh: (args, seconds) => { budgets.push(seconds); clock += 1; return gh(args); },
    options: { repo: "o/r", prs: [1], interval: 60, timeout: 100 }, now: () => clock, sleep: async () => {}, emit: () => {},
  });
  assert.deepEqual(budgets, [100, 99]);
});

test("mergeability that settles from UNKNOWN is not a change", () => {
  const before = { ...pr(), mergeable: "UNKNOWN", mergeStateStatus: "UNKNOWN" };
  assert.deepEqual(changedFacts(before, pr()), []);
  assert.deepEqual(changedFacts(pr(), { ...pr(), mergeable: "UNKNOWN" }), ["mergeable"]);
});

test("the watcher reports a wait once, retries a changed snapshot, and ends on ready", async () => {
  const pending = pr({ checks: [{ __typename: "CheckRun", name: "build", status: "QUEUED", conclusion: null }] });
  const gh = fakeGh(pending, pending, pending, pending, pr(), pr({ headRefOid: "9".repeat(40) }), pr(), pr());
  const verdicts = [];
  let clock = 0;
  const code = await watch({
    gh, options: { repo: "o/r", prs: [1], interval: 60, timeout: 3600 },
    now: () => clock, sleep: async (seconds) => { clock += seconds; }, emit: (v) => verdicts.push(v),
  });
  assert.equal(code, 0);
  assert.deepEqual(verdicts.map((v) => v.verdict), ["WAITING", "READY"]);
  assert.deepEqual(verdicts.map((v) => v.sequence), [1, 2]);
});

test("under --until-merged a ready PR prints once and the watch ends when the stack merged", async () => {
  const merged = pr({ state: "MERGED", mergedAt: "2026-01-01T00:00:00Z" });
  const verdicts = [];
  let clock = 0;
  const code = await watch({
    gh: fakeGh(pr(), pr(), pr(), pr(), merged), options: { repo: "o/r", prs: [1], interval: 60, timeout: 3600, untilMerged: true },
    now: () => clock, sleep: async (seconds) => { clock += seconds; }, emit: (v) => verdicts.push(v),
  });
  assert.equal(code, 0);
  assert.deepEqual(verdicts.map((v) => v.verdict), ["READY", "COMPLETE"]);
});

test("status-only reads once and a failed read is a status-query blocker", async () => {
  const verdicts = [];
  const code = await watch({
    gh: fakeGh(Object.assign(new Error("HTTP 502"), { stderr: "HTTP 502" })),
    options: { repo: "o/r", prs: [1], interval: 60, timeout: 3600, statusOnly: true },
    sleep: async () => assert.fail("status-only must not sleep"), emit: (v) => verdicts.push(v),
  });
  assert.equal(code, EXIT["status-query"]);
  assert.equal(verdicts[0].blocker.kind, "status-query");
});

test("the watcher times out while a PR keeps waiting", async () => {
  const pending = pr({ checks: [{ __typename: "CheckRun", name: "build", status: "QUEUED", conclusion: null }] });
  let clock = 0;
  const verdicts = [];
  const code = await watch({
    gh: fakeGh(pending), options: { repo: "o/r", prs: [1], interval: 60, timeout: 300 },
    now: () => clock, sleep: async (seconds) => { clock += seconds; }, emit: (v) => verdicts.push(v),
  });
  assert.equal(code, EXIT.timeout);
  assert.deepEqual(verdicts.map((v) => v.verdict), ["WAITING", "TIMEOUT"]);
});

test("no sleep runs past the deadline, and a zero timeout never expires", async () => {
  const pending = pr({ checks: [{ __typename: "CheckRun", name: "build", status: "QUEUED", conclusion: null }] });
  const slept = [];
  let clock = 0;
  await watch({
    gh: fakeGh(pending), options: { repo: "o/r", prs: [1], interval: 60, timeout: 90 },
    now: () => clock, sleep: async (seconds) => { slept.push(seconds); clock += seconds; }, emit: () => {},
  });
  assert.deepEqual(slept, [60, 30]);
  clock = 0;
  const code = await watch({
    gh: fakeGh(pending, pending, pending, pending, pr()), options: { repo: "o/r", prs: [1], interval: 60, timeout: 0 },
    now: () => clock, sleep: async (seconds) => { clock += seconds; }, emit: () => {},
  });
  assert.equal(code, 0);
});

test("query backoff doubles from the interval and caps at five minutes", () => {
  assert.deepEqual([1, 2, 3, 4].map((failures) => queryBackoffSeconds(30, failures)), [60, 120, 240, 300]);
});

test("arguments name one PR or a stack, and a bad one exits as a status-query failure", () => {
  assert.deepEqual(parseArgs(["12", "--repo", "o/r"]).prs, [12]);
  assert.deepEqual(parseArgs(["--stack-prs", "3,4", "--until-merged"]).prs, [3, 4]);
  assert.throws(() => parseArgs(["--stack-prs", "3,x"]), /usage/);
  assert.throws(() => parseArgs(["1", "--interval", "0"]), /--interval/);
  const run = spawnSync(process.execPath, [cli, "--bogus"], { encoding: "utf8" });
  assert.equal(run.status, EXIT["status-query"]);
  assert.match(run.stderr, /unknown argument --bogus/);
});
