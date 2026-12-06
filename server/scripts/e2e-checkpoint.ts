/**
 * Checkpoint lookup, restore and rewind for the end-to-end loop (FR198). A checkpoint is a moved-aside snapshot folder
 * (<home>/moved-aside/<stamp>-<project>/) that test-server.ts move-aside wrote, plus the run's evidence folder.
 * resolveCheckpoint maps a run id to exactly one snapshot folder. It never uses timestamps or folder names.
 * prepareResume (test server stopped) moves the live state aside, copies a snapshot back and rewinds the stuck job's saved
 * records and worktree to the start of its stuck task; anything it cannot do exactly gives a "fresh" result with one plain line.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { assertIsolated, mayBeAlive, moveAside, readPid, testServerPaths } from "./test-server";

export type RunJson = { run_id: string; feature_ids: string[]; job_ids: string[]; moved_at: string };

export type CheckpointResolution =
  | { status: "found"; folder: string; by: "run_json" | "feature_id"; runJson?: RunJson }
  | { status: "none"; reason: string };

/** The direct subfolders of <home>/moved-aside/, sorted by name; none when the folder does not exist. */
function snapshotFolders(home: string): string[] {
  const root = join(home, "moved-aside");
  if (!existsSync(root)) return [];
  return readdirSync(root, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort()
    .map((name) => join(root, name));
}

/** The parsed run.json in `folder` when it is readable JSON with a string run_id; undefined otherwise. */
function readRunJson(folder: string): RunJson | undefined {
  const path = join(folder, "run.json");
  if (!existsSync(path)) return undefined;
  try {
    const parsed = JSON.parse(readFileSync(path, "utf8"));
    if (parsed && typeof parsed === "object" && typeof parsed.run_id === "string") return parsed;
  } catch {
    // unreadable or unparseable: not a match
  }
  return undefined;
}

/** The top-level string id of the evidence run's feature.json; undefined when missing, unreadable or without an id. */
function evidenceFeatureId(evidenceRoot: string, runId: string): string | undefined {
  const path = join(evidenceRoot, runId, "feature.json");
  if (!existsSync(path)) return undefined;
  try {
    const parsed = JSON.parse(readFileSync(path, "utf8"));
    if (parsed && typeof parsed === "object" && typeof parsed.id === "string" && parsed.id !== "") return parsed.id;
  } catch {
    // unreadable or unparseable: no id
  }
  return undefined;
}

/**
 * Maps a run id to exactly one snapshot folder. (1) A snapshot whose run.json names the run is the match; more than one is
 * ambiguous. (2) With none of those, the evidence run's feature id must match exactly one snapshot that has no run.json
 * and holds features/<id>.json.
 */
export function resolveCheckpoint(opts: { runId: string; home: string; evidenceRoot: string }): CheckpointResolution {
  const { runId, home, evidenceRoot } = opts;
  if (!runId || runId.includes("/") || runId.includes("\\") || runId.includes("..")) {
    return { status: "none", reason: `run id ${JSON.stringify(runId)} is not a usable run id` };
  }
  const snapshots = snapshotFolders(home);

  const byRunJson: Array<{ folder: string; runJson: RunJson }> = [];
  for (const folder of snapshots) {
    const runJson = readRunJson(folder);
    if (runJson && runJson.run_id === runId) byRunJson.push({ folder, runJson });
  }
  if (byRunJson.length === 1) return { status: "found", folder: byRunJson[0].folder, by: "run_json", runJson: byRunJson[0].runJson };
  if (byRunJson.length > 1) {
    return { status: "none", reason: `${byRunJson.length} snapshots name run ${runId} in run.json, so the match is ambiguous` };
  }

  const featureId = evidenceFeatureId(evidenceRoot, runId);
  if (featureId === undefined) {
    return { status: "none", reason: `no snapshot names run ${runId} and its evidence feature.json has no readable id` };
  }
  if (featureId.includes("/") || featureId.includes("\\") || featureId.includes("..")) {
    return { status: "none", reason: `the evidence feature id ${JSON.stringify(featureId)} is not a usable file name` };
  }
  const byFeature = snapshots.filter((folder) => !existsSync(join(folder, "run.json")) && existsSync(join(folder, "features", `${featureId}.json`)));
  if (byFeature.length === 1) return { status: "found", folder: byFeature[0], by: "feature_id" };
  return {
    status: "none",
    reason: `${byFeature.length} snapshots without run.json hold feature ${featureId}, so no single checkpoint matches run ${runId}`,
  };
}

/** The live feature(s) of `project` decide the live run: the single evidence run whose feature.json id equals a live feature id. */
export function liveRunId(opts: { home: string; evidenceRoot: string; project: string }): { status: "found"; runId: string } | { status: "none"; reason: string } {
  const paths = testServerPaths(opts.home);
  const liveIds = new Set<string>();
  if (existsSync(paths.features)) {
    for (const file of readdirSync(paths.features).sort()) {
      if (!file.endsWith(".json")) continue;
      const parsed = readJson(join(paths.features, file));
      if (parsed && parsed.project === opts.project && typeof parsed.id === "string") liveIds.add(parsed.id);
    }
  }
  if (liveIds.size === 0) return { status: "none", reason: `project ${opts.project} has no live feature in ${paths.home}` };
  const runs: string[] = [];
  if (existsSync(opts.evidenceRoot)) {
    for (const e of readdirSync(opts.evidenceRoot, { withFileTypes: true })) {
      if (!e.isDirectory()) continue;
      const id = evidenceFeatureId(opts.evidenceRoot, e.name);
      if (id !== undefined && liveIds.has(id)) runs.push(e.name);
    }
  }
  if (runs.length === 1) return { status: "found", runId: runs[0] };
  return { status: "none", reason: `${runs.length} evidence runs hold a live feature of project ${opts.project}, so the live run is not known` };
}

function readJson(path: string): any {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return undefined;
  }
}

