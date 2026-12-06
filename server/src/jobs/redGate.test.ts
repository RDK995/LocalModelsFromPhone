import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createProject } from "./createProject";
import { runRedGate, type GateFailureKind, type GateResult } from "./redGate";
import { lintThenAssertionsTs } from "./redGateTypescript";

let root = "";
let folder = "";

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), "red-gate-"));
  const configFile = join(root, "projects.json");
  writeFileSync(configFile, JSON.stringify({ projects_root: join(root, "projects"), projects: [] }));
  const project = await createProject(configFile, { name: "gate-demo", language: "typescript" });
  folder = project.folder;
}, 180_000);
afterAll(() => rmSync(root, { recursive: true, force: true }));

const FEATURE = `Feature: Farewell

  Scenario: Saying goodbye
    Given a person called "Ada"
    When I say goodbye to them
    Then the farewell is "Bye, Ada!"
`;

const HEADER = `import assert from "node:assert/strict";
import { Given, Then, When } from "@cucumber/cucumber";
import { greet } from "../../src/greet.ts";

let who = "";
let said = "";
`;
const GIVEN = `Given("a person called {string}", (v: string) => {\n  who = v;\n});\n`;
const WHEN = `When("I say goodbye to them", () => {\n  said = greet(who);\n});\n`;
const THEN_FALSE = `Then("the farewell is {string}", (expected: string) => {\n  assert.equal(said, expected);\n});\n`;

async function gate(steps: string, feature = FEATURE): Promise<GateResult> {
  writeFileSync(join(folder, "features/job.feature"), feature);
  writeFileSync(join(folder, "features/steps/job.steps.ts"), steps);
  return runRedGate({
    folder,
    language: "typescript",
    featureFiles: ["features/job.feature"],
    stepFiles: ["features/steps/job.steps.ts"],
    timeoutMs: 120_000,
  });
}
const kinds = (r: GateResult): GateFailureKind[] => (r.ok ? [] : r.failures.map((f) => f.kind));

describe("runRedGate (TypeScript)", () => {
  it("passes when the Then step fails on a false assertion", async () => {
    expect(await gate(HEADER + GIVEN + WHEN + THEN_FALSE)).toEqual({ ok: true });
  }, 180_000);

  it("reports an undefined step as dry_run", async () => {
    const r = await gate(HEADER + GIVEN + THEN_FALSE);
    expect(r.ok).toBe(false);
    expect(kinds(r)).toEqual(["dry_run"]);
    if (!r.ok) expect(r.failures[0]?.step).toBe("I say goodbye to them");
  }, 180_000);

  it("reports a pending step as dry_run or pending", async () => {
    const pending = `When("I say goodbye to them", () => {\n  return "pending";\n});\n`;
    const r = await gate(HEADER + GIVEN + pending + THEN_FALSE);
    expect(r.ok).toBe(false);
    expect(["dry_run", "pending"]).toContain(kinds(r)[0] as string);
  }, 180_000);

  it("reports a throwing Given as given_when_error", async () => {
    const given = `Given("a person called {string}", (_v: string) => {\n  throw new Error("boom");\n});\n`;
    expect(kinds(await gate(HEADER + given + WHEN + THEN_FALSE))).toEqual(["given_when_error"]);
  }, 180_000);

  it("reports a throwing When as given_when_error", async () => {
    const when = `When("I say goodbye to them", () => {\n  throw new Error("boom");\n});\n`;
    expect(kinds(await gate(HEADER + GIVEN + when + THEN_FALSE))).toEqual(["given_when_error"]);
  }, 180_000);

  it("reports a type error as compile_error", async () => {
    expect(kinds(await gate(`${HEADER}const n: number = "x";\n${GIVEN}${WHEN}${THEN_FALSE}`))).toEqual(["compile_error"]);
  }, 180_000);

  it("reports a syntax error as compile_error", async () => {
    expect(kinds(await gate(`${HEADER}${GIVEN}${WHEN}${THEN_FALSE}const = ;\n`))).toEqual(["compile_error"]);
  }, 180_000);

  it("reports a Then that throws a non-assertion error as then_not_assertion", async () => {
    const then = `Then("the farewell is {string}", (_e: string) => {\n  throw new TypeError("not an assertion");\n});\n`;
    expect(kinds(await gate(HEADER + GIVEN + WHEN + then))).toEqual(["then_not_assertion"]);
  }, 180_000);

  it("reports a scenario that passes as passed", async () => {
    const feature = FEATURE.replace("Bye, Ada!", "Hello, Ada!");
    expect(kinds(await gate(HEADER + GIVEN + WHEN + THEN_FALSE, feature))).toEqual(["passed"]);
  }, 180_000);

  it("reports a Then without an assertion as no_assertion", async () => {
    const then = `Then("the farewell is {string}", (_e: string) => {\n  console.log(said);\n});\n`;
    const r = await gate(HEADER + GIVEN + WHEN + then);
    expect(kinds(r)).toEqual(["no_assertion"]);
    if (!r.ok) expect(r.failures[0]?.file).toBe("features/steps/job.steps.ts");
  }, 180_000);

  it("counts each example row of an outline as a scenario", async () => {
    const outline = `Feature: Farewell

  Scenario Outline: Saying goodbye
    Given a person called "<name>"
    When I say goodbye to them
    Then the farewell is "Bye, <name>!"

    Examples:
      | name |
      | Ada  |
      | Bob  |
`;
    expect(await gate(HEADER + GIVEN + WHEN + THEN_FALSE, outline)).toEqual({ ok: true });
    // Ada's row passes ("Hello, Ada!"), Bob's row fails: one scenario is reported.
    const mixed = outline.replace('"Bye, <name>!"', '"<greeting>"').replace("| name |", "| name | greeting |")
      .replace("| Ada  |", "| Ada  | Hello, Ada! |").replace("| Bob  |", "| Bob  | Bye, Bob! |");
    const r = await gate(HEADER + GIVEN + WHEN + THEN_FALSE, mixed);
    expect(kinds(r)).toEqual(["passed"]);
    if (!r.ok) expect(r.failures[0]?.scenario).toBe("Saying goodbye");
  }, 180_000);
});

