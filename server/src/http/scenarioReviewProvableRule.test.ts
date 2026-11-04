import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { PROVABLE_CHECK_RULE } from "../jobs/provableCheckRule";

/** M63zf / FR130 (AC129): FR78 (A)'s scenario review is given the provable-check rule and sends a breaking scenario back to the proposer. */

const dirs: string[] = [];
afterAll(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
const base = mkdtempSync(join(tmpdir(), "scenario-review-provable-"));
dirs.push(base);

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
const jobsDir = join(base, "jobs");
setValidToken("t");
const server = createServer({
  ollama: fakeOllama,
  port: 0,
  projects: { configFile },
  jobs: { jobsDir, worktreesDir: join(base, "worktrees"), featuresDir: join(base, "features"), featureQuestions: true, featurePlanning: true },
});
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) =>
  fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });
const onDisk = (id: string) => JSON.parse(readFileSync(join(jobsDir, `${id}.json`), "utf-8"));

async function waitFor(path: string, ok: (v: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 10000;
  for (;;) {
    const v = (await (await get(path)).json()) as any;
    if (ok(v)) return v;
    if (Date.now() > deadline) throw new Error(`stayed ${v.state}, wanted ${what}`);
    await Bun.sleep(5);
  }
}

const noQuestions = JSON.stringify({ questions: [] });
const SCENARIO = "The server greets Ann";
const proposal = (feature: string, thenStep = "the development server is started") =>
  JSON.stringify({
    feature,
    scenarios: [
      {
        name: SCENARIO,
        label: "new",
        given: [{ phrase: "the name {string}", args: ["Ann"] }],
        when: [{ phrase: "I greet them", args: [] }],
        then: [{ new_step: thenStep }],
      },
    ],
  });
const pass = JSON.stringify({ verdict: "pass", reasons: [] });
const REASON = 'the step "the development server is started" needs a server left running';
const untestableFail = JSON.stringify({ verdict: "fail", reasons: [{ scenario: SCENARIO, reason: REASON, untestable: true }] });

const isReview = (r: any) => r.format?.properties?.verdict !== undefined;
const isProposal = (r: any) => r.format?.properties?.scenarios !== undefined;
const textOf = (r: any) => r.messages.map((m: any) => m.content).join("\n");

async function start(script: string[]): Promise<string> {
  replies.length = 0;
  requests.length = 0;
  replies.push(...script);
  const res = await post("/v1/jobs", { project: "demo", request: "greet people by name" });
  expect(res.status).toBe(201);
  return ((await res.json()) as any).id;
}
const jobWaiting = (id: string) => waitFor(`/v1/jobs/${id}`, (j) => j.state === "waiting_for_you", "waiting_for_you");

describe("M63zf scenario review carries the provable-check rule", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M63zf-AC2: the scenario review request carries the rule as condition (7) and its schema allows untestable; the step-definition review schema does not", async () => {
    const id = await start([noQuestions, proposal("First"), pass]);
    await jobWaiting(id);
    const review = requests.find(isReview);
    const system = review.messages[0].content as string;
    expect(system).toContain("(7) a scenario cannot be proven by a test run on its own inside the project: " + PROVABLE_CHECK_RULE);
    expect(system).toContain('"untestable": true');
    const item = review.format.properties.reasons.items;
    expect(item.properties.untestable).toEqual({ type: "boolean" });
    expect(item.required).toEqual(["scenario", "reason"]);
    expect(item.additionalProperties).toBe(false);
  });

  it("M63zf-AC2: a review that fails a scenario for needing a running server sends the proposal back naming the scenario and the step; no owner rejection is counted", async () => {
    const id = await start([noQuestions, proposal("First"), untestableFail, proposal("Second", "the greeting is shown"), pass]);
    const shown = await jobWaiting(id);
    const proposals = requests.filter(isProposal);
    expect(proposals).toHaveLength(2);
    const second = textOf(proposals[1]);
    expect(second).toContain("A reviewer read your proposal and sent it back");
    expect(second).toContain(`- ${SCENARIO}: ${REASON}`);
    expect(textOf(proposals[0])).not.toContain("A reviewer read your proposal");
    expect(shown.waiting_for).toBe("approval");
    expect(shown.proposals).toHaveLength(1);
    expect(shown.proposals[0].feature).toContain("Feature: Second");
    expect(shown.proposals[0].decision).toBeNull();
    expect(shown.proposals[0].review_objection).toBeUndefined();
    const event = onDisk(id).events.find((e: any) => e.kind === "scenario_review" && e.detail.includes("failed"));
    expect(event.detail).toContain(SCENARIO);
    expect(event.detail).toContain("the development server is started");
  });

  it("M63zf-AC2: the verdict keeps untestable true on the reason when the review fails on the last round", async () => {
    // Four failing rounds: after the last rewrite the reasons are kept as the proposal's review objection.
    const script = [noQuestions];
    for (let i = 0; i < 6; i++) script.push(proposal(`V${i}`), untestableFail);
    const id = await start(script);
    const shown = await jobWaiting(id);
    const objection = shown.proposals[0].review_objection;
    expect(objection.reasons[0].scenario).toBe(SCENARIO);
    expect(objection.reasons[0].reason).toBe(REASON);
    expect(objection.reasons[0].untestable).toBe(true);
  });

  it("M63zf-AC2: a reason without the flag keeps no untestable key", async () => {
    const plain = JSON.stringify({ verdict: "fail", reasons: [{ scenario: SCENARIO, reason: "wrong order", untestable: false }] });
    const script = [noQuestions];
    for (let i = 0; i < 6; i++) script.push(proposal(`W${i}`), plain);
    const id = await start(script);
    const shown = await jobWaiting(id);
    expect(shown.proposals[0].review_objection.reasons[0]).toEqual({ scenario: SCENARIO, reason: "wrong order" });
  });

  it("M63zf-AC2: feature checks get no model review", async () => {
    replies.length = 0;
    requests.length = 0;
    const q = JSON.stringify({ enough: false, questions: [{ question: "Which?", options: [{ label: "Yes", suggested: true }, { label: "No", suggested: false }] }] });
    replies.push(q);
    const made = await post("/v1/features", { project: "demo", description: "Add a shout option to the greeting" });
    expect(made.status).toBe(201);
    const fid = ((await made.json()) as any).id as string;
    await waitFor(`/v1/features/${fid}`, (f) => f.state === "waiting_for_you", "waiting_for_you");
    const plan = JSON.stringify({ too_big: false, title: "Shout option", jobs: [{ title: "Job 1", request: "Do the change", builds_on: [] }] });
    const checks = JSON.stringify({
      feature: "Shout option",
      scenarios: [{ name: "Loud", job: 1, label: "new", given: [{ phrase: "the name {string}", args: ["Ann"] }], when: [{ phrase: "I greet them", args: [] }], then: [{ new_step: "the greeting is in capital letters" }] }],
    });
    replies.push(JSON.stringify({ enough: true }), plan, checks);
    expect((await post(`/v1/features/${fid}/answers`, { answer: "Yes" })).status).toBe(200);
    await waitFor(`/v1/features/${fid}`, (f) => f.state === "waiting_for_plan_approval", "waiting_for_plan_approval");
    expect(requests.length).toBeGreaterThanOrEqual(3);
    expect(requests.filter(isReview)).toHaveLength(0);
    expect(requests.some((r) => textOf(r).includes("You review a proposed set of behaviour scenarios"))).toBe(false);
  }, 60000);
});
