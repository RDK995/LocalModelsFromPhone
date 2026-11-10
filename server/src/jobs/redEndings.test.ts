import { describe, it, expect } from "bun:test";
import { readFileSync } from "fs";
import { join } from "path";
import { redContentCheck } from "./redContent";
import { pathsCorrectedDetail, pathsCorrectedFeedback } from "./redCrash";
import { endingsCorrectedDetail, endingsCorrectedFeedback } from "./redEndings";

const fixture = JSON.parse(
  readFileSync(join(import.meta.dir, "../../fixtures/red-tests/tests/2026-11-10T22-54-57-027Z-xpsbb1__920e21e8__t0-a1.json"), "utf8"),
) as { text: string; test_file: string; task_files: string[]; files: string[] };

function wrap(line: string): string {
  return `import { describe, it, expect } from "bun:test";\nimport * as fs from "fs";\n\n${line}\n`;
}
const check = (text: string, taskFiles: string[], files: string[] = []) =>
  redContentCheck({ testFile: "index.test.ts", source: text, taskFiles, exists: (p) => files.includes(p) });
const page = (literal: string) =>
  wrap(`describe("page", () => {\n  it("links", () => {\n    const html = fs.readFileSync("./index.html", "utf-8");\n    expect(html).toContain(${literal});\n  });\n});`);

describe("file endings in the red content check (FR200 (1))", () => {
  it("AC1: the recorded red test of run xpsbb1 is corrected to src/app.ts", () => {
    const r = redContentCheck({ testFile: "index.test.ts", source: fixture.text, taskFiles: ["index.html", "src/styles.css", "src/app.ts"], exists: (p) => fixture.files.includes(p) });
    expect(r.reason).toBeNull();
    expect(r.source).toContain('src="./src/app.ts"');
    expect(r.source).not.toContain('src="./src/app.js"');
    expect(r.endingsCorrected).toEqual([{ before: "./src/app.js", after: "./src/app.ts" }]);
    expect(r.pathsCorrected).toBeUndefined();
  });

  it("keeps the literal's own ./ prefix, or its absence, and the surrounding text", () => {
    const a = check(page("'src/app.js'"), ["index.html", "src/app.ts"]);
    expect(a.source).toContain("toContain('src/app.ts')");
    expect(a.endingsCorrected).toEqual([{ before: "src/app.js", after: "src/app.ts" }]);
    const b = check(page("`<script src=\"./src/app.js\"></script>`"), ["index.html", "src/app.ts"]);
    expect(b.source).toContain('`<script src="./src/app.ts"></script>`');
  });

  it("endingsCorrected is absent when nothing was rewritten", () => {
    const r = check(page("'./src/app.ts'"), ["index.html", "src/app.ts"]);
    expect(r.reason).toBeNull();
    expect(r.endingsCorrected).toBeUndefined();
  });

  it("leaves alone a path that exists", () => {
    const r = check(page("'./src/app.js'"), ["index.html", "src/app.ts"], ["src/app.js"]);
    expect(r.source).toContain("'./src/app.js'");
    expect(r.endingsCorrected).toBeUndefined();
  });

  it("leaves alone a path that is itself a task file", () => {
    const r = check(page("'./src/app.js'"), ["index.html", "src/app.ts", "src/app.js"]);
    expect(r.source).toContain("'./src/app.js'");
    expect(r.endingsCorrected).toBeUndefined();
  });

  it("leaves alone a path that is only in a comment", () => {
    const text = page("'<h1>'").replace('describe("page"', "// the page loads ./src/app.js later\n/* or ./src/app.js */\ndescribe(\"page\"");
    const r = check(text, ["index.html", "src/app.ts"]);
    expect(r.source).toBe(text);
    expect(r.endingsCorrected).toBeUndefined();
  });

  it("matches only when the folder and base name are identical and both endings are JS/TS", () => {
    expect(check(page("'./src/app.css'"), ["index.html", "src/app.ts"]).endingsCorrected).toBeUndefined();
    expect(check(page("'./lib/app.js'"), ["index.html", "src/app.ts"]).endingsCorrected).toBeUndefined();
    expect(check(page("'./src/app.json'"), ["index.html", "src/app.ts"]).endingsCorrected).toBeUndefined();
    expect(check(page("'./src/app.js'"), ["index.html", "src/app.css"]).endingsCorrected).toBeUndefined();
  });

  it("two candidate task files turn the test down with a plain reason", () => {
    const text = page("'./src/app.js'");
    const r = check(text, ["index.html", "src/app.ts", "src/app.tsx"]);
    expect(r.endingsCorrected).toBeUndefined();
    expect(r.source).toBe(text);
    expect(r.reason).toContain("./src/app.js");
    expect(r.reason).toContain("src/app.ts");
    expect(r.reason).toContain("src/app.tsx");
  });

  it("detail and feedback texts", () => {
    const c = [{ before: "./src/app.js", after: "./src/app.ts" }];
    expect(endingsCorrectedDetail(1, "index.test.ts", c)).toBe("task 1: index.test.ts: ./src/app.js -> ./src/app.ts (the file ending did not match the task file src/app.ts)");
    expect(endingsCorrectedFeedback("index.test.ts", c)).toBe("The server changed index.test.ts: ./src/app.js now reads ./src/app.ts, because the task's file is src/app.ts.");
  });

  it("the climbing path texts are unchanged", () => {
    const c = [{ before: "resolve(import.meta.dir, '..', 'a.ts')", after: "resolve(import.meta.dir, 'a.ts')" }];
    expect(pathsCorrectedDetail(2, "a.test.ts", c)).toBe(`task 2: a.test.ts: ${c[0].before} -> ${c[0].after} (the path climbed above the project)`);
    expect(pathsCorrectedFeedback("a.test.ts", c)).toBe(`The server changed a.test.ts: ${c[0].before} now reads ${c[0].after}, because '..' pointed outside the project.`);
  });
});
