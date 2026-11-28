# Baseline: pstack-claude on Copilot CLI

This file records the baseline before the pstack-ghcp migration. Later PRs
compare their variant B against these numbers.

## Setup

- Date: 2026-11-28. Host: Windows 11, Node 26.13.0, Copilot CLI 1.0.118-1.
- Model: `gpt-6.2-sol`, reasoning effort `medium`, for all cases.
- Variant A: `pstack@pstack-claude` 0.9.159, installed from the marketplace
  `TsuyoshiUshio/pstack-ghcp` at main `b15f9d8` into its own `COPILOT_HOME`.
- Variant C: an empty `COPILOT_HOME` with no plugin (control).
- Flags: `--no-ask-user --allow-all-tools --output-format json`. No
  `--allow-all-paths`, so normal path checks apply.
- Commands:
  `node eval/run.mjs run --tasks all --variants A,C --reps 3 --jobs 4 --run-id baseline`,
  then `node eval/run.mjs run --tasks T6 --variants A,C --reps 3 --run-id baseline-t6 --no-overhead`.
- 3 runs per case. 110 live runs completed with no runner error. T8 is skipped
  (6 cases) because no sandbox PR exists. PR7 does the live Babysit check.

## Always-on cost

| Variant | First-turn input tokens for "Reply with the single word OK." |
| --- | --- |
| A | 19,411 |
| C | 15,713 |

The plugin added 3,698 input tokens to this first request. Each value comes
from one run per variant. The added text is the plugin's skill catalog in the
system prompt, so the cost repeats on each new session. The 89k–129k figure in
the plan came from a `COPILOT_HOME` with many plugins, not from pstack alone.

## Tasks T2–T7

Values are the median of 3 runs. Ratio is A divided by C.

| Task | Variant | Pass | Input tokens | AI credits | Tool calls | Subagents | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- |
| T2 bug fix | A | 3/3 | 165,332 | 4.76 | 12 | 0 | 21.6 |
| T2 bug fix | C | 3/3 | 81,553 | 2.65 | 8 | 0 | 15.7 |
| T3 feature, 2 files | A | 3/3 | 242,785 | 7.54 | 22 | 0 | 39.5 |
| T3 feature, 2 files | C | 3/3 | 123,810 | 4.77 | 17 | 0 | 31.0 |
| T4 refactor | A | 3/3 | 171,966 | 6.34 | 17 | 0 | 32.6 |
| T4 refactor | C | 3/3 | 104,726 | 4.40 | 14 | 0 | 29.3 |
| T5 investigation | A | 3/3 | 100,801 | 3.83 | 7 | 0 | 15.7 |
| T5 investigation | C | 3/3 | 82,533 | 2.84 | 10 | 0 | 14.1 |
| T6 phased plan | A | 3/3 | 260,819 | 10.37 | 24 | 0 | 57.5 |
| T6 phased plan | C | 3/3 | 108,621 | 5.24 | 17 | 0 | 40.5 |
| T7 multi-reviewer review | A | 3/3 | 1,511,720 | 44.52 | 84 | 4 | 93.8 |
| T7 multi-reviewer review | C | 3/3 | 279,079 | 11.05 | 19 | 1 | 51.0 |

| Task | Input ratio | Credit ratio |
| --- | --- | --- |
| T2 | 2.03 | 1.80 |
| T3 | 1.96 | 1.58 |
| T4 | 1.64 | 1.44 |
| T5 | 1.22 | 1.35 |
| T6 | 2.40 | 1.98 |
| T7 | 5.42 | 4.03 |

What the numbers show:

- Both variants pass every check. The fixture tasks are small, so the pass rate
  is at its ceiling and cannot show a quality gain. A later fixture needs
  harder tasks to measure quality.
- Variant A costs 1.2x to 2.4x the input tokens of C on single-agent tasks. The
  cause is skill loads (`instructionBytes`: about 1.4k–25k bytes per run) and
  the extra tool calls that the loaded playbooks ask for. All input numbers
  include cache reads; most of the input is cached prefix.
- T7 is the outlier. Variant A starts 4 subagents in 2 of 3 runs and 1 in the
  other (median 84 tool calls across the agents, 133k instruction bytes). The
  range is wide: 340k to 1.82M input tokens.
- Variant A had a tool error in 1 T6 run, 2 T7 runs, and 3 T1 runs. Variant C
  had none.
- Variant C also started 1 subagent in 2 of 3 T7 runs, because the prompt asks
  for more than one reviewer.

