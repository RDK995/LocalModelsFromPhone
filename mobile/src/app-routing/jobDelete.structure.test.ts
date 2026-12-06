/**
 * M51zzzj-T2: structure of the delete wiring in the Job screen (FR96).
 * The screen is .tsx, not bun-importable, so this reads the source.
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { JobState } from "@shared/api";
import { canDelete } from "../ui/jobDelete";

const s = readFileSync(join(import.meta.dir, "..", "app/job/[id].tsx"), "utf8");

const ALL_STATES: JobState[] = [
  "clarifying", "waiting_for_you", "queued", "stuck", "stopped", "thrown_away", "not_agreed",
  "running", "ready_for_sign_off", "approved", "interrupted",
];
const DELETABLE: JobState[] = [
  "clarifying", "waiting_for_you", "queued", "stuck", "stopped", "thrown_away", "not_agreed",
];

function count(text: string, needle: string): number {
  return text.split(needle).length - 1;
}

describe("M51zzzj-AC1: job/[id].tsx Delete replaces Cancel", () => {
  it("M51zzzj-AC1: offers Delete gated by canDelete(job) and no longer has Cancel", () => {
    expect(s).toMatch(/\{canDelete\(job\) && \(\s*<TouchableOpacity[\s\S]*?testID="job-delete"/);
    expect(s.includes("testID=\"job-cancel\"")).toBe(false);
    expect(s.includes("canCancel(")).toBe(false);
    expect(s.includes("cancel(clientRef")).toBe(false);
  });
  it("M51zzzj-AC1: Delete asks once through askWithAlert and never calls deleteJob directly", () => {
    expect(s).toMatch(/onPress=\{handleDelete\}/);
    expect(count(s, "confirmDeleteJob(")).toBe(1);
    expect(s).toMatch(/confirmDeleteJob\(\s*askWithAlert\(/);
    expect(s.replace(/confirmDeleteJob\(/g, "").includes("deleteJob(")).toBe(false);
  });
  it("M51zzzj-AC1: the gate shows Delete for exactly the seven deletable states", () => {
    for (const state of ALL_STATES) {
      expect(canDelete({ state })).toBe(DELETABLE.includes(state));
    }
    expect(ALL_STATES.filter((st) => canDelete({ state: st })).length).toBe(7);
  });
});

describe("M51zzzj-AC3: job/[id].tsx deleted job view", () => {
  it("M51zzzj-AC3: the poller loads through loadJob and a deleted outcome shows the message and closes the pop-up", () => {
    expect(s.includes("loadJob(")).toBe(true);
    expect(s).toMatch(/kind === "deleted"/);
    expect(s.includes("jobDeletedView(")).toBe(true);
    expect(s.includes("setProgressOpen(")).toBe(true);
    expect(s.includes("setDeletedMessage(")).toBe(true);
  });
  it("M51zzzj-AC3: renders job-deleted when deletedMessage is set, before the loading view", () => {
    const deleted = s.indexOf("testID=\"job-deleted\"");
    const loading = s.indexOf("testID=\"job-loading\"");
    expect(deleted).toBeGreaterThan(-1);
    expect(loading).toBeGreaterThan(-1);
    expect(deleted).toBeLessThan(loading);
    expect(s.includes("deletedMessage !== null")).toBe(true);
  });
});
