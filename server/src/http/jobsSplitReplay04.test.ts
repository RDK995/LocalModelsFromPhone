import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { NEW_TEST_SAME_TASK_RULE } from "../jobs/taskPlan";

/**
 * M51zzn-AC3: replay M51zzi try 4's job 04-py-farewell recorded model exchange through the server API, up to and including
 * the FR71 split request. Live, tests/test_farewell.py existed only as an earlier attempt's untracked leftover, so the plan
 * check accepted the split into [farewell.py] + [test_farewell.py]. Now a test file counts as existing only when tracked at
 * HEAD, so that recorded split is refused and the planner is asked again. Every recorded reply is served in recorded order
 * (reviews on, as in the record); whatever follows the refused split is the fake's default "{}".
 */
const base = mkdtempSync(join(tmpdir(), "jobs-split-replay04-"));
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
  const deadline = Date.now() + 480000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (done(job)) return job;
    // The record's owner refused each package request (and chose option 0 of a task question); do the same.
    if (job.state === "waiting_for_you" && job.waiting_for === "package") await post(`/v1/jobs/${id}/package/refuse`);
    if (job.state === "waiting_for_you" && job.waiting_for === "task_question") await post(`/v1/jobs/${id}/task-question`, { choice: 0 });
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state} (${JSON.stringify(job.events.map((e: any) => e.kind))}), wanted ${what}`);
    await Bun.sleep(50);
  }
}
const SPLIT_START = "A task of a coding job keeps failing. Split it";
const isSplitRequest = (r: any) => String(r.messages?.[0]?.content ?? "").startsWith(SPLIT_START);

describe("M51zzn-AC3: job 04's M51zzi try 4 model exchange replayed through the server", () => {
  const project = "split-replay-python";
  it("setup: a ready Python project for the replay", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root-replay"), projects: [] }));
    await createProject(configFile, { name: project, language: "python" });
  }, 480000);

  it("M51zzn-AC3: the recorded split (test file only untracked) is refused by the plan check and the planner is asked again", async () => {
    const recordPath = join(import.meta.dir, "..", "..", "..", ".harness", "evidence", "M51zzi", "try4", "records", "04-py-farewell.json");
    const record = JSON.parse(readFileSync(recordPath, "utf8"));
    const calls: any[] = record.model_calls;
    const splitIndex = calls.findIndex((c) => c.step === "split");
    expect(splitIndex).toBeGreaterThan(0);
    expect(calls[0].step).toBe("questions");
    expect(isSplitRequest(calls[splitIndex].request)).toBe(true);
    const recordedInto = JSON.stringify(record.task_splits[0].into);
    expect(calls[splitIndex].reply).toContain("tests/test_farewell.py");

    replies.length = 0;
    replies.push(...calls.slice(0, splitIndex + 1).map((c) => c.reply as string)); // everything up to and including the recorded split
    const created = (await (await post("/v1/jobs", { project, request: record.request })).json()) as any;
    await waitUntil(created.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "answers", "answers");
    const answered = await post(`/v1/jobs/${created.id}/answers`, { answers: record.answers.map((a: any) => ({ question: a.question, option: a.option })) });
    expect(answered.status).toBe(200);
    await waitUntil(created.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval" && j.proposals.length === 1, "approval");
    expect((await post(`/v1/jobs/${created.id}/approve`)).status).toBe(200);

    // Wait until the planner has been asked a second time, after the refused split.
    await waitUntil(created.id, () => requests.filter(isSplitRequest).length >= 2, "a second split request");
    // Read the job only now: waitUntil's snapshot is fetched before its check, so it can predate the first split call's entry.
    // The server saves that entry before it sends the second split request, so a read after that request always holds it.
    const job = (await (await get(`/v1/jobs/${created.id}`)).json()) as any;
    const splitRequests = requests.filter(isSplitRequest);

    // The first split request carried the new-test rule; the recorded reply was answered by a second, naming the refusal.
    expect(splitRequests[0].messages[0].content).toContain(NEW_TEST_SAME_TASK_RULE);
    const second = JSON.stringify(splitRequests[1].messages);
    expect(second).toContain("Your previous split was rejected");
    expect(second).toContain("tests/test_farewell.py");

    // The record shows that split model call as invalid, and no split was recorded from it.
    const splitCalls = job.model_calls.filter((c: any) => c.step === "split");
    expect(splitCalls[0].outcome).toBe("invalid");
    expect(splitCalls[0].reply).toBe(calls[splitIndex].reply);
    expect((job.task_splits ?? []).some((s: any) => JSON.stringify(s.into) === recordedInto)).toBe(false);
  }, 900000);
});
