import { afterAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fingerprintDir, fingerprintListing, isRealServerBusy, realGet } from "./test-server-live-check";

const base = mkdtempSync(join(tmpdir(), "live-check-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

function makeDir(name: string, content: string): string {
  const dir = join(base, name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "a.json"), content);
  writeFileSync(join(dir, "b.json"), "same");
  return dir;
}

describe("fingerprintDir", () => {
  it("is equal for identical directories", () => {
    expect(fingerprintDir(makeDir("one", "hello"))).toEqual(fingerprintDir(makeDir("two", "hello")));
  });
  it("differs when one byte changes", () => {
    expect(fingerprintDir(makeDir("three", "hello"))).not.toEqual(fingerprintDir(makeDir("four", "hellp")));
  });
  it("lists a missing directory as empty", () => {
    expect(fingerprintDir(join(base, "nope"))).toEqual({});
  });
});

describe("fingerprintListing", () => {
  it("depends on the sorted top-level names only", () => {
    const dir = makeDir("listed", "x");
    const before = fingerprintListing(dir);
    writeFileSync(join(dir, "a.json"), "changed content");
    expect(fingerprintListing(dir)).toEqual(before);
    writeFileSync(join(dir, "c.json"), "new");
    expect(fingerprintListing(dir)).not.toEqual(before);
  });
});

describe("realGet", () => {
  it("refuses any method other than GET", async () => {
    for (const method of ["POST", "PUT", "DELETE", "PATCH", "get", "HEAD"]) {
      await expect(realGet("/v1/jobs", "tok", { method } as never)).rejects.toThrow(/GET/);
    }
  });
});

describe("isRealServerBusy", () => {
  it("is not busy when a running feature only waits for the owner", () => {
    const features = [{ id: "f1", state: "running" }, { id: "f2", state: "paused" }, { id: "f3", state: "waiting_for_you" }, { id: "f4", state: "waiting_for_plan_approval" }];
    const jobs = [{ id: "j1", state: "waiting_for_you" }, { id: "j2", state: "stuck" }, { id: "j3", state: "ready_for_sign_off" }];
    expect(isRealServerBusy(jobs, features)).toEqual([]);
  });
  it("is busy for a running, queued or clarifying job", () => {
    for (const state of ["running", "queued", "clarifying"]) expect(isRealServerBusy([{ id: "j", state }], [])).toEqual(["job j (" + state + ")"]);
  });
  it("is busy for an asking or planning feature", () => {
    for (const state of ["asking", "planning"]) expect(isRealServerBusy([], [{ id: "f", state }])).toEqual(["feature f (" + state + ")"]);
  });
  it("is busy when a feature is waiting for the Mac", () => {
    expect(isRealServerBusy([], [{ id: "f", state: "running", waiting_for_mac: true }])).toEqual(["feature f (running, waiting_for_mac)"]);
  });
});
