import { describe, it, expect } from "bun:test";
import { ContextUsageMemory, wholePrompt } from "./contextUsage";

const u = (content: string) => ({ role: "user", content });
const a = (content: string) => ({ role: "assistant", content });

describe("context usage (FR61)", () => {
  it("a whole prompt count is kept as reported", () => {
    expect(wholePrompt(undefined, [u("hi")], 1234)).toBe(1234);
    const m = new ContextUsageMemory();
    expect(m.record("m", [u("hi")], 1234, 56)).toBe(1290);
    // The next prompt contains everything: 1290 + new tokens, so the count is not smaller.
    expect(m.record("m", [u("hi"), a("yo"), u("more")], 1400, 20)).toBe(1420);
  });

  it("a count that leaves out cached tokens is topped up from the previous call", () => {
    const m = new ContextUsageMemory();
    m.record("m", [u("hi")], 1234, 56);
    expect(m.record("m", [u("hi"), a("yo"), u("more")], 78, 9)).toBe(1234 + 56 + 78 + 9);
  });

  it("is not topped up when the messages do not extend the previous call", () => {
    const m = new ContextUsageMemory();
    m.record("m", [u("hi")], 1234, 56);
    expect(m.record("m", [u("other")], 78, 9)).toBe(87);
  });

  it("keeps a separate memory per model", () => {
    const m = new ContextUsageMemory();
    m.record("m1", [u("hi")], 1234, 56);
    expect(m.record("m2", [u("hi"), a("x"), u("y")], 78, 9)).toBe(87);
  });

  it("tool calls count when comparing messages", () => {
    const m = new ContextUsageMemory();
    const call = { role: "assistant", content: "", tool_calls: [{ function: { name: "web_search", arguments: { query: "q" } } }] };
    m.record("m", [u("hi"), call], 500, 10);
    const other = { role: "assistant", content: "", tool_calls: [{ function: { name: "web_search", arguments: { query: "z" } } }] };
    expect(m.record("m", [u("hi"), other, { role: "tool", content: "r", tool_name: "web_search" }], 40, 5)).toBe(45);
    m.record("m", [u("hi"), call], 500, 10);
    expect(m.record("m", [u("hi"), call, { role: "tool", content: "r", tool_name: "web_search" }], 40, 5)).toBe(555);
  });

  it("the same first prompt again (a fresh conversation) is not topped up", () => {
    const m = new ContextUsageMemory();
    expect(m.record("m", [u("hi")], 100, 20)).toBe(120);
    expect(m.record("m", [u("hi")], 100, 20)).toBe(120);
    expect(m.record("m", [u("hi")], 100, 20)).toBe(120);
  });
});
