/**
 * Which web controls the chat screen shows for a conversation (FR51): a coding
 * conversation has no web-search switch and no deep research. Chat
 * conversations (including ones stored before modes, and none loaded yet)
 * are unchanged.
 */

import type { Conversation } from "@/store/conversationStore";

type ModeCarrier = Pick<Conversation, "mode"> | null | undefined;

export function showsWebSwitch(conversation: ModeCarrier): boolean {
  return conversation?.mode !== "coding";
}

export function showsDeepResearch(conversation: ModeCarrier): boolean {
  return conversation?.mode !== "coding";
}
