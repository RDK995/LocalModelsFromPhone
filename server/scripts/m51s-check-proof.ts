/**
 * M51s check proof (AC51). Runs run 5's six jobs - and known-good versions of the same six requests - through the server's OWN
 * code for the scenario review (FR78 A), the step-definition review (FR78 B), the lint/typecheck step (FR79) and the red gate,
 * and writes every verdict and its reasons to an output directory.
 *
 * How: the real server and job manager are started in-process (as m51-live-jobs.ts and the http jobs tests do) with temporary
 * projects, jobs and worktrees folders, but their Ollama client points at a small "fixture-replay" proxy. The proxy answers the
 * job's `questions`, `proposal` and `step_definitions` model calls from the fixture (so the job reaches the checks with exactly
 * run 5's, or the known-good, content) and FORWARDS the scenario-review and step-definition-review calls (and every non-chat
 * Ollama call) unchanged to the real Ollama URL: the review prompts, schemas, model, num_ctx and think:false are the server's own.
 * The job model and num_ctx come from the server's normal config path (readJobModelConfig on PHONE_MODELS_JOB_MODEL_FILE or
 * ~/.phone-models/job-model.json, which is only read). The plan, worker and other calls that come after the checks are frozen are
 * not part of the proof: the proxy refuses them (HTTP 503) so the job ends stuck instead of spending the real model on them.
 * A replay list is used in order; once it is used up the last entry is repeated (the "model" insists on its answer), so a
 * rewrite loop keeps being checked by the server's own rules until the server gives up or moves on.
 *
 * Usage (from server/):
 *   bun run scripts/m51s-check-proof.ts [--ollama http://localhost:11434] [--out ../.harness/evidence/M51s] \
 *     [--set bad|good|both] [--job <id>] [--call-timeout-minutes 30] [--job-limit-minutes 120] [--poll-ms 2000]
 *     [--review-model <name>] [--review-think] [--review-num-predict N] [--review-num-ctx N]   (trial only: reroutes the two reviews)
 *     [--fixtures <dir>] [--jobs-from-fixtures] [--capture <dir>]                              (review bench: see below)
 * Review bench (server/scripts/review-bench*.ts): `--fixtures <dir>` reads fixtures from <dir> instead of fixtures/m51s;
 * a `bad/<job>.json` there is used instead of run 5's record (same shape as a good fixture, plus `request`, `project`,
 * `questions` and `answers` when there is no run 5 record for the job). `--jobs-from-fixtures` runs the jobs named by the
 * files in <dir>/good and <dir>/bad instead of the six run 5 jobs. `--capture <dir>` saves every forwarded review call to
 * <dir>/<set>/<job>/<call>-<n>.json: the request the server built, the request sent, the whole reply and thinking text
 * (teed from the stream as it passes, without holding it back from the server), done_reason, eval_count and wall time.
 * Output: <out>/<set>/<job>.json (verdicts, reasons, outputs), <out>/<set>/<job>.record.json (the whole job record),
 * <out>/summary.json and <out>/summary.md. Nothing is written outside <out> and the temporary folder, which is removed.
 * Exit: 0 when the run finished (whatever the verdicts), 2 on a tool error.
 */
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { createServer, setValidToken, type OllamaStateClient } from "../src/http/server";
import { OllamaClient } from "../src/ollama/client";
import { DEFAULT_JOB_MODEL_FILE, readJobModelConfig } from "../src/jobs/jobModel";
import { readChatStream, type ChatStreamResult } from "./review-bench-lib";

export const JOB_IDS = ["01-ts-farewell", "02-ts-greet-title", "03-ts-greet-hi-impossible", "04-py-farewell", "05-py-greet-shout", "06-py-greet-default"] as const;
export type ProofSet = "bad" | "good";
export const MIN_CALL_TIMEOUT_MS = 15 * 60 * 1000;
export const DEFAULT_CALL_TIMEOUT_MS = 30 * 60 * 1000;
export const DEFAULT_JOB_LIMIT_MS = 120 * 60 * 1000;
const END_STATES = new Set(["ready_for_sign_off", "stuck", "approved", "stopped", "interrupted", "not_agreed", "thrown_away"]);
const HERE = import.meta.dir;
export const DEFAULT_RECORDS_DIR = join(HERE, "..", "..", ".harness", "evidence", "M51", "run5", "records");
export const DEFAULT_FIXTURES_DIR = join(HERE, "fixtures", "m51s");
export const HOLDOUT_FIXTURES_DIR = join(HERE, "fixtures", "review-holdout");

/** Review bench: the jobs a fixtures folder names (the basenames of <dir>/good/*.json and <dir>/bad/*.json), sorted. */
export function listFixtureJobs(fixturesDir: string): string[] {
  const names = new Set<string>();
  for (const set of ["good", "bad"]) {
    const dir = join(fixturesDir, set);
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir)) if (f.endsWith(".json")) names.add(f.slice(0, -".json".length));
  }
  return [...names].sort();
}

