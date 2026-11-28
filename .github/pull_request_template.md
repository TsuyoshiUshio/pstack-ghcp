## What and why

<!-- One bullet per change: what changed and why. The diff already shows how. One concern per PR. -->

-

## Linked issue

<!-- Write "Fixes #N" only if this PR delivers everything the issue asks for, because merging closes the issue. Otherwise write "Part of #N" or "Related to #N". -->

## Test run

<!-- Paste the commands you ran and their pass/fail counts, for example "bun test tests/: 1204 pass, 0 fail". Name any check you skipped and why. A PR with no test run here will be closed. -->

```text

```

## Checklist

- [ ] `node tools/validate.mjs` exits 0, and I ran `bun test tests/`.
- [ ] I changed model defaults only in the `model` frontmatter of `plugins/pstack-ghcp/agents/*.agent.md`.
- [ ] If this changes skill behavior, it adds a `CHANGES.md` entry and bumps `VERSION`, or names the release PR that will.
- [ ] If this touches `plugins/pstack-ghcp/agents/`, a skill that dispatches an agent, or the plugin manifest, I ran the Copilot runtime check that [CONTRIBUTING.md](https://github.com/TsuyoshiUshio/pstack-ghcp/blob/main/CONTRIBUTING.md#before-you-open-a-pr) lists for those paths.
