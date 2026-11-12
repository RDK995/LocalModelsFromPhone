/**
 * Pure content of the Features tab's cards (FR109, M63c): closed and open
 * card content from the features and the polled jobs. Every card starts
 * closed each time the screen opens (not stored on the phone). The screen
 * (app/jobs.tsx) draws it. No react-native import.
 */

import type { FeatureView, JobView, Project } from "@shared/api";
import { featureStateLabel } from "@/ui/featureScreen";
import { filterFeaturesByProject, toFeatureRows } from "@/ui/featuresList";
import type { ProjectFilter } from "@/ui/jobsProjectFilter";
import type { Look } from "@/ui/look";
import { JOB_STATE_LABELS } from "@/ui/jobsScreen";

export type BarPart = "done" | "running" | "not_started";

export type FeatureJobTarget =
  | { kind: "job"; jobId: string }
  | { kind: "planned"; request: string; buildsOn: string };

export interface FeatureCardJobRow {
  number: number;
  title: string;
  stateWords: string;
  target: FeatureJobTarget;
}

export interface FeatureCard {
  id: string;
  title: string;
  /** The feature's request (its description), drawn grey in at most REQUEST_MAX_LINES lines. */
  request: string;
  bar: BarPart[];
  stateWords: string;
  checksWords: string | null;
  waitingWords: string | null;
  jobs: FeatureCardJobRow[];
}

/** FR109: every card starts closed every time the screen opens. */
export const INITIAL_OPEN_CARDS: ReadonlySet<string> = new Set<string>();

/** A new set with `id` added, or removed when it was there. */
export function toggleOpenCard(open: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(open);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

const OUTCOME_WORDS = {
  approved: "Approved",
  already_done: "Already done",
  stuck: "Stuck",
  not_agreed: "Not agreed",
  thrown_away: "Thrown away",
} as const;

type FeatureJob = NonNullable<FeatureView["jobs"]>[number];

function plannedJobs(f: FeatureView): Array<{ title: string; request: string; builds_on: number[] }> {
  if (f.plan === undefined || f.plan.too_big || f.plan_approved_at === undefined) return [];
  return f.plan.jobs;
}

/** The last entry whose index (or position + 1) is `n`. */
function latestAttempt(f: FeatureView, n: number): FeatureJob | undefined {
  let found: FeatureJob | undefined;
  (f.jobs ?? []).forEach((j, i) => {
    if ((j.index ?? i + 1) === n) found = j;
  });
  return found;
}

function buildsOnWords(buildsOn: number[]): string {
  return buildsOn.length === 0 ? "Builds on: nothing" : `Builds on: ${buildsOn.map((n) => `Job ${n}`).join(", ")}`;
}

function jobRow(f: FeatureView, planned: ReturnType<typeof plannedJobs>[number], n: number, polled: Map<string, JobView>): FeatureCardJobRow {
  const attempt = latestAttempt(f, n);
  if (attempt === undefined) {
    return {
      number: n,
      title: planned.title,
      stateWords: "Not started",
      target: { kind: "planned", request: planned.request, buildsOn: buildsOnWords(planned.builds_on) },
    };
  }
  const live = polled.get(attempt.id);
  const stateWords = live !== undefined ? JOB_STATE_LABELS[live.state] : attempt.outcome !== undefined ? OUTCOME_WORDS[attempt.outcome] : "Started";
  return { number: n, title: planned.title, stateWords, target: { kind: "job", jobId: attempt.id } };
}

/**
 * Cards for the Features tab: filtered like the Jobs list, newest first.
 * A job waits for the owner in "waiting_for_you" (questions, checks to approve,
 * package, library step, task question: the server sets that state for all of
 * them, jobs.ts) or "ready_for_sign_off".
 */
export function toFeatureCards(features: FeatureView[], jobs: JobView[], filter: ProjectFilter, projects: Project[]): FeatureCard[] {
  const polled = new Map(jobs.map((j) => [j.id, j] as const));
  const shown = filterFeaturesByProject(features, filter, projects)
    .slice()
    .sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0));
  const rows = new Map(toFeatureRows(shown).map((r) => [r.id, r] as const));
  return shown.map((f) => {
    const plan = plannedJobs(f);
    const jobRows = plan.map((p, i) => jobRow(f, p, i + 1, polled));
    const bar = plan.map((_, i): BarPart => {
      const a = latestAttempt(f, i + 1);
      if (a === undefined) return "not_started";
      return a.outcome === "approved" ? "done" : "running";
    });
    const lastRun = (f.check_runs ?? []).at(-1);
    let waitingWords: string | null = null;
    if (f.current_job !== undefined) {
      const a = latestAttempt(f, f.current_job);
      const live = a !== undefined ? polled.get(a.id) : undefined;
      if (live !== undefined && (live.state === "waiting_for_you" || live.state === "ready_for_sign_off")) {
        waitingWords = `Job ${f.current_job} of ${plan.length}: waiting for you`;
      }
    }
    return {
      id: f.id,
      title: rows.get(f.id)!.title,
      request: f.description,
      bar,
      stateWords: featureStateLabel(f),
      checksWords: lastRun === undefined ? null : `${lastRun.passed} of ${lastRun.total} checks pass`,
      waitingWords,
      jobs: jobRows,
    };
  });
}

