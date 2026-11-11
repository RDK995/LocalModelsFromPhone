import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M63zzzzj-T2 (FR206 (2), AC205 (b), (c)): after the job runner resets the worktree for a fresh-conversation retry or for a
 * split, the packages the owner allowed earlier in the job (and that installed with exit 0) are installed again before the
 * worker's first turn, the worker is told in one prompt line, and a repeat add_package for one of them is answered at once
 * without using a turn. Refused packages are never restored; a job with no reset restores nothing.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-packages-restore-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

type Reply = string | (() => string);
const replies: Reply[] = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: unknown) => {
    requests.push(request);
    const next = replies.shift() ?? "{}";
    const content = typeof next === "function" ? next() : next;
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

/** The fake install runner: records each call and writes the package into package.json, as `bun add` would. */
const installs: Array<{ cwd: string; argv: string[] }> = [];
const installRunner = async (cwd: string, argv: string[]) => {
  installs.push({ cwd, argv });
  const spec = argv[argv.length - 1];
  const at = spec.lastIndexOf("@");
  const pkg = JSON.parse(readFileSync(join(cwd, "package.json"), "utf-8"));
  pkg.dependencies = { ...(pkg.dependencies ?? {}), [spec.slice(0, at)]: spec.slice(at + 1) };
  writeFileSync(join(cwd, "package.json"), `${JSON.stringify(pkg, null, 2)}\n`);
  return { exit_status: 0, output: `installed ${spec}`, timed_out: false };
};

const configFile = join(base, "projects.json");
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const servers: Array<ReturnType<typeof createServer>> = [];
afterAll(() => servers.forEach((s) => s.stop(true)));

function serverWith(name: string, turnCap: number) {
  const server = createServer({
    ollama: fakeOllama,
    port: 0,
    projects: { configFile },
    jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, `jobs-${name}`), worktreesDir: join(base, `wt-${name}`), taskLimits: { clock: () => 0, taskTurnCap: turnCap, taskWallMs: 600_000, redGreen: true, installRunner } },
  });
  servers.push(server);
  return {
    name,
    post: (path: string, body?: unknown) =>
      fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) }),
    get: (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth }),
  };
}
type Api = ReturnType<typeof serverWith>;

