import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { JobStore, type Job } from "../jobs/jobStore";
import { captureSignOff } from "../jobs/signOff";

const base = mkdtempSync(join(tmpdir(), "jobs-changed-files-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const fakeOllama = { chat: () => (async function* () { yield { message: { role: "assistant", content: "{}" }, done: true }; })() } as unknown as OllamaStateClient;
const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
const worktreesDir = join(base, "wt");
const repo = join(base, "root", "demo");
setValidToken("t");
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir } });
afterAll(() => server.stop(true));
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const get = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth });
const store = new JobStore(jobsDir);

const sh = (cwd: string, ...args: string[]) => {
  const r = Bun.spawnSync(["git", ...args], { cwd });
  expect(r.exitCode).toBe(0);
  return r.stdout.toString().trim();
};

function record(id: string, state: string, extra: Partial<Job> = {}): void {
  const at = new Date().toISOString();
  store.save({
    id, project: "demo", request: "change files", state, waiting_for: null, created_at: at, updated_at: at,
    questions: [], answers: [], proposals: [], approved_scenarios: null, worktree: null, frozen_checks: null,
    protected_tests: [], plan: null, earlier_plans: [], queued_at: null, stage: null, current_task: null, checks: [],
    sign_off: null, decisions: [], package_requests: [], library_step_requests: [], library_step_refusals: [],
    task_question: null, task_splits: [], stuck: null, locked_check_send_backs: [], model_calls: [], events: [{ at, kind: "created" }],
    ...extra,
  } as Job);
}

/** A real job worktree on ken-code/<id>: `change` edits it, then it is committed and signed off for real. */
async function readyJob(change: (dir: string) => void): Promise<string> {
  const id = crypto.randomUUID();
  const branch = `ken-code/${id}`;
  const path = join(worktreesDir, id);
  const base_commit = sh(repo, "rev-parse", "HEAD");
  sh(repo, "worktree", "add", "-b", branch, path, base_commit);
  change(path);
  sh(path, "add", "-A");
  sh(path, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "job change");
  const worktree = { path, branch, base_commit };
  record(id, "ready_for_sign_off", { worktree, sign_off: await captureSignOff(worktree) });
  return id;
}

const numbered = (n: number) => Array.from({ length: n }, (_, i) => `line ${i + 1}\n`).join("");

