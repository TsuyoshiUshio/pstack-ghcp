import { describe, expect, test } from "bun:test";
import { classify, parseMarker, render } from "../tools/upstream-check.mjs";

const SHA_A = "a".repeat(40);
const SHA_B = "b".repeat(40);

describe("classify", () => {
  const exists = (local) => local.endsWith("statechart/SKILL.md") || local.endsWith("prove-it-works.md");

  test.each([
    ["skills/statechart/SKILL.md", "mapped", "plugins/pstack-ghcp/skills/statechart/SKILL.md"],
    ["skills/statechart/scripts/lean/emit.ts", "new", "plugins/pstack-ghcp/skills/statechart/scripts/lean/emit.ts"],
    ["skills/principle-prove-it-works/SKILL.md", "mapped", "plugins/pstack-ghcp/skills/poteto-mode/principles/prove-it-works.md"],
    [
      "skills/principle-sequence-verifiable-units/SKILL.md",
      "new",
      "plugins/pstack-ghcp/skills/poteto-mode/principles/sequence-work-into-verifiable-units.md",
    ],
    ["agents/comment-sicko.md", "new", "plugins/pstack-ghcp/agents/comment-sicko.agent.md"],
  ])("%p is %p at %p", (path, kind, local) => expect(classify(path, exists)).toEqual({ kind, local }));

  test.each([".cursor-plugin/plugin.json", "plugin.json", "automations/benny/a.md", "skills/poteto-mode/scripts/watch-pr/cli.ts"])(
    "%p is Cursor-only",
    (path) => expect(classify(path, () => true).kind).toBe("cursor-only"),
  );

  test("upstream docs/ is ported by hand, not mapped into the plugin", () => {
    expect(classify("docs/statechart.md", () => true)).toMatchObject({ kind: "manual", local: null });
  });
});

describe("marker", () => {
  const result = {
    source: { name: "pstack", repo: "cursor/plugins", path: "pstack" },
    from: SHA_A,
    to: SHA_B,
    commits: [{ sha: SHA_B, title: "a | b" }],
    files: [],
  };

  test("the rendered body starts with a marker that parses back to the range", () => {
    expect(parseMarker(render(result))).toEqual({ name: "pstack", from: SHA_A, to: SHA_B });
  });

  test.each([undefined, "", "upstream-sync source=pstack", `text\n<!-- upstream-sync source=pstack from=${SHA_A} to=${SHA_B} -->`])(
    "rejects %p",
    (body) => expect(parseMarker(body)).toBeNull(),
  );

  test("a pipe in a commit title does not split the table cell", () => {
    expect(render(result)).toContain("| a &#124; b |");
  });

  test("a long file list stops at 150 rows and counts the rest", () => {
    const files = Array.from({ length: 160 }, (_, i) => ({ status: "A", upstream: `f${i}`, kind: "new", local: `l${i}` }));
    const body = render({ ...result, files });
    expect(body).toContain("`f149`");
    expect(body).not.toContain("`f150`");
    expect(body).toContain("And 10 more.");
  });
});
