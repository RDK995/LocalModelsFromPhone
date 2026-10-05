/**
 * Pure flip logic for the app-wide chat/coding mode (FR49). Deliberately
 * takes no server client: flipping only persists the new mode and notifies
 * subscribers; it never loads, unloads or swaps a model. Later milestones
 * hook flip side-effects in via `subscribe`.
 */

import type { AppMode, AppModeStore } from "../store/appMode";

export type { AppMode } from "../store/appMode";

export function flipMode(current: AppMode): AppMode {
  return current === "chat" ? "coding" : "chat";
}

export interface AppModeController {
  /** Loads the persisted mode (default chat) and notifies subscribers. */
  init(): Promise<AppMode>;
  getMode(): AppMode;
  flip(): Promise<AppMode>;
  subscribe(listener: (mode: AppMode) => void): () => void;
}

export function createAppModeController(store: AppModeStore): AppModeController {
  let mode: AppMode = "chat";
  const listeners = new Set<(mode: AppMode) => void>();

  function set(next: AppMode): void {
    mode = next;
    for (const listener of [...listeners]) listener(mode);
  }

  return {
    async init() {
      set(await store.load());
      return mode;
    },
    getMode: () => mode,
    async flip() {
      const next = flipMode(mode);
      set(next);
      await store.save(next);
      return next;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
