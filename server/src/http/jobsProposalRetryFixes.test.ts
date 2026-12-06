import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

// M51zq: fixes found in the run-9 job 06 replay (AC57). Each test drives a job through the server API with a scripted fake Ollama.
const base = mkdtempSync(join(tmpdir(), "jobs-prop-retry-fixes-"));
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
// scenarioReview is not set: the default (on) is what production runs.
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
const pass = JSON.stringify({ verdict: "pass", reasons: [] });
const proposal = (given: unknown[], when: unknown[], then: unknown[]) =>
  JSON.stringify({ feature: "Greeting", scenarios: [{ name: "Greet", given, when, then }] });
const isReview = (r: any) => r.format?.properties?.verdict !== undefined;

describe("M51zq scenario review: a new step may not reuse library words", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M51zq-AC1: the scenario_review model call tells the reviewer a new step may not use library words and must not be suggested such wording", async () => {
    replies.length = 0;
    requests.length = 0;
    replies.push(
      noQuestions,
      proposal([{ new_step: "a name is set" }], [{ new_step: "I wave" }], [{ new_step: 'the farewell is "Bye, Ann!"' }]),
      pass
    );
    const created = (await (await post("/v1/jobs", { project: "demo", request: "greet people" })).json()) as any;
    const shown = await waitFor(created.id, "waiting_for_you");
    const review = shown.model_calls.find((c: any) => c.step === "scenario_review");
    expect(review).toBeDefined();
    const system = review.request.messages.find((m: any) => m.role === "system").content;
    expect(system).toContain('A step marked "(new)" may not use the words of an existing library step');
    expect(system).toContain("never suggest wording for a new step that matches a library step");
    // the review call sent to the fake is the same one recorded on the job
    expect(requests.filter(isReview)).toHaveLength(1);
    expect(requests.filter(isReview)[0].messages.find((m: any) => m.role === "system").content).toBe(system);
  });
});

describe("M51zq retry request: the check's reason wins over conflicting review advice", () => {
  const proposalRequests = () => requests.filter((r) => r.format?.properties?.scenarios);
  const lastUser = (r: any) => [...r.messages].reverse().find((m: any) => m.role === "user").content as string;
  const failVerdict = JSON.stringify({
    verdict: "fail",
    reasons: [
      { scenario: "Greet", reason: "Use the Then step: the greeting is 'Hello, friend!' instead." },
      { scenario: "Greet", reason: "The Given never says who is greeted." },
    ],
  });
  const first = proposal([{ new_step: "a name is set" }], [{ new_step: "I wave" }], [{ new_step: 'the farewell is "Bye, Ann!"' }]);
  const clash = proposal([{ new_step: "a name is set" }], [{ new_step: "I wave" }], [{ new_step: 'the greeting is "Hello, friend!"' }]);
  const good = proposal([{ new_step: "a name is set" }], [{ new_step: "I wave" }], [{ new_step: 'the farewell is "Bye, friend!"' }]);

  it("M51zq-AC2 and AC3: the conflicting objection is dropped, the other kept, the check's reason is last and takes precedence; a new When gets reword-only advice", async () => {
    replies.length = 0;
    requests.length = 0;
    replies.push(noQuestions, first, failVerdict, clash, good, pass);
    const created = (await (await post("/v1/jobs", { project: "demo", request: "greet people" })).json()) as any;
    const shown = await waitFor(created.id, "waiting_for_you");
    expect(shown.proposals).toHaveLength(1);
    const reqs = proposalRequests();
    expect(reqs).toHaveLength(3);
    // the retry after the review still carries all review advice
    expect(lastUser(reqs[1])).toContain("the greeting is 'Hello, friend!'");
    const retry = lastUser(reqs[2]);
    expect(retry).not.toContain("the greeting is 'Hello, friend!'");
    expect(retry).toContain("The Given never says who is greeted.");
    const check = retry.indexOf("This check takes precedence over any earlier reviewer advice:");
    expect(check).toBeGreaterThan(retry.indexOf("The Given never says who is greeted."));
    const matches = retry.indexOf("matches the library step");
    expect(matches).toBeGreaterThan(check);
    expect(retry.indexOf("A reviewer also objected to your earlier version:")).toBeLessThan(check);
    // the new When: reword only, with the worked example
    expect(retry).toContain('for example greet returns "Hello, friend!"');
    expect(retry).not.toContain("either use the library step");
    expect(retry.slice(matches)).not.toContain("The Given never says");
  });
});

