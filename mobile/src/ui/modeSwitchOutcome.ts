/**
 * Maps a mode-flip outcome to the line shown to the owner, or null when the
 * flip needs no explanation (FR52). Pure so bun can test it.
 */

import type { FlipOutcome } from "./modeFlipRestore";

export function flipOutcomeMessage(outcome: FlipOutcome): string | null {
  switch (outcome.kind) {
    case "left_as_is":
    case "swap_failed":
      return outcome.message;
    case "entered_coding":
    case "restored":
    case "already_resident":
    case "cancelled":
      return null;
  }
}
