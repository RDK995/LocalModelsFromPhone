/**
 * FR52: a mode flip that remembers the chat model. Flipping into coding mode
 * only records which model was resident (read-only `GET /v1/state`); it never
 * loads or unloads anything. Flipping back swaps the recorded model back in
 * through the existing one load path (`loadModelRow`: FR3 swap, FR6 warning),
 * or leaves the resident model as it is and says so. Pure and client-less:
 * every server call is injected, so bun can test it.
 */

import type { StateResponse } from "@shared/api";
import { UnauthorizedError } from "@/api/client";
import type { ConfirmationReason } from "@/api/client";
import { describeError, describeOperationFailure } from "@/api/errorMessages";
import type { ChatModelRecordStore } from "../store/appMode";
import type { AppModeController } from "./appMode";
import { loadModelRow } from "./modelActions";

export type FlipOutcome =
  | { kind: "entered_coding" }
  | { kind: "restored"; model: string }
  | { kind: "already_resident" }
  | { kind: "left_as_is"; message: string }
  | { kind: "cancelled" }
  | { kind: "swap_failed"; message: string };

export interface ModeFlipRestoreDeps {
  controller: AppModeController;
  record: ChatModelRecordStore;
  getState: () => Promise<StateResponse>;
  loadModel: (name: string, confirm: boolean) => Promise<unknown>;
  /** FR6 warning: asked with the server's reasons and the model that stays resident if declined. */
  confirm: (
    reasons: ConfirmationReason[],
    residentModelName: string | null
  ) => Promise<boolean>;
  onPoll?: (state: StateResponse) => void;
  sleep?: (ms: number) => Promise<void>;
  intervalMs?: number;
  maxWaitMs?: number;
}

export interface ModeFlipRestore {
  /** Flips the mode; rethrows `UnauthorizedError` without flipping. */
  flip(): Promise<FlipOutcome>;
}

export function leftAsIsMessage(residentName: string | null): string {
  return `Chat mode. There was no earlier chat model to bring back, so ${
    residentName ?? "nothing"
  } ${residentName ? "stays loaded" : "is loaded"}.`;
}

export function notInstalledLeftAsIsMessage(
  residentName: string | null
): string {
  return `Chat mode. The earlier chat model is no longer installed, so ${
    residentName ?? "nothing"
  } ${residentName ? "stays loaded" : "is loaded"} as it is.`;
}

export function createModeFlipRestore(deps: ModeFlipRestoreDeps): ModeFlipRestore {
  const { controller, record, getState } = deps;

  async function enterCoding(): Promise<FlipOutcome> {
    let name: string | null = null;
    try {
      name = (await getState()).resident?.name ?? null;
    } catch {
      name = null;
    }
    await record.save(name);
    await controller.flip();
    return { kind: "entered_coding" };
  }

  async function toChat(outcome: FlipOutcome): Promise<FlipOutcome> {
    await controller.flip();
    await record.clear();
    return outcome;
  }

  async function leaveCoding(): Promise<FlipOutcome> {
    const saved = await record.load();
    let state: StateResponse;
    try {
      state = await getState();
    } catch (error) {
      if (error instanceof UnauthorizedError) throw error;
      return toChat({ kind: "swap_failed", message: describeError(error) });
    }
    const resident = state.resident?.name ?? null;
    const target = saved.recorded ? saved.model : null;

    if (target === null) {
      return toChat({ kind: "left_as_is", message: leftAsIsMessage(resident) });
    }
    if (!state.models.some((m) => m.name === target)) {
      return toChat({
        kind: "left_as_is",
        message: notInstalledLeftAsIsMessage(resident),
      });
    }
    if (target === resident) {
      return toChat({ kind: "already_resident" });
    }

    try {
      const result = await loadModelRow(target, {
        getState,
        loadModel: deps.loadModel,
        confirm: (reasons) => deps.confirm(reasons, resident),
        onPoll: deps.onPoll,
        sleep: deps.sleep,
        intervalMs: deps.intervalMs,
        maxWaitMs: deps.maxWaitMs,
      });
      if ("cancelled" in result) {
        return { kind: "cancelled" };
      }
      const failure = describeOperationFailure(result.operation);
      if (failure !== null) {
        return toChat({ kind: "swap_failed", message: failure });
      }
      return toChat({ kind: "restored", model: target });
    } catch (error) {
      if (error instanceof UnauthorizedError) throw error;
      return toChat({
        kind: "swap_failed",
        message: describeError(error, target),
      });
    }
  }

  return {
    flip(): Promise<FlipOutcome> {
      return controller.getMode() === "chat" ? enterCoding() : leaveCoding();
    },
  };
}
