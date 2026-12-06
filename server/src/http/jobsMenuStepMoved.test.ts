/**
 * FR172 (4), AC171 (d): a menu job whose reply lists a Then step under When is accepted, the step is moved to Then, and the job records
 * one checks_menu_steps_moved event naming it (scripted model, through the job API).
 */
import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

const base = mkdtempSync(join(tmpdir(), "jobs-menu-moved-"));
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
afterAll(() => {
  onServer.stop(true);
});

const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const api = (port: number | undefined) => ({
  post: (path: string, body?: unknown) =>
    fetch(`http://127.0.0.1:${port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) }),
  get: async (path: string): Promise<any> => (await fetch(`http://127.0.0.1:${port}${path}`, { headers: auth })).json(),
});
const onApi = api(onServer.port);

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
const pick = (phrase: string, ...args: string[]) => ({ phrase, args });
const movedReply = JSON.stringify({
  feature: "Shout",
  scenarios: [
    {
      name: "The shout file is added",
      label: "new",
      given: [pick("the project folder has a package.json")],
      when: [pick("I look at the project files"), pick("the file {string} exists", "src/shout.ts")],
      then: [pick("package.json has the script {string}", "typecheck")],
    },
  ],
});
const PASS_REVIEW = JSON.stringify({ verdict: "pass", reasons: [] });

describe("FR172 (4): a moved menu step is recorded by the job", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("a Then step listed under When is accepted at once, moved to Then, with one event naming it", async () => {
    on.replies.length = 0;
    on.replies.push(JSON.stringify({ questions: [] }), movedReply, PASS_REVIEW);
    const made = (await (await onApi.post("/v1/jobs", { project: "demo", request: "add a shout module" })).json()) as any;
    const job = await waitForApproval(onApi.get, made.id);
    expect(job.model_calls.filter((c: any) => c.step === "proposal").map((c: any) => c.outcome)).toEqual(["ok"]);
    const sc = job.proposals[0].proposal.scenarios[0];
    expect(sc.when.map((s: any) => s.phrase)).toEqual(["I look at the project files"]);
    expect(sc.then.map((s: any) => s.phrase)).toEqual(["package.json has the script {string}", "the file {string} exists"]);
    const events = job.events.filter((e: any) => e.kind === "checks_menu_steps_moved");
    expect(events).toHaveLength(1);
    expect(events[0].detail).toContain('the file "src/shout.ts" exists');
    expect(events[0].detail).toContain("from When to Then");
  }, 240000);
});
