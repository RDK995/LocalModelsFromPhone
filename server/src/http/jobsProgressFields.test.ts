import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * FR93 / M51zzzg-AC2: GET /v1/jobs/{id} serves every record field the phone's progress commentary
 * (mobile/src/ui/jobProgress.ts) reads.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-progress-fields-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

/** Must list every JobView field mobile/src/ui/jobProgress.ts reads. */
const COMMENTARY_FIELDS = [
  "state", "stage", "current_task", "plan", "created_at", "updated_at", "events", "checks", "questions", "proposals",
  "package_requests", "library_step_requests", "library_step_refusals", "task_question", "task_splits",
  "locked_check_send_backs", "decisions",
];

const QUESTIONS = '{"questions":[{"text":"Which greeting?","options":[{"label":"Hello","suggested":true},{"label":"Hi","suggested":false}]}]}';
const fakeOllama = {
  chat: (request: any) =>
    (async function* () {
      const first = request.format?.properties?.questions !== undefined;
      yield { message: { role: "assistant", content: first ? QUESTIONS : "{}" }, done: true };
    })(),
} as unknown as OllamaStateClient;

const configFile = join(base, "projects.json");
setValidToken("t");
const server = createServer({
  ollama: fakeOllama,
  port: 0,
  projects: { configFile },
  jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, "jobs"), worktreesDir: join(base, "worktrees"), taskLimits: { taskAttemptCap: 1 } },
});
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };

describe("job record serves the commentary fields (FR93, AC2)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M51zzzg-AC2: GET /v1/jobs/{id} has every field the commentary reads", async () => {
    const created = (await (await fetch(url("/v1/jobs"), { method: "POST", headers: auth, body: JSON.stringify({ project: "demo", request: "shout at people" }) })).json()) as any;
    let record: any = null;
    const deadline = Date.now() + 20000;
    for (;;) {
      const res = await fetch(url(`/v1/jobs/${created.id}`), { headers: auth });
      expect(res.status).toBe(200);
      record = await res.json();
      if (record.state === "waiting_for_you" || Date.now() > deadline) break;
      await Bun.sleep(50);
    }
    for (const key of COMMENTARY_FIELDS) expect(Object.keys(record)).toContain(key);
    expect(Array.isArray(record.events)).toBe(true);
    expect(record.events.length).toBeGreaterThan(0);
    expect(typeof record.events[0].at).toBe("string");
    expect(typeof record.events[0].kind).toBe("string");
    for (const key of ["checks", "questions", "proposals", "package_requests", "library_step_requests", "library_step_refusals", "task_splits", "locked_check_send_backs", "decisions"]) {
      expect(Array.isArray(record[key])).toBe(true);
    }
  }, 240000);
});