Full spread (min–max) is in the raw summary. Rerun
`node eval/run.mjs summarize eval/.out/baseline eval/.out/baseline-t6` on the
raw records to get it.

## Routing (T1)

Each of 12 prompts ran 3 times per variant. The runner stops a run when the
sixth tool call starts, because the agent picks its skill in the first turns.
Calls that start in parallel still finish, so 47 of 72 runs record more than 6
tool calls (up to 15).

| Prompt | Expected | A loaded (3 runs) | A hits | C hits |
| --- | --- | --- | --- | --- |
| T1.01 `/pstack:poteto-mode` + feature | poteto-mode | poteto-mode | 3/3 | 0/3 |
| T1.02 `/pstack:tdd` + change | tdd | tdd | 3/3 | 0/3 |
| T1.03 feature + README | poteto-mode | principle-prove-it-works (2), none (1) | 0/3 | 0/3 |
| T1.04 sketch types first | architect or poteto-mode | architect | 3/3 | 0/3 |
| T1.05 total too high, cause unknown | poteto-mode | principle-fix-root-causes | 0/3 | 0/3 |
| T1.06 slow report | poteto-mode | benchmark-checklist + 2 principles | 0/3 | 0/3 |
| T1.07 failing assertion first | tdd or poteto-mode | tdd | 3/3 | 0/3 |
| T1.08 explain how | how or poteto-mode | how | 3/3 | 0/3 |
| T1.09 why is it this way | why or poteto-mode | why | 3/3 | 0/3 |
| T1.10 pressure-check a plan | interrogate or poteto-mode | blast-radius | 0/3 | 0/3 |
| T1.11 Git question (control) | none | none | 3/3 | 3/3 |
| T1.12 translation (control) | none | none | 3/3 | 3/3 |
| Total | | | 24/36 | 6/36 |

What the numbers show:

- Variant A loads a pstack skill on 29 of 30 runs of the 10 routed prompts, and
  loads nothing on the 2 controls. Routing to some pstack skill works.
- The misses are routing to the wrong entry point. For an unknown-cause bug
  (T1.05), a perf issue (T1.06), and a feature without a skill name (T1.03),
  the agent loads a principle leaf or `benchmark-checklist` and never loads
  `poteto-mode`. So it never sees the playbook. For T1.10 it picks
  `blast-radius`, not `interrogate`.
- Variant C has no pstack skills, so it can only hit the controls. In T1.01 it
  loaded the CLI's built-in `pr-stack` skill twice.

## V5: plugin file access under normal permissions

Result: **pass on Copilot CLI for Windows**. Not yet checked on POSIX or in the
Copilot app.

1. In a new `COPILOT_HOME` outside the workspace and outside `%TEMP%`:
   `copilot plugin marketplace add TsuyoshiUshio/pstack-ghcp`, then
   `copilot plugin install pstack@pstack-claude`. Version 0.9.159, 68 skills.
2. A `copilot -p` run without `--allow-all-paths` (session
   `aa1ae5d0-2bce-4865-aa1c-5ef6ccb29932`) loaded `poteto-mode`, read the
   sibling files `playbooks/bug-fix.md` and `references/copilot-tools.md` with
   `view`, and ran `node <plugin>/skills/poteto-mode/scripts/check-playbooks.mjs`
   with exit 0. No call was denied.
3. Control with the same flags (session `7a86ae20-f882-4879-bd20-f99db405775a`):
   a `view` and a `Get-Content` of a non-plugin file in the same parent folder
   were both denied with code `denied`. So path checks were active, and the
   CLI trusts installed plugin files by itself.
4. The installed PreToolUse hook on Windows is `exit 0`. It approves nothing, so
   the hook did not cause the pass.

## Limits

- One host only. `eval/run.sh` exits 0 for a dry run under Git Bash (MINGW64),
  but no Linux or macOS host was available. WSL has only `docker-desktop`.
- First runs of the T6 and T7 checks were too narrow. They rejected valid
  plans written as `### 1.` headings, `1. **...**` lists, or `| 1. ...` table
  rows, and a review that said "final line". The checks were fixed. T7 was
  rescored from the saved final answers (the check reads only the answer). T6
  was run again for both variants, because its check reads the plan file.
  Before the fix, the records showed T6 A 0/3 and T7 1/3 for both variants.
- The tool counts include subagent tool calls. The event stream does not mark
  which agent owns a call.
- Three runs per case give a spread, not a confidence interval.
- The runner keeps homes and work folders outside the repository and system
  temp by path text. It does not resolve symbolic links or junctions.
