// Finds prose that tells the agent to pass `model` on a task call.
// Role agents set their model in frontmatter, and a per-call `model` would
// override the user's `/subagents` choice.

const MODEL_DIRECTIVE = /\b(?:set|pass)(?:es)?\s+(?:the\s+)?(?:`?task`?(?: tool)?(?:'s|’s)\s+)?`model`|\bpass(?:es)?\b[^.]*?\bas\s+(?:the\s+)?(?:`?task`?(?:'s)?\s+)?`model`|`model` comes from/gi;
const passesModel = (sentence) =>
  [...sentence.matchAll(MODEL_DIRECTIVE)].some(
    (m) => !/\b(?:never|not|don't|no)\s+(?:\w+ly\s+)?$/i.test(sentence.slice(0, m.index)),
  );

export const tellsToPassModel = (text) => text.split(/(?<=[.!?])\s+|\n/).some(passesModel);
