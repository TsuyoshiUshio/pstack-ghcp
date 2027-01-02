# CHANGES

This file is the release changelog, with one `## <version> - <title>` entry for each release, newest first. The history before the fork, up to 0.9.159, is in the [pstack-claude changelog](https://github.com/michael-denyer/pstack-claude/blob/b15f9d8cc5400f12a9cd1d7756894eccff7532f9/CHANGES.md).

## 0.10.3 - Windows transcript lookup and review safeguards

- [#24](https://github.com/TsuyoshiUshio/pstack-ghcp/pull/24) fixes `reflect` transcript lookup on Windows when session paths use extended-length prefixes, and adds Windows regression coverage.
- [#25](https://github.com/TsuyoshiUshio/pstack-ghcp/pull/25) makes `thermos` verify contract parity and failure-path reachability before forwarding speculative findings, and audit and re-review fix commits or disclose when they were not re-reviewed.
- [#26](https://github.com/TsuyoshiUshio/pstack-ghcp/pull/26) requires `poteto-mode` investigations to inspect the owning code and history before calling concurrency, locking, lifecycle, or ownership changes low-risk.
- [#22](https://github.com/TsuyoshiUshio/pstack-ghcp/pull/22) simplifies the repository's upstream-port workflow, adds an independent port self-review and an upstream-release skill, and requires upstream links in release notes.
- [#23](https://github.com/TsuyoshiUshio/pstack-ghcp/pull/23) changes the upstream-check schedule from weekly to every three calendar days.

## 0.10.2 - No-prose skill and stricter eval controls

Ports upstream pstack [`398a438...e47f6af`](https://github.com/cursor/plugins/compare/398a4386fc824cb5e5aa538b156fccc93c73857a...e47f6af1606775691aa53350127c70f156b16fd4), from upstream PR [cursor/plugins#1422](https://github.com/cursor/plugins/pull/1422).

- [`aa9d1df`](https://github.com/cursor/plugins/commit/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb) adds `/pstack-ghcp:no-prose`. It audits agent-facing docs, instructions, and skills, replaces enforceable claims with code, types, lints, or tests, and deletes prose that fails a blinded ablation.
- [`aa9d1df`](https://github.com/cursor/plugins/commit/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb) extends the `poteto-mode` Eval playbook with change-scaled sizing, preregistration, control and negative-control arms, ablation, repeat trials, deterministic checks before the judge, swapped-order pairwise judging, and contamination audits.
- This fork only: the Eval playbook now applies `BLOCKED: panel diversity` to distinct model seats, not to control arms or repeat trials on one seat. It also records `BLOCKED: independent judge` when the judge shares your model family, which carries over the upstream rule that the judge comes from another vendor.
- [`aa9d1df`](https://github.com/cursor/plugins/commit/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb) adds `/pstack-ghcp:no-prose` and `/pstack-ghcp:reframe` prompts to `poteto-help`, and lists `no-prose` in the reference.

## 0.10.1 - Lean 4 proof charts

- [`4d5593e`](https://github.com/cursor/plugins/commit/4d5593ed7f5d978ab643800443aad3d8c131d289) adds Lean 4 lemma and proof charts to `/pstack-ghcp:statechart`. The report flags proof gaps, failing steps, open goals, native computation, and custom axioms.
- [`eb55343`](https://github.com/cursor/plugins/commit/eb55343ae3a4756eb49fee9367d1e870992414b4) shortens the statechart instructions and groups them by TLA+ and Lean 4 workflow.

## 0.10.0 - pstack-ghcp, a GitHub Copilot-only fork of pstack-claude

This release is a breaking change. pstack-ghcp supports only the GitHub Copilot CLI and the Copilot app. It has a new plugin ID, a new skill prefix, and no setup step. To move from pstack-claude, see [Migrating from pstack-claude](README.md#migrating-from-pstack-claude).

- **Install and names.** Install with `copilot plugin marketplace add TsuyoshiUshio/pstack-ghcp` and `copilot plugin install pstack-ghcp@pstack-ghcp`. The marketplace is `.github/plugin/marketplace.json`, and the plugin is in `plugins/pstack-ghcp/`. Skills are `/pstack-ghcp:<name>`, and agents are `pstack-ghcp:<name>`.
- **Other runtimes removed.** The builds, manifests, platform mappings, tools, and tests for Claude Code, Codex, Pi, Muse, OMP, Kimi, Grok, OpenCode, Antigravity, MiniMax, and DeepSeek are gone. The generator and the upstream sync are gone too. `tools/validate.mjs` replaces them and checks the plugin layout with Node only.
- **Role agents replace the model sheet.** `/setup-pstack`, `pstack-models.md`, and `models.json` are gone. Each role has an agent in `plugins/pstack-ghcp/agents/` with its model and reasoning effort in frontmatter. The skills dispatch the role agent and never give a model. Change a role with `/subagents`. A panel with two seats from one vendor family stops with `BLOCKED: panel diversity`.
- **Hooks removed.** The SessionStart hook and the PreToolUse hook are gone. Skill descriptions now route the work. A named or specialist skill has precedence over `poteto-mode`, and `poteto-mode` stays ahead of a skill that covers only part of a task.
- **Copilot-native skills.** `poteto-mode/SKILL.md` is a router of 9216 bytes or less. The operator rules from `worker.md` are in the writer agents. The skills and playbooks use Copilot tools (`task`, `skill`, `sql`, `ask_user`) and Copilot session state directly, with no platform mapping file.
- **Watch-pr in Node.** The watch-pr policy is plain Node, and the Bun `watch-pr` and `ship-pr` scripts are gone. The policy fails closed on cancelled checks, reads the live base tip, counts check suites with no runs, waits on the whole stack, treats the Code Review Gate as a merge gate, pages review threads, and keeps to its deadline. The babysit, shipping, session pickup, and worktree cleanup playbooks use it. `worktree-audit` scans only Copilot session state.
- **Principles moved.** The `principle-*` skills are gone. The principles are files in `poteto-mode/principles/`, and `tools/validate.mjs` checks that each principle file and link resolves.
- **Project playbook patches removed.** `poteto-mode` no longer reads `.agents/playbooks/` or `~/.agents/playbooks/`, and `check-playbooks.mjs` is gone. To change a playbook, copy the skill to `.github/skills/poteto-mode/` in your repository and edit the copy. A project skill has precedence over a plugin skill with the same name.
- **Docs and checks.** The README, reference, contributing guide, glossary, notice, security policy, and issue templates describe only pstack-ghcp. `tools/validate.mjs` now checks the relative links in the root documents, `docs/`, and `.github/` too.
- **Baseline.** `eval/` runs a set of tasks in isolated Copilot CLI sessions and records the pstack-claude baseline.
