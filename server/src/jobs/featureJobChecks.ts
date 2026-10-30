/**
 * FR125: a feature job's scenario proposal always holds the job's saved feature checks exactly as approved, labelled new, because code
 * puts them in before the proposal is validated; the model is not asked to copy them. Pure.
 */

import type { ProposedScenario } from "./scenarios";

/**
 * The proposal object to validate: the reply's `feature` title and scenarios, with `checks` (a copy of each, label new) first, then the
 * reply's own scenarios whose name is not the name of an approved check (the approved one is kept), cut so the total is at most `max`.
 * A reply with no scenarios list (or none at all) leaves just the checks. A reply that is not an object is returned as it is, for the
 * proposal check to refuse.
 */
export function putInFeatureChecks(reply: unknown, checks: readonly ProposedScenario[], max: number): unknown {
  if (typeof reply !== "object" || reply === null || Array.isArray(reply)) return reply;
  const own = (reply as { scenarios?: unknown }).scenarios;
  const taken = new Set(checks.map((c) => c.name));
  const others = Array.isArray(own) ? own.filter((s) => !(typeof s === "object" && s !== null && taken.has((s as { name?: unknown }).name as string))) : [];
  const approved = checks.map((c) => ({ ...structuredClone(c), label: "new" as const }));
  return { ...reply, scenarios: [...approved, ...others].slice(0, Math.max(max, approved.length)) };
}
