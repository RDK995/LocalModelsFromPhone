import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M63zzzv-AC3 (FR192 (3)): accepting run j39xin's plan reply through the job API saves the dev-script scenario on a task that lists
 * package.json, with a plan_files_added event. The approved scenarios are the fixture's (the run's own, job e090e5e9).
 */

const base = mkdtempSync(join(tmpdir(), "jobs-plan-checked-files-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const fixture = JSON.parse(
  readFileSync(join(import.meta.dir, "../../fixtures/plan-replies/replies/2026-11-10T07-02-53-766Z-j39xin__e090e5e9__plan-1.json"), "utf8"),
) as { reply: string; context: { approved_scenarios: unknown[] } };

const replies: string[] = [];
const fakeOllama = {
  chat: () => {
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

const configFile = join(base, "projects.json");
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const servers: Array<ReturnType<typeof createServer>> = [];
afterAll(() => servers.forEach((s) => s.stop(true)));

function serverWith(name: string) {
  const server = createServer({
    ollama: fakeOllama,
    port: 0,
    projects: { configFile },
    jobs: { scenarioReview: false, stepDefinitionReview: false, checkMenu: true, jobsDir: join(base, `jobs-${name}`), worktreesDir: join(base, `wt-${name}`), taskLimits: { clock: () => 0, taskTurnCap: 1, taskWallMs: 600_000 } },
  });
  servers.push(server);
  return {
    post: (path: string, body?: unknown) =>
      fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) }),
    get: (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth }),
  };
}
type Api = ReturnType<typeof serverWith>;

async function waitUntil(api: Api, id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 90000;
  for (;;) {
    const job = (await (await api.get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what} ${JSON.stringify([job.events.slice(-4), job.model_calls.slice(-3)])}`);
    await Bun.sleep(50);
  }
}

const DEV = "Vite and React dependencies are declared with a dev script";
const proposal = JSON.stringify({ feature: "Vite and React project", scenarios: fixture.context.approved_scenarios });

describe("a checked file stays on the task that lists it, no scenario move (M63zzzv)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M63zzzv-AC3: run j39xin's plan reply is saved with the dev-script scenario on tasks 1 and 2, task 1 listing package.json", async () => {
    const api = serverWith("j39xin");
    replies.length = 0;
    replies.push(JSON.stringify({ questions: [] }), proposal);
    const created = (await (await api.post("/v1/jobs", { project: "demo", request: "set up a Vite and React app" })).json()) as any;
    await waitUntil(api, created.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
    replies.push(fixture.reply);
    expect((await api.post(`/v1/jobs/${created.id}/approve`)).status).toBe(200);
    const job = await waitUntil(api, created.id, (j) => j.plan !== null || j.state === "stuck", "a saved plan");
    const stop = await api.post(`/v1/jobs/${created.id}/stop`);
    if (stop.status === 200) await waitUntil(api, created.id, (j) => j.state === "stopped" || j.state === "stuck" || j.state === "ready_for_sign_off", "an ended job");

    expect(job.plan).not.toBeNull();
    const holders = job.plan.tasks.filter((t: any) => t.scenarios.includes(DEV));
    expect(holders.length).toBe(2);
    expect(holders[0].files).toContain("package.json");
    expect(job.plan.tasks.indexOf(holders[0]) + 1).toBe(1);
    const added = job.events.filter((e: any) => e.kind === "plan_files_added");
    expect(added.some((e: any) => String(e.detail).includes("package.json added to task 2"))).toBe(false);
  }, 240000);
});
