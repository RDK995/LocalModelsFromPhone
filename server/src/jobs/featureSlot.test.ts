import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { JobService } from "./jobs";
import type { OllamaChatClient } from "../generations/manager";

/** M56 / FR101: feature-model calls take one slot; two never call the model at once, and the slot frees on success or error. */

const base = mkdtempSync(join(tmpdir(), "feature-slot-unit-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));

let inFlight = 0;
let most = 0;
const order: string[] = [];
let failNext = false;
const ollama = {
  chat: (request: { messages: Array<{ content: string }> }) =>
    (async function* () {
      inFlight++;
      most = Math.max(most, inFlight);
      order.push(request.messages[0]!.content);
      try {
        await Bun.sleep(30);
        if (failNext) {
          failNext = false;
          throw new Error("boom");
        }
        yield { message: { role: "assistant", content: request.messages[0]!.content }, done: true };
      } finally {
        inFlight--;
      }
    })(),
} as unknown as OllamaChatClient;

const service = new JobService(join(base, "jobs"), ollama, () => null, join(base, "wt"), () => {}, "start_at_once", { featureWaitPollMs: 5 });
const call = (name: string, onWait?: (waiting: boolean) => void) =>
  service.featureModelChat([{ role: "system", content: name }], {}, 1, "feature_question", onWait);

describe("feature-call slot (M56)", () => {
  it("two feature calls never overlap, run in the order they asked, and hold the FR73 check while active", async () => {
    expect(service.isRunning()).toBe(false);
    const waits: boolean[] = [];
    const a = call("a");
    const b = call("b", (w) => waits.push(w));
    await Bun.sleep(10);
    expect(service.isRunning()).toBe(true);
    expect(await a).toBe("a");
    expect(await b).toBe("b");
    expect(most).toBe(1);
    expect(order).toEqual(["a", "b"]);
    expect(waits).toEqual([true, false]);
    expect(service.isRunning()).toBe(false);
  });

  it("a call that throws frees the slot for the next", async () => {
    failNext = true;
    const a = call("x");
    const b = call("y");
    await expect(a).rejects.toThrow("boom");
    expect(await b).toBe("y");
    expect(most).toBe(1);
    expect(service.isRunning()).toBe(false);
  });

  it("a call with nothing in the way does not report waiting", async () => {
    const waits: boolean[] = [];
    expect(await call("solo", (w) => waits.push(w))).toBe("solo");
    expect(waits).toEqual([]);
  });
});
