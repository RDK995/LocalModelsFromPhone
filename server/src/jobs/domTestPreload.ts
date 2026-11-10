/**
 * DOM test preload (FR184 (1), (2), (4), component C16). A TypeScript job whose unit tests draw a screen (React DOM or
 * Testing Library imports) needs a simulated page under `bun test`. The server sets that up in the worktree: it lists
 * "./test/happydom.ts" as a [test] preload in bunfig.toml and writes test/happydom.ts (registering happy-dom) when the
 * file is missing. Nothing else changes and no package is installed. A bunfig.toml whose [test] section has a shape
 * this code does not handle is left as it was and reported as not set. needsDomTestPreload tells whether a test
 * source imports one of the screen libraries; comments and plain strings do not count.
 * FR188 (1), (2), (4): setJestDomTypes puts jest-dom matcher types where the type checker sees them (src/jest-dom.d.ts,
 * plus a tsconfig.json include entry when needed); needsJestDomTypes tells whether a test source imports jest-dom.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export const DOM_TEST_PRELOAD_FILE = "test/happydom.ts";
export const DOM_TEST_PRELOAD_SOURCE = 'import { GlobalRegistrator } from "@happy-dom/global-registrator";\n\nGlobalRegistrator.register();\n';

export type DomTestPreloadResult =
  | { kind: "set"; set: string[] }
  | { kind: "unchanged" }
  | { kind: "not_set"; reason: string };

const PRELOAD_ENTRY = "./test/happydom.ts";
const PRELOAD_ENTRY_TEXT = `"${PRELOAD_ENTRY}"`;
const PRELOAD_LINE = `preload = [${PRELOAD_ENTRY_TEXT}]`;
const TEST_TABLE = "[test]";
const ACCEPTED_ENTRIES = [PRELOAD_ENTRY, "test/happydom.ts"];
/** A `preload = [ ... ]` line on one line: quoted entries, optional trailing comma, optional trailing comment. */
const PRELOAD_LIST = /^(\s*preload\s*=\s*)\[(\s*(?:(?:"[^"]*"|'[^']*')(?:\s*,\s*(?:"[^"]*"|'[^']*'))*)?\s*,?\s*)\](\s*(?:#.*)?)$/;

type BunfigPlan = { kind: "write"; content: string } | { kind: "unchanged" } | { kind: "not_set"; reason: string };

/** Decides the bunfig.toml change from its current text (null when the file is missing). Writes nothing. */
function planBunfig(text: string | null): BunfigPlan {
  if (text === null) return { kind: "write", content: `${TEST_TABLE}\n${PRELOAD_LINE}\n` };
  const lines = text.split("\n");
  const firstHeader = lines.findIndex((line) => line.trimStart().startsWith("["));
  const topLevel = firstHeader === -1 ? lines : lines.slice(0, firstHeader);
  if (topLevel.some((line) => /^\s*test(\.|\s*=)/.test(line))) {
    return { kind: "not_set", reason: "bunfig.toml sets test options with dotted keys (test.preload ...)" };
  }
  const testHeaders = lines.flatMap((line, index) => (line.trim() === TEST_TABLE ? [index] : []));
  if (testHeaders.length > 1) return { kind: "not_set", reason: "bunfig.toml has more than one [test] table" };
  if (testHeaders.length === 0) {
    const ensured = text === "" || text.endsWith("\n") ? text : `${text}\n`;
    const blankLine = text === "" ? "" : "\n";
    return { kind: "write", content: `${ensured}${blankLine}${TEST_TABLE}\n${PRELOAD_LINE}\n` };
  }
  const header = testHeaders[0];
  let end = lines.length;
  for (let i = header + 1; i < lines.length; i++) {
    if (lines[i].trimStart().startsWith("[")) {
      end = i;
      break;
    }
  }
  const preloadIndex = lines.findIndex((line, i) => i > header && i < end && /^\s*preload\s*=/.test(line));
  const updated = [...lines];
  if (preloadIndex === -1) {
    updated.splice(header + 1, 0, PRELOAD_LINE);
    return { kind: "write", content: updated.join("\n") };
  }
  const match = PRELOAD_LIST.exec(lines[preloadIndex]);
  if (!match) return { kind: "not_set", reason: "bunfig.toml's [test] preload is not a plain one-line list" };
  const entries = [...match[2].matchAll(/"([^"]*)"|'([^']*)'/g)].map((m) => m[1] ?? m[2]);
  if (entries.some((entry) => ACCEPTED_ENTRIES.includes(entry))) return { kind: "unchanged" };
  const existing = match[2].trim().replace(/,$/, "").trim();
  const inner = existing === "" ? PRELOAD_ENTRY_TEXT : `${existing}, ${PRELOAD_ENTRY_TEXT}`;
  updated[preloadIndex] = `${match[1]}[${inner}]${match[3]}`;
  return { kind: "write", content: updated.join("\n") };
}

/**
 * Sets the worktree up to run unit tests with a simulated page (FR184 (1), (2)). The bunfig.toml decision is made
 * first; when it is not_set nothing is written at all.
 */
export function setDomTestPreload(worktree: string): DomTestPreloadResult {
  const bunfigPath = join(worktree, "bunfig.toml");
  let plan: BunfigPlan;
  try {
    plan = planBunfig(existsSync(bunfigPath) ? readFileSync(bunfigPath, "utf-8") : null);
  } catch {
    return { kind: "not_set", reason: "bunfig.toml cannot be read" };
  }
  if (plan.kind === "not_set") return plan;
  const preloadPath = join(worktree, DOM_TEST_PRELOAD_FILE);
  const writePreload = !existsSync(preloadPath);
  const set: string[] = [];
  if (plan.kind === "write") {
    writeFileSync(bunfigPath, plan.content);
    set.push("bunfig.toml");
  }
  if (writePreload) {
    mkdirSync(dirname(preloadPath), { recursive: true });
    writeFileSync(preloadPath, DOM_TEST_PRELOAD_SOURCE);
    set.push(DOM_TEST_PRELOAD_FILE);
  }
  return set.length === 0 ? { kind: "unchanged" } : { kind: "set", set };
}

export const JEST_DOM_TYPES_FILE = "src/jest-dom.d.ts";
export const JEST_DOM_TYPES_SOURCE = [
  'import type { TestingLibraryMatchers } from "@testing-library/jest-dom/matchers";',
  "",
  'declare module "bun:test" {',
  "  interface Matchers<T = unknown> extends TestingLibraryMatchers<unknown, T> {}",
  "}",
  "",
].join("\n");
/** tsconfig include entries that already cover JEST_DOM_TYPES_FILE. `exclude` and `files` are not read (ignored). */
const COVERING_INCLUDES = new Set(["src", "src/", "./src", "src/**/*", "./src/**/*", "src/**/*.ts", "src/**/*.d.ts", "**/*", "**/*.ts", "src/*", "src/*.ts", "src/jest-dom.d.ts", "./src/jest-dom.d.ts"]);

const isJsonObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((entry) => typeof entry === "string");

/**
 * Puts jest-dom matcher types where the type checker sees them (FR188 (2)). Writes JEST_DOM_TYPES_FILE when it is
 * missing, and appends it to tsconfig.json's include when no entry covers it. An existing file with other content is
 * never overwritten. When the tsconfig is not_set nothing is written at all.
 */
export function setJestDomTypes(worktree: string): DomTestPreloadResult {
  const tsconfigPath = join(worktree, "tsconfig.json");
  if (!existsSync(tsconfigPath)) return { kind: "not_set", reason: "tsconfig.json is missing" };
  let text: string;
  try {
    text = readFileSync(tsconfigPath, "utf-8");
  } catch {
    return { kind: "not_set", reason: "tsconfig.json cannot be read" };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { kind: "not_set", reason: "tsconfig.json does not parse as plain JSON" };
  }
  if (!isJsonObject(parsed)) return { kind: "not_set", reason: "tsconfig.json is not a JSON object" };
  const include: unknown = parsed.include;
  if (include !== undefined && !isStringArray(include)) return { kind: "not_set", reason: "include in tsconfig.json is not a list of strings" };
  const covered = include === undefined || (isStringArray(include) && include.some((entry) => COVERING_INCLUDES.has(entry)));
  const typesPath = join(worktree, JEST_DOM_TYPES_FILE);
  const writeTypes = !existsSync(typesPath);
  if (!writeTypes && covered) return { kind: "unchanged" };
  const set: string[] = [];
  if (writeTypes) {
    mkdirSync(dirname(typesPath), { recursive: true });
    writeFileSync(typesPath, JEST_DOM_TYPES_SOURCE);
    set.push(JEST_DOM_TYPES_FILE);
  }
  if (!covered) {
    parsed.include = [...(isStringArray(include) ? include : []), JEST_DOM_TYPES_FILE];
    writeFileSync(tsconfigPath, JSON.stringify(parsed, null, 2) + "\n");
    set.push("tsconfig.json");
  }
  return set.length === 0 ? { kind: "unchanged" } : { kind: "set", set };
}

type Token = { kind: "word"; value: string } | { kind: "string"; value: string; interpolated: boolean } | { kind: "punct"; value: string };

/**
 * Splits source into words, strings and punctuation. Comments are dropped here, so a commented-out import never
 * reaches the matcher, and a `//` inside a string is part of that string.
 */
function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];
    if (/\s/.test(ch)) {
      i++;
    } else if (ch === "/" && next === "/") {
      const end = source.indexOf("\n", i);
      i = end === -1 ? source.length : end + 1;
    } else if (ch === "/" && next === "*") {
      const end = source.indexOf("*/", i + 2);
      i = end === -1 ? source.length : end + 2;
    } else if (ch === '"' || ch === "'" || ch === "`") {
      let j = i + 1;
      let interpolated = false;
      while (j < source.length && source[j] !== ch) {
        if (source[j] === "\\") {
          j += 2;
          continue;
        }
        if (ch !== "`" && source[j] === "\n") break;
        if (ch === "`" && source[j] === "$" && source[j + 1] === "{") interpolated = true;
        j++;
      }
      tokens.push({ kind: "string", value: source.slice(i + 1, j), interpolated });
      i = j + 1;
    } else if (/[\w$]/.test(ch)) {
      let j = i;
      while (j < source.length && /[\w$]/.test(source[j])) j++;
      tokens.push({ kind: "word", value: source.slice(i, j) });
      i = j;
    } else {
      tokens.push({ kind: "punct", value: ch });
      i++;
    }
  }
  return tokens;
}

