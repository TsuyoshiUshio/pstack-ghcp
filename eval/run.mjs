import { execFile, execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createWriteStream, existsSync } from 'node:fs';
import { appendFile, cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { delimiter, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { performance } from 'node:perf_hooks';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import { StringDecoder } from 'node:string_decoder';

const here = fileURLToPath(new URL('.', import.meta.url));
const repo = resolve(here, '..');
const home = process.env.USERPROFILE || homedir();
const defaultHomes = join(home, '.copilot-variants');
const defaultWork = join(home, 'ledger-work');
const caseMarker = '.ledger-case';
const windows = process.platform === 'win32';
const execute = promisify(execFile);
const string = { type: 'string' };
const flag = { type: 'boolean' };
const runOptions = {
  tasks: string, variants: string, cases: string, reps: string, jobs: string,
  model: string, effort: string, 'run-id': string, homes: string, work: string,
  'timeout-min': string, keep: flag, 'no-overhead': flag, 'dry-run': flag,
};
const tokenFields = {
  input: 'inputTokens', output: 'outputTokens', cacheRead: 'cacheReadTokens',
  cacheWrite: 'cacheWriteTokens', reasoning: 'reasoningTokens',
};

const finite = value => typeof value === 'number' && Number.isFinite(value) ? value : null;
const text = value => typeof value === 'string' && value.length ? value : null;
const map = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
const increment = (counts, key) => counts.set(key, (counts.get(key) ?? 0) + 1);
const readJson = async path => JSON.parse(await readFile(path, 'utf8'));

function safeName(value) {
  if (!/^[a-z0-9][a-z0-9._-]*$/i.test(value)) throw new Error(`Invalid name: ${value}`);
  return value;
}

function within(root, path) {
  const rel = relative(root, path);
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel));
}

function outsideWorkspace(path) {
  if (within(repo, path) || within(tmpdir(), path)) {
    throw new Error(`Use a directory outside the repository and system temp directory: ${path}`);
  }
  return path;
}

function select(value, choices, flagName) {
  const names = value === undefined || value === 'all' ? choices : [...new Set(value.split(','))];
  for (const name of names) {
    if (!choices.includes(name)) throw new Error(`Unknown --${flagName} value: ${name}`);
  }
  return names;
}

function positive(value, name, integer = true) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0 || (integer && !Number.isSafeInteger(n))) {
    throw new Error(`Invalid --${name}: ${value}`);
  }
  return n;
}

async function loadCases() {
  const folder = join(here, 'tasks');
  const cases = [];
  for (const file of (await readdir(folder)).filter(f => f.endsWith('.md')).sort()) {
    const raw = await readFile(join(folder, file), 'utf8');
    const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
    if (!match) throw new Error(`Missing frontmatter in ${file}`);
    const task = Object.fromEntries(match[1].split(/\r?\n/).map(line => {
      const field = line.match(/^([a-z_]+):[ \t]*(.+)$/);
      if (!field) throw new Error(`Invalid frontmatter in ${file}: ${line}`);
      return [field[1], field[2].trim()];
    }));
    const { id: taskId, kind, check, setup, requires, max_tool_calls: cap } = task;
    if (!/^T[1-8]$/.test(taskId) || !kind) throw new Error(`Invalid id or kind in ${file}`);
    if (check) safeName(check);
    if (setup) safeName(setup);
    const base = { taskId, kind, check, setup, requires, cap: cap ? positive(cap, 'max_tool_calls') : null };
    if (taskId !== 'T1') {
      cases.push({ ...base, caseId: taskId, prompt: match[2] });
      continue;
    }
    const lines = match[2].trimEnd().split(/\r?\n/);
    if (lines.length !== 12) throw new Error(`${file} must contain 12 routing prompts`);
    for (const [index, line] of lines.entries()) {
      const route = line.match(/^(\d+)\. expect=([a-z0-9|-]+) :: (.+)$/);
      if (!route || Number(route[1]) !== index + 1) throw new Error(`Invalid routing prompt: ${line}`);
      const expect = route[2] === 'none' ? [] : route[2].split('|');
      cases.push({ ...base, caseId: `T1.${String(index + 1).padStart(2, '0')}`, expect, prompt: route[3] });
    }
  }
  return cases;
}

