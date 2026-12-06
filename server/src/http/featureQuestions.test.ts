import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { FeatureStore } from "../jobs/featureStore";
import { GenerationManager } from "../generations/manager";
import { ModelManager } from "../models/manager";
import { OllamaClient } from "../ollama/client";
import { FAKE_REVIEW_MODEL, startFakeOllama } from "../../scripts/fake-ollama";

/**
 * M54 / FR101 / FR102: the feature model's clarifying questions over HTTP, with a scripted fake Ollama, the real Ollama client and
 * model manager, and the job-model port on (as production runs).
 */

const base = mkdtempSync(join(tmpdir(), "feature-questions-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const REVIEW = FAKE_REVIEW_MODEL;

const q = (n: number, options = [{ label: "Yes", suggested: true }, { label: "No", suggested: false }]) =>
  JSON.stringify({ enough: false, questions: [{ question: `Question ${n}?`, options }] });
const ENOUGH = JSON.stringify({ enough: true });
const ONE_OPTION = JSON.stringify({ enough: false, questions: [{ question: "Only one?", options: [{ label: "A", suggested: true }] }] });
const FIVE_OPTIONS = JSON.stringify({
  enough: false,
  questions: [{ question: "Five?", options: ["A", "B", "C", "D", "E"].map((label, i) => ({ label, suggested: i === 0 })) }],
});
const NO_SUGGESTED = JSON.stringify({ enough: false, questions: [{ question: "None?", options: [{ label: "A", suggested: false }, { label: "B", suggested: false }] }] });
const TWO_SUGGESTED = JSON.stringify({ enough: false, questions: [{ question: "Two?", options: [{ label: "A", suggested: true }, { label: "B", suggested: true }] }] });

/** Scripted replies for the feature calls, in order; empty gives a plain valid question. */
let replies: string[] = [];
/** When set, the reply streams slowly (so a late reply can be tested). */
let slow = false;
const fake = startFakeOllama({
  installed: [JOB],
  chatReply: () => ({ message: { role: "assistant", content: replies.shift() ?? q(99) } }),
  chatChunks: () => (slow ? { chunks: Array.from({ length: 10 }, () => ({ content: "" })), delayMs: 60 } : undefined),
});
afterAll(() => fake.stop());

const client = new OllamaClient(fake.url);
const ollama: OllamaStateClient = {
  chat: (r, s, t) => client.chat(r, s, t),
  tags: () => client.tags(),
  ps: () => client.ps(),
  load: (n, o) => client.load(n, o),
  unload: (n) => client.unload(n),
  show: (n) => client.show(n),
};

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
const featuresDir = join(base, "features");
const featureStore = new FeatureStore(featuresDir);
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const generations = new GenerationManager(ollama);
const server = createServer({
  ollama,
  manager: generations,
  models: new ModelManager(ollama, generations, { pollIntervalMs: 10, maxWaitMs: 5000 }),
  port: 0,
  projects: { configFile },
  jobs: {
    jobsDir: join(base, "jobs"),
    featuresDir,
    worktreesDir: join(base, "wt"),
    loadJobModel: true,
    featureQuestions: true,
    jobModel: { ok: true, model: JOB, numCtx: 32768, reviewModel: REVIEW },
  },
});
afterAll(() => server.stop(true));
const post = (path: string, body?: unknown) =>
  fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth });

