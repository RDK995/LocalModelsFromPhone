import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

const base = mkdtempSync(join(tmpdir(), "jobs-rg-labels-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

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

/**
 * M40a: a frozen job goes straight on to planning (unscripted replies are "{}", so it ends stuck at the plan).
 * Wait for the checks_frozen event and for that to settle, so it cannot take the next test's scripted replies.
 */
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

const reply = (path: string, content: string) => JSON.stringify({ files: [{ path, content }] });

const ann = { phrase: "the name {string}", args: ["Ann"] };
const greetThem = { phrase: "I greet them", args: [] as string[] };
const proposalOf = (newThen: string, keepsThen: string) =>
  JSON.stringify({
    feature: "Greeting",
    scenarios: [
      { name: "Shout at Ann", label: "new", given: [ann], when: [greetThem], then: [{ new_step: newThen }] },
      { name: "Greet Ann politely", label: "keeps_working", given: [ann], when: [greetThem], then: [{ new_step: keepsThen }] },
    ],
  });
const tsProposal = proposalOf('the greeting shouts "HELLO, ANN!"', "the greeting is polite");
const pyAnn = { phrase: 'the name "{name}"', args: ["Ann"] };
const pyProposal = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    { name: "Shout at Ann", label: "new", given: [pyAnn], when: [greetThem], then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }] },
    { name: "Greet Ann politely", label: "keeps_working", given: [pyAnn], when: [greetThem], then: [{ new_step: "the greeting is polite" }] },
  ],
});

const TS_HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const tsSteps = (politeAssertion: string) =>
  reply(
    "features/steps/labels.steps.ts",
    `${TS_HEAD}Then("the greeting shouts {string}", (expected: string) => {\n  assert.equal("nothing yet", expected);\n});\n` +
      `Then("the greeting is polite", () => {\n  ${politeAssertion}\n});\n`
  );
const tsPolitePasses = tsSteps("assert.equal(1, 1);");
const tsPoliteFails = tsSteps("assert.equal(1, 2);");

const PY_HEAD = `from typing import Any

from behave import then  # pyright: ignore[reportUnknownVariableType]


`;
const pySteps = (politeBody: string) =>
  reply(
    "features/steps/labels_steps.py",
    PY_HEAD +
      '@then(\'the greeting shouts "{expected}"\')\ndef step_shout(context: Any, expected: str) -> None:\n    assert context.greeting == expected\n\n\n' +
      `@then("the greeting is polite")\ndef step_polite(context: Any) -> None:\n${politeBody}\n`
  );
const pyPolitePasses = pySteps("    assert context.greeting == 'Hello, Ann!'");
const pyPoliteFails = pySteps("    assert context.greeting == 'Hello, Zed!'");

async function approved(proposalJson: string, stepReplies: string[], project: string): Promise<{ id: string; from: number }> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), proposalJson);
  const job = (await (await post("/v1/jobs", { project, request: "greet people" })).json()) as any;
  await waitFor(job.id, "waiting_for_you");
  replies.push(...stepReplies);
  const from = requests.length;
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return { id: job.id, from };
}
const gateEvents = (job: any): string => job.events.filter((e: any) => e.kind === "red_gate").map((e: any) => e.detail).join("\n");

describe("M51n: the red gate and scenario labels", () => {
  it("setup: a ready TypeScript project and a ready Python project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "tsdemo", language: "typescript" });
    await createProject(configFile, { name: "pydemo", language: "python" });
  }, 480000);

  for (const [kind, project, proposal, passes, fails] of [
    ["TypeScript", "tsdemo", tsProposal, tsPolitePasses, tsPoliteFails],
    ["Python", "pydemo", pyProposal, pyPolitePasses, pyPoliteFails],
  ] as const) {
    it(`M51n-AC2: ${kind}: a new scenario failing on a Then assertion and a keeps_working scenario that passes lock the checks`, async () => {
      const { id } = await approved(proposal, [passes], project);
      const job = await waitForFrozen(id);
      expect(gateEvents(job)).toContain("attempt 1: passed");
      expect(job.events.map((e: any) => e.kind)).toContain("checks_frozen");
      expect(job.frozen_checks).not.toBeNull();
      const feature = readFileSync(join(job.worktree.path, `features/job-${id}.feature`), "utf-8");
      expect(feature).toContain("  @keeps_working\n  Scenario: Greet Ann politely");
      expect(feature).not.toContain("@keeps_working\n  Scenario: Shout at Ann");
    }, 480000);

    it(`M51n-AC2: ${kind}: a keeps_working scenario that fails is sent back with its reason and uses one attempt`, async () => {
      const { id, from } = await approved(proposal, [fails, passes], project);
      const job = await waitForFrozen(id);
      const events = job.events.filter((e: any) => e.kind === "red_gate").map((e: any) => e.detail as string);
      expect(events[0]).toContain("attempt 1: failed");
      expect(events[0]).toContain("keeps_working");
      expect(events[0]).toContain("Greet Ann politely");
      expect(events[1]).toContain("attempt 2: passed");
      const stepRequests = requests.slice(from).filter((r) => r.format?.properties?.files);
      expect(stepRequests.length).toBe(2);
      const second = stepRequests[1].messages.at(-1).content as string;
      expect(second).toContain("Your previous attempt was rejected");
      expect(second).toContain("keeps_working");
      expect(second).toContain("Greet Ann politely");
      expect(job.model_calls.filter((c: any) => c.step === "step_definitions").length).toBe(2);
      expect(job.frozen_checks).not.toBeNull();
    }, 480000);
  }

  it("M51n-AC2: the step-definition request says @keeps_working scenarios must pass and new ones must fail on a Then assertion", async () => {
    const { id, from } = await approved(tsProposal, [tsPolitePasses], "tsdemo");
    await waitForFrozen(id);
    const stepRequests = requests.slice(from).filter((r) => r.format?.properties?.files);
    expect(stepRequests.length).toBeGreaterThan(0);
    const first = stepRequests[0];
    const system = first.messages.find((m: any) => m.role === "system").content as string;
    const user = first.messages.find((m: any) => m.role === "user").content as string;
    expect(system).toContain("@keeps_working");
    expect(system).toContain("must pass now");
    expect(user).toContain("@keeps_working");
    expect(user).toContain("must PASS now");
    expect(user).toContain("fail on a Then assertion");
  }, 480000);
});