/** M63e (FR109 Look): the request shows at most this many lines, cut off with "…". */
export const REQUEST_MAX_LINES = 2;

/** M63e: ▸ when the card is closed, ▾ when open. */
export function cardArrow(open: boolean): string {
  return open ? "▾" : "▸";
}

/** M63e: each job row inside the open card is at least this tall. */
export const CARD_JOB_ROW_MIN_HEIGHT = 44;

/** M63e: the arrow at the right end of a job row. */
export const JOB_ROW_CHEVRON = "›";

/** The palette roles the cards use (no new colour literals). */
export type CardLook = Pick<Look, "accent" | "textSecondary" | "divider" | "success">;

/** M63e: bar part shades: done solid green, running teal, not started faint grey. */
export function barPartStyle(part: BarPart, look: CardLook): { backgroundColor: string; opacity?: number } {
  if (part === "done") return { backgroundColor: look.success };
  if (part === "running") return { backgroundColor: look.accent };
  return { backgroundColor: look.divider, opacity: 0.6 };
}

/** M63e: one card's frame: the rounded border around the press and the open part (no padding here, M63za). */
export function cardStyle(look: CardLook) {
  return {
    borderWidth: 1,
    borderRadius: 12,
    borderColor: look.divider,
  };
}

/** M63za (FR123): the card's padding, on the press so the press fills the closed card inside its border. */
export const CARD_PADDING = 12;

/** M63za (FR123): the press's padding; when open, the bottom padding is the open part's (cardOpenPartStyle). */
export function cardPressStyle(open: boolean) {
  return { padding: CARD_PADDING, paddingBottom: open ? 0 : CARD_PADDING };
}

/** M63za (FR123): the open part's sides and bottom, outside the press, as the card's padding was. */
export function cardOpenPartStyle() {
  return { paddingHorizontal: CARD_PADDING, paddingBottom: CARD_PADDING };
}

/** M63za (FR123): space below each card, kept outside the card's press. */
export const CARD_GAP = 12;

/** M63e: the one box that holds the open card's job rows. */
export function jobsBoxStyle(look: CardLook) {
  return {
    borderWidth: 1,
    borderRadius: 8,
    borderColor: look.divider,
    overflow: "hidden" as const,
    marginTop: 8,
  };
}

/** M63e: one job row; the line under it divides it from the next. */
export function cardJobRowStyle(look: CardLook) {
  return {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    minHeight: CARD_JOB_ROW_MIN_HEIGHT,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: look.divider,
  };
}

/** M63za (FR123): the arrow box's smallest height and width (points); the box stays small. */
export const ARROW_BOX_MIN = 20;

/** M63za (FR123): extra tap area around the arrow box, so box + slop is at least 44 points each way. */
export const ARROW_HIT_SLOP = { top: 12, bottom: 12, left: 12, right: 12 } as const;

/** M63za (FR123): the small arrow in the card's corner, drawn in a bordered box so it reads as a button. */
export function arrowBoxStyle(look: CardLook) {
  return {
    minHeight: ARROW_BOX_MIN,
    minWidth: ARROW_BOX_MIN,
    borderWidth: 1,
    borderRadius: 8,
    borderColor: look.accent,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginLeft: 8,
  };
}

/** M63e: the feature's request, grey. */
export function requestTextStyle(look: CardLook) {
  return { color: look.textSecondary, fontSize: 14 };
}

/** M63e: the small grey hint. */
export function hintTextStyle(look: CardLook) {
  return { color: look.textSecondary, fontSize: 12 };
}
