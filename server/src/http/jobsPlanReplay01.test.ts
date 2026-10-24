import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

// M51zz-AC3 (AC65 a): replay M51zy job 01's recorded model exchange; the two recorded plans leave keeps_working
// uncovered, and the third planning request (new in M51zz) names keeps_working with its label and the coverage rule.
const base = mkdtempSync(join(tmpdir(), "jobs-plan-replay01-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: string[] = [];
// FR88 trap (4): the recorded TypeScript step definitions keep module-level state with no Before hook. Serve each recorded
// step-definition reply with a Before reset of those variables added (the record file itself is unchanged).
const withStateReset = (call: { step: string; reply: string }): string => {
  if (call.step !== "step_definitions") return call.reply;
  const parsed = JSON.parse(call.reply);
  for (const file of parsed.files ?? []) {
    if (!String(file.path).endsWith(".ts")) continue;
    const lets = [...(file.content as string).matchAll(/^let (\w+)(?:: [^=;]+?)?(?: = ([^;]*))?;$/gm)];
    if (lets.length === 0) continue;
    const lastEnd = lets[lets.length - 1].index! + lets[lets.length - 1][0].length;
    const resets = lets.map((m) => `  ${m[1]} = ${m[2] ?? "undefined"};`).join("\n");
    const withImport = (file.content as string).replace(/import \{ ([^}]*) \} from "@cucumber\/cucumber"/, (_all, names) => `import { Before, ${names} } from "@cucumber/cucumber"`);
    const shift = withImport.length - (file.content as string).length;
    file.content = `${withImport.slice(0, lastEnd + shift)}\n\nBefore(() => {\n${resets}\n});${withImport.slice(lastEnd + shift)}`;
  }
  return JSON.stringify(parsed);
};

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
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (job.state === state) return job;
    if (job.state === "stuck" && state !== "stuck") throw new Error(`job went stuck: ${JSON.stringify(job.stuck)}`);
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}, wanted ${state}`);
    await Bun.sleep(20);
  }
}

describe("M51zz-AC3: job 01's M51zy model exchange replayed through the server", () => {
  const project = "plan-replay-typescript";
  it("setup: a ready TypeScript project for the replay", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root-replay"), projects: [] }));
    await createProject(configFile, { name: project, language: "typescript" });
  }, 240000);

  it("M51zz-AC3: a third plan attempt follows the two recorded plans, and its request names keeps_working with the coverage rule", async () => {
    const recordPath = join(import.meta.dir, "..", "..", "..", ".harness", "evidence", "M51zy", "records", "01-ts-farewell.json");
    const record = JSON.parse(readFileSync(recordPath, "utf8"));
    const calls: any[] = record.model_calls;
    // Reviews are switched off in this server, so serve every recorded reply except the two review steps, in recorded order.
    const served = calls.filter((c) => c.step !== "scenario_review" && c.step !== "step_definition_review");
    expect(served.map((c) => c.step)).toEqual(["questions", "proposal", "proposal", "step_definitions", "plan", "plan"]);

    // Phase 1: questions + proposals, then the owner approves; phase 2: step definitions + the two recorded plans.
    requests.length = 0;
    replies.length = 0;
    replies.push(...served.slice(0, 3).map(withStateReset));
    const created = (await (await post("/v1/jobs", { project, request: record.request })).json()) as any;
    await waitFor(created.id, "waiting_for_you");
    replies.push(...served.slice(3).map(withStateReset)); // the third plan call gets the fake's default "{}" (an unusable plan)
    requests.length = 0;
    expect((await post(`/v1/jobs/${created.id}/approve`)).status).toBe(200);
    const done = await waitFor(created.id, "stuck");

    // The two recorded plans are rejected for leaving keeps_working uncovered.
    const rejected = done.events.filter((e: any) => e.kind === "plan_rejected");
    expect(rejected.length).toBeGreaterThanOrEqual(2);
    expect(rejected[0].detail).toContain("attempt 1");
    expect(rejected[1].detail).toContain("attempt 2");
    expect(rejected[1].detail).toContain('The approved scenario "keeps_working" is not covered by any task');

    // (a) a third plan call was made.
    const planCalls = done.model_calls.filter((c: any) => c.step === "plan");
    expect(planCalls).toHaveLength(3);
    const planRequests = requests.filter((r) => r.format?.properties?.tasks);
    expect(planRequests).toHaveLength(3);

    // (b) + (c) the third planning request names keeps_working with its label and states the coverage rule.
    const third = planRequests[2].messages.at(-1).content as string;
    expect(third).toContain('"keeps_working" (keeps working)');
    expect(third).toContain("Every approved scenario, with its label:");
    expect(third).toContain('Each one, the "keeps working" scenarios included, must be listed under at least one task, using its exact name.');
    expect(planRequests[2].messages[0].content).toContain("Every approved scenario must be named by at least one task");
  }, 300000);
});
