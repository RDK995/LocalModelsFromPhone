/**
 * M63zzzzzx-T2 (FR240 (1), (3), AC239): a plain TypeScript browser job gets "DOM" in tsconfig.json lib from the server, up front
 * (checks that open, type or click) and before the first worker turn of a task that writes an .html page and no .tsx.
 * Through the job API with a scripted model, a fake install runner, a real kit project and the real red gate.
 */
import { describe, it, expect, afterAll } from "bun:test";
import { spawnSync } from "child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

const base = mkdtempSync(join(tmpdir(), "jobs-tsconfig-dom-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);
setValidToken("t");
const configFile = join(base, "projects.json");

const replies: string[] = [];
/** The lib of every worktree tsconfig.json under the jobs' worktree dirs at each model call (null when it does not parse). */
const libsAtCall: Array<string[] | null> = [];
let watched = "";
const snapshotLib = () => {
  for (const dir of readdirSync(base).filter((d) => d === watched)) {
    const root = join(base, dir);
    for (const sub of readdirSync(root)) {
      const file = join(root, sub, "tsconfig.json");
      if (!existsSync(file)) continue;
      try {
        libsAtCall.push(JSON.parse(readFileSync(file, "utf8")).compilerOptions?.lib ?? null);
      } catch {
        libsAtCall.push(null);
      }
    }
  }
};
const ollama = {
  chat: () => {
    snapshotLib();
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

const addsBoth = async (cwd: string) => {
  const file = join(cwd, "package.json");
  const pkg = JSON.parse(readFileSync(file, "utf8"));
  pkg.devDependencies = { ...pkg.devDependencies, "happy-dom": "20.12.0", "@happy-dom/global-registrator": "20.12.0" };
  writeFileSync(file, JSON.stringify(pkg, null, 2) + "\n");
  writeFileSync(join(cwd, "bun.lock"), "# lock\n");
  return { exit_status: 0, output: "installed", timed_out: false };
};
const installRunner = (cwd: string, _argv: string[], _timeoutMs: number) => addsBoth(cwd);

const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const servers: Array<ReturnType<typeof createServer>> = [];
afterAll(() => servers.forEach((s) => s.stop(true)));
function serverWith(name: string, menu: boolean, turnCap = 1) {
  const server = createServer({
    ollama,
    port: 0,
    projects: { configFile },
    jobs: {
      ...(menu ? { checkMenu: true } : {}),
      scenarioReview: false,
      stepDefinitionReview: false,
      jobsDir: join(base, `jobs-${name}`),
      worktreesDir: join(base, `wt-${name}`),
      taskLimits: { clock: () => 0, taskTurnCap: turnCap, taskWallMs: 600_000, installRunner },
    },
  });
  servers.push(server);
  return {
    post: (path: string, body?: unknown) =>
      fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) }),
    get: (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth }),
  };
}
type Api = ReturnType<typeof serverWith>;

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
const noQuestions = JSON.stringify({ questions: [] });
const pick = (phrase: string, ...args: string[]) => ({ phrase, args });
const clickScenario = {
  name: "The page shows it",
  label: "new",
  given: [pick("the project folder has a package.json")],
  when: [pick("I open the component in {string}", "src/App.tsx")],
  then: [pick("the page contains the text {string}", "Hello")],
};
const menuProposal = JSON.stringify({ feature: "Page", scenarios: [clickScenario] });

/** A menu job up to the approval wait. */
async function menuJobAtApproval(api: Api, project = "demo"): Promise<{ id: string }> {
  replies.length = 0;
  replies.push(noQuestions, menuProposal);
  const made = (await (await api.post("/v1/jobs", { project, request: "add a page" })).json()) as any;
  await waitUntil(api, made.id, (j) => {
    if (j.state === "stuck") throw new Error(`stuck: ${JSON.stringify(j.events)}`);
    return j.state === "waiting_for_you" && j.waiting_for === "approval";
  }, "approval");
  return made.id === undefined ? { id: "" } : { id: made.id };
}

