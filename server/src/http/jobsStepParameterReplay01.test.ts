import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M51zzd-AC1/AC3 (AC67): replay M51zzc job 01's recorded model exchange through the server API. The recorded step definitions
 * (calls[8]: `Then` definitions taking an `expected` parameter for step text with no placeholder) are refused before the red gate;
 * refused on all 4 attempts the job is stuck. A scripted fake Ollama serves the recorded proposal-stage replies, then the recorded step-definition reply.
 */
const base = mkdtempSync(join(tmpdir(), "jobs-step-parameter-replay01-"));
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
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (done(job)) return job;
    if (job.state === "stuck") throw new Error(`job went stuck while waiting for ${what}: ${JSON.stringify(job.stuck)}`);
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state} (${JSON.stringify(job.events.map((e: any) => e.kind))}), wanted ${what}`);
    await Bun.sleep(50);
  }
}
const waitWaiting = (id: string, waitingFor: string, proposals: number) =>
  waitUntil(id, (j) => j.state === "waiting_for_you" && j.waiting_for === waitingFor && j.proposals.length === proposals, `${waitingFor} with ${proposals} proposal(s)`);

const record = JSON.parse(readFileSync(join(import.meta.dir, "..", "..", "..", ".harness", "evidence", "M51zzc", "records", "01-ts-farewell.json"), "utf8"));
const calls: any[] = record.model_calls;

/** FR131: these tests are about the stuck record, so the job is recorded as already sent back once for untestable checks; its first exhaustion of the 4 step-definition attempts makes it stuck. */
function alreadySentBackOnce(id: string): void {
  const file = join(base, "jobs", `${id}.json`);
  const stored = JSON.parse(readFileSync(file, "utf-8"));
  stored.proposals[0].untestable_sent_back = { at: new Date().toISOString(), reasons: [] };
  writeFileSync(file, JSON.stringify(stored));
}

async function replay(project: string, stepReplies: string[]): Promise<{ job: any; from: number }> {
  writeFileSync(configFile, JSON.stringify({ projects_root: join(base, `root-${project}`), projects: [] }));
  await createProject(configFile, { name: project, language: "typescript" });
  replies.length = 0;
  // Recorded order: 0 questions, 1-5 proposals and scenario reviews, 6-8 step definitions.
  replies.push(...calls.slice(0, 6).map((c) => c.reply as string), ...stepReplies);
  const created = (await (await post("/v1/jobs", { project, request: record.request })).json()) as any;
  await waitWaiting(created.id, "answers", 0);
  const answered = await post(`/v1/jobs/${created.id}/answers`, { answers: record.answers.map((a: any) => ({ question: a.question, option: a.option })) });
  expect(answered.status).toBe(200);
  await waitWaiting(created.id, "approval", 1);
  const from = requests.length;
  alreadySentBackOnce(created.id);
  expect((await post(`/v1/jobs/${created.id}/approve`)).status).toBe(200);
  const job = await waitUntil(created.id, (j) => j.state === "stuck", "stuck").catch((e) => {
    throw e;
  });
  return { job, from };
}

describe("M51zzd: job 01's M51zzc model exchange replayed through the server", () => {
  it("setup: the recorded step definitions are the ones with the extra parameter", () => {
    expect(calls[8].step).toBe("step_definitions");
    expect(JSON.parse(calls[8].reply).files[0].content).toContain('Then("farewell returns Goodbye, Ken!", (expected: string)');
  });

  it("M51zzd-AC1: the Then definitions with an extra parameter are refused before the red gate, named, and the reason goes back", async () => {
    const { job, from } = await replay("param-replay-one", [calls[8].reply as string]);
    const checks = job.events.filter((e: any) => e.kind === "step_parameter_check");
    expect(checks.length).toBeGreaterThanOrEqual(1);
    expect(checks[0].detail).toStartWith("attempt 1: failed");
    for (const text of ["farewell returns Goodbye, Ken!", "farewell returns Goodbye, Alice!", "farewell returns Goodbye, O'Brien!"]) expect(checks[0].detail).toContain(text);
    expect(checks[0].detail).toContain("declares 1 parameter but its Cucumber expression supplies 0");
    expect(job.events.filter((e: any) => e.kind === "red_gate" && (e.detail as string).startsWith("attempt 1")).length).toBe(0);
    // the reason went back to the model as the next attempt's request, and attempt 1 used one of the 4 attempts
    const stepRequests = requests.slice(from).filter((r) => r.format?.properties?.files);
    expect(stepRequests.length).toBe(4);
    const second = stepRequests[1].messages.at(-1).content as string;
    expect(second).toContain("declares 1 parameter but its Cucumber expression supplies 0");
    expect(second).toContain("farewell returns Goodbye, Ken!");
    expect(job.stuck.steps_tried[0]).toContain("attempt 1: step parameter check failed");
  }, 600000);

  it("M51zzd-AC3: refused on all 4 attempts the job is stuck, naming the step parameter check", async () => {
    const reply = calls[8].reply as string;
    const { job, from } = await replay("param-replay-two", [reply, reply, reply, reply]);
    expect(requests.slice(from).filter((r) => r.format?.properties?.files).length).toBe(4);
    expect(job.events.filter((e: any) => e.kind === "step_parameter_check").length).toBe(4);
    expect(job.events.filter((e: any) => e.kind === "red_gate").length).toBe(0);
    expect(job.stuck.failing_check).toBe("red_gate");
    expect(job.stuck.reason).toBe("The step definitions failed their checks 4 times; the last failure was the step parameter check.");
    expect(job.stuck.steps_tried.length).toBe(4);
    expect(job.frozen_checks).toBeNull();
  }, 600000);
});
