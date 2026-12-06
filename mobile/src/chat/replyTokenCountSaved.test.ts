/**
 * M29-AC3: the final token count and elapsed time are saved with the reply
 * (FR60) and shown under it after the store is reloaded; stop, resume and
 * error behave as specified; old replies show no line.
 */
import { describe, it, expect, mock } from "bun:test";
import { APIClient } from "@/api/client";
import { createConversationStore } from "@/store/conversationStore";
import { createMemoryStorage } from "@/store/storagePort";
import { buildChatItems } from "@/ui/chatItems";
import { sendInConversation } from "./conversationSession";

const BASE_URL = "https://ryans-mac-studio.tailc3648a.ts.net:8443";

function sse(chunks: string[], id = "gen-1"): Response {
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream<Uint8Array>({
      start(c) {
        for (const e of chunks) c.enqueue(encoder.encode(e));
        c.close();
      },
    }),
    { status: 200, headers: { "Content-Type": "text/event-stream", "x-generation-id": id } }
  );
}

const ev = (name: string, data: object, id?: string) =>
  `${id ? `id: ${id}\n` : ""}event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
const doneEv = (status: "complete" | "cancelled", n: number, id?: string) =>
  ev("done", { status, model: "llama3", eval_count: n, tokens_per_second: 1 }, id);

function clientFor(chat: () => Response, resume?: () => Response): APIClient {
  const fetchMock = mock(async (url: string) => {
    if (url.endsWith("/v1/state")) {
      return new Response(
        JSON.stringify({
          models: [{ name: "llama3", size_bytes: 1, tools: true }],
          resident: { name: "llama3", loaded_by_server: true },
          operation: { kind: "idle" },
          generation: null,
        }),
        { status: 200 }
      );
    }
    if (url.includes("/events") && resume) return resume();
    return chat();
  });
  const c = new APIClient(BASE_URL, fetchMock as unknown as typeof fetch, { sleep: async () => {} });
  c.setToken("t");
  return c;
}

function ticking(step = 1000) {
  let t = 0;
  return () => (t += step);
}

const noop = {
  onBlocked: () => {},
  onError: () => {},
  onUnauthorized: () => {},
  onComplete: () => {},
  onEvent: () => {},
};

async function run(client: APIClient, now = ticking()) {
  const storage = createMemoryStorage();
  const store = createConversationStore(storage);
  const c = await store.create();
  await sendInConversation(client, store, c.id, "hi", noop, { assistantMessageId: "a", now });
  // "close and reopen": a brand-new store over the same storage.
  const reopened = createConversationStore(storage);
  const conv = (await reopened.get(c.id))!;
  const items = buildChatItems(conv.messages, null);
  return { conv, line: items[1].tokenLine, reply: conv.messages[1] };
}

describe("saved reply token count (M29-T3)", () => {
  it("saves the done event's exact count and elapsed seconds; the line shows after reload", async () => {
    // clock: start=1000, content=2000, done=3000 -> 2s
    const { line, reply } = await run(
      clientFor(() => sse([ev("content", { text: "12345678" }), doneEv("complete", 77)]))
    );
    expect(reply.eval_count).toBe(77);
    expect(reply.reply_seconds).toBe(2);
    expect(line).toBe("↓ 77 tokens · 2s");
  });

  it("a stopped reply keeps the estimate it had at the stop, not the done event's count", async () => {
    const { reply, line } = await run(
      clientFor(() => sse([ev("content", { text: "12345678" }), doneEv("cancelled", 5)]))
    );
    expect(reply.status).toBe("stopped");
    expect(reply.eval_count).toBe(2);
    expect(line).toBe("↓ 2 tokens · 2s");
  });

  it("a stopped reply with thinking keeps the full estimate (thinking included) at the stop", async () => {
    // 40 thinking chars + 8 content chars -> 12 tokens; the cancelled done says 2 (content chunks only).
    const { reply, line } = await run(
      clientFor(() =>
        sse([
          ev("thinking", { text: "x".repeat(40) }),
          ev("content", { text: "12345678" }),
          doneEv("cancelled", 2),
        ])
      )
    );
    expect(reply.eval_count).toBe(12);
    expect(line).toBe("↓ 12 tokens · 3s");
  });

  it("a stopped reply with a zero count keeps the estimate it had at the stop", async () => {
    const { reply, line } = await run(
      clientFor(() => sse([ev("content", { text: "12345678" }), doneEv("cancelled", 0)]))
    );
    expect(reply.status).toBe("stopped");
    expect(reply.eval_count).toBe(2);
    expect(line).toBe("↓ 2 tokens · 2s");
  });

  it("a reply resumed after a drop continues counting and keeps its start time", async () => {
    const { reply, line } = await run(
      clientFor(
        () => sse([ev("content", { text: "12345678" }, "gen-1")], "gen"),
        () => sse([ev("content", { text: "12345678" }, "gen-2"), doneEv("complete", 0, "gen-3")], "gen")
      )
    );
    expect(reply.content).toBe("1234567812345678");
    // start=1000, content=2000, content=3000, done=4000 -> 3s, estimate 4 tokens
    expect(reply.eval_count).toBe(4);
    expect(reply.reply_seconds).toBe(3);
    expect(line).toBe("↓ 4 tokens · 3s");
  });

  it("a reply that ends in an error saves no count", async () => {
    const { reply, line } = await run(
      clientFor(() =>
        sse([ev("content", { text: "partial" }), ev("error", { code: "boom", message: "bad" })])
      )
    );
    expect(reply.status).toBe("error");
    expect("eval_count" in reply).toBe(false);
    expect("reply_seconds" in reply).toBe(false);
    expect(line).toBeUndefined();
  });

  it("a reply stored before this change shows no count line, and loads fine", async () => {
    const storage = createMemoryStorage();
    const store = createConversationStore(storage);
    const c = await store.create();
    await store.appendMessage(c.id, { id: "u", role: "user", content: "q", status: "complete" });
    await store.appendMessage(c.id, { id: "a", role: "assistant", content: "old", status: "complete" });
    const conv = (await createConversationStore(storage).get(c.id))!;
    expect(buildChatItems(conv.messages, null)[1].tokenLine).toBeUndefined();
  });
});
