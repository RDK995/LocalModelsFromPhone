import { describe, it, expect, afterAll } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/**
 * M63zzzzzr-T1 (FR234 (1), AC233): after a resume resets the worktree, the packages the owner already allowed in the job
 * are installed again before the first worker prompt of the resumed run (one packages_restored event, the prompt line,
 * the manifest in the task's commit). A resume with no allowed request records nothing.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-resume-restore-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

type Reply = string | (() => string);
const replies: Reply[] = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: unknown) => {
    requests.push(request);
    const next = replies.shift() ?? "{}";
    const content = typeof next === "function" ? next() : next;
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

/** The fake install runner: records each call and writes the package into package.json, as `bun add` would. */
const installs: Array<{ cwd: string; argv: string[] }> = [];
const installRunner = async (cwd: string, argv: string[]) => {
  installs.push({ cwd, argv });
  const spec = argv[argv.length - 1];
  const at = spec.lastIndexOf("@");
  const pkg = JSON.parse(readFileSync(join(cwd, "package.json"), "utf-8"));
  pkg.dependencies = { ...(pkg.dependencies ?? {}), [spec.slice(0, at)]: spec.slice(at + 1) };
  writeFileSync(join(cwd, "package.json"), `${JSON.stringify(pkg, null, 2)}\n`);
  return { exit_status: 0, output: `installed ${spec}`, timed_out: false };
};

const configFile = join(base, "projects.json");
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const servers: Array<ReturnType<typeof createServer>> = [];
afterAll(() => servers.forEach((s) => s.stop(true)));

function serverWith(name: string, turnCap: number, runner: typeof installRunner = installRunner) {
  const server = createServer({
    ollama: fakeOllama,
    port: 0,
    projects: { configFile },
    jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, `jobs-${name}`), worktreesDir: join(base, `wt-${name}`), taskLimits: { clock: () => 0, taskTurnCap: turnCap, taskWallMs: 600_000, redGreen: true, installRunner: runner } },
  });
  servers.push(server);
  return {
    name,
    post: (path: string, body?: unknown) =>
      fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) }),
    get: (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth }),
  };
}
type Api = ReturnType<typeof serverWith>;

