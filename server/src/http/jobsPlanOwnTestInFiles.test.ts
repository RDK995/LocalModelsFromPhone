import { describe, it, expect, afterAll, spyOn } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import * as derive from "../jobs/taskPlanDerive";

/**
 * M63zzzzzv-T2 (FR238 (2), (3), AC237): a red/green plan task listing its own unit test in files is accepted with the test file
 * moved into test_file; a plan turned down only for a missing test_file stops the job after one plan call; other rejections keep three tries.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-plan-own-test-in-files-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: string[] = [];
const requests: any[] = [];
const fakeOllama = {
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

const configFile = join(base, "projects.json");
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const servers: Array<ReturnType<typeof createServer>> = [];
afterAll(() => servers.forEach((s) => s.stop(true)));

function serverWith(name: string, redGreen = true) {
  const server = createServer({
    ollama: fakeOllama,
    port: 0,
    projects: { configFile },
    jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, `jobs-${name}`), worktreesDir: join(base, `wt-${name}`), taskLimits: { clock: () => 0, taskTurnCap: 1, taskWallMs: 600_000, redGreen } },
  });
  servers.push(server);
  return {
    post: (path: string, body?: unknown) =>
      fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) }),
    get: (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth }),
  };
}
type Api = ReturnType<typeof serverWith>;

async function waitUntil(api: Api, id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await api.get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what} ${JSON.stringify([job.events.slice(-4), job.model_calls.slice(-3)])}`);
    await Bun.sleep(50);
  }
}

const S = "Shout at Ann";
const proposal = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: S,
      given: [{ phrase: "the name {string}", args: ["Ann"] }],
      when: [{ phrase: "I greet them", args: [] }],
      then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }],
    },
  ],
});
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const steps = JSON.stringify({
  files: [
    {
      path: "features/steps/shout.steps.ts",
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
    },
  ],
});
const PLACEHOLDER = "kit-placeholder.test.ts";
const task = (goal: string, files: string[], test_file: string, scenarios: string[]) => ({ goal, files, test_file, unit_test_command: `bun test ${test_file}`, scenarios });
const planOf = (...tasks: object[]) => JSON.stringify({ tasks });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const writeFile = JSON.stringify({ action: "edit", path: "src/main.tsx", content: "export const loud = true;\n" });
/** Ends the job so it takes no more of the shared stub replies. */
async function end(api: Api, id: string): Promise<void> {
  const res = await api.post(`/v1/jobs/${id}/stop`);
  if (res.status !== 200) return; // a job waiting for the owner takes no stub replies
  await waitUntil(api, id, (j) => j.state === "stopped" || j.state === "stuck" || j.state === "ready_for_sign_off", "an ended job");
}
const count = (job: any, kind: string) => job.events.filter((e: any) => e.kind === kind).length;

async function approvedWith(api: Api, afterApprove: string[]): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), proposal);
  const job = (await (await api.post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(api, job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  replies.push(steps, ...afterApprove);
  expect((await api.post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}

const goal = "Create the App component with a header and verify it renders correctly";
const ownTestReply = (scenarios: string[]) => JSON.stringify({ tasks: [{ goal, files: ["src/App.tsx", "src/App.test.tsx"], scenarios }] });

describe("a red/green plan task listing its own unit test in files (M63zzzzzv)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("AC237 (A): the plan is accepted on the first call and the test file moves into test_file", async () => {
    const api = serverWith("a");
    const id = await approvedWith(api, [ownTestReply([S])]);
    const job = await waitUntil(api, id, (j) => j.plan !== null || j.state === "stuck", "a saved plan");
    await end(api, id);
    expect(job.model_calls.filter((c: any) => c.step === "plan").length).toBe(1);
    expect(count(job, "plan_accepted")).toBe(1);
    expect(count(job, "plan_rejected")).toBe(0);
    const added = job.events.filter((e: any) => e.kind === "plan_test_file_added");
    expect(added.length).toBe(1);
    expect(added[0].detail).toContain("src/App.test.tsx");
    // the kit's tsconfig.json is added to a task writing .tsx (FR173 (2)); the test file is no longer in files
    expect(job.plan.tasks[0].files).toEqual(["src/App.tsx", "tsconfig.json"]);
    expect(job.plan.tasks[0].test_file).toBe("src/App.test.tsx");
    expect(job.plan.tasks[0].unit_test_command).toBe("bun test src/App.test.tsx");
  }, 240000);

  it("AC237 (B): a plan turned down only for a missing test_file stops the job after one plan call", async () => {
    // No real reply leaves derive unable to place a test file with only that reason (a second test file or a bad path adds other
    // reasons), so derive is stubbed for this test to fill only the empty command (as the real one does) and place no test file:
    // the reply then has no test_file, and that is the only reason.
    const spy = spyOn(derive, "derivePlanReply").mockImplementation((reply: string) => {
      const value = JSON.parse(reply) as { tasks: object[] };
      return { reply: { ...value, tasks: value.tasks.map((t) => ({ ...t, unit_test_command: "" })) }, changes: [] };
    });
    try {
      const api = serverWith("b");
      const id = await approvedWith(api, [ownTestReply([S]), ownTestReply([S]), ownTestReply([S])]);
      const job = await waitUntil(api, id, (j) => j.state === "stuck" || j.plan !== null, "a stuck job");
      await end(api, id);
      expect(job.state).toBe("stuck");
      expect(job.model_calls.filter((c: any) => c.step === "plan").length).toBe(1);
      expect(count(job, "plan_rejected")).toBe(1);
      expect(job.stuck.reason).toContain("could not work out a test file for task 1");
      expect(job.stuck.reason).toContain("src/App.tsx, src/App.test.tsx");
      expect(job.stuck.reason).not.toContain("rejected 3 times");
    } finally {
      spy.mockRestore();
    }
  }, 240000);

  it("AC237 (C): a plan turned down for another reason still gets three plan calls", async () => {
    const api = serverWith("c");
    const bad = ownTestReply(["No such scenario"]);
    const id = await approvedWith(api, [bad, bad, bad]);
    const job = await waitUntil(api, id, (j) => j.state === "stuck" || j.plan !== null, "a stuck job");
    await end(api, id);
    expect(job.state).toBe("stuck");
    expect(job.model_calls.filter((c: any) => c.step === "plan").length).toBe(3);
    expect(count(job, "plan_rejected")).toBe(3);
    expect(job.stuck.reason).toContain("The plan was rejected 3 times:");
  }, 240000);
});
