/**
 * The server-held step library (FR66/FR67/FR72, component C16): the new step phrases of approved
 * jobs, stored frozen per project at <jobsDir>/step-library/<project>.json. Writes go to a temp
 * file in the same directory and are renamed into place.
 */

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "fs";
import { join } from "path";

export interface StepLibraryEntry {
  phrase: string;
  job: string;
  at: string;
  frozen: true;
  files: Array<{ path: string; sha256: string }>;
}

const dirOf = (jobsDir: string) => join(jobsDir, "step-library");
const fileOf = (jobsDir: string, project: string) => join(dirOf(jobsDir), `${encodeURIComponent(project)}.json`);

export function readServerStepLibrary(jobsDir: string, project: string): StepLibraryEntry[] {
  const file = fileOf(jobsDir, project);
  if (!existsSync(file)) return [];
  try {
    const parsed = JSON.parse(readFileSync(file, "utf-8"));
    return Array.isArray(parsed) ? (parsed as StepLibraryEntry[]) : [];
  } catch {
    return [];
  }
}

/** Adds entries; a phrase already in the library is frozen and is not overwritten. */
export function addToStepLibrary(jobsDir: string, project: string, entries: StepLibraryEntry[]): StepLibraryEntry[] {
  const library = readServerStepLibrary(jobsDir, project);
  for (const entry of entries) {
    if (!library.some((e) => e.phrase === entry.phrase)) library.push(entry);
  }
  mkdirSync(dirOf(jobsDir), { recursive: true });
  const file = fileOf(jobsDir, project);
  const tmpPath = `${file}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tmpPath, JSON.stringify(library, null, 2) + "\n");
  renameSync(tmpPath, file);
  return library;
}
