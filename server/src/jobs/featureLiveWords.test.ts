import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { JobService } from "./jobs";
import type { OllamaChatClient } from "../generations/manager";

/** M63r / FR117: a feature-model call keeps its thinking and answer words in memory for the feature, as they arrive. */

const base = mkdtempSync(join(tmpdir(), "feature-live-words-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

let release: () => void = () => {};
let gate = new Promise<void>((resolve) => (release = resolve));
let reachedGate: () => void = () => {};
let atGate = new Promise<void>((resolve) => (reachedGate = resolve));
let failAfterGate = false;
const ollama = {
  chat: () =>
    (async function* () {
      yield { message: { role: "assistant", content: "", thinking: "Let me " }, done: false };
      yield { message: { role: "assistant", content: "{\"a\":", thinking: "think." }, done: false };
      reachedGate();
      await gate;
      if (failAfterGate) throw new Error("boom");
      yield { message: { role: "assistant", content: "1}" }, done: true };
    })(),
} as unknown as OllamaChatClient;

const service = new JobService(join(base, "jobs"), ollama, () => null, join(base, "wt"), () => {}, "start_at_once", { featureWaitPollMs: 5 });
const call = (featureId?: string) =>
  service.featureModelChat([{ role: "system", content: "s" }], {}, 1, "feature_question", undefined, undefined, featureId);

describe("feature live words (M63r, FR117)", () => {
  it("an unknown feature has the empty view", () => {
    expect(service.featureLiveWords("nope")).toEqual({ in_flight: false, step: null, thinking: "", words: "" });
  });

  it("part-way through the stream the thinking and answer so far are held; after the call the full words stay", async () => {
    const pending = call("f1");
    await atGate;
    expect(service.featureLiveWords("f1")).toEqual({ in_flight: true, step: "feature_question", thinking: "Let me think.", words: "{\"a\":" });
    release();
    expect(await pending).toBe("{\"a\":1}");
    expect(service.featureLiveWords("f1")).toEqual({ in_flight: false, step: "feature_question", thinking: "Let me think.", words: "{\"a\":1}" });
  });

  it("a call that errors ends not in flight and keeps the words", async () => {
    gate = new Promise<void>((resolve) => (release = resolve));
    atGate = new Promise<void>((resolve) => (reachedGate = resolve));
    failAfterGate = true;
    const pending = call("f1");
    await atGate;
    expect(service.featureLiveWords("f1")).toEqual({ in_flight: true, step: "feature_question", thinking: "Let me think.", words: "{\"a\":" });
    release();
    await expect(pending).rejects.toThrow("boom");
    expect(service.featureLiveWords("f1")).toEqual({ in_flight: false, step: "feature_question", thinking: "Let me think.", words: "{\"a\":" });
  });

  it("a call without a feature id leaves no entry", async () => {
    gate = Promise.resolve();
    failAfterGate = false;
    atGate = new Promise<void>((resolve) => (reachedGate = resolve));
    expect(await call()).toBe("{\"a\":1}");
    expect(service.featureLiveWords("undefined")).toEqual({ in_flight: false, step: null, thinking: "", words: "" });
    expect(service.featureLiveWords("")).toEqual({ in_flight: false, step: null, thinking: "", words: "" });
  });
});
