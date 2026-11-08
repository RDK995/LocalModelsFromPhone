import { describe, expect, test } from "bun:test";
import { TYPESCRIPT_MENU } from "./checkMenu";
import { checkBlank, checkMenuProposal, menuProposalSchema, offeredPhrases } from "./checkMenu";

const commands = { unit: "bun test", typecheck: "bun run typecheck", lint: "bun run lint", scenarios: "bun run scenarios" };
const menu = TYPESCRIPT_MENU;
const opts = { menu, library: [] as string[], commands };

const step = (phrase: string, ...args: string[]) => ({ phrase, args });
const scenario = (over: Record<string, unknown> = {}) => ({
  name: "Packages added",
  label: "new",
  given: [step("the project folder has a package.json")],
  when: [step("I read the project's package.json")],
  then: [step("the package {string} is installed", "react")],
  ...over,
});
const proposal = (...scenarios: unknown[]) => ({ feature: "Packages", scenarios });

describe("checkMenuProposal", () => {
  test("accepts a valid multi-scenario proposal", () => {
    const r = checkMenuProposal(
      proposal(
        scenario(),
        scenario({
          name: "Typecheck passes",
          when: [step("I run the project command {string}", "bun run typecheck")],
          then: [step("the command succeeded"), step("the file {string} contains {string}", "src/App.tsx", "export")],
        })
      ),
      opts
    );
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.scenarios).toHaveLength(2);
      expect(r.notChecked).toEqual([]);
    }
  });

  test("refuses a new_step", () => {
    const r = checkMenuProposal(proposal(scenario({ then: [{ new_step: 'the thing is "ok"' }] })), opts);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reason).toContain('Scenario "Packages added"');
      expect(r.reason).toContain("the check menu list in the request");
    }
  });

  test("refuses an off-menu phrase", () => {
    const r = checkMenuProposal(proposal(scenario({ then: [step("the page looks nice")] })), opts);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reason).toContain('Scenario "Packages added"');
      expect(r.reason).toContain("the page looks nice");
      expect(r.reason).toContain("the check menu list in the request");
    }
  });

  test("refuses a wrong keyword group, wrong args count and examples", () => {
    const a = checkMenuProposal(proposal(scenario({ given: [step("the command succeeded")] })), opts);
    expect(a.ok).toBe(false);
    if (!a.ok) expect(a.reason).toContain("the command succeeded");
    const b = checkMenuProposal(proposal(scenario({ then: [step("the package {string} is installed")] })), opts);
    expect(b.ok).toBe(false);
    const c = checkMenuProposal(proposal(scenario({ examples: { header: ["a"], rows: [["1"]] } })), opts);
    expect(c.ok).toBe(false);
    if (!c.ok) expect(c.reason).toContain("Examples");
  });

  test("accepts a library phrase without blank checks", () => {
    const r = checkMenuProposal(
      proposal(scenario({ then: [step("the cart holds {int} items", "../x")] })),
      { ...opts, library: ["the cart holds {int} items"] }
    );
    expect(r.ok).toBe(true);
  });

  const badBlanks: [string, string, string[]][] = [
    ["path with ..", "the file {string} exists", ["../secret"]],
    ["leading slash", "the file {string} exists", ["/etc/passwd"]],
    ["path under features", "the file {string} exists", ["features/x.feature"]],
    ["bad npm name", "the package {string} is installed", ["../react"]],
    ["foreign command", "I run the project command {string}", ["rm -rf /"]],
    ["scenarios command", "I run the project command {string}", ["bun run scenarios"]],
  ];
  for (const [label, phrase, args] of badBlanks) {
    test(`refuses a bad blank: ${label}`, () => {
      const group = phrase.startsWith("I run") ? { when: [step(phrase, ...args)] } : { then: [step(phrase, ...args)] };
      const r = checkMenuProposal(proposal(scenario(group)), opts);
      expect(r.ok).toBe(false);
      if (!r.ok) {
        expect(r.reason).toContain('Scenario "Packages added"');
        expect(r.reason).toContain(phrase);
        expect(r.reason).toContain(`"${args[0]}"`);
      }
    });
  }

  test("reason format names scenario, keyword and phrase, value and rule", () => {
    const r = checkMenuProposal(proposal(scenario({ then: [step("the package {string} is installed", "../react")] })), opts);
    expect(r).toEqual({
      ok: false,
      reason: 'Scenario "Packages added", step "Then the package {string} is installed": "../react" is not a package name; use the npm name, such as "react"',
    });
  });

  test("not_checked: 5 accepted and returned, 6 refused", () => {
    const five = ["a", "b", "c", "d", "e"];
    const ok = checkMenuProposal({ ...proposal(scenario()), not_checked: five }, opts);
    expect(ok.ok && ok.notChecked).toEqual(five);
    expect(ok.ok && "not_checked" in ok.value).toBe(false);
    const bad = checkMenuProposal({ ...proposal(scenario()), not_checked: [...five, "f"] }, opts);
    expect(bad.ok).toBe(false);
    expect(checkMenuProposal({ ...proposal(scenario()), not_checked: [""] }, opts).ok).toBe(false);
  });
});

