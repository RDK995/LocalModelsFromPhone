import { describe, it, expect } from "bun:test";
import type { JobState } from "@shared/api";
import { closeProgressPopup, openProgressPopup, progressPopupStillOpen } from "./jobProgressPopup";

const STATES: JobState[] = [
  "clarifying",
  "waiting_for_you",
  "queued",
  "running",
  "stuck",
  "ready_for_sign_off",
  "approved",
  "stopped",
  "interrupted",
  "not_agreed",
  "thrown_away",
];
const BUSY: JobState[] = ["clarifying", "running"];

describe("M51zzzg-AC1: progress pop-up open/close", () => {
  it("opens only for clarifying and running", () => {
    for (const s of STATES) expect(openProgressPopup(s)).toBe(BUSY.includes(s));
  });

  it("stays open only while open and still clarifying or running", () => {
    for (const s of STATES) {
      expect(progressPopupStillOpen(true, s)).toBe(BUSY.includes(s));
      expect(progressPopupStillOpen(false, s)).toBe(false);
    }
  });

  it("close ends closed", () => {
    expect(closeProgressPopup()).toBe(false);
    const opened = openProgressPopup("running");
    expect(opened).toBe(true);
    expect(closeProgressPopup()).toBe(false);
  });

  it("closes when the job moves to another state", () => {
    const opened = openProgressPopup("clarifying");
    expect(opened).toBe(true);
    expect(progressPopupStillOpen(opened, "waiting_for_you")).toBe(false);
  });
});
