import { describe, it, expect } from "bun:test";
import { putInFeatureChecks } from "./featureJobChecks";
import type { ProposedScenario } from "./scenarios";

/** M63x / FR125: code puts a feature job's approved checks into its proposal, labelled new, whatever the model answered. */

const check: ProposedScenario = {
  name: "Shout at Ann",
  label: "new",
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: "the greeting is in capital letters" }],
};
const extra: ProposedScenario = { ...check, name: "Plain hello", then: [{ new_step: "the greeting is polite" }] };
const reply = (...scenarios: unknown[]) => ({ feature: "Greeting", scenarios });

describe("putInFeatureChecks (FR125)", () => {
  it("M63x-AC1: the approved checks come first, labelled new, then the model's own scenarios", () => {
    expect(putInFeatureChecks(reply(extra), [check], 3)).toEqual(reply(check, extra));
  });
  it("M63x-AC1: a reply that leaves the check out, or sends no scenarios, still holds it", () => {
    expect(putInFeatureChecks(reply(), [check], 3)).toEqual(reply(check));
    expect(putInFeatureChecks({ feature: "Greeting" }, [check], 3)).toEqual(reply(check));
  });
  it("M63x-AC1: a model scenario with an approved check's name is dropped and the approved one kept", () => {
    const changed = { ...check, then: [{ new_step: "the greeting is shouted" }] };
    expect(putInFeatureChecks(reply(changed, extra), [check], 3)).toEqual(reply(check, extra));
  });
  it("M63x-AC1: the approved check is labelled new even if saved otherwise, and is a copy", () => {
    const saved = { ...check, label: "keeps_working" as const };
    const out = putInFeatureChecks(reply(), [saved], 3) as { scenarios: ProposedScenario[] };
    expect(out.scenarios[0]).toEqual(check);
    expect(out.scenarios[0]).not.toBe(saved);
  });
  it("M63x-AC1: the total is cut to the limit, checks first", () => {
    const more = ["A", "B", "C"].map((name) => ({ ...extra, name }));
    expect(putInFeatureChecks(reply(...more), [check], 3)).toEqual(reply(check, more[0], more[1]));
  });
  it("M63x-AC1: a reply that is not an object is returned as it is", () => {
    expect(putInFeatureChecks("x", [check], 3)).toBe("x");
    expect(putInFeatureChecks(null, [check], 3)).toBeNull();
  });
});
