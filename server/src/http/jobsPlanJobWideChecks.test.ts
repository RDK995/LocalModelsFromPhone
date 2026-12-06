import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { validatePlan } from "../jobs/taskPlan";

/**
 * M63zzzzzf T1 (FR224 plan part, AC223): plan and split acceptance no longer enforce per-task file ownership. A check, scenario,
 * unit test or goal that needs a file another task of the same job lists is accepted as written (no send-back, nothing moved,
 * no path stripped); one that needs a file outside the job is turned down, or repaired, exactly as before.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-plan-jobwide-checks-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: string[] = [];
const fakeOllama = {
  chat: () => {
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

type Spec = { name: string; path: string; phrase: string };
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const proposalOf = (specs: Spec[]) =>
  JSON.stringify({
    feature: "Pages",
    scenarios: specs.map((s) => ({
      name: s.name,
      label: "new",
      given: [{ phrase: "the name {string}", args: ["Ann"] }],
      when: [{ phrase: "I greet them", args: [] }],
      then: [{ new_step: `the ${s.phrase} source "${s.path}" is shown` }],
    })),
  });
const stepsOf = (specs: Spec[]) =>
  JSON.stringify({
    files: [
      {
        path: "features/steps/pages.steps.ts",
        content: HEAD + specs.map((s) => `Then("the ${s.phrase} source {string} is shown", (shown: string) => {\n  assert.equal(shown, "not shown yet");\n});\n`).join(""),
      },
    ],
  });
const task = (goal: string, files: string[], scenarios: string[], unit_test_command = "bun test") => ({ goal, files, unit_test_command, scenarios });
const planOf = (...tasks: object[]) => JSON.stringify({ tasks });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const writeFile = JSON.stringify({ action: "edit", path: "src/greet.ts", content: "export const greet = (name: string) => `Hello, ${name}`;\n" });
const ofKind = (job: any, kind: string) => job.events.filter((e: any) => e.kind === kind);
const callsOf = (job: any, step: string) => job.model_calls.filter((c: any) => (c.step ?? "") === step);

async function end(api: Api, id: string): Promise<void> {
  const res = await api.post(`/v1/jobs/${id}/stop`);
  if (res.status !== 200) return;
  await waitUntil(api, id, (j) => j.state === "stopped" || j.state === "stuck" || j.state === "ready_for_sign_off", "an ended job");
}

async function approvedWith(api: Api, specs: Spec[], afterApprove: string[]): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), proposalOf(specs));
  const job = (await (await api.post("/v1/jobs", { project: "demo", request: "show the pages" })).json()) as any;
  await waitUntil(api, job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  replies.push(stepsOf(specs), ...afterApprove);
  expect((await api.post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}

const A = "App renders a page header with a title";
const B = "Entry point and App component files exist";

describe("plan and split checks are judged against the job's files, not one task's (M63zzzzzf T1, FR224)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M63zzzzzf-AC1 (a): a job plan whose task 1 scenario checks a file only task 2 lists is accepted as written", async () => {
    const api = serverWith("own");
    // .ts paths, so the FR tsconfig fill for .tsx files does not add a file
    const specs: Spec[] = [{ name: A, path: "src/app.ts", phrase: "header" }];
    const written = [task("add the page shell", ["index.html", "src/main.ts"], [A]), task("add the app module", ["src/app.ts"], [])];
    const id = await approvedWith(api, specs, [planOf(...written)]);
    const job = await waitUntil(api, id, (j) => j.plan !== null || j.state === "stuck", "a saved plan");
    await end(api, id);
    expect(job.plan.tasks.map((t: any) => t.scenarios)).toEqual([[A], []]);
    expect(job.plan.tasks.map((t: any) => t.files)).toEqual([["index.html", "src/main.ts"], ["src/app.ts"]]);
    expect(ofKind(job, "plan_normalised")).toEqual([]);
    expect(ofKind(job, "plan_path_refused")).toEqual([]);
    expect(ofKind(job, "plan_files_added")).toEqual([]);
    expect(callsOf(job, "plan").map((c: any) => c.outcome)).toEqual(["ok"]);
  }, 240000);

  it("M63zzzzzf-AC1 (a): a scenario two tasks with no file in common both name stays on both (not moved to the last task)", async () => {
    const api = serverWith("shared");
    const specs: Spec[] = [{ name: A, path: "src/main.tsx", phrase: "header" }];
    const id = await approvedWith(api, specs, [planOf(task("add the entry", ["src/main.tsx"], [A]), task("add the page", ["index.html"], [A]))]);
    const job = await waitUntil(api, id, (j) => j.plan !== null || j.state === "stuck", "a saved plan");
    await end(api, id);
    expect(job.plan.tasks.map((t: any) => t.scenarios)).toEqual([[A], [A]]);
    expect(ofKind(job, "plan_normalised")).toEqual([]);
    expect(callsOf(job, "plan").map((c: any) => c.outcome)).toEqual(["ok"]);
  }, 240000);

  it("M63zzzzzf-AC1 (a): a task 1 goal naming task 2's file keeps it (no path stripped)", async () => {
    const api = serverWith("goal");
    const specs: Spec[] = [{ name: A, path: "src/main.tsx", phrase: "header" }];
    const goal = "add the entry that imports src/App.tsx";
    const id = await approvedWith(api, specs, [planOf(task(goal, ["src/main.tsx"], [A]), task("add the App component", ["src/App.tsx"], []))]);
    const job = await waitUntil(api, id, (j) => j.plan !== null || j.state === "stuck", "a saved plan");
    await end(api, id);
    expect(job.plan.tasks[0].goal).toBe(goal);
    expect(ofKind(job, "plan_test_file_added").some((e: any) => String(e.detail).includes("goal no longer names"))).toBe(false);
  }, 240000);

  it("M63zzzzzf-AC1 (b): task 1's unit test command running a not-yet-existing test file that task 2 lists is kept as written", async () => {
    const api = serverWith("unit");
    const specs: Spec[] = [{ name: A, path: "src/main.tsx", phrase: "header" }];
    const command = "bun test src/extra.test.ts";
    const id = await approvedWith(api, specs, [planOf(task("add the entry", ["src/main.tsx"], [A], command), task("add the helper and its test", ["src/b.ts", "src/extra.test.ts"], []))]);
    const job = await waitUntil(api, id, (j) => j.plan !== null || j.state === "stuck", "a saved plan");
    await end(api, id);
    expect(job.plan.tasks[0].unit_test_command).toBe(command);
    expect(ofKind(job, "plan_test_file_added")).toEqual([]);
    expect(callsOf(job, "plan").map((c: any) => c.outcome)).toEqual(["ok"]);
  }, 240000);

  it("M63zzzzzf-AC1 (c): a split whose sub-task lists, names in its goal and checks another file of the same job is accepted as written", async () => {
    const api = serverWith("split");
    const specs: Spec[] = [{ name: A, path: "src/louder.ts", phrase: "header" }];
    const plan = planOf(task("make greet loud", ["src/greet.ts"], [A]), task("export the louder greeting", ["src/louder.ts"], []));
    const goal = "make greet loud for src/louder.ts";
    const split = planOf(task(goal, ["src/greet.ts"], [A]), task("export it from src/louder.ts", ["src/louder.ts"], []));
    const id = await approvedWith(api, specs, [plan, finish, finish, writeFile, split]);
    const job = await waitUntil(api, id, (j) => (j.task_splits ?? []).length > 0 || j.state === "stuck" || j.state === "ready_for_sign_off" || (j.state === "waiting_for_you" && j.waiting_for === "task_question"), "a split");
    await end(api, id);
    expect(callsOf(job, "split").map((c: any) => c.outcome)).toEqual(["ok"]);
    expect(job.task_splits.length).toBe(1);
    const into = job.task_splits[0].into;
    expect(into.map((t: any) => t.files)).toEqual([["src/greet.ts"], ["src/louder.ts"]]);
    expect(into.map((t: any) => t.scenarios)).toEqual([[A], []]);
    expect(into[0].goal).toBe(goal);
    expect(ofKind(job, "plan_scenarios_moved")).toEqual([]);
    expect(ofKind(job, "plan_normalised")).toEqual([]);
  }, 240000);

  it("M63zzzzzf-AC2: a split sub-task listing a file outside the job is turned down with today's message", async () => {
    const api = serverWith("splitout");
    const specs: Spec[] = [{ name: A, path: "src/greet.ts", phrase: "header" }];
    const plan = planOf(task("make greet loud", ["src/greet.ts"], [A]), task("export the louder greeting", ["src/louder.ts"], []));
    const split = planOf(task("make greet loud", ["src/greet.ts"], [A]), task("add another file", ["src/elsewhere.ts"], []));
    const id = await approvedWith(api, specs, [plan, finish, finish, writeFile, split, split]);
    const job = await waitUntil(api, id, (j) => callsOf(j, "split").length >= 2 || j.state === "stuck" || j.state === "ready_for_sign_off", "two split calls");
    await end(api, id);
    const calls = callsOf(job, "split");
    expect(calls[0].outcome).toBe("invalid");
    expect(String(calls[0].detail)).toContain(`Task 2 names the file "src/elsewhere.ts", which is not one of the failing task's files.`);
    expect(job.task_splits ?? []).toEqual([]);
  }, 240000);

  it("M63zzzzzf-AC2 (split): a test file only the failing task listed, that no sub-task lists, is still replaced in the sub-task's command", async () => {
    const api = serverWith("splitparentonly");
    const specs: Spec[] = [{ name: A, path: "src/greet.ts", phrase: "header" }];
    const plan = planOf(task("make greet loud", ["src/greet.ts", "src/shout.test.ts"], [A], "bun test src/shout.test.ts"), task("export the louder greeting", ["src/louder.ts"], []));
    const split = planOf(task("make greet loud", ["src/greet.ts"], [A], "bun test src/shout.test.ts"), task("export it from src/louder.ts", ["src/louder.ts"], []));
    const id = await approvedWith(api, specs, [plan, finish, finish, writeFile, split]);
    const job = await waitUntil(api, id, (j) => (j.task_splits ?? []).length > 0 || j.state === "stuck" || j.state === "ready_for_sign_off" || (j.state === "waiting_for_you" && j.waiting_for === "task_question"), "a split");
    await end(api, id);
    expect(callsOf(job, "split").map((c: any) => c.outcome)).toEqual(["ok"]);
    expect(job.task_splits[0].into[0].unit_test_command).toBe("");
    expect(ofKind(job, "plan_test_file_added").map((e: any) => e.detail).join("\n")).toContain("task 1");
  }, 240000);

  it("M63zzzzzf-AC2: a scenario path outside the project is still refused, and a test command running a missing file no task lists is still replaced", async () => {
    const api = serverWith("planout");
    const specs: Spec[] = [{ name: A, path: "../outside.ts", phrase: "header" }];
    const id = await approvedWith(api, specs, [planOf(task("add the entry", ["src/main.tsx"], [A], "bun test src/nowhere.test.ts"), task("add the page", ["index.html"], []))]);
    const job = await waitUntil(api, id, (j) => j.plan !== null || j.state === "stuck", "a saved plan");
    await end(api, id);
    expect(ofKind(job, "plan_path_refused").map((e: any) => e.detail)).toEqual([`Scenario "${A}": "../outside.ts" not added to task 1 (climbs_out)`]);
    expect(job.plan.tasks[0].unit_test_command).toBe("");
    expect(ofKind(job, "plan_test_file_added").map((e: any) => e.detail)).toEqual(["task 1: command (the project's own unit tests)"]);
  }, 240000);

  it("M63zzzzzf-AC2: validatePlan turns down a unit test file outside the job with today's message, and accepts one another task lists", () => {
    const root = join(base, "root", "demo");
    const opts = { approvedScenarioNames: [] as string[], worktreePath: root, trackedFiles: new Set<string>() };
    const outside = validatePlan({ tasks: [task("a", ["src/a.ts"], [], "bun test src/nowhere.test.ts"), task("b", ["src/b.ts"], [])] }, opts);
    expect(outside).toEqual({
      ok: false,
      reasons: [
        `Task 1's unit_test_command "bun test src/nowhere.test.ts" runs the test file "src/nowhere.test.ts", which does not exist yet and is not one of task 1's files. A task's unit test file must already exist or be one of that task's files. Add "src/nowhere.test.ts" to task 1's files, or run a test file that already exists.`,
      ],
    });
    const inJob = validatePlan({ tasks: [task("a", ["src/a.ts"], [], "bun test src/b.test.ts"), task("b", ["src/b.ts", "src/b.test.ts"], [])] }, opts);
    expect(inJob.ok).toBe(true);
  });
});
