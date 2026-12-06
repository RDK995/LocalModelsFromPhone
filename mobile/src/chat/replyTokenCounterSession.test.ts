/**
 * M29-AC2: drives faked SSE events through sendInConversation and folds them
 * the way the chat screen does, in both modes and for ordinary, web and deep
 * research replies.
 */
import { describe, it, expect, mock } from "bun:test";
import { APIClient } from "@/api/client";
import type { StreamEvent } from "@/api/client";
import { buildChatItems } from "@/ui/chatItems";
import { applyStreamEvent, initialStreamAccumulator, type StreamAccumulator } from "@/ui/streamReducer";
import { createConversationStore } from "@/store/conversationStore";
import { createMemoryStorage } from "@/store/storagePort";
import { sendInConversation } from "./conversationSession";

const BASE_URL = "https://ryans-mac-studio.tailc3648a.ts.net:8443";

function sse(events: string[]): Response {
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream<Uint8Array>({
      start(c) {
        for (const e of events) c.enqueue(encoder.encode(e));
        c.close();
      },
    }),
    { status: 200, headers: { "Content-Type": "text/event-stream", "x-generation-id": "g" } }
  );
}

function clientFor(events: string[]): APIClient {
  const fetchMock = mock(async (url: string) => {
    if (url.endsWith("/v1/state")) {
      return new Response(
        JSON.stringify({
          models: [{ name: "llama3", size_bytes: 1, tools: true }],
          resident: { name: "llama3", loaded_by_server: true },
          operation: { kind: "idle" },
          generation: null,
          deep_research_model: "llama3",
        }),
        { status: 200 }
      );
    }
    return sse(events);
  });
  const c = new APIClient(BASE_URL, fetchMock as unknown as typeof fetch);
  c.setToken("t");
  return c;
}

const ev = (name: string, data: object) => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
const doneEv = (n: number, extra: object = {}) =>
  ev("done", { status: "complete", model: "llama3", eval_count: n, tokens_per_second: 1, ...extra });

const kinds: Array<{ name: string; mode: "chat" | "coding"; web?: boolean; deep?: boolean }> = [
  { name: "ordinary chat", mode: "chat" },
  { name: "web chat", mode: "chat", web: true },
  { name: "deep research", mode: "chat", deep: true },
  { name: "ordinary coding", mode: "coding" },
];

describe("reply token line through sendInConversation", () => {
  for (const k of kinds) {
    it(`${k.name}: estimate rises with thinking and content, done replaces it`, async () => {
      const store = createConversationStore(createMemoryStorage());
      const c = await store.create(undefined, { mode: k.mode });
      if (k.web || k.deep) await store.setWebSearch(c.id, true);
      const client = clientFor([
        ev("thinking", { text: "12345678" }),
        ev("content", { text: "12345678" }),
        ev("content", { text: "12345678" }),
        doneEv(99, k.deep ? { research: { status: "complete", elapsed_ms: 1, budget_ms: 2 } } : {}),
      ]);
      let acc: StreamAccumulator = { ...initialStreamAccumulator, startedAt: 0 };
      const lines: Array<string | undefined> = [];
      let t = 0;
      const seen: StreamEvent[] = [];
      await sendInConversation(
        client,
        store,
        c.id,
        "hi",
        {
          onEvent: (e) => {
            seen.push(e);
            t += 1000;
            acc = applyStreamEvent(acc, e, t);
            lines.push(
              buildChatItems([], {
                userMessageId: "u",
                prompt: "hi",
                assistantMessageId: "a",
                accumulator: acc,
                blocked: false,
              }, t)[1].tokenLine
            );
          },
          onBlocked: () => {},
          onError: () => {},
          onUnauthorized: () => {},
          onComplete: () => {},
        },
        k.deep ? { deepResearch: true } : undefined
      );
      expect(lines.slice(0, 3)).toEqual([
        "↓ 2 tokens · 1s",
        "↓ 4 tokens · 2s",
        "↓ 6 tokens · 3s",
      ]);
      expect(lines[3]).toBe("↓ 99 tokens · 4s");
    });
  }
});
