import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M51zzj / FR78 (amended 2026-10-21): both reviews send num_predict 2 048; the first call is unchanged; every re-ask carries a fixed
 * reply-only reminder and a different fixed seed; a reply cut off at the cap is re-asked at most once; other invalid replies keep the
 * up-to-twice rule. Through the server API with a scripted fake Ollama.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-reask-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const replies: string[] = [];
const requests: any[] = [];
/** Replies in this set end with done_reason "length", as Ollama reports a reply that hit its output limit. */
const cutOffReplies = new Set<string>();
const fakeOllama = {
  chat: (request: any) => {
    requests.push(JSON.parse(JSON.stringify(request)));
    const content = replies.shift() ?? "{}";
    return (async function* () {
      yield { message: { role: "assistant", content }, done: true, done_reason: cutOffReplies.has(content) ? "length" : "stop" };
    })();
  },
} as unknown as OllamaStateClient;

const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
setValidToken("t");
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { jobsDir, worktreesDir: join(base, "worktrees") } });
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) =>
  fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });

async function waitFor(id: string, state: string, waitingFor?: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (job.state === state && (waitingFor === undefined || job.waiting_for === waitingFor)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}, wanted ${state}`);
    await Bun.sleep(20);
  }
}
async function waitForFrozen(id: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (job.events.some((e: any) => e.kind === "checks_frozen") && job.state === "stuck") return job;
    if (job.state === "stuck") throw new Error(`job stuck before the checks were frozen: ${JSON.stringify(job.events)}`);
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}, wanted frozen checks`);
    await Bun.sleep(20);
  }
}

const noQuestions = JSON.stringify({ questions: [] });
const proposal = (feature: string) =>
  JSON.stringify({
    feature,
    scenarios: [
      {
        name: `Shout at Ann in ${feature}`,
        label: "new",
        given: [{ phrase: "the name {string}", args: ["Ann"] }],
        when: [{ phrase: "I greet them", args: [] }],
        then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }],
      },
    ],
  });
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const good = JSON.stringify({
  files: [
    {
      path: "features/steps/shout.steps.ts",
      content: `${HEAD}\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal("nothing yet", expected);\n});\n`,
    },
  ],
});
const pass = JSON.stringify({ verdict: "pass", reasons: [] });
/** A complete, valid pass written out differently, so a test can mark just this reply as stopped at the length limit. */
const cutPass = JSON.stringify({ verdict: "pass", reasons: [] }, null, 1);
const REMINDER_MARK = "only the JSON verdict";

const isReview = (r: any) => r.format?.properties?.verdict !== undefined;
const isProposal = (r: any) => r.format?.properties?.scenarios !== undefined;
const isWriter = (r: any) => r.format?.properties?.files !== undefined;
const textOf = (r: any) => r.messages.map((m: any) => m.content).join("\n");
const kindOf = (r: any) => (isReview(r) ? "review" : isWriter(r) ? "writer" : isProposal(r) ? "proposal" : "other");
const eventsOf = (job: any, kind: string): string[] => job.events.filter((e: any) => e.kind === kind).map((e: any) => e.detail);

/** The reviews' requests, checked as FR78 (amended 2026-10-21) asks: the first is the plain request, each re-ask adds the reminder and a new seed. */
function expectReasks(reviews: any[]): void {
  const first = reviews[0];
  expect(first.options.num_predict).toBe(2048);
  expect(first.options.temperature).toBe(0);
  expect(first.options.seed).toBe(78);
  expect(textOf(first)).not.toContain(REMINDER_MARK);
  const seeds = new Set<number>([78]);
  reviews.slice(1).forEach((r) => {
    expect(r.options.num_predict).toBe(2048);
    expect(r.options.temperature).toBe(0);
    expect(seeds.has(r.options.seed)).toBe(false);
    seeds.add(r.options.seed);
    expect(r.messages).toHaveLength(first.messages.length + 1);
    expect(r.messages.slice(0, -1)).toEqual(first.messages);
    const last = r.messages.at(-1);
    expect(last.role).toBe("user");
    expect(last.content).toContain(REMINDER_MARK);
    expect(r.format).toEqual(first.format);
    expect(r.think).toBe(false);
    expect(r.options.num_ctx).toBe(first.options.num_ctx);
  });
  const bodies = reviews.map((r) => JSON.stringify(r));
  expect(new Set(bodies).size).toBe(bodies.length);
}

