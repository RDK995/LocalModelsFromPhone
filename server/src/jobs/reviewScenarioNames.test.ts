import { describe, it, expect } from "bun:test";
import { matchReviewScenarioNames } from "./jobs";

/** M63zzzzw-AC1 (FR219 (1)): a review reason's scenario name carrying a label, quotes, a "Scenario:" lead, other case or doubled spaces is rewritten to the real name. */

const NAME = "Adds two numbers";
const CHECK = "Page shows a heading";
type R = { scenario: string; reason: string; untestable?: boolean };
const one = (scenario: string, real: string[] = [NAME, "Other thing"], extra: Partial<R> = {}): R =>
  matchReviewScenarioNames([{ scenario, reason: "why", ...extra }], real)[0]!;

describe("matchReviewScenarioNames", () => {
  it("leaves an exact real name unchanged", () => {
    const r = { scenario: NAME, reason: "x" };
    expect(matchReviewScenarioNames([r], [NAME])[0]).toBe(r);
  });

  for (const shown of [
    `${NAME} (new)`,
    `${NAME} (keeps working)`,
    `${NAME}(NEW)`,
    `"${NAME}"`,
    `'${NAME} (new)'`,
    `Scenario: ${NAME} (new)`,
    `Scenario: "${NAME}" (new)`,
    `scenario outline:${NAME}`,
    NAME.toUpperCase(),
    "adds   two  numbers",
  ]) {
    it(`rewrites ${JSON.stringify(shown)} to the real name`, () => {
      expect(one(shown).scenario).toBe(NAME);
    });
  }

  it("does the same for a feature check name", () => {
    expect(one(`${CHECK} (keeps working)`, [NAME, CHECK]).scenario).toBe(CHECK);
    expect(one(`"${CHECK.toLowerCase()}"`, [NAME, CHECK]).scenario).toBe(CHECK);
  });

  it("counts a real name given twice as one real name", () => {
    const out = matchReviewScenarioNames(
      [{ scenario: "Feature check A (new)", reason: "x" }],
      ["Counts words", "Feature check A", "Feature check A"]
    )[0]!;
    expect(out).toEqual({ scenario: "Feature check A", reason: "x" });
  });

  it("leaves a name matching no real name unchanged", () => {
    expect(one("Something else (new)").scenario).toBe("Something else (new)");
  });

  it("leaves a name matching two real names unchanged", () => {
    expect(one("ADDS ONE (new)", ["Adds one", "adds  one"]).scenario).toBe("ADDS ONE (new)");
  });

  it("never changes reason text or the untestable flag", () => {
    for (const extra of [{ untestable: true }, { untestable: false }, {}] as Partial<R>[]) {
      const out = one(`${NAME} (new)`, [NAME], { reason: "Because.", ...extra });
      expect(out).toEqual({ scenario: NAME, reason: "Because.", ...extra });
      expect("untestable" in out).toBe("untestable" in extra);
    }
  });

  it("does not mutate its input", () => {
    const r = { scenario: `${NAME} (new)`, reason: "x" };
    const arr = [r];
    const out = matchReviewScenarioNames(arr, [NAME]);
    expect(r.scenario).toBe(`${NAME} (new)`);
    expect(arr).toEqual([r]);
    expect(out).not.toBe(arr);
  });
});
