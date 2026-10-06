/**
 * M27c-AC3: the coding conversation list's banner and "code" tags; the chat
 * list shows neither, and the two lists stay separate.
 */

import { describe, it, expect } from "bun:test";
import type { StateResponse } from "@shared/api";
import { createConversationStore } from "@/store/conversationStore";
import { createMemoryStorage } from "@/store/storagePort";
import { loadListBanner, toMarkedRows } from "./codingListMarks";

const m = (name: string, extra: object = {}) => ({
  name,
  size_bytes: 1,
  tools: false,
  ...extra,
});

function state(
  models: StateResponse["models"],
  resident: string | null
): StateResponse {
  return {
    models,
    resident: resident === null ? null : ({ name: resident } as StateResponse["resident"]),
    operation: { kind: "idle" },
    generation: null,
    deep_research_model: "x",
  } as StateResponse;
}

function fake(s: StateResponse | Error) {
  const calls = { n: 0 };
  return {
    calls,
    client: {
      async getState() {
        calls.n++;
        if (s instanceof Error) throw s;
        return s;
      },
    },
  };
}

describe("loadListBanner", () => {
  it("coding + resident coding model names it", async () => {
    const f = fake(state([m("coder", { coding: true })], "coder"));
    expect(await loadListBanner(f.client, "coding")).toBe("CODING MODE · coder");
  });

  it("coding + nothing resident says no coding model loaded", async () => {
    const f = fake(state([m("coder", { coding: true })], null));
    expect(await loadListBanner(f.client, "coding")).toBe(
      "CODING MODE · no coding model loaded"
    );
  });

  it("coding + resident non-coding model says no coding model loaded", async () => {
    const f = fake(state([m("chatty"), m("coder", { coding: true })], "chatty"));
    expect(await loadListBanner(f.client, "coding")).toBe(
      "CODING MODE · no coding model loaded"
    );
  });

  it("coding + getState throws shows the bare banner", async () => {
    const f = fake(new Error("offline"));
    expect(await loadListBanner(f.client, "coding")).toBe("CODING MODE");
  });

  it("chat mode: no banner and no state fetch", async () => {
    const f = fake(state([], null));
    expect(await loadListBanner(f.client, "chat")).toBeNull();
    expect(f.calls.n).toBe(0);
  });
});

describe("toMarkedRows with a real store", () => {
  it("coding rows all carry code, chat rows none, lists separate", async () => {
    const store = createConversationStore(createMemoryStorage());
    const c1 = await store.create("chat one");
    const c2 = await store.create("chat two", { mode: "chat" });
    const k1 = await store.create("code one", { mode: "coding" });
    const k2 = await store.create("code two", { mode: "coding" });

    const coding = toMarkedRows(await store.list("coding"));
    const chat = toMarkedRows(await store.list("chat"));

    expect(coding.map((r) => r.id).sort()).toEqual([k1.id, k2.id].sort());
    expect(coding.every((r) => r.tag === "code")).toBe(true);
    expect(chat.map((r) => r.id).sort()).toEqual([c1.id, c2.id].sort());
    expect(chat.every((r) => r.tag === null)).toBe(true);
  });
});