async function waitUntil(api: Api, id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 120000;
  for (;;) {
    const job = (await (await api.get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what} ${JSON.stringify([job.events.slice(-4), job.model_calls.slice(-3)])}`);
    await Bun.sleep(50);
  }
}
const waitingForPackage = (api: Api, id: string) => waitUntil(api, id, (j) => (j.state === "waiting_for_you" && j.waiting_for === "package") || j.state === "stuck", "waiting for a package answer");
const ended = (j: any) => j.state === "stuck" || j.state === "ready_for_sign_off" || (j.state === "waiting_for_you" && j.waiting_for !== "package");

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
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
    },
  ],
});

const NEW_TEST = "src/shout.test.ts";
const SUB_TEST = "src/loud.test.ts";
const task = (goal: string, testFile: string, over: object = {}) => ({
  goal,
  files: ["src/greet.ts"],
  test_file: testFile,
  unit_test_command: `bun test ${testFile}`,
  scenarios: ["Shout at Ann"],
  ...over,
});
const planOf = (...tasks: object[]) => JSON.stringify({ tasks });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const edit = (path: string, content: string) => JSON.stringify({ action: "edit", path, content });
const addPackage = (pkg: string, version: string) => JSON.stringify({ action: "add_package", registry: "npm", package: pkg, version, reason: "it pads strings" });
const failingTest = `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect((greet as (n: string, l?: boolean) => string)("Ann", true)).toBe("HELLO, ANN!");\n});\n`;
const GREET_LOUD = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const goodSplit = planOf(task("make greet take a loud flag", SUB_TEST), task("tidy greet", "src/tidy.test.ts", { scenarios: [] }));
const kinds = (job: any) => job.events.map((e: any) => e.kind);
const workerRequests = () => requests.filter((r) => r.format?.properties?.action);
const firstUser = (r: any) => r.messages[1].content as string;
const LINE = "Already installed for this job: left-pad@1.3.0. Do not ask for them again.";

function worktreeOf(api: Api): string {
  const dir = join(base, `wt-${api.name}`);
  return join(dir, readdirSync(dir)[0]);
}
/** Creates a job, approves it and scripts the worker replies from the plan on; returns the job id. */
async function start(api: Api, plan: string, afterPlan: Reply[]): Promise<string> {
  replies.length = 0;
  installs.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await api.post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(api, job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  replies.push(goodSteps, plan, ...afterPlan);
  requests.length = 0;
  expect((await api.post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return job.id;
}
const answer = async (api: Api, id: string, what: "allow" | "refuse") => {
  await waitingForPackage(api, id);
  expect((await api.post(`/v1/jobs/${id}/package/${what}`)).status).toBe(200);
};
const pkgJsonOf = (text: string) => JSON.parse(text) as { dependencies?: Record<string, string> };
const WAVE_TEST = "src/wave.test.ts";
const waveTest = `import { expect, test } from "bun:test";\nimport { wave } from "./greet.ts";\n\ntest("wave", () => {\n  expect(wave("Ann")).toBe("Wave, Ann!");\n});\n`;
const GREET_WAVE = `${GREET_LOUD}export function wave(name: string): string {\n  return \`Wave, \${name}!\`;\n}\n`;
const twoTasks = planOf(task("shout the greeting", NEW_TEST), task("add a wave", WAVE_TEST, { scenarios: [] }));
const git = (cwd: string, ...args: string[]) => Bun.spawnSync(["git", ...args], { cwd }).stdout.toString();

/** Records the request a reply answers. */
let seen: any = null;
const seeing = (then: string): Reply => () => {
  seen = requests[requests.length - 1];
  return then;
};

describe("allowed packages come back after a resume (FR234 (1))", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  async function runToStop(api: Api, afterTask1: Reply[]): Promise<string> {
    const id = await start(api, twoTasks, [edit(NEW_TEST, failingTest), finish, edit("src/greet.ts", GREET_LOUD), finish, ...afterTask1]);
    return id;
  }

  it("(a) a package allowed in task 2, uncommitted, is installed again after stop and resume; the prompt line and task 2's commit carry it", async () => {
    const api = serverWith("resumed", 6);
    let marked = false;
    const id = await runToStop(api, [
      addPackage("left-pad", "1.3.0"),
      () => {
        marked = true;
        return edit(WAVE_TEST, waveTest);
      },
    ]);
    await answer(api, id, "allow");
    await waitUntil(api, id, (j) => marked || ended(j), "the request after the install");
    await api.post(`/v1/jobs/${id}/stop`);
    await waitUntil(api, id, (j) => j.state === "stopped", "the job to stop");
    expect(marked).toBe(true);
    const wt = worktreeOf(api);
    const before = installs.length;
    replies.length = 0;
    seen = null;
    replies.push(seeing(edit(WAVE_TEST, waveTest)), finish, edit("src/greet.ts", GREET_WAVE), finish);
    expect((await api.post(`/v1/jobs/${id}/resume`)).status).toBe(200);
    const job = await waitUntil(api, id, ended, "an end state");
    expect(kinds(job)).toContain("task_committed");
    const events = kinds(job);
    const resumedAt = events.indexOf("resumed");
    const restoredAt = events.indexOf("packages_restored");
    expect(resumedAt).toBeGreaterThan(-1);
    expect(restoredAt).toBeGreaterThan(resumedAt);
    expect(job.events.filter((e: any) => e.kind === "packages_restored")).toEqual([
      expect.objectContaining({ detail: "task 2: re-installed after the reset: left-pad@1.3.0" }),
    ]);
    expect(installs.length - before).toBeGreaterThanOrEqual(1);
    expect(seen).not.toBeNull();
    expect(firstUser(seen)).toContain(LINE);
    expect(pkgJsonOf(git(wt, "show", "HEAD:package.json")).dependencies?.["left-pad"]).toBe("1.3.0");
  }, 240000);

  it("(b) a resume with no allowed package request records no packages_restored event", async () => {
    const api = serverWith("noreq", 6);
    let marked = false;
    const id = await runToStop(api, [
      () => {
        marked = true;
        return edit(WAVE_TEST, waveTest);
      },
    ]);
    await waitUntil(api, id, (j) => marked || ended(j), "task 2's first request");
    await api.post(`/v1/jobs/${id}/stop`);
    await waitUntil(api, id, (j) => j.state === "stopped", "the job to stop");
    replies.length = 0;
    seen = null;
    replies.push(seeing(edit(WAVE_TEST, waveTest)), finish, edit("src/greet.ts", GREET_WAVE), finish);
    expect((await api.post(`/v1/jobs/${id}/resume`)).status).toBe(200);
    const job = await waitUntil(api, id, ended, "an end state");
    expect(kinds(job)).toContain("resumed");
    expect(kinds(job)).not.toContain("packages_restored");
    expect(installs.length).toBe(0);
    expect(firstUser(seen)).not.toContain("Already installed");
  }, 240000);
});

/**
 * M63zzzzzr-T2 (FR234 (2), AC233): the package-list guard just before a task commit. A package the task's changed code imports that
 * is in node_modules but not in package.json is put back from the job's allowed request, or the commit is refused naming it.
 */
const PAD = "left-pad";
/** Writes a small working package into the worktree's node_modules, as an install would (git ignores it). */
function writeNodeModule(cwd: string, name: string): void {
  const dir = join(cwd, "node_modules", name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "package.json"), JSON.stringify({ name, version: "1.3.0", type: "module", main: "index.js", types: "index.d.ts" }));
  writeFileSync(join(dir, "index.js"), "export default function leftPad(s, n) {\n  return String(s).padStart(n);\n}\n");
  writeFileSync(join(dir, "index.d.ts"), "export default function leftPad(s: string, n: number): string;\n");
}
/** How many of the next guard-runner installs leave package.json and bun.lock alone (an install whose manifest change was later lost). */
let manifestSkips = 0;
const guardRunner = async (cwd: string, argv: string[]) => {
  installs.push({ cwd, argv });
  const spec = argv[argv.length - 1];
  const at = spec.lastIndexOf("@");
  const name = spec.slice(0, at);
  writeNodeModule(cwd, name);
  if (manifestSkips > 0) {
    manifestSkips--;
  } else {
    const pkg = JSON.parse(readFileSync(join(cwd, "package.json"), "utf-8"));
    pkg.dependencies = { ...(pkg.dependencies ?? {}), [name]: spec.slice(at + 1) };
    writeFileSync(join(cwd, "package.json"), `${JSON.stringify(pkg, null, 2)}\n`);
    const lock = join(cwd, "bun.lock");
    writeFileSync(lock, `${existsSync(lock) ? readFileSync(lock, "utf-8") : "{}\n"}\n`);
  }
  return { exit_status: 0, output: `installed ${spec}`, timed_out: false };
};
const padTest = `import { expect, test } from "bun:test";\nimport leftPad from "left-pad";\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect(leftPad((greet as (n: string, l?: boolean) => string)("Ann", true), 11)).toBe("HELLO, ANN!");\n});\n`;
const plainTest = [
  'import { expect, test } from "bun:test";',
  'import type { IWorld } from "@cucumber/cucumber";',
  'import { existsSync } from "node:fs";',
  'import { join } from "path";',
  'import { readFile } from "fs/promises";',
  'import { version } from "bun";',
  'import { greet } from "./greet.ts";',
  "",
  'test("loud", () => {',
  "  const world: IWorld | null = null;",
  "  expect([world, typeof existsSync, typeof join, typeof readFile, typeof version]).toEqual([null, \"function\", \"function\", \"function\", \"string\"]);",
  '  expect((greet as (n: string, l?: boolean) => string)("Ann", true)).toBe("HELLO, ANN!");',
  "});",
  "",
].join("\n");
const oneTask = planOf(task("shout the greeting", NEW_TEST));
const committedOrEnded = (j: any) => kinds(j).includes("task_committed") || kinds(j).includes("check_failed") || ended(j);
const taskSha = (job: any) => (job.events.find((e: any) => e.kind === "task_committed")?.detail as string).split(": ")[1];
const REFUSAL = `The package list does not name ${PAD}, which ${NEW_TEST} imports. Ask for it with add_package.`;

