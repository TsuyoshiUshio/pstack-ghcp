#!/usr/bin/env node
// GitHub PR watcher for the Babysit and Shipping playbooks. Plain Node, no
// dependencies. It reads facts with `gh`, classifies them with the pure policy
// below, and prints one JSON verdict per line.
//
//   node watch-pr-policy.mjs <pr> [--repo owner/repo] [--status-only]
//     [--stack-prs 1,2,3] [--until-merged] [--allow-draft]
//     [--interval 60] [--timeout 3600]
//
// --timeout 0 watches with no deadline.
// Exit codes: 0 ready, status, or complete; 2 conflicts; 3 review threads;
// 4 failing CI; 5 timeout; 6 merge gate; 7 status query failed.
import { execFileSync } from "node:child_process";
import { realpathSync } from "node:fs";
import process from "node:process";
import { fileURLToPath } from "node:url";

export const EXIT = Object.freeze({
  ready: 0, "merge-conflicts": 2, "review-threads": 3, "failing-checks": 4, timeout: 5, "merge-gate": 6, "status-query": 7,
});
export const NO_CHECKS_CONFIRM_SECONDS = 60;
const AUTOMATION_TOKENS = ["bugbot", "security review", "pr review automation", "review automation"];
const FACT_FIELDS = ["state", "mergedAt", "isDraft", "mergeable", "mergeStateStatus", "reviewDecision",
  "headRefOid", "headRefName", "baseRefName", "baseRefOid"];
// A gate that clears by itself while checks run, so a wait reason reports first.
const DEFERRED_WHILE_WAITING = new Set(["draft-pr", "review-required", "merge-blocked"]);
// Only these conclusions pass; every other completed check fails closed.
const PASSING_RUN = new Set(["SUCCESS", "NEUTRAL", "SKIPPED"]);

export class QueryError extends Error {
  constructor(kind, detail, retryable = false) {
    super(detail);
    this.kind = kind;
    this.retryable = retryable;
  }
}

export const hasMergeConflict = (facts) =>
  facts.mergeable === "CONFLICTING" || ["DIRTY", "CONFLICTING"].includes(facts.mergeStateStatus);

// mergeable and mergeStateStatus settle from UNKNOWN on their own; that is not a change.
export function changedFacts(before, after) {
  return FACT_FIELDS.filter((field) => {
    if (["mergeable", "mergeStateStatus"].includes(field) && before[field] === "UNKNOWN") return false;
    return before[field] !== after[field];
  });
}

// The Code Review Gate waits on an owner's approval, a merge gate for the human,
// so while it is pending or needs action it counts as neither pending nor failed CI.
export function checkKind(node) {
  const gateOr = (kind) => ((node.name ?? node.context) === "Code Review Gate" ? "gate" : kind);
  if (node.__typename === "StatusContext") {
    if (["PENDING", "EXPECTED"].includes(node.state)) return gateOr("pending");
    return node.state === "SUCCESS" ? "passed" : "failed";
  }
  if (node.status !== "COMPLETED") return gateOr("pending");
  if (node.conclusion === "ACTION_REQUIRED") return gateOr("failed");
  return PASSING_RUN.has(node.conclusion) ? "passed" : "failed";
}

// Remembers when each PR head first read with no checks. Only a head that stays
// unreported for NO_CHECKS_CONFIRM_SECONDS counts as having no CI.
export function noChecksConfirmer(now = () => Date.now() / 1000) {
  const firstSeen = new Map();
  return (number, headRefOid) => {
    const head = `${number}@${headRefOid}`;
    if (!firstSeen.has(head)) firstSeen.set(head, now());
    return now() - firstSeen.get(head) >= NO_CHECKS_CONFIRM_SECONDS;
  };
}

// `rollup` is the head commit's statusCheckRollup: { state, checks: [{ name, kind }] } or null.
// A PR whose earlier commits reported CI has CI, so an unreported head never counts as none.
export function ciState({ number, facts, rollup, confirmNoChecks, hadPreviousCi = false }) {
  if (rollup === null || rollup.checks.length === 0)
    return { kind: !hadPreviousCi && confirmNoChecks(number, facts.headRefOid) ? "ci-none" : "ci-unreported" };
  const named = (kind) => rollup.checks.filter((check) => check.kind === kind).map((check) => check.name);
  const failed = named("failed");
  if (failed.length) return { kind: "ci-failing", failed };
  const pending = named("pending");
  if (pending.length) return { kind: "ci-pending", pending };
  if (facts.mergeStateStatus === "BLOCKED" && ["ERROR", "FAILURE"].includes(rollup.state) && !named("gate").length)
    return { kind: "ci-failing", failed: [], githubRejected: true };
  return { kind: "ci-clean" };
}