async function waitUntil(api: Api, id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 120000;
  for (;;) {
    const job = (await (await api.get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what} ${JSON.stringify([job.events.slice(-4), job.model_calls.slice(-3)])}`);
    await Bun.sleep(50);
  }
}
const waitingForPackage = (api: Api, id: string) => waitUntil(api, id, (j) => (j.state === "waiting_for_you" && j.waiting_for === "package") || j.state === "stuck", "waiting for a package answer");
const ended = (j: any) => j.state === "stuck" || j.state === "ready_for_sign_off" || (j.state === "waiting_for_you" && j.waiting_for !== "package");

const shout = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "Shout at Ann",
      given: [{ phrase: "the name {string}", args: ["Ann"] }],
      when: [{ phrase: "I greet them", args: [] }],
      then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }],
    },
  ],
});
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const goodSteps = JSON.stringify({
  files: [
    {
      path: "features/steps/shout.steps.ts",
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
    },
  ],
});

const NEW_TEST = "src/shout.test.ts";
const SUB_TEST = "src/loud.test.ts";
const task = (goal: string, testFile: string, over: object = {}) => ({
  goal,
  files: ["src/greet.ts"],
  test_file: testFile,
  unit_test_command: `bun test ${testFile}`,
  scenarios: ["Shout at Ann"],
  ...over,
});
const planOf = (...tasks: object[]) => JSON.stringify({ tasks });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const edit = (path: string, content: string) => JSON.stringify({ action: "edit", path, content });
const addPackage = (pkg: string, version: string) => JSON.stringify({ action: "add_package", registry: "npm", package: pkg, version, reason: "it pads strings" });
const failingTest = `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect((greet as (n: string, l?: boolean) => string)("Ann", true)).toBe("HELLO, ANN!");\n});\n`;
const GREET_LOUD = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const goodSplit = planOf(task("make greet take a loud flag", SUB_TEST), task("tidy greet", "src/tidy.test.ts", { scenarios: [] }));
const kinds = (job: any) => job.events.map((e: any) => e.kind);
const workerRequests = () => requests.filter((r) => r.format?.properties?.action);
const firstUser = (r: any) => r.messages[1].content as string;
const LINE = "Already installed for this job: left-pad@1.3.0. Do not ask for them again.";

function worktreeOf(api: Api): string {
  const dir = join(base, `wt-${api.name}`);
  return join(dir, readdirSync(dir)[0]);
}

/** What the test saw at the moment of the first worker request after the reset. */
interface Mark {
  installsSoFar: number;
  packageJson: string;
  request: any;
  workerIndex: number;
}
let mark: Mark | null = null;
/** A scripted reply that records the state of the worktree and the request it answers, then edits `path`. */
const marking = (api: Api, then: string): Reply => () => {
  mark = {
    installsSoFar: installs.length,
    packageJson: readFileSync(join(worktreeOf(api), "package.json"), "utf-8"),
    request: requests[requests.length - 1],
    workerIndex: workerRequests().length - 1,
  };
  return then;
};

/** Creates a job, approves it and scripts the worker replies from the plan on; returns the job id. */
async function start(api: Api, plan: string, afterPlan: Reply[]): Promise<string> {
  replies.length = 0;
  installs.length = 0;
  mark = null;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await api.post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(api, job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  replies.push(goodSteps, plan, ...afterPlan);
  requests.length = 0;
  expect((await api.post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
const answer = async (api: Api, id: string, what: "allow" | "refuse") => {
  await waitingForPackage(api, id);
  expect((await api.post(`/v1/jobs/${id}/package/${what}`)).status).toBe(200);
};
/** Waits until the marked request was made (or the job ended), then stops the job so it cannot consume later replies. */
async function stopAfterMark(api: Api, id: string): Promise<any> {
  const job = await waitUntil(api, id, (j) => mark !== null || ended(j), "the marked worker request");
  await api.post(`/v1/jobs/${id}/stop`);
  return waitUntil(api, id, (j) => j.state !== "running" && j.state !== "queued", "the job to stop");
}
const pkgJsonOf = (text: string) => JSON.parse(text) as { dependencies?: Record<string, string> };

describe("allowed packages come back after a reset (FR206 (2))", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("(a) after a split the allowed package is installed again before the sub-task's first request, with one event and the prompt line", async () => {
    const api = serverWith("split", 4);
    const id = await start(api, planOf(task("shout the greeting", NEW_TEST)), [
      finish,
      finish,
      finish,
      finish,
      addPackage("left-pad", "1.3.0"),
      edit(NEW_TEST, failingTest),
      finish,
      edit("src/greet.ts", GREET_LOUD),
      goodSplit,
      marking(api, edit(SUB_TEST, failingTest)),
    ]);
    await answer(api, id, "allow");
    const job = await stopAfterMark(api, id);
    expect(kinds(job)).toContain("task_split");
    expect(mark).not.toBeNull();
    const seen = mark as unknown as Mark;
    expect(pkgJsonOf(seen.packageJson).dependencies?.["left-pad"]).toBe("1.3.0");
    expect(seen.installsSoFar).toBe(2);
    expect(job.checks.filter((c: any) => c.check === "package_install").length).toBe(2);
    expect(job.events.filter((e: any) => e.kind === "packages_restored")).toEqual([
      expect.objectContaining({ detail: "task 1: re-installed after the reset: left-pad@1.3.0" }),
    ]);
    expect(firstUser(seen.request)).toContain(LINE);
    // the original request keeps its own install record
    expect(job.package_requests.length).toBe(1);
  }, 240000);

  it("(b) after the fresh-conversation retry the allowed package is installed again before the first request, with one event and the prompt line", async () => {
    const api = serverWith("fresh", 4);
    const id = await start(api, planOf(task("shout the greeting", NEW_TEST)), [
      addPackage("left-pad", "1.3.0"),
      finish,
      finish,
      finish,
      finish,
      marking(api, edit(NEW_TEST, failingTest)),
    ]);
    await answer(api, id, "allow");
    const job = await stopAfterMark(api, id);
    expect(kinds(job)).toContain("task_retry_fresh");
    expect(mark).not.toBeNull();
    const seen = mark as unknown as Mark;
    expect(pkgJsonOf(seen.packageJson).dependencies?.["left-pad"]).toBe("1.3.0");
    expect(seen.installsSoFar).toBe(2);
    expect(job.events.filter((e: any) => e.kind === "packages_restored").length).toBe(1);
    expect(firstUser(seen.request)).toContain(LINE);
  }, 240000);

  it("(c) a repeat add_package for a restored package is answered at once, asks nothing and uses no turn", async () => {
    const api = serverWith("repeat", 4);
    let afterRepeat: any = null;
    const id = await start(api, planOf(task("shout the greeting", NEW_TEST)), [
      addPackage("left-pad", "1.3.0"),
      finish,
      finish,
      finish,
      finish,
      marking(api, addPackage("left-pad", "1.3.0")),
      () => {
        afterRepeat = requests[requests.length - 1];
        return edit(NEW_TEST, failingTest);
      },
      finish,
      edit("src/greet.ts", GREET_LOUD),
      finish,
    ]);
    await answer(api, id, "allow");
    const job = await waitUntil(api, id, ended, "an end state");
    expect(job.package_requests.length).toBe(1);
    expect(afterRepeat).not.toBeNull();
    expect(JSON.stringify(afterRepeat.messages[afterRepeat.messages.length - 1])).toContain("left-pad@1.3.0 is already installed");
    // a cap of 4 turns, and the attempt still made 5 worker requests: the repeat was free
    const seen = mark as unknown as Mark;
    expect(workerRequests().length - seen.workerIndex).toBe(5);
    // the add (a lockfile sync at commit may also run the install runner) ran once, and once more for the restore, never for the repeat
    expect(installs.filter((i) => i.argv.includes("left-pad@1.3.0")).length).toBe(2);
    expect(kinds(job)).toContain("task_committed");
  }, 240000);

  it("(d) a refused package is not restored", async () => {
    const api = serverWith("refused", 4);
    const id = await start(api, planOf(task("shout the greeting", NEW_TEST)), [
      addPackage("left-pad", "1.3.0"),
      finish,
      finish,
      finish,
      finish,
      marking(api, edit(NEW_TEST, failingTest)),
    ]);
    await answer(api, id, "refuse");
    const job = await stopAfterMark(api, id);
    expect(kinds(job)).toContain("task_retry_fresh");
    const seen = mark as unknown as Mark;
    expect(seen).not.toBeNull();
    expect(pkgJsonOf(seen.packageJson).dependencies?.["left-pad"]).toBeUndefined();
    expect(seen.installsSoFar).toBe(0);
    expect(kinds(job)).not.toContain("packages_restored");
    expect(firstUser(seen.request)).not.toContain("Already installed");
    expect(JSON.stringify(job.events)).not.toContain("re-installed");
  }, 240000);

  it("(e) a job with an allowed package and no reset gets no packages_restored event", async () => {
    const api = serverWith("noreset", 6);
    const id = await start(api, planOf(task("shout the greeting", NEW_TEST)), [
      addPackage("left-pad", "1.3.0"),
      edit(NEW_TEST, failingTest),
      finish,
      edit("src/greet.ts", GREET_LOUD),
      finish,
    ]);
    await answer(api, id, "allow");
    const job = await waitUntil(api, id, ended, "an end state");
    expect(kinds(job)).toContain("task_committed");
    expect(kinds(job)).not.toContain("packages_restored");
    expect(installs.filter((i) => i.argv.includes("left-pad@1.3.0")).length).toBe(1);
  }, 240000);
});
