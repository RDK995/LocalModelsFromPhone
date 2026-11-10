import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";

/**
 * M63zzzp-T2 / FR186 (1), (2): turns saved fix-loop run folders into one JSON fixture per red-stage finish
 * (a worker `finish` whose first verdict is a red one), with the test text at the finish rebuilt from the red
 * prompt's before-text and the conversation's edit actions, and the context the red content check needs, or the
 * named missing part. The red prompt format parsed here is the one built by the red stage in src/jobs/.
 *
 * Task numbers in ids and in the `task` field are 0-based, like `task_stages`; the events' "task <n>" is 1-based.
 */

export interface RedTestFixture {
  id: string;
  run_id: string;
  job_id: string;
  task: number;
  attempt: number;
  at: string;
  verdict: "accepted" | "turned down";
  reason: string | null;
  test_file: string;
  text: string | null;
  task_files: string[];
  task_rule: string;
  language: "typescript" | "python" | null;
  runner: string;
  /** path -> 1-based number of the other planned task that owns it (the owner map the red stage builds). */
  file_owners: Record<string, number>;
  /** Paths known to exist in the project at the finish. */
  files: string[];
  auto_label: "good" | "none";
  missing: string[];
}

interface SavedCall {
  at: string;
  step: string;
  outcome?: string;
  reply?: string;
  request?: { messages?: { role: string; content: string }[] };
}
interface SavedEvent {
  at: string;
  kind: string;
  detail?: string;
}
interface PlanTask {
  goal?: string;
  files: string[];
  test_file?: string;
}

const RED_START = "This is the red stage.";
const NEW_FILE = "(new file, does not exist yet)";
const TASK_FILES_MARKER = "The task's files (read-only now, you change them in the green stage):\n";
const FILES_MARKER = "The files in the project:\n";
const VERDICT_KINDS = new Set(["red_passed", "check_failed", "task_checked", "task_committed", "refactor_unchanged", "refactor_kept"]);

const norm = (p: string) => p.replace(/^(\.\/)+/, "");
const ms = (iso: string) => Date.parse(iso);

function userOf(call: SavedCall): string {
  return call.request?.messages?.find((m) => m.role === "user")?.content ?? "";
}

interface RedPrompt {
  goal: string;
  command: string;
  testFile: string;
  before: string | null;
  taskFiles: { path: string; text: string | null }[];
}

function parseRedPrompt(user: string): RedPrompt | null {
  if (!user.startsWith(RED_START)) return null;
  const goal = /^This is the red stage\. Goal: (.*)$/m.exec(user)?.[1] ?? "";
  const command = /^Unit tests: (.*)$/m.exec(user)?.[1] ?? "";
  const testFile = /Write or extend only the task's test file (.+?)\. You may not change/.exec(user)?.[1];
  if (!testFile) return null;
  const head = `The test file:\n--- ${testFile}\n`;
  const start = user.indexOf(head);
  const filesAt = user.indexOf(TASK_FILES_MARKER);
  if (start < 0 || filesAt < 0) return null;
  const beforeRaw = user.slice(start + head.length, filesAt).replace(/\n\n$/, "");
  let section = user.slice(filesAt + TASK_FILES_MARKER.length);
  const cut = section.indexOf("\n\nThe previous attempt failed:");
  if (cut >= 0) section = section.slice(0, cut);
  const taskFiles: RedPrompt["taskFiles"] = [];
  const parts = section.split(/^--- (.+)\n/m);
  for (let i = 1; i + 1 < parts.length; i += 2) {
    const text = parts[i + 1].replace(/\n+$/, (m) => (m.length > 1 ? "\n" : m));
    taskFiles.push({ path: norm(parts[i]), text: text.startsWith(NEW_FILE) ? null : text });
  }
  return { goal, command, testFile: norm(testFile), before: beforeRaw.startsWith(NEW_FILE) ? null : beforeRaw, taskFiles };
}

function parseAction(reply: string | undefined): any | null {
  if (!reply) return null;
  const body = reply.trim().replace(/^```(?:json)?\s*/, "").replace(/\s*```$/, "");
  try {
    const a = JSON.parse(body);
    return a && typeof a === "object" ? a : null;
  } catch {
    return null;
  }
}

