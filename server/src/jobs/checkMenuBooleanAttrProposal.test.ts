import { describe, expect, test } from "bun:test";
import { BOOLEAN_ATTRIBUTES, TYPESCRIPT_MENU, checkMenuProposal, menuStepFileContent } from "./checkMenu";

// FR187 / M63zzzq-AC2: a yes-or-no attribute's value is written in one standard form in the proposal.
const commands = { unit: "bun test", typecheck: "bun run typecheck", lint: "bun run lint", scenarios: "bun run scenarios" };
const opts = { menu: TYPESCRIPT_MENU, library: [] as string[], commands };
const PHRASE = "the page has an element {string} with the attribute {string} set to {string}";
const NAME = "Submit button is disabled while input is empty";

// The scenario from run 82swzo (feature.json), with the attribute and value varied.
const proposal = (attribute: string, value: string) => ({
  feature: "Front-end message form screen",
  scenarios: [
    {
      name: NAME,
      label: "new",
      given: [{ phrase: "the project folder has a package.json", args: [] as string[] }],
      when: [{ phrase: "I open the component in {string}", args: ["src/App.tsx"] }],
      then: [
        { phrase: "the field {string} has the value {string}", args: ["input", ""] },
        { phrase: PHRASE, args: ["button", attribute, value] },
      ],
    },
  ],
});

const valueOf = (attribute: string, value: string): string => {
  const r = checkMenuProposal(proposal(attribute, value), opts);
  expect(r.ok).toBe(true);
  if (!r.ok) throw new Error(r.reason);
  const st = r.value.scenarios[0]!.then[1]! as { args: string[] };
  return st.args[2]!;
};

describe("checkMenuProposal boolean attributes", () => {
  test("the real 82swzo scenario comes back ok with true", () => {
    expect(valueOf("disabled", "true")).toBe("true");
  });

  test.each(["disabled", "DISABLED", "", "True", "true"])("%p means true", (v) => {
    expect(valueOf("disabled", v)).toBe("true");
  });

  test.each(["false", "FALSE"])("%p means false", (v) => {
    expect(valueOf("disabled", v)).toBe("false");
  });

  test("a mixed-case attribute name with an empty value is boolean", () => {
    expect(valueOf("Disabled", "")).toBe("true");
  });

  test("another boolean attribute uses its own name", () => {
    expect(valueOf("checked", "checked")).toBe("true");
  });

  test("any other value is turned down", () => {
    const r = checkMenuProposal(proposal("disabled", "yes"), opts);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reason.startsWith(`Scenario "${NAME}", step "Then ${PHRASE}"`)).toBe(true);
      expect(r.reason).toContain('"true"');
      expect(r.reason).toContain('"false"');
    }
  });

  test("a non-boolean attribute is unchanged", () => {
    expect(valueOf("type", "submit")).toBe("submit");
    expect(valueOf("type", "Submit")).toBe("Submit");
  });

  test("the input is not mutated", () => {
    const input = proposal("disabled", "");
    const copy = JSON.parse(JSON.stringify(input));
    checkMenuProposal(input, opts);
    expect(input).toEqual(copy);
  });

  test("the menu entry keeps its phrase, blanks and example and explains true and false", () => {
    const e = TYPESCRIPT_MENU.find((m) => m.phrase === PHRASE)!;
    expect(e.phrase).toBe(PHRASE);
    expect(e.blanks).toEqual(["tag", "attribute", "text"]);
    expect(e.example).toBe('the page has an element "input" with the attribute "type" set to "text"');
    expect(e.meaning).toContain('"true"');
    expect(e.meaning).toContain('"false"');
  });

  test("the list equals the step file's list", () => {
    const m = /^const BOOLEAN_ATTRIBUTES: readonly string\[\] = (\[.*\]);$/m.exec(menuStepFileContent("typescript") ?? "");
    expect(m).not.toBeNull();
    expect(JSON.parse(m![1]!)).toEqual([...BOOLEAN_ATTRIBUTES]);
  });
});
