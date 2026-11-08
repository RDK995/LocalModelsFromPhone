import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M63zzk / FR157 part 2: an approved new scenario that only runs a passing typecheck command is not settled keeps_working when a Given
 * names a quoted project file the untouched worktree lacks (the job creates it). Through the server API with a scripted fake Ollama and
 * a real temp project. Scenario review is on; the step-definition review is off.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-settled-missing-file-"));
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

const typecheckScenario = (given = "the project is set up") => ({
  name: TYPECHECK,
  label: "new",
  given: [{ new_step: given }],
  when: [{ new_step: "the project's typecheck command runs" }],
  then: [{ new_step: "it succeeds" }],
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


describe("M63zzk: a typecheck-success scenario whose Given names a missing file is not settled", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "tsdemo", language: "typescript" });
  }, 480000);

  async function run(given: string): Promise<{ job: any; id: string; ran: boolean }> {
    const marker = join(base, `typecheck-ran-${Math.random().toString(36).slice(2)}`);
    setTypecheck(`touch ${marker}`);
    const id = await newJob([typecheckScenario(given), otherNew]);
    alreadySentBackOnce(id);
    await approve(id);
    const job = await waitForStuck(id);
    return { job, id, ran: await Bun.file(marker).exists() };
  }
  const label = (id: string) => onDisk(id).approved_scenarios.proposal.scenarios[0].label;

  it("M63zzk-AC3 a Given naming a quoted file missing from the worktree keeps the label new, with no event and no command run", async () => {
    const { job, id, ran } = await run('the project contains "src/main.tsx" and "src/App.tsx"');
    expect(label(id)).toBe("new");
    expect(kinds(job)).not.toContain("checks_settled_by_command");
    expect(ran).toBe(false);
  }, 600000);

  it("M63zzk-AC3 a Given naming one existing and one missing file is still skipped", async () => {
    const { job, id, ran } = await run('the project contains "package.json" and "src/nowhere.tsx"');
    expect(label(id)).toBe("new");
    expect(kinds(job)).not.toContain("checks_settled_by_command");
    expect(ran).toBe(false);
  }, 600000);

  it("M63zzk-AC3 a Given naming only an existing file is still settled keeps_working", async () => {
    const { job, id, ran } = await run('the project contains "package.json"');
    expect(label(id)).toBe("keeps_working");
    const event = job.events.find((e: any) => e.kind === "checks_settled_by_command");
    expect(event).toBeDefined();
    expect(event.detail).toContain(SETTLED_LABEL_WHY);
    expect(ran).toBe(true);
  }, 600000);

  it("M63zzk-AC3 a Given naming no file is still settled keeps_working", async () => {
    const { job, id, ran } = await run("the project is set up");
    expect(label(id)).toBe("keeps_working");
    expect(kinds(job)).toContain("checks_settled_by_command");
    expect(ran).toBe(true);
  }, 600000);
});
