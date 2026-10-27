import { describe, it, expect } from "bun:test";
import type { FeatureState, FeatureView, Project } from "@shared/api";
import { ServerError } from "@/api/client";
import { describeError } from "@/api/errorMessages";
import { newJobTarget } from "./jobsProjectFilter";
import { readyProjectChoices } from "./jobsScreen";
import { filterFeaturesByProject, newFeatureTarget, submitNewFeature, toFeatureRows } from "./featuresList";

function feat(over: Partial<FeatureView> = {}): FeatureView {
  return {
    id: "f1",
    project: "p",
    language: "typescript",
    description: "d",
    title: "t",
    state: "waiting_for_you",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    ...over,
  };
}

const proj = (name: string, ready: boolean) => ({ name, state: ready ? "ready" : "failed" }) as unknown as Project;

describe("M61-AC2: filterFeaturesByProject", () => {
  const projects = [proj("a", true), proj("b", true)];
  const all = [feat({ id: "1", project: "a" }), feat({ id: "2", project: "b" }), feat({ id: "3", project: "a" })];
  it("All shows every feature in order", () => {
    expect(filterFeaturesByProject(all, null, projects).map((f) => f.id)).toEqual(["1", "2", "3"]);
  });
  it("a ready project shows only its features", () => {
    expect(filterFeaturesByProject(all, "a", projects).map((f) => f.id)).toEqual(["1", "3"]);
  });
  it("a project not in the list shows none", () => {
    expect(filterFeaturesByProject(all, "zzz", projects)).toEqual([]);
  });
});

describe("M61-AC2: toFeatureRows", () => {
  it("keeps order, falls back to description, and shows job n of m when running", () => {
    const rows = toFeatureRows([
      feat({ id: "1", title: "", description: "Make X", project: "a" }),
      feat({ id: "2", title: "Title", state: "running", progress: "job 2 of 3" }),
    ]);
    expect(rows.map((r) => r.id)).toEqual(["1", "2"]);
    expect(rows[0].title).toBe("Make X");
    expect(rows[0].project).toBe("a");
    expect(rows[1].title).toBe("Title");
    expect(rows[1].stateLabel).toContain("job 2 of 3");
  });
  it("gives non-empty words for each of the nine states", () => {
    const states: FeatureState[] = [
      "asking", "waiting_for_you", "planning", "waiting_for_plan_approval", "running", "paused", "done", "stopped", "not_agreed",
    ];
    for (const state of states) {
      expect(toFeatureRows([feat({ state })])[0].stateLabel.length).toBeGreaterThan(0);
    }
  });
});

describe("M61-AC1: newFeatureTarget", () => {
  const projects = [proj("ready", true), proj("notready", false)];
  const ready = readyProjectChoices(projects as Project[]);
  it("is a form only for a ready project", () => {
    expect(newFeatureTarget(newJobTarget("ready", projects, ready))).toEqual({ kind: "form", project: "ready" });
  });
  it("is none on All and on a not-ready project", () => {
    expect(newFeatureTarget(newJobTarget(null, projects, ready))).toEqual({ kind: "none" });
    expect(newFeatureTarget(newJobTarget("notready", projects, ready))).toEqual({ kind: "none" });
  });
});

describe("M61-AC1: submitNewFeature", () => {
  it("sends exactly one createFeature(project, trimmed) and returns the feature", async () => {
    const calls: unknown[][] = [];
    const made = feat({ id: "new" });
    const client = { createFeature: async (...a: unknown[]) => (calls.push(a), made) };
    const r = await submitNewFeature(client, "p", "  add dark mode \n");
    expect(calls).toEqual([["p", "add dark mode"]]);
    expect(r).toEqual({ ok: true, feature: made });
  });
  it("refuses a null project and blank text without a call", async () => {
    let n = 0;
    const client = { createFeature: async () => (n++, feat()) };
    const a = await submitNewFeature(client, null, "x");
    const b = await submitNewFeature(client, "p", "   ");
    expect(a.ok).toBe(false);
    expect(b.ok).toBe(false);
    expect(a.ok === false && a.message.length).toBeGreaterThan(0);
    expect(b.ok === false && b.message.length).toBeGreaterThan(0);
    expect(n).toBe(0);
  });
  it("returns the error words when the client throws", async () => {
    const err = new ServerError("project_held", "This project has a feature underway: Dark mode");
    const client = { createFeature: async () => { throw err; } };
    const r = await submitNewFeature(client, "p", "x");
    expect(r).toEqual({ ok: false, message: describeError(err) });
  });
});
