---
name: thermos
description: "Launch both thermo-nuclear review subagents in parallel, then synthesize their findings. Use for thermos, double thermo review, or combined bug/security and code-quality branch audits."
---

# Thermos

Run the two thermo review passes as async background subagents in parallel, then synthesize their results.

## Workflow

1. Determine the review scope from the user request, PR, current branch, or relevant changed files.
2. Gather the diff and any file/context excerpts needed for reviewers to evaluate the change without guessing.
3. Make both `task` calls in one response. Give each `mode: "background"`, a `name`, a `prompt`, and its `agent_type`:
   - `agent_type: "pstack-ghcp:thermo-nuclear-review-subagent"` for bugs, breakages, security, devex regressions, feature-flag leaks, and other branch-audit risks.
   - `agent_type: "pstack-ghcp:thermo-nuclear-code-quality-review-subagent"` for maintainability, structure, file-size growth, spaghetti, abstractions, and codebase-health risks.

4. Include the same scoped diff and file contents in both prompts. Ask each subagent to return prioritized findings with file references and evidence.
5. Use `read_agent` once per reviewer after its completion notification. After both finish, synthesize the results with findings first, deduplicated across reviewers. Weight overlapping findings more heavily, resolve disagreements with your own judgment, and keep summaries brief. Before forwarding a reviewer's "extract shared abstraction" or "expand test matrix" recommendation, verify that compared call sites share the same contract and that claimed failure modes are reachable in the real implementation; downgrade or drop speculative refactors and redundant test matrices during synthesis.
6. When applying fixes that add new guards, branches, or state transitions in response to review findings, verify each new branch for reachability and error-reporting consistency so unreachable invariants do not become silent early returns. Re-run a focused review pass on non-trivial fix commits, or state explicitly that the fix iteration was not re-reviewed.

If individual background summaries are already visible to the user, do not restate them wholesale. Surface the unified verdict, the highest-signal findings, and any remaining uncertainty.

## Agents

Each role runs as a plugin agent that sets its own model and reasoning effort in its frontmatter. Dispatch it by `agent_type` and never pass `model` or `reasoning_effort`, so a `/subagents` override from the user applies. To change a role's model, the user runs `/subagents`.

- thermos reviewers: `pstack-ghcp:thermo-nuclear-review-subagent` and `pstack-ghcp:thermo-nuclear-code-quality-review-subagent`
