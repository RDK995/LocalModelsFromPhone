import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M51zzq-AC5 (AC77), updated for M51zzu-AC3 (FR88): replay M51zzi try 7's job 02 (TypeScript, greet with a title) through the server API.
 * Since M51zzt (FR88) the recorded try 7 job 02 step definitions are caught at attempt 1 as trap (4) (module-level "let title" changed by a
 * step and never reset per scenario) — the leak that made the locked check fail in try 7. So this replay no longer reaches the
 * locked-check send-back: the trap reply goes back to the model with a plain-words reason and uses an attempt, and the job never
 * reaches the scenarios check the send-back waits for. The send-back path itself stays covered by jobsLockedCheckSendBack.test.ts
 * and jobsLockedCheckResume.test.ts. Recorded replies model_calls[0..4] (questions, proposals, review, the first step definitions)
 * are served in recorded order; after that the fake model replies "{}".
 */
const base = mkdtempSync(join(tmpdir(), "jobs-locked-check-replay02-"));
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
const stepRequests = () => requests.filter((r) => r.format?.properties?.files);

describe("M51zzq-AC5 / M51zzu-AC3 (FR88): job 02's M51zzi try 7 model exchange replayed through the server, trap (4) caught at attempt 1", () => {
  const project = "locked-check-replay-ts";
  it("setup: a ready TypeScript project for the replay", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root-replay"), projects: [] }));
    await createProject(configFile, { name: project, language: "typescript" });
  }, 480000);

  it("M51zzq-AC5 / M51zzu-AC3 (FR88): the recorded leaking step definitions are caught as trap (4) at attempt 1, not sent back and not split", async () => {
    const recordPath = join(import.meta.dir, "..", "..", "..", ".harness", "evidence", "M51zzi", "try7", "records", "02-ts-greet-title.json");
    const record = JSON.parse(readFileSync(recordPath, "utf8"));
    const calls: any[] = record.model_calls;
    // Recorded order: 0 questions, 1-3 proposals and review, 4/5 step definitions and review, 6-7 plans, 8-43 workers, 44 the split.
    expect(calls[44].step).toBe("split");
    expect(calls.slice(4, 6).map((c) => c.step)).toEqual(["step_definitions", "step_definition_review"]);

    replies.length = 0;
    replies.push(...calls.slice(0, 5).map((c) => c.reply as string)); // questions, proposals, review, the first step definitions
    const created = (await (await post("/v1/jobs", { project, request: record.request })).json()) as any;
    await waitWaiting(created.id, "answers", 0);
    const answered = await post(`/v1/jobs/${created.id}/answers`, { answers: record.answers.map((a: any) => ({ question: a.question, option: a.option })) });
    expect(answered.status).toBe(200);
    await waitWaiting(created.id, "approval", 1);
    expect((await post(`/v1/jobs/${created.id}/approve`)).status).toBe(200);

    // Wait for the second step-definition request (the one after the trap reply goes back), or for the job to leave "running".
    await waitUntil(created.id, (j) => stepRequests().length >= 2 || j.state !== "running", "a second step-definition request or the job to leave running");
    await post(`/v1/jobs/${created.id}/stop`);
    const job = await waitUntil(created.id, (j) => j.state !== "running", "the stopped job to settle");

    const kinds: string[] = job.events.map((e: any) => e.kind);
    const checks = job.events.filter((e: any) => e.kind === "step_trap_check").map((e: any) => e.detail as string);
    expect(checks.length).toBe(1);
    expect(checks[0]).toMatch(/features\/steps\/[^\s"']+\.steps\.ts/);
    expect(checks[0]).toContain("trap (4)");
    expect(kinds).not.toContain("step_definitions_sent_back");
    expect(kinds).not.toContain("task_split");
    expect(kinds).not.toContain("task_split_skipped");
    expect(job.model_calls.some((c: any) => c.step === "split")).toBe(false);

    // The step-definition request after the trap check carries the trap reason in its user text.
    const sr = stepRequests();
    expect(sr.length).toBeGreaterThanOrEqual(2);
    expect(userText(sr[1])).toContain("trap (4)");
  }, 900000);
});
