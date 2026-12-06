/**
 * Coding-model list (FR50): which installed models are "good for coding" and
 * which one is suggested. Read once at startup from a JSON file on the Mac
 * (default ~/.phone-models/coding-models.json), shape
 * {"models": ["a", "b"], "suggested": "a"}; a missing file means the defaults.
 */

import { readFileSync } from "fs";
import { homedir } from "os";
import { join } from "path";

export interface CodingModelsConfig {
  models: string[];
  suggested: string | null;
}

export const DEFAULT_CODING_MODELS: CodingModelsConfig = {
  models: ["qwen3-coder:30b", "devstral:24b"],
  suggested: "qwen3-coder:30b",
};

export const DEFAULT_CODING_MODELS_FILE = join(homedir(), ".phone-models", "coding-models.json");

/**
 * @throws {Error} if the text is not valid JSON of the expected shape
 */
export function parseCodingModelsConfig(text: string): CodingModelsConfig {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (error) {
    throw new Error(
      `coding models config is not valid JSON: ${error instanceof Error ? error.message : String(error)}`
    );
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new Error('coding models config must be a JSON object like {"models": [...], "suggested": "..."}');
  }
  const { models, suggested } = raw as { models?: unknown; suggested?: unknown };
  if (
    !Array.isArray(models) ||
    !models.every((m) => typeof m === "string" && m.trim() !== "")
  ) {
    throw new Error('coding models config "models" must be an array of non-empty strings');
  }
  const names = (models as string[]).map((m) => m.trim());
  if (suggested === undefined || suggested === null) {
    return { models: names, suggested: null };
  }
  if (typeof suggested !== "string" || !names.includes(suggested.trim())) {
    throw new Error('coding models config "suggested" must be one of "models"');
  }
  return { models: names, suggested: suggested.trim() };
}

/**
 * @throws {Error} if the file exists but is invalid (the server refuses to start)
 */
export function readCodingModelsConfig(path: string): CodingModelsConfig {
  let text: string;
  try {
    text = readFileSync(path, "utf-8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return DEFAULT_CODING_MODELS;
    throw error;
  }
  try {
    return parseCodingModelsConfig(text);
  } catch (error) {
    throw new Error(`Coding models file "${path}": ${error instanceof Error ? error.message : String(error)}`);
  }
}
