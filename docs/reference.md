# pstack-ghcp reference

Start with the [README](../README.md) for installation and your first task.

## Slash commands

The plugin has 43 public skills. In the Copilot CLI and the Copilot app, type a skill as `/pstack-ghcp:<name>`. The agent can also load a skill by its name with the `skill` tool. Copilot shows only some of the skills of a large plugin in its prompt, but each skill loads by name.

Find the instructions of each skill in the [skills tree](../plugins/pstack-ghcp/skills/).

| command | use it when |
| --- | --- |
| `/poteto-mode` | default entry point for any non-trivial task |
| `/how` | walk through how a subsystem works |
| `/why` | investigate why something was built this way (parallel multi-MCP evidence) |
| `/architect` | settle types and module shape before writing code that crosses a function boundary |
| `/arena` | run N parallel attempts at the same task and pick the best parts |
| `/interrogate` | have three different models try to break a diff |
| `/automate-me` | draft your own personal -mode skill from recent transcripts |
| `/reflect` | capture a long task's lessons as a skill edit |
| `/correct` | find the mistakes agents keep repeating in a repo and make each one impossible, enforced at the highest level that works |
| `/tdd` | fix a bug by writing the failing test first, then the fix |
| `/benchmark-checklist` | vet a measured speedup or regression (limiter, tuning, errors, repeat runs, end-to-end relevance) before you report or act on it |
| `/typescript-best-practices` | ground type-system discipline in TypeScript syntax |
| `/teach` | explain a subsystem plainly by composing how + why |
| `/swarm` | fan out N parallel workers across slices or races, then return one aggregated report |
| `/technical-writing` | write docs, RFCs, readmes, PR descriptions, and commit messages to one layered standard |
| `/bro` | restate the last message in plain human language, no jargon |
| `/in-your-own-words` | play back your goal and the problem before the agent starts |
| `/sharpen` | make a task deeper, not bigger, by naming what a top expert would do and what would show the result is right, then rewrite the prompt to ask for that |
| `/reframe` | learn the expert words for what you're building, including terms borrowed from neighboring fields with checked sources, then get your description rewritten with them |
| `/figure-it-out` | design a rigorous, auditable playbook for a task no bundled playbook fits |
| `/show-me-your-work` | log decisions to a reviewable tsv decision trail |
| `/blast-radius` | find what a change could break beyond the diff and prove safety by running code |
| `/recall` | catch up on recent working context from chat history, live state, and the shared record |
| `/ketchup` | catch up on everything in this chat since your last message, with an executive summary for each action item |
| `/ketchup-video` | get the `/ketchup` catch-up as a short silent video of slides, with the calls waiting on you as text under it |
| `/poteto-help` | answer a question about pstack with the prompt to send and the file the answer came from |
| `/unslop` | clean up writing by removing AI tells |
| `/no-comments` | strip comments before review, fix the accepted findings, encode claimed constraints |
| `/create-verification-skill` | generate a project-local verification skill and feature map |
| `/maintain-verification-skill` | re-sync a drifted verification skill and its feature map |
| `/create-formal-verification-skill` | generate a project-local skill that formally verifies one high-risk property |
| `/maintain-formal-verification-skill` | re-sync a formal verification after the code it covers changed |
| `/statechart` | check a TLA+ model and draw it as a Mermaid statechart, with the shortest path to each state that breaks a rule |
| `/deslop` | deslop a diff before commit |
| `/babysit` | monitor an open PR, fix CI/comments, keep it merge-ready |
| `/thermo-nuclear-review` | audit a branch's changes for bugs, breakage, security issues, devex regressions, and feature-gate leaks |
| `/thermo-nuclear-code-quality-review` | extremely strict maintainability audit |
| `/thermos` | run both thermo-nuclear reviews as parallel subagents and synthesize their findings |
| `/make-pr-easy-to-review` | clean noisy history and improve PR description before review |
| `/fix-ci` | find failing PR checks, inspect logs, apply focused fixes |
| `/fix-merge-conflicts` | non-interactively resolve merge conflicts, validate, finalize |
| `/get-pr-comments` | fetch and summarize review comments from the active PR |
| `/what-did-i-get-done` | summarize authored commits over a user-chosen period |


## Role agents and models

The skills dispatch delegated work to role agents with the `task` tool. Each agent in [`plugins/pstack-ghcp/agents/`](../plugins/pstack-ghcp/agents/) sets its default `model` and `reasoningEffort` in frontmatter. The skills do not give a model, so Copilot uses the model of the agent.

| Agent | Role |
| --- | --- |
| `pstack-ghcp:worker` | Features, refactoring, and mechanical edits. |
| `pstack-ghcp:deep-worker` | Bug fixes, performance work, and hill climbing. |
| `pstack-ghcp:judge` | Judgment and prose. |
| `pstack-ghcp:panel-1`, `panel-2`, `panel-3` | The seats of a review or design panel. Each seat uses a model from a different vendor by default. |
| `pstack-ghcp:comment-sicko` | Comment review for the `no-comments` skill. |
| `pstack-ghcp:thermo-nuclear-review-subagent`, `pstack-ghcp:thermo-nuclear-code-quality-review-subagent` | The two reviews that `thermos` runs. |

