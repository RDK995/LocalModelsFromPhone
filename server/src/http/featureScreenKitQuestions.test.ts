import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { FeatureStore } from "../jobs/featureStore";
import { GenerationManager } from "../generations/manager";
import { ModelManager } from "../models/manager";
import { OllamaClient } from "../ollama/client";
import { FAKE_REVIEW_MODEL, startFakeOllama } from "../../scripts/fake-ollama";

/** M63zzzzzzba-AC1 / FR242 (3) / AC241: a screen feature's framework question is dropped and "React (screen kit)" recorded. */

const base = mkdtempSync(join(tmpdir(), "feature-screen-kit-questions-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const features = (JSON.parse(readFileSync(join(import.meta.dir, "../../../.harness/e2e/test-features.json"), "utf-8")) as { features: { name: string; request: string }[] }).features;
const requestOf = (name: string) => features.find((f) => f.name === name)!.request;
const SCREEN = requestOf("e2e-front-end-screen");
const NON_SCREEN = requestOf("e2e-word-count");

const FRAMEWORK_Q = { question: "Which framework should the screen use?", options: [{ label: "React", suggested: true }, { label: "Vue", suggested: false }, { label: "plain TypeScript", suggested: false }] };
const OTHER_Q = { question: "What should the button say?", options: [{ label: "Submit", suggested: true }, { label: "Send", suggested: false }] };
const reply = (...questions: object[]) => JSON.stringify({ enough: false, questions });
const ENOUGH = JSON.stringify({ enough: true });

let replies: string[] = [];
const received: any[] = [];
const fake = startFakeOllama({
  installed: [JOB],
  chatReply: (req) => {
    received.push(req);
    return { message: { role: "assistant", content: replies.shift() ?? reply({ question: "Filler?", options: [{ label: "Yes", suggested: true }, { label: "No", suggested: false }] }) } };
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
    jobModel: { ok: true, model: JOB, numCtx: 32768, reviewModel: FAKE_REVIEW_MODEL },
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
const userText = (req: any): string => (req.messages as { role: string; content: string }[]).filter((m) => m.role === "user").map((m) => m.content).join("\n");

async function newFeature(script: string[], description: string): Promise<string> {
  replies = [...script];
  const res = await post("/v1/features", { project: "demo", description });
  expect(res.status).toBe(201);
  return ((await res.json()) as any).id;
}
const recordedOf = (f: any) => (f.questions as any[]).filter((q) => q.answer === "React (screen kit)");

describe("screen feature framework question (M63zzzzzzba-AC1, FR242 (3))", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 180000);

  it("(a) the owner sees only the other question; the feature records React (screen kit); the answer lands on the right question", async () => {
    const id = await newFeature([reply(FRAMEWORK_Q, OTHER_Q), ENOUGH], SCREEN);
    const f = await inState(id, "waiting_for_you");
    expect(f.waiting_round.questions.map((q: any) => q.question)).toEqual([OTHER_Q.question]);
    expect(recordedOf(f).length).toBe(1);
    expect(f.questions.some((q: any) => q.question === FRAMEWORK_Q.question)).toBe(false);
    const ok = await post(`/v1/features/${id}/answers`, { answer: "Send" });
    expect(ok.status).toBe(200);
    const after = await inState(id, "planning");
    expect(after.questions.find((q: any) => q.question === OTHER_Q.question).answer).toBe("Send");
    expect(recordedOf(after).length).toBe(1);
    // (b) the next model request already carries the recorded answer
    const seen = userText(received[received.length - 1]);
    expect(seen).toContain("Answer: React (screen kit)");
    expect(seen).toContain("Answer: Send");
    end(id);
  });

  it("(c) a non-screen TypeScript feature's framework question is still shown and nothing is recorded", async () => {
    const id = await newFeature([reply(FRAMEWORK_Q, OTHER_Q)], NON_SCREEN);
    const f = await inState(id, "waiting_for_you");
    expect(f.waiting_round.questions.map((q: any) => q.question)).toEqual([FRAMEWORK_Q.question, OTHER_Q.question]);
    expect(recordedOf(f).length).toBe(0);
    expect(f.questions.some((q: any) => q.server_answer)).toBe(false);
    end(id);
  });

  it("(d) a screen feature whose reply holds only a framework question has no question to answer and goes on as if the model said enough", async () => {
    const id = await newFeature([reply(FRAMEWORK_Q)], SCREEN);
    const f = await inState(id, "planning");
    expect(f.waiting_round).toBeUndefined();
    expect(f.questions_ended.by).toBe("model");
    expect(f.questions_ended.round).toBe(0);
    expect(recordedOf(f).length).toBe(1);
    expect(f.questions.length).toBe(1);
    end(id);
  });

  it("(e) the recorded entry appears once even when a second round asks a framework question again", async () => {
    const id = await newFeature([reply(FRAMEWORK_Q, OTHER_Q), reply(FRAMEWORK_Q, { question: "Second other?", options: OTHER_Q.options })], SCREEN);
    await inState(id, "waiting_for_you");
    expect((await post(`/v1/features/${id}/answers`, { answer: "Send" })).status).toBe(200);
    const f = await waitFor(id, (x) => x.state === "waiting_for_you" && x.waiting_round?.round === 2, "round 2");
    expect(f.waiting_round.questions.map((q: any) => q.question)).toEqual(["Second other?"]);
    expect(recordedOf(f).length).toBe(1);
    end(id);
  });
});
