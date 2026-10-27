/**
 * Feature screen plan approval and job list (FR103, FR108): pure view logic and
 * send helpers. No native-UI import; app/feature/[id].tsx uses these.
 */

import type { FeatureView } from "@shared/api";
import type { APIClient } from "@/api/client";
import type { Result } from "@/ui/jobsScreen";
import { toResult } from "@/ui/featureScreen";

export type PlanAction = "approve" | "reject" | "stop";

export type PlanViewResult =
  | {
      kind: "plan";
      jobs: Array<{ number: number; title: string; request: string; buildsOn: string | null }>;
      checksText: string;
      actions: PlanAction[];
    }
  | { kind: "too_big"; reason: string; split: string[]; actions: PlanAction[] };

/** The plan waiting for the owner, or null when none waits. */
export function planView(f: FeatureView): PlanViewResult | null {
  if (f.state !== "waiting_for_plan_approval" || f.plan === undefined) return null;
  const p = f.plan;
  if (p.too_big) {
    return { kind: "too_big", reason: p.reason, split: [...p.suggested_split], actions: ["reject", "stop"] };
  }
  const jobs =
    f.replan?.proposed !== undefined
      ? [...p.jobs.slice(0, f.replan.from_index - 1), ...f.replan.proposed]
      : p.jobs;
  return {
    kind: "plan",
    jobs: jobs.map((j, i) => ({
      number: i + 1,
      title: j.title,
      request: j.request,
      buildsOn: j.builds_on.length > 0 ? `Builds on: ${j.builds_on.map((n) => `job ${n}`).join(", ")}` : null,
    })),
    checksText: p.checks_text,
    actions: ["approve", "reject"],
  };
}

const OUTCOME_WORDS = {
  approved: "Approved",
  stuck: "Stuck",
  not_agreed: "Not agreed",
  thrown_away: "Thrown away",
} as const;

export interface FeatureJobRow {
  number: number;
  id: string;
  label: string;
  state: string;
}

export function featureJobRows(f: FeatureView): FeatureJobRow[] {
  return (f.jobs ?? []).map((j, i) => {
    const number = j.index ?? i + 1;
    const state = j.outcome !== undefined ? OUTCOME_WORDS[j.outcome] : "In progress";
    return { number, id: j.id, label: `Job ${number}: ${j.title} — ${state}`, state };
  });
}

export const FEATURE_NO_NOTE_MESSAGE = "Write what should change before sending the plan back.";

export function sendPlanApprove(
  client: Pick<APIClient, "approveFeaturePlan">,
  id: string
): Promise<Result<{ feature: FeatureView }>> {
  return toResult(() => client.approveFeaturePlan(id));
}

export async function sendPlanReject(
  client: Pick<APIClient, "rejectFeaturePlan">,
  id: string,
  note: string
): Promise<Result<{ feature: FeatureView }>> {
  const text = note.trim();
  if (text === "") return { ok: false, message: FEATURE_NO_NOTE_MESSAGE };
  return toResult(() => client.rejectFeaturePlan(id, text));
}

export function sendFeatureStop(
  client: Pick<APIClient, "stopFeature">,
  id: string
): Promise<Result<{ feature: FeatureView }>> {
  return toResult(() => client.stopFeature(id));
}
