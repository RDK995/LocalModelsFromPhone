import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

const base = mkdtempSync(join(tmpdir(), "jobs-plan-third-attempt-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: Array<string | (() => string)> = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: unknown) => {
    requests.push(request);
    const next = replies.shift();
    const content = typeof next === "function" ? next() : next ?? "{}";
    return (async function* () {
      yield {
        message: { role: "assistant", content, thinking: "hmm" },
        done: true,
        load_duration: 11,
        prompt_eval_count: 22,
        prompt_eval_duration: 33,
        eval_count: 44,
        eval_duration: 55,
      };
    })();
  },
} as unknown as OllamaStateClient;

// FR41 log lines go to console.log as JSON; keep them, pass nothing else through quietly.
const logLines: any[] = [];
const realLog = console.log;
console.log = (...args: unknown[]) => {
  try {
    const v = JSON.parse(String(args[0]));
    if (v?.event === "job_model_call") {
      logLines.push(v);
      return;
    }
  } catch {}
  realLog(...args);
};
afterAll(() => {
  console.log = realLog;
});

const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
const worktreesDir = join(base, "worktrees");
setValidToken("t");
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir } });
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) =>
  fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });

async function waitUntil(id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what}`);
    await Bun.sleep(50);
  }
}

const proposal = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "Shout at Ann",
      label: "new",
      given: [{ phrase: "the name {string}", args: ["Ann"] }],
      when: [{ phrase: "I greet them", args: [] }],
      then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }],
    },
    {
      name: "Greet Ann politely",
      label: "keeps_working",
      given: [{ phrase: "the name {string}", args: ["Ann"] }],
      when: [{ phrase: "I greet them", args: [] }],
      then: [{ new_step: "the greeting is polite" }],
    },
  ],
});
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const steps = JSON.stringify({
  files: [
    {
      path: "features/steps/shout.steps.ts",
      content:
        `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\n` +
        `Then("the greeting shouts {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n` +
        `Then("the greeting is polite", () => {\n  assert.equal(greet("Ann"), "Hello, Ann!");\n});\n`,
    },
  ],
});
const bothTask = { goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Shout at Ann", "Greet Ann politely"] };
const onlyNew = JSON.stringify({ tasks: [{ ...bothTask, scenarios: ["Shout at Ann"] }] });
const onlyKeeps = JSON.stringify({ tasks: [{ ...bothTask, scenarios: ["Greet Ann politely"] }] });
const full = JSON.stringify({ tasks: [bothTask] });
const edit = (path: string, content: string) => JSON.stringify({ action: "edit", path, content });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const GREET_LOUD =
  "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const planRequests = () => requests.filter((r) => r.format?.properties?.tasks);
const userOf = (r: any): string => r.messages.at(-1).content;

async function approved(afterApprove: string[]): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), proposal);
  const created = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(created.id, (j) => j.state === "waiting_for_you", "waiting_for_you");
  replies.push(steps, ...afterApprove);
  requests.length = 0;
  expect((await post(`/v1/jobs/${created.id}/approve`)).status).toBe(200);
  return created.id;
}

describe("M51zz: three plan attempts and a planning request that names every scenario", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M51zz-AC1: two plans that leave a scenario uncovered get a third attempt; a covering third plan carries the job on", async () => {
    const id = await approved([onlyNew, onlyNew, full, edit("src/greet.ts", GREET_LOUD), finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "ready_for_sign_off");
    expect(job.state).toBe("ready_for_sign_off");
    expect(planRequests().length).toBe(3);
    expect(job.events.filter((e: any) => e.kind === "plan_rejected").length).toBe(2);
    expect(job.events.some((e: any) => e.kind === "plan_accepted")).toBe(true);
    expect(job.plan.tasks).toEqual([bothTask]);
  }, 240000);

  it("M51zz-AC1: three plans that all leave a scenario uncovered make the job stuck, saying the plan was rejected 3 times", async () => {
    const id = await approved([onlyNew, onlyNew, onlyNew]);
    const job = await waitUntil(id, (j) => j.state === "stuck" || j.state === "ready_for_sign_off", "stuck");
    expect(job.state).toBe("stuck");
    expect(planRequests().length).toBe(3);
    expect(job.events.filter((e: any) => e.kind === "plan_rejected").length).toBe(3);
    expect(job.events.at(-1)).toMatchObject({ kind: "stuck" });
    expect(job.events.at(-1).detail).toContain("The plan was rejected 3 times:");
    expect(job.plan).toBeNull();
  }, 240000);

  it("M51zz-AC2: every planning request names each scenario with its label and states the coverage rule; a re-plan keeps the rejection reasons", async () => {
    const id = await approved([onlyNew, onlyKeeps, full, edit("src/greet.ts", GREET_LOUD), finish]);
    await waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "ready_for_sign_off");
    const plans = planRequests();
    expect(plans.length).toBe(3);
    for (const p of plans) {
      const text = userOf(p);
      expect(text).toContain('"Shout at Ann" (new)');
      expect(text).toContain('"Greet Ann politely" (keeps working)');
      expect(text).toContain("keeps working");
      expect(text).toContain("must be listed under at least one task");
    }
    expect(userOf(plans[0])).not.toContain("rejected");
    expect(userOf(plans[1])).toContain('The approved scenario "Greet Ann politely" is not covered');
    expect(userOf(plans[2])).toContain('The approved scenario "Shout at Ann" is not covered');
  }, 240000);
});
