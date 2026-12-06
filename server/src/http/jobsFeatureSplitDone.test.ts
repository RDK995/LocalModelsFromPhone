import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createProject } from "../jobs/createProject";
import { JobService } from "../jobs/jobs";
import { createJobWorktree } from "../jobs/worktree";

// M63zzzzzzp T3 (FR253 (3), (4), AC252): in a feature's later job a split that keeps a sub-task whose checks already pass (earlier
// jobs built it) is refused with a reason naming it, and the planner is asked again; a standalone job and a feature's first job keep
// today's split. The job-API harness has no feature-linked job, so splitTask is called directly on a job built by hand.
const base = mkdtempSync(join(tmpdir(), "jobs-feature-split-done-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const configFile = join(base, "projects.json");
const DONE_TEST = "src/hello.test.ts";
const PASSING = `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("hello", () => {\n  expect(greet("Ann")).toBe("Hello, Ann!");\n});\n`;
const ALL = ["src/greet.ts", DONE_TEST, "src/bob.test.ts", "src/cy.test.ts", "src/di.test.ts"];
const parent = { goal: "greet everyone", files: ALL, test_file: "src/all.test.ts", unit_test_command: "bun test src/all.test.ts", scenarios: [] as string[] };
const sub = (goal: string, testFile: string) => ({ goal, files: ["src/greet.ts", testFile], test_file: testFile, unit_test_command: `bun test ${testFile}`, scenarios: [] as string[] });
const doneFirst = JSON.stringify({ tasks: [sub("greet Ann", DONE_TEST), sub("greet Bob", "src/bob.test.ts")] });
const goodSecond = JSON.stringify({ tasks: [sub("greet Cy", "src/cy.test.ts"), sub("greet Di", "src/di.test.ts")] });
let folder = "";
let n = 0;

/** A job over a fresh worktree whose first scripted split reply keeps a sub-task whose checks already pass at HEAD. */
async function split(feature?: { index: number }) {
  const id = `j${++n}`;
  const worktree = await createJobWorktree(folder, "typescript", id, join(base, "wts"));
  writeFileSync(join(worktree.path, DONE_TEST), PASSING);
  const replies = [doneFirst, goodSecond];
  const requests: any[] = [];
  const model = {
    chat: (request: unknown) => {
      requests.push(request);
      const content = replies.shift() ?? "{}";
      return (async function* () {
        yield { message: { role: "assistant", content }, done: true };
      })();
    },
  } as never;
  const service = new JobService(join(base, "jobs"), model, () => ({ folder, language: "typescript" }), join(base, "wts"), undefined, undefined, {}, {});
  const job: any = {
    id, project: "demo", request: "greet people", events: [], checks: [], model_calls: [], protected_tests: [], frozen_checks: null,
    plan: { tasks: [parent] },
    worktree,
    ...(feature ? { feature: { id: "feat1", index: feature.index, total: 3, branch: "b" } } : {}),
  };
  const into = await (service as any).splitTask(job, 0, worktree.path, { reason: "the checks failed", output: "", check: null });
  return { job, into: into as Array<{ goal: string }> | null, requests };
}
const goals = (into: Array<{ goal: string }> | null) => (into ?? []).map((t) => t.goal);
const userText = (request: any) => String(request.messages.at(-1).content);

describe("a split that keeps a sub-task earlier jobs already built (FR253 (3))", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
  }, 240000);

  it("M63zzzzzzp-AC2 (a): a feature's second job refuses the split naming the done sub-task and accepts the next reply", async () => {
    const { job, into, requests } = await split({ index: 2 });
    expect(goals(into)).toEqual(["greet Cy", "greet Di"]);
    expect(requests.length).toBe(2);
    expect(userText(requests[0])).not.toContain("Your previous split was rejected");
    expect(userText(requests[1])).toContain("Your previous split was rejected");
    expect(userText(requests[1])).toContain('Sub-task "greet Ann" is already done');
    expect(job.model_calls.map((c: any) => c.outcome)).toEqual(["invalid", "ok"]);
    expect(job.checks).toEqual([]);
  }, 240000);

  it("M63zzzzzzp-AC2 (b): a standalone job accepts the same first reply at once", async () => {
    const { into, requests } = await split();
    expect(goals(into)).toEqual(["greet Ann", "greet Bob"]);
    expect(requests.length).toBe(1);
  }, 240000);

  it("M63zzzzzzp-AC2 (c): a feature's first job accepts the same first reply at once", async () => {
    const { into, requests } = await split({ index: 1 });
    expect(goals(into)).toEqual(["greet Ann", "greet Bob"]);
    expect(requests.length).toBe(1);
  }, 240000);
});
