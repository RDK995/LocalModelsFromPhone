/**
 * FR54/FR55: what tapping a side of the Chat | Coding switch does. A tap names
 * the mode the owner asked for; it flips nothing when the app is already in it.
 * A completed flip lands on the conversation list (FR51); a flip-back
 * cancelled at FR6's warning stays where it was. Pure so bun can test it.
 */

import type { AppMode, AppModeController } from "./appMode";
import type { FlipOutcome, ModeFlipRestore } from "./modeFlipRestore";
import { flipOutcomeMessage } from "./modeSwitchOutcome";

export type FlipDestination = "/conversations";

export function flipDestination(outcome: FlipOutcome): FlipDestination | null {
  return outcome.kind === "cancelled" ? null : "/conversations";
}

export type TapResult =
  | { flipped: false }
  | {
      flipped: true;
      outcome: FlipOutcome;
      message: string | null;
      destination: FlipDestination | null;
    };

/** Rethrows `UnauthorizedError` from the flipper (no result, so no navigation). */
export async function tapModeSwitch(
  controller: AppModeController,
  flipper: ModeFlipRestore,
  target: AppMode
): Promise<TapResult> {
  if (controller.getMode() === target) return { flipped: false };
  const outcome = await flipper.flip();
  return {
    flipped: true,
    outcome,
    message: flipOutcomeMessage(outcome),
    destination: flipDestination(outcome),
  };
}

/** FR51 guard for the chat screen: only a focused chat leaves for the list. */
export function leavesChatForOtherMode(state: {
  belongsToOtherMode: boolean;
  focused: boolean;
}): boolean {
  return state.belongsToOtherMode && state.focused;
}
