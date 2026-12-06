/**
 * M63zzu-T3 (FR166 (2), (6), AC165 (b)): a menu job whose approved checks open, type or click gets happy-dom added before the red gate.
 * Through the job API with a scripted model, a fake install runner, a real kit project and the real red gate.
 */
import { describe, it, expect, afterAll } from "bun:test";
import { spawnSync } from "child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

const base = mkdtempSync(join(tmpdir(), "jobs-interaction-deps-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);
setValidToken("t");
const configFile = join(base, "projects.json");

const replies: string[] = [];
const requests: any[] = [];
const ollama = {
  chat: (request: unknown) => {
    requests.push(request);
    const content = replies.shift() ?? "{}";
    return (async function* () {
      yield { message: { role: "assistant", content }, done: true };
    })();
  },
} as unknown as OllamaStateClient;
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

const installs: Array<{ cwd: string; argv: string[]; timeoutMs: number }> = [];
let onInstall: (cwd: string) => { exit_status: number; output: string; timed_out: boolean };
const installRunner = async (cwd: string, argv: string[], timeoutMs: number) => {
  installs.push({ cwd, argv, timeoutMs });
  return onInstall(cwd);
};
const addsBoth = (cwd: string) => {
  const file = join(cwd, "package.json");
  const pkg = JSON.parse(readFileSync(file, "utf8"));
  pkg.devDependencies = { ...pkg.devDependencies, "happy-dom": "20.12.0", "@happy-dom/global-registrator": "20.12.0" };
  writeFileSync(file, JSON.stringify(pkg, null, 2) + "\n");
  writeFileSync(join(cwd, "bun.lock"), "# lock\n");
  return { exit_status: 0, output: "installed", timed_out: false };
};

const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const server = createServer({
  ollama,
  port: 0,
  projects: { configFile },
  jobs: {
    checkMenu: true,
    scenarioReview: false,
    stepDefinitionReview: false,
    jobsDir: join(base, "jobs"),
    worktreesDir: join(base, "wt"),
    taskLimits: { taskWallMs: 600_000, installRunner },
  },
});
afterAll(() => server.stop(true));
const post = (path: string, body?: unknown) =>
  fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = async (path: string): Promise<any> => (await fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth })).json();

async function waitUntil(id: string, done: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 400000;
  for (;;) {
    const job = await get(`/v1/jobs/${id}`);
    if (done(job)) return job;
    if (Date.now() > deadline) throw new Error(`job ${job.state}/${job.stage} never reached ${what}: ${JSON.stringify(job.events.slice(-8))}`);
    await Bun.sleep(50);
  }
}
const git = (cwd: string, ...args: string[]): string => {
  const r = spawnSync("git", args, { cwd, encoding: "utf8" });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")} failed: ${r.stderr}`);
  return r.stdout;
};
const pick = (phrase: string, ...args: string[]) => ({ phrase, args });
const HAS_PACKAGE = pick("the project folder has a package.json");
const LOOK = pick("I look at the project files");
const OPEN = pick("I open the component in {string}", "src/App.tsx");
const reply = (...scenarios: unknown[]) => JSON.stringify({ feature: "Page", scenarios });
const noQuestions = JSON.stringify({ questions: [] });
const kinds = (job: any): string[] => job.events.map((e: any) => e.kind);
const scenario = (when: { phrase: string; args: string[] }, then: { phrase: string; args: string[] }) => ({
  name: "The page shows it",
  label: "new",
  given: [HAS_PACKAGE],
  when: [when],
  then: [then],
});

async function approvedJob(proposal: string): Promise<string> {
  replies.length = 0;
  replies.push(noQuestions, proposal);
  installs.length = 0;
  const made = (await (await post("/v1/jobs", { project: "demo", request: "add a page" })).json()) as any;
  await waitUntil(made.id, (j) => {
    if (j.state === "stuck") throw new Error(`stuck: ${JSON.stringify(j.events)}`);
    return j.state === "waiting_for_you" && j.waiting_for === "approval";
  }, "approval");
  return made.id;
}

