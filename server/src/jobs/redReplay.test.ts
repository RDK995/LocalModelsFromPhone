import { describe, it, expect } from "bun:test";
import { join } from "path";
import type { RedTestFixture } from "../../scripts/red-test-collect";
import { formatRedReplay, gateWrong, labelOf, loadKnownWrong, loadRedFixtures, loadRedLabels, replayRedTests, type RedLabels } from "./redReplay";
import type { RedContentResult } from "./redContent";

const DIR = join(import.meta.dir, "../../fixtures/red-tests");
const fixtures = loadRedFixtures(join(DIR, "tests"));
const labels = loadRedLabels(join(DIR, "labels.json"));
const knownWrong = loadKnownWrong(join(DIR, "known-wrong.json"));

const none: RedLabels = { fake: [], good: [] };
const make = (over: Partial<RedTestFixture>): RedTestFixture => ({
  id: "x1", run_id: "r", job_id: "j", task: 0, attempt: 1, at: "t", verdict: "accepted", reason: null,
  test_file: "a.test.ts", text: "test body", task_files: ["a.ts"], task_rule: "", language: "typescript", runner: "bun test",
  file_owners: {}, files: [], auto_label: "none", missing: [], ...over,
});
const acceptAll = (): RedContentResult => ({ reason: null, source: "", importsAdded: [] });
const rejectAll = (): RedContentResult => ({ reason: "nope", source: "", importsAdded: [] });

describe("FR186: red test replay", () => {
  it("replays every committed red test and gets none wrong outside known-wrong.json", () => {
    const results = replayRedTests(fixtures, labels);
    for (const line of formatRedReplay(results)) console.log(line);
    expect(results.length).toBe(fixtures.length);
    expect(gateWrong(results, knownWrong)).toEqual([]);
  });

  it("labels the c0sinu good fixture good", () => {
    const id = labels.good.find((g) => g.id.includes("c0sinu"))?.id;
    expect(id).toBeDefined();
    const f = fixtures.find((x) => x.id === id);
    expect(f).toBeDefined();
    expect(labelOf(f!, labels)).toBe("good");
  });

  it("labelOf prefers labels.json, then auto_label, else unlabelled", () => {
    expect(labelOf(make({ auto_label: "good" }), none)).toBe("good");
    expect(labelOf(make({ auto_label: "good" }), { fake: [{ id: "x1", diagnosis: "", why: "" }], good: [] })).toBe("fake");
    expect(labelOf(make({}), none)).toBe("unlabelled");
  });

  it("an accept-all check makes a fake fixture wrong", () => {
    const r = replayRedTests([make({})], { fake: [{ id: "x1", diagnosis: "", why: "" }], good: [] }, acceptAll);
    expect(gateWrong(r, [])).toEqual(["x1"]);
  });

  it("a reject-all check makes a good fixture wrong, with its first reason", () => {
    const r = replayRedTests([make({ auto_label: "good" })], none, rejectAll);
    expect(gateWrong(r, [])).toEqual(["x1"]);
    expect(r[0].reason).toBe("nope");
    expect(formatRedReplay(r).some((l) => l.includes("x1") && l.includes("nope"))).toBe(true);
  });

  it("an unlabelled fixture never counts, whatever the verdict", () => {
    expect(gateWrong(replayRedTests([make({})], none, acceptAll), [])).toEqual([]);
    expect(gateWrong(replayRedTests([make({})], none, rejectAll), [])).toEqual([]);
  });

  it("a known-wrong id is excused", () => {
    const r = replayRedTests([make({ auto_label: "good" })], none, rejectAll);
    expect(gateWrong(r, ["x1"])).toEqual([]);
  });

  it("text null is context incomplete and never wrong", () => {
    const r = replayRedTests([make({ auto_label: "good", text: null })], none, rejectAll);
    expect(r[0].outcome).toBe("context incomplete");
    expect(gateWrong(r, [])).toEqual([]);
  });

  it("an incomplete view is context incomplete when the verdict depends on unlisted paths, and judged when it does not", () => {
    const depends = (i: { exists: (p: string) => boolean }): RedContentResult => (i.exists("zzz") ? acceptAll() : rejectAll());
    const f = make({ auto_label: "good", missing: ["files committed by earlier tasks"] });
    expect(replayRedTests([f], none, depends)[0].outcome).toBe("context incomplete");
    const judged = replayRedTests([f], none, rejectAll);
    expect(judged[0].outcome).toBe("turned down");
    expect(gateWrong(judged, [])).toEqual(["x1"]);
    expect(replayRedTests([f], none, acceptAll)[0].outcome).toBe("accepted");
  });

  it("a complete view answers from the listed files only", () => {
    const seen: boolean[] = [];
    replayRedTests([make({ files: ["a.ts"] })], none, (i) => {
      seen.push(i.exists("a.ts"), i.exists("b.ts"));
      return acceptAll();
    });
    expect(seen).toEqual([true, false]);
  });

  it("formats the summary line and the out-of-scope line", () => {
    const fs = [
      make({ id: "g1", auto_label: "good" }),
      make({ id: "f1" }),
      make({ id: "u1" }),
      make({ id: "c1", text: null }),
    ];
    const r = replayRedTests(fs, { fake: [{ id: "f1", diagnosis: "", why: "" }], good: [] }, (i) => (i.testFile === "a.test.ts" ? rejectAll() : acceptAll()));
    const lines = formatRedReplay(r);
    expect(lines[0]).toBe("red tests: good accepted 0 of 1, fake turned down 1 of 1, unlabelled accepted 0 of 1, 1 context incomplete");
    expect(lines.some((l) => l.startsWith("g1: nope"))).toBe(true);
    expect(lines[lines.length - 1]).toContain("lint, unit exit code, timeout, crash before tests, broken runner name");
  });
});
