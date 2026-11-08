/**
 * M63zzq-T3 (FR163 (3), (4), AC161 (c)): a menu job through the job API with a scripted model. With `checkMenu` on, a TypeScript job's
 * proposal picks steps from the server's check menu, the fixed menu step file is written, no step code is asked of the model, the red gate
 * runs, and the checks are frozen and committed before planning. With it off the job takes today's path.
 */
import { describe, it, expect, afterAll } from "bun:test";
import { spawnSync } from "child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { MENU_STEP_FILE, TYPESCRIPT_MENU, menuStepFileContent } from "../jobs/checkMenu";

const base = mkdtempSync(join(tmpdir(), "jobs-menu-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));
setValidToken("t");
const configFile = join(base, "projects.json");

/** A scripted model: replies are taken in order ("{}" when none is left); every request is kept. */
function scripted(): { replies: string[]; requests: any[]; ollama: OllamaStateClient } {
  const replies: string[] = [];
  const requests: any[] = [];
  const ollama = {
    chat: (request: unknown) => {
      requests.push(request);
      const content = replies.shift() ?? "{}";
      return (async function* () {
        yield { message: { role: "assistant", content }, done: true };
      })();
    },
  } as unknown as OllamaStateClient;
  return { replies, requests, ollama };
}

const on = scripted();
const onServer = createServer({
  ollama: on.ollama,
  port: 0,
  projects: { configFile },
  jobs: { checkMenu: true, jobsDir: join(base, "jobs-on"), worktreesDir: join(base, "worktrees-on") },
});
const off = scripted();
const offServer = createServer({
  ollama: off.ollama,
  port: 0,
  projects: { configFile },
  jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, "jobs-off"), worktreesDir: join(base, "worktrees-off") },
});
afterAll(() => {
  onServer.stop(true);
  offServer.stop(true);
});

const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const api = (port: number | undefined) => ({
  post: (path: string, body?: unknown) =>
    fetch(`http://127.0.0.1:${port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) }),
  get: async (path: string): Promise<any> => (await fetch(`http://127.0.0.1:${port}${path}`, { headers: auth })).json(),
});
const onApi = api(onServer.port);
const offApi = api(offServer.port);

async function waitUntil(get: (p: string) => Promise<any>, id: string, done: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = await get(`/v1/jobs/${id}`);
    if (done(job)) return job;
    if (Date.now() > deadline) throw new Error(`job ${job.state} never reached ${what}: ${JSON.stringify(job.events)}`);
    await Bun.sleep(50);
  }
}
const waitForApproval = (get: (p: string) => Promise<any>, id: string) =>
  waitUntil(get, id, (j) => {
    if (j.state === "stuck") throw new Error(`stuck: ${JSON.stringify(j.events)}`);
    return j.state === "waiting_for_you" && j.waiting_for === "approval";
  }, "approval");
/** A frozen job goes straight on to planning; unscripted replies are "{}", so it ends stuck at the plan. */
const waitForFrozen = (get: (p: string) => Promise<any>, id: string) =>
  waitUntil(get, id, (j) => {
    const frozen = j.events.some((e: any) => e.kind === "checks_frozen");
    if (j.state === "stuck" && !frozen) throw new Error(`stuck before the checks were frozen: ${JSON.stringify(j.events)}`);
    return frozen && j.state === "stuck";
  }, "frozen checks");

const git = (cwd: string, ...args: string[]): string => {
  const r = spawnSync("git", args, { cwd, encoding: "utf8" });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")} failed: ${r.stderr}`);
  return r.stdout;
};
const pick = (phrase: string, ...args: string[]) => ({ phrase, args });
const MENU_PHRASES = TYPESCRIPT_MENU.map((e) => e.phrase);
const GREETING_LIBRARY = ["the name {string}", "I greet them", "the greeting is {string}"];
const menuReply = (extra: Record<string, unknown> = {}) =>
  JSON.stringify({
    feature: "Shout",
    scenarios: [
      {
        name: "The shout file is added",
        label: "new",
        given: [pick("the project folder has a package.json")],
        when: [pick("I look at the project files")],
        then: [pick("the file {string} exists", "src/shout.ts")],
      },
      {
        name: "The typecheck script stays",
        label: "keeps_working",
        given: [pick("the project folder has a package.json")],
        when: [pick("I read the project's package.json")],
        then: [pick("package.json has the script {string}", "typecheck")],
      },
    ],
    ...extra,
  });
