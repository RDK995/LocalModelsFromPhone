/**
 * M49-T3: structure of the Ken Code job screens and the files that wire them in
 * (screens are .tsx, not bun-importable).
 */

import { describe, it, expect } from "bun:test";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const srcRoot = join(import.meta.dir, "..");
const src = (f: string) => readFileSync(join(srcRoot, f), "utf8");

function allFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? allFiles(p) : [p];
  });
}

describe("jobs.tsx", () => {
  const s = src("app/jobs.tsx");
  it("polls the list, shows rows, gates Run queue, creates jobs and opens a job", () => {
    expect(s.includes("createJobPoller")).toBe(true);
    expect(s.includes("listJobs")).toBe(true);
    expect(s.includes("toJobRows")).toBe(true);
    expect(s.includes("showRunQueue(")).toBe(true);
    expect(s.includes('testID="run-queue"')).toBe(true);
    expect(s.includes("readyProjectChoices")).toBe(true);
    expect(s.includes("submitNewJob")).toBe(true);
    expect(s.includes("/job/")).toBe(true);
    expect(s.includes("job-row-")).toBe(true);
    expect(s.includes("useLook()")).toBe(true);
    expect(s.includes("useFocusEffect")).toBe(true);
  });
});

describe("job/[id].tsx", () => {
  const s = src("app/job/[id].tsx");
  it("polls the job inside a focus effect and stops on cleanup", () => {
    expect(s.includes("useFocusEffect")).toBe(true);
    expect(s.includes("createJobPoller")).toBe(true);
    expect(s.includes("getJob")).toBe(true);
    expect(s).toMatch(/poller\.stop\(\)/);
    expect(s).toMatch(/return \(\) =>/);
  });
  it("uses every job action", () => {
    for (const name of [
      "toJobView",
      "pendingQuestions",
      "answerFromTap",
      "answerFromText",
      "submitAnswers",
      "pendingProposal",
      "approve",
      "reject",
      "canCancel",
      "cancel",
    ]) {
      expect(s.includes(name)).toBe(true);
    }
    expect(s.includes("useLook()")).toBe(true);
  });
});

describe("job/[id].tsx M50 actions", () => {
  const s = src("app/job/[id].tsx");
  it("uses the package, stop, resume, send back, throw away and sign-off logic", () => {
    for (const name of [
      "pendingPackage",
      "allowPackage",
      "refusePackage",
      "jobActions",
      "stuckView",
      "stop",
      "resume",
      "sendBack",
      "confirmThrowAway",
      "loadSignOff",
      "toSignOffView",
      "approveSignOff",
    ]) {
      expect(s).toMatch(new RegExp(`\\b${name}\\(`));
    }
  });
  it("reaches confirmThrowAway only behind a confirmation showing throwAwayPrompt", () => {
    expect(s.match(/confirmThrowAway\(/g)?.length).toBe(1);
    expect(s.includes("throwAwayJob")).toBe(false);
    const call = s.indexOf("confirmThrowAway(");
    const alertAt = s.lastIndexOf("Alert.alert(", call);
    expect(alertAt).toBeGreaterThan(-1);
    expect(s.slice(alertAt, call).includes("throwAwayPrompt(")).toBe(true);
  });
  it("M51n-AC3: renders each scenario's label text on the approval and sign-off sections", () => {
    const approval = s.slice(s.indexOf("Check these scenarios"), s.indexOf("testID=\"job-approve\""));
    expect(approval.includes("proposal.lines.map")).toBe(true);
    expect(approval.includes("{line.text}")).toBe(true);
    const signOff = s.slice(s.indexOf("Ready for sign-off"), s.indexOf("signOffModel.checks"));
    expect(signOff.includes("{s.line}")).toBe(true);
  });
  it("M51p-AC2: renders the reviewer's objection above the approve control", () => {
    const approval = s.slice(s.indexOf("Check these scenarios"), s.indexOf("testID=\"job-approve\""));
    expect(s.includes("reviewObjection(job)")).toBe(true);
    expect(approval.includes("objection.heading")).toBe(true);
    expect(approval.includes("objection.lines.map")).toBe(true);
  });
  it("asks again with confirm when the server says a reply is being written", () => {
    expect(s.includes("needsConfirm")).toBe(true);
  });
  it("renders the diff read-only: no TextInput inside the diff rendering", () => {
    const start = s.indexOf("diffLines");
    expect(start).toBeGreaterThan(-1);
    const block = s.slice(s.indexOf('testID="signoff-files"'), s.indexOf('testID="signoff-approve"'));
    expect(block.includes("diffLines")).toBe(true);
    expect(block.includes("<TextInput")).toBe(false);
    expect(block.includes("editable")).toBe(false);
  });
  it("shows the branch name after approve", () => {
    expect(s).toMatch(/Branch: \$\{/);
    expect(s.includes('testID="job-branch"')).toBe(true);
  });
});

describe("nothing stored, no push", () => {
  it("neither screen imports from the store", () => {
    for (const f of ["app/jobs.tsx", "app/job/[id].tsx"]) {
      expect(src(f)).not.toMatch(/from\s+["'][^"']*store/);
    }
  });
  it("nothing mentions push notification registration", () => {
    const a = "expo-" + "notifications";
    const b = "getExpoPush" + "TokenAsync";
    const files = [...allFiles(srcRoot), join(srcRoot, "..", "package.json")];
    for (const f of files) {
      if (f === import.meta.path) continue;
      const text = readFileSync(f, "utf8");
      expect(text.includes(a)).toBe(false);
      expect(text.includes(b)).toBe(false);
    }
  });
});

describe("wiring", () => {
  it("conversations.tsx pushes /jobs behind showProjectsEntry(mode)", () => {
    const s = src("app/conversations.tsx");
    expect(s.includes('router.push("/jobs")')).toBe(true);
    expect(s.includes('testID="jobs-entry"')).toBe(true);
    expect(s.includes("showProjectsEntry(mode)")).toBe(true);
  });
  it("_layout.tsx registers both routes", () => {
    const s = src("app/_layout.tsx");
    expect(s.includes('name="jobs"')).toBe(true);
    expect(s.includes('name="job/[id]"')).toBe(true);
  });
});