function gateReason(row, allowDraft) {
  if (row.kind === "closed") return "closed-without-merge";
  const { facts } = row;
  if (facts.isDraft && !allowDraft) return "draft-pr";
  if (facts.reviewDecision === "CHANGES_REQUESTED") return "changes-requested";
  if (facts.mergeStateStatus === "BEHIND") return "behind-base";
  if (facts.reviewDecision === "REVIEW_REQUIRED") return "review-required";
  if (facts.mergeStateStatus === "BLOCKED") return "merge-blocked";
  return null;
}

function waitReason(row) {
  if (row.ci.kind === "ci-pending") return { kind: "pending-checks", pending: row.ci.pending };
  if (row.ci.kind === "ci-unreported") return { kind: "checks-unreported" };
  if (row.facts.mergeable === "UNKNOWN" || row.facts.mergeStateStatus === "UNKNOWN") return { kind: "mergeability-unknown" };
  return null;
}

const TIERS = [
  (row) => (hasMergeConflict(row.facts) ? { kind: "merge-conflicts" } : null),
  (row) => (row.threads > 0 ? { kind: "review-threads", unresolved: row.threads } : null),
  (row) => (row.ci.kind === "ci-failing" ? { ...row.ci, kind: "failing-checks" } : null),
];

const landingRevision = (row) => ({
  repo: row.repo, pr: row.number, headOid: row.facts.headRefOid, baseBranch: row.facts.baseRefName, baseOid: row.facts.baseRefOid,
});

// One decision across the rows, bottom to top. Each blocker tier is checked across
// every row before the next tier, so the lowest-tier blocker anywhere wins. A stack
// is ready only when every PR is; under --until-merged only the lowest PR must be,
// because each PR above it changes once the one below lands.
export function decide(rows, { allowDraft = false, untilMerged = false } = {}) {
  const open = rows.filter((row) => row.kind !== "merged");
  if (open.length === 0) return { verdict: "COMPLETE" };
  for (const tier of TIERS) {
    for (const row of open) {
      if (row.kind !== "open") continue;
      const blocker = tier(row);
      if (blocker) return { verdict: "BLOCKER", pr: row.number, blocker };
    }
  }
  for (const row of open) {
    const gate = gateReason(row, allowDraft);
    if (!gate) continue;
    if (row.kind === "open" && DEFERRED_WHILE_WAITING.has(gate) && waitReason(row)) continue;
    return { verdict: "BLOCKER", pr: row.number, blocker: { kind: "merge-gate", reason: gate } };
  }
  const frontier = open[0];
  for (const row of untilMerged ? [frontier] : open) {
    const wait = waitReason(row);
    if (wait) return { verdict: "WAITING", pr: row.number, reason: wait };
    if (row.facts.mergeable !== "MERGEABLE")
      return { verdict: "WAITING", pr: row.number, reason: { kind: "mergeability-unknown" } };
  }
  return {
    verdict: "READY", pr: frontier.number, landingRevision: landingRevision(frontier),
    reviewAutomationRunning: frontier.reviewAutomationRunning, unmerged: open.length,
  };
}

export const exitCode = (decision) =>
  decision.verdict === "BLOCKER" ? EXIT[decision.blocker.kind] : decision.verdict === "TIMEOUT" ? EXIT.timeout : 0;

export const queryBackoffSeconds = (interval, failures) =>
  Math.min(Math.max(interval, 60) * 2 ** (failures - 1), 300);

const QUERY = `query($owner:String!,$repo:String!,$pr:Int!){repository(owner:$owner,name:$repo){pullRequest(number:$pr){
state mergedAt isDraft mergeable mergeStateStatus reviewDecision headRefOid headRefName baseRefName baseRef{target{oid}}
history:commits(last:50){nodes{commit{oid statusCheckRollup{state}}}}
reviewThreads(first:100){pageInfo{hasNextPage endCursor} nodes{isResolved}}
commits(last:1){nodes{commit{oid statusCheckRollup{state contexts(first:100){pageInfo{hasNextPage} nodes{__typename
... on CheckRun{name status conclusion} ... on StatusContext{context state}}}}
checkSuites(first:100){pageInfo{hasNextPage} nodes{status conclusion app{slug name} checkRuns(first:1){totalCount}}}}}}}}}`;

const THREADS_QUERY = `query($owner:String!,$repo:String!,$pr:Int!,$after:String!){repository(owner:$owner,name:$repo){
pullRequest(number:$pr){reviewThreads(first:100,after:$after){pageInfo{hasNextPage endCursor} nodes{isResolved}}}}}`;

