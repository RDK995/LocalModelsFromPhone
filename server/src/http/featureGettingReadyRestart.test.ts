import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { spawnSync } from "child_process";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { FeatureStore } from "../jobs/featureStore";
import { createProject } from "../jobs/createProject";
import { GenerationManager } from "../generations/manager";
import { ModelManager } from "../models/manager";
import { OllamaClient } from "../ollama/client";
import { FAKE_REVIEW_MODEL, startFakeOllama } from "../../scripts/fake-ollama";

/**
 * M63zzzzzzzb-T1 / FR263 (5), (7): a server started over saved state holding a job still "getting_ready" hands it back to its feature.
 * Feature running: the rewrite reruns for that same job (one record), which then moves on to its usual first step. Feature paused,
 * stopped, done or gone: the job ends "stopped" with a reason naming that; never "interrupted", never left "getting_ready".
 * A first server holds each rewrite reply for ever (so it can never write into the shared dirs), is stopped, and a second server starts
 * over the same jobs and features directories.
 */

const base = mkdtempSync(join(tmpdir(), "feature-getting-ready-restart-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const ENOUGH = JSON.stringify({ enough: true });
const NO_QUESTIONS = JSON.stringify({ questions: [] });
const rw = (text: string) => JSON.stringify({ request: text });
const check = (n: number) => ({
  name: `Shout at Ann ${n}`,
  label: "new",
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: `the loud greeting number ${n} reads "HELLO, ANN!"` }],
});
const planOf = (n: number) =>
  JSON.stringify({
    too_big: false,
    title: "Shout option",
    jobs: [{ title: "Job 1", request: `Do the change number ${n}`, builds_on: [] }],
    checks: { feature: "Shout option", scenarios: [check(n)] },
  });
const planAndChecks = (n: number): string[] => [
  planOf(n),
  JSON.stringify({ feature: "Shout option", scenarios: [{ ...check(n), job: 1 }] }),
];
const proposal = (n: number) => JSON.stringify({ feature: "Greeting", scenarios: [check(n)] });

