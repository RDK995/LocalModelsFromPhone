import { describe, it, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";

/** FR242 (3) / AC241: on a screen kit project the kit's packages count as allowed: no package question for them. */

const base = mkdtempSync(join(tmpdir(), "jobs-screen-kit-packages-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: Array<string | (() => string)> = [];
let requests: string[] = [];
const fakeOllama = {
  chat: (req: unknown) => {
    requests.push(JSON.stringify(req));
    const next = replies.shift();
    const content = typeof next === "function" ? next() : next ?? "{}";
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

let argvs: string[][] = [];
const installRunner = async (_cwd: string, argv: string[], _timeoutMs: number) => {
  argvs.push(argv);
  return { exit_status: 0, output: "installed", timed_out: false };
};

const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
const worktreesDir = join(base, "worktrees");
setValidToken("t");
const server = createServer({
  ollama: fakeOllama,
  port: 0,
  projects: { configFile },
  jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir, taskLimits: { taskAttemptCap: 1, taskTurnCap: 8, taskWallMs: 60000, installRunner, installTimeoutMs: 1234 } },
});
afterAll(() => server.stop(true));
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) =>
  fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth });

async function waitUntil(id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what} ${JSON.stringify([job.events.slice(-3), job.checks.slice(-3)])}`);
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
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
    },
  ],
});
const planFor = (files: string[]) => JSON.stringify({ tasks: [{ goal: "shout the greeting", files, unit_test_command: "bun test", scenarios: ["Shout at Ann"] }] });
const GREET_LOUD =
  "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const fix = JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_LOUD });
const finish = JSON.stringify({ action: "finish", summary: "done" });
const addPackage = (pkg: string, version: string) =>
  JSON.stringify({ action: "add_package", registry: "npm", package: pkg, version, reason: "the UI needs it" });

/** Starts a job on `project`, approves it and returns the job once it needs the owner's package answer or has ended. */
async function runJob(project: string, afterApprove: Array<string | (() => string)>, files = ["src/greet.ts"]): Promise<any> {
  replies.length = 0;
  requests = [];
  argvs = [];
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await post("/v1/jobs", { project, request: "shout at people" })).json()) as any;
  await waitUntil(job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  replies.push(goodSteps, planFor(files), ...afterApprove);
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return waitUntil(job.id, (j) => (j.state === "waiting_for_you" && j.waiting_for === "package") || j.state === "ready_for_sign_off" || j.state === "stuck", "a package question or an end state");
}
/** Refuses the open package question and waits until the job has ended, so the project is free for the next job. */
async function settle(id: string): Promise<void> {
  expect((await post(`/v1/jobs/${id}/package/refuse`)).status).toBe(200);
  await waitUntil(id, (j) => j.state === "ready_for_sign_off" || j.state === "stuck", "an end state");
}
const kinds = (job: any) => job.events.map((e: any) => e.kind);

const KIT_PACKAGES: Array<[string, string]> = [
  ["react", "19.2.3"],
  ["react-dom", "19.2.3"],
  ["@testing-library/react", "16.3.3"],
  ["happy-dom", "20.12.0"],
];

describe("a screen kit project's packages count as allowed (FR242 (3), AC241)", () => {
  it("setup: a kit project and a plain project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    const kit = await createProject(configFile, { name: "kitdemo", language: "typescript" });
    await createProject(configFile, { name: "plain", language: "typescript" });
    const file = join(kit.folder, "package.json");
    writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, "utf-8")), kenCodeKit: "typescript-screen" }, null, 2) + "\n");
    Bun.spawnSync(["git", "add", "package.json"], { cwd: kit.folder });
    Bun.spawnSync(["git", "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "kit marker for the test"], { cwd: kit.folder });
  }, 240000);

  it("(a) react, react-dom, @testing-library/react and happy-dom: no question, no install, no request entry, kit feedback", async () => {
    const job = await runJob("kitdemo", [...KIT_PACKAGES.map(([p, v]) => addPackage(p, v)), fix, finish]);
    expect(job.state).toBe("ready_for_sign_off");
    expect(kinds(job)).not.toContain("package_requested");
    expect(argvs.filter((a) => a[1] === "add")).toEqual([]);
    expect(job.package_requests).toEqual([]);
    const sent = requests.join("\n");
    for (const [p] of KIT_PACKAGES) expect(sent).toContain(`${p} is part of the screen kit and already installed`);
  }, 240000);

  it("(b) a package outside the kit (zod) still asks as today", async () => {
    const job = await runJob("kitdemo", [addPackage("zod", "3.23.8")]);
    expect(job.state).toBe("waiting_for_you");
    expect(job.waiting_for).toBe("package");
    expect(kinds(job)).toContain("package_requested");
    expect(job.package_requests.map((r: any) => r.package)).toEqual(["zod"]);
    await settle(job.id);
  }, 240000);

  it("(c) a project without the kit asks for react-dom as today", async () => {
    const job = await runJob("plain", [addPackage("react-dom", "19.2.3")]);
    expect(job.state).toBe("waiting_for_you");
    expect(job.waiting_for).toBe("package");
    expect(kinds(job)).toContain("package_requested");
    expect(job.package_requests.map((r: any) => r.package)).toEqual(["react-dom"]);
    await settle(job.id);
  }, 240000);

  it("(d) package-list guard: on a kit project an imported happy-dom in node_modules but not in package.json is not a gap", async () => {
    const dom = JSON.stringify({ action: "edit", path: "src/dom.ts", content: '// @ts-ignore\nimport { Window } from "happy-dom";\nexport const DomWindow = Window;\n' });
    let seeded = false;
    const seed = (): string => {
      if (!seeded) {
        seeded = true;
        for (const dir of Bun.spawnSync(["ls", worktreesDir]).stdout.toString().split("\n").filter(Boolean)) {
          const pkg = join(worktreesDir, dir, "node_modules", "happy-dom");
          try {
            mkdirSync(pkg, { recursive: true });
            writeFileSync(join(pkg, "package.json"), JSON.stringify({ name: "happy-dom", version: "20.12.0" }));
          } catch {}
        }
      }
      return dom;
    };
    const job = await runJob("kitdemo", [seed, fix, finish], ["src/greet.ts", "src/dom.ts"]);
    expect(job.state).toBe("ready_for_sign_off");
    expect(JSON.stringify(job.checks)).not.toContain("does not name happy-dom");
    expect(kinds(job)).not.toContain("packages_restored");
  }, 240000);
});