/** The test text after the conversation's ok edit actions on the test file, first call through `last`. */
function textAt(calls: SavedCall[], first: number, last: number, prompt: RedPrompt): string | null {
  let text: string | null = prompt.before ?? "";
  for (let i = first; i <= last; i++) {
    const call = calls[i];
    if (call.outcome !== undefined && call.outcome !== "ok") continue;
    const action = parseAction(call.reply);
    if (action === null) {
      // an unparsable (for example clipped) reply that was an edit of the test file cannot be applied
      if (call.reply && call.reply.includes('"action"') && call.reply.includes("edit") && call.reply.includes(JSON.stringify(prompt.testFile))) text = null;
      continue;
    }
    if (action.action !== "edit" || typeof action.path !== "string" || norm(action.path) !== prompt.testFile) continue;
    if (typeof action.content === "string") text = action.content;
    else if (typeof action.search === "string" && typeof action.replace === "string") {
      const at: number = text === null ? -1 : text.indexOf(action.search);
      text = at < 0 || text === null ? null : text.slice(0, at) + action.replace + text.slice(at + action.search.length);
    } else text = null;
  }
  return text;
}

/** The plan in effect at `time`: the current plan walked back through the job's saved splits. */
function planAt(job: any, time: number): PlanTask[] {
  let tasks: PlanTask[] = Array.isArray(job?.plan?.tasks) ? job.plan.tasks : [];
  const splits: any[] = (Array.isArray(job?.task_splits) ? job.task_splits : []).filter((s: any) => s?.at && s.original && Array.isArray(s.into));
  splits.sort((a, b) => ms(a.at) - ms(b.at));
  for (const s of [...splits].reverse()) {
    if (ms(s.at) <= time) break;
    tasks = [...tasks.slice(0, s.task), s.original, ...tasks.slice(s.task + s.into.length)];
  }
  return tasks;
}

function listedFiles(job: any, before: number): string[] | null {
  const calls: SavedCall[] = Array.isArray(job?.model_calls) ? job.model_calls : [];
  let found: string[] | null = null;
  for (const c of calls) {
    if (c.step !== "plan" || ms(c.at) > before) continue;
    const user = userOf(c);
    const i = user.lastIndexOf(FILES_MARKER);
    if (i < 0) continue;
    const rest = user.slice(i + FILES_MARKER.length);
    const end = rest.indexOf("\n\n");
    const lines = (end < 0 ? rest : rest.slice(0, end)).split("\n").filter(Boolean);
    if (lines.length === 1 && lines[0].startsWith("(")) continue;
    found = lines;
  }
  return found;
}

function languageOf(job: any, testFile: string): "typescript" | "python" | null {
  for (const c of Array.isArray(job?.model_calls) ? (job.model_calls as SavedCall[]) : []) {
    for (const m of c.request?.messages ?? []) {
      const l = /^Language: (typescript|python)\b/m.exec(m.content ?? "");
      if (l) return l[1] as "typescript" | "python";
    }
  }
  if (/\.py$/.test(testFile)) return "python";
  if (/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(testFile)) return "typescript";
  return null;
}

function setupFiles(events: SavedEvent[], before: number): string[] {
  const out: string[] = [];
  for (const e of events) {
    if (ms(e.at) > before) continue;
    const d = e.detail ?? "";
    if (e.kind === "dom_test_preload_set") {
      if (d.includes("bunfig.toml")) out.push("bunfig.toml");
      if (d.includes("test/happydom.ts")) out.push("test/happydom.ts");
    } else if (e.kind === "plan_tsconfig_added" || e.kind === "tsconfig_set_for_react") out.push("tsconfig.json");
    else if (e.kind === "interaction_deps_added") out.push("package.json");
  }
  return out;
}

/** Splits the worker calls into conversations: a call whose request is no longer than the one before starts a new one. */
function conversations(calls: SavedCall[]): number[][] {
  const out: number[][] = [];
  let prev = Infinity;
  calls.forEach((c, i) => {
    const len = c.request?.messages?.length ?? 0;
    if (len <= prev || out.length === 0) out.push([]);
    out[out.length - 1].push(i);
    prev = len;
  });
  return out;
}

function actionOf(call: SavedCall): string | null {
  const a = parseAction(call.reply);
  if (a) return typeof a.action === "string" ? a.action : null;
  return call.reply && /"action"\s*:\s*"finish"/.test(call.reply) ? "finish" : null;
}

export interface RunCollection {
  jobs: number;
  fixtures: RedTestFixture[];
}

