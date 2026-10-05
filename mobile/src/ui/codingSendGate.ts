/**
 * Send gate for coding conversations (FR51, M26-T3): determines whether a
 * message can be sent based on whether a coding-list model is resident.
 * Chat-mode conversations are not gated.
 */

import type { StateResponse } from "@shared/api";
import type { AppMode } from "@/ui/appMode";

export const NO_CODING_MODEL_LOADED_MESSAGE =
  "No coding model is loaded. Load one from the coding model list.";

/**
 * Gate function for sending in a conversation. Returns whether send is allowed
 * and a message to display if blocked.
 *
 * - Chat mode: always allows send
 * - Coding mode: allows send only if a resident model is installed and marked
 *   `coding === true`
 */
export function codingSendGate(
  state: Pick<StateResponse, "models" | "resident"> | null,
  conversationMode: AppMode
): { canSend: boolean; message: string | null } {
  // Chat mode is never gated
  if (conversationMode === "chat") {
    return { canSend: true, message: null };
  }

  // Coding mode: check if resident is a coding model
  if (!state || !state.resident) {
    return { canSend: false, message: NO_CODING_MODEL_LOADED_MESSAGE };
  }

  // Look up the resident model in the models list
  const residentModel = state.models.find((m) => m.name === state.resident!.name);
  const isCodingModel = residentModel?.coding === true;

  if (!isCodingModel) {
    return { canSend: false, message: NO_CODING_MODEL_LOADED_MESSAGE };
  }

  return { canSend: true, message: null };
}
