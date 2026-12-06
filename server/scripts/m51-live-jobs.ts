/**
 * M51 live-jobs driver. Runs the prepared small-change job specs end to end through the server API, one at a time:
 * make sure the two fixture projects exist (created from the starter kits), ask for the job, answer its clarifying
 * questions from the spec, approve the proposed scenarios, answer package requests and library-step replacement requests as the spec says, then wait until
 * the job reaches ready for sign-off, stuck (or another end/waiting state) or the per-job wall-clock limit.
 *
 * It never signs off, sends back, throws away or deletes anything: the only routes it uses are
 * GET /v1/projects, POST /v1/projects, POST /v1/jobs, GET /v1/jobs/{id}, POST /v1/jobs/{id}/answers,
 * POST /v1/jobs/{id}/approve (or POST /v1/jobs/{id}/reject with a note when the proposal's quoted values are
 * placeholders, and once per job when the proposal carries a review_objection, the note being its reasons), POST /v1/jobs/{id}/package/{allow|refuse}, POST /v1/jobs/{id}/library-step/{allow|refuse} and POST /v1/jobs/{id}/task-question
 * (the last answers every task question with the spec's `task_question_choice`; the library-step pair answers every library-step
 * replacement request with the spec's `library_step_decision`). A job waiting for something the script has no answer
 * for (a task question the spec states no usable choice for, or any other waiting state) is recorded at once as a driver failure;
 * it holds the server's one-job queue, so the remaining specs are recorded as not run.
 *
 * Usage (from server/):
 *   PHONE_MODELS_TOKEN_FILE=~/.phone-models/token bun run scripts/m51-live-jobs.ts \
 *     [--base-url http://127.0.0.1:7789] [--token <t> | --token-file <path>] \
 *     [--jobs-dir ../.harness/evidence/M51/jobs] [--out-dir ../.harness/evidence/M51] [--only <job>] [--poll-ms 2000] [--job-limit-ms 4500000]
 * Output: <out-dir>/results.json, <out-dir>/results.md, <out-dir>/records/<job>.json.
 * Exit: 0 when the run finished (whatever the jobs' outcomes), 1 when the try failed because a job was still live at the
 * driver's per-job limit (no further job is asked for; results files are written first), 2 on a tool error.
 *
 * Model calls per job: GET /v1/jobs/{id} returns the whole job record, whose `model_calls` array (one entry per call
 * the job made: at, step, model, duration_ms, outcome) is the on-disk record under the server's jobs dir
 * (~/.phone-models/jobs/<id>.json). The count is that array's length.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export const JOB_LIMIT_MS = 75 * 60 * 1000;
export const LIVE_AT_LIMIT_REASON = "job still live at the driver's limit";
export const PROJECT_NAMES = { ts: "m51-ts", py: "m51-py" } as const;
const LANGUAGES = { ts: "typescript", py: "python" } as const;
export const DEFAULT_FALLBACK_ANSWER = "Use your judgement; keep it minimal.";
/** States where the job is finished or has stopped moving without the owner. */
const END_STATES = new Set(["ready_for_sign_off", "stuck", "approved", "stopped", "interrupted", "not_agreed", "thrown_away"]);

export type AnswerSpec = { text: string } | { option: number } | { suggested: true };
export interface JobSpec {
  job: string;
  project: "ts" | "py";
  request: string;
  answers: AnswerSpec[];
  fallback_answer?: string;
  expected_checks: string[];
  package_decision?: "allow" | "refuse";
  /** FR84: the scripted owner answer to every library-step replacement request; absent means refuse, as package_decision. */
  library_step_decision?: "allow" | "refuse";
  /** Answers every "task keeps failing" question with this option index (0 is the first offered option); every prepared spec states one. */
  task_question_choice?: number;
  why_impossible?: string;
  expected: "ready_for_sign_off" | "stuck";
}

export interface JobResult {
  job: string;
  project: string;
  expected: string;
  final_state: string;
  waiting_for: string | null;
  timed_out: boolean;
  wall_s: number | null;
  model_calls: number | null;
  model_calls_by_step: Record<string, number>;
  branch: string | null;
  job_id: string | null;
  error: string | null;
  met_expectation: boolean;
}

/** The try failed because a job was still live (not in a final state) when the driver's limit was reached. */
export interface TryFailed {
  job: string;
  job_id: string | null;
  state: string;
  reason: string;
}

export interface RunOptions {
  baseUrl: string;
  token: string;
  jobsDir: string;
  outDir: string;
  only?: string;
  pollMs?: number;
  jobLimitMs?: number;
  log?: (line: string) => void;
}

