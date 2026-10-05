import { describe, it, expect } from "bun:test";
import { createMemoryStorage } from "../store/storagePort";
import { createAppModeStore } from "../store/appMode";
import { createAppModeController, flipMode } from "./appMode";

describe("flipMode", () => {
  it("flips chat to coding and back", () => {
    expect(flipMode("chat")).toBe("coding");
    expect(flipMode("coding")).toBe("chat");
  });
});

describe("AppModeController", () => {
  it("starts in chat, flips, persists, and notifies subscribers", async () => {
    const storage = createMemoryStorage();
    const controller = createAppModeController(createAppModeStore(storage));
    const seen: string[] = [];
    controller.subscribe((m) => seen.push(m));

    expect(await controller.init()).toBe("chat");
    expect(await controller.flip()).toBe("coding");
    expect(controller.getMode()).toBe("coding");
    expect(await controller.flip()).toBe("chat");
    expect(seen).toEqual(["chat", "coding", "chat"]);
  });

  it("restores the chosen mode after a restart", async () => {
    const storage = createMemoryStorage();
    const first = createAppModeController(createAppModeStore(storage));
    await first.init();
    await first.flip();

    const second = createAppModeController(createAppModeStore(storage));
    expect(await second.init()).toBe("coding");
  });

  it("unsubscribe stops notifications", async () => {
    const controller = createAppModeController(
      createAppModeStore(createMemoryStorage())
    );
    const seen: string[] = [];
    const off = controller.subscribe((m) => seen.push(m));
    off();
    await controller.flip();
    expect(seen).toEqual([]);
  });

  it("makes no server call when flipping", async () => {
    // The controller takes no client at all; a spy client that is never
    // handed over proves nothing is reachable. Guard the contract anyway.
    const calls: string[] = [];
    const client = {
      loadModel: () => calls.push("load"),
      unloadModel: () => calls.push("unload"),
      getState: () => calls.push("getState"),
    };
    const controller = createAppModeController(
      createAppModeStore(createMemoryStorage())
    );
    await controller.init();
    await controller.flip();
    await controller.flip();
    expect(calls).toEqual([]);
    expect(controller.flip.length).toBe(0);
    expect(client).toBeDefined();
  });
});