export type CallClass = "questions" | "proposal" | "step_definitions" | "scenario_review" | "step_definition_review" | "other";

/** Tells the server's model calls apart by the JSON schema each one asks Ollama to answer in. */
export function classifyRequest(body: any): CallClass {
  const props = body?.format?.properties;
  if (!props || typeof props !== "object") return "other";
  if ("questions" in props) return "questions";
  if ("files" in props) return "step_definitions";
  if ("verdict" in props) {
    const key = props.reasons?.items?.properties;
    if (key && "step" in key) return "step_definition_review";
    if (key && "scenario" in key) return "scenario_review";
    return "other";
  }
  if ("scenarios" in props && "feature" in props) return "proposal";
  return "other";
}

/** What one job + set replays, and what the driver answers for the job. */
export interface Replay {
  job: string;
  set: ProofSet;
  project: "ts" | "py";
  request: string;
  /** The reply text to the `questions` call, and the owner's answers to those questions. */
  questions: string;
  answers: Array<{ question: number; option?: number; text?: string }>;
  /** The reply text to the `proposal` call. */
  proposal: string;
  /** Reply texts for the `step_definitions` calls, in order. */
  stepDefinitions: string[];
  /** Where each came from, for the output. */
  source: { proposal: string; step_definitions: string };
  notes: string[];
  /** Review bench fixtures only: what the two reviews should say (copied into the output as is). */
  expected?: unknown;
}

/** A fixture's questions as the reply text of the `questions` call: a reply string, a {questions} object or a bare list. */
function questionsText(q: unknown): string {
  if (typeof q === "string") return q;
  if (Array.isArray(q)) return JSON.stringify({ questions: q });
  return JSON.stringify(q);
}

export function loadReplay(job: string, set: ProofSet, recordsDir = DEFAULT_RECORDS_DIR, fixturesDir = DEFAULT_FIXTURES_DIR): Replay {
  const recordPath = join(recordsDir, `${job}.json`);
  const fixturePath = join(fixturesDir, set, `${job}.json`);
  // A bad set comes from a fixture when the fixtures folder has one (review bench), else from run 5's record as before.
  const badFromFixture = set === "bad" && existsSync(fixturePath);
  const hasRecord = existsSync(recordPath);
  const fixture: any = set === "good" || badFromFixture ? JSON.parse(readFileSync(fixturePath, "utf8")) : null;
  if (!hasRecord && !(fixture && typeof fixture.request === "string")) {
    throw new Error(`no run 5 record at ${recordPath} and no fixture with a request at ${fixturePath}`);
  }
  const record = hasRecord ? JSON.parse(readFileSync(recordPath, "utf8")) : {};
  const calls: any[] = record.model_calls ?? [];
  const questionsCall = calls.find((c) => c.step === "questions");
  const notes: string[] = [];
  const answers = ((fixture?.answers ?? record.answers ?? []) as any[]).map((a) => ({ question: a.question, ...(a.option !== undefined ? { option: a.option } : {}), ...(a.text !== undefined ? { text: a.text } : {}) }));
  const base = {
    job,
    set,
    project: (fixture?.project === "py" || fixture?.project === "ts" ? fixture.project : record.project === "m51-py" ? "py" : "ts") as "ts" | "py",
    request: (typeof fixture?.request === "string" ? fixture.request : record.request) as string,
    questions: fixture?.questions !== undefined ? questionsText(fixture.questions) : ((questionsCall?.reply as string | undefined) ?? JSON.stringify({ questions: [] })),
    answers,
    ...(fixture?.expected !== undefined ? { expected: fixture.expected } : {}),
  };
  if (set === "bad" && !badFromFixture) {
    const stepCalls = calls.filter((c) => c.step === "step_definitions");
    for (const c of stepCalls) if (c.reply_clipped) notes.push("a run 5 step-definition reply was clipped in the record, so its replay is cut off");
    // The proposal run 5 went on with (the approved one, which the step definitions were written for); jobs 05 and 06 had an owner-rejected proposals[0] first.
    const proposals: any[] = record.proposals ?? [];
    const chosen = Math.max(0, proposals.findIndex((p) => p.decision?.kind === "approved"));
    return {
      ...base,
      proposal: JSON.stringify(proposals[chosen].proposal),
      stepDefinitions: stepCalls.map((c) => c.reply as string),
      source: { proposal: `${recordPath} proposals[${chosen}].proposal`, step_definitions: `${recordPath} model_calls[step=step_definitions].reply (${stepCalls.length} replies)` },
      notes,
    };
  }
  return {
    ...base,
    proposal: JSON.stringify(fixture.proposal),
    stepDefinitions: (fixture.step_definitions as unknown[]).map((s) => JSON.stringify(s)),
    source: { proposal: `${fixturePath} proposal`, step_definitions: `${fixturePath} step_definitions (${(fixture.step_definitions as unknown[]).length} replies)` },
    notes,
  };
}

