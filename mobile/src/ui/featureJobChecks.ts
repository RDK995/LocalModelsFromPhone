/**
 * Feature plan screen (FR112): each job's checks shown under that job. Pure view
 * logic, no native-UI import; app/feature/[id].tsx uses it. Step rendering mirrors
 * the server's stepText/keyed (server/src/jobs/scenarios.ts).
 */

import type { FeatureView } from "@shared/api";

const PLACEHOLDER = /\{[^{}]*\}/g;

function oneLine(text: string): string {
  return text.replace(/\s+/g, " ").trim().replace(/^[#@|\s]+/, "");
}

function quote(arg: string): string {
  return `"${arg.replace(/\s+/g, " ").replace(/\\/g, "\\\\").replace(/"/g, "\\\"")}"`;
}

function isObject(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null;
}

function stepText(step: unknown): string | null {
  if (!isObject(step)) return null;
  if (typeof step.new_step === "string") return oneLine(step.new_step);
  if (typeof step.phrase !== "string") return null;
  const args = Array.isArray(step.args) ? step.args : [];
  let i = 0;
  return step.phrase.replace(PLACEHOLDER, (ph) => {
    const raw = args[i++];
    const arg = typeof raw === "string" ? raw : "";
    return ph === "{string}" ? quote(arg) : arg.replace(/\s+/g, " ").trim();
  });
}

/** One check as plain text: its name, then each step on its own line with Given/When/Then, the rest And. */
export function scenarioText(scenario: unknown): string {
  if (!isObject(scenario)) return "";
  const lines: string[] = [typeof scenario.name === "string" ? oneLine(scenario.name) : ""];
  const groups: Array<[string, unknown]> = [
    ["Given", scenario.given],
    ["When", scenario.when],
    ["Then", scenario.then],
  ];
  for (const [kw, steps] of groups) {
    if (!Array.isArray(steps)) continue;
    let first = true;
    for (const s of steps) {
      const text = stepText(s);
      if (text === null) continue;
      lines.push(`${first ? kw : "And"} ${text}`);
      first = false;
    }
  }
  return lines.join("\n");
}

function group(scenarios: unknown[], jobs: number[], keep: (job: number) => boolean, into: Map<number, string[]>): void {
  scenarios.forEach((s, i) => {
    const job = jobs[i];
    if (job === undefined || !keep(job)) return;
    const list = into.get(job) ?? [];
    list.push(scenarioText(s));
    into.set(job, list);
  });
}

/**
 * Job number -> texts of that job's checks, in the server's order, for a plan waiting
 * for approval. During a waiting re-plan, jobs before `from_index` keep their plan
 * checks and later jobs show the proposed checks. Null when no such plan waits or the
 * plan predates FR112 (no `check_jobs`); the screen then shows the single checks block.
 */
export function planJobChecks(f: FeatureView): Map<number, string[]> | null {
  if (f.state !== "waiting_for_plan_approval" || f.plan === undefined || f.plan.too_big) return null;
  const p = f.plan;
  if (p.check_jobs === undefined) return null;
  const out = new Map<number, string[]>();
  const replan = f.replan;
  if (replan?.proposed === undefined) {
    group(p.checks.scenarios, p.check_jobs, () => true, out);
    return out;
  }
  group(p.checks.scenarios, p.check_jobs, (job) => job < replan.from_index, out);
  const pc = replan.proposed_checks;
  if (pc !== undefined) group(pc.proposal.scenarios, pc.check_jobs, (job) => job >= replan.from_index, out);
  return out;
}
