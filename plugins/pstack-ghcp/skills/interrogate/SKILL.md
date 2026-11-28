---
name: interrogate
description: "Use for \"interrogate\", \"adversarial review\", \"multi-model review\", \"challenge this\", \"stress test this code\", \"find blind spots\", or \"tear this apart\". Adversaries try to break a change or design, and only findings proven by a run survive."
---

# Interrogate

Adversaries try to break a change or a design. A finding survives only when a run proves it. Report the findings. Do not apply fixes.

## Frame

The scope is what the user names. Otherwise it is the branch diff from its merge base with the base branch, through the working tree. State the intent with the **in-your-own-words** skill, from the user's message, the commits, and the PR description. Use `ask_user` when the intent is unclear.

## Fan out

Load `arena` with `skill`. Follow Phase A steps 3 and 4 and Phase B. Use one background `task` call per adversary with its panel `agent_type` from [Agents](#agents). Copy the scope's uncommitted changes into each worktree. In place of the arena task and rationale, give each adversary the scope, the intent, and this brief:

> Break this change. Prove each finding with a run against the real code, such as a failing test, a repro script, or command output that shows the wrong behavior. For a design or plan, run a prototype or probe the current tree. Keep repros in your own worktree. Report each finding with a title, the exact command, the output it printed, and the output the intent requires. Leave out anything you did not run. That covers style, naming, structure, and risks that need a future change to matter. No findings is a valid result.

Check the model family each adversary actually ran on as in arena Phase B. If two seats share a model family, record `BLOCKED: panel diversity` in the verdict and do not call the panel diverse or independent.

## Verify

Verify each finding per arena Phase F by rerunning its command. Keep a finding when the output shows the failure and the failure breaks the intent. Drop the rest. Merge findings that share a root cause.

Skip arena Phases C, D, and E. Adversaries find different failures, so the verdict keeps every verified finding, not one adversary's list.

## Output

- **Intent**: the restatement.
- **Findings**: for each verified finding, the command, its output, how it breaks the intent, and the adversaries that found it. Say "no verified findings" when none survive.
- **Dropped**: for each adversary, the count of dropped findings and why.

## Agents

Each role runs as a plugin agent that sets its own model and reasoning effort in its frontmatter. Dispatch it by `agent_type` and never pass `model` or `reasoning_effort`, so a `/subagents` override from the user applies. To change a role's model, the user runs `/subagents`.

- interrogate reviewers: `pstack-ghcp:panel-1`, `pstack-ghcp:panel-2`, `pstack-ghcp:panel-3`
