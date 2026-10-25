/**
 * M51zzzg-T3: structure of the progress pop-up wiring in the Job screen (FR93, FR94).
 * The screen is .tsx, not bun-importable, so this reads the source.
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const s = readFileSync(join(import.meta.dir, "..", "app/job/[id].tsx"), "utf8");

describe("M51zzzg-AC1: job/[id].tsx progress pop-up", () => {
  it("imports and uses the helpers", () => {
    for (const m of ["@/ui/jobProgress", "@/ui/jobLiveWindow", "@/ui/jobProgressPopup"]) {
      expect(s.includes(m)).toBe(true);
    }
    for (const f of [
      "progressButtonShown(",
      "openProgressPopup(",
      "progressPopupStillOpen(",
      "closeProgressPopup(",
      "jobCommentary(",
      "nextLiveWindow(",
      "liveWindowNote(",
      "createLiveWordsPoller(",
      "getJobLive(",
    ]) {
      expect(s.includes(f)).toBe(true);
    }
  });

  it("has the test ids and keeps job-state", () => {
    for (const id of [
      "job-state-button",
      "job-progress-popup",
      "job-progress-close",
      "job-progress-commentary",
      "job-progress-live",
      "job-state",
    ]) {
      expect(s.includes(`testID="${id}"`)).toBe(true);
    }
  });

  it("renders the button only under a progressButtonShown condition", () => {
    const at = s.indexOf("testID=\"job-state-button\"");
    expect(at).toBeGreaterThan(0);
    const before = s.slice(Math.max(0, at - 400), at);
    expect(before).toMatch(/progressButtonShown\(job\.state\)/);
  });

  it("stops the live poller in the effect cleanup", () => {
    const at = s.indexOf("createLiveWordsPoller(");
    expect(s.slice(at, at + 1200)).toMatch(/return \(\) => \{[\s\S]*\.stop\(\)/);
  });

  it("keeps the commentary read-only", () => {
    const a = s.indexOf("testID=\"job-progress-commentary\"");
    const b = s.indexOf("testID=\"job-progress-live\"");
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(a);
    expect(s.slice(a, b).includes("TextInput")).toBe(false);
  });
});
