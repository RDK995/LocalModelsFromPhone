import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

// M51zzp replay: the live job 06 proposal exchanges of M51zzi try 6 and try 3, served through the scripted fake Ollama,
// show the new rejection behaviour in the requests the server sends next (no live Mac).
const base = mkdtempSync(join(tmpdir(), "jobs-prop-replay-m51zzp-"));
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

async function waitFor(id: string, state: string): Promise<any> {
  const deadline = Date.now() + 15000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (job.state === state) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}, wanted ${state}`);
    await Bun.sleep(5);
  }
}

const loadRecord = (dir: string) =>
  JSON.parse(readFileSync(join(import.meta.dir, `../../../.harness/evidence/M51zzi/${dir}/records/06-py-greet-default.json`), "utf8"));
const recorded = (record: any, step: string) => record.model_calls.filter((c: any) => c.step === step).map((c: any) => c.reply as string);
const proposalRequests = () => requests.filter((r) => r.format?.properties?.scenarios);
const lastUser = (r: any) => [...r.messages].reverse().find((m: any) => m.role === "user").content as string;
const newSteps = (reply: string): string[] => [...reply.matchAll(/"new_step":\s*"((?:[^"\\]|\\.)*)"/g)].map((m) => JSON.parse(`"${m[1]}"`) as string);
// the Python kit's library phrases the record used
const libraryPatterns = [/^the name ".*"$/, /^I greet them$/, /^the greeting is ".*"$/];
const matchesLibrary = (step: string) => libraryPatterns.some((p) => p.test(step));
const rejectedDetail = (job: any, attempt: number) => job.events.find((e: any) => e.kind === "proposal_rejected" && e.detail.startsWith(`attempt ${attempt}:`)).detail as string;

async function replay(record: any, proposals: string[]): Promise<any> {
  replies.length = 0;
  requests.length = 0;
  replies.push(recorded(record, "questions")[0]);
  const created = (await (await post("/v1/jobs", { project: "m51-py", request: record.request })).json()) as any;
  await waitFor(created.id, "waiting_for_you");
  replies.push(...proposals);
  expect((await post(`/v1/jobs/${created.id}/answers`, { answers: record.answers.map((a: any) => ({ question: a.question, option: a.option })) })).status).toBe(200);
  return waitFor(created.id, "stuck");
}

describe("M51zzp replay: job 06 proposal exchanges", () => {
  it("setup: a ready Python project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "m51-py", language: "python" });
  }, 240000);

  it("M51zzp-AC1 + AC3 (try 6): reword-only after the library match; attempt 3 repeats attempt 1 and carries both earlier reasons; stuck after exactly 3 attempts", async () => {
    const record = loadRecord("try6");
    const proposals = recorded(record, "proposal");
    expect(proposals).toHaveLength(3);
    expect(proposals[2]).toBe(proposals[0]);
    const stuck = await replay(record, proposals);
    expect(stuck.stuck.reason).toBe("The model gave no usable scenario proposal in 3 attempts.");
    expect(stuck.model_calls.filter((c: any) => c.step === "proposal")).toHaveLength(3);
    const reqs = proposalRequests();
    expect(reqs).toHaveLength(3);

    // AC1: the request after attempt 1's rejection is reword-only and names the matched step
    const second = lastUser(reqs[1]);
    expect(second).toContain('greet returns "Hello, friend!"');
    expect(second).not.toContain("use the library step");
    expect(second).toContain('the greeting is "Hello, friend!"');

    // AC3: attempt 3's rejection flags the repeat of attempt 1 and names a step
    const third = rejectedDetail(stuck, 3);
    expect(third).toContain("Your answer is the same as the one rejected at attempt 1.");
    expect(third).toContain('Change the step "the greeting is "Hello, friend!"".');
    expect(rejectedDetail(stuck, 2)).not.toContain("the same as");

    // AC3: the third request carries attempt 1's reason before attempt 2's, with the precedence sentence between them and the latest
    const reasonOne = rejectedDetail(stuck, 1).replace(/^attempt 1: /, "");
    const reasonTwo = rejectedDetail(stuck, 2).replace(/^attempt 2: /, "");
    const body = lastUser(reqs[2]);
    const a = body.indexOf(reasonOne);
    const precedence = body.indexOf("takes precedence over the earlier ones");
    const b = body.indexOf(reasonTwo);
    expect(a).toBeGreaterThan(-1);
    expect(precedence).toBeGreaterThan(a);
    expect(b).toBeGreaterThan(precedence);
    expect(body).toContain("Earlier answers in this round were also rejected for:");
    expect(body).toContain("attempt 1:");
  }, 30000);

  it("M51zzp-AC2 (try 3): the first library-match rejection names every new step of attempt 1 that matches a library step", async () => {
    const record = loadRecord("try3");
    const proposals = recorded(record, "proposal");
    const attemptOne = proposals[0];
    const expected = newSteps(attemptOne).filter(matchesLibrary);
    expect(expected.length).toBeGreaterThanOrEqual(2);
    expect(expected).toContain('the greeting is "Hello, friend!"');
    expect(expected).toContain('the name "Ken"');
    const stuck = await replay(record, [attemptOne]);
    expect(stuck.stuck.reason).toBe("The model gave no usable scenario proposal in 3 attempts.");
    const second = lastUser(proposalRequests()[1]);
    for (const step of expected) expect(second).toContain(step);
  }, 30000);
});
