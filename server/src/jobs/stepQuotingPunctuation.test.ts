import { describe, it, expect } from "bun:test";
import { checkProposal } from "./scenarios";

/**
 * Fix 2026-11-24 (live job f8b81ce1, test-frontend-react): FR126's word quoting wrapped the whole whitespace-separated word, so a
 * list like "react-dom, @vitejs/plugin-react, and tailwindcss" became "\"@vitejs/plugin-react,\"" and the locked check asked for a
 * package whose name ends in a comma. Sentence punctuation after a quoted word now stays outside the quotes.
 */
const stepOf = (thenText: string) => ({
  feature: "Scaffold",
  scenarios: [{ name: "Deps", label: "new", given: [{ new_step: "the project root is available" }], when: [{ new_step: "I read package.json" }], then: [{ new_step: thenText }] }],
});
const quotedThen = (thenText: string): string => {
  const r = checkProposal(stepOf(thenText), []);
  if (!r.ok) throw new Error(`expected accepted: ${r.reason}`);
  return (r.value.scenarios[0]!.then[0] as { new_step: string }).new_step;
};

describe("FR126 word quoting keeps sentence punctuation outside the quotes", () => {
  it("the live job's step: the comma after @vitejs/plugin-react stays outside", () => {
    expect(quotedThen("package.json lists vite, react, react-dom, @vitejs/plugin-react, and tailwindcss among its dependencies")).toBe(
      'package.json lists vite, react, react-dom, "@vitejs/plugin-react", and tailwindcss among its dependencies'
    );
  });
  it("a full stop, semicolon, colon, question or exclamation mark after a path stays outside", () => {
    expect(quotedThen("the entry is src/main.tsx.")).toBe('the entry is "src/main.tsx".');
    expect(quotedThen("it reads src/a.ts; then stops")).toBe('it reads "src/a.ts"; then stops');
    expect(quotedThen("open src/a.ts: it is there")).toBe('open "src/a.ts": it is there');
    expect(quotedThen("is it src/a.ts?")).toBe('is it "src/a.ts"?');
    expect(quotedThen("it is src/a.ts!")).toBe('it is "src/a.ts"!');
  });
  it("several trailing marks stay outside together", () => {
    expect(quotedThen("the files are a/b.ts, c/d.ts.,")).toBe('the files are "a/b.ts", "c/d.ts".,');
  });
  it("a word with no trailing punctuation is quoted as before", () => {
    expect(quotedThen("the file src/main.tsx exists")).toBe('the file "src/main.tsx" exists');
  });
  it("a word that is only special characters plus punctuation keeps the punctuation outside", () => {
    expect(quotedThen("the separator is /, always")).toBe('the separator is "/", always');
  });
});
