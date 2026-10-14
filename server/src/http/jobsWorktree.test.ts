import { describe, it, expect, afterAll, afterEach } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

const base = mkdtempSync(join(tmpdir(), "jobs-wt-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: string[] = [];
/** While set, a call with no scripted reply waits on it; `releaseHeld` lets the held job finish. */
let held: { promise: Promise<void>; resolve: () => void } | null = null;
const hold = () => {
  let resolve!: () => void;
  held = { promise: new Promise<void>((r) => (resolve = r)), resolve };
};
hold();
const fakeOllama = {
  chat: () => {
    // Once the scripted replies are used up (the step-definition request after approval), the model
    // does not answer until the test is over, so the approved job stays `running` deterministically
    // for these tests. Afterwards it gets unusable replies and becomes stuck, so the next job can start
    // (FR65: one job runs at a time).
    const content = replies.shift();
    const wait = held?.promise;
    return (async function* () {
      if (content === undefined && wait) await wait;
      yield { message: { role: "assistant", content: content ?? "{}" }, done: true };
    })();
  },
} as unknown as OllamaStateClient;

const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
const worktreesDir = join(base, "worktrees");
setValidToken("t");
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir } });
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) =>
  fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });

async function waitFor(id: string, state: string): Promise<any> {
  const deadline = Date.now() + 120000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (job.state === state && (state !== "running" || job.worktree || job.events.some((e: any) => e.kind === "worktree_created"))) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}, wanted ${state}`);
    await Bun.sleep(20);
  }
}

const proposal = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "Greet Ann",
      given: [{ phrase: "the name {string}", args: ["Ann"] }],
      when: [{ phrase: "I greet them", args: [] }],
      then: [{ phrase: "the greeting is {string}", args: ["Hello, Ann!"] }, { new_step: "a log line is written" }],
    },
  ],
});

let folder = "";
const gitIn = (cwd: string, ...args: string[]) => {
  const r = Bun.spawnSync(["git", ...args], { cwd });
  return new TextDecoder().decode(r.stdout) + new TextDecoder().decode(r.stderr);
};
const git = (...args: string[]) => gitIn(folder, ...args);

async function proposed(): Promise<any> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), proposal);
  const res = await post("/v1/jobs", { project: "demo", request: "greet people" });
  const job = (await res.json()) as any;
  return waitFor(job.id, "waiting_for_you");
}

describe("job worktree on approval", () => {
  // Release this test's held job and wait until no job is running, then hold the next one again.
  afterEach(async () => {
    const release = held!.resolve;
    held = null;
    release();
    for (const deadline = Date.now() + 120000; Date.now() < deadline; await Bun.sleep(20)) {
      const { jobs } = (await (await get("/v1/jobs")).json()) as any;
      if (!jobs.some((j: any) => j.state === "running")) break;
    }
    hold();
  }, 130000);

  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    folder = (await createProject(configFile, { name: "demo", language: "typescript" })).folder;
  }, 240000);

  it("M39-AC1: approval creates the worktree on ken-code/<id> at the project's HEAD, with dependencies", async () => {
    const job = await proposed();
    const head = git("rev-parse", "HEAD").trim();
    const res = await post(`/v1/jobs/${job.id}/approve`);
    expect(((await res.json()) as any).state).toBe("running");
    const done = await waitFor(job.id, "running");
    const path = join(worktreesDir, job.id);
    expect(done.worktree).toEqual({ path, branch: `ken-code/${job.id}`, base_commit: head });
    expect(gitIn(path, "rev-parse", "HEAD").trim()).toBe(head);
    expect(git("branch", "--list", `ken-code/${job.id}`)).toContain(`ken-code/${job.id}`);
    expect(git("worktree", "list")).toContain(path);
    expect(existsSync(join(path, "node_modules"))).toBe(true);
    const onDisk = JSON.parse(readFileSync(join(jobsDir, `${job.id}.json`), "utf-8"));
    expect(onDisk.worktree).toEqual(done.worktree);
    expect(onDisk.events.find((e: any) => e.kind === "worktree_created")).toMatchObject({ detail: `ken-code/${job.id} at ${head}` });
  }, 180000);

  it("M39-AC1: uncommitted changes stay in the owner's folder and are not in the worktree", async () => {
    const job = await proposed();
    const tracked = join(folder, "src", "greet.ts");
    const committed = readFileSync(tracked, "utf-8");
    writeFileSync(tracked, committed + "\n// owner edit\n");
    writeFileSync(join(folder, "scratch.txt"), "mine");
    const before = git("status", "--porcelain");
    expect(before).toContain("greet.ts");
    expect(before).toContain("scratch.txt");
    expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
    const done = await waitFor(job.id, "running");
    expect(readFileSync(join(done.worktree.path, "src", "greet.ts"), "utf-8")).toBe(committed);
    expect(existsSync(join(done.worktree.path, "scratch.txt"))).toBe(false);
    expect(git("status", "--porcelain")).toBe(before);
    expect(readFileSync(tracked, "utf-8")).toBe(committed + "\n// owner edit\n");
    expect(readFileSync(join(folder, "scratch.txt"), "utf-8")).toBe("mine");
    writeFileSync(tracked, committed);
    rmSync(join(folder, "scratch.txt"));
  }, 180000);

  it("a worktree add that fails (branch exists) leaves the job stuck with a reason", async () => {
    const job = await proposed();
    git("branch", `ken-code/${job.id}`);
    expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
    const stuck = await waitFor(job.id, "stuck");
    expect(stuck.worktree).toBeNull();
    expect(stuck.events.at(-1).kind).toBe("stuck");
    expect(stuck.events.at(-1).detail).toContain("worktree");
  }, 60000);

  it("an approval whose project can no longer be resolved leaves the job stuck", async () => {
    const job = await proposed();
    const config = readFileSync(configFile, "utf-8");
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    try {
      expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
      const stuck = await waitFor(job.id, "stuck");
      expect(stuck.events.at(-1).detail).toContain("can no longer be found");
    } finally {
      writeFileSync(configFile, config);
    }
  }, 60000);
});
