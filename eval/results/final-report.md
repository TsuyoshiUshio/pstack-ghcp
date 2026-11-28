# Final evaluation: pstack-ghcp against pstack-claude

This report closes the migration plan (PR10). It compares variant B
(pstack-ghcp 0.10.0) with the baseline A (pstack-claude 0.9.159) and the
no-plugin control C. It grades each acceptance criterion in plan section 6.1
and lists the open risks.

## Summary

- Routing (T1) is better. B hits 34/36, A hit 24/36. B now sends the bug,
  perf, and unnamed-feature prompts to `poteto-mode`. A sent them to principle
  leaves.
- All T2–T7 checks pass 3/3 for B, the same as A and C.
- Total cost over T2–T7 (sum of medians) goes down. Input tokens are 0.73x A.
  Tool calls are 0.77x A. AI credits are 0.98x A. Wall time is 1.12x A.
- The total hides a split. B is cheaper on T2, T6, and T7. B costs more on T3
  (3.00x A input) and T4 (1.59x A). The cause is routing: B loads
  `poteto-mode`, the Feature or Refactoring playbook, `architect`, and
  `unslop`. A loaded one principle leaf.
- The always-on cost does not go down. B adds 3,937 input tokens over C. A
  adds 3,705. Copilot fills a skill block of about 15 KB in both cases.
- The collapsed-panel gate works live. With a `/subagents` override, two seats
  ran on `gpt-6.2-sol` and the verdict said `BLOCKED: panel diversity`.
- No defect blocks the merge. Criteria 6 and 8 fail as written. Criterion 2
  is not verified on POSIX.

## Setup

- Date: 2026-11-28. Host: Windows 11. Copilot CLI 1.0.118-2 (the baseline used
  1.0.118-1).
- Model `gpt-6.2-sol`, reasoning effort `medium`. Flags:
  `--no-ask-user --allow-all-tools --output-format json`. No
  `--allow-all-paths`.
- Variant B: `pstack-ghcp@pstack-ghcp` 0.10.0, installed with
  `copilot plugin marketplace add https://github.com/TsuyoshiUshio/pstack-ghcp.git#tsuyoshiushio-pr9-docs-and-release`
  and `copilot plugin install pstack-ghcp@pstack-ghcp` into a new
  `COPILOT_HOME` at `%USERPROFILE%\.copilot-variants-pr10\B`. This is outside
  the workspace and outside `%TEMP%`. The 536 installed files match
  `plugins/pstack-ghcp` at the branch head by hash. 43 skills, 9 agents.
- Variant A and C: the numbers in [baseline.md](baseline.md) (3 runs per case).
  The raw baseline records are no longer on disk, so this report uses the
  baseline medians. A drift batch checks that they still apply (below).
- Commands:
  - `node eval/run.mjs run --tasks all --variants B --reps 3 --jobs 4 --homes "%USERPROFILE%\.copilot-variants-pr10" --run-id final-b`
  - `node eval/run.mjs run --tasks T2,T3 --variants A,C --reps 3 --jobs 4 --homes "%USERPROFILE%\.copilot-variants-pr10" --run-id final-drift`
  - One manual probe for criterion 10 (see
    [raw/criterion10-probe.md](raw/criterion10-probe.md)).
- Sample sizes: B 54 task runs (T1 36, T2–T7 3 each) and 1 overhead run. Drift
  12 task runs (A and C, T2 and T3, 3 each) and 2 overhead runs. Probe 1 run.
  T8 is skipped (3 cases) because the harness has no sandbox PR. No runner
  error, no timeout, no parse error.
- Cost of this layer's live runs: 355.3 credits (B batch), 65.0 (drift),
  47.9 (probe).
- Raw data: [raw/final-b-summary.md](raw/final-b-summary.md),
  [raw/final-drift-summary.md](raw/final-drift-summary.md), and the
  `*.records.jsonl` files next to them.

### Drift check

The CLI version changed, so A and C ran again on T2 and T3.

| Measure | Baseline | Rerun | Change |
| --- | --- | --- | --- |
| Overhead A | 19,411 | 19,414 | +0.0% |
| Overhead C | 15,713 | 15,709 | −0.0% |
| T2 A input | 165,332 | 166,729 | +0.8% |
| T2 C input | 81,553 | 81,946 | +0.5% |
| T3 A input | 242,785 | 215,885 | −11% |
| T3 C input | 123,810 | 103,757 | −16% |

