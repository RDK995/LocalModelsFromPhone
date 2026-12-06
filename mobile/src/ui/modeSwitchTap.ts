/**
 * FR54/FR55: what tapping a side of the Ken-GPT | Ken Code switch does. A tap names
 * the mode the owner asked for; it flips nothing when the app is already in it.
 * A flip never navigates (amended FR55): the app stays on the models screen
 * showing the entered mode, and a flip-back cancelled at FR6's warning stays
 * in coding. Where Back goes afterwards is modelsBack.ts. Pure so bun can test it.
 */

import type { AppMode, AppModeController } from "./appMode";
import type { FlipOutcome, ModeFlipRestore } from "./modeFlipRestore";
import { flipOutcomeMessage } from "./modeSwitchOutcome";

/** A flip happened unless the owner cancelled at FR6's warning. */
export function flipCompleted(outcome: FlipOutcome): boolean {
  return outcome.kind !== "cancelled";
}

export type TapResult =
  | { flipped: false }
  | {
      flipped: true;
      outcome: FlipOutcome;
      message: string | null;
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
  };
}

/** FR51 guard for the chat screen: only a focused chat leaves for the list. */
export function leavesChatForOtherMode(state: {
  belongsToOtherMode: boolean;
  focused: boolean;
}): boolean {
  return state.belongsToOtherMode && state.focused;
}
