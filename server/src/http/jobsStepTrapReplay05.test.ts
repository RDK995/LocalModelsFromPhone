import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M51zzt-AC4 (FR88 trap (3)): replay M51zzi try 8's job 05 (Python, greet with a loud keyword). The first recorded step-definition reply
 * stored its result in `context.result`, while the library step `Then the greeting is "{expected}"` reads `context.greeting`; the old
 * flow only found that in the step-definition review. Replies 0..3 (questions, proposal, scenario review, step definitions) are
 * served in recorded order; attempt 1 must now be caught by the known-trap check before any review, the trap kept in the job record,
 * and the next step-definition request must carry the reason. Then the job is stopped.
 */
const base = mkdtempSync(join(tmpdir(), "jobs-step-trap-replay05-"));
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

describe("M51zzt-AC4: job 05's M51zzi try 8 first step-definition reply replayed through the server", () => {
  const project = "step-trap-replay-py";
  it("setup: a ready Python project for the replay", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root-replay"), projects: [] }));
    await createProject(configFile, { name: project, language: "python" });
  }, 480000);

  it("the first step-definition reply is caught as trap (3) before any review, kept in the record, and sent back with the reason", async () => {
    const recordPath = join(import.meta.dir, "..", "..", "..", ".harness", "evidence", "M51zzi", "try8", "records", "05-py-greet-shout.json");
    const record = JSON.parse(readFileSync(recordPath, "utf8"));
    const calls: any[] = record.model_calls;
    expect(calls.slice(0, 4).map((c) => c.step)).toEqual(["questions", "proposal", "scenario_review", "step_definitions"]);
    const first = JSON.parse(calls[3].reply as string);
    expect(first.files[0].path).toBe("features/steps/greet_loud_steps.py");
    expect(first.files[0].content).toContain("context.result");
    const corrected = { files: [{ path: first.files[0].path, content: (first.files[0].content as string).split("context.result").join("context.greeting") }] };

    replies.length = 0;
    requests.length = 0;
    replies.push(...calls.slice(0, 4).map((c) => c.reply as string), JSON.stringify(corrected));
    const created = (await (await post("/v1/jobs", { project, request: record.request })).json()) as any;
    await waitWaiting(created.id, "answers", 0);
    const answered = await post(`/v1/jobs/${created.id}/answers`, { answers: record.answers.map((a: any) => ({ question: a.question, option: a.option })) });
    expect(answered.status).toBe(200);
    await waitWaiting(created.id, "approval", 1);
    expect((await post(`/v1/jobs/${created.id}/approve`)).status).toBe(200);

    // Requests so far: 0 questions, 1 proposal, 2 scenario review, 3 step definitions (attempt 1), 4 step definitions (attempt 2).
    const job = await waitUntil(created.id, (j) => requests.length >= 5 && j.events.some((e: any) => e.kind === "step_trap_check"), "the trap check and the second step-definition request");
    const checks: string[] = job.events.filter((e: any) => e.kind === "step_trap_check").map((e: any) => e.detail);
    for (const text of ["attempt 1", "features/steps/greet_loud_steps.py", "trap (3)", "context.result", "context.greeting", "features/steps/greet_steps.py"]) expect(checks[0]).toContain(text);
    // Attempt 1 went straight back to the model: the fifth request is the next step-definition request, not a review of attempt 1.
    expect(requests[3].format?.properties?.files).toBeDefined();
    expect(requests[4].format?.properties?.files).toBeDefined();
    expect(userText(requests[4])).toContain("trap (3)");
    expect(userText(requests[4])).toContain("context.greeting");

    await post(`/v1/jobs/${created.id}/stop`);
    await waitUntil(created.id, (j) => j.state !== "running", "the stopped job to settle");
  }, 900000);
});
