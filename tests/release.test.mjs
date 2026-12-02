import { describe, expect, test } from "bun:test";
import { entry, notes } from "../tools/release.mjs";

const CHANGES = [
  "# CHANGES",
  "",
  "Intro.",
  "",
  "## 0.10.1 - Lean 4 proof charts",
  "",
  "- Adds Lean.",
  "",
  "## 0.10.0 - The fork",
  "",
  "- Forked.",
  "",
].join("\r\n");

describe("entry", () => {
  test("returns the title and the body up to the next entry", () => {
    expect(entry(CHANGES, "0.10.1")).toEqual({ title: "Lean 4 proof charts", body: "- Adds Lean." });
  });

  test("returns the last entry up to the end of the file", () => {
    expect(entry(CHANGES, "0.10.0")).toEqual({ title: "The fork", body: "- Forked." });
  });

  test("does not match a version that only shares a prefix", () => {
    expect(entry(CHANGES, "0.10")).toBeNull();
    expect(entry(CHANGES, "0.10.2")).toBeNull();
  });
});

describe("notes", () => {
  test("links the compare view from the previous release", () => {
    expect(notes({ body: "- A.", repo: "o/r", tag: "v0.10.1", previous: "v0.10.0" })).toBe(
      "- A.\n\n**Full changelog:** https://github.com/o/r/compare/v0.10.0...v0.10.1\n",
    );
  });

  test("has no compare link for the first release", () => {
    expect(notes({ body: "- A.", repo: "o/r", tag: "v0.10.0", previous: "" })).toBe("- A.\n");
  });

  test("points relative links at the tagged files and leaves other links alone", () => {
    const body = "[a](README.md#x) [b](https://e.com/y) [c](#z) [d](mailto:m@e.com)";
    expect(notes({ body, repo: "o/r", tag: "v1.0.0", previous: "" })).toBe(
      "[a](https://github.com/o/r/blob/v1.0.0/README.md#x) [b](https://e.com/y) [c](#z) [d](mailto:m@e.com)\n",
    );
  });
});
