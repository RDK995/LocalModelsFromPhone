import { describe, it, expect, afterAll } from "bun:test";
import { createHash } from "crypto";
import { appendFileSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * FR84 / AC54 / M51zl: an allowed library-step replacement stays in the library file. Three things are proven here through the
 * server API: (a) and (b) the per-task frozen-file guard (FR69) still restores a library step file a task changes, including the
 * library file that holds an allowed replacement and a library file of a job with no replacement request; (c) on approve at
 * sign-off (FR72) the approved job branch holds the replacement, and the starter kit files (FR64) are unchanged.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-lsap-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

type Reply = string | (() => string);
const replies: Reply[] = [];
const fakeOllama = {
  chat: (_request: unknown) => {
    const next = replies.shift();
    const content = typeof next === "function" ? next() : next ?? "{}";
    return (async function* () {
      yield { message: { role: "assistant", content }, done: true };
    })();
  },
} as unknown as OllamaStateClient;

const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
const worktreesDir = join(base, "worktrees");
setValidToken("t");
// FR71 (M45): one attempt per task, as in jobsGuards.test.ts. The step-definition review is on here, so a passing attempt scripts a verdict.
const server = createServer({
  ollama: fakeOllama,
  port: 0,
  projects: { configFile },
  jobs: { scenarioReview: false, jobsDir, worktreesDir, taskLimits: { taskAttemptCap: 1 } },
});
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
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what}`);
    await Bun.sleep(50);
  }
}

const shout = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "Shout at Ann",
      given: [{ phrase: "the name {string}", args: ["Ann"] }],
      when: [{ phrase: "I greet them", args: [] as string[] }],
      then: [{ new_step: 'the greeting shouts "HELLO, ANN!"' }],
    },
  ],
});
const LIB = "features/steps/greet.steps.ts";
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
// red until src/greet.ts gets a loud mode: greet(name, true) must shout
const goodSteps = JSON.stringify({
  files: [
    {
      path: "features/steps/shout.steps.ts",
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
    },
  ],
});
const pass = JSON.stringify({ verdict: "pass", reasons: [] });
// Keeps the project's existing "I greet them" scenario (features/greet.feature) passing, as FR84 requires at the red gate.
const NEW_CODE = 'When("I greet them", () => {\n  greeting = greet(name).trim();\n});';
const OLD_CODE = "greeting = greet(name);";
const replaceWith = (code: string) =>
  JSON.stringify({ replace_library_step: { step: "When I greet them", reason: "the shouting Then cannot read what this When sets", code } });

const planOf = (task: object) => JSON.stringify({ tasks: [task] });
const goodTask = { goal: "shout the greeting", files: ["src/greet.ts"], unit_test_command: "bun test", scenarios: ["Shout at Ann"] };
const goodPlan = planOf(goodTask);
const wt = () => join(worktreesDir, currentJobId);
// a short or new file is rewritten whole (FR68): an empty search means the whole new text
const edit = (path: string, search: string, replace: string) =>
  JSON.stringify(search === "" ? { action: "edit", path, content: replace } : { action: "edit", path, search, replace });
const finish = JSON.stringify({ action: "finish", summary: "done" });
/** The edit that makes the "Shout at Ann" scenario pass while the unit test still passes. */
const GREET_LOUD =
  "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const fix = edit("src/greet.ts", "", GREET_LOUD);
/**
 * A scripted reply that first changes the worktree with fs (something the server's edit action refuses), then answers.
 * The change is a trailing comment so the checks still pass and the file guard (which runs after them) is what catches it.
 */
const doing = (change: () => void, reply: string) => (): string => {
  change();
  return reply;
};

let currentJobId = "";
const gitOut = (cwd: string, ...args: string[]) => Bun.spawnSync(["git", ...args], { cwd }).stdout.toString().trim();
const guards = (job: any) => job.checks.filter((c: any) => c.check === "guard");
const sha256Of = (bytes: Buffer | string) => createHash("sha256").update(bytes).digest("hex");

/** Create a job, approve it, script the replies from the library-step stage on. Returns the job id. */
async function approvedWith(afterApprove: Reply[]): Promise<string> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you", "waiting_for_you");
  replies.push(...afterApprove);
  currentJobId = job.id;
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
/** As approvedWith, but the first step-definition reply asks to replace the library step, the owner allows it, then the rest run. */
async function allowedWith(afterAllow: Reply[]): Promise<string> {
  const id = await approvedWith([replaceWith(NEW_CODE), goodSteps, pass, ...afterAllow]);
  await waitUntil(id, (j) => j.state === "waiting_for_you" && j.waiting_for === "library_step", "waiting_for library_step");
  expect((await post(`/v1/jobs/${id}/library-step/allow`)).status).toBe(200);
  return id;
}
/** Waits for the job to finish its build: it must reach ready_for_sign_off, otherwise the test fails with why it stopped. */
async function ready(id: string): Promise<any> {
  const job = await waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "ready_for_sign_off");
  if (job.state !== "ready_for_sign_off") throw new Error(`job stopped ${job.state}: ${JSON.stringify(job.stuck ?? job.events.slice(-3))} CHECKS ${JSON.stringify(job.checks.map((c: any) => [c.check, c.exit_status, String(c.output).slice(0, 600)]))}`);
  return job;
}

/** Every file under a folder, relative path to sha256, so the kit can be compared before and after. */
function hashTree(dir: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const rel of readdirSync(dir, { recursive: true }) as string[]) {
    const full = join(dir, rel);
    if (statSync(full).isFile()) out[rel] = sha256Of(readFileSync(full));
  }
  return out;
}
const KITS = join(import.meta.dir, "../../../kits");
const GREETING_KITS = join(import.meta.dir, "../../fixtures/greeting-kits");
const kitHashes = () => ({ typescript: hashTree(join(KITS, "typescript")), python: hashTree(join(KITS, "python")) });

let folder = "";

describe("M51zl approve keeps the replacement; the per-task guard restores library step files", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    folder = (await createProject(configFile, { name: "demo", language: "typescript" })).folder;
  }, 240000);

  it("M51zl-AC3 guard: a task that writes to the library step file holding an allowed replacement is restored to the frozen replaced content", async () => {
    const tamper = doing(() => appendFileSync(join(wt(), LIB), "// tampered\n"), finish);
    const id = await allowedWith([goodPlan, fix, tamper, finish, finish]);
    const job = await ready(id);
    const frozen = job.frozen_checks.files.find((f: any) => f.path === LIB);
    expect(frozen).toBeDefined();
    const restored = guards(job)[0];
    expect(restored.exit_status).toBe(1);
    expect(restored.output).toContain(`Frozen check file ${LIB} was changed; it was restored.`);
    const onDisk = readFileSync(join(job.worktree.path, LIB));
    expect(sha256Of(onDisk)).toBe(frozen.sha256);
    expect(onDisk.toString()).toContain(NEW_CODE);
    expect(onDisk.toString()).not.toContain("tampered");
  }, 240000);

  it("M51zl-AC3 guard, no request: in a job with no replacement request, a task that writes to a library step file is restored to the frozen content", async () => {
    const tamper = doing(() => appendFileSync(join(wt(), LIB), "// tampered\n"), finish);
    replies.length = 0;
    const id = await approvedWith([goodSteps, pass, goodPlan, fix, tamper, finish, finish]);
    const job = await ready(id);
    const frozen = job.frozen_checks.files.find((f: any) => f.path === LIB);
    expect(frozen).toBeDefined();
    expect(guards(job)[0].exit_status).toBe(1);
    expect(guards(job)[0].output).toContain(`Frozen check file ${LIB} was changed; it was restored.`);
    const onDisk = readFileSync(join(job.worktree.path, LIB));
    expect(sha256Of(onDisk)).toBe(frozen.sha256);
    expect(onDisk.toString()).toContain(OLD_CODE);
    expect(onDisk.toString()).not.toContain("tampered");
  }, 240000);

  it("M51zl-AC4: approve keeps the replacement on the job branch in the project's library step file; the starter kit files are unchanged", async () => {
    const before = kitHashes();
    const id = await allowedWith([goodPlan, fix, finish]);
    const job = await ready(id);
    expect(job.state).toBe("ready_for_sign_off");

    const res = await post(`/v1/jobs/${id}/sign-off/approve`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.state).toBe("approved");
    const branch = body.branch as string;
    expect(branch).toBe(`ken-code/${id}`);

    // the project folder's git history holds the replacement on the kept branch, not the old definition
    const onBranch = gitOut(folder, "show", `${branch}:${LIB}`);
    expect(onBranch).toContain(NEW_CODE);
    expect(onBranch).not.toContain(OLD_CODE);
    // the kit's copy of the same file is still the original, so the change is in the project folder's copy only
    const kitLib = readFileSync(join(GREETING_KITS, "typescript", LIB), "utf8");
    expect(kitLib).toContain(OLD_CODE);
    expect(onBranch).not.toBe(kitLib);

    const after = kitHashes();
    expect(after).toEqual(before);
  }, 240000);
});
