import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M63zzzt-AC3 (FR190 (3), AC189 (d)): accepting run nclx53's plan reply through the job API saves the whole-project scenario on the
 * last task (one plan_normalised event) and records no plan_files_added for the scoped package name "@vitejs/plugin-react".
 */

const base = mkdtempSync(join(tmpdir(), "jobs-plan-project-command-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const fixture = JSON.parse(
  readFileSync(join(import.meta.dir, "../../fixtures/plan-replies/replies/2026-11-10T03-08-17-369Z-nclx53__11d616ef__plan-1.json"), "utf8"),
) as { reply: string };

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

const S1 = "React and Vite dependencies are declared in package.json";
const S2 = "Entry point files exist and the project builds successfully";
const hasPackageJson = { phrase: "the project folder has a package.json", args: [] };
const proposal = JSON.stringify({
  feature: "Vite and React project",
  scenarios: [
    {
      name: S1,
      given: [hasPackageJson],
      when: [{ phrase: "I read the project's package.json", args: [] }],
      then: ["react", "react-dom", "@vitejs/plugin-react"].map((name) => ({ phrase: "package.json lists the package {string}", args: [name] })),
    },
    {
      name: S2,
      given: [hasPackageJson],
      when: [{ phrase: "I run the project command {string}", args: ["bun run build"] }],
      then: [{ phrase: "the command succeeded", args: [] }],
    },
  ],
});

describe("a whole-project command scenario goes to the last task and a package name is not a file (M63zzzt)", () => {
  it("setup: a ready TypeScript project without index.html or src/main.tsx", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    const dir = join(base, "root", "demo");
    expect(existsSync(join(dir, "index.html"))).toBe(false);
    expect(existsSync(join(dir, "src/main.tsx"))).toBe(false);
  }, 240000);

  it("M63zzzt-AC3 (d): run nclx53's plan reply is saved with the build scenario on task 3 only, one move event, and no plan_files_added for the package", async () => {
    const api = serverWith("nclx53");
    replies.length = 0;
    replies.push(JSON.stringify({ questions: [] }), proposal);
    const created = (await (await api.post("/v1/jobs", { project: "demo", request: "set up a Vite and React app" })).json()) as any;
    await waitUntil(api, created.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
    replies.push(fixture.reply);
    requests.length = 0;
    expect((await api.post(`/v1/jobs/${created.id}/approve`)).status).toBe(200);
    const job = await waitUntil(api, created.id, (j) => j.plan !== null || j.state === "stuck", "a saved plan");
    const stop = await api.post(`/v1/jobs/${created.id}/stop`);
    if (stop.status === 200) await waitUntil(api, created.id, (j) => j.state === "stopped" || j.state === "stuck" || j.state === "ready_for_sign_off", "an ended job");

    expect(job.plan).not.toBeNull();
    expect(job.plan.tasks.length).toBe(3);
    expect(job.plan.tasks.map((t: any) => t.scenarios.includes(S2))).toEqual([false, false, true]);
    expect(job.plan.tasks[2].scenarios).toEqual([S2]);
    const moves = job.events.filter(
      (e: any) =>
        e.kind === "plan_normalised" &&
        e.detail.includes(`Scenario "${S2}" moved from task 1 to task 3 (it runs a whole-project command)`),
    );
    expect(moves.length).toBe(1);
    const added = job.events.filter((e: any) => e.kind === "plan_files_added");
    expect(added.some((e: any) => String(e.detail).includes("@vitejs/plugin-react"))).toBe(false);
    expect(job.plan.tasks.some((t: any) => t.files.some((f: string) => f.includes("@vitejs/plugin-react")))).toBe(false);
  }, 240000);
});
