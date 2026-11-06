/**
 * End-to-end runner that plays the owner (FR135). Drives one test feature from a new empty project to the feature's done
 * state against a running server (normally the test server of FR134), by HTTP only and only through the routes the phone
 * uses: no screens, no server imports at run time, and never try again, re-plan, skip or stop.
 *
 * Usage (from server/):
 *   bun run scripts/e2e-runner.ts --base-url <url> (--token <t> | --token-file <path>) --feature <feature.json>
 *     [--poll-ms <n>] [--max-ms <n>] [--stall-ms <n>] [--request-log <path>] [--out-dir <folder>]
 * Every run writes its run folder (FR136): report.md, feature.json, jobs/<id>.json, requests.jsonl and git-log.txt, by default
 * under <repo root>/.harness/evidence/e2e/<run id>/; --out-dir names the folder to write into instead.
 * The feature file: {"name": "...", "language": "typescript", "request": "...", "answer": "optional short answer"}.
 * Prints one result line; exit 0 on pass, 1 on fail. --request-log writes every request made (method, path, status) as JSON.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

export interface FeatureDefinition {
  /** Used as the new project's name (letters, digits and dashes). */
  name: string;
  language: "typescript" | "python";
  /** The feature's fixed request. */
  request: string;
  /** The fixed short answer for an open question; "No preference" when absent. */
  answer?: string;
}

export interface RequestLogEntry {
  method: string;
  path: string;
  status: number;
  /** The JSON body the runner sent, when it sent one. */
  body?: unknown;
  /** When the answer came back (ISO time). */
  at?: string;
  /** The answer's text, cut to a bounded excerpt. */
  response?: string;
}

export interface RunnerOptions {
  baseUrl: string;
  token: string;
  feature: FeatureDefinition;
  /** Milliseconds between polls of the server's state; default 2000. */
  pollMs?: number;
  /** Safety ceiling for the whole run in milliseconds; default 3 hours. */
  maxMs?: number;
  /** FR135: the run fails when nothing in the feature's or current job's record changed for this long; default 45 minutes. */
  stallMs?: number;
  /** The run folder to write (FR136); default is defaultRunDir(repo root). */
  outDir?: string;
}

export interface RunResult {
  pass: boolean;
  /** One plain sentence: what the run ended on. */
  reason: string;
  featureId?: string;
  requests: RequestLogEntry[];
}

const REPO_ROOT = resolve(import.meta.dir, "..", "..");
const RESPONSE_EXCERPT = 2000;

/** A run id that is unique and sorts by time: the ISO time (colons and dots made safe) and a short random suffix. */
export function newRunId(now: Date = new Date()): string {
  return `${now.toISOString().replace(/[:.]/g, "-")}-${Math.random().toString(36).slice(2, 8)}`;
}

/** The default run folder: <repo root>/.harness/evidence/e2e/<run id>/. */
export function defaultRunDir(repoRoot: string = REPO_ROOT, now: Date = new Date()): string {
  return join(repoRoot, ".harness", "evidence", "e2e", newRunId(now));
}

/** The part of a server's answer the request log keeps: its first 2000 characters. */
export function responseExcerpt(text: string): string {
  return text.slice(0, RESPONSE_EXCERPT);
}

const NO_PREFERENCE = "No preference";
const DEFAULT_POLL_MS = 2000;
const DEFAULT_MAX_MS = 3 * 60 * 60 * 1000;
const DEFAULT_STALL_MS = 45 * 60 * 1000;
/** Job states in which a job has stopped for good without being approved. */
const BAD_JOB_STATES = new Set(["paused", "stuck", "stopped", "interrupted", "not_agreed", "thrown_away"]);
/** Feature states in which the feature has stopped without being done. */
const BAD_FEATURE_STATES = new Set(["paused", "stuck", "stopped", "not_agreed"]);

/**
 * FR135: the one place that decides a feature or job record is a failure. Paused, stuck and stopped end the run for both kinds (the
 * server today reaches no feature "stuck" and no job "paused"; both are still failures if it ever says so). Returns the plain reason,
 * with the server's own words when the record carries them, or undefined when the record is not a failure.
 */
export function failureFor(kind: "feature" | "job", record: any): string | undefined {
  const state: string = record?.state;
  if (!(kind === "feature" ? BAD_FEATURE_STATES : BAD_JOB_STATES).has(state)) return undefined;
  const said: string | undefined = kind === "feature" ? record.pause_reason : record.stuck?.reason;
  return `${kind === "feature" ? "the feature" : `job ${record.id}`} became ${state.replace(/_/g, " ")}${said ? `: ${said}` : ""}`;
}