export interface ProxyCall {
  at: string;
  label: string;
  call: CallClass;
  action: "replayed" | "forwarded" | "refused";
  model?: string;
  think?: boolean;
  num_ctx?: number;
  /** Set when a review override rewrote the forwarded request: what Ollama was actually asked for. */
  forwarded_as?: { model: string; think: boolean | undefined; num_ctx?: number; num_predict?: number };
  /** Set in capture mode: the file the forwarded call was saved to. */
  captured_to?: string;
}

/** One forwarded review call as saved by capture mode (`--capture`). */
export interface CapturedCall {
  job: string;
  set: ProofSet;
  call: "scenario_review" | "step_definition_review";
  /** 1-based count of this call kind within this job and set. */
  n: number;
  /** Which replayed reply the job was working from when it asked: 1-based indexes into the fixture's lists (the last one repeats). */
  replay: { proposal: number; step_definitions: number };
  started_at: string;
  /** The /api/chat body exactly as the server built it, before any review override. */
  request_built: any;
  /** The body actually sent to Ollama (equal to request_built unless an override is in use). */
  request_sent: any;
}

/** One forwarded review call as saved: the metadata above plus the whole reply (content, thinking, done_reason, counts, wall time). */
export type CapturedCallFile = CapturedCall & ChatStreamResult;
type CaptureResult = ChatStreamResult;

/** Trial only: rewrites the two forwarded review calls (never the replayed or refused ones) to another model and/or thinking setting. */
export interface ReviewOverride {
  model?: string;
  think?: boolean;
  numPredict?: number;
  numCtx?: number;
}

export function applyReviewOverride(body: any, o: ReviewOverride | undefined): any {
  if (!o) return body;
  const options = { ...(body.options ?? {}) };
  if (o.numPredict !== undefined) options.num_predict = o.numPredict;
  if (o.numCtx !== undefined) options.num_ctx = o.numCtx;
  return { ...body, ...(o.model !== undefined ? { model: o.model } : {}), ...(o.think !== undefined ? { think: o.think } : {}), options };
}

export interface ReplayProxy {
  url: string;
  calls: ProxyCall[];
  /** Sets (or clears) what the proxy replays; the counters restart. */
  setPlan(plan: Replay | null): void;
  /** Capture mode: resolves once every captured call has been written (a teed stream may still be draining when a job ends). */
  flush(): Promise<void>;
  stop(): void;
}

function ndjson(model: string, content: string): Response {
  const line = {
    model,
    created_at: new Date().toISOString(),
    message: { role: "assistant", content },
    done: true,
    done_reason: "stop",
    total_duration: 1,
    load_duration: 0,
    prompt_eval_count: 1,
    prompt_eval_duration: 1,
    eval_count: Math.max(1, Math.ceil(content.length / 4)),
    eval_duration: 1,
  };
  return new Response(JSON.stringify(line) + "\n", { headers: { "Content-Type": "application/x-ndjson" } });
}

