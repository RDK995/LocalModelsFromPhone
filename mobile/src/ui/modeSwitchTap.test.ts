import { describe, it, expect } from "bun:test";
import type { StateResponse, Model } from "@shared/api";
import { ConfirmationRequiredError, ServerError, UnauthorizedError } from "@/api/client";
import type { ConfirmationReason } from "@/api/client";
import { describeError } from "@/api/errorMessages";
import { createMemoryStorage } from "../store/storagePort";
import { createAppModeStore, createChatModelRecordStore } from "../store/appMode";
import { createAppModeController } from "./appMode";
import { createModeFlipRestore } from "./modeFlipRestore";
import type { FlipOutcome } from "./modeFlipRestore";
import { flipDestination, leavesChatForOtherMode, tapModeSwitch } from "./modeSwitchTap";

function model(name: string, coding = false): Model {
  return { name, size_bytes: 1, tools: false, coding };
}

interface FakeOpts {
  models?: Model[];
  resident?: string | null;
  loadError?: (confirm: boolean) => Error | null;
  finalError?: StateResponse["operation"];
  confirmAnswer?: boolean;
  stateThrows?: Error;
}

async function setup(opts: FakeOpts = {}, storage = createMemoryStorage()) {
  const controller = createAppModeController(createAppModeStore(storage));
  await controller.init();
  const modeStore = createAppModeStore(storage);
  const record = createChatModelRecordStore(storage);
  let resident = opts.resident === undefined ? "llama3" : opts.resident;
  const loads: Array<[string, boolean]> = [];
  const counts = { getState: 0 };
  let recordWrites = 0;
  const countingRecord = {
    ...record,
    save: async (n: string | null) => {
      recordWrites++;
      return record.save(n);
    },
    clear: async () => {
      recordWrites++;
      return record.clear();
    },
  };
  let loading: string | null = null;
  const getState = async (): Promise<StateResponse> => {
    counts.getState++;
    if (opts.stateThrows) throw opts.stateThrows;
    const operation =
      loading !== null
        ? opts.finalError ?? { kind: "idle" as const }
        : { kind: "idle" as const };
    return {
      models: opts.models ?? [model("llama3"), model("coder", true)],
      resident: resident === null ? null : { name: resident, loaded_by_server: true },
      operation,
      generation: null,
    } as StateResponse;
  };
  const loadModel = async (name: string, confirm: boolean) => {
    loads.push([name, confirm]);
    const err = opts.loadError?.(confirm);
    if (err) throw err;
    loading = name;
    if (!opts.finalError) resident = name;
  };
  const flipper = createModeFlipRestore({
    controller,
    record: countingRecord,
    getState,
    loadModel,
    confirm: async () => opts.confirmAnswer ?? true,
    sleep: async () => {},
    intervalMs: 0,
  });
  return {
    controller,
    record,
    flipper,
    loads,
    counts,
    storage,
    modeStore,
    recordWrites: () => recordWrites,
    setResident: (r: string | null) => (resident = r),
  };
}

