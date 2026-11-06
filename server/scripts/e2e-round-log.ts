/**
 * Round-log helper (FR137): the file the loop's routine (.harness/e2e/routine.md, "Round log format") keeps, one entry per run.
 * The result fields are written right after a run (appendRun); the later fields (diagnosis path, the question asked, the owner's
 * answer, a second question and answer, the fix's milestone) are set afterwards on the entry found by run id (setLaterFields).
 * A field not known yet is "-". A value is one line: line breaks in it become spaces.
 *
 * Usage (from server/):
 *   bun run scripts/e2e-round-log.ts set --log <path> --run <run id> [--diagnosis <path>] [--question <text>] [--answer <text>]
 *     [--question2 <text>] [--answer2 <text>] [--milestone <id>]
 * Only the given fields change. Exit 0 when set; exit 1 with a plain message for an unknown run id or a missing log.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export const ROUND_LOG_HEADER = `# Round log: automatic end-to-end fix loop (FR137, FR138)

One entry per run. Written by the coordinating session. Dry-run entries live in .harness/evidence/e2e/dry-run/round-log.md.
`;

const PENDING = "-";

export interface RunEntry {
  round: number;
  feature: string;
  runId: string;
  runFolder: string;
  codeCommit: string;
  result: "pass" | "fail";
  reason: string;
  /** UTC date and time of the run. */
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
  const lines = [
    `## Run ${n}`,
    `- Round: ${entry.round}`,
    `- Feature: ${oneLine(entry.feature)}`,
    `- Run id: ${oneLine(entry.runId)}`,
    `- Run folder: ${oneLine(entry.runFolder)}`,
    `- Code commit: ${oneLine(entry.codeCommit)}`,
    `- Result: ${entry.result}`,
    `- Runner's reason: ${oneLine(entry.reason)}`,
    `- ${LATER_LABELS.diagnosis}: ${PENDING}`,
    `- ${LATER_LABELS.question}: ${PENDING}`,
    `- ${LATER_LABELS.answer}: ${PENDING}`,
    `- ${LATER_LABELS.question2}: ${PENDING}`,
    `- ${LATER_LABELS.answer2}: ${PENDING}`,
    `- ${LATER_LABELS.milestone}: ${PENDING}`,
    `- Date: ${oneLine(entry.date)}`,
  ];
  writeFileSync(path, text + (text.endsWith("\n") ? "" : "\n") + "\n" + lines.join("\n") + "\n");
  return n;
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

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

if (import.meta.main) {
  try {
    const log = arg("--log");
    const run = arg("--run");
    if (process.argv[2] !== "set" || !log || !run) {
      throw new Error("usage: e2e-round-log.ts set --log <path> --run <run id> [--diagnosis <path>] [--question <text>] [--answer <text>] [--question2 <text>] [--answer2 <text>] [--milestone <id>]");
    }
    setLaterFields(log, run, {
      diagnosis: arg("--diagnosis"),
      question: arg("--question"),
      answer: arg("--answer"),
      question2: arg("--question2"),
      answer2: arg("--answer2"),
      milestone: arg("--milestone"),
    });
    console.log(`updated the entry for run ${run} in ${log}`);
  } catch (error) {
    console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}
