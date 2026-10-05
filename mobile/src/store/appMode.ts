/**
 * Phone-side persistence of the app-wide mode (FR49): "chat" (everything the
 * app did before) or "coding". Stored under one key; a missing or unknown
 * value reads as "chat". Imports only the storage port, so bun can test it.
 */

import type { StoragePort } from "./storagePort";

export type AppMode = "chat" | "coding";

export const APP_MODE_KEY = "app_mode";

export interface AppModeStore {
  load(): Promise<AppMode>;
  save(mode: AppMode): Promise<void>;
}

export function createAppModeStore(storage: StoragePort): AppModeStore {
  return {
    async load(): Promise<AppMode> {
      const raw = await storage.getItem(APP_MODE_KEY);
      return raw === "coding" ? "coding" : "chat";
    },
    async save(mode: AppMode): Promise<void> {
      await storage.setItem(APP_MODE_KEY, mode);
    },
  };
}

/**
 * FR52: which model was resident when coding mode was entered, so flipping
 * back can restore it. `{ recorded: false }` means nothing was ever recorded
 * (never entered coding mode, or the key is missing or unreadable);
 * `{ recorded: true, model: null }` means coding mode was entered with no
 * model resident.
 */
export type ChatModelRecord =
  | { recorded: false }
  | { recorded: true; model: string | null };

export const APP_MODE_CHAT_MODEL_KEY = "app_mode_chat_model";

const NONE_VALUE = "none";
const MODEL_PREFIX = "model:";

export interface ChatModelRecordStore {
  load(): Promise<ChatModelRecord>;
  /** Record the resident model name, or null when none was resident. */
  save(model: string | null): Promise<void>;
  clear(): Promise<void>;
}

export function createChatModelRecordStore(
  storage: StoragePort
): ChatModelRecordStore {
  return {
    async load(): Promise<ChatModelRecord> {
      const raw = await storage.getItem(APP_MODE_CHAT_MODEL_KEY);
      if (raw === NONE_VALUE) return { recorded: true, model: null };
      if (raw !== null && raw.startsWith(MODEL_PREFIX) && raw.length > MODEL_PREFIX.length) {
        return { recorded: true, model: raw.slice(MODEL_PREFIX.length) };
      }
      return { recorded: false };
    },
    async save(model: string | null): Promise<void> {
      await storage.setItem(
        APP_MODE_CHAT_MODEL_KEY,
        model === null ? NONE_VALUE : MODEL_PREFIX + model
      );
    },
    async clear(): Promise<void> {
      await storage.removeItem(APP_MODE_CHAT_MODEL_KEY);
    },
  };
}
