/**
 * React tsconfig set-up (FR162 (2), component C16). After the owner allowed an npm `react-dom` install in a
 * TypeScript project, the server sets the worktree's root tsconfig.json up for React so the task's .tsx files
 * type-check: compilerOptions.jsx "react-jsx" when no jsx is set, and "DOM" in compilerOptions.lib when lib is
 * a list without dom. Nothing else changes. Only plain JSON is handled; a file that is missing, has comments,
 * or has an unexpected shape is left as it was and reported as not set.
 *
 * FR240 (1), (3): setTsconfigDom adds only the "DOM" lib entry, for a plain TypeScript browser job that has no
 * React. It shares the read/parse/validate and lib steps with setTsconfigForReact, so both behave the same.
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

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

type LoadedTsconfig = {
  path: string;
  text: string;
  parsed: Record<string, unknown>;
  options: Record<string, unknown>;
};

/** Reads and validates the root tsconfig.json; a failure is returned as the not_set result to report. */
function loadTsconfig(worktree: string): LoadedTsconfig | ReactTsconfigResult {
  const path = join(worktree, "tsconfig.json");
  if (!existsSync(path)) return { kind: "not_set", reason: "tsconfig.json is missing" };
  const text = readFileSync(path, "utf-8");
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { kind: "not_set", reason: "tsconfig.json does not parse as plain JSON" };
  }
  if (!isObject(parsed)) return { kind: "not_set", reason: "tsconfig.json is not a JSON object" };
  if (parsed.compilerOptions !== undefined && !isObject(parsed.compilerOptions)) return { kind: "not_set", reason: "compilerOptions in tsconfig.json is not an object" };
  const options: Record<string, unknown> = isObject(parsed.compilerOptions) ? parsed.compilerOptions : {};
  return { path, text, parsed, options };
}

function isLoaded(value: LoadedTsconfig | ReactTsconfigResult): value is LoadedTsconfig {
  return "path" in value;
}

/** Pushes "DOM" onto lib when lib is a list of strings with no dom in any case. Returns whether it did. */
function addDomToLib(options: Record<string, unknown>): boolean {
  const lib = options.lib;
  if (Array.isArray(lib) && lib.every((entry) => typeof entry === "string") && !lib.some((entry) => (entry as string).toLowerCase() === "dom")) {
    lib.push("DOM");
    return true;
  }
  return false;
}

function writeTsconfig(loaded: LoadedTsconfig): void {
  writeFileSync(loaded.path, JSON.stringify(loaded.parsed, null, detectIndent(loaded.text)) + (loaded.text.endsWith("\n") ? "\n" : ""));
}

export function setTsconfigForReact(worktree: string): ReactTsconfigResult {
  const loaded = loadTsconfig(worktree);
  if (!isLoaded(loaded)) return loaded;
  const { options } = loaded;
  const set: string[] = [];
  if (!("jsx" in options)) {
    options.jsx = "react-jsx";
    set.push('compilerOptions.jsx "react-jsx"');
  }
  if (addDomToLib(options)) set.push('compilerOptions.lib +"DOM"');
  if (set.length === 0) return { kind: "unchanged" };
  loaded.parsed.compilerOptions = options;
  writeTsconfig(loaded);
  return { kind: "set", set };
}

export function setTsconfigDom(worktree: string): ReactTsconfigResult {
  const loaded = loadTsconfig(worktree);
  if (!isLoaded(loaded)) return loaded;
  if (!addDomToLib(loaded.options)) return { kind: "unchanged" };
  loaded.parsed.compilerOptions = loaded.options;
  writeTsconfig(loaded);
  return { kind: "set", set: ['compilerOptions.lib +"DOM"'] };
}

/** FR240 (1) (b): the first ".html" path of a task that lists one and no ".tsx" path (a .tsx task keeps the React rule), else null. */
export function htmlOnlyTaskFile(files: readonly string[]): string | null {
  if (files.some((f) => f.endsWith(".tsx"))) return null;
  return files.find((f) => f.endsWith(".html")) ?? null;
}

/** FR240 (2): the typecheck output names a missing browser type (TS2584 'dom', or TS2304 for document, window or an HTML element type). */
export function typecheckAsksForDom(output: string): boolean {
  return output.split("\n").some((line) => /TS2584\b.*'dom'/i.test(line) || /TS2304\b.*Cannot find name '(document|window|HTML\w*Element)'/.test(line));
}
