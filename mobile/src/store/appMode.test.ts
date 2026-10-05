import { describe, it, expect } from "bun:test";
import { createMemoryStorage } from "./storagePort";
import { createAppModeStore, createChatModelRecordStore } from "./appMode";

describe("appMode store", () => {
  it("defaults to chat when nothing is stored", async () => {
    expect(await createAppModeStore(createMemoryStorage()).load()).toBe("chat");
  });

  it("defaults to chat when the stored value is garbage", async () => {
    const storage = createMemoryStorage();
    await storage.setItem("app_mode", "banana");
    expect(await createAppModeStore(storage).load()).toBe("chat");
  });

  it("restores the saved mode in a fresh store over the same storage", async () => {
    const storage = createMemoryStorage();
    await createAppModeStore(storage).save("coding");
    expect(await createAppModeStore(storage).load()).toBe("coding");
    await createAppModeStore(storage).save("chat");
    expect(await createAppModeStore(storage).load()).toBe("chat");
  });
});

describe("chat model record", () => {
  it("reads as not recorded when the key is missing or garbage", async () => {
    const storage = createMemoryStorage();
    expect(await createChatModelRecordStore(storage).load()).toEqual({ recorded: false });
    await storage.setItem("app_mode_chat_model", "banana");
    expect(await createChatModelRecordStore(storage).load()).toEqual({ recorded: false });
  });

  it("distinguishes a recorded model from a recorded 'none was resident'", async () => {
    const storage = createMemoryStorage();
    await createChatModelRecordStore(storage).save("llama3");
    expect(await createChatModelRecordStore(storage).load()).toEqual({ recorded: true, model: "llama3" });
    await createChatModelRecordStore(storage).save(null);
    expect(await createChatModelRecordStore(storage).load()).toEqual({ recorded: true, model: null });
    await createChatModelRecordStore(storage).clear();
    expect(await createChatModelRecordStore(storage).load()).toEqual({ recorded: false });
  });

  it("keeps a model literally named 'none' distinct from 'none was resident'", async () => {
    const storage = createMemoryStorage();
    await createChatModelRecordStore(storage).save("none");
    expect(await createChatModelRecordStore(storage).load()).toEqual({ recorded: true, model: "none" });
  });
});