// A check suite can hold no check runs yet, so the rollup never shows it: an
// Actions workflow that waits for maintainer approval, or an app still queued.
// A suite with runs already shows in the rollup. Other apps queue a suite on every
// push and may never run it, so their run-less queued suites do not count.
export function suiteChecks(suites, reported) {
  return suites.flatMap(({ status, conclusion, app, checkRuns }) => {
    const zeroRuns = checkRuns.totalCount === 0;
    if (reported && !zeroRuns) return [];
    const actions = app?.slug === "github-actions";
    const name = `${app?.name ?? "unknown app"} check suite`;
    if (status !== "COMPLETED") {
      if (!actions && (reported || (zeroRuns && app?.slug && status === "QUEUED"))) return [];
      return [{ name, kind: "pending" }];
    }
    if (PASSING_RUN.has(conclusion)) return [];
    if (reported && conclusion !== "ACTION_REQUIRED") return [];
    return [{ name, kind: "failed" }];
  });
}

// baseRefOid is the base branch's live tip; GitHub's own baseRefOid field can lag it.
function graphql(gh, repo, number, query, extra = []) {
  const [owner, name] = repo.split("/");
  let response;
  try {
    response = JSON.parse(gh(["api", "graphql", "-f", `query=${query}`, "-f", `owner=${owner}`, "-f", `repo=${name}`, "-F", `pr=${number}`, ...extra]));
  } catch (error) {
    throw new QueryError("status-query", `gh could not read ${repo}#${number}: ${String(error.stderr ?? error.message).trim()}`, true);
  }
  const pr = response?.data?.repository?.pullRequest;
  if (!pr || response.errors) throw new QueryError("status-query", `GitHub returned no PR ${repo}#${number}`);
  return pr;
}

function unresolvedThreads(gh, repo, number, page) {
  let unresolved = 0;
  for (let pages = 1; ; pages++) {
    unresolved += page.nodes.filter((thread) => !thread.isResolved).length;
    if (!page.pageInfo.hasNextPage) return unresolved;
    if (pages >= 50) throw new QueryError("status-query", `#${number} has more than 5000 review threads`);
    page = graphql(gh, repo, number, THREADS_QUERY, ["-f", `after=${page.pageInfo.endCursor}`]).reviewThreads;
  }
}

function readPr(gh, repo, number) {
  const pr = graphql(gh, repo, number, QUERY);
  const baseRefOid = pr.baseRef?.target?.oid ?? null;
  if (pr.state === "OPEN" && !baseRefOid) throw new QueryError("status-query", `#${number} base ${pr.baseRefName} has no readable tip`);
  return { ...pr, baseRefOid };
}

const factsOf = (pr) => Object.fromEntries(FACT_FIELDS.map((field) => [field, pr[field]]));

// Reads one PR, then reads it again; any fact that moved between the reads makes
// the snapshot unusable, so no verdict mixes two revisions.
export function readSnapshot({ gh, repo, number, confirmNoChecks }) {
  const pr = readPr(gh, repo, number);
  const facts = factsOf(pr);
  const base = { repo, number, facts };
  if (facts.state === "MERGED" || facts.mergedAt) return { ...base, kind: "merged" };
  if (facts.state === "CLOSED") return { ...base, kind: "closed" };
  const commit = pr.commits.nodes[0]?.commit;
  if (commit && commit.oid !== facts.headRefOid)
    throw new QueryError("snapshot-changed", `#${number} checks are for ${commit.oid}, not head ${facts.headRefOid}`, true);
  const raw = commit?.statusCheckRollup ?? null;
  if (raw?.contexts.pageInfo.hasNextPage) throw new QueryError("status-query", `#${number} has more than 100 checks`);
  if (commit?.checkSuites.pageInfo.hasNextPage) throw new QueryError("status-query", `#${number} has more than 100 check suites`);
  const threads = unresolvedThreads(gh, repo, number, pr.reviewThreads);
  const reported = (raw?.contexts.nodes ?? []).map((node) => ({ name: node.name ?? node.context, kind: checkKind(node) }));
  const checks = [...reported, ...suiteChecks(commit?.checkSuites.nodes ?? [], reported.length > 0)];
  const rollup = raw || checks.length ? { state: raw?.state ?? null, checks } : null;
  const hadPreviousCi = pr.history.nodes.some(({ commit: c }) => c.oid !== facts.headRefOid && c.statusCheckRollup);
  const ci = ciState({ number, facts, rollup, confirmNoChecks, hadPreviousCi });
  const changed = changedFacts(facts, factsOf(readPr(gh, repo, number)));
  if (changed.length) throw new QueryError("snapshot-changed", `#${number} changed while it was read: ${changed.join(", ")}`, true);
  return {
    ...base, kind: "open", ci,
    threads,
    reviewAutomationRunning: (rollup?.checks ?? []).some((check) =>
      check.kind === "pending" && AUTOMATION_TOKENS.some((token) => check.name.toLowerCase().includes(token))),
  };
}

