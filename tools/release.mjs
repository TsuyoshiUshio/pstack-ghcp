// Tags and releases the version in VERSION when main has no release for it.
// The release notes are that version's entry in CHANGES.md.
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

const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: "utf8", ...opts }).trim();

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
  const version = readFileSync(join(root, "VERSION"), "utf8").trim();
  const tag = `v${version}`;
  const found = entry(readFileSync(join(root, "CHANGES.md"), "utf8"), version);
  if (!found) throw new Error(`CHANGES.md has no "## ${version} - <title>" entry`);
  const dryRun = process.argv.includes("--dry-run");
  if (!dryRun && released(tag)) {
    console.log(`${tag} is already released`);
    return;
  }
  const repo = process.env.GH_REPO ?? run("gh", ["repo", "view", "--json", "nameWithOwner", "--jq", ".nameWithOwner"]);
  const previous = run("gh", ["release", "list", "--exclude-drafts", "--limit", "1", "--json", "tagName", "--jq", '.[0].tagName // ""']);
  const body = notes({ body: found.body, repo, tag, previous: previous === tag ? "" : previous });
  if (dryRun) {
    console.log(`# ${tag} - ${found.title}\n\n${body}`);
    return;
  }
  const target = process.env.GITHUB_SHA ?? run("git", ["rev-parse", "HEAD"]);
  const args = ["release", "create", tag, "--target", target, "--title", `${tag} - ${found.title}`, "--notes-file", "-"];
  console.log(run("gh", args, { input: body }));
};

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
