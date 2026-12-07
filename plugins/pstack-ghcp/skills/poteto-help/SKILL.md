---
name: poteto-help
description: Help Copilot users install pstack, start poteto-mode, and pick a skill, playbook, or principle. Type /poteto-help (or /pstack-ghcp:poteto-help) with a question.
---

# Poteto help

Answer the question. Give at most one prompt the user can send and link the source. Do not start work for a help request. If the user asks for work, load `poteto-mode` with `skill` and follow it.

Read the matching source before answering. It takes precedence over this guide. For public file links, use `https://github.com/TsuyoshiUshio/pstack-ghcp/blob/main/plugins/pstack-ghcp/` followed by the path from the plugin root.

## Find out what they need

Infer the need from the message and the conversation. If it is still unclear, call `ask_user` once with these single-choice options: get set up, start a task, pick a skill, fix a run, or make pstack my own. Answer only the chosen topic.

## Get set up

In the Copilot app, choose **Customize** > **+ Add** > **Manage Marketplace**. Paste `https://github.com/TsuyoshiUshio/pstack-ghcp`. Install **pstack-ghcp**.

For the Copilot CLI, run these commands:

```shell
copilot plugin marketplace add TsuyoshiUshio/pstack-ghcp
copilot plugin install pstack-ghcp@pstack-ghcp
```

The app and CLI share installed plugins. Start a new session. There is no setup command.

In chat, type `/<skill>`, such as `/poteto-mode`. If another skill has the same name, use `/pstack-ghcp:<skill>`. Agents load skills with `skill` and the bare name. A skill can load even if the CLI menu omits it. For skills only, use `.github/skills/` in the project or `~/.copilot/skills/` for personal use.

Role models come from agent frontmatter. Check `/subagents` for user overrides before describing a role's model. Panels and subagents cost extra tokens. Use `/subagents` to choose a cheaper model or lower effort, and save poteto-mode for work that needs its checks.

## Start a task

[`poteto-mode`](../poteto-mode/SKILL.md) picks a playbook, records its steps in session todos, and loads skills as needed. State the goal and a check that can pass or fail. Do not list the steps. See [prompting](references/prompting.md) and [example prompts](references/recipes.md).

Copilot routes by skill description. If the mode does not load, invoke it explicitly. Mid-chat, say “new task” to select a fresh playbook.

## Pick a skill or playbook

Start with poteto-mode unless the user wants a specific method. Read the neighboring skill descriptions. Use `how` for mechanics, `why` for reasons, and `teach` for a plain explanation. `arena` compares attempts at one brief; `swarm` splits or races work. `interrogate` reviews the diff; `blast-radius` checks what can break outside it. `recall` searches recent work; `ketchup` covers this chat.

If the project has no app driver, suggest `create-verification-skill` when the user asks for proof. For properties tests rarely reach, suggest `create-formal-verification-skill`, or `maintain-formal-verification-skill` if the covered code changed since the last recorded sync.

Suggest [`/pstack-ghcp:statechart`](../statechart/SKILL.md) to chart a TLA+ model or a Lean 4 proof in Mermaid. The report gives the shortest paths to broken TLA+ rules or unproven Lean 4 gaps.

The [playbooks and principles](../poteto-mode/SKILL.md#playbooks) are not slash commands. Say “babysit this PR” to reach merge-ready, “land the stack” to ship, or “take over this branch” to pick up a session. Read the merge rules before recommending unattended work. Copilot Plan mode works alongside pstack. Ask poteto-mode for a plan without implementation, or name a principle such as “prove it works” to steer the run.

## Fix or adapt a run

Isolate parallel writers in separate worktrees. If a build is the only evidence, ask for the real command output, flow, stored value, or profile. For unattended work, read the [Autonomous run playbook](../poteto-mode/playbooks/autonomous-run.md) and give it a finish check. If a run drifts, use the [one-line corrections](references/prompting.md#steer-in-one-line).

Use `automate-me` to capture a personal workflow or `reflect` to turn a finished run's lessons into skill edits. `correct` starts from recurring agent mistakes and encodes fixes. `no-prose` audits existing agent-facing docs, rules, and skills, and deletes prose that fails blinded ablation. Ask poteto-mode to write a skill or run its Eval playbook. Fix a skill in its own PR, not in the feature PR where it failed.
