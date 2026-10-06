/**
 * Banner and tags for the Conversations screen (FR56, M27c-T2). Pure, so bun
 * tests reach it; the screen only wires it. The chat list shows neither.
 */

import type { StateResponse } from "@shared/api";
import type { AppMode } from "@/ui/appMode";
import { conversationMode, type Conversation } from "@/store/conversationStore";
import { toConversationListView, type ConversationRow } from "@/ui/conversationList";
import { codingSendGate } from "@/ui/codingSendGate";

export const CODING_TAG = "code";

export interface MarkedRow extends ConversationRow {
  tag: typeof CODING_TAG | null;
}

/** Rows as `toConversationListView` builds them, plus the "code" tag on coding conversations. */
export function toMarkedRows(conversations: Conversation[]): MarkedRow[] {
  const modeById = new Map(conversations.map((c) => [c.id, conversationMode(c)]));
  return toConversationListView(conversations).rows.map((row) => ({
    ...row,
    tag: modeById.get(row.id) === "coding" ? CODING_TAG : null,
  }));
}

/** Banner text for a list, from the server state; null state = could not be fetched. */
export function bannerFor(
  mode: AppMode,
  state: Pick<StateResponse, "models" | "resident"> | null
): string | null {
  if (mode !== "coding") return null;
  if (state === null) return "CODING MODE";
  if (codingSendGate(state, "coding").canSend && state.resident) {
    return `CODING MODE · ${state.resident.name}`;
  }
  return "CODING MODE · no coding model loaded";
}

/** Fetches state (coding mode only) and builds the banner; a failure gives the bare banner. */
export async function loadListBanner(
  client: { getState(): Promise<StateResponse> },
  mode: AppMode
): Promise<string | null> {
  if (mode !== "coding") return null;
  try {
    return bannerFor(mode, await client.getState());
  } catch {
    return bannerFor(mode, null);
  }
}
