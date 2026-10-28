/**
 * FR113: a feature job's scenario proposal must carry the job's own feature checks word for word, labelled new.
 * Pure: compares a proposal with the checks and answers null (fine) or a refusal reason in plain words.
 */

import { renderFeature, type Proposal, type ProposedScenario } from "./scenarios";

/** A scenario as Gherkin text with its label fixed, so steps are compared by their words (a new step and the same words as a library phrase are equal). */
const stepsText = (sc: ProposedScenario): string => renderFeature({ feature: "x", scenarios: [{ ...sc, label: "new" }] });

/**
 * Null when `proposal` holds every one of `checks` (same name, label new, same steps in the same Given/When/Then sections and order, same
 * examples). `relabelled` are the scenario names the server itself set to keeps_working (FR67); their label is not held against the proposal.
 */
export function checkFeatureChecks(proposal: Proposal, checks: readonly ProposedScenario[], relabelled: readonly string[] = []): string | null {
  for (const check of checks) {
    const found = proposal.scenarios.find((s) => s.name === check.name);
    if (!found) return `The proposal leaves out the feature check "${check.name}". Include every feature check of this job word for word, labelled new.`;
    const differs: string[] = [];
    if (found.label !== "new" && !relabelled.includes(found.name)) differs.push("label");
    if (stepsText(found) !== stepsText(check)) differs.push("steps");
    if (differs.length > 0) return `The proposal changes the feature check "${check.name}" (${differs.join(" and ")}). Include it word for word, labelled new.`;
  }
  return null;
}
