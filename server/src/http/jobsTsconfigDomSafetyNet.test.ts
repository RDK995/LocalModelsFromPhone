/**
 * M63zzzzzx-T3 (FR240 (2), (3), AC239): when a task's green typecheck fails asking for the browser types, the server adds "DOM" to
 * tsconfig.json lib once per task, commits it on its own and runs the checks again, with no ladder attempt used.
 * Through the job API with a scripted model and a real kit project. The project's typecheck command is a stand-in script that prints
 * the TS2584 / TS2322 lines (it reads tsconfig.json for DOM), so the test does not depend on tsc's wording.
 */
import { describe, it, expect, afterAll } from "bun:test";
import { spawnSync } from "child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

const base = mkdtempSync(join(tmpdir(), "jobs-tsconfig-dom-net-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);
setValidToken("t");
const configFile = join(base, "projects.json");

const replies: string[] = [];
const ollama = {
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

const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const servers: Array<ReturnType<typeof createServer>> = [];
afterAll(() => servers.forEach((s) => s.stop(true)));
/** One server (and queue) per test: a stopped job keeps its project's queue slot. */
function serverFor(name: string) {
  const server = createServer({
    ollama,
    port: 0,
    projects: { configFile },
    jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, `jobs-${name}`), worktreesDir: join(base, `wt-${name}`), taskLimits: { taskAttemptCap: 6 } },
  });
  servers.push(server);
  return {
    post: (path: string, body?: unknown) => fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) }),
    get: (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth }),
  };
}
type Api = ReturnType<typeof serverFor>;

async function waitUntil(api: Api, id: string, done: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await api.get(`/v1/jobs/${id}`)).json()) as any;
    if (done(job)) return job;
    if (Date.now() > deadline) throw new Error(`job ${job.state}/${job.stage} never reached ${what}: ${JSON.stringify(job.events.slice(-8))}`);
    await Bun.sleep(50);
  }
}
const git = (cwd: string, ...args: string[]): string => {
  const r = spawnSync("git", args, { cwd, encoding: "utf8" });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")} failed: ${r.stderr}`);
  return r.stdout;
};
const kinds = (job: any): string[] => job.events.map((e: any) => e.kind);
const ofKind = (job: any, kind: string) => job.events.filter((e: any) => e.kind === kind);
const edit = (path: string, content: string) => JSON.stringify({ action: "edit", path, content });
const finish = JSON.stringify({ action: "finish", summary: "done" });

const HEAD = 'import assert from "node:assert/strict";\nimport { existsSync } from "node:fs";\nimport { Then } from "@cucumber/cucumber";\n';
const proposal = JSON.stringify({
  feature: "Index",
  scenarios: [{ name: "Index exists", label: "new", given: [{ phrase: "the name {string}", args: ["Ann"] }], when: [{ phrase: "I greet them", args: [] }], then: [{ new_step: "the index file exists" }] }],
});
const steps = JSON.stringify({
  files: [{ path: "features/steps/index.steps.ts", content: `${HEAD}Then("the index file exists", () => {\n  assert.ok(existsSync("src/index.ts"));\n});\n` }],
});
const planOf = JSON.stringify({ tasks: [{ goal: "add the index", files: ["src/index.ts"], unit_test_command: "bun test src/index.test.ts", scenarios: ["Index exists"] }] });
const index = (body: string) => edit("src/index.ts", `${body}\nexport {};\n`);
const LINE_2584 = "Cannot find name 'document'. Do you need to change your target library? Try changing the 'lib' compiler option to include 'dom'.";

async function runJob(name: string, afterApprove: string[], until: (j: any) => boolean): Promise<any> {
  const api = serverFor(name);
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), proposal);
  const made = (await (await api.post("/v1/jobs", { project: "demo", request: "add the index" })).json()) as any;
  await waitUntil(api, made.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "approval");
  replies.push(steps, planOf, ...afterApprove);
  expect((await api.post(`/v1/jobs/${made.id}/approve`)).status).toBe(200);
  const job = await waitUntil(api, made.id, until, "the task ended or moved on the ladder");
  const res = await api.post(`/v1/jobs/${made.id}/stop`);
  if (res.status === 200) await waitUntil(api, made.id, (j) => ["stopped", "stuck", "ready_for_sign_off"].includes(j.state), "an ended job");
  return job;
}
const taskEnded = (j: any) => j.state === "stuck" || j.state === "ready_for_sign_off" || ofKind(j, "task_committed").length > 0 || ofKind(j, "task_retry").length > 0 || ofKind(j, "task_question").length > 0;
const libOf = (job: any): string[] => JSON.parse(readFileSync(join(job.worktree.path, "tsconfig.json"), "utf8")).compilerOptions.lib;