/**
 * The run's own feature and job records in a features folder and a jobs folder (FR202). A record is ignored only when it
 * parses to an object whose `project` is a string other than `project`, or (features only) when a target feature id is known
 * and its `id` is a different string. Every other file is kept, so unreadable records keep their existing reasons.
 */
function pickRunRecords(opts: { featuresDir: string; jobsDir: string; project: string; targetFeatureId?: string }):
  | { ok: true; featureFile: string; jobFiles: string[] }
  | { ok: false; count: number } {
  const { featuresDir, jobsDir, project, targetFeatureId } = opts;
  const otherProject = (parsed: any) => !!parsed && typeof parsed === "object" && typeof parsed.project === "string" && parsed.project !== project;
  const list = (dir: string, ignored: (parsed: any) => boolean) =>
    (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".json")).sort() : []).filter((f) => !ignored(readJson(join(dir, f))));
  const featureFiles = list(featuresDir, (parsed) =>
    otherProject(parsed) || (targetFeatureId !== undefined && !!parsed && typeof parsed === "object" && typeof parsed.id === "string" && parsed.id !== targetFeatureId));
  const jobFiles = list(jobsDir, otherProject);
  if (featureFiles.length !== 1) return { ok: false, count: featureFiles.length };
  return { ok: true, featureFile: featureFiles[0], jobFiles };
}

/** The feature a run belongs to: its evidence feature.json id, else the one feature id its snapshot's run.json names. */
function targetFeatureIdOf(evidenceRoot: string, runId: string, runJson?: RunJson): string | undefined {
  const fromEvidence = evidenceFeatureId(evidenceRoot, runId);
  if (fromEvidence !== undefined) return fromEvidence;
  const ids = runJson?.feature_ids;
  return Array.isArray(ids) && ids.length === 1 && typeof ids[0] === "string" ? ids[0] : undefined;
}

/**
 * The job-record fields startJob / runJob / climbLadder / workTask read when a job restarts after FR75's resume, and how the
 * rewind treats each one (read from JobService.recover, resume, startJob and runJob in server/src/jobs/jobs.ts, plus the Job type in
 * jobStore.ts). Fields outside this list make planRewind give up: the rewind does not know how to set them.
 */
