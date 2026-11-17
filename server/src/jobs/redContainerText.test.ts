import { describe, it, expect } from "bun:test";
import { join } from "path";
import { loadRedFixtures } from "./redReplay";
import { RED_RULES, redContentCheck, ruleFeedback, ruleReason, widenContainerText } from "./redRules";

// FR247 (1), AC246: an exact whole-text check on a container element is widened to "contains" when the red test is locked.
const DIR = join(import.meta.dir, "../../fixtures/red-tests/tests");
const ID = "2026-11-17T02-51-15-527Z-b7jxqq__bdd8d3df__t0-a1";
const fixture = loadRedFixtures(DIR).find((f) => f.id === ID)!;

const TEST = "src/a.test.ts";
const body = (lines: string): string => `import { expect, test } from "bun:test";\nimport { a } from "./a";\n\ntest("t", () => {\n${lines}\n});\n`;
const check = (source: string) => redContentCheck({ testFile: TEST, source, taskFiles: ["src/a.ts"], exists: () => false });

describe("container-text-widened (FR247 (1))", () => {
  it("(a) an indexed li text check becomes toContain and one change names the line", () => {
    const source = body('  const items = container.querySelectorAll("li");\n  expect(items?.[0].textContent).toBe("Buy milk");');
    const r = widenContainerText(source);
    expect(r.source).toBe(body('  const items = container.querySelectorAll("li");\n  expect(items?.[0].textContent).toContain("Buy milk");'));
    expect(r.changes.length).toBe(1);
    expect(r.changes[0].line).toBe(6);
    expect(r.changes[0].before).toBe('expect(items?.[0].textContent).toBe("Buy milk")');
    expect(r.changes[0].after).toBe('expect(items?.[0].textContent).toContain("Buy milk")');
  });

  it("(a) job 2's real locked test: only the three li text checks change", () => {
    expect(fixture).toBeDefined();
    const r = widenContainerText(fixture.text!);
    expect(r.changes.map((c) => c.line)).toEqual([26, 42, 43]);
    const was = fixture.text!.split("\n");
    const now = r.source.split("\n");
    expect(now.length).toBe(was.length);
    for (let i = 0; i < was.length; i++) {
      if ([25, 41, 42].includes(i)) expect(now[i]).toBe(was[i].replace(".toBe(", ".toContain("));
      else expect(now[i]).toBe(was[i]);
    }
  });

  it("(a) the other spellings of the target and toEqual are widened", () => {
    const lines = [
      '  const ul = document.querySelector("ul");',
      '  const first = ul!.querySelectorAll("ul li")[0];',
      '  const rows = document.querySelectorAll("tr");',
      "  expect(first.textContent).toEqual('A');",
      "  expect(first?.textContent).toBe(`B`);",
      "  expect(rows[1]!.textContent).toBe(\"C\");",
      "  expect(rows![1].textContent).toBe(\"D\");",
      "  expect(ul?.textContent).toBe(\"E\");",
    ].join("\n");
    const r = widenContainerText(body(lines));
    expect(r.changes.length).toBe(5);
    expect(r.source).toContain("expect(first.textContent).toContain('A');");
    expect(r.source).toContain("expect(first?.textContent).toContain(`B`);");
    expect(r.source).toContain('expect(rows[1]!.textContent).toContain("C");');
    expect(r.source).toContain('expect(rows![1].textContent).toContain("D");');
    expect(r.source).toContain('expect(ul?.textContent).toContain("E");');
  });

  it("(b) a button text check is left alone", () => {
    const source = body('  const button = container.querySelector("button");\n  expect(button?.textContent).toBe("Delete");');
    const r = widenContainerText(source);
    expect(r.source).toBe(source);
    expect(r.changes).toEqual([]);
  });

  it("(c) a header, by selector inline or by name, is left alone", () => {
    const inline = body('  expect(container.querySelector("header")?.textContent).toBe("Hello");');
    expect(widenContainerText(inline)).toEqual({ source: inline, changes: [] });
    const named = body('  const header = container.querySelector("header");\n  expect(header?.textContent).toBe("Hello");');
    expect(widenContainerText(named)).toEqual({ source: named, changes: [] });
  });

  it("(d) a getByText lookup is left alone", () => {
    const source = body('  expect(screen.getByText("Buy milk").textContent).toBe("Buy milk");');
    expect(widenContainerText(source)).toEqual({ source, changes: [] });
  });

  it("(e) a non-literal expected value is left alone", () => {
    const source = body('  const name = "x";\n  const items = container.querySelectorAll("li");\n  expect(items[0].textContent).toBe(name);');
    expect(widenContainerText(source)).toEqual({ source, changes: [] });
  });

  it("a name bound in another test does not count", () => {
    const source = `import { expect, test } from "bun:test";\ntest("a", () => {\n  const items = container.querySelectorAll("li");\n  expect(items.length).toBe(1);\n});\ntest("b", () => {\n  expect(items[0].textContent).toBe("x");\n});\n`;
    expect(widenContainerText(source).changes).toEqual([]);
  });

  it("(g) an empty or whitespace-only exact check on a container is left alone (review F1)", () => {
    const empty = body('  const list = container.querySelector("ul");\n  expect(list?.textContent).toBe("");');
    expect(widenContainerText(empty)).toEqual({ source: empty, changes: [] });
    const space = body('  const list = container.querySelector("ul");\n  expect(list?.textContent).toBe(" ");');
    expect(widenContainerText(space)).toEqual({ source: space, changes: [] });
  });

  it("(g) the guard is per check: an empty check stays and a non-empty li check in the same test is widened", () => {
    const before = body('  const list = container.querySelector("ul");\n  expect(list?.textContent).toBe("");\n  const items = container.querySelectorAll("li");\n  expect(items?.[0].textContent).toBe("Buy milk");');
    const after = body('  const list = container.querySelector("ul");\n  expect(list?.textContent).toBe("");\n  const items = container.querySelectorAll("li");\n  expect(items?.[0].textContent).toContain("Buy milk");');
    const r = widenContainerText(before);
    expect(r.source).toBe(after);
    expect(r.changes.length).toBe(1);
    expect(r.changes[0].line).toBe(8);
  });

  it("(f) redContentCheck returns textWidened naming the line and the widened source", () => {
    const source = body('  const items = container.querySelectorAll("li");\n  expect(a(items).length).toBe(1);\n  expect(items?.[0].textContent).toBe("Buy milk");');
    const r = check(source);
    expect(r.reason).toBeNull();
    expect(r.textWidened?.length).toBe(1);
    expect(r.textWidened?.[0].line).toBe(7);
    expect(r.source).toContain('expect(items?.[0].textContent).toContain("Buy milk");');
    const detail = ruleReason("container-text-widened", 1, TEST, r.textWidened!);
    const feedback = ruleFeedback("container-text-widened", TEST, r.textWidened!);
    expect(detail).toContain("line 7: ");
    expect(feedback).toContain("line 7: ");
  });

  it("(f) a test with nothing to widen has no textWidened", () => {
    expect(check(body("  expect(a()).toBe(1);")).textWidened).toBeUndefined();
  });

  it("the rules table has the row, as a repair", () => {
    const rule = RED_RULES.find((r) => r.id === "container-text-widened");
    expect(rule).toBeDefined();
    expect(rule!.decision).toBe("repair");
    expect(rule!.feedback).toBeDefined();
  });
});
