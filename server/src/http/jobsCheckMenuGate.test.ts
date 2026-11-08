/**
 * M63zzq-T4 (FR163 (5), (7), AC161 (d)): the red gate on a menu job is decided by code, the task ladder skips the locked-check rung for
 * a menu job, and a project with no menu (Python until M63zzv) or a job with `checkMenu` off takes today's path. Through the job API with
 * a scripted model, real kit projects, the real red gate and the real checks. The scenario and step-definition reviews are off.
 *
 * The planted menu defect: the menu step file is the server's copy (the server rewrites it), so the defect is planted as a project
 * library Then step (offered to the menu proposal like any library phrase) that throws a TypeError, the class of failure a menu
 * defect would show: a Then failing with an error that is not an assertion.
 */
import { describe, it, expect, afterAll } from "bun:test";
import { spawnSync } from "child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import type { TaskLimits } from "../jobs/jobs";

const base = mkdtempSync(join(tmpdir(), "jobs-menu-gate-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);
setValidToken("t");
const configFile = join(base, "projects.json");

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

const realLog = console.log;
console.log = (...args: unknown[]) => {
  try {
    if (JSON.parse(String(args[0]))?.event === "job_model_call") return;
  } catch {}
  realLog(...args);
};
afterAll(() => {
  console.log = realLog;
});

const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const servers: Array<ReturnType<typeof createServer>> = [];
afterAll(() => servers.forEach((s) => s.stop(true)));
function serverWith(name: string, checkMenu: boolean, limits: TaskLimits = {}) {
  const server = createServer({
    ollama,
    port: 0,
    projects: { configFile },
    jobs: {
      checkMenu,
      scenarioReview: false,
      stepDefinitionReview: false,
      jobsDir: join(base, `jobs-${name}`),
      worktreesDir: join(base, `wt-${name}`),
      taskLimits: { taskWallMs: 600_000, ...limits },
    },
  });
  servers.push(server);
  return {
    post: (path: string, body?: unknown) =>
      fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) }),
    get: async (path: string): Promise<any> => (await fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth })).json(),
  };
}
type Api = ReturnType<typeof serverWith>;

async function waitUntil(api: Api, id: string, done: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 400000;
  for (;;) {
    const job = await api.get(`/v1/jobs/${id}`);
    if (done(job)) return job;
    if (Date.now() > deadline) throw new Error(`job ${job.state}/${job.stage} never reached ${what}: ${JSON.stringify(job.events.slice(-8))}`);
    await Bun.sleep(50);
  }
}
const waitForApproval = (api: Api, id: string, proposals: number) =>
  waitUntil(api, id, (j) => {
    if (j.state === "stuck") throw new Error(`stuck: ${JSON.stringify(j.events)}`);
    return j.state === "waiting_for_you" && j.waiting_for === "approval" && j.proposals.length === proposals;
  }, `approval of proposal ${proposals}`);
const waitForStuck = (api: Api, id: string) => waitUntil(api, id, (j) => j.state === "stuck", "stuck");

