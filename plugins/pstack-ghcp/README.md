# pstack-ghcp

Lauren Tan's [pstack](https://github.com/cursor/plugins/tree/main/pstack) is an opinionated skill stack that improves agent outcomes. pstack-ghcp is the port for the GitHub Copilot CLI and the Copilot app only. It is a fork of Michael Denyer's [pstack-claude](https://github.com/michael-denyer/pstack-claude). The skills are the same, with the tool names changed to Copilot tools.

Tell `poteto-mode` your goal and it invokes the workflow that fits: reproduce and root-cause a bug, sketch a design with `architect`, race candidates in `arena`, review a diff with `interrogate`, cut prose with `unslop`. It keeps code concise, simple, and verified, and it reports what it checked.

## What it contains

- Skills: Markdown instructions the agent reads. Public ones appear as `/pstack-ghcp:<name>` slash commands.
- Role agents (`pstack-ghcp:worker`, `deep-worker`, `judge`, `panel-1` to `panel-3`, `comment-sicko`, and the two thermo-nuclear reviewers). Each sets its default model in its frontmatter. Change it with `/subagents`.
- Local scripts for watching and shipping pull requests, orchestrating multi-phase plans, and auditing worktrees.
- [`/pstack-ghcp:statechart`](skills/statechart/SKILL.md) draws Mermaid charts from TLA+ models and Lean 4 proofs. It reports the shortest paths to broken TLA+ rules and flags gaps and assumptions in Lean 4 proofs.

## Data handling

pstack-ghcp has no server or telemetry. Anything its skills ask your agent to read, including session transcripts, goes to your model provider. Scripts run locally, and PR tools use your GitHub CLI login.

## Links

- [Skills, slash commands, role agents, and models](https://github.com/TsuyoshiUshio/pstack-ghcp/blob/main/docs/reference.md)
- [Issues and support](https://github.com/TsuyoshiUshio/pstack-ghcp/issues)
- [Security policy](https://github.com/TsuyoshiUshio/pstack-ghcp/blob/main/SECURITY.md)

## License

MIT. pstack-ghcp changes © 2026 Tsuyoshi Ushio. pstack-claude port © 2026 Michael Denyer. Original pstack © 2026 Lauren Tan. Imported cursor-team-kit and thermos skills © 2026 Cursor. See [NOTICE.md](https://github.com/TsuyoshiUshio/pstack-ghcp/blob/main/NOTICE.md).
