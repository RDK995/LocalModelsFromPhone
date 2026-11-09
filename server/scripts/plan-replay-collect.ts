import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";

/**
 * M63zzzi-T2 / FR179 (1): turns saved fix-loop run folders into one JSON fixture per saved `plan` / `split`
 * model call, with the context the server's plan-accept step needs, or the named missing part.
 * The prompt formats parsed here are the ones built by planTasks and splitTask in src/jobs/jobs.ts.
 */

export interface PlanReplyFixture {
  id: string;
  run_id: string;
  job_id: string;
  step: "plan" | "split";
  at: string;
  outcome: string;
  detail?: string;
  reply: string;
  context: {
    task_rule: string;
    language: "typescript" | "python" | null;
    allowed_unit_commands: string[];
    approved_scenarios: unknown[];
    approved_scenario_names: string[];
    files: string[] | null;
    parent_task?: unknown;
  };
  missing: string[];
}

interface SavedCall {
  at: string;
  step: string;
  outcome: string;
  detail?: string;
  reply?: string;
  request?: { messages?: { role: string; content: string }[] };
}

const FILES_MARKER = "The files in the project:\n";
const LIST_MARKER = "Every approved scenario, with its label:\n";
const PARENT_MARKER = "The task that keeps failing:\n";
const FAILURE_MARKER = "\n\nIts last failure:";
const FILES_UNAVAILABLE = "(the file list is not available)";

function messageOf(call: SavedCall, role: string): string {
  return call.request?.messages?.find((m) => m.role === role)?.content ?? "";
}

/** The lines of one prompt block: from after the marker to the next blank line (or the end). */
function blockLines(text: string, marker: string): string[] | null {
  const start = text.indexOf(marker);
  if (start < 0) return null;
  const rest = text.slice(start + marker.length);
  const end = rest.indexOf("\n\n");
  return (end < 0 ? rest : rest.slice(0, end)).split("\n").filter(Boolean);
}

function parseFiles(user: string): string[] | null {
  const lines = blockLines(user, FILES_MARKER);
  if (lines === null || (lines.length === 1 && lines[0] === FILES_UNAVAILABLE)) return null;
  return lines;
}

function parseAllowedCommands(system: string): string[] | null {
  const m = /allowed commands \(a test file or flags may follow\): (.*?)\.(?= [A-Z]|$)/.exec(system);
  return m ? m[1].split(", ") : null;
}

function parseListedNames(user: string): string[] | null {
  const lines = blockLines(user, LIST_MARKER);
  if (lines === null) return null;
  const names: string[] = [];
  for (const l of lines) {
    const m = /^- "(.*)" \((?:new|keeps working)\)$/.exec(l);
    if (m) names.push(m[1]);
  }
  return names.length > 0 ? names : null;
}

function parseParentTask(user: string): unknown | undefined {
  const start = user.indexOf(PARENT_MARKER);
  if (start < 0) return undefined;
  const rest = user.slice(start + PARENT_MARKER.length);
  const end = rest.indexOf(FAILURE_MARKER);
  try {
    return JSON.parse(end < 0 ? rest : rest.slice(0, end));
  } catch {
    return undefined;
  }
}

function languageOf(files: string[] | null): "typescript" | "python" | null {
  if (!files) return null;
  if (files.some((f) => f === "package.json" || f === "tsconfig.json" || /\.tsx?$/.test(f))) return "typescript";
  if (files.some((f) => f === "pyproject.toml" || f === "requirements.txt" || /\.py$/.test(f))) return "python";
  return null;
}

/** Notes (e.g. a saved scenario list that disagrees with the job's proposal) found while collecting the last folder. */
export const collectNotes: string[] = [];

