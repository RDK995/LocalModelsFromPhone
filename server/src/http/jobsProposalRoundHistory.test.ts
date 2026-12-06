import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

// M51zzp (AC3): a proposal retry carries every earlier check reason of the round and flags a return to any rejected reply.
// Each test drives a job through the server API with a scripted fake Ollama.
const base = mkdtempSync(join(tmpdir(), "jobs-prop-round-history-"));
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
  const deadline = Date.now() + 10000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (job.state === state) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}, wanted ${state}`);
    await Bun.sleep(5);
  }
}

const noQuestions = JSON.stringify({ questions: [] });
const proposal = (given: unknown[], when: unknown[], then: unknown[]) =>
  JSON.stringify({ feature: "Greeting", scenarios: [{ name: "Greet", given, when, then }] });
const proposalRequests = () => requests.filter((r) => r.format?.properties?.scenarios);
const lastUser = (r: any) => [...r.messages].reverse().find((m: any) => m.role === "user").content as string;
// reply X is rejected by the library check; the not-JSON reply is rejected for a different, stable reason
const x = proposal([{ new_step: "a name is set" }], [{ new_step: "I wave" }], [{ new_step: 'the greeting is "Hello, friend!"' }]);
const z = proposal([{ new_step: "a name is set" }], [{ new_step: "I wave" }], [{ new_step: 'the farewell is "Bye, friend!" ("x")' }]);
const notJson = "this is not json";
const NOT_JSON = "The reply was not JSON.";
const rejectedDetail = (job: any, attempt: number) => job.events.find((e: any) => e.kind === "proposal_rejected" && e.detail.startsWith(`attempt ${attempt}:`)).detail as string;

describe("M51zzp proposal round history", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M51zzp-AC3 (a, c): attempt 3 carries the reasons of attempts 1 and 2, in order, with the precedence sentence; still 3 attempts then stuck", async () => {
    replies.length = 0;
    requests.length = 0;
    replies.push(noQuestions, x, notJson, z);
    const created = (await (await post("/v1/jobs", { project: "demo", request: "greet people" })).json()) as any;
    const stuck = await waitFor(created.id, "stuck");
    expect(stuck.stuck.reason).toBe("The model gave no usable scenario proposal in 3 attempts.");
    expect(stuck.model_calls.filter((c: any) => c.step === "proposal")).toHaveLength(3);
    const reqs = proposalRequests();
    expect(reqs).toHaveLength(3);
    const reasonA = rejectedDetail(stuck, 1).replace(/^attempt 1: /, "");
    // the first retry is as before: no earlier-reasons block
    expect(lastUser(reqs[1])).not.toContain("Earlier answers in this round");
    expect(lastUser(reqs[1])).toContain(reasonA);
    const third = lastUser(reqs[2]);
    const a = third.indexOf(reasonA);
    const b = third.indexOf(NOT_JSON);
    expect(a).toBeGreaterThan(-1);
    expect(b).toBeGreaterThan(a);
    const precedence = third.indexOf("takes precedence over the earlier ones");
    expect(precedence).toBeGreaterThan(a);
    // the latest reason (attempt 2's) comes after the earlier ones and the precedence sentence
    expect(precedence).toBeLessThan(b);
    expect(third.indexOf("attempt 1:")).toBeGreaterThan(-1);
  });

  it("M51zzp-AC3 (b, c): a reply equal to attempt 1's after a different attempt 2 is recorded as a repeat naming the step; still 3 attempts then stuck", async () => {
    replies.length = 0;
    requests.length = 0;
    replies.push(noQuestions, x, notJson, x);
    const created = (await (await post("/v1/jobs", { project: "demo", request: "greet people" })).json()) as any;
    const stuck = await waitFor(created.id, "stuck");
    expect(stuck.stuck.reason).toBe("The model gave no usable scenario proposal in 3 attempts.");
    expect(proposalRequests()).toHaveLength(3);
    expect(rejectedDetail(stuck, 2)).not.toContain("the same as");
    const third = rejectedDetail(stuck, 3);
    expect(third).toContain("Your answer is the same as the one rejected at attempt 1.");
    expect(third).toContain('Change the step "the greeting is "Hello, friend!"".');
  });
});
