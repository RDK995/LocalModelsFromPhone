import { describe, it, expect } from "bun:test";
import { createMemoryStorage } from "./storagePort";
import { createAppModeStore } from "./appMode";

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
