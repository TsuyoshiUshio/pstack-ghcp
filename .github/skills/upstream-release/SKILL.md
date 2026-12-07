---
name: upstream-release
description: "Review an upstream port PR for its GitHub Copilot conversion, merge it if independent reviewers pass it, and confirm that the release for its version links the upstream PRs or commits. Use for /upstream-release <PR>, 'review and release the port', or an open PR that the upstream-port skill opened."
---

# Upstream release

The input is an open PR that the `upstream-port` skill opened. The output is that PR merged into `main`, the tag `v<VERSION>`, and a GitHub release whose notes link the upstream PRs or commits. Track the steps in the `sql` `todos` table.

## 1. Read the PR

If no PR number was given, use the oldest open PR whose title starts with `Port upstream pstack`. If there is none, say so and stop.

Run `gh pr view <N> --json number,state,title,body,headRefName,headRefOid,baseRefName,files`. Stop, and say which check failed, unless all of these hold:

- The PR is open, its base is `main`, and its body has `Fixes #<issue>` for an `upstream-sync` issue.
- The PR bumps `VERSION`, and `gh release view v<VERSION>` finds no release.
- `upstream.json` on the PR head sets `reviewed` to the issue's `to` commit.

Switch to the head branch with `gh pr checkout <N>`.

## 2. Check the release notes

`.github/workflows/release.yml` runs `tools/release.mjs` on each push to `main`. That script tags `v<VERSION>` and uses the `CHANGES.md` entry for that version as the release notes. Preview them with `node tools/release.mjs --dry-run`.

The entry must link the upstream compare range and each upstream PR that the range merged. Each bullet must link its upstream commit. Find the PR for a commit with `gh pr list --repo <upstream repo> --state merged --search <sha>`. If a link is missing, add it, commit without a signature, and push.

## 3. Review the conversion

Write two files to the session files folder:

- The port diff, from `git --no-pager diff origin/main...HEAD`.
- The upstream diff, from `git -C <clone> show <sha>` for each commit in the range. The `upstream-port` skill names the clone.

Dispatch two read-only reviewers in one response: `pstack-ghcp:judge` and `pstack-ghcp:panel-1`. Give each the goal, both diff paths, `.github/skills/upstream-port/references/translation.md`, and the head SHA. Ask each to answer `PASS`, `PASS+NOTES`, or `FAIL`, with findings tagged blocking or non-blocking, on these points:

- Every upstream change is ported, or its skip has a sound reason.
- No Cursor-only text remains. Use the `git grep` pattern from the `upstream-port` skill.
- Local Copilot wording survives in merged files.
- `VERSION`, `package.json`, both plugin manifests, `CHANGES.md`, `NOTICE.md`, `upstream.json`, and `docs/reference.md` agree.

Read the model that each reviewer ran on. A verdict counts only from a reviewer that did not write the change and whose model family differs from yours. If no reviewer counts, write `BLOCKED: independent review` and stop before the merge.

## 4. Fix and review again

Fix every blocking finding, and each non-blocking finding that is a real defect. Run `node tools/validate.mjs` and `npx --yes markdownlint-cli2@0.18.1` on the changed Markdown files. Commit without a signature, push, and record the new head SHA.

A verdict covers one head. After any new commit, give a fresh reviewer the new diff, the prior findings, and the new head. Repeat until a counted reviewer returns `PASS` or `PASS+NOTES`.

## 5. Merge

Wait for CI with `gh pr checks <N> --watch`. Every check must pass. Then run:

```shell
gh pr merge <N> --squash --match-head-commit <head SHA>
gh pr view <N> --json state,mergedAt,baseRefName
```

The `main` ruleset requires one approving review, and the repository does not allow auto-merge. If the merge is blocked for that reason, run it with `--admin` only when the user allowed an admin merge in this run. Otherwise keep the PR open and tell the user it needs their approval or admin merge.

## 6. Confirm the release

Run `gh run list --workflow release.yml --branch main --limit 1`, and wait for that run with `gh run watch <run>`. Then run `gh release view v<VERSION> --json tagName,url,body`. The release body must contain the upstream links from step 2. If the run failed, read its log with `gh run view <run> --log-failed` and report the cause.

Hand back the review verdicts with each reviewer's model, the fixes, the merge commit, the release URL, and every check you could not run.