describe("tapModeSwitch", () => {
  it("M27b-AC2: tapping chat while in chat flips nothing", async () => {
    const s = await setup();
    const result = await tapModeSwitch(s.controller, s.flipper, "chat");
    expect(result).toEqual({ flipped: false });
    expect(s.controller.getMode()).toBe("chat");
    expect(await s.modeStore.load()).toBe("chat");
    expect(s.counts.getState).toBe(0);
    expect(s.loads).toEqual([]);
    expect(s.recordWrites()).toBe(0);
    expect(await s.record.load()).toEqual({ recorded: false });
  });

  it("M27b-AC2: tapping coding while in coding flips nothing", async () => {
    const s = await setup();
    await tapModeSwitch(s.controller, s.flipper, "coding");
    const getStates = s.counts.getState;
    const writes = s.recordWrites();
    const result = await tapModeSwitch(s.controller, s.flipper, "coding");
    expect(result).toEqual({ flipped: false });
    expect(s.controller.getMode()).toBe("coding");
    expect(await s.modeStore.load()).toBe("coding");
    expect(s.counts.getState).toBe(getStates);
    expect(s.recordWrites()).toBe(writes);
    expect(s.loads).toEqual([]);
  });

  it("M27b-AC3: tapping coding from chat completes and goes to the conversation list", async () => {
    const s = await setup();
    const result = await tapModeSwitch(s.controller, s.flipper, "coding");
    expect(result).toEqual({
      flipped: true,
      outcome: { kind: "entered_coding" },
      message: null,
      destination: "/conversations",
    });
    expect(s.controller.getMode()).toBe("coding");
  });

  it("M27b-AC3: chat from coding, restored swap-back", async () => {
    const s = await setup();
    await tapModeSwitch(s.controller, s.flipper, "coding");
    s.setResident("coder");
    const result = await tapModeSwitch(s.controller, s.flipper, "chat");
    expect(result).toEqual({
      flipped: true,
      outcome: { kind: "restored", model: "llama3" },
      message: null,
      destination: "/conversations",
    });
    expect(s.controller.getMode()).toBe("chat");
  });

  it("M27b-AC3: chat from coding, already resident", async () => {
    const s = await setup();
    await tapModeSwitch(s.controller, s.flipper, "coding");
    const result = await tapModeSwitch(s.controller, s.flipper, "chat");
    expect(result).toMatchObject({ flipped: true, destination: "/conversations", message: null });
    expect((result as { outcome: FlipOutcome }).outcome.kind).toBe("already_resident");
    expect(s.controller.getMode()).toBe("chat");
  });

  it("M27b-AC3: chat from coding, left as is (nothing recorded) carries its message", async () => {
    const storage = createMemoryStorage();
    await createAppModeStore(storage).save("coding");
    const s = await setup({ resident: "coder" }, storage);
    const result = await tapModeSwitch(s.controller, s.flipper, "chat");
    expect(result.flipped).toBe(true);
    if (!result.flipped) return;
    expect(result.outcome.kind).toBe("left_as_is");
    expect(result.destination).toBe("/conversations");
    expect(result.message).toContain("coder stays loaded");
    expect(s.controller.getMode()).toBe("chat");
  });

  it("M27b-AC3: chat from coding, left as is (recorded model uninstalled) carries its message", async () => {
    const first = await setup();
    await tapModeSwitch(first.controller, first.flipper, "coding");
    const s = await setup({ resident: "coder", models: [model("coder", true)] }, first.storage);
    const result = await tapModeSwitch(s.controller, s.flipper, "chat");
    expect(result.flipped).toBe(true);
    if (!result.flipped) return;
    expect(result.outcome.kind).toBe("left_as_is");
    expect(result.destination).toBe("/conversations");
    expect(result.message).toContain("no longer installed");
    expect(s.controller.getMode()).toBe("chat");
  });

  it("M27b-AC3: chat from coding, failed swap-back carries its message", async () => {
    const s = await setup({ loadError: () => new ServerError("unknown_model") });
    await tapModeSwitch(s.controller, s.flipper, "coding");
    s.setResident("coder");
    const result = await tapModeSwitch(s.controller, s.flipper, "chat");
    expect(result.flipped).toBe(true);
    if (!result.flipped) return;
    expect(result.outcome.kind).toBe("swap_failed");
    expect(result.destination).toBe("/conversations");
    expect(result.message).toBe(describeError(new ServerError("unknown_model"), "llama3"));
    expect(s.controller.getMode()).toBe("chat");
  });

  it("M27b-AC3: a flip-back cancelled at FR6's warning goes nowhere and stays in coding", async () => {
    const reasons: ConfirmationReason[] = ["reply_in_progress"];
    const s = await setup({
      loadError: (confirm) => (confirm ? null : new ConfirmationRequiredError("busy", reasons)),
      confirmAnswer: false,
    });
    await tapModeSwitch(s.controller, s.flipper, "coding");
    s.setResident("coder");
    const result = await tapModeSwitch(s.controller, s.flipper, "chat");
    expect(result).toEqual({
      flipped: true,
      outcome: { kind: "cancelled" },
      message: null,
      destination: null,
    });
    expect(s.controller.getMode()).toBe("coding");
  });

  it("an unauthorized error propagates", async () => {
    const s = await setup({ stateThrows: new UnauthorizedError() });
    await tapModeSwitch(s.controller, s.flipper, "coding");
    // entering coding swallows state errors; leaving rethrows unauthorized
    await expect(tapModeSwitch(s.controller, s.flipper, "chat")).rejects.toBeInstanceOf(
      UnauthorizedError
    );
    expect(s.controller.getMode()).toBe("coding");
  });
});

describe("flipDestination", () => {
  it("is the conversation list for every completed flip and null for cancelled", () => {
    const table: Array<[FlipOutcome, "/conversations" | null]> = [
      [{ kind: "entered_coding" }, "/conversations"],
      [{ kind: "restored", model: "m" }, "/conversations"],
      [{ kind: "already_resident" }, "/conversations"],
      [{ kind: "left_as_is", message: "x" }, "/conversations"],
      [{ kind: "swap_failed", message: "x" }, "/conversations"],
      [{ kind: "cancelled" }, null],
    ];
    for (const [outcome, expected] of table) {
      expect(flipDestination(outcome)).toBe(expected);
    }
  });
});

describe("leavesChatForOtherMode", () => {
  it("is true only when focused and belonging to the other mode", () => {
    expect(leavesChatForOtherMode({ belongsToOtherMode: true, focused: true })).toBe(true);
    expect(leavesChatForOtherMode({ belongsToOtherMode: true, focused: false })).toBe(false);
    expect(leavesChatForOtherMode({ belongsToOtherMode: false, focused: true })).toBe(false);
    expect(leavesChatForOtherMode({ belongsToOtherMode: false, focused: false })).toBe(false);
  });
});
