/**
 * End-to-end runner that plays the owner (FR135). Drives one test feature from a new empty project to the feature's done
 * state against a running server (normally the test server of FR134), by HTTP only and only through the routes the phone
 * uses: no screens, no server imports at run time, and never try again, re-plan, skip or stop.
 *
 * Usage (from server/):
 *   bun run scripts/e2e-runner.ts --base-url <url> (--token <t> | --token-file <path>) --feature <feature.json>
 *     [--poll-ms <n>] [--max-ms <n>] [--request-log <path>]
 * The feature file: {"name": "...", "language": "typescript", "request": "...", "answer": "optional short answer"}.
 * Prints one result line; exit 0 on pass, 1 on fail. --request-log writes every request made (method, path, status) as JSON.
 */
import { readFileSync, writeFileSync } from "node:fs";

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
}

export interface RunnerOptions {
  baseUrl: string;
  token: string;
  feature: FeatureDefinition;
  /** Milliseconds between polls of the server's state; default 2000. */
  pollMs?: number;
  /** Safety ceiling for the whole run in milliseconds; default 3 hours. */
  maxMs?: number;
}

export interface RunResult {
  pass: boolean;
  /** One plain sentence: what the run ended on. */
  reason: string;
  featureId?: string;
  requests: RequestLogEntry[];
}

const NO_PREFERENCE = "No preference";
const DEFAULT_POLL_MS = 2000;
const DEFAULT_MAX_MS = 3 * 60 * 60 * 1000;
/** Job states in which a job has stopped for good without being approved. */
const BAD_JOB_STATES = new Set(["stuck", "stopped", "interrupted", "not_agreed", "thrown_away"]);
/** Feature states in which the feature has stopped without being done. */
const BAD_FEATURE_STATES = new Set(["paused", "stopped", "not_agreed"]);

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
  const base = opts.baseUrl.replace(/\/+$/, "");
  let featureId: string | undefined;

  /** One request; records it, and fails the run when the server refuses it. */
  async function call(method: "GET" | "POST", path: string, body?: unknown): Promise<any> {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: { authorization: `Bearer ${opts.token}`, "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    requests.push({ method, path, status: res.status, body });
    const text = await res.text();
    let json: any;
    try {
      json = text === "" ? undefined : JSON.parse(text);
    } catch {
      json = undefined;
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
    const created = await call("POST", "/v1/features", { project, description: opts.feature.request });
    featureId = created.id as string;
    const fid = featureId;

    for (;;) {
      if (Date.now() > deadline) throw new RunFailed("the run took longer than its time ceiling");
      const feature = await call("GET", `/v1/features/${fid}`);
      const state: string = feature.state;

      if (state === "done") return finish(feature);
      if (BAD_FEATURE_STATES.has(state)) {
        throw new RunFailed(`the feature became ${state}${feature.pause_reason ? `: ${feature.pause_reason}` : ""}`);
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
          if (entry.outcome === "approved") continue;
          await tendJob(entry.id);
        }
      }
      await pause(pollMs);
    }
  }

  /** Looks at one job and does what the owner would: approve its checks, or sign it off. Fails the run when it cannot go on. */
  async function tendJob(id: string): Promise<void> {
    const job = await call("GET", `/v1/jobs/${id}`);
    if (BAD_JOB_STATES.has(job.state)) throw new RunFailed(`job ${id} became ${job.state}`);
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
      if (job.state !== "approved") throw new RunFailed(`the feature is done but job ${entry.id} is ${job.state}`);
    }
    return { pass: true, reason: `the feature is done with all ${planned} planned jobs approved`, featureId, requests };
  }

  try {
    return await run();
  } catch (error) {
    const reason = error instanceof RunFailed ? error.message : `the runner could not reach the server: ${error instanceof Error ? error.message : String(error)}`;
    return { pass: false, reason, featureId, requests };
  }
}

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

if (import.meta.main) {
  const usage = "usage: e2e-runner.ts --base-url <url> (--token <t> | --token-file <path>) --feature <feature.json> [--poll-ms <n>] [--max-ms <n>] [--request-log <path>]";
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
