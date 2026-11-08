import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M63zzz-AC3 (FR170, AC169): a scenario named by two tasks that share no file is saved on the later task only, for an accepted
 * job plan and for an accepted split; one plan_normalised event names it. A plan where nothing moves records no such event.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-plan-shared-scenario-"));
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

function serverWith(name: string) {
  const server = createServer({
    ollama: fakeOllama,
    port: 0,
    projects: { configFile },
    jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, `jobs-${name}`), worktreesDir: join(base, `wt-${name}`), taskLimits: { clock: () => 0, taskTurnCap: 1, taskWallMs: 600_000 } },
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
const task = (goal: string, files: string[], scenarios: string[]) => ({ goal, files, unit_test_command: "bun test", scenarios });
const planOf = (...tasks: object[]) => JSON.stringify({ tasks });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const writeFile = JSON.stringify({ action: "edit", path: "src/loud.ts", content: "export const loud = true;\n" });
const planRequests = () => requests.filter((r) => r.format?.properties?.tasks);
/** Ends the job so it takes no more of the shared stub replies. */
async function end(api: Api, id: string): Promise<void> {
  const res = await api.post(`/v1/jobs/${id}/stop`);
  if (res.status !== 200) return; // a job waiting for the owner takes no stub replies
  await waitUntil(api, id, (j) => j.state === "stopped" || j.state === "stuck" || j.state === "ready_for_sign_off", "an ended job");
}
const normalised = (job: any) => job.events.filter((e: any) => e.kind === "plan_normalised");

async function approvedWith(api: Api, afterApprove: string[]): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), proposal);
  const job = (await (await api.post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(api, job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  replies.push(steps, ...afterApprove);
  requests.length = 0;
  expect((await api.post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}

describe("a scenario shared by two tasks with no file in common runs only on the later one (M63zzz)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M63zzz-AC3 (a): an accepted job plan with a disjoint pair sharing a scenario is saved with it on the later task, and one plan_normalised event names it", async () => {
    const api = serverWith("plan");
    const id = await approvedWith(api, [planOf(task("add the page", ["index.html"], [S]), task("add the script", ["src/main.tsx"], [S]))]);
    const job = await waitUntil(api, id, (j) => j.plan !== null || j.state === "stuck", "a saved plan");
    await end(api, id);
    expect(job.plan.tasks.map((t: any) => t.scenarios)).toEqual([[], [S]]);
    expect(normalised(job).length).toBe(1);
    expect(normalised(job)[0].detail).toContain(S);
    const kinds = job.events.map((e: any) => e.kind);
    expect(kinds.indexOf("plan_normalised")).toBeGreaterThan(kinds.indexOf("plan_accepted"));
  }, 240000);

  it("M63zzz-AC3 (c): a plan where nothing moves records no plan_normalised event", async () => {
    const api = serverWith("none");
    const id = await approvedWith(api, [planOf(task("add the page", ["index.html"], [S]), task("add the script", ["src/main.tsx"], []))]);
    const job = await waitUntil(api, id, (j) => j.plan !== null || j.state === "stuck", "a saved plan");
    await end(api, id);
    expect(job.plan.tasks.map((t: any) => t.scenarios)).toEqual([[S], []]);
    expect(normalised(job).length).toBe(0);
  }, 240000);

  it("M63zzz-AC3 (b): an accepted split with a disjoint pair sharing a scenario is used with it on the later subtask, and one plan_normalised event names it", async () => {
    const api = serverWith("split");
    const split = planOf(task("make greet loud", ["src/greet.ts"], [S]), task("export the loud greeting", ["src/loud.ts"], [S]));
    const id = await approvedWith(api, [planOf(task("shout the greeting", ["src/greet.ts", "src/loud.ts"], [S])), finish, finish, writeFile, split]);
    const job = await waitUntil(api, id, (j) => (j.task_splits ?? []).length > 0 || j.state === "stuck" || j.state === "ready_for_sign_off", "a split");
    await end(api, id);
    expect(job.task_splits.length).toBeGreaterThan(0);
    expect(job.task_splits[0].into.map((t: any) => t.scenarios)).toEqual([[], [S]]);
    expect(normalised(job).length).toBe(1);
    expect(normalised(job)[0].detail).toContain(S);
  }, 240000);
});