describe("M63zzzzzx-AC2: tsconfig.json lib gets DOM for a plain TypeScript browser job", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    expect(JSON.parse(readFileSync(join(base, "root", "demo", "tsconfig.json"), "utf8")).compilerOptions.lib).toEqual(["ES2022"]);
  }, 480000);

  it("(1) checks that click in a page: lib gets DOM, one event between interaction_deps_added and red_gate, tsconfig.json in the frozen commit", async () => {
    const api = serverWith("menu", true);
    const { id } = await menuJobAtApproval(api);
    expect((await api.post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const job = await waitUntil(api, id, (j) => j.state === "stuck", "stuck after planning");
    expect(kinds(job)).toContain("checks_frozen");
    const lib = JSON.parse(readFileSync(join(job.worktree.path, "tsconfig.json"), "utf8")).compilerOptions.lib;
    expect(lib).toContain("DOM");
    expect(ofKind(job, "tsconfig_dom_added")).toHaveLength(1);
    expect(kinds(job)).not.toContain("tsconfig_not_set");
    const order = kinds(job);
    for (const kind of ["check_menu_written", "interaction_deps_added", "tsconfig_dom_added", "red_gate"]) {
      expect(order.indexOf(kind)).toBeGreaterThanOrEqual(0);
    }
    expect(order.indexOf("check_menu_written")).toBeLessThan(order.indexOf("interaction_deps_added"));
    expect(order.indexOf("interaction_deps_added")).toBeLessThan(order.indexOf("tsconfig_dom_added"));
    expect(order.indexOf("tsconfig_dom_added")).toBeLessThan(order.indexOf("red_gate"));
    const names = git(job.worktree.path, "show", "--name-only", "--format=", job.frozen_checks.commit).split("\n").filter(Boolean);
    expect(names).toContain("tsconfig.json");
    expect(git(job.worktree.path, "log", "-1", "--format=%s", job.frozen_checks.commit).trim()).toBe("ken-code: checks frozen");
  }, 400000);

  it("(4) a tsconfig.json with a comment: tsconfig_not_set with the reason, bytes unchanged, the job goes on", async () => {
    const api = serverWith("comment", true);
    await createProject(configFile, { name: "commented", language: "typescript" });
    const folder = join(base, "root", "commented");
    const text = readFileSync(join(folder, "tsconfig.json"), "utf8").replace("{\n", "{\n  // a comment\n");
    writeFileSync(join(folder, "tsconfig.json"), text);
    git(folder, "add", "tsconfig.json");
    git(folder, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "-m", "test: tsconfig with a comment");
    const { id } = await menuJobAtApproval(api, "commented");
    expect((await api.post(`/v1/jobs/${id}/approve`)).status).toBe(200);
    const job = await waitUntil(api, id, (j) => j.state === "stuck", "stuck after planning");
    expect(kinds(job)).toContain("checks_frozen");
    const notSet = ofKind(job, "tsconfig_not_set");
    expect(notSet).toHaveLength(1);
    expect(notSet[0].detail).toContain("does not parse as plain JSON");
    expect(kinds(job)).not.toContain("tsconfig_dom_added");
    expect(readFileSync(join(job.worktree.path, "tsconfig.json"), "utf8")).toBe(text);
    expect(job.stuck.reason).toContain("The plan was rejected");
  }, 400000);
});

const HEAD = 'import assert from "node:assert/strict";\nimport { existsSync } from "node:fs";\nimport { Then } from "@cucumber/cucumber";\n';
const planProposal = JSON.stringify({
  feature: "Page",
  scenarios: [
    {
      name: "Page exists",
      label: "new",
      given: [pick("the name {string}", "Ann")],
      when: [pick("I greet them")],
      then: [{ new_step: "the page file exists" }],
    },
  ],
});
const planSteps = JSON.stringify({
  files: [
    {
      path: "features/steps/page.steps.ts",
      content: `${HEAD}Then("the page file exists", () => {\n  assert.ok(existsSync("src/index.html") && existsSync("src/index.ts"));\n});\n`,
    },
  ],
});
const planTask = (files: string[]) => ({ goal: "add the page", files, unit_test_command: "bun test", scenarios: ["Page exists"] });
const planOf = (files: string[]) => JSON.stringify({ tasks: [planTask(files)] });
const edit = (path: string, content: string) => JSON.stringify({ action: "edit", path, content });
const finish = JSON.stringify({ action: "finish", summary: "done" });

