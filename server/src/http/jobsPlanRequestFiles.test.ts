import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M63zzzzn-AC3 (FR210 (2), AC209 (e)): a file the job's request names that the plan leaves out is added to the plan.
 * (pattern from M63zzzg-AC3 (FR177, AC176 (e)): an accepted job plan or split puts each scenario on a task that can reach the files it quotes:
 * a scenario moves to the later task listing its file (plan_normalised), or the file is added to the task (plan_files_added).
 */

const base = mkdtempSync(join(tmpdir(), "jobs-plan-request-files-"));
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
const specs: Spec[] = [{ name: A, path: "src/main.ts", phrase: "header" }];

describe("a file the job's request names is added to the plan (M63zzzzn)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M63zzzzn-AC3: a plan that leaves out src/extra.ts, named in the request, ends with it in the only task's files and records plan_files_added", async () => {
    const api = serverWith("named");
    replies.length = 0;
    replies.push(JSON.stringify({ questions: [] }), proposalOf(specs));
    const job0 = (await (await api.post("/v1/jobs", { project: "demo", request: "show the pages and add src/extra.ts" })).json()) as any;
    await waitUntil(api, job0.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
    replies.push(stepsOf(specs), planOf(task("add the script", ["src/main.ts"], [A])));
    expect((await api.post(`/v1/jobs/${job0.id}/approve`)).status).toBe(200);
    const job = await waitUntil(api, job0.id, (j) => j.plan !== null || j.state === "stuck", "a saved plan");
    await end(api, job0.id);
    expect(job.plan.tasks.length).toBe(1);
    expect(job.plan.tasks[0].files).toEqual(["src/main.ts", "src/extra.ts"]);
    const added = ofKind(job, "plan_files_added");
    expect(added.length).toBe(1);
    expect(added[0].detail).toContain("src/extra.ts");
    expect(added[0].detail).toContain("(named in the job's request)");
  }, 240000);
});