describe("runRedGate (TypeScript) with existing scenarios that use a replaced step (FR84)", () => {
  const EXISTING = `Feature: Existing

  Scenario: Old goodbye
    Given a person called "Bob"
    When I say goodbye to them
    Then the farewell is "Hello, Bob!"

  Scenario: Unrelated and broken
    Given a person called "Cy"
    Then the farewell is "never"
`;
  async function gateExisting(existingFeature: string, steps = HEADER + GIVEN + WHEN + THEN_FALSE): Promise<GateResult> {
    writeFileSync(join(folder, "features/job.feature"), FEATURE);
    writeFileSync(join(folder, "features/existing.feature"), existingFeature);
    writeFileSync(join(folder, "features/steps/job.steps.ts"), steps);
    try {
      return await runRedGate({
        folder,
        language: "typescript",
        featureFiles: ["features/job.feature"],
        stepFiles: ["features/steps/job.steps.ts"],
        existing: { featureFiles: ["features/existing.feature"], patterns: [{ pattern: "I say goodbye to them" }] },
        timeoutMs: 120_000,
      });
    } finally {
      rmSync(join(folder, "features/existing.feature"), { force: true });
    }
  }

  it("passes when the existing scenario using the step passes and the unrelated one is not judged", async () => {
    expect(await gateExisting(EXISTING)).toEqual({ ok: true });
  }, 180_000);

  it("fails with existing_scenario_failed naming the scenario when it no longer passes", async () => {
    const r = await gateExisting(EXISTING.replace('"Hello, Bob!"', '"Bye, Bob!"'));
    expect(kinds(r)).toEqual(["existing_scenario_failed"]);
    if (!r.ok) {
      expect(r.failures[0]?.scenario).toBe("Old goodbye");
      expect(r.failures[0]?.file).toBe("features/existing.feature");
      expect(r.failures[0]?.detail).toContain('Existing scenario "Old goodbye"');
    }
  }, 180_000);

  it("is unchanged without existing input", async () => {
    writeFileSync(join(folder, "features/job.feature"), FEATURE);
    writeFileSync(join(folder, "features/steps/job.steps.ts"), HEADER + GIVEN + WHEN + THEN_FALSE);
    const r = await runRedGate({
      folder,
      language: "typescript",
      featureFiles: ["features/job.feature"],
      stepFiles: ["features/steps/job.steps.ts"],
      timeoutMs: 120_000,
    });
    expect(r).toEqual({ ok: true });
  }, 180_000);
});

describe("lintThenAssertionsTs", () => {
  const then = (body: string) => `Then("x {string}", (v: string) => {\n${body}\n});`;
  it("reports a Then that only logs", () => {
    expect(lintThenAssertionsTs(then("console.log(v);"))).toEqual(["x {string}"]);
  });
  it("accepts assert.equal, assert(, expect( and throw", () => {
    expect(lintThenAssertionsTs(then("assert.equal(v, 1);"))).toEqual([]);
    expect(lintThenAssertionsTs(then("assert(v);"))).toEqual([]);
    expect(lintThenAssertionsTs(then("expect(v).toBe(1);"))).toEqual([]);
    expect(lintThenAssertionsTs(then("if (!v) throw new Error('no');"))).toEqual([]);
  });
  it("ignores Given and When without assertions", () => {
    expect(lintThenAssertionsTs(`Given("a", () => { console.log(1); });\nWhen("b", () => {});`)).toEqual([]);
  });
});
