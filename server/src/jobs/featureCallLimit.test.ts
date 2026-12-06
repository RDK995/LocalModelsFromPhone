import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { JobService, FEATURE_NUM_PREDICT, FEATURE_CALL_WALL_MS } from "./jobs";
import { FeatureCallLimitError } from "./featureCallLimit";
import type { OllamaChatClient } from "../generations/manager";

/** FR248 / M63zzzzzzk-AC1: every feature-model call has a length cap and a time limit that starts once it holds the slot. */

const base = mkdtempSync(join(tmpdir(), "feature-call-limit-unit-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

type Mode = "normal" | "hang" | "length" | "slow";
let mode: Mode = "normal";
const bodies: Array<{ options?: Record<string, unknown> }> = [];
const ollama = {
  chat: (request: { options?: Record<string, unknown> }) =>
    (async function* () {
      bodies.push(request);
      if (mode === "hang") await new Promise(() => {});
      if (mode === "slow") await Bun.sleep(100);
      if (mode === "length") {
        yield { message: { role: "assistant", content: "{\"par" }, done: true, done_reason: "length" };
        return;
      }
      yield { message: { role: "assistant", content: "ok" }, done: true, done_reason: "stop" };
    })(),
} as unknown as OllamaChatClient;

const service = new JobService(join(base, "jobs"), ollama, () => null, join(base, "wt"), () => {}, "start_at_once", { featureWaitPollMs: 5, featureCallWallMs: 50 });
const lines: Array<Record<string, unknown>> = [];
const call = (m: Mode) => {
  mode = m;
  return service.featureModelChat([{ role: "system", content: "x" }], {}, 1, "feature_question", undefined, (l) => lines.push(l));
};

describe("feature-call limits (FR248)", () => {
  it("(a) the request carries the length cap and the context size as today", async () => {
    bodies.length = 0;
    await call("normal");
    expect(FEATURE_NUM_PREDICT).toBe(16384);
    expect(FEATURE_CALL_WALL_MS).toBe(30 * 60 * 1000);
    expect(bodies[0]!.options!.num_predict).toBe(FEATURE_NUM_PREDICT);
    expect(typeof bodies[0]!.options!.num_ctx).toBe("number");
  });

  it("(b) a reply that never finishes is cut off at the time limit and logged as timeout", async () => {
    lines.length = 0;
    const started = Date.now();
    const error = await call("hang").catch((e) => e);
    expect(error).toBeInstanceOf(FeatureCallLimitError);
    expect(error.kind).toBe("timeout");
    expect(Date.now() - started).toBeLessThan(1000);
    expect(lines[lines.length - 1]!.outcome).toBe("timeout");
    expect(service.isRunning()).toBe(false);
  });

  it("(c) a reply ended by the length cap is rejected and logged as length", async () => {
    lines.length = 0;
    const error = await call("length").catch((e) => e);
    expect(error).toBeInstanceOf(FeatureCallLimitError);
    expect(error.kind).toBe("length");
    expect(error.message).toContain("16384");
    expect(lines[lines.length - 1]!.outcome).toBe("length");
  });

  it("(d) time spent waiting for the slot is not counted", async () => {
    lines.length = 0;
    mode = "slow";
    // a limit of 150 ms: each call runs 100 ms, so the second one, which waits 100 ms first, only passes if the wait is not counted
    const roomy = new JobService(join(base, "jobs2"), ollama, () => null, join(base, "wt2"), () => {}, "start_at_once", { featureWaitPollMs: 5, featureCallWallMs: 150 });
    const first = roomy.featureModelChat([{ role: "system", content: "a" }], {}, 1, "feature_question");
    const second = roomy.featureModelChat([{ role: "system", content: "b" }], {}, 1, "feature_question", undefined, (l) => lines.push(l));
    expect(await first).toBe("ok");
    expect(await second).toBe("ok");
    expect(lines[lines.length - 1]!.outcome).toBe("ok");
  });

  it("(e) a normal reply is unchanged", async () => {
    lines.length = 0;
    expect(await call("normal")).toBe("ok");
    expect(lines[lines.length - 1]!.outcome).toBe("ok");
  });
});
