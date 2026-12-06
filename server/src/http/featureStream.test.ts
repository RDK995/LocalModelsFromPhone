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
import { buildJobRoutes } from "./jobRoutes";
import { buildFeatureRoutes } from "./featureRoutes";

/** M63r / FR117 / AC121: a feature-model call streamed in chunks (thinking and answer) gives the same outcome and sends the same request. */

const base = mkdtempSync(join(tmpdir(), "feature-stream-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const REVIEW = FAKE_REVIEW_MODEL;
const REPLY = JSON.stringify({ enough: false, questions: [{ question: "Which greeting?", options: [{ label: "Yes", suggested: true }, { label: "No", suggested: false }] }] });
const BAD = JSON.stringify({ enough: false, questions: [{ question: "Only one?", options: [{ label: "A", suggested: true }] }] });

let replies: string[] = [];
let chunked = false;
const fake = startFakeOllama({
  installed: [JOB],
  chatReply: () => ({ message: { role: "assistant", content: chunked ? "" : replies.shift() ?? REPLY } }),
  chatChunks: () => {
    if (!chunked) return undefined;
    const text = replies.shift() ?? REPLY;
    const third = Math.ceil(text.length / 3);
    return {
      chunks: [{ thinking: "Hmm, " }, { thinking: "let me see. ", content: text.slice(0, third) }, { content: text.slice(third, 2 * third) }, { content: text.slice(2 * third) }],
      delayMs: 5,
    };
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

async function waitFor(id: string, state: string): Promise<any> {
  const deadline = Date.now() + 20000;
  for (;;) {
    const f = (await (await get(`/v1/features/${id}`)).json()) as any;
    if (f.state === state) return f;
    if (Date.now() > deadline) throw new Error(`feature stayed ${f.state}, wanted ${state}`);
    await Bun.sleep(20);
  }
}
const chatRequests = () => fake.requests.filter((r) => r.path === "/api/chat");

async function run(script: string[], state: string): Promise<{ feature: any; bodies: any[] }> {
  replies = [...script];
  const before = chatRequests().length;
  const res = await post("/v1/features", { project: "demo", description: "Add a shout option to the greeting" });
  expect(res.status).toBe(201);
  const id = ((await res.json()) as any).id as string;
  const feature = await waitFor(id, state);
  await Bun.sleep(100);
  const bodies = chatRequests().slice(before).map((r) => r.body);
  featureStore.update(id, { state: "stopped" });
  return { feature, bodies };
}

describe("feature-model call streamed in chunks (M63r, FR117)", () => {
  it("setup: a ready project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    const folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    mkdirSync(join(folder, "src"), { recursive: true });
    writeFileSync(join(folder, "src", "greet.ts"), "export function greetPerson(name: string): string {\n  return `Hello, ${name}!`;\n}\n");
  }, 180000);

  it("M63r-AC1: a chunked thinking-and-answer reply gives the same stored question and the same request as the unchunked reply", async () => {
    chunked = false;
    const plain = await run([REPLY], "waiting_for_you");
    chunked = true;
    const streamed = await run([REPLY], "waiting_for_you");
    expect(streamed.feature.questions).toEqual(plain.feature.questions);
    expect(streamed.feature.questions[0].question).toBe("Which greeting?");
    expect(plain.bodies.length).toBe(1);
    expect(streamed.bodies.length).toBe(1);
    expect(streamed.bodies[0]).toEqual(plain.bodies[0]);
    expect(streamed.bodies[0]).toMatchObject({ model: REVIEW, think: true });
    expect(streamed.bodies[0].options.num_ctx).toBe(32768);
    expect(streamed.bodies[0].messages.length).toBeGreaterThan(0);
    expect(streamed.bodies[0].format).toBeDefined();
  });

  it("M63r-AC2: streamed replies that are all unusable pause the feature exactly as unstreamed ones do", async () => {
    chunked = false;
    const plain = await run([BAD, BAD, BAD], "paused");
    chunked = true;
    const streamed = await run([BAD, BAD, BAD], "paused");
    expect(streamed.feature.pause_reason).toBe(plain.feature.pause_reason);
    expect(streamed.feature.pause_reason).toContain("3 times");
    expect(streamed.bodies.length).toBe(3);
    expect(plain.bodies.length).toBe(3);
  });
});

/**
 * M63r-AC2: a hand-rolled fake Ollama whose /api/chat stream breaks part-way (after thinking and answer chunks have arrived), next to
 * one that fails before streaming (HTTP 500). The feature routes and the job service are the real ones, called directly so the test
 * can also read the service's feature live words.
 */
describe("feature-model stream that errors part-way (M63r-AC2, FR117)", () => {
  let mode: "midway" | "status" = "status";
  let releaseBreak: () => void = () => {};
  const chatBodies: any[] = [];
  const enc = new TextEncoder();
  const line = (o: unknown) => enc.encode(JSON.stringify(o) + "\n");
  const brokenOllama = Bun.serve({
    port: 0,
    async fetch(req) {
      const path = new URL(req.url).pathname;
      const body: any = req.method === "POST" ? await req.json().catch(() => ({})) : undefined;
      if (path === "/api/show") return Response.json({ details: {}, model_info: {}, capabilities: ["thinking"] });
      if (path === "/api/tags") return Response.json({ models: [JOB, REVIEW].map((name) => ({ name, model: name, size: 1, details: {} })) });
      if (path === "/api/ps") return Response.json({ models: [] });
      if (path !== "/api/chat") return Response.json({ error: "not found" }, { status: 404 });
      chatBodies.push(body);
      if (mode === "status") return Response.json({ error: "scripted failure" }, { status: 500 });
      const broken = new Promise<void>((resolve) => (releaseBreak = resolve));
      const stream = new ReadableStream({
        async start(controller) {
          controller.enqueue(line({ model: body.model, message: { role: "assistant", content: "", thinking: "Hmm, " }, done: false }));
          controller.enqueue(line({ model: body.model, message: { role: "assistant", content: REPLY.slice(0, 20), thinking: "let me see." }, done: false }));
          await broken;
          controller.error(new Error("connection lost mid-stream"));
        },
      });
      return new Response(stream, { headers: { "Content-Type": "application/x-ndjson" } });
    },
  });
  afterAll(() => brokenOllama.stop(true));

  const brokenClient = new OllamaClient(`http://127.0.0.1:${brokenOllama.port}`);
  const brokenState: OllamaStateClient = {
    chat: (r, s, t) => brokenClient.chat(r, s, t),
    tags: () => brokenClient.tags(),
    ps: () => brokenClient.ps(),
    load: (n, o) => brokenClient.load(n, o),
    unload: (n) => brokenClient.unload(n),
    show: (n) => brokenClient.show(n),
  };
  const jobsOptions = {
    jobsDir: join(base, "broken-jobs"),
    featuresDir: join(base, "broken-features"),
    worktreesDir: join(base, "broken-wt"),
    featureQuestions: true,
    jobModel: { ok: true as const, model: JOB, numCtx: 32768, reviewModel: REVIEW },
  };
  const brokenStore = new FeatureStore(jobsOptions.featuresDir);
  const jobRoutes = buildJobRoutes(jobsOptions, { configFile }, brokenState);
  const featureRoutes = buildFeatureRoutes(jobsOptions, { configFile }, jobRoutes.featureModel, jobRoutes.service);
  const route = (method: string, path: string) => featureRoutes.find((r) => r.method === method && r.path === path)!;
  const createFeature = () =>
    route("POST", "/v1/features").handler(
      new Request("http://local/v1/features", { method: "POST", body: JSON.stringify({ project: "demo", description: "Add a shout option to the greeting" }) }),
      {},
      undefined as never
    );
  const readFeature = async (id: string) =>
    (await (await route("GET", "/v1/features/{id}").handler(new Request(`http://local/v1/features/${id}`), { id }, undefined as never)).json()) as any;
  const waitUntil = async (what: string, ok: () => boolean | Promise<boolean>) => {
    const deadline = Date.now() + 20000;
    for (;;) {
      if (await ok()) return;
      if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}`);
      await Bun.sleep(10);
    }
  };

  async function runBroken(which: "midway" | "status"): Promise<{ id: string; feature: any; bodies: any[] }> {
    mode = which;
    const before = chatBodies.length;
    const res = await createFeature();
    expect(res.status).toBe(201);
    const id = ((await res.json()) as any).id as string;
    if (which === "midway") {
      // Part-way: the thinking and answer words that arrived are held, in flight, before the stream breaks.
      await waitUntil("words part-way", () => jobRoutes.service!.featureLiveWords(id).words !== "");
      expect(jobRoutes.service!.featureLiveWords(id)).toEqual({ in_flight: true, step: "feature_question", thinking: "Hmm, let me see.", words: REPLY.slice(0, 20) });
      releaseBreak();
    }
    await waitUntil("pause", async () => (await readFeature(id)).state === "paused");
    await Bun.sleep(100);
    const feature = await readFeature(id);
    brokenStore.update(id, { state: "stopped" });
    return { id, feature, bodies: chatBodies.slice(before) };
  }

  it("a question call whose stream breaks part-way pauses the feature exactly as a call that fails unstreamed, and its live words end not in flight", async () => {
    const plain = await runBroken("status");
    const streamed = await runBroken("midway");
    // Same handling as today: a failed call (an error, not an unusable reply) is not retried; the feature pauses at the question step.
    expect(plain.bodies.length).toBe(1);
    expect(streamed.bodies.length).toBe(1);
    expect(streamed.bodies[0]).toEqual(plain.bodies[0]);
    const outcome = (f: any) => ({ state: f.state, pause_step: f.pause_step, pause_choices: f.pause_choices, pause_suggested: f.pause_suggested, questions: f.questions, question_rounds: f.question_rounds });
    expect(outcome(streamed.feature)).toEqual(outcome(plain.feature));
    expect(streamed.feature).toMatchObject({ state: "paused", pause_step: "questions", pause_suggested: "try_again" });
    const prefix = "The feature questions could not be asked: ";
    expect(plain.feature.pause_reason).toBe(`${prefix}Ollama /api/chat failed: 500`);
    expect(streamed.feature.pause_reason.startsWith(prefix)).toBe(true);
    expect(streamed.feature.pause_reason.length).toBeGreaterThan(prefix.length);
    // The broken call's words are kept, no longer in flight; the unstreamed failure's call ended with none.
    expect(jobRoutes.service!.featureLiveWords(streamed.id)).toEqual({ in_flight: false, step: "feature_question", thinking: "Hmm, let me see.", words: REPLY.slice(0, 20) });
    expect(jobRoutes.service!.featureLiveWords(plain.id)).toEqual({ in_flight: false, step: "feature_question", thinking: "", words: "" });
  }, 60000);
});
