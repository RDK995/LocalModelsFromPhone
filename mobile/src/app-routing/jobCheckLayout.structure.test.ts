import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const job = readFileSync(join(import.meta.dir, "..", "app", "job", "[id].tsx"), "utf8");
const comp = readFileSync(join(import.meta.dir, "..", "ui", "CheckStepsText.tsx"), "utf8");
const approval = job.slice(job.indexOf("Check these scenarios"), job.indexOf('testID="job-approve"'));
const stepRow = comp.slice(comp.indexOf("export function StepRow"));
const badge = comp.slice(comp.indexOf("export function NewBadge"), comp.indexOf("export function StepRow"));

describe("M63zd-AC1: job check approval layout", () => {
  it("M63zd-AC1: rows form a surface box with corners from proposalLineBoxes first/last", () => {
    expect(approval).toContain("proposalLineBoxes(");
    expect(approval).toContain("backgroundColor: look.surface");
    expect(approval).toContain("borderTopLeftRadius");
    expect(approval).toContain("borderBottomLeftRadius");
    expect(approval).toContain(".first");
    expect(approval).toContain(".last");
  });
  it("M63zd-AC1: the scenario heading row is bold", () => {
    expect(approval).toContain('fontWeight: "700"');
    expect(approval).toContain("{line.text}");
  });
  it("M63zd-AC1: step rows use the fixed word column via checkStepRow", () => {
    expect(approval).toContain("<StepRow");
    expect(stepRow).toContain("checkStepRow(");
    expect(stepRow).toContain("width: STEP_WORD_COLUMN_WIDTH");
    expect(stepRow).toContain('flexDirection: "row"');
  });
  it("M63zd-AC1: new is a NewBadge when line.isNew and the trailing label suffix is gone", () => {
    expect(approval).toContain("line.isNew");
    expect(stepRow).toContain("<NewBadge");
    expect(approval).not.toContain("${line.label}");
  });
  it("M63zd-AC1: NewBadge renders new as a small rounded pill", () => {
    expect(badge).toContain("new");
    expect(badge).toContain("fontSize: 11");
    expect(badge).toContain("borderRadius");
    expect(badge).toContain("look.accent");
  });
});

const signOffStart = job.indexOf('testID="job-signoff"');
const signOff = job.slice(signOffStart, job.indexOf('testID="signoff-approve"', signOffStart));

describe("M63zd-AC2: job sign-off layout", () => {
  it("M63zd-AC2: two SectionLabels fed by signOffLabels", () => {
    expect(signOff).toContain("signOffLabels(");
    expect(signOff.split("<SectionLabel").length - 1).toBe(2);
    expect(signOff).toContain("signOffLabels(signOffModel).scenarios");
    expect(signOff).toContain("signOffLabels(signOffModel).checks");
  });
  it("M63zd-AC2: two surface boxes with a borderRadius", () => {
    expect(signOff.split("backgroundColor: look.surface").length - 1).toBe(2);
    expect(signOff).toContain("borderRadius: 10");
  });
  it("M63zd-AC2: each row is a row with a mark in the same colour as its line", () => {
    expect(signOff).toContain('flexDirection: "row"');
    expect(signOff).toContain("resultMark(s.passed)");
    expect(signOff).toContain("resultMark(c.exitStatus === 0)");
    expect(signOff.split("s.passed ? look.success : look.danger").length - 1).toBe(2);
    expect(signOff.split("c.exitStatus === 0 ? look.success : look.danger").length - 1).toBe(2);
  });
  it("M63zd-AC2: lines, heading and approve button are still there", () => {
    expect(signOff).toContain("{s.line}");
    expect(signOff).toContain("{c.line}");
    expect(signOff).toContain("Ready for sign-off");
    expect(job).toContain('testID="signoff-approve"');
  });
});
