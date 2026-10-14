import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { MAX_PLAN_ATTEMPTS } from "../jobs/jobs";

const base = mkdtempSync(join(tmpdir(), "jobs-allow-list-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: Array<string | (() => string)> = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: unknown) => {
    requests.push(request);
    const next = replies.shift();
    const content = typeof next === "function" ? next() : next ?? "{}";
    return (async function* () {
      yield {
        message: { role: "assistant", content, thinking: "hmm" },
        done: true,
        load_duration: 11,
        prompt_eval_count: 22,
        prompt_eval_duration: 33,
        eval_count: 44,
        eval_duration: 55,
      };
    })();
  },
} as unknown as OllamaStateClient;

// FR41 log lines go to console.log as JSON; keep them, pass nothing else through quietly.
const logLines: any[] = [];
const realLog = console.log;
console.log = (...args: unknown[]) => {
  try {
    const v = JSON.parse(String(args[0]));
    if (v?.event === "job_model_call") {
      logLines.push(v);
      return;
    }
  } catch {}
  realLog(...args);
};
afterAll(() => {
  console.log = realLog;
});

/** The injected time limit for worker-requested commands (default CHECK_TIMEOUT_MS). */
const COMMAND_LIMIT_MS = 1500;
const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
const worktreesDir = join(base, "worktrees");
setValidToken("t");
// FR71 (M45): one attempt per task, so a failing task makes the job stuck at once, as these tests were written to show.
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir, taskLimits: { taskAttemptCap: 1, workerCommandTimeoutMs: COMMAND_LIMIT_MS } } });
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) =>
  fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });

