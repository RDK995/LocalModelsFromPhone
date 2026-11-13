import { describe, it, expect } from "bun:test";
import { testUsesTaskFiles } from "./redTestShape";
import { usesNoTaskFileReason } from "./redRules";

// FR191 (1): a bare file name in a test next to the test file names the task file next to it.
describe("testUsesTaskFiles bare names next to the test file (FR191 (1), AC190(a))", () => {
  it("is true when the page is read with path.join(__dirname, 'index.html')", () => {
    const source = `import { readFileSync } from 'fs';\nimport path from 'path';\nconst html = readFileSync(path.join(__dirname, 'index.html'), 'utf8');\nexpect(html).toContain('Welcome');\n`;
    expect(testUsesTaskFiles("src/index.test.ts", source, ["src/index.html"])).toBe(true);
  });

  it("is true when the page is read with path.resolve(__dirname, \"index.html\")", () => {
    const source = `import { readFileSync } from 'fs';\nimport path from 'path';\nconst html = readFileSync(path.resolve(__dirname, "index.html"), 'utf8');\nexpect(html).toContain('Welcome');\n`;
    expect(testUsesTaskFiles("src/index.test.ts", source, ["src/index.html"])).toBe(true);
  });

  it("is false when the only file literal is a bare 'other.html'", () => {
    const source = `const html = readFileSync(path.join(__dirname, 'other.html'), 'utf8');\nexpect(html).toContain('Welcome');\n`;
    expect(testUsesTaskFiles("src/index.test.ts", source, ["src/index.html"])).toBe(false);
  });

  it("is false when 'index.html' appears only as a test title", () => {
    const source = `test('index.html', () => { expect(1).toBe(1) })\n`;
    expect(testUsesTaskFiles("src/index.test.ts", source, ["src/index.html"])).toBe(false);
  });

  it("is false when 'index.html' appears only as a describe title", () => {
    const source = `describe("index.html", () => { it("works", () => { expect(1).toBe(1) }) })\n`;
    expect(testUsesTaskFiles("src/index.test.ts", source, ["src/index.html"])).toBe(false);
  });

  it("keeps the root-relative match: tests/a.test.ts with 'src/x.ts' matches src/x.ts", () => {
    const source = `const x = readFileSync("src/x.ts", "utf8");\n`;
    expect(testUsesTaskFiles("tests/a.test.ts", source, ["src/x.ts"])).toBe(true);
  });

  it("keeps './index.html' relative to the test file as a match", () => {
    const source = `const html = readFileSync('./index.html', 'utf8');\n`;
    expect(testUsesTaskFiles("src/index.test.ts", source, ["src/index.html"])).toBe(true);
  });

  it("does not mutate its inputs", () => {
    const files = ["src/index.html", "package.json"];
    const copy = [...files];
    testUsesTaskFiles("src/index.test.ts", `readFileSync('index.html');\n`, files);
    expect(files).toEqual(copy);
  });
});

// FR191 (2): the "Read ... in the test file." wording when every task file is a non-importable file.
describe("usesNoTaskFileReason non-importable files (FR191 (2), AC190(c))", () => {
  it("ends with 'Read ... in the test file.' for one html file", () => {
    expect(usesNoTaskFileReason("src/index.test.ts", ["src/index.html"])).toBe(
      "Red stage: src/index.test.ts does not use src/index.html, so it cannot fail because that code is missing. Read src/index.html in the test file.",
    );
  });

  it("joins several non-importable files with ', ' in input order", () => {
    expect(usesNoTaskFileReason("src/index.test.ts", ["src/a.css", "src/b.json"])).toBe(
      "Red stage: src/index.test.ts does not use src/a.css, src/b.json, so it cannot fail because that code is missing. Read src/a.css, src/b.json in the test file.",
    );
  });

  it("matches the extension case-insensitively", () => {
    expect(usesNoTaskFileReason("src/index.test.ts", ["src/INDEX.HTML"])).toBe(
      "Red stage: src/index.test.ts does not use src/INDEX.HTML, so it cannot fail because that code is missing. Read src/INDEX.HTML in the test file.",
    );
  });

  it("keeps the import wording when a list has a .svelte file and a .ts file", () => {
    expect(usesNoTaskFileReason("src/routes/+page.test.ts", ["src/routes/+page.svelte", "src/x.ts"])).toBe(
      "Red stage: src/routes/+page.test.ts does not use src/routes/+page.svelte, src/x.ts, so it cannot fail because that code is missing. Import the code under test in the test file.",
    );
  });

  it("keeps the import wording when a list has an html file and a .ts file", () => {
    expect(usesNoTaskFileReason("src/index.test.ts", ["src/index.html", "src/x.ts"])).toBe(
      "Red stage: src/index.test.ts does not use src/index.html, src/x.ts, so it cannot fail because that code is missing. Import the code under test in the test file.",
    );
  });

  it("keeps the import wording for an empty list", () => {
    expect(usesNoTaskFileReason("src/index.test.ts", [])).toBe(
      "Red stage: src/index.test.ts does not use , so it cannot fail because that code is missing. Import the code under test in the test file.",
    );
  });
});
