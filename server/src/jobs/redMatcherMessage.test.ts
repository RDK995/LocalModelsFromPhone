import { describe, it, expect } from "bun:test";
import { join } from "path";
import { loadRedFixtures } from "./redReplay";
import { filterRedTypecheck, redEditRepairs } from "./redEditCheck";
import { RED_RULES, redContentCheck, ruleFeedback, ruleReason, asWrittenMessageLines, dropMatcherMessages } from "./redRules";

// FR239 (2), AC238: a Jest-style message argument on a one-argument bun:test matcher is dropped and kept as a comment.
const DIR = join(import.meta.dir, "../../fixtures/red-tests/tests");
const ID = "2026-11-15T16-47-03-452Z-yf1yca__e5d423bb__t0-a2";
const fixture = loadRedFixtures(DIR).find((f) => f.id === ID)!;
const known = new Set(fixture.files);
const fixtureInput = (source: string) => ({
  testFile: fixture.test_file,
  source,
  taskFiles: fixture.task_files,
  fileOwners: new Map(Object.entries(fixture.file_owners ?? {})),
  outOfTask: "certain_only" as const,
  exists: (p: string) => known.has(p),
});

const TEST = "src/a.test.ts";
const check = (source: string) =>
  redContentCheck({ testFile: TEST, source, taskFiles: ["src/a.ts"], exists: () => false });
const body = (lines: string): string => `import { expect, test } from "bun:test";\nimport { a } from "./a";\n\ntest("t", () => {\n${lines}\n});\n`;

