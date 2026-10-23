import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M51zzq-AC5 (AC77): replay M51zzi try 7's job 02 (TypeScript, greet with a title) through the server API. The recorded step
 * definitions leak a module-level title between scenarios, so "keeps working without title" fails the scenarios check on the
 * real checks of a real TypeScript project on attempt 1 and again on attempt 3 (the fresh retry); attempt 2 (the retry) ran out of turns
 * before any check, so it is skipped over. The step
 * definitions are then sent back instead of the task being split. Every recorded reply before the split call is served in
 * recorded order; after the send-back the fake model replies "{}" and the job is stopped.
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

describe("M51zzq-AC5: job 02's M51zzi try 7 model exchange replayed through the server", () => {
  const project = "locked-check-replay-ts";
  it("setup: a ready TypeScript project for the replay", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root-replay"), projects: [] }));
    await createProject(configFile, { name: project, language: "typescript" });
  }, 480000);

  it("M51zzq-AC5: the step definitions are sent back at task 1's fresh-retry failure, not split", async () => {
    const recordPath = join(import.meta.dir, "..", "..", "..", ".harness", "evidence", "M51zzi", "try7", "records", "02-ts-greet-title.json");
    const record = JSON.parse(readFileSync(recordPath, "utf8"));
    const calls: any[] = record.model_calls;
    // Recorded order: 0 questions, 1-3 proposals and review, 4/5 step definitions and review, 6-7 plans, 8-43 workers, 44 the split.
    expect(calls[44].step).toBe("split");
    expect(calls.slice(4, 6).map((c) => c.step)).toEqual(["step_definitions", "step_definition_review"]);

    replies.length = 0;
    replies.push(...calls.slice(0, 44).map((c) => c.reply as string)); // everything before the split call
    const created = (await (await post("/v1/jobs", { project, request: record.request })).json()) as any;
    await waitWaiting(created.id, "answers", 0);
    const answered = await post(`/v1/jobs/${created.id}/answers`, { answers: record.answers.map((a: any) => ({ question: a.question, option: a.option })) });
    expect(answered.status).toBe(200);
    await waitWaiting(created.id, "approval", 1);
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
    const scenario = "keeps working without title";
    const failures = job.events.filter((e: any) => e.kind === "check_failed").map((e: any) => e.detail as string);
    expect(failures.length).toBe(2); // attempt 1 and attempt 3 (attempt 2 ended without a check failure event of its own)
    for (const f of failures) expect(f).toContain("The scenarios check failed");

    const sent = job.locked_check_send_backs;
    expect(sent.length).toBe(1);
    expect(sent[0]).toMatchObject({ task: 0, scenario });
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
    expect(asked).toContain("let title"); // the replaced step definitions, with the leaking module-level title
  }, 900000);
});