export type ResumeFieldHandling = "set" | "kept" | "edited" | "appended" | "must_be_empty" | "must_be_absent" | "irrelevant";
export const RESUME_JOB_FIELDS: ReadonlyArray<{ field: string; handling: ResumeFieldHandling; note: string }> = [
  { field: "state", handling: "set", note: "interrupted (FR75: resume accepts interrupted)" },
  { field: "waiting_for", handling: "set", note: "null" },
  { field: "stage", handling: "set", note: "working for a stuck task; kept for a job stuck in planning or checking" },
  { field: "current_task", handling: "set", note: "the stuck task (0-based index); runJob restarts the loop there" },
  { field: "updated_at", handling: "set", note: "the rewind time" },
  { field: "stuck", handling: "set", note: "null" },
  { field: "events", handling: "appended", note: "one rewound_for_resume event; the task_committed events are read, never removed" },
  { field: "worktree", handling: "kept", note: "path under this home's worktrees folder; task 1 starts from frozen_checks.commit, or from base_commit when the job has none" },
  { field: "frozen_checks", handling: "kept", note: "startJob treats a job without them as fresh, so they must stay; their commit is the 'checks frozen' commit task 1 starts from" },
  { field: "approved_scenarios", handling: "kept", note: "runJob returns at once without them" },
  { field: "plan", handling: "edited", note: "a split of the stuck task is undone; every other task kept" },
  { field: "task_splits", handling: "edited", note: "the stuck task's split entry removed once undone" },
  { field: "protected_tests", handling: "edited", note: "kept only where the file at the starting commit has the stored hash" },
  { field: "checks", handling: "edited", note: "the stuck task's check records removed" },
  { field: "task_stages", handling: "edited", note: "the stuck task's red/green stage records removed" },
  { field: "task_question", handling: "edited", note: "a pending question marked unanswered as recover() does" },
  { field: "package_requests", handling: "edited", note: "a pending request marked unanswered as recover() does" },
  { field: "library_step_requests", handling: "edited", note: "a pending request marked unanswered as recover() does" },
  { field: "library_step_refusals", handling: "kept", note: "history only" },
  { field: "task_rule", handling: "kept", note: "red_green rule of the job" },
  { field: "project", handling: "kept", note: "resolves the project's commands" },
  { field: "request", handling: "kept", note: "given to the task worker" },
  { field: "feature", handling: "kept", note: "the job's feature link" },
  { field: "feature_checks", handling: "kept", note: "read by the scenario steps, not rewritten" },
  { field: "feature_check_steps", handling: "kept", note: "scenario proposal input" },
  { field: "decisions", handling: "kept", note: "the server's resume adds its own; send_back rounds make the rewind refuse" },
  { field: "model_calls", handling: "kept", note: "history only" },
  { field: "proposals", handling: "kept", note: "read for the send-back counts" },
  { field: "sign_off", handling: "kept", note: "null before ready_for_sign_off" },
  { field: "setup_ms", handling: "kept", note: "setup clock" },
  { field: "locked_check_send_backs", handling: "must_be_empty", note: "a rewrite under way cannot be rewound exactly" },
  { field: "earlier_plans", handling: "must_be_empty", note: "an owner send-back round cannot be rewound exactly" },
  { field: "deleted_at", handling: "must_be_absent", note: "a deleted job is not resumed" },
  { field: "id", handling: "irrelevant", note: "name of the record" },
  { field: "created_at", handling: "irrelevant", note: "history" },
  { field: "queued_at", handling: "irrelevant", note: "scheduler value, not read by the task loop" },
  { field: "questions", handling: "irrelevant", note: "clarifying stage only" },
  { field: "answers", handling: "irrelevant", note: "clarifying stage only" },
  { field: "untestable_review_sent_back", handling: "irrelevant", note: "scenario proposal stage only" },
  { field: "removed_checks", handling: "irrelevant", note: "scenario proposal stage only" },
  { field: "red_gate_given_errors", handling: "irrelevant", note: "scenario proposal stage only" },
  { field: "planned_request", handling: "irrelevant", note: "feature job request record" },
  { field: "request_rewrite", handling: "irrelevant", note: "feature job request record" },
  { field: "handoff_note", handling: "irrelevant", note: "feature job request record" },
  { field: "try_again_note", handling: "irrelevant", note: "given to model calls, kept as is" },
  { field: "carried_checks", handling: "irrelevant", note: "taken before the checks were frozen" },
  { field: "carried_checks_sent_back", handling: "irrelevant", note: "history of the checks stage" },
  { field: "carried_checks_mislabel_sent_back", handling: "irrelevant", note: "history of the checks stage" },
  { field: "actions", handling: "irrelevant", note: "served view only, never saved by the server" },
  { field: "work_started", handling: "irrelevant", note: "served view only, never saved by the server" },
];

export type ResumePoint = {
  jobId: string;
  /** 1-based, the job's plan number in the feature. */
  jobIndex: number;
  /** 1-based task number as the job record counts it; 0 for a job resumed at its planning or checking stage. */
  task: number;
  startCommit: string;
  stage: string;
};