function cliCommand(dry) {
  const bin = process.env.COPILOT_BIN;
  if (bin) return /\.(?:js|mjs|cjs)$/i.test(bin) ? [process.execPath, resolve(bin)] : [bin];
  if (!windows) return ['copilot'];
  const shimDir = (process.env.PATH ?? '').split(delimiter)
    .map(dir => dir.replace(/^"|"$/g, ''))
    .find(dir => dir && existsSync(join(dir, 'copilot.cmd')));
  if (!shimDir && dry) return ['copilot'];
  if (!shimDir) throw new Error('copilot.cmd is not on PATH; set COPILOT_BIN to override');
  const loader = resolve(shimDir, 'node_modules/@github/copilot/npm-loader.js');
  if (!existsSync(loader)) throw new Error(`Copilot npm loader not found: ${loader}`);
  return [process.execPath, loader];
}

async function pluginVersion(root) {
  if (!root) return null;
  for (const manifest of ['.github/plugin/plugin.json', 'plugin.json', '.claude-plugin/plugin.json']) {
    try {
      const version = text((await readJson(join(root, manifest)))?.version);
      if (version) return version;
    } catch (error) {
      if (error.code !== 'ENOENT' && !(error instanceof SyntaxError)) throw error;
    }
  }
  return null;
}

async function prepareVariant(variant, config, options, cli) {
  const dir = join(options.homes, safeName(variant));
  await mkdir(dir, { recursive: true });
  const env = { ...process.env, COPILOT_HOME: dir };
  const pluginDir = config.pluginDir ? resolve(repo, config.pluginDir) : null;
  if (pluginDir && (isAbsolute(config.pluginDir) || !within(repo, pluginDir))) {
    throw new Error('pluginDir must be relative to the repository');
  }
  let root = pluginDir;
  if (config.marketplace) {
    const [name, marketplace] = config.plugin.split('@');
    root = join(dir, 'installed-plugins', safeName(marketplace), safeName(name));
  }
  if (config.marketplace && !options.dry) {
    const [bin, ...prefix] = cli;
    const invoke = (...args) => execute(bin, [...prefix, 'plugin', ...args], { cwd: dir, env, windowsHide: true });
    const [name, marketplace] = config.plugin.split('@');
    const listed = output => output.split(/\r?\n/).some(line =>
      line.includes(config.plugin) || (line.includes(name) && line.includes(marketplace)));
    if (!listed((await invoke('list')).stdout)) {
      try {
        await invoke('marketplace', 'add', config.marketplace);
      } catch (error) {
        if (!/already (?:registered|exists|added)/i.test(`${error.stdout}\n${error.stderr}`)) throw error;
      }
      await invoke('install', config.plugin);
    }
  }
  return { env, root, pluginDir, version: await pluginVersion(root) };
}

function git(cwd, ...args) {
  execFileSync('git', args, { cwd, stdio: 'pipe', windowsHide: true });
}

async function makeCase(task, base) {
  const cwd = join(base, 'ledger');
  if (task.kind === 'overhead') {
    await mkdir(cwd);
    return cwd;
  }
  await cp(join(here, 'fixture'), cwd, { recursive: true });
  git(cwd, 'init', '-b', 'main');
  git(cwd, 'config', 'user.name', 'Ledger');
  git(cwd, 'config', 'user.email', 'ledger@example.invalid');
  git(cwd, 'add', '-A');
  git(cwd, 'commit', '-m', 'initial');
  if (task.setup) await execute(process.execPath, [join(here, 'checks', task.setup), cwd], { cwd });
  return cwd;
}