describe("M51zq-AC2: the check's reason wins when every review objection conflicts", () => {
  const proposalRequests = () => requests.filter((r) => r.format?.properties?.scenarios);
  const lastUser = (r: any) => [...r.messages].reverse().find((m: any) => m.role === "user").content as string;
  const conflictOnly = JSON.stringify({
    verdict: "fail",
    reasons: [{ scenario: "Greet", reason: "Use the Then step: the greeting is 'Hello, friend!' instead." }],
  });
  const first = proposal([{ new_step: "a name is set" }], [{ new_step: "I wave" }], [{ new_step: 'the farewell is "Bye, Ann!"' }]);
  const clash = proposal([{ new_step: "a name is set" }], [{ new_step: "I wave" }], [{ new_step: 'the greeting is "Hello, friend!"' }]);
  const good = proposal([{ new_step: "a name is set" }], [{ new_step: "I wave" }], [{ new_step: 'the farewell is "Bye, friend!"' }]);

  it("M51zq-AC2: the only review objection conflicts and is dropped; no reviewer block is sent, and the check's reason comes after the precedence sentence", async () => {
    replies.length = 0;
    requests.length = 0;
    replies.push(noQuestions, first, conflictOnly, clash, good, pass);
    const created = (await (await post("/v1/jobs", { project: "demo", request: "greet people" })).json()) as any;
    const shown = await waitFor(created.id, "waiting_for_you");
    expect(shown.proposals).toHaveLength(1);
    const reqs = proposalRequests();
    expect(reqs).toHaveLength(3);
    // the retry after the review still carries the conflicting advice
    expect(lastUser(reqs[1])).toContain("the greeting is 'Hello, friend!'");
    // the retry after the library-match rejection: no conflicting advice, no reviewer block, precedence sentence before the check's reason
    const retry = lastUser(reqs[2]);
    expect(retry).not.toContain("the greeting is 'Hello, friend!'");
    expect(retry).not.toContain("A reviewer also objected to your earlier version:");
    const precedence = retry.indexOf("This check takes precedence over any earlier reviewer advice:");
    expect(precedence).toBeGreaterThan(-1);
    expect(retry.indexOf("matches the library step")).toBeGreaterThan(precedence);
  });
});

describe("M51zq retry request: a repeated rejected answer is called out", () => {
  const proposalRequests = () => requests.filter((r) => r.format?.properties?.scenarios);
  const lastUser = (r: any) => [...r.messages].reverse().find((m: any) => m.role === "user").content as string;
  const clash = proposal([{ new_step: "a name is set" }], [{ new_step: "I wave" }], [{ new_step: 'the greeting is "Hello, friend!"' }]);

  it("M51zq-AC4: the same rejected reply again is named a repeat with the step to change, requests never repeat, and 3 attempts still end stuck", async () => {
    replies.length = 0;
    requests.length = 0;
    replies.push(noQuestions, clash, clash, clash);
    const created = (await (await post("/v1/jobs", { project: "demo", request: "greet people" })).json()) as any;
    const stuck = await waitFor(created.id, "stuck");
    expect(stuck.stuck.reason).toBe("The model gave no usable scenario proposal in 3 attempts.");
    const calls = stuck.model_calls.filter((c: any) => c.step === "proposal");
    expect(calls).toHaveLength(3);
    const reqs = proposalRequests();
    expect(reqs).toHaveLength(3);
    expect(lastUser(reqs[1])).not.toContain("the same as the one just rejected");
    const second = lastUser(reqs[2]);
    expect(second).toContain("Your answer is the same as the one just rejected");
    expect(second).toContain('Change the step "the greeting is "Hello, friend!"".');
    // consecutive recorded proposal requests all differ
    for (let i = 1; i < calls.length; i++) expect(JSON.stringify(calls[i].request)).not.toBe(JSON.stringify(calls[i - 1].request));
  });
});

