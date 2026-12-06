import { afterAll, describe, expect, it } from "bun:test";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { appendReplay, appendRun, appendStepNote, appendUpdateNote, createRoundLog, passedFeatures, ROUND_LOG_HEADER, setLaterFields, setStandingOkFields, type ReplayEntry, type RunEntry } from "./e2e-round-log";

/**
 * M63zl-T3 / FR137: the round-log helper. The format is the routine's (.harness/e2e/routine.md, "Round log format"):
 * a header written once, then one "## Run <n>" entry per run; a field not known yet is "-".
 */

const base = mkdtempSync(join(tmpdir(), "e2e-round-log-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const entry = (over: Partial<RunEntry> = {}): RunEntry => ({
  round: 0,
  feature: "e2e-front-end-screen",
  runId: "2026-11-06T10-00-00-000Z-abc123",
  runFolder: ".harness/evidence/e2e/dry-run/2026-11-06T10-00-00-000Z-abc123/",
  codeCommit: "0123456789abcdef0123456789abcdef01234567",
  result: "pass",
  reason: "the feature is done with all 1 planned jobs approved",
  date: "2026-11-06T10:00:00.000Z",
  ...over,
});

/**
 * The entry labels, read from the routine's "Round log format" entry block so a mismatch between the routine and the helper fails here.
 * "Loop ended (last entry only)" is left out: it is written only on the last entry, when the loop stops, not by appendRun.
 */
function routineEntryLabels(): string[] {
  const routine = readFileSync(join(import.meta.dir, "..", "..", ".harness", "e2e", "routine.md"), "utf8");
  const format = routine.slice(routine.indexOf("## Round log format"));
  const block = format.slice(format.indexOf("Entry (one per run):")).split("```")[1];
  return block
    .split("\n")
    .filter((l) => l.startsWith("- "))
    .map((l) => l.slice(2, l.indexOf(": ")));
}
const ROUTINE_LABELS = routineEntryLabels();
const LOOP_ENDED = "Loop ended (last entry only)";
const LABELS = ROUTINE_LABELS.filter((l) => l !== LOOP_ENDED);
const LATER = LABELS.slice(LABELS.indexOf("Diagnosis"), LABELS.indexOf("Fix milestone") + 1);
const [, , , , , , , , Q1, A1, Q2, A2] = LABELS;

