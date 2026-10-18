import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createProject } from "./createProject";
import { runRedGate, type GateFailureKind, type GateResult } from "./redGate";
import { lintThenAssertionsPy } from "./redGatePython";

let root = "";
let folder = "";

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), "red-gate-py-"));
  const configFile = join(root, "projects.json");
  writeFileSync(configFile, JSON.stringify({ projects_root: join(root, "projects"), projects: [] }));
  const project = await createProject(configFile, { name: "gate-demo-py", language: "python" });
  folder = project.folder;
}, 240_000);
afterAll(() => rmSync(root, { recursive: true, force: true }));

const FEATURE = `Feature: Farewell

  Scenario: Saying goodbye
    Given a person called "Ada"
    When I say goodbye to them
    Then the farewell is "Bye, Ada!"
`;

const HEADER = `from typing import Any

from behave import given, then, when  # pyright: ignore[reportUnknownVariableType, reportUnusedImport]

from kit.greet import greet  # pyright: ignore[reportUnusedImport]

`;
const GIVEN = `@given('a person called "{name}"')\ndef step_name(context: Any, name: str) -> None:\n    context.name = name\n\n\n`;
const WHEN = `@when("I say goodbye to them")\ndef step_bye(context: Any) -> None:\n    context.said = greet(context.name)\n\n\n`;
const THEN_FALSE = `@then('the farewell is "{expected}"')\ndef step_check(context: Any, expected: str) -> None:\n    assert context.said == expected\n`;

async function gate(steps: string, feature = FEATURE): Promise<GateResult> {
  writeFileSync(join(folder, "features/job.feature"), feature);
  writeFileSync(join(folder, "features/steps/job_steps.py"), steps);
  return runRedGate({
    folder,
    language: "python",
    featureFiles: ["features/job.feature"],
    stepFiles: ["features/steps/job_steps.py"],
    timeoutMs: 120_000,
  });
}
const kinds = (r: GateResult): GateFailureKind[] => (r.ok ? [] : r.failures.map((f) => f.kind));

describe("runRedGate (Python)", () => {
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
    const pending = `@when("I say goodbye to them")\ndef step_bye(context: Any) -> None:\n    raise NotImplementedError\n\n\n`;
    const r = await gate(HEADER + GIVEN + pending + THEN_FALSE);
    expect(r.ok).toBe(false);
    expect(["dry_run", "pending"]).toContain(kinds(r)[0] as string);
  }, 180_000);

  it("reports a raising Given as given_when_error", async () => {
    const given = `@given('a person called "{name}"')\ndef step_name(context: Any, name: str) -> None:\n    raise ValueError("boom")\n\n\n`;
    expect(kinds(await gate(HEADER + given + WHEN + THEN_FALSE))).toEqual(["given_when_error"]);
  }, 180_000);

  it("reports a raising When as given_when_error", async () => {
    const when = `@when("I say goodbye to them")\ndef step_bye(context: Any) -> None:\n    raise ValueError("boom")\n\n\n`;
    expect(kinds(await gate(HEADER + GIVEN + when + THEN_FALSE))).toEqual(["given_when_error"]);
  }, 180_000);

  it("reports a type error as compile_error", async () => {
    expect(kinds(await gate(`${HEADER}n: int = "x"\n\n\n${GIVEN}${WHEN}${THEN_FALSE}`))).toEqual(["compile_error"]);
  }, 180_000);

  it("reports a syntax error as compile_error", async () => {
    expect(kinds(await gate(`${HEADER}${GIVEN}${WHEN}${THEN_FALSE}\nx = = 1\n`))).toEqual(["compile_error"]);
  }, 180_000);

  it("reports a Then that raises a non-assertion error as then_not_assertion", async () => {
    const then = `@then('the farewell is "{expected}"')\ndef step_check(context: Any, expected: str) -> None:\n    raise TypeError("not an assertion")\n`;
    expect(kinds(await gate(HEADER + GIVEN + WHEN + then))).toEqual(["then_not_assertion"]);
  }, 180_000);

  it("reports a scenario that passes as passed", async () => {
    const feature = FEATURE.replace("Bye, Ada!", "Hello, Ada!");
    expect(kinds(await gate(HEADER + GIVEN + WHEN + THEN_FALSE, feature))).toEqual(["passed"]);
  }, 180_000);

  it("reports a Then without an assertion as no_assertion", async () => {
    const then = `@then('the farewell is "{expected}"')\ndef step_check(context: Any, expected: str) -> None:\n    print(context.said, expected)\n`;
    const r = await gate(HEADER + GIVEN + WHEN + then);
    expect(kinds(r)).toEqual(["no_assertion"]);
    if (!r.ok) {
      expect(r.failures[0]?.file).toBe("features/steps/job_steps.py");
      expect(r.failures[0]?.step).toBe('the farewell is "{expected}"');
    }
  }, 180_000);

  it("reports two step definitions for one step as ambiguous", async () => {
    const again = `@given('a person called "{who}"')\ndef step_who(context: Any, who: str) -> None:\n    context.name = who\n\n\n`;
    expect(kinds(await gate(HEADER + GIVEN + again + WHEN + THEN_FALSE))).toEqual(["ambiguous"]);
  }, 180_000);

  it("counts each example row of an outline as a scenario", async () => {
    const outline = `Feature: Farewell

  Scenario Outline: Saying goodbye
    Given a person called "<name>"
    When I say goodbye to them
    Then the farewell is "<greeting>"

    Examples:
      | name | greeting    |
      | Ada  | Bye, Ada!   |
      | Bob  | Bye, Bob!   |
`;
    expect(await gate(HEADER + GIVEN + WHEN + THEN_FALSE, outline)).toEqual({ ok: true });
    // Ada's row passes ("Hello, Ada!"), Bob's row fails: one scenario is reported.
    const r = await gate(HEADER + GIVEN + WHEN + THEN_FALSE, outline.replace("Bye, Ada!", "Hello, Ada!"));
    expect(kinds(r)).toEqual(["passed"]);
  }, 180_000);
});

