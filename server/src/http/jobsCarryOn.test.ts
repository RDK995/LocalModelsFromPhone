import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import type { TaskLimits } from "../jobs/jobs";
import { WAITING_FOR_VALUES, type WaitingFor } from "../jobs/jobStore";

/**
 * FR257 (2) / AC256: POST /v1/jobs/{id}/carry-on resumes a job waiting for a package, a library step or a task question without
 * an answer (the pending item's decision is "no_answer", the model is told so); any other wait, a decided item or a wait with no
 * live waiter is 409 wrong_state. A table over every `waiting_for` value keeps a newly added value from going untested.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-carry-on-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: Array<string | (() => string)> = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: unknown) => {
    requests.push(JSON.parse(JSON.stringify(request)));
    const next = replies.shift();
    const content = typeof next === "function" ? next() : next ?? "{}";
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

const installRunner = async (cwd: string, _argv: string[], _timeoutMs: number) => {
  const pkg = JSON.parse(readFileSync(join(cwd, "package.json"), "utf-8"));
  pkg.dependencies = { ...(pkg.dependencies ?? {}), "left-pad": "1.3.0" };
  writeFileSync(join(cwd, "package.json"), `${JSON.stringify(pkg, null, 2)}\n`);
  return { exit_status: 0, output: "installed left-pad@1.3.0", timed_out: false };
};

const configFile = join(base, "projects.json");
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const servers: Array<ReturnType<typeof createServer>> = [];
afterAll(() => servers.forEach((s) => s.stop(true)));

function serverWith(name: string, limits: TaskLimits) {
  const server = createServer({
    ollama: fakeOllama,
    port: 0,
    projects: { configFile },
    jobs: { scenarioReview: false, stepDefinitionReview: false, pausePackageRequestsForTests: true, jobsDir: join(base, `jobs-${name}`), worktreesDir: join(base, `wt-${name}`), taskLimits: limits },
  });
  servers.push(server);
  return {
    jobsDir: join(base, `jobs-${name}`),
    post: (path: string, body?: unknown) => fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) }),
    get: (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth }),
  };
}
type Api = ReturnType<typeof serverWith>;
const pkgApi = serverWith("pkg", { taskAttemptCap: 1, taskTurnCap: 8, taskWallMs: 1000, installRunner, installTimeoutMs: 1234 });
const libApi = serverWith("lib", {});
const questionApi = serverWith("question", { taskTurnCap: 1, taskWallMs: 600_000 });

async function waitUntil(api: Api, id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await api.get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.waiting_for}, wanted ${what} ${JSON.stringify(job.events.slice(-3))}`);
    await Bun.sleep(50);
  }
}
const waitingFor = (api: Api, id: string, value: string) => waitUntil(api, id, (j) => j.state === "waiting_for_you" && j.waiting_for === value, `waiting for ${value}`);
/** The job has stopped working (it holds the queue until then). */
const settled = (api: Api, id: string) => waitUntil(api, id, (j) => j.state === "stuck" || j.state === "ready_for_sign_off", "an end state");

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
const libSteps = JSON.stringify({
  files: [{ path: "features/steps/shout.steps.ts", content: `${HEAD}Then("the greeting shouts {string}", (expected: string) => {\n  assert.equal("nothing yet", expected);\n});\n` }],
});
const task = (goal: string, scenarios = ["Shout at Ann"]) => ({ goal, files: ["src/greet.ts"], unit_test_command: "bun test", scenarios });
const planOf = (...tasks: ReturnType<typeof task>[]) => JSON.stringify({ tasks });
const GREET_LOUD = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const fix = JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_LOUD });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const addPackage = JSON.stringify({ action: "add_package", registry: "npm", package: "left-pad", version: "1.3.0", reason: "it pads strings" });
const replaceReq = JSON.stringify({
  replace_library_step: { step: "When I greet them", reason: "the shouting Then cannot read what this When sets", code: 'When("I greet them", () => {\n  greeting = greet(name).trim();\n});' },
});