describe("round log helper (FR137)", () => {
  it("M63zl-AC3: createRoundLog writes the routine's header once and never overwrites an existing log", () => {
    const log = join(base, "sub", "created.md");
    createRoundLog(log);
    expect(readFileSync(log, "utf8")).toBe(ROUND_LOG_HEADER);
    const lines = ROUND_LOG_HEADER.split("\n");
    expect(lines[0]).toBe("# Round log: automatic end-to-end fix loop (FR137, FR138)");
    expect(lines[2]).toBe("One entry per run. Written by the coordinating session. Dry-run entries live in .harness/evidence/e2e/dry-run/round-log.md.");
    appendRun(log, entry());
    const before = readFileSync(log, "utf8");
    createRoundLog(log);
    expect(readFileSync(log, "utf8")).toBe(before);
  });

  it("M63zl-AC3: the labels read from the routine are the format's fields, in its order", () => {
    expect(ROUTINE_LABELS).toEqual([
      "Round", "Feature", "Run id", "Run folder", "Code commit", "Result", "Runner's reason", "Diagnosis",
      "Question to owner (word for word)", "Owner's answer (word for word)", "Question 2 to owner (word for word)",
      "Owner's answer 2 (word for word)", "Fix milestone", "Date", LOOP_ENDED,
    ]);
  });

  it("M63zl-AC3: appendRun adds numbered entries in order, with the result fields written and the later fields '-'", () => {
    const log = join(base, "append.md");
    expect(appendRun(log, entry())).toBe(1);
    expect(appendRun(log, entry({ feature: "e2e-word-count", runId: "run-two", result: "fail", reason: "job 1 became stuck: x", round: 2 }))).toBe(2);
    const text = readFileSync(log, "utf8");
    expect(text.startsWith(ROUND_LOG_HEADER)).toBe(true);
    expect(text.split("\n").filter((l) => l.startsWith("## "))).toEqual(["## Run 1", "## Run 2"]);
    const first = text.split("## Run 1\n")[1].split("## Run 2")[0].trim().split("\n");
    expect(first.map((l) => l.slice(2, l.indexOf(": ")))).toEqual(LABELS);
    const value = (lines: string[], label: string) => lines.find((l) => l.startsWith(`- ${label}: `))!.slice(`- ${label}: `.length);
    expect(value(first, "Round")).toBe("0");
    expect(value(first, "Feature")).toBe("e2e-front-end-screen");
    expect(value(first, "Run id")).toBe("2026-11-06T10-00-00-000Z-abc123");
    expect(value(first, "Code commit")).toBe("0123456789abcdef0123456789abcdef01234567");
    expect(value(first, "Result")).toBe("pass");
    expect(value(first, "Runner's reason")).toBe("the feature is done with all 1 planned jobs approved");
    expect(value(first, "Date")).toBe("2026-11-06T10:00:00.000Z");
    for (const later of LATER) {
      expect(value(first, later)).toBe("-");
    }
    expect(text).not.toContain(LOOP_ENDED);
    expect(text).toContain("- Result: fail");
    expect(text).toContain("- Round: 2");
  });

  it("M63zl-AC3: setLaterFields changes only the fields given, in the entry with that run id", () => {
    const log = join(base, "set.md");
    appendRun(log, entry());
    appendRun(log, entry({ feature: "e2e-word-count", runId: "run-two", result: "fail" }));
    const before = readFileSync(log, "utf8");
    setLaterFields(log, "run-two", { diagnosis: ".harness/evidence/e2e/run-two/diagnosis.md", question: "Which fix do you want?" });
    const after = readFileSync(log, "utf8");
    const beforeLines = before.split("\n");
    const afterLines = after.split("\n");
    expect(afterLines.length).toBe(beforeLines.length);
    const changed = afterLines.filter((l, i) => l !== beforeLines[i]);
    expect(changed).toEqual(["- Diagnosis: .harness/evidence/e2e/run-two/diagnosis.md", `- ${Q1}: Which fix do you want?`]);
    // The first entry is untouched, and a later call changes a further field without undoing the first.
    setLaterFields(log, "run-two", { answer: "Yes, do this fix", milestone: "M63zn" });
    const final = readFileSync(log, "utf8");
    expect(final).toContain("- Diagnosis: .harness/evidence/e2e/run-two/diagnosis.md");
    expect(final).toContain(`- ${A1}: Yes, do this fix`);
    expect(final).toContain("- Fix milestone: M63zn");
    expect(final.split("## Run 2")[0]).toBe(before.split("## Run 2")[0]);
    setLaterFields(log, "run-two", { question2: "Second question", answer2: "Second answer" });
    expect(readFileSync(log, "utf8")).toContain(`- ${Q2}: Second question`);
    expect(readFileSync(log, "utf8")).toContain(`- ${A2}: Second answer`);
  });

  it("M63zl-AC3: setLaterFields refuses an unknown run id and leaves the log as it was", () => {
    const log = join(base, "unknown.md");
    appendRun(log, entry());
    const before = readFileSync(log, "utf8");
    expect(() => setLaterFields(log, "no-such-run", { milestone: "M63zn" })).toThrow(/no-such-run/);
    expect(readFileSync(log, "utf8")).toBe(before);
    expect(() => setLaterFields(join(base, "missing.md"), "x", { milestone: "M1" })).toThrow();
  });

  it("M63zl-AC3: the command line sets the given fields and refuses an unknown run id with exit 1", () => {
    const log = join(base, "cli.md");
    appendRun(log, entry());
    const run = (...args: string[]) => spawnSync(process.execPath, ["scripts/e2e-round-log.ts", ...args], { cwd: join(import.meta.dir, ".."), encoding: "utf8" });
    const ok = run("set", "--log", log, "--run", "2026-11-06T10-00-00-000Z-abc123", "--diagnosis", "d.md", "--question", "Q?", "--answer", "A", "--question2", "Q2?", "--answer2", "A2", "--milestone", "M63zn");
    expect(ok.status).toBe(0);
    const text = readFileSync(log, "utf8");
    expect(text).toContain("- Diagnosis: d.md");
    expect(text).toContain(`- ${Q1}: Q?`);
    expect(text).toContain(`- ${A1}: A`);
    expect(text).toContain(`- ${Q2}: Q2?`);
    expect(text).toContain(`- ${A2}: A2`);
    expect(text).toContain("- Fix milestone: M63zn");
    const bad = run("set", "--log", log, "--run", "nope", "--milestone", "M1");
    expect(bad.status).toBe(1);
    expect(bad.stderr + bad.stdout).toContain("nope");
    expect(readFileSync(log, "utf8")).toBe(text);
    const noLog = join(base, "never-made.md");
    expect(run("set", "--log", noLog, "--run", "x", "--milestone", "M1").status).toBe(1);
    expect(existsSync(noLog)).toBe(false);
  });
});

describe("appendUpdateNote (M63zv / FR142)", () => {
  it("writes a Phone update line on the right run's entry and returns false for an unknown run", () => {
    const p = join(base, "update-note.md");
    createRoundLog(p);
    appendRun(p, entry({ runId: "run-one" }));
    appendRun(p, entry({ runId: "run-two" }));
    expect(appendUpdateNote(p, "run-one", "problem", "sent: it broke\nbadly")).toBe(true);
    expect(appendUpdateNote(p, "nope", "fix", "sent: x")).toBe(false);
    const text = readFileSync(p, "utf8");
    const [first, second] = text.split("## Run ").slice(1);
    expect(first).toContain("- Phone update (problem): sent: it broke badly");
    expect(second).not.toContain("Phone update");
    expect(text).not.toContain("- Step: Phone");
  });
});

