import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M63zzzh-T2 (FR178, AC177 (d)-(f)): a red/green job's plan and split have a missing or empty test_file and a command naming no test file filled in by the server before the plan check; a job without the rule is unchanged.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-plan-fill-test-file-"));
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

describe("a red/green plan and split get a missing test file filled in by the server (M63zzzh)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M63zzzh-AC3: eufiln's attempt-1 plan is accepted on the first plan call with one plan_test_file_added event", async () => {
    const api = serverWith("plan");
    const reply = planOf(
      { goal: "set up the app", files: ["package.json", "src/App.tsx"], test_file: PLACEHOLDER, unit_test_command: "bun test", scenarios: [S] },
      { goal: "add the script", files: ["src/main.tsx"], test_file: "", unit_test_command: "", scenarios: [] },
    );
    const id = await approvedWith(api, [reply]);
    const job = await waitUntil(api, id, (j) => j.plan !== null || j.state === "stuck", "a saved plan");
    await end(api, id);
    const calls = job.model_calls.filter((c: any) => c.step === "plan");
    expect(calls.length).toBe(1);
    expect(calls[0].outcome).toBe("ok");
    expect(count(job, "plan_rejected")).toBe(0);
    expect(requests.filter((r) => r.format?.properties?.tasks).length).toBe(1);
    const added = job.events.filter((e: any) => e.kind === "plan_test_file_added");
    expect(added.length).toBe(1);
    expect(added[0].detail).toContain("task 2");
    expect(added[0].detail).toContain("src/main.test.tsx");
    expect(job.plan.tasks[1].test_file).toBe("src/main.test.tsx");
    expect(job.plan.tasks[1].unit_test_command).toBe("bun test src/main.test.tsx");
  }, 240000);

  it("M63zzzh-AC3: an accepted split fills a sub-task's empty test file the same way", async () => {
    const api = serverWith("split");
    const split = planOf(
      { goal: "make the script", files: ["src/main.tsx"], test_file: "", unit_test_command: "", scenarios: [S] },
      { goal: "tidy the settings", files: ["tsconfig.json"], test_file: "", unit_test_command: "bun test", scenarios: [] },
    );
    const id = await approvedWith(api, [planOf(task("shout the greeting", ["src/main.tsx", "tsconfig.json"], "src/main.test.tsx", [S])), finish, finish, writeFile, split]);
    const job = await waitUntil(api, id, (j) => (j.task_splits ?? []).length > 0 || j.state === "stuck" || j.state === "ready_for_sign_off", "a split");
    await end(api, id);
    const splitCalls = job.model_calls.filter((c: any) => c.step === "split");
    expect(splitCalls[0].outcome).toBe("ok");
    expect(splitCalls.some((c: any) => c.outcome === "invalid")).toBe(false);
    const added = job.events.filter((e: any) => e.kind === "plan_test_file_added");
    expect(added.length).toBe(1);
    expect(added[0].detail).toContain("task 1");
    expect(added[0].detail).toContain("src/main.test.tsx");
    expect(job.task_splits[0].into[0].test_file).toBe("src/main.test.tsx");
  }, 240000);

  it("M63zzzh-AC3: a job without the red/green rule records no plan_test_file_added event and gets no test file added", async () => {
    const api = serverWith("old", false);
    const id = await approvedWith(api, [planOf({ goal: "add the script", files: ["src/main.tsx"], unit_test_command: "bun test", scenarios: [S] })]);
    const job = await waitUntil(api, id, (j) => j.plan !== null || j.state === "stuck", "a saved plan");
    await end(api, id);
    expect(job.task_rule).toBeUndefined();
    expect(count(job, "plan_test_file_added")).toBe(0);
    expect(job.plan.tasks[0].test_file).toBeUndefined();
  }, 240000);
});
