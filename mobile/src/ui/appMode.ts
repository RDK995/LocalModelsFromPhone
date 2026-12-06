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

export interface AppModeBinding {
  /** The mode the app is in right now (seed for a freshly mounted screen). */
  current(): AppMode;
  /**
   * Subscribes a screen's setter and makes sure the persisted mode has been
   * loaded (once per binding). When that load finishes the CURRENT mode is
   * pushed, never the load's own stale result, so a screen mounted after a
   * flip is not reset to the start-up mode (FR54). Returns the unsubscribe.
   */
  mount(setMode: (mode: AppMode) => void): () => void;
}

export function createAppModeBinding(controller: AppModeController): AppModeBinding {
  let initPromise: Promise<AppMode> | null = null;

  return {
    current: () => controller.getMode(),
    mount(setMode) {
      let mounted = true;
      const off = controller.subscribe(setMode);
      if (!initPromise) initPromise = controller.init();
      void initPromise.then(() => {
        if (mounted) setMode(controller.getMode());
      });
      return () => {
        mounted = false;
        off();
      };
    },
  };
}
