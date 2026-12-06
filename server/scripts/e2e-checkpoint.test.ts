import { afterEach, describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { liveRunId, planRewind, prepareResume, previewResume, RESUME_JOB_FIELDS } from "./e2e-checkpoint";
import { moveAside } from "./test-server";

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const RUN = "2026-11-10T10-00-00-000Z-run111";
const LIVE_RUN = "2026-11-10T11-00-00-000Z-live22";
const PROJECT = "proj";
const JOB = "aaaaaaaa-1111-2222-3333-444444444444";
const JOB1 = "bbbbbbbb-1111-2222-3333-444444444444";
const FEATURE = "ffffffff-1111-2222-3333-444444444444";
const MOVED_AT = new Date("2026-11-10T10:30:00.000Z");
const NOW = new Date("2026-11-10T12:00:00.000Z");
const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

function git(cwd: string, ...args: string[]): string {
  const r = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", ...args], { cwd, encoding: "utf8" });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")} failed: ${r.stderr}`);
  return r.stdout.trim();
}

type Built = {
  home: string;
  evidence: string;
  realHome: string;
  worktree: string;
  task1Sha: string;
  baseSha: string;
  taskTwoStart: string;
  job: any;
  feature: any;
};

type Options = {
  mutateJob?: (job: any) => void;
  mutateFeature?: (feature: any) => void;
  /** job 2 of the feature stuck in planning instead of job 1 stuck at task 2 */
  job2Planning?: boolean;
  /** leave the checkpoint as the live state instead of moving it aside to a snapshot */
  keepLive?: boolean;
};

/** A test home with a real git project, a real job worktree (task 1 committed, task 2 in progress), saved records and a snapshot of them. */
function build(opts: Options = {}): Built {
  const root = mkdtempSync(join(tmpdir(), "e2e-checkpoint-"));
  dirs.push(root);
  const home = join(root, "home");
  const evidence = join(root, "evidence");
  const realHome = join(root, "real");
  for (const d of ["jobs", "features", "worktrees", "projects"]) mkdirSync(join(home, d), { recursive: true });
  mkdirSync(evidence);
  mkdirSync(realHome);
  const folder = join(home, "projects", PROJECT);
  mkdirSync(folder);
  git(folder, "init", "-b", "main");
  writeFileSync(join(folder, "README.md"), "base\n");
  git(folder, "add", "-A");
  git(folder, "commit", "-m", "base");
  const baseSha = git(folder, "rev-parse", "HEAD");
  const worktree = join(home, "worktrees", JOB);
  git(folder, "worktree", "add", "-b", `ken-code/${JOB}`, worktree, "main");

  // task 1 committed: a matching protected test and one whose hash will be stale
  writeFileSync(join(worktree, "one.test.ts"), "// one\n");
  writeFileSync(join(worktree, "two.test.ts"), "// two at task 1\n");
  writeFileSync(join(worktree, "one.ts"), "export const one = 1;\n");
  git(worktree, "add", "-A");
  git(worktree, "commit", "-m", "ken-code: task 1: one");
  const task1Sha = git(worktree, "rev-parse", "HEAD");
  // task 2 in progress: uncommitted edit, a changed protected file and an untracked file
  writeFileSync(join(worktree, "one.ts"), "export const one = 2; // junk\n");
  writeFileSync(join(worktree, "two.test.ts"), "// two changed by task 2\n");
  writeFileSync(join(worktree, "junk.txt"), "untracked\n");

  const taskGoal = (n: number) => ({ goal: `goal ${n}`, files: [`f${n}.ts`], scenarios: [`s${n}`] });
  const job: any = {
    id: JOB,
    project: PROJECT,
    request: "build it",
    state: "stuck",
    waiting_for: null,
    created_at: "2026-11-10T10:00:00.000Z",
    updated_at: "2026-11-10T10:20:00.000Z",
    questions: [],
    answers: [],
    proposals: [],
    approved_scenarios: { proposal: { scenarios: [] }, feature: "Feature: x" },
    worktree: { path: worktree, branch: `ken-code/${JOB}`, base_commit: baseSha },
    frozen_checks: { feature: "x", steps: "y" },
    protected_tests: [
      { path: "one.test.ts", sha256: sha256("// one\n") },
      { path: "two.test.ts", sha256: sha256("// two changed by task 2\n") },
    ],
    plan: { at: "2026-11-10T10:05:00.000Z", tasks: [taskGoal(1), { goal: "goal 2a", files: ["a.ts"], scenarios: ["s2"] }, { goal: "goal 2b", files: ["b.ts"], scenarios: ["s2"] }] },
    earlier_plans: [],
    queued_at: null,
    stage: "working",
    current_task: 1,
    checks: [
      { at: "t", task: 0, check: "guard", command: "file guard", exit_status: 0, output: "" },
      { at: "t", task: 1, check: "worker_command", command: "bun test", exit_status: 1, output: "fail" },
    ],
    sign_off: null,
    decisions: [],
    package_requests: [{ n: 1, at: "t", task: 1, registry: "npm", package: "left-pad", version: "1.0.0", reason: "r", decision: null, install: null }],
    library_step_requests: [],
    library_step_refusals: [],
    task_question: { at: "t", task: 1, question: "which?", options: ["a", "b"], decision: null },
    task_splits: [{ at: "t", task: 1, original: { goal: "goal 2", files: ["f2.ts"], scenarios: ["s2"] }, into: [{ goal: "goal 2a", files: ["a.ts"], scenarios: ["s2"] }, { goal: "goal 2b", files: ["b.ts"], scenarios: ["s2"] }] }],
    stuck: { reason: "attempt cap", failing_check: null, output: "x", steps_tried: ["a"] },
    model_calls: [],
    events: [
      { at: "t", kind: "created" },
      { at: "t", kind: "task_committed", detail: `task 1: ${task1Sha.slice(0, 7)}` },
      { at: "t", kind: "stuck", detail: "attempt cap" },
    ],
    task_rule: "red_green",
    feature: { id: FEATURE, index: opts.job2Planning ? 2 : 1, total: 2, branch: `ken-code/feature-${FEATURE}` },
    locked_check_send_backs: [],
    setup_ms: 1000,
    task_stages: [
      { at: "t", task: 0, attempt: 1, stage: "green", result: "passed", detail: "d" },
      { at: "t", task: 1, attempt: 1, stage: "red", result: "failed", detail: "d" },
    ],
  };
  if (opts.job2Planning) {
    job.stage = "planning";
    job.current_task = null;
    job.plan = null;
    job.task_splits = [];
    job.task_question = null;
    job.package_requests = [];
    job.checks = [];
    job.protected_tests = [];
    job.task_stages = [];
    job.events = [{ at: "t", kind: "created" }, { at: "t", kind: "stuck", detail: "The plan was rejected 3 times" }];
  }
  opts.mutateJob?.(job);

  const feature: any = {
    id: FEATURE,
    project: PROJECT,
    language: "typescript",
    description: "d",
    title: "t",
    state: "paused",
    pause_reason: "job stuck",
    paused_job: { index: opts.job2Planning ? 2 : 1, job_id: JOB, outcome: "stuck" },
    pause_choices: ["try_again", "stop"],
    pause_step: "job",
    pause_suggested: "try_again",
    questions: [{ question: "q", answer: "a" }],
    branch: `ken-code/feature-${FEATURE}`,
    current_job: opts.job2Planning ? 2 : 1,
    jobs: opts.job2Planning
      ? [{ id: JOB1, title: "one", index: 1, outcome: "approved" }, { id: JOB, title: "two", index: 2, outcome: "stuck" }]
      : [{ id: JOB, title: "one", index: 1, outcome: "stuck" }],
  };
  opts.mutateFeature?.(feature);

  writeFileSync(join(home, "projects.json"), JSON.stringify({ projects_root: join(home, "projects"), projects: [{ name: PROJECT, folder, language: "typescript", commands: {} }] }, null, 2) + "\n");
  writeFileSync(join(home, "features", `${FEATURE}.json`), JSON.stringify(feature, null, 2) + "\n");
  writeFileSync(join(home, "jobs", `${JOB}.json`), JSON.stringify(job, null, 2) + "\n");
  if (opts.job2Planning) {
    writeFileSync(join(home, "jobs", `${JOB1}.json`), JSON.stringify({ ...job, id: JOB1, state: "approved", stage: "ready_for_sign_off", worktree: null, stuck: null, events: [] }, null, 2) + "\n");
  }
  mkdirSync(join(home, "jobs", "step-library"));
  writeFileSync(join(home, "jobs", "step-library", `${PROJECT}.json`), JSON.stringify({ steps: [] }));
  mkdirSync(join(evidence, RUN));
  writeFileSync(join(evidence, RUN, "feature.json"), JSON.stringify({ id: FEATURE }));

  if (!opts.keepLive) {
    const moved = moveAside({ home, realHome, project: PROJECT, runId: RUN, now: MOVED_AT });
    if (moved.status !== "moved") throw new Error(`setup move-aside failed: ${JSON.stringify(moved)}`);
  }
  return { home, evidence, realHome, worktree, task1Sha, baseSha, taskTwoStart: task1Sha, job, feature };
}

/** The live state of a later run in the same home, with its own evidence run. */
function addLiveState(b: Built): void {
  const folder = join(b.home, "projects", "proj");
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(b.home, "projects.json"), JSON.stringify({ projects_root: join(b.home, "projects"), projects: [{ name: PROJECT, folder, language: "typescript", commands: {} }] }, null, 2) + "\n");
  writeFileSync(join(b.home, "features", "live-feature.json"), JSON.stringify({ id: "live-feature", project: PROJECT }));
  writeFileSync(join(b.home, "jobs", "live-job.json"), JSON.stringify({ id: "live-job", project: PROJECT }));
  mkdirSync(join(b.evidence, LIVE_RUN));
  writeFileSync(join(b.evidence, LIVE_RUN, "feature.json"), JSON.stringify({ id: "live-feature" }));
}

/** A recursive listing of path -> sha256 (or "dir"), for before/after comparison. */
function fingerprint(root: string): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isSymbolicLink()) out[p] = "link";
      else if (e.isDirectory()) {
        out[p] = "dir";
        walk(p);
      } else out[p] = sha256(readFileSync(p, "utf8")) + `:${statSync(p).size}`;
    }
  };
  walk(root);
  return out;
}

const run = (b: Built, over: Partial<Parameters<typeof prepareResume>[0]> = {}) =>
  prepareResume({ runId: RUN, home: b.home, evidenceRoot: b.evidence, project: PROJECT, realHome: b.realHome, now: NOW, ...over });

const savedJob = (b: Built, id = JOB) => JSON.parse(readFileSync(join(b.home, "jobs", `${id}.json`), "utf8"));
const savedFeature = (b: Built) => JSON.parse(readFileSync(join(b.home, "features", `${FEATURE}.json`), "utf8"));

function expectNothingRestored(b: Built) {
  expect(existsSync(join(b.home, "projects", PROJECT))).toBe(false);
  expect(existsSync(join(b.home, "features", `${FEATURE}.json`))).toBe(false);
  expect(existsSync(join(b.home, "jobs", `${JOB}.json`))).toBe(false);
  expect(existsSync(join(b.home, "worktrees", JOB))).toBe(false);
}

describe("prepareResume: restore and rewind", () => {
  test("restores the checkpoint, rewinds task 2 and keeps the snapshot unchanged", () => {
    const b = build();
    addLiveState(b);
    const snapshot = readdirSync(join(b.home, "moved-aside")).map((n) => join(b.home, "moved-aside", n));
    expect(snapshot.length).toBe(1);
    const before = fingerprint(snapshot[0]);

    const result = run(b);
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;

    // the live state that was there first went to a new snapshot whose run.json names the live run
    expect(result.movedAside).toBeDefined();
    expect(result.movedAside).not.toBe(snapshot[0]);
    const runJson = JSON.parse(readFileSync(join(result.movedAside!, "run.json"), "utf8"));
    expect(runJson.run_id).toBe(LIVE_RUN);
    expect(existsSync(join(result.movedAside!, "features", "live-feature.json"))).toBe(true);
    expect(existsSync(join(b.home, "features", "live-feature.json"))).toBe(false);

    // restored from the checkpoint, which is unchanged
    expect(result.restoredFrom).toBe(snapshot[0]);
    expect(fingerprint(snapshot[0])).toEqual(before);
    expect(existsSync(join(b.home, "jobs", "step-library", `${PROJECT}.json`))).toBe(true);
    expect(JSON.parse(readFileSync(join(b.home, "projects.json"), "utf8")).projects.map((p: any) => p.name)).toEqual([PROJECT]);

    // the worktree: earlier commit kept, HEAD at task 2's start, clean
    expect(result.point).toMatchObject({ jobId: JOB, jobIndex: 1, task: 2, startCommit: b.task1Sha, stage: "working" });
    expect(git(b.worktree, "rev-parse", "HEAD")).toBe(b.task1Sha);
    expect(git(b.worktree, "status", "--porcelain")).toBe("");
    expect(existsSync(join(b.worktree, "junk.txt"))).toBe(false);
    expect(readFileSync(join(b.worktree, "one.ts"), "utf8")).toBe("export const one = 1;\n");
    expect(git(b.worktree, "log", "--format=%H", `ken-code/${JOB}`)).toContain(b.task1Sha);

    // the job record
    const job = savedJob(b);
    expect(job.state).toBe("interrupted");
    expect(job.waiting_for).toBeNull();
    expect(job.stage).toBe("working");
    expect(job.current_task).toBe(1);
    expect(job.stuck).toBeNull();
    expect(job.task_question.decision.kind).toBe("unanswered");
    expect(job.package_requests[0].decision.kind).toBe("unanswered");
    expect(job.protected_tests.map((t: any) => t.path)).toEqual(["one.test.ts"]);
    expect(job.task_splits).toEqual([]);
    expect(job.plan.tasks.map((t: any) => t.goal)).toEqual(["goal 1", "goal 2"]);
    expect(job.task_stages.map((s: any) => s.task)).toEqual([0]);
    expect(job.checks.map((c: any) => c.task)).toEqual([0]);
    expect(job.frozen_checks).toEqual(b.job.frozen_checks);
    const rewound = job.events.filter((e: any) => e.kind === "rewound_for_resume");
    expect(rewound.length).toBe(1);
    expect(rewound[0].detail).toContain(RUN);
    expect(rewound[0].detail).toContain(b.task1Sha);
    expect(rewound[0].detail).toContain("task 2");
    expect(job.events.some((e: any) => e.kind === "task_committed")).toBe(true);

    // the feature
    const feature = savedFeature(b);
    expect(feature.state).toBe("running");
    for (const k of ["pause_reason", "paused_job", "pause_choices", "pause_step", "pause_suggested"]) expect(feature[k]).toBeUndefined();
    expect(feature.questions).toEqual(b.feature.questions);
  });

  test("a job 2 stuck in planning is set interrupted with its stage kept", () => {
    const b = build({ job2Planning: true });
    const result = run(b);
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.point).toMatchObject({ jobId: JOB, jobIndex: 2, stage: "planning", startCommit: b.task1Sha });
    const job = savedJob(b);
    expect(job.state).toBe("interrupted");
    expect(job.stage).toBe("planning");
    expect(job.stuck).toBeNull();
    expect(job.waiting_for).toBeNull();
    expect(savedFeature(b).state).toBe("running");
    expect(savedJob(b, JOB1).state).toBe("approved");
    expect(git(b.worktree, "status", "--porcelain")).toBe("");
  });

  test("the live run is found by the feature id in its evidence, and a later checkpoint is the live one moved aside", () => {
    const b = build({ keepLive: true });
    expect(liveRunId({ home: b.home, evidenceRoot: b.evidence, project: PROJECT })).toEqual({ status: "found", runId: RUN });
    const r = prepareResume({ runId: RUN, home: b.home, evidenceRoot: b.evidence, project: PROJECT, realHome: b.realHome, now: NOW });
    expect(r.status).toBe("ready");
    if (r.status !== "ready") return;
    expect(JSON.parse(readFileSync(join(r.restoredFrom, "run.json"), "utf8")).run_id).toBe(RUN);
    expect(savedJob(b).state).toBe("interrupted");
  });
});

describe("liveRunId", () => {
  test("none without live features, none when two runs match", () => {
    const b = build();
    expect(liveRunId({ home: b.home, evidenceRoot: b.evidence, project: PROJECT }).status).toBe("none");
    addLiveState(b);
    expect(liveRunId({ home: b.home, evidenceRoot: b.evidence, project: PROJECT })).toEqual({ status: "found", runId: LIVE_RUN });
    mkdirSync(join(b.evidence, "other-run"));
    writeFileSync(join(b.evidence, "other-run", "feature.json"), JSON.stringify({ id: "live-feature" }));
    expect(liveRunId({ home: b.home, evidenceRoot: b.evidence, project: PROJECT }).status).toBe("none");
  });
});

describe("prepareResume: falls back to a fresh run", () => {
  function expectFresh(b: Built, over: Partial<Parameters<typeof prepareResume>[0]> = {}, contains?: string) {
    const result = run(b, over);
    expect(result.status).toBe("fresh");
    if (result.status === "fresh") {
      expect(result.line.length).toBeGreaterThan(0);
      expect(result.line).not.toContain("\n");
      if (contains) expect(result.line).toContain(contains);
    }
    return result;
  }

  test("no checkpoint", () => {
    const b = build();
    expectFresh(b, { runId: "no-such-run" });
    expectNothingRestored(b);
  });

  test("job 1 not in stage working", () => {
    const b = build({ mutateJob: (j) => (j.stage = "planning") });
    expectFresh(b, {}, "before job 1");
    expectNothingRestored(b);
  });

  test("a starting short sha that resolves to no commit", () => {
    const b = build({ mutateJob: (j) => (j.events[1].detail = "task 1: deadbee") });
    expectFresh(b);
    expectNothingRestored(b);
  });

  test("a split that cannot be undone", () => {
    const b = build({ mutateJob: (j) => (j.plan.tasks[1].goal = "something else") });
    expectFresh(b, {}, "split");
    expectNothingRestored(b);
  });

  test("feature neither running nor paused on that job", () => {
    const b = build({ mutateFeature: (f) => (f.state = "stopped") });
    expectFresh(b);
    expectNothingRestored(b);
    const c = build({ mutateFeature: (f) => (f.paused_job.job_id = "another-job") });
    expectFresh(c);
    expectNothingRestored(c);
  });

  test("an unknown job field", () => {
    const b = build({ mutateJob: (j) => (j.mystery_field = 1) });
    expectFresh(b, {}, "mystery_field");
    expectNothingRestored(b);
  });

  test("a destination that already exists", () => {
    const b = build();
    mkdirSync(join(b.home, "worktrees", JOB));
    expectFresh(b, {}, "already");
    expect(existsSync(join(b.home, "projects", PROJECT))).toBe(false);
    expect(existsSync(join(b.home, "jobs", `${JOB}.json`))).toBe(false);
  });

  test("a worktree path from a different home", () => {
    const b = build({ mutateJob: (j) => (j.worktree.path = `/somewhere/else/worktrees/${JOB}`) });
    expectFresh(b, {}, "home");
    expectNothingRestored(b);
  });

  test("the test server pid is alive", () => {
    const b = build({ keepLive: true });
    writeFileSync(join(b.home, "server.pid"), `${process.pid}\n`);
    expectFresh(b, {}, "server");
    expect(existsSync(join(b.home, "moved-aside"))).toBe(false);
    expect(savedJob(b).state).toBe("stuck");
  });
});

describe("planRewind", () => {
  const baseJob = (): any => ({
    id: "j",
    project: "p",
    state: "waiting_for_you",
    waiting_for: "task_question",
    stage: "working",
    current_task: 1,
    worktree: { path: "/x", branch: "b", base_commit: "b".repeat(40) },
    plan: { at: "t", tasks: [{ goal: "a" }, { goal: "b" }] },
    protected_tests: [],
    task_splits: [],
    events: [{ at: "t", kind: "task_committed", detail: "task 1: abcdef1" }],
    package_requests: [],
    library_step_requests: [],
    library_step_refusals: [],
    locked_check_send_backs: [],
    decisions: [],
    checks: [],
    task_stages: [],
    task_question: null,
    stuck: null,
  });
  const feature = (): any => ({ id: "f", state: "running", current_job: 1 });
  const plan = (job: any, resolve: (s: string) => string[]) =>
    planRewind({ job, jobIndex: 1, feature: feature(), runId: "r", resolveCommit: resolve, protectedHashAt: () => undefined, now: NOW });

  test("a short sha matching two commits is not ok", () => {
    const r = plan(baseJob(), () => ["a".repeat(40), "b".repeat(40)]);
    expect(r.ok).toBe(false);
  });

  test("one match is ok and task 1 starts from the worktree base commit", () => {
    const r = plan(baseJob(), () => ["c".repeat(40)]);
    expect(r.ok && r.point.startCommit).toBe("c".repeat(40));
    const first = baseJob();
    first.current_task = 0;
    const r1 = plan(first, () => []);
    expect(r1.ok && r1.point.startCommit).toBe("b".repeat(40));
    expect(r1.ok && r1.point.task).toBe(1);
  });

  test("task 1 starts from the frozen checks commit when the job has one", () => {
    const job = baseJob();
    job.current_task = 0;
    job.frozen_checks = { files: [], commit: "d".repeat(40) };
    const asked: string[] = [];
    const r = plan(job, (short) => {
      asked.push(short);
      return ["d".repeat(40)];
    });
    expect(asked).toEqual(["d".repeat(40)]);
    expect(r.ok && r.point.startCommit).toBe("d".repeat(40));
    expect(r.ok && r.point.task).toBe(1);
  });

  test("task 1 with a frozen checks commit that resolves to no commit is not ok", () => {
    const job = baseJob();
    job.current_task = 0;
    job.frozen_checks = { files: [], commit: "d".repeat(40) };
    const r = plan(job, () => []);
    expect(r.ok).toBe(false);
  });

  test("task 1 with frozen checks that have no commit, or no frozen checks, starts from the base commit", () => {
    const none = baseJob();
    none.current_task = 0;
    none.frozen_checks = null;
    const r = plan(none, () => ["d".repeat(40)]);
    expect(r.ok && r.point.startCommit).toBe("b".repeat(40));
    const noCommit = baseJob();
    noCommit.current_task = 0;
    noCommit.frozen_checks = { files: [] };
    const r2 = plan(noCommit, () => ["d".repeat(40)]);
    expect(r2.ok && r2.point.startCommit).toBe("b".repeat(40));
  });

  test("every listed field is unique and the list names handling for each", () => {
    const names = RESUME_JOB_FIELDS.map((f) => f.field);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toContain("frozen_checks");
    expect(names).toContain("protected_tests");
  });
});

describe("previewResume", () => {
  const preview = (b: Built, over: Partial<Parameters<typeof previewResume>[0]> = {}) =>
    previewResume({ runId: RUN, home: b.home, evidenceRoot: b.evidence, project: PROJECT, ...over });

  test("a snapshot: reports the resume point and leaves every file and the worktree HEAD unchanged", () => {
    const b = build();
    addLiveState(b);
    const root = join(b.home, "..");
    const snapWorktree = join(b.home, "moved-aside", readdirSync(join(b.home, "moved-aside"))[0], "projects", PROJECT);
    const headBefore = git(snapWorktree, "rev-parse", "HEAD");
    const before = fingerprint(root);
    const r = preview(b);
    expect(r).toMatchObject({ checkpointFound: true, resumable: true, stuckStage: "working" });
    expect(r.point).toMatchObject({ jobId: JOB, jobIndex: 1, task: 2, startCommit: b.task1Sha });
    expect(fingerprint(root)).toEqual(before);
    expect(git(snapWorktree, "rev-parse", "HEAD")).toBe(headBefore);
  });

  test("the live state of the run: reports the resume point and changes nothing", () => {
    const b = build({ keepLive: true });
    const root = join(b.home, "..");
    const headBefore = git(b.worktree, "rev-parse", "HEAD");
    const before = fingerprint(root);
    const r = preview(b);
    expect(r).toMatchObject({ checkpointFound: true, resumable: true, stuckStage: "working" });
    expect(fingerprint(root)).toEqual(before);
    expect(git(b.worktree, "rev-parse", "HEAD")).toBe(headBefore);
    expect(git(b.worktree, "status", "--porcelain")).toContain("junk.txt");
  });

  test("a planning job reports its stage", () => {
    const b = build({ job2Planning: true, mutateJob: (j) => { j.stage = "planning"; } });
    expect(preview(b)).toMatchObject({ checkpointFound: true, resumable: true, stuckStage: "planning" });
  });

  test("no checkpoint for the run id: not found", () => {
    const b = build();
    const r = preview(b, { runId: "2026-11-10T09-00-00-000Z-nosuch" });
    expect(r.checkpointFound).toBe(false);
    expect(r.resumable).toBe(false);
    expect(r.stuckStage).toBeNull();
  });

  test("a job the rewind cannot undo: found but not resumable, with the reason", () => {
    const b = build({ mutateJob: (j) => { j.locked_check_send_backs = [{}]; } });
    const r = preview(b);
    expect(r).toMatchObject({ checkpointFound: true, resumable: false, stuckStage: "working" });
    expect(r.reason).toContain("cannot be resumed");
  });
});
