### Visual parity

**You own pixel-exact equivalence. The baseline is the spec. You do not touch it.** Equivalence is verified by image diff, not by eye.

1. Establish the baseline first, before any migration: a visual regression harness that screenshots the current component across its states, plus the target when matching two implementations. No baseline, no parity claim. A blocking prerequisite, not a follow-up.
2. Anti-shortcut clauses, stated and held: no harness modifications, no baseline tampering, no component restructuring to make a diff pass. If the baseline looks wrong, stop and ask, don't edit it.
3. Migrate one component at a time. Parallelize across worktrees, one owner per component (the [Separate Before Serializing Shared State](../principles/separate-before-serializing-shared-state.md) principle). Shared primitives migrate first as a blocking phase. Create each worktree with `git worktree add <absolute-path> -b <delegate-branch> <base>`. Dispatch the owners with `task` and `agent_type: "pstack-ghcp:worker"`. Give each owner its absolute worktree path.
4. Use the [UI checks in poteto-mode](../SKILL.md#non-negotiables) to capture each component on the matching surface. Compare the capture to its baseline with an image diff. A nonzero diff is a fail. Investigate the pixel delta. Repeat the check for each component until the diff is zero. For recurring checks, use `save_session_automation` on this session in the Copilot app. On the CLI, re-run the check yourself on each turn or ask the user to re-invoke the step. Record the cadence in the decision trail.
5. Run **Opening a PR** per component or per safe batch.

**Reply:** components migrated, the diff result for each, the baseline harness location, what's left.
