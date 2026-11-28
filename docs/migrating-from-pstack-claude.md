# Migrating from pstack-claude

Do these steps if you used `pstack@pstack-claude` on Copilot before.

1. Remove the old plugin and marketplace:

   ```shell
   copilot plugin uninstall pstack@pstack-claude
   copilot plugin marketplace remove pstack-claude
   ```

2. [Install pstack-ghcp](../README.md#install).

These items changed:

| Before (pstack-claude) | Now (pstack-ghcp) |
| --- | --- |
| `/setup-pstack` writes `pstack-models.md`, the model sheet. | Removed. Each role agent sets its default model in frontmatter. Use `/subagents` to change one role. You can delete your old `pstack-models.md`. |
| A SessionStart hook sends tasks to `poteto-mode`. `PSTACK_SESSION_HOOK=off` turns it off. | Removed. The plugin has no hooks. Type `/poteto-mode` or `/pstack-ghcp:poteto-mode`, or ask for it by name. |
| A PreToolUse hook approves reads in the plugin folder. | Removed. Copilot asks for permission as it does for other plugins. |
| `/principle-<title>` skills, such as `/principle-prove-it-works`. | Removed. The principles are files in [`poteto-mode/principles/`](../plugins/pstack-ghcp/skills/poteto-mode/principles/), and `poteto-mode` reads them. |
| Project playbooks in `.agents/playbooks/` change bundled steps with `**After**` and `**Before**` items. | Removed. Put a skill with the same name in your repository. It replaces the plugin skill. See the example below. |
| The `watch-pr` and `ship-pr` scripts need Bun. | The pull request scripts run on Node. You need Bun only to run the repository tests. |
| Skills are `/pstack:<name>`. Agents are `pstack:worker` and `pstack:poteto-agent`. | The skill prefix is now `/pstack-ghcp:<name>`. The agents are role agents, such as `pstack-ghcp:worker` and `pstack-ghcp:judge`. |

If you change a role with `/subagents`, examine the panel seats. When two seats use one vendor family, the panel gate stops with `BLOCKED: panel diversity`.

## Example: replace a project playbook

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
