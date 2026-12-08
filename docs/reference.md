# pstack-ghcp reference

Start with the [README](../README.md) for installation and your first task.

## Slash commands

The plugin has 44 public skills. In the Copilot CLI and the Copilot app, type a skill as `/pstack-ghcp:<name>`. The agent can also load a skill by its name with the `skill` tool. Copilot shows only some of the skills of a large plugin in its prompt, but each skill loads by name.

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
| `/no-prose` | audit agent-facing docs, rules, and skills, replace enforceable claims with code, types, lints, or tests, and delete prose that fails blinded ablation |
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
| `/statechart` | chart a TLA+ model or a Lean 4 proof and report broken TLA+ rules or Lean 4 audit findings |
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

## Formal verification

A test checks the cases that someone wrote. Formal verification checks every case in a stated scope: every order of steps in a model, every input up to a bound, or every input. Three skills do this work. The default playbooks do not call them. Use them for a bug that does much damage and that tests rarely find. Examples are a race, a retry, a state machine, a parser, and unsafe code.

| Skill | What it does | What you get |
| --- | --- | --- |
| `create-formal-verification-skill` | Finds the riskiest promise in the code, verifies one property of it, and shows the property fail on a broken variant. | A project skill at `.github/skills/<area>/SKILL.md` with one run command, the bounds, the covered files, and the sync commit. |
| `statechart` | Checks a TLA+ model with TLC or audits a Lean 4 theorem. | For TLA+, `report.md`, `tlc.out`, and `chart.mmd` when the model has 500 states or fewer or a rule breaks. For Lean 4, `report.md`, `facts.json`, `lemmas.mmd`, and `proof.mmd` when the theorem has tactic steps. |
| `maintain-formal-verification-skill` | Brings a verification back in line after the covered code changed. | One outcome for each check: in sync, updated, bug, or blocked. |

The agent picks the tool for the question:

- **TLA+ and TLC.** The agent uses them when the question is the order of events, for example two workers that update one counter. TLC tries every order in a small model of the design.
- **A verifier on the code.** The agent uses one when the question is whether the code behaves for every input, for example overflow or a data structure invariant. Dafny and Verus send the check to the SMT solver Z3. CBMC and Kani use a SAT solver by default.
- **A proof.** The agent uses a proof assistant when a property must hold at every size and a bound is not enough.
- **Property-based tests.** The agent uses them when no verifier supports the language. The agent tests the real code with generated inputs.

### Set up TLA+ for `statechart`

`statechart` needs a TypeScript runtime, Java 11 or later, and `tla2tools.jar` (TLC 1.7.4). On Windows, the runtime is Node 22.18 to 22.x, or Node 23.6 or later. On macOS and Linux, Bun 1.1.5 or later and Deno 2.0 or later also work. For Java and TLC, use one of these methods.

