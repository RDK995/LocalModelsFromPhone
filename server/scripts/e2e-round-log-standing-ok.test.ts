import { afterAll, describe, expect, it } from "bun:test";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { appendRun, setStandingOkFields, type RunEntry } from "./e2e-round-log";

/**
 * M63zp-AC1 / FR137 (amended 2026-11-06): the standing OK. For a fix taken under the standing OK, the round-log entry gets
 * an "Agreement" line and a "Note to owner (word for word)" line, inserted right after the "Fix milestone" line.
 */

const base = mkdtempSync(join(tmpdir(), "e2e-round-log-standing-ok-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const AGREEMENT = "Agreement";
const NOTE = "Note to owner (word for word)";

const entry = (over: Partial<RunEntry> = {}): RunEntry => ({
  round: 1,
  feature: "e2e-front-end-screen",
  runId: "2026-11-06T10-00-00-000Z-abc123",
  runFolder: ".harness/evidence/e2e/dry-run/2026-11-06T10-00-00-000Z-abc123/",
  codeCommit: "0123456789abcdef0123456789abcdef01234567",
  result: "fail",
  reason: "the project step failed",
  date: "2026-11-06T10:00:00.000Z",
  ...over,
});

/** A two-entry log: run 1 (the first run id) and run 2 (the second). */
function twoEntryLog(name: string): { log: string; first: string; second: string } {
  const log = join(base, name);
  const first = "2026-11-06T10-00-00-000Z-abc123";
  const second = "2026-11-06T11-00-00-000Z-def456";
  appendRun(log, entry({ runId: first }));
  appendRun(log, entry({ runId: second, round: 2 }));
  return { log, first, second };
}

/** The lines of the entry whose run id is `runId`, from its "## Run" heading up to the next entry. */
function entryText(text: string, runId: string): string {
  const lines = text.split("\n");
  const at = lines.indexOf(`- Run id: ${runId}`);
  const start = lines.slice(0, at).map((l) => l.startsWith("## ")).lastIndexOf(true);
  const next = lines.slice(at + 1).findIndex((l) => l.startsWith("## "));
  const end = next < 0 ? lines.length : at + 1 + next;
  return lines.slice(start, end).join("\n");
}

describe("round log standing OK (M63zp-AC1)", () => {
  it("M63zp-AC1: inserts Agreement then Note right after Fix milestone on the right entry only", () => {
    const { log, first, second } = twoEntryLog("insert.md");
    const otherBefore = entryText(readFileSync(log, "utf8"), first);

    setStandingOkFields(log, second, { agreement: "Standing OK, FR137", note: "Fixed the project step." });

    const text = readFileSync(log, "utf8");
    const secondEntry = entryText(text, second).split("\n");
    const at = secondEntry.indexOf("- Fix milestone: -");
    expect(at).toBeGreaterThan(0);
    expect(secondEntry[at + 1]).toBe(`- ${AGREEMENT}: Standing OK, FR137`);
    expect(secondEntry[at + 2]).toBe(`- ${NOTE}: Fixed the project step.`);
    expect(secondEntry[at + 3]).toBe("- Date: 2026-11-06T10:00:00.000Z");
    expect(entryText(text, first)).toBe(otherBefore);
  });

  it("M63zp-AC1: a second call replaces the lines rather than duplicating them", () => {
    const { log, second } = twoEntryLog("replace.md");
    setStandingOkFields(log, second, { agreement: "first", note: "first note" });
    setStandingOkFields(log, second, { agreement: "second", note: "second note" });

    const text = readFileSync(log, "utf8");
    const secondEntry = entryText(text, second);
    expect(secondEntry.split("\n").filter((l) => l.startsWith(`- ${AGREEMENT}: `))).toEqual([`- ${AGREEMENT}: second`]);
    expect(secondEntry.split("\n").filter((l) => l.startsWith(`- ${NOTE}: `))).toEqual([`- ${NOTE}: second note`]);
  });

  it("M63zp-AC1: a note with line breaks is flattened to one line", () => {
    const { log, second } = twoEntryLog("flatten.md");
    setStandingOkFields(log, second, { note: "Line one.\nLine two.\r\n  Line three." });

    const text = readFileSync(log, "utf8");
    expect(text).toContain(`- ${NOTE}: Line one. Line two. Line three.\n`);
    expect(text).not.toContain("Line one.\nLine two.");
  });

  it("M63zp-AC1: an unknown run id throws and leaves the file byte-identical", () => {
    const { log } = twoEntryLog("unknown.md");
    const before = readFileSync(log, "utf8");
    expect(() => setStandingOkFields(log, "no-such-run", { agreement: "A", note: "N" })).toThrow("no-such-run");
    expect(readFileSync(log, "utf8")).toBe(before);
  });

  it("M63zp-AC1: a missing log throws and creates no file at that path", () => {
    const log = join(base, "missing", "never-created.md");
    expect(() => setStandingOkFields(log, "any-run", { agreement: "A", note: "N" })).toThrow("no round log");
    expect(existsSync(log)).toBe(false);
  });

  it("M63zp-AC1: an Agreement value with line breaks is flattened to one line", () => {
    const { log, second } = twoEntryLog("flatten-agreement.md");
    setStandingOkFields(log, second, { agreement: "Standing OK,\n  FR137\r\nas amended" });

    const text = readFileSync(log, "utf8");
    expect(text).toContain(`- ${AGREEMENT}: Standing OK, FR137 as amended\n`);
    expect(text).not.toContain("Standing OK,\n");
  });

  it("M63zp-AC1: an entry without a Fix milestone line throws and changes nothing", () => {
    const log = join(base, "no-milestone.md");
    const runId = "2026-11-06T12-00-00-000Z-ghi789";
    appendRun(log, entry({ runId }));
    writeFileSync(log, readFileSync(log, "utf8").replace("- Fix milestone: -\n", ""));
    const before = readFileSync(log, "utf8");
    expect(() => setStandingOkFields(log, runId, { agreement: "A" })).toThrow("Fix milestone");
    expect(readFileSync(log, "utf8")).toBe(before);
  });

  it("M63zp-AC1: the CLI set --agreement --note exits 0 and the file has all three lines", () => {
    const { log, second } = twoEntryLog("cli.md");
    const run = spawnSync(
      process.execPath,
      ["scripts/e2e-round-log.ts", "set", "--log", log, "--run", second, "--milestone", "M63zp", "--agreement", "Standing OK, FR137", "--note", "Fixed it."],
      { cwd: join(import.meta.dir, ".."), encoding: "utf8" },
    );
    expect(run.status).toBe(0);

    const secondEntry = entryText(readFileSync(log, "utf8"), second);
    expect(secondEntry).toContain("- Fix milestone: M63zp");
    expect(secondEntry).toContain(`- ${AGREEMENT}: Standing OK, FR137`);
    expect(secondEntry).toContain(`- ${NOTE}: Fixed it.`);
  });
});
