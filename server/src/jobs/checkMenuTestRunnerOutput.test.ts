import { describe, expect, test } from "bun:test";
import { PYTHON_MENU, TYPESCRIPT_MENU } from "./checkMenu";
import { checkMenuProposal, type MenuCommands } from "./checkMenu";

// FR236 (2), (3), AC235: a passing test run prints no test names, so a check that looks for a test's name in its output can never pass.

const commands: MenuCommands = { unit: "bun test", typecheck: "bun run typecheck", lint: "bun run lint", scenarios: "bun run scenarios" };
const opts = { menu: TYPESCRIPT_MENU, library: [] as string[], commands };

const step = (phrase: string, ...args: string[]) => ({ phrase, args });
const run = (command: string) => step("I run the project command {string}", command);
const output = (text: string) => step("the command output contains {string}", text);
const ran = (command: string, text: string, over: Record<string, unknown> = {}) => ({
  name: "job 3: check submit button success message",
  label: "new",
  given: [step("the project folder has a package.json")],
  when: [run(command)],
  then: [step("the command succeeded"), output(text)],
  ...over,
});
const proposal = (...scenarios: unknown[]) => ({ feature: "Submit", scenarios });

const turnedDown = (command: string) =>
  `Scenario "job 3: check submit button success message": a passing test run does not print test names, so "the command output contains "success message"" after "${command}" can never pass; check the page or a file instead.`;

describe("checkMenuProposal: a test-runner run with a check for words other than its totals is turned down (FR236 (2), (3))", () => {
  for (const command of ["bun run test", "bun test", "bun test src/App.test.tsx"]) {
    test(`turns down "${command}" with the plain reason`, () => {
      const r = checkMenuProposal(proposal(ran(command, "success message")), opts);
      expect(r).toEqual({ ok: false, reason: turnedDown(command) });
    });
  }

  test("turns down the unit command when the step uses exactly it", () => {
    const r = checkMenuProposal(proposal(ran("bunx vitest run", "success message")), {
      ...opts,
      commands: { ...commands, unit: "bunx vitest run" },
    });
    expect(r).toEqual({ ok: false, reason: turnedDown("bunx vitest run") });
  });

  test('turns down "bun run unit" when commands.scripts maps unit to "bun test"', () => {
    const r = checkMenuProposal(proposal(ran("bun run unit", "success message")), {
      ...opts,
      commands: { ...commands, scripts: { unit: "bun test" } },
    });
    expect(r).toEqual({ ok: false, reason: turnedDown("bun run unit") });
  });

  test('accepts "bun run unit" when commands.scripts is not given', () => {
    const r = checkMenuProposal(proposal(ran("bun run unit", "success message")), opts);
    expect(r.ok).toBe(true);
  });

  test('accepts "bun run unit" when commands.scripts maps unit to something that is not a bun test run', () => {
    const r = checkMenuProposal(proposal(ran("bun run unit", "success message")), {
      ...opts,
      commands: { ...commands, scripts: { unit: "vitest run" } },
    });
    expect(r.ok).toBe(true);
  });
});

describe("checkMenuProposal: runner totals and non-runner commands are accepted (FR236 (2))", () => {
  for (const text of ["4 pass", "0 fail", "Ran 4 tests", "pass", "3 expect() calls"]) {
    test(`accepts the runner total "${text}" after "bun run test"`, () => {
      const r = checkMenuProposal(proposal(ran("bun run test", text)), opts);
      expect(r.ok).toBe(true);
    });
  }

  test('accepts output contains "error" after the lint command', () => {
    const r = checkMenuProposal(proposal(ran("bun run lint", "error")), opts);
    expect(r.ok).toBe(true);
  });

  test('accepts output contains "error" after the typecheck command', () => {
    const r = checkMenuProposal(proposal(ran("bun run typecheck", "error")), opts);
    expect(r.ok).toBe(true);
  });

  test("only the last run before the output check decides: a lint run after a test run is accepted", () => {
    const r = checkMenuProposal(
      proposal(
        ran("bun run test", "4 pass", {
          when: [run("bun run test"), run("bun run lint")],
          then: [step("the command succeeded"), output("error")],
        })
      ),
      opts
    );
    expect(r.ok).toBe(true);
  });
});

describe("checkMenuProposal: the Python menu is unchanged (FR236 (4))", () => {
  test("accepts an analogous output check after the Python unit command", () => {
    const r = checkMenuProposal(
      proposal({
        name: "job 3: check submit button success message",
        label: "new",
        given: [step("the project folder has a pyproject.toml")],
        when: [step('I run the project command "{command}"', "uv run pytest")],
        then: [step("the command succeeded"), step('the command output contains "{text}"', "success message")],
      }),
      { menu: PYTHON_MENU, library: [] as string[], commands: { ...commands, unit: "uv run pytest" } }
    );
    expect(r.ok).toBe(true);
  });
});
