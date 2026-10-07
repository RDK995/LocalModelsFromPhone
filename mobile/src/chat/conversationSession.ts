/**
 * Send-in-conversation logic for the chat screen (FR7/FR8), extracted out of
 * `chat.tsx` (a `.tsx` module, which cannot be imported by a bun test) so it
 * can be unit tested directly, the same way `chatController.ts` is.
 *
 * `sendInConversation` builds the message history for a stored conversation
 * (every earlier turn, role and content only, plus the new prompt),
 * persists the prompt, sends that history through `chatController.sendMessage`,
 * and persists the assistant's reply once the send settles.
 *
 * Design decisions this file encodes:
 * - The user's prompt is persisted *before* `sendMessage` is called, and
 *   stays in the conversation even when the send turns out to be blocked
 *   (no resident model). The alternative -- holding it back and handing it
 *   to the caller to put back in the input box -- would need a way to
 *   remove a single message from a conversation, which the store does not
 *   offer, and would leave "was this prompt ever sent" ambiguous on
 *   reopening the conversation later. Kept in the conversation, the
 *   transcript reads exactly like what happened: a prompt with no reply.
 * - Renaming the conversation from the prompt (on its first message) also
 *   happens unconditionally, for the same reason: the prompt is real either
 *   way.
 * - A stream `error` SSE event is turned into a thrown `Error` inside the
 *   `onEvent` callback passed down to `sendMessage`/`client.chat`, the same
 *   trick `chat.tsx` uses today: `client.chat`'s read loop catches it and
 *   calls `onError` with whatever content had already been accumulated,
 *   which is what gets persisted with `status: "error"`.
 * - `client.chat`'s `onComplete`/`onError` are fire-and-forget calls (see
 *   src/api/client.ts's read loop): the persistence they kick off here is
 *   tracked in `pendingPersist` and awaited before `sendInConversation`
 *   returns, so a caller can rely on the store already being updated once it
 *   resolves.
 */

import { NO_MODEL_LOADED_MESSAGE, sendMessage } from "./chatController";
import type { SendMessageCallbacks } from "./chatController";
import type { APIClient, StreamEvent } from "@/api/client";
import type { ChatRequest } from "@shared/api";
import { conversationMode } from "@/store/conversationStore";
import type { ConversationStore, Message, MessageStatus } from "@/store/conversationStore";
import { errorLineFor } from "@/ui/errorReply";
import { finalReplyCount } from "@/ui/replyTokenCounter";
import {
  applyStreamEvent,
  initialStreamAccumulator,
  type StreamAccumulator,
} from "@/ui/streamReducer";

export const BLOCKED_MESSAGE =
  "No model loaded — load one on the Models screen to send.";

const TITLE_MAX_LENGTH = 40;

/** The conversation title set from a prompt: trimmed, and capped at 40 characters. */
export function titleFromPrompt(prompt: string): string {
  const trimmed = prompt.trim();
  return trimmed.length > TITLE_MAX_LENGTH
    ? trimmed.slice(0, TITLE_MAX_LENGTH)
    : trimmed;
}

/**
 * Mints a message id the same way `sendInConversation` does when the caller
 * does not supply one, so the chat screen can pre-mint the ids for the
 * prompt and the in-flight reply (see the `options` parameter below) and
 * reuse them once the send settles.
 */
export function newMessageId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

/**
 * The content sent in history for a stored message. An assistant message with
 * sources carries its source list (title + URL) after the answer, so a
 * follow-up sees what the answer was based on; page text is never stored, so
 * never re-sent (FR23). Messages without sources are sent as stored.
 */
export function historyContent(message: Message): string {
  const sources = message.sources;
  if (message.role !== "assistant" || !sources || sources.length === 0) {
    return message.content;
  }
  const lines = sources.map((s, i) => `[${s.n ?? i + 1}] ${s.title} — ${s.url}`);
  return `${message.content}\n\nSources:\n${lines.join("\n")}`;
}

type StateAndChatClient = Pick<APIClient, "getState" | "chat">;

export interface SendInConversationCallbacks {
  /** The `x-generation-id` header value, as soon as it arrives. */
  onStart?: (generationId: string) => void;
  onEvent: (event: StreamEvent) => void;
  /** Sending was blocked (no resident model); the prompt is still persisted. */
  onBlocked: (message: string) => void;
  onError: (error: Error) => void;
  onUnauthorized: () => void;
  /** The assistant's reply (or lack of one, on error) has been persisted. */
  onComplete: () => void;
  signal?: AbortSignal;
}

/**
 * Send `prompt` in the conversation `conversationId`: persists it, sends the
 * full prior history plus `prompt` to the resident model, and persists the
 * assistant's reply (success, stopped, or error) once the send settles.
 * Resolves once the store is fully updated; outcomes are reported via
 * `callbacks`, not thrown.
 *
 * `options.userMessageId`/`options.assistantMessageId`, when given, are used
 * as the persisted ids for the prompt and the reply (whichever outcome it
 * settles to) instead of freshly minted ones -- so a caller that has already
 * shown the prompt/reply optimistically under those ids (via `newMessageId`)
 * sees the same ids land in the store, rather than a duplicate.
 */
