import { describe, expect, test } from "bun:test";
import { DEFAULT_SIMILARITY_THRESHOLD, applySearchReplace } from "./forgivingApplier";

const FILE = ["function a() {", "  const total = 1;", "  return total;", "}", ""].join("\n");

describe("applySearchReplace", () => {
  test("threshold constant is 0.9", () => {
    expect(DEFAULT_SIMILARITY_THRESHOLD).toBe(0.9);
  });

  test("exact single match applies", () => {
    const r = applySearchReplace(FILE, "  return total;", "  return total + 1;");
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.match).toBe("exact");
      expect(r.similarity).toBe(1);
      expect(r.startLine).toBe(3);
      expect(r.content).toBe(FILE.replace("return total;", "return total + 1;"));
    }
  });

  test("exact duplicate is ambiguous and leaves file unchanged", () => {
    const text = "x = 1;\ny = 2;\nx = 1;\n";
    const r = applySearchReplace(text, "x = 1;", "x = 3;");
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reason).toBe("ambiguous");
      expect(r.content).toBe(text);
    }
  });

  test("indentation-only difference applies and replacement is re-indented", () => {
    const r = applySearchReplace(
      FILE,
      "const total = 1;\nreturn total;",
      "const total = 2;\nif (total) {\n  return total;\n}",
    );
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.match).toBe("whitespace");
      expect(r.content).toBe(
        "function a() {\n  const total = 2;\n  if (total) {\n    return total;\n  }\n}\n",
      );
    }
  });

  test("internal whitespace difference applies", () => {
    const r = applySearchReplace(FILE, "  const   total =\t1;", "  const total = 5;");
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.match).toBe("whitespace");
      expect(r.content).toContain("  const total = 5;");
    }
  });

  test("near match above threshold applies", () => {
    const r = applySearchReplace(FILE, "  const totel = 1;\n  return total;", "  const total = 9;\n  return total;");
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.match).toBe("near");
      expect(r.similarity).toBeGreaterThanOrEqual(DEFAULT_SIMILARITY_THRESHOLD);
      expect(r.similarity).toBeLessThan(1);
      expect(r.content).toBe("function a() {\n  const total = 9;\n  return total;\n}\n");
    }
  });

  test("same near text below a raised threshold is no_match", () => {
    const r = applySearchReplace(FILE, "  const totel = 1;\n  return total;", "x", { threshold: 0.999 });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reason).toBe("no_match");
      expect(r.content).toBe(FILE);
    }
  });

  test("two equally near windows are ambiguous", () => {
    const text = "let value1 = compute(a);\nother();\nlet value2 = compute(a);\n";
    const r = applySearchReplace(text, "let value3 = compute(a);", "z();");
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reason).toBe("ambiguous");
      expect(r.content).toBe(text);
    }
  });

  test("no match at all is no_match", () => {
    const r = applySearchReplace(FILE, "completely different thing here", "x");
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reason).toBe("no_match");
      expect(r.content).toBe(FILE);
    }
  });

  test("empty and whitespace-only search is rejected", () => {
    for (const s of ["", "  \n\t\n"]) {
      const r = applySearchReplace(FILE, s, "x");
      expect(r.ok).toBe(false);
      if (!r.ok) {
        expect(r.reason).toBe("empty_search");
        expect(r.content).toBe(FILE);
      }
    }
  });

  test("CRLF file keeps CRLF", () => {
    const text = "a\r\n  b = 1;\r\nc\r\n";
    const r = applySearchReplace(text, "b = 1;\n", "b = 2;\nb2 = 3;\n");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.content).toBe("a\r\n  b = 2;\r\nb2 = 3;\r\nc\r\n");
  });

  test("trailing newline preserved and absent newline stays absent", () => {
    const withNl = applySearchReplace("a\nb\n", "b", "c");
    expect(withNl.ok && withNl.content).toBe("a\nc\n");
    const without = applySearchReplace("a\n  b", "b", "c");
    expect(without.ok && without.content).toBe("a\n  c");
  });
});
