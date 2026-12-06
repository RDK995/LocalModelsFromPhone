import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Project } from "@shared/api";
import { ServerError } from "@/api/client";
import * as filterMod from "./jobsProjectFilter";
import * as tabsMod from "./jobsTabs";
import { newJobTarget, noJobsForProjectMessage } from "./jobsProjectFilter";
import { newFeatureFormTarget, noFeaturesMessage, noSingleJobsMessage } from "./jobsTabs";
import { submitNewJob } from "./jobsScreen";
import { submitNewFeature } from "./featuresList";

const projects = [{ name: "alpha" }, { name: "beta" }] as unknown as Project[];
const readyOnlyAlpha = ["alpha"];
const src = (p: string) => readFileSync(join(import.meta.dir, "..", p), "utf8");
const PICK_JOB = "Pick a project to start a job";
const PICK_FEATURE = "Pick a project to start a feature";

describe("M63g-AC1: forms and empty states are always for the screen's project (FR111)", () => {
  it("M63g-AC1: empty states name the project; null when there are entries", () => {
    for (const fn of [noFeaturesMessage, noSingleJobsMessage, noJobsForProjectMessage]) {
      expect(fn("alpha", 0)).toContain("alpha");
      expect(fn("alpha", 2)).toBeNull();
      expect(fn(null, 0)).toBeNull();
    }
  });

  it("M63g-AC1: New job and New feature ask in the screen's project when it is ready", () => {
    expect(newJobTarget("alpha", projects, readyOnlyAlpha)).toEqual({ kind: "form", project: "alpha" });
    expect(newFeatureFormTarget("alpha", projects, readyOnlyAlpha)).toEqual({ kind: "form", project: "alpha" });
  });

  it("M63g-AC1: a listed but not-ready project is hidden with words naming it; unlisted shows nothing", () => {
    const j = newJobTarget("beta", projects, readyOnlyAlpha);
    const f = newFeatureFormTarget("beta", projects, readyOnlyAlpha);
    expect(j).toEqual({ kind: "none", message: "beta is not ready for jobs yet." });
    expect(f).toEqual({ kind: "none", message: "beta is not ready for features yet." });
    expect(newJobTarget("gamma", projects, readyOnlyAlpha)).toEqual({ kind: "none", message: null });
    expect(newFeatureFormTarget("gamma", projects, readyOnlyAlpha)).toEqual({ kind: "none", message: null });
  });

  it("M63g-AC1: no project (redirecting) gives no form and no message", () => {
    expect(newJobTarget(null, projects, readyOnlyAlpha)).toEqual({ kind: "none", message: null });
    expect(newFeatureFormTarget(null, projects, readyOnlyAlpha)).toEqual({ kind: "none", message: null });
  });

  it("M63g-AC1: the pick-a-project constants and sentences are gone", () => {
    expect("NEW_JOB_PICK_PROJECT_MESSAGE" in filterMod).toBe(false);
    expect("NEW_FEATURE_PICK_PROJECT_MESSAGE" in tabsMod).toBe(false);
    for (const f of ["app/jobs.tsx", "ui/jobsProjectFilter.ts", "ui/jobsTabs.ts"]) {
      const text = src(f);
      expect(text.includes(PICK_JOB)).toBe(false);
      expect(text.includes(PICK_FEATURE)).toBe(false);
      expect(text.includes("PICK_PROJECT_MESSAGE")).toBe(false);
    }
  });

  it("M63g-AC1: a project held by a feature still refuses with the server's words, unchanged", async () => {
    const words = "This project has a feature underway: Dark mode";
    const err = new ServerError("project_held", words);
    const f = await submitNewFeature({ createFeature: async () => { throw err; } }, "alpha", "x");
    const j = await submitNewJob({ createJob: async () => { throw err; } }, "alpha", "x");
    expect(f.ok).toBe(false);
    expect(j.ok).toBe(false);
    expect(f.ok === false && f.message).toBe(words);
    expect(j.ok === false && j.message).toBe(words);
  });
});