/** Creates a job and stops it at the approval wait. */
async function toApproval(api: Api): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await api.post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitingFor(api, job.id, "approval");
  return job.id;
}
async function approveWith(api: Api, id: string, afterApprove: Array<string | (() => string)>): Promise<string> {
  replies.length = 0;
  replies.push(...afterApprove);
  requests.length = 0;
  expect((await api.post(`/v1/jobs/${id}/approve`)).status).toBe(200);
  return id;
}
async function toAnswers(api: Api): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [{ text: "Question 1?", options: [{ label: "Option 0", suggested: true }, { label: "Option 1", suggested: false }] }] }));
  const job = (await (await api.post("/v1/jobs", { project: "demo", request: "make it blue" })).json()) as any;
  await waitingFor(api, job.id, "answers");
  return job.id;
}
async function toPackage(): Promise<string> {
  const id = await approveWith(pkgApi, await toApproval(pkgApi), [goodSteps, planOf(task("shout the greeting")), addPackage, fix, finish]);
  await waitingFor(pkgApi, id, "package");
  return id;
}
async function toLibraryStep(): Promise<string> {
  const id = await approveWith(libApi, await toApproval(libApi), [replaceReq, libSteps]);
  await waitingFor(libApi, id, "library_step");
  return id;
}
async function toTaskQuestion(): Promise<string> {
  const id = await toApproval(questionApi);
  // the first approved step-definition reply is `goodSteps`; the ladder then falls back to the fixed question
  await approveWith(questionApi, id, [goodSteps, planOf(task("shout the greeting")), "{}", "{}", "{}", planOf(task("one only")), "not json", "{}", "{}"]);
  await waitingFor(questionApi, id, "task_question");
  return id;
}

const modelTexts = (from: number) => requests.slice(from).map((r) => r.messages.map((m: any) => m.content).join("\n"));
const carryOn = (api: Api, id: string) => api.post(`/v1/jobs/${id}/carry-on`);
async function expectWrongState(res: Response) {
  expect(res.status).toBe(409);
  const body = (await res.json()) as any;
  expect(body.error).toBe("wrong_state");
  expect(String(body.reason).length).toBeGreaterThan(0);
}
const carried = (job: any, detail: string) => expect(job.events).toContainEqual(expect.objectContaining({ kind: "carried_on_without_answer", detail }));

/** One entry per `waiting_for` value: how to put a job in that wait, and what carry-on must answer. */
const WAITS = {
  answers: { api: () => questionApi, setup: () => toAnswers(questionApi), status: 409 },
  approval: { api: () => questionApi, setup: () => toApproval(questionApi), status: 409 },
  package: { api: () => pkgApi, setup: toPackage, status: 200 },
  library_step: { api: () => libApi, setup: toLibraryStep, status: 200 },
  task_question: { api: () => questionApi, setup: toTaskQuestion, status: 200 },
} satisfies Record<WaitingFor, { api: () => Api; setup: () => Promise<string>; status: 200 | 409 }>;

