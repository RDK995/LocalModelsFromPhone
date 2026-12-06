/** FR172 (4), AC171 (d): a menu step listed under another group is moved to its own group instead of refusing the proposal. */
import { describe, expect, test } from "bun:test";
import { TYPESCRIPT_MENU, checkMenuProposal, movedStepsDetail } from "./checkMenu";

const commands = { unit: "bun test", typecheck: "bun run typecheck", lint: "bun run lint", scenarios: "bun run scenarios" };
const opts = { menu: TYPESCRIPT_MENU, library: [] as string[], commands };
const step = (phrase: string, ...args: string[]) => ({ phrase, args });
const scenario = (over: Record<string, unknown> = {}) => ({
  name: "Moves",
  label: "new",
  given: [step("the project folder has a package.json")],
  when: [step("I read the project's package.json")],
  then: [step("the package {string} is installed", "react")],
  ...over,
});
const proposal = (...scenarios: unknown[]) => ({ feature: "Moves", scenarios });

describe("checkMenuProposal moves a misplaced menu step", () => {
  test("a Then step under When goes to the end of Then, order kept, and the move is reported", () => {
    const r = checkMenuProposal(
      proposal(scenario({ when: [step("I read the project's package.json"), step("I run the project command {string}", "bun run typecheck"), step("the command succeeded")], then: [step("the package {string} is installed", "react")] })),
      opts
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const sc = r.value.scenarios[0]!;
    expect(sc.when.map((s: any) => s.phrase)).toEqual(["I read the project's package.json", "I run the project command {string}"]);
    expect(sc.then.map((s: any) => s.phrase)).toEqual(["the package {string} is installed", "the command succeeded"]);
    expect(r.moved).toEqual([{ scenario: "Moves", step: "Then the command succeeded", from: "When", to: "Then" }]);
    expect(movedStepsDetail(r.moved!)).toContain("the command succeeded");
  });

  test("several misplaced steps keep their relative order", () => {
    const r = checkMenuProposal(
      proposal(
        scenario({
          given: [step("the project folder has a package.json"), step("the command succeeded"), step("the package {string} is installed", "vite")],
          when: [step("I read the project's package.json"), step("I run the project command {string}", "bun run typecheck")],
          then: [step("the file {string} exists", "a.ts")],
        })
      ),
      opts
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.scenarios[0]!.then.map((s: any) => s.phrase)).toEqual(["the file {string} exists", "the command succeeded", "the package {string} is installed"]);
    expect(r.moved).toHaveLength(2);
  });

  test("a proposal with nothing misplaced carries no moved report", () => {
    const r = checkMenuProposal(proposal(scenario()), opts);
    expect(r.ok).toBe(true);
    if (r.ok) expect("moved" in r).toBe(false);
  });

  test("refuses with today's reason when the move would empty a group", () => {
    const r = checkMenuProposal(proposal(scenario({ given: [step("the command succeeded")] })), opts);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reason).toContain('Scenario "Moves", step "Given the command succeeded": this is a Then step, so it belongs in the Then group, not Given.');
    }
  });

  test("a misplaced step is still blank-checked after the move", () => {
    const r = checkMenuProposal(proposal(scenario({ when: [step("I read the project's package.json"), step("the file {string} exists", "../x")] })), opts);
    expect(r.ok).toBe(false);
  });

  test("a library phrase under the wrong group keeps today's rule", () => {
    const keyed = [{ keyword: "then" as const, pattern: "the page shouts" }];
    const r = checkMenuProposal(proposal(scenario({ when: [step("I read the project's package.json"), step("the page shouts")] })), {
      ...opts,
      library: ["the page shouts"],
      keyedLibrary: keyed,
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain("this library step is not defined under When");
  });

  test("a When menu step under Given moves to the end of When, order kept, and the move is reported", () => {
    const r = checkMenuProposal(
      proposal(scenario({ given: [step("the project folder has a package.json"), step("I look at the project files")] })),
      opts
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const sc = r.value.scenarios[0]!;
    expect(sc.when.map((s: any) => s.phrase)).toEqual(["I read the project's package.json", "I look at the project files"]);
    expect(sc.given.map((s: any) => s.phrase)).toEqual(["the project folder has a package.json"]);
    expect(r.moved).toEqual([{ scenario: "Moves", step: "When I look at the project files", from: "Given", to: "When" }]);
  });
});