If your account cannot use the default model of an agent, Copilot uses the session model.

To change the model or reasoning effort of a role, use one of these methods:

- In the Copilot CLI, enter `/subagents` and select the agent.
- In the Copilot app, there is no `/subagents` command. Edit `~/.copilot/settings.json` (`%USERPROFILE%\.copilot\settings.json` on Windows), then restart the app.

Both methods write the `subagents.agents` setting. The key is the full agent name with the `pstack-ghcp:` prefix. This example runs `judge` on a smaller model:

```json
{
	"subagents": {
		"agents": {
			"pstack-ghcp:judge": { "model": "claude-haiku-4.5", "effortLevel": "medium" }
		}
	}
}
```

For all fields of this setting, see [`settings.json` in the Copilot CLI configuration directory reference](https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-config-dir-reference). To remove a change, delete the entry for that agent.

A panel needs models from different vendors. When two seats use one vendor family, the panel stops with `BLOCKED: panel diversity` and does not give a verdict. If you change a panel seat, keep the three vendors different.

Playbooks record their steps in the `todos` table of the Copilot `sql` tool, one row for each step. A step that the agent skips gets `skip: <reason>`. See [poteto-mode](../plugins/pstack-ghcp/skills/poteto-mode/SKILL.md#poteto-mode).

## Dependencies

| Dependency | When you need it |
| --- | --- |
| GitHub Copilot CLI or the Copilot app | All workflows. |
| GitHub CLI, `gh` | Pull request monitoring and shipping. Authenticate with `gh auth login`. |
| Node.js | The plugin scripts, such as `watch-pr-policy.mjs`, `resume.mjs`, and `worktree-audit.mjs`, and the `statechart` skill. `statechart` runs TypeScript sources directly, so it needs Node 22.18, or 23.6 or later. |
| Java and TLC | The `statechart` skill. On its first run, it installs both with [mise](https://mise.jdx.dev/) if they are not available. |
| Bun | Only to run the repository tests. See [CONTRIBUTING.md](../CONTRIBUTING.md#before-you-open-a-pr). |

Use [create-verification-skill](../plugins/pstack-ghcp/skills/create-verification-skill/SKILL.md) to record how the agent runs and checks your project.

## Maintenance

### Repository layout

```text
.github/plugin/marketplace.json   Copilot marketplace (one plugin: pstack-ghcp)
plugins/pstack-ghcp/
  .github/plugin/plugin.json      Copilot plugin manifest
  agents/                         Role agents (*.agent.md), with model defaults in frontmatter
  skills/                         Skills, playbooks, principles, references, and scripts
    poteto-mode/principles/       The principles that poteto-mode reads
tools/validate.mjs                Repository checks
tests/                            Repository tests (Bun)
eval/                             Baseline task runs of the plugin in a live Copilot CLI session
VERSION                           The plugin version
```

### Checks

[`tools/validate.mjs`](../tools/validate.mjs) runs with Node and has no dependencies. It makes sure that:

- `VERSION` is the same as the version in `package.json`, the marketplace, and the plugin manifest.
- Each skill and each agent has the necessary frontmatter, and each agent sets a `model`.
- No plugin text tells the agent to give a model, and no plugin text names the removed model sheet or a removed `principle-*` skill.
- The `poteto-mode` router stays at or below 9216 bytes, and each principle file and principle link resolves.
- The writer agents have the same operator rules.
- The license copies in `poteto-mode/references/licenses/` are the same as the root files.
- Each relative Markdown link in the plugin, `eval/`, `docs/`, `.github/`, and the root documents goes to a file that exists.

CI also runs the repository tests, the `statechart` tests, shellcheck, actionlint, and markdownlint. See [things that fail CI](../CONTRIBUTING.md#things-that-fail-ci) for the commands and [releasing](../CONTRIBUTING.md#releasing) for the version rules.

### Upstream and attribution

pstack-ghcp is a fork of [michael-denyer/pstack-claude](https://github.com/michael-denyer/pstack-claude) at [`b15f9d8`](https://github.com/michael-denyer/pstack-claude/tree/b15f9d8cc5400f12a9cd1d7756894eccff7532f9), after release 0.9.159. That port took its skill tree from upstream pstack `ca782ed` (v0.15.48) and its thermos skills and agents from thermos `118e73b` (1.0.0). This fork does not sync from upstream automatically. A change from upstream comes in as a usual pull request.

The fork removed the other runtimes, the hooks, the model sheet and `/setup-pstack`, the `principle-*` skills, project playbook patches, and the Bun `watch-pr` scripts. [CHANGES.md](../CHANGES.md) records each release, and [NOTICE.md](../NOTICE.md) gives the sources and licenses.
