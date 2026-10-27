/**
 * FR103: the feature model's planning call. One call returns a plan (title, 1-6 small jobs, 2-4 feature checks) or a "too big"
 * answer with a suggested split. The validator never throws; `runFeaturePlan` asks up to 3 times and moves the feature on.
 */

import { buildFeatureQuestionPrompt, featureWaitSignal, type FeatureQuestionDeps } from "./featureQuestions";
import { pauseChoices } from "./featureJobs";
import { featureCallLogger, type Feature, type FeaturePlan, type FeaturePlanJob, type FeatureTooBigPlan } from "./featureStore";
import { checkProposal, proposalSchema, readStepLibrary, readStepLibraryEntries, renderFeature, renderPlainText, type Proposal } from "./scenarios";
import { readServerStepLibrary } from "./stepLibrary";

/** FR103: a plan holds at most this many jobs; a bigger feature is answered "too big". */
export const MAX_FEATURE_JOBS = 6;
export const MIN_FEATURE_CHECKS = 2;
export const MAX_FEATURE_CHECKS = 4;
/** FR103: a plan that fails the check is asked again; this many tries in all. */
export const MAX_FEATURE_PLAN_ATTEMPTS = 3;
/** checkProposal accepts at most this many scenarios at a time (FR66); a plan may have up to MAX_FEATURE_CHECKS. */
const CHECK_CHUNK = 3;

type Schema = Record<string, unknown>;

/** Sent to Ollama as `format`; loose on purpose, the code check is the real one. The checks use FR66's scenario schema. */
export function featurePlanSchema(library: string[]): Schema {
  const checks = JSON.parse(JSON.stringify(proposalSchema(library))) as Schema;
  const scenarios = (checks.properties as Schema).scenarios as Schema;
  scenarios.maxItems = MAX_FEATURE_CHECKS;
  scenarios.minItems = MIN_FEATURE_CHECKS;
  return {
    type: "object",
    properties: {
      too_big: { type: "boolean" },
      title: { type: "string" },
      jobs: {
        type: "array",
        items: {
          type: "object",
          properties: { title: { type: "string" }, request: { type: "string" }, builds_on: { type: "array", items: { type: "integer" } } },
          required: ["title", "request", "builds_on"],
        },
      },
      checks,
      reason: { type: "string" },
      suggested_split: { type: "array", items: { type: "string" } },
    },
    required: ["too_big"],
  };
}

/** FR106: the schema of a re-plan reply: only the new jobs. */
export function featureReplanSchema(): Schema {
  return {
    type: "object",
    properties: {
      jobs: {
        type: "array",
        items: {
          type: "object",
          properties: { title: { type: "string" }, request: { type: "string" }, builds_on: { type: "array", items: { type: "integer" } } },
          required: ["title", "request", "builds_on"],
        },
      },
    },
    required: ["jobs"],
  };
}

export type FeaturePlanReply = { ok: true; plan: FeaturePlan | FeatureTooBigPlan } | { ok: false; detail: string };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const nonEmpty = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
const bad = (detail: string): { ok: false; detail: string } => ({ ok: false, detail });

