/**
 * Phone conversation store (C3, FR7/FR8): persists every conversation and
 * its messages on the phone so a brand-new store built over the same
 * `StoragePort` (the proxy for "the app was force-quit and reopened") sees
 * exactly the same data.
 *
 * Ported from `phoneToLocalModel/web/src/conversation-store.ts`, which is
 * synchronous over a single localStorage key. This version is async
 * (AsyncStorage in the app, see ./asyncStorage) and spreads conversations
 * across one storage key per conversation plus a small index key, instead
 * of one envelope holding every conversation. That keeps a single corrupt
 * conversation from taking the whole list down, and keeps rewriting one
 * conversation from having to rewrite every other one's JSON too. The
 * "validate what was loaded, never throw it into the UI" behaviour of the
 * original store is kept: an unparseable or invalid record is dropped, not
 * surfaced as a crash.
 *
 * Field names (`created_at`, `updated_at`, `generation_id`, `last_seq`)
 * match the shape agreed in architecture.md's Data table, not the
 * camelCase of the ported source.
 *
 * Title: new conversations default to "New chat" (`rename` can change it
 * later). This store does not special-case "set the title from the first
 * user message" -- it does not know which appended message is the first
 * user prompt versus a later one restored from disk, and a chat screen
 * calling `appendMessage` does. That decision is left to the caller via
 * `rename`.
 */

import type { SourcesEvent, StepEventData } from "@shared/api";
import type { StoragePort } from "./storagePort";
import type { AppMode } from "./appMode";

export type { StoragePort } from "./storagePort";

export type MessageRole = "user" | "assistant";
export type MessageStatus = "complete" | "stopped" | "error" | "streaming";

export interface Message {
  id: string;
  role: MessageRole;
  content: string;
  thinking?: string;
  model?: string;
  status: MessageStatus;
  generation_id?: string;
  last_seq?: number;
  /** Web steps the reply showed (FR22); absent for replies that did not use the web. */
  steps?: StepEventData[];
  /** Sources list the reply ended with (FR22). */
  sources?: SourcesEvent["items"];
  /** Deep research result (FR36); absent for ordinary replies. */
  research?: { status: "complete" | "partial" | "failed"; elapsed_ms: number; budget_ms: number };
  /** Plain line saying why a reply ended in error (FR45); absent otherwise. */
  error_message?: string;
  /** Final token count shown under the reply (FR60); absent for error replies and replies saved before it existed. */
  eval_count?: number;
  /** Whole seconds the reply took (FR60); saved with `eval_count`. */
  reply_seconds?: number;
}

export interface Conversation {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
  messages: Message[];
  /** Per-conversation web search switch (FR18); absent means off. */
  web_search?: boolean;
  /** Mode this conversation belongs to (FR51); absent (stored before modes) means "chat". */
  mode?: AppMode;
  /** Context window figure of the latest finished reply (FR61); absent until one reports it. */
  context?: { used: number; size: number };
}

/** The mode a conversation belongs to; one stored without a mode is chat's. */
export function conversationMode(conversation: Conversation): AppMode {
  return conversation.mode === "coding" ? "coding" : "chat";
}

export interface ConversationStoreOptions {
  /** Injected clock, defaults to `() => new Date().toISOString()`. */
  now?: () => string;
  /** Injected id generator, defaults to a UUID (or a fallback if `crypto.randomUUID` is unavailable). */
  newId?: () => string;
}

export interface ConversationStore {
  /** All conversations, or only those of `mode` when given (newest first). */
  list(mode?: AppMode): Promise<Conversation[]>;
  get(id: string): Promise<Conversation | null>;
  create(title?: string, options?: { mode?: AppMode }): Promise<Conversation>;
  delete(id: string): Promise<void>;
  appendMessage(conversationId: string, message: Message): Promise<Conversation>;
  updateMessage(
    conversationId: string,
    messageId: string,
    patch: Partial<Message>
  ): Promise<Conversation>;
  rename(conversationId: string, title: string): Promise<Conversation>;
  setWebSearch(conversationId: string, on: boolean): Promise<Conversation>;
  setContext(
    conversationId: string,
    context: { used: number; size: number }
  ): Promise<Conversation>;
}

