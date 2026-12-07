# Prompts worth copying

Swap in the real paths, skills, and done checks. Informal wording works.
These commands are for Copilot CLI chat. In the Copilot app, ask for the skill by name.

## Understand

- `/pstack-ghcp:poteto-mode read <thread>. restate the underlying issue in your own words, in plain english.`
- `/pstack-ghcp:in-your-own-words <long or messy ask>`
- `/pstack-ghcp:sharpen <the prompt you're about to send>`
- `/pstack-ghcp:reframe <what you're building, in your own words>`
- `/pstack-ghcp:poteto-mode investigate why <symptom>. give me what we know, what data you used, and your best hypotheses. don't change any code yet.`
- `use the how skill to understand <subsystem>. then use the why skill to find out why it broke recently.`
- `/pstack-ghcp:recall my work on <topic> from last week, then read <issue>.`
- `/pstack-ghcp:teach me why you implemented it this way and not <other way>. what did you trade off?`
- `/pstack-ghcp:poteto-mode take over this branch. read the decision log, find what's done, and continue. don't redo finished work.`

## Build

- Bug: `/pstack-ghcp:poteto-mode <symptom>. repro first, then fix and verify.`
- Bug in an app: `/pstack-ghcp:poteto-mode repro this with the project's verify skill. if it repros on main, fix it and show me a video as proof.`
- Bug with a cheap test: `/pstack-ghcp:poteto-mode repro <bug> first. if there's a cheap test path, use the tdd skill. then fix and rerun.`
- Feature: `/pstack-ghcp:poteto-mode add <behavior>. <current output> stays byte-identical. verify both.`
- Refactor: `/pstack-ghcp:poteto-mode move <code> into one module, zero behavior change. record the current output first and prove it's unchanged after.`
- Perf: `/pstack-ghcp:poteto-mode <operation> takes <time> on <fixture>. trace it, fix the measured cause, show me before and after.`

## Design and plan

- `/pstack-ghcp:poteto-mode prototype a few options for <feature>. take screenshots or videos for me to compare.`
- `/pstack-ghcp:poteto-mode we need <feature>. use the architect skill first, and answer open questions with prototypes. let me review before proceeding.`
- `/pstack-ghcp:poteto-mode write a tutorial for how i would use <new package> first. then use the teach skill to explain why it beats the current one.`
- `/pstack-ghcp:arena give me a second opinion on this thread and our approach.`
- `/pstack-ghcp:poteto-mode turn this design into a plan. small verifiable PRs, each with its own verification steps.`
- `/pstack-ghcp:poteto-mode plan the migration of <library> to <target>. small verifiable PRs. the result must match the original exactly, bugs included.`

## Review and ship

- `/pstack-ghcp:interrogate the whole branch, but skeptically. don't change anything yet. no nitpicks unless it's a real bug or regression.` Read the Dropped list too.
- `/pstack-ghcp:no-prose <dir or repo>` audits agent-facing markdown, encodes enforceable rules in code and lints, and prunes the rest by blinded ablation.
- `/pstack-ghcp:create-formal-verification-skill prove <property> holds in <module>, even when <steps> interleave or retry.` After merges or refactors in that code: `/pstack-ghcp:maintain-formal-verification-skill`.
- `/pstack-ghcp:swarm check every package under <dir> against its check script. one worker per package. one report.`
- `/pstack-ghcp:poteto-mode open the pr. small ordered commits, evidence in the description.`
- `/pstack-ghcp:poteto-mode babysit this pr. get it green.` For status only: `/pstack-ghcp:poteto-mode check on pr <number>. anything outstanding?`
- `/pstack-ghcp:poteto-mode land the stack.`

## Away and back

- `/pstack-ghcp:poteto-mode im going to bed. <goal> in a fresh worktree off <base>. done means <checks>. keep a decision log. don't ask me before committing. if you're truly stuck after a few hours, stop and write up why.` In the app, ask the agent to use `save_session_automation` to rerun on a cadence until the checks pass. On the CLI, re-run the step each turn or re-invoke on the agreed cadence. Record the cadence in the decision trail.
- `/pstack-ghcp:show-me-your-work catch me up on what you did last night.` Read its Attention section first.
- `/pstack-ghcp:ketchup` catches you up on this chat since your last message and lists every call that waits on you.
- `/pstack-ghcp:poteto-mode full autopilot on this queue. each item is independent.`
- `/pstack-ghcp:poteto-mode autopilot these changes, but don't merge. i'll land them.`
- `/pstack-ghcp:reflect capture what we learned so the next run doesn't repeat it.` Approve only edits that change a future decision.
- `/pstack-ghcp:bro` restates the last reply in plain words.