/** Checks the model's answer. Never throws; a refusal carries the problem in plain words. */
export function validateFeaturePlan(value: unknown, library: string[], keyedLibrary?: Parameters<typeof checkProposal>[2]): FeaturePlanReply {
  try {
    if (!isObject(value)) return bad("the answer was not a JSON object");
    if (value.too_big === true) {
      if (!nonEmpty(value.reason)) return bad('the "too big" answer has no reason');
      const split = value.suggested_split;
      if (!Array.isArray(split) || split.length === 0 || !split.every(nonEmpty)) return bad('the "too big" answer has no suggested split into smaller features');
      return { ok: true, plan: { too_big: true, reason: value.reason.trim(), suggested_split: split.map((s: string) => s.trim()) } };
    }
    if (value.too_big !== false) return bad('the answer has no true or false "too_big"');
    if (!nonEmpty(value.title)) return bad("the feature title is missing or empty");
    if (!Array.isArray(value.jobs) || value.jobs.length === 0) return bad("the plan has no jobs");
    const n = value.jobs.length;
    if (n > MAX_FEATURE_JOBS) return bad(`there are ${n} jobs, more than ${MAX_FEATURE_JOBS}`);
    const jobs: FeaturePlan["jobs"] = [];
    for (const [i, j] of value.jobs.entries()) {
      const at = i + 1;
      if (!isObject(j) || !nonEmpty(j.title)) return bad(`job ${at} has no title`);
      if (!nonEmpty(j.request)) return bad(`job ${at} has no request`);
      const raw = j.builds_on ?? [];
      if (!Array.isArray(raw)) return bad(`job ${at} has a "builds_on" that is not a list`);
      for (const b of raw) {
        if (typeof b !== "number" || !Number.isInteger(b)) return bad(`job ${at} builds on something that is not a job number`);
        if (b < 1 || b > n) return bad(`job ${at} builds on job ${b}, which is not a job in the plan (1 to ${n})`);
        if (b >= at) return bad(`job ${at} builds on job ${b}, which is not an earlier job`);
      }
      jobs.push({ title: j.title.trim(), request: j.request.trim(), builds_on: [...(raw as number[])] });
    }
    const checks = value.checks;
    if (!isObject(checks) || !Array.isArray(checks.scenarios)) return bad("the feature checks are missing");
    const count = checks.scenarios.length;
    if (count < MIN_FEATURE_CHECKS || count > MAX_FEATURE_CHECKS) return bad(`there are ${count} feature checks, not ${MIN_FEATURE_CHECKS} to ${MAX_FEATURE_CHECKS}`);
    const names = checks.scenarios.map((s) => (isObject(s) ? s.name : undefined));
    if (new Set(names).size !== names.length) return bad("two feature checks have the same name");
    const scenarios: Proposal["scenarios"] = [];
    let title = "";
    for (let from = 0; from < count; from += CHECK_CHUNK) {
      const checked = checkProposal({ feature: checks.feature, scenarios: checks.scenarios.slice(from, from + CHECK_CHUNK) }, library, keyedLibrary);
      if (!checked.ok) return bad(`the feature checks do not fit the scenario form: ${checked.reason}`);
      title = checked.value.feature;
      scenarios.push(...checked.value.scenarios);
    }
    const proposal: Proposal = { feature: title, scenarios };
    return {
      ok: true,
      plan: {
        too_big: false,
        title: value.title.trim(),
        jobs,
        checks: proposal,
        checks_feature: renderFeature(proposal),
        checks_text: renderPlainText(proposal).text,
      },
    };
  } catch {
    return bad("the answer could not be read");
  }
}

/**
 * FR106: checks a re-plan reply, `{ jobs: [...] }`: the new list for the jobs from `fromIndex` (1-based) on. 1 to
 * (6 - (fromIndex - 1)) jobs, each building only on kept jobs or earlier new jobs. Never throws.
 */
export function validateFeatureReplan(value: unknown, fromIndex: number): { ok: true; jobs: FeaturePlanJob[] } | { ok: false; detail: string } {
  try {
    if (!isObject(value)) return bad("the answer was not a JSON object");
    if (!Array.isArray(value.jobs) || value.jobs.length === 0) return bad("the new list has no jobs");
    const room = MAX_FEATURE_JOBS - (fromIndex - 1);
    const n = value.jobs.length;
    if (n > room) return bad(`there are ${n} new jobs, more than the ${room} that fit in a plan of at most ${MAX_FEATURE_JOBS} jobs`);
    const jobs: FeaturePlanJob[] = [];
    for (const [i, j] of value.jobs.entries()) {
      const own = fromIndex + i;
      if (!isObject(j) || !nonEmpty(j.title)) return bad(`job ${own} has no title`);
      if (!nonEmpty(j.request)) return bad(`job ${own} has no request`);
      const raw = j.builds_on ?? [];
      if (!Array.isArray(raw)) return bad(`job ${own} has a "builds_on" that is not a list`);
      for (const b of raw) {
        if (typeof b !== "number" || !Number.isInteger(b)) return bad(`job ${own} builds on something that is not a job number`);
        if (b < 1) return bad(`job ${own} builds on job ${b}, which is not a job number`);
        if (b >= own) return bad(`job ${own} builds on job ${b}, which is not an earlier job`);
      }
      jobs.push({ title: j.title.trim(), request: j.request.trim(), builds_on: [...(raw as number[])] });
    }
    return { ok: true, jobs };
  } catch {
    return bad("the answer could not be read");
  }
}

