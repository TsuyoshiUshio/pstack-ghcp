// Reports the upstream commits that upstream.json has not reviewed yet, as
// one issue per source with the label upstream-sync. The upstream-port skill
// in .github/skills/ reads the marker on the first line of the issue.
//
//   node tools/upstream-check.mjs            create or update the issues
//   node tools/upstream-check.mjs --dry-run  print the issue bodies only

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const LABEL = "upstream-sync";
export const PLUGIN = "plugins/pstack-ghcp";
const MAX_ROWS = 150;

// Each rule matches a path relative to the upstream source directory. The
// first match wins. A rule with `local` names the counterpart in this repo, a
// rule with `manual` marks a file to port by hand, and any other rule marks the
// file as Cursor-only or replaced here.
export const RULES = [
  { match: /^docs\//, manual: true, note: "this fork writes its root docs/ by hand" },
  { match: /^\.cursor-plugin\//, note: "Cursor marketplace manifest" },
  { match: /^plugin\.json$/, note: "Cursor plugin manifest; ours is .github/plugin/plugin.json" },
  { match: /^automations\//, note: "Cursor automations" },
  { match: /^skills\/setup-pstack\//, note: "model sheet; role agents replace it here" },
  { match: /^skills\/poteto-mode\/worker\.md$/, note: "operator rules live in the writer agents here" },
  {
    match: /^skills\/poteto-mode\/scripts\/(watch-pr\/|bootstrap\.ts$|package\.json$|bun\.lock$)/,
    note: "replaced by poteto-mode/scripts/watch-pr-policy.mjs",
  },
  { match: /^skills\/poteto-mode\/scripts\/worktree-audit\.sh$/, note: "replaced by poteto-mode/scripts/worktree-audit.mjs" },
  {
    match: /^skills\/principle-([^/]+)\/SKILL\.md$/,
    local: ([, name]) =>
      `${PLUGIN}/skills/poteto-mode/principles/${name === "sequence-verifiable-units" ? "sequence-work-into-verifiable-units" : name}.md`,
  },
  { match: /^agents\/([^/]+)\.md$/, local: ([, name]) => `${PLUGIN}/agents/${name}.agent.md` },
  { match: /^(.*)$/, local: ([, rest]) => `${PLUGIN}/${rest}` },
];

// kind is "mapped" when the local counterpart exists, "new" when it does not,
// "manual" when a person decides where it goes, and "cursor-only" otherwise.
export const classify = (path, exists) => {
  for (const rule of RULES) {
    const m = path.match(rule.match);
    if (!m) continue;
    if (!rule.local) return { kind: rule.manual ? "manual" : "cursor-only", local: null, note: rule.note };
    const local = rule.local(m);
    return { kind: exists(local) ? "mapped" : "new", local };
  }
};

const MARKER = /^<!-- upstream-sync source=(\S+) from=([0-9a-f]{40}) to=([0-9a-f]{40}) -->/;
export const marker = ({ name, from, to }) => `<!-- upstream-sync source=${name} from=${from} to=${to} -->`;
export const parseMarker = (body) => {
  const m = (body ?? "").match(MARKER);
  return m && { name: m[1], from: m[2], to: m[3] };
};

const short = (sha) => sha.slice(0, 7);
const cell = (text) => String(text).replaceAll("|", "&#124;");

const table = (rows, header, row) => {
  if (rows.length === 0) return ["None."];
  const shown = rows.slice(0, MAX_ROWS).map(row);
  const more = rows.length > MAX_ROWS ? [``, `And ${rows.length - MAX_ROWS} more.`] : [];
  return [header, `|${header.split("|").slice(1, -1).map(() => "---").join("|")}|`, ...shown, ...more];
};

export const render = ({ source, from, to, commits, files }) => {
  const url = `https://github.com/${source.repo}`;
  const kinds = (kind) => files.filter((f) => f.kind === kind);
  return [
    marker({ name: source.name, from, to }),
    "",
    `Upstream \`${source.repo}/${source.path}\` has ${commits.length} commit${commits.length === 1 ? "" : "s"} since the last review. Range: [\`${short(from)}...${short(to)}\`](${url}/compare/${from}...${to}).`,
    "",
    "Run `/upstream-port` with this issue number in a local Copilot session to port them. The port PR moves `reviewed` in `upstream.json` to the `to` commit and closes this issue.",
    "",
    "## Commits",
    "",
    ...table(commits, "| Commit | Title |", (c) => `| [\`${short(c.sha)}\`](${url}/commit/${c.sha}) | ${cell(c.title)} |`),
    "",
    `## Files with a local counterpart (${kinds("mapped").length})`,
    "",
    ...table(kinds("mapped"), "| Status | Upstream | Local |", (f) => `| ${f.status} | \`${f.upstream}\` | \`${f.local}\` |`),
    "",
    `## New upstream files (${kinds("new").length})`,
    "",
    ...table(kinds("new"), "| Status | Upstream | Would go to |", (f) => `| ${f.status} | \`${f.upstream}\` | \`${f.local}\` |`),
    "",
    `## Port by hand (${kinds("manual").length})`,
    "",
    ...table(kinds("manual"), "| Status | Upstream | Why |", (f) => `| ${f.status} | \`${f.upstream}\` | ${cell(f.note)} |`),
    "",
    `## Likely Cursor-only (${kinds("cursor-only").length})`,
    "",
    ...table(kinds("cursor-only"), "| Status | Upstream | Why |", (f) => `| ${f.status} | \`${f.upstream}\` | ${cell(f.note)} |`),
    "",
  ].join("\n");
};

export const title = ({ source, from, to, commits }) =>
  `Upstream ${source.name}: ${commits.length} new commit${commits.length === 1 ? "" : "s"} (${short(from)}..${short(to)})`;

const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: "utf8", maxBuffer: 64 << 20, ...opts }).trim();

const scan = (source, repoRoot) => {
  const dir = join(process.env.RUNNER_TEMP ?? tmpdir(), `upstream-${source.repo.replace("/", "-")}`);
  if (!existsSync(dir)) run("git", ["clone", "--quiet", "--filter=blob:none", "--no-checkout", `https://github.com/${source.repo}.git`, dir]);
  else run("git", ["-C", dir, "fetch", "--quiet", "origin"]);
  const git = (...args) => run("git", ["-C", dir, ...args]);
  const from = source.reviewed;
  const to = git("rev-parse", "origin/HEAD");
  const lines = (out) => (out ? out.split("\n") : []);
  const commits = lines(git("log", "--reverse", "--format=%H%x09%s", `${from}..${to}`, "--", source.path)).map((line) => {
    const [sha, ...rest] = line.split("\t");
    return { sha, title: rest.join("\t") };
  });
  const prefix = `${source.path}/`;
  const files = lines(git("diff", "--name-status", "--no-renames", from, to, "--", source.path)).map((line) => {
    const [status, path] = line.split("\t");
    const upstream = path.slice(prefix.length);
    return { status, upstream, ...classify(upstream, (p) => existsSync(join(repoRoot, p))) };
  });
  return { source, from, to, commits, files };
};

const gh = (...args) => run("gh", args);

const openIssues = () =>
  JSON.parse(gh("issue", "list", "--label", LABEL, "--state", "open", "--author", "app/github-actions", "--json", "number,body", "--limit", "100"));

const main = () => {
  const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
  const dryRun = process.argv.includes("--dry-run");
  const { sources } = JSON.parse(readFileSync(join(repoRoot, "upstream.json"), "utf8"));
  if (!dryRun) gh("label", "create", LABEL, "--color", "0e8a16", "--description", "Upstream changes to review", "--force");
  for (const source of sources) {
    const result = scan(source, repoRoot);
    if (result.commits.length === 0) {
      console.log(`${source.name}: no new commits since ${short(source.reviewed)}`);
      continue;
    }
    const body = render(result);
    if (dryRun) {
      console.log(`# ${title(result)}\n\n${body}`);
      continue;
    }
    const existing = openIssues().find((issue) => parseMarker(issue.body)?.name === source.name);
    if (existing?.body.trim() === body.trim()) {
      console.log(`${source.name}: #${existing.number} is up to date`);
      continue;
    }
    const args = ["--title", title(result), "--body-file", "-"];
    if (existing) {
      run("gh", ["issue", "edit", String(existing.number), ...args], { input: body });
      console.log(`${source.name}: updated #${existing.number}`);
    } else {
      console.log(run("gh", ["issue", "create", "--label", LABEL, ...args], { input: body }));
    }
  }
};

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
