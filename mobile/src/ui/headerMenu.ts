/**
 * FR85 (M51zu): the ☰ header menu. Pure logic only: which items each screen
 * shows, and the open / close / select transitions. No react-native import,
 * so bun tests reach it. The screens that render the menu are wired in by a
 * later task.
 */

import type { AppMode } from "./appMode";
import { showProjectsEntry } from "./projectsScreen";

export type HeaderMenuScreen = "conversations" | "chat";

export interface HeaderMenuItem {
  label: string;
  route: string;
  testID: string;
}

export interface HeaderMenuState {
  open: boolean;
}

const PROJECTS_ITEM: HeaderMenuItem = { label: "Projects", route: "/projects", testID: "projects-entry" };
const JOBS_ITEM: HeaderMenuItem = { label: "Jobs", route: "/jobs", testID: "jobs-entry" };
const MODELS_ITEM: HeaderMenuItem = { label: "Models", route: "/models", testID: "models-entry" };
const SETTINGS_ITEM: HeaderMenuItem = { label: "Settings", route: "/settings", testID: "settings-entry" };
const CHATS_ITEM: HeaderMenuItem = { label: "Chats", route: "/conversations", testID: "chats-entry" };

/** The items the ☰ menu shows on a given screen in a given mode, in display order. */
export function headerMenuItems(screen: HeaderMenuScreen, mode: AppMode): HeaderMenuItem[] {
  if (screen === "chat") return [CHATS_ITEM, MODELS_ITEM, SETTINGS_ITEM];
  if (showProjectsEntry(mode)) return [PROJECTS_ITEM, JOBS_ITEM, MODELS_ITEM, SETTINGS_ITEM];
  return [MODELS_ITEM, SETTINGS_ITEM];
}

export const closedMenu: HeaderMenuState = { open: false };

/** The ☰ button. */
export function toggleMenu(state: HeaderMenuState): HeaderMenuState {
  return { open: !state.open };
}

/** Picking an item navigates to its route exactly once and closes the menu. */
export function selectMenuItem(
  _state: HeaderMenuState,
  item: HeaderMenuItem,
  navigate: (route: string) => void,
): HeaderMenuState {
  navigate(item.route);
  return { open: false };
}

/** A tap outside the menu closes it. Never navigates. */
export function dismissMenu(_state: HeaderMenuState): HeaderMenuState {
  return { open: false };
}
