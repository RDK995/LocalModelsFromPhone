/**
 * End-to-end runner that plays the owner (FR135). Drives one test feature from a new empty project to the feature's done
 * state against a running server (normally the test server of FR134), by HTTP only and only through the routes the phone
 * uses: no screens, no server imports at run time, and never try again, re-plan, skip or stop.
 *
 * Usage (from server/):
 *   bun run scripts/e2e-runner.ts --base-url <url> (--token <t> | --token-file <path>)
 *     (--feature <feature.json> | --features <file> --name <name>) [--poll-ms <n>] [--max-ms <n>] [--stall-ms <n>] [--request-log <path>] [--out-dir <folder>]
 *     [--real-url <url> --real-token-file <path> [--real-poll-ms <n>]]
 * --real-url names the owner's real server for the read-only busy check (FR136): the loop's routine passes http://127.0.0.1:7789 and
 * ~/.phone-models/token. The runner then sends that server GET requests only (/v1/jobs and /v1/features), waits while it has a job or
 * feature step running, starts once it is idle and keeps looking during the run (every --real-poll-ms, default 30000); the report says
 * whether it became busy. The token is read from the file and never written. Without --real-url nothing is sent but to --base-url.
 * Every run writes its run folder (FR136): report.md, feature.json, jobs/<id>.json, requests.jsonl, git-log.txt, runner.log and
 * real-server.jsonl (the requests to the real server), by default
 * under <repo root>/.harness/evidence/e2e/<run id>/; --out-dir names the folder to write into instead.
 * The feature file: {"name": "...", "language": "typescript", "request": "...", "answer": "optional short answer"}.
 * Or the owner's test features file (FR138, .harness/e2e/test-features.json): {"features": [<feature>, ...]}; --features <file> --name <name>
 * runs the feature of that name from it. Exactly one of --feature and --features is required.
 * --resume-from <run id> (FR198) instead resumes a saved run of the test server: it stops the test server, restores the run's checkpoint
 * and rewinds the stuck job (e2e-checkpoint.ts), starts the server on the current code and drives the rest of the run; --base-url and
 * --token are then not needed (the port is --port, default 7799, never 7789, and the token is the test home's own). When the checkpoint
 * cannot be resumed it prints one "fresh run: ..." line and does an ordinary fresh run.
 * Prints one result line; exit 0 on pass, 1 on fail. --request-log writes every request made (method, path, status) as JSON.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { liveRunId, prepareResume, type ResumePoint } from "./e2e-checkpoint";
import { parseStandInReply, standInCommand, type StandInInput } from "./e2e-driver-sessions";
import { DEFAULT_TEST_PORT, defaultTestHome, moveAside, REAL_SERVER_PORT, start, stop, testServerPaths } from "./test-server";

export type { StandInInput };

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
  /** FR136: the owner's real server, for the read-only busy check (GET only). Absent: nothing is sent to it. */
  realServer?: { baseUrl: string; token: string };
  /** Milliseconds between looks at the real server, while waiting and during the run; default 30000. */
  realPollMs?: number;
  /** FR198: resume a restored run instead of starting a new one: no project, feature, questions or plan approval; the rewound job is resumed and the rest driven as usual. */
  resume?: { runId: string; featureId: string; point: ResumePoint; kept?: string[] };
  /** FR225: asks a fresh stand-in session for the owner to pick an option of a job's task question. Absent: the runner does not answer task questions. Throws when it gives no usable choice. */
  standIn?: (input: StandInInput) => Promise<{ choice: number; reason: string }>;
  /** FR228 (3): before the project is made, look at GET /v1/jobs and fail the run at once when any job holds the queue. Default off (the stand-in tests send exact request lists). */
  queueCheck?: boolean;
}

/** FR225: one task question the stand-in answered for the owner. */
export interface HelpedAnswer {
  job: string;
  /** The task's number, 1-based. */
  task: number;
  question: string;
  options: string[];
  choice: number;
  option: string;
  reason: string;
}

export interface RunResult {
  pass: boolean;
  /** One plain sentence: what the run ended on. */
  reason: string;
  featureId?: string;
  requests: RequestLogEntry[];
  /** FR225: the task questions the stand-in answered; any makes the run a fail. */
  helped?: HelpedAnswer[];
}

/** FR225: at most this many task questions are answered by the stand-in in one run. */
export const MAX_HELPED_ANSWERS = 3;
const STAND_IN_FAILURE_CHARS = 2000;
const STAND_IN_TIME_LIMIT_MS = 5 * 60 * 1000;

