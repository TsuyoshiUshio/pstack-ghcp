---
name: swarm
description: "Fan out N parallel workers, drain them, and return one report. Use for /swarm, 'swarm this', or parallel coverage, races, gauntlets, and exploration."
---

# Swarm

## Start

Use `sql` to open a todolist in `todos` with one entry per phase before launching anything.

1. Frame
2. Fan out
3. Aggregate
4. Report

## Phase A: Frame

1. State the done predicate and the artifact or report the swarm must return.
2. Choose the shape. Partition into slices, race N workers on identical briefs, or mix both. For a race or mixed shape, declare `first pass`, `rank all`, or `best-of` before spawning.
3. Assign `pstack-ghcp:worker` to each worker. For a model race, give each arm a different panel agent from [Agents](#agents) and name each arm's agent up front.
4. Give each worker its own worktree. A `task` subagent starts in the parent's directory and branch. Run `git worktree add <absolute-path> -b <branch> <base>` in the shell for each worker. Uncommitted changes do not follow the worker into its worktree. When workers verify or measure commits, each brief names the exact SHAs. A measurement brief also names the method (sample count, what one sample is, order). The worker records both in its result.

## Phase B: Fan out

In one response, make one `task` call per worker with the `agent_type` from step 3, `mode: "background"`, a `name`, and a `prompt`. Give each worker the absolute path to its worktree in the prompt. Tell it to work only there.

When a worker must start from a non-default branch, use that branch as the base for its worktree.

Every brief stands alone. Include the goal, scope, exact slice or race arm, how to verify, and what to report. Reports use `PASS`, `ISSUES`, or `BLOCKED` with evidence. A worker that can prove a defect reports `ISSUES` and lists every issue it can prove, not only the first.

If a worker drops out, proceed with N-1 and note it.

## Phase C: Aggregate

Use `read_agent` once per worker after its completion notification. Drop a result that does not record the SHAs and method its brief names, and respawn that worker once. After a second miss, record a gap. A gap does not count as a pass. For coverage, every required slice needs a result. For a race, apply the selection rule declared up front. Use first pass, rank all, or best-of. Do not paste raw worker dumps.

## Phase D: Report

Return one consolidated in-chat report with a result table, issue one-liners, gaps or dropouts, and the race rule when used.

## Agents

Each role runs as a plugin agent that sets its own model and reasoning effort in its frontmatter. Dispatch it by `agent_type` and never pass `model` or `reasoning_effort`, so a `/subagents` override from the user applies. To change a role's model, the user runs `/subagents`.

- swarm workers: `pstack-ghcp:worker`
- swarm race arms: `pstack-ghcp:panel-1`, `pstack-ghcp:panel-2`, `pstack-ghcp:panel-3`