export function loadSpecs(jobsDir: string, only?: string): JobSpec[] {
  const specs = readdirSync(jobsDir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => JSON.parse(readFileSync(join(jobsDir, f), "utf8")) as JobSpec);
  return only ? specs.filter((s) => s.job === only) : specs;
}

/** The answers for the questions the model wrote: spec entries in order, then the fallback text. */
export function buildAnswers(spec: JobSpec, questions: Array<{ options: Array<{ suggested: boolean }> }>) {
  return questions.map((q, question) => {
    const entry = spec.answers[question];
    if (entry && "text" in entry) return { question, text: entry.text };
    if (entry && "option" in entry && entry.option < q.options.length) return { question, option: entry.option };
    if (entry && "suggested" in entry) {
      const i = q.options.findIndex((o) => o.suggested);
      return { question, option: i >= 0 ? i : 0 };
    }
    return { question, text: spec.fallback_answer ?? DEFAULT_FALLBACK_ANSWER };
  });
}

const PLACEHOLDER_WORDS = new Set([
  "name", "expected", "value", "actual", "input", "output", "result", "text", "string",
  "number", "param", "parameter", "arg", "argument", "placeholder", "example",
]);

/** A quoted value that is a relative or absolute source-file path (no spaces): e.g. "src/greet.ts", "greet.ts". */
export function isFilePath(v: string): boolean {
  return /^(\/|\.{1,2}\/)?([\w.-]+\/)*[\w.-]+\.(ts|tsx|js|jsx|mjs|cjs|py|feature|md|json|ya?ml|toml|txt|sh|go|rs|rb)$/i.test(v);
}

/** The quoted values in these steps that are placeholders (a parameter name, wrapped in <> or {}, or a file path), as written. */
export function placeholderValues(steps: string[]): string[] {
  const found: string[] = [];
  for (const step of steps) {
    for (const m of step.matchAll(/"([^"]*)"/g)) {
      const raw = m[1]!.trim();
      const v = raw.toLowerCase();
      if (PLACEHOLDER_WORDS.has(v) || (/^<.*>$/.test(v) && v.length > 2) || (/^\{.*\}$/.test(v) && v.length > 2) || isFilePath(raw)) found.push(raw);
    }
  }
  return found;
}

function rejectionNote(found: string[]): string {
  const list = [...new Set(found)].map((v) => `"${v}"`).join(", ");
  return `These quoted values are placeholders, not real examples: ${list}. Please use concrete example values taken from my request (for instance a real name and the exact expected text).`;
}

function objectionNote(reasons: Array<{ scenario: string; reason: string }>): string {
  return `The reviewer flagged this proposal. Please fix these before I approve:\n${reasons.map((r) => `${r.scenario}: ${r.reason}`).join("\n")}`;
}

export function modelCallsByStep(job: { model_calls?: Array<{ step: string }> }): Record<string, number> {
  const out: Record<string, number> = {};
  for (const c of job.model_calls ?? []) out[c.step] = (out[c.step] ?? 0) + 1;
  return out;
}

export function passRate(results: JobResult[]): { possible: number; ready: number; rate: number | null } {
  const possible = results.filter((r) => r.expected === "ready_for_sign_off");
  const ready = possible.filter((r) => r.final_state === "ready_for_sign_off").length;
  return { possible: possible.length, ready, rate: possible.length ? ready / possible.length : null };
}

export function renderMarkdown(results: JobResult[], startedAt: string, tryFailed: TryFailed | null = null): string {
  const { possible, ready, rate } = passRate(results);
  const lines = [
    "# M51 live jobs results",
    "",
    `Started ${startedAt}. Pass rate (possible jobs at ready for sign-off): ${ready}/${possible}${rate === null ? "" : ` = ${(rate * 100).toFixed(0)}%`}.`,
    "",
    "| job | project | expected outcome | final state | wall time (s) | model calls | branch |",
    "| --- | --- | --- | --- | --- | --- | --- |",
    ...results.map(
      (r) =>
        `| ${r.job} | ${r.project} | ${r.expected} | ${r.final_state}${r.timed_out ? " (timed out)" : ""}${r.error ? ` (${r.error.replace(/\|/g, "/")})` : ""} | ${r.wall_s ?? "-"} | ${r.model_calls ?? "-"} | ${r.branch ?? "-"} |`
    ),
    "",
    ...(tryFailed ? [`Try failed: job ${tryFailed.job} (job id ${tryFailed.job_id ?? "-"}) is in state ${tryFailed.state}: ${tryFailed.reason}.`, ""] : []),
  ];
  return lines.join("\n");
}

