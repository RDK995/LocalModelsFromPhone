import { describe, expect, test } from "bun:test";
import { ABSENT_ATTR_PHRASE, TYPESCRIPT_MENU, checkMenuProposal } from "./checkMenu";

// FR252 (2), (3) / M63zzzzzzo-AC2: an ordinary attribute checked as "false" becomes the absence step; "true" is turned down.
const commands = { unit: "bun test", typecheck: "bun run typecheck", lint: "bun run lint", scenarios: "bun run scenarios" };
const opts = { menu: TYPESCRIPT_MENU, library: [] as string[], commands };
const PHRASE = "the page has an element {string} with the attribute {string} set to {string}";
const NAME = "Verify input does not have a placeholder attribute";

const proposal = (tag: string, attribute: string, value: string) => ({
  feature: "Front-end message form screen",
  scenarios: [
    {
      name: NAME,
      label: "new",
      given: [{ phrase: "the project folder has a package.json", args: [] as string[] }],
      when: [{ phrase: "I open the component in {string}", args: ["src/App.tsx"] }],
      then: [
        { phrase: "the field {string} has the value {string}", args: ["input", ""] },
        { phrase: PHRASE, args: [tag, attribute, value] },
      ],
    },
  ],
});

const thenStep = (tag: string, attribute: string, value: string, o: typeof opts = opts) => {
  const r = checkMenuProposal(proposal(tag, attribute, value), o);
  expect(r.ok).toBe(true);
  if (!r.ok) throw new Error(r.reason);
  expect(r.value.scenarios[0]!.then.length).toBe(2);
  return r.value.scenarios[0]!.then[1]! as { phrase: string; args: string[] };
};

describe("checkMenuProposal ordinary attribute true/false", () => {
  test.each(["false", "FALSE"])("%p on input/placeholder becomes the absence step", (v) => {
    expect(thenStep("input", "placeholder", v)).toEqual({ phrase: ABSENT_ATTR_PHRASE, args: ["input", "placeholder"] });
  });

  test.each(["true", "TRUE"])("%p on input/placeholder is turned down", (v) => {
    const r = checkMenuProposal(proposal("input", "placeholder", v), opts);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reason.startsWith(`Scenario "${NAME}", step "Then ${PHRASE}"`)).toBe(true);
      expect(r.reason).toContain('"placeholder"');
      expect(r.reason).toContain(ABSENT_ATTR_PHRASE);
    }
  });

  test.each(["aria-expanded", "data-state", "contenteditable", "draggable", "spellcheck"])("%p keeps true and false", (attr) => {
    for (const v of ["false", "true"]) {
      expect(thenStep("div", attr, v)).toEqual({ phrase: PHRASE, args: ["div", attr, v] });
    }
  });

  test("yes-or-no attributes keep today's handling", () => {
    expect(thenStep("button", "disabled", "false").args[2]).toBe("false");
    expect(thenStep("button", "disabled", "TRUE").args[2]).toBe("true");
    expect(thenStep("button", "disabled", "false").phrase).toBe(PHRASE);
  });

  test("an ordinary non-boolean value is unchanged", () => {
    expect(thenStep("input", "type", "text")).toEqual({ phrase: PHRASE, args: ["input", "type", "text"] });
  });

  test("when the absence step is not offered, false is left unchanged", () => {
    const o = { ...opts, menu: TYPESCRIPT_MENU.filter((e) => e.phrase !== ABSENT_ATTR_PHRASE) };
    expect(thenStep("input", "placeholder", "false", o)).toEqual({ phrase: PHRASE, args: ["input", "placeholder", "false"] });
  });

  test("the input is not mutated", () => {
    for (const v of ["false", "true"]) {
      const input = proposal("input", "placeholder", v);
      const copy = JSON.parse(JSON.stringify(input));
      checkMenuProposal(input, opts);
      expect(input).toEqual(copy);
    }
  });

  test("the reworded meaning keeps its sentences and names the absence step", () => {
    const e = TYPESCRIPT_MENU.find((m) => m.phrase === PHRASE)!;
    expect(e.meaning).toContain("Some element with this tag has the attribute set to exactly this value.");
    expect(e.meaning).toContain(' For "class", the same class names in any order count.');
    expect(e.meaning).toContain('"true"');
    expect(e.meaning).toContain('"false"');
    expect(e.meaning).toContain(ABSENT_ATTR_PHRASE);
  });
});
