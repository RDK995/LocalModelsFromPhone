import { describe, it, expect } from "bun:test";
import type { StateResponse, Model } from "@shared/api";
import { ConfirmationRequiredError, ServerError } from "@/api/client";
import type { ConfirmationReason } from "@/api/client";
import { describeError, describeOperationFailure } from "@/api/errorMessages";
import { createMemoryStorage } from "../store/storagePort";
import { createAppModeStore, createChatModelRecordStore } from "../store/appMode";
import { createAppModeController } from "./appMode";
import { createModeFlipRestore } from "./modeFlipRestore";

function model(name: string, coding = false): Model {
  return { name, size_bytes: 1, tools: false, coding };
}

interface FakeOpts {
  models?: Model[];
  resident?: string | null;
  loadError?: (confirm: boolean) => Error | null;
  finalError?: StateResponse["operation"];
  confirmAnswer?: boolean;
  stateThrows?: boolean;
}

async function setup(opts: FakeOpts = {}, storage = createMemoryStorage()) {
  const controller = createAppModeController(createAppModeStore(storage));
  await controller.init();
  const record = createChatModelRecordStore(storage);
  let resident = opts.resident === undefined ? "llama3" : opts.resident;
  const loads: Array<[string, boolean]> = [];
  const confirms: Array<[ConfirmationReason[], string | null]> = [];
  let loading: string | null = null;
  const getState = async (): Promise<StateResponse> => {
    if (opts.stateThrows) throw new Error("boom");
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
    record,
    getState,
    loadModel,
    confirm: async (reasons, res) => {
      confirms.push([reasons, res]);
      return opts.confirmAnswer ?? true;
    },
    sleep: async () => {},
    intervalMs: 0,
  });
  return { controller, record, flipper, loads, confirms, storage, setResident: (r: string | null) => (resident = r) };
}

