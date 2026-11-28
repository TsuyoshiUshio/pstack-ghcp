---
name: deslop
description: Remove AI-generated code slop and clean up code style
---

# Remove AI code slop

Check the diff against the branch's base and remove AI-generated slop introduced in the branch. The base is the PR's base branch, else the branch this one was cut from, else the repository's default branch. Include uncommitted changes.

## Focus Areas

- Extra comments that are unnecessary or inconsistent with local style
- Defensive checks or try/catch blocks that are abnormal for trusted code paths
- Casts to `any` used only to bypass type issues
- Deeply nested code that should be simplified with early returns
- Other patterns inconsistent with the file and surrounding codebase

## Guardrails

- Keep behavior unchanged unless fixing a clear bug.
- Prefer minimal, focused edits over broad rewrites.
- After editing, rerun the checks that verified the change, such as tests and type checks, and report their results. For UI work, use the project's `verify` skill at `.github/skills/verify/` if it exists. Otherwise, use the Copilot app's `browser` canvas or other browser automation. If you cannot drive the UI, give the user one concrete manual check. Do not claim the work is done without observing the UI.
- Revert any edit whose check fails.
- Keep the final summary concise (1-3 sentences).
