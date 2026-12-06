/**
 * Round-log helper (FR137): the file the loop's routine (.harness/e2e/routine.md, "Round log format") keeps, one entry per run.
 * The result fields are written right after a run (appendRun); the later fields (diagnosis path, the question asked, the owner's
 * answer, a second question and answer, the fix's milestone) are set afterwards on the entry found by run id (setLaterFields).
 * For a fix taken under the standing OK (FR137), the agreement and the note to the owner are set the same way (setStandingOkFields).
 * A field not known yet is "-". A value is one line: line breaks in it become spaces.
 *
 * Usage (from server/):
 *   bun run scripts/e2e-round-log.ts set --log <path> --run <run id> [--diagnosis <path>] [--question <text>] [--answer <text>]
 *     [--question2 <text>] [--answer2 <text>] [--milestone <id>] [--agreement <text>] [--note <text>]
 * Only the given fields change. Exit 0 when set; exit 1 with a plain message for an unknown run id or a missing log.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export const ROUND_LOG_HEADER = `# Round log: automatic end-to-end fix loop (FR137, FR138)

One entry per run. Written by the coordinating session. Dry-run entries live in .harness/evidence/e2e/dry-run/round-log.md.
`;

const PENDING = "-";

/** The line marking a re-check run (FR226), written last in its entry. */
const RECHECK_LINE = "- Re-check: yes (FR226: fresh run of a feature that passed before, after 5 loop fixes)";

export interface RunEntry {
  round: number;
  feature: string;
  runId: string;
  runFolder: string;
  codeCommit: string;
  result: "pass" | "fail";
  reason: string;
  /** Number of stand-in ("helped") answers in the run (FR225); a positive number makes the result "fail (helped N)". */
  helped?: number;
  /** A re-check run (FR226): a fresh run of a feature that passed before, made after 5 loop fixes. */
  recheck?: boolean;
  /** UTC date and time of the run. */
  date: string;
}

/** One known-good replay result (FR244). A replay is never a run: it has its own "## Replay <n>" heading and numbering. */
export interface ReplayEntry {
  round: number;
  feature: string;
  runId: string;
  runFolder: string;
  codeCommit: string;
  result: "pass" | "refused";
  refusals: Array<{ gate: string; step: string; reason: string }>;
  reason: string;
  durationMs: number;
  recheck?: boolean;
  /** UTC date and time of the replay. */
  date: string;
}

export interface LaterFields {
  diagnosis?: string;
  question?: string;
  answer?: string;
  question2?: string;
  answer2?: string;
  milestone?: string;
}

/** The label of each later field, as the routine names it. */
const LATER_LABELS: Record<keyof LaterFields, string> = {
  diagnosis: "Diagnosis",
  question: "Question to owner (word for word)",
  answer: "Owner's answer (word for word)",
  question2: "Question 2 to owner (word for word)",
  answer2: "Owner's answer 2 (word for word)",
  milestone: "Fix milestone",
};

const oneLine = (text: string) => text.replace(/\s*\r?\n\s*/g, " ").trim();

/** Creates the log with its header when it does not exist; an existing log is left as it is. */
export function createRoundLog(path: string): void {
  if (existsSync(path)) return;
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, ROUND_LOG_HEADER);
}