describe("matcher-message-dropped (FR239 (2))", () => {
  it("(a) drops the message of all five toBe calls in the fixture and keeps each as a trailing comment", () => {
    expect(fixture).toBeDefined();
    const r = redContentCheck(fixtureInput(fixture.text!));
    expect(r.reason).toBeNull();
    expect(r.messagesDropped?.length).toBe(5);
    expect(r.source).toContain('expect(existsSync(htmlPath)).toBe(true); // src/index.html should exist');
    expect(r.source).toContain("expect(/<header[\\s>]/i.test(html)).toBe(true); // should contain a <header> element");
    expect(r.source).not.toContain('toBe(true, "');
    expect(r.source.split("\n").filter((l) => /\.toBe\(true\); \/\/ /.test(l)).length).toBe(5);
    expect(r.messagesDropped!.map((m) => m.line)).toEqual([7, 14, 19, 24, 29]);
  });

  it("(b) leaves toHaveProperty with a value and a non-string extra argument exactly as is", () => {
    const src = body('  expect(a).toHaveProperty("k", "v");\n  expect(a).toBe(1, someVariable);\n  expect(a).toBe(1, 2);\n  expect(a).toBe(1, `x${y}`);');
    const r = check(src);
    expect(r.messagesDropped).toBeUndefined();
    expect(r.source).toBe(src);
  });

  it("(c) handles single quotes, double quotes and a template literal", () => {
    const r = check(body("  expect(a).toEqual(1, 'one');\n  expect(a).toContain(\"x\", \"two\");\n  expect(a).toMatch(/x/, `three`);"));
    expect(r.messagesDropped?.length).toBe(3);
    expect(r.source).toContain("expect(a).toEqual(1); // one");
    expect(r.source).toContain('expect(a).toContain("x"); // two');
    expect(r.source).toContain("expect(a).toMatch(/x/); // three");
  });

  it("(c) handles a call that spans several lines, with the comment on the closing-paren line", () => {
    const r = check(body('  expect(a)\n    .toBe(\n      1,\n      "multi line message",\n    );\n  expect(a).toBe(2);'));
    expect(r.messagesDropped?.length).toBe(1);
    expect(r.source).toContain("expect(a)\n    .toBe(\n      1\n    ); // multi line message\n  expect(a).toBe(2);");
  });

  it("(c) handles a comma and a paren inside the message and inside the first argument", () => {
    const r = check(body('  expect(f(1, ")")).toBe(g(2, 3), "a, b) (c");'));
    expect(r.messagesDropped?.length).toBe(1);
    expect(r.source).toContain('expect(f(1, ")")).toBe(g(2, 3)); // a, b) (c');
  });

  it("(c) drops two messages on one line into one comment line each ending", () => {
    const r = check(body('  expect(a).toBe(1, "x"); expect(a).toBe(2, "y");'));
    expect(r.messagesDropped?.length).toBe(2);
    expect(r.source).toContain("expect(a).toBe(1); expect(a).toBe(2); // x // y");
  });

  it("(c) leaves a matcher text inside a string or comment alone", () => {
    const src = body('  const s = "expect(a).toBe(1, \\"m\\")";\n  // expect(a).toBe(1, "m")\n  expect(s).toBe("v");');
    const r = check(src);
    expect(r.messagesDropped).toBeUndefined();
    expect(r.source).toBe(src);
  });

  it("(d) redEditRepairs reports the repair and filterRedTypecheck counts a TS2554 on those lines as handled", () => {
    const red = redEditRepairs({ testFile: fixture.test_file, source: fixture.text!, taskFiles: fixture.task_files, exists: (p) => known.has(p) });
    expect(red.messagesDropped?.length).toBe(5);
    const handled = `${fixture.test_file}(7,57): error TS2554: Expected 1 arguments, but got 2.`;
    const other = `${fixture.test_file}(5,1): error TS2554: Expected 1 arguments, but got 2.`;
    const r = filterRedTypecheck(`${handled}\n${other}`, red);
    expect(r.remaining).toEqual([other]);
    expect(r.handledLine).toContain("toBe");
    expect(r.handledLine).toContain("line 7");
    const all = filterRedTypecheck(handled, red);
    expect(all.remaining).toEqual([]);
    expect(all.handledLine).toContain("found only what the red check handles");
  });

  // F1 (cycle 1): the line numbers are the model's own file, even when earlier corrections add lines above the call.
  const NO_IMPORT = 'import { a } from "./a";\n\ntest("t", () => {\n  expect(a).toBe(1, "msg");\n});\n';

  it("(f) with no bun:test import, messagesDropped line is the as-written line and a TS2554 there is handled", () => {
    const red = redEditRepairs({ testFile: TEST, source: NO_IMPORT, taskFiles: ["src/a.ts"], exists: () => false });
    expect(red.messagesDropped?.[0].line).toBe(4);
    const r = filterRedTypecheck(`${TEST}(4,13): error TS2554: Expected 1 arguments, but got 2.`, red);
    expect(r.remaining).toEqual([]);
    expect(r.handledLine).not.toBeNull();
  });

  it("(g) the event detail and the model feedback name the line of the corrected file", () => {
    const r = check(NO_IMPORT);
    expect(r.messagesDropped?.[0].line).toBe(4);
    expect(r.source.split("\n")[4]).toContain("expect(a).toBe(1); // msg");
    const detail = ruleReason("matcher-message-dropped", 1, TEST, r.messagesDropped!);
    const feedback = ruleFeedback("matcher-message-dropped", TEST, r.messagesDropped!);
    expect(detail).toContain("line 5: ");
    expect(feedback).toContain("line 5: ");
    expect(detail).not.toContain("line 4: ");
  });

  it("(h) when the as-written changes cannot be paired, the fallback shifts by every line the corrections added to the file", () => {
    const written = 'test("t", () => {\n  expect(a).toBe(1, "msg");\n});\n';
    // Two lines added above, one below, and the matcher argument itself rewritten: `before` differs, so no pairing.
    const corrected = `import { expect } from "bun:test";\nimport { a } from "./a";\n${written.replace("toBe(1,", "toBe(2,")}// end\n`;
    const changes = dropMatcherMessages(corrected).changes;
    expect(changes[0].line).toBe(4);
    expect(dropMatcherMessages(written).changes[0].before).not.toBe(changes[0].before);
    const r = asWrittenMessageLines(written, corrected, changes);
    // Paired, it would be line 2 (the as-written call); the fallback takes off all 3 added lines: 4 - 3 = 1.
    expect(r[0].line).toBe(1);
    expect(r[0].endLine).toBe(1);
    expect(r[0].correctedLine).toBe(4);
  });

  it("(i) a file-ending correction inside the matcher call takes the fallback in redContentCheck, still on the as-written line", () => {
    const written = 'import { a } from "./a";\n\ntest("t", () => {\n  expect(a.paths).toContain("src/a.js", "lists the file");\n});\n';
    const r = check(written);
    expect(r.endingsCorrected).toEqual([{ before: "src/a.js", after: "src/a.ts" }]);
    // The as-written call reads "src/a.js", the corrected one "src/a.ts": the changes cannot be paired.
    expect(dropMatcherMessages(written).changes[0].before).not.toBe(r.messagesDropped![0].before);
    expect(r.messagesDropped![0].line).toBe(4);
    expect(r.messagesDropped![0].endLine).toBe(4);
    expect(r.messagesDropped![0].correctedLine).toBe(5);
    expect(r.source.split("\n")[4]).toBe('  expect(a.paths).toContain("src/a.ts"); // lists the file');
    expect(ruleReason("matcher-message-dropped", 1, TEST, r.messagesDropped!)).toContain("line 5: ");
    const red = redEditRepairs({ testFile: TEST, source: written, taskFiles: ["src/a.ts"], exists: () => false });
    const t = filterRedTypecheck(`${TEST}(4,19): error TS2554: Expected 1 arguments, but got 2.`, red);
    expect(t.remaining).toEqual([]);
    expect(t.handledLine).not.toBeNull();
  });

  it("(e) the rules table has the row, as a repair", () => {
    const rule = RED_RULES.find((r) => r.id === "matcher-message-dropped");
    expect(rule).toBeDefined();
    expect(rule!.decision).toBe("repair");
    expect(rule!.feedback).toBeDefined();
  });
});
