/** FR259 (1), (4), AC258: a check that can never pass because of step order is turned down when written; a late open step is moved first. */
import { describe, expect, test } from "bun:test";
import { PYTHON_MENU, TYPESCRIPT_MENU, checkMenuProposal, movedStepsDetail, type MenuCommands } from "./checkMenu";

const commands: MenuCommands = { unit: "bun test", typecheck: "bun run typecheck", lint: "bun run lint", scenarios: "bun run scenarios" };
const opts = { menu: TYPESCRIPT_MENU, library: [] as string[], commands };
const pyOpts = { menu: PYTHON_MENU, library: [] as string[], commands: { ...commands, unit: "uv run pytest" } };
const step = (phrase: string, ...args: string[]) => ({ phrase, args });
const scenario = (over: Record<string, unknown> = {}) => ({
  name: "Order",
  label: "new",
  given: [step("the project folder has a package.json")],
  when: [step("I read the project's package.json")],
  then: [step("the package {string} is installed", "react")],
  ...over,
});
const proposal = (...scenarios: unknown[]) => ({ feature: "Order", scenarios });
const noCommand = (kw: string, text: string) =>
  `Scenario "Order": "${kw} ${text}" checks a command's result, but this scenario runs no command before it; add 'When I run the project command ...' first, or check the page instead.`;
const noPage = (kw: string, text: string) =>
  `Scenario "Order": "${kw} ${text}" uses the page, but this scenario opens no page before it; add 'When I open the component in ...' or 'When I open the page ...' first.`;
const build = step("I run the project command {string}", "bun run build");

describe("a command result with no command run is turned down (TypeScript)", () => {
  const cases: [string, ReturnType<typeof step>, string][] = [
    ["output", step("the command output contains {string}", "ok"), 'the command output contains "ok"'],
    ["succeeded", step("the command succeeded"), "the command succeeded"],
    ["failed", step("the command failed"), "the command failed"],
  ];
  for (const [name, check, text] of cases) {
    test(`${name}: refused without a run step, passes with one`, () => {
      expect(checkMenuProposal(proposal(scenario({ then: [check] })), opts)).toEqual({ ok: false, reason: noCommand("Then", text) });
      expect(checkMenuProposal(proposal(scenario({ when: [build], then: [check] })), opts).ok).toBe(true);
    });
  }
  test("a run step that comes only after the check does not count", () => {
    const r = checkMenuProposal(proposal(scenario({ when: [step("the command succeeded")], then: [step("the file {string} exists", "a")] })), opts);
    expect(r.ok).toBe(false);
  });
  test("the FR236 test-runner rule keeps its own reason", () => {
    const r = checkMenuProposal(proposal(scenario({ when: [step("I run the project command {string}", "bun test")], then: [step("the command output contains {string}", "success message")] })), opts);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain("a passing test run does not print test names");
  });
});

describe("a command result with no command run is turned down (Python)", () => {
  const out = step('the command output contains "{text}"', "passed");
  const py = (over: Record<string, unknown>) => scenario({ given: [step("the project folder has a pyproject.toml")], when: [step("I look at the project files")], ...over });
  test("refused without a run step, passes with one", () => {
    const bare = checkMenuProposal(proposal(py({ then: [out] })), pyOpts);
    expect(bare).toEqual({ ok: false, reason: noCommand("Then", 'the command output contains "passed"') });
    expect(checkMenuProposal(proposal(py({ when: [step('I run the project command "{command}"', "uv run pytest")], then: [out] })), pyOpts).ok).toBe(true);
  });
});

describe("a screen step with no open page", () => {
  test("type step with no open step at all is refused", () => {
    const r = checkMenuProposal(proposal(scenario({ when: [step("I type {string} into {string}", "Ada", "input")] })), opts);
    expect(r).toEqual({ ok: false, reason: noPage("When", 'I type "Ada" into "input"') });
  });
  test("console step with no open step at all is refused", () => {
    const r = checkMenuProposal(proposal(scenario({ then: [step("the console logged {string}", "hi")] })), opts);
    expect(r).toEqual({ ok: false, reason: noPage("Then", 'the console logged "hi"') });
  });
  test("a later open step in When is moved to the front, the rest keep order, and it is reported", () => {
    const open = step("I open the component in {string}", "src/App.tsx");
    const type = step("I type {string} into {string}", "Ada", "input");
    const click = step("I click the button with the text {string}", "Submit");
    const r = checkMenuProposal(proposal(scenario({ when: [type, click, open] })), opts);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.scenarios[0]!.when.map((s: any) => s.phrase)).toEqual([open.phrase, type.phrase, click.phrase]);
    expect(r.moved).toEqual([{ scenario: "Order", step: 'When I open the component in "src/App.tsx"', from: "When", to: "When", kind: "open-first" }]);
    expect(movedStepsDetail(r.moved!)).toBe('The open step "When I open the component in "src/App.tsx"" was moved to the front of When in scenario "Order" so the page is open before it is used.');
  });
  test("a group move alone gives today's exact line", () => {
    const r = checkMenuProposal(proposal(scenario({ when: [step("I read the project's package.json"), step("the file {string} exists", "a.ts")] })), opts);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(movedStepsDetail(r.moved!)).toBe('Menu steps listed under the wrong group were moved to their own group: Then the file "a.ts" exists (scenario "Order", from When to Then).');
  });
  test("both kinds give the group sentence then the open sentence", () => {
    const text = movedStepsDetail([
      { scenario: "S", step: "Then the command succeeded", from: "When", to: "Then" },
      { scenario: "S", step: 'When I open the page "a.html"', from: "When", to: "When", kind: "open-first" },
    ]);
    expect(text).toBe('Menu steps listed under the wrong group were moved to their own group: Then the command succeeded (scenario "S", from When to Then). The open step "When I open the page "a.html"" was moved to the front of When in scenario "S" so the page is open before it is used.');
  });
  test("this run's job 2 scenario: the open step is moved first, then the command-output check is refused", () => {
    const r = checkMenuProposal(
      proposal(
        scenario({
          given: [step("the project folder has a package.json")],
          when: [step("I type {string} into {string}", "Test Value 123", "input[type=text]"), step("I click the button with the text {string}", "Submit"), step("I open the component in {string}", "src/App.tsx")],
          then: [step("the command output contains {string}", "Test Value 123")],
        })
      ),
      opts
    );
    expect(r).toEqual({ ok: false, reason: noCommand("Then", 'the command output contains "Test Value 123"') });
  });
});

describe("an existing value check keeps its reason", () => {
  test("a blank rule refusal wins over an impossible order", () => {
    const r = checkMenuProposal(proposal(scenario({ given: [step("the file {string} exists", "../x")], then: [step("the command succeeded")] })), opts);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reason).not.toContain("runs no command");
      expect(r.reason).toContain('step "Given the file {string} exists"');
    }
  });
});
