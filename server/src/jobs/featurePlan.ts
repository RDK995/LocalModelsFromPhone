/**
 * FR103 / FR112: the feature model's planning calls. The plan call returns a job list (title, 1-6 small jobs) or a "too big"
 * answer with a suggested split; the checks call then writes 1-2 feature checks per job. The validators never throw;
 * `runFeaturePlan` asks each call up to 3 times and moves the feature on.
 */

import { buildFeatureQuestionPrompt, featureWaitSignal, withTryAgainNote, type FeatureQuestionDeps } from "./featureQuestions";
import { featureCallLogger, recordTurnedDown, thinkingCatcher, type Feature, type FeaturePlan, type FeaturePlanJob, type FeatureTooBigPlan } from "./featureStore";
import { checkProposal, proposalSchema, readStepLibrary, readStepLibraryEntries, renderFeature, renderPlainText, type Proposal, type Step } from "./scenarios";
import { readServerStepLibrary } from "./stepLibrary";
import { PROVABLE_CHECK_RULE } from "./provableCheckRule";
import { checkBlank, checkMenuBlock, checkMenuProposal, harnessFolderPaths, PY_HARNESS_FOLDERS, TS_HARNESS_FOLDERS, menuFor, menuProposalSchema, movedStepsDetail, offeredPhrases, type MenuCommands, type MenuEntry, type MenuStepMove } from "./checkMenu";
import type { FeatureCheckRun } from "@shared/api";
import { FeatureCallLimitError } from "./featureCallLimit";
import { PYTHON_COMMANDS, TYPESCRIPT_COMMANDS } from "./createProject";

/** FR103: a plan holds at most this many jobs; a bigger feature is answered "too big". */
export const MAX_FEATURE_JOBS = 6;
/** FR112: a job has 1 to this many feature checks. */
const MAX_CHECKS_PER_JOB = 2;
/** FR103: a plan that fails the check is asked again; this many tries in all. */
export const MAX_FEATURE_PLAN_ATTEMPTS = 3;
/** checkProposal accepts at most this many scenarios at a time (FR66); a plan may have more. */
const CHECK_CHUNK = 3;

type Schema = Record<string, unknown>;

/** Sent to Ollama as `format`; loose on purpose, the code check is the real one. FR112: the plan call holds no checks. */
/** `_library` is unused since FR112 (the plan call holds no checks); kept so callers need not change. */
export function featurePlanSchema(_library?: string[]): Schema {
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
      reason: { type: "string" },
      suggested_split: { type: "array", items: { type: "string" } },
    },
    required: ["too_big"],
  };
}

/**
 * FR112: the schema of the checks call: FR66's proposal schema, each scenario also naming its job by number. FR119: room for 2 checks
 * per job asked about (`jobsAsked`; a whole plan's worth when omitted).
 */
export function featureChecksSchema(library: string[], jobsAsked: number = MAX_FEATURE_JOBS): Schema {
  const schema = JSON.parse(JSON.stringify(proposalSchema(library, 2 * jobsAsked))) as Schema;
  const scenarios = (schema.properties as Schema).scenarios as Schema;
  const item = scenarios.items as Schema;
  (item.properties as Schema).job = { type: "integer" };
  item.required = [...((item.required as string[] | undefined) ?? []), "job"];
  return schema;
}

/**
 * FR164 (1): the menu variant of the checks call's schema: FR163's menu proposal schema (menu and non-clashing library phrases only,
 * no `new_step`), each scenario also naming its job by number, and no `not_checked` list (a feature checks answer has none).
 */
export function featureChecksMenuSchema(menu: readonly MenuEntry[], library: string[], jobsAsked: number = MAX_FEATURE_JOBS): Schema {
  const offered = offeredPhrases(menu, library);
  const schema = JSON.parse(JSON.stringify(menuProposalSchema([...offered.menu, ...offered.library], 2 * jobsAsked, 1))) as Schema;
  delete (schema.properties as Schema).not_checked;
  const item = ((schema.properties as Schema).scenarios as Schema).items as Schema;
  (item.properties as Schema).job = { type: "integer" };
  item.required = [...((item.required as string[] | undefined) ?? []), "job"];
  return schema;
}

/** FR164: the check menu a feature's checks calls pick from, with the project's commands the `command` blanks may name. */
export type FeatureMenu = { menu: readonly MenuEntry[]; commands: MenuCommands };

/** FR164 (2): the menu for this feature's checks calls: only with `checkMenu` on and a menu for the feature's language; decided per call. */
export function featureMenuOf(deps: FeatureQuestionDeps, feature: Feature): FeatureMenu | undefined {
  if (deps.checkMenu !== true) return undefined;
  const menu = menuFor(feature.language === "python" ? "python" : "typescript");
  if (menu === undefined) return undefined;
  return { menu, commands: deps.projectCommands?.(feature.project) ?? (feature.language === "python" ? PYTHON_COMMANDS : TYPESCRIPT_COMMANDS) };
}

/** FR164: the schema of a checks call, menu or not. */
const checksSchemaFor = (library: string[], jobsAsked: number, menu?: FeatureMenu): Schema =>
  menu ? featureChecksMenuSchema(menu.menu, library, jobsAsked) : featureChecksSchema(library, jobsAsked);

/** FR164: a checks call's user message, ending with the check menu block when on the menu. */
const withMenuBlock = (text: string, library: string[], menu?: FeatureMenu): string =>
  menu ? `${text}\n\n${checkMenuBlock(menu.menu, offeredPhrases(menu.menu, library).library)}` : text;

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

/** FR112: the plan call's good answer: a title and the job list, no checks yet. */
export type FeatureJobList = { too_big: false; title: string; jobs: FeaturePlanJob[] };
export type FeaturePlanReply = { ok: true; plan: FeatureJobList | FeatureTooBigPlan; /** FR237: the jobs dropped for asking for the harness's own work, only when some were. */ dropped?: DroppedJob[] } | { ok: false; detail: string };

export { PY_HARNESS_FOLDERS, TS_HARNESS_FOLDERS };

