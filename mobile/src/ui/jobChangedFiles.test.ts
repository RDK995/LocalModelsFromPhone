import { describe, it, expect } from "bun:test";
import type { JobState, JobFileView } from "@shared/api";
import { ServerError } from "@/api/client";
import {
  canShowFiles, toFileRows, toFileViewLines, fileRefusalMessage, loadJobFiles, loadJobFile,
  NOT_PLAIN_TEXT_MESSAGE, TOO_LONG_MESSAGE, FILES_FAILED_MESSAGE,
} from "./jobChangedFiles";

const ALL_STATES: JobState[] = [
  "clarifying", "waiting_for_you", "queued", "running", "stuck", "ready_for_sign_off",
  "approved", "stopped", "interrupted", "not_agreed", "thrown_away",
];

describe("Files changed logic (FR97)", () => {
  it("M51zzzl-AC1: the button shows only for ready_for_sign_off and approved", () => {
    expect(ALL_STATES.length).toBe(11);
    for (const state of ALL_STATES) {
      expect(canShowFiles({ state })).toBe(state === "ready_for_sign_off" || state === "approved");
    }
  });

  it("M51zzzl-AC1: each changed file becomes a row with path and lines added and removed", () => {
    const rows = toFileRows({
      files: [
        { path: "a.ts", added: 3, removed: 1, status: "modified", text: true },
        { path: "b.ts", added: 5, removed: 0, status: "added", text: true },
        { path: "c.bin", added: 0, removed: 0, status: "modified", text: false },
        { path: "d.ts", added: 0, removed: 9, status: "deleted", text: true },
      ],
    });
    expect(rows.map((r) => [r.path, r.line, r.statusWord, r.text])).toEqual([
      ["a.ts", "+3 −1", "", true],
      ["b.ts", "+5 −0", "new", true],
      ["c.bin", "+0 −0", "", false],
      ["d.ts", "+0 −9", "deleted", true],
    ]);
  });

  it("M51zzzl-AC2: added is green, removed red in place, unchanged plain", () => {
    const lines = toFileViewLines({
      status: "modified",
      lines: [
        { kind: "unchanged", text: "one" },
        { kind: "removed", text: "two" },
        { kind: "unchanged", text: "three" },
        { kind: "added", text: "four" },
      ],
    });
    expect(lines.map((l) => [l.text, l.colorRole])).toEqual([
      ["one", "text"], ["two", "danger"], ["three", "text"], ["four", "success"],
    ]);
  });

  it("M51zzzl-AC2: a deleted file is all red", () => {
    const view: Pick<JobFileView, "status" | "lines"> = {
      status: "deleted",
      lines: [{ kind: "unchanged", text: "x" }, { kind: "removed", text: "y" }],
    };
    expect(toFileViewLines(view).every((l) => l.colorRole === "danger")).toBe(true);
  });

  it("M51zzzl-AC2: refusals become the server's words, with a fallback per code", () => {
    expect(fileRefusalMessage(new ServerError("not_plain_text", "Server says no text."))).toBe("Server says no text.");
    expect(fileRefusalMessage(new ServerError("too_long", "Too many lines here."))).toBe("Too many lines here.");
    expect(fileRefusalMessage(new ServerError("not_plain_text"))).toBe(NOT_PLAIN_TEXT_MESSAGE);
    expect(fileRefusalMessage(new ServerError("too_long"))).toBe(TOO_LONG_MESSAGE);
    expect(fileRefusalMessage(new ServerError("wrong_state", "The job's branch is no longer there, so its files cannot be shown."))).toBe(
      "The job's branch is no longer there, so its files cannot be shown."
    );
    expect(fileRefusalMessage(new ServerError("not_changed"))).toBe(FILES_FAILED_MESSAGE);
    expect(fileRefusalMessage("weird").length).toBeGreaterThan(0);
  });

  it("M51zzzl-AC2: loaders return the data, or the words on failure", async () => {
    const files = { job_id: "j", files: [] } as never;
    expect(await loadJobFiles({ getJobFiles: async () => files }, "j")).toEqual({ ok: true, files });
    const bad = async () => { throw new ServerError("too_long", "Long."); };
    expect(await loadJobFile({ getJobFile: bad }, "j", "p")).toEqual({ ok: false, message: "Long." });
    expect(await loadJobFiles({ getJobFiles: bad }, "j")).toEqual({ ok: false, message: "Long." });
  });
});