export async function sendInConversation(
  client: StateAndChatClient,
  store: ConversationStore,
  conversationId: string,
  prompt: string,
  callbacks: SendInConversationCallbacks,
  options?: {
    userMessageId?: string;
    assistantMessageId?: string;
    /** Send this one message as a deep research run (M18); never stored on the conversation. */
    deepResearch?: boolean;
    /** Clock for the reply's start/finish times (FR60); defaults to Date.now. Tests inject one. */
    now?: () => number;
  }
): Promise<void> {
  const conversation = await store.get(conversationId);
  if (!conversation) {
    callbacks.onError(new Error(`Conversation not found: ${conversationId}`));
    return;
  }

  // Read once, here: a switch change during the reply applies from the next prompt (FR18).
  // A coding conversation never asks for web search or deep research (FR51),
  // whatever is stored on it or passed in.
  const isCoding = conversationMode(conversation) === "coding";
  const webSearch = !isCoding && conversation.web_search === true;

  const history: ChatRequest["messages"] = conversation.messages.map((m) => ({
    role: m.role,
    content: historyContent(m),
  }));
  history.push({ role: "user", content: prompt });

  const isFirstMessage = conversation.messages.length === 0;
  await store.appendMessage(conversationId, {
    id: options?.userMessageId ?? newMessageId(),
    role: "user",
    content: prompt,
    status: "complete",
  });
  if (isFirstMessage) {
    await store.rename(conversationId, titleFromPrompt(prompt));
  }

  const clock = options?.now ?? Date.now;
  // startedAt/finishedAt/evalCount stay on the accumulator so the finished
  // reply's final count and elapsed seconds are available to save (M29-T3).
  let accumulator: StreamAccumulator = { ...initialStreamAccumulator, startedAt: clock() };
  let doneModel: string | null = null;
  let doneStatus: "complete" | "cancelled" | null = null;
  let doneContext: { used: number; size: number } | null = null;
  let sentModel: string | null = null;
  let pendingPersist: Promise<void> = Promise.resolve();

  function persistReply(status: MessageStatus, errorMessage?: string): void {
    const message: Message = {
      id: options?.assistantMessageId ?? newMessageId(),
      role: "assistant",
      content: accumulator.content,
      status,
      ...(accumulator.thinking ? { thinking: accumulator.thinking } : {}),
      ...(accumulator.steps.length > 0 ? { steps: accumulator.steps } : {}),
      ...(accumulator.sources.length > 0 ? { sources: accumulator.sources } : {}),
      ...(accumulator.research ? { research: accumulator.research } : {}),
      ...(errorMessage ? { error_message: errorMessage } : {}),
      // An error reply saves no exact count (FR60).
      ...(status === "error" ? {} : finalReplyCount(accumulator, clock())),
      ...(doneModel || sentModel ? { model: doneModel ?? sentModel ?? undefined } : {}),
    };
    pendingPersist = store.appendMessage(conversationId, message).then(() => undefined);
    // The context figure follows the latest finished reply; an error or a done
    // without it leaves the saved one unchanged (FR61).
    if (status !== "error" && doneContext) {
      const context = doneContext;
      pendingPersist = pendingPersist.then(() => store.setContext(conversationId, context)).then(() => undefined);
    }
  }

  const innerCallbacks: SendMessageCallbacks = {
    onStart: (generationId) => callbacks.onStart?.(generationId),
    onModelResolved: (model) => {
      sentModel = model;
    },
    onEvent: (event: StreamEvent) => {
      if (event.type === "error") {
        callbacks.onEvent(event);
        // Turned into a thrown Error so client.chat's read loop routes it to
        // onError with whatever content was already accumulated (see the
        // module doc comment).
        throw new Error(`${event.data.code}: ${event.data.message}`);
      }
      if (event.type === "done") {
        doneStatus = event.data.status;
        doneModel = event.data.model || null;
        doneContext = event.data.context ?? null;
        accumulator = applyStreamEvent(accumulator, event, clock());
        callbacks.onEvent(event);
        return;
      }
      accumulator = applyStreamEvent(accumulator, event, clock());
      callbacks.onEvent(event);
    },
    // A deep research block carries its own explanation; the plain no-model
    // block keeps the Models-screen wording.
    onBlocked: (message) =>
      callbacks.onBlocked(
        message === NO_MODEL_LOADED_MESSAGE ? BLOCKED_MESSAGE : message
      ),
    onError: (error) => {
      persistReply("error", errorLineFor(error));
      pendingPersist = pendingPersist.then(() => callbacks.onError(error));
    },
    onUnauthorized: () => callbacks.onUnauthorized(),
    onComplete: () => {
      persistReply(doneStatus === "cancelled" ? "stopped" : "complete");
      pendingPersist = pendingPersist.then(() => callbacks.onComplete());
    },
    web: webSearch,
    ...(!isCoding && options?.deepResearch === true ? { deepResearch: true } : {}),
    signal: callbacks.signal,
  };

  await sendMessage(client, history, innerCallbacks);
  await pendingPersist;
}