async function planJob(api: Api, name: string, afterApprove: string[]): Promise<any> {
  replies.length = 0;
  replies.push(noQuestions, planProposal);
  const made = (await (await api.post("/v1/jobs", { project: "demo", request: "add a page" })).json()) as any;
  await waitUntil(api, made.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "approval");
  replies.push(planSteps, ...afterApprove);
  libsAtCall.length = 0;
  watched = `wt-${name}`;
  expect((await api.post(`/v1/jobs/${made.id}/approve`)).status).toBe(200);
  const job = await waitUntil(api, made.id, (j) => j.state === "stuck" || j.state === "ready_for_sign_off" || ofKind(j, "task_committed").length > 0 || ofKind(j, "task_question").length > 0, "the task ended or asked");
  const res = await api.post(`/v1/jobs/${made.id}/stop`);
  if (res.status === 200) await waitUntil(api, made.id, (j) => ["stopped", "stuck", "ready_for_sign_off"].includes(j.state), "an ended job");
  return job;
}

describe("M63zzzzzx-AC2: a task that writes an .html page gets DOM before its first worker turn", () => {
  it("(2) html + ts task: its own tsconfig DOM commit, an event naming the task, DOM at the first worker turn, plan files as planned", async () => {
    const name = "plan";
    // The task needs its three scripted worker turns (edit, edit, finish) in one attempt, so the turn cap is raised for this test only.
    const api = serverWith(name, false, 8);
    const files = ["src/index.html", "src/index.ts"];
    const job = await planJob(api, name, [planOf(files), edit("src/index.html", '<html lang="en"></html>\n'), edit("src/index.ts", "export {};\n"), finish]);
    expect(job.plan.tasks[0].files).toEqual(files);
    const added = ofKind(job, "tsconfig_dom_added");
    expect(added).toHaveLength(1);
    expect(added[0].detail).toContain("task 1");
    expect(added[0].detail).toContain("src/index.html");
    const wt = job.worktree.path;
    const log = git(wt, "log", "--format=%H %s").split("\n").filter(Boolean);
    const domCommit = log.find((l) => l.endsWith(" ken-code: tsconfig DOM"))!;
    expect(domCommit).toBeDefined();
    expect(git(wt, "show", "--name-only", "--format=", domCommit.split(" ")[0]).split("\n").filter(Boolean)).toEqual(["tsconfig.json"]);
    // Once DOM shows in a model call's worktree it stays; the three scripted worker turns (edit, edit, finish) all saw it.
    const first = libsAtCall.findIndex((lib) => lib?.includes("DOM"));
    expect(first).toBeGreaterThan(0);
    expect(libsAtCall.slice(0, first).every((lib) => !lib?.includes("DOM"))).toBe(true);
    expect(libsAtCall.slice(first).every((lib) => lib?.includes("DOM"))).toBe(true);
    expect(libsAtCall.length - first).toBeGreaterThanOrEqual(3);
    // The task's own commit holds only its files.
    for (const l of log.filter((x) => / ken-code: task 1/.test(x))) {
      expect(git(wt, "show", "--name-only", "--format=", l.split(" ")[0])).not.toContain("tsconfig.json");
    }
    // The task finished: its commit exists, lists no tsconfig.json, and is newer than the DOM commit (git log lists newest first).
    const taskCommits = log.filter((l) => / ken-code: task 1/.test(l));
    expect(taskCommits.length).toBeGreaterThan(0);
    const taskSha = taskCommits[0].split(" ")[0];
    const taskFiles = git(wt, "show", "--name-only", "--format=", taskSha).split("\n").filter(Boolean);
    expect(taskFiles).toContain("src/index.html");
    expect(taskFiles).not.toContain("tsconfig.json");
    const shas = log.map((l) => l.split(" ")[0]);
    expect(shas.indexOf(taskSha)).toBeLessThan(shas.indexOf(domCommit.split(" ")[0]));
  }, 400000);

  it("(3) no interaction steps and no .html task: tsconfig.json unchanged, no tsconfig event", async () => {
    const name = "none";
    const api = serverWith(name, false);
    const before = readFileSync(join(base, "root", "demo", "tsconfig.json"), "utf8");
    const job = await planJob(api, name, [planOf(["src/index.ts"]), edit("src/index.ts", "export {};\n"), finish]);
    expect(kinds(job)).not.toContain("tsconfig_dom_added");
    expect(kinds(job)).not.toContain("tsconfig_not_set");
    expect(readFileSync(join(job.worktree.path, "tsconfig.json"), "utf8")).toBe(before);
  }, 400000);
});