export function parseArgs(argv) {
  const options = { interval: 60, timeout: 3600, statusOnly: false, untilMerged: false, allowDraft: false, prs: [] };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const value = () => {
      if (i + 1 >= argv.length) throw new Error(`${arg} needs a value`);
      return argv[++i];
    };
    if (arg === "--repo") options.repo = value();
    else if (arg === "--status-only") options.statusOnly = true;
    else if (arg === "--until-merged") options.untilMerged = true;
    else if (arg === "--allow-draft") options.allowDraft = true;
    else if (arg === "--stack-prs") options.prs = value().split(",").map(Number);
    else if (arg === "--interval") options.interval = Number(value());
    else if (arg === "--timeout") options.timeout = Number(value());
    else if (/^\d+$/.test(arg) && options.prs.length === 0) options.prs = [Number(arg)];
    else throw new Error(`unknown argument ${arg}`);
  }
  if (!(options.interval > 0 && options.interval <= 2147483.647)) throw new Error("--interval must be above 0 and at most 2147483.647");
  if (!(Number.isFinite(options.timeout) && options.timeout >= 0)) throw new Error("--timeout must be 0 or more");
  if (options.prs.length === 0 || options.prs.some((pr) => !Number.isInteger(pr) || pr <= 0))
    throw new Error("usage: watch-pr-policy.mjs <pr> | --stack-prs 1,2,3 [--repo owner/repo] [--status-only] [--until-merged]");
  return options;
}

// READY ends the watch unless it waits for the run to land; WAITING never does.
export const isTerminal = (decision, { statusOnly, untilMerged }) =>
  statusOnly || decision.verdict === "COMPLETE" || decision.verdict === "BLOCKER" || (decision.verdict === "READY" && !untilMerged);

// `gh(args, seconds)` runs one gh command; `seconds` is the time left before the deadline.
export async function watch({ gh, options, now = () => Date.now() / 1000, sleep, emit }) {
  const confirmNoChecks = noChecksConfirmer(now);
  const deadline = options.timeout > 0 && !options.statusOnly ? now() + options.timeout : Infinity;
  const bounded = (args) => gh(args, deadline - now());
  let sequence = 0, failures = 0, lastShown = null;
  const stamp = () => ({ schemaVersion: 1, sequence: ++sequence, observedAt: new Date(now() * 1000).toISOString() });
  const timeout = () => {
    emit({ ...stamp(), mode: "watch", verdict: "TIMEOUT" });
    return EXIT.timeout;
  };
  let repo = options.repo;
  try {
    repo ??= bounded(["repo", "view", "--json", "nameWithOwner", "--jq", ".nameWithOwner"]).trim();
  } catch (error) {
    if (now() >= deadline) return timeout();
    throw error;
  }
  for (;;) {
    if (now() >= deadline) return timeout();
    let decision;
    try {
      const rows = options.prs.map((number) => readSnapshot({ gh: bounded, repo, number, confirmNoChecks }));
      decision = decide(rows, options);
      failures = 0;
    } catch (error) {
      if (!(error instanceof QueryError)) throw error;
      failures++;
      if (!error.retryable || options.statusOnly || failures >= 5) {
        decision = { verdict: "BLOCKER", blocker: { kind: "status-query", detail: error.message } };
      }
    }
    // An observation that finished after the deadline is not reported.
    if (now() >= deadline) return timeout();
    if (decision) {
      const terminal = isTerminal(decision, options);
      // A verdict that does not end the watch prints only when it changes.
      const shown = terminal ? null : JSON.stringify(decision);
      if (!shown || shown !== lastShown)
        emit({ ...stamp(), mode: options.statusOnly ? "status" : "watch", ...decision });
      lastShown = shown;
      if (terminal) return exitCode(decision);
    }
    const seconds = failures ? queryBackoffSeconds(options.interval, failures) : options.interval;
    await sleep(Math.min(seconds, deadline - now()));
  }
}

function invokedDirectly() {
  if (!process.argv[1]) return false;
  try {
    return fileURLToPath(import.meta.url) === realpathSync(process.argv[1]);
  } catch {
    return false;
  }
}

if (invokedDirectly()) {
  const gh = (args, seconds = Infinity) => execFileSync("gh", args, {
    encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024,
    timeout: Number.isFinite(seconds) ? Math.max(1, Math.ceil(seconds * 1000)) : undefined,
  });
  try {
    const options = parseArgs(process.argv.slice(2));
    process.exitCode = await watch({
      gh, options,
      sleep: (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000)),
      emit: (verdict) => console.log(JSON.stringify(verdict)),
    });
  } catch (error) {
    console.error(error.message);
    process.exitCode = EXIT["status-query"];
  }
}
