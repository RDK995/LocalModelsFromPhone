import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M51zzq-AC5 (AC77): replay M51zzi try 7's job 05 (Python, greet with a loud keyword) through the server API. The approved checks went
 * through one mislabel send-back to the proposer first (so this is the job's 2nd send-back, within the cap of 2). The recorded step
 * definitions then set `context.greet_func` in one Given only, so "new_default_greeting" and "new_named_greeting" fail the scenarios
 * check on the real checks of a real Python project on attempt 1 and on the fresh retry (attempt 3); attempt 2 (the retry) ran out of
 * turns before any check, so it is skipped over. The step definitions are then sent back
 * instead of the task being split. Every recorded reply before the split call is served in recorded order; after the send-back the
 * fake model replies "{}" and the job is stopped.
 */
const base = mkdtempSync(join(tmpdir(), "jobs-locked-check-replay05-"));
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

describe("M51zzq-AC5: job 05's M51zzi try 7 model exchange replayed through the server", () => {
  const project = "locked-check-replay-py";
  it("setup: a ready Python project for the replay", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root-replay"), projects: [] }));
    await createProject(configFile, { name: project, language: "python" });
  }, 480000);

  it("M51zzq-AC5: the step definitions are sent back at task 1's fresh-retry failure, not split", async () => {
    const recordPath = join(import.meta.dir, "..", "..", "..", ".harness", "evidence", "M51zzi", "try7", "records", "05-py-greet-shout.json");
    const record = JSON.parse(readFileSync(recordPath, "utf8"));
    const calls: any[] = record.model_calls;
    // Recorded order: 0 questions, 1-11 proposals and reviews, 12-15 step definitions and reviews, 16-24 the proposer's second round
    // (after the mislabel send-back), 25/26 step definitions and review, 27 plan, 28-63 workers, 64 the split.
    expect(calls[64].step).toBe("split");
    expect(calls.slice(25, 28).map((c) => c.step)).toEqual(["step_definitions", "step_definition_review", "plan"]);

    replies.length = 0;
    replies.push(...calls.slice(0, 64).map((c) => c.reply as string)); // everything before the split call
    const created = (await (await post("/v1/jobs", { project, request: record.request })).json()) as any;
    await waitWaiting(created.id, "answers", 0);
    const answered = await post(`/v1/jobs/${created.id}/answers`, { answers: record.answers.map((a: any) => ({ question: a.question, option: a.option })) });
    expect(answered.status).toBe(200);
    await waitWaiting(created.id, "approval", 1);
    expect((await post(`/v1/jobs/${created.id}/approve`)).status).toBe(200);
    await waitWaiting(created.id, "approval", 2); // the mislabel send-back came first: the proposer's second proposal
    expect((await post(`/v1/jobs/${created.id}/approve`)).status).toBe(200);

    // Wait for the send-back and the step-definition request that follows it (after that the fake model replies "{}").
    const sentBackJob = await waitUntil(
      created.id,
      (j) => j.events.some((e: any) => e.kind === "step_definitions_sent_back") && requests.some((r) => userText(r).includes("REWRITE OF LOCKED STEP DEFINITIONS")),
      "step_definitions_sent_back and the rewrite request"
    );
    await post(`/v1/jobs/${created.id}/stop`);
    const job = await waitUntil(created.id, (j) => j.state !== "running", "the stopped job to settle");

    const kinds: string[] = job.events.map((e: any) => e.kind);
    expect(sentBackJob.events.filter((e: any) => e.kind === "step_definitions_sent_back").length).toBe(1);
    expect(kinds).not.toContain("task_split");
    expect(kinds).not.toContain("task_split_skipped");
    expect(job.model_calls.some((c: any) => c.step === "split")).toBe(false);
    // Attempts 1-3 happened (retry, fresh retry); attempts 1 and 3 failed the scenarios check, attempt 2 reached no check; then the send-back.
    expect(kinds.filter((k) => k === "task_retry").length).toBe(1);
    expect(kinds.filter((k) => k === "task_retry_fresh").length).toBe(1);
    expect(kinds.indexOf("task_retry_fresh")).toBeLessThan(kinds.indexOf("step_definitions_sent_back"));
    expect(kinds.filter((k) => k === "checks_sent_back").length).toBe(1); // the earlier mislabel send-back: this is the 2nd of at most 2
    for (const f of job.events.filter((e: any) => e.kind === "check_failed")) expect(f.detail).toContain("The scenarios check failed");

    const sent = job.locked_check_send_backs;
    expect(sent.length).toBe(1);
    const scenario: string = sent[0].scenario;
    expect(["new_default_greeting", "new_named_greeting"]).toContain(scenario);
    expect(sent[0]).toMatchObject({ task: 0 });
    expect(sent[0].output).toContain(scenario);
    expect(sent[0].replaced_files.length).toBeGreaterThan(0);
    expect(job.events.find((e: any) => e.kind === "step_definitions_sent_back").detail).toContain(`Scenario "${scenario}" kept failing on task 1 (attempts 1 and 3)`);

    // The next step-definition request after the send-back names the scenario, carries the trimmed failure and the replaced file(s).
    const rewrite = requests.filter((r) => r.format?.properties?.files && userText(r).includes("REWRITE OF LOCKED STEP DEFINITIONS"));
    expect(rewrite.length).toBeGreaterThan(0);
    const asked = userText(rewrite[0]);
    expect(asked).toContain(`The scenario that kept failing: "${scenario}"`);
    expect(asked).toContain(sent[0].output);
    for (const path of sent[0].replaced_files) expect(asked).toContain(`--- ${path}`);
    expect(asked).toContain("greet_func"); // the replaced step definitions, where only one Given sets context.greet_func
  }, 900000);
});
