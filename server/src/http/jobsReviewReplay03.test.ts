import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { REVIEW_NUM_PREDICT, REVIEW_REASK_REMINDER } from "../jobs/jobs";

/**
 * M51zzj-AC4 (AC73): replay M51zzi try 1's job 03 record through the server API. In the record, two scenario reviews were each cut off
 * at the length limit three times. With FR78 as amended (a cut-off reply is re-asked at most once) each of those reviews makes two
 * calls, so the recorded third cut-off calls are never asked for. The fake model replies as recorded, in recorded order, minus those.
 */
const base = mkdtempSync(join(tmpdir(), "jobs-review-replay03-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: Array<{ content: string; cutOff: boolean }> = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: any) => {
    requests.push(JSON.parse(JSON.stringify(request)));
    const next = replies.shift() ?? { content: "{}", cutOff: false };
    return (async function* () {
      yield { message: { role: "assistant", content: next.content }, done: true, done_reason: next.cutOff ? "length" : "stop" };
    })();
  },
} as unknown as OllamaStateClient;

const configFile = join(base, "projects.json");
setValidToken("t");
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { jobsDir: join(base, "jobs"), worktreesDir: join(base, "worktrees") } });
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) =>
  fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });

async function waitUntil(id: string, done: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (done(job)) return job;
    if (job.state === "stuck") throw new Error(`job went stuck while waiting for ${what}: ${JSON.stringify(job.stuck)}`);
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state} (${JSON.stringify(job.events.map((e: any) => e.kind))}), wanted ${what}`);
    await Bun.sleep(50);
  }
}

const isReview = (r: any) => r.format?.properties?.verdict !== undefined;
const textOf = (r: any) => r.messages.map((m: any) => m.content).join("\n");
const FR41_LOG_FIELDS = ["wall_ms", "load_duration", "prompt_eval_count", "prompt_eval_duration", "eval_count", "eval_duration", "thinking_chars", "think"];

describe("M51zzj-AC4: job 03's M51zzi try 1 model exchange replayed through the server", () => {
  const project = "review-replay-typescript";
  it("setup: a ready TypeScript project for the replay", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root-replay"), projects: [] }));
    await createProject(configFile, { name: project, language: "typescript" });
  }, 480000);

  it("M51zzj-AC4: two cut-off calls per review instead of three; every review call logged with FR41's fields", async () => {
    const recordPath = join(import.meta.dir, "..", "..", "..", ".harness", "evidence", "M51zzi", "try1", "records", "03-ts-greet-hi-impossible.json");
    const record = JSON.parse(readFileSync(recordPath, "utf8"));
    const recorded: any[] = record.model_calls;
    const kinds = recorded.slice(0, 18).map((c) => `${c.step}:${c.cut_off === true ? "cut" : (c.outcome ?? "")}`);
    expect(kinds).toEqual([
      "questions:ok", "proposal:ok", "scenario_review:ok", "proposal:ok",
      "scenario_review:cut", "scenario_review:cut", "scenario_review:cut", "proposal:invalid", "proposal:ok",
      "scenario_review:cut", "scenario_review:cut", "scenario_review:cut", "proposal:invalid", "proposal:ok",
      "scenario_review:ok", "step_definitions:ok", "step_definitions:ok", "step_definition_review:ok",
    ]);
    // For contrast: the record has three cut-off calls in each of the two cut-off reviews.
    expect(recorded.filter((c) => c.step === "scenario_review" && c.cut_off === true)).toHaveLength(6);
    expect(recorded.filter((c) => c.step === "scenario_review")).toHaveLength(8);

    // Served as recorded, except the third cut-off call of each cut-off review (calls 6 and 11), which the amended rule never asks for.
    const skipped = new Set([6, 11]);
    replies.length = 0;
    requests.length = 0;
    recorded.slice(0, 15).forEach((c, i) => {
      if (!skipped.has(i)) replies.push({ content: c.reply as string, cutOff: c.cut_off === true });
    });

    const lines: any[] = [];
    const realLog = console.log;
    console.log = (...args: unknown[]) => {
      try {
        lines.push(JSON.parse(String(args[0])));
      } catch {
        // not a FR41 line
      }
    };
    let shown: any;
    try {
      const created = (await (await post("/v1/jobs", { project, request: record.request })).json()) as any;
      shown = await waitUntil(created.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "approval");
    } finally {
      console.log = realLog;
    }

    // The server asked for exactly the scripted calls, in the scripted order: the proposer is asked again after each failed review.
    expect(replies).toHaveLength(0);
    const asked = requests.map((r) => (isReview(r) ? "review" : r.format?.properties?.scenarios !== undefined ? "proposal" : "other"));
    expect(asked).toEqual([
      "other", "proposal", "review", "proposal", "review", "review", "proposal", "proposal", "review", "review", "proposal", "proposal", "review",
    ]);

    // Group the job record's scenario_review calls by review; each "review N: ..." event closes one review.
    const calls = shown.model_calls.filter((c: any) => c.step === "scenario_review");
    const reviewEvents: string[] = shown.events.filter((e: any) => e.kind === "scenario_review").map((e: any) => e.detail);
    expect(reviewEvents.map((d) => /^review \d+/.exec(d)?.[0])).toEqual(["review 1", "review 2", "review 3", "review 4"]);
    expect(reviewEvents[1]).toBe("review 2: no valid verdict");
    expect(reviewEvents[2]).toBe("review 3: no valid verdict");
    // A review is a run of consecutive scenario_review calls (the proposer is asked between two reviews).
    const reviews: any[][] = [];
    shown.model_calls.forEach((c: any, i: number) => {
      if (c.step !== "scenario_review") return;
      if (shown.model_calls[i - 1]?.step === "scenario_review") reviews[reviews.length - 1].push(c);
      else reviews.push([c]);
    });
    expect(reviews).toHaveLength(4);
    expect(reviews.map((r) => r.length)).toEqual([1, 2, 2, 1]); // the record: 1, 3, 3, 1
    expect(calls).toHaveLength(6); // 8 recorded, 2 fewer
    expect(reviews.map((r) => r.filter((c) => c.cut_off === true).length)).toEqual([0, 2, 2, 0]); // at most two cut-off calls per review
    expect(calls.map((c: any) => `${c.outcome}:${c.cut_off}`)).toEqual(["ok:undefined", "invalid:true", "invalid:true", "invalid:true", "invalid:true", "ok:undefined"]);

    // FR41: every review call is in the record with its fields, and has one log line.
    for (const c of calls) {
      expect(typeof c.model).toBe("string");
      expect(typeof c.duration_ms).toBe("number");
      expect(typeof c.outcome).toBe("string");
      expect(typeof c.reply_chars).toBe("number");
      expect(typeof c.thinking_chars).toBe("number");
    }
    const reviewLines = lines.filter((l) => l.event === "job_model_call" && l.step === "scenario_review");
    expect(reviewLines).toHaveLength(6);
    expect(reviewLines.map((l) => l.attempt)).toEqual([1, 1, 2, 1, 2, 1]);
    for (const l of reviewLines) expect(l.outcome).toBe("ok"); // the log line records the call itself; the verdict outcome is in model_calls
    for (const l of reviewLines) for (const f of FR41_LOG_FIELDS) expect(f in l).toBe(true);

    // Every review request has num_predict 2048; every re-ask (the second call of a review) carries the reminder, the first call does not.
    const reviewRequests = requests.filter(isReview);
    expect(reviewRequests).toHaveLength(6);
    for (const r of reviewRequests) expect(r.options.num_predict).toBe(REVIEW_NUM_PREDICT);
    expect(REVIEW_NUM_PREDICT).toBe(2048);
    const isReask = [false, false, true, false, true, false];
    reviewRequests.forEach((r, i) => {
      expect(textOf(r).includes(REVIEW_REASK_REMINDER)).toBe(isReask[i]);
      if (isReask[i]) expect(r.messages.at(-1).content).toBe(REVIEW_REASK_REMINDER);
    });
  }, 600000);
});