class RunFailed extends Error {}

/** The answers for one question round: an option question gets its first option; an open one the fixed answer, else "No preference". */
export function chooseAnswers(questions: Array<{ options: Array<{ label: string }> }>, fixedAnswer?: string): string[] {
  return questions.map((q) => (q.options.length > 0 ? q.options[0].label : fixedAnswer ?? NO_PREFERENCE));
}

/** The plan guard: true when every planned job (1-based, in plan.jobs) has at least one check of its own (plan.check_jobs). */
export function everyJobHasCheck(plan: any): boolean {
  const jobs: unknown[] = plan?.jobs ?? [];
  const owners = new Set<number>(plan?.check_jobs ?? []);
  for (let n = 1; n <= jobs.length; n++) if (!owners.has(n)) return false;
  return true;
}

export async function runFeature(opts: RunnerOptions): Promise<RunResult> {
  const requests: RequestLogEntry[] = [];
  const pollMs = opts.pollMs ?? DEFAULT_POLL_MS;
  const deadline = Date.now() + (opts.maxMs ?? DEFAULT_MAX_MS);
  const stallMs = opts.stallMs ?? DEFAULT_STALL_MS;
  const base = opts.baseUrl.replace(/\/+$/, "");
  let featureId: string | undefined;
  const startedAt = Date.now();
  /** FR136: the last feature and job records the server returned, how long each stage took, and where the run had got to. */
  let featureRecord: unknown;
  const jobRecords = new Map<string, unknown>();
  const stages: Array<{ name: string; ms: number }> = [];
  let stageName = "project";
  let stageStart = startedAt;
  let lastState = "not started";
  let projectFolder: string | undefined;
  /** FR135: the last text of each feature and job record, and when any of them last changed. */
  const lastText = new Map<string, string>();
  let lastChangeAt = Date.now();
  /** The job a failure was about, for the report. */
  let failedJob: string | undefined;
  const enter = (name: string) => {
    stages.push({ name: stageName, ms: Date.now() - stageStart });
    stageName = name;
    stageStart = Date.now();
  };

  /** One request; records it, and fails the run when the server refuses it. */
  async function call(method: "GET" | "POST", path: string, body?: unknown): Promise<any> {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: { authorization: `Bearer ${opts.token}`, "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    requests.push({ method, path, status: res.status, body, at: new Date().toISOString(), response: responseExcerpt(text) });
    let json: any;
    try {
      json = text === "" ? undefined : JSON.parse(text);
    } catch {
      json = undefined;
    }
    if (res.ok && json) {
      const watch = (key: string) => {
        const now = JSON.stringify(json);
        if (lastText.get(key) !== now) lastChangeAt = Date.now();
        lastText.set(key, now);
      };
      if (/^\/v1\/features\/[^/]+$/.test(path) && method === "GET") {
        featureRecord = json;
        watch("feature");
      }
      const jobPath = /^\/v1\/jobs\/([^/]+)$/.exec(path);
      if (jobPath && method === "GET") {
        jobRecords.set(jobPath[1], json);
        watch(`job ${jobPath[1]}`);
      }
    }
    if (!res.ok) {
      const said = json?.error?.message ?? json?.message ?? text.slice(0, 200);
      throw new RunFailed(`${method} ${path} was refused with ${res.status}: ${said}`);
    }
    return json;
  }

  const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
  /** What was already sent, so one poll never repeats a request the server has already taken. */
  const approvedProposals = new Set<string>();
  const signedOff = new Set<string>();
  let answeredRounds = 0;
  let lastAnsweredRound = 0;

  async function run(): Promise<RunResult> {
    const made = await call("POST", "/v1/projects", { name: opts.feature.name, language: opts.feature.language });
    const project: string = made.project.name;
    projectFolder = made.project.folder;
    enter("questions");
    const created = await call("POST", "/v1/features", { project, description: opts.feature.request });
    featureId = created.id as string;
    const fid = featureId;
    lastChangeAt = Date.now();

    for (;;) {
      if (Date.now() > deadline) throw new RunFailed("the run took longer than its time ceiling");
      if (Date.now() - lastChangeAt > stallMs) throw new RunFailed(`nothing in the feature's or current job's record changed for ${describeDuration(stallMs)}`);
      const feature = await call("GET", `/v1/features/${fid}`);
      const state: string = feature.state;
      lastState = state;
      if (state === "waiting_for_plan_approval" && stageName === "questions") enter("plan");
      if (state === "running" && (stageName === "questions" || stageName === "plan")) enter("jobs");

      if (state === "done") return finish(feature);
      const featureFailure = failureFor("feature", feature);
      if (featureFailure) {
        // A job that paused the feature is the one the report names, with its own reason.
        const pausedJob: string | undefined = feature.paused_job?.job_id;
        let jobFailure: string | undefined;
        if (pausedJob) {
          failedJob = pausedJob;
          try {
            jobFailure = failureFor("job", await call("GET", `/v1/jobs/${pausedJob}`));
          } catch {
            // the job could not be read; the feature's own reason still stands
          }
        }
        throw new RunFailed(jobFailure ? `${jobFailure}; ${featureFailure}` : featureFailure);
      }

      if (state === "waiting_for_you" && feature.waiting_round) {
        const round = feature.waiting_round as { round: number; questions: Array<{ options: Array<{ label: string }> }> };
        if (round.round > lastAnsweredRound && answeredRounds >= 1) {
          await call("POST", `/v1/features/${fid}/enough`, {});
          lastAnsweredRound = round.round;
        } else if (round.round > lastAnsweredRound) {
          const answers = chooseAnswers(round.questions, opts.feature.answer);
          await call("POST", `/v1/features/${fid}/answers`, { answers });
          answeredRounds++;
          lastAnsweredRound = round.round;
        }
      } else if (state === "waiting_for_plan_approval") {
        if (!everyJobHasCheck(feature.plan)) throw new RunFailed("plan has a job with no checks");
        await call("POST", `/v1/features/${fid}/plan/approve`, {});
      } else if (state === "running") {
        for (const entry of (feature.jobs ?? []) as Array<{ id: string; outcome?: string }>) {
          if (entry.outcome === "approved") {
            noteJobDone(entry.id);
            continue;
          }
          await tendJob(entry.id);
        }
      }
      await pause(pollMs);
    }
  }

  /** Records how long a job took (since the run reached the jobs, or since the job before it was approved), once. */
  function noteJobDone(id: string): void {
    if (stages.some((s) => s.name === `job ${id}`)) return;
    stages.push({ name: `job ${id}`, ms: Date.now() - stageStart });
    stageStart = Date.now();
  }

  /** Looks at one job and does what the owner would: approve its checks, or sign it off. Fails the run when it cannot go on. */
  async function tendJob(id: string): Promise<void> {
    const job = await call("GET", `/v1/jobs/${id}`);
    const jobFailure = failureFor("job", job);
    if (jobFailure) {
      failedJob = id;
      throw new RunFailed(jobFailure);
    }
    if (job.state === "waiting_for_you") {
      if (job.waiting_for !== "approval") throw new RunFailed(`job ${id} is waiting for ${job.waiting_for}, which the runner does not answer`);
      const key = `${id}:${(job.proposals ?? []).length}`;
      if (!approvedProposals.has(key)) {
        approvedProposals.add(key);
        await call("POST", `/v1/jobs/${id}/approve`, {});
      }
    } else if (job.state === "ready_for_sign_off" && !signedOff.has(id)) {
      signedOff.add(id);
      await call("GET", `/v1/jobs/${id}/sign-off`);
      await call("POST", `/v1/jobs/${id}/sign-off/approve`, {});
    }
  }

  async function finish(feature: any): Promise<RunResult> {
    const planned: number = feature.plan?.jobs?.length ?? 0;
    const jobs = (feature.jobs ?? []) as Array<{ id: string; outcome?: string }>;
    if ((feature.skipped_jobs ?? []).length > 0) throw new RunFailed(`the feature is done but jobs ${feature.skipped_jobs.join(", ")} were skipped`);
    if (planned === 0 || jobs.length !== planned) throw new RunFailed(`the feature is done but ${jobs.length} of ${planned} planned jobs were made`);
    for (const entry of jobs) {
      if (entry.outcome !== "approved") throw new RunFailed(`the feature is done but job ${entry.id} is ${entry.outcome ?? "not approved"}`);
      const job = await call("GET", `/v1/jobs/${entry.id}`);
      noteJobDone(entry.id);
      if (job.state !== "approved") throw new RunFailed(`the feature is done but job ${entry.id} is ${job.state}`);
    }
    return { pass: true, reason: `the feature is done with all ${planned} planned jobs approved`, featureId, requests };
  }

  let result: RunResult;
  try {
    result = await run();
  } catch (error) {
    const reason = error instanceof RunFailed ? error.message : `the runner could not reach the server: ${error instanceof Error ? error.message : String(error)}`;
    result = { pass: false, reason, featureId, requests };
  }
  // Pass or fail, the run folder is written (FR136); a problem writing it is told, never allowed to change the result.
  try {
    writeRunFolder(opts.outDir ?? defaultRunDir(), opts.feature.name, result);
  } catch (error) {
    result.reason += ` (the run folder could not be written: ${error instanceof Error ? error.message : String(error)})`;
  }
  return result;

  function writeRunFolder(dir: string, name: string, outcome: RunResult): void {
    mkdirSync(join(dir, "jobs"), { recursive: true });
    const total = Date.now() - startedAt;
    if (stageName !== "jobs" && !stages.some((s) => s.name === stageName)) stages.push({ name: stageName, ms: Date.now() - stageStart });
    const commit = gitOutput(["-C", REPO_ROOT, "rev-parse", "HEAD"]);
    const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
    const report = [
      `# End-to-end run: ${name}`,
      "",
      `- Feature: ${name}${outcome.featureId ? ` (feature ${outcome.featureId})` : ""}`,
      `- Code commit: ${commit.trim()}`,
      `- Result: ${outcome.pass ? "PASS" : "FAIL"}`,
      `- Where it stopped: ${outcome.pass ? "it did not stop early; the feature reached done" : `${stageName === "jobs" ? "while the jobs were running" : `in the ${stageName} stage`}${failedJob ? `, at job ${failedJob}` : ""}, with the feature in state "${lastState}"`}`,
      `- The server's reason: ${outcome.pass ? "done" : outcome.reason}`,
      `- Summary: ${outcome.reason}`,
      "",
      "## How long each stage took",
      "",
      ...stages.map((s) => `- ${s.name}: ${seconds(s.ms)}`),
      `- total: ${seconds(total)}`,
      "",
      "## Jobs",
      "",
      ...(jobRecords.size > 0 ? [...jobRecords.keys()].map((id) => `- ${id}`) : ["- none"]),
      "",
    ].join("\n");
    writeFileSync(join(dir, "report.md"), report);
    if (featureRecord !== undefined) writeFileSync(join(dir, "feature.json"), JSON.stringify(featureRecord, null, 2) + "\n");
    for (const [id, record] of jobRecords) writeFileSync(join(dir, "jobs", `${id}.json`), JSON.stringify(record, null, 2) + "\n");
    writeFileSync(join(dir, "requests.jsonl"), requests.map((r) => JSON.stringify(r)).join("\n") + (requests.length > 0 ? "\n" : ""));
    writeFileSync(join(dir, "git-log.txt"), projectFolder ? gitOutput(["-C", projectFolder, "log"]) : "The project was not made, so there is no git log.\n");
  }
}

/** A duration in plain words: whole minutes when it is, else seconds. */
function describeDuration(ms: number): string {
  return ms % 60000 === 0 ? `${ms / 60000} minutes` : `${ms / 1000} seconds`;
}

/** Runs git read-only and returns its output, or the reason it could not. */
function gitOutput(args: string[]): string {
  try {
    return execFileSync("git", args, { encoding: "utf8" });
  } catch (error) {
    return `git ${args.join(" ")} failed: ${error instanceof Error ? error.message : String(error)}\n`;
  }
}

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

if (import.meta.main) {
  const usage = "usage: e2e-runner.ts --base-url <url> (--token <t> | --token-file <path>) --feature <feature.json> [--poll-ms <n>] [--max-ms <n>] [--stall-ms <n>] [--request-log <path>] [--out-dir <folder>]";
  let name = "?";
  try {
    const baseUrl = arg("--base-url");
    const featureFile = arg("--feature");
    const tokenFile = arg("--token-file");
    const token = arg("--token") ?? (tokenFile ? readFileSync(tokenFile, "utf8").trim() : undefined);
    if (!baseUrl || !featureFile || !token) throw new Error(usage);
    const feature = JSON.parse(readFileSync(featureFile, "utf8")) as FeatureDefinition;
    name = feature.name;
    const result = await runFeature({
      baseUrl,
      token,
      feature,
      pollMs: arg("--poll-ms") ? Number(arg("--poll-ms")) : undefined,
      maxMs: arg("--max-ms") ? Number(arg("--max-ms")) : undefined,
      stallMs: arg("--stall-ms") ? Number(arg("--stall-ms")) : undefined,
      outDir: arg("--out-dir"),
    });
    const log = arg("--request-log");
    if (log) writeFileSync(log, JSON.stringify(result.requests, null, 2) + "\n");
    console.log(`${result.pass ? "PASS" : "FAIL"} ${name}${result.featureId ? ` (feature ${result.featureId})` : ""}: ${result.reason}`);
    process.exit(result.pass ? 0 : 1);
  } catch (error) {
    console.log(`FAIL ${name}: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}
