#!/usr/bin/env node
// Checks the pstack-ghcp plugin layout. Exits 1 and prints each problem on failure.

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { tellsToPassModel } from "./model-directive.mjs";
import { entry } from "./release.mjs";

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const problems = [];
const fail = (message) => problems.push(message);
const at = (...parts) => join(repo, ...parts);
const read = (path) => readFileSync(path, "utf8");
const show = (path) => relative(repo, path).replaceAll("\\", "/");

function json(path) {
  try {
    return JSON.parse(read(path));
  } catch (error) {
    fail(`${show(path)}: ${error.message}`);
    return {};
  }
}

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === "node_modules" || entry.name === ".git") return [];
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}

function frontmatter(path) {
  const match = read(path).match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return null;
  return Object.fromEntries(
    match[1].split(/\r?\n/).flatMap((line) => {
      const field = line.match(/^([\w-]+):\s*(.*)$/);
      return field ? [[field[1], field[2].replace(/^(["'])(.*)\1$/, "$2").trim()]] : [];
    }),
  );
}

function linkTargets(text) {
  const prose = text.replace(/^(```|~~~)[\s\S]*?^\1/gm, "").replace(/`[^`\n]*`/g, "");
  const inline = [...prose.matchAll(/\]\(\s*<?([^)\s>]+)>?(?:\s+["'][^"']*["'])?\s*\)/g)].map((m) => m[1]);
  const reference = [...prose.matchAll(/^\s{0,3}\[(?!\^)[^\]\n]+\]:\s*<?(\S+?)>?(?:\s|$)/gm)].map((m) => m[1]);
  return [...inline, ...reference];
}

const VERSION = read(at("VERSION")).trim();
if (!entry(read(at("CHANGES.md")), VERSION)) fail(`CHANGES.md has no "## ${VERSION} - <title>" entry for VERSION`);
const marketplace = json(at(".github/plugin/marketplace.json"));
const rootPackage = json(at("package.json"));
if (rootPackage.version !== VERSION) fail(`package.json version ${rootPackage.version} is not VERSION ${VERSION}`);

const entries = Array.isArray(marketplace.plugins) ? marketplace.plugins : [];
if (!marketplace.name) fail(".github/plugin/marketplace.json: name is missing");
if (entries.length === 0) fail(".github/plugin/marketplace.json: plugins is empty");

for (const entry of entries) {
  const label = `marketplace entry ${entry.name}`;
  const root = resolve(repo, entry.source ?? "");
  if (!entry.source?.startsWith("./") || !existsSync(root)) {
    fail(`${label}: source ${entry.source} is not a directory in this repository`);
    continue;
  }
  const manifestPath = join(root, ".github/plugin/plugin.json");
  if (!existsSync(manifestPath)) {
    fail(`${label}: ${show(manifestPath)} is missing`);
    continue;
  }
  const manifest = json(manifestPath);
  if (manifest.name !== entry.name) fail(`${label}: plugin.json name is ${manifest.name}`);
  for (const [what, version] of [["marketplace", entry.version], ["plugin.json", manifest.version]]) {
    if (version !== VERSION) fail(`${label}: ${what} version ${version} is not VERSION ${VERSION}`);
  }
  if (manifest.hooks && !existsSync(join(root, manifest.hooks))) fail(`${label}: hooks file ${manifest.hooks} is missing`);

  const skills = join(root, "skills");
  for (const name of readdirSync(skills)) {
    if (!statSync(join(skills, name)).isDirectory()) continue;
    const skillPath = join(skills, name, "SKILL.md");
    const meta = existsSync(skillPath) ? frontmatter(skillPath) : null;
    if (!meta) fail(`${show(skillPath)}: missing or has no frontmatter`);
    else if (meta.name !== name) fail(`${show(skillPath)}: name ${meta.name} is not the directory name`);
    else if (!meta.description) fail(`${show(skillPath)}: description is empty`);
  }

  const agents = join(root, "agents");
  for (const file of existsSync(agents) ? readdirSync(agents).filter((f) => f.endsWith(".md")) : []) {
    const path = join(agents, file);
    const meta = frontmatter(path);
    if (!file.endsWith(".agent.md")) fail(`${show(path)}: an agent file name ends in .agent.md`);
    else if (!meta?.name || !meta.description) fail(`${show(path)}: name or description is missing`);
    else if (`${meta.name}.agent.md` !== file) fail(`${show(path)}: name ${meta.name} is not the file name`);
    else if (!meta.model) fail(`${show(path)}: model is missing`);
  }
}

// The model sheet is gone, and skills dispatch role agents without `model`.
for (const file of walk(at("plugins/pstack-ghcp")).filter((f) => f.endsWith(".md"))) {
  const text = read(file);
  if (/setup-pstack|pstack-models\.md|models\.json/.test(text)) fail(`${show(file)}: names the removed model sheet`);
  if (tellsToPassModel(text)) fail(`${show(file)}: tells the agent to pass \`model\``);
}

// The router stays small: playbooks load only when a task selects them.
const router = at("plugins/pstack-ghcp/skills/poteto-mode/SKILL.md");
const ROUTER_MAX_BYTES = 9 * 1024;
if (statSync(router).size > ROUTER_MAX_BYTES) fail(`${show(router)}: ${statSync(router).size} bytes is over ${ROUTER_MAX_BYTES}`);

// The router index names each principle, and its kebab-case title is the file the reader opens.
const principles = at("plugins/pstack-ghcp/skills/poteto-mode/principles");
const kebab = (title) => title.toLowerCase().replace(/[^a-z0-9 -]/g, "").trim().replace(/\s+/g, "-");
const index = read(router).toLowerCase();
for (const file of readdirSync(principles)) {
  const title = read(join(principles, file)).match(/^# (.+)$/m)?.[1];
  if (!title || `${kebab(title)}.md` !== file) fail(`${show(join(principles, file))}: title ${title} does not give the file name`);
  else if (!index.includes(title.toLowerCase())) fail(`${show(router)}: the Principles index does not name ${title}`);
}
for (const file of walk(at("plugins/pstack-ghcp")).filter((f) => f.endsWith(".md"))) {
  const text = read(file);
  for (const [, name] of text.matchAll(/principles\/([a-z0-9-]+)\.md/g)) {
    if (!existsSync(join(principles, `${name}.md`))) fail(`${show(file)}: no principle file ${name}.md`);
  }
  if (/(?<![\w-])principle-[a-z]/.test(text)) fail(`${show(file)}: names a principle-* skill; link the file in principles/`);
}

// The whole plugin is written in Copilot terms: no other harness's tools, paths, models, or commands.
const BANNED_TERMS =
  /\bAgent tool\b|`Agent`|`Skill`|AskUserQuestion|TaskCreate|TaskUpdate|TodoWrite|subagent_type|run_in_background|CLAUDE_CONFIG_DIR|CLAUDE\.md|\bClaude\b(?! (?:family|models?|Opus|Sonnet|Haiku)\b)|\.claude\b|CODEX_HOME|\.codex\b|PI_CODING_AGENT_DIR|\bCodex\b|\bMuse\b|MiniMax|Antigravity|\bOMP\b|Kimi|Grok Build|DeepSeek|OpenCode|worker\.md|poteto-agent|copilot-tools\.md|(?<![\w-])pstack:[a-z]|(?<!claude-)\b(?:opus|sonnet|haiku)\b|(?<![\w/.-])\/loop\b|mcp__|isolation: "worktree"/;
const plugin = at("plugins/pstack-ghcp");
for (const file of walk(plugin)) {
  if (/\.(png|jpe?g|gif|ico|lockb?)$/i.test(file)) continue;
  const hits = new Set([...read(file).matchAll(new RegExp(BANNED_TERMS, "g"))].map((m) => m[0]));
  if (hits.size) fail(`${show(file)}: banned terms ${[...hits].join(", ")}`);
}
const agentDir = at("plugins/pstack-ghcp/agents");

// Every writing delegate carries the same operator rules, in exactly one section outside code fences.
const operatorRules = (file) => {
  const text = read(file).replace(/\r\n/g, "\n").replace(/^```[\s\S]*?^```$/gm, "");
  if ((text.match(/^## Operator rules$/gm) ?? []).length !== 1) return undefined;
  return text.match(/^## Operator rules\n[\s\S]*?(?=^## |(?![\s\S]))/m)[0].trim();
};
const writers = ["worker", "deep-worker", "panel-1", "panel-2", "panel-3"].map((n) => join(agentDir, `${n}.agent.md`));
const rules = operatorRules(writers[0]);
for (const file of writers) {
  if (!rules || operatorRules(file) !== rules) fail(`${show(file)}: ## Operator rules is missing or differs from worker.agent.md`);
}

const licenses = at("plugins/pstack-ghcp/skills/poteto-mode/references/licenses");
for (const [copy, original] of [
  ["LICENSE", "LICENSE"],
  ["LICENSE-cursor-team-kit", "LICENSE-cursor-team-kit"],
  ["LICENSE-thermos", "LICENSE-thermos"],
  ["NOTICE.md", "NOTICE-skills.md"],
]) {
  if (!existsSync(join(licenses, copy)) || read(join(licenses, copy)) !== read(at(original))) {
    fail(`${show(join(licenses, copy))} is not a copy of ${original}`);
  }
}

const docs = [
  ...readdirSync(repo).map((name) => at(name)),
  ...["plugins/pstack-ghcp", "eval", "docs", ".github"].flatMap((dir) => walk(at(dir))),
];
for (const file of docs.filter((f) => f.endsWith(".md"))) {
  for (const target of linkTargets(read(file))) {
    if (/^([a-z][a-z0-9+.-]*:|#|\/\/)/i.test(target)) continue;
    const path = decodeURIComponent(target.split(/[?#]/, 1)[0]);
    if (path && !existsSync(resolve(dirname(file), path))) fail(`${show(file)}: broken link ${target}`);
  }
}

if (problems.length) {
  console.error(problems.map((p) => `- ${p}`).join("\n"));
  process.exit(1);
}
console.log(`ok: ${entries.map((e) => `${e.name}@${marketplace.name}`).join(", ")} ${VERSION}`);