export type PrepareResult =
  | { status: "ready"; point: ResumePoint; restoredFrom: string; movedAside?: string; kept: string[] }
  | { status: "fresh"; line: string };

type Rewind = { ok: true; job: any; feature: any; point: ResumePoint } | { ok: false; reason: string };

const NO_PAUSE_FIELDS = ["pause_reason", "paused_job", "pause_choices", "pause_step", "pause_suggested"];
const FULL_SHA = /^[0-9a-f]{40}$/;

/** Marks the last request of a list that has no answer as unanswered, as recover() does. */
function markUnanswered(request: any, at: string): void {
  if (request && !request.decision) request.decision = { kind: "unanswered", at };
}

/**
 * Plans, without touching anything, the rewound job and feature records and the resume point. The stuck job is stuck at its
 * saved stage: working at task M (restart from the previous task's commit), or planning/checking of a job after the first.
 */
export function planRewind(input: {
  job: any;
  jobIndex: number;
  feature: any;
  runId: string;
  resolveCommit: (shortOrFull: string) => string[];
  protectedHashAt: (path: string, commit: string) => string | undefined;
  now: Date;
}): Rewind {
  const { jobIndex, feature, runId, now } = input;
  const original = input.job;
  const no = (reason: string): Rewind => ({ ok: false, reason });
  if (!original || typeof original !== "object") return no("the job record is not readable");
  const known = new Set(RESUME_JOB_FIELDS.map((f) => f.field));
  for (const key of Object.keys(original)) {
    if (!known.has(key)) return no(`the job has a field the rewind does not know: ${key}`);
  }
  if (original.deleted_at !== undefined) return no("the job was deleted");
  if ((original.locked_check_send_backs?.length ?? 0) > 0) return no("the job had its step definitions sent back and rewritten, which the rewind cannot undo exactly");
  if ((original.earlier_plans?.length ?? 0) > 0 || (original.decisions ?? []).some((d: any) => d?.kind === "send_back")) {
    return no("the job was sent back for changes by the owner, which the rewind cannot undo exactly");
  }
  const stage = original.stage;
  if (jobIndex === 1 && (stage !== "working" || original.current_task === null || original.current_task === undefined)) {
    return no(`the run was stuck before job 1's tasks (job 1 is at stage ${stage ?? "none"})`);
  }
  if (stage !== "working" && stage !== "planning" && stage !== "checking") return no(`the job is at stage ${stage ?? "none"}, which the rewind does not resume`);
  const state = original.state;
  const waiting = original.waiting_for;
  const resumableState =
    state === "stuck" || state === "interrupted" || state === "stopped" || state === "running" ||
    (state === "waiting_for_you" && (waiting === "task_question" || waiting === "package" || waiting === "library_step"));
  if (!resumableState) return no(`the job is ${state}${waiting ? ` (waiting for ${waiting})` : ""}, which the rewind does not resume`);
  if (!original.worktree || typeof original.worktree.path !== "string" || typeof original.worktree.base_commit !== "string") return no("the job has no worktree");

  // the feature must be running, or paused on this job
  const paused = feature?.state === "paused" && feature.paused_job?.job_id === original.id;
  const running = feature?.state === "running" && (feature.current_job === undefined || feature.current_job === jobIndex);
  if (!paused && !running) return no(`the feature is ${feature?.state ?? "unknown"}, neither running nor paused on job ${jobIndex}`);

  const job = structuredClone(original);
  const at = now.toISOString();
  let startCommit: string;
  let task = 0;
  if (stage === "working") {
    const index = job.current_task;
    if (!Number.isInteger(index) || index < 0 || !job.plan || !Array.isArray(job.plan.tasks) || !job.plan.tasks[index]) return no("the job's current task is not in its plan");
    task = index + 1;
    if (index === 0) {
      // FR198 (2)(d): the frozen checks were committed after the base commit, so task 1 starts from that commit, or from the base commit for a job without it
      const frozen = job.frozen_checks?.commit;
      if (typeof frozen === "string") {
        if (!FULL_SHA.test(frozen)) return no("the job's frozen checks commit is not a full commit id");
        const matches = input.resolveCommit(frozen);
        if (matches.length !== 1) return no(`the frozen checks commit ${frozen} matches ${matches.length} commits on the job branch, not exactly one`);
        startCommit = matches[0];
      } else {
        startCommit = job.worktree.base_commit;
        if (!FULL_SHA.test(startCommit)) return no("the job's worktree base commit is not a full commit id");
      }
    } else {
      const committed = (job.events ?? []).filter((e: any) => e?.kind === "task_committed" && typeof e.detail === "string" && e.detail.startsWith(`task ${index}: `));
      const last = committed[committed.length - 1];
      const short = last ? String(last.detail).slice(`task ${index}: `.length).trim() : "";
      if (!/^[0-9a-f]{7,40}$/.test(short)) return no(`task ${index}'s commit is not recorded in the job's events`);
      const matches = input.resolveCommit(short);
      if (matches.length !== 1) return no(`commit ${short} matches ${matches.length} commits on the job branch, not exactly one`);
      startCommit = matches[0];
    }
    // a split of the stuck task is undone: its sub-tasks go back to the original task
    const splits = (job.task_splits ?? []).filter((s: any) => s?.task === index);
    if (splits.length > 1) return no("the stuck task has more than one split, so the split cannot be undone exactly");
    if (splits.length === 1) {
      const split = splits[0];
      const into = split.into;
      if (!Array.isArray(into) || into.length === 0 || !split.original || !isDeepStrictEqual(job.plan.tasks.slice(index, index + into.length), into)) {
        return no("the stuck task's split cannot be undone exactly: the plan no longer holds the split's sub-tasks");
      }
      job.plan.tasks.splice(index, into.length, split.original);
      job.task_splits = job.task_splits.filter((s: any) => s !== split);
    }
    job.task_stages = (job.task_stages ?? []).filter((s: any) => s?.task !== index);
    job.checks = (job.checks ?? []).filter((c: any) => c?.task !== index);
    job.protected_tests = (job.protected_tests ?? []).filter((t: any) => input.protectedHashAt(t.path, startCommit) === t.sha256);
    job.stage = "working";
    job.current_task = index;
  } else {
    const matches = input.resolveCommit("HEAD");
    if (matches.length !== 1) return no("the job branch's current commit could not be found");
    startCommit = matches[0];
  }
  markUnanswered(job.task_question, at);
  markUnanswered((job.package_requests ?? [])[(job.package_requests ?? []).length - 1], at);
  markUnanswered((job.library_step_requests ?? [])[(job.library_step_requests ?? []).length - 1], at);
  job.state = "interrupted";
  job.waiting_for = null;
  job.stuck = null;
  job.updated_at = at;
  job.events = [
    ...(job.events ?? []),
    {
      at,
      kind: "rewound_for_resume",
      detail: stage === "working" ? `run ${runId}: task ${task} restarts from commit ${startCommit}` : `run ${runId}: ${stage} restarts from commit ${startCommit}`,
    },
  ];

  const newFeature = structuredClone(feature);
  newFeature.state = "running";
  for (const key of NO_PAUSE_FIELDS) delete newFeature[key];
  newFeature.updated_at = at;
  return { ok: true, job, feature: newFeature, point: { jobId: job.id, jobIndex, task, startCommit, stage } };
}