describe("the package-list guard before a task commit (FR234 (2))", () => {
  it("(c) an imported package in node_modules but not in package.json, with an allowed request, is put back and committed with the task", async () => {
    const api = serverWith("putback", 6, guardRunner);
    manifestSkips = 1;
    const id = await start(api, oneTask, [addPackage(PAD, "1.3.0"), edit(NEW_TEST, padTest), finish, edit("src/greet.ts", GREET_LOUD), finish]);
    await answer(api, id, "allow");
    const job = await waitUntil(api, id, (j) => kinds(j).includes("task_committed") || ended(j), "task 1's commit");
    expect(job.events.filter((e: any) => e.kind === "packages_restored")).toEqual([
      expect.objectContaining({ detail: `task 1: put back in the package list before the commit: ${PAD}@1.3.0` }),
    ]);
    const wt = worktreeOf(api);
    const sha = taskSha(job);
    expect(pkgJsonOf(git(wt, "show", `${sha}:package.json`)).dependencies?.[PAD]).toBe("1.3.0");
    expect(git(wt, "show", "--stat", "--format=", sha)).toContain("bun.lock");
  }, 240000);

  it("(d) the same with no package request refuses the commit with a failed check naming the package and the file", async () => {
    const api = serverWith("refused", 6, guardRunner);
    let next: any = null;
    const id = await start(api, oneTask, [
      () => {
        writeNodeModule(worktreeOf(api), PAD);
        return edit(NEW_TEST, padTest);
      },
      finish,
      edit("src/greet.ts", GREET_LOUD),
      finish,
      () => {
        next = requests[requests.length - 1];
        return "{}";
      },
    ]);
    const job = await waitUntil(api, id, (j) => j.events.some((e: any) => e.kind === "check_failed" && e.detail.includes("package list")) || ended(j), "the guard's refusal");
    expect(job.events.filter((e: any) => e.kind === "check_failed" && e.detail.includes("package list"))).toEqual([
      expect.objectContaining({ detail: `task 1: ${REFUSAL}` }),
    ]);
    expect(kinds(job)).not.toContain("task_committed");
    expect(kinds(job)).not.toContain("packages_restored");
    await waitUntil(api, id, (j) => next !== null || ended(j), "the worker's next request");
    expect(JSON.stringify(next?.messages ?? [])).toContain(REFUSAL);
    // stopped so its later worker turns do not take the next case's scripted replies
    await api.post(`/v1/jobs/${id}/stop`);
    await waitUntil(api, id, (j) => j.state === "stopped" || ended(j), "the job to stop");
  }, 240000);

  it("(e) imports of a listed package, relative paths, node:, bun:, bun and built-ins never trip the guard", async () => {
    const api = serverWith("notrip", 6, guardRunner);
    const id = await start(api, oneTask, [
      () => {
        writeNodeModule(worktreeOf(api), PAD);
        return edit(NEW_TEST, plainTest);
      },
      finish,
      edit("src/greet.ts", GREET_LOUD),
      finish,
    ]);
    const job = await waitUntil(api, id, committedOrEnded, "task 1's commit");
    expect(kinds(job)).toContain("task_committed");
    expect(kinds(job)).not.toContain("packages_restored");
    expect(job.events.filter((e: any) => e.kind === "check_failed" && e.detail.includes("package list"))).toEqual([]);
    expect(installs.length).toBe(0);
  }, 240000);
});

