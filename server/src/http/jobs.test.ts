import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, existsSync, writeFileSync, mkdirSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { DEFAULT_JOBS_DIR } from "../jobs/jobStore";
import { JOB_MODEL, JOB_NUM_CTX } from "../jobs/jobModel";

const dirs: string[] = [];
afterAll(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
const tmp = () => {
  const d = mkdtempSync(join(tmpdir(), "jobs-"));
  dirs.push(d);
  return d;
};

const replies: string[] = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: any) => {
    requests.push(JSON.parse(JSON.stringify(request)));
    const content = replies.shift() ?? JSON.stringify({ questions: [] });
    return (async function* () {
      yield { message: { role: "assistant", content }, done: true };
    })();
  },
} as unknown as OllamaStateClient;

const q = (n: number, suggested = [true, false]) => ({
  text: `Question ${n}?`,
  options: suggested.map((s, i) => ({ label: `Option ${i}`, suggested: s })),
});
const reply = (...qs: unknown[]) => JSON.stringify({ questions: qs });

const base = tmp();
const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
setValidToken("t");
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir: join(base, "worktrees") } });
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body: unknown) => fetch(url(path), { method: "POST", headers: auth, body: JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });

async function waitFor(id: string, state: string): Promise<any> {
  const deadline = Date.now() + 5000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (job.state === state) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}, wanted ${state}`);
    await Bun.sleep(5);
  }
}
const ask = async (request = "add a thing") => {
  const res = await post("/v1/jobs", { project: "demo", request });
  expect(res.status).toBe(201);
  return (await res.json()) as any;
};
const onDisk = (id: string) => JSON.parse(readFileSync(join(jobsDir, `${id}.json`), "utf-8"));

describe("jobs API", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    const missing = join(base, "gone");
    const cfg = JSON.parse(readFileSync(configFile, "utf-8"));
    cfg.projects.push({ ...cfg.projects[0], name: "broken", folder: missing });
    writeFileSync(configFile, JSON.stringify(cfg));
  }, 180000);

  it("defaults the jobs dir to ~/.phone-models/jobs", () => {
    expect(DEFAULT_JOBS_DIR).toBe(join(process.env.HOME ?? "", ".phone-models", "jobs"));
  });

  it("requires a bearer token", async () => {
    for (const [m, p] of [["POST", "/v1/jobs"], ["GET", "/v1/jobs"], ["GET", "/v1/jobs/x"], ["POST", "/v1/jobs/x/answers"], ["POST", "/v1/jobs/x/approve"], ["POST", "/v1/jobs/x/reject"]]) {
      expect((await fetch(url(p), { method: m })).status).toBe(401);
    }
  });

  it("creates a job in clarifying, persisted, and sends the right model request", async () => {
    replies.push(reply(q(1), q(2)));
    requests.length = 0;
    const job = await ask("make it blue");
    expect(job.state).toBe("clarifying");
    expect(job.project).toBe("demo");
    expect(job.request).toBe("make it blue");
    expect(existsSync(join(jobsDir, `${job.id}.json`))).toBe(true);
    const shown = await waitFor(job.id, "waiting_for_you");
    expect(shown.waiting_for).toBe("answers");
    expect(shown.questions).toHaveLength(2);
    expect(onDisk(job.id).questions).toEqual(shown.questions);
    expect(shown.model_calls.map((c: any) => c.outcome)).toEqual(["ok"]);
    expect(requests).toHaveLength(1);
    expect(requests[0].model).toBe("qwen3.6:35b-a3b");
    expect(JOB_MODEL).toBe("qwen3.6:35b-a3b");
    expect(JOB_NUM_CTX).toBe(32768);
    expect(requests[0].think).toBe(false);
    expect(requests[0].options.num_ctx).toBe(32768);
    expect(requests[0].format).toBeTruthy();
    const prompt = requests[0].messages.map((m: any) => m.content).join("\n");
    expect(prompt).toContain("demo");
    expect(prompt).toContain("typescript");
    expect(prompt).toContain("make it blue");
  });

  it("lists newest first and 404s an unknown job", async () => {
    const list = (await (await get("/v1/jobs")).json()) as any;
    const times = list.jobs.map((j: any) => j.created_at);
    expect(times).toEqual([...times].sort().reverse());
    expect(list.jobs.length).toBeGreaterThan(0);
    expect((await get("/v1/jobs/nope")).status).toBe(404);
  });

  it("rejects bad replies without showing them, then shows the next valid one", async () => {
    const bad = [
      reply(q(1), q(2), q(3), q(4)),
      reply({ text: "One option?", options: [{ label: "only", suggested: true }] }),
      reply(q(1, [true, true])),
      "this is not json",
    ];
    for (const b of bad) {
      replies.length = 0;
      replies.push(b, reply(q(9)));
      const job = await ask();
      const shown = await waitFor(job.id, "waiting_for_you");
      expect(shown.questions).toHaveLength(1);
      expect(shown.questions[0].text).toBe("Question 9?");
      expect(shown.model_calls.map((c: any) => c.outcome)).toEqual(["invalid", "ok"]);
    }
  });

  it("goes stuck after 3 invalid replies in a row", async () => {
    replies.length = 0;
    replies.push("nope", "nope", reply(q(1), q(2), q(3), q(4)));
    const job = await ask();
    const stuck = await waitFor(job.id, "stuck");
    expect(stuck.questions).toEqual([]);
    expect(stuck.model_calls.map((c: any) => c.outcome)).toEqual(["invalid", "invalid", "invalid"]);
    expect(stuck.events.at(-1).detail.length).toBeGreaterThan(0);
  });

  it("goes straight to proposing when the model asks nothing", async () => {
    replies.length = 0;
    replies.push(reply(), "not a proposal", "still not", "nope");
    const job = await ask();
    const stuck = await waitFor(job.id, "stuck");
    expect(stuck.model_calls.map((c: any) => `${c.step}:${c.outcome}`)).toEqual(["questions:ok", "proposal:invalid", "proposal:invalid", "proposal:invalid"]);
    expect((await post(`/v1/jobs/${job.id}/answers`, { answers: [] })).status).toBe(409);
  });

  it("records an answer by option and by typed text, and 409s answers in the wrong state", async () => {
    replies.length = 0;
    replies.push(reply(q(1), q(2)));
    const job = await ask();
    await waitFor(job.id, "waiting_for_you");

    // Invalid shapes are refused and change nothing.
    for (const answers of [
      [{ question: 0, option: 0 }],
      [{ question: 0, option: 5 }, { question: 1, text: "x" }],
      [{ question: 0, text: "  " }, { question: 1, text: "x" }],
      [{ question: 0, option: 0 }, { question: 0, option: 1 }],
    ]) {
      expect((await post(`/v1/jobs/${job.id}/answers`, { answers })).status).toBe(400);
    }
    expect(onDisk(job.id).answers).toEqual([]);

    const res = await post(`/v1/jobs/${job.id}/answers`, { answers: [{ question: 0, option: 1 }, { question: 1, text: "my own words" }] });
    expect(res.status).toBe(200);
    const after = (await res.json()) as any;
    expect(after.state).toBe("clarifying");
    expect(after.waiting_for).toBeNull();
    for (const rec of [after, onDisk(job.id)]) {
      expect(rec.answers).toHaveLength(2);
      expect(rec.answers[0]).toMatchObject({ question: 0, option: 1 });
      expect(rec.answers[1]).toMatchObject({ question: 1, text: "my own words" });
      expect(typeof rec.answers[0].at).toBe("string");
    }
    // Answering again is the wrong state.
    const second = await post(`/v1/jobs/${job.id}/answers`, { answers: [{ question: 0, option: 0 }, { question: 1, option: 0 }] });
    expect(second.status).toBe(409);
    expect(((await second.json()) as any).reason.length).toBeGreaterThan(0);

    // A stuck job is not waiting for answers either.
    replies.length = 0;
    replies.push("x", "x", "x");
    const stuck = await ask();
    await waitFor(stuck.id, "stuck");
    expect((await post(`/v1/jobs/${stuck.id}/answers`, { answers: [{ question: 0, option: 0 }] })).status).toBe(409);
  });

  it("404s an unknown project and 409s a refused one with its reason", async () => {
    const unknown = await post("/v1/jobs", { project: "nope", request: "x" });
    expect(unknown.status).toBe(404);
    const u = (await unknown.json()) as any;
    expect(u.error).toBeTruthy();
    expect(u.reason.length).toBeGreaterThan(0);

    const refused = await post("/v1/jobs", { project: "broken", request: "x" });
    expect(refused.status).toBe(409);
    const r = (await refused.json()) as any;
    expect(r.reason).toBe("folder_missing");
    expect(r.message).toContain("does not exist");

    expect((await post("/v1/jobs", { project: "demo", request: "   " })).status).toBe(400);
    expect((await post("/v1/jobs", { project: "demo" })).status).toBe(400);
  });
});