/** FR225: the job's recent failure for the stand-in: the last failed check of the question's task (else of any task) and its trimmed output, cut to a bounded length. */
export function recentFailureText(job: any, task: number): string {
  const failed = ((job?.checks ?? []) as Array<{ task: number | null; check: string; output?: string; exit_status: number }>).filter((c) => c.exit_status !== 0);
  const found = [...failed].reverse().find((c) => c.task === task) ?? failed[failed.length - 1];
  if (!found) return "";
  return `check ${found.check}${found.task === null ? "" : ` (task ${found.task + 1})`} failed: ${found.output ?? ""}`.slice(0, STAND_IN_FAILURE_CHARS);
}

/** FR225: the default stand-in: one fresh headless claude session (time limited), its reply parsed; throws when there is no usable choice. */
export async function defaultStandIn(input: StandInInput): Promise<{ choice: number; reason: string }> {
  const command = standInCommand(input, { repoRoot: REPO_ROOT });
  const proc = Bun.spawn([command.cmd, ...command.args], { cwd: command.cwd, env: command.env, stdin: "ignore", stdout: "pipe", stderr: "ignore" });
  const timer = setTimeout(() => proc.kill(), STAND_IN_TIME_LIMIT_MS);
  try {
    const output = await new Response(proc.stdout).text();
    await proc.exited;
    const reply = parseStandInReply(output, input.options.length);
    if (!reply) throw new Error("the stand-in gave no usable choice");
    return reply;
  } finally {
    clearTimeout(timer);
  }
}

const REPO_ROOT = resolve(import.meta.dir, "..", "..");
const RESPONSE_EXCERPT = 2000;

/** FR144: the owner's answer to a package request: allow the project language's own registry (npm for TypeScript, pypi for Python), refuse any other. */
export function packageAnswerFor(language: string | undefined, registry: string | undefined): "allow" | "refuse" {
  return (language === "typescript" && registry === "npm") || (language === "python" && registry === "pypi") ? "allow" : "refuse";
}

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
const DEFAULT_REAL_POLL_MS = 30000;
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

/**
 * FR136: whether the owner's real server is busy, from its job list and feature list. A job running or clarifying and a feature asking
 * or planning mean the model is working; every other state is idle. Returns a short plain description, or undefined when idle.
 */
export function realServerBusy(jobs: Array<{ id: string; state: string }>, features: Array<{ id: string; state: string }>): string | undefined {
  const job = jobs.find((j) => j.state === "running" || j.state === "clarifying");
  if (job) return `job ${job.id} is ${job.state}`;
  const feature = features.find((f) => f.state === "asking" || f.state === "planning");
  return feature ? `feature ${feature.id} is ${feature.state}` : undefined;
}

class RunFailed extends Error {}

/** FR138: the feature of the given name from a test features file ({"features": [...]}). Throws, naming the name and the names in the file, when there is none. */
export function featureFromFile(path: string, name: string): FeatureDefinition {
  const file = JSON.parse(readFileSync(path, "utf8")) as { features?: unknown };
  if (!Array.isArray(file?.features)) throw new Error(`${path} has no "features" list`);
  for (const entry of file.features as any[]) {
    if (typeof entry?.name !== "string" || entry.name === "") throw new Error(`${path} has a feature with no name`);
    if (entry.language !== "typescript" && entry.language !== "python") throw new Error(`feature ${entry.name} in ${path} needs a language of "typescript" or "python"`);
    if (typeof entry.request !== "string" || entry.request.trim() === "") throw new Error(`feature ${entry.name} in ${path} has no request`);
  }
  const features = file.features as FeatureDefinition[];
  const found = features.find((f) => f.name === name);
  if (!found) throw new Error(`no feature named "${name}" in ${path}; the features there are: ${features.map((f) => f.name).join(", ")}`);
  return found;
}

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