const DEFAULT_TITLE = "New chat";
const KEY_PREFIX = "phone-models:v1:conversation:";
const INDEX_KEY = "phone-models:v1:conversations-index";

function conversationKey(id: string): string {
  return `${KEY_PREFIX}${id}`;
}

function defaultNow(): string {
  return new Date().toISOString();
}

function defaultNewId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

const MESSAGE_STATUSES: MessageStatus[] = ["complete", "stopped", "error", "streaming"];

const STEP_KINDS = ["search", "read", "continue", "answer_now", "plan", "write", "model"];
const STEP_STATUSES = ["started", "done", "failed", "unavailable"];

function isValidStep(value: unknown): boolean {
  if (value === null || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  if (typeof v.step_id !== "string") return false;
  if (!STEP_KINDS.includes(v.kind as string)) return false;
  if (!STEP_STATUSES.includes(v.status as string)) return false;
  if (v.query !== undefined && typeof v.query !== "string") return false;
  if (v.url !== undefined && typeof v.url !== "string") return false;
  if (v.detail !== undefined && typeof v.detail !== "string") return false;
  return true;
}

function isValidSource(value: unknown): boolean {
  if (value === null || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return typeof v.title === "string" && typeof v.url === "string";
}

function isValidResearch(value: unknown): boolean {
  if (value === null || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    (v.status === "complete" || v.status === "partial" || v.status === "failed") &&
    typeof v.elapsed_ms === "number" &&
    typeof v.budget_ms === "number"
  );
}

function isValidMessage(value: unknown): value is Message {
  if (value === null || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  if (typeof v.id !== "string") return false;
  if (v.role !== "user" && v.role !== "assistant") return false;
  if (typeof v.content !== "string") return false;
  if (!MESSAGE_STATUSES.includes(v.status as MessageStatus)) return false;
  if (v.thinking !== undefined && typeof v.thinking !== "string") return false;
  if (v.model !== undefined && typeof v.model !== "string") return false;
  if (v.generation_id !== undefined && typeof v.generation_id !== "string") return false;
  if (v.last_seq !== undefined && typeof v.last_seq !== "number") return false;
  if (v.steps !== undefined && !(Array.isArray(v.steps) && v.steps.every(isValidStep))) {
    return false;
  }
  if (v.sources !== undefined && !(Array.isArray(v.sources) && v.sources.every(isValidSource))) {
    return false;
  }
  if (v.research !== undefined && !isValidResearch(v.research)) return false;
  if (v.error_message !== undefined && typeof v.error_message !== "string") return false;
  if (v.eval_count !== undefined && typeof v.eval_count !== "number") return false;
  if (v.reply_seconds !== undefined && typeof v.reply_seconds !== "number") return false;
  return true;
}

function isValidContext(value: unknown): boolean {
  if (value === null || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.used === "number" &&
    Number.isFinite(v.used) &&
    v.used >= 0 &&
    typeof v.size === "number" &&
    Number.isFinite(v.size) &&
    v.size > 0
  );
}

function isValidConversation(value: unknown): value is Conversation {
  if (value === null || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  if (typeof v.id !== "string") return false;
  if (typeof v.title !== "string") return false;
  if (typeof v.created_at !== "string") return false;
  if (typeof v.updated_at !== "string") return false;
  if (!Array.isArray(v.messages)) return false;
  if (v.web_search !== undefined && typeof v.web_search !== "boolean") return false;
  if (v.context !== undefined && !isValidContext(v.context)) return false;
  return v.messages.every(isValidMessage);
}

/** Parses `raw` into a valid `Conversation`, or `null` for anything unparseable or malformed. */
function parseConversation(raw: string | null): Conversation | null {
  if (raw === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isValidConversation(parsed)) return null;
  // An unknown stored mode is dropped, so the conversation reads as chat.
  if (parsed.mode !== undefined && parsed.mode !== "chat" && parsed.mode !== "coding") {
    delete parsed.mode;
  }
  return parsed;
}

/** Parses the index into a list of conversation ids, treating anything unparseable or malformed as empty. */
function parseIndex(raw: string | null): string[] {
  if (raw === null) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed) || !parsed.every(id => typeof id === "string")) {
    return [];
  }
  return parsed;
}

export function createConversationStore(
  storage: StoragePort,
  options: ConversationStoreOptions = {}
): ConversationStore {
  const now = options.now ?? defaultNow;
  const newId = options.newId ?? defaultNewId;

  async function readIndex(): Promise<string[]> {
    return parseIndex(await storage.getItem(INDEX_KEY));
  }

  async function writeIndex(ids: string[]): Promise<void> {
    await storage.setItem(INDEX_KEY, JSON.stringify(ids));
  }

  async function readConversation(id: string): Promise<Conversation | null> {
    return parseConversation(await storage.getItem(conversationKey(id)));
  }

  async function writeConversation(conversation: Conversation): Promise<void> {
    await storage.setItem(conversationKey(conversation.id), JSON.stringify(conversation));
  }

  async function requireConversation(id: string): Promise<Conversation> {
    const found = await readConversation(id);
    if (!found) throw new Error(`Conversation not found: ${id}`);
    return found;
  }

  return {
    async list(mode?: AppMode): Promise<Conversation[]> {
      const ids = await readIndex();
      const loaded = await Promise.all(ids.map(id => readConversation(id)));
      const conversations = loaded.filter(
        (c): c is Conversation =>
          c !== null && (mode === undefined || conversationMode(c) === mode)
      );
      return conversations.sort(
        (a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at)
      );
    },

    async get(id: string): Promise<Conversation | null> {
      return readConversation(id);
    },

    async create(title?: string, options?: { mode?: AppMode }): Promise<Conversation> {
      const timestamp = now();
      const conversation: Conversation = {
        id: newId(),
        title: title ?? DEFAULT_TITLE,
        created_at: timestamp,
        updated_at: timestamp,
        messages: [],
        web_search: false,
        ...(options?.mode === "coding" ? { mode: "coding" as const } : {}),
      };

      await writeConversation(conversation);
      const ids = await readIndex();
      await writeIndex([...ids, conversation.id]);

      return conversation;
    },

    async delete(id: string): Promise<void> {
      await storage.removeItem(conversationKey(id));
      const ids = await readIndex();
      await writeIndex(ids.filter(existingId => existingId !== id));
    },

    async appendMessage(conversationId: string, message: Message): Promise<Conversation> {
      const conversation = await requireConversation(conversationId);
      conversation.messages.push(message);
      conversation.updated_at = now();
      await writeConversation(conversation);
      return conversation;
    },

    async updateMessage(
      conversationId: string,
      messageId: string,
      patch: Partial<Message>
    ): Promise<Conversation> {
      const conversation = await requireConversation(conversationId);
      const index = conversation.messages.findIndex(m => m.id === messageId);
      if (index === -1) {
        throw new Error(`Message not found: ${messageId} in conversation ${conversationId}`);
      }
      conversation.messages[index] = { ...conversation.messages[index], ...patch };
      conversation.updated_at = now();
      await writeConversation(conversation);
      return conversation;
    },

    async rename(conversationId: string, title: string): Promise<Conversation> {
      const conversation = await requireConversation(conversationId);
      conversation.title = title;
      conversation.updated_at = now();
      await writeConversation(conversation);
      return conversation;
    },

    async setWebSearch(conversationId: string, on: boolean): Promise<Conversation> {
      const conversation = await requireConversation(conversationId);
      conversation.web_search = on;
      conversation.updated_at = now();
      await writeConversation(conversation);
      return conversation;
    },

    async setContext(
      conversationId: string,
      context: { used: number; size: number }
    ): Promise<Conversation> {
      const conversation = await requireConversation(conversationId);
      conversation.context = { used: context.used, size: context.size };
      await writeConversation(conversation);
      return conversation;
    },
  };
}
