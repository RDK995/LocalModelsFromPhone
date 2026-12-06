import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M51zza-AC1 (AC65 b): replay M51zy job 02's recorded model exchange through the server API. The recorded step definitions
 * (attempts 1 and 2) make the scenario "new without title" pass before the work although it is marked new, on the real red gate
 * of a real TypeScript project; on that second red-gate run the job is sent back to the proposer, not after 4 attempts.
 * The reviews are on, as in the recorded run, and every recorded reply is served in recorded order.
 */
const base = mkdtempSync(join(tmpdir(), "jobs-mislabel-replay02-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: string[] = [];
// FR88 trap (4): the recorded TypeScript step definitions keep module-level state with no Before hook. Serve each recorded
// step-definition reply with a Before reset of those variables added (the record file itself is unchanged).
const withStateReset = (call: { step: string; reply: string }): string => {
  if (call.step !== "step_definitions") return call.reply;
  const parsed = JSON.parse(call.reply);
  for (const file of parsed.files ?? []) {
    if (!String(file.path).endsWith(".ts")) continue;
    const lets = [...(file.content as string).matchAll(/^let (\w+)(?:: [^=;]+?)?(?: = ([^;]*))?;$/gm)];
    if (lets.length === 0) continue;
    const lastEnd = lets[lets.length - 1].index! + lets[lets.length - 1][0].length;
    const resets = lets.map((m) => `  ${m[1]} = ${m[2] ?? "undefined"};`).join("\n");
    const withImport = (file.content as string).replace(/import \{ ([^}]*) \} from "@cucumber\/cucumber"/, (_all, names) => `import { Before, ${names} } from "@cucumber/cucumber"`);
    const shift = withImport.length - (file.content as string).length;
    file.content = `${withImport.slice(0, lastEnd + shift)}\n\nBefore(() => {\n${resets}\n});${withImport.slice(lastEnd + shift)}`;
  }
  return JSON.stringify(parsed);
};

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

describe("M51zza-AC1: job 02's M51zy model exchange replayed through the server", () => {
  const project = "mislabel-replay-typescript";
  it("setup: a ready TypeScript project for the replay", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root-replay"), projects: [] }));
    await createProject(configFile, { name: project, language: "typescript" });
  }, 480000);

  it("M51zza-AC1: sent back to the proposer on the second red-gate run, with the scenario named and the red-gate output", async () => {
    const recordPath = join(import.meta.dir, "..", "..", "..", ".harness", "evidence", "M51zy", "records", "02-ts-greet-title.json");
    const record = JSON.parse(readFileSync(recordPath, "utf8"));
    const calls: any[] = record.model_calls;
    // Recorded order: 0 questions, 1-11 proposals and scenario reviews, 12/14 step definitions, 13/15 their reviews.
    expect(calls.slice(12, 16).map((c) => c.step)).toEqual(["step_definitions", "step_definition_review", "step_definitions", "step_definition_review"]);
    const finalProposalReply = calls[10].reply as string; // the proposal that was offered, and approved, in the record
    const passReview = JSON.stringify({ verdict: "pass", reasons: [] });

    replies.length = 0;
    // Everything recorded up to and including the second step-definition attempt and its review; then the proposer's
    // answer to the send-back (the recorded proposal again) and a passing scenario review.
    replies.push(...calls.slice(0, 16).map(withStateReset), finalProposalReply, passReview);
    const created = (await (await post("/v1/jobs", { project, request: record.request })).json()) as any;
    await waitWaiting(created.id, "answers", 0);
    const answered = await post(`/v1/jobs/${created.id}/answers`, { answers: record.answers.map((a: any) => ({ question: a.question, option: a.option })) });
    expect(answered.status).toBe(200);
    await waitWaiting(created.id, "approval", 1);
    requests.length = 0; // the queue now holds the step-definition replies, the send-back proposal and its review
    expect((await post(`/v1/jobs/${created.id}/approve`)).status).toBe(200);
    const offered = await waitWaiting(created.id, "approval", 2);

    // Sent back on the SECOND red-gate run, not after 4 step-definition attempts.
    const gateEvents = offered.events.filter((e: any) => e.kind === "red_gate").map((e: any) => e.detail as string);
    expect(gateEvents.length).toBe(2);
    for (const g of gateEvents) expect(g).toContain('Scenario "new without title" passed. It must fail first.');
    expect(offered.model_calls.filter((c: any) => c.step === "step_definitions").length).toBe(2);
    const sentBack = offered.events.filter((e: any) => e.kind === "checks_sent_back");
    expect(sentBack.length).toBe(1);
    expect(sentBack[0].detail).toContain("new without title");
    expect(sentBack[0].detail).toContain("passed before the work although marked new");
    expect(offered.events.some((e: any) => e.kind === "stuck")).toBe(false);

    // The re-offered proposal carries the note with the red-gate output.
    const note = offered.proposals[1].sent_back;
    expect(note.reasons).toEqual([{ scenario: "new without title", sign: "new_passed", reason: expect.stringContaining("passed before the work although marked new") }]);
    expect(note.reasons[0].reason).toContain("new without title");
    expect(note.output).toContain("new without title");
    expect(note.output).toContain("It must fail first");
    expect(note.output.length).toBeLessThanOrEqual(4000);

    // The next model call was the proposal call, told which scenario and what happened.
    const proposalRequests = requests.filter((r) => r.format?.properties?.scenarios !== undefined);
    expect(proposalRequests.length).toBe(1);
    const asked = JSON.stringify(proposalRequests[0].messages);
    expect(asked).toContain("new without title");
    expect(asked).toContain("passed before the work although marked new");
  }, 600000);
});