describe("M63zzu-AC2: happy-dom is added before the red gate when the checks open, type or click", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    const pkg = JSON.parse(readFileSync(join(base, "root", "demo", "package.json"), "utf8"));
    expect(pkg.devDependencies?.["happy-dom"]).toBeUndefined();
  }, 480000);

  it("(a) an open step: the install runs once with the exact argv, package.json and bun.lock are committed with the frozen checks, the gate passes", async () => {
    onInstall = addsBoth;
    const id = await approvedJob(reply(scenario(OPEN, pick("the page contains the text {string}", "Hello"))));
    expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    // Frozen checks go on to planning; unscripted replies are "{}", so the job ends stuck at the plan. Waiting for that end keeps this
    // job's plan calls from taking the next test's scripted replies.
    const job = await waitUntil(id, (j) => j.state === "stuck", "stuck after planning");
    expect(kinds(job)).toContain("checks_frozen");
    expect(job.model_calls.filter((c: any) => c.step === "plan").length).toBeGreaterThan(0);
    expect(job.stuck.reason).toContain("The plan was rejected");
    expect(installs).toHaveLength(1);
    expect(installs[0].argv).toEqual(["bun", "add", "--dev", "--exact", "happy-dom@20.12.0", "@happy-dom/global-registrator@20.12.0"]);
    const added = job.events.filter((e: any) => e.kind === "interaction_deps_added");
    expect(added).toHaveLength(1);
    expect(added[0].detail).toContain("happy-dom@20.12.0");
    expect(added[0].detail).toContain("@happy-dom/global-registrator@20.12.0");
    const names = git(job.worktree.path, "show", "--name-only", "--format=", job.frozen_checks.commit).split("\n").filter(Boolean);
    expect(names).toContain("package.json");
    expect(names).toContain("bun.lock");
    const frozen = job.frozen_checks.files.map((f: any) => f.path);
    expect(frozen).not.toContain("package.json");
    expect(frozen).not.toContain("bun.lock");
    expect(git(job.worktree.path, "log", "-1", "--format=%s", job.frozen_checks.commit).trim()).toBe("ken-code: checks frozen");
    const kindsList = kinds(job);
    expect(kindsList.indexOf("check_menu_written")).toBeLessThan(kindsList.indexOf("interaction_deps_added"));
    expect(kindsList.indexOf("interaction_deps_added")).toBeLessThan(kindsList.indexOf("red_gate"));
    expect(job.events.find((e: any) => e.kind === "red_gate").detail).toContain("passed");
  }, 400000);

  it("(b) no open, type or click step: no install, no event", async () => {
    onInstall = addsBoth;
    const id = await approvedJob(reply(scenario(LOOK, pick("the file {string} exists", "src/never.ts"))));
    expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const job = await waitUntil(id, (j) => j.state === "stuck", "stuck after planning");
    expect(kinds(job)).toContain("checks_frozen");
    expect(job.stuck.reason).toContain("The plan was rejected");
    expect(installs).toHaveLength(0);
    expect(kinds(job)).not.toContain("interaction_deps_added");
  }, 400000);

  it("(c) a failing install makes the job stuck at once, naming the install, with no red gate and no further model call", async () => {
    onInstall = () => ({ exit_status: 1, output: "error: registry unreachable\nmore", timed_out: false });
    const id = await approvedJob(reply(scenario(OPEN, pick("the page contains the text {string}", "Hello"))));
    const before = requests.length;
    expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const job = await waitUntil(id, (j) => j.state === "stuck", "stuck");
    expect(installs).toHaveLength(1);
    expect(job.stuck.reason).toContain("Could not add the browser-check packages happy-dom@20.12.0 and @happy-dom/global-registrator@20.12.0");
    expect(job.stuck.reason).toContain("error: registry unreachable");
    expect(job.stuck.output).toContain("registry unreachable");
    expect(requests.length).toBe(before);
    expect(kinds(job)).not.toContain("red_gate");
    expect(kinds(job)).not.toContain("interaction_deps_added");
  }, 400000);
});
