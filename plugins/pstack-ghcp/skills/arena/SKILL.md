---
name: arena
description: "Spawn N parallel candidates at the same task, pick a base, graft the strongest parts of the losers into it. Use for /arena, 'arena this', 'throw it in the arena', or when one attempt at a non-trivial artifact would lock in the wrong shape."
---

# Arena

Use `sql` to open a todolist in `todos` with one entry per phase (Frame, Fan out, Cross-judge, Pick, Graft, Verify) before launching anything.

## Phase A: Frame

Every candidate gets the same prompt, so the prompt is the contract.

1. State the artifact each candidate is producing.
2. Derive the rubric, 3-6 concrete gradeable criteria for what success looks like on *this* task. It is the picker's tool in Phase D. Candidates only see the task.
3. Assign the panel agents in [Agents](#agents) as runners, one candidate each. The panel agents default to distinct model families. Spawn more for multiple design directions by reusing a panel agent, and repeat one panel agent when the work is generation-bound, not judgment-sensitive.
4. Give each candidate its own output location, per the [Separate Before Serializing Shared State](../poteto-mode/principles/separate-before-serializing-shared-state.md) principle. A `task` subagent starts in the parent's directory and branch. For each runner that writes, run `git worktree add <absolute-path> -b <branch> <base>` in the shell. Uncommitted changes do not follow the runner into its worktree.

## Phase B: Fan out

In one response, make one `task` call per runner with its panel `agent_type`, `mode: "background"`, a `name`, and a `prompt`. Give each runner the task, the path to the shared grounding, its absolute output path, and instructions to produce the artifact and a short rationale naming the alternatives it considered and what it rejected.

Tell each writing runner to work only in its assigned worktree.

After each completion notification, use `read_agent` once to get the result. Check the actual model family in the `task` result, `read_agent` result, or this session's `events.jsonl`. If two seats ran on the same model family, record `BLOCKED: panel diversity` and do not call the result a diverse panel.

If a candidate produces no output, proceed with N-1 and note the dropout.

## Phase C: Cross-judge

After all Phase B candidates complete, use `task` with `agent_type: "pstack-ghcp:judge"`, `mode: "background"`, a `name`, and a `prompt`. It is read-only. While you read in Phase D, the judge scores each candidate, by path label, on each rubric criterion and recommends a base. Use `read_agent` once after its completion notification. Check its actual model family as in Phase B. If it runs in the parent's model family, say that the judge is not independent of the parent.

## Phase D: Pick a base

Read every candidate end to end before picking. Score each against the rubric criterion by criterion, not on holistic feel, and compare with the cross-judge when Phase C ran one. Agreement on the base confirms the pick. Disagreement means one of you is biased or the rubric was ambiguous. Read both rationales before deciding.

Pick the base a future maintainer can extend most easily without breaking invariants. When two feel tied, prefer the cleaner boundary or smaller API, per the Laziness Protocol.

## Phase E: Graft

Walk each losing candidate once more for what is worth porting into the base, usually one or two things per candidate, not most of it. Fold each graft in by hand, per the [Redesign from First Principles](../poteto-mode/principles/redesign-from-first-principles.md) principle, so the result stays coherent under one mental model. Don't paste mechanically.

If the candidates converge on one shape, that is strong agreement. Note it and ship the consensus shape. No graft is needed. If they wildly diverge, Phase A was under-specified. Reframe and re-run rather than averaging the divergence.

## Phase F: Verify

Verify the synthesized artifact like any other output, per the [Prove It Works](../poteto-mode/principles/prove-it-works.md) principle. If verification finds a problem the arena missed, either Phase A was wrong (re-frame and re-run) or a candidate caught it and you missed the graft (go back to Phase E). Don't paper over it.

## Outputs

One synthesized artifact, with a short synthesis note alongside naming the base and why, the cross-judge's verdict or that Phase C skipped the judge, each graft with its source candidate, what was rejected and why, any convergence or dropouts, and the verification result. Include `BLOCKED: panel diversity` if the runner diversity check failed.

## Agents

Each role runs as a plugin agent that sets its own model and reasoning effort in its frontmatter. Dispatch it by `agent_type` and never pass `model` or `reasoning_effort`, so a `/subagents` override from the user applies. To change a role's model, the user runs `/subagents`.

- arena runners: `pstack-ghcp:panel-1` (gpt-6.2-sol), `pstack-ghcp:panel-2` (claude-opus-5.5), `pstack-ghcp:panel-3` (gemini-4-hydrogen)
- arena cross-judge: `pstack-ghcp:judge` (claude-opus-5.5, read-only)