/** Collects one run folder and counts its job records. */
export function collectRun(runFolder: string): RunCollection {
  const runId = basename(resolve(runFolder));
  const jobsDir = join(runFolder, "jobs");
  if (!existsSync(jobsDir)) return { jobs: 0, fixtures: [] };
  const fixtures: RedTestFixture[] = [];
  let jobs = 0;
  for (const name of readdirSync(jobsDir).filter((n) => n.endsWith(".json")).sort()) {
    let job: any;
    try {
      job = JSON.parse(readFileSync(join(jobsDir, name), "utf8"));
    } catch {
      continue;
    }
    jobs++;
    fixtures.push(...collectJob(runId, job));
  }
  return { jobs, fixtures };
}

export function collectRedTests(runFolder: string): RedTestFixture[] {
  return collectRun(runFolder).fixtures;
}

function collectJob(runId: string, job: any): RedTestFixture[] {
  const out: RedTestFixture[] = [];
  const all: SavedCall[] = Array.isArray(job?.model_calls) ? job.model_calls : [];
  const workers = all.filter((c) => c.step === "worker");
  const events: SavedEvent[] = (Array.isArray(job?.events) ? (job.events as SavedEvent[]) : [])
    .map((e, i) => ({ e, i }))
    .sort((a, b) => ms(a.e.at) - ms(b.e.at) || a.i - b.i)
    .map((x) => x.e);
  const stages: any[] = (Array.isArray(job?.task_stages) ? job.task_stages : []).filter((s: any) => s?.stage === "red");
  const commits = events.filter((e) => e.kind === "task_committed");
  const seenAttempt = new Map<string, number>();
  const ordinal = new Map<number, number>();

  for (const conv of conversations(workers)) {
    const prompt = parseRedPrompt(userOf(workers[conv[0]]));
    if (!prompt) continue;
    for (const idx of conv) {
      const call = workers[idx];
      if (call.outcome !== undefined && call.outcome !== "ok") continue;
      if (actionOf(call) !== "finish") continue;
      const finishAt = ms(call.at);
      const nextAt = idx + 1 < workers.length ? ms(workers[idx + 1].at) : Infinity;
      const verdict = events.find((e) => ms(e.at) >= finishAt && VERDICT_KINDS.has(e.kind));
      if (!verdict || ms(verdict.at) > nextAt) continue;
      const isRed = verdict.kind === "red_passed" || (verdict.kind === "check_failed" && (verdict.detail ?? "").includes("Red stage:"));
      if (!isRed) continue;

      const taskNo = /^task (\d+):/.exec(verdict.detail ?? "");
      const planTasks = planAt(job, finishAt);
      let task = taskNo ? Number(taskNo[1]) - 1 : planTasks.findIndex((t) => t.goal === prompt.goal);
      if (task < 0) task = 0;
      const stage = stages.find((s) => s.task === task && Math.abs(ms(s.at) - ms(verdict.at)) <= 2000);
      const ord = (ordinal.get(task) ?? 0) + 1;
      ordinal.set(task, ord);
      const attempt: number = typeof stage?.attempt === "number" ? stage.attempt : ord;

      const base = `${runId}__${String(job.id).slice(0, 8)}__t${task}-a${attempt}`;
      const n = (seenAttempt.get(base) ?? 0) + 1;
      seenAttempt.set(base, n);
      const id = n === 1 ? base : `${base}-${n}`;

      const missing: string[] = [];
      let text = textAt(workers, conv[0], idx, prompt);
      const saved = events.filter((e) => e.kind.startsWith("red_test_") && ms(e.at) >= finishAt && ms(e.at) <= ms(verdict.at));
      for (const e of saved) {
        try {
          const d = JSON.parse(e.detail ?? "");
          if (typeof d?.text === "string") text = d.text;
        } catch {}
      }
      if (text === null) missing.push("test text not recoverable");

      const own = new Set(prompt.taskFiles.map((f) => f.path));
      const owners: Record<string, number> = {};
      planTasks.forEach((other, j) => {
        if (j === task) return;
        for (const f of other.files ?? []) {
          const p = norm(f);
          if (!own.has(p) && !(p in owners)) owners[p] = j + 1;
        }
      });

      const listing = listedFiles(job, finishAt);
      if (listing === null) missing.push("project files");
      if (commits.some((c) => ms(c.at) < finishAt)) missing.push("files committed by earlier tasks");
      const language = languageOf(job, prompt.testFile);
      if (language === null) missing.push("language");
      const files = [
        ...new Set([
          ...(listing ?? []).map(norm),
          ...prompt.taskFiles.filter((f) => f.text !== null).map((f) => f.path),
          ...(prompt.before !== null ? [prompt.testFile] : []),
          ...setupFiles(events, finishAt),
        ]),
      ].sort();

      const accepted = verdict.kind === "red_passed";
      const committedLater = commits.some((c) => ms(c.at) > finishAt && (c.detail ?? "").startsWith(`task ${task + 1}:`));
      const command = prompt.command.trim();
      out.push({
        id,
        run_id: runId,
        job_id: job.id,
        task,
        attempt,
        at: call.at,
        verdict: accepted ? "accepted" : "turned down",
        reason: accepted ? null : (verdict.detail ?? "").replace(/^task \d+: /, "") || null,
        test_file: prompt.testFile,
        text,
        task_files: prompt.taskFiles.map((f) => f.path),
        task_rule: job.task_rule,
        language,
        runner: command.endsWith(prompt.testFile) ? command.slice(0, -prompt.testFile.length).trim() : command,
        file_owners: owners,
        files,
        auto_label: accepted && committedLater ? "good" : "none",
        missing,
      });
    }
  }
  return out;
}