async function scenarioJob(script: string[]): Promise<any> {
  replies.length = 0;
  requests.length = 0;
  replies.push(...script);
  const res = await post("/v1/jobs", { project: "demo", request: "shout at people" });
  expect(res.status).toBe(201);
  return waitFor(((await res.json()) as any).id, "waiting_for_you", "approval");
}
const scenarioReviews = () => requests.filter((r) => isReview(r) && textOf(r).includes("The proposal to review"));

let folder = "";
const gitIn = (cwd: string, ...args: string[]) => {
  const r = Bun.spawnSync(["git", ...args], { cwd });
  return new TextDecoder().decode(r.stdout) + new TextDecoder().decode(r.stderr);
};
/** A job whose proposal passes its scenario review, is approved, and then gets the scripted step-definition replies. */
async function stepJob(stepReplies: string[]): Promise<{ id: string; from: number }> {
  replies.length = 0;
  requests.length = 0;
  replies.push(noQuestions, proposal("Shout"), pass);
  const res = await post("/v1/jobs", { project: "demo", request: "shout at people" });
  const id = ((await res.json()) as any).id as string;
  await waitFor(id, "waiting_for_you", "approval");
  replies.push(...stepReplies);
  const from = requests.length;
  expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
  return { id, from };
}
const stepReviews = (from: number) => requests.slice(from).filter(isReview);

