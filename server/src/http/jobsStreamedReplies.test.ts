import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join, relative } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { JobService } from "../jobs/jobs";
import { JOB_NUM_CTX, JOB_NUM_PREDICT } from "../jobs/jobModel";
import { readProjectsConfig } from "../jobs/projects";

/**
 * M51zzzf-AC1/AC2/AC4 (FR94, AC92): every job model call and review call is received as a stream. The same scripted replies are fed
 * once as a single chunk (as every other fake does) and once split into many small chunks (inside JSON keys and strings and inside
 * code); the requests sent, what each call returns to the job, the saved record and the files on disk must be identical. The live
 * words are held in memory only (liveWords), checked in the last describe.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-streamed-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

type Scripted =
  | string
  | {
      content: string;
      done_reason?: string;
      evalCountIsCap?: boolean;
      eval_count?: number;
      /** "mid": some chunks arrive and then the stream throws; "refuse": it throws before any chunk (an Ollama HTTP error). */
      fail?: "mid" | "refuse";
    };

type Mode = "one" | "chunked";

/** Splits text into pieces of 3 to 7 characters, cycling, so splits fall inside JSON keys and strings and inside code. */
function pieces(text: string): string[] {
  const out: string[] = [];
  const sizes = [3, 5, 7, 4, 6];
  let i = 0;
  let k = 0;
  while (i < text.length) {
    const size = sizes[k++ % sizes.length]!;
    out.push(text.slice(i, i + size));
    i += size;
  }
  return out.length > 0 ? out : [""];
}

function fakeFor(mode: Mode, replies: Scripted[], requests: any[], hooks: { pauseAfter?: (request: any, chunkIndex: number) => Promise<void> | undefined } = {}) {
  return {
    chat: (request: any) => {
      requests.push(JSON.parse(JSON.stringify(request)));
      const next = replies.shift() ?? "{}";
      const r = typeof next === "string" ? { content: next } : next;
      const parts = mode === "one" ? [r.content] : pieces(r.content);
      return (async function* () {
        if (r.fail === "refuse") throw new Error("Ollama refused the request (HTTP 500)");
        if (r.fail === "mid") {
          for (const [i, p] of parts.entries()) {
            await hooks.pauseAfter?.(request, i);
            yield { message: { role: "assistant", content: p }, done: false };
          }
          throw new Error("the stream broke");
        }
        for (const [i, p] of parts.entries()) {
          await hooks.pauseAfter?.(request, i);
          const last = i === parts.length - 1;
          yield {
            message: { role: "assistant", content: p },
            done: last,
            ...(last && r.done_reason !== undefined ? { done_reason: r.done_reason } : {}),
            ...(last ? (r.evalCountIsCap ? { eval_count: request.options?.num_predict } : r.eval_count === undefined ? {} : { eval_count: r.eval_count }) : {}),
          };
        }
      })();
    },
  } as unknown as OllamaStateClient;
}

const logLines: any[] = [];
const realLog = console.log;
console.log = (...args: unknown[]) => {
  try {
    const v = JSON.parse(String(args[0]));
    if (v?.event === "job_model_call") {
      logLines.push(v);
      return;
    }
  } catch {}
  realLog(...args);
};
afterAll(() => {
  console.log = realLog;
});

const configFile = join(base, "projects.json");
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };

