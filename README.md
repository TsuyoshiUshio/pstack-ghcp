# pstack-ghcp

pstack-ghcp is a skill stack for the GitHub Copilot CLI and the GitHub Copilot app. It comes from Lauren Tan's [pstack](https://github.com/cursor/plugins/tree/main/pstack), an opinionated Cursor skill stack, through Michael Denyer's multi-harness port [pstack-claude](https://github.com/michael-denyer/pstack-claude). This fork supports Copilot only. The skills use Copilot tool names, the role agents set their models in frontmatter, and the plugin has no hooks.

Tell `poteto-mode` your goal. It selects the workflow that fits the task, and it keeps your code concise, simple, and verified.

## Install

The Copilot CLI and the Copilot app share installed plugins. The steps below were done on Copilot CLI 1.0.118-2.

```shell
copilot plugin marketplace add TsuyoshiUshio/pstack-ghcp
copilot plugin install pstack-ghcp@pstack-ghcp
```

To try a local checkout, give its absolute path to `copilot plugin marketplace add`.

Type a skill as `/pstack-ghcp:<name>`, for example `/pstack-ghcp:poteto-mode`. The agent can also load a skill by its name. The role agents have the plugin prefix, for example `pstack-ghcp:worker` and `pstack-ghcp:panel-1`.

## Getting started

```text
/pstack-ghcp:poteto-mode Fix the search filter that resets when I change pages.
```

For a bug, `poteto-mode` reproduces the failure, uses `how` and `why` to find the cause, delegates the fix to a role agent, and then runs the failing case again. If the fix crosses a function boundary, it uses `architect` before the implementation. You get the fix and the failing and passing evidence.

A localized bug with a demonstrated cause can use the [focused-fix exception](plugins/pstack-ghcp/skills/poteto-mode/playbooks/bug-fix.md#focused-fix-exception). Reproduction, verification, and the required independent review still apply.

[Other playbooks](plugins/pstack-ghcp/skills/poteto-mode/SKILL.md#playbooks) cover features, refactoring, performance, investigation, prototypes, pull request monitoring, shipping, and multi-phase plans.

## Models

Each role agent in [`plugins/pstack-ghcp/agents/`](plugins/pstack-ghcp/agents/) sets its default `model` and `reasoningEffort` in frontmatter. The skills dispatch by agent name and do not give a model. To change the model of a role, use `/subagents` in Copilot.

The three panel agents (`panel-1`, `panel-2`, and `panel-3`) use models from three different vendors by default. A review or design panel needs that diversity. If you give two panel seats models from one vendor family, the panel stops with `BLOCKED: panel diversity`.

If your account cannot use a default model, Copilot uses the session model for that agent.

## Migrating from pstack-claude

Do these steps if you used `pstack@pstack-claude` on Copilot before.

1. Remove the old plugin and marketplace:

   ```shell
   copilot plugin uninstall pstack@pstack-claude
   copilot plugin marketplace remove pstack-claude
   ```

2. Install pstack-ghcp as [Install](#install) shows.

These items changed:

| Before (pstack-claude) | Now (pstack-ghcp) |
| --- | --- |
| `/setup-pstack` writes `pstack-models.md`, the model sheet. | Removed. Each role agent sets its default model in frontmatter. Use `/subagents` to change one role. You can delete your old `pstack-models.md`. |
| A SessionStart hook sends tasks to `poteto-mode`. `PSTACK_SESSION_HOOK=off` turns it off. | Removed. The plugin has no hooks. Type `/pstack-ghcp:poteto-mode`, or ask for it by name. |
| A PreToolUse hook approves reads in the plugin folder. | Removed. Copilot asks for permission as it does for other plugins. |
| `/principle-<title>` skills, such as `/principle-prove-it-works`. | Removed. The principles are files in [`poteto-mode/principles/`](plugins/pstack-ghcp/skills/poteto-mode/principles/), and `poteto-mode` reads them. |
| Project playbooks in `.agents/playbooks/` change bundled steps with `**After**` and `**Before**` items. | Removed. Put a skill with the same name in your repository. It replaces the plugin skill. See the example below. |
| The `watch-pr` and `ship-pr` scripts need Bun. | The pull request scripts run on Node. You need Bun only to run the repository tests. |
| Skills are `/pstack:<name>`. Agents are `pstack:worker` and `pstack:poteto-agent`. | Skills are `/pstack-ghcp:<name>`. The agents are role agents, such as `pstack-ghcp:worker` and `pstack-ghcp:judge`. |

If you change a role with `/subagents`, examine the panel seats. When two seats use one vendor family, the panel gate stops with `BLOCKED: panel diversity`.

### Example: replace a project playbook

Before, `.agents/playbooks/bug-fix.md` added one step to the bundled Bug fix playbook:

```markdown
---
extends: bug-fix
when: Fixing a bug in this repository.
---

- **After** "Reproduce it yourself on the matching surface" add: Run `make repro` and attach its output.
```

Now, copy the plugin skill into your repository and change it there. Copilot uses a repository skill before a plugin skill that has the same name.

1. Copy `plugins/pstack-ghcp/skills/poteto-mode/` from this repository to `.github/skills/poteto-mode/` in your repository.
2. In `.github/skills/poteto-mode/playbooks/bug-fix.md`, add the text to step 1:

   ```markdown
   1. Reproduce it yourself on the matching surface. Run `make repro` and attach its output. ...
   ```

Your copy does not get updates from the plugin. Compare it with the plugin version after each update. For a rule that applies to all tasks, use `.github/copilot-instructions.md` and do not copy a skill.

## Details

- [Skills and slash commands](docs/reference.md#slash-commands)
- [Role agents and models](docs/reference.md#role-agents-and-models)
- [Dependencies](docs/reference.md#dependencies)
- [Repository layout and checks](docs/reference.md#maintenance)

## Data handling

pstack-ghcp has no server and no telemetry. When a skill tells your agent to read something, such as a session transcript, that content goes to your model provider. Scripts run on your computer, and the pull request tools use your GitHub CLI login.

For a local decision trail, ask for [`show-me-your-work`](plugins/pstack-ghcp/skills/show-me-your-work/SKILL.md). Long or unattended workflows also use it. The trail is not committed by default. If you commit it and push it to a shared pull request, all persons with access to that pull request can read it.

To give feedback, open a [GitHub issue](https://github.com/TsuyoshiUshio/pstack-ghcp/issues). Include the pstack-ghcp version, the Copilot CLI or app version, the workflow, and the result. Remove credentials, customer data, private repository links, and sensitive log or configuration values before you post.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the checks and the repository rules. Report vulnerabilities privately as [SECURITY.md](SECURITY.md) tells you.

## License

MIT. The original pstack is © 2026 Lauren Tan. The imported cursor-team-kit and thermos skills are © 2026 Cursor. The pstack-claude port is © 2026 Michael Denyer. See [LICENSE](LICENSE), [LICENSE-cursor-team-kit](LICENSE-cursor-team-kit), [LICENSE-thermos](LICENSE-thermos), and [NOTICE.md](NOTICE.md).