describe("helped runs (M63zzzzzh / FR225)", () => {
  it("M63zzzzzh-AC1: a failed run with helped answers is written as 'fail (helped N)'; without helped it is unchanged", () => {
    const p = join(base, "helped.md");
    createRoundLog(p);
    appendRun(p, entry({ runId: "r-helped", result: "fail", helped: 2 }));
    appendRun(p, entry({ runId: "r-plain-fail", result: "fail" }));
    appendRun(p, entry({ runId: "r-zero-fail", result: "fail", helped: 0 }));
    appendRun(p, entry({ runId: "r-zero-pass", result: "pass", helped: 0 }));
    appendRun(p, entry({ runId: "r-pass", result: "pass" }));
    const resultLines = readFileSync(p, "utf8").split("\n").filter((l) => l.startsWith("- Result: "));
    expect(resultLines).toEqual(["- Result: fail (helped 2)", "- Result: fail", "- Result: fail", "- Result: pass", "- Result: pass"]);
  });

  it("M63zzzzzh-AC1: a helped run is never written as a pass", () => {
    const p = join(base, "helped-pass.md");
    appendRun(p, entry({ result: "pass", helped: 1 }));
    expect(readFileSync(p, "utf8")).toContain("- Result: fail (helped 1)");
    expect(readFileSync(p, "utf8")).not.toContain("- Result: pass");
  });
});

// ---- M63zzzzzzg T3 / FR244: replay entries

describe("replay entries (FR244)", () => {
  const replayEntry = (over: Partial<ReplayEntry> = {}): ReplayEntry => ({
    round: 1,
    feature: "e2e-list-screen",
    runId: "replay-2026-11-16T10-00-00-000Z-abc123",
    runFolder: ".harness/evidence/e2e/replay-2026-11-16T10-00-00-000Z-abc123/",
    codeCommit: "deadbeef",
    result: "refused",
    refusals: [
      { gate: "off-limits", step: "build-1", reason: "writes\noutside the project" },
      { gate: "typecheck", step: "red-2", reason: "bad type" },
    ],
    reason: "2 steps refused",
    durationMs: 12345,
    date: "2026-11-16T10:00:00.000Z",
    ...over,
  });
  const fresh = (name: string) => join(base, `replay-${name}.md`);

  it("writes the entry format, numbering replays apart from runs", () => {
    const path = fresh("format");
    appendRun(path, entry());
    expect(appendReplay(path, replayEntry())).toBe(1);
    expect(appendReplay(path, replayEntry({ result: "pass", refusals: [], reason: "all fine", recheck: true }))).toBe(2);
    expect(appendRun(path, entry({ runId: "r2" }))).toBe(2);
    const text = readFileSync(path, "utf8");
    expect(text).toContain("\n\n## Replay 1\n- Round: 1\n- Feature: e2e-list-screen\n- Run id: replay-2026-11-16T10-00-00-000Z-abc123\n");
    expect(text).toContain("- Result: refused (2 refusals)\n- Duration: 12.3 s\n");
    expect(text).toContain("- Refusal: gate off-limits | step build-1 | reason writes outside the project\n");
    expect(text).toContain("- Refusal: gate typecheck | step red-2 | reason bad type\n");
    expect(text).toContain("- Replay's reason: 2 steps refused\n- Diagnosis: -\n- Fix milestone: -\n- Date: 2026-11-16T10:00:00.000Z\n");
    const second = text.slice(text.indexOf("## Replay 2"));
    expect(second).toContain("- Result: pass\n");
    expect(second).not.toContain("- Refusal:");
    expect(second).toContain("- Re-check: yes (");
  });

  it("setLaterFields, appendStepNote, appendUpdateNote and setStandingOkFields work on it", () => {
    const path = fresh("fields");
    appendReplay(path, replayEntry());
    const id = replayEntry().runId;
    setLaterFields(path, id, { diagnosis: "d.md", milestone: "M9" });
    expect(appendStepNote(path, id, "diagnose", 1, "ok")).toBe(true);
    expect(appendUpdateNote(path, id, "fix", "sent")).toBe(true);
    setStandingOkFields(path, id, { agreement: "yes", note: "hello" });
    const text = readFileSync(path, "utf8");
    expect(text).toContain("- Diagnosis: d.md\n");
    expect(text).toContain("- Fix milestone: M9\n- Agreement: yes\n- Note to owner (word for word): hello\n");
    expect(text).toContain("- Step: diagnose attempt 1: ok");
    expect(text).toContain("- Phone update (fix): sent");
  });

  it("passedFeatures ignores a replay pass", () => {
    const path = fresh("passed");
    appendReplay(path, replayEntry({ result: "pass", refusals: [], reason: "ok" }));
    expect(passedFeatures(path)).toEqual([]);
    appendRun(path, entry({ result: "pass" }));
    expect(passedFeatures(path)).toEqual(["e2e-front-end-screen"]);
  });
});
