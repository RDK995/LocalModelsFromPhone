import { describe, it, expect } from "bun:test";
import { readFileSync } from "fs";
import { join } from "path";
import { keepValidChecks, validateFeatureChecks } from "./featurePlan";

const NOT_CONTAIN = "the file {string} does not contain {string}";
const NOT_EXIST = "the file {string} does not exist";
const LIB = ["the visitor {string} arrives", NOT_CONTAIN, NOT_EXIST];

const job = (title: string, request: string, builds_on: number[]) => ({ title, request, builds_on });
const absent = (name: string, job: number, phrase: string, args: string[]) => ({
  name,
  job,
  label: "new",
  given: [{ phrase: "the visitor {string} arrives", args: ["Ann"] }],
  when: [{ new_step: `the visitor asks for ${name}` }],
  then: [{ phrase, args }],
});
const plain = (name: string, job: number) => ({
  name,
  job,
  label: "new",
  given: [{ phrase: "the visitor {string} arrives", args: ["Ann"] }],
  when: [{ new_step: `the visitor asks for ${name}` }],
  then: [{ new_step: `the greeting is ${name}` }],
});
const answer = (list: unknown[]) => ({ feature: "Click option", scenarios: list });
const detailOf = (r: { ok: boolean; detail?: string }) => (r.ok ? "" : (r.detail ?? ""));

const TWO = [job("Page", "Build the page", []), job("Click", "In src/App.tsx, add a click handler to the button", [1])];
const noClick = absent("no click", 1, NOT_CONTAIN, ["src/App.tsx", "onClick"]);

describe("later-job clash on an absent check (M63zzzzzzq, FR254)", () => {
  it("AC1: a does-not-contain check cannot forbid what a later building job adds", () => {
    const r = validateFeatureChecks(answer([noClick, plain("two", 2)]), TWO, LIB);
    expect(r.ok).toBe(false);
    const d = detailOf(r);
    expect(d).toContain("job 1");
    expect(d).toContain("job 2");
    expect(d).toContain("src/App.tsx");
    expect(d).toContain('does not contain "onClick"');
  });

  it("AC1: the same for a does-not-exist check", () => {
    const jobs = [job("Page", "Build the page", []), job("Tidy", "Replace src/old.ts with a new module", [1])];
    const r = validateFeatureChecks(answer([absent("gone", 1, NOT_EXIST, ["src/old.ts"]), plain("two", 2)]), jobs, LIB);
    expect(r.ok).toBe(false);
    expect(detailOf(r)).toContain("src/old.ts does not exist");
    expect(detailOf(r)).toContain("job 2");
  });

  it("AC1: a chain of builds_on is followed", () => {
    const jobs = [job("Page", "Build the page", []), job("Middle", "Add a heading", [1]), job("Click", "In src/App.tsx, add a click handler", [2])];
    const r = validateFeatureChecks(answer([noClick, plain("two", 2), plain("three", 3)]), jobs, LIB);
    expect(r.ok).toBe(false);
    expect(detailOf(r)).toContain("job 1");
    expect(detailOf(r)).toContain("job 3");
  });

  it("AC1: accepted without the later job, when the later job does not build on it, or does not name the path", () => {
    expect(validateFeatureChecks(answer([noClick]), [TWO[0]], LIB).ok).toBe(true);
    const apart = [TWO[0], job("Click", "In src/App.tsx, add a click handler", [])];
    expect(validateFeatureChecks(answer([noClick, plain("two", 2)]), apart, LIB).ok).toBe(true);
    const other = [TWO[0], job("Style", "Add src/styles.css", [1])];
    expect(validateFeatureChecks(answer([noClick, plain("two", 2)]), other, LIB).ok).toBe(true);
  });

  it("AC1: keepValidChecks reports only the clashing job missing", () => {
    const jobs = [...TWO, job("Style", "Add src/styles.css", [1])];
    const r = keepValidChecks(answer([noClick, plain("two", 2), plain("three", 3)]), jobs, LIB);
    expect(r.missing).toEqual([1]);
    expect(r.kept.map((k) => k.job)).toEqual([2, 3]);
  });

  it("AC1: replan and fixup modes apply the rule", () => {
    const replan = validateFeatureChecks(answer([absent("no click", 2, NOT_CONTAIN, ["src/App.tsx", "onClick"]), plain("three", 3)]), [
      ...TWO, job("Again", "Edit src/App.tsx once more", [2]),
    ], LIB, undefined, { firstJob: 2, keptNames: [] });
    expect(replan.ok).toBe(false);
    expect(detailOf(replan)).toContain("job 3");
    const fixup = validateFeatureChecks(answer([noClick]), TWO, LIB, undefined, undefined, { onlyJobs: [1], keptNames: [] });
    expect(fixup.ok).toBe(false);
    expect(detailOf(fixup)).toContain("job 2");
  });

  it("AC1: this run's p4x11z answer is refused naming job 2, job 3 and src/App.tsx", () => {
    const fx = JSON.parse(readFileSync(join(import.meta.dir, "../../fixtures/feature-checks/p4x11z-checks.json"), "utf-8"));
    const scenarios = fx.checks.map((c: { scenario: object; job: number }) => ({ ...c.scenario, job: c.job }));
    const phrases = new Set<string>();
    for (const s of scenarios) for (const st of [...s.given, ...s.when, ...s.then]) phrases.add(st.phrase);
    const lib = [...phrases];
    const r = validateFeatureChecks({ feature: "Front end screen", scenarios }, fx.jobs, lib);
    expect(r.ok).toBe(false);
    const d = detailOf(r);
    expect(d).toContain("job 2");
    expect(d).toContain("job 3");
    expect(d).toContain("src/App.tsx");
    // Without the absent steps the same answer is accepted, so the refusal comes from this rule.
    const swapped = scenarios.map((s: { then: { phrase: string; args: string[] }[] }) => ({
      ...s,
      then: s.then.map((st) => (st.phrase === NOT_CONTAIN || st.phrase === NOT_EXIST ? { phrase: "the file {string} exists", args: [st.args[0]] } : st)),
    }));
    lib.push("the file {string} exists");
    expect(validateFeatureChecks({ feature: "Front end screen", scenarios: swapped }, fx.jobs, lib).ok).toBe(true);
  });
});