/**
 * M63zzzzzr-T2b: two more guard cases. (e2) a package that is listed and installed never trips it. (f) it does not run for a Python
 * project, even when an unlisted installed package sits in a root node_modules and a changed .ts file imports it.
 */
const pyProposal = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "A scenario",
      given: [{ phrase: 'the name "{name}"', args: ["Alice"] }],
      when: [{ phrase: "I greet them", args: [] }],
      then: [{ new_step: 'the greeting shouts "HELLO, ALICE!"' }],
    },
  ],
});
const pySteps = JSON.stringify({
  files: [
    {
      path: "features/steps/shout_steps.py",
      content: `from typing import Any

from behave import then  # pyright: ignore[reportUnknownVariableType]

from kit.greet import greet


@then('the greeting shouts "{expected}"')
def step_check(context: Any, expected: str) -> None:
    shout: Any = greet  # greet takes no loud flag until the task adds it
    try:
        result = shout(context.name, True)
    except TypeError:
        result = None
    assert result == expected
`,
    },
  ],
});
const PY_TEST = "tests/test_greet.py";
const PY_FILE = "src/kit/greet.py";
const PY_TS_FILE = "src/kit/pad.ts";
const pyTask = { goal: "shout the greeting", files: [PY_FILE, PY_TS_FILE], test_file: PY_TEST, unit_test_command: `uv run --frozen pytest ${PY_TEST}`, scenarios: ["A scenario"] };
const pyFailingTest = 'from kit.greet import greet\n\n\ndef test_loud() -> None:\n    assert greet("Ann", True) == "HELLO, ANN!"  # type: ignore[call-arg]\n';
const GREET_PY = 'def greet(name: str, loud: bool = False) -> str:\n    if loud:\n        return f"HELLO, {name.upper()}!"\n    return f"Hello, {name}!"\n';
const padTs = 'import leftPad from "left-pad";\n\nexport const padded = (s: string): string => leftPad(s, 5);\n';

