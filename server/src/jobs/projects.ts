/**
 * Projects registry (FR63, component C16): the projects the phone may start
 * coding jobs in. Read from a JSON file on the Mac (default
 * ~/.phone-models/projects.json), shape
 * {"projects_root": "/abs", "projects": [{"name", "folder", "language", "commands": {...}}]}.
 * A missing file means no projects and the default projects root. The file is
 * re-read each time the list is produced so the result is current.
 */

import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "fs";
import { homedir } from "os";
import { dirname, isAbsolute, join } from "path";
import type { Project } from "@shared/api";

export const DEFAULT_PROJECTS_FILE = join(homedir(), ".phone-models", "projects.json");
export const DEFAULT_PROJECTS_ROOT = join(homedir(), "Projects", "ken-code");

export interface ProjectCommands {
  unit: string;
  typecheck: string;
  lint: string;
  scenarios: string;
  format?: string;
  /** Lint / typecheck of one edited file; `{file}` is replaced by the file's path (FR68). Language defaults apply when absent. */
  lint_file?: string;
  typecheck_file?: string;
}

export interface ProjectEntry {
  name: string;
  folder: string;
  /** Kept as written; anything but typescript/python is refused per entry. */
  language: string;
  commands: ProjectCommands;
}

export interface ProjectsConfig {
  projectsRoot: string;
  projects: ProjectEntry[];
}

const REQUIRED_COMMANDS = ["unit", "typecheck", "lint", "scenarios"] as const;
const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function parseEntry(raw: unknown, index: number): ProjectEntry {
  const where = `projects[${index}]`;
  if (!isObject(raw)) throw new Error(`${where} must be an object`);
  const { name, folder, language, commands } = raw;
  if (typeof name !== "string" || name.trim() === "") throw new Error(`${where} "name" must be a non-empty string`);
  if (typeof folder !== "string" || !isAbsolute(folder)) {
    throw new Error(`${where} "folder" must be an absolute path`);
  }
  if (typeof language !== "string") throw new Error(`${where} "language" must be a string`);
  if (!isObject(commands)) throw new Error(`${where} "commands" must be an object`);
  for (const key of REQUIRED_COMMANDS) {
    if (typeof commands[key] !== "string") throw new Error(`${where} commands."${key}" must be a string`);
  }
  if (commands.format !== undefined && typeof commands.format !== "string") {
    throw new Error(`${where} commands."format" must be a string`);
  }
  for (const key of ["lint_file", "typecheck_file"] as const) {
    if (commands[key] !== undefined && typeof commands[key] !== "string") throw new Error(`${where} commands."${key}" must be a string`);
  }
  return {
    name: name.trim(),
    folder,
    language,
    commands: {
      unit: commands.unit as string,
      typecheck: commands.typecheck as string,
      lint: commands.lint as string,
      scenarios: commands.scenarios as string,
      ...(commands.format === undefined ? {} : { format: commands.format as string }),
      ...(commands.lint_file === undefined ? {} : { lint_file: commands.lint_file as string }),
      ...(commands.typecheck_file === undefined ? {} : { typecheck_file: commands.typecheck_file as string }),
    },
  };
}

function parseConfigText(text: string): ProjectsConfig {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (error) {
    throw new Error(`not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (!isObject(raw)) throw new Error('must be a JSON object like {"projects": [...]}');
  const { projects_root, projects } = raw;
  if (projects_root !== undefined && (typeof projects_root !== "string" || !isAbsolute(projects_root))) {
    throw new Error('"projects_root" must be an absolute path');
  }
  if (!Array.isArray(projects)) throw new Error('"projects" must be an array');
  const entries = projects.map(parseEntry);
  const seen = new Set<string>();
  for (const e of entries) {
    if (seen.has(e.name)) throw new Error(`duplicate project name "${e.name}"`);
    seen.add(e.name);
  }
  return { projectsRoot: projects_root ?? DEFAULT_PROJECTS_ROOT, projects: entries };
}

/** Raw file text, or null when the file does not exist. */
function readText(path: string): string | null {
  try {
    return readFileSync(path, "utf-8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw new Error(`Projects file "${path}": cannot be read: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * @throws {Error} naming the file if it exists but is unreadable or invalid
 */
export function readProjectsConfig(path: string): ProjectsConfig {
  const text = readText(path);
  if (text === null) return { projectsRoot: DEFAULT_PROJECTS_ROOT, projects: [] };
  try {
    return parseConfigText(text);
  } catch (error) {
    throw new Error(`Projects file "${path}": ${error instanceof Error ? error.message : String(error)}`);
  }
}

function isDirectory(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

/** Check each entry now (language, then folder, then git) and report it. */
export function listProjects(entries: ProjectEntry[]): Project[] {
  return entries.map((e): Project => {
    const base = { name: e.name, folder: e.folder, language: e.language };
    const refuse = (reason: "unsupported_language" | "folder_missing" | "not_git_repository", message: string): Project => ({
      ...base,
      state: "refused",
      reason,
      message,
    });
    if (e.language !== "typescript" && e.language !== "python") {
      return refuse("unsupported_language", `Language "${e.language}" is not supported; use typescript or python.`);
    }
    if (!isDirectory(e.folder)) {
      return refuse("folder_missing", `The folder ${e.folder} does not exist.`);
    }
    if (!existsSync(join(e.folder, ".git"))) {
      return refuse("not_git_repository", `The folder ${e.folder} is not a git repository.`);
    }
    return { ...base, state: "ready" };
  });
}

/**
 * Append one entry to the file, keeping all other content. Writes a temp file
 * in the same directory, then renames it over the original.
 * @throws {Error} naming the file if it is invalid or the name already exists
 */
export function appendProject(path: string, entry: ProjectEntry): void {
  const text = readText(path);
  let doc: Record<string, unknown> = { projects: [] };
  if (text !== null) {
    try {
      parseConfigText(text);
      doc = JSON.parse(text) as Record<string, unknown>;
    } catch (error) {
      throw new Error(`Projects file "${path}": ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  const existing = doc.projects as Array<{ name: string }>;
  if (existing.some((p) => p.name === entry.name)) {
    throw new Error(`Projects file "${path}": duplicate project name "${entry.name}"`);
  }
  doc.projects = [...existing, entry];
  mkdirSync(dirname(path), { recursive: true });
  const tmpPath = `${path}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tmpPath, JSON.stringify(doc, null, 2) + "\n");
  renameSync(tmpPath, path);
}
