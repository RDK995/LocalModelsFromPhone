import { describe, it, expect } from "bun:test";
import {
  estimateTokens,
  replyTokenLine,
  replyTokenLineFor,
  replyElapsedSeconds,
} from "@/ui/replyTokenCounter";
import { applyStreamEvent, initialStreamAccumulator, type StreamAccumulator } from "@/ui/streamReducer";
import { buildChatItems, type PendingTurn } from "@/ui/chatItems";
import type { StreamEvent } from "@/api/client";

const think = (text: string): StreamEvent => ({ type: "thinking", data: { text } });
const content = (text: string): StreamEvent => ({ type: "content", data: { text } });
const done = (eval_count: number, research = false): StreamEvent => ({
  type: "done",
  data: {
    status: "complete",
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
