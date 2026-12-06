/**
 * M51zzzl-T2: structure of the Files changed wiring (FR97, AC95 phone half).
 * The screens are .tsx, not bun-importable, so this reads the source.
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { JobState } from "@shared/api";
import { ServerError } from "../api/client";
import {
  NOT_PLAIN_TEXT_MESSAGE,
  TOO_LONG_MESSAGE,
  canShowFiles,
  fileRefusalMessage,
  toFileViewLines,
} from "../ui/jobChangedFiles";

const app = join(import.meta.dir, "..", "app");
const job = readFileSync(join(app, "job/[id].tsx"), "utf8");
const layout = readFileSync(join(app, "_layout.tsx"), "utf8");
const files = readFileSync(join(app, "job-files/[id].tsx"), "utf8");

const ALL_STATES: JobState[] = [
  "clarifying", "waiting_for_you", "queued", "stuck", "stopped", "thrown_away", "not_agreed",
  "running", "ready_for_sign_off", "approved", "interrupted",
];

describe("M51zzzl-AC1: Files changed button and list", () => {
  it("M51zzzl-AC1: the Job screen shows job-files-changed under canShowFiles(job), outside the sign-off block", () => {
    expect(job).toMatch(/\{canShowFiles\(job\) && \(\s*<TouchableOpacity[\s\S]*?testID="job-files-changed"/);
    const button = job.indexOf('testID="job-files-changed"');
    const signoffStart = job.indexOf('testID="job-signoff"');
    const stop = job.indexOf('testID="job-stop"');
    expect(button).toBeGreaterThan(signoffStart);
    expect(button).toBeLessThan(stop);
    // the sign-off section closes before the button: its gate is not open around it
    const between = job.slice(job.indexOf('testID="signoff-files"'), button);
    expect(between).toMatch(/\)\}\s*\{canShowFiles\(job\)/);
  });
  it("M51zzzl-AC1: pressing it opens the job-files route for this job", () => {
    expect(job).toMatch(/router\.push\(`\/job-files\/\$\{job\.id\}`\)/);
    expect(layout).not.toMatch(/name="job-files\/\[id\]"/);
    expect(files).toMatch(/<Stack\.Screen[\s\S]*?title: "Files changed"/);
  });
  it("M51zzzl-AC1: the button shows for exactly ready_for_sign_off and approved", () => {
    const shown = ALL_STATES.filter((state) => canShowFiles({ state }));
    expect(shown).toEqual(["ready_for_sign_off", "approved"]);
  });
  it("M51zzzl-AC1: the files screen lists each file from toFileRows with its +added −removed line", () => {
    expect(files).toMatch(/loadJobFiles\(/);
    expect(files).toMatch(/toFileRows\(/);
    expect(files).toMatch(/testID=\{`job-file-row-\$\{row\.path\}`\}/);
    expect(files).toMatch(/row\.line/);
    expect(files).toMatch(/testID="job-files-error"/);
  });
});

describe("M51zzzl-AC2: whole file view", () => {
  it("M51zzzl-AC2: lines come from toFileViewLines, coloured by role, in the order given", () => {
    expect(files).toMatch(/loadJobFile\(/);
    expect(files).toMatch(/toFileViewLines\(/);
    expect(files).toMatch(/"success" \? look\.success/);
    expect(files).toMatch(/"danger" \? look\.danger/);
    expect(files).toMatch(/look\.text/);
    expect(files).toMatch(/lines\.map\(\(l, i\)/);
    expect(files.includes(".sort(")).toBe(false);
    expect(files.includes(".filter(")).toBe(false);
  });
  it("M51zzzl-AC2: one colour helper maps success to look.success, danger to look.danger, everything else to look.text, and the line Text uses it", () => {
    expect(files).toMatch(
      /role === "success" \? look\.success : role === "danger" \? look\.danger : look\.text;/,
    );
    expect(files).toMatch(/color: colorFor\(l\.colorRole\)/);
  });
  it("M51zzzl-AC2: a refusal is shown in words", () => {
    expect(files).toMatch(/testID="job-file-refusal"/);
    expect(files).toMatch(/\{refusal\}/);
  });
  it("M51zzzl-AC2: added green, removed red in place, unchanged plain, deleted file all red", () => {
    const out = toFileViewLines({
      status: "modified",
      lines: [
        { kind: "unchanged", text: "a" },
        { kind: "removed", text: "b" },
        { kind: "added", text: "c" },
      ],
    });
    expect(out.map((l) => l.colorRole)).toEqual(["text", "danger", "success"]);
    expect(out.map((l) => l.text)).toEqual(["a", "b", "c"]);
    const gone = toFileViewLines({
      status: "deleted",
      lines: [{ kind: "unchanged", text: "x" }, { kind: "unchanged", text: "y" }],
    });
    expect(gone.every((l) => l.colorRole === "danger")).toBe(true);
  });
  it("M51zzzl-AC2: non-text and over-5 000-line files get their refusal words", () => {
    expect(fileRefusalMessage(new ServerError("not_plain_text", NOT_PLAIN_TEXT_MESSAGE))).toBe(NOT_PLAIN_TEXT_MESSAGE);
    expect(fileRefusalMessage(new ServerError("too_long", TOO_LONG_MESSAGE))).toBe(TOO_LONG_MESSAGE);
  });
});
