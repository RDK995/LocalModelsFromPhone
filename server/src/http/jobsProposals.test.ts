import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

const dirs: string[] = [];
afterAll(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
const base = mkdtempSync(join(tmpdir(), "jobs-prop-"));
dirs.push(base);

const replies: string[] = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: any) => {
    requests.push(JSON.parse(JSON.stringify(request)));
    const content = replies.shift() ?? "{}";
    return (async function* () {
      yield { message: { role: "assistant", content }, done: true };
    })();
  },
} as unknown as OllamaStateClient;

const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
setValidToken("t");
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir: join(base, "worktrees") } });
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) =>
  fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });
const onDisk = (id: string) => JSON.parse(readFileSync(join(jobsDir, `${id}.json`), "utf-8"));

async function waitFor(id: string, state: string): Promise<any> {
  const deadline = Date.now() + 5000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (job.state === state) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}, wanted ${state}`);
    await Bun.sleep(5);
  }
}

const noQuestions = JSON.stringify({ questions: [] });
const askQ = JSON.stringify({
  questions: [{ text: "Which greeting?", options: [{ label: "Hello", suggested: true }, { label: "Hi", suggested: false }] }],
});
const good = (feature = "Greeting", extra: unknown[] = [{ new_step: "a log line is written" }]) =>
  JSON.stringify({
    feature,
    scenarios: [
      {
        name: "Greet Ann",
        given: [{ phrase: "the name {string}", args: ["Ann"] }],
        when: [{ phrase: "I greet them", args: [] }],
        then: [{ phrase: "the greeting is {string}", args: ["Hello, Ann!"] }, ...extra],
      },
    ],
  });
const withNew = good("Greeting", [{ new_step: "a log line is written" }]);
/** M51f: every step is already in the library, so the plan adds nothing new to check. */
const allLibrary = good("Greeting", []);
/** Run 3 job 01's saved reply, verbatim (.harness/research/M51-run3/T18-scenario-proposal.md): a Then step "I greet them" given one value. */
const run3Job01 = JSON.stringify({
  feature: "Farewell Function",
  scenarios: [
    { name: "returns greeting with provided name",
      given: [{ phrase: "the name {string}", args: ["Alice"] }],
      when: [{ phrase: "I greet them", args: [] }],
      then: [{ phrase: "I greet them", args: ["Goodbye, Alice!"] }] },
    { name: "handles names with spaces",
      given: [{ phrase: "the name {string}", args: ["John Doe"] }],
      when: [{ phrase: "I greet them", args: [] }],
      then: [{ phrase: "I greet them", args: ["Goodbye, John Doe!"] }] },
    { name: "handles empty name",
      given: [{ phrase: "the name {string}", args: [""] }],
      when: [{ phrase: "I greet them", args: [] }],
      then: [{ phrase: "I greet them", args: ["Goodbye, !"] }] },
  ],
});

/** FR131: the job is recorded as already sent back once for untestable checks, so its first exhaustion of the 4 attempts makes it stuck. */
function alreadySentBackOnce(id: string): void {
  const file = join(jobsDir, `${id}.json`);
  const stored = JSON.parse(readFileSync(file, "utf-8"));
  stored.proposals[0].untestable_sent_back = { at: new Date().toISOString(), reasons: [] };
  writeFileSync(file, JSON.stringify(stored));
}

/** A job that reaches waiting_for_you/approval (no questions asked). */
async function proposed(first = good()): Promise<any> {
  replies.length = 0;
  replies.push(noQuestions, first);
  const res = await post("/v1/jobs", { project: "demo", request: "greet people" });
  expect(res.status).toBe(201);
  const job = (await res.json()) as any;
  const shown = await waitFor(job.id, "waiting_for_you");
  expect(shown.waiting_for).toBe("approval");
  return shown;
}

let parse: (text: string) => unknown;
let folder = "";
const git = (...args: string[]) => {
  const r = Bun.spawnSync(["git", ...args], { cwd: folder });
  return new TextDecoder().decode(r.stdout) + new TextDecoder().decode(r.stderr);
};
const snapshot = () => [git("rev-parse", "HEAD"), git("status", "--porcelain"), git("branch", "--list"), git("worktree", "list")];

describe("job scenario proposals", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    const created = await createProject(configFile, { name: "demo", language: "typescript" });
    folder = created.folder;
    const nm = join(folder, "node_modules", "@cucumber");
    const gherkin = await import(join(nm, "gherkin"));
    const messages = await import(join(nm, "messages"));
    parse = (text) => new gherkin.Parser(new gherkin.AstBuilder(messages.IdGenerator.uuid()), new gherkin.GherkinClassicTokenMatcher()).parse(text);
  }, 240000);

  it("requires a bearer token", async () => {
    for (const p of ["approve", "reject"]) {
      expect((await fetch(url(`/v1/jobs/x/${p}`), { method: "POST" })).status).toBe(401);
    }
  });

  it("AC2: sends the library as an enum, records feature and plain text, marks new steps", async () => {
    requests.length = 0;
    const job = await proposed(withNew);
    const req = requests[1];
    expect(req.think).toBe(false);
    expect(req.options.num_ctx).toBe(32768);
    const schema = JSON.stringify(req.format);
    expect(JSON.stringify(req.format)).toContain('"enum":["the name {string}","I greet them","the greeting is {string}"]');
    expect(schema.length).toBeGreaterThan(0);
    const p = job.proposals[0];
    expect(p.n).toBe(1);
    expect(p.decision).toBeNull();
    expect(() => parse(p.feature)).not.toThrow();
    expect(p.feature).toContain("Given the name \"Ann\"");
    expect(p.plain_text.text.length).toBeGreaterThan(0);
    const flags = p.plain_text.steps.map((s: any) => s.new);
    expect(flags).toEqual([false, false, false, true]);
    expect(onDisk(job.id).proposals[0].feature).toBe(p.feature);
  });

  it("AC2: malformed proposals are logged invalid, not shown, and the next valid one is", async () => {
    const tooMany = JSON.stringify({
      feature: "F",
      scenarios: [1, 2, 3, 4].map((i) => ({
        name: `s${i}`,
        given: [{ new_step: "a" }],
        when: [{ new_step: "b" }],
        then: [{ new_step: "c" }],
      })),
    });
    const badPhrase = JSON.stringify({
      feature: "F",
      scenarios: [{ name: "s", given: [{ phrase: "not in library", args: [] }], when: [{ new_step: "b" }], then: [{ new_step: "c" }] }],
    });
    for (const bad of [tooMany, badPhrase]) {
      replies.length = 0;
      replies.push(noQuestions, bad, good());
      const res = await post("/v1/jobs", { project: "demo", request: "x" });
      const job = (await res.json()) as any;
      const shown = await waitFor(job.id, "waiting_for_you");
      expect(shown.proposals).toHaveLength(1);
      expect(shown.model_calls.map((c: any) => `${c.step}:${c.outcome}`)).toEqual(["questions:ok", "proposal:invalid", "proposal:ok"]);
    }
  });

  it("M51f-AC1: a plan whose every step is already in the library is rejected before the owner sees it; 3 of them make the job stuck", async () => {
    requests.length = 0;
    replies.length = 0;
    replies.push(noQuestions, allLibrary, allLibrary, allLibrary);
    const res = await post("/v1/jobs", { project: "demo", request: "x" });
    const stuck = await waitFor(((await res.json()) as any).id, "stuck");
    expect(stuck.proposals).toEqual([]);
    expect(stuck.model_calls.map((c: any) => `${c.step}:${c.outcome}`)).toEqual(["questions:ok", "proposal:invalid", "proposal:invalid", "proposal:invalid"]);
    expect(stuck.model_calls[1].detail).toContain("adds no new step to check");
    expect(stuck.stuck.reason).toBe("The model gave no usable scenario proposal in 3 attempts.");
    expect(stuck.stuck.failing_check).toBe("scenario_proposal");
    expect(stuck.stuck.output).toBe(allLibrary);
    expect(stuck.stuck.steps_tried).toHaveLength(3);
    expect(requests.some((r) => r.format?.properties?.files)).toBe(false);
  });

  it("M51f-AC1: one all-library plan is rejected and the next plan with a new step is shown", async () => {
    replies.length = 0;
    replies.push(noQuestions, allLibrary, withNew);
    const res = await post("/v1/jobs", { project: "demo", request: "x" });
    const shown = await waitFor(((await res.json()) as any).id, "waiting_for_you");
    expect(shown.proposals).toHaveLength(1);
    expect(shown.model_calls.map((c: any) => `${c.step}:${c.outcome}`)).toEqual(["questions:ok", "proposal:invalid", "proposal:ok"]);
  });

  it("M51f-AC2: a rejected proposal gets a specific reason, kept in the events, and the next request carries the earlier reply and the reason", async () => {
    requests.length = 0;
    replies.length = 0;
    replies.push(noQuestions, run3Job01, withNew);
    const res = await post("/v1/jobs", { project: "demo", request: "x" });
    const shown = await waitFor(((await res.json()) as any).id, "waiting_for_you");
    const rejected = shown.events.find((e: any) => e.kind === "proposal_rejected");
    expect(rejected.detail).toContain('Scenario "returns greeting with provided name"');
    expect(rejected.detail).toContain('Then step "I greet them"');
    expect(rejected.detail).toContain("takes no values");
    expect(shown.model_calls[1].detail).toContain("takes no values");
    const proposalRequests = requests.filter((r) => r.format?.properties?.scenarios);
    expect(proposalRequests).toHaveLength(2);
    expect(proposalRequests[0].messages).toHaveLength(2);
    const msgs = proposalRequests[1].messages;
    expect(msgs).toHaveLength(4);
    expect(msgs[2]).toEqual({ role: "assistant", content: run3Job01 });
    expect(msgs[3].role).toBe("user");
    expect(msgs[3].content).toContain("takes no values");
    expect(msgs[3].content).toContain('Scenario "returns greeting with provided name"');
  });

  it("goes stuck after 3 invalid proposals", async () => {
    replies.length = 0;
    replies.push(noQuestions, "x", "y", "{}");
    const res = await post("/v1/jobs", { project: "demo", request: "x" });
    const stuck = await waitFor(((await res.json()) as any).id, "stuck");
    expect(stuck.proposals).toEqual([]);
  });

  it("M51d-AC2: the give-up after 3 unusable proposals fills in stuck (reason, check, last reply, one line per attempt)", async () => {
    replies.length = 0;
    replies.push(noQuestions, "x", JSON.stringify({ feature: "F" }), "{}");
    const res = await post("/v1/jobs", { project: "demo", request: "x" });
    const stuck = await waitFor(((await res.json()) as any).id, "stuck");
    expect(stuck.stuck.reason).toBe("The model gave no usable scenario proposal in 3 attempts.");
    expect(stuck.stuck.failing_check).toBe("scenario_proposal");
    expect(stuck.stuck.output).toBe("{}");
    expect(stuck.stuck.steps_tried).toHaveLength(3);
    expect(stuck.stuck.steps_tried[0].startsWith("attempt 1: ")).toBe(true);
    expect(stuck.stuck.steps_tried[1].startsWith("attempt 2: ")).toBe(true);
    expect(stuck.stuck.steps_tried[2].startsWith("attempt 3: ")).toBe(true);
  });

  it("AC3: rejection carries the note into the next request; the 3rd rejection is not_agreed", async () => {
    const job = await proposed();
    expect((await post(`/v1/jobs/${job.id}/reject`, { note: "  " })).status).toBe(400);
    expect((await post(`/v1/jobs/${job.id}/reject`, {})).status).toBe(400);
    expect(onDisk(job.id).state).toBe("waiting_for_you");
    for (const n of [1, 2, 3]) {
      const note = `please change thing number ${n}`;
      requests.length = 0;
      replies.length = 0;
      replies.push(good(`Greeting ${n + 1}`));
      const res = await post(`/v1/jobs/${job.id}/reject`, { note });
      expect(res.status).toBe(200);
      if (n < 3) {
        expect(((await res.json()) as any).state).toBe("clarifying");
        await waitFor(job.id, "waiting_for_you");
        const prompt = requests[0].messages.map((m: any) => m.content).join("\n");
        expect(prompt).toContain(note);
      } else {
        const done = (await res.json()) as any;
        expect(done.state).toBe("not_agreed");
        expect(requests).toHaveLength(0);
      }
    }
    const final = onDisk(job.id);
    expect(final.state).toBe("not_agreed");
    expect(final.proposals.map((p: any) => p.decision.kind)).toEqual(["rejected", "rejected", "rejected"]);
    expect(final.events.filter((e: any) => e.kind === "rejected")).toHaveLength(3);
    expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(409);
    expect((await post(`/v1/jobs/${job.id}/reject`, { note: "more" })).status).toBe(409);
  });

  it("AC3: approving moves the job to checking with the approved scenarios, and a second decision is 409", async () => {
    const job = await proposed();
    alreadySentBackOnce(job.id);
    const res = await post(`/v1/jobs/${job.id}/approve`);
    expect(res.status).toBe(200);
    const done = (await res.json()) as any;
    expect(done.state).toBe("running");
    expect(done.waiting_for).toBeNull();
    const p = done.proposals[0];
    expect(p.decision.kind).toBe("approved");
    expect(typeof p.decision.at).toBe("string");
    for (const rec of [done, onDisk(job.id)]) {
      expect(rec.approved_scenarios).toEqual({ proposal: p.proposal, feature: p.feature, plain_text: p.plain_text });
    }
    expect(onDisk(job.id).events.at(-1).kind).toBe("approved");
    expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(409);
    expect((await post(`/v1/jobs/${job.id}/reject`, { note: "x" })).status).toBe(409);
    expect((await post("/v1/jobs/nope/approve")).status).toBe(404);
    // let the background worktree step finish so later snapshots of the project folder are stable
    for (const deadline = Date.now() + 120000; !onDisk(job.id).worktree && Date.now() < deadline; ) await Bun.sleep(20);
    expect(onDisk(job.id).worktree).not.toBeNull();
  });

  it("409s approve/reject while still waiting for answers", async () => {
    replies.length = 0;
    replies.push(askQ);
    const res = await post("/v1/jobs", { project: "demo", request: "x" });
    const job = await waitFor(((await res.json()) as any).id, "waiting_for_you");
    expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(409);
    expect((await post(`/v1/jobs/${job.id}/reject`, { note: "x" })).status).toBe(409);
  });

  it("AC4: the project folder is untouched from asking through approval", async () => {
    const before = snapshot();
    replies.length = 0;
    replies.push(askQ);
    const res = await post("/v1/jobs", { project: "demo", request: "greet people" });
    const id = ((await res.json()) as any).id;
    await waitFor(id, "waiting_for_you");
    replies.push(good());
    expect((await post(`/v1/jobs/${id}/answers`, { answers: [{ question: 0, option: 1 }] })).status).toBe(200);
    await waitFor(id, "waiting_for_you");
    replies.push(good("Greeting again"));
    expect((await post(`/v1/jobs/${id}/reject`, { note: "rename it" })).status).toBe(200);
    await waitFor(id, "waiting_for_you");
    const prompt = requests[requests.length - 1].messages.map((m: any) => m.content).join("\n");
    expect(prompt).toContain("rename it");
    expect(prompt).toContain("Hi");
    const after = snapshot();
    expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    expect(onDisk(id).state).toBe("running");
    expect(after).toEqual(before);
  });

  it("M51b-AC1: the scenario proposal asks for concrete example values, not parameter names", async () => {
    requests.length = 0;
    await proposed();
    const proposalRequest = requests.find((r) => r.format?.properties?.scenarios);
    const system = proposalRequest.messages.find((m: any) => m.role === "system").content;
    expect(system).toMatch(/concrete example values/i);
    expect(system).toMatch(/owner's request/i);
    expect(system).toMatch(/answers/i);
    expect(system).toMatch(/not .*parameter names/i);
  });
});