export const FEATURE_PLAN_INSTRUCTION =
  "You are planning a feature for a software project, from the owner's description and answers, the code map, the step library and the scenario names. " +
  "Split the feature into jobs: each job must be one small, visible change touching one or two files. Aim for 3-4 jobs. " +
  'A feature that needs more than 6 jobs must be answered "too big" with a suggested split into smaller features instead of a list. ' +
  "Each job's request is written in plain words, as an owner would type it into New job. " +
  '"builds_on" names earlier jobs only, by their 1-based number in the list (an empty list for none). ' +
  "Give 2-4 feature checks as Given/When/Then scenarios describing the finished feature, using library phrases where they fit. " +
  'Reply with JSON only: either {"too_big": false, "title": "...", "jobs": [{"title": "...", "request": "...", "builds_on": []}], "checks": {"feature": "...", "scenarios": [...]}} ' +
  'or {"too_big": true, "reason": "...", "suggested_split": ["..."]}.';

/** The user message: the question prompt, then any plans the owner rejected earlier with their notes. */
export async function buildFeaturePlanPrompt(feature: Feature, folder: string, jobsDir: string): Promise<string> {
  const base = await buildFeatureQuestionPrompt(feature, folder, jobsDir);
  const rejections = feature.plan_rejections ?? [];
  if (rejections.length === 0) return base;
  const text = rejections
    .map((r, i) => {
      const p = r.plan;
      const what = p.too_big
        ? `Too big: ${p.reason}\nSuggested split: ${p.suggested_split.join(" | ")}`
        : `${p.title}\n${p.jobs.map((j, k) => `${k + 1}. ${j.title}: ${j.request}`).join("\n")}`;
      return `Rejected plan ${i + 1}:\n${what}\nThe owner's note: ${r.note}`;
    })
    .join("\n\n");
  return `${base}\n\nPlans the owner has already rejected, with their notes:\n${text}`;
}

/** FR106: the instruction of a re-plan: a new list for the jobs not yet approved; the feature checks stay as they are. */
export const FEATURE_REPLAN_INSTRUCTION =
  "You are re-planning part of a feature for a software project. A job of the feature's plan did not finish, so the jobs not yet approved need a NEW list. " +
  "Write a new list of the jobs not yet approved, numbered from the job number given below, each one small and visible, touching one or two files. " +
  "Each job's request is written in plain words, as an owner would type it into New job. " +
  '"builds_on" names kept jobs or earlier jobs of your new list, by their number (an empty list for none). ' +
  "The feature checks stay as they are; do not ask for checks. " +
  'Reply with JSON only: {"jobs": [{"title": "...", "request": "...", "builds_on": []}]}.';

/** FR106: the user message of a re-plan: the normal prompt, the kept jobs, the handoff note, the reason and earlier rejected lists. */
export async function buildFeatureReplanPrompt(feature: Feature, folder: string, jobsDir: string): Promise<string> {
  const base = await buildFeatureQuestionPrompt(feature, folder, jobsDir);
  const replan = feature.replan!;
  const from = replan.from_index;
  const plan = feature.plan && !feature.plan.too_big ? feature.plan : undefined;
  const skipped = feature.skipped_jobs ?? [];
  const kept = (plan?.jobs ?? []).slice(0, from - 1).map((j, i) => `${i + 1}. ${j.title} (${skipped.includes(i + 1) ? "skipped" : "approved"})`);
  const replaced = (plan?.jobs ?? []).slice(from - 1).map((j, i) => `${from + i}. ${j.title}: ${j.request}`);
  const parts = [
    base,
    "Kept jobs (already dealt with):\n" + (kept.length > 0 ? kept.join("\n") : "(none)"),
    `The feature's handoff note:\n${replan.handoff_note}`,
    `Why the feature paused: ${replan.reason}`,
    `The jobs to replace (job ${from} onward, as planned before):\n${replaced.join("\n")}`,
    `Write the new list for the jobs not yet approved, numbered from job ${from}. At most ${MAX_FEATURE_JOBS - (from - 1)} jobs.`,
  ];
  if (replan.rejections.length > 0) {
    const text = replan.rejections
      .map((r, i) => `Rejected list ${i + 1}:\n${r.proposed.map((j, k) => `${from + k}. ${j.title}: ${j.request}`).join("\n")}\nThe owner's note: ${r.note}`)
      .join("\n\n");
    parts.push(`New lists the owner has already rejected, with their notes:\n${text}`);
  }
  return parts.join("\n\n");
}

