/**
 * M51zzzh (FR95, FR86): on the Job screen's "Check these scenarios" step the
 * "What should change?" box sits above Approve and Reject, inside the screen's
 * keyboard-avoiding layout. The screen is a .tsx route, so it is read as text
 * (see keyboardHandling.test.ts for why it is not imported).
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { approve, reject } from "../ui/jobsScreen";

const screen = readFileSync(join(import.meta.dir, "..", "app", "job", "[id].tsx"), "utf-8");

/** The "Check these scenarios" section: from its heading to the closing of its block. */
function scenarioSlice(): string {
  const start = screen.indexOf("Check these scenarios");
  const end = screen.indexOf("\n        )}\n", start);
  return screen.slice(start, end);
}

/** The sign-off section: from its test id to the closing of its block. */
function signOffSlice(): string {
  const start = screen.indexOf("testID=\"job-signoff\"");
  const end = screen.indexOf("\n        )}\n", start);
  return screen.slice(start, end);
}

describe("Job screen change box position (FR95)", () => {
  it("M51zzzh-AC1: the change box comes before both Approve and Reject", () => {
    const s = scenarioSlice();
    const note = s.indexOf("testID=\"job-reject-note\"");
    const approveAt = s.indexOf("testID=\"job-approve\"");
    const rejectAt = s.indexOf("testID=\"job-reject\"");
    expect(note).toBeGreaterThan(-1);
    expect(approveAt).toBeGreaterThan(-1);
    expect(rejectAt).toBeGreaterThan(-1);
    expect(note).toBeLessThan(approveAt);
    expect(note).toBeLessThan(rejectAt);
    expect(approveAt).toBeLessThan(rejectAt);
    expect(s.includes("placeholder=\"What should change?\"")).toBe(true);
  });

  it("M51zzzh-AC1: the box and buttons sit inside the one keyboard-avoiding layout (FR86)", () => {
    expect(screen.split("<KeyboardAvoidingView").length - 1).toBe(1);
    expect(screen.split("</KeyboardAvoidingView>").length - 1).toBe(1);
    const open = screen.indexOf("<KeyboardAvoidingView");
    const close = screen.indexOf("</KeyboardAvoidingView>");
    for (const needle of [
      "Check these scenarios",
      "testID=\"job-reject-note\"",
      "testID=\"job-approve\"",
      "testID=\"job-reject\"",
    ]) {
      const at = screen.indexOf(needle);
      expect(at).toBeGreaterThan(open);
      expect(at).toBeLessThan(close);
    }
    expect(screen.includes("keyboardVerticalOffset={headerHeight}")).toBe(true);
    expect(screen.includes("useHeaderHeight(")).toBe(true);
    expect(screen.includes("keyboardShouldPersistTaps=\"handled\"")).toBe(true);
  });
});

describe("Job screen Approve and Reject behaviour is unchanged", () => {
  it("M51zzzh-AC2: Approve and Reject call the same helpers; Reject sends the box's text", () => {
    const s = scenarioSlice();
    expect(s.includes("apply(await approve(clientRef.current, job.id))")).toBe(true);
    expect(s.includes("await reject(clientRef.current, job.id, note)")).toBe(true);
    expect(s.includes("if (result.ok) setNote(\"\");")).toBe(true);
    expect(s.includes("value={note}")).toBe(true);
    expect(s.includes("onChangeText={setNote}")).toBe(true);
  });

  // Approach: literal list captured from the baseline file (commit 0112d0b) before editing;
  // git is not invoked from tests in this repo.
  it("M51zzzh-AC2: the sign-off step is unchanged", () => {
    const s = signOffSlice();
    const ids = [...s.matchAll(/testID=(\{`[^`]*`\}|"[^"]*")/g)].map((m) => m[1]);
    expect(ids).toEqual([
      "\"job-signoff\"",
      "\"signoff-files\"",
      "{`signoff-file-${f.path}`}",
      "\"signoff-approve\"",
    ]);
    const presses = [...s.matchAll(/onPress=\{([^\n]*)\}\n/g)].map((m) => m[1]);
    expect(presses).toEqual([
      "() => setExpanded((e) => ({ ...e, [f.path]: !e[f.path] }))",
      "handleApproveSignOff",
    ]);
  });

  it("M51zzzh-AC2: approve and reject helpers send the same requests", async () => {
    const calls: unknown[][] = [];
    const job = { id: "j1" } as never;
    const fake = {
      approveJob: async (id: string) => {
        calls.push(["approveJob", id]);
        return job;
      },
      rejectJob: async (id: string, note: string) => {
        calls.push(["rejectJob", id, note]);
        return job;
      },
    };
    await approve(fake, "j1");
    await reject(fake, "j1", "please add X");
    expect(calls).toEqual([
      ["approveJob", "j1"],
      ["rejectJob", "j1", "please add X"],
    ]);
  });
});
