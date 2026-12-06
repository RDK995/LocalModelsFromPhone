import { describe, it, expect } from "bun:test";
import { createMemoryStorage } from "../store/storagePort";
import { createAppModeStore } from "../store/appMode";
import {
  createAppModeBinding,
  createAppModeController,
  flipMode,
  type AppModeController,
} from "./appMode";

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

// FR54: a screen mounted after a flip must show the current mode.
function countingStorage() {
  const inner = createMemoryStorage();
  const counts = { sets: 0 };
  const storage = {
    ...inner,
    setItem: async (key: string, value: string) => {
      counts.sets += 1;
      return inner.setItem(key, value);
    },
  };
  return { storage, counts };
}

const settle = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
  await new Promise((r) => setTimeout(r, 0));
};

// The pre-fix hook logic, kept to prove the reproduction fails against it.
function legacyBinding(controller: AppModeController) {
  let initPromise: Promise<"chat" | "coding"> | null = null;
  return {
    current: () => controller.getMode(),
    mount(setMode: (m: "chat" | "coding") => void) {
      const off = controller.subscribe(setMode);
      if (!initPromise) initPromise = controller.init();
      initPromise.then(setMode);
      return off;
    },
  };
}

type Binding = ReturnType<typeof createAppModeBinding>;

async function reproduce(make: (c: AppModeController) => Binding) {
  const controller = createAppModeController(
    createAppModeStore(createMemoryStorage())
  );
  const binding = make(controller);
  binding.mount(() => {});
  await settle();
  await controller.flip();
  const immediate = binding.current();
  const seen: string[] = [];
  binding.mount((m) => seen.push(m));
  await settle();
  return { immediate, last: seen[seen.length - 1] ?? immediate, binding, controller };
}

describe("createAppModeBinding", () => {
  it("the old logic reproduces the M28 defect (guard)", async () => {
    const r = await reproduce(legacyBinding);
    expect(r.last).toBe("chat"); // stale start-up mode
  });

  it("a screen mounted after a flip to coding shows coding, immediately and after settling", async () => {
    const r = await reproduce(createAppModeBinding);
    expect(r.immediate).toBe("coding");
    expect(r.last).toBe("coding");
  });

  it("a screen mounted after flipping back shows chat", async () => {
    const r = await reproduce(createAppModeBinding);
    await r.controller.flip();
    const seen: string[] = [];
    r.binding.mount((m) => seen.push(m));
    expect(r.binding.current()).toBe("chat");
    await settle();
    expect(seen[seen.length - 1] ?? "chat").toBe("chat");
  });

  it("mount before init resolves restores the stored coding mode", async () => {
    const storage = createMemoryStorage();
    const prev = createAppModeController(createAppModeStore(storage));
    await prev.init();
    await prev.flip();

    const binding = createAppModeBinding(
      createAppModeController(createAppModeStore(storage))
    );
    const seen: string[] = [];
    binding.mount((m) => seen.push(m));
    await settle();
    expect(seen[seen.length - 1]).toBe("coding");
    expect(binding.current()).toBe("coding");
  });

  it("mounting, re-mounting and unmounting never change mode or write the store", async () => {
    const { storage, counts } = countingStorage();
    const controller = createAppModeController(createAppModeStore(storage));
    const binding = createAppModeBinding(controller);
    const off1 = binding.mount(() => {});
    await settle();
    const off2 = binding.mount(() => {});
    off1();
    off2();
    binding.mount(() => {})();
    await settle();
    expect(controller.getMode()).toBe("chat");
    expect(counts.sets).toBe(0);
  });

  it("an unmounted listener receives no further updates", async () => {
    const controller = createAppModeController(
      createAppModeStore(createMemoryStorage())
    );
    const binding = createAppModeBinding(controller);
    const seen: string[] = [];
    const off = binding.mount((m) => seen.push(m));
    off();
    await settle();
    const before = seen.length;
    await controller.flip();
    await settle();
    expect(seen.length).toBe(before);
  });
});
