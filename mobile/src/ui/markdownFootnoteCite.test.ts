/**
 * FR264 / AC263 (app part): footnote-style source numbers [^1^], [^1], [^1, 3^]
 * parse exactly like [1] / [1, 3]. Display-time only.
 */
import { describe, test, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseMarkdown, parseInline } from "./markdown";
import type { Inline } from "./markdown";
import { presentCitation } from "./inlineLink";
import type { LinkSource } from "./sourceLinks";

const cite = (raw: string, ...numbers: number[]): Inline => ({ type: "cite", numbers, raw });
const t = (text: string): Inline => ({ type: "text", text });

describe("footnote-style citations parse like [n]", () => {
  const pairs: [string, string][] = [
    ["a[^1^]", "a[1]"],
    ["a[^1]", "a[1]"],
    ["a [^2^] b", "a [2] b"],
    ["a[^1^][^2^]", "a[1][2]"],
    ["a[^1, 3^]", "a[1, 3]"],
    ["a[^1,3^]", "a[1,3]"],
    ["a[^1, 3]", "a[1, 3]"],
  ];
  for (const [fn, plain] of pairs) {
    test(`${fn} equals ${plain}`, () => {
      expect(parseMarkdown(fn)).toEqual(parseMarkdown(plain));
      expect(parseInline(fn)).toEqual(parseInline(plain));
    });
  }

  test("adjacent footnotes are each their own citation", () => {
    expect(parseInline("[^1^][^2^]")).toEqual([cite("[1]", 1), cite("[2]", 2)]);
  });

  test("raw shown for an unmatched number has no ^", () => {
    for (const s of ["[^1^]", "[^1]", "[^1, 3^]"]) {
      const out = parseInline(s);
      expect(out).toHaveLength(1);
      expect((out[0] as { raw: string }).raw).not.toContain("^");
    }
  });

  test("numbers match a saved source via presentCitation, else plain", () => {
    const sources = [{ title: "T", url: "https://example.com/a", n: 1 }];
    const c = parseInline("x[^1^][^2^]").filter((n) => n.type === "cite") as Extract<Inline, { type: "cite" }>[];
    expect(presentCitation(c[0]!.numbers[0]!, sources).kind).toBe("source");
    expect(presentCitation(c[1]!.numbers[0]!, sources).kind).toBe("plain");
  });
});

describe("left as they are", () => {
  test("2^10 stays text", () => {
    expect(parseInline("2^10")).toEqual([t("2^10")]);
  });
  test("^ inside a code span stays", () => {
    expect(parseInline("`[^1^]`")).toEqual([{ type: "code", text: "[^1^]" }]);
  });
  test("^ inside a code block stays", () => {
    expect(parseMarkdown("```\n[^1^]\n```")).toEqual([
      { type: "codeBlock", language: null, text: "[^1^]" },
    ]);
  });
  test("markdown link [^1^](url) is a citation (FR265)", () => {
    const out = parseInline("[^1^](https://example.com)");
    expect(out.some((n) => n.type === "cite")).toBe(true);
    expect(out.some((n) => n.type === "link")).toBe(false);
  });
  test("existing [n], [n, m], 【n】 unchanged", () => {
    expect(parseInline("[1]")).toEqual([cite("[1]", 1)]);
    expect(parseInline("[1, 3]")).toEqual([cite("[1, 3]", 1, 3)]);
    expect(parseInline("【2】")).toEqual([cite("【2】", 2)]);
  });
});

