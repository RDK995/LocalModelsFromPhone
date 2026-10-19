import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * AC56 / M51zm: every model call in a job's record holds the whole request it sent to Ollama (messages, options, model,
 * think, format), not clipped, as well as its reply.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-mcr-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: string[] = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: unknown) => {
    // a copy at send time: the record must hold what was sent, whatever the server does to its array later
    requests.push(JSON.parse(JSON.stringify(request)));
    const content = replies.shift() ?? "{}";
    return (async function* () {
      yield { message: { role: "assistant", content }, done: true };
    })();
  },
} as unknown as OllamaStateClient;

const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
const worktreesDir = join(base, "worktrees");
setValidToken("t");
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir, taskLimits: { taskAttemptCap: 1 } } });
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

const shout = JSON.stringify({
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
const goodPlan = JSON.stringify({ tasks: [{ goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Shout at Ann"] }] });
const GREET_LOUD =
  "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const fix = JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_LOUD });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const refusedCommand = JSON.stringify({ action: "check", command: "curl https://example.com" });

describe("model calls hold their full request (AC56)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M51zm-AC1: every call's record holds the messages and options it sent, whole, next to its reply", async () => {
    const longText = `shout at people. ${"Make it loud and clear. ".repeat(300)}`.trim();
    expect(longText.length).toBeGreaterThan(4000);
    replies.length = 0;
    requests.length = 0;
    replies.push(JSON.stringify({ questions: [] }), shout, goodSteps, goodPlan, refusedCommand, fix, finish);
    const created = (await (await post("/v1/jobs", { project: "demo", request: longText })).json()) as any;
    expect(created.id).toBeTruthy();
    const job = await waitUntil(created.id, (j) => j.state === "waiting_for_you" || j.state === "stuck", "waiting_for_you");
    expect(job.state).toBe("waiting_for_you");
    expect((await post(`/v1/jobs/${created.id}/approve`)).status).toBe(200);
    const done = await waitUntil(created.id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "ready_for_sign_off");
    expect(done.state).toBe("ready_for_sign_off");

    const calls = done.model_calls as any[];
    expect(calls.length).toBeGreaterThan(0);
    expect(calls.length).toBe(requests.length);
    const steps = new Set(calls.map((c) => c.step));
    for (const s of ["questions", "step_definitions", "worker"]) expect(steps.has(s)).toBe(true);
    calls.forEach((c, i) => {
      expect(c.request).toBeDefined();
      expect(c.request.messages.length).toBeGreaterThan(0);
      expect(typeof c.request.options).toBe("object");
      expect(c.request.model).toBe(requests[i].model);
      expect(c.request.messages).toEqual(requests[i].messages);
      expect(c.request.options).toEqual(requests[i].options);
      expect(c.request.think).toEqual(requests[i].think);
      expect(c.request.format).toEqual(requests[i].format);
      expect(typeof c.reply).toBe("string");
    });
    // not clipped: the whole long request text is in the first call's user message
    const longMessage = calls[0].request.messages.find((m: any) => m.content.length > 4000);
    expect(longMessage.content).toContain(longText);
    // an invalid call (a refused command) holds its request too
    const invalid = calls.filter((c) => c.outcome === "invalid");
    expect(invalid.length).toBeGreaterThan(0);
    for (const c of invalid) expect(c.request.messages.length).toBeGreaterThan(0);
  }, 240000);
});
