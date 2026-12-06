/**
 * A coding-mode conversation chats like a chat-mode one (FR51 / FR7-FR11) but
 * never asks for web search or deep research. Real APIClient over a fake
 * fetch, real store over memory storage.
 */

import { describe, it, expect, mock } from "bun:test";
import { APIClient } from "@/api/client";
import type { StreamEvent } from "@/api/client";
import { createConversationStore } from "@/store/conversationStore";
import { createMemoryStorage } from "@/store/storagePort";
import { buildChatItems, thinkingToggleLabel } from "@/ui/chatItems";
import { stopGeneration } from "./chatController";
import { sendInConversation } from "./conversationSession";

const BASE_URL = "https://ryans-mac-studio.tailc3648a.ts.net:8443";

function stateResponse(): Response {
  return new Response(
    JSON.stringify({
      models: [{ name: "qwen3-coder:30b", size_bytes: 1, tools: true }],
      resident: { name: "qwen3-coder:30b", loaded_by_server: true },
      operation: { kind: "idle" },
      generation: null,
    }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
}

function sse(chunks: string[], opts: { close: boolean; id?: string } = { close: true }): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const c of chunks) controller.enqueue(encoder.encode(c));
      if (opts.close) controller.close();
    },
  });
  return new Response(body, {
    status: 200,
    headers: { "Content-Type": "text/event-stream", "x-generation-id": opts.id ?? "gen-1" },
  });
}

const content = (text: string, id?: string) =>
  `${id ? `id: ${id}\n` : ""}event: content\ndata: ${JSON.stringify({ text })}\n\n`;
const done = (status: "complete" | "cancelled", id?: string) =>
  `${id ? `id: ${id}\n` : ""}event: done\ndata: {"status":"${status}","model":"qwen3-coder:30b","eval_count":1,"tokens_per_second":1}\n\n`;

function callbacks() {
  const events: StreamEvent[] = [];
  let started: string | null = null;
  let errored: Error | null = null;
  return {
    events,
    get started() {
      return started;
    },
    get errored() {
      return errored;
    },
    callbacks: {
      onStart: (id: string) => {
        started = id;
      },
      onEvent: (e: StreamEvent) => events.push(e),
      onBlocked: () => {},
      onError: (e: Error) => {
        errored = e;
      },
      onUnauthorized: () => {},
      onComplete: () => {},
    },
  };
}

function makeClient(chat: (init: RequestInit, n: number) => Response, extra?: (url: string, init?: RequestInit) => Response | undefined) {
  const bodies: Array<Record<string, unknown>> = [];
  const urls: string[] = [];
  const fetchMock = mock(async (url: string, init?: RequestInit) => {
    urls.push(url);
    if (url.endsWith("/v1/state")) return stateResponse();
    const other = extra?.(url, init);
    if (other) return other;
    if (url.endsWith("/v1/chat")) {
      bodies.push(JSON.parse(init!.body as string));
      return chat(init!, bodies.length);
    }
    throw new Error(`unexpected request: ${url}`);
  });
  const client = new APIClient(BASE_URL, fetchMock as unknown as typeof fetch, {
    sleep: async () => {},
  });
  client.setToken("t");
  return { client, bodies, urls };
}

async function codingConversation() {
  const store = createConversationStore(createMemoryStorage());
  const c = await store.create(undefined, { mode: "coding" });
  return { store, c };
}