export function startReplayProxy(options: { upstream: string; callTimeoutMs: number; log?: (line: string) => void; reviewOverride?: ReviewOverride; captureDir?: string }): ReplayProxy {
  const upstream = options.upstream.replace(/\/$/, "");
  const calls: ProxyCall[] = [];
  let plan: Replay | null = null;
  const used: Record<string, number> = {};
  const log = options.log ?? (() => {});
  const pending = new Set<Promise<void>>();
  // Capture numbering is per set + job + call and is not reset by setPlan.
  const captureCounts: Record<string, number> = {};
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    idleTimeout: 0, // a 52 GB model can be silent for minutes while it reads the prompt
    async fetch(req) {
      const path = new URL(req.url).pathname;
      const text = req.method === "POST" ? await req.text() : undefined;
      const label = plan ? `${plan.job}/${plan.set}` : "(no job)";
      if (path === "/api/chat" && req.method === "POST") {
        let body: any = {};
        try {
          body = JSON.parse(text ?? "{}");
        } catch {}
        const call = classifyRequest(body);
        const entry: ProxyCall = { at: new Date().toISOString(), label, call, action: "refused", model: body.model, think: body.think, num_ctx: body.options?.num_ctx };
        calls.push(entry);
        if (plan && (call === "questions" || call === "proposal" || call === "step_definitions")) {
          const list = call === "questions" ? [plan.questions] : call === "proposal" ? [plan.proposal] : plan.stepDefinitions;
          const n = used[call] ?? 0;
          used[call] = n + 1;
          entry.action = "replayed";
          log(`${label}: replaying ${call} call ${n + 1}`);
          return ndjson(String(body.model ?? ""), list[Math.min(n, list.length - 1)] ?? "");
        }
        if (call === "scenario_review" || call === "step_definition_review") {
          entry.action = "forwarded";
          let sent = text;
          if (options.reviewOverride) {
            const rewritten = applyReviewOverride(body, options.reviewOverride);
            sent = JSON.stringify(rewritten);
            entry.forwarded_as = { model: rewritten.model, think: rewritten.think, num_ctx: rewritten.options?.num_ctx, num_predict: rewritten.options?.num_predict };
          }
          log(`${label}: forwarding ${call} call to ${upstream}${entry.forwarded_as ? ` as ${entry.forwarded_as.model} think:${entry.forwarded_as.think}` : ""}`);
          if (options.captureDir && plan) {
            const key = `${plan.set}/${plan.job}/${call}`;
            const n = (captureCounts[key] = (captureCounts[key] ?? 0) + 1);
            const file = join(options.captureDir, plan.set, plan.job, `${call}-${n}.json`);
            entry.captured_to = file;
            const served = (k: string, len: number) => Math.min(used[k] ?? 0, Math.max(1, len));
            const meta = {
              job: plan.job,
              set: plan.set,
              call,
              n,
              replay: { proposal: served("proposal", 1), step_definitions: served("step_definitions", plan.stepDefinitions.length) },
              started_at: new Date().toISOString(),
              request_built: body,
              request_sent: sent === text ? body : JSON.parse(sent ?? "{}"),
            };
            return forwardCaptured(upstream, path, req, sent, options.callTimeoutMs, (result) => {
              const write = result
                .then((r) => {
                  mkdirSync(dirname(file), { recursive: true });
                  const record: CapturedCallFile = { ...meta, ...r };
                  writeFileSync(file, JSON.stringify(record, null, 2) + "\n");
                })
                .catch((e) => log(`${label}: could not write capture ${file}: ${(e as Error).message}`));
              pending.add(write);
              void write.finally(() => pending.delete(write));
            });
          }
          return forward(upstream, path, req, sent, options.callTimeoutMs);
        }
        log(`${label}: refusing ${call} call (not part of the proof)`);
        return Response.json({ error: `m51s-check-proof: the ${call} model call is not part of the proof and is not answered` }, { status: 503 });
      }
      return forward(upstream, path, req, text, options.callTimeoutMs);
    },
  });
  return {
    url: `http://127.0.0.1:${server.port}`,
    calls,
    setPlan: (p) => {
      plan = p;
      for (const k of Object.keys(used)) delete used[k];
    },
    flush: async () => {
      for (let guard = 0; pending.size > 0 && guard < 1000; guard++) await Promise.all([...pending]);
    },
    stop: () => server.stop(true),
  };
}

async function forward(upstream: string, path: string, req: Request, text: string | undefined, timeoutMs: number): Promise<Response> {
  try {
    const res = await fetch(`${upstream}${path}${new URL(req.url).search}`, {
      method: req.method,
      headers: { "Content-Type": req.headers.get("content-type") ?? "application/json" },
      body: text,
      signal: AbortSignal.timeout(timeoutMs),
    });
    return new Response(res.body, { status: res.status, headers: { "Content-Type": res.headers.get("content-type") ?? "application/json" } });
  } catch (e) {
    return Response.json({ error: `m51s-check-proof: could not reach ${upstream}: ${(e as Error).message}` }, { status: 502 });
  }
}

/**
 * Like `forward`, but the reply stream is teed: one branch goes to the server untouched and at once, the other is read here
 * (NDJSON lines, or one JSON object) to collect the content, thinking and final counters. `onResult` gets a promise of them.
 */
