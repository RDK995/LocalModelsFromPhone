import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { spawnSync } from "child_process";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { FEATURE_CHECKS_FIXUP_MENU_INSTRUCTION } from "../jobs/featurePlan";
import { GenerationManager } from "../generations/manager";
import { ModelManager } from "../models/manager";
import { OllamaClient } from "../ollama/client";
import { FAKE_REVIEW_MODEL, startFakeOllama } from "../../scripts/fake-ollama";

/**
 * M63zzzzzu-T2 (FR237 (3), (4), AC236): with `checkMenu` on, a checks fix-up whose try turns down every check written for a
 * job still missing because each one looks only in the harness's own folders (features/) pauses after that try. Any other
 * turn-down keeps the three tries. Over HTTP with a scripted fake Ollama.
 */

const base = mkdtempSync(join(tmpdir(), "feature-checks-fixup-harness-folder-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const JOB = "job-model:test";
const ENOUGH = JSON.stringify({ enough: true });
const job = (title: string, builds_on: number[] = []) => ({ title, request: `Do the change called ${title}`, builds_on });
const PLAN3 = JSON.stringify({ too_big: false, title: "Shout option", jobs: [job("Add shout flag"), job("Use shout flag", [1]), job("Check the greeting screen", [2])] });

const pick = (name: string, jobNo: number, path: string) => ({
  name,
  job: jobNo,
  label: "new",
  given: [{ phrase: "the project folder has a package.json", args: [] }],
  when: [{ phrase: "I look at the project files", args: [] }],
  then: [{ phrase: "the file {string} exists", args: [path] }],
});
const answerOf = (list: unknown[]) => JSON.stringify({ feature: "Shout option", scenarios: list });
/** Valid menu checks for jobs 1 and 2 (kept at once), none for job 3. */
const JOBS12 = answerOf([pick("Flag file", 1, "src/shout.ts"), pick("Use file", 2, "src/use.ts")]);
/** Job 3 turned down for a reason that is not the harness's folders (a path that climbs out of the project). */
const JOB3_OTHER = answerOf([pick("Screen other", 3, "../screen.ts")]);
/** Job 3 whose only check looks in the harness's folder. */
const JOB3_HARNESS = answerOf([pick("Screen file", 3, "features/screen.feature")]);
/** Job 3 with one harness-folder check and one turned down for another reason. */
const JOB3_MIXED = answerOf([pick("Screen file", 3, "features/screen.feature"), pick("Screen other", 3, "../screen.ts")]);
/** Job 3 whose only features/ reference is a new_step path under features/steps/ (menu jobs refuse new steps). */
const JOB3_NEW_STEP = answerOf([{ ...pick("Screen file", 3, "src/screen.ts"), then: [{ new_step: "the file features/steps/screen.steps.ts is written" }] }]);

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
    featuresDir: join(base, "features"),
    worktreesDir: join(base, "wt"),
    loadJobModel: true,
    featureQuestions: true,
    featurePlanning: true,
    checkMenu: true,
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
    if (Date.now() > deadline) throw new Error(`feature stayed ${f.state} ${f.pause_reason ?? ""}, wanted ${what}`);
    await Bun.sleep(20);
  }
}
const inState = (id: string, state: string) => waitFor(id, (f) => f.state === state, state);

/** The calls made by the checks fix-up (its own system message), not the first checks call. */
const fixupCalls = () => fake.requests.filter((r) => r.path === "/api/chat" && r.body?.messages?.[0]?.content === FEATURE_CHECKS_FIXUP_MENU_INSTRUCTION);

/** Waits for the feature to pause, then stops it (even when a check fails) so the project is free for the next case. */
async function pausedThenStop(id: string): Promise<any> {
  try {
    return await inState(id, "paused");
  } finally {
    await post(`/v1/features/${id}/stop`);
  }
}

async function newFeature(script: string[]): Promise<string> {
  replies = [...script];
  const res = await post("/v1/features", { project: "demo", description: "Add a shout option to the greeting" });
  expect(res.status).toBe(201);
  return ((await res.json()) as any).id;
}

/** The first checks call's answer for jobs 1 and 2, then two turned-down answers for job 3, so the fix-up is next. */
const TO_FIXUP = [ENOUGH, PLAN3, JOBS12, JOB3_OTHER, JOB3_OTHER];

describe("checks fix-up stops early when a job's checks look only in the harness's folders (M63zzzzzu-T2, FR237 (3), (4))", () => {
  it("setup: a ready TypeScript project that is a git repo", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    const folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    if (spawnSync("git", ["rev-parse", "--git-dir"], { cwd: folder }).status !== 0) spawnSync("git", ["init"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "base", "--allow-empty"], { cwd: folder });
  }, 180000);

  it("(a) a first fix-up try that writes only features/ checks for job 3 makes one call and pauses at once with the new reason", async () => {
    const callsBefore = fixupCalls().length;
    const id = await newFeature([...TO_FIXUP, JOB3_HARNESS, JOB3_HARNESS, JOB3_HARNESS]);
    const f = await pausedThenStop(id);
    expect(f.pause_reason).toBe(
      "The checks fix-up (feature checks for job 3) stopped after try 1: every check written for job 3 looks in the harness's own folders (features/), so this job cannot be checked.",
    );
    expect(f.pause_step).toBe("checks_fixup");
    expect(f.pause_choices).toEqual(["try_again", "carry_on", "stop"]);
    expect(f.pause_suggested).toBe("try_again");
    await Bun.sleep(100);
    expect(fixupCalls().length - callsBefore).toBe(1);
  });

  it("(b) a first fix-up try turned down for another reason keeps the three tries and today's final pause", async () => {
    const callsBefore = fixupCalls().length;
    const id = await newFeature([...TO_FIXUP, JOB3_OTHER, JOB3_OTHER, JOB3_OTHER]);
    const f = await pausedThenStop(id);
    expect(f.pause_reason).toContain("did not fit the expected form 3 times");
    expect(f.pause_reason).toContain("is not a project-relative path");
    expect(f.pause_reason).not.toContain("stopped after try");
    expect(f.pause_step).toBe("checks_fixup");
    await Bun.sleep(100);
    expect(fixupCalls().length - callsBefore).toBe(3);
  });

  it("(c) one harness-folder check and one other turn-down for job 3 do not pause early: three tries", async () => {
    const callsBefore = fixupCalls().length;
    const id = await newFeature([...TO_FIXUP, JOB3_MIXED, JOB3_MIXED, JOB3_MIXED]);
    const f = await pausedThenStop(id);
    expect(f.pause_reason).toContain("did not fit the expected form 3 times");
    expect(f.pause_reason).not.toContain("stopped after try");
    await Bun.sleep(100);
    expect(fixupCalls().length - callsBefore).toBe(3);
  });

  it("(d) a new_step path under features/steps/ does not count as a harness-folder check: three tries", async () => {
    const callsBefore = fixupCalls().length;
    const id = await newFeature([...TO_FIXUP, JOB3_NEW_STEP, JOB3_NEW_STEP, JOB3_NEW_STEP]);
    const f = await pausedThenStop(id);
    expect(f.pause_reason).toContain("did not fit the expected form 3 times");
    expect(f.pause_reason).not.toContain("stopped after try");
    await Bun.sleep(100);
    expect(fixupCalls().length - callsBefore).toBe(3);
  });
});
