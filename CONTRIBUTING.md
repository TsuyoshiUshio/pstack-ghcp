# Contributing

Thank you for your help. pstack-ghcp is a GitHub Copilot plugin. It is a fork of [pstack-claude](https://github.com/michael-denyer/pstack-claude), which is a port of Lauren Tan's [pstack](https://github.com/cursor/plugins/tree/main/pstack). This fork supports the Copilot CLI and the Copilot app only. Do not add other runtimes, hooks, or a model sheet.

[CONTEXT.md](CONTEXT.md) is the glossary for the terms in this file.

## Where a change goes

- **Skills and playbooks** are in `plugins/pstack-ghcp/skills/`. Use Copilot tool names (`task`, `skill`, `sql`, `view`, `ask_user`) directly in the skill text.
- **Principles** are files in `plugins/pstack-ghcp/skills/poteto-mode/principles/`. `poteto-mode/SKILL.md` links to each one. Do not add `principle-*` skills.
- **Model defaults** are in the `model` and `reasoningEffort` frontmatter of the role agents in `plugins/pstack-ghcp/agents/*.agent.md`. Do not put a model in a skill, and do not tell the agent to give a `model` to the `task` tool.
- **Scripts** are Node `.mjs` files with no dependencies, such as `poteto-mode/scripts/watch-pr-policy.mjs`. The `statechart` skill is the exception: it has TypeScript sources and its own `package.json`.

A change from upstream pstack or from pstack-claude comes in as a usual pull request. Make it Copilot-only before you merge it. For upstream pstack, run `/upstream-port <issue>` under `/pstack-ghcp:poteto-mode` on the open `upstream-sync` issue. It follows [.github/skills/upstream-port/references/translation.md](.github/skills/upstream-port/references/translation.md). Then run `/upstream-release <PR>` to review, merge, and release that PR.

## Before you open a PR

Run the checks:

```shell
node tools/validate.mjs
bun test tests/
node --test tests/watch-pr-policy.test.mjs
```

`tools/validate.mjs` needs only Node. The repository tests need Bun. Users of the plugin do not need Bun.

If you changed `plugins/pstack-ghcp/skills/statechart/scripts/`, run its tests too:

```shell
cd plugins/pstack-ghcp/skills/statechart/scripts
bun install --frozen-lockfile
node --disable-warning=ExperimentalWarning --test test/*.test.ts
```

The tests need `TLA2TOOLS` and `JAVA` to point to a TLC jar and a Java runtime. CI downloads a pinned TLC release and checks its checksum.

If you changed an agent, a skill that dispatches an agent, or the plugin manifest, run the plugin in a signed-in Copilot CLI. Use `--plugin-dir plugins/pstack-ghcp` and a temporary `COPILOT_HOME`. Read `session-state/<id>/events.jsonl` to make sure that each subagent ran on the model you expect. The [eval runner](eval/README.md) does this for a set of tasks with variant L.

To try a local checkout, give its absolute path to `copilot plugin marketplace add`. The [install instructions](README.md#install) were tested with Copilot CLI 1.0.118-2.

If you changed a workflow, audit it before you push:

```shell
uvx zizmor@1.29.0 --persona pedantic --min-severity low --collect all -- .
```

`--collect all` scans the same files as CI. If you scan only `.github/workflows/`, the scan skips `dependabot.yml`.

## Things that fail CI

- **A failed `tools/validate.mjs` check.** It checks the versions, the skill and agent frontmatter, the model rules, the router size, the principle links, the license copies, and the relative Markdown links. See the [reference](docs/reference.md#checks).
- **A failed repository test.** `bun test tests/` runs on Ubuntu. The worktree audit tests also run on Windows and macOS.
- **A failed `statechart` test**, on Ubuntu or on Windows.
- **A shell script that fails shellcheck.** CI lints each `.sh` file outside `node_modules` at warning severity.
- **An action pinned to a tag.** Use the full 40-character commit SHA with a version comment. Someone can force-push a tag.
- **A workflow file that fails `actionlint`.** Run `actionlint` from the repository root.
- **A Markdown correctness error**, such as reversed link syntax, an empty link target, a missing image alt, or a fragment link to a heading that does not exist. The rules are in `.markdownlint-cli2.jsonc`. Run `npx --yes markdownlint-cli2@0.18.1 '**/*.md'`.
- **A plugin-scanner score below 75.** The `HOL Plugin Scanner` job runs the check that the [awesome-ai-plugins](https://github.com/hashgraph-online/awesome-ai-plugins) catalog uses.

`.pre-commit-config.yaml` runs `tools/validate.mjs` and gitleaks before each commit after you run `prek install` (or `pre-commit install`) in your clone.

## Dependency updates

Dependabot keeps the pinned action SHAs current. The `statechart` scripts have their own `bun.lock`. If you change a dependency, run `bun install` in that folder and commit the new `bun.lock` in the same change.

## Releasing

Plugin update installs **by version number**. If you merge a skill fix without a version change, installed copies do not get it.

So a PR that changes plugin behavior changes the version, or a release PR that changes the version comes after it. To release:

1. Change the root `VERSION` file.
2. Put the same version in `package.json`, `.github/plugin/marketplace.json`, and `plugins/pstack-ghcp/.github/plugin/plugin.json`.
3. Add a `## <version> - <title>` entry at the top of `CHANGES.md` that tells what changed and why.

`tools/validate.mjs` fails when the four versions are not the same, or when `CHANGES.md` has no entry for `VERSION`.

When main reaches a version with no release, `.github/workflows/release.yml` tags the merge commit `v<version>` and publishes a GitHub release. The release notes are the version's `CHANGES.md` entry and a link to the diff from the previous release. A merge that keeps the version makes no release.

## Commit and PR style

- Tell what changed and why. The diff shows how.
- Make one change for each PR. A behavior fix and a refactor are two reviews.
- Write only what you verified, and name the check. "168 pass, 0 fail in `bun test tests/directory-scan.test.mjs`" is better than "tests pass".

## Reporting bugs

Give the pstack-ghcp version, the Copilot CLI or app version, the operating system, and the steps to reproduce. Reproduce the bug on the latest release before you report it, because only that release gets fixes. The [bug report form](.github/ISSUE_TEMPLATE/bug_report.yml) asks for each of these fields. An issue that you open through `gh` or the API skips the form, so give the same fields in the same order.
