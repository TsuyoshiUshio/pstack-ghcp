import { afterEach, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync, rmSync, symlinkSync, utimesSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { candidates, findTranscript, openingPrompt } from "../plugins/pstack-ghcp/skills/reflect/scripts/find-transcript.mjs";
import { removeDuring } from "./remove-during.mjs";

const scriptUrl = new URL("../plugins/pstack-ghcp/skills/reflect/scripts/find-transcript.mjs", import.meta.url);
const script = fileURLToPath(scriptUrl);
const nodeVersion = spawnSync("node", ["--version"], { encoding: "utf8" });
const noNode = nodeVersion.status !== 0;
const nodeMajor = Number(nodeVersion.stdout?.trim().match(/^v(\d+)/)?.[1] ?? 0);

function canUseCaseSensitiveDir() {
  if (process.platform !== "win32") return false;
  const probe = resolve(`.reflect-cs-probe-${randomUUID()}`);
  mkdirSync(probe);
  try {
    spawnSync("fsutil", ["file", "setCaseSensitiveInfo", probe, "enable"], { encoding: "utf8" });
    mkdirSync(join(probe, "Repo"));
    mkdirSync(join(probe, "repo"));
    return true;
  } catch {
    return false;
  } finally {
    rmSync(probe, { recursive: true, force: true });
  }
}

function flipDriveCase(path) {
  return path.replace(/^[A-Za-z](?=:)/, (drive) => (drive === drive.toUpperCase() ? drive.toLowerCase() : drive.toUpperCase()));
}

const noWinCaseSensitive = process.platform !== "win32" || (!process.env.CI && !canUseCaseSensitiveDir());
const start = (cwd = process.cwd()) => JSON.stringify({ type: "session.start", data: { context: { cwd } } });
const event = (type, content) => JSON.stringify({ type, data: { content } });
const user = (content) => event("user.message", content);

const fixtures = [];
afterEach(() => {
  for (const root of fixtures.splice(0)) rmSync(root, { recursive: true, force: true });
});

function fixtureDir() {
  const dir = resolve(`.reflect-test-${randomUUID()}`);
  mkdirSync(dir);
  fixtures.push(dir);
  return dir;
}

function transcript(root, id, lines, mtime, name = "events.jsonl") {
  const path = join(root, id, name);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${lines.join("\n")}\n`);
  utimesSync(path, mtime, mtime);
  return path;
}

describe("find-transcript", () => {
  test("the opening is the first nonempty user.message, not injected context or later turns", async () => {
    const root = fixtureDir();
    const prompt = "fix the parser\u2028please\u2029now";
    const path = transcript(root, "first", [
      start(), event("hook.end", "routing context"), user(""), user(prompt), user("later prompt"),
    ], 100);
    expect(await openingPrompt(path)).toBe(prompt);
    expect(await findTranscript(root, "later prompt")).toBeNull();
  });

  test("opening prompts can contain multiple text blocks", async () => {
    const path = transcript(fixtureDir(), "first", [start(), user([{ text: "<reminder/>" }, { text: "real prompt" }])], 100);
    expect(await openingPrompt(path)).toBe("<reminder/>\nreal prompt");
  });

  test("the newest matching session wins, excluding other layouts and records without a session header", async () => {
    const root = fixtureDir();
    const lines = [start(), user("review issue 59")];
    transcript(root, "older", lines, 100);
    const newer = transcript(root, "newer", lines, 200);
    transcript(root, "unrelated", [start(), user("unrelated")], 300);
    transcript(root, "", lines, 400);
    transcript(root, join("nested", "session"), lines, 500);
    transcript(root, "other-file", lines, 600, "other.jsonl");
    transcript(root, "other-format", [event("session", "metadata"), ...lines], 700);
    expect(await findTranscript(root, "issue 59")).toBe(newer);
  });

  test("a transcript deleted after enumeration does not abort the scan", async () => {
    const root = fixtureDir();
    transcript(root, "newest", [start(), user("unrelated prompt")], 300);
    const removed = transcript(root, "removed", [start(), user("another prompt")], 200);
    const older = transcript(root, "older", [start(), user("resume the audit")], 100);
    const search = findTranscript(root, "resume the audit");
    rmSync(removed);
    expect(await search).toBe(older);
  });

  test.skipIf(noNode)("candidates skips a session directory or transcript removed during enumeration", () => {
    const root = fixtureDir();
    const kept = transcript(root, "kept", [start()], 100);
    const flat = transcript(root, "", [start()], 200, "flat.jsonl");
    transcript(root, "removed", [start()], 300);
    const body = `const { candidates } = await import(${JSON.stringify(scriptUrl.href)});
      console.log(JSON.stringify(candidates(${JSON.stringify(root)}).map(({ path }) => path)));`;
    const run = removeDuring("readdirSync", root, [join(root, "removed"), flat], body);
    expect(run.stderr).toBe("");
    expect(JSON.parse(run.stdout)).toEqual([kept]);
  });

  test("other candidate read errors still propagate", async () => {
    const root = fixtureDir();
    transcript(root, "newest", [start(), user("unrelated prompt")], 300);
    const changed = transcript(root, "changed", [start()], 200);
    const search = findTranscript(root, "audit");
    rmSync(changed);
    mkdirSync(changed);
    await expect(search).rejects.toMatchObject({ code: "EISDIR" });
  });

  test("a missing session-state directory still reports the filesystem error", async () => {
    await expect(findTranscript(join(fixtureDir(), "missing"), "audit")).rejects.toMatchObject({ code: "ENOENT" });
  });

  test("a truncated trailing line does not abort the scan", async () => {
    const root = fixtureDir();
    const live = transcript(root, "live", [start(), '{"type":"us'], 200);
    const older = transcript(root, "older", [start(), user("resume the audit")], 100);
    expect(await openingPrompt(live)).toBeNull();
    expect(await findTranscript(root, "resume the audit")).toBe(older);
  });

  test.skipIf(noNode)("the CLI scopes matching prompts to the default or explicit workspace", () => {
    const root = fixtureDir();
    const sessions = join(root, "session-state");
    const workspace = join(root, "work");
    const other = join(root, "private");
    mkdirSync(workspace);
    mkdirSync(other);
    const prompt = user("fix the failing tests");
    const current = transcript(sessions, "current", [start(workspace), prompt], 100);
    transcript(sessions, "unrelated", [start(other), prompt], 200);
    transcript(sessions, "missing-cwd", ['{"type":"session.start","data":{"context":{}}}', prompt], 300);
    transcript(sessions, "deleted-workspace", [start(join(root, "deleted")), prompt], 400);

    const run = (cwd, args = []) => spawnSync("node", [script, sessions, "fix the failing tests", ...args], { cwd, encoding: "utf8" });
    const hit = run(workspace);
    expect(hit.status).toBe(0);
    expect(hit.stdout.trim()).toBe(current);
    const explicit = run(other, [workspace]);
    expect(explicit.status).toBe(0);
    expect(explicit.stdout.trim()).toBe(current);
    const link = join(root, "linked-work");
    symlinkSync(workspace, link, "junction");
    const alias = run(other, [link]);
    expect(alias.status).toBe(0);
    expect(alias.stdout.trim()).toBe(current);
    rmSync(current);
    const miss = run(workspace);
    expect(miss.status).toBe(1);
    expect(miss.stdout).toBe("");
    expect(miss.stderr).toContain("no transcript");
  });

  test.skipIf(noNode)("the CLI runs under node through a symlinked path", () => {
    const root = fixtureDir();
    const path = transcript(root, "session", [start(), user("ship the release")], 100);
    symlinkSync(dirname(script), join(root, "link"), "junction");
    const linked = join(root, "link", basename(script));
    const hit = spawnSync("node", [linked, root, "ship the"], { encoding: "utf8" });
    expect(hit.status).toBe(0);
    expect(hit.stdout.trim()).toBe(path);
  });

  test.skipIf(noNode)("imports under node when argv[1] is not a file", () => {
    const run = spawnSync(
      "node",
      ["-e", `import(${JSON.stringify(pathToFileURL(script).href)}).then((m) => console.log(typeof m.findTranscript))`, "not-a-file"],
      { encoding: "utf8" },
    );
    expect(run.stderr).toBe("");
    expect(run.stdout.trim()).toBe("function");
  });

  test.skipIf(noNode || process.platform !== "win32")("matches Windows extended-length \\\\?\\ paths and drive-letter casing", async () => {
    const root = fixtureDir();
    const sessions = join(root, "session-state");
    const workspace = join(root, "work");
    mkdirSync(workspace);
    const extendedCwd = workspace.startsWith("\\\\?\\") ? workspace : `\\\\?\\${workspace}`;
    const flippedDrive = flipDriveCase(workspace);
    const matched = transcript(sessions, "win-extended", [start(extendedCwd), user("inspect build logs")], 100);
    expect(await findTranscript(sessions, "inspect build logs", workspace)).toBe(matched);
    expect(await findTranscript(sessions, "inspect build logs", flippedDrive)).toBe(matched);
    for (const target of [workspace, flippedDrive]) {
      const hit = spawnSync("node", [script, sessions, "inspect build logs", target], { encoding: "utf8" });
      expect(hit.status).toBe(0);
      expect(hit.stdout.trim()).toBe(matched);
    }
    const flippedHit = spawnSync("node", [flipDriveCase(script), sessions, "inspect build logs", workspace], { encoding: "utf8" });
    expect(flippedHit.status).toBe(0);
    expect(flippedHit.stdout.trim()).toBe(matched);
    if (nodeMajor >= 24) {
      const extendedScript = script.startsWith("\\\\?\\") ? script : `\\\\?\\${script}`;
      const extHit = spawnSync("node", [extendedScript, sessions, "inspect build logs", flippedDrive], { encoding: "utf8" });
      expect(extHit.status).toBe(0);
      expect(extHit.stdout.trim()).toBe(matched);
    }
  });

  test.skipIf(noNode || noWinCaseSensitive)("distinguishes case-only workspace names in a case-sensitive Windows directory", async () => {
    const root = fixtureDir();
    const sessions = join(root, "session-state");
    const parent = join(root, "case-sensitive");
    mkdirSync(parent);
    spawnSync("fsutil", ["file", "setCaseSensitiveInfo", parent, "enable"], { encoding: "utf8" });
    const upper = join(parent, "Repo");
    const lower = join(parent, "repo");
    mkdirSync(upper);
    mkdirSync(lower);
    const upperTranscript = transcript(sessions, "upper", [start(upper), user("shared prompt")], 100);
    expect(await findTranscript(sessions, "shared prompt", upper)).toBe(upperTranscript);
    expect(await findTranscript(sessions, "shared prompt", lower)).toBeNull();
    const miss = spawnSync("node", [script, sessions, "shared prompt", lower], { encoding: "utf8" });
    expect(miss.status).toBe(1);
    const lowerTranscript = transcript(sessions, "lower", [start(lower), user("shared prompt")], 200);
    expect(await findTranscript(sessions, "shared prompt", upper)).toBe(upperTranscript);
    expect(await findTranscript(sessions, "shared prompt", lower)).toBe(lowerTranscript);
    const hitUpper = spawnSync("node", [script, sessions, "shared prompt", upper], { encoding: "utf8" });
    expect(hitUpper.status).toBe(0);
    expect(hitUpper.stdout.trim()).toBe(upperTranscript);
    const hitLower = spawnSync("node", [script, sessions, "shared prompt", lower], { encoding: "utf8" });
    expect(hitLower.status).toBe(0);
    expect(hitLower.stdout.trim()).toBe(lowerTranscript);
  });
});