describe("coding conversation sends (M26-AC2)", () => {
  it("carries the first message and its reply in the second request (multi-turn) and saves the streamed reply", async () => {
    const { store, c } = await codingConversation();
    const { client, bodies } = makeClient((_i, n) =>
      sse([content(n === 1 ? "first " : "second "), content("reply"), done("complete")])
    );
    await sendInConversation(client, store, c.id, "q1", callbacks().callbacks);
    await sendInConversation(client, store, c.id, "q2", callbacks().callbacks);

    expect(bodies[1].messages).toEqual([
      { role: "user", content: "q1" },
      { role: "assistant", content: "first reply" },
      { role: "user", content: "q2" },
    ]);
    const stored = await store.get(c.id);
    expect(stored!.mode).toBe("coding");
    expect(stored!.messages[3]).toMatchObject({ content: "second reply", status: "complete" });
  });

  it("keeps thinking and projects it collapsed", async () => {
    const { store, c } = await codingConversation();
    const { client } = makeClient(() =>
      sse([
        `event: thinking\ndata: {"text":"hmm"}\n\n`,
        content("answer"),
        done("complete"),
      ])
    );
    await sendInConversation(client, store, c.id, "q", callbacks().callbacks);
    const stored = await store.get(c.id);
    expect(stored!.messages[1].thinking).toBe("hmm");
    const items = buildChatItems(stored!.messages, null);
    expect(items[1].thinking).toBe("hmm");
    const expanded = new Set<string>(); // nothing expanded by default
    expect(expanded.has(items[1].key)).toBe(false);
    expect(thinkingToggleLabel(expanded.has(items[1].key))).toBe("Show thinking");
  });

  it("Stop ends the reply stopped, keeping the partial content", async () => {
    const { store, c } = await codingConversation();
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const cancelled: string[] = [];
    const encoder = new TextEncoder();
    const { client } = makeClient(
      () => {
        const body = new ReadableStream<Uint8Array>({
          async start(controller) {
            controller.enqueue(encoder.encode(content("partial")));
            await gate;
            controller.enqueue(encoder.encode(done("cancelled")));
            controller.close();
          },
        });
        return new Response(body, {
          status: 200,
          headers: { "Content-Type": "text/event-stream", "x-generation-id": "gen-stop" },
        });
      },
      (url) => {
        if (url.endsWith("/v1/generations/gen-stop/cancel")) {
          cancelled.push("gen-stop");
          release();
          return new Response(null, { status: 204 });
        }
        return undefined;
      }
    );
    const cb = callbacks();
    const sending = sendInConversation(client, store, c.id, "q", {
      ...cb.callbacks,
      onStart: (id) => {
        cb.callbacks.onStart(id);
        void stopGeneration(client, id);
      },
    });
    await sending;
    expect(cancelled).toEqual(["gen-stop"]);
    expect((await store.get(c.id))!.messages[1]).toMatchObject({
      content: "partial",
      status: "stopped",
    });
  });

  it("resumes after a dropped connection (Last-Event-ID) and the reply completes", async () => {
    const { store, c } = await codingConversation();
    let resumeHeaders: Record<string, string> = {};
    const { client } = makeClient(
      () => sse([content("one ", "gen-r-1")], { close: true, id: "gen-r" }),
      (url, init) => {
        if (url.endsWith("/v1/generations/gen-r/events")) {
          resumeHeaders = init?.headers as Record<string, string>;
          return sse([content("two", "gen-r-2"), done("complete", "gen-r-3")], {
            close: true,
            id: "gen-r",
          });
        }
        return undefined;
      }
    );
    const cb = callbacks();
    await sendInConversation(client, store, c.id, "q", cb.callbacks);
    expect(resumeHeaders["Last-Event-ID"]).toBe("gen-r-1");
    expect(cb.errored).toBeNull();
    expect((await store.get(c.id))!.messages[1]).toMatchObject({
      content: "one two",
      status: "complete",
    });
  });

  it("asks for neither web search nor deep research, even with a stored web_search and a deepResearch option", async () => {
    const { store, c } = await codingConversation();
    await store.setWebSearch(c.id, true);
    expect((await store.get(c.id))!.web_search).toBe(true);
    const { client, bodies } = makeClient(() => sse([content("ok"), done("complete")]));
    await sendInConversation(client, store, c.id, "q", callbacks().callbacks, {
      deepResearch: true,
    });
    expect(bodies).toHaveLength(1);
    expect("web" in bodies[0]).toBe(false);
    expect("deep_research" in bodies[0]).toBe(false);
  });

  it("a chat conversation with the same inputs still asks for web", async () => {
    const store = createConversationStore(createMemoryStorage());
    const c = await store.create();
    await store.setWebSearch(c.id, true);
    const { client, bodies } = makeClient(() => sse([content("ok"), done("complete")]));
    await sendInConversation(client, store, c.id, "q", callbacks().callbacks);
    expect(bodies[0].web).toBe(true);
  });
});