const gitOut = (cwd: string, args: string[]) => spawnSync("git", ["-C", cwd, ...args], { encoding: "utf8" });

/** Copies `from` to `to` (which must not exist): an APFS clone where cp -c works, else a plain recursive copy. Never moves. */
function cloneCopy(from: string, to: string): void {
  mkdirSync(dirname(to), { recursive: true });
  if (process.platform === "darwin") {
    const r = spawnSync("cp", ["-c", "-R", "-p", from, to], { encoding: "utf8" });
    if (r.status === 0) return;
    rmSync(to, { recursive: true, force: true });
  }
  cpSync(from, to, { recursive: true, preserveTimestamps: true, verbatimSymlinks: true });
}

const underFolder = (path: string, folder: string): boolean => {
  const candidates = [resolve(folder)];
  try {
    candidates.push(realpathSync(folder));
  } catch {
    // folder not there: only the plain path counts
  }
  return candidates.some((f) => path === f || path.startsWith(f + sep));
};

const fresh = (line: string): PrepareResult => ({ status: "fresh", line });

/**
 * With the test server stopped: moves the project's live state aside (run.json names the live run), copies the checkpoint
 * snapshot for `runId` back into the home at its original paths, and rewinds the stuck job. The snapshot is only read.
 * Everything that can be refused is refused before the first copy.
 */
