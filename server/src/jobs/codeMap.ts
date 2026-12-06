/**
 * Code map and scenario names of a project folder (FR102, M54). Used by the
 * feature model's questions. Pure file reading: no model is involved here.
 *
 * buildCodeMap lists every file under the folder (sorted by path) and, for
 * source files, the names of their top-level functions, classes and exported
 * items, one file per line, capped at maxChars.
 */

import { readdir, readFile } from "fs/promises";
import { join, extname } from "path";

export const CODE_MAP_MAX_CHARS = 12000;

const SKIP_DIRS = new Set([".git", "node_modules", ".venv", "venv", "__pycache__", "dist", "build", ".ken-code"]);

const TS_JS_EXTS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"]);
const PY_EXT = ".py";

/** Top-level declarations in TypeScript and JavaScript, one per line. */
const TS_JS_PATTERNS: RegExp[] = [
  /^(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/,
  /^(?:export\s+)?(?:default\s+)?(?:abstract\s+)?class\s+([A-Za-z_$][\w$]*)/,
  /^export\s+(?:const|let|var|interface|type|enum)\s+([A-Za-z_$][\w$]*)/,
];

/** Top-level declarations in Python, one per line. */
const PY_PATTERNS: RegExp[] = [/^(?:async\s+)?def\s+([A-Za-z_]\w*)/, /^class\s+([A-Za-z_]\w*)/];

const SCENARIO_LINE = /^\s*Scenario(?: Outline)?:(.*)$/;

/** Every file under the folder as a "/"-separated path relative to it, sorted. Missing or unreadable folders give fewer files, never a throw. */
async function listFiles(folder: string): Promise<string[]> {
  const found: string[] = [];
  async function walk(dir: string, rel: string): Promise<void> {
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (SKIP_DIRS.has(entry.name) || entry.name.startsWith(".")) continue;
        await walk(join(dir, entry.name), `${rel}${entry.name}/`);
      } else if (entry.isFile()) {
        found.push(`${rel}${entry.name}`);
      }
    }
  }
  await walk(folder, "");
  return found.sort();
}

async function readText(folder: string, rel: string): Promise<string | null> {
  try {
    return await readFile(join(folder, rel), "utf8");
  } catch {
    return null;
  }
}

/** Names declared at the top level of a source file, in first-seen order without repeats. */
export function declaredNames(ext: string, text: string): string[] {
  const patterns = TS_JS_EXTS.has(ext) ? TS_JS_PATTERNS : ext === PY_EXT ? PY_PATTERNS : null;
  if (!patterns) return [];
  const names: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    for (const pattern of patterns) {
      const match = pattern.exec(line);
      if (match && !names.includes(match[1])) {
        names.push(match[1]);
        break;
      }
    }
  }
  return names;
}

function moreFilesLine(count: number): string {
  return `... (${count} more files not shown)`;
}

/** Keeps whole lines in order while the result, with its more-files line, stays within maxChars. */
function fitLines(lines: string[], maxChars: number): string {
  const whole = lines.join("\n");
  if (whole.length <= maxChars) return whole;
  const kept: string[] = [];
  let used = 0;
  for (const line of lines) {
    const separator = kept.length === 0 ? 0 : 1;
    const after = lines.length - kept.length - 1;
    const tail = after > 0 ? 1 + moreFilesLine(after).length : 0;
    if (used + separator + line.length + tail > maxChars) break;
    kept.push(line);
    used += separator + line.length;
  }
  const footer = moreFilesLine(lines.length - kept.length);
  const out = [...kept, footer].join("\n");
  return out.length <= maxChars ? out : out.slice(0, maxChars);
}

/** The code map of a project folder: one line per file, with declared names for source files. "" when the folder is missing or empty. */
export async function buildCodeMap(projectFolder: string, maxChars = CODE_MAP_MAX_CHARS): Promise<string> {
  const files = await listFiles(projectFolder);
  const lines: string[] = [];
  for (const rel of files) {
    const names = declaredNames(extname(rel), (await readText(projectFolder, rel)) ?? "");
    lines.push(names.length > 0 ? `${rel}: ${names.join(", ")}` : rel);
  }
  return fitLines(lines, maxChars);
}

/** The text after each `Scenario:` and `Scenario Outline:` line of every `.feature` file, trimmed, in file-path then line order. */
export async function listScenarioNames(projectFolder: string): Promise<string[]> {
  const names: string[] = [];
  for (const rel of await listFiles(projectFolder)) {
    if (extname(rel) !== ".feature") continue;
    const text = (await readText(projectFolder, rel)) ?? "";
    for (const line of text.split(/\r?\n/)) {
      const match = SCENARIO_LINE.exec(line);
      if (match) names.push(match[1].trim());
    }
  }
  return names;
}
