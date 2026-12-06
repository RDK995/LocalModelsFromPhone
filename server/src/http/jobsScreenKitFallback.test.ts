/**
 * M63zzzzzzbb-T2 (FR242 (4), AC241): on a screen kit project (package.json marker kenCodeKit "typescript-screen") the old mid-job
 * set-up paths do nothing: the React tsconfig repair (FR162 (2)), the DOM lib paths (FR240 (1)(a), (1)(b), (2)) and the happy-dom
 * preload (FR184). No file edit, no commit, no install, none of their events. Through the job API with a scripted model, the real
 * red gate and a recording install runner. The project is a plain TypeScript project (tsconfig.json without DOM or jsx, no happy-dom)
 * plus the kit marker, so every path would act today if it were not for the marker.
 */
import { describe, it, expect, afterAll } from "bun:test";
import { spawnSync } from "child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { hasScreenKit } from "../jobs/screenKitLay";

const base = mkdtempSync(join(tmpdir(), "jobs-screen-kit-fallback-"));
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

const installs: Array<{ cwd: string; argv: string[] }> = [];
const installRunner = async (cwd: string, argv: string[], _timeoutMs: number) => {
  installs.push({ cwd, argv });
  return { exit_status: 0, output: "installed", timed_out: false };
};

const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const servers: Array<ReturnType<typeof createServer>> = [];
afterAll(() => servers.forEach((s) => s.stop(true)));
function serverWith(name: string, opts: { menu?: boolean; turnCap?: number; redGreen?: boolean } = {}) {
  const server = createServer({
    ollama,
    port: 0,
    projects: { configFile },
    jobs: {
      ...(opts.menu ? { checkMenu: true } : {}),
      scenarioReview: false,
      stepDefinitionReview: false,
      jobsDir: join(base, `jobs-${name}`),
      worktreesDir: join(base, `wt-${name}`),
      taskLimits: { clock: () => 0, taskAttemptCap: 6, taskTurnCap: opts.turnCap ?? 8, taskWallMs: 600_000, redGreen: opts.redGreen ?? false, installRunner, installTimeoutMs: 1234 },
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
const edit = (path: string, content: string) => JSON.stringify({ action: "edit", path, content });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const addPackage = (pkg: string, version: string) =>
  JSON.stringify({ action: "add_package", registry: "npm", package: pkg, version, reason: "the UI needs it" });

/** A ready TypeScript project that carries the screen kit marker (the marker does not change the lock file, so the job's frozen install still works). */
async function kitProject(name: string): Promise<string> {
  await createProject(configFile, { name, language: "typescript" });
  const folder = join(base, "root", name);
  const file = join(folder, "package.json");
  const pkg = JSON.parse(readFileSync(file, "utf8"));
  pkg.kenCodeKit = "typescript-screen";
  writeFileSync(file, JSON.stringify(pkg, null, 2) + "\n");
  git(folder, "add", "-A");
  git(folder, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "-m", "test: the screen kit marker");
  expect(hasScreenKit(folder)).toBe(true);
  expect(JSON.parse(readFileSync(join(folder, "tsconfig.json"), "utf8")).compilerOptions.lib).toEqual(["ES2022"]);
  return folder;
}

/** Nothing of the set-up paths happened: files as before, no commit, no install, none of the events. */
function expectNothingDone(job: any, folder: string, tsconfigBefore: string) {
  const wt = job.worktree.path;
  expect(readFileSync(join(wt, "tsconfig.json"), "utf8")).toBe(tsconfigBefore);
  expect(existsSync(join(wt, "bunfig.toml"))).toBe(false);
  expect(existsSync(join(wt, "test", "happydom.ts"))).toBe(false);
  const subjects = git(wt, "log", "--format=%s");
  expect(subjects).not.toContain("tsconfig DOM");
  for (const l of subjects.split("\n").filter((s) => / task \d/.test(s))) expect(l).not.toContain("tsconfig");
  expect(installs).toEqual([]);
  for (const kind of ["tsconfig_set_for_react", "tsconfig_dom_added", "tsconfig_not_set", "dom_test_preload_set", "dom_test_preload_not_set", "interaction_deps_added"]) {
    expect(kinds(job)).not.toContain(kind);
  }
  // the project's own folder is untouched too
  expect(readFileSync(join(folder, "tsconfig.json"), "utf8")).toBe(tsconfigBefore);
}

const shout = JSON.stringify({
  feature: "Greeting",
  scenarios: [
    {
      name: "Shout at Ann",
      given: [pick("the name {string}", "Ann")],
      when: [pick("I greet them")],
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
const GREET_LOUD =
  "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const fix = edit("src/greet.ts", GREET_LOUD);
const LOUD = "src/loud.test.ts";
const testWith = (importLine: string) =>
  `import { expect, test } from "bun:test";\n${importLine}\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect((greet as (n: string, l?: boolean) => string)("Ann", true)).toBe("HELLO, ANN!");\n});\n`;
const PLAIN_TEST = testWith('import { basename } from "node:path";\nbasename("x");');
const DRAWING_TEST = testWith('import { render } from "@testing-library/react";\nrender(null);');
const loudTask = { goal: "shout the greeting", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout at Ann"] };
const planOf = (t: object) => JSON.stringify({ tasks: [t] });

/** A red/green job on `project`, up to an end state. */
async function loudJob(api: Api, project: string, afterApprove: string[], until: (j: any) => boolean): Promise<any> {
  replies.length = 0;
  installs.length = 0;
  replies.push(noQuestions, shout);
  const made = (await (await api.post("/v1/jobs", { project, request: "shout at people" })).json()) as any;
  await waitUntil(api, made.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "approval");
  replies.push(goodSteps, ...afterApprove);
  expect((await api.post(`/v1/jobs/${made.id}/approve`)).status).toBe(200);
  const job = await waitUntil(api, made.id, until, "the end of the task");
  const res = await api.post(`/v1/jobs/${made.id}/stop`);
  if (res.status === 200) await waitUntil(api, made.id, (j) => ["stopped", "stuck", "ready_for_sign_off"].includes(j.state), "an ended job");
  return job;
}
const ended = (j: any) => j.state === "stuck" || j.state === "ready_for_sign_off";

describe("M63zzzzzzbb-AC2: on a screen kit project the old mid-job set-up paths do nothing (FR242 (4))", () => {
  it("setup: five ready TypeScript projects that carry the kit marker", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    for (const name of ["kita", "kitb", "kitc", "kitd", "kite"]) await kitProject(name);
  }, 480000);

  it("(a) react-dom is a kit package: answered at once (no install, no question), so the React tsconfig repair is never reached and tsconfig.json is as before", async () => {
    const folder = join(base, "root", "kita");
    const before = readFileSync(join(folder, "tsconfig.json"), "utf8");
    const api = serverWith("a", { redGreen: true });
    const job = await loudJob(api, "kita", [planOf(loudTask), edit(LOUD, PLAIN_TEST), finish, addPackage("react-dom", "19.2.3"), fix, finish], ended);
    expect(job.state).toBe("ready_for_sign_off");
    expect(kinds(job)).not.toContain("package_requested");
    expectNothingDone(job, folder, before);
  }, 400000);

  it("(b) checks that open, type or click: no DOM added to tsconfig.json, no happy-dom install", async () => {
    const folder = join(base, "root", "kitb");
    const before = readFileSync(join(folder, "tsconfig.json"), "utf8");
    const api = serverWith("b", { menu: true });
    installs.length = 0;
    replies.length = 0;
    const click = {
      name: "The page shows it",
      label: "new",
      given: [pick("the project folder has a package.json")],
      when: [pick("I open the component in {string}", "src/App.tsx")],
      then: [pick("the page contains the text {string}", "Hello")],
    };
    replies.push(noQuestions, JSON.stringify({ feature: "Page", scenarios: [click] }));
    const made = (await (await api.post("/v1/jobs", { project: "kitb", request: "add a page" })).json()) as any;
    await waitUntil(api, made.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "approval");
    expect((await api.post(`/v1/jobs/${made.id}/approve`)).status).toBe(200);
    const job = await waitUntil(api, made.id, (j) => j.state === "stuck", "stuck after planning");
    expect(kinds(job)).toContain("checks_frozen");
    expectNothingDone(job, folder, before);
  }, 400000);

  it("(c) a task that writes an .html page and no .tsx: no DOM commit, no tsconfig event", async () => {
    const folder = join(base, "root", "kitc");
    const before = readFileSync(join(folder, "tsconfig.json"), "utf8");
    const api = serverWith("c");
    const files = ["src/index.html", "src/index.ts"];
    const task = { goal: "add the page", files, unit_test_command: "bun test", scenarios: ["Shout at Ann"] };
    const job = await loudJob(api, "kitc", [planOf(task), edit("src/index.html", '<html lang="en"></html>\n'), edit("src/index.ts", "export {};\n"), finish], (j) => ended(j) || ofKind(j, "task_committed").length > 0 || ofKind(j, "task_question").length > 0);
    expect(job.plan.tasks[0].files).toEqual(files);
    // the guarded code ran before task 1's first worker turn: task 1's checks ran after its worker turns (the finish), so a task-1 check entry proves a turn was reached
    expect(job.checks.some((c: any) => c.task === 0)).toBe(true);
    expectNothingDone(job, folder, before);
  }, 400000);

  it("(d) a typecheck that asks for DOM: the check is returned as it is, no edit, no commit, no rerun", async () => {
    const folder = join(base, "root", "kitd");
    const before = readFileSync(join(folder, "tsconfig.json"), "utf8");
    writeFileSync(join(folder, "src", "index.test.ts"), 'import { expect, test } from "bun:test";\n\ntest("one", () => {\n  expect(1).toBe(1);\n});\n');
    git(folder, "add", "src/index.test.ts");
    git(folder, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "-m", "test: a unit test");
    const line = "Cannot find name 'document'. Do you need to change your target library? Try changing the 'lib' compiler option to include 'dom'.";
    writeFileSync(join(base, "ok.sh"), "exit 0\n");
    writeFileSync(
      join(base, "tc.sh"),
      `if grep -q document src/index.ts 2>/dev/null && ! grep -qi '"DOM"' tsconfig.json; then echo "src/index.ts(2,1): error TS2584: ${line}"; exit 1; fi\nexit 0\n`,
    );
    const cfg = JSON.parse(readFileSync(configFile, "utf-8"));
    const entry = cfg.projects.find((p: any) => p.name === "kitd");
    entry.commands.lint = `sh ${join(base, "ok.sh")}`;
    entry.commands.typecheck = `sh ${join(base, "tc.sh")}`;
    entry.commands.lint_file = `sh ${join(base, "ok.sh")} {file}`;
    entry.commands.typecheck_file = `sh ${join(base, "ok.sh")}`;
    writeFileSync(configFile, JSON.stringify(cfg));
    const api = serverWith("d");
    const task = { goal: "add the index", files: ["src/index.ts"], unit_test_command: "bun test src/index.test.ts", scenarios: ["Shout at Ann"] };
    const job = await loudJob(api, "kitd", [planOf(task), edit("src/index.ts", "export const el = document.querySelector('p');\nexport {};\n"), finish, "{}", "{}", "{}"], (j) => ended(j) || ofKind(j, "task_committed").length > 0 || ofKind(j, "task_retry").length > 0 || ofKind(j, "task_question").length > 0);
    // the typecheck did ask for DOM (it failed on it) and the server did nothing about it
    expect(job.checks.some((c: any) => c.check === "typecheck" && String(c.output).includes("TS2584"))).toBe(true);
    expectNothingDone(job, folder, before);
  }, 400000);

  it("(e) a red test that imports Testing Library: no happy-dom install, no bunfig.toml, no test/happydom.ts, no preload event", async () => {
    const folder = join(base, "root", "kite");
    // a stand-in @testing-library/react (committed past .gitignore), so the red test's import resolves and typechecks without an install
    const stubDir = join(folder, "node_modules", "@testing-library", "react");
    mkdirSync(stubDir, { recursive: true });
    writeFileSync(join(stubDir, "package.json"), JSON.stringify({ name: "@testing-library/react", version: "1.0.0", main: "index.js", types: "index.d.ts" }));
    writeFileSync(join(stubDir, "index.js"), "export function render(ui) { return ui; }\nexport function cleanup() {}\n");
    writeFileSync(join(stubDir, "index.d.ts"), "export declare function render(ui: unknown): unknown;\nexport declare function cleanup(): void;\n");
    git(folder, "add", "-f", "node_modules/@testing-library/react");
    git(folder, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "-m", "test: a stand-in Testing Library");
    const before = readFileSync(join(folder, "tsconfig.json"), "utf8");
    const api = serverWith("e", { redGreen: true });
    const job = await loudJob(api, "kite", [planOf(loudTask), edit(LOUD, DRAWING_TEST), finish, fix, finish], (j) => ended(j) || ofKind(j, "red_passed").length > 0);
    // the red gate was reached: the red test was held, so the test-set-up preload decision ran on this path
    expect(ofKind(job, "red_passed").length).toBeGreaterThan(0);
    expectNothingDone(job, folder, before);
  }, 400000);
});