export function prepareResume(opts: { runId: string; home: string; evidenceRoot: string; project: string; realHome?: string; now?: Date }): PrepareResult {
  const { runId, evidenceRoot, project } = opts;
  const now = opts.now ?? new Date();
  const paths = testServerPaths(opts.home);
  try {
    assertIsolated(paths, opts.realHome);
  } catch (error) {
    return fresh(`The test home is not safe to restore into (${error instanceof Error ? error.message : String(error)}), so a fresh run is done.`);
  }
  const pid = readPid(paths);
  if (pid !== undefined && mayBeAlive(pid)) return fresh(`The test server's server.pid names a live process (${pid}), so a fresh run is done instead of resuming.`);

  // (b) the live state, when there is any, becomes a snapshot of its own run
  const live = liveRunId({ home: paths.home, evidenceRoot, project });
  const moved = moveAside({ home: paths.home, realHome: opts.realHome, project, ...(live.status === "found" ? { runId: live.runId } : {}), now });
  if (moved.status === "refused") return fresh(`The live state could not be moved aside (${moved.reason}), so a fresh run is done.`);
  const movedAside = moved.status === "moved" ? moved.folder : undefined;

  // (c) the checkpoint
  const checkpoint = resolveCheckpoint({ runId, home: paths.home, evidenceRoot });
  if (checkpoint.status === "none") return fresh(`No saved checkpoint for run ${runId} (${checkpoint.reason}), so a fresh run is done.`);
  const snap = checkpoint.folder;
  const sayFresh = (why: string) => fresh(`Run ${runId} cannot be resumed (${why}), so a fresh run is done.`);

  const picked = pickRunRecords({
    featuresDir: join(snap, "features"),
    jobsDir: join(snap, "jobs"),
    project,
    targetFeatureId: targetFeatureIdOf(evidenceRoot, runId, checkpoint.runJson),
  });
  if (!picked.ok) return sayFresh(`the checkpoint holds ${picked.count} features of project ${project}, not one`);
  const featureFile = picked.featureFile;
  const jobFiles = picked.jobFiles;
  const feature = readJson(join(snap, "features", featureFile));
  if (!feature || typeof feature.id !== "string") return sayFresh("the feature record is not readable");
  const jobs = new Map<string, any>();
  for (const file of jobFiles) {
    const record = readJson(join(snap, "jobs", file));
    if (!record || typeof record.id !== "string" || `${record.id}.json` !== file) return sayFresh(`job record ${file} is not readable`);
    jobs.set(record.id, record);
  }
  const entryIndex = (entry: { index?: number }, position: number) => entry.index ?? position + 1;
  const latest = new Map<number, any>();
  (feature.jobs ?? []).forEach((entry: any, position: number) => latest.set(entryIndex(entry, position), entry));
  const ordered = [...latest.entries()].sort((a, b) => a[0] - b[0]);
  let stuckEntry: { index: number; id: string } | undefined;
  for (const [index, entry] of ordered) {
    const record = jobs.get(entry.id);
    if (!record) return sayFresh(`job ${entry.id} has no saved record`);
    if (entry.outcome === "approved" || record.state === "approved") continue;
    stuckEntry = { index, id: entry.id };
    break;
  }
  if (!stuckEntry) return sayFresh("every job of the feature is finished");

  // what the restore would write must not be there already, and the records must belong to this home
  const entry = readJson(join(snap, "projects.json-entry.json"));
  if (!entry || entry.name !== project) return sayFresh("the checkpoint has no project entry");
  if (entry.folder && resolve(entry.folder) !== join(paths.projectsRoot, project)) return sayFresh("the project entry's folder is not in the test home's projects folder");
  const projectSrc = join(snap, "projects", project);
  if (!existsSync(projectSrc)) return sayFresh("the checkpoint has no project folder");
  const projectsFile = existsSync(paths.projectsFile) ? readJson(paths.projectsFile) : undefined;
  if (existsSync(paths.projectsFile) && !projectsFile) return sayFresh("projects.json is not readable");
  if (Array.isArray(projectsFile?.projects) && projectsFile.projects.some((p: any) => p?.name === project)) return sayFresh(`project ${project} is already listed in projects.json`);
  const copies: Array<{ from: string; to: string }> = [{ from: projectSrc, to: join(paths.projectsRoot, project) }];
  copies.push({ from: join(snap, "features", featureFile), to: join(paths.features, featureFile) });
  for (const file of jobFiles) copies.push({ from: join(snap, "jobs", file), to: join(paths.jobs, file) });
  for (const [id, record] of jobs) {
    if (record.worktree) {
      if (typeof record.worktree.path !== "string" || !underFolder(record.worktree.path, paths.worktrees)) {
        return sayFresh(`job ${id}'s worktree path is not under this home's worktrees folder (a different home)`);
      }
      if (!existsSync(join(snap, "worktrees", id))) return sayFresh(`the checkpoint has no worktree for job ${id}`);
    }
    if (existsSync(join(snap, "worktrees", id))) copies.push({ from: join(snap, "worktrees", id), to: join(paths.worktrees, id) });
  }
  const stepLibrary = join(snap, "step-library", `${project}.json`);
  if (existsSync(stepLibrary)) copies.push({ from: stepLibrary, to: join(paths.jobs, "step-library", `${project}.json`) });
  for (const c of copies) if (existsSync(c.to)) return sayFresh(`${c.to} already exists`);

  // the rewind is planned from the snapshot's records and its project repository (the job branch lives there)
  const stuckJob = jobs.get(stuckEntry.id)!;
  const branch: string = stuckJob.worktree?.branch ?? "";
  const planned = planRewind({
    job: stuckJob,
    jobIndex: stuckEntry.index,
    feature,
    runId,
    resolveCommit: (short) => {
      if (!branch) return [];
      if (short === "HEAD") {
        const tip = gitOut(projectSrc, ["rev-parse", "--verify", `refs/heads/${branch}`]);
        return tip.status === 0 ? [tip.stdout.trim()] : [];
      }
      const list = gitOut(projectSrc, ["rev-list", `refs/heads/${branch}`]);
      return list.status === 0 ? list.stdout.split("\n").map((l) => l.trim()).filter((l) => l.startsWith(short)) : [];
    },
    protectedHashAt: (path, commit) => {
      const shown = spawnSync("git", ["-C", projectSrc, "show", `${commit}:${path}`], { encoding: "buffer" });
      return shown.status === 0 ? createHash("sha256").update(shown.stdout).digest("hex") : undefined;
    },
    now,
  });
  if (!planned.ok) return sayFresh(planned.reason);

  // copy, never move: the snapshot stays as it is
  try {
    for (const c of copies) {
      if (c.from.endsWith(".json")) {
        mkdirSync(dirname(c.to), { recursive: true });
        copyFileSync(c.from, c.to);
      } else cloneCopy(c.from, c.to);
    }
    const file = projectsFile ?? { projects_root: paths.projectsRoot, projects: [] };
    file.projects = [...(Array.isArray(file.projects) ? file.projects : []), entry];
    writeFileSync(paths.projectsFile, JSON.stringify(file, null, 2) + "\n");

    const worktree = join(paths.worktrees, planned.point.jobId);
    const reset = gitOut(worktree, ["reset", "--hard", planned.point.startCommit]);
    if (reset.status !== 0) return sayFresh(`git reset in the job worktree failed: ${reset.stderr.trim().split("\n")[0]}`);
    const clean = gitOut(worktree, ["clean", "-fd"]);
    if (clean.status !== 0) return sayFresh(`git clean in the job worktree failed: ${clean.stderr.trim().split("\n")[0]}`);
    writeFileSync(join(paths.jobs, `${planned.point.jobId}.json`), JSON.stringify(planned.job, null, 2) + "\n");
    writeFileSync(join(paths.features, featureFile), JSON.stringify(planned.feature, null, 2) + "\n");
  } catch (error) {
    return sayFresh(`restoring failed: ${error instanceof Error ? error.message : String(error)}`);
  }
  const kept = [
    "the earlier finished jobs and committed tasks",
    "the feature's questions and answers",
    "the approved scenarios and frozen checks",
    "the feature and job plans",
  ];
  return { status: "ready", point: planned.point, restoredFrom: snap, ...(movedAside ? { movedAside } : {}), kept };
}