Method 1 uses [mise](https://mise.jdx.dev/). Install mise once:

```sh
# Windows
winget install jdx.mise
# macOS
brew install mise
# Linux
curl https://mise.run | sh
```

Make sure that `mise` is on `PATH`. On the first run, `statechart` uses mise to install Temurin Java 25 and `tla2tools.jar` 1.7.4. It checks the SHA-256 of the jar. The first run needs network access. Later runs use the installed copies.

Method 2 uses a Java that you already have.

1. Download [`tla2tools.jar` 1.7.4](https://github.com/tlaplus/tlaplus/releases/download/v1.7.4/tla2tools.jar).
2. Set `TLA2TOOLS` to the path of the jar.
3. If the `java` on `PATH` is older than Java 11, set `JAVA` to the path of a newer `java` binary.
4. Restart the Copilot CLI or the Copilot app.

On Windows, `setx` keeps the variable for new processes, including the Copilot app:

```powershell
setx TLA2TOOLS C:\tools\tla2tools.jar
```

On macOS and Linux, add the variable to your shell profile:

```sh
export TLA2TOOLS="$HOME/tools/tla2tools.jar"
```

When `TLA2TOOLS` is set, `statechart` does not use mise. `JAVA` replaces the Java that mise installs.

### Set up a code verifier

The plugin installs no SMT solver or code verifier. `create-formal-verification-skill` picks a tool that the developers of your repository can install. It pins the tool version. It writes the install and run commands into the generated skill. Install that tool before you run the generated skill.

### Use the skills

Start `create-formal-verification-skill`. In the prompt, name the risk:

```text
/pstack-ghcp:create-formal-verification-skill
Model-check the retry logic in src/queue/worker.ts. A message must not be processed twice when the lease expires during a retry.
```

The agent writes the model or proof and runs it. Then it breaks the real code on purpose, and the check must catch the break. Then the agent reverts the break. It reports what it verified, the bounds, what it found, and what it does not cover. If the current code breaks the property, the agent reports the counterexample and does not weaken the property.

Use `statechart` to check a design before you write code, or to show a bug as a path through states:

```text
/pstack-ghcp:statechart
Model the checkout flow: cart, paying, paid, failed, refunded. A refund must never happen before payment succeeds. Show me the chart.
```

In this example, two workers share a counter. Each worker reads the counter and then writes the value plus one. The rule `BothCounted` says that the total is 2 after both workers finish. The report gives this path:

```text
## BothCounted breaks
The shortest path has 4 steps:
0. ta=0 tb=0 pa="idle" pb="idle" total=0
1. ARead: ta=0 tb=0 pa="read" pb="idle" total=0
2. BRead: ta=0 tb=0 pa="read" pb="read" total=0
3. AWrite: ta=0 tb=0 pa="done" pb="read" total=1
4. BWrite: ta=0 tb=0 pa="done" pb="done" total=1
```

`statechart` exits with 0 when every rule holds, 1 when a rule breaks, and 2 on an error. When the agent writes a view module, the report and the chart use the reader's words. `state()` names each state, for example "A has read". `step()` names each step, for example "worker A reads the total". These words replace the variable values and the TLA+ action names.

### Audit a Lean 4 proof with `statechart`

Give `/pstack-ghcp:statechart` the path to a `.lean` file and the theorem name. Use Lean `v4.34.1`. On Windows, put `lean` and `lake` on `PATH` or set `LEAN_SYSROOT` to the toolchain directory. On macOS and Linux, the command can also install the pinned release with mise.

The report lists unproven gaps, failing steps, open goals, native computation, and custom axioms. The Mermaid charts show lemma dependencies and tactic steps. An audit finding exits 1. See the [statechart skill](../plugins/pstack-ghcp/skills/statechart/SKILL.md#lean-4-proofs) for CLI arguments and the full exit-code rules.

After a change to the covered code, run the maintenance skill:

```text
/pstack-ghcp:maintain-formal-verification-skill
```

It runs each check as it is and reads the code changes since the sync commit. It updates only the verification files and confirms that each check can still fail. It tells you whether each failure is drift in the verification or a bug in the code.

## Dependencies

| Dependency | When you need it |
| --- | --- |
| GitHub Copilot CLI or the Copilot app | All workflows. |
| GitHub CLI, `gh` | Pull request monitoring and shipping. Authenticate with `gh auth login`. |
| Node.js | The plugin scripts, such as `watch-pr-policy.mjs`, `resume.mjs`, and `worktree-audit.mjs`, and the `statechart` skill. `statechart` runs TypeScript sources directly, so it needs Node 22.18 to 22.x, or Node 23.6 or later. |
| Java and TLC | The `statechart` skill. Install [mise](https://mise.jdx.dev/), or set `TLA2TOOLS`. See [Set up TLA+ for `statechart`](#set-up-tla-for-statechart). |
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

pstack-ghcp is a fork of [michael-denyer/pstack-claude](https://github.com/michael-denyer/pstack-claude) at [`b15f9d8`](https://github.com/michael-denyer/pstack-claude/tree/b15f9d8cc5400f12a9cd1d7756894eccff7532f9), after release 0.9.159. That port took its skill tree from upstream pstack `ca782ed` (v0.15.48) and its thermos skills and agents from thermos `118e73b` (1.0.0). A change from upstream comes in as a usual pull request. Each Monday, `.github/workflows/upstream-check.yml` compares upstream `pstack/` with the `reviewed` SHA in `upstream.json` and files one issue with the label `upstream-sync` for the new commits. The project skill `/upstream-port <issue>` in `.github/skills/upstream-port/` ports the commits that fit, rewrites them for Copilot, runs the checks, has an independent reviewer check the conversion, and opens a PR that moves `reviewed` and closes the issue. The project skill `/upstream-release <PR>` in `.github/skills/upstream-release/` has independent reviewers check that PR, merges it, and confirms the release, whose notes link the upstream PRs and commits. Run both skills under `/pstack-ghcp:poteto-mode`. Thermos and pstack-claude are not checked.

The fork removed the other runtimes, the hooks, the model sheet and `/setup-pstack`, the `principle-*` skills, project playbook patches, and the Bun `watch-pr` scripts. [CHANGES.md](../CHANGES.md) records each release, and [NOTICE.md](../NOTICE.md) gives the sources and licenses.