describe("M51zzj FR78 re-asks", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    folder = (await createProject(configFile, { name: "demo", language: "typescript" })).folder;
    gitIn(folder, "add", "-A");
    gitIn(folder, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "start");
  }, 240000);

  describe("scenario review", () => {
    it("M51zzj-AC1: num_predict is 2048; the first request is temperature 0, seed 78, no reminder, and the same inputs give the same first request", async () => {
      await scenarioJob([noQuestions, proposal("Shout"), pass]);
      const a = scenarioReviews();
      expect(a).toHaveLength(1);
      expect(a[0].options).toEqual({ num_ctx: 32768, num_predict: 2048, temperature: 0, seed: 78 });
      expect(a[0].messages.map((m: any) => m.role)).toEqual(["system", "user"]);
      expect(textOf(a[0])).not.toContain(REMINDER_MARK);
      const firstBody = JSON.stringify(a[0]);
      await scenarioJob([noQuestions, proposal("Shout"), pass]);
      expect(JSON.stringify(scenarioReviews()[0])).toBe(firstBody);
    });

    it("M51zzj-AC2: invalid, invalid, pass: three calls; each re-ask has the reminder and a new seed; no two requests are equal", async () => {
      const shown = await scenarioJob([noQuestions, proposal("Shout"), "", "not json", pass]);
      const reviews = scenarioReviews();
      expect(reviews).toHaveLength(3);
      expectReasks(reviews);
      expect(shown.proposals[0].review_objection).toBeUndefined();
      expect(shown.model_calls.filter((c: any) => c.step === "scenario_review").map((c: any) => c.outcome)).toEqual(["invalid", "invalid", "ok"]);
    });

    it("M51zzj-AC2: three invalid replies (not cut off) are a failed review and go back to the proposer; no fourth call", async () => {
      const shown = await scenarioJob([noQuestions, proposal("First"), "", "not json", "{}", proposal("Second"), pass]);
      const reviews = scenarioReviews();
      expect(reviews).toHaveLength(4);
      expectReasks(reviews.slice(0, 3));
      expect(textOf(requests.filter(isProposal)[1])).toContain("The reviewer did not return a valid verdict after 3 tries.");
      expect(shown.proposals[0].feature).toContain("Feature: Second");
      expect(eventsOf(shown, "scenario_review")[0]).toBe("review 1: no valid verdict");
    });

    it("M51zzj-AC3: cut off, then a pass: two calls and the verdict is used", async () => {
      cutOffReplies.add(cutPass);
      try {
        const shown = await scenarioJob([noQuestions, proposal("Shout"), cutPass, pass]);
        const reviews = scenarioReviews();
        expect(reviews).toHaveLength(2);
        expectReasks(reviews);
        const calls = shown.model_calls.filter((c: any) => c.step === "scenario_review");
        expect(calls.map((c: any) => `${c.outcome}:${c.cut_off}`)).toEqual(["invalid:true", "ok:undefined"]);
        expect(shown.proposals[0].review_objection).toBeUndefined();
      } finally {
        cutOffReplies.clear();
      }
    });

    it("M51zzj-AC3: cut off twice is a failed review after exactly two calls; the proposer is told about the cut-off", async () => {
      cutOffReplies.add(cutPass);
      try {
        const shown = await scenarioJob([noQuestions, proposal("First"), cutPass, cutPass, proposal("Second"), pass]);
        const reviews = scenarioReviews();
        expect(reviews).toHaveLength(3);
        expectReasks(reviews.slice(0, 2));
        expect(shown.model_calls.filter((c: any) => c.step === "scenario_review").slice(0, 2).map((c: any) => c.cut_off)).toEqual([true, true]);
        const proposals = requests.filter(isProposal);
        expect(proposals).toHaveLength(2);
        expect(textOf(proposals[1])).toContain("cut off at the length limit");
        expect(textOf(requests[requests.indexOf(proposals[1]) - 1])).toContain("The proposal to review");
        expect(eventsOf(shown, "scenario_review")[0]).toBe("review 1: no valid verdict");
        expect(shown.proposals[0].feature).toContain("Feature: Second");
      } finally {
        cutOffReplies.clear();
      }
    });

    it("M51zzj-AC3: cut off, then an invalid reply is a failed review after exactly two calls", async () => {
      cutOffReplies.add(cutPass);
      try {
        const shown = await scenarioJob([noQuestions, proposal("First"), cutPass, "not json", proposal("Second"), pass]);
        const order = requests.map(kindOf);
        expect(order).toEqual(["other", "proposal", "review", "review", "proposal", "review"]);
        expectReasks(scenarioReviews().slice(0, 2));
        expect(textOf(requests.filter(isProposal)[1])).toContain("cut off at the length limit");
        expect(eventsOf(shown, "scenario_review")[0]).toBe("review 1: no valid verdict");
      } finally {
        cutOffReplies.clear();
      }
    });

    it("M51zzj-AC3: invalid, then cut off, then a pass: the cut-off permits the third call and its verdict is used", async () => {
      cutOffReplies.add(cutPass);
      try {
        const shown = await scenarioJob([noQuestions, proposal("Shout"), "not json", cutPass, pass]);
        const reviews = scenarioReviews();
        expect(reviews).toHaveLength(3);
        expectReasks(reviews);
        expect(shown.proposals[0].review_objection).toBeUndefined();
      } finally {
        cutOffReplies.clear();
      }
    });

    it("M51zzj-AC3: invalid, cut off, invalid is a failed review after three calls", async () => {
      cutOffReplies.add(cutPass);
      try {
        await scenarioJob([noQuestions, proposal("First"), "not json", cutPass, "nope", proposal("Second"), pass]);
        expect(requests.map(kindOf)).toEqual(["other", "proposal", "review", "review", "review", "proposal", "review"]);
      } finally {
        cutOffReplies.clear();
      }
    });
  });

  describe("step-definition review", () => {
    it("M51zzj-AC1: num_predict is 2048; the first request is temperature 0, seed 78, no reminder, and the same inputs give the same first request", async () => {
      const a = await stepJob([good, pass]);
      await waitForFrozen(a.id);
      const first = stepReviews(a.from)[0];
      expect(first.options).toMatchObject({ num_predict: 2048, temperature: 0, seed: 78 });
      expect(first.messages.map((m: any) => m.role)).toEqual(["system", "user"]);
      expect(textOf(first)).not.toContain(REMINDER_MARK);
      // the feature file is named after the job id, the one input that differs between two jobs
      const sameJob = (r: any) => JSON.stringify(r).replace(/job-[0-9a-f-]{36}/g, "job-ID");
      const firstBody = sameJob(first);
      const b = await stepJob([good, pass]);
      await waitForFrozen(b.id);
      expect(sameJob(stepReviews(b.from)[0])).toBe(firstBody);
    }, 240000);

    it("M51zzj-AC2: invalid, invalid, pass: three calls; each re-ask has the reminder and a new seed; no two requests are equal", async () => {
      const { id, from } = await stepJob([good, "", "not json", pass]);
      const job = await waitForFrozen(id);
      const reviews = stepReviews(from);
      expect(reviews).toHaveLength(3);
      expectReasks(reviews);
      expect(job.model_calls.filter((c: any) => c.step === "step_definition_review").map((c: any) => c.outcome)).toEqual(["invalid", "invalid", "ok"]);
      expect(eventsOf(job, "red_gate")).toEqual(["attempt 1: passed"]);
    }, 240000);

    it("M51zzj-AC2: three invalid replies (not cut off) use one FR67 attempt; no fourth call", async () => {
      const { id, from } = await stepJob([good, "", "nope", "{}", good, pass]);
      const job = await waitForFrozen(id);
      const sent = requests.slice(from).filter((r) => isReview(r) || isWriter(r));
      expect(sent.map(kindOf)).toEqual(["writer", "review", "review", "review", "writer", "review"]);
      expectReasks(sent.filter(isReview).slice(0, 3));
      expect(sent[4].messages.at(-1).content).toContain("did not return a valid verdict after 3 tries");
      expect(eventsOf(job, "step_definition_review")).toEqual(["attempt 1: review: no valid verdict", "attempt 2: review: passed"]);
    }, 240000);

    it("M51zzj-AC3: cut off, then a pass: two calls and the verdict is used", async () => {
      cutOffReplies.add(cutPass);
      try {
        const { id, from } = await stepJob([good, cutPass, pass]);
        const job = await waitForFrozen(id);
        const reviews = stepReviews(from);
        expect(reviews).toHaveLength(2);
        expectReasks(reviews);
        expect(job.model_calls.filter((c: any) => c.step === "step_definition_review").map((c: any) => `${c.outcome}:${c.cut_off}`)).toEqual(["invalid:true", "ok:undefined"]);
        expect(eventsOf(job, "red_gate")).toEqual(["attempt 1: passed"]);
      } finally {
        cutOffReplies.clear();
      }
    }, 240000);

    it("M51zzj-AC3: cut off twice uses one FR67 attempt after exactly two review calls", async () => {
      cutOffReplies.add(cutPass);
      try {
        const { id, from } = await stepJob([good, cutPass, cutPass, good, pass]);
        const job = await waitForFrozen(id);
        const sent = requests.slice(from).filter((r) => isReview(r) || isWriter(r));
        expect(sent.map(kindOf)).toEqual(["writer", "review", "review", "writer", "review"]);
        expectReasks(sent.filter(isReview).slice(0, 2));
        expect(sent[3].messages.at(-1).content).toContain("cut off at the length limit");
        expect(eventsOf(job, "step_definition_review")).toEqual(["attempt 1: review: no valid verdict", "attempt 2: review: passed"]);
      } finally {
        cutOffReplies.clear();
      }
    }, 240000);

    it("M51zzj-AC3: cut off, then an invalid reply uses one FR67 attempt after exactly two review calls", async () => {
      cutOffReplies.add(cutPass);
      try {
        const { id, from } = await stepJob([good, cutPass, "not json", good, pass]);
        const job = await waitForFrozen(id);
        const sent = requests.slice(from).filter((r) => isReview(r) || isWriter(r));
        expect(sent.map(kindOf)).toEqual(["writer", "review", "review", "writer", "review"]);
        expect(eventsOf(job, "step_definition_review")[0]).toBe("attempt 1: review: no valid verdict");
      } finally {
        cutOffReplies.clear();
      }
    }, 240000);

    it("M51zzj-AC3: invalid, then cut off, then a pass: the cut-off permits the third call and its verdict is used", async () => {
      cutOffReplies.add(cutPass);
      try {
        const { id, from } = await stepJob([good, "not json", cutPass, pass]);
        const job = await waitForFrozen(id);
        const reviews = stepReviews(from);
        expect(reviews).toHaveLength(3);
        expectReasks(reviews);
        expect(eventsOf(job, "red_gate")).toEqual(["attempt 1: passed"]);
      } finally {
        cutOffReplies.clear();
      }
    }, 240000);
  });
});
