/**
 * Feature screen plan approval and job list (FR103, FR108): pure view logic and
 * send helpers. No native-UI import; app/feature/[id].tsx uses these.
 */

import type { FeatureView, JobView } from "@shared/api";
import type { APIClient } from "@/api/client";
import { JOB_STATE_LABELS, type Result } from "@/ui/jobsScreen";
import { formatUpdatedAt } from "@/ui/conversationList";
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
  already_done: "Already done",
  stuck: "Stuck",
  not_agreed: "Not agreed",
  thrown_away: "Thrown away",
} as const;

export interface EarlierTry {
  id: string;
  state: string;
  when: string;
  why: string;
}

export interface FeatureJobRow {
  number: number;
  id: string;
  label: string;
  state: string;
  /** Earlier tries of this planned job, oldest first; present only when there are some. */
  earlier?: EarlierTry[];
  earlierLine?: string;
}

type FeatureJob = NonNullable<FeatureView["jobs"]>[number];

/** A try's state words: the live label when polled, else the outcome words, else "In progress". */
function tryState(j: FeatureJob, polled?: Map<string, JobView>): string {
  const live = polled?.get(j.id);
  if (live !== undefined) return JOB_STATE_LABELS[live.state];
  return j.outcome !== undefined ? OUTCOME_WORDS[j.outcome] : "In progress";
}

/** Every try grouped by plan job number (index, else position + 1), oldest first within a number. */
function triesByNumber(f: FeatureView): Map<number, FeatureJob[]> {
  const byNumber = new Map<number, FeatureJob[]>();
  (f.jobs ?? []).forEach((j, i) => {
    const n = j.index ?? i + 1;
    byNumber.set(n, [...(byNumber.get(n) ?? []), j]);
  });
  return byNumber;
}

function earlierTry(f: FeatureView, j: FeatureJob, polled?: Map<string, JobView>): EarlierTry {
  const at = (f.job_requests ?? []).find((r) => r.job_id === j.id)?.at;
  const when = at !== undefined ? `Ran ${formatUpdatedAt(at)}` : j.ended_at !== undefined ? `Ended ${formatUpdatedAt(j.ended_at)}` : "";
  const why = j.stopped_reason ?? (j.outcome !== undefined ? `${OUTCOME_WORDS[j.outcome]}.` : "");
  return { id: j.id, state: tryState(j, polled), when, why };
}

/** One row per planned job number, built from its latest try; earlier tries tucked under it (FR133). */
export function featureJobRows(f: FeatureView, polled?: Map<string, JobView>): FeatureJobRow[] {
  return [...triesByNumber(f).entries()]
    .sort((x, y) => x[0] - y[0])
    .map(([number, tries]) => {
      const latest = tries[tries.length - 1]!;
      const state = tryState(latest, polled);
      const row: FeatureJobRow = { number, id: latest.id, label: `Job ${number}: ${latest.title} — ${state}`, state };
      if (tries.length > 1) {
        const earlier = tries.slice(0, -1).map((j) => earlierTry(f, j, polled));
        row.earlier = earlier;
        row.earlierLine = earlier.length === 1 ? "1 earlier try" : `${earlier.length} earlier tries`;
      }
      return row;
    });
}

/** For a job screen: null when `jobId` is its planned job's latest try (or unknown); else says it is an earlier try. */
export function earlierTryOf(
  f: FeatureView,
  jobId: string,
  polled?: Map<string, JobView>
): { line: string; latestId: string; latestState: string } | null {
  for (const [n, tries] of triesByNumber(f)) {
    if (!tries.some((j) => j.id === jobId)) continue;
    const latest = tries[tries.length - 1]!;
    if (latest.id === jobId) return null;
    return { line: `An earlier try of job ${n}`, latestId: latest.id, latestState: tryState(latest, polled) };
  }
  return null;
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