describe("MarkdownText render path for footnote citations (FR264)", () => {
  const md = readFileSync(join(import.meta.dir, "MarkdownText.tsx"), "utf-8");
  const citeStart = md.indexOf('case "cite"');
  const linkStart = md.indexOf('case "link"');
  const citeCase = md.slice(citeStart, linkStart);

  test("cite case is found before the link case", () => {
    expect(citeStart).toBeGreaterThan(0);
    expect(linkStart).toBeGreaterThan(citeStart);
  });
  test("cite case maps node.numbers through presentCitation with ctx.sources", () => {
    expect(citeCase).toContain("node.numbers.map((n) => presentCitation(n, ctx.sources))");
  });
  test("cite case renders SourceLogo for presented source items", () => {
    expect(citeCase).toContain('p.kind !== "source"');
    expect(citeCase).toContain("<SourceLogo");
  });
  test("cite case returns node.raw for non-source items and without iconCache/onOpenSource", () => {
    expect(citeCase).toContain("if (ctx.iconCache && ctx.onOpenSource)");
    expect(citeCase.match(/return node\.raw;/g)?.length).toBeGreaterThanOrEqual(2);
  });

  const sources: LinkSource[] = [
    { title: "One", url: "https://one.example.com/a", n: 1 },
    { title: "Two", url: "https://two.example.com/b", n: 2 },
    { title: "Three", url: "https://three.example.com/c", n: 3 },
  ];
  const renderCases: [string, number[][], string[]][] = [
    ["[^1^]", [[1]], ["[1]"]],
    ["[^1]", [[1]], ["[1]"]],
    ["[^1, 3^]", [[1, 3]], ["[1, 3]"]],
    ["[^1^][^2^]", [[1], [2]], ["[1]", "[2]"]],
  ];
  for (const [input, numberLists, raws] of renderCases) {
    test(`${input} gives source kind for saved numbers and plain raw text`, () => {
      const nodes = parseInline(input).filter(
        (n): n is Extract<Inline, { type: "cite" }> => n.type === "cite",
      );
      expect(nodes.map((n) => n.numbers)).toEqual(numberLists);
      expect(nodes.map((n) => n.raw)).toEqual(raws);
      for (const raw of raws) expect(raw).not.toContain("^");
      for (const node of nodes) {
        for (const num of node.numbers) {
          const saved = sources.find((s) => s.n === num)!;
          expect(presentCitation(num, sources)).toMatchObject({ kind: "source", url: saved.url });
          expect(presentCitation(num, []).kind).not.toBe("source");
        }
      }
    });
  }
});

describe("footnote-style citations written as links (FR265)", () => {
  const url = "https://x.example.com/p";
  const cases: [string, string][] = [
    [`a[^1^](${url})`, "a[1]"],
    [`a[^1](${url})`, "a[1]"],
    [`a [^1, 3^](${url}) b`, "a [1, 3] b"],
    [`a[^1,3^](${url})`, "a[1,3]"],
    [`a[^1^](${url})[^2^](${url})`, "a[1][2]"],
  ];
  for (const [fn, plain] of cases) {
    test(`${fn} equals ${plain}`, () => {
      expect(parseInline(fn)).toEqual(parseInline(plain));
      expect(parseMarkdown(fn)).toEqual(parseMarkdown(plain));
    });
  }
  test("no link node and no URL text remain", () => {
    const out = parseInline(`[^1^](${url})`);
    expect(out).toEqual([cite("[1]", 1)]);
    expect(JSON.stringify(out)).not.toContain("x.example.com");
  });
  test("saved number gives source kind, unsaved gives plain", () => {
    const sources = [{ title: "T", url: "https://example.com/a", n: 1 }];
    const c = parseInline(`x[^1^](${url})[^2](${url})`).filter((n) => n.type === "cite") as Extract<Inline, { type: "cite" }>[];
    expect(presentCitation(c[0]!.numbers[0]!, sources).kind).toBe("source");
    expect(presentCitation(c[1]!.numbers[0]!, sources).kind).toBe("plain");
  });
  test("ordinary links stay links", () => {
    for (const s of [`[1](${url})`, `[docs](${url})`]) {
      expect(parseInline(s).some((n) => n.type === "link")).toBe(true);
      expect(parseInline(s).some((n) => n.type === "cite")).toBe(false);
    }
  });
  test("code span and code block keep the link form", () => {
    expect(parseInline(`\`[^1^](${url})\``)).toEqual([{ type: "code", text: `[^1^](${url})` }]);
    expect(parseMarkdown(`\`\`\`\n[^1^](${url})\n\`\`\``)).toEqual([
      { type: "codeBlock", language: null, text: `[^1^](${url})` },
    ]);
  });
  test("2^10 stays text", () => {
    expect(parseInline("2^10")).toEqual([t("2^10")]);
  });
});
