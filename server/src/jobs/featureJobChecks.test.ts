import { describe, it, expect } from "bun:test";
import { checkFeatureChecks } from "./featureJobChecks";
import type { ProposedScenario, Proposal } from "./scenarios";

/** M63j / FR113: a feature job's proposal must carry the job's own feature checks word for word, labelled new. */

const check: ProposedScenario = {
  name: "Shout at Ann",
  label: "new",
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: "the greeting is in capital letters" }],
};
const extra: ProposedScenario = { ...check, name: "Plain hello", then: [{ new_step: "the greeting is polite" }] };
const proposal = (...scenarios: ProposedScenario[]): Proposal => ({ feature: "Greeting", scenarios });

describe("checkFeatureChecks (FR113)", () => {
  it("M63j-AC1: a proposal with the check word for word, labelled new, is accepted", () => {
    expect(checkFeatureChecks(proposal(check), [check])).toBeNull();
  });
  it("M63j-AC1: a proposal that leaves the check out is refused, naming it", () => {
    expect(checkFeatureChecks(proposal(extra), [check])).toBe(
      'The proposal leaves out the feature check "Shout at Ann". Include every feature check of this job word for word, labelled new.'
    );
  });
  it("M63j-AC1: a changed step is refused", () => {
    const changed = { ...check, then: [{ new_step: "the greeting is shouted" }] };
    expect(checkFeatureChecks(proposal(changed), [check])).toBe(
      'The proposal changes the feature check "Shout at Ann" (steps). Include it word for word, labelled new.'
    );
  });
  it("M63j-AC1: a changed label is refused", () => {
    const changed = { ...check, label: "keeps_working" as const };
    expect(checkFeatureChecks(proposal(changed), [check])).toBe(
      'The proposal changes the feature check "Shout at Ann" (label). Include it word for word, labelled new.'
    );
  });
  it("M63j-AC1: a step moved to another section is refused", () => {
    const changed = { ...check, when: [], given: [...check.given, ...check.when] };
    expect(checkFeatureChecks(proposal(changed), [check])).toContain('changes the feature check "Shout at Ann" (steps)');
  });
  it("M63j-AC1: the same step text given as a library phrase instead of a new_step is accepted", () => {
    const asNew = { ...check, then: [{ new_step: 'the name "Bob" is kept' }] };
    const asPhrase = { ...check, then: [{ phrase: "the name {string} is kept", args: ["Bob"] }] };
    expect(checkFeatureChecks(proposal(asPhrase), [asNew])).toBeNull();
    expect(checkFeatureChecks(proposal(asNew), [asPhrase])).toBeNull();
  });
  it("M63j-AC1: changed examples are refused", () => {
    const withEx = { ...check, examples: { header: ["n"], rows: [["1"]] } };
    const changed = { ...check, examples: { header: ["n"], rows: [["2"]] } };
    expect(checkFeatureChecks(proposal(changed), [withEx])).toContain("(steps)");
  });
  it("M63j-AC1: a scenario the server relabelled keeps_working does not fail the new rule", () => {
    const relabelled = { ...check, label: "keeps_working" as const };
    expect(checkFeatureChecks(proposal(relabelled), [check], ["Shout at Ann"])).toBeNull();
    expect(checkFeatureChecks(proposal(relabelled), [check], [])).not.toBeNull();
  });
  it("M63j-AC2: extra scenarios are allowed alongside the check", () => {
    expect(checkFeatureChecks(proposal(extra, check), [check])).toBeNull();
  });
});
