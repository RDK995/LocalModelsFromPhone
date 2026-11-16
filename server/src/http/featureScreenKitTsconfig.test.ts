import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { spawnSync } from "child_process";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { FeatureStore } from "../jobs/featureStore";
import { JobStore } from "../jobs/jobStore";
import { TYPESCRIPT_COMMANDS } from "../jobs/createProject";
import { appendProject } from "../jobs/projects";
import { GenerationManager } from "../generations/manager";
import { ModelManager } from "../models/manager";
import { OllamaClient } from "../ollama/client";
import { FAKE_REVIEW_MODEL, startFakeOllama } from "../../scripts/fake-ollama";

/**
 * M63zzzzzza-C2 / FR242 (2), cycle 1 F1: a project whose own tsconfig.json has a jsx setting other than the kit's and lacks DOM
 * in lib is merged (DOM added, own jsx kept), and the feature event says so rather than "kept as it is". Stub model, the
 * greeting-kits fixtures, and an injected installer. Setup mirrors server/src/http/featureScreenKit.test.ts (that file is not edited).
 */

process.env.KEN_CODE_KITS_DIR = join(import.meta.dir, "..", "..", "fixtures", "greeting-kits");
const base = mkdtempSync(join(tmpdir(), "feature-screen-kit-tsconfig-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const ENOUGH = JSON.stringify({ enough: true });
const SCREEN_REQUEST = "Front end screen with a header a text input field and a submit button";
const scenario = {
  name: "Shout at Ann",
  label: "new",
  given: [{ new_step: 'the name "Ann"' }],
  when: [{ new_step: "I greet them loudly" }],
  then: [{ new_step: 'the loud greeting number 1 reads "HELLO, ANN!"' }],
};
const PLAN = JSON.stringify({
  too_big: false,
  title: "Shout option",
  jobs: [{ title: "Job 1", request: "Do the change number 1", builds_on: [] }],
  checks: { feature: "Shout option", scenarios: [scenario] },
});
const CHECKS = JSON.stringify({ feature: "Shout option", scenarios: [{ ...scenario, job: 1 }] });

let replies: string[] = [];
const fake = startFakeOllama({
  installed: [JOB],
  chatReply: () => ({ message: { role: "assistant", content: replies.shift() ?? "{}" } }),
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
writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
const featureStore = new FeatureStore(join(base, "features"));
const jobStore = new JobStore(join(base, "jobs"));
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };

const screenKitInstall = async (dir: string) => {
  writeFileSync(join(dir, "bun.lock"), "fake lock\n");
  mkdirSync(join(dir, "node_modules"), { recursive: true });
  return { ok: true as const };
};
const generations = new GenerationManager(ollama);
const server = createServer({
  ollama,
  manager: generations,
  models: new ModelManager(ollama, generations, { pollIntervalMs: 10, maxWaitMs: 5000 }),
  port: 0,
  projects: { configFile },
  jobs: {
    jobsDir: join(base, "jobs"),
    featuresDir: join(base, "features"),
    worktreesDir: join(base, "wt"),
    loadJobModel: true,
    featureQuestions: true,
    featurePlanning: true,
    featureJobs: true,
    scenarioReview: false,
    stepDefinitionReview: false,
    queueMode: "run_on_my_word",
    jobModel: { ok: true, model: JOB, numCtx: 32768, reviewModel: FAKE_REVIEW_MODEL },
    screenKitInstall,
  },
});
afterAll(() => server.stop(true));
const call = (path: string, init: RequestInit = {}) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth, ...init });
async function waitFor(path: string, ok: (v: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 60000;
  for (;;) {
    const v = (await (await call(path)).json()) as any;
    if (ok(v)) return v;
    if (Date.now() > deadline) throw new Error(`stayed ${v.state} ${v.pause_reason ?? ""}, wanted ${what}`);
    await Bun.sleep(20);
  }
}

const git = (folder: string, ...args: string[]) => {
  const r = spawnSync("git", ["-c", "user.name=Owner", "-c", "user.email=owner@localhost", ...args], { cwd: folder, encoding: "utf-8" });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout.trim();
};
const addFiles = (folder: string, files: Record<string, string>, message: string) => {
  for (const [p, c] of Object.entries(files)) {
    mkdirSync(join(folder, p, ".."), { recursive: true });
    writeFileSync(join(folder, p), c);
  }
  git(folder, "add", "-A");
  git(folder, "commit", "-q", "-m", message);
};
/** A TypeScript project of the owner's own whose tsconfig.json has jsx "preserve" and lib without DOM. */
function ownerProject(name: string): string {
  const folder = join(base, "own", name);
  mkdirSync(folder, { recursive: true });
  git(folder, "init", "-q", "-b", "main");
  addFiles(folder, { "package.json": JSON.stringify({ name, version: "1.2.3", private: true }, null, 2) + "\n", "tsconfig.json": JSON.stringify({ compilerOptions: { target: "ES2022", jsx: "preserve", lib: ["ES2022"] } }, null, 2) + "\n" }, "owner one");
  addFiles(folder, { "src/index.ts": "export const x = 1;\n" }, "owner two");
  appendProject(configFile, { name, folder, language: "typescript", commands: TYPESCRIPT_COMMANDS } as any);
  return folder;
}

/** Asks for a feature, plans it with the stub model and approves the plan. Stops the feature afterwards on success. */
async function approveFeature(project: string): Promise<{ res: Response; body: any; id: string }> {
  replies = [ENOUGH, PLAN, CHECKS];
  const made = await call("/v1/features", { method: "POST", body: JSON.stringify({ project, description: SCREEN_REQUEST }) });
  expect(made.status).toBe(201);
  const id = ((await made.json()) as any).id as string;
  await waitFor(`/v1/features/${id}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
  replies = [];
  const res = await call(`/v1/features/${id}/plan/approve`, { method: "POST" });
  const body = await res.json();
  if (res.status === 200) await stopFeature(id);
  return { res, body, id };
}
/** Stops a feature whose job 1 is running, so its background model calls cannot take the next test's scripted replies. */
async function stopFeature(id: string): Promise<void> {
  if (featureStore.get(id)?.state === "stopped") return;
  await call(`/v1/features/${id}/stop`, { method: "POST", body: JSON.stringify({ confirm_reply: true }) });
  await waitFor(`/v1/features/${id}`, (f) => f.state === "stopped", "stopped");
  await Bun.sleep(200);
}

describe("screen kit tsconfig partial merge reported to the owner (M63zzzzzza-C2, FR242 (2))", () => {
  it("M63zzzzzza-AC2: own jsx preserve + lib without DOM → the kit commit adds DOM and keeps jsx; the event says DOM was added, not kept as it is", async () => {
    const folder = ownerProject("partialts");
    const { res, id } = await approveFeature("partialts");
    expect(res.status).toBe(200);
    const feature = featureStore.get(id)!;

    const ts = JSON.parse(git(folder, "show", `${feature.branch}:tsconfig.json`));
    expect(ts.compilerOptions.lib).toEqual(["ES2022", "DOM"]);
    expect(ts.compilerOptions.jsx).toBe("preserve");

    const events = (feature.events ?? []).filter((e: any) => e.kind === "screen_kit_file_kept" && e.detail.includes("tsconfig.json"));
    expect(events.map((e: any) => e.detail)).toEqual([
      `The project's own tsconfig.json was merged, not left as it is: DOM added to lib; your own jsx setting "preserve" was kept.`,
    ]);
    expect((feature.events ?? []).some((e: any) => e.detail.includes("kept as it is and not overwritten") && e.detail.includes("tsconfig.json"))).toBe(false);
  }, 120000);
});