let replies: string[] = [];
const fake = startFakeOllama({
  installed: [JOB],
  chatReply: () => ({ message: { role: "assistant", content: replies.shift() ?? "{}" } }),
});
afterAll(() => fake.stop());
const client = new OllamaClient(fake.url);
const REWRITE_MARK = "Rewrite the planned job request";
/** While set, the next rewrite call is held for ever (its promise never settles); it is cleared as that call enters. */
let holdNext: (() => void) | null = null;
async function* heldChat(r: Parameters<OllamaClient["chat"]>[0], s?: AbortSignal, t?: Parameters<OllamaClient["chat"]>[2]) {
  if (holdNext && String(r.messages?.[0]?.content).includes(REWRITE_MARK)) {
    const entered = holdNext;
    holdNext = null;
    entered();
    await new Promise<void>(() => {});
  }
  yield* client.chat(r, s, t);
}
const ollama: OllamaStateClient = {
  chat: (r, s, t) => heldChat(r, s, t),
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
const jobsDir = join(base, "jobs");
const featuresDir = join(base, "features");
const featureStore = new FeatureStore(featuresDir);
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const start = () => {
  const generations = new GenerationManager(ollama);
  return createServer({
    ollama,
    manager: generations,
    models: new ModelManager(ollama, generations, { pollIntervalMs: 10, maxWaitMs: 5000 }),
    port: 0,
    projects: { configFile },
    jobs: {
      jobsDir,
      featuresDir,
      worktreesDir: join(base, "wt"),
      loadJobModel: true,
      featureQuestions: true,
      featurePlanning: true,
      featureJobs: true,
      featureRewrite: true,
      scenarioReview: false,
      stepDefinitionReview: false,
      queueMode: "run_on_my_word",
      jobModel: { ok: true, model: JOB, numCtx: 32768, reviewModel: FAKE_REVIEW_MODEL },
    },
  });
};
let server = start();
afterAll(() => server.stop(true));
const post = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth });
const get = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth });
async function waitFor(path: string, ok: (v: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 60000;
  for (;;) {
    const v = (await (await get(path)).json()) as any;
    if (ok(v)) return v;
    if (Date.now() > deadline) throw new Error(`stayed ${v.state}/${v.stage} ${v.pause_reason ?? ""}, wanted ${what}`);
    await Bun.sleep(20);
  }
}

const seeded: Record<"running" | "paused" | "stopped" | "done" | "gone", { id: string; jobId: string }> = {} as any;

describe("a job left getting_ready by a restart is handed back to its feature (M63zzzzzzzb-T1, FR263 (5), (7))", () => {
  it("setup: a ready project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    const folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("setup: five features each hold a getting_ready job, then the server is stopped and the features' states set", async () => {
    let n = 500;
    // the first four are made to the point where job 1 waits for the owner, then their job record is saved back as getting_ready (below);
    // the running one is a real held rewrite (it needs the model slot, so it is last, and its reply never arrives)
    for (const kind of ["paused", "stopped", "done", "gone", "running"] as const) {
      n += 1;
      replies = [ENOUGH, ...planAndChecks(n)];
      const created = await fetch(`http://127.0.0.1:${server.port}/v1/features`, {
        method: "POST",
        headers: auth,
        body: JSON.stringify({ project: "demo", description: `Add a shout option ${n}` }),
      });
      expect(created.status).toBe(201);
      const id = ((await created.json()) as any).id as string;
      await waitFor(`/v1/features/${id}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
      if (kind === "running") {
        const entered = new Promise<void>((r) => (holdNext = r));
        expect((await post(`/v1/features/${id}/plan/approve`)).status).toBe(200);
        await entered;
      } else {
        replies = [rw(`Rewritten ${n}`), NO_QUESTIONS, proposal(n)];
        expect((await post(`/v1/features/${id}/plan/approve`)).status).toBe(200);
      }
      const f = await waitFor(`/v1/features/${id}`, (x) => (x.jobs ?? []).length === 1, "job 1 listed");
      const jobId = f.jobs[0].id as string;
      await waitFor(`/v1/jobs/${jobId}`, (j) => (kind === "running" ? j.state === "getting_ready" : j.state === "waiting_for_you"), "job 1 ready");
      seeded[kind] = { id, jobId };
      // only one feature at a time may be running for the project
      if (kind !== "running") featureStore.update(id, { state: "stopped" });
    }
    server.stop(true);
    // job 1 of each of the first four goes back to how it is while getting ready: the planned request, nothing run for it
    for (const kind of ["paused", "stopped", "done", "gone"] as const) {
      const file = join(jobsDir, `${seeded[kind].jobId}.json`);
      const saved = JSON.parse(readFileSync(file, "utf-8"));
      for (const key of ["planned_request", "request_rewrite", "handoff_note"]) delete saved[key];
      Object.assign(saved, { state: "getting_ready", waiting_for: null, stage: null, current_task: null, questions: [], proposals: [], request: `Do the change number ${saved.request.replace(/\D/g, "")}` });
      saved.events = saved.events.filter((e: any) => e.kind === "created");
      writeFileSync(file, JSON.stringify(saved));
    }
    featureStore.update(seeded.paused.id, { state: "paused" });
    featureStore.update(seeded.stopped.id, { state: "stopped" });
    featureStore.update(seeded.done.id, { state: "done" });
    rmSync(join(featuresDir, `${seeded.gone.id}.json`));
    // the old server's held rewrite never settles, so nothing of its can write after the restart
    replies = [rw("Rewritten after restart"), NO_QUESTIONS, proposal(505)];
    server = start();
  }, 600000);

  it("M63zzzzzzzb-AC1: the running feature's job reruns its rewrite on the same id and moves on to its first step; one record for the try", async () => {
    const { id, jobId } = seeded.running;
    const j = await waitFor(`/v1/jobs/${jobId}`, (x) => x.state === "waiting_for_you" || x.state === "stuck" || x.state === "stopped", "waiting_for_you");
    expect(j.state).toBe("waiting_for_you");
    expect(j.request).toBe("Rewritten after restart");
    expect(j.planned_request).toBe("Do the change number 505");
    expect(j.request_rewrite).toEqual({ outcome: "rewritten" });
    expect(j.events.filter((e: any) => e.kind === "interrupted").length).toBe(0);
    expect(j.events.filter((e: any) => e.kind === "request_rewritten").length).toBe(1);
    const f = (await (await get(`/v1/features/${id}`)).json()) as any;
    expect(f.state).toBe("running");
    expect(f.jobs.map((e: any) => e.id)).toEqual([jobId]);
    const all = (((await (await get("/v1/jobs")).json()) as any).jobs as any[]).filter((x) => x.feature?.id === id);
    expect(all.map((x) => x.id)).toEqual([jobId]);
  }, 120000);

  it.each([
    ["paused", "was paused"],
    ["stopped", "was stopped"],
    ["done", "was done"],
    ["gone", "could no longer be found"],
  ] as const)("M63zzzzzzzb-AC2: a getting_ready job whose feature is %s ends stopped, never interrupted", async (kind, words) => {
    const j = await waitFor(`/v1/jobs/${seeded[kind].jobId}`, (x) => x.state !== "getting_ready", "no longer getting_ready");
    expect(j.state).toBe("stopped");
    const stopEvent = j.events.find((e: any) => e.kind === "stopped");
    expect(stopEvent?.detail).toBe(`Stopped at server start because the feature ${words}.`);
    expect(j.events.filter((e: any) => e.kind === "interrupted").length).toBe(0);
    expect(j.events.filter((e: any) => e.kind === "request_rewritten" || e.kind === "request_rewrite_failed").length).toBe(0);
  }, 90000);
});
