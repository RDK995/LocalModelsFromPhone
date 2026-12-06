import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { FeatureStore } from "../jobs/featureStore";
import { featureCommentary } from "../jobs/featureCommentary";
import { GenerationManager } from "../generations/manager";
import { ModelManager } from "../models/manager";
import { OllamaClient } from "../ollama/client";
import { FAKE_REVIEW_MODEL, startFakeOllama } from "../../scripts/fake-ollama";

/**
 * M63r T3 / FR117: GET /v1/features/{id}/commentary over HTTP, with a scripted fake Ollama asking a question, the real Ollama client
 * and model manager, and the job-model port on (as production runs).
 */

const base = mkdtempSync(join(tmpdir(), "feature-commentary-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const REVIEW = FAKE_REVIEW_MODEL;

const q = (n: number, options = [{ label: "Yes", suggested: true }, { label: "No", suggested: false }]) =>
  JSON.stringify({ enough: false, questions: [{ question: `Question ${n}?`, options }] });
/** Scripted replies for the feature calls, in order; empty gives a plain valid question. */
let replies: string[] = [];
const fake = startFakeOllama({
  installed: [JOB],
  chatReply: () => ({ message: { role: "assistant", content: replies.shift() ?? q(99) } }),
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

// The feature model's FR41 log lines are kept off the test output.
const realLog = console.log;
console.log = (...args: unknown[]) => {
  try {
    const v = JSON.parse(String(args[0]));
    if (v?.event === "job_model_call") return;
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

/** A new feature with the scripted replies; the project is freed again by `end`. */
async function newFeature(script: string[], description = "Add a shout option to the greeting"): Promise<string> {
  replies = [...script];
  const res = await post("/v1/features", { project: "demo", description });
  expect(res.status).toBe(201);
  return ((await res.json()) as any).id;
}
const end = (id: string) => featureStore.update(id, { state: "stopped" });

describe("feature commentary over HTTP (M63r T3, FR117)", () => {
  it("setup: a ready project with source", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    const folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    mkdirSync(join(folder, "src"), { recursive: true });
    writeFileSync(join(folder, "src", "greet.ts"), "export function greetPerson(name: string): string {\n  return `Hello, ${name}!`;\n}\n");
  }, 180000);

  it("AC2: the commentary is built from the stored record, newest first, with the question, the answer and the model call", async () => {
    const id = await newFeature([q(1), q(2)]);
    await waitFor(id, (f) => f.state === "waiting_for_you" && f.questions.length === 1, "first question");
    expect((await post(`/v1/features/${id}/answers`, { answer: "Yes" })).status).toBe(200);
    await waitFor(id, (f) => f.state === "waiting_for_you" && f.questions.length === 2, "second question");

    const res = await get(`/v1/features/${id}/commentary`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { feature_id: string; lines: string[] };
    expect(body.feature_id).toBe(id);
    const lines = body.lines;
    const stored = featureStore.get(id)!;
    expect(lines).toEqual(featureCommentary(stored));
    const at = (text: string) => lines.indexOf(text);
    const opening = 'You asked for a feature: "Add a shout option to the greeting".';
    expect(lines[lines.length - 1]).toBe(opening);
    expect(at('The feature model asked: "Question 1?"')).toBeGreaterThan(-1);
    expect(at('You answered "Yes".')).toBeGreaterThan(-1);
    expect(at("The feature model thought of questions to ask (try 1) and that worked.")).toBeGreaterThan(-1);
    // Newest first: the second question is above the answer, which is above the first question, which is above the opening.
    expect(at('The feature model asked: "Question 2?"')).toBeLessThan(at('You answered "Yes".'));
    expect(at('You answered "Yes".')).toBeLessThan(at('The feature model asked: "Question 1?"'));
    expect(at('The feature model asked: "Question 1?"')).toBeLessThan(at(opening));
    end(id);
  });

  it("an unknown feature id gives 404 feature_not_found", async () => {
    const res = await get("/v1/features/no-such-feature/commentary");
    expect(res.status).toBe(404);
    expect(((await res.json()) as any).error).toBe("feature_not_found");
  });
});