const PASS_REVIEW = JSON.stringify({ verdict: "pass", reasons: [] });
const proposalRequests = (requests: any[]) => requests.filter((r) => typeof r.format === "object" && r.format?.properties?.scenarios);
const userText = (r: any): string => r.messages.map((m: any) => m.content).join("\n\n");
const phraseEnum = (r: any): string[] => r.format.properties.scenarios.items.properties.given.items.properties.phrase.enum;

describe("M63zzq-T3: a menu job through the job API (FR163 (3), (4))", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M63zzq-AC3: the menu is offered, the picks are reviewed and approved, the menu file is written, no step code is asked, the checks are frozen and committed, planning follows", async () => {
    on.replies.length = 0;
    on.replies.push(JSON.stringify({ questions: [] }), menuReply({ not_checked: ["the page shouts in red"] }), PASS_REVIEW);
    const from = on.requests.length;
    const made = (await (await onApi.post("/v1/jobs", { project: "demo", request: "add a shout module" })).json()) as any;
    const waiting = await waitForApproval(onApi.get, made.id);

    const proposals = proposalRequests(on.requests.slice(from));
    expect(proposals).toHaveLength(1);
    const text = userText(proposals[0]);
    expect(text).toContain("The check menu");
    for (const e of TYPESCRIPT_MENU) {
      expect(text).toContain(e.phrase);
      expect(text).toContain(e.meaning);
      expect(text).toContain(e.example);
    }
    // M63zzq-AC2 (part): the schema allows only the menu phrases and the kept library phrases, with no new_step.
    const offered = phraseEnum(proposals[0]);
    expect(offered.slice(0, MENU_PHRASES.length)).toEqual(MENU_PHRASES);
    expect([...offered.slice(MENU_PHRASES.length)].sort()).toEqual([...GREETING_LIBRARY].sort());
    expect(JSON.stringify(proposals[0].format)).not.toContain("new_step");
    expect(proposals[0].format.properties.not_checked).toBeDefined();
    // FR78 (A): the review stays and is told the checks can use only the menu steps.
    expect(waiting.model_calls.map((c: any) => c.step)).toContain("scenario_review");
    const review = on.requests.slice(from).find((r) => userText(r).includes("The proposal to review"));
    expect(userText(review)).toContain("can use only the menu steps");
    // not_checked is recorded as an event with its texts and changes nothing else.
    const gaps = waiting.events.filter((e: any) => e.kind === "check_menu_gaps");
    expect(gaps).toHaveLength(1);
    expect(gaps[0].detail).toContain("the page shouts in red");
    expect(waiting.proposals).toHaveLength(1);
    expect(waiting.proposals[0].proposal.scenarios.map((s: any) => s.name)).toEqual(["The shout file is added", "The typecheck script stays"]);

    expect((await onApi.post(`/v1/jobs/${made.id}/approve`)).status).toBe(200);
    const job = await waitForFrozen(onApi.get, made.id);
    const wt = job.worktree.path;
    expect(readFileSync(join(wt, `features/job-${made.id}.feature`), "utf8")).toBe(job.approved_scenarios.feature);
    expect(readFileSync(join(wt, MENU_STEP_FILE), "utf8")).toBe(menuStepFileContent("typescript")!);
    const steps = job.model_calls.map((c: any) => c.step);
    expect(steps).not.toContain("step_definitions");
    expect(steps).not.toContain("step_definition_review");
    expect(steps).toContain("plan");
    expect(job.events.filter((e: any) => e.kind === "red_gate").map((e: any) => e.detail).join("\n")).toContain("passed");
    expect(job.frozen_checks.files.map((f: any) => f.path)).toContain(MENU_STEP_FILE);
    expect(job.frozen_checks.files.map((f: any) => f.path)).toContain(`features/job-${made.id}.feature`);
    expect(git(wt, "log", "-1", "--format=%s", job.frozen_checks.commit).trim()).toBe("ken-code: checks frozen");
    const committed = git(wt, "show", "--name-only", "--format=", job.frozen_checks.commit).split("\n").map((l) => l.trim()).filter(Boolean);
    expect(committed).toContain(MENU_STEP_FILE);
    expect(committed).toContain(`features/job-${made.id}.feature`);
    expect(job.events.map((e: any) => e.kind)).toContain("checks_frozen");
  }, 240000);

  it("M63zzq-AC2 (part): a menu reply with a new step is refused with the menu reason and asked again; the next valid reply is accepted", async () => {
    on.replies.length = 0;
    const withNewStep = JSON.stringify({
      feature: "Shout",
      scenarios: [
        { name: "Shout", label: "new", given: [pick("the project folder has a package.json")], when: [pick("I look at the project files")], then: [{ new_step: "the app shouts" }] },
      ],
    });
    on.replies.push(JSON.stringify({ questions: [] }), withNewStep, menuReply(), PASS_REVIEW);
    const from = on.requests.length;
    const made = (await (await onApi.post("/v1/jobs", { project: "demo", request: "add a shout module" })).json()) as any;
    const job = await waitForApproval(onApi.get, made.id);
    const calls = job.model_calls.filter((c: any) => c.step === "proposal");
    expect(calls.map((c: any) => c.outcome)).toEqual(["invalid", "ok"]);
    const rejected = job.events.filter((e: any) => e.kind === "proposal_rejected");
    expect(rejected).toHaveLength(1);
    expect(rejected[0].detail).toContain("menu jobs pick only listed steps, not a new step");
    const second = proposalRequests(on.requests.slice(from))[1];
    expect(userText(second)).toContain("menu jobs pick only listed steps, not a new step");
    expect(job.events.some((e: any) => e.kind === "check_menu_gaps")).toBe(false);
  }, 240000);

  it("M63zzq-AC2 (part): a menu reply with an off-menu phrase is refused with the menu reason", async () => {
    on.replies.length = 0;
    const offMenu = JSON.stringify({
      feature: "Shout",
      scenarios: [
        { name: "Shout", label: "new", given: [pick("the project folder has a package.json")], when: [pick("I look at the project files")], then: [pick("the app shouts")] },
      ],
    });
    on.replies.push(JSON.stringify({ questions: [] }), offMenu, menuReply(), PASS_REVIEW);
    const made = (await (await onApi.post("/v1/jobs", { project: "demo", request: "add a shout module" })).json()) as any;
    const job = await waitForApproval(onApi.get, made.id);
    const rejected = job.events.filter((e: any) => e.kind === "proposal_rejected");
    expect(rejected).toHaveLength(1);
    expect(rejected[0].detail).toContain('step "Then the app shouts": this phrase is not on the menu');
  }, 240000);

  it("checkMenu off: today's path (no menu in the request, a step_definitions call is made, no menu file)", async () => {
    const shout = JSON.stringify({
      feature: "Greeting",
      scenarios: [
        { name: "Shout at Ann", given: [pick("the name {string}", "Ann")], when: [pick("I greet them")], then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }] },
      ],
    });
    const good = JSON.stringify({
      files: [
        {
          path: "features/steps/shout.steps.ts",
          content: 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal("nothing yet", expected);\n});\n',
        },
      ],
    });
    off.replies.length = 0;
    off.replies.push(JSON.stringify({ questions: [] }), shout);
    const made = (await (await offApi.post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
    await waitForApproval(offApi.get, made.id);
    const proposal = proposalRequests(off.requests)[0];
    expect(userText(proposal)).not.toContain("The check menu");
    expect(proposal.format.properties.not_checked).toBeUndefined();
    off.replies.push(good);
    expect((await offApi.post(`/v1/jobs/${made.id}/approve`)).status).toBe(200);
    const job = await waitForFrozen(offApi.get, made.id);
    expect(job.model_calls.map((c: any) => c.step)).toContain("step_definitions");
    expect(job.events.some((e: any) => e.kind === "check_menu_gaps")).toBe(false);
    expect(existsSync(join(job.worktree.path, MENU_STEP_FILE))).toBe(false);
  }, 240000);
});
