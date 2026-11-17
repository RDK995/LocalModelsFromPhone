import { afterAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { KNOWN_REPAIRS, type RepairContext } from "./knownRepairs";
import { failurePointers, type BlockDecision } from "./offLimits";
import { loadRedFixtures } from "./redReplay";

// FR247 (2), (4), M63zzzzzzj-AC2: the container-text-widened known repair, on job 2's real locked test and the run's real failure output.
const DIR = join(import.meta.dir, "../../fixtures/red-tests/tests");
const fixture = loadRedFixtures(DIR).find((f) => f.id === "2026-11-17T02-51-15-527Z-b7jxqq__bdd8d3df__t0-a1")!;
const FILE = "src/ListScreen.test.tsx";
const base = mkdtempSync(join(tmpdir(), "known-container-text-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const repair = KNOWN_REPAIRS.find((r) => r.name === "container-text-widened")!;

// This run's green check output (job 7fb9b6f9, check 4, `bun test src/ListScreen.test.tsx`), verbatim: the two failures in job 2's
// locked test. bun stops a test at its first failing check, so line 43 (same test as line 42) is never reported.
const WT = "/Users/ryankenny/.phone-models-test/worktrees/7fb9b6f9-8c59-43a1-bb90-cf84d0714b81";
const FAIL_26 =
  '21 |   fireEvent.change(input, { target: { value: "Buy milk" } });\n22 |   fireEvent.click(getByText("Add"));\n23 |   const list = container.querySelector("ul");\n24 |   const items = list?.querySelectorAll("li");\n25 |   expect(items?.length).toBe(1);\n26 |   expect(items?.[0].textContent).toBe("Buy milk");\n                                      ^\nerror: expect(received).toBe(expected)\n\nExpected: "Buy milk"\nReceived: "Buy milkDelete"\n\n' +
  `      at <anonymous> (${WT}/src/ListScreen.test.tsx:26:34)\n(fail) adding an item to the list [4.50ms]\n`;
const FAIL_42 =
  '37 |   fireEvent.click(getByText("Add"));\n38 | \n39 |   const list = container.querySelector("ul");\n40 |   const items = list?.querySelectorAll("li");\n41 |   expect(items?.length).toBe(2);\n42 |   expect(items?.[0].textContent).toBe("First");\n                                      ^\nerror: expect(received).toBe(expected)\n\nExpected: "First"\nReceived: "FirstDelete"\n\n' +
  `      at <anonymous> (${WT}/src/ListScreen.test.tsx:42:34)\n(fail) adding a second item preserves the first [7.53ms]\n`;
const run = (...failures: string[]): string =>
  `bun test v1.4.0 (1381054db)\n\n${FILE}:\n${failures.join("")}\n ${5 - failures.length} pass\n ${failures.length} fail\n 13 expect() calls\nRan 5 tests across 1 file. [179.00ms]`;
const OUTPUT = run(FAIL_26, FAIL_42);

// FR247 (2) / amendment (B): job 2's file with two more tests after it (lines 55 on). The first has an exact container text check that
// does not fail (its test holds no failing line, so it stays as it is); the second checks a button's text, which is not a container.
const EXTRA = [
  "",
  'test("the form shows its hint", () => {',
  "  const { container } = render(<ListScreen />);",
  '  const form = container.querySelector("form");',
  '  expect(form?.textContent).toBe("Add");',
  "});",
  "",
  'test("the add button is labelled", () => {',
  "  const { container } = render(<ListScreen />);",
  '  const button = container.querySelector("button");',
  '  expect(button?.textContent).toBe("Add");',
  "});",
  "",
].join("\n");
const WITH_EXTRA = fixture.text! + EXTRA;
const lineOf = (needle: string): number => WITH_EXTRA.split("\n").findIndex((l) => l.includes(needle)) + 1;
const FORM_LINE = lineOf("form?.textContent");
const BUTTON_LINE = lineOf("button?.textContent");
// a failure bun would print for a check at `line` of WITH_EXTRA, in the same shape as the run's
const failAt = (line: number, expected: string, received: string, name: string): string =>
  `${line} | ${WITH_EXTRA.split("\n")[line - 1]}\n                                      ^\nerror: expect(received).toBe(expected)\n\nExpected: "${expected}"\nReceived: "${received}"\n\n      at <anonymous> (${WT}/src/ListScreen.test.tsx:${line}:31)\n(fail) ${name} [1.00ms]\n`;

function setup(content = fixture.text!): string {
  const worktree = mkdtempSync(join(base, "wt-"));
  mkdirSync(dirname(join(worktree, FILE)), { recursive: true });
  writeFileSync(join(worktree, FILE), content);
  return worktree;
}
const decisionOf = (output: string): BlockDecision => ({ blocked: true, files: [FILE], pointers: failurePointers(output), reason: "" });
const ctxOf = (worktree: string, output: string, extra: Partial<RepairContext> = {}): RepairContext => ({
  worktree,
  output,
  serverFiles: [],
  changedFiles: [],
  taskFiles: ["src/ListScreen.tsx"],
  screenKit: false,
  protectedTests: [FILE],
  scenarioTexts: ["Delete"],
  ...extra,
});

describe("container-text-widened known repair (FR247 (2))", () => {
  it("is in the list after matcher-message-dropped", () => {
    expect(repair).toBeDefined();
    const names = KNOWN_REPAIRS.map((r) => r.name);
    expect(names.indexOf("container-text-widened")).toBe(names.indexOf("matcher-message-dropped") + 1);
  });

  it("the run's real file and output: job 2's checks at lines 26, 42 and 43 are exact container text checks, and only 26 and 42 are reported", () => {
    expect(fixture.test_file).toBe(FILE);
    const lines = fixture.text!.split("\n");
    expect(lines[25]).toBe('  expect(items?.[0].textContent).toBe("Buy milk");');
    expect(lines[41]).toBe('  expect(items?.[0].textContent).toBe("First");');
    expect(lines[42]).toBe('  expect(items?.[1].textContent).toBe("Second");');
    expect([...new Set(failurePointers(OUTPUT).map((p) => `${p.kind} ${p.file}`))]).toEqual([`assertion ${FILE}`]);
    expect(OUTPUT.match(/^\(fail\)/gm)?.length).toBe(2);
    expect(lineOf("form?.textContent")).toBeGreaterThan(lines.length);
  });

  it("applies when the extra text is a label the job's scenarios require, and rewrites the failing lines and the other container text checks of the same tests (line 43) to toContain, nothing else", async () => {
    const worktree = setup();
    const decision = decisionOf(OUTPUT);
    const ctx = ctxOf(worktree, OUTPUT);
    expect(repair.applies(FILE, decision, ctx)).toBe(true);
    const ran = await repair.run(FILE, decision, ctx);
    expect(ran.outcome).toBe("changed");
    if (ran.outcome !== "changed") return;
    expect(ran.commit).toEqual([FILE]);
    const was = fixture.text!.split("\n");
    const now = readFileSync(join(worktree, FILE), "utf-8").split("\n");
    expect(now.length).toBe(was.length);
    for (let i = 0; i < was.length; i++) {
      if ([26, 42, 43].includes(i + 1)) expect(now[i]).toBe(was[i].replace(".toBe(", ".toContain("));
      else expect(now[i]).toBe(was[i]);
    }
    expect(now[25]).toBe('  expect(items?.[0].textContent).toContain("Buy milk");');
    expect(now[41]).toBe('  expect(items?.[0].textContent).toContain("First");');
    expect(now[42]).toBe('  expect(items?.[1].textContent).toContain("Second");');
  });

  it("leaves an exact container text check alone when its test holds no failing line (amendment (B))", async () => {
    const worktree = setup(WITH_EXTRA);
    const decision = decisionOf(OUTPUT);
    const ctx = ctxOf(worktree, OUTPUT);
    expect(repair.applies(FILE, decision, ctx)).toBe(true);
    const ran = await repair.run(FILE, decision, ctx);
    expect(ran.outcome).toBe("changed");
    const was = WITH_EXTRA.split("\n");
    const now = readFileSync(join(worktree, FILE), "utf-8").split("\n");
    expect(now.length).toBe(was.length);
    for (let i = 0; i < was.length; i++) {
      if ([26, 42, 43].includes(i + 1)) expect(now[i]).toBe(was[i].replace(".toBe(", ".toContain("));
      else expect(now[i]).toBe(was[i]);
    }
    // the form check is one the repair could widen, but its test did not fail
    expect(now[FORM_LINE - 1]).toBe('  expect(form?.textContent).toBe("Add");');
  });

  it("does not apply when the scenario texts do not include the extra text", () => {
    const worktree = setup();
    expect(repair.applies(FILE, decisionOf(OUTPUT), ctxOf(worktree, OUTPUT, { scenarioTexts: ["Remove"] }))).toBe(false);
    expect(repair.applies(FILE, decisionOf(OUTPUT), ctxOf(worktree, OUTPUT, { scenarioTexts: [] }))).toBe(false);
    expect(repair.applies(FILE, decisionOf(OUTPUT), ctxOf(worktree, OUTPUT, { scenarioTexts: undefined }))).toBe(false);
  });

  it("does not apply when the file is not one of the job's protected tests", () => {
    const worktree = setup();
    expect(repair.applies(FILE, decisionOf(OUTPUT), ctxOf(worktree, OUTPUT, { protectedTests: ["src/other.test.ts"] }))).toBe(false);
    expect(repair.applies(FILE, decisionOf(OUTPUT), ctxOf(worktree, OUTPUT, { protectedTests: undefined }))).toBe(false);
  });

  it("does not apply when a failure is on a button text check (not a container text line)", () => {
    const worktree = setup(WITH_EXTRA);
    const button = failAt(BUTTON_LINE, "Add", "AddDelete", "the add button is labelled");
    expect(repair.applies(FILE, decisionOf(run(button)), ctxOf(worktree, run(button)))).toBe(false);
    // the run's two widenable failures plus one on the button: still no
    const mixed = run(FAIL_26, FAIL_42, button);
    expect(repair.applies(FILE, decisionOf(mixed), ctxOf(worktree, mixed))).toBe(false);
    // the same shape on the form check (a container) does apply: it is the button that rules it out
    const form = run(failAt(FORM_LINE, "Add", "AddDelete", "the form shows its hint"));
    expect(repair.applies(FILE, decisionOf(form), ctxOf(worktree, form))).toBe(true);
  });

  it("does not apply when the failing check is an exact empty-text check (review F1): the extra text is not a widenable check", async () => {
    // a list that should be empty: `toBe("")` on the ul; the received "Delete" would be "extra text" to a `"".includes` test
    const EMPTY_SRC = [
      'import { expect, test } from "bun:test";',
      'test("the list starts empty", () => {',
      "  const { container } = render(<ListScreen />);",
      '  const list = container.querySelector("ul");',
      '  expect(list?.textContent).toBe("");',
      "});",
      "",
    ].join("\n");
    const failing = `5 | ${EMPTY_SRC.split("\n")[4]}\n                                      ^\nerror: expect(received).toBe(expected)\n\nExpected: ""\nReceived: "Delete"\n\n      at <anonymous> (${WT}/src/ListScreen.test.tsx:5:31)\n(fail) the list starts empty [1.00ms]\n`;
    const output = run(failing);
    const worktree = setup(EMPTY_SRC);
    const decision = decisionOf(output);
    const ctx = ctxOf(worktree, output);
    expect(repair.applies(FILE, decision, ctx)).toBe(false);
    const ran = await repair.run(FILE, decision, ctx);
    expect(ran.outcome).toBe("unchanged");
    expect(readFileSync(join(worktree, FILE), "utf-8")).toBe(EMPTY_SRC);
  });

  it("does not apply when the received text does not contain the expected text", () => {
    const worktree = setup();
    const output = run(FAIL_26.replace('Received: "Buy milkDelete"', 'Received: "Delete"'));
    expect(repair.applies(FILE, decisionOf(output), ctxOf(worktree, output))).toBe(false);
  });
});
