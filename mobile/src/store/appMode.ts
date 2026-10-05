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