export interface AddOptions {
  /** Only these run folder names (under evidenceDir) are collected. */
  runIds?: string[];
}

/** The run folders to read: `evidenceDir` itself when it holds a jobs/ folder, else each sub-folder that does. */
function runFolders(evidenceDir: string, opts?: AddOptions): string[] {
  if (existsSync(join(evidenceDir, "jobs"))) return [evidenceDir];
  return readdirSync(evidenceDir)
    .sort()
    .filter((n) => !opts?.runIds || opts.runIds.includes(n))
    .map((n) => join(evidenceDir, n))
    .filter((p) => statSync(p).isDirectory() && existsSync(join(p, "jobs")));
}

/**
 * Writes <outDir>/tests/<id>.json for every red finish of the run folders under `evidenceDir` (or of `evidenceDir` itself
 * when it is one run folder). Idempotent by id: an id whose file exists is skipped and never overwritten. Writes nothing
 * else (never labels.json or known-wrong.json).
 */
export function addRedTests(evidenceDir: string, outDir: string, opts?: AddOptions): { added: string[]; skipped: string[] } {
  const dir = join(outDir, "tests");
  mkdirSync(dir, { recursive: true });
  const added: string[] = [];
  const skipped: string[] = [];
  for (const folder of runFolders(evidenceDir, opts)) {
    for (const f of collectRedTests(folder)) {
      const path = join(dir, `${f.id}.json`);
      if (existsSync(path)) {
        skipped.push(f.id);
        continue;
      }
      writeFileSync(path, JSON.stringify(f, null, 2) + "\n");
      added.push(f.id);
    }
  }
  return { added, skipped };
}

function main(argv: string[]): number {
  const arg = (name: string) => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const evidence = arg("--evidence");
  const out = arg("--out");
  if (!evidence || !out) {
    console.error("usage: bun run scripts/red-test-collect.ts --evidence <dir> --out <dir>");
    return 2;
  }
  let folders = 0;
  let jobs = 0;
  const fixtures: RedTestFixture[] = [];
  for (const folder of runFolders(evidence)) {
    const r = collectRun(folder);
    folders++;
    jobs += r.jobs;
    fixtures.push(...r.fixtures);
  }
  const res = addRedTests(evidence, out);
  const accepted = fixtures.filter((f) => f.verdict === "accepted").length;
  const recoverable = fixtures.filter((f) => f.text !== null).length;
  console.log(`run folders: ${folders}, jobs: ${jobs}, red finishes: ${fixtures.length}`);
  console.log(`accepted: ${accepted}, turned down: ${fixtures.length - accepted}, auto good: ${fixtures.filter((f) => f.auto_label === "good").length}`);
  console.log(`recoverable: ${recoverable}, not recoverable: ${fixtures.length - recoverable}`);
  console.log(`context incomplete (files committed by earlier tasks): ${fixtures.filter((f) => f.missing.includes("files committed by earlier tasks")).length}`);
  console.log(`wrote ${res.added.length} fixtures, ${res.skipped.length} already existed`);
  return 0;
}

if (import.meta.main) process.exit(main(process.argv.slice(2)));
