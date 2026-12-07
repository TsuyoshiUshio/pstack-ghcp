---
name: upstream-release
description: "Review an upstream port PR for its GitHub Copilot conversion, merge it if independent reviewers pass it, and confirm that the release for its version links the upstream PRs or commits. Use for /upstream-release <PR>, 'review and release the port', or an open PR that the upstream-port skill opened."
---

# Upstream release

Run this under `/pstack-ghcp:poteto-mode`.

**Goal.** The port PR is merged into `main` after independent review, and the release `v<VERSION>` exists with notes that link the upstream PRs or commits.

**Input.** An open PR that `upstream-port` opened. If none was named, take the oldest open PR titled `Port upstream pstack`.

## Stop before you start

Stop, and say which check failed, if any of these fails:

- The PR is open against `main` and has `Fixes #<issue>` for an `upstream-sync` issue.
- It bumps `VERSION`, and no release `v<VERSION>` exists yet.
- `upstream.json` on its head sets `reviewed` to the issue's `to` commit.

## Review

Do the same review as the self-review in `upstream-port`, with reviewers that did not write the PR. Run two in parallel on different model families. Also check the release notes. `.github/workflows/release.yml` runs `tools/release.mjs` on each push to `main`, which tags `v<VERSION>` and uses the `CHANGES.md` entry as the notes. Preview them with `node tools/release.mjs --dry-run`. They must link the upstream compare range and each upstream PR, and each bullet must link its upstream commit.

Fix each blocking finding and each real defect, commit without a signature, and push. A verdict covers one head. After a new commit, two fresh reviewers check the new head. Merge only after both return `PASS` or `PASS+NOTES` on the final head and their actual models are on different families from each other and from the author.

## Merge and release

If the PR is a draft, clear every blocker that its `## Test run` names, and rerun each failed check on the reviewed head. Mark it ready only when all of them pass.

Merge with a squash after every CI check passes, pinned to the reviewed head SHA. The `main` ruleset requires one approving review. If the normal merge is blocked for that reason, use an admin merge only when the user allowed it in this run. Otherwise leave the PR open and tell the user that it needs their approval or bypass merge. When it is merged, wait for the release run and confirm that the release body has the upstream links.

Hand back each verdict with its reviewer's model, the fixes, the merge commit, the release URL, and every check you could not run.