/** The shape the server gives a red_test_dispute_decided detail: the task, the locked test, the decider and the outcome before its first colon. */
const DISPUTE_DETAIL = /^task (\d+): the dispute of the locked test (.+?) was decided by (.+?) \((wrong|right|undecided|unreadable verdict):/;

/** FR223 (2): one report line per red_test_dispute_decided event of the jobs, in job order then event order; a detail not in that shape is listed raw. */
export function disputeLines(jobRecords: Iterable<[string, unknown]>): string[] {
  return [...jobRecords].flatMap(([id, record]) => {
    const events: unknown = (record as any)?.events;
    if (!Array.isArray(events)) return [];
    return events
      .filter((e) => e?.kind === "red_test_dispute_decided")
      .map((e) => {
        const match = DISPUTE_DETAIL.exec(String(e.detail));
        return match ? `- ${id}: task ${match[1]}, test ${match[2]}, decided by ${match[3]}, outcome ${match[4]}` : `- ${id}: ${e.detail}`;
      });
  });
}

/** The off-limits event kinds the run report lists (FR243 (5)). */
const OFF_LIMITS_KINDS = new Set(["off_limits_block", "off_limits_repair", "off_limits_decision", "off_limits_file_changed"]);

/** FR243 (5): one report line per off-limits block, repair, decision or file-changed event of the jobs, in job order then event order; a detail that is not a string is listed as empty. */
export function offLimitsLines(jobRecords: Iterable<[string, unknown]>): string[] {
  return [...jobRecords].flatMap(([id, record]) => {
    const events: unknown = (record as any)?.events;
    if (!Array.isArray(events)) return [];
    return events
      .filter((e) => OFF_LIMITS_KINDS.has(e?.kind))
      .map((e) => `- ${id}: ${e.kind}: ${typeof e.detail === "string" ? e.detail : ""}`);
  });
}

/** FR228 (3): the same states as holdsQueue in server/src/jobs/jobQueue.ts (the script does not import server internals). FR229: shared with the driver, which imports it from here; there is no second copy. */
export const holdsQueue = (j: { state?: string; waiting_for?: string | null }): boolean =>
  j.state === "running" ||
  j.state === "interrupted" ||
  j.state === "stopped" ||
  (j.state === "waiting_for_you" && (j.waiting_for === "package" || j.waiting_for === "library_step" || j.waiting_for === "task_question"));

/**
 * FR229 / FR231: other projects (not `ownProject`) with a job in `jobsDir` that holds the test server's queue, by project name, with
 * the first holding job's id and state. Reads the job files, so it works while the test server is stopped. Used by the driver and by resumeRun.
 */
export function queueHoldersIn(jobsDir: string, ownProject: string): Array<{ project: string; id: string; state: string }> {
  let names: string[];
  try {
    names = readdirSync(jobsDir).filter((n) => n.endsWith(".json")).sort();
  } catch {
    return [];
  }
  const found = new Map<string, { project: string; id: string; state: string }>();
  for (const n of names) {
    try {
      const j = JSON.parse(readFileSync(join(jobsDir, n), "utf8"));
      if (typeof j?.project !== "string" || j.project === ownProject || found.has(j.project) || !holdsQueue(j)) continue;
      found.set(j.project, { project: j.project, id: String(j.id ?? n.replace(/\.json$/, "")), state: String(j.state) });
    } catch {
      // unreadable or invalid: skipped
    }
  }
  return [...found.values()].sort((a, b) => (a.project < b.project ? -1 : a.project > b.project ? 1 : 0));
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
  /** FR228 (4): the current job's last reply, so a stall can say what a queued job waited behind. */
  let currentJob: any;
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
  /** FR136: the plain-words log, the requests sent to the real server, and what the report says about it. */
  const runnerLog: string[] = [];
  const say = (text: string) => runnerLog.push(`${new Date().toISOString()} ${text}`);
  const realLog: Array<{ method: string; path: string; status: number; at: string }> = [];
  const realPollMs = opts.realPollMs ?? DEFAULT_REAL_POLL_MS;
  let realStatus = opts.realServer ? "could not be checked before the run started" : "not checked";
  let lastRealCheck = 0;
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
      // FR168: the server answers a name it already has with name_taken; the project is then left over from an earlier run.
      const leftover = method === "POST" && path === "/v1/projects" && res.status === 409 && json?.error === "name_taken";
      const note = leftover ? "; a project with this name was left over from an earlier run; the test server was not cleared" : "";
      throw new RunFailed(`${method} ${path} was refused with ${res.status}: ${said}${note}`);
    }
    return json;
  }

  /** One look at the real server: GET only. Returns what makes it busy, or undefined when idle; throws RunFailed when it cannot be read. */
  async function checkRealServer(): Promise<string | undefined> {
    const real = opts.realServer!;
    const get = async (path: string): Promise<any> => {
      let status = 0;
      try {
        const res = await fetch(`${real.baseUrl.replace(/\/+$/, "")}${path}`, { method: "GET", headers: { authorization: `Bearer ${real.token}` } });
        status = res.status;
        if (!res.ok) throw new RunFailed(`the owner's real server answered ${res.status} to GET ${path}, so it cannot be told whether it is busy`);
        return await res.json();
      } catch (error) {
        if (error instanceof RunFailed) throw error;
        throw new RunFailed(`the owner's real server could not be reached (GET ${path}): ${error instanceof Error ? error.message : String(error)}`);
      } finally {
        realLog.push({ method: "GET", path, status, at: new Date().toISOString() });
      }
    };
    const jobs = await get("/v1/jobs");
    const features = await get("/v1/features");
    lastRealCheck = Date.now();
    return realServerBusy(jobs?.jobs ?? [], features?.features ?? []);
  }

  /** Before the run: wait, polling, until the real server is idle. An unreachable real server is never taken as idle. */
  async function waitForRealServer(): Promise<void> {
    let waited = false;
    for (;;) {
      const busy = await checkRealServer();
      if (!busy) break;
      waited = true;
      say(`waiting: the owner's real server is busy (${busy})`);
      if (Date.now() > deadline) throw new RunFailed(`the owner's real server stayed busy (${busy}) past the run's time ceiling`);
      await pause(realPollMs);
    }
    say(waited ? "the owner's real server is idle; starting the run" : "the owner's real server is idle; starting the run (it was never busy)");
    realStatus = "stayed idle during the run";
  }

  /** During the run, at most once per realPollMs: looks again (GET only) and notes the first time it was busy. A look that fails is logged only. */
  async function watchRealServer(): Promise<void> {
    if (!opts.realServer || Date.now() - lastRealCheck < realPollMs) return;
    try {
      const busy = await checkRealServer();
      if (busy && !realStatus.startsWith("became busy")) {
        const at = new Date().toISOString();
        realStatus = `became busy during the run (${busy}, at ${at})`;
        say(`the owner's real server became busy (${busy})`);
      }
    } catch (error) {
      lastRealCheck = Date.now();
      say(error instanceof Error ? error.message : String(error));
    }
  }

  const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
  /** What was already sent, so one poll never repeats a request the server has already taken. */
  const approvedProposals = new Set<string>();
  /** FR144: the package requests already answered ("job:request number"), and the report lines naming each. */
  const answeredPackages = new Set<string>();
  const packageLog: string[] = [];
  /** FR161: the job question rounds already answered ("job:number of questions"), and the report lines naming each answer. */
  const answeredJobQuestions = new Set<string>();
  const jobQuestionLog: string[] = [];
  /** FR225: the task questions the stand-in answered, and the ones already taken ("job:asked at"). */
  const helped: HelpedAnswer[] = [];
  const answeredTaskQuestions = new Set<string>();
  const signedOff = new Set<string>();
  let answeredRounds = 0;
  let lastAnsweredRound = 0;

  async function run(): Promise<RunResult> {
    if (opts.realServer) await waitForRealServer();
    let fid: string;
    const resume = opts.resume;
    if (resume) {
      featureId = resume.featureId;
      fid = featureId;
      const restored = await call("GET", `/v1/features/${fid}`);
      const listed = await call("GET", "/v1/projects");
      projectFolder = ((listed?.projects ?? []) as Array<{ name: string; folder?: string }>).find((p) => p.name === restored?.project)?.folder;
      enter("jobs");
      if (resume.kept) say(`kept: ${resume.kept.join("; ")}`);
      say(`resumed from run ${resume.runId} at job ${resume.point.jobIndex} task ${resume.point.task}`);
      await call("POST", `/v1/jobs/${resume.point.jobId}/resume`, {});
    } else {
      if (opts.queueCheck) {
        const listed = await call("GET", "/v1/jobs");
        const holder = ((listed?.jobs ?? []) as Array<{ id: string; project: string; state: string; waiting_for?: string | null }>).find(holdsQueue);
        if (holder) {
          const where = holder.state === "waiting_for_you" && holder.waiting_for ? `${holder.state} (${holder.waiting_for})` : holder.state;
          throw new RunFailed(`the test server was not cleared: job ${holder.id} of project ${holder.project} is ${where} and holds the queue`);
        }
      }
      const made = await call("POST", "/v1/projects", { name: opts.feature.name, language: opts.feature.language });
      const project: string = made.project.name;
      projectFolder = made.project.folder;
      enter("questions");
      const created = await call("POST", "/v1/features", { project, description: opts.feature.request });
      featureId = created.id as string;
      fid = featureId;
    }
    lastChangeAt = Date.now();

    for (;;) {
      if (Date.now() > deadline) throw new RunFailed("the run took longer than its time ceiling");
      if (Date.now() - lastChangeAt > stallMs) {
        // FR228 (4): a job still queued says what it waits behind.
        const because = currentJob?.state === "queued" && typeof currentJob.waiting_to_start_because === "string" ? currentJob.waiting_to_start_because.trim() : "";
        throw new RunFailed(`nothing in the feature's or current job's record changed for ${describeDuration(stallMs)}${because ? `; the job was waiting to start because ${because}` : ""}`);
      }
      await watchRealServer();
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
    currentJob = job;
    const jobFailure = failureFor("job", job);
    if (jobFailure) {
      failedJob = id;
      throw new RunFailed(jobFailure);
    }
    if (job.state === "waiting_for_you") {
      if (job.waiting_for === "package") {
        await answerPackage(id, job);
        return;
      }
      if (job.waiting_for === "answers") {
        await answerJobQuestions(id, job);
        return;
      }
      if (job.waiting_for === "task_question" && opts.standIn) {
        await answerTaskQuestion(id, job, opts.standIn);
        return;
      }
      if (job.waiting_for !== "approval") throw new RunFailed(`job ${id} is waiting for ${job.waiting_for}, which the runner does not answer${job.waiting_for === "task_question" && helped.length >= MAX_HELPED_ANSWERS ? ` (the run already had ${MAX_HELPED_ANSWERS} helped answers)` : ""}`);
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

  /** FR144: answers the newest package request with no decision yet, once, the way the owner would, and says so in the log and report. */
  async function answerPackage(id: string, job: any): Promise<void> {
    const pending = [...(job.package_requests ?? [])].reverse().find((r: any) => !r.decision);
    if (!pending) return;
    const key = `${id}:${pending.n}`;
    if (answeredPackages.has(key)) return;
    answeredPackages.add(key);
    const answer = packageAnswerFor(opts.feature.language, pending.registry);
    const text = `job ${id} asked for package ${pending.registry} ${pending.package}@${pending.version} (${pending.reason})`;
    say(`${text}; the runner ${answer === "allow" ? "allowed" : "refused"} it`);
    packageLog.push(`- job ${id}, request ${pending.n}: ${pending.registry} ${pending.package}@${pending.version} (${pending.reason}): ${answer === "allow" ? "allowed" : "refused"}`);
    await call("POST", `/v1/jobs/${id}/package/${answer}`, {});
  }

  /** FR161: answers a job's own questions once per waiting round, each with the option marked suggested (else the first), and says so in the log and report. */
  async function answerJobQuestions(id: string, job: any): Promise<void> {
    const questions: Array<{ text?: string; question?: string; options: Array<{ label: string; suggested: boolean }> }> = job.questions ?? [];
    const key = `${id}:${questions.length}`;
    if (answeredJobQuestions.has(key)) return;
    answeredJobQuestions.add(key);
    const answers = questions.map((q, n) => {
      const found = (q.options ?? []).findIndex((o) => o.suggested === true);
      const option = found >= 0 ? found : 0;
      const label = q.options?.[option]?.label ?? "";
      const wording = q.text ?? q.question;
      say(`job ${id} asked question ${n} "${wording}"; the runner picked option ${option} "${label}"`);
      jobQuestionLog.push(`- job ${id}, question ${n} "${wording}": option ${option} "${label}"`);
      return { question: n, option };
    });
    await call("POST", `/v1/jobs/${id}/answers`, { answers });
  }

  /** FR225: asks a fresh stand-in for the owner to pick an option of the job's pending task question, once, and sends the choice; the run is then a fail. */
  async function answerTaskQuestion(id: string, job: any, standIn: NonNullable<RunnerOptions["standIn"]>): Promise<void> {
    const pending = job.task_question;
    if (!pending || pending.decision) return;
    const key = `${id}:${pending.at}`;
    if (answeredTaskQuestions.has(key)) return;
    if (helped.length >= MAX_HELPED_ANSWERS) {
      failedJob = id;
      throw new RunFailed(`job ${id} is waiting for task_question, which the runner does not answer (the run already had ${MAX_HELPED_ANSWERS} helped answers)`);
    }
    answeredTaskQuestions.add(key);
    const options: string[] = pending.options ?? [];
    let reply: { choice: number; reason: string };
    try {
      reply = await standIn({ jobId: id, task: pending.task + 1, question: pending.question, options, recentFailure: recentFailureText(job, pending.task) });
    } catch (error) {
      failedJob = id;
      throw new RunFailed(`job ${id} is waiting for task_question and the stand-in gave no usable choice: ${error instanceof Error ? error.message : String(error)}`);
    }
    const answer: HelpedAnswer = { job: id, task: pending.task + 1, question: pending.question, options, choice: reply.choice, option: options[reply.choice] ?? "", reason: reply.reason };
    helped.push(answer);
    say(`job ${id} asked task question "${answer.question}" (task ${answer.task}); the stand-in chose ${answer.choice} "${answer.option}": ${answer.reason}`);
    await call("POST", `/v1/jobs/${id}/task-question`, { choice: reply.choice });
  }

  /** FR260: what is wrong with a job record that claims to have ended already done, or "" when it agrees. */
  function alreadyDoneProblem(job: any): string {
    if (!Array.isArray(job?.events) || !job.events.some((e: any) => e?.kind === "already_done")) return "has no already_done event";
    if (job.sign_off) return "has a sign-off";
    if (Array.isArray(job.decisions) && job.decisions.some((d: any) => d?.kind === "approve")) return "has an approve decision";
    if (job.state !== "approved") return `is in state ${job.state}, not approved`;
    return "";
  }

  async function finish(feature: any): Promise<RunResult> {
    const planned: number = feature.plan?.jobs?.length ?? 0;
    const jobs = (feature.jobs ?? []) as Array<{ id: string; outcome?: string }>;
    if ((feature.skipped_jobs ?? []).length > 0) throw new RunFailed(`the feature is done but jobs ${feature.skipped_jobs.join(", ")} were skipped`);
    if (planned === 0 || jobs.length !== planned) throw new RunFailed(`the feature is done but ${jobs.length} of ${planned} planned jobs were made`);
    const alreadyDone: string[] = [];
    for (const entry of jobs) {
      if (entry.outcome !== "approved" && entry.outcome !== "already_done") throw new RunFailed(`the feature is done but job ${entry.id} is ${entry.outcome ?? "not approved"}`);
      const job = await call("GET", `/v1/jobs/${entry.id}`);
      noteJobDone(entry.id);
      if (entry.outcome === "already_done") {
        // FR260: accepted only when the job's own record agrees that earlier work had already done it.
        const problem = alreadyDoneProblem(job);
        if (problem) throw new RunFailed(`the feature is done but job ${entry.id} is already_done and its record ${problem}`);
        alreadyDone.push(entry.id);
      }
      if (job.state !== "approved") throw new RunFailed(`the feature is done but job ${entry.id} is ${job.state}`);
    }
    if (alreadyDone.length > 0) {
      const approvedCount = jobs.length - alreadyDone.length;
      if (approvedCount < 1) throw new RunFailed(`the feature is done but ${alreadyDone.length === 1 ? "its only job was" : "every job was"} already done by earlier work and no job was approved`);
      const runs = ((feature.check_runs ?? []) as Array<{ after_job: number; passed: number; total: number }>).filter((c) => typeof c?.after_job === "number");
      const last = runs.reduce<(typeof runs)[number] | undefined>((a, c) => (a === undefined || c.after_job > a.after_job ? c : a), undefined);
      if (!last) throw new RunFailed(`the feature is done but ${alreadyDone.length} job${alreadyDone.length === 1 ? " was" : "s were"} already done by earlier work and the feature has no check run`);
      if (!(last.total > 0 && last.passed === last.total)) throw new RunFailed(`the feature is done but ${alreadyDone.length} job${alreadyDone.length === 1 ? " was" : "s were"} already done by earlier work and the last check run passed ${last.passed} of ${last.total}`);
      return { pass: true, reason: `the feature is done with ${approvedCount} approved, ${alreadyDone.length} already done by earlier work (${alreadyDone.map((id) => `job ${id}`).join(", ")}), and the last check run passed ${last.passed} of ${last.total}`, featureId, requests };
    }
    return { pass: true, reason: `the feature is done with all ${planned} planned jobs approved`, featureId, requests };
  }

  let result: RunResult;
  try {
    result = await run();
  } catch (error) {
    const reason = error instanceof RunFailed ? error.message : `the runner could not reach the server: ${error instanceof Error ? error.message : String(error)}`;
    result = { pass: false, reason, featureId, requests };
    say(`the run failed: ${reason}`);
  }
  // FR225: any helped answer makes the run a fail, whatever else happened.
  if (helped.length > 0) {
    result.helped = [...helped];
    if (result.pass) {
      result.pass = false;
      result.reason = `the feature reached done with all jobs approved but ${helped.length} task question${helped.length === 1 ? " was" : "s were"} answered by the stand-in`;
    }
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
    /** FR197 (3): each red_out_of_task_warning event of the run's jobs, in job order then event order; a record with no events array has none. */
    const warnings = [...jobRecords].flatMap(([id, record]) => {
      const events: unknown = (record as any)?.events;
      return Array.isArray(events) ? events.filter((e) => e?.kind === "red_out_of_task_warning").map((e) => `- ${id}: ${e.detail}`) : [];
    });
    const disputes = disputeLines(jobRecords);
    /** FR243 (5): the off-limits blocks, repairs, decisions and file changes of the run's jobs, from their job events. */
    const offLimits = offLimitsLines(jobRecords);
    const report = [
      `# End-to-end run: ${name}`,
      "",
      `- Feature: ${name}${outcome.featureId ? ` (feature ${outcome.featureId})` : ""}`,
      `- Code commit: ${commit.trim()}`,
      ...(opts.resume ? [`- Resumed from: ${opts.resume.runId} at job ${opts.resume.point.jobIndex} task ${opts.resume.point.task}`] : []),
      `- Result: ${outcome.pass ? "PASS" : helped.length > 0 ? `FAIL (helped ${helped.length})` : "FAIL"}`,
      `- Where it stopped: ${outcome.pass ? "it did not stop early; the feature reached done" : `${stageName === "jobs" ? "while the jobs were running" : `in the ${stageName} stage`}${failedJob ? `, at job ${failedJob}` : ""}, with the feature in state "${lastState}"`}`,
      `- The server's reason: ${outcome.pass ? "done" : outcome.reason}`,
      `- The owner's real server: ${realStatus}`,
      `- Summary: ${outcome.reason}`,
      "",
      "## How long each stage took",
      "",
      ...stages.map((s) => `- ${s.name}: ${seconds(s.ms)}`),
      `- total: ${seconds(total)}`,
      "",
      "## Package requests",
      "",
      ...(packageLog.length > 0 ? packageLog : ["- none"]),
      "",
      "## Job questions",
      "",
      ...(jobQuestionLog.length > 0 ? jobQuestionLog : ["- none"]),
      "",
      "## Helped answers",
      "",
      ...(helped.length > 0 ? helped.map((h) => `- job ${h.job}, task ${h.task}, question "${h.question}", options [${h.options.join(" | ")}]: chose ${h.choice} "${h.option}" — ${h.reason}`) : ["- none"]),
      "",
      ...(warnings.length > 0 ? ["## Out-of-task warnings", "", ...warnings, ""] : []),
      ...(disputes.length > 0 ? ["## Red-test disputes", "", ...disputes, ""] : []),
      ...(offLimits.length > 0 ? ["## Off-limits blocks and decisions", "", ...offLimits, ""] : []),
      "## Jobs",
      "",
      ...(jobRecords.size > 0 ? [...jobRecords.keys()].map((id) => `- ${id}`) : ["- none"]),
      "",
    ].join("\n");
    writeFileSync(join(dir, "report.md"), report);
    if (featureRecord !== undefined) writeFileSync(join(dir, "feature.json"), JSON.stringify(featureRecord, null, 2) + "\n");
    for (const [id, record] of jobRecords) writeFileSync(join(dir, "jobs", `${id}.json`), JSON.stringify(record, null, 2) + "\n");
    writeFileSync(join(dir, "requests.jsonl"), requests.map((r) => JSON.stringify(r)).join("\n") + (requests.length > 0 ? "\n" : ""));
    writeFileSync(join(dir, "runner.log"), runnerLog.join("\n") + (runnerLog.length > 0 ? "\n" : ""));
    if (opts.realServer) writeFileSync(join(dir, "real-server.jsonl"), realLog.map((r) => JSON.stringify(r)).join("\n") + (realLog.length > 0 ? "\n" : ""));
    writeFileSync(join(dir, "git-log.txt"), projectFolder ? gitOutput(["-C", projectFolder, "log"]) : "The project was not made, so there is no git log.\n");
  }
}

/** The id of the feature (in the home's saved features) whose jobs include `jobId`; undefined when none does. */
function featureIdOfJob(home: string, jobId: string): string | undefined {
  const dir = testServerPaths(home).features;
  if (!existsSync(dir)) return undefined;
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".json")).sort()) {
    try {
      const record = JSON.parse(readFileSync(join(dir, file), "utf8"));
      if (typeof record?.id === "string" && Array.isArray(record.jobs) && record.jobs.some((j: any) => j?.id === jobId)) return record.id;
    } catch {
      // unreadable: not this one
    }
  }
  return undefined;
}

