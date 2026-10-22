import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { NEW_TEST_SAME_TASK_RULE } from "../jobs/taskPlan";

/**
 * M51zzn-AC1, M51zzn-AC2 (FR71, FR68, AC55): the FR71 split's plan check counts a test file as existing only when it is
 * tracked at the job branch's last commit, not when a failed attempt merely left it on disk; the split request carries the
 * same new-test-same-task rule as the first planning request.
 */

const base = mkdtempSync(join(tmpdir(), "jobs-split-newtest-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const replies: string[] = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: unknown) => {
    requests.push(request);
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

const configFile = join(base, "projects.json");
setValidToken("t");
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const servers: Array<ReturnType<typeof createServer>> = [];
afterAll(() => servers.forEach((s) => s.stop(true)));

function serverWith(name: string) {
  const server = createServer({
    ollama: fakeOllama,
    port: 0,
    projects: { configFile },
    jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir: join(base, `jobs-${name}`), worktreesDir: join(base, `wt-${name}`), taskLimits: { clock: () => 0, taskTurnCap: 1, taskWallMs: 600_000 } },
  });
  servers.push(server);
  return {
    post: (path: string, body?: unknown) =>
      fetch(`http://127.0.0.1:${server.port}${path}`, { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) }),
    get: (path: string) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers: auth }),
  };
}
type Api = ReturnType<typeof serverWith>;

async function waitUntil(api: Api, id: string, ok: (job: any) => boolean, what: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await api.get(`/v1/jobs/${id}`)).json()) as any;
    if (ok(job)) return job;
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}/${job.stage}, wanted ${what} ${JSON.stringify([job.events.slice(-4), job.model_calls.slice(-3)])}`);
    await Bun.sleep(50);
  }
}
const waitingForQuestion = (api: Api, id: string) =>
  waitUntil(api, id, (j) => (j.state === "waiting_for_you" && j.waiting_for === "task_question") || j.state === "stuck" || j.state === "ready_for_sign_off", "waiting for a task question");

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
const TRACKED_TEST = "src/greet.test.ts";
const task = (goal: string, over: object = {}) => ({ goal, files: ["src/greet.ts", NEW_TEST], unit_test_command: "bun test", scenarios: ["Shout at Ann"], ...over });
const planOf = (...tasks: object[]) => JSON.stringify({ tasks });
const finish = JSON.stringify({ action: "finish", summary: "done" });
/** The failing attempt writes a new test file and leaves it uncommitted; the scenario still fails. */
const writeTest = JSON.stringify({
  action: "edit",
  path: NEW_TEST,
  content: 'import { expect, it } from "bun:test";\nimport { greet } from "./greet.ts";\nit("greets", () => {\n  expect(greet("Ann")).toContain("Ann");\n});\n',
});

const planRequests = () => requests.filter((r) => r.format?.properties?.tasks);
const firstUser = (r: any) => r.messages.find((m: any) => m.role === "user").content as string;
const kinds = (job: any) => job.events.map((e: any) => e.kind);

/** Runs a job whose task fails three times (the third leaves an uncommitted new test) and then asks for a split; `splits` are the planner's split replies. */
async function jobUntilSplit(api: Api, splits: string[]): Promise<any> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), shout);
  const job = (await (await api.post("/v1/jobs", { project: "demo", request: "shout at people" })).json()) as any;
  await waitUntil(api, job.id, (j) => j.state === "waiting_for_you" && j.waiting_for === "approval", "waiting for approval");
  replies.push(goodSteps, planOf(task("shout the greeting")), finish, finish, writeTest, ...splits);
  requests.length = 0;
  expect((await api.post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return waitingForQuestion(api, job.id);
}

const sub = (goal: string, over: object = {}) => task(goal, over);
const codeOnlySplit = planOf(
  sub("make greet take a loud flag", { files: ["src/greet.ts"], unit_test_command: `bun test ${NEW_TEST}` }),
  sub("tidy greet", { files: ["src/greet.ts"], scenarios: [] })
);
const codeAndTestSplit = planOf(
  sub("make greet take a loud flag", { unit_test_command: `bun test ${NEW_TEST}` }),
  sub("tidy greet", { files: ["src/greet.ts"], scenarios: [] })
);
const trackedTestSplit = planOf(
  sub("make greet take a loud flag", { files: ["src/greet.ts"], unit_test_command: `bun test ${TRACKED_TEST}` }),
  sub("tidy greet", { files: ["src/greet.ts"], scenarios: [] })
);

describe("the FR71 split counts a test file as existing only when tracked at the last commit (M51zzn)", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
  }, 240000);

  it("M51zzn-AC1: a split that runs an uncommitted new test without giving it to the sub-task is refused with a fix-it reason, and the planner is asked again", async () => {
    const api = serverWith("ac1");
    const waiting = await jobUntilSplit(api, [codeOnlySplit, codeAndTestSplit]);
    const splitCalls = waiting.model_calls.filter((c: any) => c.step === "split");
    expect(splitCalls[0].outcome).toBe("invalid");
    expect(splitCalls[0].detail).toContain(`runs the test file "${NEW_TEST}"`);
    expect(splitCalls[0].detail).toContain(`Add "${NEW_TEST}" to task 1's files`);
    const plans = planRequests();
    expect(plans.length).toBe(3);
    expect(firstUser(plans[1])).not.toContain("Your previous split was rejected");
    expect(firstUser(plans[2])).toContain("Your previous split was rejected");
    expect(firstUser(plans[2])).toContain(`Add "${NEW_TEST}" to task 1's files`);
    expect(splitCalls[1].outcome).toBe("ok");
    expect(kinds(waiting)).toContain("task_split");
  }, 240000);

  it("M51zzn-AC2: the split request carries the new-test-same-task rule, as the first planning request does", async () => {
    const api = serverWith("rule");
    await jobUntilSplit(api, [codeAndTestSplit]);
    const plans = planRequests();
    expect(plans.length).toBe(2);
    expect(plans[0].messages[0].content).toContain(NEW_TEST_SAME_TASK_RULE);
    expect(plans[1].messages[0].content).toContain(NEW_TEST_SAME_TASK_RULE);
  }, 240000);

  it("M51zzn-AC2: a split whose sub-task holds both the code and the new test passes and the job carries on", async () => {
    const api = serverWith("both");
    const waiting = await jobUntilSplit(api, [codeAndTestSplit]);
    expect(kinds(waiting)).toContain("task_split");
    expect(waiting.task_splits[0].into.map((t: any) => t.goal)).toEqual(["make greet take a loud flag", "tidy greet"]);
    const splitCalls = waiting.model_calls.filter((c: any) => c.step === "split");
    expect(splitCalls.length).toBe(1);
    expect(splitCalls[0].outcome).toBe("ok");
    expect(requests.filter((r) => r.format?.properties?.action).length).toBeGreaterThanOrEqual(4);
  }, 240000);

  it("M51zzn-AC2: a unit test file tracked at the last commit still counts as existing", async () => {
    const api = serverWith("tracked");
    const waiting = await jobUntilSplit(api, [trackedTestSplit]);
    const splitCalls = waiting.model_calls.filter((c: any) => c.step === "split");
    expect(splitCalls.length).toBe(1);
    expect(splitCalls[0].outcome).toBe("ok");
    expect(kinds(waiting)).toContain("task_split");
    expect(planRequests().length).toBe(2);
  }, 240000);
});
