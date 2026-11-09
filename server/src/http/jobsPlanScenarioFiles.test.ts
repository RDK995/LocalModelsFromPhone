import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M63zzzg-AC3 (FR177, AC176 (e)): an accepted job plan or split puts each scenario on a task that can reach the files it quotes:
 * a scenario moves to the later task listing its file (plan_normalised), or the file is added to the task (plan_files_added).
 */

const base = mkdtempSync(join(tmpdir(), "jobs-plan-scenario-files-"));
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

type Spec = { name: string; path: string; phrase: string };
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const proposalOf = (specs: Spec[]) =>
  JSON.stringify({
    feature: "Pages",
    scenarios: specs.map((s) => ({
      name: s.name,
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
const task = (goal: string, files: string[], scenarios: string[]) => ({ goal, files, unit_test_command: "bun test", scenarios });
const planOf = (...tasks: object[]) => JSON.stringify({ tasks });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const writeFile = JSON.stringify({ action: "edit", path: "src/greet.ts", content: "export const greet = (name: string) => `Hello, ${name}`;\n" });
async function end(api: Api, id: string): Promise<void> {
  const res = await api.post(`/v1/jobs/${id}/stop`);
  if (res.status !== 200) return;
  await waitUntil(api, id, (j) => j.state === "stopped" || j.state === "stuck" || j.state === "ready_for_sign_off", "an ended job");
}
const ofKind = (job: any, kind: string) => job.events.filter((e: any) => e.kind === kind);

async function approvedWith(api: Api, specs: Spec[], afterApprove: string[]): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), proposalOf(specs));
  const job = (await (await api.post("/v1/jobs", { project: "demo", request: "show the pages" })).json()) as any;
  await waitUntil(api, job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  replies.push(stepsOf(specs), ...afterApprove);
  requests.length = 0;
  expect((await api.post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}

const A = "App renders a page header with a title";
const B = "Entry point and App component files exist";
const appSpecs: Spec[] = [
  { name: A, path: "src/App.tsx", phrase: "header" },
  { name: B, path: "src/App.tsx", phrase: "entry" },
];

describe("a scenario goes to a task that can reach the files it quotes (M63zzzg)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M63zzzg-AC3 (a): an accepted plan with both scenarios on task 1 and src/App.tsx only on task 2 moves them to task 2 and records plan_normalised", async () => {
    const api = serverWith("move");
    const id = await approvedWith(api, appSpecs, [
      planOf(task("add the page shell", ["index.html", "src/main.tsx"], [A, B]), task("add the App component", ["src/App.tsx"], [])),
    ]);
    const job = await waitUntil(api, id, (j) => j.plan !== null || j.state === "stuck", "a saved plan");
    await end(api, id);
    expect(job.plan.tasks[0].scenarios).toEqual([]);
    expect(job.plan.tasks[1].scenarios).toContain(A);
    expect(job.plan.tasks[1].scenarios).toContain(B);
    const moves = ofKind(job, "plan_normalised").filter((e: any) => e.detail.includes("moved from task 1 to task 2"));
    expect(moves.length).toBe(1);
    expect(moves[0].detail).toContain("src/App.tsx");
    expect(ofKind(job, "plan_files_added").length).toBe(0);
  }, 240000);

  it("M63zzzg-AC3 (b): a scenario naming a path no task lists and the worktree lacks adds the path to its task and records plan_files_added", async () => {
    const api = serverWith("added");
    const specs: Spec[] = [{ name: A, path: "src/extra.ts", phrase: "header" }];
    const id = await approvedWith(api, specs, [planOf(task("add the page", ["index.html"], [A]), task("add the script", ["src/main.tsx"], []))]);
    const job = await waitUntil(api, id, (j) => j.plan !== null || j.state === "stuck", "a saved plan");
    await end(api, id);
    expect(job.plan.tasks[0].files).toContain("src/extra.ts");
    expect(job.plan.tasks[0].scenarios).toEqual([A]);
    const added = ofKind(job, "plan_files_added");
    expect(added.length).toBe(1);
    expect(added[0].detail).toContain("src/extra.ts");
  }, 240000);

  it("M63zzzg-AC3 (c): a plan where every quoted path is reachable records neither plan_normalised nor plan_files_added", async () => {
    const api = serverWith("reachable");
    const specs: Spec[] = [{ name: A, path: "src/main.ts", phrase: "header" }];
    const id = await approvedWith(api, specs, [planOf(task("add the script", ["src/main.ts"], [A]), task("add the page", ["index.html"], []))]);
    const job = await waitUntil(api, id, (j) => j.plan !== null || j.state === "stuck", "a saved plan");
    await end(api, id);
    expect(job.plan.tasks.map((t: any) => t.scenarios)).toEqual([[A], []]);
    expect(job.plan.tasks[0].files).toEqual(["src/main.ts"]);
    expect(ofKind(job, "plan_normalised").length).toBe(0);
    expect(ofKind(job, "plan_files_added").length).toBe(0);
  }, 240000);

  it("M63zzzg-AC3 (d): an accepted split puts a scenario on the later subtask that lists the file it names, and records plan_normalised", async () => {
    const api = serverWith("split");
    const specs: Spec[] = [{ name: A, path: "src/louder.ts", phrase: "header" }];
    const split = planOf(task("make greet loud", ["src/greet.ts"], [A]), task("export the louder greeting", ["src/louder.ts"], []));
    const id = await approvedWith(api, specs, [planOf(task("shout the greeting", ["src/greet.ts", "src/louder.ts"], [A])), finish, finish, writeFile, split]);
    const job = await waitUntil(api, id, (j) => (j.task_splits ?? []).length > 0 || j.state === "stuck" || j.state === "ready_for_sign_off", "a split");
    await end(api, id);
    expect(job.task_splits.length).toBeGreaterThan(0);
    expect(job.task_splits[0].into.map((t: any) => t.scenarios)).toEqual([[], [A]]);
    const moves = ofKind(job, "plan_normalised").filter((e: any) => e.detail.includes("moved from task 1 to task 2"));
    expect(moves.length).toBe(1);
    expect(moves[0].detail).toContain("src/louder.ts");
  }, 240000);
});
