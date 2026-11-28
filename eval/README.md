# Run the pstack baseline

Use Node.js, Git, and an authenticated Copilot CLI. The runner was verified with
Node 26 and Copilot CLI 1.0.118-1 on Windows. The wrappers forward all arguments:
use `./eval/run.ps1` in PowerShell or `./eval/run.sh` in a POSIX shell.

## Run a batch

1. Preview the commands without calling Copilot:

   ```sh
   node eval/run.mjs run --tasks all --variants B,C --reps 1 --dry-run
   ```

2. Run the paid batch when you are ready:

   ```sh
   node eval/run.mjs run --tasks all --variants B,C --reps 3 --jobs 3
   ```

3. Print Markdown for one or more run directories:

   ```sh
   node eval/run.mjs summarize eval/.out/<run-id>
   ```

Each live case is a paid request. The batch also sends one minimal overhead
prompt per variant unless you pass `--no-overhead`. Start with `--reps 1` or
limit the run with `--tasks T2,T3` or `--cases T1.11`. The defaults are all
tasks and variants, three repetitions, three workers, `gpt-6.2-sol`, `medium`
effort, and a 30-minute timeout. Change them with `--reps`, `--jobs`, `--model`,
`--effort`, and `--timeout-min`. Leave `SANDBOX_PR_URL` unset to skip T8.

Variant A installs `pstack@pstack-claude` from the marketplace. It records the
baseline and works only while the marketplace still has that plugin. Variant B
installs `pstack-ghcp@pstack-ghcp` from the same marketplace. Before the
pstack-ghcp branch is on main, install B yourself into `<homes>/B` from a
branch, and the runner uses that install:
`copilot plugin marketplace add https://github.com/TsuyoshiUshio/pstack-ghcp.git#<branch>`,
then `copilot plugin install pstack-ghcp@pstack-ghcp`, with `COPILOT_HOME`
set to `<homes>/B`. Variant L loads `plugins/pstack-ghcp` from this checkout
with `--plugin-dir`. Use L to try local edits. Variant C installs nothing. Each
variant uses its own `COPILOT_HOME` under `~/.copilot-variants`. On Windows the runner resolves the Node loader behind `copilot.cmd`. Set
`COPILOT_BIN` to use another executable or JavaScript loader.

Cases run in fresh Git repositories under `~/ledger-work`. The runner removes
them after the check unless you pass `--keep`. Use `--homes` and `--work` on
`run` to change the roots. Keep both outside the repository and system temp.
`clean` removes marked case directories. Pass `--work` to clean a custom work
root. `clean --homes` also removes the variant homes under `~/.copilot-variants`.

## Read the records

The runner prints the run directory and writes `records.jsonl` there. Each live
case has `events.jsonl`, `stderr.txt`, `final.md`, and `record.json`. Copilot
writes `usage.json` when it finishes reporting usage. Dry runs and skipped
cases only have `record.json`. Use `--run-id` to name a new run directory.

- **Tokens and cost.** Token counts sum the top-level per-model usage. The
  record includes input, output, cache reads and writes, and reasoning tokens.
  AI credits use `totalNanoAiu / 1e9`. Premium requests come from the result.
  Overhead is the input count for `Reply with the single word OK.` in an empty
  directory. An unavailable metric is `null`, not zero.
- **Tools and subagents.** Counts use all tool starts in the stream because
  agent ownership is not established by the event schema. Tool errors come
  from failed completions. Agent types come from `task` calls. Subagent models
  come from non-main agent usage entries.
- **Wall time.** Elapsed time for the Copilot process, excluding setup and
  checks. The T1 cap requests termination at the sixth tool start. Events
  already in transit can still arrive. A truncated case has no `usage.json`, so
  the runner sums the `session.usage_record` events in the variant's session log.
- **Instructions and routing.** Instruction bytes add reported skill content
  lengths, built-in Copilot skills included, and characters returned by `view`
  inside the variant's plugin root.
  Routing uses `skill` tool calls that complete without error, not the startup
  skill catalog. A T1 case
  hits if any expected skill loads, or if none loads for `expect=none`.
- **Pass rate.** T1 uses routing hits. Other tasks use their check result.
  Skips and run errors are shown separately. Summary ranges are min to max,
  with the median first. A failed check does not change the runner's exit code;
  a runner error does.