describe("changed files of a job (FR97)", () => {
  it("setup: a ready TypeScript project with a committed text file", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    writeFileSync(join(repo, "notes.txt"), "one\ntwo\nthree\nfour\nfive\n");
    sh(repo, "add", "-A");
    sh(repo, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "add notes");
  }, 240000);

  it("M51zzzk-AC1: a ready_for_sign_off job lists its changed files and serves one whole with added, removed and unchanged lines", async () => {
    const id = await readyJob((dir) => {
      writeFileSync(join(dir, "notes.txt"), "one\ntwo\nTWO AND A HALF\nfour\nfive\nsix\n");
      writeFileSync(join(dir, "fresh.txt"), "a\nb\n");
    });
    const res = await get(`/v1/jobs/${id}/files`);
    expect(res.status).toBe(200);
    const list = (await res.json()) as any;
    const job = store.load(id)!;
    expect(list.job_id).toBe(id);
    expect(list.state).toBe("ready_for_sign_off");
    expect(list.branch).toBe(`ken-code/${id}`);
    expect(list.base_commit).toBe(job.sign_off!.base_commit);
    expect(list.head_commit).toBe(job.sign_off!.head_commit);
    const byPath = Object.fromEntries(list.files.map((f: any) => [f.path, f]));
    expect(byPath["notes.txt"]).toEqual({ path: "notes.txt", added: 2, removed: 1, status: "modified", text: true });
    expect(byPath["fresh.txt"]).toEqual({ path: "fresh.txt", added: 2, removed: 0, status: "added", text: true });

    const file = await get(`/v1/jobs/${id}/file?path=${encodeURIComponent("notes.txt")}`);
    expect(file.status).toBe(200);
    expect(await file.json()).toEqual({
      job_id: id,
      path: "notes.txt",
      status: "modified",
      lines: [
        { kind: "unchanged", text: "one" },
        { kind: "unchanged", text: "two" },
        { kind: "removed", text: "three" },
        { kind: "added", text: "TWO AND A HALF" },
        { kind: "unchanged", text: "four" },
        { kind: "unchanged", text: "five" },
        { kind: "added", text: "six" },
      ],
    });
    const fresh = (await (await get(`/v1/jobs/${id}/file?path=fresh.txt`)).json()) as any;
    expect(fresh.status).toBe("added");
    expect(fresh.lines).toEqual([{ kind: "added", text: "a" }, { kind: "added", text: "b" }]);
  }, 60000);

  it("M51zzzk-AC1: a path the job did not change, or no path, is refused", async () => {
    const id = await readyJob((dir) => writeFileSync(join(dir, "other.txt"), "x\n"));
    const unchanged = await get(`/v1/jobs/${id}/file?path=notes.txt`);
    expect(unchanged.status).toBe(404);
    const body = (await unchanged.json()) as any;
    expect(body.error).toBe("not_changed");
    expect(body.reason.length).toBeGreaterThan(0);
    const none = await get(`/v1/jobs/${id}/file`);
    expect(none.status).toBe(400);
    expect(((await none.json()) as any).error).toBe("invalid_request");
  }, 60000);

  it("M51zzzk-AC3: a file that is not plain text and a file over 5 000 lines are refused with a reason; 5 000 lines are served", async () => {
    const id = await readyJob((dir) => {
      writeFileSync(join(dir, "pic.bin"), new Uint8Array([1, 2, 0, 3, 4, 0, 255]));
      writeFileSync(join(dir, "latin.txt"), new Uint8Array([104, 105, 233, 10]));
      writeFileSync(join(dir, "long.txt"), numbered(5001));
      writeFileSync(join(dir, "limit.txt"), numbered(5000));
    });
    const list = (await (await get(`/v1/jobs/${id}/files`)).json()) as any;
    expect(list.files.find((f: any) => f.path === "pic.bin").text).toBe(false);
    for (const path of ["pic.bin", "latin.txt"]) {
      const res = await get(`/v1/jobs/${id}/file?path=${path}`);
      expect(res.status).toBe(422);
      const body = (await res.json()) as any;
      expect(body.error).toBe("not_plain_text");
      expect(body.reason).toContain("not plain text");
    }
    const long = await get(`/v1/jobs/${id}/file?path=long.txt`);
    expect(long.status).toBe(422);
    const longBody = (await long.json()) as any;
    expect(longBody.error).toBe("too_long");
    expect(longBody.reason).toContain("5 000 lines");
    const limit = await get(`/v1/jobs/${id}/file?path=limit.txt`);
    expect(limit.status).toBe(200);
    expect(((await limit.json()) as any).lines).toHaveLength(5000);
  }, 60000);

  it("M51zzzk-AC3: both routes refuse a job in every other state with 409 wrong_state, and an unknown job is 404", async () => {
    for (const state of ["clarifying", "waiting_for_you", "queued", "running", "stuck", "stopped", "interrupted", "not_agreed", "thrown_away"]) {
      const id = crypto.randomUUID();
      record(id, state);
      for (const path of [`/v1/jobs/${id}/files`, `/v1/jobs/${id}/file?path=notes.txt`]) {
        const res = await get(path);
        expect(res.status).toBe(409);
        const body = (await res.json()) as any;
        expect(body.error).toBe("wrong_state");
        expect(body.reason).toContain(state);
      }
    }
    expect((await get("/v1/jobs/no-such-job/files")).status).toBe(404);
    expect((await get("/v1/jobs/no-such-job/file?path=notes.txt")).status).toBe(404);
  }, 60000);
});