describe("M51zq replay: run-9 job 06 recorded model exchange", () => {
  const proposalRequests = () => requests.filter((r) => r.format?.properties?.scenarios);
  const lastUser = (r: any) => [...r.messages].reverse().find((m: any) => m.role === "user").content as string;
  const record = JSON.parse(readFileSync(join(import.meta.dir, "../../../.harness/evidence/M51/run9/records/06-py-greet-default.json"), "utf8"));
  const recorded = (step: string) => record.model_calls.filter((c: any) => c.step === step).map((c: any) => c.reply as string);

  it("setup: a ready Python project", async () => {
    await createProject(configFile, { name: "m51-py", language: "python" });
  }, 240000);

  it("M51zq-AC5: the recorded replies, served in order, show fixes (a), (b) and (c) in the requests sent", async () => {
    replies.length = 0;
    requests.length = 0;
    const [questionsReply] = recorded("questions");
    // AC62 amendment (2026-10-20, owner decision "Tweak the old test"): a new step may no longer contain ( ), so the
    // brackets are removed from the recorded steps before they are served (greet() becomes greet).
    const proposalReplies = recorded("proposal").map((r: string) => r.split("greet()").join("greet").split('greet(\\"Ken\\")').join('greet \\"Ken\\"'));
    for (const r of proposalReplies) {
      for (const step of [...r.matchAll(/"new_step":\s*"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1])) expect(step).not.toMatch(/[()]/);
    }
    const [reviewReply] = recorded("scenario_review");
    replies.push(questionsReply);
    const created = (await (await post("/v1/jobs", { project: "m51-py", request: record.request })).json()) as any;
    await waitFor(created.id, "waiting_for_you");
    // proposal 1, the review, then the recorded later proposals; the last recorded reply keeps being served
    replies.push(proposalReplies[0], reviewReply, ...proposalReplies.slice(1), ...Array(5).fill(proposalReplies[proposalReplies.length - 1]));
    expect((await post(`/v1/jobs/${created.id}/answers`, { answers: record.answers.map((a: any) => ({ question: a.question, option: a.option })) })).status).toBe(200);
    const stuck = await waitFor(created.id, "stuck");
    expect(stuck.stuck.reason).toBe("The model gave no usable scenario proposal in 3 attempts.");

    // (a) the scenario_review request carries the library-wording rule
    const reviewReq = requests.find(isReview);
    expect(reviewReq).toBeDefined();
    const system = reviewReq.messages.find((m: any) => m.role === "system").content as string;
    expect(system).toContain('A step marked "(new)" may not use the words of an existing library step');
    expect(system).toContain("never suggest wording for a new step that matches a library step");

    const reqs = proposalRequests();
    expect(reqs.length).toBeGreaterThanOrEqual(3);
    // (b) the first request after the check rejection: review objection that suggested the library wording is gone,
    // the check's reason comes last after the precedence sentence
    const rejectedAt = reqs.findIndex((r) => lastUser(r).includes("matches the library step"));
    expect(rejectedAt).toBeGreaterThan(0);
    // the retry after the review still carried the suggestion; the one after the check does not
    expect(lastUser(reqs[rejectedAt - 1])).toContain("Then the greeting is 'Hello, friend!'");
    const retry = lastUser(reqs[rejectedAt]);
    expect(retry).not.toContain("the greeting is 'Hello, friend!'");
    // every review objection here repeats the clashing wording, so none is kept and the check's reason is the only advice
    expect(retry).not.toContain("A reviewer");
    // the precedence sentence is sent even though no objection is kept, and it comes before the check's reason
    const precedence = retry.indexOf("This check takes precedence over any earlier reviewer advice:");
    expect(precedence).toBeGreaterThan(-1);
    expect(retry.indexOf("matches the library step")).toBeGreaterThan(precedence);
    expect(retry).not.toContain("The steps are not in Given, When, Then order");
    expect(retry).toContain("matches the library step");
    // the When is new, so only rewording is offered
    expect(retry).toContain('for example greet returns "Hello, friend!"');
    expect(retry).not.toContain("either use the library step");
    expect(retry.trimEnd().endsWith("Fix it and answer again.")).toBe(true);
    // (c) a reply identical to the one just rejected is named a repeat with the step to change
    const repeat = lastUser(reqs[reqs.length - 1]);
    expect(repeat).toContain("Your answer is the same as the one just rejected");
    expect(repeat).toContain('Change the step "the greeting is "Hello, friend!"".');
    // no two consecutive proposal requests are identical
    for (let i = 1; i < reqs.length; i++) expect(JSON.stringify(reqs[i])).not.toBe(JSON.stringify(reqs[i - 1]));
  }, 30000);
});
