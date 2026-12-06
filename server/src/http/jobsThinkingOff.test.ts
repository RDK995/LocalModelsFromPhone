import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { OllamaClient } from "../ollama/client";

/**
 * FR81 / M51r-AC1, M51r-AC2: every job model call asks Ollama for no thinking (`think: false` on the wire), and
 * FR71's second rung is a retry from the task's last commit in a fresh conversation given the failure output.
 * A scripted fake Ollama over HTTP reports the "thinking" capability on /api/show, so a job request that left
 * `think` out would have been sent as true by the client.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-think-off-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: string[] = [];
const requests: any[] = [];
const fake = Bun.serve({
  port: 0,
  async fetch(req) {
    const path = new URL(req.url).pathname;
    if (path === "/api/show") return Response.json({ capabilities: ["completion", "thinking"], details: {}, model_info: {} });
    if (path === "/api/chat") {
      requests.push(await req.json());
      const content = replies.shift() ?? "{}";
      return new Response(JSON.stringify({ message: { role: "assistant", content }, done: true }) + "\n");
    }
    return Response.json({ error: "not found" }, { status: 404 });
  },
});
afterAll(() => fake.stop(true));
const real = new OllamaClient(`http://127.0.0.1:${fake.port}`);
const ollama = {
  chat: (request: any, signal?: AbortSignal) => real.chat(request, signal),
  tags: async () => ({ models: [] }),
  ps: async () => ({ models: [] }),
  load: async () => {},
  unload: async () => {},
  show: (name: string) => real.show(name),
} as unknown as OllamaStateClient;

const configFile = join(base, "projects.json");
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const server = createServer({
  ollama,
  port: 0,
  projects: { configFile },
  jobs: { jobsDir: join(base, "jobs"), worktreesDir: join(base, "wt"), taskLimits: { taskTurnCap: 3, taskWallMs: 600_000 } },
});
afterAll(() => server.stop(true));
const post = (path: string, body?: unknown) =>
  fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth });
async function waitUntil(id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what}`);
    await Bun.sleep(50);
  }
}

const askQ = JSON.stringify({ questions: [{ text: "How loud?", options: [{ label: "Very loud", suggested: true }, { label: "Quiet", suggested: false }] }] });
const proposal = JSON.stringify({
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
const pass = JSON.stringify({ verdict: "pass", reasons: [] });
const task = (goal: string, scenarios = ["Shout at Ann"]) => ({ goal, files: ["src/greet.ts"], unit_test_command: "bun test", scenarios });
const planOf = (...tasks: ReturnType<typeof task>[]) => JSON.stringify({ tasks });
const BROKEN = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name}!` : `Hello, ${name}!`;\n}\n";
const edit = (mark: string) => JSON.stringify({ action: "edit", path: "src/greet.ts", content: `${BROKEN}// ${mark}\n` });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const read = JSON.stringify({ action: "read", path: "src/greet.ts", start_line: 1, end_line: 40 });

const prop = (r: any) => r.format?.properties ?? {};
const kindOf = (r: any): string => {
  const p = prop(r);
  if (p.questions) return "questions";
  if (p.feature) return "proposal";
  if (p.files) return "step_definitions";
  if (p.verdict) return r.messages[0].content.includes("step definitions") ? "step_definition_review" : "scenario_review";
  if (p.action) return "worker";
  if (p.tasks) return r.messages[0].content.includes("keeps failing. Split it") ? "split" : "plan";
  if (p.question) return "task_question";
  return "other";
};
const workerRequests = () => requests.filter((r) => prop(r).action);
const firstUser = (r: any) => r.messages.find((m: any) => m.role === "user").content as string;
const text = (r: any) => r.messages.map((m: any) => m.content).join("\n");

describe("FR81: job calls run with thinking off; the ladder's second rung is a fresh-conversation retry from the last commit", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M51r-AC1, M51r-AC2: every job request carries think:false, and attempt 3 starts clean and fresh", async () => {
    const split = planOf(task("make greet take a loud flag"), task("tidy greet", []));
    const question = JSON.stringify({ question: "The greeting task keeps failing. How should I go on?", options: ["Rewrite greet from scratch", "Stop the job"] });
    replies.push(askQ, proposal, pass);
    const created = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
    const id = created.id as string;
    await waitUntil(id, (j) => j.state === "waiting_for_you" && j.waiting_for === "answers", "answers");
    expect((await post(`/v1/jobs/${id}/answers`, { answers: [{ question: 0, option: 0 }] })).status).toBe(200);
    await waitUntil(id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "approval");
    replies.push(
      goodSteps, pass, planOf(task("shout the greeting")),
      // a finish whose checks fail is answered with the failure output; each attempt runs to the 3-turn cap
      edit("MARK-ONE"), finish, finish, // attempt 1
      read, edit("MARK-TWO"), finish, // attempt 2
      read, JSON.stringify({ action: "edit", path: "src/greet.ts", content: "export function greet(name: string): string {\n  const n: number = name;\n  return `${n}`;\n}\n" }), finish, // attempt 3
      split, finish, finish, finish, // the split, then attempt 4 (the first subtask)
      question
    );
    expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const waiting = await waitUntil(id, (j) => j.waiting_for === "task_question" || j.state === "stuck" || j.state === "ready_for_sign_off", "task question");
    expect(waiting.waiting_for).toBe("task_question");
    const w = workerRequests();
    expect(w.length).toBe(12); // four attempts of three turns
    replies.push(finish);
    expect((await post(`/v1/jobs/${id}/task-question`, { choice: 0 })).status).toBe(200);
    const job = await waitUntil(id, (j) => j.state === "stuck" || j.state === "ready_for_sign_off", "stuck");
    expect(job.state).toBe("stuck");

    // AC1: the fake reports "thinking", yet every job request was sent with think:false, for every kind of call
    const seen = new Set(requests.map(kindOf));
    for (const kind of ["questions", "proposal", "scenario_review", "step_definitions", "step_definition_review", "plan", "worker", "split", "task_question"]) {
      expect(seen.has(kind)).toBe(true);
    }
    expect(seen.has("other")).toBe(false);
    expect(requests.length).toBeGreaterThan(12);
    for (const r of requests) expect(r.think).toBe(false);

    // AC2: attempt 1 left MARK-ONE; attempt 2 (rung 1, no reset) still sees it; attempt 3 starts from the last commit
    expect(firstUser(w[0])).not.toContain("The previous attempt failed:");
    // attempt 2 (rung 1, no reset): a fresh conversation with the failure output; it still sees attempt 1's leftover edit
    expect(w[3].messages.length).toBe(2);
    expect(firstUser(w[3])).toContain("The previous attempt failed:");
    expect(text(w[4])).toContain("MARK-ONE");
    // attempt 3: a fresh conversation with the failure output and none of attempt 2's messages
    expect(w[6].messages.map((m: any) => m.role)).toEqual(["system", "user"]);
    expect(firstUser(w[6])).toContain("The previous attempt failed:");
    expect(firstUser(w[6])).toContain("scenarios check failed");
    expect(text(w[6])).not.toContain("MARK-TWO");
    expect(text(w[6])).not.toContain("MARK-ONE");
    // attempt 3 reads the file: attempt 2's uncommitted change is gone, so is attempt 1's
    expect(w[7].messages.length).toBe(4);
    expect(text(w[7])).not.toContain("MARK-TWO");
    expect(text(w[7])).not.toContain("MARK-ONE");
    // the read result (the file as attempt 3 finds it) has none of attempt 2's change; the failure
    // output in w[7]'s first user message may quote the failing step, which names "HELLO" (M51zf)
    expect(w[7].messages[w[7].messages.length - 1].content).not.toContain("HELLO");

    // the record names the rungs truthfully
    const detail = job.events.filter((e: any) => e.kind === "task_retry" || e.kind.startsWith("task_retry_")).map((e: any) => e.detail).join("\n");
    expect(detail).toContain("fresh conversation");
    expect(detail).toContain("last commit");
    expect(JSON.stringify([job.events, job.stuck])).not.toContain("thinking on");
    expect(job.stuck.steps_tried.join("\n")).toContain("last commit");
  }, 240000);
});
