---
name: how
description: "Use for \"how does X work\", code walkthroughs before changing something, and placement / ownership / layering questions (\"where should this live\", \"which package owns this\", \"is this the right layer\"). Explains subsystem architecture, runtime flow, onboarding mental models. Use why for motivation."
---

# How

Explore the codebase to answer "how does X work?" questions.

If the scope is ambiguous, state your interpretation and explore. The user can redirect.

## 1. Explain

Make one read-only `task` call to explore and explain in one pass. Use `agent_type: "explore"` for code reading or `agent_type: "pstack-ghcp:judge"` for explanation. Give it `mode: "background"`, a `name`, and the user's question and this brief in the `prompt`:

> You are writing an architectural explanation for a senior engineer. Explore the codebase and write an explanation that a senior engineer unfamiliar with this area could read and walk away with a solid mental model. They should understand the architecture well enough to start working in it confidently. You have read-only access to the codebase.

## 2. Present

Use `read_agent` once after the subagent's completion notification. Present the subagent's output. Light edits for clarity or context from the conversation are fine. Do not substantially rewrite it.
