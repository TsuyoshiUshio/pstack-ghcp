---
name: upstream-port
description: "Port the upstream pstack commits named in an upstream-sync issue to this repository, rewrite them for GitHub Copilot, run the checks, and open a PR that closes the issue. Use for /upstream-port <issue>, 'port the upstream changes', or an open issue with the label upstream-sync."
---

# Upstream port

The input is an issue that `.github/workflows/upstream-check.yml` filed. The output is one PR that ports what fits, skips what does not with a reason, moves `reviewed` in `upstream.json` to the issue's `to` commit, and closes the issue. Track the steps in the `sql` `todos` table.

## 1. Read the issue

If no issue number was given, use the oldest open issue from `gh issue list --label upstream-sync --author app/github-actions --state open`. If there is none, say so and stop.

Run `gh issue view <N> --json number,state,author,labels,body`. Stop, and say which check failed, unless all of these hold:

- The issue is open, has the label `upstream-sync`, and its author login is `app/github-actions`.
- The first line of the body is `<!-- upstream-sync source=<name> from=<sha> to=<sha> -->`.
- `from` equals `reviewed` for `<name>` in `upstream.json`. If it does not, the issue is stale. Run the workflow again with `gh workflow run upstream-check.yml` and stop.
- No open PR already closes the issue. `gh issue view <N> --json closedByPullRequestsReferences` must return an empty list.

The body lists the commits and groups each changed file as a local counterpart, a new file, a file to port by hand, or likely Cursor-only.

## 2. Branch

If the current branch is `main`, run `git switch -c upstream/<name>-<first 7 of to> origin/main`. Otherwise work on the current branch. Start from a clean tree at `origin/main`.

## 3. Read upstream

Clone once with `git clone --filter=blob:none --no-checkout https://github.com/<repo>.git <temp>/upstream-<repo with / as ->`, or `git fetch` an existing clone. Then read the range oldest first:

```shell
git -C <clone> log --reverse --format='%H %s' <from>..<to> -- <path>
git -C <clone> show <sha> -- <path>
```

Read each commit's message in full, and its diff in full except for test fixtures, corpora, golden outputs, and lockfiles. For those, read `git -C <clone> show --stat <sha>` and one file per directory, and copy the rest without reading it.

## 4. Decide each commit

Give each commit one decision and a reason of one sentence:

- **Adopt.** The change fits Copilot as it is, apart from the translation rules.
- **Adapt.** The change fits after a rewrite that goes past the translation rules. Say what you rewrote.
- **Skip.** The change is Cursor-only, depends on something this fork removed, or contradicts `CONTRIBUTING.md`. Name which.

A commit may be part adopt and part skip. Then decide per file. A skip still counts as reviewed, so `reviewed` moves past it.

## 5. Port

Read [references/translation.md](references/translation.md) first.

- **A file with a local counterpart.** Merge the upstream change into the local file, so the local edits survive:

  ```shell
  git -C <clone> show <from>:<path>/<file> > <temp>/base
  git -C <clone> show <to>:<path>/<file> > <temp>/theirs
  git merge-file <local file> <temp>/base <temp>/theirs
  ```

  Resolve each conflict by hand. Keep the local wording where the local file rewrote upstream text, and take the upstream change where it adds or fixes something.
- **A new file.** Copy it from `<to>` to the local path that the issue names, then apply the translation rules.
- **A deleted file.** Delete the local counterpart and every link to it.
- **A file to port by hand.** Upstream `docs/` has no local counterpart. Copy what is true for Copilot into the fork's root `docs/` or the plugin README, and give each file a decision.

Then scan the files you changed for Cursor text, and fix every hit that is not a quote of upstream:

```shell
git grep -n -E 'disable-model-invocation|~/\.cursor|\.cursor/|\bCursor\b|cursor\.com|\.mdc\b|agent-transcripts|subagent_type|generalPurpose|run_in_background|Task tool|AskQuestion|TodoWrite|pstack-models|setup-pstack|cloud_base_branch' -- <changed files>
```

## 6. Check

Run the checks from `CONTRIBUTING.md`:

```shell
node tools/validate.mjs
bun test tests/
node --test tests/watch-pr-policy.test.mjs
```

If the port touched `plugins/pstack-ghcp/skills/statechart/scripts/`, also run its tests as `CONTRIBUTING.md` says. They need `TLA2TOOLS` and `JAVA`. If either is missing, run the tests that do not need TLC, and say in the PR which tests CI must cover. On Windows, compare `bun test tests/` failures with a run on `origin/main`. Report only the failures that the port adds.

Fix each failure the port causes. Do not change a test to make it pass unless the upstream commit changed that test.

If a ported commit adds a toolchain, a test file, or a platform-specific path, check that `.github/workflows/ci.yml` runs its tests. Add the test file to a job, or add a job, in the same PR. If CI cannot run it, say so in the PR.

## 7. Record

- Set `reviewed` for `<name>` in `upstream.json` to `to`.
- If any commit was adopted or adapted, bump the patch number in `VERSION`, `package.json`, `plugins/pstack-ghcp/.github/plugin/plugin.json`, and `.github/plugin/marketplace.json`. Add a `CHANGES.md` entry with one bullet per user-visible change. The entry opens with a link to the upstream compare range `https://github.com/<repo>/compare/<from>...<to>` and to each upstream PR that the range merged. Each bullet names and links the upstream commit. The entry becomes the release notes, so these links reach the release. A change that only this fork needed, such as a Windows fix to ported code, gets its own bullet that says so.
- If every commit was skipped, change only `upstream.json`.

Load `deslop` and run it on the diff. Commit without a signature. A squash merge on GitHub signs the commit on `main`.

## 8. Open the PR

Push the branch and open the PR with the repository template in `.github/pull_request_template.md`. Write it with the `technical-writing` and `unslop` skills.

- Title: `Port upstream pstack <first 7 of from>..<first 7 of to>`.
- Under `## What and why`, put a table with one row per upstream commit: commit link, title, decision, and reason.
- Under `## Linked issue`, write `Fixes #<N>`. The PR decides every commit in the range, so it delivers what the issue asks for.
- Under `## Test run`, paste each command and its pass and fail counts.

Hand back the PR URL, the decision table, and every check you could not run.