/**
 * Makes the planning call for a feature in `planning` (up to 3 attempts). A good answer stores the plan and puts the feature in
 * `waiting_for_plan_approval`; three bad answers, or an error, pause it with the reason. A reply that comes after the feature
 * has left `planning` is discarded.
 */
export async function runFeaturePlan(deps: FeatureQuestionDeps, id: string): Promise<void> {
  const { store } = deps;
  const stillPlanning = (): Feature | null => {
    const f = store.get(id);
    return f && f.state === "planning" ? f : null;
  };
  const pause = (reason: string) => {
    const f = stillPlanning();
    if (!f) return;
    // FR106: a failed re-plan returns the feature to paused with the choices it had, and the re-plan is over.
    if (f.replan && f.plan && !f.plan.too_big) {
      store.update(id, { state: "paused", pause_reason: reason, pause_choices: pauseChoices(f.plan, f.replan.from_index), replan: undefined });
      return;
    }
    store.update(id, { state: "paused", pause_reason: reason });
  };
  try {
    const feature = stillPlanning();
    if (!feature) return;
    const folder = deps.projectFolder(feature.project);
    if (folder === null) return pause(`The project "${feature.project}" can no longer be found.`);
    const language = feature.language === "python" ? "python" : "typescript";
    const serverPhrases = readServerStepLibrary(deps.jobsDir, feature.project).map((e) => e.phrase);
    let folderPhrases: string[] = [];
    try {
      folderPhrases = await readStepLibrary(folder, language);
    } catch {
      folderPhrases = [];
    }
    const library = [...new Set([...folderPhrases, ...serverPhrases])];
    let keyedLibrary;
    if (language === "python") {
      let entries: Awaited<ReturnType<typeof readStepLibraryEntries>> = [];
      try {
        entries = await readStepLibraryEntries(folder, language);
      } catch {
        entries = [];
      }
      keyedLibrary = [...entries, ...serverPhrases.map((pattern) => ({ keyword: "any" as const, pattern }))];
    }
    const replan = feature.replan;
    const schema = replan ? featureReplanSchema() : featurePlanSchema(library);
    const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = replan
      ? [
          { role: "system", content: FEATURE_REPLAN_INSTRUCTION },
          { role: "user", content: await buildFeatureReplanPrompt(feature, folder, deps.jobsDir) },
        ]
      : [
          { role: "system", content: FEATURE_PLAN_INSTRUCTION },
          { role: "user", content: await buildFeaturePlanPrompt(feature, folder, deps.jobsDir) },
        ];
    let detail = "";
    for (let attempt = 1; attempt <= MAX_FEATURE_PLAN_ATTEMPTS; attempt++) {
      const content = await deps.chat(messages, schema, attempt, "feature_plan", featureWaitSignal(deps, id, stillPlanning), featureCallLogger(store, id));
      let parsed: unknown;
      try {
        parsed = JSON.parse(content);
      } catch {
        parsed = undefined;
      }
      if (replan) {
        const redone = validateFeatureReplan(parsed, replan.from_index);
        if (redone.ok) {
          const current = stillPlanning();
          if (!current) return; // late reply: the feature has moved on
          store.update(id, { state: "waiting_for_plan_approval", replan: { ...(current.replan ?? replan), proposed: redone.jobs } });
          return;
        }
        detail = redone.detail;
        messages.push(
          { role: "assistant", content },
          { role: "user", content: `That answer did not fit the form: ${detail}. Reply again with JSON only, exactly as described.` },
        );
        continue;
      }
      const reply = validateFeaturePlan(parsed, library, keyedLibrary);
      if (reply.ok) {
        if (!stillPlanning()) return; // late reply: the feature has moved on
        store.update(id, reply.plan.too_big ? { state: "waiting_for_plan_approval", plan: reply.plan } : { state: "waiting_for_plan_approval", plan: reply.plan, title: reply.plan.title });
        return;
      }
      detail = reply.detail;
      messages.push(
        { role: "assistant", content },
        { role: "user", content: `That answer did not fit the form: ${detail}. Reply again with JSON only, exactly as described.` },
      );
    }
    pause(`The feature model's plan did not fit the expected form ${MAX_FEATURE_PLAN_ATTEMPTS} times: ${detail}.`);
  } catch (error) {
    pause(`The feature model could not be asked: ${error instanceof Error ? error.message : String(error)}`);
  }
}