export function collectPlanReplies(runFolder: string): PlanReplyFixture[] {
  const runId = basename(resolve(runFolder));
  const jobsDir = join(runFolder, "jobs");
  if (!existsSync(jobsDir)) return [];
  const out: PlanReplyFixture[] = [];
  for (const name of readdirSync(jobsDir).filter((n) => n.endsWith(".json")).sort()) {
    let job: any;
    try {
      job = JSON.parse(readFileSync(join(jobsDir, name), "utf8"));
    } catch {
      continue;
    }
    const calls: SavedCall[] = Array.isArray(job?.model_calls) ? job.model_calls : [];
    const scenarios: any[] = job?.approved_scenarios?.proposal?.scenarios ?? [];
    const commitTimes: number[] = (Array.isArray(job?.events) ? job.events : [])
      .filter((e: any) => e?.kind === "task_committed")
      .map((e: any) => Date.parse(e.at));
    const firstPlan = calls.find((c) => c.step === "plan");
    const firstPlanFiles = firstPlan ? parseFiles(messageOf(firstPlan, "user")) : null;
    const counts: Record<string, number> = {};
    for (const call of calls) {
      if (call.step !== "plan" && call.step !== "split") continue;
      const step = call.step;
      counts[step] = (counts[step] ?? 0) + 1;
      const id = `${runId}__${String(job.id).slice(0, 8)}__${step}-${counts[step]}`;
      const user = messageOf(call, "user");
      const missing: string[] = [];
      const commands = parseAllowedCommands(messageOf(call, "system"));
      if (!commands) missing.push("project commands");
      let names: string[] = scenarios.map((s) => s.name);
      let files: string[] | null;
      let parentTask: unknown | undefined;
      if (step === "plan") {
        const listed = parseListedNames(user);
        if (listed) {
          if (JSON.stringify(listed) !== JSON.stringify(names)) collectNotes.push(`${id}: saved scenario list differs from the proposal; using the saved list`);
          names = listed;
        }
        files = parseFiles(user);
        if (files === null) missing.push("project files");
      } else {
        parentTask = parseParentTask(user);
        if (parentTask === undefined) missing.push("parent task");
        else if (Array.isArray((parentTask as any)?.scenarios)) names = (parentTask as any).scenarios;
        const at = Date.parse(call.at);
        const committedEarlier = commitTimes.some((t) => t < at);
        files = committedEarlier ? null : firstPlanFiles;
        if (committedEarlier) missing.push("files committed by earlier tasks");
        else if (files === null) missing.push("project files");
      }
      const language = languageOf(files);
      if (language === null) missing.splice(commands ? 0 : 1, 0, "language");
      missing.push("tsconfig.json content");
      const context: PlanReplyFixture["context"] = {
        task_rule: job.task_rule,
        language,
        allowed_unit_commands: commands ?? [],
        approved_scenarios: scenarios,
        approved_scenario_names: names,
        files,
      };
      if (step === "split" && parentTask !== undefined) context.parent_task = parentTask;
      const fixture: PlanReplyFixture = {
        id,
        run_id: runId,
        job_id: job.id,
        step,
        at: call.at,
        outcome: call.outcome,
        ...(call.detail !== undefined ? { detail: call.detail } : {}),
        reply: call.reply ?? "",
        context,
        missing,
      };
      out.push(fixture);
    }
  }
  return out;
}

/** Adds the fixtures of one run folder to <outDir>/replies; a file that already exists is left untouched. */
export function addRunReplies(runFolder: string, outDir: string): { added: string[]; existing: string[] } {
  const dir = join(outDir, "replies");
  mkdirSync(dir, { recursive: true });
  const added: string[] = [];
  const existing: string[] = [];
  for (const f of collectPlanReplies(runFolder)) {
    const path = join(dir, `${f.id}.json`);
    if (existsSync(path)) {
      existing.push(f.id);
      continue;
    }
    writeFileSync(path, JSON.stringify(f, null, 2) + "\n");
    added.push(f.id);
  }
  return { added, existing };
}

function main(argv: string[]): number {
  const arg = (name: string) => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const evidence = arg("--evidence");
  const out = arg("--out");
  if (!evidence || !out) {
    console.error("usage: bun run scripts/plan-replay-collect.ts --evidence <dir> --out <dir>");
    return 2;
  }
  let added = 0;
  let existing = 0;
  const earlier: string[] = [];
  for (const name of readdirSync(evidence).sort()) {
    const folder = join(evidence, name);
    if (!statSync(folder).isDirectory()) continue;
    const r = addRunReplies(folder, out);
    added += r.added.length;
    existing += r.existing.length;
    for (const id of [...r.added, ...r.existing]) {
      const f = JSON.parse(readFileSync(join(out, "replies", `${id}.json`), "utf8")) as PlanReplyFixture;
      if (f.missing.includes("files committed by earlier tasks")) earlier.push(id);
    }
  }
  console.log(`wrote ${added} fixtures, ${existing} already existed`);
  console.log(`${earlier.length} name "files committed by earlier tasks":`);
  for (const id of earlier) console.log(`  ${id}`);
  for (const n of [...new Set(collectNotes)]) console.log(`note: ${n}`);
  return 0;
}

if (import.meta.main) process.exit(main(process.argv.slice(2)));
