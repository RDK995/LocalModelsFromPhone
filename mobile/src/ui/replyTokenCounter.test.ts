import { describe, it, expect } from "bun:test";
import {
  estimateTokens,
  replyTokenLine,
  replyTokenLineFor,
  replyElapsedSeconds,
  finalReplyCount,
} from "@/ui/replyTokenCounter";
import { applyStreamEvent, initialStreamAccumulator, type StreamAccumulator } from "@/ui/streamReducer";
import { buildChatItems, type PendingTurn } from "@/ui/chatItems";
import type { StreamEvent } from "@/api/client";

const think = (text: string): StreamEvent => ({ type: "thinking", data: { text } });
const content = (text: string): StreamEvent => ({ type: "content", data: { text } });
const done = (
  eval_count: number,
  research = false,
  status: "complete" | "cancelled" = "complete"
): StreamEvent => ({
  type: "done",
  data: {
    status,
    model: "m",
    eval_count,
    tokens_per_second: 1,
    ...(research
      ? { research: { status: "complete", elapsed_ms: 1000, budget_ms: 2000 } }
      : {}),
  },
} as StreamEvent);

describe("replyTokenCounter pure helpers", () => {
  it("estimates ceil(chars / 4)", () => {
    expect(estimateTokens(0)).toBe(0);
    expect(estimateTokens(1)).toBe(1);
    expect(estimateTokens(4)).toBe(1);
    expect(estimateTokens(5)).toBe(2);
  });

  it("formats the line", () => {
    expect(replyTokenLine(312, 14)).toBe("↓ 312 tokens · 14s");
  });

  it("counts whole seconds, stopping at finishedAt", () => {
    expect(replyElapsedSeconds(1000, 15999)).toBe(14);
    expect(replyElapsedSeconds(1000, 99999, 3500)).toBe(2);
    expect(replyElapsedSeconds(1000, 500)).toBe(0);
  });
});

function pendingOf(acc: StreamAccumulator): PendingTurn {
  return { userMessageId: "u", prompt: "p", assistantMessageId: "a", accumulator: acc, blocked: false };
}

describe("reply token line over streamed events", () => {
  for (const research of [false, true]) {
    it(`rises with thinking and content, then shows exact count at done (research=${research})`, () => {
      let acc: StreamAccumulator = { ...initialStreamAccumulator, startedAt: 1000 };
      const lineAt = (now: number) =>
        buildChatItems([], pendingOf(acc), now)[1].tokenLine;
      acc = applyStreamEvent(acc, think("abcdefgh"), 2000);
      expect(lineAt(3000)).toBe("↓ 2 tokens · 2s");
      acc = applyStreamEvent(acc, content("abcdefgh"), 4000);
      expect(lineAt(15000)).toBe("↓ 4 tokens · 14s");
      acc = applyStreamEvent(acc, done(312, research), 16000);
      expect(lineAt(60000)).toBe("↓ 312 tokens · 15s");
      expect(replyTokenLineFor(acc, 70000)).toBe("↓ 312 tokens · 15s");
      expect(acc.evalCount).toBe(312);
      expect(acc.finishedAt).toBe(16000);
    });
  }

  it("shows no line when the reply has no start time", () => {
    expect(buildChatItems([], pendingOf(initialStreamAccumulator), 5)[1].tokenLine).toBeUndefined();
  });
});

describe("one rule for the live line and the saved count", () => {
  function streamed(): StreamAccumulator {
    let acc: StreamAccumulator = { ...initialStreamAccumulator, startedAt: 1000 };
    acc = applyStreamEvent(acc, think("x".repeat(40)), 2000);
    return applyStreamEvent(acc, content("abcdefgh"), 3000); // estimate 12
  }

  it("a cancelled done keeps the estimate at the stop; line and saved count agree", () => {
    const before = streamed();
    const after = applyStreamEvent(before, done(2, false, "cancelled"), 4000);
    expect(replyTokenLineFor(before, 4000)).toBe("↓ 12 tokens · 3s");
    expect(replyTokenLineFor(after, 9000)).toBe("↓ 12 tokens · 3s");
    expect(finalReplyCount(after, 9000)).toEqual({ eval_count: 12, reply_seconds: 3 });
  });

  it("a done with eval_count 0 shows the estimate, not 0, and matches the saved count", () => {
    const after = applyStreamEvent(streamed(), done(0, true, "cancelled"), 4000);
    expect(replyTokenLineFor(after, 9000)).toBe("↓ 12 tokens · 3s");
    expect(finalReplyCount(after, 9000)?.eval_count).toBe(12);
    const complete0 = applyStreamEvent(streamed(), done(0), 4000);
    expect(replyTokenLineFor(complete0, 9000)).toBe("↓ 12 tokens · 3s");
    expect(finalReplyCount(complete0, 9000)?.eval_count).toBe(12);
  });

  it("a normal finished done with a positive count shows and saves the exact count", () => {
    const after = applyStreamEvent(streamed(), done(77), 4000);
    expect(replyTokenLineFor(after, 9000)).toBe("↓ 77 tokens · 3s");
    expect(finalReplyCount(after, 9000)?.eval_count).toBe(77);
  });
});
