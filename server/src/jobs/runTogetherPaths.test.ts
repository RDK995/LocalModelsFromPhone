import { describe, it, expect } from "bun:test";
import { cutRunTogetherPaths, judgeEntry } from "./runTogetherPaths";

/** M63zzzzn-AC1/AC2: FR210 (1), (5)(a)-(c). */
const reply = (...files: string[][]): string => JSON.stringify({ tasks: files.map((f) => ({ goal: "g", files: f })) });

describe("judgeEntry", () => {
  it("(a) two known names inside, one off a folder boundary, is run-together and covered", () => {
    const r = judgeEntry("vite.config.ts.src/app.htmlsrc/app.css", ["vite.config.ts", "src/app.html", "src/app.css"]);
    expect(r).toEqual({ runTogether: true, cover: ["vite.config.ts", "src/app.html", "src/app.css"] });
  });
  it("(b) a folder segment with a listed ending then more text is run-together", () => {
    expect(judgeEntry("vite.config.ts.src", []).runTogether).toBe(false); // last segment is not a folder
    expect(judgeEntry("vite.config.ts.src/a.ts", []).runTogether).toBe(true);
    expect(judgeEntry("app.htmlsrc/a.ts", []).runTogether).toBe(true);
    expect(judgeEntry("x.jsonfoo/a.ts", []).runTogether).toBe(true);
    expect(judgeEntry("x.json/a.ts", []).runTogether).toBe(false);
  });
  it("is not covered when text lies between names", () => {
    const r = judgeEntry("vite.config.ts.src/app.htmlsrc/routes/+layout.svltesrc/app.css", ["vite.config.ts", "src/app.html", "src/app.css"]);
    expect(r).toEqual({ runTogether: true });
  });
  it("one known name inside is not run-together", () => {
    expect(judgeEntry("domain.ts", ["main.ts"]).runTogether).toBe(false);
    expect(judgeEntry("src/domain.ts", ["main.ts", "domain.ts"]).runTogether).toBe(false);
    expect(judgeEntry("src/index.ts", ["index.ts"]).runTogether).toBe(false);
    expect(judgeEntry("foo.test.ts", ["foo.ts", "test.ts"]).runTogether).toBe(false);
    expect(judgeEntry("src/a.ts/b.ts", ["a.ts", "b.ts"]).runTogether).toBe(false);
  });
});

describe("cutRunTogetherPaths", () => {
  it("cuts a covered entry apart in place with one clause", () => {
    const r = cutRunTogetherPaths(reply(["vite.config.ts", "src/app.html"], ["vite.config.ts.src/app.htmlsrc/app.css", "src/app.css"]), "Make src/app.css");
    expect(r.reasons).toEqual([]);
    expect(r.split).toEqual([`task 2: "vite.config.ts.src/app.htmlsrc/app.css" -> vite.config.ts, src/app.html, src/app.css`]);
    expect((JSON.parse(r.content) as { tasks: { files: string[] }[] }).tasks[1].files).toEqual(["vite.config.ts", "src/app.html", "src/app.css"]);
  });
  it("sends back an entry that is not covered", () => {
    const r = cutRunTogetherPaths(reply(["svelte.config.js", "vite.config.ts.src/app.htmlsrc/routes/+layout.svltesrc/app.css"]), "vite.config.ts src/app.html src/app.css");
    expect(r.reasons).toEqual([`Task 1 lists "vite.config.ts.src/app.htmlsrc/routes/+layout.svltesrc/app.css", which looks like several file names joined together; list each file separately.`]);
  });
  it("leaves unparseable replies and ones without tasks alone", () => {
    expect(cutRunTogetherPaths("nope")).toEqual({ content: "nope", split: [], reasons: [] });
    expect(cutRunTogetherPaths("{}").reasons).toEqual([]);
  });
  it("changes nothing for ordinary plans", () => {
    const c = reply(["main.ts", "domain.ts", "src/index.ts", "index.ts", "foo.test.ts"]);
    expect(cutRunTogetherPaths(c)).toEqual({ content: c, split: [], reasons: [] });
  });
});
