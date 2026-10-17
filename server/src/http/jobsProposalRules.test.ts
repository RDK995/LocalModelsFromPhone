import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { NO_NEW_STEP_REASON, NEW_STEP_BRACE_REASON } from "../jobs/scenarios";

// M51j: the proposal request states the two rules its checker enforces (values per library phrase; at least one new step).
const base = mkdtempSync(join(tmpdir(), "jobs-prop-rules-"));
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
const plan = (when: unknown, then: unknown[]) =>
  JSON.stringify({ feature: "Greeting", scenarios: [{ name: "Greet", given: [{ new_step: "a name is set" }], when: [when], then }] });
const withNew = plan({ phrase: "I greet them", args: [] }, [{ new_step: "the greeting is polite" }]);
const noNew = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "Greet",
      given: [{ phrase: 'the name "{name}"', args: ["Ann"] }],
      when: [{ phrase: "I greet them", args: [] }],
      then: [{ phrase: 'the greeting is "{expected}"', args: ["Hello, Ann!"] }],
    },
  ],
});
const valuesGiven = plan({ phrase: "I greet them", args: ["Ann"] }, [{ new_step: "the greeting is polite" }]);

const proposalRequests = () => requests.filter((r) => r.format?.properties?.scenarios);
async function run(...scripted: string[]): Promise<any> {
  requests.length = 0;
  replies.length = 0;
  replies.push(noQuestions, ...scripted);
  const res = await post("/v1/jobs", { project: "demo", request: "greet people" });
  return (await res.json()) as any;
}
const line = (p: string) => {
  const n = (p.match(/\{[^{}]*\}/g) ?? []).length;
  return n === 0 ? `- "${p}" - takes no values (args: [])` : `- "${p}" - takes ${n} value${n === 1 ? "" : "s"} (args: ${n} string${n === 1 ? "" : "s"})`;
};

describe("proposal request states its rules (Python kit)", () => {
  it("setup: a ready Python project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "python" });
  }, 240000);

  it("M51j-AC1: each library phrase is listed with its value count; a phrase with no placeholders takes no values", async () => {
    const job = await run(withNew);
    await waitFor(job.id, "waiting_for_you");
    const req = proposalRequests()[0];
    const phrases: string[] = req.format.properties.scenarios.items.properties.given.items.anyOf
      .find((s: any) => s.properties?.phrase).properties.phrase.enum;
    const user = req.messages.find((m: any) => m.role === "user").content as string;
    expect(user).toContain("Existing library step phrases");
    expect(user).toContain('- "I greet them" - takes no values (args: [])');
    expect(phrases.some((p) => /\{[^{}]*\}/.test(p))).toBe(true);
    for (const p of phrases) expect(user).toContain(line(p));
  });

  it("M51j-AC2: the instructions require at least one new step and no longer say to use new_step only when none fits", async () => {
    const job = await run(withNew);
    await waitFor(job.id, "waiting_for_you");
    const system = proposalRequests()[0].messages.find((m: any) => m.role === "system").content as string;
    expect(system).toContain("MUST include at least one new step (new_step) that checks the behaviour the job asks for");
    expect(system).not.toContain("only when none fits");
  });

  it("M51j-AC2: a plan with no new step is still rejected with NO_NEW_STEP_REASON", async () => {
    const job = await run(noNew, withNew);
    const shown = await waitFor(job.id, "waiting_for_you");
    expect(shown.events.find((e: any) => e.kind === "proposal_rejected").detail).toContain(NO_NEW_STEP_REASON);
    expect(shown.proposals).toHaveLength(1);
  });

  it("M51j-AC2: values given to a no-placeholder phrase are still rejected", async () => {
    const job = await run(valuesGiven, withNew);
    const shown = await waitFor(job.id, "waiting_for_you");
    const rejected = shown.events.find((e: any) => e.kind === "proposal_rejected");
    expect(rejected.detail).toContain('"I greet them"');
    expect(rejected.detail).toContain("takes no values");
  });

  it("M51za-AC1: a new step with { or } is rejected with the quoted-value reason; the retry carries it and a quoted step is accepted", async () => {
    const withStep = (when: string) =>
      JSON.stringify({ feature: "Greeting", scenarios: [{ name: "Greet", given: [{ phrase: 'the name "{name}"', args: ["Ann"] }], when: [{ new_step: when }], then: [{ new_step: "the greeting is polite" }] }] });
    const job = await run(withStep("I call farewell with {string}"), withStep('I call farewell with "Ken"'));
    const shown = await waitFor(job.id, "waiting_for_you");
    const rejected = shown.events.find((e: any) => e.kind === "proposal_rejected");
    expect(rejected.detail).toContain(NEW_STEP_BRACE_REASON);
    expect(rejected.detail).toContain('When step "I call farewell with {string}"');
    const retry = proposalRequests()[1];
    expect(retry).toBeDefined();
    const retryText = retry.messages.map((m: any) => m.content).join("\n");
    expect(retryText).toContain(NEW_STEP_BRACE_REASON);
    expect(shown.proposals).toHaveLength(1);
    expect(JSON.stringify(shown.proposals[0])).toContain('I call farewell with \\"Ken\\"');
  });
});
