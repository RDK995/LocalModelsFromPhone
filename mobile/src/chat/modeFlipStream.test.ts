/**
 * FR49 edge case: a chat reply streaming when the owner flips to coding mode
 * keeps streaming and is saved in its chat-mode conversation.
 */

import { describe, it, expect, mock } from "bun:test";
import { APIClient } from "@/api/client";
import { createConversationStore } from "@/store/conversationStore";
import { createMemoryStorage } from "@/store/storagePort";
import { createAppModeStore } from "@/store/appMode";
import { createAppModeController } from "@/ui/appMode";
import { sendInConversation } from "./conversationSession";

const BASE_URL = "https://ryans-mac-studio.tailc3648a.ts.net:8443";

describe("flipping mode mid-stream", () => {
  it("saves the streaming reply complete in its chat-mode conversation", async () => {
    const storage = createMemoryStorage();
    const store = createConversationStore(storage);
    const modeController = createAppModeController(createAppModeStore(storage));
    await modeController.init();
    const chat = await store.create();

    const encoder = new TextEncoder();
    let controller!: ReadableStreamDefaultController<Uint8Array>;
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        controller = c;
      },
    });
    const fetchMock = mock(async (url: string) => {
      if (url.endsWith("/v1/state")) {
        return new Response(
          JSON.stringify({
            models: [],
            resident: { name: "llama3", loaded_by_server: true },
            operation: { kind: "idle" },
            generation: null,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(body, {
        status: 200,
        headers: { "Content-Type": "text/event-stream", "x-generation-id": "gen-1" },
      });
    });
    const client = new APIClient(BASE_URL, fetchMock as unknown as typeof fetch);
    client.setToken("t");

    let firstChunk!: () => void;
    const seenFirst = new Promise<void>((r) => (firstChunk = r));
    const send = sendInConversation(client, store, chat.id, "hello", {
      onEvent: () => firstChunk(),
      onBlocked: () => {},
      onError: () => {},
      onUnauthorized: () => {},
      onComplete: () => {},
    });

    controller.enqueue(encoder.encode(`event: content\ndata: {"text":"Hel"}\n\n`));
    await seenFirst;

    expect(await modeController.flip()).toBe("coding");

    controller.enqueue(encoder.encode(`event: content\ndata: {"text":"lo"}\n\n`));
    controller.enqueue(
      encoder.encode(
        `event: done\ndata: {"status":"complete","model":"llama3","eval_count":1,"tokens_per_second":1}\n\n`
      )
    );
    controller.close();
    await send;

    const saved = await store.get(chat.id);
    const reply = saved!.messages.find((m) => m.role === "assistant");
    expect(reply?.content).toBe("Hello");
    expect(reply?.status).toBe("complete");
    expect((await store.list("chat")).map((c) => c.id)).toEqual([chat.id]);
    expect(await store.list("coding")).toEqual([]);
  });
});
