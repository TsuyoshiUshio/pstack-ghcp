<p align="center">
  <img src="assets/banner.png" alt="pstack-ghcp banner">
</p>

# pstack-ghcp

Tell `/poteto-mode` what you want to get done. This plugin for the GitHub Copilot CLI and app picks a proven workflow for a bug fix, a feature, a refactor, a review, pull request monitoring, or shipping. You give Copilot the goal. The workflow keeps the change small and asks Copilot to show how it verified the result.

Thank you to Lauren Tan (poteto), who wrote the original [pstack](https://github.com/cursor/plugins/tree/main/pstack), and Michael Denyer, who wrote the [pstack-claude port](https://github.com/michael-denyer/pstack-claude). The engineering method is theirs. This version adapts it to GitHub Copilot.

## Why a Copilot-only version

We build for GitHub Copilot only. The goals are to pick the right workflow more often, spend fewer tokens on the same work, and use the tools Copilot already provides.

- Skills call Copilot tools by name. They do not translate tool names from other platforms at runtime.
- Each role agent sets its default model in its `.agent.md` frontmatter. Use Copilot's `/subagents` command to change it.
- The plugin has no hooks.
- The `poteto-mode/SKILL.md` rewrite cut the router from about 16 KB to about 9 KB. The plugin went from 68 skills to 43, so Copilot displayed all 43 skill descriptions in the evaluation.
- `poteto-mode` reads the principle files only when it needs them.
- The pull request watcher runs on Node.js and uses the GitHub CLI (`gh`).

## What the evaluation found

Copilot picked the expected skill or correctly used no skill in 34 of 36 runs with pstack-ghcp. It did so in 24 of 36 runs with pstack-claude on Copilot and in 6 of 36 runs without a plugin.

![Routing results: pstack-ghcp 34 of 36, pstack-claude 24 of 36, no plugin 6 of 36](assets/eval-routing.svg)

Across six tasks, pstack-ghcp used 0.73x the input tokens and 0.77x the tool calls of pstack-claude. The input ratios were 0.24x for review, 0.70x for planning, 0.89x for a bug fix, 1.02x for investigation, 1.59x for a refactor, and 3.00x for a feature. Each task passed its check in all three runs.

![Input token ratios by task: 0.73x overall, with feature and refactor above 1.00x](assets/eval-tokens.svg)

Features and refactors used more input because Copilot loaded the full Feature and Refactoring playbooks. The runs used `architect` to plan the changes and recorded todos. The playbooks call for a delegated worker, but no worker ran in the refactor runs. The older setup picked a principle instead and skipped the playbooks. See the [evaluation report](eval/results/final-report.md) for the measurements and their limits.

## Install

The Copilot app and CLI share installed plugins. Install pstack-ghcp in either one.

### Copilot app

1. Choose **Customize** > **+ Add** > **Manage Marketplace**.
2. Paste `https://github.com/TsuyoshiUshio/pstack-ghcp`.
3. Install **pstack-ghcp**.
4. Start a new session.

### Copilot CLI

Run these commands in a terminal:

```shell
copilot plugin marketplace add TsuyoshiUshio/pstack-ghcp
copilot plugin install pstack-ghcp@pstack-ghcp
```

Start a new session.

## Quick start

In chat, type `/poteto-mode <goal>`. Use the [slash and the skill name](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-skills#using-agent-skills). If another skill has the same name, use `/pstack-ghcp:poteto-mode`.

There is no setup command. You do not need to configure the plugin. To change the model for a role, use `/subagents`.

Try one of these prompts:

```text
/poteto-mode Fix the search filter that resets when I change pages. Show the failing and passing checks.
/poteto-mode Add a CSV export. Keep the current report output unchanged.
/poteto-mode Review this branch for behavior changes. Do not edit files.
```

- [Tutorial: fix a bug and add a feature](docs/getting-started.md)
- [Reference: commands, role agents, and dependencies](docs/reference.md)
- [Migration from pstack-claude](docs/migrating-from-pstack-claude.md)

## Data handling

pstack-ghcp has no server and no telemetry. Content the agent reads, such as a session transcript, goes to your model provider. Scripts run on your computer. The pull request tools use your GitHub CLI login.

For a local decision trail, ask for [`show-me-your-work`](plugins/pstack-ghcp/skills/show-me-your-work/SKILL.md). Long or unattended workflows also use it. The trail is not committed by default. If you commit and push it to a shared pull request, anyone with access to that pull request can read it.

To give feedback, open a [GitHub issue](https://github.com/TsuyoshiUshio/pstack-ghcp/issues). Include the plugin version, the Copilot CLI or app version, the workflow, and the result. Before you post, remove credentials, customer data, private repository links, and sensitive log or configuration values.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the checks and repository rules. Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md).

## License

MIT. The original pstack is © 2026 Lauren Tan. The imported cursor-team-kit and thermos skills are © 2026 Cursor. The pstack-claude port is © 2026 Michael Denyer. See [LICENSE](LICENSE), [LICENSE-cursor-team-kit](LICENSE-cursor-team-kit), [LICENSE-thermos](LICENSE-thermos), and [NOTICE.md](NOTICE.md).
