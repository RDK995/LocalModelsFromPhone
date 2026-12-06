import { describe, expect, test } from "bun:test";
import { PYTHON_MENU, checkMenuProposal } from "./checkMenu";
import { PYTHON_COMMANDS } from "./createProject";
import type { LibraryEntry } from "./scenarios";

// FR167 (3) / M63zzv-AC2: the menu proposal check over the Python menu and the Python project's commands.
const opts = { menu: PYTHON_MENU, library: [] as string[], commands: PYTHON_COMMANDS };

const step = (phrase: string, ...args: string[]) => ({ phrase, args });
const RUN = 'I run the project command "{command}"';
const INSTALLED = 'the package "{name}" is installed';
const scenario = (over: Record<string, unknown> = {}) => ({
  name: "Packages added",
  label: "new",
  given: [step("the project folder has a pyproject.toml")],
  when: [step("I read the project's pyproject.toml")],
  then: [step('pyproject.toml lists the package "{name}"', "requests")],
  ...over,
});
const proposal = (...scenarios: unknown[]) => ({ feature: "Packages", scenarios });

/** The refusal reason of a proposal that must be refused. */
function refusal(value: unknown, o: Parameters<typeof checkMenuProposal>[1] = opts): string {
  const r = checkMenuProposal(value, o);
  expect(r.ok).toBe(false);
  return r.ok ? "" : r.reason;
}

describe("checkMenuProposal over the Python menu", () => {
  test("accepts a valid proposal using several menu entries with blanks", () => {
    const r = checkMenuProposal(
      proposal(
        scenario(),
        scenario({
          name: "Tests pass",
          when: [step(RUN, "uv run pytest")],
          then: [step("the command succeeded"), step('the file "{path}" contains "{text}"', "src/kit/a.py", "def hello")],
        }),
        scenario({
          name: "Slug works",
          given: [step("the project folder has a pyproject.toml")],
          when: [step('I call the function "{name}" in "{path}" with "{value}"', "slugify", "src/kit/slug.py", "Hello World")],
          then: [step('the result is "{value}"', "hello-world"), step(INSTALLED, "my_pkg.sub-2")],
        })
      ),
      opts
    );
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.scenarios).toHaveLength(3);
      expect(r.notChecked).toEqual([]);
    }
  });

  test("refuses a new_step", () => {
    const reason = refusal(proposal(scenario({ then: [{ new_step: 'the thing is "ok"' }] })));
    expect(reason).toContain('Scenario "Packages added"');
    expect(reason).toContain("Then");
    expect(reason).toContain("not a new step");
  });

  test("refuses an off-menu phrase", () => {
    const reason = refusal(proposal(scenario({ then: [step("the page looks nice")] })));
    expect(reason).toContain('Scenario "Packages added"');
    expect(reason).toContain("the page looks nice");
    expect(reason).toContain("not on the menu");
  });

  test("refuses a menu phrase under the wrong keyword group", () => {
    const reason = refusal(proposal(scenario({ when: [step("the command succeeded")] })));
    expect(reason).toContain('Scenario "Packages added"');
    expect(reason).toContain("the command succeeded");
    expect(reason).toContain("belongs in the Then group");
  });

  test("refuses a bad package name, naming the value", () => {
    const reason = refusal(proposal(scenario({ then: [step(INSTALLED, "bad name!")] })));
    expect(reason).toContain('Scenario "Packages added"');
    expect(reason).toContain(INSTALLED);
    expect(reason).toContain('"bad name!"');
    expect(reason).toContain("not a package name");
  });

  test.each(["uv run python x.py", "bun run build", "rm -rf /"])("refuses the command %p that is not the project's unit, typecheck or lint command", (command) => {
    const reason = refusal(proposal(scenario({ name: "Run it", when: [step(RUN, command)], then: [step("the command succeeded")] })));
    expect(reason).toContain('Scenario "Run it"');
    expect(reason).toContain(RUN);
    expect(reason).toContain(`"${command}"`);
    expect(reason).toContain("not an allowed command");
  });

  test("refuses uv run behave, the scenarios command", () => {
    const reason = refusal(proposal(scenario({ name: "Run it", when: [step(RUN, PYTHON_COMMANDS.scenarios!)], then: [step("the command succeeded")] })));
    expect(reason).toContain('Scenario "Run it"');
    expect(reason).toContain(RUN);
    expect(reason).toContain('"uv run behave"');
    expect(reason).toContain("scenarios command");
  });

  test("accepts the unit, typecheck and lint commands", () => {
    for (const command of [PYTHON_COMMANDS.unit!, PYTHON_COMMANDS.typecheck!, PYTHON_COMMANDS.lint!]) {
      const r = checkMenuProposal(proposal(scenario({ when: [step(RUN, command)], then: [step("the command succeeded")] })), opts);
      expect(r.ok).toBe(true);
    }
  });

  test("refuses a value holding a double quote", () => {
    const reason = refusal(proposal(scenario({ name: "Quoted", then: [step('the file "{path}" contains "{text}"', "src/kit/a.py", 'say "hi"')] })));
    expect(reason).toContain('Scenario "Quoted"');
    expect(reason).toContain('the file "{path}" contains "{text}"');
    expect(reason).toContain('"say "hi""');
    expect(reason).toContain("double quote");
  });

  test("refuses a path or result value holding a double quote", () => {
    const a = refusal(proposal(scenario({ name: "Quoted path", then: [step('the file "{path}" exists', 'a".py')] })));
    expect(a).toContain('Scenario "Quoted path"');
    expect(a).toContain('a".py');
    expect(a).toContain("double quote");
    const b = refusal(proposal(scenario({ name: "Quoted result", then: [step('the result is "{value}"', 'a"b')] })));
    expect(b).toContain('Scenario "Quoted result"');
    expect(b).toContain('a"b');
    expect(b).toContain("double quote");
  });
});

describe("checkMenuProposal with the Python keyed step library", () => {
  const keyedLibrary: LibraryEntry[] = [
    { keyword: "given", pattern: "the demo is ready" },
    { keyword: "then", pattern: "the demo shows {string}" },
    { keyword: "step", pattern: "any keyword works" },
  ];
  const withLib = { ...opts, library: keyedLibrary.map((e) => e.pattern), keyedLibrary };

  test("accepts library phrases under their own keyword, `step` under any", () => {
    const r = checkMenuProposal(
      proposal(scenario({ given: [step("the demo is ready"), step("any keyword works")], then: [step("the demo shows {string}", "hi"), step("any keyword works")] })),
      withLib
    );
    expect(r.ok).toBe(true);
  });

  test("refuses a library phrase under a keyword it is not defined under", () => {
    const reason = refusal(proposal(scenario({ name: "Wrong place", when: [step("the demo is ready")] })), withLib);
    expect(reason).toContain('Scenario "Wrong place"');
    expect(reason).toContain("the demo is ready");
    expect(reason).toContain("not defined under When");
  });

  test("refuses a library phrase the keyed library does not define at all", () => {
    const reason = refusal(proposal(scenario({ name: "Unknown", then: [step("the demo shows {string}", "x"), step("only the plain list has it")] })), {
      ...withLib,
      library: [...withLib.library, "only the plain list has it"],
    });
    expect(reason).toContain('Scenario "Unknown"');
    expect(reason).toContain("only the plain list has it");
  });
});
