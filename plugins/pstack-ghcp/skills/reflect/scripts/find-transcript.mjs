#!/usr/bin/env node
// Locate the transcript whose opening user prompt carries a fragment.
//
//   node find-transcript.mjs <session-state-dir> <opening-prompt-fragment> [workspace]
//
// Prints the newest matching Copilot <id>/events.jsonl path, or exits 1
// with "no transcript". Check the session header's cwd before reading
// user messages. The workspace defaults to the current directory.
import { createReadStream, readdirSync, realpathSync, statSync } from "node:fs";
import { basename, dirname, isAbsolute, join, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

// readline also breaks on U+2028 and U+2029, which JSON leaves unescaped.
async function* jsonlLines(stream) {
  let rest = "";
  for await (const chunk of stream) {
    const parts = (rest + chunk).split("\n");
    rest = parts.pop();
    yield* parts;
  }
  if (rest) yield rest;
}

// Session cleanup can delete a transcript or its session directory while a
// search runs. Anything under the root that vanishes after it was listed is
// skipped; a missing root still throws.
export function rethrowUnlessRemoved(error) {
  if (error.code !== "ENOENT") throw error;
}

export function candidates(root, maxDepth = 2, { includeCompressed = false } = {}) {
  const files = [];
  const walk = (dir, depth) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isFile() && (entry.name.endsWith(".jsonl") || (includeCompressed && entry.name.endsWith(".jsonl.zst")))) files.push(full);
      else if (entry.isDirectory() && depth < maxDepth) {
        try {
          walk(full, depth + 1);
        } catch (error) {
          rethrowUnlessRemoved(error);
        }
      }
    }
  };
  walk(root, 0);
  return files
    .flatMap((path) => {
      const stat = statSync(path, { throwIfNoEntry: false });
      return stat ? [{ path, mtime: stat.mtimeMs }] : [];
    })
    .sort((a, b) => b.mtime - a.mtime);
}

function text(content) {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .filter((block) => typeof block?.text === "string")
      .map((block) => block.text)
      .join("\n");
  }
  return null;
}

export function normalizePath(path, platform = process.platform) {
  if (platform !== "win32") return path;
  let normalized = path;
  if (/^\\\\\?\\unc\\/i.test(normalized)) {
    normalized = `\\\\${normalized.slice(8)}`;
  } else if (normalized.startsWith("\\\\?\\")) {
    normalized = normalized.slice(4);
  }
  return normalized.toLowerCase();
}

function matchesWorkspace(head, workspace) {
  const cwd = head?.data?.context?.cwd;
  if (head?.type !== "session.start" || typeof cwd !== "string" || !isAbsolute(cwd)) return false;
  try {
    return normalizePath(realpathSync(cwd)) === normalizePath(realpathSync(workspace));
  } catch {
    // A removed or inaccessible workspace cannot identify this session.
    return false;
  }
}

async function* parsed(lines) {
  for await (const line of lines) {
    try {
      yield JSON.parse(line);
    } catch {}
  }
}

export async function openingPrompt(path, workspace = process.cwd()) {
  const stream = createReadStream(path, { encoding: "utf8" });
  try {
    const records = parsed(jsonlLines(stream));
    const { value: head } = await records.next();
    if (!matchesWorkspace(head, workspace)) return null;
    for await (const record of records) {
      if (record?.type !== "user.message") continue;
      const prompt = text(record.data?.content);
      if (prompt) return prompt;
    }
    return null;
  } finally {
    stream.destroy();
  }
}

export async function findTranscript(sessionStateDir, fragment, workspace = process.cwd()) {
  const root = resolve(sessionStateDir);
  for (const { path } of candidates(root, 1)) {
    if (basename(path) !== "events.jsonl" || dirname(path) === root) continue;
    try {
      const prompt = await openingPrompt(path, workspace);
      if (prompt?.includes(fragment)) return path;
    } catch (error) {
      rethrowUnlessRemoved(error);
    }
  }
  return null;
}

async function main(argv) {
  const [sessionStateDir, fragment, workspace] = argv;
  if (!sessionStateDir || !fragment || argv.length > 3) {
    console.error("usage: find-transcript.mjs <session-state-dir> <opening-prompt-fragment> [workspace]");
    return 2;
  }
  const path = await findTranscript(sessionStateDir, fragment, workspace);
  if (!path) {
    console.error(`no transcript under ${sessionStateDir} opens with ${JSON.stringify(fragment)}`);
    return 1;
  }
  console.log(path);
  return 0;
}

// node leaves argv[1] unresolved and may set it to a non-file (`node -e ... arg`).
function invokedDirectly() {
  if (!process.argv[1]) return false;
  try {
    return normalizePath(realpathSync(fileURLToPath(import.meta.url))) === normalizePath(realpathSync(process.argv[1]));
  } catch {
    return false;
  }
}

if (invokedDirectly()) {
  process.exitCode = await main(process.argv.slice(2));
}