describe("runRedGate (Python) with existing scenarios that use a replaced step (FR84)", () => {
  const EXISTING = `Feature: Existing

  Scenario: Old goodbye
    Given a person called "Bob"
    When I say goodbye to them
    Then the farewell is "Hello, Bob!"

  Scenario: Unrelated and broken
    Given a person called "Cy"
    Then the farewell is "never"
`;
  async function gateExisting(existingFeature: string, keyword = "when"): Promise<GateResult> {
    writeFileSync(join(folder, "features/job.feature"), FEATURE);
    writeFileSync(join(folder, "features/existing.feature"), existingFeature);
    writeFileSync(join(folder, "features/steps/job_steps.py"), HEADER + GIVEN + WHEN + THEN_FALSE);
    try {
      return await runRedGate({
        folder,
        language: "python",
        featureFiles: ["features/job.feature"],
        stepFiles: ["features/steps/job_steps.py"],
        existing: { featureFiles: ["features/existing.feature"], patterns: [{ pattern: "I say goodbye to them", keyword }] },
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
    }
  }, 180_000);

  it("does not judge a scenario whose step has a different keyword than the replaced one", async () => {
    const r = await gateExisting(EXISTING.replace('"Hello, Bob!"', '"Bye, Bob!"'), "given");
    expect(r).toEqual({ ok: true });
  }, 180_000);

  it("is unchanged without existing input", async () => {
    expect(await gate(HEADER + GIVEN + WHEN + THEN_FALSE)).toEqual({ ok: true });
  }, 180_000);
});

describe("lintThenAssertionsPy", () => {
  const then = (body: string, decorator = "@then('x {v}')") => `${decorator}\ndef step(context, v):\n${body}\n`;
  const lint = (source: string) => lintThenAssertionsPy(source, folder);
  it("reports a Then that only prints", async () => {
    expect(await lint(then("    print(v)"))).toEqual(["x {v}"]);
    expect(await lint(then("    print(v)", "@Then('x {v}')"))).toEqual(["x {v}"]);
    expect(await lint(then("    print(v)", "@behave.then('x {v}')"))).toEqual(["x {v}"]);
  });
  it("accepts assert, raise and assert-named calls", async () => {
    expect(await lint(then("    assert v == 1"))).toEqual([]);
    expect(await lint(then("    raise AssertionError(v)"))).toEqual([]);
    expect(await lint(then("    assert_that(v)"))).toEqual([]);
    expect(await lint(then("    self.assertEqual(v, 1)"))).toEqual([]);
    expect(await lint(then("    if not v:\n        raise ValueError(v)"))).toEqual([]);
  });
  it("does not count an assertion inside a nested function", async () => {
    expect(await lint(then("    def helper():\n        assert v\n    print(v)"))).toEqual(["x {v}"]);
  });
  it("ignores Given and When without assertions", async () => {
    expect(await lint(`@given('a')\ndef a(context):\n    print(1)\n\n@when('b')\ndef b(context):\n    pass\n`)).toEqual([]);
  });
});