/** react-dom, react-dom/<anything>, @testing-library/<name>, or @testing-library/<name>/<anything>. */
function isScreenSpecifier(value: string): boolean {
  return value === "react-dom" || value.startsWith("react-dom/") || /^@testing-library\/[^/]+(\/.*)?$/.test(value);
}

/** jest-dom itself or any of its subpaths (FR188 (3)). */
function isJestDomSpecifier(value: string): boolean {
  return value === "@testing-library/jest-dom" || value.startsWith("@testing-library/jest-dom/");
}

/** True when the source imports react-dom or a Testing Library package (FR184 (1)). Pure: the input is not changed. */
export function needsDomTestPreload(source: string): boolean {
  return importsSpecifier(source, isScreenSpecifier);
}

/** True when the source imports @testing-library/jest-dom (FR188 (3)). Pure: the input is not changed. */
export function needsJestDomTypes(source: string): boolean {
  return importsSpecifier(source, isJestDomSpecifier);
}

/** Shared import matcher: true when an import, require, dynamic import, import-from or export-from names a matching specifier. */
function importsSpecifier(source: string, isWanted: (value: string) => boolean): boolean {
  const tokens = tokenize(source);
  const matches = (token: Token | undefined): boolean => token?.kind === "string" && !token.interpolated && isWanted(token.value);
  const isPunct = (token: Token | undefined, value: string): boolean => token?.kind === "punct" && token.value === value;
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token.kind !== "word") continue;
    if (token.value === "import" && matches(tokens[i + 1])) return true;
    if ((token.value === "import" || token.value === "require") && isPunct(tokens[i + 1], "(") && matches(tokens[i + 2])) return true;
    if (token.value === "import" || token.value === "export") {
      for (let j = i + 1; j < tokens.length; j++) {
        const later = tokens[j];
        if (later.kind === "string" || isPunct(later, ";")) break;
        if (later.kind === "word" && later.value === "from" && tokens[j + 1]?.kind === "string") {
          if (matches(tokens[j + 1])) return true;
          break;
        }
      }
    }
  }
  return false;
}
