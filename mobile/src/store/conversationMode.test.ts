/**
 * FR51 separation: each mode lists, creates and opens only its own
 * conversations. Conversations stored before modes existed are chat's.
 */

import { describe, it, expect } from "bun:test";
import { createMemoryStorage } from "./storagePort";
import { conversationMode, createConversationStore } from "./conversationStore";

const KEY_PREFIX = "phone-models:v1:conversation:";
const INDEX_KEY = "phone-models:v1:conversations-index";

function ids(list: { id: string }[]): string[] {
  return list.map((c) => c.id).sort();
}

describe("conversation modes (FR51)", () => {
  it("keeps the chat and coding lists disjoint", async () => {
    const store = createConversationStore(createMemoryStorage());
    const chat = await store.create();
    const coding = await store.create("Fix bug", { mode: "coding" });

    expect(ids(await store.list("chat"))).toEqual([chat.id]);
    expect(ids(await store.list("coding"))).toEqual([coding.id]);
    expect(ids(await store.list())).toEqual([chat.id, coding.id].sort());
    expect(conversationMode(chat)).toBe("chat");
    expect(conversationMode(coding)).toBe("coding");
  });

  it("reads a conversation stored without a mode as chat", async () => {
    const storage = createMemoryStorage();
    await storage.setItem(
      `${KEY_PREFIX}old-1`,
      JSON.stringify({
        id: "old-1",
        title: "Old",
        created_at: "2024-01-01T00:00:00.000Z",
        updated_at: "2024-01-01T00:00:00.000Z",
        messages: [],
      })
    );
    await storage.setItem(INDEX_KEY, JSON.stringify(["old-1"]));
    const store = createConversationStore(storage);

    expect(ids(await store.list("chat"))).toEqual(["old-1"]);
    expect(await store.list("coding")).toEqual([]);
  });

  it("reads an invalid stored mode as chat", async () => {
    const storage = createMemoryStorage();
    await storage.setItem(
      `${KEY_PREFIX}odd-1`,
      JSON.stringify({
        id: "odd-1",
        title: "Odd",
        mode: "banana",
        created_at: "2024-01-01T00:00:00.000Z",
        updated_at: "2024-01-01T00:00:00.000Z",
        messages: [],
      })
    );
    await storage.setItem(INDEX_KEY, JSON.stringify(["odd-1"]));
    const store = createConversationStore(storage);

    expect(ids(await store.list("chat"))).toEqual(["odd-1"]);
    expect(await store.list("coding")).toEqual([]);
    expect(conversationMode((await store.get("odd-1"))!)).toBe("chat");
  });

  it("keeps the mode across a fresh store over the same storage", async () => {
    const storage = createMemoryStorage();
    const coding = await createConversationStore(storage).create(undefined, { mode: "coding" });
    const again = createConversationStore(storage);
    expect(ids(await again.list("coding"))).toEqual([coding.id]);
    expect(await again.list("chat")).toEqual([]);
  });

  it("creating or deleting in one mode leaves the other mode's list unchanged", async () => {
    const store = createConversationStore(createMemoryStorage());
    const chat = await store.create();
    const codingA = await store.create("A", { mode: "coding" });

    const chatBefore = ids(await store.list("chat"));
    const codingBefore = ids(await store.list("coding"));

    const codingB = await store.create("B", { mode: "coding" });
    expect(ids(await store.list("chat"))).toEqual(chatBefore);
    await store.delete(codingA.id);
    expect(ids(await store.list("chat"))).toEqual(chatBefore);
    expect(ids(await store.list("coding"))).toEqual([codingB.id]);

    const chatB = await store.create();
    expect(ids(await store.list("coding"))).toEqual([codingB.id]);
    await store.delete(chat.id);
    expect(ids(await store.list("coding"))).toEqual([codingB.id]);
    expect(ids(await store.list("chat"))).toEqual([chatB.id]);
    expect(codingBefore).toEqual([codingA.id]);
  });
});