const noQuestions = JSON.stringify({ questions: [] });
const proposal = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "Shout at Ann",
      label: "new",
      given: [{ phrase: "the name {string}", args: ["Ann"] }],
      when: [{ phrase: "I greet them", args: [] }],
      then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }],
    },
  ],
});
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const goodSteps = JSON.stringify({
  files: [
    {
      path: "features/steps/shout.steps.ts",
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
    },
  ],
});
const task = (goal: string) => ({ goal, files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Shout at Ann"] });
const plan = JSON.stringify({ tasks: [task("shout the greeting")] });
const GREET_LOUD =
  "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const fix = JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_LOUD });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const pass = JSON.stringify({ verdict: "pass", reasons: [] });
const truncated = '{"action":"ed';

const servers: Array<ReturnType<typeof createServer>> = [];
afterAll(() => servers.forEach((s) => s.stop(true)));

interface Run {
  requests: any[];
  job: any;
  record: any;
  files: string[];
  lines: any[];
  jobsDir: string;
}

function filesUnder(dir: string, id: string): string[] {
  const out: string[] = [];
  const walk = (d: string) => {
    for (const name of readdirSync(d)) {
      if (name === ".git" || name === "node_modules") continue;
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      else out.push(relative(dir, p).split(id).join("ID"));
    }
  };
  try {
    walk(dir);
  } catch {}
  return out.sort();
}

let counter = 0;
/**
 * One job through a server whose fake Ollama streams in `mode`. `first` is answered up to the approval (or a stuck job), `afterApprove`
 * after the owner approves; with `afterApprove` omitted the job is not approved.
 */
async function runJob(mode: Mode, first: Scripted[], afterApprove?: Scripted[]): Promise<Run> {
  const name = `${mode}-${counter++}`;
  const replies: Scripted[] = [...first];
  const requests: any[] = [];
  const jobsDir = join(base, `jobs-${name}`);
  const worktreesDir = join(base, `wt-${name}`);
  const server = createServer({
    ollama: fakeFor(mode, replies, requests),
    port: 0,
    projects: { configFile },
    jobs: { jobsDir, worktreesDir, taskLimits: { taskAttemptCap: 1, taskTurnCap: 3 } },
  });
  servers.push(server);
  const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
  const get = async (id: string) => (await (await fetch(url(`/v1/jobs/${id}`), { headers: auth })).json()) as any;
  const wait = async (id: string, ok: (j: any) => boolean, what: string) => {
    const deadline = Date.now() + 240000;
    for (;;) {
      const job = await get(id);
      if (ok(job)) return job;
      if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}/${job.waiting_for}, wanted ${what}`);
      await Bun.sleep(30);
    }
  };
  logLines.length = 0;
  const created = (await (await fetch(url("/v1/jobs"), { method: "POST", headers: auth, body: JSON.stringify({ project: "demo", request: "shout at people" }) })).json()) as any;
  const id = created.id as string;
  let job = await wait(id, (j) => j.state === "stuck" || j.state === "ready_for_sign_off" || (j.state === "waiting_for_you" && j.waiting_for !== null), "a rest point");
  if (afterApprove && job.state === "waiting_for_you" && job.waiting_for === "approval") {
    replies.push(...afterApprove);
    expect((await fetch(url(`/v1/jobs/${id}/approve`), { method: "POST", headers: auth })).status).toBe(200);
    job = await wait(id, (j) => j.state === "stuck" || j.state === "ready_for_sign_off" || (j.state === "waiting_for_you" && j.waiting_for !== "approval"), "the end");
  }
  const record = JSON.parse(readFileSync(join(jobsDir, `${id}.json`), "utf8"));
  const lines = logLines.map((l) => ({ ...l }));
  return { requests: JSON.parse(JSON.stringify(requests).replace(UUID, "ID")), job, record, files: [...filesUnder(jobsDir, id), ...filesUnder(worktreesDir, id)], lines, jobsDir };
}

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;
const SHA = /\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{7,40}\b/g;
const STAMP = /\d{4}-\d\d-\d\dT[\d:.]+Z/g;
const TIMING_KEY = /(^|_)(ms|at|duration|elapsed)$|^wall_ms$|^id$/;
/** A copy of a record with ids and timestamps normalised and timing numbers dropped (the only things allowed to differ). */
function normalised(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalised);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) if (!TIMING_KEY.test(k)) out[k] = normalised(v);
    return out;
  }
  if (typeof value === "string") return value.replace(UUID, "ID").replace(STAMP, "TS").replace(/(task \d+: )[0-9a-f]{7,40}/g, "$1SHA").replace(SHA, "SHA").replace(/(wt|jobs)-(one|chunked)-\d+/g, "$1-RUN");
  return value;
}
const normalisedLines = (lines: any[]) => lines.map((l) => normalised(Object.fromEntries(Object.entries(l).filter(([k]) => k !== "wall_ms" && k !== "ts" && k !== "time"))));
const calls = (job: any, step: string) => job.model_calls.filter((c: any) => c.step === step);

describe("streamed replies: characterisation", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  const fullFlow: Scripted[] = [noQuestions, proposal, pass];
  const afterApprove: Scripted[] = [goodSteps, pass, plan, fix, finish];

  it("M51zzzf-AC1: a whole job sends the same requests and ends with the same record whether replies arrive as one chunk or many", async () => {
    const one = await runJob("one", fullFlow, afterApprove);
    const many = await runJob("chunked", fullFlow, afterApprove);
    // the flow really reached every kind of call
    const steps = new Set(one.job.model_calls.map((c: any) => c.step));
    for (const s of ["questions", "proposal", "scenario_review", "step_definitions", "step_definition_review", "plan", "worker"]) expect(steps.has(s)).toBe(true);
    expect(many.requests).toEqual(one.requests);
    expect(one.requests.length).toBe(one.job.model_calls.length);
    for (const r of one.requests) expect(r.think).toBe(false);
    const byStep = (run: Run, step: string) => calls(run.job, step).map((c: any) => c.request);
    // the questions call carries no num_predict today; it is unchanged (the requests are equal above)
    expect(byStep(one, "questions")[0].options.num_predict).toBeUndefined();
    expect(byStep(one, "worker")[0].options.num_predict).toBe(JOB_NUM_PREDICT);
    for (const step of ["scenario_review", "step_definition_review"]) {
      const review = byStep(one, step)[0];
      expect(review.options.num_predict).toBe(2048);
      expect(review.options.temperature).toBe(0);
      expect(review.options.seed).toBe(78);
      expect(review.think).toBe(false);
      expect(typeof review.options.num_ctx).toBe("number");
    }
    // every call sends the job's num_ctx: no test config is given here, so the default JOB_NUM_CTX
    for (const r of [...one.requests, ...many.requests]) expect(r.options.num_ctx).toBe(JOB_NUM_CTX);
    // what the job got back and did with it
    expect(many.job.state).toBe(one.job.state);
    expect(normalised(many.job.questions)).toEqual(normalised(one.job.questions));
    expect(normalised(many.job.proposals)).toEqual(normalised(one.job.proposals));
    expect(many.job.model_calls.map((c: any) => c.reply)).toEqual(one.job.model_calls.map((c: any) => c.reply));
    expect(normalised(many.job)).toEqual(normalised(one.job));
    // FR41 log lines
    expect(normalisedLines(many.lines)).toEqual(normalisedLines(one.lines));
    expect(one.lines.length).toBeGreaterThan(0);
  }, 240000);

  it("M51zzzf-AC4: the saved record and the files on disk are the same, and nothing live is saved", async () => {
    const one = await runJob("one", fullFlow, afterApprove);
    const many = await runJob("chunked", fullFlow, afterApprove);
    expect(normalised(many.record.model_calls)).toEqual(normalised(one.record.model_calls));
    expect(normalised(many.record.events)).toEqual(normalised(one.record.events));
    expect(normalised(many.record)).toEqual(normalised(one.record));
    expect(many.files).toEqual(one.files);
    expect(many.files.length).toBeGreaterThan(0);
    const keys = new Set<string>();
    const walk = (v: unknown) => {
      if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v === "object")
        for (const [k, x] of Object.entries(v)) {
          keys.add(k);
          walk(x);
        }
    };
    walk(many.record);
    for (const k of keys) expect(/(^|_)(live|words|in_flight)($|_)|^live[A-Z]|^liveWords$/i.test(k)).toBe(false);
  }, 240000);

  describe("failures end the call the same way", () => {
    it("M51zzzf-AC2: a reply cut off at its length limit (done_reason length) is re-asked and recorded the same", async () => {
      const script = (): Scripted[] => [{ content: truncated, done_reason: "length" }, fix, finish];
      const one = await runJob("one", [noQuestions, proposal, pass], [goodSteps, pass, plan, ...script()]);
      const many = await runJob("chunked", [noQuestions, proposal, pass], [goodSteps, pass, plan, ...script()]);
      const [w1] = calls(many.job, "worker");
      expect(w1.cut_off).toBe(true);
      expect(w1.outcome).toBe("invalid");
      expect(many.job.events.some((e: any) => e.kind === "worker_reply_cut_off")).toBe(true);
      expect(many.requests).toEqual(one.requests);
      expect(normalised(many.job.model_calls)).toEqual(normalised(one.job.model_calls));
      expect(normalised(many.job.events)).toEqual(normalised(one.job.events));
      expect(many.job.state).toBe(one.job.state);
      expect(normalisedLines(many.lines)).toEqual(normalisedLines(one.lines));
    }, 240000);

    it("M51zzzf-AC2: eval_count at the cap counts as cut off the same way", async () => {
      const script = (): Scripted[] => [{ content: truncated, evalCountIsCap: true }, fix, finish];
      const one = await runJob("one", [noQuestions, proposal, pass], [goodSteps, pass, plan, ...script()]);
      const many = await runJob("chunked", [noQuestions, proposal, pass], [goodSteps, pass, plan, ...script()]);
      expect(calls(many.job, "worker")[0].cut_off).toBe(true);
      expect(many.requests).toEqual(one.requests);
      expect(normalised(many.job.model_calls)).toEqual(normalised(one.job.model_calls));
    }, 240000);

    for (const fail of ["mid", "refuse"] as const) {
      it(`M51zzzf-AC2: ${fail === "mid" ? "an error mid-stream" : "an Ollama refusal"} on the questions call ends it the same way`, async () => {
        const bad = (): Scripted => ({ content: noQuestions, fail });
        const one = await runJob("one", [bad(), bad(), bad(), bad()]);
        const many = await runJob("chunked", [bad(), bad(), bad(), bad()]);
        expect(many.job.state).toBe(one.job.state);
        expect(many.requests).toEqual(one.requests);
        expect(many.job.questions).toEqual(one.job.questions);
        expect(many.job.proposals).toEqual(one.job.proposals);
        expect(normalised(many.job.model_calls)).toEqual(normalised(one.job.model_calls));
        expect(normalised(many.job.events)).toEqual(normalised(one.job.events));
        expect(normalisedLines(many.lines)).toEqual(normalisedLines(one.lines));
        const qs = calls(many.job, "questions");
        expect(qs.length).toBeGreaterThan(0);
        expect(qs.every((c: any) => c.outcome === "error")).toBe(true);
        // nothing partial was acted on
        expect(many.job.proposals).toEqual([]);
        expect(many.job.questions).toEqual([]);
      }, 240000);
    }

    it("M51zzzf-AC2: an error mid-stream and a refusal on the proposal and review calls end them the same way", async () => {
      for (const fail of ["mid", "refuse"] as const) {
        const bad = (): Scripted => ({ content: proposal, fail });
        const one = await runJob("one", [noQuestions, bad(), bad(), bad(), bad()]);
        const many = await runJob("chunked", [noQuestions, bad(), bad(), bad(), bad()]);
        expect(many.job.state).toBe(one.job.state);
        expect(many.requests).toEqual(one.requests);
        expect(normalised(many.job.proposals)).toEqual(normalised(one.job.proposals));
        expect(normalised(many.job.model_calls)).toEqual(normalised(one.job.model_calls));
        expect(normalised(many.job.events)).toEqual(normalised(one.job.events));
        expect(normalisedLines(many.lines)).toEqual(normalisedLines(one.lines));
        expect(many.job.proposals).toEqual([]);
        // the failure really happened in both runs
        for (const j of [one.job, many.job]) expect(j.model_calls.some((c: any) => c.step === "proposal" && c.outcome === "error")).toBe(true);
        const reviewBad = (): Scripted => ({ content: pass, fail });
        const oneR = await runJob("one", [noQuestions, proposal, reviewBad(), reviewBad(), reviewBad(), reviewBad(), proposal, pass]);
        const manyR = await runJob("chunked", [noQuestions, proposal, reviewBad(), reviewBad(), reviewBad(), reviewBad(), proposal, pass]);
        expect(manyR.job.state).toBe(oneR.job.state);
        expect(manyR.requests).toEqual(oneR.requests);
        expect(normalised(manyR.job.model_calls)).toEqual(normalised(oneR.job.model_calls));
        expect(normalised(manyR.job.events)).toEqual(normalised(oneR.job.events));
        expect(normalisedLines(manyR.lines)).toEqual(normalisedLines(oneR.lines));
        // the failure really happened in both runs
        for (const j of [oneR.job, manyR.job]) expect(j.model_calls.some((c: any) => c.step === "scenario_review" && c.outcome === "error")).toBe(true);
      }
    }, 240000);

    it("M51zzzf-AC2: an error mid-stream on a worker turn ends it the same way", async () => {
      const bad = (): Scripted => ({ content: fix, fail: "mid" });
      const one = await runJob("one", [noQuestions, proposal, pass], [goodSteps, pass, plan, bad(), bad(), bad(), bad()]);
      const many = await runJob("chunked", [noQuestions, proposal, pass], [goodSteps, pass, plan, bad(), bad(), bad(), bad()]);
      expect(many.job.state).toBe(one.job.state);
      expect(many.requests).toEqual(one.requests);
      expect(normalised(many.job.model_calls)).toEqual(normalised(one.job.model_calls));
      expect(normalised(many.job.events)).toEqual(normalised(one.job.events));
      expect(normalisedLines(many.lines)).toEqual(normalisedLines(one.lines));
      expect(calls(many.job, "worker").every((c: any) => c.outcome === "error")).toBe(true);
      expect(many.lines.some((l: any) => l.step === "worker" && l.outcome === "error")).toBe(true);
    }, 240000);
  });
});

describe("streamed replies: live words", () => {
  it("M51zzzf: liveWords holds the words so far during a call and the whole words after it", async () => {
    const replies: Scripted[] = [noQuestions, proposal];
    const requests: any[] = [];
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    let reached: () => void = () => {};
    const atGate = new Promise<void>((resolve) => (reached = resolve));
    const fake = fakeFor("chunked", replies, requests, {
      pauseAfter: (request, i) => {
        if (i !== 1 || !request.format?.properties?.questions) return undefined;
        reached();
        return gate;
      },
    });
    const jobsDir = join(base, "jobs-live");
    const svc = new JobService(
      jobsDir,
      fake as any,
      (name) => readProjectsConfig(configFile).projects.find((p) => p.name === name) ?? null,
      join(base, "wt-live"),
      undefined,
      undefined,
      { taskAttemptCap: 1 },
      { scenarioReview: false, stepDefinitionReview: false }
    );
    expect(svc.liveWords("no-such-job")).toBeNull();
    const job = svc.create({ name: "demo", language: "typescript" }, "shout at people");
    await atGate;
    const during = svc.liveWords(job.id)!;
    expect(during.in_flight).toBe(true);
    expect(during.step).toBe("questions");
    expect(during.words.length).toBeGreaterThan(0);
    expect(during.words.length).toBeLessThan(noQuestions.length);
    expect(noQuestions.startsWith(during.words)).toBe(true);
    release();
    const deadline = Date.now() + 240000;
    while (svc.get(job.id)?.waiting_for !== "approval") {
      if (Date.now() > deadline) throw new Error(`job stayed ${JSON.stringify(svc.get(job.id))}`);
      await Bun.sleep(30);
    }
    expect(svc.liveWords(job.id)).toEqual({ in_flight: false, step: "proposal", words: proposal });
    // the live words are not on the saved record
    expect(readFileSync(join(jobsDir, `${job.id}.json`), "utf8")).not.toContain("in_flight");
    expect(readdirSync(jobsDir).sort()).toEqual([`${job.id}.json`]);
  }, 240000);
});