/** FR215: a plain reason when a job's request names a path in one of the harness's own folders, else undefined. `firstJob` is the 1-based number of the first job in `jobs`. */
function harnessFolderRefusal(jobs: FeaturePlanJob[], firstJob: number, language?: string): string | undefined {
  const python = language === "python";
  const folders: readonly string[] = python ? PY_HARNESS_FOLDERS : TS_HARNESS_FOLDERS;
  for (const [i, job] of jobs.entries()) {
    const path = harnessFolderPaths(job.request, folders)[0];
    if (path === undefined) continue;
    const bare = path.replace(/^\.\//, "");
    const folder = folders.find((f) => bare.startsWith(`${f}/`))!;
    const place = folder === "features" ? "the harness's own checks folder" : "the harness's own folder";
    const outside = python ? "src/kit/word_count.py" : "src/wordCount.test.ts";
    return `job ${firstJob + i} asks for "${path}", which is in ${place} (${folder}/); put the project's own files and tests outside ${folder}/, such as "${outside}"`;
  }
  return undefined;
}

/** FR216 (1): a job is tests-only when its title starts with a test-writing phrase and every path named in its title and request is a test file. */
const TEST_TITLE = /^(?:(?:add|write|create)\s+(?:(?:the|a|an|unit|some|more)\s+)*test(?:s|\s+file)?\b|tests\s+for\b|test\s+the\b)/i;
const PATH_EXT = /\.(?:tsx?|jsx?|mjs|cjs|py|feature|json|md|css|html?|txt|ya?ml|toml|sh)$/i;
const isTestPath = (p: string): boolean => {
  const parts = p.replace(/^\.\//, "").split("/");
  const base = parts[parts.length - 1]!;
  return /\.(?:test|spec)\./i.test(base) || /^test_.*\.py$/i.test(base) || /_test\.py$/i.test(base) || parts.slice(0, -1).some((d) => d === "test" || d === "tests") || (parts.length > 1 && base === "" && (parts[parts.length - 2] === "test" || parts[parts.length - 2] === "tests"));
};
export function isTestsOnlyJob(job: { title: string; request: string }): boolean {
  if (!TEST_TITLE.test(job.title.trim())) return false;
  for (const raw of `${job.title} ${job.request}`.split(/[\s`"'(),;]+/)) {
    const tok = raw.replace(/[.:!?]+$/, "");
    if (tok === "" || !(tok.includes("/") || PATH_EXT.test(tok))) continue;
    if (!isTestPath(tok)) return false;
  }
  return true;
}

/** FR216 (1): a plain reason when a tests-only job builds on a job that is not tests-only, else undefined. Jobs below `firstJob` (kept jobs of a re-plan) count as not tests-only. */
function testsOnlyRefusal(jobs: FeaturePlanJob[], firstJob: number): string | undefined {
  const only = (n: number): boolean => n >= firstJob && isTestsOnlyJob(jobs[n - firstJob]!);
  for (const [i, job] of jobs.entries()) {
    if (job.builds_on.length === 0 || !isTestsOnlyJob(job)) continue;
    if (job.builds_on.every(only)) continue;
    const m = job.builds_on[0]!;
    return `job ${firstJob + i} only adds tests for job ${m}'s work; every job writes its own tests first, so fold these test cases into job ${m}'s request`;
  }
  return undefined;
}

/** FR237: the words that say a job asks for the harness's own work (feature checks and their step definitions). */
const HARNESS_OWN_WORK = [/\b(?:cucumber|gherkin)\b/i, /\bfeature files?\b/i, /\bstep definitions?\b/i, /\.feature\b/i];

/** FR237 (1): the plain reason a job is dropped when its title or request asks, in words, for the harness's own work, else undefined. The reason starts at the title; the caller puts "job <N> " before it. */
export function harnessOwnWorkReason(job: { title: string; request: string }, language?: string): string | undefined {
  if (!HARNESS_OWN_WORK.some((re) => re.test(job.title) || re.test(job.request))) return undefined;
  const folders: readonly string[] = language === "python" ? PY_HARNESS_FOLDERS : TS_HARNESS_FOLDERS;
  const folder = folders.find((f) => f === "features")!;
  return `("${job.title}") was dropped: the harness writes the feature checks and their step definitions itself, in ${folder}/`;
}

export type DroppedJob = { job: number; title: string; reason: string };

/**
 * FR237 (2): drops the jobs that ask for the harness's own work from `jobs` (the first is job `firstJob`). What built on a dropped
 * job builds on that job's own builds_on instead (through any chain of dropped jobs); the kept new jobs are renumbered from `firstJob`.
 */
function dropHarnessOwnWork(jobs: FeaturePlanJob[], firstJob: number, language?: string): { kept: FeaturePlanJob[]; dropped: DroppedJob[] } {
  const dropped: DroppedJob[] = [];
  const newNumber = new Map<number, number>();
  const replaced = new Map<number, number[]>();
  const kept: FeaturePlanJob[] = [];
  for (const [i, job] of jobs.entries()) {
    const own = firstJob + i;
    const resolved = new Set<number>();
    let repointed = false;
    for (const b of job.builds_on) {
      if (b < firstJob) resolved.add(b);
      else if (replaced.has(b)) {
        repointed = true;
        for (const r of replaced.get(b)!) resolved.add(r);
      } else if (newNumber.has(b)) resolved.add(newNumber.get(b)!);
    }
    // The order a job wrote its builds_on in is kept unless one entry was re-pointed, which makes the list ascending.
    const deps = repointed ? [...resolved].sort((a, b) => a - b) : [...resolved];
    const why = harnessOwnWorkReason(job, language);
    if (why !== undefined) {
      replaced.set(own, deps);
      dropped.push({ job: own, title: job.title, reason: `job ${own} ${why}` });
    } else {
      newNumber.set(own, firstJob + kept.length);
      kept.push({ ...job, builds_on: deps });
    }
  }
  // FR237 (2): with nothing dropped, the jobs come back exactly as written (duplicate builds_on entries included).
  if (dropped.length === 0) return { kept: jobs, dropped };
  return { kept, dropped };
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const nonEmpty = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
const bad = (detail: string): { ok: false; detail: string } => ({ ok: false, detail });

/** Checks the plan call's answer (a stray `checks` key is ignored). Never throws; a refusal carries the problem in plain words. */
/** `_library` is unused since FR112 (checks are validated by validateFeatureChecks); kept so callers need not change. */
export function validateFeaturePlan(value: unknown, _library?: string[], language?: string): FeaturePlanReply {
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
    const jobs: FeaturePlanJob[] = [];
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
    const folderReason = harnessFolderRefusal(jobs, 1, language);
    if (folderReason !== undefined) return bad(folderReason);
    const { kept, dropped } = dropHarnessOwnWork(jobs, 1, language);
    if (kept.length === 0) return bad(dropped.map((d) => d.reason).join("; "));
    const testsReason = testsOnlyRefusal(kept, 1);
    if (testsReason !== undefined) return bad(testsReason);
    return { ok: true, plan: { too_big: false, title: value.title.trim(), jobs: kept }, ...(dropped.length > 0 ? { dropped } : {}) };
  } catch {
    return bad("the answer could not be read");
  }
}

/** True when job `later` builds on job `n` directly or through a chain of builds_on (cycle-safe). */
function buildsOnThrough(jobs: FeaturePlanJob[], later: number, n: number): boolean {
  const seen = new Set<number>();
  const walk = (m: number): boolean => {
    if (seen.has(m)) return false;
    seen.add(m);
    return (jobs[m - 1]?.builds_on ?? []).some((k) => k === n || walk(k));
  };
  return walk(later);
}

/**
 * FR254 (1): a Then step `the file {string} does not contain {string}` or `the file {string} does not exist` of job `jobNo` is
 * refused when a later job that builds on it (directly or through a chain) names the same path in its title or request: an
 * earlier job's check cannot forbid what a later job adds. Returns the reason, naming the lowest such later job, or undefined.
 */
export function laterJobClash(jobNo: number, scenario: { name: string; then: Step[] }, jobs: FeaturePlanJob[]): string | undefined {
  for (const step of scenario.then) {
    if (!("phrase" in step)) continue;
    const contain = step.phrase === "the file {string} does not contain {string}";
    if (!contain && step.phrase !== "the file {string} does not exist") continue;
    const path = step.args[0];
    if (typeof path !== "string" || path === "") continue;
    for (let m = jobNo + 1; m <= jobs.length; m++) {
      const j = jobs[m - 1];
      if (!`${j.title}\n${j.request}`.includes(path) || !buildsOnThrough(jobs, m, jobNo)) continue;
      const says = contain ? `${path} does not contain "${step.args[1]}"` : `${path} does not exist`;
      return `check "${scenario.name}" of job ${jobNo} says ${says}, but job ${m} builds on job ${jobNo} and changes ${path}; an earlier job's check cannot forbid what a later job adds`;
    }
  }
  return undefined;
}

export type FeatureChecksReply =
  | { ok: true; proposal: Proposal; check_jobs: number[]; checks_feature: string; checks_text: string; /** FR172 (4): menu steps moved to their own group, only when some moved. */ moved?: MenuStepMove[] }
  | { ok: false; detail: string };

/**
 * FR112: checks the checks call's answer against the job list: every scenario names one job by number, each job has 1 or 2
 * checks, names are unique, and the scenarios fit FR66's form. Never throws; a refusal carries the problem in plain words.
 */
export function validateFeatureChecks(
  value: unknown,
  jobs: FeaturePlanJob[],
  library: string[],
  keyedLibrary?: Parameters<typeof checkProposal>[2],
  /** FR112 re-plan: `jobs` is the whole list; only jobs `firstJob` on are new and need checks; no name may repeat one in `keptNames`. */
  replan?: { firstJob: number; keptNames: string[] },
  /** FR116 fix-up: `jobs` is the whole list; only the jobs in `onlyJobs` are asked for; no name may repeat one in `keptNames`. */
  fixup?: { onlyJobs: number[]; keptNames: string[] },
  /** FR164: the check menu; each chunk is then checked with checkMenuProposal instead of checkProposal. */
  menu?: FeatureMenu,
): FeatureChecksReply {
  try {
    if (!isObject(value) || !Array.isArray(value.scenarios)) return bad("the feature checks are missing");
    const n = jobs.length;
    const first = replan?.firstJob ?? 1;
    const list = value.scenarios as unknown[];
    const check_jobs: number[] = [];
    const perJob = new Array<number>(n + 1).fill(0);
    for (const s of list) {
      const name = isObject(s) && typeof s.name === "string" ? s.name : "";
      const jobNo = isObject(s) ? s.job : undefined;
      if (typeof jobNo !== "number" || !Number.isInteger(jobNo)) return bad(`check "${name}" names no job`);
      if (replan) {
        if (jobNo < first || jobNo > n) return bad(`check "${name}" names job ${jobNo}, which is not a new job (${first} to ${n})`);
      } else if (fixup) {
        if (!fixup.onlyJobs.includes(jobNo)) return bad(`check "${name}" names job ${jobNo}, which is not one of the jobs asked for (${fixup.onlyJobs.join(", ")})`);
      } else if (jobNo < 1 || jobNo > n) return bad(`check "${name}" names job ${jobNo}, which is not a job in the plan (1 to ${n})`);
      perJob[jobNo]++;
      check_jobs.push(jobNo);
    }
    for (const j of fixup ? fixup.onlyJobs : Array.from({ length: n - first + 1 }, (_, i) => first + i)) {
      if (perJob[j] === 0) return bad(`job ${j} has no feature check`);
      if (perJob[j] > MAX_CHECKS_PER_JOB) return bad(`job ${j} has ${perJob[j]} feature checks, more than ${MAX_CHECKS_PER_JOB}`);
    }
    const names = [...(replan?.keptNames ?? fixup?.keptNames ?? []), ...list.map((s) => (isObject(s) ? s.name : undefined))];
    if (new Set(names).size !== names.length) return bad("two feature checks have the same name");
    const stripped = list.map((s) => {
      const { job: _job, ...rest } = s as Record<string, unknown>;
      return rest;
    });
    const scenarios: Proposal["scenarios"] = [];
    let title = "";
    const moved: MenuStepMove[] = [];
    for (let from = 0; from < stripped.length; from += CHECK_CHUNK) {
      const chunk = { feature: value.feature, scenarios: stripped.slice(from, from + CHECK_CHUNK) };
      const checked = menu
        ? checkMenuProposal(chunk, { menu: menu.menu, library, commands: menu.commands, maxScenarios: CHECK_CHUNK, minScenarios: 1, keyedLibrary })
        : checkProposal(chunk, library, keyedLibrary);
      if (!checked.ok) return bad(`the feature checks do not fit the scenario form: ${checked.reason}`);
      title = checked.value.feature;
      scenarios.push(...checked.value.scenarios);
      moved.push(...((checked as { moved?: MenuStepMove[] }).moved ?? []));
    }
    for (const [i, sc] of scenarios.entries()) {
      const clash = laterJobClash(check_jobs[i], sc, jobs);
      if (clash !== undefined) return bad(clash);
    }
    const proposal: Proposal = { feature: title, scenarios };
    return { ok: true, proposal, check_jobs, checks_feature: renderFeature(proposal), checks_text: renderPlainText(proposal).text, ...(moved.length > 0 ? { moved } : {}) };
  } catch {
    return bad("the answer could not be read");
  }
}

/**
 * FR116: from a checks answer that failed, keeps the valid checks of every job that had 1-2 of them. "In the right overall form" is
 * an object with a `scenarios` list; otherwise nothing is kept and every job is missing. A job's checks are kept only when it has 1
 * or 2, each with a name no other scenario in the answer has, and together they fit FR66's form. Checks naming no job of the plan are
 * ignored. `kept` is in job order; `missing` ascends. Never throws.
 */
export function keepValidChecks(
  answer: unknown,
  jobs: FeaturePlanJob[],
  library: string[],
  keyedLibrary?: Parameters<typeof checkProposal>[2],
  /** FR164: the check menu; a job's checks are then checked with checkMenuProposal. */
  menu?: FeatureMenu,
): { inForm: boolean; kept: Array<Required<KeptCheck>>; missing: number[] } {
  const all = jobs.map((_, i) => i + 1);
  try {
    if (!isObject(answer) || !Array.isArray(answer.scenarios)) return { inForm: false, kept: [], missing: all };
    const list = answer.scenarios as unknown[];
    const nameCount = new Map<unknown, number>();
    for (const s of list) {
      const name = isObject(s) ? s.name : undefined;
      nameCount.set(name, (nameCount.get(name) ?? 0) + 1);
    }
    const feature = nonEmpty(answer.feature) ? answer.feature : "Feature checks";
    const kept: Array<Required<KeptCheck>> = [];
    const missing: number[] = [];
    for (const j of all) {
      const own = list.filter((s) => isObject(s) && s.job === j);
      const unique = own.every((s) => isObject(s) && nonEmpty(s.name) && nameCount.get(s.name) === 1);
      const stripped = own.map((s) => {
        const { job: _job, ...rest } = s as Record<string, unknown>;
        return rest;
      });
      const chunk = { feature, scenarios: stripped };
      const form = menu
        ? () => checkMenuProposal(chunk, { menu: menu.menu, library, commands: menu.commands, maxScenarios: CHECK_CHUNK, minScenarios: 1, keyedLibrary })
        : () => checkProposal(chunk, library, keyedLibrary);
      const checked = own.length >= 1 && own.length <= MAX_CHECKS_PER_JOB && unique ? form() : undefined;
      if (checked?.ok && !checked.value.scenarios.some((sc) => laterJobClash(j, sc, jobs) !== undefined)) kept.push(...checked.value.scenarios.map((scenario) => ({ scenario, job: j })));
      else missing.push(j);
    }
    return { inForm: true, kept, missing };
  } catch {
    return { inForm: false, kept: [], missing: all };
  }
}

/**
 * FR106: checks a re-plan reply, `{ jobs: [...] }`: the new list for the jobs from `fromIndex` (1-based) on. 1 to
 * (6 - (fromIndex - 1)) jobs, each building only on kept jobs or earlier new jobs. Never throws.
 */
export function validateFeatureReplan(value: unknown, fromIndex: number, language?: string): { ok: true; jobs: FeaturePlanJob[]; dropped?: DroppedJob[] } | { ok: false; detail: string } {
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
    const folderReason = harnessFolderRefusal(jobs, fromIndex, language);
    if (folderReason !== undefined) return bad(folderReason);
    const { kept, dropped } = dropHarnessOwnWork(jobs, fromIndex, language);
    if (kept.length === 0) return bad(dropped.map((d) => d.reason).join("; "));
    const testsReason = testsOnlyRefusal(kept, fromIndex);
    if (testsReason !== undefined) return bad(testsReason);
    return { ok: true, jobs: kept, ...(dropped.length > 0 ? { dropped } : {}) };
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
  'Reply with JSON only: either {"too_big": false, "title": "...", "jobs": [{"title": "...", "request": "...", "builds_on": []}]} ' +
  'or {"too_big": true, "reason": "...", "suggested_split": ["..."]}.';

/** FR112: the system message of the checks call. */
export const FEATURE_CHECKS_INSTRUCTION =
  "You are writing the feature checks for a feature of a software project, from the job list below. " +
  "For EACH job write 1-2 feature checks as Given/When/Then scenarios (the scenario form), each naming in \"job\" the one job, by its 1-based number, whose visible result it checks. " +
  "Check only what the jobs build. You may use new step phrases (\"new_step\") where no library phrase fits, but you must not use a library phrase that checks something else. " +
  PROVABLE_CHECK_RULE + " " +
  'Reply with JSON only, in the shape {"feature": "...", "scenarios": [{"name": "...", "job": 1, "label": "new", "given": [...], "when": [...], "then": [...]}]}.';

/** FR112: the system message of the checks call of a re-plan: checks for the new jobs only. */
export const FEATURE_REPLAN_CHECKS_INSTRUCTION =
  "You are writing the feature checks for the NEW jobs of a re-planned feature of a software project, from the job list below. " +
  "The first jobs of the list are kept, and their checks are kept unchanged: do not rewrite them and do not write checks for kept jobs. " +
  "For EACH new job write 1-2 feature checks as Given/When/Then scenarios (the scenario form), each naming in \"job\" the one job, by its 1-based number in the whole list, whose visible result it checks. " +
  "Check only what the new jobs build, and give each check a name no kept check has. You may use new step phrases (\"new_step\") where no library phrase fits, but you must not use a library phrase that checks something else. " +
  PROVABLE_CHECK_RULE + " " +
  'Reply with JSON only, in the shape {"feature": "...", "scenarios": [{"name": "...", "job": 2, "label": "new", "given": [...], "when": [...], "then": [...]}]}.';

/** FR164 (6): the sentence of the menu variants of the three checks instructions, in place of the one allowing new step phrases. */
const NEW_STEPS_SENTENCE = 'You may use new step phrases ("new_step") where no library phrase fits, but you must not use a library phrase that checks something else.';
const MENU_STEPS_SENTENCE =
  "Every step must be one of the check menu steps (or the project's library steps) listed in the request, given as " +
  '{"phrase": the phrase exactly as listed, "args": one value for each {string}, in order}; there are no new steps: do not use new_step, ' +
  "do not invent a phrase, and do not write an Examples table. Fill every value with concrete values from the owner's description and answers.";
const menuVariant = (instruction: string): string => {
  if (!instruction.includes(NEW_STEPS_SENTENCE)) throw new Error("the checks instruction has no new-step sentence");
  return instruction.replace(NEW_STEPS_SENTENCE, MENU_STEPS_SENTENCE);
};

/** FR112: the user message of the checks call: the question prompt, the job list and any rejected plans' notes. */
export async function buildFeatureChecksPrompt(feature: Feature, folder: string, jobsDir: string, jobs: FeaturePlanJob[]): Promise<string> {
  const base = await buildFeatureQuestionPrompt(feature, folder, jobsDir);
  const parts = [base, `The job list:\n${jobListText(jobs)}`];
  // FR119: the rejected plans' own jobs are planning material; only the owner's words about them go to the checks writer.
  const notes = (feature.plan_rejections ?? []).map((r) => `- ${r.note}`);
  if (notes.length > 0) parts.push(`The owner's notes on plans they rejected:\n${notes.join("\n")}`);
  return parts.join("\n\n");
}

const jobListText = (jobs: FeaturePlanJob[]): string =>
  jobs.map((j, i) => `${i + 1}. ${j.title}: ${j.request} (builds on: ${j.builds_on.length > 0 ? j.builds_on.join(", ") : "none"})`).join("\n");

/** A feature check kept by a re-plan, with the number of its job (absent on a plan made before FR112, whose checks name no job). */
export interface KeptCheck {
  scenario: Proposal["scenarios"][number];
  job?: number;
}

/**
 * FR112: the user message of a re-plan's checks call: the question prompt, the WHOLE job list (kept + new), the kept checks (not to
 * be rewritten), the instruction to write checks only for the new jobs, then the earlier rejected new lists with their notes.
 */
export async function buildFeatureReplanChecksPrompt(feature: Feature, folder: string, jobsDir: string, jobs: FeaturePlanJob[], kept: KeptCheck[]): Promise<string> {
  const base = await buildFeatureQuestionPrompt(feature, folder, jobsDir);
  const replan = feature.replan!;
  const from = replan.from_index;
  const keptText = kept
    .map(({ scenario, job }) => `${job === undefined ? "Kept check" : `Check of job ${job}`}:\n${renderPlainText({ feature: feature.title, scenarios: [scenario] }).text}`)
    .join("\n\n");
  const parts = [
    base,
    `The job list:\n${jobListText(jobs)}`,
    "These feature checks are kept unchanged and must not be rewritten; give your checks other names:\n" + (keptText === "" ? "(none)" : keptText),
    `Write the feature checks ONLY for jobs ${from} to ${jobs.length}, the new jobs; each of them needs 1-2 checks, each naming its job number.`,
  ];
  // FR119: only the owner's notes on the rejected new lists, not the lists' jobs.
  if (replan.rejections.length > 0) parts.push(`The owner's notes on new lists they rejected:\n${replan.rejections.map((r) => `- ${r.note}`).join("\n")}`);
  return parts.join("\n\n");
}

/** FR116: the system message of the checks fix-up call: checks for the jobs that still lack them. */
export const FEATURE_CHECKS_FIXUP_INSTRUCTION =
  "You are finishing the feature checks for a feature of a software project, from the job list below. " +
  "Some jobs already have their feature checks; those are shown below and must not be repeated, renamed or rewritten. " +
  "Write 1-2 feature checks as Given/When/Then scenarios (the scenario form) ONLY for the jobs listed as needing them, each naming in \"job\" the one job, by its 1-based number in the whole list, whose visible result it checks. " +
  "Check only what those jobs build, and give each check a name no shown check has. You may use new step phrases (\"new_step\") where no library phrase fits, but you must not use a library phrase that checks something else. " +
  PROVABLE_CHECK_RULE + " " +
  'Reply with JSON only, in the shape {"feature": "...", "scenarios": [{"name": "...", "job": 3, "label": "new", "given": [...], "when": [...], "then": [...]}]}.';

export const FEATURE_CHECKS_MENU_INSTRUCTION = menuVariant(FEATURE_CHECKS_INSTRUCTION);
export const FEATURE_REPLAN_CHECKS_MENU_INSTRUCTION = menuVariant(FEATURE_REPLAN_CHECKS_INSTRUCTION);
export const FEATURE_CHECKS_FIXUP_MENU_INSTRUCTION = menuVariant(FEATURE_CHECKS_FIXUP_INSTRUCTION);

/** "job 3", "jobs 1 and 2", "jobs 1, 2 and 3". */
const jobsPhrase = (numbers: number[]): string =>
  numbers.length === 1 ? `job ${numbers[0]}` : `jobs ${numbers.slice(0, -1).join(", ")} and ${numbers[numbers.length - 1]}`;

/**
 * FR116: the user message of the checks fix-up call: the question prompt, the WHOLE job list, the kept checks (not to be repeated),
 * and the job numbers that need checks.
 */
export async function buildFeatureChecksFixUpPrompt(feature: Feature, folder: string, jobsDir: string, jobs: FeaturePlanJob[], kept: KeptCheck[], missing: number[]): Promise<string> {
  const base = await buildFeatureQuestionPrompt(feature, folder, jobsDir);
  const keptText = kept
    .map(({ scenario, job }) => `Check of job ${job}:\n${renderPlainText({ feature: feature.title, scenarios: [scenario] }).text}`)
    .join("\n\n");
  return [
    base,
    `The job list:\n${jobListText(jobs)}`,
    "These feature checks are kept unchanged and must not be repeated or renamed; give your checks other names:\n" + (keptText === "" ? "(none)" : keptText),
    `Write feature checks only for ${jobsPhrase(missing)}.`,
  ].join("\n\n");
}

/** The earlier rejected plans with the owner's notes, or "" when there are none. */
function rejectedPlansText(feature: Feature): string {
  return (feature.plan_rejections ?? [])
    .map((r, i) => {
      const p = r.plan;
      const what = p.too_big
        ? `Too big: ${p.reason}\nSuggested split: ${p.suggested_split.join(" | ")}`
        : `${p.title}\n${p.jobs.map((j, k) => `${k + 1}. ${j.title}: ${j.request}`).join("\n")}`;
      return `Rejected plan ${i + 1}:\n${what}\nThe owner's note: ${r.note}`;
    })
    .join("\n\n");
}

/** The user message: the question prompt, then any plans the owner rejected earlier with their notes. */
export async function buildFeaturePlanPrompt(feature: Feature, folder: string, jobsDir: string): Promise<string> {
  const base = await buildFeatureQuestionPrompt(feature, folder, jobsDir);
  const text = rejectedPlansText(feature);
  if (text === "") return base;
  return `${base}\n\nPlans the owner has already rejected, with their notes:\n${text}`;
}

/** FR106: the instruction of a re-plan: a new list for the jobs not yet approved; the feature checks stay as they are. */
export const FEATURE_REPLAN_INSTRUCTION =
  "You are re-planning part of a feature for a software project. A job of the feature's plan did not finish, so the jobs not yet approved need a NEW list. " +
  "Write a new list of the jobs not yet approved, numbered from the job number given below, each one small and visible, touching one or two files. " +
  "Each job's request is written in plain words, as an owner would type it into New job. " +
  '"builds_on" names kept jobs or earlier jobs of your new list, by their number (an empty list for none). ' +
  "The feature checks of the kept jobs stay as they are; the checks for your new jobs are written separately afterwards, so do not include checks in this answer. " +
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

/** The feature while it is still in `planning`, and the pause for it (nothing happens once it has moved on). */
function planningHelpers(deps: FeatureQuestionDeps, id: string) {
  const { store } = deps;
  const stillPlanning = (): Feature | null => {
    const f = store.get(id);
    return f && f.state === "planning" ? f : null;
  };
  const pause = (reason: string, extra?: Partial<Feature>) => {
    const f = stillPlanning();
    if (!f) return;
    // FR106 / FR116: a failed re-plan returns the feature to paused at the re-plan step (try again or stop), and this re-plan is over.
    if (f.replan && f.plan && !f.plan.too_big) {
      store.update(id, { state: "paused", pause_reason: reason, pause_step: "re_plan", pause_choices: ["try_again", "stop"], pause_suggested: "try_again", replan: undefined });
      return;
    }
    store.update(id, { state: "paused", pause_reason: reason, pause_step: "plan", pause_choices: ["try_again", "stop"], pause_suggested: "try_again", ...extra });
  };
  return { stillPlanning, pause };
}

/** The step library phrases the feature's checks may use: the project folder's and the server's, with the keyed form for Python. */
export async function loadChecksLibrary(deps: FeatureQuestionDeps, feature: Feature, folder: string): Promise<{ library: string[]; keyedLibrary: Parameters<typeof checkProposal>[2] }> {
  const language = feature.language === "python" ? "python" : "typescript";
  const serverPhrases = readServerStepLibrary(deps.jobsDir, feature.project).map((e) => e.phrase);
  let folderPhrases: string[] = [];
  try {
    folderPhrases = await readStepLibrary(folder, language);
  } catch {
    folderPhrases = [];
  }
  const library = [...new Set([...folderPhrases, ...serverPhrases])];
  let keyedLibrary: Parameters<typeof checkProposal>[2];
  if (language === "python") {
    let entries: Awaited<ReturnType<typeof readStepLibraryEntries>> = [];
    try {
      entries = await readStepLibraryEntries(folder, language);
    } catch {
      entries = [];
    }
    keyedLibrary = [...entries, ...serverPhrases.map((pattern) => ({ keyword: "any" as const, pattern }))];
  }
  return { library, keyedLibrary };
}

/** FR116: the plan made of the kept checks and any fix-up checks, in job order (stable), rendered like a checks answer's. */
export function planFromChecks(title: string, jobs: FeaturePlanJob[], checksTitle: string, parts: Array<{ scenario: Proposal["scenarios"][number]; job: number }>): FeaturePlan {
  const ordered = parts.map((p, i) => ({ ...p, i })).sort((a, b) => a.job - b.job || a.i - b.i);
  const proposal: Proposal = { feature: checksTitle, scenarios: ordered.map((p) => p.scenario) };
  return { too_big: false, title, jobs, checks: proposal, checks_feature: renderFeature(proposal), checks_text: renderPlainText(proposal).text, check_jobs: ordered.map((p) => p.job) };
}

/**
 * M63o / FR116 *Already paused*: the fix-up record of a feature paused on the checks form before FR116 (it has none): built from the
 * LAST checks answer on record that has a job list, as runFeaturePlan builds it. Null when there is no such answer or the project is gone.
 */
export async function legacyChecksFixUp(deps: FeatureQuestionDeps, feature: Feature): Promise<NonNullable<Feature["checks_fixup"]> | null> {
  const entry = [...(feature.checks_proposals ?? [])].reverse().find((p) => Array.isArray(p.jobs) && p.jobs.length > 0);
  const folder = deps.projectFolder(feature.project);
  if (!entry || folder === null) return null;
  const { library, keyedLibrary } = await loadChecksLibrary(deps, feature, folder);
  const { kept, missing } = keepValidChecks(entry.answer, entry.jobs, library, keyedLibrary, featureMenuOf(deps, feature));
  const feature_title = isObject(entry.answer) && nonEmpty(entry.answer.feature) ? entry.answer.feature : undefined;
  return { title: feature.title, jobs: entry.jobs, kept, missing, ...(feature_title ? { feature_title } : {}) };
}

/** FR220 (2): why a planned check that already passes on the project's current commit is turned down (several: joined with "; "). */
const alreadyPassesReason = (names: string[]): string =>
  names.map((n) => `the check "${n}" already passes before any work, so it cannot show a job's work was done`).join("; ");

/**
 * FR220 (2): runs the first plan's planned checks once on the project's current commit (needs `deps.runBaseChecks`); `passing` names
 * the checks that pass there. Without the dep, or when the run cannot be made (the dep throws), nothing is turned down and no run is kept.
 */
async function baseGate(deps: FeatureQuestionDeps, feature: Feature, plan: FeaturePlan): Promise<{ run?: FeatureCheckRun; passing: string[] }> {
  if (!deps.runBaseChecks) return { passing: [] };
  try {
    const run = await deps.runBaseChecks(feature, plan);
    return { run, passing: run.results.filter((r) => r.result === "pass").map((r) => r.name) };
  } catch {
    return { passing: [] };
  }
}

/** FR237 (3): the start of checkBlank's refusal for a value in the harness's own folders, the same in TypeScript and Python. */
const HARNESS_FOLDER_REFUSAL = "is in a folder checks may not look at";

/** FR237 (3): true when a scenario has a menu step one of whose args checkBlank refuses for the harness's own folders. Only menu step args count. */
const harnessFolderRefused = (scenario: unknown, menu: FeatureMenu): boolean => {
  if (!isObject(scenario)) return false;
  return (["given", "when", "then"] as const).some((group) => {
    const steps = scenario[group];
    return Array.isArray(steps) && steps.some((st: unknown) => {
      if (!isObject(st) || typeof st.phrase !== "string" || !Array.isArray(st.args)) return false;
      const args: unknown[] = st.args;
      const entry = menu.menu.find((e) => e.phrase === st.phrase);
      return entry !== undefined && entry.blanks.some((blank, i) => {
        const arg = args[i];
        return typeof arg === "string" && checkBlank(blank, arg, menu.commands)?.startsWith(HARNESS_FOLDER_REFUSAL) === true;
      });
    });
  });
};

/** FR237 (3): a job whose answer has at least one check and where every check looks only in the harness's own folders. */
const jobLooksOnlyAtHarness = (scenarios: unknown[], job: number, menu: FeatureMenu): boolean => {
  const own = scenarios.filter((s) => isObject(s) && s.job === job);
  return own.length > 0 && own.every((s) => harnessFolderRefused(s, menu));
};

/** FR237 (3): the harness's own checks folder for the language, with a trailing slash ("features/"). */
const harnessChecksFolder = (python: boolean): string => `${(python ? PY_HARNESS_FOLDERS : TS_HARNESS_FOLDERS).find((d) => d === "features") ?? "features"}/`;

/** FR116: what a failed fix-up's pause adds: the step, the choices the owner has and the one suggested. */
const FIXUP_PAUSE = { pause_step: "checks_fixup", pause_choices: ["try_again", "carry_on", "stop"], pause_suggested: "try_again" } as const satisfies Partial<Feature>;

/**
 * FR116: runs the checks fix-up for a feature in `planning` that has `checks_fixup`: up to 3 calls asking for the missing jobs'
 * checks only. A good answer merged with the kept checks stores the plan and moves to `waiting_for_plan_approval`; three bad
 * answers, or an error, pause the feature (keeping `checks_fixup`). A reply that comes after the feature left `planning` is discarded.
 * FR128: `note` (try again with a note) is given to every attempt.
 */
export async function runFeatureChecksFixUp(deps: FeatureQuestionDeps, id: string, note?: string): Promise<void> {
  const { store } = deps;
  const { stillPlanning, pause } = planningHelpers(deps, id);
  try {
    const feature = stillPlanning();
    const fix = feature?.checks_fixup;
    if (!feature || !fix) return;
    const folder = deps.projectFolder(feature.project);
    if (folder === null) return pause(`The project "${feature.project}" can no longer be found.`);
    const { library, keyedLibrary } = await loadChecksLibrary(deps, feature, folder);
    const menu = featureMenuOf(deps, feature);
    let detail = "";
    let limitHit: string | null = null; // FR248: the plain reason when the last attempt hit the time limit or the length cap
    for (let attempt = 1; attempt <= MAX_FEATURE_PLAN_ATTEMPTS; attempt++) {
      // FR119: each attempt asks only for the jobs still missing; a retry is a new conversation with one line on the last answer.
      const current = stillPlanning()?.checks_fixup;
      if (!current) return;
      const asked = current.missing;
      const keptNames = current.kept.map((k) => k.scenario.name);
      const prompt = await buildFeatureChecksFixUpPrompt(feature, folder, deps.jobsDir, current.jobs, current.kept, asked);
      const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
        { role: "system", content: menu ? FEATURE_CHECKS_FIXUP_MENU_INSTRUCTION : FEATURE_CHECKS_FIXUP_INSTRUCTION },
        { role: "user", content: withMenuBlock(withTryAgainNote(attempt === 1 ? prompt : `${prompt}\n\nThe last answer was turned down: ${detail}.`, note), library, menu) },
      ];
      const schema = checksSchemaFor(library, asked.length, menu);
      const thought = thinkingCatcher();
      let content: string;
      try {
        content = await deps.chat(messages, schema, attempt, "feature_checks", featureWaitSignal(deps, id, stillPlanning), featureCallLogger(store, id), id, thought.onThinking);
      } catch (error) {
        if (!(error instanceof FeatureCallLimitError)) throw error;
        // FR248: a call that hit the time limit or the length cap is one turned-down attempt; the next attempt asks again.
        detail = limitHit = error.message;
        recordTurnedDown(store, id, { step: "fixup", attempt, answer: "", thinking: thought.text(), reason: detail });
        continue;
      }
      limitHit = null;
      let parsed: unknown;
      try {
        parsed = JSON.parse(content);
      } catch {
        parsed = undefined;
      }
      const reply = validateFeatureChecks(parsed, current.jobs, library, keyedLibrary, undefined, { onlyJobs: asked, keptNames }, menu);
      const fresh = stillPlanning();
      if (!fresh) return; // late reply: the feature has moved on
      const entry = {
        at: new Date().toISOString(),
        attempt,
        jobs: current.jobs,
        answer: parsed === undefined ? content : parsed,
        accepted: reply.ok,
        ...(reply.ok ? {} : { detail: reply.detail }),
        fixup: true,
        fixup_jobs: asked,
        ...(reply.ok && reply.moved ? { moved_steps: movedStepsDetail(reply.moved) } : {}),
      };
      const checks_proposals = [...(fresh.checks_proposals ?? []), entry];
      if (reply.ok) {
        const added = reply.proposal.scenarios.map((scenario, i) => ({ scenario, job: reply.check_jobs[i] }));
        const all = [...current.kept, ...added];
        const plan = planFromChecks(current.title, current.jobs, current.feature_title ?? reply.proposal.feature, all);
        const gate = await baseGate(deps, fresh, plan);
        const now = stillPlanning();
        if (!now) return; // late result: the feature has moved on
        if (gate.passing.length === 0) {
          store.update(id, { state: "waiting_for_plan_approval", plan, title: plan.title, checks_proposals, checks_fixup: undefined, ...(gate.run ? { base_check_run: gate.run } : {}) });
          return;
        }
        // FR220 (2): a check that already passes turns the answer down; the jobs left without a check are asked again.
        detail = alreadyPassesReason(gate.passing);
        const keptNow = all.filter((c) => !gate.passing.includes(c.scenario.name));
        const missingNow = current.jobs.map((_, i) => i + 1).filter((j) => !keptNow.some((c) => c.job === j));
        const turned = checks_proposals.map((p, i) => (i === checks_proposals.length - 1 ? { ...p, accepted: false, detail } : p));
        const job_listNow = now.job_list ? { ...now.job_list, checks: [...keptNow].sort((x, y) => x.job - y.job) } : now.job_list;
        recordTurnedDown(store, id, { step: "fixup", attempt, answer: content, thinking: thought.text(), reason: detail });
        if (missingNow.length === 0) {
          const reduced = planFromChecks(current.title, current.jobs, current.feature_title ?? reply.proposal.feature, keptNow);
          const again = await baseGate(deps, now, reduced);
          if (!stillPlanning()) return;
          store.update(id, { state: "waiting_for_plan_approval", plan: reduced, title: reduced.title, checks_proposals: turned, checks_fixup: undefined, job_list: job_listNow, ...(again.run ? { base_check_run: again.run } : {}) });
          return;
        }
        store.update(id, { checks_proposals: turned, checks_fixup: { ...current, kept: keptNow, missing: missingNow }, job_list: job_listNow });
        continue;
      }
      // FR119: each job asked that got 1-2 valid checks keeps them at once, in the fix-up record and the saved job list.
      const added = keepValidChecks(parsed, current.jobs, library, keyedLibrary, menu)
        .kept.filter((k) => asked.includes(k.job) && !keptNames.includes(k.scenario.name))
        .map(({ scenario, job }) => ({ scenario, job }));
      const kept = [...current.kept, ...added];
      const missing = asked.filter((j) => !added.some((c) => c.job === j));
      const job_list = fresh.job_list && added.length > 0
        ? { ...fresh.job_list, checks: [...(fresh.job_list.checks ?? []), ...added.filter((c) => !(fresh.job_list!.checks ?? []).some((s) => s.job === c.job))].sort((x, y) => x.job - y.job) }
        : fresh.job_list;
      detail = reply.detail;
      recordTurnedDown(store, id, { step: "fixup", attempt, answer: content, thinking: thought.text(), reason: detail });
      if (missing.length === 0) {
        const plan = planFromChecks(current.title, current.jobs, current.feature_title ?? "Feature checks", kept);
        const gate = await baseGate(deps, fresh, plan);
        const now = stillPlanning();
        if (!now) return; // late result: the feature has moved on
        if (gate.passing.length === 0) {
          store.update(id, { state: "waiting_for_plan_approval", plan, title: plan.title, checks_proposals, checks_fixup: undefined, job_list, ...(gate.run ? { base_check_run: gate.run } : {}) });
          return;
        }
        // FR220 (2): the passing checks are dropped; the jobs left without a check are asked again.
        detail = alreadyPassesReason(gate.passing);
        const keptNow = kept.filter((c) => !gate.passing.includes(c.scenario.name));
        const missingNow = current.jobs.map((_, i) => i + 1).filter((j) => !keptNow.some((c) => c.job === j));
        const job_listNow = job_list ? { ...job_list, checks: [...keptNow].sort((x, y) => x.job - y.job) } : job_list;
        if (missingNow.length === 0) {
          const reduced = planFromChecks(current.title, current.jobs, current.feature_title ?? "Feature checks", keptNow);
          const again = await baseGate(deps, now, reduced);
          if (!stillPlanning()) return;
          store.update(id, { state: "waiting_for_plan_approval", plan: reduced, title: reduced.title, checks_proposals, checks_fixup: undefined, job_list: job_listNow, ...(again.run ? { base_check_run: again.run } : {}) });
          return;
        }
        store.update(id, { checks_proposals, checks_fixup: { ...current, kept: keptNow, missing: missingNow }, job_list: job_listNow });
        continue;
      }
      store.update(id, { checks_proposals, checks_fixup: { ...current, kept, missing }, job_list });
      // FR237 (3): with the check menu on, a job still missing whose every check looks only in the harness's own folders cannot be checked; stop after this try.
      if (menu) {
        const scenarios: unknown[] = isObject(parsed) && Array.isArray(parsed.scenarios) ? parsed.scenarios : [];
        const stuck = missing.find((j) => jobLooksOnlyAtHarness(scenarios, j, menu));
        if (stuck !== undefined) {
          pause(`The checks fix-up (feature checks for job ${stuck}) stopped after try ${attempt}: every check written for job ${stuck} looks in the harness's own folders (${harnessChecksFolder(feature.language === "python")}), so this job cannot be checked.`, FIXUP_PAUSE);
          return;
        }
      }
    }
    const left = store.get(id)?.checks_fixup?.missing ?? fix.missing;
    if (limitHit !== null) return pause(limitHit, FIXUP_PAUSE);
    pause(`The checks fix-up (feature checks for ${jobsPhrase(left)}) did not fit the expected form ${MAX_FEATURE_PLAN_ATTEMPTS} times: ${detail}.`, FIXUP_PAUSE);
  } catch (error) {
    const missing = store.get(id)?.checks_fixup?.missing;
    pause(
      missing
        ? `The checks fix-up (feature checks for ${jobsPhrase(missing)}) could not be made: ${error instanceof Error ? error.message : String(error)}`
        : `The feature plan could not be asked for: ${error instanceof Error ? error.message : String(error)}`,
      missing ? FIXUP_PAUSE : undefined,
    );
  }
}

/**
 * Makes the planning call for a feature in `planning` (up to 3 attempts). A good answer stores the plan and puts the feature in
 * `waiting_for_plan_approval`; three bad answers, or an error, pause it with the reason. A reply that comes after the feature
 * has left `planning` is discarded. FR128: `note` (try again with a note) is given to every attempt of the plan (or re-plan) call
 * and of its checks call; a fix-up the checks call goes on to is a later step and does not get it.
 */
export async function runFeaturePlan(deps: FeatureQuestionDeps, id: string, note?: string): Promise<void> {
  const { store } = deps;
  const { stillPlanning, pause } = planningHelpers(deps, id);
  try {
    const feature = stillPlanning();
    if (!feature) return;
    // FR116: a fix-up under way or paused is resumed, not re-planned.
    if (feature.checks_fixup) return runFeatureChecksFixUp(deps, id, note);
    const folder = deps.projectFolder(feature.project);
    if (folder === null) return pause(`The project "${feature.project}" can no longer be found.`);
    const { library, keyedLibrary } = await loadChecksLibrary(deps, feature, folder);
    const menu = featureMenuOf(deps, feature);
    // FR112: the checks call, made after the plan call returned a job list; same attempts and re-ask as the plan call.
    // For a re-plan (`rp`), `list.jobs` is the whole list (kept + new), the answer holds checks for the new jobs only, and a good
    // answer is stored on the re-plan (with the new job list) instead of on the plan.
    const runChecksCall = async (list: FeatureJobList, rp?: { from: number; kept: KeptCheck[]; newJobs: FeaturePlanJob[] }, resumed = false): Promise<void> => {
      const current = stillPlanning();
      if (!current) return;
      type SavedCheck = { scenario: Proposal["scenarios"][number]; job: number };
      const instruction = rp
        ? menu ? FEATURE_REPLAN_CHECKS_MENU_INSTRUCTION : FEATURE_REPLAN_CHECKS_INSTRUCTION
        : menu ? FEATURE_CHECKS_MENU_INSTRUCTION : FEATURE_CHECKS_INSTRUCTION;
      const firstJob = rp ? rp.from : 1;
      const allAsked = Array.from({ length: list.jobs.length - firstJob + 1 }, (_, i) => firstJob + i);
      const keptNames = rp ? rp.kept.map((k) => k.scenario.name) : [];
      let checksDetail = "";
      let limitHit: string | null = null; // FR248: the plain reason when the last attempt hit the time limit or the length cap
      // FR119: a resumed call (restart, try again) with every job already holding saved checks has nothing left to ask for.
      const savedAtStart: SavedCheck[] = current.job_list?.checks ?? [];
      if (resumed && allAsked.every((j) => savedAtStart.some((c) => c.job === j))) {
        const title = current.job_list?.feature_title ?? "Feature checks";
        const plan = planFromChecks(list.title, list.jobs, title, savedAtStart);
        if (rp && current.replan) {
          store.update(id, { state: "waiting_for_plan_approval", replan: { ...current.replan, proposed: rp.newJobs, proposed_checks: { proposal: plan.checks, check_jobs: plan.check_jobs! } } });
        } else {
          store.update(id, { state: "waiting_for_plan_approval", plan, title: plan.title });
        }
        return;
      }
      for (let attempt = 1; attempt <= MAX_FEATURE_PLAN_ATTEMPTS; attempt++) {
        // FR119: the jobs asked are those still without saved checks; a retry is a new conversation with one line on the last answer.
        const saved: SavedCheck[] = store.get(id)?.job_list?.checks ?? [];
        const asked = allAsked.filter((j) => !saved.some((c) => c.job === j));
        const known = [...saved.map((c) => c.scenario.name), ...keptNames];
        let messages: Array<{ role: "system" | "user" | "assistant"; content: string }>;
        let schema: Schema;
        let validate: (value: unknown) => FeatureChecksReply;
        // A resumed call that already holds some saved checks starts like a retry: only the jobs still without, nothing turned down.
        if (attempt === 1 && !(resumed && saved.length > 0)) {
          schema = checksSchemaFor(library, rp ? rp.newJobs.length : list.jobs.length, menu);
          messages = [
            { role: "system", content: instruction },
            { role: "user", content: withMenuBlock(withTryAgainNote(rp ? await buildFeatureReplanChecksPrompt(current, folder, deps.jobsDir, list.jobs, rp.kept) : await buildFeatureChecksPrompt(current, folder, deps.jobsDir, list.jobs), note), library, menu) },
          ];
          const rules = rp ? { firstJob: rp.from, keptNames } : undefined;
          validate = (value) => validateFeatureChecks(value, list.jobs, library, keyedLibrary, rules, undefined, menu);
        } else {
          schema = checksSchemaFor(library, asked.length, menu);
          const base = await buildFeatureChecksFixUpPrompt(current, folder, deps.jobsDir, list.jobs, [...(rp ? rp.kept : []), ...saved], asked);
          messages = [
            { role: "system", content: instruction },
            { role: "user", content: withMenuBlock(withTryAgainNote(checksDetail === "" ? base : `${base}\n\nThe last answer was turned down: ${checksDetail}.`, note), library, menu) },
          ];
          validate = (value) => validateFeatureChecks(value, list.jobs, library, keyedLibrary, undefined, { onlyJobs: asked, keptNames: known }, menu);
        }
        const thought = thinkingCatcher();
        let content: string;
        try {
          content = await deps.chat(messages, schema, attempt, "feature_checks", featureWaitSignal(deps, id, stillPlanning), featureCallLogger(store, id), id, thought.onThinking);
        } catch (error) {
          if (!(error instanceof FeatureCallLimitError)) throw error;
          // FR248: a call that hit the time limit or the length cap is one turned-down attempt; the next attempt asks again.
          checksDetail = limitHit = error.message;
          recordTurnedDown(store, id, { step: rp ? "re_plan_checks" : "checks", attempt, answer: "", thinking: thought.text(), reason: checksDetail });
          continue;
        }
        limitHit = null;
        let parsed: unknown;
        try {
          parsed = JSON.parse(content);
        } catch {
          parsed = undefined;
        }
        const reply = validate(parsed);
        const fresh = stillPlanning();
        if (!fresh) return; // late reply: the feature has moved on
        // FR119: each job asked that got 1-2 valid checks keeps them at once, whether or not the answer as a whole is accepted.
        const added: SavedCheck[] = keepValidChecks(parsed, list.jobs, library, keyedLibrary, menu)
          .kept.filter((k) => asked.includes(k.job) && !known.includes(k.scenario.name))
          .map(({ scenario, job }) => ({ scenario, job }));
        const savedAfter = [...saved, ...added].sort((a, b) => a.job - b.job);
        const answerTitle = isObject(parsed) && nonEmpty(parsed.feature) ? parsed.feature : "Feature checks";
        const feature_title = fresh.job_list?.feature_title ?? (added.length > 0 ? answerTitle : undefined);
        const job_list =
          added.length > 0
            ? {
                ...(fresh.job_list ?? { at: new Date().toISOString(), title: list.title, jobs: list.jobs, ...(rp ? { replan_from: rp.from } : {}) }),
                checks: savedAfter,
                ...(feature_title ? { feature_title } : {}),
              }
            : fresh.job_list;
        const entry = {
          at: new Date().toISOString(),
          attempt,
          jobs: list.jobs,
          answer: parsed === undefined ? content : parsed,
          accepted: reply.ok,
          ...(reply.ok ? {} : { detail: reply.detail }),
          ...(rp ? { replan_from: rp.from } : {}),
          ...(attempt > 1 ? { asked_jobs: asked } : {}),
          ...(reply.ok && reply.moved ? { moved_steps: movedStepsDetail(reply.moved) } : {}),
        };
        const checks_proposals = [...(fresh.checks_proposals ?? []), entry];
        // The plan's (or the re-plan's) checks are the saved checks and this answer's, in job order.
        // FR220 (2): the first plan only (not the re-plan): the plan's checks run once on the project's current commit before the owner
        // sees it. True: the feature moved on (or left planning); false: a check already passes, the answer was turned down, ask again.
        const moveOnOrTurnDown = async (plan: FeaturePlan, recorded: boolean): Promise<boolean> => {
          if (rp) {
            store.update(id, { state: "waiting_for_plan_approval", plan, title: plan.title, checks_proposals, job_list });
            return true;
          }
          const gate = await baseGate(deps, fresh, plan);
          const now = stillPlanning();
          if (!now) return true; // late result: the feature has moved on
          if (gate.passing.length === 0) {
            store.update(id, { state: "waiting_for_plan_approval", plan, title: plan.title, checks_proposals, job_list, ...(gate.run ? { base_check_run: gate.run } : {}) });
            return true;
          }
          const reason = alreadyPassesReason(gate.passing);
          const turned = recorded ? checks_proposals : checks_proposals.map((p, i) => (i === checks_proposals.length - 1 ? { ...p, accepted: false, detail: reason } : p));
          const left = job_list ? { ...job_list, checks: (job_list.checks ?? []).filter((c) => !gate.passing.includes(c.scenario.name)) } : job_list;
          store.update(id, { checks_proposals: turned, job_list: left });
          checksDetail = reason;
          if (!recorded) recordTurnedDown(store, id, { step: "checks", attempt, answer: content, thinking: thought.text(), reason });
          return false;
        };
        // After a turn-down for a check that already passes: true when every asked job still holds a saved check (the fix-up gate decides).
        const stillHolds = (): boolean => allAsked.every((j) => (store.get(id)?.job_list?.checks ?? []).some((c) => c.job === j));
        const finish = async (parts: SavedCheck[], title: string, recorded = false): Promise<boolean> => {
          const plan = planFromChecks(list.title, list.jobs, title, parts);
          if (rp && fresh.replan) {
            store.update(id, { state: "waiting_for_plan_approval", replan: { ...fresh.replan, proposed: rp.newJobs, proposed_checks: { proposal: plan.checks, check_jobs: plan.check_jobs! } }, checks_proposals, job_list });
            return true;
          }
          return moveOnOrTurnDown(plan, recorded);
        };
        if (reply.ok) {
          if (saved.length > 0) {
            if (await finish([...saved, ...reply.proposal.scenarios.map((scenario, i) => ({ scenario, job: reply.check_jobs[i] }))], feature_title ?? reply.proposal.feature)) return;
            if (stillHolds()) break;
            continue;
          }
          if (rp && fresh.replan) {
            store.update(id, {
              state: "waiting_for_plan_approval",
              replan: { ...fresh.replan, proposed: rp.newJobs, proposed_checks: { proposal: reply.proposal, check_jobs: reply.check_jobs } },
              checks_proposals,
              job_list,
            });
            return;
          }
          const plan: FeaturePlan = { too_big: false, title: list.title, jobs: list.jobs, checks: reply.proposal, checks_feature: reply.checks_feature, checks_text: reply.checks_text, check_jobs: reply.check_jobs };
          if (await moveOnOrTurnDown(plan, false)) return;
          if (stillHolds()) break;
          continue;
        }
        store.update(id, { checks_proposals, job_list });
        checksDetail = reply.detail;
        recordTurnedDown(store, id, { step: rp ? "re_plan_checks" : "checks", attempt, answer: content, thinking: thought.text(), reason: checksDetail });
        // Every asked job now has saved checks although the answer as a whole was turned down: nothing is left to ask for.
        if (allAsked.every((j) => savedAfter.some((c) => c.job === j))) {
          if (await finish(savedAfter, feature_title ?? "Feature checks", true)) return;
          if (stillHolds()) break;
        }
      }
      if (limitHit !== null) return pause(limitHit);
      if (rp) return pause(`The feature model's checks did not fit the expected form ${MAX_FEATURE_PLAN_ATTEMPTS} times: ${checksDetail}.`);
      // FR116: ask once more (the fix-up) for the jobs still without saved checks.
      const latest = store.get(id)?.job_list;
      const kept: Array<Required<KeptCheck>> = latest?.checks ?? [];
      const missing = allAsked.filter((j) => !kept.some((c) => c.job === j));
      const feature_title = latest?.feature_title;
      let keptNow = kept;
      let missingNow = missing;
      if (missing.length === 0) {
        const plan = planFromChecks(list.title, list.jobs, feature_title ?? "Feature checks", kept);
        const cur = stillPlanning();
        if (!cur) return;
        const gate = await baseGate(deps, cur, plan);
        if (!stillPlanning()) return; // late result: the feature has moved on
        if (gate.passing.length === 0) {
          store.update(id, { state: "waiting_for_plan_approval", plan, title: plan.title, ...(gate.run ? { base_check_run: gate.run } : {}) });
          return;
        }
        // FR220 (2): the passing checks are dropped; the jobs left without a check go to the fix-up (no new answer, so no turn-down is recorded).
        keptNow = kept.filter((c) => !gate.passing.includes(c.scenario.name));
        missingNow = allAsked.filter((j) => !keptNow.some((c) => c.job === j));
        if (missingNow.length === 0) {
          const reduced = planFromChecks(list.title, list.jobs, feature_title ?? "Feature checks", keptNow);
          const again = await baseGate(deps, cur, reduced);
          if (!stillPlanning()) return;
          store.update(id, { state: "waiting_for_plan_approval", plan: reduced, title: reduced.title, job_list: latest ? { ...latest, checks: keptNow } : latest, ...(again.run ? { base_check_run: again.run } : {}) });
          return;
        }
        if (latest) store.update(id, { job_list: { ...latest, checks: keptNow } });
      }
      store.update(id, { checks_fixup: { title: list.title, jobs: list.jobs, kept: keptNow, missing: missingNow, ...(feature_title ? { feature_title } : {}) } });
      await runFeatureChecksFixUp(deps, id);
    };
    const replan = feature.replan;
    // FR119: the kept jobs' checks of a re-plan: those of plan.checks whose check_jobs entry is before the paused job. A plan made
    // before FR112 has no check_jobs: all its checks are kept, attributed to no job.
    const keptOf = (plan: FeaturePlan, from: number): KeptCheck[] =>
      plan.checks.scenarios.flatMap((scenario, i) => {
        const job = plan.check_jobs?.[i];
        return job === undefined || job < from ? [{ scenario, job }] : [];
      });
    // FR119: a saved job list is carried on from, never planned again (restart, try again); only a rejection with a note clears it.
    const saved = feature.job_list;
    if (saved && !replan && !feature.plan && saved.replan_from === undefined) {
      return await runChecksCall({ too_big: false, title: saved.title, jobs: saved.jobs }, undefined, true);
    }
    if (saved && replan?.new_jobs && !replan.proposed && saved.replan_from === replan.from_index && feature.plan && !feature.plan.too_big) {
      return await runChecksCall({ too_big: false, title: saved.title, jobs: saved.jobs }, { from: replan.from_index, kept: keptOf(feature.plan, replan.from_index), newJobs: replan.new_jobs }, true);
    }
    const schema = replan ? featureReplanSchema() : featurePlanSchema();
    const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = replan
      ? [
          { role: "system", content: FEATURE_REPLAN_INSTRUCTION },
          { role: "user", content: withTryAgainNote(await buildFeatureReplanPrompt(feature, folder, deps.jobsDir), note) },
        ]
      : [
          { role: "system", content: FEATURE_PLAN_INSTRUCTION },
          { role: "user", content: withTryAgainNote(await buildFeaturePlanPrompt(feature, folder, deps.jobsDir), note) },
        ];
    let detail = "";
    let limitHit: string | null = null; // FR248: the plain reason when the last attempt hit the time limit or the length cap
    for (let attempt = 1; attempt <= MAX_FEATURE_PLAN_ATTEMPTS; attempt++) {
      const thought = thinkingCatcher();
      let content: string;
      try {
        content = await deps.chat(messages, schema, attempt, "feature_plan", featureWaitSignal(deps, id, stillPlanning), featureCallLogger(store, id), id, thought.onThinking);
      } catch (error) {
        if (!(error instanceof FeatureCallLimitError)) throw error;
        // FR248: a call that hit the time limit or the length cap is one turned-down attempt; the next attempt asks again.
        detail = limitHit = error.message;
        recordTurnedDown(store, id, { step: replan ? "re_plan" : "plan", attempt, answer: "", thinking: thought.text(), reason: detail });
        continue;
      }
      limitHit = null;
      let parsed: unknown;
      try {
        parsed = JSON.parse(content);
      } catch {
        parsed = undefined;
      }
      if (replan) {
        const redone = validateFeatureReplan(parsed, replan.from_index, feature.language);
        if (redone.ok) {
          const current = stillPlanning();
          if (!current) return; // late reply: the feature has moved on
          if (redone.dropped) recordTurnedDown(store, id, { step: "re_plan", attempt, answer: content, thinking: thought.text(), reason: redone.dropped.map((d) => d.reason).join("; ") });
          // FR112: the checks call for the new jobs; the kept jobs' checks are those of plan.checks whose check_jobs entry is before
          // the paused job. A plan made before FR112 has no check_jobs: all its checks are kept, attributed to no job.
          const plan = current.plan && !current.plan.too_big ? current.plan : undefined;
          if (!plan) return pause("The feature's plan can no longer be found.");
          const from = replan.from_index;
          const kept = keptOf(plan, from);
          const wholeList: FeatureJobList = { too_big: false, title: plan.title, jobs: [...plan.jobs.slice(0, from - 1), ...redone.jobs] };
          // FR119: the new jobs are saved before their checks call, so a failed checks call does not lose them.
          store.update(id, { job_list: { at: new Date().toISOString(), title: wholeList.title, jobs: wholeList.jobs, replan_from: from }, replan: { ...current.replan!, new_jobs: redone.jobs } });
          await runChecksCall(wholeList, { from, kept, newJobs: redone.jobs });
          return;
        }
        detail = redone.detail;
        recordTurnedDown(store, id, { step: "re_plan", attempt, answer: content, thinking: thought.text(), reason: detail });
        messages.push(
          { role: "assistant", content },
          { role: "user", content: `That answer did not fit the form: ${detail}. Reply again with JSON only, exactly as described.` },
        );
        continue;
      }
      const reply = validateFeaturePlan(parsed, undefined, feature.language);
      if (reply.ok) {
        if (!stillPlanning()) return; // late reply: the feature has moved on
        if (reply.dropped) recordTurnedDown(store, id, { step: "plan", attempt, answer: content, thinking: thought.text(), reason: reply.dropped.map((d) => d.reason).join("; ") });
        if (reply.plan.too_big) {
          store.update(id, { state: "waiting_for_plan_approval", plan: reply.plan });
          return;
        }
        // FR119: the job list is saved before the checks call, so a failed checks call does not lose it.
        store.update(id, { job_list: { at: new Date().toISOString(), title: reply.plan.title, jobs: reply.plan.jobs } });
        await runChecksCall(reply.plan);
        return;
      }
      detail = reply.detail;
      recordTurnedDown(store, id, { step: "plan", attempt, answer: content, thinking: thought.text(), reason: detail });
      messages.push(
        { role: "assistant", content },
        { role: "user", content: `That answer did not fit the form: ${detail}. Reply again with JSON only, exactly as described.` },
      );
    }
    if (limitHit !== null) return pause(limitHit);
    pause(`The feature model's plan did not fit the expected form ${MAX_FEATURE_PLAN_ATTEMPTS} times: ${detail}.`);
  } catch (error) {
    pause(`The feature plan could not be asked for: ${error instanceof Error ? error.message : String(error)}`);
  }
}
