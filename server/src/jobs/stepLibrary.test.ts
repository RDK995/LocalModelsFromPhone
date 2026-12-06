import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { addToStepLibrary, readServerStepLibrary } from "./stepLibrary";

const dir = mkdtempSync(join(tmpdir(), "step-library-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const entry = (phrase: string, job: string) => ({ phrase, job, at: "t", frozen: true as const, files: [{ path: "features/steps/a.steps.ts", sha256: "x" }] });

describe("server step library", () => {
  it("is empty when nothing was stored", () => {
    expect(readServerStepLibrary(dir, "demo")).toEqual([]);
  });
  it("stores entries and never overwrites a frozen phrase", () => {
    addToStepLibrary(dir, "demo", [entry("a phrase", "j1")]);
    addToStepLibrary(dir, "demo", [entry("a phrase", "j2"), entry("another", "j2")]);
    const lib = readServerStepLibrary(dir, "demo");
    expect(lib.map((e) => [e.phrase, e.job, e.frozen])).toEqual([["a phrase", "j1", true], ["another", "j2", true]]);
    expect(readServerStepLibrary(dir, "other")).toEqual([]);
  });
});
