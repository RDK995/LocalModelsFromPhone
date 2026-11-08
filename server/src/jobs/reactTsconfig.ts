/**
 * React tsconfig set-up (FR162 (2), component C16). After the owner allowed an npm `react-dom` install in a
 * TypeScript project, the server sets the worktree's root tsconfig.json up for React so the task's .tsx files
 * type-check: compilerOptions.jsx "react-jsx" when no jsx is set, and "DOM" in compilerOptions.lib when lib is
 * a list without dom. Nothing else changes. Only plain JSON is handled; a file that is missing, has comments,
 * or has an unexpected shape is left as it was and reported as not set.
 */

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export type ReactTsconfigResult =
  | { kind: "set"; set: string[] }
  | { kind: "unchanged" }
  | { kind: "not_set"; reason: string };

/** The file's own indentation: a tab, else the leading spaces of the first indented line, else 2 spaces. */
function detectIndent(text: string): string | number {
  const match = /^([ \t]+)\S/m.exec(text);
  if (!match) return 2;
  return match[1].startsWith("\t") ? "\t" : match[1].length;
}

export function setTsconfigForReact(worktree: string): ReactTsconfigResult {
  const path = join(worktree, "tsconfig.json");
  if (!existsSync(path)) return { kind: "not_set", reason: "tsconfig.json is missing" };
  const text = readFileSync(path, "utf-8");
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { kind: "not_set", reason: "tsconfig.json does not parse as plain JSON" };
  }
  const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
  if (!isObject(parsed)) return { kind: "not_set", reason: "tsconfig.json is not a JSON object" };
  if (parsed.compilerOptions !== undefined && !isObject(parsed.compilerOptions)) return { kind: "not_set", reason: "compilerOptions in tsconfig.json is not an object" };
  const options: Record<string, unknown> = isObject(parsed.compilerOptions) ? parsed.compilerOptions : {};
  const set: string[] = [];
  if (!("jsx" in options)) {
    options.jsx = "react-jsx";
    set.push('compilerOptions.jsx "react-jsx"');
  }
  const lib = options.lib;
  if (Array.isArray(lib) && lib.every((entry) => typeof entry === "string") && !lib.some((entry) => (entry as string).toLowerCase() === "dom")) {
    lib.push("DOM");
    set.push('compilerOptions.lib +"DOM"');
  }
  if (set.length === 0) return { kind: "unchanged" };
  parsed.compilerOptions = options;
  writeFileSync(path, JSON.stringify(parsed, null, detectIndent(text)) + (text.endsWith("\n") ? "\n" : ""));
  return { kind: "set", set };
}