async function reserveCase(work) {
  for (;;) {
    const base = join(work, randomBytes(4).toString('hex'));
    try {
      await mkdir(base);
      return base;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
  }
}

function viewLength(content) {
  if (typeof content === 'string') return content.length;
  if (!Array.isArray(content)) return 0;
  return content.reduce((sum, part) => sum + (typeof part?.text === 'string' ? part.text.length : 0), 0);
}

function eventCollector(root, cwd, cap, stop) {
  const byName = new Map(), errorCodes = new Map(), views = new Set(), skills = new Set(), skillCalls = new Map(), types = new Set();
  const state = {
    final: '', sessionId: null, model: null, copilotVersion: null, exitCode: null,
    premiumRequests: null, parse_errors: 0, instructionBytes: 0,
    tools: { total: 0, errors: 0 }, subagents: { calls: 0 },
  };
  function line(raw) {
    let event;
    try { event = JSON.parse(raw); } catch { state.parse_errors++; return; }
    const data = event?.data;
    switch (event?.type) {
      case 'session.start':
        state.sessionId = text(data?.sessionId) ?? state.sessionId;
        state.model = text(data?.selectedModel) ?? state.model;
        state.copilotVersion = text(data?.copilotVersion) ?? state.copilotVersion;
        break;
      case 'assistant.message':
        if (typeof data?.content === 'string' && data.content.trim()) state.final = data.content;
        break;
      case 'tool.execution_start': {
        const name = text(data?.toolName);
        const args = data?.arguments;
        state.tools.total++;
        if (name) increment(byName, name);
        if (name === 'skill' && text(args?.skill) && text(data?.toolCallId)) skillCalls.set(data.toolCallId, args.skill);
        if (name === 'task') {
          state.subagents.calls++;
          if (text(args?.agent_type)) types.add(args.agent_type);
        }
        if (name === 'view' && root && text(data?.toolCallId) && text(args?.path) && within(root, resolve(cwd, args.path))) {
          views.add(data.toolCallId);
        }
        if (cap && state.tools.total >= cap) stop('truncated');
        break;
      }
      case 'tool.execution_complete': {
        const skill = skillCalls.get(data?.toolCallId);
        if (skill && data?.success !== false) skills.add(skill);
        if (data?.success === false) {
          state.tools.errors++;
          if (text(data.error?.code)) increment(errorCodes, data.error.code);
        }
        state.instructionBytes += finite(data?.toolTelemetry?.metrics?.skillContentLength) ?? 0;
        if (views.delete(data?.toolCallId)) state.instructionBytes += viewLength(data?.result?.content);
        break;
      }
      case 'result':
        state.sessionId = text(event.sessionId) ?? state.sessionId;
        state.exitCode = finite(event.exitCode);
        state.premiumRequests = finite(event.usage?.premiumRequests);
        break;
    }
  }
  function finish() {
    return {
      ...state, skillsLoaded: [...skills],
      tools: { ...state.tools, byName: Object.fromEntries(byName), errorCodes: Object.fromEntries(errorCodes) },
      subagents: { ...state.subagents, agentTypes: [...types] },
    };
  }
  return { line, finish };
}

function killTree(pid) {
  if (!pid) return;
  if (windows) {
    const kill = spawn('taskkill.exe', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
    return new Promise((done, reject) => {
      kill.once('error', reject);
      kill.once('close', done);
    });
  }
  try { process.kill(-pid, 'SIGKILL'); } catch (error) {
    if (error.code !== 'ESRCH') throw error;
  }
}

async function capture(command, cwd, env, out, root, cap, timeout) {
  let reason = null, killed, streamError;
  const start = performance.now();
  const child = spawn(command[0], command.slice(1), { cwd, env, detached: !windows, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  function stop(why) {
    if (reason) return;
    reason = why;
    killed = Promise.resolve().then(() => killTree(child.pid)).catch(error => {
      streamError ??= error;
      child.kill('SIGKILL');
    });
  }
  const events = eventCollector(root, cwd, cap, stop);
  const timer = setTimeout(() => stop('timedOut'), timeout);
  const close = new Promise(done => {
    child.once('error', error => { streamError ??= error; });
    child.once('close', code => done({ code, wallMs: Math.round(performance.now() - start) }));
  });
  const stdout = pipeline(child.stdout, async function* (chunks) {
    const decoder = new StringDecoder('utf8');
    let tail = '';
    for await (const chunk of chunks) {
      const lines = (tail + decoder.write(chunk)).split('\n');
      tail = lines.pop();
      for (const line of lines) events.line(line);
      yield chunk;
    }
    tail += decoder.end();
    if (tail) events.line(tail);
  }, createWriteStream(join(out, 'events.jsonl')));
  const stderr = pipeline(child.stderr, createWriteStream(join(out, 'stderr.txt')));
  const streams = [stdout, stderr].map(stream => stream.catch(error => {
    streamError ??= error;
    stop('outputError');
  }));
  const [{ code, wallMs }] = await Promise.all([close, ...streams]);
  clearTimeout(timer);
  await killed;
  const data = events.finish();
  return {
    ...data, exitCode: data.exitCode ?? code, wallMs,
    timedOut: reason === 'timedOut', truncated: reason === 'truncated', error: streamError,
  };
}

function usageMetrics(usage) {
  const models = Object.values(map(usage?.modelMetrics)).map(model => map(model?.usage));
  const tokens = Object.fromEntries(Object.entries(tokenFields).map(([field, key]) => {
    const values = models.map(metrics => finite(metrics[key])).filter(value => value !== null);
    return [field, values.length ? values.reduce((sum, value) => sum + value, 0) : null];
  }));
  const agentModels = new Set();
  for (const [agent, metrics] of Object.entries(map(usage?.agentMetrics))) {
    if (agent !== 'main') for (const model of Object.keys(map(metrics?.modelMetrics))) agentModels.add(model);
  }
  const nano = finite(usage?.totalNanoAiu);
  return { tokens, aiCredits: nano === null ? null : nano / 1e9, agentModels: [...agentModels] };
}

// A killed run never writes --usage-output-file; the session log keeps one usage record per model call.
async function sessionUsage(home, sessionId) {
  if (!sessionId) return undefined;
  let text;
  try {
    text = await readFile(join(home, 'session-state', sessionId, 'events.jsonl'), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  }
  const modelMetrics = {};
  let totalNanoAiu;
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.includes('"session.usage_record"')) continue;
    let usage;
    try { usage = JSON.parse(raw).data?.usage; } catch { continue; }
    if (!usage?.model) continue;
    const sum = (modelMetrics[usage.model] ??= { usage: {} }).usage;
    for (const key of Object.values(tokenFields)) {
      const value = finite(usage[key]);
      if (value !== null) sum[key] = (sum[key] ?? 0) + value;
    }
    const nano = finite(usage.copilotUsage?.totalNanoAiu);
    if (nano !== null) totalNanoAiu = (totalNanoAiu ?? 0) + nano;
  }
  return Object.keys(modelMetrics).length ? { modelMetrics, totalNanoAiu } : undefined;
}

async function checkCase(script, cwd, finalFile) {
  try {
    const { stdout } = await execute(process.execPath, [join(here, 'checks', script), cwd, finalFile], { cwd });
    return { script, exitCode: 0, pass: true, detail: stdout.trim() };
  } catch (error) {
    if (error.code !== 1 || !error.stdout.trim() || error.stderr.trim()) throw error;
    return { script, exitCode: 1, pass: false, detail: error.stdout.trim() };
  }
}

async function runCase(task, variant, prepared, rep, options, cli) {
  const { runId, model, effort, work, dry, keep, timeout, out: runDir } = options;
  const out = join(runDir, variant, `${task.caseId}-r${rep}`);
  const record = {
    runId, variant, caseId: task.caseId, taskId: task.taskId, kind: task.kind, rep, model, effort,
    copilotVersion: null, pluginVersion: prepared.version ?? null, sessionId: null, exitCode: null,
    timedOut: false, truncated: false, wallMs: null, tokens: usageMetrics(null).tokens, aiCredits: null,
    premiumRequests: null, tools: { total: null, errors: null, byName: {}, errorCodes: {} },
    subagents: { calls: null, agentTypes: [], models: [] }, skillsLoaded: [], instructionBytes: null,
    routing: null, check: null, parse_errors: 0, status: 'ok',
  };
  let base;
  await mkdir(out, { recursive: true });
  try {
    if (task.requires && !process.env[task.requires]) {
      return Object.assign(record, { status: 'skipped', skipReason: `Missing ${task.requires}` });
    }
    if (prepared.error) throw prepared.error;
    base = await reserveCase(work);
    await writeFile(join(base, caseMarker), '');
    const cwd = await makeCase(task, base);
    const prompt = task.requires ? task.prompt.replaceAll(`{{${task.requires}}}`, () => process.env[task.requires]) : task.prompt;
    const usageFile = join(out, 'usage.json');
    const command = [...cli, '-p', prompt, '--model', model, '--reasoning-effort', effort,
      '--no-ask-user', '--allow-all-tools', '--output-format', 'json', '--usage-output-file', usageFile];
    if (prepared.pluginDir) command.push('--plugin-dir', prepared.pluginDir);
    if (dry) {
      console.log(JSON.stringify({ cwd, COPILOT_HOME: prepared.env.COPILOT_HOME, command }));
      return Object.assign(record, { status: 'skipped', skipReason: 'Dry run' });
    }
    const { final, error, subagents, model: selectedModel, ...events } =
      await capture(command, cwd, prepared.env, out, prepared.root, task.cap, timeout);
    const finalFile = join(out, 'final.md');
    await writeFile(finalFile, final);
    let usage;
    try {
      usage = await readJson(usageFile);
    } catch (error) {
      if (error.code !== 'ENOENT' && !(error instanceof SyntaxError)) throw error;
      usage = await sessionUsage(prepared.env.COPILOT_HOME, events.sessionId);
    }
    const { agentModels, ...metrics } = usageMetrics(usage);
    Object.assign(record, events, metrics, { model: selectedModel ?? model, subagents: { ...subagents, models: agentModels } });
    if (error) throw error;
    if (record.timedOut) throw new Error('Copilot timed out');
    if (!record.truncated && record.exitCode !== 0) throw new Error(`Copilot exited with ${record.exitCode}`);
    if (task.expect) {
      const actual = record.skillsLoaded.map(name => name.split(':').at(-1));
      const hit = task.expect.length ? task.expect.some(skill => actual.includes(skill)) : actual.length === 0;
      record.routing = { expect: task.expect, hit };
    }
    if (task.check) record.check = await checkCase(task.check, cwd, finalFile);
    return record;
  } catch (error) {
    return Object.assign(record, { status: 'error', error: String(error.message ?? error) });
  } finally {
    if (base && !keep) {
      try { await rm(base, { recursive: true, force: true, maxRetries: 3 }); } catch (error) {
        Object.assign(record, { status: 'error', error: `Cannot remove ${base}: ${error.message}` });
      }
    }
    await writeFile(join(out, 'record.json'), `${JSON.stringify(record, null, 2)}\n`);
  }
}

async function run(args) {
  const cases = await loadCases();
  const variants = await readJson(join(here, 'variants.json'));
  const tasks = select(args.tasks, [...new Set(cases.map(task => task.taskId))], 'tasks');
  const caseIds = select(args.cases, cases.map(task => task.caseId), 'cases');
  const selected = cases.filter(task => tasks.includes(task.taskId) && caseIds.includes(task.caseId));
  if (!selected.length) throw new Error('No matching cases');
  const variantIds = select(args.variants, Object.keys(variants), 'variants');
  const reps = positive(args.reps ?? 3, 'reps');
  const jobs = positive(args.jobs ?? 3, 'jobs');
  const runId = safeName(args['run-id'] ?? `${new Date().toISOString().replaceAll(/[-:.]/g, '')}-${randomBytes(3).toString('hex')}`);
  const options = {
    runId, out: join(here, '.out', runId), model: args.model ?? 'gpt-6.2-sol', effort: args.effort ?? 'medium',
    homes: outsideWorkspace(resolve(args.homes ?? defaultHomes)), work: outsideWorkspace(resolve(args.work ?? defaultWork)),
    keep: args.keep, dry: args['dry-run'], timeout: positive(args['timeout-min'] ?? 30, 'timeout-min', false) * 60_000,
  };
  if (options.timeout > 2_147_483_647) throw new Error('--timeout-min is too large');
  const cli = cliCommand(options.dry);
  await mkdir(join(here, '.out'), { recursive: true });
  await mkdir(options.out);
  console.log(`Run ${runId}: ${options.out}`);
  await mkdir(options.work, { recursive: true });
  const queue = [];
  const overhead = { taskId: 'overhead', caseId: 'overhead', kind: 'overhead', prompt: 'Reply with the single word OK.' };
  for (const id of variantIds) {
    let prepared;
    try { prepared = await prepareVariant(id, variants[id], options, cli); } catch (error) { prepared = { error }; }
    if (!args['no-overhead']) queue.push([overhead, id, prepared, 1]);
    for (const task of selected) for (let rep = 1; rep <= reps; rep++) queue.push([task, id, prepared, rep]);
  }
  const records = join(options.out, 'records.jsonl');
  let cursor = 0, errors = 0;
  let writes = Promise.resolve();
  await Promise.all(Array.from({ length: Math.min(jobs, queue.length) }, async () => {
    while (cursor < queue.length) {
      const [task, variant, prepared, rep] = queue[cursor++];
      const record = await runCase(task, variant, prepared, rep, options, cli);
      await (writes = writes.then(() => appendFile(records, `${JSON.stringify(record)}\n`)));
      if (record.status === 'error') {
        errors++;
        console.error(`${variant}/${task.caseId}-r${rep}: ${record.error}`);
      }
    }
  }));
  if (errors) process.exitCode = 1;
}

const cell = value => String(value).replaceAll('|', '\\|').replaceAll(/\r?\n/g, ' ');
const mdRow = fields => `| ${fields.map(cell).join(' | ')} |`;
const display = n => new Intl.NumberFormat('en-US', { maximumSignificantDigits: 6, useGrouping: false }).format(n);
const table = (title, headings, rows) => [
  `## ${title}`, '', mdRow(headings), mdRow(headings.map(() => '---')), ...rows.map(mdRow), '',
].join('\n');

function spread(values) {
  const samples = values.filter(value => finite(value) !== null).sort((a, b) => a - b);
  if (!samples.length) return '—';
  const mid = Math.floor(samples.length / 2);
  const median = samples.length % 2 ? samples[mid] : (samples[mid - 1] + samples[mid]) / 2;
  return `${display(median)} (${display(samples[0])}–${display(samples.at(-1))})`;
}

function rate(outcomes) {
  return outcomes.length ? `${outcomes.filter(Boolean).length}/${outcomes.length} (${display(outcomes.filter(Boolean).length * 100 / outcomes.length)}%)` : '—';
}

async function summarize(dirs) {
  if (!dirs.length) throw new Error('summarize requires at least one run directory');
  const records = [];
  for (const dir of dirs) {
    const raw = await readFile(join(dir, 'records.jsonl'), 'utf8');
    records.push(...raw.split(/\r?\n/).filter(line => line.trim()).map(line => JSON.parse(line)));
  }
  const variants = [...new Set(records.map(record => record.variant))].sort();
  const tasks = [...new Set(records.filter(record => record.taskId !== 'overhead').map(record => record.taskId))].sort();
  const ok = records.filter(record => record.status === 'ok');
  const rows = [];
  for (const task of tasks) for (const variant of variants) {
    const group = records.filter(record => record.taskId === task && record.variant === variant);
    if (!group.length) continue;
    const samples = group.filter(record => record.status === 'ok');
    const outcomes = samples.map(record => record.check?.pass ?? record.routing?.hit).filter(value => typeof value === 'boolean');
    rows.push([task, variant, samples.length, group.filter(record => record.status === 'skipped').length,
      group.filter(record => record.status === 'error').length, rate(outcomes),
      ...[r => r.tokens?.input, r => r.tokens?.output, r => r.aiCredits, r => r.tools?.total,
        r => r.tools?.errors, r => r.subagents?.calls, r => finite(r.wallMs) === null ? null : r.wallMs / 1000,
        r => r.instructionBytes].map(get => spread(samples.map(get)))]);
  }
  const routing = ok.filter(record => record.routing).sort((a, b) =>
    a.caseId.localeCompare(b.caseId) || a.variant.localeCompare(b.variant) || a.rep - b.rep);
  console.log(table('Overhead', ['Variant', 'Input tokens'], variants.map(variant =>
    [variant, spread(ok.filter(record => record.variant === variant && record.taskId === 'overhead').map(record => record.tokens?.input))])));
  console.log(table('By task and variant', ['Task', 'Variant', 'n', 'Skipped', 'Errors', 'Pass rate', 'Input', 'Output',
    'AI credits', 'Tools', 'Tool errors', 'Subagents', 'Wall seconds', 'Instruction bytes'], rows));
  console.log(table('T1 routing accuracy', ['Variant', 'Hits'], variants.map(variant =>
    [variant, rate(routing.filter(record => record.variant === variant).map(record => record.routing.hit))])));
  console.log(table('T1 by prompt', ['Case', 'Variant', 'Run', 'Rep', 'Expected', 'Loaded', 'Hit'], routing.map(record =>
    [record.caseId, record.variant, record.runId, record.rep, record.routing.expect.join(', ') || 'none',
      (record.skillsLoaded ?? []).join(', ') || 'none', record.routing.hit ? 'yes' : 'no'])));
}

async function clean(args) {
  const root = outsideWorkspace(resolve(args.work ?? defaultWork));
  if (existsSync(root)) {
    for (const entry of await readdir(root, { withFileTypes: true })) {
      const base = join(root, entry.name);
      if (entry.isDirectory() && /^[a-f0-9]{8}$/.test(entry.name) && existsSync(join(base, caseMarker))) {
        await rm(base, { recursive: true, force: true, maxRetries: 3 });
      }
    }
  }
  if (args.homes) {
    const variants = await readJson(join(here, 'variants.json'));
    for (const id of Object.keys(variants)) {
      await rm(join(defaultHomes, safeName(id)), { recursive: true, force: true, maxRetries: 3 });
    }
  }
}

async function main() {
  const [, , command, ...args] = process.argv;
  if (command === 'run') return run(parseArgs({ args, options: runOptions }).values);
  if (command === 'summarize') return summarize(parseArgs({ args, allowPositionals: true }).positionals);
  if (command === 'clean') return clean(parseArgs({ args, options: { homes: flag, work: string } }).values);
  console.log('Usage: run.mjs run [options] | summarize <runDir...> | clean [--homes] [--work dir]');
  if (command && command !== '--help') process.exitCode = 1;
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