const git = (cwd: string, ...args: string[]): string => {
  const r = spawnSync("git", args, { cwd, encoding: "utf8" });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")} failed: ${r.stderr}`);
  return r.stdout;
};
const commitInProject = (folder: string, path: string, content: string) => {
  mkdirSync(join(folder, path, ".."), { recursive: true });
  writeFileSync(join(folder, path), content);
  git(folder, "add", path);
  git(folder, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", `test: add ${path}`);
};

const pick = (phrase: string, ...args: string[]) => ({ phrase, args });
const HAS_PACKAGE = pick("the project folder has a package.json");
const LOOK = pick("I look at the project files");
const READ = pick("I read the project's package.json");
const scenario = (name: string, label: "new" | "keeps_working", then: { phrase: string; args: string[] }, when = LOOK) => ({ name, label, given: [HAS_PACKAGE], when: [when], then: [then] });
const SHOUT_ADDED = scenario("The shout file is added", "new", pick("the file {string} exists", "src/shout.ts"));
const TYPECHECK_STAYS = scenario("The typecheck script stays", "keeps_working", pick("package.json has the script {string}", "typecheck"), READ);
const reply = (...scenarios: unknown[]) => JSON.stringify({ feature: "Shout", scenarios });
const noQuestions = JSON.stringify({ questions: [] });
const kinds = (job: any): string[] => job.events.map((e: any) => e.kind);
const calls = (job: any, step: string) => job.model_calls.filter((c: any) => c.step === step).length;
const proposalRequests = () => requests.filter((r) => typeof r.format === "object" && r.format?.properties?.scenarios);
const userText = (r: any): string => r.messages.map((m: any) => m.content).join("\n\n");

async function newJob(api: Api, project: string, proposal: string, request = "add a shout module"): Promise<string> {
  replies.length = 0;
  replies.push(noQuestions, proposal);
  const made = (await (await api.post("/v1/jobs", { project, request })).json()) as any;
  await waitForApproval(api, made.id, 1);
  return made.id;
}

const menu = serverWith("menu", true);
const off = serverWith("off", false);
let plantedFolder = "";

describe("M63zzq-T4: the red gate on a menu job is decided by code (FR163 (5), (7))", () => {
  it("setup: ready TypeScript and Python projects; one TypeScript project with a library Then that throws a TypeError", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    await createProject(configFile, { name: "planted", language: "typescript" });
    await createProject(configFile, { name: "pydemo", language: "python" });
    plantedFolder = join(base, "root", "planted");
    commitInProject(
      plantedFolder,
      "features/steps/planted.steps.ts",
      'import { Then } from "@cucumber/cucumber";\n\nThen("the shout is ready", () => {\n  throw new TypeError("planted defect: not an assertion");\n});\n',
    );
  }, 480000);

  it("M63zzq-AC4 (relabel): a new check passing before the work becomes keeps_working, a keeps_working check failing at a Then becomes new, and the gate runs again and passes", async () => {
    const packageThere = scenario("The package file is there", "new", pick("the file {string} exists", "package.json"));
    const notesAdded = scenario("The notes file is added", "keeps_working", pick("the file {string} exists", "NOTES.md"));
    const id = await newJob(menu, "demo", reply(SHOUT_ADDED, packageThere, notesAdded));
    const before = requests.length;
    expect((await menu.post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    // Frozen checks go on to planning; unscripted replies are "{}", so the job ends stuck at the plan.
    const job = await waitUntil(menu, id, (j) => j.state === "stuck", "stuck after planning");
    expect(kinds(job)).toContain("checks_frozen");

    const relabelled = job.events.filter((e: any) => e.kind === "checks_relabelled");
    expect(relabelled).toHaveLength(1);
    expect(relabelled[0].detail).toContain('"The package file is there" set to keeps_working');
    expect(relabelled[0].detail).toContain('"The notes file is added" set to new');
    const labels = Object.fromEntries(job.approved_scenarios.proposal.scenarios.map((s: any) => [s.name, s.label]));
    expect(labels).toEqual({ "The shout file is added": "new", "The package file is there": "keeps_working", "The notes file is added": "new" });
    expect(job.approved_scenarios.feature).toContain("@keeps_working\n  Scenario: The package file is there");
    expect(job.approved_scenarios.feature).not.toContain("@keeps_working\n  Scenario: The notes file is added");
    expect(job.approved_scenarios.plain_text.text).toContain("Scenario: The package file is there (keeps working)");
    expect(job.approved_scenarios.plain_text.text).toContain("Scenario: The notes file is added (new)");
    const gates = job.events.filter((e: any) => e.kind === "red_gate").map((e: any) => e.detail);
    expect(gates).toHaveLength(2);
    expect(gates[0]).toContain("failed");
    expect(gates[1]).toContain("passed");
    // No model call between the approval and the plan.
    const after = requests.slice(before);
    expect(after.filter((r) => typeof r.format === "object" && (r.format?.properties?.scenarios || r.format?.properties?.files))).toHaveLength(0);
    expect(git(job.worktree.path, "show", `${job.frozen_checks.commit}:features/job-${id}.feature`)).toBe(job.approved_scenarios.feature);
  }, 400000);

  it("M63zzq-AC4 (send-back): every new check passing sends the checks back through the mislabel send-back; at the cap the job is stuck naming it", async () => {
    const passing = (n: number) => scenario(`The package file is there ${n}`, "new", pick("the file {string} exists", "package.json"));
    const id = await newJob(menu, "demo", reply(passing(1), TYPECHECK_STAYS));
    for (const n of [2, 3]) {
      replies.push(reply(passing(n), TYPECHECK_STAYS));
      expect((await menu.post(`/v1/jobs/${id}/approve`)).status).toBe(200);
      const offered = await waitForApproval(menu, id, n);
      const sent = offered.events.filter((e: any) => e.kind === "checks_sent_back");
      expect(sent).toHaveLength(n - 1);
      expect(sent[n - 2].detail).toContain(`The package file is there ${n - 1}`);
      expect(sent[n - 2].detail).toContain("passed. It must fail first.");
      expect(offered.events.filter((e: any) => e.kind === "checks_relabelled")).toHaveLength(0);
    }
    const proposalsBefore = proposalRequests().length;
    expect((await menu.post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const job = await waitForStuck(menu, id);
    expect(job.stuck.reason).toBe('The checks were sent back 2 times for mislabelled scenarios and scenario "The package file is there 3" still passes before the work although marked new.');
    expect(job.stuck.failing_check).toBe("red_gate");
    expect(proposalRequests().length).toBe(proposalsBefore);
    expect(calls(job, "step_definitions")).toBe(0);
  }, 400000);

  it("M63zzq-AC4 (no pick can fix it): a Then failing with a non-assertion error (planted defect) makes the job stuck at once with no further model call", async () => {
    const id = await newJob(menu, "planted", reply(scenario("The shout is ready", "new", pick("the shout is ready"))));
    const before = requests.length;
    expect((await menu.post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const job = await waitForStuck(menu, id);
    expect(requests.length).toBe(before);
    expect(kinds(job)).not.toContain("checks_sent_back");
    expect(kinds(job)).not.toContain("checks_relabelled");
    expect(job.stuck.failing_check).toBe("red_gate");
    expect(job.stuck.reason).toContain('Then step "the shout is ready" failed with an error that is not an assertion failure');
    expect(job.stuck.reason).toContain("no choice of checks can fix");
    expect(job.events.filter((e: any) => e.kind === "red_gate")).toHaveLength(1);
  }, 400000);

  it("M63zzq-AC4 (no pick can fix it): a compile error (the project's typecheck failing before the work) makes the job stuck at once with no further model call", async () => {
    commitInProject(plantedFolder, "src/broken.ts", "export const broken: number = \"not a number\";\n");
    const id = await newJob(menu, "planted", reply(SHOUT_ADDED, TYPECHECK_STAYS));
    const before = requests.length;
    expect((await menu.post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const job = await waitForStuck(menu, id);
    expect(requests.length).toBe(before);
    expect(kinds(job)).not.toContain("checks_sent_back");
    expect(job.stuck.failing_check).toBe("red_gate");
    expect(job.stuck.reason).toContain("The typecheck failed");
    expect(job.stuck.reason).toContain("no choice of checks can fix");
  }, 400000);

  it("M63zzq-AC4 (ladder): a menu job's task failing the same scenario on attempts 2 and 3 skips the locked-check send-back and goes to the split", async () => {
    const api = serverWith("ladder", true, { taskTurnCap: 2, taskAttemptCap: 4 });
    const id = await newJob(api, "demo", reply(SHOUT_ADDED, TYPECHECK_STAYS));
    const finish = JSON.stringify({ action: "finish", summary: "done" });
    const task = (goal: string) => ({ goal, files: ["src/shout.ts"], unit_test_command: "bun test", scenarios: ["The shout file is added", "The typecheck script stays"] });
    replies.push(
      JSON.stringify({ tasks: [task("add the shout module")] }),
      finish, finish, // attempt 1
      finish, finish, // attempt 2: retry with the failure output
      finish, finish, // attempt 3: fresh retry, the same scenario fails
      JSON.stringify({ tasks: [task("add an empty shout module"), task("fill in the shout module")] }), // the split
    );
    expect((await api.post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const job = await waitForStuck(api, id);
    const k = kinds(job);
    expect(k).toContain("checks_frozen");
    expect(k).not.toContain("step_definitions_sent_back");
    expect(job.locked_check_send_backs ?? []).toEqual([]);
    expect(calls(job, "step_definitions")).toBe(0);
    const skipped = job.events.filter((e: any) => e.kind === "task_locked_checks_skipped");
    expect(skipped).toHaveLength(1);
    expect(skipped[0].detail).toContain('"The shout file is added"');
    expect(skipped[0].detail).toContain("menu job");
    expect(k.indexOf("task_retry_fresh")).toBeLessThan(k.indexOf("task_locked_checks_skipped"));
    expect(k.indexOf("task_locked_checks_skipped")).toBeLessThan(k.indexOf("task_split"));
    expect(job.task_splits).toHaveLength(1);
  }, 400000);

  it("M63zzq-AC4 (unchanged): a Python job with checkMenu on records check_menu_not_available and takes today's path; a TypeScript job with checkMenu off records nothing new", async () => {
    const pyReply = JSON.stringify({
      feature: "Greeting",
      scenarios: [{ name: "Shout at Ann", label: "new", given: [{ phrase: 'the name "{name}"', args: ["Ann"] }], when: [{ phrase: "I greet them", args: [] }], then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }] }],
    });
    const from = requests.length;
    const py = await newJob(menu, "pydemo", pyReply, "shout at people");
    const pyJob = await menu.get(`/v1/jobs/${py}`);
    const events = pyJob.events.filter((e: any) => e.kind === "check_menu_not_available");
    expect(events).toHaveLength(1);
    expect(events[0].detail).toContain("python");
    const pyProposal = requests.slice(from).filter((r) => typeof r.format === "object" && r.format?.properties?.scenarios)[0];
    expect(userText(pyProposal)).not.toContain("The check menu");
    expect(pyProposal.format.properties.not_checked).toBeUndefined();
    expect(pyJob.proposals[0].proposal.scenarios[0].then[0]).toEqual({ new_step: 'the greeting shouts "HELLO, ANN!"' });

    const tsReply = JSON.stringify({
      feature: "Greeting",
      scenarios: [{ name: "Shout at Ann", label: "new", given: [pick("the name {string}", "Ann")], when: [pick("I greet them")], then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }] }],
    });
    const tsFrom = requests.length;
    const ts = await newJob(off, "demo", tsReply, "shout at people");
    const tsJob = await off.get(`/v1/jobs/${ts}`);
    expect(kinds(tsJob)).not.toContain("check_menu_not_available");
    const tsProposal = requests.slice(tsFrom).filter((r) => typeof r.format === "object" && r.format?.properties?.scenarios)[0];
    expect(userText(tsProposal)).not.toContain("The check menu");
    expect(tsJob.proposals[0].proposal.scenarios[0].then[0]).toEqual({ new_step: 'the greeting shouts "HELLO, ANN!"' });
  }, 400000);
});