describe("modeFlipRestore", () => {
  it("M27-AC1: records the resident model on entering coding, swaps it back, no load on entry", async () => {
    const s = await setup({ resident: "llama3" });
    expect(await s.flipper.flip()).toEqual({ kind: "entered_coding" });
    expect(await s.record.load()).toEqual({ recorded: true, model: "llama3" });
    expect(s.loads).toEqual([]); // AC4: no load call on entering coding
    expect(s.controller.getMode()).toBe("coding");
    s.setResident("coder");
    expect(await s.flipper.flip()).toEqual({ kind: "restored", model: "llama3" });
    expect(s.loads).toEqual([["llama3", false]]);
    expect(s.controller.getMode()).toBe("chat");
  });

  it("M27-AC1: records 'none' and a coding-list resident model", async () => {
    const none = await setup({ resident: null });
    await none.flipper.flip();
    expect(await none.record.load()).toEqual({ recorded: true, model: null });
    const coding = await setup({ resident: "coder" });
    await coding.flipper.flip();
    expect(await coding.record.load()).toEqual({ recorded: true, model: "coder" });
    expect(coding.loads).toEqual([]);
  });

  it("M27-AC1: recorded model already resident loads nothing", async () => {
    const s = await setup({ resident: "llama3" });
    await s.flipper.flip();
    expect(await s.flipper.flip()).toEqual({ kind: "already_resident" });
    expect(s.loads).toEqual([]);
    expect(s.controller.getMode()).toBe("chat");
  });

  it("M27-AC2: nothing recorded leaves the resident model as is", async () => {
    const storage = createMemoryStorage();
    await createAppModeStore(storage).save("coding");
    const s = await setup({ resident: "coder" }, storage);
    const out = await s.flipper.flip();
    expect(out.kind).toBe("left_as_is");
    expect((out as { message: string }).message).toContain("coder stays loaded");
    expect(s.loads).toEqual([]);
    expect(s.controller.getMode()).toBe("chat");
  });

  it("M27-AC2: recorded 'none' leaves the resident model as is", async () => {
    const s = await setup({ resident: null });
    await s.flipper.flip();
    s.setResident("coder");
    const out = await s.flipper.flip();
    expect(out.kind).toBe("left_as_is");
    expect((out as { message: string }).message).toContain("coder stays loaded");
    expect(s.loads).toEqual([]);
    expect(s.controller.getMode()).toBe("chat");
  });

  it("M27-AC2: recorded model no longer installed leaves the resident model as is", async () => {
    const s = await setup({ resident: "llama3" });
    await s.flipper.flip();
    const gone = await setup({ resident: "coder", models: [model("coder", true)] }, s.storage);
    const out = await gone.flipper.flip();
    expect(out.kind).toBe("left_as_is");
    expect((out as { message: string }).message).toContain("no longer installed");
    expect((out as { message: string }).message).toContain("coder");
    expect(gone.loads).toEqual([]);
    expect(gone.controller.getMode()).toBe("chat");
  });

  it("M27-AC3: declined FR6 confirmation keeps coding mode, even after a restart", async () => {
    const reasons: ConfirmationReason[] = ["reply_in_progress"];
    const s = await setup({
      resident: "llama3",
      loadError: (confirm) => (confirm ? null : new ConfirmationRequiredError("busy", reasons)),
      confirmAnswer: false,
    });
    await s.flipper.flip();
    s.setResident("coder");
    expect(await s.flipper.flip()).toEqual({ kind: "cancelled" });
    expect(s.confirms).toEqual([[reasons, "coder"]]);
    expect(s.loads).toEqual([["llama3", false]]);
    expect(s.controller.getMode()).toBe("coding");
    const restarted = createAppModeController(createAppModeStore(s.storage));
    expect(await restarted.init()).toBe("coding");
    expect(await s.record.load()).toEqual({ recorded: true, model: "llama3" });
  });

  it("M27-AC3: confirmed FR6 warning retries with confirm and restores", async () => {
    const reasons: ConfirmationReason[] = ["reply_in_progress"];
    const s = await setup({
      resident: "llama3",
      loadError: (confirm) => (confirm ? null : new ConfirmationRequiredError("busy", reasons)),
    });
    await s.flipper.flip();
    s.setResident("coder");
    expect(await s.flipper.flip()).toEqual({ kind: "restored", model: "llama3" });
    expect(s.loads).toEqual([["llama3", false], ["llama3", true]]);
  });

  it("M27-AC3: a load that fails to start still enters chat with the failure message", async () => {
    const s = await setup({
      resident: "llama3",
      loadError: () => new ServerError("unknown_model"),
    });
    await s.flipper.flip();
    s.setResident("coder");
    const out = await s.flipper.flip();
    expect(out).toEqual({ kind: "swap_failed", message: describeError(new ServerError("unknown_model"), "llama3") });
    expect(s.controller.getMode()).toBe("chat");
  });

  it("M27-AC3: a load that ends with a failed operation still enters chat with the failure message", async () => {
    const finalError = { kind: "idle", model: "llama3", error: "x", error_code: "ollama_down" } as const;
    const s = await setup({
      resident: "llama3",
      finalError,
    });
    await s.flipper.flip();
    s.setResident("coder");
    const out = await s.flipper.flip();
    const expectedMessage = describeOperationFailure(finalError);
    expect(expectedMessage).not.toBeNull();
    expect(out).toEqual({ kind: "swap_failed", message: expectedMessage! });
    expect(s.loads).toEqual([["llama3", false]]);
    expect(s.controller.getMode()).toBe("chat");
  });

  it("M27-AC4: entering coding mode makes no load call even when state cannot be read", async () => {
    const s = await setup({ stateThrows: true });
    expect(await s.flipper.flip()).toEqual({ kind: "entered_coding" });
    expect(s.loads).toEqual([]);
    expect(await s.record.load()).toEqual({ recorded: true, model: null });
  });
});
