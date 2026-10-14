import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { NO_NEW_SCENARIO_REASON } from "../jobs/scenarios";

// M51n: every proposed scenario carries a label; a proposal with no "new" scenario is refused and proposed again.
const base = mkdtempSync(join(tmpdir(), "jobs-scenario-labels-"));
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
const scenario = (name: string, label: unknown) => ({
  name,
  ...(label === undefined ? {} : { label }),
  given: [{ new_step: "a name is set" }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: "the greeting is polite" }],
});
const plan = (...scenarios: unknown[]) => JSON.stringify({ feature: "Greeting", scenarios });
const allKeeps = plan(scenario("Greet", "keeps_working"), scenario("Greet loudly", "keeps_working"));
const mixed = plan(scenario("Greet politely", "new"), scenario("Greet normally", "keeps_working"));
const badLabel = plan(scenario("Greet", "old"), scenario("Greet loudly", "new"));

const proposalRequests = () => requests.filter((r) => r.format?.properties?.scenarios);
async function run(...scripted: string[]): Promise<any> {
  requests.length = 0;
  replies.length = 0;
  replies.push(noQuestions, ...scripted);
  const res = await post("/v1/jobs", { project: "demo", request: "greet people" });
  return (await res.json()) as any;
}

describe("scenario labels through the API", () => {
  it("setup: a ready Python project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "python" });
  }, 240000);

  it("M51n-AC1: a proposal with every scenario keeps_working is refused, recorded, and proposed again", async () => {
    const job = await run(allKeeps, mixed);
    const shown = await waitFor(job.id, "waiting_for_you");
    expect(shown.waiting_for).toBe("approval");
    expect(shown.proposals).toHaveLength(1);
    expect(shown.events.find((e: any) => e.kind === "proposal_rejected").detail).toContain(NO_NEW_SCENARIO_REASON);
    const call = shown.model_calls.find((c: any) => c.step === "proposal" && c.outcome === "invalid");
    expect(call.detail).toContain(NO_NEW_SCENARIO_REASON);
    const second = proposalRequests()[1];
    expect(JSON.stringify(second.messages)).toContain(NO_NEW_SCENARIO_REASON);
  });

  it("M51n-AC1: the accepted proposal keeps its labels in the job the API returns, and the plain text shows them", async () => {
    const job = await run(mixed);
    const shown = await waitFor(job.id, "waiting_for_you");
    const p = shown.proposals[0];
    expect(p.proposal.scenarios.map((s: any) => s.label)).toEqual(["new", "keeps_working"]);
    expect(p.plain_text.text).toContain("Scenario: Greet politely (new)");
    expect(p.plain_text.text).toContain("Scenario: Greet normally (keeps working)");
  });

  it("M51n-AC1: an invalid label value is refused with the allowed values named", async () => {
    const job = await run(badLabel, mixed);
    const shown = await waitFor(job.id, "waiting_for_you");
    const rejected = shown.events.find((e: any) => e.kind === "proposal_rejected").detail as string;
    expect(rejected).toContain('"new"');
    expect(rejected).toContain('"keeps_working"');
    expect(shown.proposals).toHaveLength(1);
  });

  it("M51n-AC1: the schema sent to Ollama requires a label of new or keeps_working", async () => {
    const job = await run(mixed);
    await waitFor(job.id, "waiting_for_you");
    const item = proposalRequests()[0].format.properties.scenarios.items;
    expect(item.properties.label).toEqual({ type: "string", enum: ["new", "keeps_working"] });
    expect(item.required).toContain("label");
    const system = proposalRequests()[0].messages.find((m: any) => m.role === "system").content as string;
    expect(system).toContain("keeps_working");
  });
});
