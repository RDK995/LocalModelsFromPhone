import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { MAX_PLAN_ATTEMPTS } from "../jobs/jobs";
import { NEW_TEST_SAME_TASK_RULE, PLAN_FORM_SCHEMA, RED_GREEN_TEST_FILE_RULE, UNIT_TEST_FILE_RULE } from "../jobs/taskPlan";

/**
 * M63zzzj-T2 (FR180, AC179 (a)-(e)): plan and split requests send the smaller form; the server derives test_file and unit_test_command
 * before the plan check and records what it filled; a reply that still fails the check is rejected as before.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-plan-derive-"));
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

function serverWith(name: string, redGreen = true, taskTurnCap = 1) {
  const server = createServer({
    ollama: fakeOllama,
    port: 0,
    projects: { configFile },
    jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, `jobs-${name}`), worktreesDir: join(base, `wt-${name}`), taskLimits: { clock: () => 0, taskTurnCap, taskWallMs: 600_000, redGreen } },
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
const planOf = (...tasks: object[]) => JSON.stringify({ tasks });
/** A task as the smaller form sends it: goal, files and scenarios only. */
const small = (goal: string, files: string[], scenarios: string[]) => ({ goal, files, scenarios });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const writeFile = JSON.stringify({ action: "edit", path: "src/main.tsx", content: "export const loud = true;\n" });
const GREET_LOUD =
  "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const fixGreet = JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_LOUD });
/** Ends the job so it takes no more of the shared stub replies. */
async function end(api: Api, id: string): Promise<void> {
  const res = await api.post(`/v1/jobs/${id}/stop`);
  if (res.status !== 200) return; // a job waiting for the owner takes no stub replies
  await waitUntil(api, id, (j) => j.state === "stopped" || j.state === "stuck" || j.state === "ready_for_sign_off", "an ended job");
}
const count = (job: any, kind: string) => job.events.filter((e: any) => e.kind === kind).length;
const planRequests = () => requests.filter((r) => r.format?.properties?.tasks);
const systemOf = (r: any): string => r.messages[0].content;

