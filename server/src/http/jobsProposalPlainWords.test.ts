import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { MAX_PROPOSAL_ATTEMPTS } from "../jobs/jobs";
import { NEW_STEP_PLAIN_WORDS_RULE, newStepPlainWordsReason } from "../jobs/scenarios";

// M51zw: the proposal request states the plain-words rule; a new step with ( ) { } / \ is refused and uses one of 3 attempts.
const base = mkdtempSync(join(tmpdir(), "jobs-prop-plain-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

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
setValidToken("t");
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, "jobs"), worktreesDir: join(base, "worktrees") } });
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
const withWhen = (when: string) =>
  JSON.stringify({ feature: "Greeting", scenarios: [{ name: "Greet", given: [{ new_step: "a name is set" }], when: [{ new_step: when }], then: [{ new_step: "the greeting is polite" }] }] });
const proposalRequests = () => requests.filter((r) => r.format?.properties?.scenarios);
const systemOf = (r: any): string => r.messages.find((m: any) => m.role === "system").content as string;

async function run(project: string, ...scripted: string[]): Promise<any> {
  requests.length = 0;
  replies.length = 0;
  replies.push(noQuestions, ...scripted);
  const res = await post("/v1/jobs", { project, request: "greet people" });
  return (await res.json()) as any;
}

for (const language of ["typescript", "python"] as const) {
  describe(`proposal request states the plain-words rule (${language} kit)`, () => {
    const project = `plain-${language}`;
    it("setup: a ready project", async () => {
      writeFileSync(configFile, JSON.stringify({ projects_root: join(base, `root-${language}`), projects: [] }));
      await createProject(configFile, { name: project, language });
    }, 240000);

    it("M51zw-AC2: the first proposal request states the rule; a step with ( is refused and the next request carries the reason", async () => {
      const job = await run(project, withWhen('I call farewell("Ken")'), withWhen('I call farewell with "Ken"'));
      const shown = await waitFor(job.id, "waiting_for_you");
      const first = shown.model_calls.filter((c: any) => c.step === "proposal")[0];
      expect(JSON.stringify(first.request)).toContain(JSON.stringify(NEW_STEP_PLAIN_WORDS_RULE).slice(1, -1));
      expect(systemOf(proposalRequests()[0])).toContain(NEW_STEP_PLAIN_WORDS_RULE);
      const rejected = shown.events.find((e: any) => e.kind === "proposal_rejected");
      expect(rejected.detail).toContain("Greet");
      expect(rejected.detail).toContain('I call farewell("Ken")');
      expect(rejected.detail).toContain('"("');
      expect(rejected.detail).toContain(NEW_STEP_PLAIN_WORDS_RULE);
      const retry = proposalRequests()[1];
      expect(retry).toBeDefined();
      const retryText = retry.messages.map((m: any) => m.content).join("\n");
      expect(retryText).toContain(NEW_STEP_PLAIN_WORDS_RULE);
      expect(retryText).toContain('I call farewell("Ken")');
      expect(shown.proposals).toHaveLength(1);
    });

    it("M51zw-AC3: MAX_PROPOSAL_ATTEMPTS is 3 and three refused replies end stuck with the reason visible", async () => {
      expect(MAX_PROPOSAL_ATTEMPTS).toBe(3);
      const job = await run(project, withWhen('I call farewell("Ken")'), withWhen('I call farewell/"Ken'), withWhen('I call farewell\\"Ken'));
      const stuck = await waitFor(job.id, "stuck");
      expect(stuck.stuck.reason).toBe("The model gave no usable scenario proposal in 3 attempts.");
      expect(stuck.model_calls.filter((c: any) => c.step === "proposal")).toHaveLength(3);
      expect(proposalRequests()).toHaveLength(3);
      const stuckText = JSON.stringify(stuck.stuck);
      expect(stuckText).toContain("this new step contains the character");
      expect(stuckText).toContain(NEW_STEP_PLAIN_WORDS_RULE.slice(0, 60));
      const rejected = stuck.events.filter((e: any) => e.kind === "proposal_rejected");
      expect(rejected).toHaveLength(3);
      for (const [i, ch] of ["(", "/", "\\"].entries()) {
        expect(rejected[i].detail).toContain(`the character "${ch}"`);
        expect(rejected[i].detail).toContain(NEW_STEP_PLAIN_WORDS_RULE);
      }
    });
  });
}

// M51zw-AC4: replay job 01 of M51zs through the API, serving its recorded replies in recorded order.
describe("M51zw-AC4: job 01's M51zs model exchange replayed through the server", () => {
  const project = "plain-replay-typescript";
  it("setup: a ready TypeScript project for the replay", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root-replay"), projects: [] }));
    await createProject(configFile, { name: project, language: "typescript" });
  }, 240000);

  it("M51zw-AC4: the proposal with I call farewell(\"Ken\") is refused, and the request that follows carries the new reason", async () => {
    const recordPath = join(import.meta.dir, "..", "..", "..", ".harness", "evidence", "M51zs", "records", "01-ts-farewell.json");
    const record = JSON.parse(readFileSync(recordPath, "utf8"));
    const farewellStep = 'I call farewell("Ken")';
    requests.length = 0;
    replies.length = 0;
    replies.push(...record.model_calls.map((c: any) => c.reply as string));
    const res = await post("/v1/jobs", { project, request: record.request });
    const job = (await res.json()) as any;
    const done = await waitFor(job.id, "stuck");

    // Nothing containing the refused step reaches the proposals list.
    const whens = done.proposals.flatMap((p: any) => p.proposal.scenarios.flatMap((s: any) => s.when.map((w: any) => w.new_step)));
    expect(whens).not.toContain(farewellStep);

    // Attempt 2 (recorded reply 2) is refused by the plain-words rule and recorded as invalid with the reason.
    const proposalCalls = done.model_calls.filter((c: any) => c.step === "proposal");
    const refused = proposalCalls[1];
    expect(refused.outcome).toBe("invalid");
    expect(refused.detail).toContain("new farewell function returns correct message");
    expect(refused.detail).toContain(farewellStep);
    expect(refused.detail).toContain('"("');
    expect(refused.detail).toContain(NEW_STEP_PLAIN_WORDS_RULE);

    // The request that follows (attempt 3) carries the exact reason checkProposal produced for that step.
    const reasonSuffix = `this new step contains the character "(". ${NEW_STEP_PLAIN_WORDS_RULE}`;
    expect(refused.detail).toContain(reasonSuffix);
    const next = proposalRequests()[2];
    expect(next).toBeDefined();
    const nextText = next.messages.map((m: any) => m.content).join("\n");
    expect(nextText).toContain(refused.detail);
    expect(nextText).toContain(`"${farewellStep}"`);
    expect(nextText).toContain(reasonSuffix);
    // The earlier requests (attempt 1 and 2) do not carry that reason.
    for (const earlier of [proposalRequests()[0], proposalRequests()[1]]) {
      const earlierText = earlier.messages.map((m: any) => m.content).join("\n");
      expect(earlierText).not.toContain(reasonSuffix);
    }
  }, 30000);
});
