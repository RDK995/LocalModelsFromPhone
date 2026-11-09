import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { acceptPlanReply, diskFilesView, type PlanAcceptContext, type PlanFilesView } from "./planAccept";

const dirs: string[] = [];
const tempProject = (files: Record<string, string>): string => {
  const dir = mkdtempSync(join(tmpdir(), "plan-accept-"));
  dirs.push(dir);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(dir, path, ".."), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  return dir;
};
afterAll(() => {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

const okCommand = () => ({ ok: true as const });
const ctx = (files: PlanFilesView, over: Partial<PlanAcceptContext> = {}): PlanAcceptContext => ({
  mode: "plan",
  redGreen: false,
  runner: "bun test",
  approvedScenarioNames: ["Shout", "Whisper"],
  approvedScenarios: [],
  checkUnitCommand: okCommand,
  files,
  ...over,
});
const task = (over: object = {}) => ({
  goal: "do it",
  files: ["src/a.ts"],
  unit_test_command: "bun test src/a.test.ts",
  scenarios: ["Shout"],
  ...over,
});
const reply = (...tasks: object[]) => JSON.stringify({ tasks });
const listed = (paths: string[]): { view: PlanFilesView; set: Set<string> } => {
  const set = new Set(paths);
  return { set, view: { root: "/plan-replay/project", exists: (p) => set.has(p), readText: () => undefined } };
};

describe("acceptPlanReply, plan mode on a real directory", () => {
  it("accepts a covering plan and counts its tasks", () => {
    const dir = tempProject({ "src/a.test.ts": "", "src/b.test.ts": "" });
    const r = acceptPlanReply(reply(task(), task({ files: ["src/b.ts"], unit_test_command: "bun test src/b.test.ts", scenarios: ["Whisper"] })), ctx(diskFilesView(dir)));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.acceptedCount).toBe(2);
      expect(r.tasks).toHaveLength(2);
      expect(r.events).toEqual([]);
    }
  });

  it("rejects a plan that leaves a scenario out", () => {
    const dir = tempProject({ "src/a.test.ts": "" });
    const r = acceptPlanReply(reply(task()), ctx(diskFilesView(dir)));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reasons.join("\n")).toContain("Whisper");
  });
});

describe("acceptPlanReply, split mode", () => {
  const split = (files: PlanFilesView, over: Partial<PlanAcceptContext> = {}) =>
    ctx(files, { mode: "split", approvedScenarioNames: ["Shout", "Whisper"], parentTaskFiles: ["src/a.ts", "src/b.ts"], ...over });
  const two = [task(), task({ files: ["src/b.ts"], unit_test_command: "bun test src/a.test.ts", scenarios: ["Whisper"] })];

  it("accepts a split of 2 tasks inside the parent's files", () => {
    const dir = tempProject({ "src/a.test.ts": "" });
    const r = acceptPlanReply(reply(...two), split(diskFilesView(dir)));
    expect(r.ok).toBe(true);
  });

  it("rejects a split of fewer than 2 tasks", () => {
    const dir = tempProject({ "src/a.test.ts": "" });
    const r = acceptPlanReply(reply(task({ scenarios: ["Shout", "Whisper"] })), split(diskFilesView(dir)));
    expect(r).toEqual({ ok: false, reasons: ["The split has 1 task; it needs 2 or more."] });
  });

  it("rejects a file outside the failing task's files", () => {
    const dir = tempProject({ "src/a.test.ts": "" });
    const r = acceptPlanReply(reply(task(), task({ files: ["src/c.ts"], scenarios: ["Whisper"] })), split(diskFilesView(dir)));
    expect(r).toEqual({ ok: false, reasons: ['Task 2 names the file "src/c.ts", which is not one of the failing task\'s files.'] });
  });
});

describe("acceptPlanReply on a listed view", () => {
  it("gives the same verdict as the disk, with no disk access", () => {
    const paths = ["src/a.test.ts", "src/b.test.ts"];
    const dir = tempProject({ "src/a.test.ts": "", "src/b.test.ts": "" });
    const good = reply(task(), task({ files: ["src/b.ts"], unit_test_command: "bun test src/b.test.ts", scenarios: ["Whisper"] }));
    const bad = reply(task());
    const { view, set } = listed(paths);
    const onDisk = acceptPlanReply(good, ctx(diskFilesView(dir), { trackedFiles: new Set(paths) }));
    const inMemory = acceptPlanReply(good, ctx(view, { trackedFiles: set }));
    expect(inMemory).toEqual(onDisk);
    expect(inMemory.ok).toBe(true);
    const badDisk = acceptPlanReply(bad, ctx(diskFilesView(dir), { trackedFiles: new Set(paths) }));
    expect(acceptPlanReply(bad, ctx(view, { trackedFiles: set }))).toEqual(badDisk);
    expect(badDisk.ok).toBe(false);
  });

  it("reads tsconfig.json through the view", () => {
    const set = new Set(["tsconfig.json"]);
    const view: PlanFilesView = { root: "/plan-replay/project", exists: (p) => set.has(p), readText: (p) => (p === "tsconfig.json" ? "{}" : undefined) };
    const r = acceptPlanReply(
      reply(task({ files: ["src/a.tsx"], unit_test_command: "bun test src/a.test.tsx", scenarios: ["Shout", "Whisper"] })),
      ctx(view, { trackedFiles: new Set(["src/a.test.tsx"]) }),
    );
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.tasks[0].files).toEqual(["src/a.tsx", "tsconfig.json"]);
      expect(r.events.map((e) => e.kind)).toEqual(["plan_tsconfig_added"]);
    }
  });
});

describe("acceptPlanReply events order", () => {
  it("lists the test-file fill, then the gate move, then the placeholder rename, then tsconfig", () => {
    const { view, set } = listed(["tsconfig.json"]);
    const withConfig: PlanFilesView = { ...view, readText: (p) => (p === "tsconfig.json" ? "{}" : undefined) };
    const r = acceptPlanReply(
      reply(
        { goal: "ui", files: ["src/ui.tsx"], unit_test_command: "bun test", scenarios: ["Shout", "Whisper"] },
        { goal: "more", files: ["src/more.ts"], unit_test_command: "bun test kit-placeholder.test.ts", test_file: "kit-placeholder.test.ts", scenarios: ["Whisper"] },
      ),
      ctx(withConfig, { redGreen: true, trackedFiles: set, approvedScenarioNames: ["Shout", "Whisper"] }),
    );
    expect(r.ok).toBe(true);
    if (r.ok) {
      const kinds = r.events.map((e) => e.kind);
      expect(kinds[0]).toBe("plan_test_file_added");
      expect(kinds[kinds.length - 1]).toBe("plan_tsconfig_added");
      expect(kinds).toContain("plan_normalised");
      expect(kinds).toContain("plan_test_file_set");
      expect(kinds.indexOf("plan_normalised")).toBeLessThan(kinds.indexOf("plan_test_file_set"));
      expect(kinds.indexOf("plan_test_file_set")).toBeLessThan(kinds.indexOf("plan_tsconfig_added"));
    }
  });
});