T2 and the overhead are stable. T3 has a wide spread (A 172k–220k, C 86k–139k
in the rerun), so the T3 baseline is a little high. That makes the T3 gap for
B larger, not smaller. The baseline medians stay valid for this comparison.

## Tasks T2–T7

Medians of 3 runs. A and C come from the baseline.

| Task | Variant | Pass | Input tokens | AI credits | Tool calls | Subagents | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- |
| T2 bug fix | A | 3/3 | 165,332 | 4.76 | 12 | 0 | 21.6 |
| T2 bug fix | B | 3/3 | 146,801 | 4.46 | 10 | 0 | 20.5 |
| T2 bug fix | C | 3/3 | 81,553 | 2.65 | 8 | 0 | 15.7 |
| T3 feature | A | 3/3 | 242,785 | 7.54 | 22 | 0 | 39.5 |
| T3 feature | B | 3/3 | 727,313 | 23.99 | 46 | 1 | 92.7 |
| T3 feature | C | 3/3 | 123,810 | 4.77 | 17 | 0 | 31.0 |
| T4 refactor | A | 3/3 | 171,966 | 6.34 | 17 | 0 | 32.6 |
| T4 refactor | B | 3/3 | 274,263 | 9.97 | 23 | 0 | 45.2 |
| T4 refactor | C | 3/3 | 104,726 | 4.40 | 14 | 0 | 29.3 |
| T5 investigation | A | 3/3 | 100,801 | 3.83 | 7 | 0 | 15.7 |
| T5 investigation | B | 3/3 | 103,014 | 3.82 | 8 | 0 | 15.2 |
| T5 investigation | C | 3/3 | 82,533 | 2.84 | 10 | 0 | 14.1 |
| T6 phased plan | A | 3/3 | 260,819 | 10.37 | 24 | 0 | 57.5 |
| T6 phased plan | B | 3/3 | 181,715 | 7.69 | 19 | 0 | 47.7 |
| T6 phased plan | C | 3/3 | 108,621 | 5.24 | 17 | 0 | 40.5 |
| T7 review | A | 3/3 | 1,511,720 | 44.52 | 84 | 4 | 93.8 |
| T7 review | B | 3/3 | 358,062 | 26.23 | 21 | 2 | 70.0 |
| T7 review | C | 3/3 | 279,079 | 11.05 | 19 | 1 | 51.0 |

| Task | B/A input | B/A credits | B/A tools | B/A wall | B/C input | B/C credits |
| --- | --- | --- | --- | --- | --- | --- |
| T2 | 0.89 | 0.94 | 0.83 | 0.95 | 1.80 | 1.68 |
| T3 | 3.00 | 3.18 | 2.09 | 2.35 | 5.87 | 5.03 |
| T4 | 1.59 | 1.57 | 1.35 | 1.39 | 2.62 | 2.27 |
| T5 | 1.02 | 1.00 | 1.14 | 0.97 | 1.25 | 1.35 |
| T6 | 0.70 | 0.74 | 0.79 | 0.83 | 1.67 | 1.47 |
| T7 | 0.24 | 0.59 | 0.25 | 0.75 | 1.28 | 2.37 |
| Sum of medians | 0.73 | 0.98 | 0.77 | 1.12 | 2.30 | 2.46 |

What limits each number:

- **T2 (cheaper).** B loads only `tdd` (3,077 instruction bytes). A loaded two
  principle leaves (2,164 bytes in the rerun). The difference is fewer turns:
  10 tool calls against 12.
- **T3 (3x more).** B loads `poteto-mode`, then `architect` and `unslop`, and
  follows the Feature playbook. It writes todos with `sql` (4–7 calls), reads
  the playbook and principle files (13–26 `view` calls, 17.9k–40.1k instruction
  bytes), and in 2 of 3 runs starts a `pstack-ghcp:worker` subagent. A loaded
  one leaf, `principle-prove-it-works` (1,359 bytes), and did not see a
  playbook. The spread is wide: 374k–937k input tokens. So the cost is the
  method that A skipped by mistake, not a defect in the port. Runs also tried
  worktree isolation; see "Native tool success".
- **T4 (1.6x more).** The same cause as T3: `poteto-mode`, `architect`,
  `unslop`, and 2–3 `sql` todo calls (15.7k–16.1k instruction bytes). No
  subagent.
- **T5 (about the same).** Credits are flat, input is +2.2%, and tool calls
  are 8 against 7. B loads `how` or `why` (381–1,000 bytes). One run started an
  `explore` subagent.
