/**
 * FR55 (amended): a completed mode flip leaves the app on the models screen;
 * going back from there after a flip lands on the entered mode's conversation
 * list, never on a conversation of the other mode open beneath. The models
 * screen wires these pure parts to navigation.
 */

import type { FlipOutcome } from "./modeFlipRestore";
import { flipCompleted } from "./modeSwitchTap";

export type BackTarget = "/conversations";

export interface ModelsVisit {
  /** Records a flip attempt; only a completed one changes where Back goes. */
  noteFlip(outcome: FlipOutcome): void;
  /** The redirect for Back, or null for the default back. Resets once taken so it cannot loop. */
  takeBackTarget(): BackTarget | null;
}

export function createModelsVisit(): ModelsVisit {
  let flipped = false;
  return {
    noteFlip(outcome) {
      if (flipCompleted(outcome)) flipped = true;
    },
    takeBackTarget() {
      if (!flipped) return null;
      flipped = false;
      return "/conversations";
    },
  };
}

export interface StackScreen {
  route: string;
  mode: string | null;
}

/**
 * Model of the navigator for Back from the models screen. `beneath` is the
 * stack under models (bottom first). `target` null pops to the screen beneath;
 * "/conversations" is dismissTo: pop straight to the nearest conversation list
 * without focusing anything in between, or show a fresh one if none is beneath.
 */
export function resolveModelsBack(
  beneath: StackScreen[],
  target: BackTarget | null
): { visible: StackScreen; focused: StackScreen[] } {
  if (target === null) {
    const top = beneath[beneath.length - 1];
    return { visible: top, focused: [top] };
  }
  for (let i = beneath.length - 1; i >= 0; i--) {
    if (beneath[i].route === target) return { visible: beneath[i], focused: [beneath[i]] };
  }
  const fresh: StackScreen = { route: target, mode: null };
  return { visible: fresh, focused: [fresh] };
}