async function forwardCaptured(upstream: string, path: string, req: Request, text: string | undefined, timeoutMs: number, onResult: (result: Promise<CaptureResult>) => void): Promise<Response> {
  const t0 = Date.now();
  const empty = { content: "", thinking: "", done_reason: null, eval_count: null, prompt_eval_count: null };
  let res: Response;
  try {
    res = await fetch(`${upstream}${path}${new URL(req.url).search}`, {
      method: req.method,
      headers: { "Content-Type": req.headers.get("content-type") ?? "application/json" },
      body: text,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (e) {
    const error = `m51s-check-proof: could not reach ${upstream}: ${(e as Error).message}`;
    onResult(Promise.resolve({ ...empty, status: null, wall_ms: Date.now() - t0, error }));
    return Response.json({ error }, { status: 502 });
  }
  const headers = { "Content-Type": res.headers.get("content-type") ?? "application/json" };
  if (!res.body) {
    onResult(Promise.resolve({ ...empty, status: res.status, wall_ms: Date.now() - t0, error: "no response body" }));
    return new Response(null, { status: res.status, headers });
  }
  const [toServer, toCapture] = res.body.tee();
  onResult(readChatStream(toCapture, res.status, t0));
  return new Response(toServer, { status: res.status, headers });
}

// ---------------------------------------------------------------------------------------------------- reading a job record

const attemptOf = (detail: string): number | null => {
  const m = /^attempt (\d+):/.exec(detail);
  return m ? Number(m[1]) : null;
};

/** Splits review model calls into reviews: a review's calls end at the first ok call or after `max` calls. */
function partitionReviewCalls(calls: any[], max = 3): any[][] {
  const out: any[][] = [];
  let cur: any[] = [];
  for (const c of calls) {
    cur.push(c);
    if (c.outcome === "ok" || cur.length >= max) {
      out.push(cur);
      cur = [];
    }
  }
  if (cur.length > 0) out.push(cur);
  return out;
}

const callView = (c: any) => ({ outcome: c.outcome, detail: c.detail ?? null, duration_ms: c.duration_ms, reply: c.reply ?? "" });

/** The verdicts, reasons and outputs of one finished job record, ready to write. */
export function extractVerdicts(job: any): Record<string, unknown> {
  const calls: any[] = job.model_calls ?? [];
  const events: any[] = job.events ?? [];
  const scenarioPartition = partitionReviewCalls(calls.filter((c) => c.step === "scenario_review"));
  const scenarioReviews = events
    .filter((e) => e.kind === "scenario_review")
    .map((e, i) => {
      const detail = String(e.detail);
      const verdict = detail.includes(": passed") ? "pass" : detail.includes("no valid verdict") ? "no valid verdict" : "fail";
      return { review: i + 1, verdict, event: detail, model_calls: (scenarioPartition[i] ?? []).map(callView) };
    });
  const stepReviewPartition = partitionReviewCalls(calls.filter((c) => c.step === "step_definition_review"));
  const stepReviewEvents = events.filter((e) => e.kind === "step_definition_review");
  const writerCalls = calls.filter((c) => c.step === "step_definitions");
  const attempts = writerCalls.map((c, i) => {
    const n = i + 1;
    const forAttempt = (kind: string) => events.filter((e) => e.kind === kind && attemptOf(String(e.detail)) === n);
    const tidy = forAttempt("step_file_checks")[0];
    const tidyDetail = tidy ? String(tidy.detail).replace(/^attempt \d+: /, "") : null;
    const reviewIndex = stepReviewEvents.findIndex((e) => attemptOf(String(e.detail)) === n);
    const reviewEvent = reviewIndex >= 0 ? stepReviewEvents[reviewIndex] : null;
    const gate = forAttempt("red_gate")[0];
    const fixed = tidyDetail?.startsWith("passed; safe fixes changed ") ? tidyDetail.slice("passed; safe fixes changed ".length).split(", ") : [];
    return {
      attempt: n,
      writer: { outcome: c.outcome, detail: c.detail ?? null, reply: c.reply ?? "" },
      redefinitions_removed: forAttempt("step_definitions_redefinitions_removed").map((e) => String(e.detail)),
      unused_imports_removed: forAttempt("step_definitions_unused_imports_removed").map((e) => String(e.detail)),
      rejected: forAttempt("step_definitions_rejected").map((e) => String(e.detail)),
      lint_typecheck: tidyDetail === null ? null : { result: tidyDetail.startsWith("passed") ? "passed" : "failed", fixed_automatically: fixed, sent_back: tidyDetail.startsWith("failed"), output: tidyDetail },
      step_definition_review:
        reviewEvent === null
          ? null
          : {
              verdict: String(reviewEvent.detail).includes("review: passed") ? "pass" : String(reviewEvent.detail).includes("no valid verdict") ? "no valid verdict" : "fail",
              event: String(reviewEvent.detail).replace(/^attempt \d+: review: /, ""),
              model_calls: (stepReviewPartition[reviewIndex] ?? []).map(callView),
            },
      red_gate: gate ? { result: String(gate.detail).replace(/^attempt \d+: /, "").startsWith("passed") ? "passed" : "failed", output: String(gate.detail).replace(/^attempt \d+: /, "") } : null,
    };
  });
  return {
    final_state: job.state,
    stuck: job.stuck ?? null,
    checks_frozen: events.some((e) => e.kind === "checks_frozen"),
    proposals: (job.proposals ?? []).map((p: any) => ({ n: p.n, review_objection: p.review_objection ?? null, plain_text: p.plain_text?.text ?? "" })),
    scenario_reviews: scenarioReviews,
    step_definition_attempts: attempts,
    model_calls_by_step: calls.reduce((acc: Record<string, number>, c) => ({ ...acc, [c.step]: (acc[c.step] ?? 0) + 1 }), {}),
  };
}

// ---------------------------------------------------------------------------------------------------- driving the server

export interface ProofOptions {
  ollamaUrl: string;
  outDir: string;
  set?: "bad" | "good" | "both";
  job?: string;
  recordsDir?: string;
  fixturesDir?: string;
  /** Path of the job model config file; defaults to PHONE_MODELS_JOB_MODEL_FILE or ~/.phone-models/job-model.json (read only). */
  jobModelFile?: string;
  callTimeoutMs?: number;
  jobLimitMs?: number;
  pollMs?: number;
  log?: (line: string) => void;
  /** Trial only (not part of the AC51 proof): send the two reviews to another model / thinking setting. */
  reviewOverride?: ReviewOverride;
  /** Review bench: run the jobs named by the fixtures folder's files instead of the six run 5 jobs. */
  jobsFromFixtures?: boolean;
  /** Review bench: save every forwarded review call under this folder. */
  captureDir?: string;
}

export interface ProofEntry {
  job: string;
  set: ProofSet;
  file: string;
  final_state: string;
  timed_out: boolean;
  error: string | null;
  scenario_review: string;
  lint_typecheck: string;
  step_definition_review: string;
  red_gate: string;
}

async function api(base: string, token: string, method: string, path: string, body?: unknown): Promise<{ status: number; body: any }> {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  try {
    return { status: res.status, body: JSON.parse(text) };
  } catch {
    return { status: res.status, body: text };
  }
}

const joinList = (xs: string[]) => (xs.length === 0 ? "-" : xs.join(" -> "));

function summarise(job: string, set: ProofSet, file: string, record: any, v: any, extra: { timed_out: boolean; error: string | null }): ProofEntry {
  return {
    job,
    set,
    file,
    final_state: record?.state ?? "error",
    timed_out: extra.timed_out,
    error: extra.error,
    scenario_review: joinList((v?.scenario_reviews ?? []).map((r: any) => r.verdict)),
    lint_typecheck: joinList((v?.step_definition_attempts ?? []).map((a: any) => (a.lint_typecheck ? `${a.lint_typecheck.result}${a.lint_typecheck.fixed_automatically.length ? " (fixed automatically)" : ""}` : "not run"))),
    step_definition_review: joinList((v?.step_definition_attempts ?? []).map((a: any) => a.step_definition_review?.verdict ?? "not run")),
    red_gate: joinList((v?.step_definition_attempts ?? []).map((a: any) => a.red_gate?.result ?? "not run")),
  };
}

export function renderSummary(entries: ProofEntry[], model: string, numCtx: number, startedAt: string, reviewOverride?: ReviewOverride): string {
  const lines = [
    "# M51s check proof",
    "",
    `Started ${startedAt}. Job model ${model}, num_ctx ${numCtx}. One cell per attempt, in order; "bad" is run 5's own content, "good" is a known-good fixture.`,
    ...(reviewOverride ? ["", `TRIAL, not the AC51 proof: both reviews were sent as ${JSON.stringify(reviewOverride)} instead of the job model's own settings.`] : []),
    "",
    "| job | set | final state | scenario review | lint/typecheck | step-definition review | red gate | detail |",
    "| --- | --- | --- | --- | --- | --- | --- | --- |",
    ...entries.map(
      (e) =>
        `| ${e.job} | ${e.set} | ${e.final_state}${e.timed_out ? " (timed out)" : ""}${e.error ? ` (${e.error.replace(/\|/g, "/")})` : ""} | ${e.scenario_review} | ${e.lint_typecheck} | ${e.step_definition_review} | ${e.red_gate} | ${e.set}/${e.job}.json |`
    ),
    "",
  ];
  return lines.join("\n");
}

function renderJobMarkdown(job: string, set: ProofSet, v: any): string {
  const lines = [`## ${job} (${set})`, "", `Final state: ${v.final_state}${v.stuck ? ` - ${v.stuck.reason}` : ""}. Checks frozen: ${v.checks_frozen}.`, ""];
  for (const r of v.scenario_reviews) lines.push(`- Scenario review ${r.review}: ${r.verdict}`, ...String(r.event).split("\n").slice(1).map((l: string) => `  - ${l}`));
  for (const a of v.step_definition_attempts) {
    lines.push(`- Step definitions attempt ${a.attempt}: writer ${a.writer.outcome}${a.writer.detail ? ` (${a.writer.detail})` : ""}`);
    if (a.lint_typecheck) lines.push(`  - lint/typecheck: ${a.lint_typecheck.result}${a.lint_typecheck.fixed_automatically.length ? `, fixed automatically: ${a.lint_typecheck.fixed_automatically.join(", ")}` : ""}${a.lint_typecheck.sent_back ? ", sent back" : ""}`);
    if (a.step_definition_review) lines.push(`  - step-definition review: ${a.step_definition_review.verdict}`, ...String(a.step_definition_review.event).split("\n").slice(1).map((l: string) => `    - ${l}`));
    if (a.red_gate) lines.push(`  - red gate: ${a.red_gate.result}`);
  }
  return lines.join("\n") + "\n";
}

export async function runProof(options: ProofOptions): Promise<{ entries: ProofEntry[]; model: string; numCtx: number }> {
  const log = options.log ?? ((line: string) => console.log(`${new Date().toISOString()} ${line}`));
  const recordsDir = options.recordsDir ?? DEFAULT_RECORDS_DIR;
  const fixturesDir = options.fixturesDir ?? DEFAULT_FIXTURES_DIR;
  const callTimeoutMs = options.callTimeoutMs ?? DEFAULT_CALL_TIMEOUT_MS;
  const jobLimitMs = options.jobLimitMs ?? DEFAULT_JOB_LIMIT_MS;
  const pollMs = options.pollMs ?? 2000;
  const sets: ProofSet[] = options.set === "bad" ? ["bad"] : options.set === "good" ? ["good"] : ["bad", "good"];
  const allJobs: string[] = options.jobsFromFixtures ? listFixtureJobs(fixturesDir) : [...JOB_IDS];
  if (allJobs.length === 0) throw new Error(`no fixture files under ${join(fixturesDir, "good")} or ${join(fixturesDir, "bad")}`);
  const jobs = options.job ? allJobs.filter((j) => j === options.job) : allJobs;
  if (jobs.length === 0) throw new Error(`unknown job "${options.job}"; the jobs are ${allJobs.join(", ")}`);

  const configPath = options.jobModelFile ?? (process.env.PHONE_MODELS_JOB_MODEL_FILE || DEFAULT_JOB_MODEL_FILE);
  const config = readJobModelConfig(configPath);
  if (!config.ok) throw new Error(config.reason);
  log(`job model in use: ${config.model} (num_ctx ${config.numCtx}) from ${configPath}; Ollama ${options.ollamaUrl}; call timeout ${Math.round(callTimeoutMs / 60000)} min`);

  const startedAt = new Date().toISOString();
  const base = mkdtempSync(join(tmpdir(), "m51s-proof-"));
  if (options.reviewOverride) log(`TRIAL review override: ${JSON.stringify(options.reviewOverride)} (records still name the job model; the proxy's forwarded_as is what ran)`);
  if (options.captureDir) log(`capturing every forwarded review call under ${options.captureDir}`);
  const proxy = startReplayProxy({ upstream: options.ollamaUrl, callTimeoutMs, log, reviewOverride: options.reviewOverride, captureDir: options.captureDir });
  const client = new OllamaClient(proxy.url);
  // No `version`: the pinned-version gate is the production server's concern and would make extra model calls; none of it is under test.
  const ollama: OllamaStateClient = {
    chat: (r, s, t) => client.chat(r, s, t),
    tags: () => client.tags(),
    ps: () => client.ps(),
    load: (n, o) => client.load(n, o),
    unload: (n) => client.unload(n),
    show: (n) => client.show(n),
  };
  const configFile = join(base, "projects.json");
  writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
  const token = `proof-${crypto.randomUUID()}`;
  setValidToken(token);
  const server = createServer({
    ollama,
    port: 0,
    projects: { configFile },
    jobs: { jobsDir: join(base, "jobs"), worktreesDir: join(base, "worktrees"), jobModel: config },
  });
  const url = `http://127.0.0.1:${server.port}`;
  const call = (method: string, path: string, body?: unknown) => api(url, token, method, path, body);

  mkdirSync(options.outDir, { recursive: true });
  const entries: ProofEntry[] = [];
  const projects = new Map<"ts" | "py", string>();
  try {
    for (const job of jobs) {
      for (const set of sets) {
        const label = `${job}/${set}`;
        const replay = loadReplay(job, set, recordsDir, fixturesDir);
        let name = projects.get(replay.project);
        if (!name) {
          name = `proof-${replay.project}`;
          log(`creating project ${name}`);
          const made = await call("POST", "/v1/projects", { name, language: replay.project === "ts" ? "typescript" : "python" });
          if (made.status !== 201) throw new Error(`creating project ${name} failed (HTTP ${made.status}: ${JSON.stringify(made.body)})`);
          projects.set(replay.project, name);
        }
        proxy.setPlan(replay);
        const callsBefore = proxy.calls.length;
        log(`${label}: starting`);
        let record: any = null;
        let timedOut = false;
        let error: string | null = null;
        try {
          const created = await call("POST", "/v1/jobs", { project: name, request: replay.request });
          if (created.status !== 201) throw new Error(`asking for the job failed (HTTP ${created.status}: ${JSON.stringify(created.body)})`);
          const id: string = created.body.id;
          const t0 = Date.now();
          let last = "";
          let answered = false;
          let approvedProposals = 0;
          for (;;) {
            const got = await call("GET", `/v1/jobs/${id}`);
            if (got.status !== 200) throw new Error(`reading the job failed (HTTP ${got.status})`);
            record = got.body;
            const note = `${record.state}/${record.waiting_for ?? "-"}/${record.stage ?? "-"}`;
            if (note !== last) {
              log(`${label}: ${note}`);
              last = note;
            }
            if (END_STATES.has(record.state)) break;
            if (record.state === "waiting_for_you") {
              if (record.waiting_for === "answers" && !answered) {
                const r = await call("POST", `/v1/jobs/${id}/answers`, { answers: replay.answers });
                if (r.status !== 200) throw new Error(`answering the questions failed (HTTP ${r.status}: ${JSON.stringify(r.body)})`);
                answered = true;
              } else if (record.waiting_for === "approval" && (record.proposals ?? []).length > approvedProposals) {
                // The proof wants the checks to run on exactly this proposal, so it is approved whatever the review said (the verdict is recorded).
                const r = await call("POST", `/v1/jobs/${id}/approve`);
                if (r.status === 200) approvedProposals = (record.proposals ?? []).length;
                else throw new Error(`approving the scenarios failed (HTTP ${r.status}: ${JSON.stringify(r.body)})`);
              } else if (record.waiting_for !== "answers" && record.waiting_for !== "approval") {
                error = `job waiting for ${record.waiting_for ?? "something unnamed"}, which the proof has no answer for`;
                await call("POST", `/v1/jobs/${id}/stop`);
                break;
              }
            }
            if (Date.now() - t0 > jobLimitMs) {
              timedOut = true;
              await call("POST", `/v1/jobs/${id}/stop`);
              break;
            }
            await Bun.sleep(pollMs);
          }
          const final = await call("GET", `/v1/jobs/${id}`);
          if (final.status === 200) record = final.body;
        } catch (e) {
          error = (e as Error).message;
          log(`${label}: FAILED ${error}`);
        }
        proxy.setPlan(null);
        const v: any = record ? extractVerdicts(record) : null;
        const dir = join(options.outDir, set);
        mkdirSync(dir, { recursive: true });
        const file = `${set}/${job}.json`;
        writeFileSync(
          join(options.outDir, file),
          JSON.stringify(
            {
              job,
              set,
              request: replay.request,
              project: name,
              model: config.model,
              num_ctx: config.numCtx,
              replay_source: replay.source,
              replay_notes: replay.notes,
              ...(replay.expected !== undefined ? { expected: replay.expected } : {}),
              timed_out: timedOut,
              error,
              model_calls_seen_by_proxy: proxy.calls.slice(callsBefore),
              ...(v ?? {}),
            },
            null,
            2
          ) + "\n"
        );
        if (record) writeFileSync(join(dir, `${job}.record.json`), JSON.stringify(record, null, 2) + "\n");
        if (v) writeFileSync(join(dir, `${job}.md`), renderJobMarkdown(job, set, v));
        const entry = summarise(job, set, file, record, v, { timed_out: timedOut, error });
        entries.push(entry);
        log(`${label}: ended ${entry.final_state}; scenario review ${entry.scenario_review}; lint/typecheck ${entry.lint_typecheck}; step review ${entry.step_definition_review}; red gate ${entry.red_gate}`);
        // Written after every job so a long run keeps what it has.
        writeFileSync(join(options.outDir, "summary.json"), JSON.stringify({ started_at: startedAt, model: config.model, num_ctx: config.numCtx, ollama: options.ollamaUrl, entries }, null, 2) + "\n");
        writeFileSync(join(options.outDir, "summary.md"), renderSummary(entries, config.model, config.numCtx, startedAt, options.reviewOverride));
      }
    }
  } finally {
    await proxy.flush();
    server.stop(true);
    proxy.stop();
    rmSync(base, { recursive: true, force: true });
  }
  return { entries, model: config.model, numCtx: config.numCtx };
}

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

if (import.meta.main) {
  try {
    const set = arg("--set") ?? "both";
    if (set !== "bad" && set !== "good" && set !== "both") throw new Error('--set must be "bad", "good" or "both"');
    const callMinutes = arg("--call-timeout-minutes") ? Number(arg("--call-timeout-minutes")) : DEFAULT_CALL_TIMEOUT_MS / 60000;
    if (!(callMinutes >= MIN_CALL_TIMEOUT_MS / 60000)) throw new Error("--call-timeout-minutes must be at least 15");
    const out = arg("--out") ?? join(HERE, "..", "..", ".harness", "evidence", "M51s");
    if (!existsSync(DEFAULT_RECORDS_DIR)) throw new Error(`run 5 records not found at ${DEFAULT_RECORDS_DIR}`);
    const { entries } = await runProof({
      ollamaUrl: arg("--ollama") ?? "http://localhost:11434",
      outDir: out,
      set,
      job: arg("--job"),
      callTimeoutMs: callMinutes * 60000,
      jobLimitMs: arg("--job-limit-minutes") ? Number(arg("--job-limit-minutes")) * 60000 : undefined,
      pollMs: arg("--poll-ms") ? Number(arg("--poll-ms")) : undefined,
      fixturesDir: arg("--fixtures"),
      jobsFromFixtures: process.argv.includes("--jobs-from-fixtures"),
      captureDir: arg("--capture"),
      reviewOverride:
        arg("--review-model") || process.argv.includes("--review-think") || arg("--review-num-predict") || arg("--review-num-ctx")
          ? {
              ...(arg("--review-model") ? { model: arg("--review-model") } : {}),
              ...(process.argv.includes("--review-think") ? { think: true } : {}),
              ...(arg("--review-num-predict") ? { numPredict: Number(arg("--review-num-predict")) } : {}),
              ...(arg("--review-num-ctx") ? { numCtx: Number(arg("--review-num-ctx")) } : {}),
            }
          : undefined,
    });
    console.log(`done: ${entries.length} job run(s) written to ${out}`);
    process.exit(0);
  } catch (e) {
    console.error("tool error:", (e as Error).message);
    process.exit(2);
  }
}
