import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * FR94 / M51zzzf-AC3: GET /v1/jobs/{id}/live gives a job's live AI words. While a fake model call is part-way through its
 * chunks the route holds exactly the words that have arrived and says a call is in flight; after the call it still holds
 * those words and says no call is in flight. The record itself carries none of it.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-live-route-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const CHUNK_1 = '{"questions":[';
const CHUNK_2 = '{"text":"Which greeting?",';
const CHUNK_3 = '"options":[{"label":"Hello","suggested":true},{"label":"Hi","suggested":false}]}]}';
const WHOLE_REPLY = CHUNK_1 + CHUNK_2 + CHUNK_3;

let release: () => void = () => {};
const gate = new Promise<void>((resolve) => (release = resolve));
let reachedGate: () => void = () => {};
const atGate = new Promise<void>((resolve) => (reachedGate = resolve));

const fakeOllama = {
  chat: (request: any) => {
    // only the first call (the questions call of the job) is streamed; the job stops at its questions
    const first = request.format?.properties?.questions !== undefined;
    return (async function* () {
      if (!first) {
        yield { message: { role: "assistant", content: "{}" }, done: true };
        return;
      }
      yield { message: { role: "assistant", content: CHUNK_1 }, done: false };
      yield { message: { role: "assistant", content: CHUNK_2 }, done: false };
      reachedGate();
      await gate;
      yield { message: { role: "assistant", content: CHUNK_3 }, done: true };
    })();
  },
} as unknown as OllamaStateClient;

const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
const worktreesDir = join(base, "worktrees");
setValidToken("t");
const server = createServer({
  ollama: fakeOllama,
  port: 0,
  projects: { configFile },
  jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir, taskLimits: { taskAttemptCap: 1 } },
});
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const get = (path: string, headers: Record<string, string> = auth) => fetch(url(path), { headers });

describe("job live words route (FR94, AC3)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M51zzzf-AC3: the live route holds the words so far while paused, then the whole words after the call", async () => {
    const created = (await (await fetch(url("/v1/jobs"), { method: "POST", headers: auth, body: JSON.stringify({ project: "demo", request: "shout at people" }) })).json()) as any;
    const id = created.id as string;
    expect(id).toBeTruthy();

    // paused: the call has sent its first two chunks and waits at the gate
    await atGate;
    let paused: any = null;
    const deadline = Date.now() + 2000;
    for (;;) {
      const res = await get(`/v1/jobs/${id}/live`);
      expect(res.status).toBe(200);
      const body = (await res.json()) as any;
      if (body.words === CHUNK_1 + CHUNK_2 || Date.now() > deadline) {
        paused = body;
        break;
      }
      await Bun.sleep(20);
    }
    expect(paused).toEqual({ job_id: id, in_flight: true, step: "questions", words: CHUNK_1 + CHUNK_2 });

    // released: the call ends and the route still holds its whole words, with no call in flight
    release();
    let ended: any = null;
    const endDeadline = Date.now() + 5000;
    for (;;) {
      const body = (await (await get(`/v1/jobs/${id}/live`)).json()) as any;
      if (body.in_flight === false || Date.now() > endDeadline) {
        ended = body;
        break;
      }
      await Bun.sleep(20);
    }
    expect(ended.job_id).toBe(id);
    expect(ended.in_flight).toBe(false);
    expect(ended.step).toBe("questions");
    expect(ended.words).toBe(WHOLE_REPLY);

    // an unknown job is 404
    expect((await get("/v1/jobs/no-such-job-id/live")).status).toBe(404);

    // without the bearer token the route refuses, as the other job routes do
    expect((await get(`/v1/jobs/${id}/live`, {})).status).toBe(401);

    // the record carries no live keys at top level
    const res = await get(`/v1/jobs/${id}`);
    expect(res.status).toBe(200);
    const record = (await res.json()) as Record<string, unknown>;
    expect(Object.keys(record)).not.toContain("live");
    expect(Object.keys(record)).not.toContain("in_flight");
    expect(Object.keys(record)).not.toContain("words");
  }, 240000);
});
