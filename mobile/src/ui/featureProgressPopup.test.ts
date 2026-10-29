/** M63t-AC2: pure logic of the feature progress pop-up. */
import { describe, it, expect } from "bun:test";
import type { FeatureLiveView } from "@shared/api";
import {
  openFeaturePopup,
  closeFeaturePopup,
  EMPTY_FEATURE_LIVE_WINDOW,
  nextFeatureLiveWindow,
  featureLiveWindowLines,
  featureCommentaryLines,
  createFeaturePopupPoller,
} from "./featureProgressPopup";

const live = (o: Partial<FeatureLiveView>): FeatureLiveView => ({
  feature_id: "f1", kind: "waiting", step: null, thinking: "", words: "", ...o,
});

describe("feature progress pop-up (M63t-AC2)", () => {
  it("opens in every state and closes", () => {
    expect(openFeaturePopup()).toBe(true);
    expect(closeFeaturePopup()).toBe(false);
  });

  it("commentary keeps the server's newest-first order", () => {
    expect(featureCommentaryLines({ feature_id: "f1", lines: ["c", "a", "b"] })).toEqual(["c", "a", "b"]);
  });

  it("shows thinking and answer for a call, job words for a job, the sentence for waiting; switching updates", () => {
    let st = nextFeatureLiveWindow(EMPTY_FEATURE_LIVE_WINDOW, live({ kind: "call", thinking: "pondering", words: "the answer" }));
    let text = featureLiveWindowLines(st).join("\n");
    expect(text).toContain("Thinking");
    expect(text).toContain("pondering");
    expect(text).toContain("Answer");
    expect(text).toContain("the answer");

    st = nextFeatureLiveWindow(st, live({ kind: "job", job_id: "j1", words: "job words here" }));
    text = featureLiveWindowLines(st).join("\n");
    expect(text).toContain("job words here");
    expect(text).not.toContain("pondering");

    st = nextFeatureLiveWindow(st, live({ kind: "waiting", waiting: "Waiting for you" }));
    expect(featureLiveWindowLines(st)).toEqual(["Waiting for you"]);
  });

  it("poller defaults to 2000 ms and stop() stops it", async () => {
    let now = 0;
    const queue: Array<{ at: number; fn: () => void; h: number }> = [];
    let hid = 0;
    const timers = {
      setTimeout: ((fn: () => void, ms: number) => { queue.push({ at: now + ms, fn, h: ++hid }); return hid; }) as unknown as typeof setTimeout,
      clearTimeout: ((h: number) => { const i = queue.findIndex((q) => q.h === h); if (i >= 0) queue.splice(i, 1); }) as unknown as typeof clearTimeout,
    };
    const settle = () => new Promise((r) => setTimeout(r, 0));
    async function advance(ms: number) {
      const target = now + ms;
      for (;;) {
        queue.sort((a, b) => a.at - b.at);
        if (queue.length === 0 || queue[0].at > target) break;
        const q = queue.shift()!;
        now = q.at;
        q.fn();
        await settle();
      }
      now = target;
    }
    let loads = 0;
    const p = createFeaturePopupPoller({ load: async () => { loads++; return live({}); }, onUpdate: () => {}, timers });
    p.start();
    await settle();
    expect(loads).toBe(1);
    await advance(1999);
    expect(loads).toBe(1);
    await advance(1);
    expect(loads).toBe(2);
    p.stop();
    await advance(10000);
    expect(loads).toBe(2);
  });
});
