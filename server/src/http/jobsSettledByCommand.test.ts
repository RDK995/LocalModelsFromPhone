import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M63zzj / FR156 part 2: before the step definitions are first requested, an approved new scenario whose When runs the project's
 * typecheck command and whose Then only expects success is run once on the untouched worktree; if the command passes, the scenario is
 * set to keeps_working by code (or, when no new scenario would be left, the checks go back as a mislabel). Through the server API with a
 * scripted fake Ollama and a real temp project. Scenario review is on; the step-definition review is off.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-settled-by-command-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: string[] = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: unknown) => {
    requests.push(JSON.parse(JSON.stringify(request)));
    const content = replies.shift() ?? "{}";
    return (async function* () {
      yield { message: { role: "assistant", content }, done: true, done_reason: "stop" };
    })();
  },
} as unknown as OllamaStateClient;

const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
const worktreesDir = join(base, "worktrees");
setValidToken("t");
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { stepDefinitionReview: false, jobsDir, worktreesDir } });
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) =>
  fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });
const onDisk = (id: string) => JSON.parse(readFileSync(join(jobsDir, `${id}.json`), "utf-8"));

async function waitUntil(id: string, done: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (done(job)) return job;
    if (job.state === "stuck" && !what.includes("stuck")) throw new Error(`job went stuck (${JSON.stringify(job.events.map((e: any) => e.kind + ": " + e.detail))}), wanted ${what}`);
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state} (${JSON.stringify(job.events.map((e: any) => e.kind))}), wanted ${what}`);
    await Bun.sleep(50);
  }
}
const waitForApproval = (id: string, proposals: number) =>
  waitUntil(id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval" && j.proposals.length === proposals, `proposal ${proposals} waiting for approval`);
/** Unscripted replies are "{}", so the step definitions are rejected 4 times and the job ends stuck. */
const waitForStuck = (id: string) => waitUntil(id, (j) => j.state === "stuck", "stuck");

const SETTLED_LABEL_WHY = "The server set its label to keeps working because it passed before the work.";
const TYPECHECK = "Project typechecks successfully";

/** Set the project's typecheck command (the other commands stay as created). */
function setTypecheck(command: string): void {
  const config = JSON.parse(readFileSync(configFile, "utf-8"));
  config.projects[0].commands.typecheck = command;
  writeFileSync(configFile, JSON.stringify(config));
}

const typecheckScenario = (when = "the project's typecheck command runs", then = "it succeeds") => ({
  name: TYPECHECK,
  label: "new",
  given: [{ new_step: "the project is set up" }],
  when: [{ new_step: when }],
  then: [{ new_step: then }],
});
const otherNew = { name: "Greeting shouts", label: "new", given: [{ new_step: "the project is set up" }], when: [{ new_step: "the caller hails the project loudly" }], then: [{ new_step: "the shout is loud and clear" }] };
const proposal = (feature: string, list: unknown[]) => JSON.stringify({ feature, scenarios: list });
const noQuestions = JSON.stringify({ questions: [] });
const pass = JSON.stringify({ verdict: "pass", reasons: [] });

/** FR131: the job is recorded as already sent back once for untestable checks, so the unusable step-definition replies end it stuck with its checks kept. */
function alreadySentBackOnce(id: string): void {
  const file = join(jobsDir, `${id}.json`);
  const stored = JSON.parse(readFileSync(file, "utf-8"));
  stored.proposals[0].untestable_sent_back = { at: new Date().toISOString(), reasons: [] };
  writeFileSync(file, JSON.stringify(stored));
}

const isProposalRequest = (r: any) => r.format?.properties?.scenarios !== undefined;
const isStepRequest = (r: any) => JSON.stringify(r.messages).includes("features/job-") && !isProposalRequest(r);
const approve = async (id: string) => expect((await post(`/v1/jobs/${id}/approve`)).status).toBe(200);
const kinds = (job: any): string[] => job.events.map((e: any) => e.kind);

async function newJob(list: unknown[], second?: unknown[]): Promise<string> {
  replies.length = 0;
  replies.push(noQuestions, proposal("Project", list), pass);
  if (second) replies.push(proposal("Project again", second), pass);
  const job = (await (await post("/v1/jobs", { project: "tsdemo", request: "check the project" })).json()) as any;
  await waitForApproval(job.id, 1);
  return job.id;
}

describe("M63zzj: a new scenario that only runs a passing project command is relabelled up front", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "tsdemo", language: "typescript" });
  }, 480000);

  it("M63zzj-AC3 a typecheck-success scenario on a project that already typechecks is set to keeps_working before the first step_definitions request", async () => {
    setTypecheck("true");
    const id = await newJob([typecheckScenario(), otherNew]);
    const from = requests.length;
    alreadySentBackOnce(id);
    await approve(id);
    const job = await waitForStuck(id);
    const labels = Object.fromEntries(onDisk(id).approved_scenarios.proposal.scenarios.map((s: any) => [s.name, s.label]));
    expect(labels).toEqual({ [TYPECHECK]: "keeps_working", "Greeting shouts": "new" });
    const event = job.events.find((e: any) => e.kind === "checks_settled_by_command");
    expect(event).toBeDefined();
    expect(event.detail).toContain(TYPECHECK);
    expect(event.detail).toContain("true");
    expect(event.detail).toContain(SETTLED_LABEL_WHY);
    // The event is in place before the feature is written and before any step-definition call.
    expect(kinds(job).indexOf("checks_settled_by_command")).toBeLessThan(kinds(job).indexOf("feature_written"));
    const firstStep = requests.slice(from).find(isStepRequest);
    expect(firstStep).toBeDefined();
    const asked = JSON.stringify(firstStep.messages);
    expect(asked).toContain("@keeps_working");
    expect(asked).toMatch(/@keeps_working\\n\s+Scenario: Project typechecks successfully/);
    expect(onDisk(id).approved_scenarios.feature).toMatch(/@keeps_working\n\s+Scenario: Project typechecks successfully/);
    expect(onDisk(id).approved_scenarios.plain_text.text).toContain(`Scenario: ${TYPECHECK} (keeps working)`);
    expect(job.proposals.length).toBe(1);
  }, 600000);

  it("M63zzj-AC3 the same scenario on a project whose typecheck fails keeps its label", async () => {
    setTypecheck("false");
    const id = await newJob([typecheckScenario(), otherNew]);
    alreadySentBackOnce(id);
    await approve(id);
    const job = await waitForStuck(id);
    const labels = Object.fromEntries(onDisk(id).approved_scenarios.proposal.scenarios.map((s: any) => [s.name, s.label]));
    expect(labels).toEqual({ [TYPECHECK]: "new", "Greeting shouts": "new" });
    expect(kinds(job)).not.toContain("checks_settled_by_command");
  }, 600000);

  it("M63zzj-AC3 a typecheck command that cannot be started leaves the label", async () => {
    setTypecheck("/no/such/command-m63zzj");
    const id = await newJob([typecheckScenario(), otherNew]);
    alreadySentBackOnce(id);
    await approve(id);
    const job = await waitForStuck(id);
    expect(onDisk(id).approved_scenarios.proposal.scenarios[0].label).toBe("new");
    expect(kinds(job)).not.toContain("checks_settled_by_command");
  }, 600000);

  it("M63zzj-AC3 a scenario not of that form is not checked: its command is not run, its label stays new", async () => {
    // The command would pass and leave a marker file; nothing runs it, so the marker is never written.
    const marker = join(base, "typecheck-ran");
    setTypecheck(`touch ${marker}`);
    const render = typecheckScenario("the component renders", "it succeeds");
    const specific = { ...typecheckScenario("the project's typecheck command runs", 'it prints "ok"'), name: "Typecheck prints ok" };
    const id = await newJob([render, specific, otherNew]);
    alreadySentBackOnce(id);
    await approve(id);
    const job = await waitForStuck(id);
    expect(onDisk(id).approved_scenarios.proposal.scenarios.map((s: any) => s.label)).toEqual(["new", "new", "new"]);
    expect(kinds(job)).not.toContain("checks_settled_by_command");
    expect(Bun.file(marker).size).toBe(0);
    expect(await Bun.file(marker).exists()).toBe(false);
  }, 600000);

  it("M63zzj-AC4 when relabelling would leave no new scenario the checks are sent back as a mislabel, not taken on to step definitions", async () => {
    setTypecheck("true");
    const id = await newJob([typecheckScenario()], [otherNew]);
    const from = requests.length;
    await approve(id);
    const offered = await waitForApproval(id, 2);
    expect(offered.stuck ?? null).toBeNull();
    expect(kinds(offered)).toContain("checks_sent_back");
    expect(kinds(offered)).not.toContain("feature_written");
    expect(offered.model_calls.filter((c: any) => c.step === "step_definitions").length).toBe(0);
    const note = offered.proposals[1].sent_back;
    expect(note.reasons.length).toBe(1);
    expect(note.reasons[0].scenario).toBe(TYPECHECK);
    expect(note.reasons[0].sign).toBe("new_passed");
    expect(note.reasons[0].reason).toContain("typecheck");
    const asked = JSON.stringify(requests.slice(from).filter(isProposalRequest)[0].messages);
    expect(asked).toContain("typecheck");
    expect(offered.worktree).toBeNull();
  }, 600000);
});
