import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { JobStore, type Job } from "../jobs/jobStore";
import { captureSignOff } from "../jobs/signOff";

const base = mkdtempSync(join(tmpdir(), "jobs-changed-files-approved-"));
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
const post = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth });
const store = new JobStore(jobsDir);

const sh = (cwd: string, ...args: string[]) => {
  const r = Bun.spawnSync(["git", ...args], { cwd });
  expect(r.exitCode).toBe(0);
  return r.stdout.toString().trim();
};
const commitAll = (cwd: string, message: string): string => {
  sh(cwd, "add", "-A");
  sh(cwd, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", message);
  return sh(cwd, "rev-parse", "HEAD");
};

const BASE_NOTES = "one\ntwo\nthree\nfour\nfive\n";
const BASE_DOOMED = "alpha\nbeta\ngamma\n";

/**
 * An approved job: a real worktree on ken-code/<id> with three commits (a send-back round in the middle), signed off for real
 * at the final head, then approved through the real route, which removes the worktree and keeps the branch.
 * Round 1 adds X.txt and edits notes.txt; round 2 (the send-back round) deletes X.txt and doomed.txt.
 */
async function approvedJob(): Promise<{ id: string; branch: string; intermediate: string }> {
  const id = crypto.randomUUID();
  const branch = `ken-code/${id}`;
  const path = join(worktreesDir, id);
  const base_commit = sh(repo, "rev-parse", "HEAD");
  sh(repo, "worktree", "add", "-b", branch, path, base_commit);

  writeFileSync(join(path, "notes.txt"), "one\ntwo\nTHREE CHANGED\nfour\nfive\nsix\n");
  writeFileSync(join(path, "X.txt"), "x1\nx2\n");
  const intermediate = commitAll(path, "round one");

  rmSync(join(path, "X.txt"));
  rmSync(join(path, "doomed.txt"));
  commitAll(path, "send-back round: remove X and doomed");

  const worktree = { path, branch, base_commit };
  const at = new Date().toISOString();
  const sign_off = await captureSignOff(worktree);
  store.save({
    id, project: "demo", request: "change files", state: "ready_for_sign_off", waiting_for: null, created_at: at, updated_at: at,
    questions: [], answers: [], proposals: [], approved_scenarios: null, worktree, frozen_checks: null,
    protected_tests: [], plan: null, earlier_plans: [], queued_at: null, stage: null, current_task: null, checks: [],
    sign_off, decisions: [{ kind: "send_back", at, note: "remove X and doomed", base_commit: intermediate }], package_requests: [], library_step_requests: [], library_step_refusals: [],
    task_question: null, task_splits: [], stuck: null, locked_check_send_backs: [], model_calls: [], events: [{ at, kind: "created" }],
  } as Job);

  const res = await post(`/v1/jobs/${id}/sign-off/approve`);
  expect(res.status).toBe(200);
  expect(((await res.json()) as any).state).toBe("approved");
  return { id, branch, intermediate };
}

describe("changed files of an approved job (FR97, AC95 server part)", () => {
  it("setup: a TypeScript project with notes.txt and doomed.txt committed", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    writeFileSync(join(repo, "notes.txt"), BASE_NOTES);
    writeFileSync(join(repo, "doomed.txt"), BASE_DOOMED);
    commitAll(repo, "add notes and doomed");
  }, 240000);

  it("M51zzzk-AC2: an approved job whose worktree is gone lists its changed files from the kept branch", async () => {
    const { id, branch, intermediate } = await approvedJob();
    const job = store.load(id)!;
    expect(existsSync(job.worktree!.path)).toBe(false);
    expect(sh(repo, "rev-parse", "--verify", "--quiet", `refs/heads/${branch}`)).toBe(job.sign_off!.head_commit);
    expect(job.decisions.find((d) => d.kind === "send_back")?.base_commit).toBe(intermediate);

    const res = await get(`/v1/jobs/${id}/files`);
    expect(res.status).toBe(200);
    const list = (await res.json()) as any;
    expect(list.job_id).toBe(id);
    expect(list.state).toBe("approved");
    expect(list.branch).toBe(branch);
    expect(list.base_commit).toBe(job.sign_off!.base_commit);
    expect(list.head_commit).toBe(job.sign_off!.head_commit);
    const byPath = Object.fromEntries(list.files.map((f: any) => [f.path, f]));
    expect(byPath["notes.txt"]).toEqual({ path: "notes.txt", added: 2, removed: 1, status: "modified", text: true });
    expect(byPath["doomed.txt"]).toEqual({ path: "doomed.txt", added: 0, removed: 3, status: "deleted", text: true });
    expect(byPath["X.txt"]).toBeUndefined();
    expect(list.files).toHaveLength(2);
  }, 60000);

  it("M51zzzk-AC2: the modified file is served as on the kept branch's final commit, removed lines in place", async () => {
    const { id } = await approvedJob();
    const res = await get(`/v1/jobs/${id}/file?path=${encodeURIComponent("notes.txt")}`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      job_id: id,
      path: "notes.txt",
      status: "modified",
      lines: [
        { kind: "unchanged", text: "one" },
        { kind: "unchanged", text: "two" },
        { kind: "removed", text: "three" },
        { kind: "added", text: "THREE CHANGED" },
        { kind: "unchanged", text: "four" },
        { kind: "unchanged", text: "five" },
        { kind: "added", text: "six" },
      ],
    });
  }, 60000);

  it("M51zzzk-AC2: a deleted file is served whole, every line removed, at its base content", async () => {
    const { id } = await approvedJob();
    const res = await get(`/v1/jobs/${id}/file?path=doomed.txt`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.status).toBe("deleted");
    expect(body.lines.every((l: any) => l.kind === "removed")).toBe(true);
    expect(body.lines.map((l: any) => l.text)).toEqual(BASE_DOOMED.trimEnd().split("\n"));
  }, 60000);

  it("M51zzzk-AC2: a file added and removed by the send-back round is not shown", async () => {
    const { id } = await approvedJob();
    const res = await get(`/v1/jobs/${id}/file?path=X.txt`);
    expect(res.status).toBe(404);
    const body = (await res.json()) as any;
    expect(body.error).toBe("not_changed");
    expect(body.reason.length).toBeGreaterThan(0);
  }, 60000);

  it("M51zzzk-AC2: once the kept branch is deleted from the project, both routes refuse with 409 and a reason", async () => {
    const { id, branch } = await approvedJob();
    sh(repo, "branch", "-D", branch);
    const list = await get(`/v1/jobs/${id}/files`);
    expect(list.status).toBe(409);
    const listBody = (await list.json()) as any;
    expect(listBody.error).toBe("wrong_state");
    expect(listBody.reason.length).toBeGreaterThan(0);
    const file = await get(`/v1/jobs/${id}/file?path=notes.txt`);
    expect(file.status).toBe(409);
    const fileBody = (await file.json()) as any;
    expect(fileBody.error).toBe("wrong_state");
    expect(fileBody.reason).toContain("no longer there");
  }, 60000);
});
