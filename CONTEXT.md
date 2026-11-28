# CONTEXT: domain glossary

These are the names for the concepts that the design discussions in this repository use. Architecture reviews use these terms. If a review needs a concept that is not here, add it.

- **Agent Skill**: one directory under `plugins/pstack-ghcp/skills/` with a `SKILL.md` that has `name` and `description` frontmatter. Copilot shows a public skill as `/pstack-ghcp:<name>`.
- **Router**: `plugins/pstack-ghcp/skills/poteto-mode/SKILL.md`. It matches a task to a playbook and names the principles and skills that apply. `tools/validate.mjs` keeps it at or below 9216 bytes.
- **Playbook**: one file in `poteto-mode/playbooks/` with the steps for one kind of task, such as a bug fix or shipping a stack. The agent copies the steps into the `todos` table of the `sql` tool. To change a playbook for one repository, copy the skill to `.github/skills/poteto-mode/` in that repository and edit the copy.
- **Principle**: one file in `poteto-mode/principles/`. The router names when each principle applies and links to its file.
- **Model policy**: the mapping from roles to models. Each role agent in `plugins/pstack-ghcp/agents/` sets its default `model` and `reasoningEffort` in frontmatter. The user changes them with the `/subagents` command in Copilot. Skills dispatch by agent type and never give a model.
- **Role**: a named unit of delegated work with its own agent (`pstack-ghcp:worker`, `deep-worker`, `judge`, `panel-1` to `panel-3`).
- **Panel**: the three panel agents, each on a model from a different vendor by default. A panel with two seats in one vendor family reports `BLOCKED: panel diversity`.
- **VERSION**: the root file with the plugin version. A release changes it, puts the same version in `package.json` and the two plugin manifests, and adds the matching `CHANGES.md` heading. Plugin update installs by this number.
