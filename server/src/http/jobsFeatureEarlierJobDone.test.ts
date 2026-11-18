import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createProject } from "../jobs/createProject";
import { JobService } from "../jobs/jobs";
import { createJobWorktree } from "../jobs/worktree";

// M63zzzzzzp T2 (FR253 (2), (4), AC252): in a feature's later job, a task whose red test passes at once and whose file the base
// commit already has (built by an earlier job) runs the already-done check; a standalone job and a feature's first job keep the turn-down.
// The job-API harness has no feature-linked job, so checkRed is called directly on a job built by hand over a real worktree.
const base = mkdtempSync(join(tmpdir(), "jobs-feature-earlier-done-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const configFile = join(base, "projects.json");
const noModel = {
  chat: () => {
    throw new Error("no model call expected");
  },
} as never;
const TEST_FILE = "src/hello.test.ts";
const PASSING = `import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("hello", () => {\n  expect(greet("Ann")).toBe("Hello, Ann!");\n});\n`;
const task = { goal: "greet Ann", files: ["src/greet.ts"], test_file: TEST_FILE, unit_test_command: `bun test ${TEST_FILE}`, scenarios: [] as string[] };
let folder = "";
let n = 0;

/** A job over a fresh worktree whose base commit already holds src/greet.ts, with a red test that passes at once; checkRed runs on it. */
async function check(feature?: { index: number }) {
  const id = `j${++n}`;
  const worktree = await createJobWorktree(folder, "typescript", id, join(base, "wts"));
  writeFileSync(join(worktree.path, TEST_FILE), PASSING);
  const service = new JobService(join(base, "jobs"), noModel, () => ({ folder, language: "typescript" }), join(base, "wts"), undefined, undefined, {}, {});
  const job: any = {
    id, project: "demo", events: [], checks: [], model_calls: [], protected_tests: [], frozen_checks: null,
    plan: { tasks: [task] },
    worktree,
    ...(feature ? { feature: { id: "feat1", index: feature.index, total: 3, branch: "b" } } : {}),
  };
  const ctx: any = { passedAtOnceTurnDowns: new Set(), tree: 0, redTests: new Map(), offLimitsSeen: new Set(), unclearedBlocks: new Map(), repairsTried: new Set(), forcedRedTests: new Set() };
  const result = await (service as any).checkRed(job, 0, worktree.path, ctx);
  return { job, result };
}
const only = (job: any, kind: string) => job.events.filter((e: any) => e.kind === kind);
const turnedDown = (job: any) => only(job, "check_failed").some((e: any) => e.detail.includes("passed before any code was written"));

describe("a red test that passes at once on a file an earlier job built (FR253 (2))", () => {
  it("setup: a ready TypeScript project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    await createProject(configFile, { name: "demo", language: "typescript" });
    folder = JSON.parse(readFileSync(configFile, "utf-8")).projects[0].folder as string;
  }, 240000);

  it("M63zzzzzzp-AC2 (a): a feature's second job ends task_already_done, with no passed-at-once check_failed", async () => {
    const { job, result } = await check({ index: 2 });
    expect(result.alreadyDone).toBe(true);
    expect(only(job, "task_already_done").length).toBe(1);
    expect(turnedDown(job)).toBe(false);
    expect(only(job, "check_failed")).toEqual([]);
  }, 240000);

  it("M63zzzzzzp-AC2 (b): a standalone job is turned down as today", async () => {
    const { job, result } = await check();
    expect(result.ok).toBe(false);
    expect(only(job, "task_already_done")).toEqual([]);
    expect(turnedDown(job)).toBe(true);
  }, 240000);

  it("M63zzzzzzp-AC2 (c): a feature's first job is turned down as today", async () => {
    const { job, result } = await check({ index: 1 });
    expect(result.ok).toBe(false);
    expect(only(job, "task_already_done")).toEqual([]);
    expect(turnedDown(job)).toBe(true);
  }, 240000);
});