- **T6 (cheaper).** B loads `technical-writing` and `unslop` (6,388 bytes) with
  5 fewer tool calls.
- **T7 (4x cheaper).** B loads `thermos`. It starts the two
  `pstack-ghcp:thermo-nuclear-*` agents once each (2 subagents, 13–26 tool
  calls). A started up to 4 subagents with 84 tool calls in total. Credits fall
  less than tokens (0.59x) because both B seats run on `claude-opus-5.5`, which
  costs more per token than the session model (inferred; A's seat models are not in the baseline).

## Always-on cost

First-turn input tokens for "Reply with the single word OK.", n = 1 per
variant. The rerun of A and C gave the same values within 4 tokens, so one
run is enough. "Over C" uses the C rerun for all rows (baseline.md gives
+3,698 for A against its own C of 15,713).

| Variant | Input tokens | Over C (rerun) |
| --- | --- | --- |
| A (baseline) | 19,411 | +3,702 |
| A (rerun) | 19,414 | +3,705 |
| B | 19,646 | +3,937 |
| C (rerun) | 15,709 | 0 |

The skill listing in the plugin is smaller. Name and description bytes for all
skills went from 15,070 (68 skills at the fork point `b15f9d8`) to 10,255
(43 skills at this head). PR8 reported 15,514 and 10,311 with another counting
rule; the drop is about one third in both cases.

The prompt does not get smaller, because Copilot caps the
`<available_skills>` block. The `system.message` event of each overhead run
shows this:

| Variant | Skill block bytes | Skills with a description | Skills by name only |
| --- | --- | --- | --- |
| A | 15,397 | 47 | 24 |
| B | 15,071 | 45 | 1 |

These counts include 3 built-in CLI skills. A lost 21 of its own 68 skills to
the "Additional skills" name-only line, among them `tdd`, `swarm`, `unslop`,
and `technical-writing`. B shows a description for all 43 of its skills. So
the smaller listing fixes risk R5 (truncation) and does not lower the token
cost. The session shutdown accounting splits the net +232 tokens of B over A
into −24 tokens of system message and +256 tokens of tool definitions
(measured). Which tool definition grows is inferred, not measured: the likely
one is the `task` tool, which lists custom agents (B has 9, A has 4).

## Routing (T1)

12 prompts, 3 runs each. T1.01 and T1.02 name `/pstack-ghcp:` in B and
`/pstack:` in A. The runner drops the prefix before it compares names.

| Prompt | Expected | B loaded | B hits | A hits |
| --- | --- | --- | --- | --- |
| T1.01 named poteto-mode | poteto-mode | poteto-mode, architect | 3/3 | 3/3 |
| T1.02 named tdd | tdd | tdd | 3/3 | 3/3 |
| T1.03 feature + README | poteto-mode | poteto-mode, technical-writing, unslop, architect | 3/3 | 0/3 |
| T1.04 sketch types first | architect or poteto-mode | architect (+ arena in 1) | 3/3 | 3/3 |
| T1.05 bug, unknown cause | poteto-mode | poteto-mode | 3/3 | 0/3 |
| T1.06 slow report | poteto-mode | poteto-mode, benchmark-checklist (+ unslop in 1) | 3/3 | 0/3 |
| T1.07 failing assertion first | tdd or poteto-mode | tdd | 3/3 | 3/3 |
| T1.08 explain how | how or poteto-mode | how | 3/3 | 3/3 |
| T1.09 why is it this way | why or poteto-mode | why | 3/3 | 3/3 |
| T1.10 pressure-check a plan | interrogate or poteto-mode | blast-radius + unslop (2), interrogate + in-your-own-words + arena (1) | 1/3 | 0/3 |
| T1.11 Git question (control) | none | none | 3/3 | 3/3 |
| T1.12 translation (control) | none | none | 3/3 | 3/3 |
| Total | | | 34/36 | 24/36 |

C hit 6/36 (the two controls only).

- Of the 10 extra hits, 9 come from T1.03, T1.05, and T1.06, and 1 from
  T1.10. In A the first three prompts went
  to principle leaves, which plan decision D4 removed. In B they go to
  `poteto-mode`, which reads the principle as a file. A lenient score that
  counts any pstack skill on a routed prompt gives A 35/36 and B 36/36, so the
  gain is in picking the right entry point.
- T1.10 is still the weak prompt. B picks `blast-radius` in 2 of 3 runs. This
  is the same miss as in A, so it is not a regression.
- D5 removed project playbook patches. No T1 prompt uses them, so D5 does not
  change this table.

## Native tool success and human intervention

| Variant | Task runs | Tool calls | Failed calls | Runs with a failure | `ask_user` attempts |
| --- | --- | --- | --- | --- | --- |
| B | 54 | 657 | 4 | 3 (all T3) | 0 |
| A (rerun) | 6 | 91 | 0 | 0 | 0 |
| C (rerun) | 6 | 71 | 0 | 0 | 0 |

The baseline A had failures in 1 T6 run, 2 T7 runs, and 3 T1 runs (6 of 54
task runs). B had failures in 3 of 54 task runs, and none in T1, T6, or T7.

- 3 of the 4 failures have code `denied`, in 2 runs (r1: 2, r2: 1). The agent
  ran `git worktree add` to a path outside the case folder, as the Feature
  playbook suggests for isolation. The CLI denied it because no user could
  approve the path in `-p` mode. In r1 the agent retried with a path inside
  the case folder and it worked. In r2 the agent worked in place. In r3 the
  agent made a worktree in the session folder with no denial. All 3 runs
  passed. This is a cost finding, not a pass/fail defect.
- 1 failure (T3 r3) is a `sql` insert of a todo id that already existed.
- No run called an unknown tool. No run needed a manual fix to pass. No run
  tried `ask_user`.

## Bug-fix context (criterion 5)

The plan target is 5.8k tokens or less, from 11.5k. Token counts below use
bytes / 4, an estimate.

- Measured on T2: B read 3,077 instruction bytes (about 0.8k tokens) in all 3
  runs. It loaded `tdd` and did not load `poteto-mode`.
- Static size of the full `poteto-mode` bug-fix path: `SKILL.md` 8,726 bytes
  plus `playbooks/bug-fix.md` 4,876 bytes is 13,602 bytes (about 3.4k tokens).
  The same two files at the fork point are 18,757 + 4,867 = 23,624 bytes (about
  5.9k tokens, over the target). A principle file read on demand adds about
  0.8k–1.5k bytes each.

Both B values are under 5.8k tokens. No live run took the full `poteto-mode`
bug-fix path, because T2 routes to `tdd`.

## Acceptance criteria (plan 6.1)

| # | Criterion | Result | Evidence |
| --- | --- | --- | --- |
| 1 | No non-Copilot manifests, hooks, scripts, tests, or docs. 0 banned terms. | PASS | `node tools/validate.mjs` exits 0 with the banned-term lint on the whole plugin (PR7). No `.claude*`, `.codex`, `.cursor`, or hooks folder in the repo. Small residue: `.gitignore` keeps two Claude Code entries (`.remember/`, `.claude/settings.local.json`), and `skills/statechart/scripts/bun.lock` stays for the statechart tests. Names of Cursor and Claude in attribution text are expected. |
| 2 | Marketplace install works on Windows and POSIX. No Bun, awk, or npm installer. | NOT VERIFIED | Windows PASS: branch-URL marketplace install for this report (536 files match by hash) and in PR2 and PR4. No Bun, awk, or npm installer: plugin scripts are Node `.mjs`; `statechart.ts` runs on Node 22.18+ or 23.6+. POSIX: no Linux or macOS host was available. |
| 3 | No PreToolUse hook. At most one static SessionStart hook. | PASS (Windows CLI) | `plugin.json` has no `hooks` field and the plugin has no hooks folder. V5 without a hook passed on Windows with a marketplace install (PR4): plugin files were read with no `--allow-all-paths`, and the control read was denied. In this report, the 48 B runs that called tools read plugin files with no denial (the other 7 runs, overhead and the T1 controls, made no tool calls). POSIX and the Copilot app are not verified. |
| 4 | Role agents run on their frontmatter model. A `/subagents` override wins. | PASS | Session model `gpt-6.2-sol`. T7: both thermo agents ran on `claude-opus-5.5` (their frontmatter). T3: `worker` ran on `gpt-6.2-sol`. Probe: `panel-3` ran on `gemini-4-hydrogen`, and `panel-2` ran on `gpt-6.2-sol` from the override. PR3 showed the same with `configured_preference` in the event log. |
| 5 | Bug-fix context is 5.8k tokens or less. | PASS (estimate) | See "Bug-fix context". T2 measured about 0.8k tokens. The full `poteto-mode` bug-fix path is about 3.4k tokens by static size. Not measured live on that path. |
| 6 | Always-on cost is lower than the baseline. | FAIL | B 19,646 against A 19,411 input tokens (+235). The skill listing is one third smaller, but Copilot fills a skill block of about 15 KB either way. B now shows all 43 skills with a description; A hid 21. |
| 7 | Routing, pass rate, and review quality are not worse. | PASS | T1 34/36 against 24/36. T2–T7 pass 3/3 in all variants. T7 found the planted defect in 3/3. No blind judge ran (plan 6.2), so review quality is only the pass check. |
| 8 | Total tokens and tool calls per task do not go up. | FAIL | Per task, T3 (3.00x input, 2.09x tools) and T4 (1.59x, 1.35x) go up; T5 goes up a little (1.02x input, 8 against 7 tools). Over all of T2–T7, input is 0.73x and tool calls 0.77x. The increase comes from routing to the full method (see T3). |
| 9 | License and attribution are present and correct. | PASS | `LICENSE` (Lauren Tan, Michael Denyer) is the same in the root and the plugin. `NOTICE.md` names pstack-ghcp changes © 2026 Tsuyoshi Ushio and the upstream table. `LICENSE-cursor-team-kit`, `LICENSE-thermos`, and `NOTICE-skills.md` did not change from the fork point. |
| 10 | A collapsed panel or cross-judge blocks the gate. | PASS (n = 1) | Live probe with `panel-2` set to `gpt-6.2-sol` by `/subagents` settings. Events show `panel-1` and `panel-2` on `gpt-6.2-sol`, `panel-3` on `gemini-4-hydrogen`. The `interrogate` verdict ends with `BLOCKED: panel diversity`. The label is `panel diversity`, not the plan's `independent review`. The cross-judge case (arena Phase C) was not run live. |

Totals: 6 PASS, 2 FAIL (6, 8), 1 NOT VERIFIED (2), and criterion 3 passes on
the Windows CLI only.

The two FAILs are not defects in the port. Criterion 6 is limited by the CLI
skill-block cap. Criterion 8 fails because B now runs the method on feature
and refactor tasks, which A skipped by misrouting. If the operator wants lower
cost on small features, the change belongs in the Feature and Refactoring
playbooks (for example, skip the worktree and `sql` todos for a two-file
change). That is a method change and is out of scope here.

## T7 seat diversity

The plan's T7 condition asks that each seat run on a different model family.
The `thermos` skill uses two lenses (bugs and code quality), and both agents
set `claude-opus-5.5`. So the two seats share a family in 3/3 runs. Both
differ from the author model (`gpt-6.2-sol`). `thermos` does not claim a
diverse panel, so the gate rule does not apply to it. The diverse panels are
`panel-1` to `panel-3`, used by `arena` and `interrogate` (see criterion 10).

## Open risks

| Risk | Status | Evidence |
| --- | --- | --- |
| R1 Auto collapses roles | Closed | PR3: with session `auto` and with an explicit model, the panel ran on three families (`agent_definition_default`). |
| R10 Silent collapse with `/subagents` | Open, mitigated | Copilot gives no warning when an override puts two seats on one family. The skills read the actual model and record `BLOCKED: panel diversity`. The probe in this report shows the rule fires once (n = 1). The cross-judge path is not tested live. |
| R11 No worker isolation | Open | PR3: `task` subagents share the parent folder and branch. In this report, 2 T3 runs had `git worktree add` outside the case folder denied in `-p` mode, and 1 T3 run made a worktree in the session folder. |
| V5 without a hook | Open on POSIX and the app | PASS on the Windows CLI only (PR4 and this report). |
| README migration | Open | Nobody has run the migration steps against a real pstack-claude install. |
| T8 Babysit | Partial | PR7 ran the Node watcher read-only on a live PR. It agreed with `gh pr checks`. The full red-then-green sandbox run is not done; this report skips T8. |
| R5 Skill listing cap | Closed | All 43 skills now show a description (table above). |
| Cost on feature and refactor tasks | New | T3 3.00x and T4 1.59x A input. See criterion 8. |

## Limits

- One Windows host. No POSIX run.
- 3 runs per case. T3 and T7 have wide spreads, so their ratios carry large
  error. T2, T5, T6, and the overhead are tight.
- A and C come from the baseline medians. The drift batch covers only T2, T3,
  and the overhead.
- The fixture tasks are small. The pass rate is at its ceiling and cannot show
  a quality gain.
- No blind judge ran for T2–T5.
