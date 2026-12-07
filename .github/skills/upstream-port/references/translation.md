# Cursor to Copilot translation

These rules come from a diff of upstream `cursor/plugins/pstack` at `ca782ed` against this repository. Apply each rule that the ported text needs. When a rule and the local file disagree, follow the local file.

## Paths

| Upstream `pstack/` path | Local path |
|---|---|
| `skills/<name>/...` | `plugins/pstack-ghcp/skills/<name>/...` |
| `skills/principle-<name>/SKILL.md` | `plugins/pstack-ghcp/skills/poteto-mode/principles/<name>.md`, a plain Markdown file with no frontmatter. `principle-sequence-verifiable-units` is `sequence-work-into-verifiable-units.md`. |
| `agents/<name>.md` | `plugins/pstack-ghcp/agents/<name>.agent.md` |
| `README.md` | `plugins/pstack-ghcp/README.md` |

Do not port these: `.cursor-plugin/`, `plugin.json`, `automations/`, `skills/setup-pstack/`, `skills/poteto-mode/worker.md`, `skills/poteto-mode/scripts/watch-pr/`, `bootstrap.ts`, and the `package.json` and `bun.lock` beside them, and `worktree-audit.sh`. This repository replaced each of them. If an upstream change to one of them fixes a bug, port the fix to the replacement that the issue names.

## Skill frontmatter

- Delete `disable-model-invocation: true`.
- Write a skill name in a description or a usage line as `/pstack-ghcp:<name>`, not `/<name>`.

## Tools and dispatch

| Upstream text | Local text |
|---|---|
| A todolist | `sql` with the `todos` table |
| Spawn a subagent, Task tool, `subagent_type: generalPurpose` | `task` with `agent_type` set to a role agent, `mode: "background"`, a `name`, and a `prompt` |
| `run_in_background: true` | `mode: "background"` |
| Read the result of a subagent | `read_agent` once after the completion notification |
| `environment: "cloud"`, `cloud_base_branch` | a worktree from `git worktree add <absolute-path> -b <branch> <base>` |
| Ask the user, AskQuestion | `ask_user` |
| Run the **name** skill | load `name` with `skill` |
| A model slug, the `pstack-models` sheet, `~/.cursor/rules/pstack-models.mdc` | the role agent from the Agents table. Never tell the agent to pass `model` or `reasoning_effort`. `tools/validate.mjs` checks this. |

Role agents are `pstack-ghcp:worker`, `pstack-ghcp:deep-worker`, `pstack-ghcp:judge`, `pstack-ghcp:panel-1` to `-3`, `pstack-ghcp:comment-sicko`, and the two thermo-nuclear subagents. See `plugins/pstack-ghcp/agents/`.

## Session state

| Upstream text | Local text |
|---|---|
| `~/.cursor/projects/<slug>/agent-transcripts/<uuid>/<uuid>.jsonl` | `${COPILOT_HOME:-~/.copilot}/session-state/<session-id>/events.jsonl`, with `workspace.yaml` to match the workspace |
| The Cursor app, a Cursor Project worker | the Copilot app, a Copilot CLI session |

## Scripts

- New scripts for the plugin are Node `.mjs` files with no dependencies. The `statechart` scripts are the exception. They are TypeScript with their own `package.json`, and they run on Node.
- Keep the local renames in `statechart/scripts`. Here a TLA+ config section field is `keyword`, the value key function is `valueKey`, and a map lookup argument is `k`. Child processes get their environment from `childEnv()` in `run.ts`, never `process.env` whole. Port new upstream code to the local names.
- Credentials, tokens, and URLs with a secret in them stay out of the plugin. The gitleaks and HOL plugin scanner jobs run on every PR.

## Docs

- Upstream `README.md` changes go to `plugins/pstack-ghcp/README.md` only when the text is true for Copilot. The root `README.md` and `docs/` are written for this fork. Update them by hand when a ported feature needs a user-facing note.
- A new reference file under a skill keeps the upstream text, with the rules above applied.

## Check

Search the files you changed for these terms. Fix every hit that is not a quote of upstream.

```shell
git grep -n -E 'disable-model-invocation|~/\.cursor|\.cursor/|\bCursor\b|cursor\.com|\.mdc\b|agent-transcripts|subagent_type|generalPurpose|run_in_background|Task tool|AskQuestion|TodoWrite|pstack-models|setup-pstack|cloud_base_branch' -- <changed files>
```