describe("the package-list guard: a listed package and a Python project (M63zzzzzr-T2b)", () => {
  it("(e2) an imported package that is listed in package.json and present in node_modules never trips the guard", async () => {
    const api = serverWith("listed", 6, guardRunner);
    manifestSkips = 0;
    const id = await start(api, oneTask, [addPackage(PAD, "1.3.0"), edit(NEW_TEST, padTest), finish, edit("src/greet.ts", GREET_LOUD), finish]);
    await answer(api, id, "allow");
    const job = await waitUntil(api, id, committedOrEnded, "task 1's commit");
    const wt = worktreeOf(api);
    expect(pkgJsonOf(readFileSync(join(wt, "package.json"), "utf-8")).dependencies?.[PAD]).toBe("1.3.0");
    expect(existsSync(join(wt, "node_modules", PAD, "package.json"))).toBe(true);
    expect(kinds(job)).toContain("task_committed");
    expect(job.events.filter((e: any) => e.kind === "packages_restored" && e.detail.includes("put back in the package list before the commit"))).toEqual([]);
    expect(job.events.filter((e: any) => e.kind === "check_failed" && e.detail.includes("The package list does not name"))).toEqual([]);
  }, 240000);

  it("(f) a Python project: an unlisted installed package imported by a changed .ts file is left alone and the task commits", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root-py"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "python" });
    const config = JSON.parse(readFileSync(configFile, "utf-8"));
    for (const project of config.projects) {
      project.commands = { ...project.commands, lint_file: "uv run --frozen ruff check {file}", typecheck_file: "uv run --frozen pyright {file}" };
      for (const key of Object.keys(project.commands)) project.commands[key] = String(project.commands[key]).replace(/^uv run (?!--frozen)/, "uv run --frozen ");
    }
    writeFileSync(configFile, JSON.stringify(config));
    const api = serverWith("python", 6, guardRunner);
    replies.length = 0;
    installs.length = 0;
    replies.push(JSON.stringify({ questions: [] }), pyProposal);
    const created = (await (await api.post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
    await waitUntil(api, created.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
    const putUnlistedPackage = () => {
      const wt = worktreeOf(api);
      writeNodeModule(wt, PAD);
      // a Python project's git does not ignore node_modules, so keep it and the root package.json out of the task's changes locally
      const exclude = git(wt, "rev-parse", "--path-format=absolute", "--git-path", "info/exclude").trim();
      mkdirSync(join(exclude, ".."), { recursive: true });
      writeFileSync(exclude, "node_modules/\npackage.json\n", { flag: "a" });
      writeFileSync(join(wt, "package.json"), `${JSON.stringify({ name: "py-demo", version: "1.0.0", dependencies: {} }, null, 2)}\n`);
      return edit(PY_TS_FILE, padTs);
    };
    replies.push(pySteps, planOf(pyTask), edit(PY_TEST, pyFailingTest), finish, () => putUnlistedPackage(), edit(PY_FILE, GREET_PY), finish);
    requests.length = 0;
    expect((await api.post(`/v1/jobs/${created.id}/approve`)).status).toBe(200);
    const job = await waitUntil(api, created.id, committedOrEnded, "task 1's commit");
    const wt = worktreeOf(api);
    expect(JSON.stringify([job.state, job.events.slice(-6), job.checks?.slice(-3)])).toContain("task_committed");
    expect(existsSync(join(wt, "node_modules", PAD, "package.json"))).toBe(true);
    expect(pkgJsonOf(readFileSync(join(wt, "package.json"), "utf-8")).dependencies?.[PAD]).toBeUndefined();
    expect(JSON.stringify([job.state, job.events.slice(-4)])).toContain("task_committed");
    expect(kinds(job)).toContain("task_committed");
    expect(job.events.filter((e: any) => e.kind === "packages_restored" && e.detail.includes("put back in the package list"))).toEqual([]);
    expect(job.events.filter((e: any) => e.kind === "check_failed" && e.detail.includes("The package list does not name"))).toEqual([]);
    expect(installs.length).toBe(0);
    expect(git(wt, "show", "--name-only", "--format=", taskSha(job))).toContain(PY_TS_FILE);
  }, 240000);
});
