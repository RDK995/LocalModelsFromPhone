import { describe, it, expect } from "bun:test";
import { MAX_TRIMMED_CHARS, failureOutputForModel, trimFailureOutput } from "./trimOutput";

const FILES = ["src/greet.ts"];

const collapse = (s: string) => s.replace(/\n\s*\n(\s*\n)+/g, "\n\n");

describe("failureOutputForModel: output that fits the cap is sent whole (M51zzw)", () => {
  it("M51zzw-AC1: behave output with passing steps, node_modules frames and banners comes back whole, blank runs collapsed", () => {
    const raw = [
      "Feature: Greeting # features/greeting.feature:1",
      "",
      "  Scenario: Greet Ann # features/greeting.feature:3",
      "    Given the name \"Ann\" # features/steps/greet.steps.py:4 0.000s",
      "    Then the greeting is \"Hello, Ann!\" # features/steps/greet.steps.py:9 0.001s",
      "      Assertion Failed: expected Hello, Ann! got Hi",
      "      at /tmp/k/node_modules/bun-internal/run.js:10:5",
      "",
      "",
      "",
      "Failing scenarios:",
      "  features/greeting.feature:3  Greet Ann",
      "",
      "0 features passed, 1 failed, 0 skipped",
    ].join("\n");
    const out = failureOutputForModel(raw, FILES);
    expect(out).toContain("Feature: Greeting");
    expect(out).toContain('Given the name "Ann"');
    expect(out).toContain("node_modules/bun-internal");
    expect(out).toContain("Assertion Failed: expected Hello, Ann! got Hi");
    expect(out).not.toMatch(/\n\s*\n\s*\n/);
    expect(out).toBe(collapse(raw));
    expect(out).toContain("0 features passed");
  });

  it("M51zzw-AC1: output of exactly the cap length is returned whole; one more character is trimmed", () => {
    const head = "error: boom\n";
    const filler = (n: number) => "x".repeat(n);
    const exact = head + filler(MAX_TRIMMED_CHARS - head.length);
    expect(exact.length).toBe(MAX_TRIMMED_CHARS);
    expect(failureOutputForModel(exact, FILES)).toBe(exact);
    const over = `${exact}y`;
    expect(failureOutputForModel(over, FILES).length).toBeLessThanOrEqual(MAX_TRIMMED_CHARS);
    expect(failureOutputForModel(over, FILES)).not.toBe(over);
  });
});

describe("failureOutputForModel: longer output keeps the selection and fills with nearest lines (M51zzw)", () => {
  const noise = (tag: string, n: number) => Array.from({ length: n }, (_, i) => `${tag} noise line number ${i} with some padding text to take room`);
  const raw = [
    ...noise("top", 40),
    "context-before-A passing step one",
    "error: first failure A",
    "context-after-A passing step two",
    ...noise("mid", 40),
    "context-before-B progress",
    "AssertionError: second failure B",
    "context-after-B progress",
    ...noise("end", 40),
  ].join("\n");

  it("M51zzw-AC2: every selected line is present, the lines around each failure are present, far noise is absent, original order, within the cap", () => {
    expect(raw.length).toBeGreaterThan(MAX_TRIMMED_CHARS);
    const out = failureOutputForModel(raw, FILES);
    expect(out.length).toBeLessThanOrEqual(MAX_TRIMMED_CHARS);
    for (const l of trimFailureOutput(raw, FILES).split("\n")) expect(out).toContain(l);
    for (const l of ["context-before-A", "context-after-A", "context-before-B", "context-after-B"]) expect(out).toContain(l);
    expect(out).not.toContain("top noise line number 0 ");
    expect(out).not.toContain("end noise line number 39");
    const order = ["context-before-A", "first failure A", "context-after-A", "context-before-B", "second failure B", "context-after-B"].map((s) => out.indexOf(s));
    expect(order.every((p) => p >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    // the output is an in-order subsequence of the original
    let at = 0;
    for (const l of out.split("\n")) {
      at = raw.split("\n").indexOf(l, at);
      expect(at).toBeGreaterThanOrEqual(0);
      at++;
    }
  });

  it("M51zzw-AC2: a failure near the end of long output keeps its neighbours", () => {
    const tail = [...noise("head", 80), "before-the-end line", "src/greet.ts(4,14): error TS2322: Type 'string' is not assignable", "after-the-end line"].join("\n");
    const out = failureOutputForModel(tail, FILES);
    expect(out).toContain("before-the-end line");
    expect(out).toContain("error TS2322");
    expect(out).toContain("after-the-end line");
    expect(out).not.toContain("head noise line number 0 ");
    expect(out.length).toBeLessThanOrEqual(MAX_TRIMMED_CHARS);
  });

  it("M51zzw-AC2: frames outside the task's files stay out of the fill", () => {
    const withFrames = [...noise("a", 30), "error: boom", "    at /tmp/k/node_modules/lib/x.js:1:1", ...noise("b", 40)].join("\n");
    const out = failureOutputForModel(withFrames, FILES);
    expect(out).toContain("error: boom");
    expect(out).not.toContain("node_modules");
  });

  it("M51zzw-AC2: when the selected lines alone exceed the cap, the result is the existing trim and keeps the assertion values", () => {
    const failures = Array.from({ length: 80 }, (_, i) => `error: failure number ${i} with a long explanatory sentence to use up the room`);
    const values = ["AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:", "+ 'actual-value'", "- 'expected-value'"];
    const big = [...noise("n", 10), ...failures, ...values, ...noise("m", 10)].join("\n");
    const out = failureOutputForModel(big, FILES);
    expect(out).toBe(trimFailureOutput(big, FILES));
    expect(out).toContain("+ 'actual-value'");
    expect(out).toContain("- 'expected-value'");
    expect(out.length).toBeLessThanOrEqual(MAX_TRIMMED_CHARS);
  });
});
