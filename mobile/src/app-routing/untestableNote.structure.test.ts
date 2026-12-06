/**
 * M63ze-AC4 (FR131): on the Job screen's "Check these scenarios" approval step the
 * untestable-checks note sits above the proposal's checks. The screen is a .tsx
 * route, so it is read as text (see jobsScreens.structure.test.ts).
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const screen = readFileSync(join(import.meta.dir, "..", "app", "job", "[id].tsx"), "utf8");

describe("M63ze-AC4: job/[id].tsx untestable-checks note (FR131)", () => {
  const approvalStart = screen.indexOf("Check these scenarios");
  const approveAt = screen.indexOf('testID="job-approve"', approvalStart);
  const approval = screen.slice(approvalStart, approveAt);

  it("M63ze-AC4: the approval block exists and ends at job-approve", () => {
    expect(approvalStart).toBeGreaterThan(-1);
    expect(approveAt).toBeGreaterThan(approvalStart);
  });

  it("M63ze-AC4: the job-untestable-note block exists in the approval block", () => {
    expect(approval.includes('testID="job-untestable-note"')).toBe(true);
  });

  it("M63ze-AC4: the note is computed from untestableNote(job) and rendered only when non-null", () => {
    expect(screen.includes("untestableNote(job)")).toBe(true);
    expect(approval).toMatch(/\{untestable(Note)? !== null && \(/);
  });

  it("M63ze-AC4: the note is rendered before the proposal's checks and before job-approve", () => {
    const noteAt = approval.indexOf('testID="job-untestable-note"');
    const checksAt = approval.indexOf("proposal.lines.map");
    expect(noteAt).toBeGreaterThan(-1);
    expect(checksAt).toBeGreaterThan(-1);
    expect(noteAt).toBeLessThan(checksAt);
    expect(noteAt).toBeLessThan(approval.length);
  });
});
