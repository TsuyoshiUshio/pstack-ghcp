<p align="center">
  <img src="assets/banner.png" alt="pstack-ghcp banner">
</p>

# pstack-ghcp

Give GitHub Copilot a goal. The pstack-ghcp plugin uses `/poteto-mode` to choose a workflow for your task. Use it in the Copilot app or CLI. For a branch review, use `/thermos`.

| You type | Copilot does | You get |
| --- | --- | --- |
| `/poteto-mode Fix the search filter that resets when I change pages.` | Reproduces the bug, finds the cause, and verifies the fix. | The cause, the fix, and the failing and passing output. |
| `/poteto-mode Add a CSV export.` | Plans the change, delegates the code, and checks the result. | The feature, why Copilot chose the design, how it split the work, and any open decisions. |
| `/poteto-mode Babysit this PR.` | Declares the mode, checks review comments and CI, and fixes problems that the change caused. | The PR status and any blocker that needs your attention. |

Lauren Tan wrote the original [pstack](https://github.com/cursor/plugins/tree/main/pstack) and developed its method. Michael Denyer ported that method to more tools in [pstack-claude](https://github.com/michael-denyer/pstack-claude). This plugin adapts the method to GitHub Copilot.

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

Follow the [tutorial to fix a bug and add a feature](docs/getting-started.md). Steps 0 through 4 do not require a GitHub repository.

After installation, type `/poteto-mode` in a new chat. There is no setup command. If another skill has the same name, use `/pstack-ghcp:poteto-mode`.

You can also put your goal in the same prompt:

```text
/poteto-mode Fix the search filter that resets when I change pages. Show the failing and passing checks.
/poteto-mode Add a CSV export. Keep the current report output unchanged.
/thermos Review this branch for behavior changes. Do not edit files.
```

- [Reference: commands, role agents, and dependencies](docs/reference.md)
- [Formal verification with TLA+ and code verifiers: setup and use](docs/reference.md#formal-verification)
- [Migration from pstack-claude](docs/migrating-from-pstack-claude.md)

## What the evaluation found

Copilot picked the expected skill or correctly used no skill in 34 of 36 runs with pstack-ghcp. It did so in 24 of 36 runs with pstack-claude on Copilot and in 6 of 36 runs without a plugin.

![Routing results: pstack-ghcp 34 of 36, pstack-claude 24 of 36, no plugin 6 of 36](assets/eval-routing.svg)

Across six tasks, pstack-ghcp used 0.73x the input tokens and 0.77x the tool calls of pstack-claude. AI credits were about the same at 0.98x, and wall time was 1.12x. Each task passed its check in all three runs.

![Input token ratios: 0.73x overall, 0.24x for review, 0.70x for planning, 0.89x for a bug fix, 1.02x for investigation, 1.59x for a refactor, and 3.00x for a feature](assets/eval-tokens.svg)

The tasks that cost more did more of the method. pstack-claude often skipped the method because Copilot could not see the right skill.

| Task | Input vs pstack-claude | What pstack-ghcp did | What pstack-claude did |
| --- | --- | --- | --- |
| Review | 0.24x | `thermos` with its 2 review agents, 21 tool calls | up to 4 subagents, 84 tool calls |
| Planning | 0.70x | `technical-writing`, `unslop`, 19 tool calls | 24 tool calls |
| Bug fix | 0.89x | `tdd`, 10 tool calls | 2 principle files, 12 tool calls |
| Investigation | 1.02x | `how` or `why`, 8 tool calls | 7 tool calls |
| Refactor | 1.59x | `poteto-mode`, the Refactoring playbook, `architect`, `unslop`, todos | 1 principle file, no playbook |
| Feature | 3.00x | `poteto-mode`, the Feature playbook, `architect`, `unslop`, todos, a worker in 2 of 3 runs | 1 principle file, no playbook |

Copilot shows skills in a block of about 15 KB. pstack-claude had 68 skills, so 21 of them showed only a name, among them `tdd`, `unslop`, and `technical-writing`. pstack-ghcp has 43 skills with shorter descriptions, and Copilot shows a description for all of them. So Copilot can now find these skills and run them.

See the [evaluation report](eval/results/final-report.md) for the measurements and their limits.

## Why a Copilot-only version

We build for GitHub Copilot only. The goals are to pick the right workflow more often, use fewer tokens for the same work, and use GitHub features such as pull request checks and review threads.

- Skills call Copilot tools by name. They do not translate tool names from other platforms.
- Each role agent sets its default model in its `.agent.md` frontmatter. To change it, use `/subagents` in the CLI or `settings.json` in the app. See [Role agents and models](docs/reference.md#role-agents-and-models).
- The plugin has no hooks.
- The rewrite cut the `poteto-mode/SKILL.md` router from about 19 KB to about 9 KB. The plugin went from 68 skills to 43. Copilot displayed all 43 skill descriptions in the evaluation.
- `poteto-mode` reads the principle files only when it needs them.
- The pull request watcher runs on Node.js and uses the GitHub CLI (`gh`).

## Data handling

pstack-ghcp has no server and no telemetry. Content the agent reads, such as a session transcript, goes to your model provider. Scripts run on your computer. The pull request tools use your GitHub CLI login.

For a local decision trail, ask for [`show-me-your-work`](plugins/pstack-ghcp/skills/show-me-your-work/SKILL.md). Long or unattended workflows also use it. The trail is not committed by default. If you commit and push it to a shared pull request, anyone with access to that pull request can read it.

To give feedback, open a [GitHub issue](https://github.com/TsuyoshiUshio/pstack-ghcp/issues). Include the plugin version, the Copilot CLI or app version, the workflow, and the result. Before you post, remove credentials, customer data, private repository links, and sensitive log or configuration values.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the checks and repository rules. Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md).

## License

MIT. The original pstack is © 2026 Lauren Tan. The imported cursor-team-kit and thermos skills are © 2026 Cursor. The pstack-claude port is © 2026 Michael Denyer. See [LICENSE](LICENSE), [LICENSE-cursor-team-kit](LICENSE-cursor-team-kit), [LICENSE-thermos](LICENSE-thermos), and [NOTICE.md](NOTICE.md).
