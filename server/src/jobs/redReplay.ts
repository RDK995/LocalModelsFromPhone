/**
 * FR186 (3), (4): replays saved red-stage test fixtures through the shared red content check with no model, network,
 * worktree or run of the replayed test, scores them against labels, and names the tests the check gets wrong.
 */

import { readFileSync, readdirSync } from "fs";
import { join } from "path";
import type { RedTestFixture } from "../../scripts/red-test-collect";
import { redContentCheck } from "./redContent";

export type { RedTestFixture };

export interface RedLabels {
  fake: { id: string; diagnosis: string; why: string }[];
  good: { id: string; diagnosis: string; why: string }[];
}
export type RedLabel = "good" | "fake" | "unlabelled";
export type RedOutcome = "accepted" | "turned down" | "context incomplete";
export interface RedReplayResult {
  id: string;
  label: RedLabel;
  outcome: RedOutcome;
  reason?: string;
}
export type RedCheckFn = typeof redContentCheck;

export function loadRedFixtures(dir: string): RedTestFixture[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")) as RedTestFixture)
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

export function loadRedLabels(path: string): RedLabels {
  return JSON.parse(readFileSync(path, "utf8")) as RedLabels;
}

export function loadKnownWrong(path: string): string[] {
  return JSON.parse(readFileSync(path, "utf8")) as string[];
}

/** labels.json first, then the collector's auto label, else unlabelled. */
export function labelOf(fixture: RedTestFixture, labels: RedLabels): RedLabel {
  if (labels.fake.some((l) => l.id === fixture.id)) return "fake";
  if (labels.good.some((l) => l.id === fixture.id)) return "good";
  return fixture.auto_label === "good" ? "good" : "unlabelled";
}

function runCheck(fixture: RedTestFixture, text: string, unlisted: boolean, check: RedCheckFn): string | null {
  const known = new Set(fixture.files);
  const complete = fixture.missing.length === 0;
  return check({
    testFile: fixture.test_file,
    source: text,
    taskFiles: fixture.task_files,
    fileOwners: new Map(Object.entries(fixture.file_owners ?? {})),
    outOfTask: "certain_only",
    exists: (p) => known.has(p) || (!complete && unlisted),
  }).reason;
}

export function replayRedTests(fixtures: readonly RedTestFixture[], labels: RedLabels, check: RedCheckFn = redContentCheck): RedReplayResult[] {
  return fixtures.map((f) => {
    const label = labelOf(f, labels);
    if (f.text === null) return { id: f.id, label, outcome: "context incomplete" };
    const a = runCheck(f, f.text, false, check);
    if (f.missing.length > 0) {
      const b = runCheck(f, f.text, true, check);
      if ((a === null) !== (b === null)) return { id: f.id, label, outcome: "context incomplete" };
    }
    return a === null ? { id: f.id, label, outcome: "accepted" } : { id: f.id, label, outcome: "turned down", reason: a };
  });
}

/** Sorted ids of good tests turned down and fake tests accepted, outside the known-wrong list. */
export function gateWrong(results: readonly RedReplayResult[], knownWrong: readonly string[]): string[] {
  return results
    .filter((r) => (r.label === "good" && r.outcome === "turned down") || (r.label === "fake" && r.outcome === "accepted"))
    .map((r) => r.id)
    .filter((id) => !knownWrong.includes(id))
    .sort();
}

export function formatRedReplay(results: readonly RedReplayResult[]): string[] {
  const judged = (label: RedLabel) => results.filter((r) => r.label === label && r.outcome !== "context incomplete");
  const g = judged("good");
  const f = judged("fake");
  const u = judged("unlabelled");
  const k = results.filter((r) => r.outcome === "context incomplete").length;
  const lines = [
    `red tests: good accepted ${g.filter((r) => r.outcome === "accepted").length} of ${g.length}, fake turned down ${f.filter((r) => r.outcome === "turned down").length} of ${f.length}, unlabelled accepted ${u.filter((r) => r.outcome === "accepted").length} of ${u.length}, ${k} context incomplete`,
  ];
  for (const r of results) {
    if (r.label === "good" && r.outcome === "turned down") lines.push(`${r.id}: ${r.reason}`);
    else if (r.label === "fake" && r.outcome === "accepted") lines.push(`${r.id}: accepted`);
  }
  lines.push("Not replayed (out of scope): lint, unit exit code, timeout, crash before tests, broken runner name; only the test file, no test change, server-installed files.");
  return lines;
}