/**
 * FR198: resumes a saved run. Stops the test server (never overriding a refusal), restores and rewinds the checkpoint with
 * prepareResume, starts the server on the current code and drives the rest of the run. When the checkpoint cannot be resumed it
 * prints prepareResume's one plain line (prefixed "fresh run: ") and does an ordinary fresh run instead.
 */
export async function resumeRun(opts: {
  runId: string;
  home: string;
  port: number;
  evidenceRoot: string;
  realHome?: string;
  ollamaUrl?: string;
  runner: Omit<RunnerOptions, "resume" | "baseUrl" | "token">;
}): Promise<RunResult & { resumed: boolean; freshLine?: string }> {
  if (opts.port === REAL_SERVER_PORT) throw new Error(`refusing: port ${REAL_SERVER_PORT} is the real server's port`);
  const server = { home: opts.home, port: opts.port, realHome: opts.realHome, ollamaUrl: opts.ollamaUrl };
  const stopped = await stop(server);
  if (stopped.status === "refused") throw new Error(`the test server could not be stopped, so nothing was changed: ${stopped.reason}`);
  const prepared = prepareResume({ runId: opts.runId, home: opts.home, evidenceRoot: opts.evidenceRoot, project: opts.runner.feature.name, realHome: opts.realHome });
  const baseUrl = `http://127.0.0.1:${opts.port}`;
  const tokenOf = () => readFileSync(testServerPaths(opts.home).token, "utf8").trim();
  if (prepared.status === "ready") {
    await start(server);
    const featureId = featureIdOfJob(opts.home, prepared.point.jobId);
    if (!featureId) throw new Error(`the restored records hold no feature with job ${prepared.point.jobId}`);
    const result = await runFeature({ ...opts.runner, baseUrl, token: tokenOf(), resume: { runId: opts.runId, featureId, point: prepared.point, kept: prepared.kept } });
    return { ...result, resumed: true };
  }
  console.log(`fresh run: ${prepared.line}`);
  // A project still listed would make the fresh run's project creation fail; put it aside, under its own run id when that is known.
  const name = opts.runner.feature.name;
  const paths = testServerPaths(opts.home);
  let listed = false;
  try {
    listed = (JSON.parse(readFileSync(paths.projectsFile, "utf8"))?.projects ?? []).some((p: any) => p?.name === name);
  } catch {
    listed = false;
  }
  if (listed) {
    const live = liveRunId({ home: opts.home, evidenceRoot: opts.evidenceRoot, project: name });
    moveAside({ home: opts.home, realHome: opts.realHome, project: name, ...(live.status === "found" ? { runId: live.runId } : {}) });
  }
  // FR231 (1): another project's job that holds the queue would fail the fresh run's queue check; the server is stopped, so the job files are read.
  for (const h of queueHoldersIn(paths.jobs, name)) {
    moveAside({ home: opts.home, realHome: opts.realHome, project: h.project });
    console.log(`moved aside leftover queue holder: ${h.project} (job ${h.id}, ${h.state})`);
  }
  await start(server);
  const result = await runFeature({ ...opts.runner, baseUrl, token: tokenOf(), queueCheck: true });
  return { ...result, resumed: false, freshLine: prepared.line };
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
  const usage = "usage: e2e-runner.ts --base-url <url> (--token <t> | --token-file <path>) (--feature <feature.json> | --features <file> --name <name>) [--poll-ms <n>] [--max-ms <n>] [--stall-ms <n>] [--request-log <path>] [--out-dir <folder>] [--real-url <url> --real-token-file <path> [--real-poll-ms <n>]] [--queue-check]\n   or: e2e-runner.ts --resume-from <run id> [--home <dir>] [--port <n>] [--evidence-root <dir>] [--real-home <dir>] [--ollama-url <url>] (--feature <feature.json> | --features <file> --name <name>) [same options]";
  let name = "?";
  try {
    const resumeFrom = arg("--resume-from");
    const featureFile = arg("--feature");
    const featuresFile = arg("--features");
    const featureName = arg("--name");
    const tokenFile = arg("--token-file");
    const baseUrl = resumeFrom ? undefined : arg("--base-url");
    const token = resumeFrom ? undefined : arg("--token") ?? (tokenFile ? readFileSync(tokenFile, "utf8").trim() : undefined);
    if ((!resumeFrom && (!baseUrl || !token)) || (featureFile ? featuresFile !== undefined || featureName !== undefined : !featuresFile || !featureName)) throw new Error(usage);
    const realUrl = arg("--real-url");
    const realTokenFile = arg("--real-token-file");
    if (realUrl && !realTokenFile) throw new Error(usage);
    const realServer = realUrl && realTokenFile ? { baseUrl: realUrl, token: readFileSync(realTokenFile, "utf8").trim() } : undefined;
    if (featureName) name = featureName;
    const feature = featureFile ? (JSON.parse(readFileSync(featureFile, "utf8")) as FeatureDefinition) : featureFromFile(featuresFile!, featureName!);
    name = feature.name;
    const shared = {
      feature,
      pollMs: arg("--poll-ms") ? Number(arg("--poll-ms")) : undefined,
      maxMs: arg("--max-ms") ? Number(arg("--max-ms")) : undefined,
      stallMs: arg("--stall-ms") ? Number(arg("--stall-ms")) : undefined,
      outDir: arg("--out-dir"),
      realServer,
      realPollMs: arg("--real-poll-ms") ? Number(arg("--real-poll-ms")) : undefined,
      standIn: defaultStandIn,
    };
    let result: RunResult;
    if (resumeFrom) {
      const port = arg("--port") ? Number(arg("--port")) : DEFAULT_TEST_PORT;
      if (!Number.isInteger(port) || port <= 0 || port === REAL_SERVER_PORT) throw new Error(`--port must be a free test port, never ${REAL_SERVER_PORT}`);
      result = await resumeRun({
        runId: resumeFrom,
        home: arg("--home") ?? defaultTestHome(),
        port,
        evidenceRoot: resolve(arg("--evidence-root") ?? join(REPO_ROOT, ".harness", "evidence", "e2e")),
        realHome: arg("--real-home"),
        ollamaUrl: arg("--ollama-url"),
        runner: shared,
      });
    } else {
      result = await runFeature({ baseUrl: baseUrl!, token: token!, ...shared, queueCheck: process.argv.includes("--queue-check") });
    }
    const log = arg("--request-log");
    if (log) writeFileSync(log, JSON.stringify(result.requests, null, 2) + "\n");
    console.log(`${result.pass ? "PASS" : "FAIL"} ${name}${result.featureId ? ` (feature ${result.featureId})` : ""}: ${result.reason}`);
    process.exit(result.pass ? 0 : 1);
  } catch (error) {
    console.log(`FAIL ${name}: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}
