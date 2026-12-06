/**
 * M30-AC2/AC3: the context window figure is saved from the done event at
 * conversation level, survives a store reload, and is left alone by deep
 * research and error replies.
 */
import { describe, it, expect, mock } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { APIClient } from "@/api/client";
import { createConversationStore } from "@/store/conversationStore";
import { createMemoryStorage } from "@/store/storagePort";
import { contextFigureForConversation } from "@/ui/contextFigure";
import { sendInConversation } from "./conversationSession";

const BASE_URL = "https://ryans-mac-studio.tailc3648a.ts.net:8443";

function sse(chunks: string[]): Response {
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream<Uint8Array>({
      start(c) {
        for (const e of chunks) c.enqueue(encoder.encode(e));
        c.close();
      },
    }),
    { status: 200, headers: { "Content-Type": "text/event-stream", "x-generation-id": "g" } }
  );
}
const ev = (name: string, data: object) => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
const done = (extra: object = {}) =>
  ev("done", { status: "complete", model: "llama3", eval_count: 3, tokens_per_second: 1, ...extra });

function clientFor(chat: () => Response): APIClient {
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
    return chat();
  });
  const c = new APIClient(BASE_URL, fetchMock as unknown as typeof fetch, { sleep: async () => {} });
  c.setToken("t");
  return c;
}

const noop = {
  onBlocked: () => {},
  onError: () => {},
  onUnauthorized: () => {},
  onComplete: () => {},
  onEvent: () => {},
};

for (const mode of ["chat", "coding"] as const) {
  describe(`context figure saved with the conversation (${mode})`, () => {
    async function setup() {
      const storage = createMemoryStorage();
      const store = createConversationStore(storage);
      const c = await store.create(undefined, { mode });
      const figure = async () =>
        contextFigureForConversation(await createConversationStore(storage).get(c.id));
      const send = (chat: () => Response, deepResearch = false) =>
        sendInConversation(clientFor(chat), store, c.id, "hi", noop, { deepResearch });
      return { storage, store, c, figure, send };
    }

    it("a fresh conversation shows no figure", async () => {
      const { figure } = await setup();
      expect(await figure()).toBeUndefined();
    });

    it("saves, updates, reloads, and follows the latest model's size", async () => {
      const { figure, send } = await setup();
      await send(() => sse([ev("content", { text: "a" }), done({ context: { used: 2000, size: 144000 } })]));
      expect(await figure()).toBe("2,000 / 144,000");
      await send(() => sse([ev("content", { text: "a" }), done({ context: { used: 5000, size: 144000 } })]));
      expect(await figure()).toBe("5,000 / 144,000");
      await send(() => sse([ev("content", { text: "a" }), done({ context: { used: 6000, size: 32768 } })]));
      expect(await figure()).toBe("6,000 / 32,768");
    });

    it("a done event without context (deep research / early stop) leaves it unchanged", async () => {
      const { figure, send } = await setup();
      await send(() => sse([done({ context: { used: 2000, size: 144000 } })]));
      await send(
        () =>
          sse([
            ev("content", { text: "a" }),
            done({ research: { status: "complete", elapsed_ms: 1, budget_ms: 2 } }),
          ]),
        mode === "chat"
      );
      expect(await figure()).toBe("2,000 / 144,000");
    });

    it("a reply that ends in an error leaves it unchanged", async () => {
      const { figure, send } = await setup();
      await send(() => sse([done({ context: { used: 2000, size: 144000 } })]));
      await send(() => sse([ev("content", { text: "p" }), ev("error", { code: "boom", message: "bad" })]));
      expect(await figure()).toBe("2,000 / 144,000");
    });

    it("malformed context is ignored", async () => {
      const { figure, send } = await setup();
      await send(() => sse([done({ context: { used: -1, size: 100 } })]));
      await send(() => sse([done({ context: { used: 1, size: 0 } })]));
      await send(() => sse([done({ context: { used: "1", size: 5 } })]));
      expect(await figure()).toBeUndefined();
    });
  });
}

describe("old saved conversation", () => {
  it("without context loads and shows no figure", async () => {
    const storage = createMemoryStorage();
    const store = createConversationStore(storage);
    const c = await store.create();
    const loaded = await createConversationStore(storage).get(c.id);
    expect(loaded).not.toBeNull();
    expect("context" in loaded!).toBe(false);
  });
});

describe("chat screen structure", () => {
  it("chat.tsx draws the figure through the pure module", () => {
    const src = readFileSync(join(import.meta.dir, "../app/chat.tsx"), "utf8");
    expect(src).toContain("contextFigureForConversation");
    expect(src).toContain("contextFigureColor");
  });
});
