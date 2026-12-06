import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M63zzzc-T2 (FR173, AC172 (c), (d)): an accepted job plan and an accepted split give a task that names the kit placeholder test file its own test file, and add tsconfig.json to a .tsx task the kit settings cannot compile.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-plan-placeholder-tsconfig-"));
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
    jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, `jobs-${name}`), worktreesDir: join(base, `wt-${name}`), taskLimits: { clock: () => 0, taskTurnCap: 1, taskWallMs: 600_000, redGreen: true } },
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

describe("the kit placeholder test file and a missing tsconfig for .tsx are fixed in the plan (M63zzzc)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("AC172 (c): an accepted job plan gets its own test file and tsconfig.json, with one event each and no plan_normalised", async () => {
    const api = serverWith("plan");
    const id = await approvedWith(api, [planOf(task("add the script", ["src/main.tsx"], PLACEHOLDER, [S]))]);
    const job = await waitUntil(api, id, (j) => j.plan !== null || j.state === "stuck", "a saved plan");
    await end(api, id);
    const t = job.plan.tasks[0];
    expect(t.test_file).toBe("src/main.test.tsx");
    expect(t.unit_test_command).toBe("bun test src/main.test.tsx");
    expect(t.files).toContain("tsconfig.json");
    expect(count(job, "plan_test_file_set")).toBe(1);
    expect(count(job, "plan_tsconfig_added")).toBe(1);
    expect(count(job, "plan_normalised")).toBe(0);
  }, 240000);

  it("AC172 (d): an accepted split gets its own test file and tsconfig.json, with one event each from the split", async () => {
    const api = serverWith("split");
    // The first plan's task has its own test file and already lists tsconfig.json, so it needs neither fix:
    // every plan_test_file_set / plan_tsconfig_added event in the job comes from the split.
    const split = planOf(task("make the script", ["src/main.tsx"], PLACEHOLDER, [S]), { goal: "tidy the settings", files: ["tsconfig.json"], test_file: "", unit_test_command: "bun test", scenarios: [] });
    const id = await approvedWith(api, [planOf(task("shout the greeting", ["src/main.tsx", "tsconfig.json"], "src/main.test.tsx", [S])), finish, finish, writeFile, split]);
    const job = await waitUntil(api, id, (j) => (j.task_splits ?? []).length > 0 || j.state === "stuck" || j.state === "ready_for_sign_off", "a split");
    await end(api, id);
    expect(job.task_splits.length).toBeGreaterThan(0);
    const t = job.task_splits[0].into[0];
    expect(t.test_file).toBe("src/main.test.tsx");
    expect(t.unit_test_command).toBe("bun test src/main.test.tsx");
    expect(t.files).toContain("tsconfig.json");
    expect(count(job, "plan_test_file_set")).toBe(1);
    expect(count(job, "plan_tsconfig_added")).toBe(1);
    expect(count(job, "plan_normalised")).toBe(0);
  }, 240000);
});
