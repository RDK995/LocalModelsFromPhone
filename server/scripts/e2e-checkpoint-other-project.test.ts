import { afterEach, describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { prepareResume, previewResume } from "./e2e-checkpoint";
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

const OTHER = "m63zi-check-other";
const OTHER_FEATURE = "other-feature";
const OTHER_JOB = "cccccccc-1111-2222-3333-444444444444";

const run = (b: Built, over: Partial<Parameters<typeof prepareResume>[0]> = {}) =>
  prepareResume({ runId: RUN, home: b.home, evidenceRoot: b.evidence, project: PROJECT, realHome: b.realHome, now: NOW, ...over });
const preview = (b: Built) => previewResume({ runId: RUN, home: b.home, evidenceRoot: b.evidence, project: PROJECT });

/** Another project's stopped feature, job, worktree folder, project folder and projects.json entry in the live test home. */
function addOtherProject(b: Built): void {
  const folder = join(b.home, "projects", OTHER);
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, "README.md"), "other\n");
  mkdirSync(join(b.home, "worktrees", OTHER_JOB), { recursive: true });
  writeFileSync(join(b.home, "worktrees", OTHER_JOB, "x.txt"), "other worktree\n");
  writeFileSync(join(b.home, "features", `${OTHER_FEATURE}.json`), JSON.stringify({ id: OTHER_FEATURE, project: OTHER, state: "stopped", jobs: [{ id: OTHER_JOB, index: 1, outcome: "stuck" }] }, null, 2) + "\n");
  writeFileSync(join(b.home, "jobs", `${OTHER_JOB}.json`), JSON.stringify({ id: OTHER_JOB, project: OTHER, state: "stuck" }, null, 2) + "\n");
  const file = JSON.parse(readFileSync(join(b.home, "projects.json"), "utf8"));
  file.projects.push({ name: OTHER, folder, language: "typescript", commands: {} });
  writeFileSync(join(b.home, "projects.json"), JSON.stringify(file, null, 2) + "\n");
}

const otherState = (b: Built) => ({
  feature: readFileSync(join(b.home, "features", `${OTHER_FEATURE}.json`), "utf8"),
  job: readFileSync(join(b.home, "jobs", `${OTHER_JOB}.json`), "utf8"),
  worktree: fingerprint(join(b.home, "worktrees", OTHER_JOB)),
  project: fingerprint(join(b.home, "projects", OTHER)),
  entry: JSON.stringify(JSON.parse(readFileSync(join(b.home, "projects.json"), "utf8")).projects.find((p: any) => p.name === OTHER)),
});

describe("resume ignores another project's records", () => {
  test("a: the live run previews as resumable with another project's feature and job present", () => {
    const b = build({ keepLive: true });
    addOtherProject(b);
    const r = preview(b);
    expect(r).toMatchObject({ checkpointFound: true, resumable: true, stuckStage: "working" });
    expect(r.point).toMatchObject({ jobId: JOB, jobIndex: 1, task: 2, startCommit: b.task1Sha });
    expect(r.reason).not.toContain("holds 2 features");
  });

  test("b: prepareResume on the live home restores the run and leaves the other project byte for byte", () => {
    const b = build({ keepLive: true });
    addOtherProject(b);
    const before = otherState(b);
    const r = run(b);
    expect(r.status).toBe("ready");
    if (r.status === "ready") expect(r.point).toMatchObject({ jobId: JOB, jobIndex: 1, task: 2, startCommit: b.task1Sha });
    expect(otherState(b)).toEqual(before);
    expect(JSON.parse(readFileSync(join(b.home, "features", `${FEATURE}.json`), "utf8")).id).toBe(FEATURE);
  });

  test("c: a moved-aside snapshot resumes with the other project's records in the live folders", () => {
    const b = build();
    addOtherProject(b);
    const before = otherState(b);
    const p = preview(b);
    expect(p).toMatchObject({ checkpointFound: true, resumable: true, stuckStage: "working" });
    const r = run(b);
    expect(r.status).toBe("ready");
    expect(otherState(b)).toEqual(before);
  });

  test("d: two features of the run's own project with no way to tell them apart are fresh, naming the project", () => {
    const b = build();
    writeFileSync(join(b.evidence, RUN, "feature.json"), JSON.stringify({}));
    const snap = join(b.home, "moved-aside", readdirSync(join(b.home, "moved-aside"))[0]);
    const runJson = JSON.parse(readFileSync(join(snap, "run.json"), "utf8"));
    runJson.feature_ids = [];
    writeFileSync(join(snap, "run.json"), JSON.stringify(runJson));
    writeFileSync(join(snap, "features", "second.json"), JSON.stringify({ id: "second", project: PROJECT }));
    const p = preview(b);
    expect(p.resumable).toBe(false);
    expect(p.reason).toContain(`holds 2 features of project ${PROJECT}, not one`);
    const r = run(b);
    expect(r.status).toBe("fresh");
    if (r.status === "fresh") expect(r.line).toContain(`holds 2 features of project ${PROJECT}, not one`);
  });
});
