/**
 * M63zzv-T3 (FR167 (4), AC166): with `checkMenu` on, a job in a Python project is a menu job through the job API: the proposal is
 * picked from the Python menu, the fixed step file goes in as features/steps/ken_menu_steps.py, the red gate is decided by code (no
 * step definitions, no step definition review) and the job goes on to planning. Scripted model, real Python-kit project, real red gate.
 */
import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

const base = mkdtempSync(join(tmpdir(), "jobs-py-menu-"));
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
const server = createServer({
  ollama,
  port: 0,
  projects: { configFile },
  jobs: {
    checkMenu: true,
    scenarioReview: false,
    stepDefinitionReview: false,
    jobsDir: join(base, "jobs"),
    worktreesDir: join(base, "wt"),
    taskLimits: { taskWallMs: 600_000 },
  },
});
afterAll(() => server.stop(true));
const post = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth });
const postJson = (path: string, body: unknown) => fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: JSON.stringify(body) });
const get = async (path: string): Promise<any> => (await fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth })).json();

async function waitUntil(id: string, done: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 400000;
  for (;;) {
    const job = await get(`/v1/jobs/${id}`);
    if (done(job)) return job;
    if (Date.now() > deadline) throw new Error(`job ${job.state}/${job.stage} never reached ${what}: ${JSON.stringify(job.events.slice(-8))}`);
    await Bun.sleep(50);
  }
}

const pick = (phrase: string, ...args: string[]) => ({ phrase, args });
const kinds = (job: any): string[] => job.events.map((e: any) => e.kind);
const userText = (r: any): string => r.messages.map((m: any) => m.content).join("\n\n");
const scenario = (name: string, label: "new" | "keeps_working", then: { phrase: string; args: string[] }) => ({
  name,
  label,
  given: [pick("the project folder has a pyproject.toml")],
  when: [pick("I look at the project files")],
  then: [then],
});

describe("M63zzv-T3: a Python job takes the menu path (FR167 (4))", () => {
  it("setup: a ready Python project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "pydemo", language: "python" });
  }, 480000);

  it("the proposal is picked from the Python menu, the step file is the server's copy, the red gate is decided by code and the job goes on to planning", async () => {
    const proposal = JSON.stringify({
      feature: "Shout",
      scenarios: [
        scenario("The shout file is added", "new", pick('the file "{path}" exists', "src/shout.py")),
        scenario("The project file stays", "keeps_working", pick('the file "{path}" exists', "pyproject.toml")),
      ],
    });
    replies.push(JSON.stringify({ questions: [] }), proposal);
    const made = (await (await postJson("/v1/jobs", { project: "pydemo", request: "add a shout module" })).json()) as any;
    const offered = await waitUntil(made.id, (j) => {
      if (j.state === "stuck") throw new Error(`stuck: ${JSON.stringify(j.events)}`);
      return j.state === "waiting_for_you" && j.waiting_for === "approval" && j.proposals.length === 1;
    }, "approval");
    const proposalRequest = requests.filter((r) => typeof r.format === "object" && r.format?.properties?.scenarios)[0];
    expect(userText(proposalRequest)).toContain("The check menu");
    expect(userText(proposalRequest)).toContain("the project folder has a pyproject.toml");
    expect(userText(proposalRequest)).not.toContain("package.json");
    expect(proposalRequest.format.properties.not_checked).toBeDefined();
    expect(kinds(offered)).not.toContain("check_menu_not_available");

    const before = requests.length;
    expect((await post(`/v1/jobs/${made.id}/approve`)).status).toBe(200);
    // Frozen checks go on to planning; unscripted replies are "{}", so the job ends stuck at the plan.
    const job = await waitUntil(made.id, (j) => j.state === "stuck", "stuck after planning");
    expect(kinds(job)).toContain("checks_frozen");
    expect(kinds(job)).not.toContain("check_menu_not_available");
    const written = job.events.filter((e: any) => e.kind === "check_menu_written");
    expect(written).toHaveLength(1);
    expect(written[0].detail).toContain("features/steps/ken_menu_steps.py");
    expect(readFileSync(join(job.worktree.path, "features/steps/ken_menu_steps.py"), "utf8")).toBe(
      readFileSync(join(import.meta.dir, "..", "..", "check-menu", "python", "ken_menu_steps.py"), "utf8"),
    );
    const gates = job.events.filter((e: any) => e.kind === "red_gate").map((e: any) => e.detail);
    expect(gates.length).toBeGreaterThan(0);
    expect(gates[gates.length - 1]).toContain("passed");
    expect(job.model_calls.filter((c: any) => c.step === "step_definitions" || c.step === "step_definition_review")).toHaveLength(0);
    const after = requests.slice(before);
    expect(after.filter((r) => typeof r.format === "object" && r.format?.properties?.files)).toHaveLength(0);
    expect(after.filter((r) => typeof r.format === "object" && r.format?.properties?.scenarios)).toHaveLength(0);
  }, 600000);
});

describe("M63zzv-T4: a Python library phrase is keyed to its own keyword on the menu path", () => {
  it("a project phrase used under a keyword it is not defined under is refused with the reason, and the next valid picks are accepted", async () => {
    const steps = join(base, "root", "pydemo", "features", "steps");
    mkdirSync(steps, { recursive: true });
    writeFileSync(join(steps, "shop_steps.py"), 'from behave import given\n\n@given("the shop is open")\ndef step_shop_open(context):\n    pass\n');
    const refused = JSON.stringify({
      feature: "Shop",
      scenarios: [
        {
          name: "The shop opens",
          label: "new",
          given: [pick("the project folder has a pyproject.toml")],
          when: [pick("the shop is open")],
          then: [pick('the file "{path}" exists', "src/shop.py")],
        },
      ],
    });
    const valid = JSON.stringify({
      feature: "Shout",
      scenarios: [
        scenario("The shout file is added", "new", pick('the file "{path}" exists', "src/shout.py")),
        scenario("The project file stays", "keeps_working", pick('the file "{path}" exists', "pyproject.toml")),
      ],
    });
    replies.push(JSON.stringify({ questions: [] }), refused, valid);
    const start = requests.length;
    const made = (await (await postJson("/v1/jobs", { project: "pydemo", request: "add a shop module" })).json()) as any;
    const offered = await waitUntil(made.id, (j) => {
      if (j.state === "stuck") throw new Error(`stuck: ${JSON.stringify(j.events)}`);
      return j.state === "waiting_for_you" && j.waiting_for === "approval" && j.proposals.length === 1;
    }, "approval");
    const sent = requests.slice(start).filter((r) => typeof r.format === "object" && r.format?.properties?.scenarios);
    expect(sent).toHaveLength(2);
    expect(userText(sent[1])).toContain('"The shop opens"');
    expect(userText(sent[1])).toContain("not defined under When");
    expect(JSON.stringify(offered.proposals)).toContain("The shout file is added");
    expect(JSON.stringify(offered.proposals)).not.toContain("The shop opens");
  }, 600000);
});
