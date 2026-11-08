import { describe, it, expect, afterAll } from "bun:test";
import { createHash } from "crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

// M63zzl (FR158 part 3): a retry after a failed lint or typecheck keeps a file that already passed.
const base = mkdtempSync(join(tmpdir(), "jobs-kept-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const replies: string[] = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: unknown) => {
    requests.push(request);
    const content = replies.shift() ?? "{}";
    return (async function* () {
      yield { message: { role: "assistant", content }, done: true };
    })();
  },
} as unknown as OllamaStateClient;

const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
const worktreesDir = join(base, "worktrees");
setValidToken("t");
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir } });
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) =>
  fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });

async function waitFor(id: string, state: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (job.state === state) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}, wanted ${state}`);
    await Bun.sleep(50);
  }
}

/** A frozen job goes straight on to planning (unscripted replies are "{}", so it ends stuck at the plan): wait for that, so it cannot take the next test's replies. */
async function waitForFrozen(id: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    const frozen = job.events.some((e: any) => e.kind === "checks_frozen");
    if (frozen && job.state === "stuck") return job;
    if (job.state === "stuck") throw new Error(`job stuck before the checks were frozen: ${JSON.stringify(job.events)}`);
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}, wanted frozen checks`);
    await Bun.sleep(50);
  }
}

const library = (when: string) => ({ phrase: when, args: [] as string[] });
const proposal = (given: unknown, then: unknown) =>
  JSON.stringify({ feature: "Greeting", scenarios: [{ name: "A scenario", given: [given], when: [library("I greet them")], then: [then] }] });
const shoutTs = proposal({ phrase: "the name {string}", args: ["Ann"] }, { new_step: 'the greeting shouts "HELLO, ANN!"' });
const shoutPy = proposal({ phrase: 'the name "{name}"', args: ["Alice"] }, { new_step: 'the greeting shouts "HELLO, ALICE!"' });

const reply = (path: string, content: string) => JSON.stringify({ files: [{ path, content }] });

// TypeScript replies: two files, A defines the step the feature uses, B is an extra helper.
const TS_HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const tsThen = `Then("the greeting shouts {string}", (expected: string) => {\n  assert.equal("nothing yet", expected);\n});\n`;
const A = "features/steps/shout.steps.ts";
const B = "features/steps/helper.steps.ts";
const aGood = TS_HEAD + tsThen;
const aBad = `${TS_HEAD}const n: number = "a";\nassert.ok(n);\n${tsThen}`;
const bGood = `${TS_HEAD}Then("something (unrelated)", () => {\n\tassert.ok(true);\n});\n`; // tab-indented: the tidy step leaves it as written
const bBad = `${TS_HEAD}const m: number = "b";\nassert.ok(m);\nThen("something (unrelated)", () => {\n  assert.ok(true);\n});\n`;
const two = (a: string, b: string) => JSON.stringify({ files: [{ path: A, content: a }, { path: B, content: b }] });

/** FR131: these tests are about the stuck record, so the job is recorded as already sent back once for untestable checks; its first exhaustion of the 4 step-definition attempts makes it stuck. */
function alreadySentBackOnce(id: string): void {
  const file = join(base, "jobs", `${id}.json`);
  const stored = JSON.parse(readFileSync(file, "utf-8"));
  stored.proposals[0].untestable_sent_back = { at: new Date().toISOString(), reasons: [] };
  writeFileSync(file, JSON.stringify(stored));
}

/** Create a job on `project`, get its proposal approved, and script the step-definition replies. Returns the job id and the request index where step definitions begin. */
async function approved(project: string, proposalJson: string, stepReplies: string[]): Promise<{ id: string; from: number }> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), proposalJson);
  const job = (await (await post("/v1/jobs", { project, request: "shout at people" })).json()) as any;
  await waitFor(job.id, "waiting_for_you");
  replies.push(...stepReplies);
  const from = requests.length;
  alreadySentBackOnce(job.id);
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return { id: job.id, from };
}
const eventsOf = (job: any, kind: string): string[] => job.events.filter((e: any) => e.kind === kind).map((e: any) => e.detail);
const stepRequests = (from: number) => requests.slice(from).filter((r) => r.format?.properties?.files);

describe("M63zzl (FR158 part 3): a retry after a failed check keeps a file that already passed", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "tsdemo", language: "typescript" });
  }, 480000);

  it("AC3: attempt 2 fixes A but breaks B (clean, not named before): B is put back, the re-run passes, no attempt 3", async () => {
    const { id, from } = await approved("tsdemo", shoutTs, [two(aBad, bGood), two(aGood, bBad)]);
    const job = await waitForFrozen(id);
    const kept = eventsOf(job, "step_file_kept_previous");
    expect(kept.length).toBe(1);
    expect(kept[0]).toContain("attempt 2");
    expect(kept[0]).toContain(B);
    expect(kept[0]).toContain("typecheck");
    expect(readFileSync(join(job.worktree.path, B), "utf-8")).toBe(bGood);
    const checks = eventsOf(job, "step_file_checks");
    expect(checks.length).toBe(2);
    expect(checks[0]).toContain("attempt 1: failed (typecheck)");
    expect(checks[1]).toContain("attempt 2: passed");
    expect(eventsOf(job, "red_gate")).toEqual(["attempt 2: passed"]);
    expect(stepRequests(from).length).toBe(2);
  }, 240000);

  it("AC3: attempt 2 still breaks A (named in the previous errors): A takes the rewrite, nothing is kept, the attempt fails", async () => {
    const { id, from } = await approved("tsdemo", shoutTs, [two(aBad, bGood), two(aBad, bGood), two(aGood, bGood)]);
    const job = await waitForFrozen(id);
    expect(eventsOf(job, "step_file_kept_previous")).toEqual([]);
    const checks = eventsOf(job, "step_file_checks");
    expect(checks[0]).toContain("attempt 1: failed (typecheck)");
    expect(checks[1]).toContain("attempt 2: failed (typecheck)");
    expect(checks[2]).toContain("attempt 3: passed");
    expect(stepRequests(from).length).toBe(3);
  }, 240000);

  it("AC3: a retry that breaks no clean file behaves as today: one step_file_checks event for attempt 2", async () => {
    const { id } = await approved("tsdemo", shoutTs, [two(aBad, bGood), two(aGood, bGood)]);
    const job = await waitForFrozen(id);
    expect(eventsOf(job, "step_file_kept_previous")).toEqual([]);
    const checks = eventsOf(job, "step_file_checks");
    expect(checks.length).toBe(2);
    expect(checks[1]).toContain("attempt 2: passed");
  }, 240000);

  it("AC3: attempt 2 is unusable after attempt 1 failed the typecheck: attempt 3 breaks B and nothing is kept (the streak is broken)", async () => {
    const { id } = await approved("tsdemo", shoutTs, [two(aBad, bGood), "not a step file reply", two(aGood, bBad)]);
    const job = await waitFor(id, "stuck");
    expect(eventsOf(job, "step_file_kept_previous")).toEqual([]);
    const checks = eventsOf(job, "step_file_checks");
    expect(checks.length).toBe(2);
    expect(checks[0]).toContain("attempt 1: failed (typecheck)");
    expect(checks[1]).toContain("attempt 3: failed (typecheck)");
  }, 240000);
});