async function waitUntil(id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what} ${JSON.stringify([job.events.slice(-3), job.model_calls.slice(-3), job.checks.slice(-3)])}`);
    await Bun.sleep(50);
  }
}

const shout = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "Shout at Ann",
      given: [{ phrase: "the name {string}", args: ["Ann"] }],
      when: [{ phrase: "I greet them", args: [] }],
      then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }],
    },
  ],
});
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const goodSteps = JSON.stringify({
  files: [
    {
      path: "features/steps/shout.steps.ts",
      // red until src/greet.ts gets a loud mode: greet(name, true) must shout
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
    },
  ],
});
const planOf = (task: object) => JSON.stringify({ tasks: [task] });
const goodTask = { goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Shout at Ann"] };
const goodPlan = planOf(goodTask);
// a short or new file is rewritten whole (FR68): an empty search means the whole new text
const edit = (path: string, search: string, replace: string) =>
  JSON.stringify(search === "" ? { action: "edit", path, content: replace } : { action: "edit", path, search, replace });
const finish = JSON.stringify({ action: "finish", summary: "done" });
/** The edit that makes the "Shout at Ann" scenario pass while the unit test still passes. */
const GREET_LOUD =
  "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const fix = edit("src/greet.ts", "", GREET_LOUD);

/** Create a job, approve it, script the replies from the step definitions on. Returns the job id. */
let currentJobId = "";
async function approved(afterApprove: Array<string | (() => string)>): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you", "waiting_for_you");
  replies.push(goodSteps, ...afterApprove);
  requests.length = 0;
  logLines.length = 0;
  currentJobId = job.id;
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
const workerRequests = () => requests.filter((r) => r.format?.properties?.action);
const kinds = (job: any) => job.events.map((e: any) => e.kind);
const lastUser = (r: any) => r.messages.at(-1).content as string;

const check = (name: string) => JSON.stringify({ action: "check", check: name });
const command = (text: string) => JSON.stringify({ action: "check", command: text });
const callsOf = (job: any) => job.model_calls.filter((c: any) => c.step === "worker");
const workerCommands = (job: any) => job.checks.filter((c: any) => c.check === "worker_command");

/** An allowed FR63 command (the project's `format`): prints its working directory; with `sleep` it outlives the limit. */
const probe = join(base, "probe.ts");

describe("allow-list (FR70)", () => {
  it("setup: a ready TypeScript project whose FR63 format command is a probe script", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    writeFileSync(probe, 'console.log(`cwd=${process.cwd()}`);\nif (process.argv.includes("sleep")) await Bun.sleep(30000);\n');
    const cfg = JSON.parse(readFileSync(configFile, "utf-8"));
    cfg.projects[0].commands.format = `bun ${probe}`;
    writeFileSync(configFile, JSON.stringify(cfg));
  }, 240000);

  it("M44a-AC1: git push, git merge, git rebase, curl and an unlisted command are refused with a reason and not run", async () => {
    const marker = join(base, "marker");
    const refused: Array<[string, string[]]> = [
      ["git push origin main", ["only by the server", "push"]],
      ["git merge other", ["only by the server", "merge"]],
      ["git rebase main", ["only by the server", "rebase"]],
      ["curl https://example.com", ["curl https://example.com", "not on the allow-list"]],
      [`touch ${marker}`, ["touch", "not on the allow-list"]],
    ];
    const id = await approved([goodPlan, ...refused.map(([text]) => command(text)), fix, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    const w = workerRequests();
    expect(w[0].messages[0].content).toContain('{"action":"check","command"');
    refused.forEach(([, reasons], i) => {
      for (const r of reasons) expect(lastUser(w[i + 1])).toContain(r);
      expect(callsOf(job)[i].outcome).toBe("invalid");
      expect(callsOf(job)[i].detail).toContain(reasons[0]);
    });
    expect(existsSync(marker)).toBe(false);
    expect(workerCommands(job)).toEqual([]);
    // nothing was merged or rebased: the branch still grows straight from its base, with no merge commit
    const git = (...args: string[]) => Bun.spawnSync(["git", ...args], { cwd: job.worktree.path });
    expect(git("merge-base", "--is-ancestor", job.worktree.base_commit, "HEAD").exitCode).toBe(0);
    expect(git("rev-list", "--merges", `${job.worktree.base_commit}..HEAD`).stdout.toString()).toBe("");
  }, 240000);

  it("M44a-AC1: an allowed command runs in the job worktree and is recorded; a slow one is stopped at its limit and recorded; the job continues", async () => {
    const id = await approved([goodPlan, command(`bun ${probe}`), command(`bun ${probe} sleep`), check("lint"), fix, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    const wt = realpathSync(job.worktree.path);
    const w = workerRequests();
    expect(lastUser(w[1])).toContain("exited 0");
    expect(lastUser(w[1])).toContain(`cwd=${wt}`);
    expect(lastUser(w[2])).toContain(`did not finish within ${COMMAND_LIMIT_MS} ms and was stopped`);
    const recorded = workerCommands(job);
    expect(recorded.map((c: any) => c.command)).toEqual([`bun ${probe}`, `bun ${probe} sleep`, "bun run lint"]);
    expect(recorded.every((c: any) => c.task === 0)).toBe(true);
    expect(recorded[0].exit_status).toBe(0);
    expect(recorded[0].output).toContain(`cwd=${wt}`);
    expect(recorded[0].output.trim()).toBe(`cwd=${wt}`);
    expect(recorded[1].exit_status).not.toBe(0);
    expect(recorded[1].output).toContain(`did not finish within ${COMMAND_LIMIT_MS} ms and was stopped`);
    expect(recorded[2].exit_status).toBe(0);
    expect(kinds(job)).toContain("task_checked");
  }, 240000);

  it("M44a-AC1 (M51l): a planner unit test command that is not on the allow-list is refused at planning with the reason and never run", async () => {
    // M51l: plan validation applies the allow-list, so the refusal now happens at planning; the runtime refusal
    // (exit 126 recorded as a failed unit check) stays covered at unit level in jobs/taskChecks.test.ts.
    const marker = join(base, "planner-marker");
    const refused = `touch ${marker}`;
    const plan = planOf({ ...goodTask, unit_test_command: refused });
    const id = await approved(Array.from({ length: MAX_PLAN_ATTEMPTS }, () => plan));
    const job = await waitUntil(id, (j) => j.state === "stuck", "stuck");
    const notAllowed = `unit_test_command "${refused}" is not allowed`;
    const planCalls = job.model_calls.filter((c: any) => c.step === "plan");
    expect(planCalls.length).toBe(MAX_PLAN_ATTEMPTS);
    for (const c of planCalls) {
      expect(c.outcome).toBe("invalid");
      expect(c.detail).toContain(notAllowed);
      expect(c.detail).toContain("not on the allow-list");
    }
    const plans = requests.filter((r) => r.format?.properties?.tasks);
    expect(plans.length).toBe(MAX_PLAN_ATTEMPTS);
    expect(lastUser(plans[0])).not.toContain("rejected");
    expect(lastUser(plans[1])).toContain("Your previous plan was rejected");
    expect(lastUser(plans[1])).toContain(notAllowed);
    expect(kinds(job).filter((k: string) => k === "plan_rejected").length).toBe(MAX_PLAN_ATTEMPTS);
    expect(job.events.at(-1)).toMatchObject({ kind: "stuck" });
    expect(job.events.at(-1).detail).toContain(notAllowed);
    expect(job.plan).toBeNull();
    expect(workerRequests()).toEqual([]);
    expect(job.checks.filter((c: any) => c.check === "unit")).toEqual([]);
    expect(workerCommands(job)).toEqual([]);
    expect(existsSync(marker)).toBe(false);
  }, 240000);

  it("M44a-AC1/AC2: an allowed tool handed a path outside the worktree is refused with a reason and not run", async () => {
    const outside = join(base, "outside.ts");
    const before = "const   x =1\nexport   {x}\n";
    writeFileSync(outside, before);
    const text = `bunx biome format --write ${outside}`;
    const id = await approved([goodPlan, command(text), fix, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    const w = workerRequests();
    expect(lastUser(w[1])).toContain(`"${outside}"`);
    expect(lastUser(w[1])).toContain("outside the worktree");
    expect(callsOf(job)[0].outcome).toBe("invalid");
    expect(readFileSync(outside, "utf-8")).toBe(before);
    expect(workerCommands(job)).toEqual([]);
  }, 240000);

  it("M44a-AC2: an allowed tool handed a path through a worktree symlink that points outside is refused with a reason and not run (review cycle 2, Finding 1)", async () => {
    const outsideDir = join(base, "outside-dir");
    mkdirSync(outsideDir, { recursive: true });
    const outside = join(outsideDir, "x.ts");
    const before = "const   x =1\nexport   {x}\n";
    writeFileSync(outside, before);
    const text = "bunx biome format --write link/x.ts";
    const link = () => join(worktreesDir, currentJobId, "link");
    // the link exists in the job worktree only while the worker asks for the command, so the task's own checks never see it
    const ask = () => {
      symlinkSync(outsideDir, link());
      return command(text);
    };
    const unlinkThenFix = () => {
      unlinkSync(link());
      return fix;
    };
    const id = await approved([goodPlan, ask, unlinkThenFix, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    const w = workerRequests();
    expect(lastUser(w[1])).toContain('"link/x.ts"');
    expect(lastUser(w[1])).toContain("outside the worktree");
    expect(lastUser(w[1])).toContain("was not run");
    expect(callsOf(job)[0].outcome).toBe("invalid");
    expect(readFileSync(outside, "utf-8")).toBe(before);
    expect(workerCommands(job)).toEqual([]);
  }, 240000);

  it("M44a-AC1: an allowed bun run script whose child outlives the limit is stopped near the limit, child included, and recorded", async () => {
    // the project's own `format` script starts a child that sleeps far past the limit and records its pid
    const pidFile = join(base, "format-child.pid");
    const folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
    const pkg = JSON.parse(readFileSync(join(folder, "package.json"), "utf-8"));
    pkg.scripts = { ...pkg.scripts, format: `echo started; sleep 20 & echo $! > ${pidFile}; wait; echo done` };
    writeFileSync(join(folder, "package.json"), `${JSON.stringify(pkg, null, 2)}\n`);
    const git = (...args: string[]) => Bun.spawnSync(["git", ...args], { cwd: folder });
    expect(git("-c", "user.name=test", "-c", "user.email=test@example.com", "commit", "-am", "slow format script").exitCode).toBe(0);

    const id = await approved([goodPlan, command("bun run format"), fix, finish]);
    const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off", "ready_for_sign_off");
    const recorded = workerCommands(job);
    expect(recorded.map((c: any) => c.command)).toEqual(["bun run format"]);
    expect(recorded[0].exit_status).not.toBe(0);
    expect(recorded[0].output).toContain(`did not finish within ${COMMAND_LIMIT_MS} ms and was stopped`);
    expect(lastUser(workerRequests()[1])).toContain(`did not finish within ${COMMAND_LIMIT_MS} ms and was stopped`);
    // the next worker call started soon after the command began: the limit held for the whole tree
    const gap = Date.parse(callsOf(job)[1].at) - Date.parse(recorded[0].at);
    expect(gap).toBeLessThan(COMMAND_LIMIT_MS + 3000);
    const pid = Number(readFileSync(pidFile, "utf-8").trim());
    expect(pid).toBeGreaterThan(0);
    expect(() => process.kill(pid, 0)).toThrow();
  }, 240000);
});
