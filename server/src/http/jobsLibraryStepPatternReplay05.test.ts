import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M51zzs-AC1: replay M51zzi try 8's job 05 (Python, greet with a loud keyword) step-definition exchange through the server API. The
 * recorded step-definition review failed attempt 1, and the model then asked to replace the library step
 * `Then the greeting is "{expected}"` by its pattern form; the old server refused that as "not a step the approved scenarios use".
 * Every recorded reply up to and including that request is served in recorded order; the request must now be accepted and the job
 * must wait for the owner. Then the job is stopped.
 */
const base = mkdtempSync(join(tmpdir(), "jobs-library-pattern-replay05-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: string[] = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: any) => {
    requests.push(JSON.parse(JSON.stringify(request)));
    const content = replies.shift() ?? "{}";
    return (async function* () {
      yield { message: { role: "assistant", content }, done: true, done_reason: "stop" };
    })();
  },
} as unknown as OllamaStateClient;

const configFile = join(base, "projects.json");
setValidToken("t");
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { jobsDir: join(base, "jobs"), worktreesDir: join(base, "worktrees") } });
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) =>
  fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });

async function waitUntil(id: string, done: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 120000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (done(job)) return job;
    if (job.state === "stuck") throw new Error(`job went stuck while waiting for ${what}: ${JSON.stringify(job.stuck)} ${JSON.stringify(job.events.map((e: any) => e.kind))}`);
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state} (${JSON.stringify(job.events.map((e: any) => e.kind))}), wanted ${what}`);
    await Bun.sleep(50);
  }
}
const waitWaiting = (id: string, waitingFor: string, proposals: number) =>
  waitUntil(id, (j) => j.state === "waiting_for_you" && j.waiting_for === waitingFor && j.proposals.length === proposals, `${waitingFor} with ${proposals} proposal(s)`);

const userText = (r: any) => r.messages.filter((m: any) => m.role === "user").map((m: any) => m.content).join("\n\n");

describe("M51zzs-AC1: job 05's M51zzi try 8 step-definition exchange replayed through the server", () => {
  const project = "library-pattern-replay-py";
  it("setup: a ready Python project for the replay", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root-replay"), projects: [] }));
    await createProject(configFile, { name: project, language: "python" });
  }, 480000);

  it("the pattern-form replacement request is accepted and the job waits for the library step", async () => {
    const recordPath = join(import.meta.dir, "..", "..", "..", ".harness", "evidence", "M51zzi", "try8", "records", "05-py-greet-shout.json");
    const record = JSON.parse(readFileSync(recordPath, "utf8"));
    const calls: any[] = record.model_calls;
    // Recorded order: 0 questions, 1 proposal, 2 scenario review, 3 step definitions, 4 their review (fail), 5 the replacement request.
    expect(calls.slice(0, 6).map((c) => c.step)).toEqual(["questions", "proposal", "scenario_review", "step_definitions", "step_definition_review", "step_definitions"]);
    expect(calls[5].reply).toContain("replace_library_step");
    expect(calls[5].detail).toContain("is not a step the approved scenarios use");

    replies.length = 0;
    replies.push(...calls.slice(0, 6).map((c) => c.reply as string));
    const created = (await (await post("/v1/jobs", { project, request: record.request })).json()) as any;
    await waitWaiting(created.id, "answers", 0);
    const answered = await post(`/v1/jobs/${created.id}/answers`, { answers: record.answers.map((a: any) => ({ question: a.question, option: a.option })) });
    expect(answered.status).toBe(200);
    await waitWaiting(created.id, "approval", 1);
    expect((await post(`/v1/jobs/${created.id}/approve`)).status).toBe(200);

    const waiting = await waitUntil(created.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "library_step", "the library step request");
    const kinds: string[] = waiting.events.map((e: any) => e.kind);
    expect(kinds.filter((k) => k === "library_step_requested").length).toBe(1);
    for (const e of waiting.events.filter((e: any) => e.kind === "step_definitions_rejected")) expect(e.detail).not.toContain("is not a step the approved scenarios use");
    expect(waiting.library_step_requests.length).toBe(1);
    const req = waiting.library_step_requests[0];
    expect(req.pattern).toContain('the greeting is "{expected}"');
    expect(req.old_code.length).toBeGreaterThan(0);
    expect(req.where.length).toBeGreaterThan(0);
    expect(req.decision).toBeNull();

    await post(`/v1/jobs/${created.id}/stop`);
    await waitUntil(created.id, (j) => j.state !== "running", "the stopped job to settle");
  }, 900000);
});