async function approvedWith(api: Api, afterApprove: string[]): Promise<string> {
  replies.length = 0;
  requests.length = 0;
  replies.push(JSON.stringify({ questions: [] }), proposal);
  const job = (await (await api.post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(api, job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  replies.push(steps, ...afterApprove);
  expect((await api.post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
const firstPlan = planOf({ goal: "shout the greeting", files: ["src/main.tsx", "tsconfig.json"], test_file: "src/main.test.tsx", unit_test_command: "bun test src/main.test.tsx", scenarios: [S] });

describe("the plan and split send the smaller form and the server derives test_file and unit_test_command (M63zzzj)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M63zzzj-AC179a: the plan request sends PLAN_FORM_SCHEMA and a prompt without the test-file, command or red/green sentences", async () => {
    const api = serverWith("req-plan");
    const id = await approvedWith(api, [planOf(small("shout the greeting", ["src/greet.ts"], [S]))]);
    await waitUntil(api, id, (j) => j.plan !== null || j.state === "stuck", "a saved plan");
    await end(api, id);
    const plans = planRequests();
    expect(plans.length).toBe(1);
    expect(plans[0].format).toEqual(PLAN_FORM_SCHEMA);
    const system = systemOf(plans[0]);
    expect(system).not.toContain(UNIT_TEST_FILE_RULE);
    expect(system).not.toContain(RED_GREEN_TEST_FILE_RULE);
    expect(system).not.toContain("bun test");
    expect(system).not.toContain("the command that runs its unit tests");
    expect(system).toContain("1 or 2 files");
    expect(system).toContain("Every approved scenario must be named by at least one task, using its exact name.");
    expect(system).toContain(NEW_TEST_SAME_TASK_RULE);
    expect(system).toContain("Reply with JSON only.");
  }, 240000);

  it("M63zzzj-AC179a: the split request sends PLAN_FORM_SCHEMA and the same smaller prompt", async () => {
    const api = serverWith("req-split");
    const split = planOf(small("make the script", ["src/main.tsx"], [S]), small("tidy the settings", ["tsconfig.json"], []));
    const id = await approvedWith(api, [firstPlan, finish, finish, writeFile, split]);
    await waitUntil(api, id, (j) => (j.task_splits ?? []).length > 0 || j.state === "stuck" || j.state === "ready_for_sign_off", "a split");
    await end(api, id);
    const splits = planRequests().filter((r) => systemOf(r).startsWith("A task of a coding job keeps failing"));
    expect(splits.length).toBeGreaterThan(0);
    for (const r of splits) {
      expect(r.format).toEqual(PLAN_FORM_SCHEMA);
      const system = systemOf(r);
      expect(system).not.toContain(UNIT_TEST_FILE_RULE);
      expect(system).not.toContain(RED_GREEN_TEST_FILE_RULE);
      expect(system).not.toContain("bun test");
      expect(system).not.toContain("the command that runs its unit tests");
      expect(system).toContain(NEW_TEST_SAME_TASK_RULE);
    }
  }, 240000);

  it("M63zzzj-AC179b: a red/green plan of goal, files and scenarios only is accepted on the first call, filled, with one event", async () => {
    const api = serverWith("plan-b");
    const id = await approvedWith(api, [planOf(small("shout the greeting", ["src/greet.ts"], [S]))]);
    const job = await waitUntil(api, id, (j) => j.plan !== null || j.state === "stuck", "a saved plan");
    await end(api, id);
    const calls = job.model_calls.filter((c: any) => c.step === "plan");
    expect(calls.length).toBe(1);
    expect(calls[0].outcome).toBe("ok");
    expect(planRequests().length).toBe(1);
    expect(count(job, "plan_rejected")).toBe(0);
    expect(job.plan.tasks[0].test_file).toBe("src/greet.test.ts");
    expect(job.plan.tasks[0].unit_test_command).toBe("bun test src/greet.test.ts");
    const added = job.events.filter((e: any) => e.kind === "plan_test_file_added");
    expect(added.length).toBe(1);
    expect(added[0].detail).toContain("task 1");
    expect(added[0].detail).toContain("src/greet.test.ts");
    expect(added[0].detail).toContain("bun test src/greet.test.ts");
  }, 240000);

  it("M63zzzj-AC179b: a .tsx source task is derived and also gets the existing plan_tsconfig_added event", async () => {
    const api = serverWith("plan-tsx");
    const id = await approvedWith(api, [planOf(small("add the script", ["src/main.tsx"], [S]))]);
    const job = await waitUntil(api, id, (j) => j.plan !== null || j.state === "stuck", "a saved plan");
    await end(api, id);
    expect(job.plan.tasks[0].test_file).toBe("src/main.test.tsx");
    expect(job.plan.tasks[0].unit_test_command).toBe("bun test src/main.test.tsx");
    expect(job.plan.tasks[0].files).toContain("tsconfig.json");
    expect(count(job, "plan_test_file_added")).toBe(1);
    expect(count(job, "plan_tsconfig_added")).toBe(1);
    expect(count(job, "plan_rejected")).toBe(0);
  }, 240000);

  it("M63zzzj-AC179b: a split of goal, files and scenarios only is accepted on its first split call, one event naming each filled sub-task", async () => {
    const api = serverWith("split-b");
    const split = planOf(small("make the script", ["src/main.tsx"], [S]), small("tidy the settings", ["tsconfig.json"], []));
    const id = await approvedWith(api, [firstPlan, finish, finish, writeFile, split]);
    const job = await waitUntil(api, id, (j) => (j.task_splits ?? []).length > 0 || j.state === "stuck" || j.state === "ready_for_sign_off", "a split");
    await end(api, id);
    const splitCalls = job.model_calls.filter((c: any) => c.step === "split");
    expect(splitCalls[0].outcome).toBe("ok");
    expect(splitCalls.some((c: any) => c.outcome === "invalid")).toBe(false);
    const added = job.events.filter((e: any) => e.kind === "plan_test_file_added");
    expect(added.length).toBe(1);
    expect(added[0].detail).toContain("task 1");
    expect(added[0].detail).toContain("task 2");
    expect(added[0].detail).toContain("src/main.test.tsx");
    expect(job.task_splits[0].into[0].test_file).toBe("src/main.test.tsx");
    expect(job.task_splits[0].into[0].unit_test_command).toBe("bun test src/main.test.tsx");
  }, 240000);

  it("M63zzzj-AC179c: a usable test_file and command are kept and no plan_test_file_added event is recorded", async () => {
    const api = serverWith("keep");
    const plan = planOf({ goal: "shout the greeting", files: ["src/greet.ts"], test_file: "src/greet.test.ts", unit_test_command: "bun test src/greet.test.ts", scenarios: [S] });
    const id = await approvedWith(api, [plan]);
    const job = await waitUntil(api, id, (j) => j.plan !== null || j.state === "stuck", "a saved plan");
    await end(api, id);
    expect(job.plan.tasks[0].test_file).toBe("src/greet.test.ts");
    expect(job.plan.tasks[0].unit_test_command).toBe("bun test src/greet.test.ts");
    expect(count(job, "plan_test_file_added")).toBe(0);
  }, 240000);

  it("M63zzzj-AC179c: a refused command is replaced and the replacement is recorded", async () => {
    const api = serverWith("refused");
    const plan = planOf({ goal: "shout the greeting", files: ["src/greet.ts"], test_file: "src/greet.test.ts", unit_test_command: "touch /tmp/never-run", scenarios: [S] });
    const id = await approvedWith(api, [plan]);
    const job = await waitUntil(api, id, (j) => j.plan !== null || j.state === "stuck", "a saved plan");
    await end(api, id);
    expect(count(job, "plan_rejected")).toBe(0);
    expect(job.plan.tasks[0].unit_test_command).toBe("bun test src/greet.test.ts");
    const added = job.events.filter((e: any) => e.kind === "plan_test_file_added");
    expect(added.length).toBe(1);
    expect(added[0].detail).toContain("command bun test src/greet.test.ts");
  }, 240000);

  it("M63zzzj-AC179c: a job without the red/green rule gets command \"\" with one event, and its unit check runs the project's own unit command", async () => {
    const api = serverWith("old", false, 6);
    const id = await approvedWith(api, [planOf(small("shout the greeting", ["src/greet.ts"], [S])), fixGreet, finish]);
    const job = await waitUntil(api, id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "the task checked");
    expect(job.task_rule).toBeUndefined();
    expect(job.plan.tasks[0].unit_test_command).toBe("");
    expect(job.plan.tasks[0].test_file).toBeUndefined();
    const added = job.events.filter((e: any) => e.kind === "plan_test_file_added");
    expect(added.length).toBe(1);
    expect(added[0].detail).toBe("task 1: command (the project's own unit tests)");
    const unit = job.checks.filter((c: any) => c.check === "unit");
    expect(unit.length).toBeGreaterThan(0);
    expect(unit[0].command).toBe("bun test");
    expect(unit[0].output).not.toContain("The unit command is empty.");
  }, 240000);

  it("M63zzzj-AC179e: a form-only reply that leaves a scenario uncovered is re-planned and the job goes stuck, with no plan_test_file_added event", async () => {
    const api = serverWith("uncovered");
    const bad = planOf(small("shout the greeting", ["src/greet.ts"], []));
    const id = await approvedWith(api, Array.from({ length: MAX_PLAN_ATTEMPTS }, () => bad));
    const job = await waitUntil(api, id, (j) => j.state === "stuck", "stuck");
    expect(job.model_calls.filter((c: any) => c.step === "plan").length).toBe(MAX_PLAN_ATTEMPTS);
    expect(planRequests().length).toBe(MAX_PLAN_ATTEMPTS);
    expect(count(job, "plan_rejected")).toBe(MAX_PLAN_ATTEMPTS);
    expect(count(job, "plan_test_file_added")).toBe(0);
    expect(job.plan).toBeNull();
  }, 240000);
});
