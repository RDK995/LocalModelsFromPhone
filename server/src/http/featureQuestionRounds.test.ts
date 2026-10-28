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

/** M63m / FR115 / AC117: the feature model's questions come in rounds of 1-5, over HTTP, with a scripted fake Ollama. */

const base = mkdtempSync(join(tmpdir(), "feature-question-rounds-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const REVIEW = FAKE_REVIEW_MODEL;

const opts = (n = 2, suggested = 1) => Array.from({ length: n }, (_, i) => ({ label: `Opt${i}`, suggested: i < suggested }));
/** A round reply of `n` questions, numbered from `from`. */
const round = (n: number, from = 1) =>
  JSON.stringify({ enough: false, questions: Array.from({ length: n }, (_, i) => ({ question: `Question ${from + i}?`, options: opts() })) });
const ENOUGH = JSON.stringify({ enough: true });
const ONE_OPTION = JSON.stringify({ enough: false, questions: [{ question: "Only one?", options: opts(1) }] });
const NO_SUGGESTED = JSON.stringify({ enough: false, questions: [{ question: "None?", options: opts(2, 0) }] });

let replies: string[] = [];
/** Every chat request body the fake received, in order (only feature_question calls happen: planning is off). */
const received: any[] = [];
const fake = startFakeOllama({
  installed: [JOB],
  chatReply: (req) => {
    received.push(req);
    return { message: { role: "assistant", content: replies.shift() ?? round(1, 99) } };
  },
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

const realLog = console.log;
console.log = (...args: unknown[]) => {
  try {
    if (JSON.parse(String(args[0]))?.event === "job_model_call") return;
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
const end = (id: string) => featureStore.update(id, { state: "stopped" });

async function newFeature(script: string[]): Promise<string> {
  replies = [...script];
  const res = await post("/v1/features", { project: "demo", description: "Add a shout option to the greeting" });
  expect(res.status).toBe(201);
  return ((await res.json()) as any).id;
}
const userText = (req: any): string => req.messages.filter((m: any) => m.role === "user").map((m: any) => m.content).join("\n");

describe("feature question rounds (M63m, FR115)", () => {
  it("setup: a ready project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    const folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    mkdirSync(join(folder, "src"), { recursive: true });
    writeFileSync(join(folder, "src", "greet.ts"), "export function greetPerson(name: string): string {\n  return `Hello, ${name}!`;\n}\n");
  }, 180000);

  it("M63m-AC1: rounds of 1 and of 5 questions are accepted and GET carries the waiting round", async () => {
    for (const n of [1, 5]) {
      const id = await newFeature([round(n)]);
      const f = await inState(id, "waiting_for_you");
      expect(f.questions.length).toBe(n);
      expect(f.questions.every((x: any) => x.round === 1)).toBe(true);
      expect(f.waiting_round.round).toBe(1);
      expect(f.waiting_round.questions.length).toBe(n);
      expect(f.waiting_round.questions[0].question).toBe("Question 1?");
      end(id);
    }
  });

  it("M63m-AC1: a round of 6, a round of 0, then a valid one is accepted on the third call", async () => {
    const before = received.length;
    const empty = JSON.stringify({ enough: false, questions: [] });
    const id = await newFeature([round(6), empty, round(2)]);
    const f = await inState(id, "waiting_for_you");
    expect(received.length - before).toBe(3);
    expect(f.questions.length).toBe(2);
    expect(userText(received[received.length - 1])).toContain("did not fit the form");
    end(id);
  });

  it("M63m-AC1: a question with one option, or with no suggested option, is refused and asked again", async () => {
    for (const bad of [ONE_OPTION, NO_SUGGESTED]) {
      const before = received.length;
      const id = await newFeature([bad, round(1)]);
      const f = await inState(id, "waiting_for_you");
      expect(received.length - before).toBe(2);
      expect(f.questions[0].question).toBe("Question 1?");
      end(id);
    }
  });

  it("M63m-AC1: three bad replies pause the feature", async () => {
    const before = received.length;
    const id = await newFeature([round(6), round(6), round(0)]);
    const f = await inState(id, "paused");
    expect(received.length - before).toBe(3);
    expect(f.pause_reason).toContain("did not fit the expected form 3 times");
    end(id);
  });

  it("M63m-AC2: a round's answers sent together are followed by a call that sees every earlier question and answer; a wrong count is refused", async () => {
    const id = await newFeature([round(2), round(1, 3), ENOUGH]);
    await inState(id, "waiting_for_you");
    const wrong = await post(`/v1/features/${id}/answers`, { answers: ["only one"] });
    expect(wrong.status).toBe(400);
    expect(((await wrong.json()) as any).error).toBe("invalid_request");
    expect((await post(`/v1/features/${id}/answers`, { answer: "single" })).status).toBe(400); // the round has two questions
    expect((await post(`/v1/features/${id}/answers`, { answers: ["A one", " "] })).status).toBe(400);
    const ok = await post(`/v1/features/${id}/answers`, { answers: [" Alpha ", "Beta"] });
    expect(ok.status).toBe(200);
    const f = await waitFor(id, (x) => x.state === "waiting_for_you" && x.questions.length === 3, "second round");
    expect(f.questions.map((x: any) => x.answer)).toEqual(["Alpha", "Beta", undefined]);
    expect(f.questions[2].round).toBe(2);
    expect(f.waiting_round.round).toBe(2);
    const seen = userText(received[received.length - 1]);
    for (const s of ["Question 1?", "Question 2?", "Answer: Alpha", "Answer: Beta", "Round 1:"]) expect(seen).toContain(s);
    expect(seen).toMatch(/round 2/i);
    // no waiting round: a late answer is refused
    await post(`/v1/features/${id}/answers`, { answer: "Gamma" });
    await inState(id, "planning");
    expect((await post(`/v1/features/${id}/answers`, { answer: "again" })).status).toBe(409);
    end(id);
  });

  it("M63m-AC2: a following enough reply moves the feature to planning, recorded as the model's", async () => {
    const id = await newFeature([round(1), ENOUGH]);
    await inState(id, "waiting_for_you");
    await post(`/v1/features/${id}/answers`, { answers: ["x"] });
    const f = await inState(id, "planning");
    expect(f.questions_ended.by).toBe("model");
    expect(f.questions_ended.round).toBe(1);
    end(id);
  });

  it("M63m-AC2: after the third round's answers planning starts with no further question call", async () => {
    const id = await newFeature([round(2), round(1, 3), round(3, 4), round(1, 99)]);
    for (const [i, n] of [2, 1, 3].entries()) {
      await waitFor(id, (f) => f.state === "waiting_for_you" && f.waiting_round?.round === i + 1, `round ${i + 1}`);
      expect((await post(`/v1/features/${id}/answers`, { answers: Array.from({ length: n }, (_, k) => `a${i}${k}`) })).status).toBe(200);
    }
    const f = await inState(id, "planning");
    const calls = received.length;
    await Bun.sleep(300);
    expect(received.length).toBe(calls);
    expect(f.questions.length).toBe(6);
    expect(f.questions_ended.by).toBe("round_limit");
    expect(f.questions_ended.round).toBe(3);
    end(id);
  });

  it("M63m-AC3: enough while a round waits ends the questions; the record holds every round, its answers and its call", async () => {
    const id = await newFeature([round(2), round(2, 3)]);
    await inState(id, "waiting_for_you");
    await post(`/v1/features/${id}/answers`, { answers: ["a", "b"] });
    await waitFor(id, (f) => f.state === "waiting_for_you" && f.waiting_round?.round === 2, "round 2");
    const before = received.length;
    const res = await post(`/v1/features/${id}/enough`);
    expect(res.status).toBe(200);
    const f = await inState(id, "planning");
    await Bun.sleep(200);
    expect(received.length).toBe(before);
    expect(f.questions_ended.by).toBe("owner");
    expect(f.questions_ended.round).toBe(2);
    const saved = JSON.parse(readFileSync(join(featuresDir, `${id}.json`), "utf-8"));
    expect(saved.questions.map((x: any) => [x.round, x.answer])).toEqual([[1, "a"], [1, "b"], [2, undefined], [2, undefined]]);
    expect(saved.question_rounds.map((r: any) => r.round)).toEqual([1, 2]);
    expect(saved.question_rounds.every((r: any) => r.call && typeof r.call === "object")).toBe(true);
    expect(saved.question_rounds[0].answered_at).toBeTruthy();
    expect(saved.question_rounds[1].answered_at).toBeUndefined();
    end(id);
  });

  it("M63m-AC4: a feature saved before this change, waiting on a single question, is a round of one and its answer is accepted", async () => {
    const legacy = featureStore.create({ name: "demo", language: "typescript" }, "An old feature");
    featureStore.update(legacy.id, { state: "waiting_for_you", questions: [{ question: "Old?", options: opts() }] });
    const f = (await (await get(`/v1/features/${legacy.id}`)).json()) as any;
    expect(f.waiting_round).toEqual({ round: 1, questions: [{ question: "Old?", options: opts() }] });
    const ok = await post(`/v1/features/${legacy.id}/answers`, { answer: "x" });
    expect(ok.status).toBe(200);
    expect(featureStore.get(legacy.id)!.questions![0].answer).toBe("x");
    end(legacy.id);
  });

  it("M63m-AC4: a legacy record with one answered and one waiting question is served as round 2", async () => {
    const legacy = featureStore.create({ name: "demo", language: "typescript" }, "An older feature");
    featureStore.update(legacy.id, {
      state: "waiting_for_you",
      questions: [{ question: "First?", options: opts(), answer: "yes" }, { question: "Second?", options: opts() }],
    });
    const f = (await (await get(`/v1/features/${legacy.id}`)).json()) as any;
    expect(f.waiting_round.round).toBe(2);
    expect(f.waiting_round.questions.map((x: any) => x.question)).toEqual(["Second?"]);
    end(legacy.id);
  });
});
