import { describe, it, expect } from "bun:test";
import { readFileSync } from "fs";
import { join } from "path";
import { LiveWords } from "./liveWords";

/** M51zzzf / FR94: the words of a job's model call, held in memory only. */
describe("LiveWords", () => {
  it("an id with no call has the default view", () => {
    expect(new LiveWords().get("a")).toEqual({ in_flight: false, step: null, words: "" });
  });

  it("start, update and finish: in flight with the words so far, then kept after the call", () => {
    const live = new LiveWords();
    live.start("a", "questions");
    expect(live.get("a")).toEqual({ in_flight: true, step: "questions", words: "" });
    live.update("a", "{\"qu");
    expect(live.get("a")).toEqual({ in_flight: true, step: "questions", words: "{\"qu" });
    live.update("a", "{\"questions\":[]}");
    live.finish("a");
    expect(live.get("a")).toEqual({ in_flight: false, step: "questions", words: "{\"questions\":[]}" });
  });

  it("a second start resets the words", () => {
    const live = new LiveWords();
    live.start("a", "plan");
    live.update("a", "old words");
    live.finish("a");
    live.start("a", "worker");
    expect(live.get("a")).toEqual({ in_flight: true, step: "worker", words: "" });
  });

  it("two job ids are independent", () => {
    const live = new LiveWords();
    live.start("a", "plan");
    live.update("a", "aaa");
    live.start("b", "worker");
    live.update("b", "bbb");
    live.finish("b");
    expect(live.get("a")).toEqual({ in_flight: true, step: "plan", words: "aaa" });
    expect(live.get("b")).toEqual({ in_flight: false, step: "worker", words: "bbb" });
  });

  it("update and finish for an id that never started do nothing harmful", () => {
    const live = new LiveWords();
    live.update("x", "w");
    live.finish("x");
    expect(live.get("x").in_flight).toBe(false);
  });

  it("the source writes nothing: no fs, path or write call", () => {
    const text = readFileSync(join(import.meta.dir, "liveWords.ts"), "utf8");
    expect(text).not.toMatch(/from\s+["'](node:)?(fs|path)/);
    expect(text).not.toMatch(/require\(/);
    expect(text).not.toContain("writeFile");
  });
});