async function waitFor(id: string, ok: (f: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 20000;
  for (;;) {
    const f = (await (await get(`/v1/features/${id}`)).json()) as any;
    if (ok(f)) return f;
    if (Date.now() > deadline) throw new Error(`feature stayed ${f.state}, wanted ${what}`);
    await Bun.sleep(20);
  }
}
const inState = (id: string, state: string) => waitFor(id, (f) => f.state === state, state);

const chatRequests = () => fake.requests.filter((r) => r.path === "/api/chat");
const featureLines = () => logLines.filter((l) => l.step === "feature_question");

/** A new feature with the scripted replies; the project is freed again by `end`. */
async function newFeature(script: string[], description = "Add a shout option to the greeting"): Promise<string> {
  replies = [...script];
  const res = await post("/v1/features", { project: "demo", description });
  expect(res.status).toBe(201);
  return ((await res.json()) as any).id;
}
const end = (id: string) => featureStore.update(id, { state: "stopped" });

describe("feature questions (M54, FR101, FR102)", () => {
  it("setup: a ready project with source, a step file and a feature file", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    const folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    mkdirSync(join(folder, "src"), { recursive: true });
    mkdirSync(join(folder, "features", "steps"), { recursive: true });
    writeFileSync(join(folder, "src", "greet.ts"), "export function greetPerson(name: string): string {\n  return `Hello, ${name}!`;\n}\n");
    writeFileSync(join(folder, "features", "steps", "greet.steps.ts"), 'import { Given } from "@cucumber/cucumber";\nGiven("the visitor {string} arrives", (n: string) => {});\n');
    writeFileSync(join(folder, "features", "greet.feature"), "Feature: Greeting\n  Scenario: Shout at Ann\n    Given the visitor \"Ann\" arrives\n");
  }, 180000);

  it("M54-AC1 / AC4: each call carries the description, code map, step phrases, scenario names, instruction and earlier answers; review model, think on, num_ctx 32768, review model loaded and job model unloaded first, one FR41 line each", async () => {
    fake.preload(JOB, 32768);
    const mark = fake.requests.length;
    const logMark = logLines.length;
    const id = await newFeature([q(1), q(2)]);
    const first = await inState(id, "waiting_for_you");
    expect(first.questions).toEqual([{ question: "Question 1?", options: [{ label: "Yes", suggested: true }, { label: "No", suggested: false }], round: 1 }]);

    const calls1 = fake.requests.slice(mark).filter((r) => r.path === "/api/chat").slice(0, 1);
    expect(calls1.length).toBe(1);
    const body1 = calls1[0].body;
    const sent1 = body1.messages.map((m: any) => m.content).join("\n");
    expect(body1.messages[0].role).toBe("system");
    expect(body1.messages[0].content).toContain("cannot answer");
    expect(sent1).toContain("Add a shout option to the greeting");
    expect(sent1).toContain("src/greet.ts");
    expect(sent1).toContain("greetPerson");
    expect(sent1).toContain("the visitor {string} arrives");
    expect(sent1).toContain("Shout at Ann");
    expect(sent1).toContain("No questions have been asked yet");
    expect(body1).toMatchObject({ model: REVIEW, think: true });
    expect(body1.options.num_ctx).toBe(32768);
    expect(body1.format.properties.enough).toBeDefined();

    // AC4: the review model was loaded (and the job model so unloaded) before the call.
    const sinceMark = fake.requests.slice(mark);
    const loadAt = sinceMark.findIndex((r) => r.path === "/api/generate" && r.body.model === REVIEW && r.body.keep_alive !== 0);
    const chatAt = sinceMark.findIndex((r) => r.path === "/api/chat");
    expect(loadAt).toBeGreaterThanOrEqual(0);
    expect(loadAt).toBeLessThan(chatAt);
    expect(((await client.ps()).models ?? []).map((m) => m.name)).toEqual([REVIEW]);

    expect((await post(`/v1/features/${id}/answers`, { answer: "Yes" })).status).toBe(200);
    await waitFor(id, (f) => f.state === "waiting_for_you" && f.questions.length === 2, "second question");
    const body2 = chatRequests()[chatRequests().length - 1].body;
    const sent2 = body2.messages.map((m: any) => m.content).join("\n");
    expect(sent2).toContain("Question 1?");
    expect(sent2).toContain("Answer: Yes");
    expect(sent2).toContain("src/greet.ts");

    const lines = logLines.slice(logMark).filter((l) => l.step === "feature_question");
    expect(lines.length).toBe(2);
    for (const [i, line] of lines.entries()) {
      expect(line).toMatchObject({ step: "feature_question", model: REVIEW, think: true, attempt: 1, outcome: "ok" });
      for (const key of ["wall_ms", "load_duration", "prompt_eval_count", "prompt_eval_duration", "eval_count", "eval_duration"]) {
        expect(typeof line[key], `${key} of line ${i}`).toBe("number");
      }
    }
    end(id);
  });

  it("M54-AC2: questions come one at a time with 2-4 options and one suggested; labels and typed answers are taken; after the 8th answer there is no 9th call", async () => {
    const before = chatRequests().length;
    const id = await newFeature(Array.from({ length: 3 }, (_, n) => q(n + 1)));
    for (let n = 1; n <= 3; n++) {
      const f = await waitFor(id, (x) => x.state === "waiting_for_you" && x.questions.length === n, `question ${n}`);
      const waiting = f.questions[n - 1];
      expect(waiting.question).toBe(`Question ${n}?`);
      expect(waiting.options.length).toBeGreaterThanOrEqual(2);
      expect(waiting.options.length).toBeLessThanOrEqual(4);
      expect(waiting.options.filter((o: any) => o.suggested).length).toBe(1);
      expect(f.questions.slice(0, -1).every((x: any) => x.answer !== undefined)).toBe(true);
      const res = await post(`/v1/features/${id}/answers`, { answer: n % 2 === 0 ? "My own words" : waiting.options[0].label });
      expect(res.status).toBe(200);
      expect(((await res.json()) as any).state).toBe(n === 3 ? "planning" : "asking");
    }
    await Bun.sleep(200);
    const f = (await (await get(`/v1/features/${id}`)).json()) as any;
    expect(f.state).toBe("planning");
    expect(f.questions.length).toBe(3);
    expect(f.questions[1].answer).toBe("My own words");
    expect(f.questions[0].answer).toBe("Yes");
    expect(chatRequests().length - before).toBe(3);
    // Nothing waits any more.
    expect((await post(`/v1/features/${id}/answers`, { answer: "x" })).status).toBe(409);
    end(id);
  });

  it("answers: 404 for an unknown feature, 400 for an empty answer, 409 with words when no question waits", async () => {
    expect((await post("/v1/features/nope/answers", { answer: "x" })).status).toBe(404);
    expect((await post("/v1/features/nope/enough")).status).toBe(404);
    const id = await newFeature([q(1)]);
    const waiting = await inState(id, "waiting_for_you");
    expect(waiting.pause_reason).toBeUndefined();
    const empty = await post(`/v1/features/${id}/answers`, { answer: "   " });
    expect(empty.status).toBe(400);
    await post(`/v1/features/${id}/enough`);
    const res = await post(`/v1/features/${id}/answers`, { answer: "x" });
    expect(res.status).toBe(409);
    expect(((await res.json()) as any).message.length).toBeGreaterThan(0);
    const again = await post(`/v1/features/${id}/enough`);
    expect(again.status).toBe(409);
    expect(((await again.json()) as any).message.length).toBeGreaterThan(0);
    end(id);
  });

  it("M54-AC3: 'That's enough' while a question waits moves to planning with no further call", async () => {
    const id = await newFeature([q(1), q(2)]);
    await inState(id, "waiting_for_you");
    const before = chatRequests().length;
    const res = await post(`/v1/features/${id}/enough`);
    expect(res.status).toBe(200);
    expect(((await res.json()) as any).state).toBe("planning");
    await Bun.sleep(200);
    expect(((await (await get(`/v1/features/${id}`)).json()) as any).state).toBe("planning");
    expect(chatRequests().length).toBe(before);
    end(id);
  });

  it("M54-AC3: the model saying it has enough moves to planning with no further question", async () => {
    const before = chatRequests().length;
    const id = await newFeature([ENOUGH, q(2)]);
    const f = await inState(id, "planning");
    expect(f.questions ?? []).toEqual([]);
    await Bun.sleep(200);
    expect(chatRequests().length - before).toBe(1);
    end(id);
  });

  it("a late reply after 'That's enough' is discarded", async () => {
    slow = true;
    try {
      const id = await newFeature([q(1)]);
      expect((await post(`/v1/features/${id}/enough`)).status).toBe(200);
      await Bun.sleep(900);
      const f = (await (await get(`/v1/features/${id}`)).json()) as any;
      expect(f.state).toBe("planning");
      expect(f.questions ?? []).toEqual([]);
      end(id);
    } finally {
      slow = false;
    }
  });

  it("M54-AC5: replies with one option, five options, no suggested or two suggested are asked again (attempts 2 and 3); a valid later reply is served", async () => {
    const logMark = logLines.length;
    const a = await newFeature([ONE_OPTION, FIVE_OPTIONS, q(1)]);
    const fa = await inState(a, "waiting_for_you");
    expect(fa.questions.length).toBe(1);
    expect(fa.questions[0].question).toBe("Question 1?");
    end(a);
    const b = await newFeature([NO_SUGGESTED, q(2)]);
    expect((await inState(b, "waiting_for_you")).questions[0].question).toBe("Question 2?");
    end(b);
    const c = await newFeature([TWO_SUGGESTED, "not json at all", q(3)]);
    expect((await inState(c, "waiting_for_you")).questions[0].question).toBe("Question 3?");
    end(c);
    const attempts = logLines.slice(logMark).filter((l) => l.step === "feature_question").map((l) => l.attempt);
    expect(attempts).toEqual([1, 2, 3, 1, 2, 1, 2, 3]);
  });

  it("M54-AC5: three failed replies pause the feature with the reason in words", async () => {
    const logMark = logLines.length;
    const before = chatRequests().length;
    const id = await newFeature([ONE_OPTION, NO_SUGGESTED, TWO_SUGGESTED, q(4)]);
    const f = await inState(id, "paused");
    expect(f.pause_reason).toContain("3 times");
    expect(f.pause_reason).toContain("suggested");
    expect(f.questions ?? []).toEqual([]);
    await Bun.sleep(150);
    expect(chatRequests().length - before).toBe(3);
    expect(logLines.slice(logMark).filter((l) => l.step === "feature_question").map((l) => l.attempt)).toEqual([1, 2, 3]);
    end(id);
  });

  it("M54-AC1 gap: the third question's request carries question 1 with its answer and question 2 with its answer", async () => {
    const id = await newFeature([q(1), q(2), q(3)]);
    await inState(id, "waiting_for_you");
    expect((await post(`/v1/features/${id}/answers`, { answer: "Yes" })).status).toBe(200);
    await waitFor(id, (f) => f.state === "waiting_for_you" && f.questions.length === 2, "second question");
    expect((await post(`/v1/features/${id}/answers`, { answer: "My own words" })).status).toBe(200);
    await waitFor(id, (f) => f.state === "waiting_for_you" && f.questions.length === 3, "third question");
    const body3 = chatRequests()[chatRequests().length - 1].body;
    const sent3 = body3.messages.map((m: any) => m.content).join("\n");
    expect(sent3).toContain("Question 1?");
    expect(sent3).toContain("Answer: Yes");
    expect(sent3).toContain("Question 2?");
    expect(sent3).toContain("Answer: My own words");
    end(id);
  });

  it("M54-AC4 gap: the job model resident before the first feature call is unloaded before the feature's chat, which goes to the review model", async () => {
    fake.preload(JOB, 32768);
    expect(((await client.ps()).models ?? []).map((m) => m.name)).toEqual([JOB]);
    const mark = fake.requests.length;
    const id = await newFeature([q(1)]);
    await inState(id, "waiting_for_you");
    const since = fake.requests.slice(mark);
    const unloadAt = since.findIndex((r) => r.path === "/api/generate" && r.body.model === JOB && r.body.keep_alive === 0);
    const chatAt = since.findIndex((r) => r.path === "/api/chat");
    expect(chatAt).toBeGreaterThanOrEqual(0);
    expect(unloadAt).toBeGreaterThanOrEqual(0);
    expect(unloadAt).toBeLessThan(chatAt);
    expect(since[chatAt].body.model).toBe(REVIEW);
    expect(((await client.ps()).models ?? []).map((m) => m.name)).toEqual([REVIEW]);
    end(id);
  });
});
