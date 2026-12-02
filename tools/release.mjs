// Tags and releases each version on main that has a CHANGES.md entry and no
// release yet. The release notes are that version's entry in CHANGES.md.
//
//   node tools/release.mjs            create the tag and the release
//   node tools/release.mjs --dry-run  print the release notes only

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const entry = (changes, version) => {
  const lines = changes.split(/\r?\n/);
  const heading = `## ${version} - `;
  const start = lines.findIndex((line) => line.startsWith(heading));
  if (start === -1) return null;
  const end = lines.findIndex((line, i) => i > start && line.startsWith("## "));
  return {
    title: lines[start].slice(heading.length).trim(),
    body: lines.slice(start + 1, end === -1 ? undefined : end).join("\n").trim(),
  };
};

const absolute = (body, repo, tag) =>
  body.replace(/\]\((?![a-z][a-z+.-]*:|#)([^)\s]+)\)/gi, `](https://github.com/${repo}/blob/${tag}/$1)`);

export const notes = ({ body, repo, tag, previous }) => {
  const text = absolute(body, repo, tag);
  return previous ? `${text}\n\n**Full changelog:** https://github.com/${repo}/compare/${previous}...${tag}\n` : `${text}\n`;
};

// history lists [sha, VERSION] for each commit on main that changed VERSION,
// oldest first. Each version with a CHANGES.md entry gets one release, at the
// commit that first set it, with the version before it as the previous tag.
export const plan = (history, changes) => {
  const seen = new Set();
  const releases = [];
  for (const [sha, version] of history) {
    if (seen.has(version)) continue;
    seen.add(version);
    const found = entry(changes, version);
    if (!found) continue;
    releases.push({ tag: `v${version}`, sha, ...found, previous: releases.at(-1)?.tag ?? "" });
  }
  return releases;
};

const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: "utf8", maxBuffer: 64 << 20, ...opts }).trim();

const released = (tag) => {
  try {
    run("gh", ["release", "view", tag, "--json", "tagName"], { stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
};

const main = () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const git = (...args) => run("git", ["-C", root, ...args]);
  const history = git("log", "--first-parent", "--reverse", "--format=%H", "--", "VERSION")
    .split("\n")
    .filter(Boolean)
    .map((sha) => [sha, git("show", `${sha}:VERSION`)]);
  const current = readFileSync(join(root, "VERSION"), "utf8").trim();
  const releases = plan(history, readFileSync(join(root, "CHANGES.md"), "utf8"));
  if (!releases.some((r) => r.tag === `v${current}`)) throw new Error(`CHANGES.md has no "## ${current} - <title>" entry`);
  const repo = process.env.GH_REPO ?? run("gh", ["repo", "view", "--json", "nameWithOwner", "--jq", ".nameWithOwner"]);
  const dryRun = process.argv.includes("--dry-run");
  for (const release of releases) {
    if (released(release.tag)) {
      console.log(`${release.tag} is already released`);
      continue;
    }
    const body = notes({ body: release.body, repo, tag: release.tag, previous: release.previous });
    const name = `${release.tag} - ${release.title}`;
    if (dryRun) {
      console.log(`# ${name} at ${release.sha}\n\n${body}`);
      continue;
    }
    const args = ["release", "create", release.tag, "--target", release.sha, "--title", name, "--notes-file", "-"];
    console.log(run("gh", args, { input: body }));
  }
};

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