/** States a job can only leave through the owner or the server; a job past the limit in any other state is still live. */
const FINAL_STATES = new Set(["ready_for_sign_off", "stuck", "not_agreed", "thrown_away", "stopped"]);

class Api {
  constructor(
    private readonly base: string,
    private readonly token: string
  ) {}
  async call(method: string, path: string, body?: unknown): Promise<{ status: number; body: any }> {
    const res = await fetch(`${this.base}${path}`, {
      method,
      headers: { Authorization: `Bearer ${this.token}`, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    let parsed: any = text;
    try {
      parsed = JSON.parse(text);
    } catch {}
    return { status: res.status, body: parsed };
  }
}

function describeFailure(what: string, r: { status: number; body: any }): string {
  const detail = typeof r.body === "object" && r.body ? (r.body.message ?? r.body.error ?? "") : String(r.body).slice(0, 200);
  return `${what} failed (HTTP ${r.status}${detail ? `: ${detail}` : ""})`;
}

async function ensureProject(api: Api, key: "ts" | "py", log: (l: string) => void): Promise<void> {
  const name = PROJECT_NAMES[key];
  const list = await api.call("GET", "/v1/projects");
  if (list.status !== 200) throw new Error(describeFailure("listing projects", list));
  const found = (list.body.projects ?? []).find((p: any) => p.name === name);
  if (found) {
    if (found.state !== "ready") throw new Error(`project ${name} is listed but ${found.state}: ${found.message ?? ""}`);
    log(`project ${name} already present`);
    return;
  }
  log(`creating project ${name} from the ${LANGUAGES[key]} kit`);
  const made = await api.call("POST", "/v1/projects", { name, language: LANGUAGES[key] });
  if (made.status !== 201) throw new Error(describeFailure(`creating project ${name}`, made));
}

/** Runs one spec to its end state; throws on an API failure (the caller records it). */
async function runJob(api: Api, spec: JobSpec, opts: Required<Pick<RunOptions, "pollMs" | "jobLimitMs">>, log: (l: string) => void) {
  const t0 = Date.now();
  const created = await api.call("POST", "/v1/jobs", { project: PROJECT_NAMES[spec.project], request: spec.request });
  if (created.status !== 201) throw new Error(describeFailure("asking for the job", created));
  const id: string = created.body.id;
  log(`${spec.job}: job ${id} asked for`);
  let answeredQuestions = false;
  let lastNote = "";
  let approveTries = 0;
  let objectionSentBack = false;
  const answeredPackages = new Set<number>();
  const answeredLibrarySteps = new Set<number>();
  const answeredTaskQuestions = new Set<string>();
  let job: any = created.body;
  let timedOut = false;
  let driverFailure: string | null = null;
  for (;;) {
    const got = await api.call("GET", `/v1/jobs/${id}`);
    if (got.status !== 200) throw new Error(describeFailure("reading the job", got));
    job = got.body;
    const note = `${job.state}/${job.waiting_for ?? "-"}/${job.stage ?? "-"}/task ${job.current_task ?? "-"}`;
    if (note !== lastNote) {
      log(`${spec.job}: ${note}`);
      lastNote = note;
    }
    if (END_STATES.has(job.state)) break;
    if (job.state === "waiting_for_you") {
      if (job.waiting_for === "answers" && !answeredQuestions) {
        const r = await api.call("POST", `/v1/jobs/${id}/answers`, { answers: buildAnswers(spec, job.questions ?? []) });
        if (r.status !== 200) throw new Error(describeFailure("answering the questions", r));
        answeredQuestions = true;
        log(`${spec.job}: answered ${(job.questions ?? []).length} question(s)`);
      } else if (job.waiting_for === "approval") {
        const latest = (job.proposals ?? []).at(-1);
        const found = placeholderValues((latest?.plain_text?.steps ?? []).map((st: { text: string }) => st.text));
        if (found.length > 0) {
          const r = await api.call("POST", `/v1/jobs/${id}/reject`, { note: rejectionNote(found) });
          if (r.status === 200) log(`${spec.job}: rejected the proposed scenarios (placeholder values: ${[...new Set(found)].join(", ")})`);
          else if (++approveTries >= 5) throw new Error(describeFailure("rejecting the scenarios", r));
        } else if (!objectionSentBack && (latest?.review_objection?.reasons ?? []).length > 0) {
          const r = await api.call("POST", `/v1/jobs/${id}/reject`, { note: objectionNote(latest.review_objection.reasons) });
          if (r.status === 200) {
            objectionSentBack = true;
            log(`${spec.job}: sent back the flagged proposal (${latest.review_objection.reasons.length} reason(s))`);
          } else if (++approveTries >= 5) throw new Error(describeFailure("rejecting the flagged scenarios", r));
        } else {
          const r = await api.call("POST", `/v1/jobs/${id}/approve`);
          if (r.status === 200) log(`${spec.job}: approved the proposed scenarios`);
          else if (++approveTries >= 5) throw new Error(describeFailure("approving the scenarios", r));
        }
      } else if (job.waiting_for === "package") {
        const pending = (job.package_requests ?? []).at(-1);
        if (pending && pending.decision === null && !answeredPackages.has(pending.n)) {
          const decision = spec.package_decision === "allow" ? "allow" : "refuse";
          const r = await api.call("POST", `/v1/jobs/${id}/package/${decision}`);
          if (r.status !== 200) throw new Error(describeFailure("answering the package request", r));
          answeredPackages.add(pending.n);
          log(`${spec.job}: package request ${pending.package}@${pending.version}: ${decision}`);
        }
      } else if (job.waiting_for === "library_step") {
        const pending = (job.library_step_requests ?? []).at(-1);
        if (pending && pending.decision === null && !answeredLibrarySteps.has(pending.n)) {
          const decision = spec.library_step_decision === "allow" ? "allow" : "refuse";
          const r = await api.call("POST", `/v1/jobs/${id}/library-step/${decision}`);
          if (r.status !== 200) throw new Error(describeFailure("answering the library-step request", r));
          answeredLibrarySteps.add(pending.n);
          log(`${spec.job}: library-step request ${pending.n} (${pending.step} in ${pending.where}): ${decision}`);
        }
      } else if (job.waiting_for === "task_question") {
        const pending = job.task_question;
        const choice = spec.task_question_choice;
        if (pending && pending.decision === null && !answeredTaskQuestions.has(pending.at)) {
          if (choice === undefined || !Number.isInteger(choice) || choice < 0 || choice >= (pending.options ?? []).length) {
            driverFailure = `driver failure: job waiting for a task question with no scripted answer (${
              choice === undefined ? "the spec states no task_question_choice" : `the spec's task_question_choice ${choice} is not one of the ${(pending.options ?? []).length} options`
            })`;
            break;
          }
          const r = await api.call("POST", `/v1/jobs/${id}/task-question`, { choice });
          if (r.status !== 200) throw new Error(describeFailure("answering the task question", r));
          answeredTaskQuestions.add(pending.at);
          log(`${spec.job}: task question answered with option ${choice}: ${pending.options[choice]}`);
        }
      } else if (job.waiting_for !== "answers" && job.waiting_for !== "approval" && job.waiting_for !== "package" && job.waiting_for !== "library_step") {
        driverFailure = `driver failure: job waiting for ${job.waiting_for ?? "something unnamed"} with no scripted answer`;
        break;
      }
    }
    if (Date.now() - t0 > opts.jobLimitMs) {
      timedOut = true;
      break;
    }
    await Bun.sleep(opts.pollMs);
  }
  return { job, wallS: Math.round((Date.now() - t0) / 100) / 10, timedOut, driverFailure };
}

export async function runAll(options: RunOptions): Promise<JobResult[]> {
  return (await runAllWithOutcome(options)).results;
}

export async function runAllWithOutcome(options: RunOptions): Promise<{ results: JobResult[]; tryFailed: TryFailed | null }> {
  const log = options.log ?? ((line: string) => console.log(`${new Date().toISOString()} ${line}`));
  const opts = { pollMs: options.pollMs ?? 2000, jobLimitMs: options.jobLimitMs ?? JOB_LIMIT_MS };
  const api = new Api(options.baseUrl.replace(/\/$/, ""), options.token);
  const specs = loadSpecs(options.jobsDir, options.only);
  mkdirSync(join(options.outDir, "records"), { recursive: true });
  const startedAt = new Date().toISOString();
  const results: JobResult[] = [];
  let tryFailed: TryFailed | null = null;
  // Written after every job so a long run keeps what it has.
  const writeResults = () => {
    writeFileSync(join(options.outDir, "results.json"), JSON.stringify({ started_at: startedAt, pass: passRate(results), try_failed: tryFailed, jobs: results }, null, 2) + "\n");
    writeFileSync(join(options.outDir, "results.md"), renderMarkdown(results, startedAt, tryFailed));
  };
  const ensured = new Map<string, string | null>();
  let holdingQueue: string | null = null;
  for (const spec of specs) {
    const base = { job: spec.job, project: PROJECT_NAMES[spec.project], expected: spec.expected };
    let result: JobResult;
    if (holdingQueue) {
      // A job left waiting holds the server's one-job queue, so this one could never start.
      log(`${spec.job}: not run (${holdingQueue} holds the queue)`);
      result = {
        ...base,
        final_state: "not_run",
        waiting_for: null,
        timed_out: false,
        wall_s: null,
        model_calls: null,
        model_calls_by_step: {},
        branch: null,
        job_id: null,
        error: `not run: job ${holdingQueue} is waiting with no scripted answer and holds the server's queue`,
        met_expectation: false,
      };
      results.push(result);
      writeResults();
      continue;
    }
    try {
      if (!ensured.has(spec.project)) {
        try {
          await ensureProject(api, spec.project, log);
          ensured.set(spec.project, null);
        } catch (e) {
          ensured.set(spec.project, (e as Error).message);
        }
      }
      const projectError = ensured.get(spec.project);
      if (projectError) throw new Error(projectError);
      const { job, wallS, timedOut, driverFailure } = await runJob(api, spec, opts, log);
      writeFileSync(join(options.outDir, "records", `${spec.job}.json`), JSON.stringify(job, null, 2) + "\n");
      result = {
        ...base,
        final_state: job.state,
        waiting_for: job.waiting_for ?? null,
        timed_out: timedOut,
        wall_s: wallS,
        model_calls: Array.isArray(job.model_calls) ? job.model_calls.length : null,
        model_calls_by_step: modelCallsByStep(job),
        branch: job.worktree?.branch ?? null,
        job_id: job.id,
        error: driverFailure ?? (timedOut && !FINAL_STATES.has(job.state) ? LIVE_AT_LIMIT_REASON : null),
        met_expectation: driverFailure === null && job.state === spec.expected,
      };
      if (timedOut && !driverFailure && !FINAL_STATES.has(job.state)) {
        // The job still holds the server's one-job queue: asking for another job would only queue behind it.
        tryFailed = { job: spec.job, job_id: job.id ?? null, state: job.state, reason: LIVE_AT_LIMIT_REASON };
        log(`${spec.job}: FAILED ${LIVE_AT_LIMIT_REASON} (job ${job.id}, state ${job.state}); no further job is asked for`);
        results.push(result);
        writeResults();
        break;
      }
      if (driverFailure) {
        log(`${spec.job}: FAILED ${driverFailure}`);
        holdingQueue = spec.job;
      }
    } catch (e) {
      log(`${spec.job}: FAILED ${(e as Error).message}`);
      result = {
        ...base,
        final_state: "error",
        waiting_for: null,
        timed_out: false,
        wall_s: null,
        model_calls: null,
        model_calls_by_step: {},
        branch: null,
        job_id: null,
        error: (e as Error).message,
        met_expectation: false,
      };
    }
    log(`${spec.job}: ended ${result.final_state} in ${result.wall_s}s, ${result.model_calls} model calls, branch ${result.branch}`);
    results.push(result);
    writeResults();
  }
  return { results, tryFailed };
}

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

if (import.meta.main) {
  try {
    const tokenFile = arg("--token-file") ?? process.env.PHONE_MODELS_TOKEN_FILE ?? join(homedir(), ".phone-models", "token");
    const token = arg("--token") ?? process.env.PHONE_MODELS_TOKEN ?? (existsSync(tokenFile) ? readFileSync(tokenFile, "utf8").trim() : "");
    if (!token) throw new Error(`no token: pass --token, set PHONE_MODELS_TOKEN, or provide a token file (${tokenFile})`);
    const evidence = join(import.meta.dir, "..", "..", ".harness", "evidence", "M51");
    const { results, tryFailed } = await runAllWithOutcome({
      baseUrl: arg("--base-url") ?? process.env.PHONE_MODELS_BASE_URL ?? "http://127.0.0.1:7789",
      token,
      jobsDir: arg("--jobs-dir") ?? join(evidence, "jobs"),
      outDir: arg("--out-dir") ?? evidence,
      only: arg("--only"),
      pollMs: arg("--poll-ms") ? Number(arg("--poll-ms")) : undefined,
      jobLimitMs: arg("--job-limit-ms") ? Number(arg("--job-limit-ms")) : undefined,
    });
    const { ready, possible } = passRate(results);
    console.log(`done: ${ready}/${possible} possible jobs at ready for sign-off`);
    if (tryFailed) {
      console.log(`try failed: job ${tryFailed.job} (job id ${tryFailed.job_id}) still live in state ${tryFailed.state} at the driver's limit; exiting 1`);
      process.exit(1);
    }
    process.exit(0);
  } catch (e) {
    console.error("tool error:", (e as Error).message);
    process.exit(2);
  }
}
