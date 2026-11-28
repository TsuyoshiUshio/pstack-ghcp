import { describe, expect, test } from "bun:test";
import { tellsToPassModel } from "../tools/model-directive.mjs";

describe("model directive check", () => {
  test.each([
    "Pass `model` to the task tool.",
    "Set `model` to opus.",
    "If the user did not choose a model, pass `model` to the task tool.",
    "Pass the value as `task`'s `model`.",
    "Set the task's `model` to opus.",
    "Don't forget to pass `model` to the task tool.",
  ])("flags %p", (text) => expect(tellsToPassModel(text)).toBe(true));

  test.each([
    "Do not set `model`.",
    "Never pass `model` on a task call.",
    "Pass `agent_type` and omit `model`.",
    "Do not explicitly pass `model` to the task tool.",
  ])("accepts %p", (text) => expect(tellsToPassModel(text)).toBe(false));
});
