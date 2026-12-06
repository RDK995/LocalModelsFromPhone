import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M51zzr-AC1 (FR67 / AC78): the step-definition request does not teach the two M51zzi try 7 traps: a kept variable that
 * leaks from one scenario into the next, and a step file's own error (a missing context attribute) kept as the Then's result.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-guidance-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: string[] = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: unknown) => {
    requests.push(JSON.parse(JSON.stringify(request)));
    const content = replies.shift() ?? "{}";
    return (async function* () {
      yield { message: { role: "assistant", content }, done: true };
    })();
  },
} as unknown as OllamaStateClient;

const configFile = join(base, "projects.json");
setValidToken("t");
const server = createServer({
  ollama: fakeOllama,
  port: 0,
  projects: { configFile },
  jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, "jobs"), worktreesDir: join(base, "worktrees") },
});
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) =>
  fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });

async function waitFor(id: string, pred: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (pred(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}, wanted ${what}`);
    await Bun.sleep(50);
  }
}

const proposal = (given: { phrase: string; args: string[] }) =>
  JSON.stringify({
    feature: "Greeting",
    scenarios: [{ name: "Shout at Ann", label: "new", given: [given], when: [{ phrase: "I greet them", args: [] as string[] }], then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }] }],
  });

/** Create a job, approve it, and return the step-definition request the fake Ollama received (unscripted replies are "{}"). */
async function stepRequestText(project: string, given: { phrase: string; args: string[] }): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), proposal(given));
  const job = (await (await post("/v1/jobs", { project, request: "shout at people" })).json()) as any;
  await waitFor(job.id, (j) => j.state === "waiting_for_you", "waiting_for_you");
  const from = requests.length;
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  await waitFor(job.id, (j) => j.state === "stuck", "stuck");
  const writer = requests.slice(from).find((r) => r.format?.properties?.files !== undefined);
  expect(writer).toBeDefined();
  return writer.messages.map((m: any) => m.content).join("\n");
}

describe("M51zzr: step-definition guidance", () => {
  it("setup: a ready TypeScript project and a ready Python project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "tsdemo", language: "typescript" });
    await createProject(configFile, { name: "pydemo", language: "python" });
  }, 480000);

  it("M51zzr-AC1: the TypeScript request resets its kept state for each scenario and keeps only the new code's error", async () => {
    const text = await stepRequestText("tsdemo", { phrase: "the name {string}", args: ["Ann"] });
    expect(text).toContain('import { Before, Then, When } from "@cucumber/cucumber";');
    expect(text).toContain("Before(() => {\n  result = undefined;");
    expect(text).toContain("let result: unknown;");
    expect(text).toContain("const mod = await import(modulePath);");
    expect(text).toContain("// only the new code's error is kept for the Then step");
    expect(text).not.toContain("// not written yet: keep the error for the Then step");
    expect(text).not.toContain('import { Then, When } from "@cucumber/cucumber";');
    expect(text).toContain("Reset that variable before each scenario (a Before hook)");
    expect(text).toContain("each When reads only what its own scenario set (its own Given steps), never a value left over from an earlier scenario");
    expect(text).toContain("an error from the step file itself must not be caught and kept for the Then");
    expect(text).toContain("keep the result (or the error)");
  }, 240000);

  it("M51zzr-AC1: the Python request reads context outside the try and keeps only the new code's error", async () => {
    const text = await stepRequestText("pydemo", { phrase: 'the name "{name}"', args: ["Ann"] });
    const beforeTry = text.indexOf("    name = context.name");
    const tryAt = text.indexOf("    try:\n");
    expect(beforeTry).toBeGreaterThan(-1);
    expect(beforeTry).toBeLessThan(tryAt);
    expect(text).toContain("context.result = farewell(name)");
    expect(text).not.toContain("context.result = farewell(context.name)");
    expect(text).toContain("# only the new code's error is kept for the Then step");
    expect(text).not.toContain("# not written yet: keep the error for the Then step");
    expect(text).toContain('getattr(importlib.import_module("kit.farewell"), "farewell")');
    expect(text).toContain("from behave import then, when");
    expect(text).toContain("Each When reads only what its own scenario set (its own Given steps), read outside the try, never a value left over from an earlier scenario");
    expect(text).toContain("an error from the step file itself (such as a missing context attribute) must not be caught and kept for the Then");
    expect(text).toContain("keep the result (or the error) on context");
  }, 240000);
});
