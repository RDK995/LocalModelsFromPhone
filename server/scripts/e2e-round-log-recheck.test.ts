import { afterAll, describe, expect, it } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { appendRun, passedFeatures, type RunEntry } from "./e2e-round-log";

/**
 * M63zzzzzi-T1 / FR226: a re-check run is marked with one extra "- Re-check:" line, written last in its entry;
 * passedFeatures lists the features with a fresh, unhelped pass in a round log.
 */

const base = mkdtempSync(join(tmpdir(), "e2e-round-log-recheck-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const entry = (over: Partial<RunEntry> = {}): RunEntry => ({
  round: 0,
  feature: "e2e-front-end-screen",
  runId: "2026-11-12T10-00-00-000Z-abc123",
  runFolder: ".harness/evidence/e2e/dry-run/2026-11-12T10-00-00-000Z-abc123/",
  codeCommit: "0123456789abcdef0123456789abcdef01234567",
  result: "pass",
  reason: "the feature is done with all 1 planned jobs approved",
  date: "2026-11-12T10:00:00.000Z",
  ...over,
});

const RECHECK_LINE = "- Re-check: yes (FR226: fresh run of a feature that passed before, after 5 loop fixes)";

/** The lines of the last entry in a log (from its last "## Run" heading to the end of the file). */
function lastEntryLines(text: string): string[] {
  const lines = text.split("\n");
  const start = lines.map((l) => l.startsWith("## Run ")).lastIndexOf(true);
  return lines.slice(start).filter((l) => l !== "");
}

describe("round log re-check marking (FR226)", () => {
  it("M63zzzzzi-AC3: appendRun with recheck true writes the Re-check line last in a pass entry", () => {
    const log = join(base, "recheck-pass.md");
    appendRun(log, entry({ recheck: true, result: "pass" }));
    const lines = lastEntryLines(readFileSync(log, "utf8"));
    expect(lines).toContain("- Result: pass");
    expect(lines[lines.length - 1]).toBe(RECHECK_LINE);
  });

  it("M63zzzzzi-AC3: appendRun with recheck true writes the Re-check line last in a fail entry", () => {
    const log = join(base, "recheck-fail.md");
    appendRun(log, entry({ recheck: true, result: "fail", reason: "the feature failed" }));
    const lines = lastEntryLines(readFileSync(log, "utf8"));
    expect(lines).toContain("- Result: fail");
    expect(lines[lines.length - 1]).toBe(RECHECK_LINE);
  });

  it("M63zzzzzi-AC3: appendRun without recheck writes no Re-check line", () => {
    const log = join(base, "no-recheck.md");
    appendRun(log, entry());
    appendRun(log, entry({ recheck: false, runId: "2026-11-12T11-00-00-000Z-def456" }));
    expect(readFileSync(log, "utf8")).not.toContain("Re-check");
  });
});

describe("passedFeatures (FR226)", () => {
  it("M63zzzzzi-AC3: lists only fresh unhelped passes, in first-seen order, without duplicates", () => {
    const log = join(base, "mixed.md");
    writeFileSync(
      log,
      [
        "# Round log",
        "",
        "## Run 1",
        "- Feature: A",
        "- Result: pass",
        "- Runner's reason: done",
        "",
        "## Run 2",
        "- Feature: B",
        "- Result: fail (helped 1)",
        "- Runner's reason: done",
        "",
        "## Run 3",
        "- Feature: C",
        "- Result: pass",
        "- Runner's reason: passed from checkpoint: run abc",
        "",
        "## Run 4",
        "- Feature: A",
        "- Result: pass",
        "- Runner's reason: done again",
        "",
        "## Run 5",
        "- Feature: D",
        "- Result: fail",
        "- Runner's reason: broke",
        "",
      ].join("\n"),
    );
    expect(passedFeatures(log)).toEqual(["A"]);
  });

  it("M63zzzzzi-AC3: a pass before a later pass keeps first-seen order", () => {
    const log = join(base, "order.md");
    writeFileSync(
      log,
      [
        "## Run 1",
        "- Feature: B",
        "- Result: pass",
        "- Runner's reason: done",
        "## Run 2",
        "- Feature: A",
        "- Result: pass",
        "- Runner's reason: done",
        "",
      ].join("\n"),
    );
    expect(passedFeatures(log)).toEqual(["B", "A"]);
  });

  it("M63zzzzzi-AC3: a missing round log gives an empty list", () => {
    expect(passedFeatures(join(base, "does-not-exist.md"))).toEqual([]);
  });
});
