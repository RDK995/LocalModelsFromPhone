/**
 * Pure logic of the Ken Code Projects screen (FR63, FR64): who sees the way
 * in, the listed rows, the name check and the load/create calls. No
 * react-native import, so bun tests reach it.
 */

import type { Project } from "@shared/api";
import type { APIClient } from "@/api/client";
import { describeError, PROJECT_INVALID_NAME_MESSAGE } from "@/api/errorMessages";
import { projectRefusalMessage } from "@/api/projectMessages";
import type { AppMode } from "./appMode";

export interface ProjectRow {
  name: string;
  languageLabel: string;
  /** "ready" or the plain-words reason the project is not ready. */
  status: string;
}

export const LANGUAGE_CHOICES = [
  { value: "typescript", label: "TypeScript" },
  { value: "python", label: "Python" },
] as const;

/** Ken-GPT never shows the way in (FR63). */
export function showProjectsEntry(mode: AppMode): boolean {
  return mode === "coding";
}

function languageLabel(language: string): string {
  return LANGUAGE_CHOICES.find((c) => c.value === language)?.label ?? language;
}

export function toProjectRows(projects: Project[]): ProjectRow[] {
  return projects.map((p) => ({
    name: p.name,
    languageLabel: languageLabel(p.language),
    status: p.state === "ready" ? "ready" : projectRefusalMessage(p.reason),
  }));
}

/** null when the name is fine; otherwise the plain sentence. No trimming. */
export function validateProjectName(name: string): string | null {
  return /^[A-Za-z0-9-]{1,64}$/.test(name) ? null : PROJECT_INVALID_NAME_MESSAGE;
}

/**
 * FR91: the one message shown under the name box. The naming sentence waits
 * until the box holds a rule-breaking name or Create was tapped empty;
 * otherwise a server/client refusal (or nothing).
 */
export function projectFormMessage(state: {
  name: string;
  createTappedEmpty: boolean;
  serverError: string | null;
}): string | null {
  if (state.name !== "") {
    return validateProjectName(state.name) !== null ? PROJECT_INVALID_NAME_MESSAGE : state.serverError;
  }
  return state.createTappedEmpty ? PROJECT_INVALID_NAME_MESSAGE : state.serverError;
}

export type LoadProjectsResult =
  | { ok: true; rows: ProjectRow[] }
  | { ok: false; message: string };

export async function loadProjects(
  client: Pick<APIClient, "listProjects">
): Promise<LoadProjectsResult> {
  try {
    return { ok: true, rows: toProjectRows(await client.listProjects()) };
  } catch (e) {
    return { ok: false, message: describeError(e) };
  }
}

export type SubmitProjectResult =
  | { ok: true; project: Extract<Project, { state: "ready" }> }
  | { ok: false; message: string };

export async function submitNewProject(
  client: Pick<APIClient, "createProject">,
  name: string,
  language: (typeof LANGUAGE_CHOICES)[number]["value"]
): Promise<SubmitProjectResult> {
  const invalid = validateProjectName(name);
  if (invalid !== null) return { ok: false, message: invalid };
  try {
    return { ok: true, project: await client.createProject(name, language) };
  } catch (e) {
    return { ok: false, message: describeError(e) };
  }
}