describe("carry on without an answer (FR257 (2))", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("AC1: a package request carried on gets no_answer, the event, a running job, and the model is told it was not added", async () => {
    const id = await toPackage();
    const from = requests.length;
    const res = await carryOn(pkgApi, id);
    expect(res.status).toBe(200);
    const answered = (await res.json()) as any;
    expect(answered.state).toBe("running");
    expect(answered.waiting_for).toBeNull();
    const job = await settled(pkgApi, id);
    expect(job.package_requests.at(-1).decision).toMatchObject({ kind: "no_answer" });
    expect(typeof job.package_requests.at(-1).decision.at).toBe("string");
    carried(job, "package");
    expect(job.state).not.toBe("waiting_for_you");
    const told = modelTexts(from).find((t) => t.includes("gave no answer"));
    expect(told).toContain("not added");
    expect(told).toContain("The owner gave no answer about npm package left-pad@1.3.0, so it was not added. Continue the task without it.");
  }, 240000);

  it("AC1: a library-step request carried on gets no_answer, the event, and the model is told it was not replaced", async () => {
    const id = await toLibraryStep();
    const from = requests.length;
    const res = await carryOn(libApi, id);
    expect(res.status).toBe(200);
    const job = await waitUntil(libApi, id, (j) => j.state !== "waiting_for_you" && j.state !== "running" && j.state !== "queued", "an end state");
    expect(job.library_step_requests[0].decision).toMatchObject({ kind: "no_answer" });
    expect(typeof job.library_step_requests[0].decision.at).toBe("string");
    carried(job, "library_step");
    const told = modelTexts(from).find((t) => t.includes("gave no answer"));
    expect(told).toContain("not replaced");
  }, 240000);

  it("AC1: a task question carried on gets no_answer, the event, and the next attempt is told to choose the way it judges best", async () => {
    const id = await toTaskQuestion();
    const from = requests.length;
    const res = await carryOn(questionApi, id);
    expect(res.status).toBe(200);
    const job = await settled(questionApi, id);
    expect(job.task_question.decision).toMatchObject({ kind: "no_answer" });
    expect(typeof job.task_question.decision.at).toBe("string");
    carried(job, "task_question");
    expect(job.state).not.toBe("waiting_for_you");
    const told = modelTexts(from).find((t) => t.includes("gave no answer"));
    expect(told).toContain("The owner gave no answer to the question about this task. Choose the way you judge best.");
    expect(told).not.toContain("The owner chose:");
  }, 240000);

  it("AC2: 409 wrong_state with a reason for a job that is not waiting, an answered item, a repeat and a wait with no live waiter; unknown id is as for task-question", async () => {
    // not waiting_for_you: a job that has settled after being carried on; carrying on again is also a repeat
    const id = await toPackage();
    expect((await carryOn(pkgApi, id)).status).toBe(200);
    await settled(pkgApi, id);
    await expectWrongState(await carryOn(pkgApi, id));

    // answered, then carried on: the job is already past that wait
    const answeredId = await toPackage();
    expect((await pkgApi.post(`/v1/jobs/${answeredId}/package/refuse`)).status).toBe(200);
    await expectWrongState(await carryOn(pkgApi, answeredId));
    await settled(pkgApi, answeredId);

    // waiting for answers and for approval: those have their own screens
    await expectWrongState(await carryOn(questionApi, await toAnswers(questionApi)));
    await expectWrongState(await carryOn(questionApi, await toApproval(questionApi)));

    // a record stored as waiting for a package, its request undecided, with no waiter in this server process
    const live = await toPackage();
    const record = JSON.parse(readFileSync(join(pkgApi.jobsDir, `${live}.json`), "utf-8"));
    const orphan = "00000000-0000-0000-0000-00000000c0de";
    writeFileSync(join(pkgApi.jobsDir, `${orphan}.json`), JSON.stringify({ ...record, id: orphan }));
    const orphaned = (await (await pkgApi.get(`/v1/jobs/${orphan}`)).json()) as any;
    expect(orphaned.waiting_for).toBe("package");
    expect(orphaned.package_requests.at(-1).decision).toBeNull();
    await expectWrongState(await carryOn(pkgApi, orphan));
    rmSync(join(pkgApi.jobsDir, `${orphan}.json`)); // a waiting record with no waiter would hold the queue for every later job
    expect((await carryOn(pkgApi, live)).status).toBe(200);
    await settled(pkgApi, live);

    // an unknown id is the same not-found as the task-question route gives
    const unknownTask = await questionApi.post("/v1/jobs/no-such-job/task-question", { choice: 0 });
    const unknownCarry = await carryOn(questionApi, "no-such-job");
    expect(unknownCarry.status).toBe(unknownTask.status);
    expect(unknownCarry.status).toBe(404);
    expect(((await unknownCarry.json()) as any).error).toBe(((await unknownTask.json()) as any).error);
  }, 480000);

  it("AC3: every waiting_for value is covered; answers and approval are 409 wrong_state, every other value resumes", async () => {
    expect(Object.keys(WAITS).sort()).toEqual([...WAITING_FOR_VALUES].sort());
    for (const value of WAITING_FOR_VALUES) {
      const wait = WAITS[value];
      const api = wait.api();
      const id = await wait.setup();
      const res = await carryOn(api, id);
      if (wait.status === 409) {
        await expectWrongState(res);
        continue;
      }
      expect(res.status).toBe(200);
      const body = (await res.json()) as any;
      expect(body.state).toBe("running");
      expect(body.waiting_for).toBeNull();
      await settled(api, id);
    }
  }, 480000);
});