describe("checkBlank", () => {
  test("path", () => {
    expect(checkBlank("path", "src/a.ts", commands)).toBeUndefined();
    for (const v of ["", "a/../b", "/a", "a\\b", "features", "features/x", "node_modules/x", ".git/config", "a".repeat(201)]) {
      expect(checkBlank("path", v, commands)).toBeDefined();
    }
  });
  test("package, script, text", () => {
    expect(checkBlank("package", "@types/node", commands)).toBeUndefined();
    expect(checkBlank("package", "React", commands)).toBeDefined();
    expect(checkBlank("script", "build:all", commands)).toBeUndefined();
    expect(checkBlank("script", "a b", commands)).toBeDefined();
    expect(checkBlank("text", "hello", commands)).toBeUndefined();
    expect(checkBlank("text", "  ", commands)).toBeDefined();
    expect(checkBlank("text", "a\nb", commands)).toBeDefined();
  });
  test("command", () => {
    expect(checkBlank("command", "bun   test ", commands)).toBeUndefined();
    expect(checkBlank("command", "bun run build", commands)).toBeUndefined();
    expect(checkBlank("command", "bun run a b", commands)).toBeDefined();
    expect(checkBlank("command", "bun run scenarios", commands)).toContain("scenarios command");
    expect(checkBlank("command", "ls", commands)).toBeDefined();
  });
});

describe("offeredPhrases", () => {
  test("leaves out clashing library phrases and keeps unrelated ones", () => {
    const r = offeredPhrases(menu, [
      "the file {string} exists", // equal to a menu phrase
      "the file {string} contains {string}", // equal too
      "the file {word} exists", // matches the menu phrase when filled in? menu matches it
      'the file "src/App.tsx" exists', // pattern matches a menu example
      "the cart holds {int} items",
    ]);
    expect(r.menu).toEqual(menu.map((m) => m.phrase));
    expect(r.library).toEqual(["the cart holds {int} items"]);
  });
});

describe("menuProposalSchema", () => {
  const offered = ["a", "b"];
  const schema = menuProposalSchema(offered) as any;
  test("has no new_step and no examples", () => {
    expect(JSON.stringify(schema)).not.toContain("new_step");
    expect(JSON.stringify(schema)).not.toContain("examples");
  });
  test("phrase enum is the offered phrases", () => {
    const step = schema.properties.scenarios.items.properties.given.items;
    expect(step.properties.phrase.enum).toEqual(offered);
    expect(step.required).toEqual(["phrase", "args"]);
  });
  test("not_checked is optional, at most 5", () => {
    expect(schema.properties.not_checked.maxItems).toBe(5);
    expect(schema.properties.not_checked.items.maxLength).toBe(200);
    expect(schema.required).toEqual(["feature", "scenarios"]);
  });
  test("scenario count limits", () => {
    const s = menuProposalSchema(offered, 4, 0) as any;
    expect(s.properties.scenarios.maxItems).toBe(4);
    expect(s.properties.scenarios.minItems).toBe(0);
  });
});