describe("M63zzzzzx-AC3: a typecheck that asks for DOM is fixed by the server, once per task", () => {
  it("setup: a ready TypeScript project whose typecheck is a stand-in script (the typecheck output is stubbed)", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    expect(JSON.parse(readFileSync(join(base, "root", "demo", "tsconfig.json"), "utf8")).compilerOptions.lib).toEqual(["ES2022"]);
    // a unit test the project already has, so the task needs no new test (fail-first has nothing to judge)
    const folder = join(base, "root", "demo");
    writeFileSync(join(folder, "src", "index.test.ts"), 'import { expect, test } from "bun:test";\n\ntest("one", () => {\n  expect(1).toBe(1);\n});\n');
    git(folder, "add", "src/index.test.ts");
    git(folder, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "-m", "test: a unit test");
    writeFileSync(join(base, "ok.sh"), "exit 0\n");
    writeFileSync(
      join(base, "tc.sh"),
      [
        "bad=0",
        `if grep -q document src/index.ts 2>/dev/null && ! grep -qi '"DOM"' tsconfig.json; then echo "src/index.ts(2,1): error TS2584: ${LINE_2584}"; bad=1; fi`,
        `if grep -q STUBBORN src/index.ts 2>/dev/null; then echo "src/index.ts(2,1): error TS2584: ${LINE_2584}"; bad=1; fi`,
        `if grep -q TCFAIL src/index.ts 2>/dev/null; then echo "src/index.ts(2,3): error TS2322: Type 'number' is not assignable to type 'string'."; bad=1; fi`,
        "exit $bad",
        "",
      ].join("\n"),
    );
    const cfg = JSON.parse(readFileSync(configFile, "utf-8"));
    cfg.projects[0].commands.lint = `sh ${join(base, "ok.sh")}`;
    cfg.projects[0].commands.typecheck = `sh ${join(base, "tc.sh")}`;
    cfg.projects[0].commands.lint_file = `sh ${join(base, "ok.sh")} {file}`;
    cfg.projects[0].commands.typecheck_file = `sh ${join(base, "ok.sh")}`;
    writeFileSync(configFile, JSON.stringify(cfg));
  }, 480000);

  it("(1) the green finish uses document: DOM added, its own commit, checks run again and pass, task accepted on attempt 1", async () => {
    const job = await runJob("a", [index("export const el = document.querySelector('p');"), finish], taskEnded);
    const added = ofKind(job, "tsconfig_dom_added");
    expect(added).toHaveLength(1);
    expect(added[0].detail).toContain("task 1");
    expect(added[0].detail).toContain("typecheck asked for DOM");
    expect(libOf(job)).toContain("DOM");
    const wt = job.worktree.path;
    const log = git(wt, "log", "--format=%H %s").split("\n").filter(Boolean);
    const domCommit = log.find((l) => l.endsWith(" ken-code: tsconfig DOM"))!;
    expect(domCommit).toBeDefined();
    expect(git(wt, "show", "--name-only", "--format=", domCommit.split(" ")[0]).split("\n").filter(Boolean)).toEqual(["tsconfig.json"]);
    // the typecheck ran twice for the task: failed, then passed after the DOM commit
    const typechecks = job.checks.filter((c: any) => c.task === 0 && c.check === "typecheck");
    expect(typechecks.map((c: any) => c.exit_status)).toEqual([1, 0]);
    expect(typechecks[0].output).toContain("TS2584");
    // accepted without a ladder move: attempt 1, no retry, no question
    expect(ofKind(job, "task_committed"), JSON.stringify(job.events.map((e: any) => `${e.kind}: ${String(e.detail ?? "").slice(0, 120)}`))).toHaveLength(1);
    expect(kinds(job)).not.toContain("task_retry");
    expect(kinds(job)).not.toContain("task_question");
    // the task's own commit does not list tsconfig.json
    for (const l of log.filter((x) => / ken-code: task 1/.test(x))) {
      expect(git(wt, "show", "--name-only", "--format=", l.split(" ")[0])).not.toContain("tsconfig.json");
    }
  }, 400000);

  it("(2) a second qualifying failure in the same task: one tsconfig_dom_added, then today's ladder handling", async () => {
    const job = await runJob("b", [index("export const el = document.querySelector('p'); // STUBBORN"), finish, "{}", "{}", "{}"], (j) => j.state === "stuck" || ofKind(j, "task_retry").length > 0 || ofKind(j, "task_question").length > 0);
    expect(ofKind(job, "tsconfig_dom_added")).toHaveLength(1);
    expect(libOf(job)).toContain("DOM");
    expect(ofKind(job, "task_committed")).toHaveLength(0);
    expect(job.checks.filter((c: any) => c.task === 0 && c.check === "typecheck").length).toBeGreaterThanOrEqual(2);
    expect(kinds(job).some((k) => k === "task_retry" || k === "task_question") || job.state === "stuck").toBe(true);
  }, 400000);

  it("(3) a typecheck failure without a DOM line (TS2322): no event, tsconfig.json unchanged", async () => {
    const job = await runJob("c", [index("export const n = 1; // TCFAIL"), finish, "{}", "{}", "{}"], (j) => j.state === "stuck" || ofKind(j, "task_retry").length > 0 || ofKind(j, "task_question").length > 0);
    expect(kinds(job)).not.toContain("tsconfig_dom_added");
    expect(libOf(job)).toEqual(["ES2022"]);
    expect(job.checks.some((c: any) => c.check === "typecheck" && String(c.output).includes("TS2322"))).toBe(true);
  }, 400000);
});