export type PreviewResult = {
  checkpointFound: boolean;
  resumable: boolean;
  reason: string;
  /** The stuck job's saved stage (e.g. "planning", "working"); null when no stuck job could be read. */
  stuckStage: string | null;
  point?: ResumePoint;
};

/**
 * FR198 (5): a read-only look at whether `runId` could be resumed. The run's state is either live in the test home (when the
 * live run is this run) or a moved-aside snapshot (resolveCheckpoint). It runs planRewind on the saved records and reads
 * the project repository with git rev-list / rev-parse / show only: nothing is copied, moved, reset or cleaned.
 */
export function previewResume(opts: { runId: string; home: string; evidenceRoot: string; project: string }): PreviewResult {
  const { runId, evidenceRoot, project } = opts;
  const paths = testServerPaths(opts.home);
  const none = (reason: string): PreviewResult => ({ checkpointFound: false, resumable: false, reason, stuckStage: null });
  let featuresDir: string;
  let jobsDir: string;
  let projectSrc: string;
  let runJson: RunJson | undefined;
  const live = liveRunId({ home: paths.home, evidenceRoot, project });
  if (live.status === "found" && live.runId === runId) {
    featuresDir = paths.features;
    jobsDir = paths.jobs;
    projectSrc = join(paths.projectsRoot, project);
  } else {
    const checkpoint = resolveCheckpoint({ runId, home: paths.home, evidenceRoot });
    if (checkpoint.status === "none") return none(`no saved checkpoint for run ${runId} (${checkpoint.reason})`);
    featuresDir = join(checkpoint.folder, "features");
    jobsDir = join(checkpoint.folder, "jobs");
    projectSrc = join(checkpoint.folder, "projects", project);
    runJson = checkpoint.runJson;
  }
  const found = (resumable: boolean, reason: string, stuckStage: string | null, point?: ResumePoint): PreviewResult => ({
    checkpointFound: true, resumable, reason, stuckStage, ...(point ? { point } : {}),
  });
  const no = (why: string, stuckStage: string | null = null) => found(false, `run ${runId} cannot be resumed (${why})`, stuckStage);

  const picked = pickRunRecords({ featuresDir, jobsDir, project, targetFeatureId: targetFeatureIdOf(evidenceRoot, runId, runJson) });
  if (!picked.ok) return no(`the saved state holds ${picked.count} features of project ${project}, not one`);
  const jobFiles = picked.jobFiles;
  const feature = readJson(join(featuresDir, picked.featureFile));
  if (!feature || typeof feature.id !== "string") return no("the feature record is not readable");
  const jobs = new Map<string, any>();
  for (const file of jobFiles) {
    const record = readJson(join(jobsDir, file));
    if (!record || typeof record.id !== "string" || `${record.id}.json` !== file) return no(`job record ${file} is not readable`);
    jobs.set(record.id, record);
  }
  const latest = new Map<number, any>();
  (feature.jobs ?? []).forEach((entry: any, position: number) => latest.set(entry.index ?? position + 1, entry));
  let stuckEntry: { index: number; id: string } | undefined;
  for (const [index, entry] of [...latest.entries()].sort((a, b) => a[0] - b[0])) {
    const record = jobs.get(entry.id);
    if (!record) return no(`job ${entry.id} has no saved record`);
    if (entry.outcome === "approved" || record.state === "approved") continue;
    stuckEntry = { index, id: entry.id };
    break;
  }
  if (!stuckEntry) return no("every job of the feature is finished");
  const stuckJob = jobs.get(stuckEntry.id)!;
  const stuckStage: string | null = typeof stuckJob.stage === "string" ? stuckJob.stage : null;
  const branch: string = stuckJob.worktree?.branch ?? "";
  const planned = planRewind({
    job: stuckJob,
    jobIndex: stuckEntry.index,
    feature,
    runId,
    resolveCommit: (short) => {
      if (!branch) return [];
      if (short === "HEAD") {
        const tip = gitOut(projectSrc, ["rev-parse", "--verify", `refs/heads/${branch}`]);
        return tip.status === 0 ? [tip.stdout.trim()] : [];
      }
      const list = gitOut(projectSrc, ["rev-list", `refs/heads/${branch}`]);
      return list.status === 0 ? list.stdout.split("\n").map((l) => l.trim()).filter((l) => l.startsWith(short)) : [];
    },
    protectedHashAt: (path, commit) => {
      const shown = spawnSync("git", ["-C", projectSrc, "show", `${commit}:${path}`], { encoding: "buffer" });
      return shown.status === 0 ? createHash("sha256").update(shown.stdout).digest("hex") : undefined;
    },
    now: new Date(),
  });
  if (!planned.ok) return no(planned.reason, stuckStage);
  return found(true, `run ${runId} can be resumed at ${planned.point.stage}`, planned.point.stage, planned.point);
}
