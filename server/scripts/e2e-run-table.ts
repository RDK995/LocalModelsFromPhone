/**
 * Run table (FR153): turns the saved fix-loop test runs plus the round log into one Markdown table, one row per run, oldest first.
 * Pure and deterministic: no clock, no absolute paths, stable order. Only named fields are copied (never request bodies, prompts,
 * headers, runner.log or requests.jsonl text). A missing or malformed file gives an empty cell, never a throw from buildRunTable.
 *
 * Usage (from server/):
 *   bun run scripts/e2e-run-table.ts [--evidence-dir <dir>] [--round-log <path>] [--out <path>]
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const RUN_ID = /^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z-[a-z0-9]+$/;
const REASON_MAX = 160;
const STOP_MAX = 120;

interface LogEntry {
  fields: Map<string, string>;
}

function readText(path: string): string {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return "";
  }
}

function readJson(path: string): Record<string, unknown> | undefined {
  try {
    const v = JSON.parse(readFileSync(path, "utf8"));
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

const str = (v: unknown): string => (typeof v === "string" ? v : "");

/** The round log's entries, in file order; each entry is its "- Label: value" lines (first occurrence of a label wins). */
function parseRoundLog(path: string): LogEntry[] {
  const entries: LogEntry[] = [];
  let current: LogEntry | undefined;
  for (const line of readText(path).split(/\r?\n/)) {
    if (/^## Run \d+\s*$/.test(line)) {
      current = { fields: new Map() };
      entries.push(current);
      continue;
    }
    if (line.startsWith("## ")) {
      current = undefined;
      continue;
    }
    const m = current ? /^- ([^:]+): ?(.*)$/.exec(line) : null;
    if (current && m && !current.fields.has(m[1])) current.fields.set(m[1], m[2].trim());
  }
  return entries;
}