/** Adds the next entry (creating the log if missing) with the result fields set and the later fields pending. Returns its run number. */
export function appendRun(path: string, entry: RunEntry): number {
  createRoundLog(path);
  const text = readFileSync(path, "utf8");
  const n = (text.match(/^## Run \d+$/gm) ?? []).length + 1;
  const helped = Number.isInteger(entry.helped) && (entry.helped as number) > 0 ? (entry.helped as number) : 0;
  const result = helped > 0 ? `fail (helped ${helped})` : entry.result;
  const lines = [
    `## Run ${n}`,
    `- Round: ${entry.round}`,
    `- Feature: ${oneLine(entry.feature)}`,
    `- Run id: ${oneLine(entry.runId)}`,
    `- Run folder: ${oneLine(entry.runFolder)}`,
    `- Code commit: ${oneLine(entry.codeCommit)}`,
    `- Result: ${result}`,
    `- Runner's reason: ${oneLine(entry.reason)}`,
    `- ${LATER_LABELS.diagnosis}: ${PENDING}`,
    `- ${LATER_LABELS.question}: ${PENDING}`,
    `- ${LATER_LABELS.answer}: ${PENDING}`,
    `- ${LATER_LABELS.question2}: ${PENDING}`,
    `- ${LATER_LABELS.answer2}: ${PENDING}`,
    `- ${LATER_LABELS.milestone}: ${PENDING}`,
    `- Date: ${oneLine(entry.date)}`,
    ...(entry.recheck === true ? [RECHECK_LINE] : []),
  ];
  writeFileSync(path, text + (text.endsWith("\n") ? "" : "\n") + "\n" + lines.join("\n") + "\n");
  return n;
}

/** Adds the next "## Replay <n>" entry (creating the log if missing). Returns its replay number; "## Run" numbering is untouched. */
export function appendReplay(path: string, entry: ReplayEntry): number {
  createRoundLog(path);
  const text = readFileSync(path, "utf8");
  const n = (text.match(/^## Replay \d+$/gm) ?? []).length + 1;
  const result = entry.result === "pass" ? "pass" : `refused (${entry.refusals.length} refusals)`;
  const lines = [
    `## Replay ${n}`,
    `- Round: ${entry.round}`,
    `- Feature: ${oneLine(entry.feature)}`,
    `- Run id: ${oneLine(entry.runId)}`,
    `- Run folder: ${oneLine(entry.runFolder)}`,
    `- Code commit: ${oneLine(entry.codeCommit)}`,
    `- Result: ${result}`,
    `- Duration: ${(entry.durationMs / 1000).toFixed(1)} s`,
    ...entry.refusals.map((r) => `- Refusal: gate ${oneLine(r.gate)} | step ${oneLine(r.step)} | reason ${oneLine(r.reason)}`),
    `- Replay's reason: ${oneLine(entry.reason)}`,
    `- ${LATER_LABELS.diagnosis}: ${PENDING}`,
    `- ${LATER_LABELS.milestone}: ${PENDING}`,
    `- Date: ${oneLine(entry.date)}`,
    ...(entry.recheck === true ? [RECHECK_LINE] : []),
  ];
  writeFileSync(path, text + (text.endsWith("\n") ? "" : "\n") + "\n" + lines.join("\n") + "\n");
  return n;
}

/**
 * The features with a fresh, unhelped pass in the round log at `path`, in first-seen order without duplicates (FR226). A "## Run <n>"
 * entry counts when its Result is exactly "pass" and its Runner's reason does not start with "passed from checkpoint" (a resumed pass).
 * Only lines inside a "## Run" entry count (any other "## " heading ends it); the first occurrence of a field in an entry wins.
 * Returns [] when there is no log.
 */
export function passedFeatures(path: string): string[] {
  if (!existsSync(path)) return [];
  const found: string[] = [];
  let fields: Map<string, string> | null = null;
  const close = () => {
    if (fields === null || fields.get("Result") !== "pass") return;
    if ((fields.get("Runner's reason") ?? "").startsWith("passed from checkpoint")) return;
    const feature = fields.get("Feature");
    if (feature !== undefined && !found.includes(feature)) found.push(feature);
  };
  for (const line of readFileSync(path, "utf8").split("\n")) {
    if (line.startsWith("## ")) {
      close();
      fields = line.startsWith("## Run ") ? new Map() : null;
      continue;
    }
    const field = /^- ([^:]+): (.*)$/.exec(line);
    if (fields !== null && field && !fields.has(field[1])) fields.set(field[1], field[2]);
  }
  close();
  return found;
}

/** Sets the given later fields in the entry whose run id is `runId`. Throws, changing nothing, for a missing log or an unknown run id. */
export function setLaterFields(path: string, runId: string, fields: LaterFields): void {
  if (!existsSync(path)) throw new Error(`there is no round log at ${path}`);
  const lines = readFileSync(path, "utf8").split("\n");
  const at = lines.findIndex((l) => l === `- Run id: ${runId}`);
  if (at < 0) throw new Error(`no entry with run id "${runId}" in ${path}`);
  const start = lines.slice(0, at).map((l) => l.startsWith("## ")).lastIndexOf(true);
  const next = lines.slice(at + 1).findIndex((l) => l.startsWith("## "));
  const end = next < 0 ? lines.length : at + 1 + next;
  for (const key of Object.keys(LATER_LABELS) as Array<keyof LaterFields>) {
    const value = fields[key];
    if (value === undefined) continue;
    const label = `- ${LATER_LABELS[key]}: `;
    const line = lines.slice(start, end).findIndex((l) => l.startsWith(label));
    if (line < 0) throw new Error(`the entry for run id "${runId}" has no "${LATER_LABELS[key]}" line`);
    lines[start + line] = label + oneLine(value);
  }
  writeFileSync(path, lines.join("\n"));
}

/** The labels of the standing-OK fields (FR137), in the order they are written after the Fix milestone line. */
const STANDING_OK_LABELS: Record<keyof StandingOkFields, string> = {
  agreement: "Agreement",
  note: "Note to owner (word for word)",
};

export interface StandingOkFields {
  agreement?: string;
  note?: string;
}

/**
 * Sets the standing-OK fields (FR137) in the entry whose run id is `runId`. A field already on the entry is replaced; a missing one
 * is inserted right after the "Fix milestone" line, Agreement first. Throws, changing nothing, for a missing log, an unknown run id,
 * or an entry with no "Fix milestone" line.
 */
export function setStandingOkFields(path: string, runId: string, fields: StandingOkFields): void {
  if (!existsSync(path)) throw new Error(`there is no round log at ${path}`);
  const lines = readFileSync(path, "utf8").split("\n");
  const at = lines.findIndex((l) => l === `- Run id: ${runId}`);
  if (at < 0) throw new Error(`no entry with run id "${runId}" in ${path}`);
  const start = lines.slice(0, at).map((l) => l.startsWith("## ")).lastIndexOf(true);
  const next = lines.slice(at + 1).findIndex((l) => l.startsWith("## "));
  const end = next < 0 ? lines.length : at + 1 + next;
  const entry = lines.slice(start, end);
  const milestone = entry.findIndex((l) => l.startsWith(`- ${LATER_LABELS.milestone}: `));
  if (milestone < 0) throw new Error(`the entry for run id "${runId}" has no "${LATER_LABELS.milestone}" line`);
  const missing: string[] = [];
  for (const key of Object.keys(STANDING_OK_LABELS) as Array<keyof StandingOkFields>) {
    const value = fields[key];
    if (value === undefined) continue;
    const label = `- ${STANDING_OK_LABELS[key]}: `;
    const line = entry.findIndex((l) => l.startsWith(label));
    if (line >= 0) entry[line] = label + oneLine(value);
    else missing.push(label + oneLine(value));
  }
  entry.splice(milestone + 1, 0, ...missing);
  lines.splice(start, end - start, ...entry);
  writeFileSync(path, lines.join("\n"));
}

/**
 * Adds one line at the end of the entry whose run id is `runId` (the last entry when `runId` is null), after its last non-blank line.
 * Used for the loop's step notes and the "Loop ended" line. Returns false, changing nothing, when there is no such entry.
 */
function appendEntryLine(path: string, runId: string | null, line: string): boolean {
  if (!existsSync(path)) return false;
  const lines = readFileSync(path, "utf8").split("\n");
  let start: number;
  if (runId === null) {
    start = lines.map((l) => l.startsWith("## Run ")).lastIndexOf(true);
  } else {
    const at = lines.findIndex((l) => l === `- Run id: ${runId}`);
    start = at < 0 ? -1 : lines.slice(0, at).map((l) => l.startsWith("## ")).lastIndexOf(true);
  }
  if (start < 0) return false;
  const next = lines.slice(start + 1).findIndex((l) => l.startsWith("## "));
  const end = next < 0 ? lines.length : start + 1 + next;
  let last = end - 1;
  for (; last > start && lines[last].trim() === ""; last--);
  lines.splice(last + 1, 0, line);
  writeFileSync(path, lines.join("\n"));
  return true;
}

/** Notes one loop step on the entry of `runId` ("- Step: <step> attempt <n>: <outcome>"). Returns false when the run has no entry. */
export function appendStepNote(path: string, runId: string, step: string, attempt: number, outcome: string): boolean {
  return appendEntryLine(path, runId, `- Step: ${step} attempt ${attempt}: ${oneLine(outcome)}`);
}

/** Notes one information-only phone update on the entry of `runId` ("- Phone update (<kind>): <outcome>"). Returns false when the run has no entry. */
export function appendUpdateNote(path: string, runId: string, kind: "problem" | "fix", outcome: string): boolean {
  return appendEntryLine(path, runId, `- Phone update (${kind}): ${oneLine(outcome)}`);
}

/** Writes "- Loop ended (last entry only): <reason, date>" on the last entry (or at the end of a log with no entry). */
export function endRoundLog(path: string, reason: string, date: string): void {
  createRoundLog(path);
  const line = `- Loop ended (last entry only): ${oneLine(reason)}, ${oneLine(date)}`;
  if (appendEntryLine(path, null, line)) return;
  const text = readFileSync(path, "utf8");
  writeFileSync(path, text + (text.endsWith("\n") ? "" : "\n") + "\n" + line + "\n");
}

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

if (import.meta.main) {
  try {
    const log = arg("--log");
    const run = arg("--run");
    if (process.argv[2] !== "set" || !log || !run) {
      throw new Error("usage: e2e-round-log.ts set --log <path> --run <run id> [--diagnosis <path>] [--question <text>] [--answer <text>] [--question2 <text>] [--answer2 <text>] [--milestone <id>] [--agreement <text>] [--note <text>]");
    }
    setLaterFields(log, run, {
      diagnosis: arg("--diagnosis"),
      question: arg("--question"),
      answer: arg("--answer"),
      question2: arg("--question2"),
      answer2: arg("--answer2"),
      milestone: arg("--milestone"),
    });
    const agreement = arg("--agreement");
    const note = arg("--note");
    if (agreement !== undefined || note !== undefined) setStandingOkFields(log, run, { agreement, note });
    console.log(`updated the entry for run ${run} in ${log}`);
  } catch (error) {
    console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}