/** Milestone ids at the start of a "Fix milestone" value, up to the first "(" or ","; "-" means none. */
function fixIds(entry: LogEntry | undefined): string {
  const raw = entry?.fields.get("Fix milestone") ?? "";
  const head = raw.split(/[(,]/)[0].trim();
  return head === "-" ? "" : head;
}

function reportField(report: string, label: string): string {
  const m = new RegExp(`^- ${label}: ?(.*)$`, "m").exec(report);
  return m ? m[1].trim() : "";
}

function lastStage(report: string): string {
  const at = report.indexOf("## How long each stage took");
  if (at < 0) return "";
  let stage = "";
  for (const line of report.slice(at).split(/\r?\n/).slice(1)) {
    if (line.startsWith("## ")) break;
    const m = /^- ([^:]+):/.exec(line);
    if (m && m[1].trim() !== "total") stage = m[1].trim();
  }
  return stage;
}

/** The stage a run stopped in, read from the report's "Where it stopped" line (M63zzn); lastStage is the fallback. */
function stopStage(report: string): string {
  const text = reportField(report, "Where it stopped");
  if (text.startsWith("it did not stop early")) return "done";
  if (text.startsWith("while the jobs were running")) return "jobs";
  const m = /^in the ([A-Za-z0-9_-]+) stage\b/.exec(text);
  return m ? m[1] : lastStage(report);
}

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 3)}...` : text);
const cell = (text: string) => text.replace(/\r?\n|\r/g, " ").replace(/\|/g, "\\|").trim();

/** Compact tries for one job file: "<id8> sd<n> fc<n> mc<n> rg<n>"; empty when the file cannot be read. */
function jobTries(name: string, path: string): string {
  const job = readJson(path);
  if (!job) return "";
  let calls = Array.isArray(job.model_calls) ? job.model_calls : [];
  let events = Array.isArray(job.events) ? job.events : [];
  // FR198: a resumed job counts only what happened after its last rewind.
  const isRewind = (e: unknown) => !!e && typeof e === "object" && (e as { kind?: unknown }).kind === "rewound_for_resume";
  const rewindAt = events.map(isRewind).lastIndexOf(true);
  if (rewindAt >= 0) {
    const since = str((events[rewindAt] as { at?: unknown }).at);
    events = events.slice(rewindAt + 1);
    calls = calls.filter((c) => c && typeof c === "object" && str((c as { at?: unknown }).at) >= since && since !== "");
  }
  const sd = calls.filter((c) => c && typeof c === "object" && (c as { step?: unknown }).step === "step_definitions").length;
  const count = (kind: string) => events.filter((e) => e && typeof e === "object" && (e as { kind?: unknown }).kind === kind).length;
  return `${name.replace(/\.json$/, "").slice(0, 8)} sd${sd} fc${count("step_file_checks")} mc${count("step_match_check")} rg${count("red_gate")}`;
}

interface Row {
  runId: string;
  stage: string;
  pass: boolean;
  fail: boolean;
  cells: string[];
}

function buildRow(evidenceDir: string, runId: string, entries: LogEntry[]): Row {
  const dir = join(evidenceDir, runId);
  const report = readText(join(dir, "report.md"));
  const feature = readJson(join(dir, "feature.json"));
  const diagnosis = readJson(join(dir, "diagnosis.json"));
  const idx = entries.findIndex((e) => e.fields.get("Run id") === runId);
  const entry = idx >= 0 ? entries[idx] : undefined;
  const prev = idx > 0 ? entries[idx - 1] : undefined;

  const rawResult = reportField(report, "Result").toUpperCase();
  const helped = /^FAIL \(HELPED (\d+)\)$/.exec(rawResult);
  const result = helped ? "FAIL" : rawResult;
  const resultCell = helped ? `FAIL (helped ${helped[1]})` : result === "PASS" || result === "FAIL" ? result : "";
  const stage = stopStage(report);
  const featureName = str(feature?.project) || (/^# End-to-end run: (.+)$/m.exec(report)?.[1].trim() ?? "") || (entry?.fields.get("Feature") ?? "");
  const commit = (/^[0-9a-f]{7,40}$/.test(reportField(report, "Code commit")) ? reportField(report, "Code commit") : entry?.fields.get("Code commit") ?? "").slice(0, 8);
  const t = /^(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z/.exec(runId);
  const start = t ? `${t[1]} ${t[2]}:${t[3]}:${t[4]}Z` : "";
  let jobs: string[] = [];
  try {
    jobs = readdirSync(join(dir, "jobs")).filter((n) => n.endsWith(".json")).sort();
  } catch {
    jobs = [];
  }
  const tries = jobs.map((n) => jobTries(n, join(dir, "jobs", n))).filter(Boolean).join("; ");
  const round = entry?.fields.get("Round") ?? "";

  const cells = [
    `${runId} (${start})`,
    featureName,
    round === "-" ? "" : round,
    commit,
    fixIds(prev),
    fixIds(entry),
    resultCell,
    stage,
    clip(reportField(report, "Where it stopped"), STOP_MAX),
    clip(reportField(report, "The server's reason"), REASON_MAX),
    tries,
    reportField(report, "Resumed from"),
    str(diagnosis?.fix_kind),
  ].map(cell);
  return { runId, stage, pass: result === "PASS", fail: result === "FAIL", cells };
}

const HEADERS = ["Run id (start, UTC)", "Feature", "Round", "Code commit", "Fix tested", "Fix planned", "Result", "Stage reached", "Where it stopped", "Failure reason", "Job tries (sd/fc/mc/rg)", "Resumed from", "fix_kind"];

/** Reads the evidence folder and the round log and returns the table text. Never throws for a missing or malformed file. */
export function buildRunTable(evidenceDir: string, roundLogPath: string): string {
  let names: string[] = [];
  try {
    names = readdirSync(evidenceDir).filter((n) => RUN_ID.test(n)).sort();
  } catch {
    names = [];
  }
  const entries = existsSync(roundLogPath) ? parseRoundLog(roundLogPath) : [];
  const rows = names.map((n) => buildRow(evidenceDir, n, entries));
  const stops = new Map<string, number>();
  for (const r of rows) if (r.fail && r.stage) stops.set(r.stage, (stops.get(r.stage) ?? 0) + 1);
  const top = [...stops.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0];
  const lines = [
    "# Run table: automatic end-to-end fix loop (FR153)",
    "",
    `- Runs: ${rows.length}`,
    `- Passes: ${rows.filter((r) => r.pass).length}`,
    `- Fails: ${rows.filter((r) => r.fail).length}`,
    `- Most common stop stage: ${top ? `${top[0]} (${top[1]})` : "none"}`,
    "",
    `| ${HEADERS.join(" | ")} |`,
    `| ${HEADERS.map(() => "---").join(" | ")} |`,
    ...rows.map((r) => `| ${r.cells.join(" | ")} |`),
  ];
  return lines.join("\n") + "\n";
}

/** Writes the table to `outPath` (default `<evidenceDir>/run-table.md`) and returns the path. Throws on a write failure. */
export function writeRunTable(evidenceDir: string, roundLogPath: string, outPath?: string): string {
  const out = outPath ?? join(evidenceDir, "run-table.md");
  writeFileSync(out, buildRunTable(evidenceDir, roundLogPath));
  return out;
}

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

if (import.meta.main) {
  try {
    const repoRoot = resolve(import.meta.dir, "..", "..");
    const evidenceDir = resolve(repoRoot, arg("--evidence-dir") ?? ".harness/evidence/e2e");
    const roundLog = resolve(repoRoot, arg("--round-log") ?? join(evidenceDir, "round-log.md"));
    const out = resolve(repoRoot, arg("--out") ?? join(evidenceDir, "run-table.md"));
    console.log(`wrote ${writeRunTable(evidenceDir, roundLog, out)}`);
  } catch (error) {
    console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}
