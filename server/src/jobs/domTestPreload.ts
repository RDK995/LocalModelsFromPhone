/**
 * DOM test preload (FR184 (1), (2), (4), component C16). A TypeScript job whose unit tests draw a screen (React DOM or
 * Testing Library imports) needs a simulated page under `bun test`. The server sets that up in the worktree: it lists
 * "./test/happydom.ts" as a [test] preload in bunfig.toml and writes test/happydom.ts (registering happy-dom) when the
 * file is missing. Nothing else changes and no package is installed. A bunfig.toml whose [test] section has a shape
 * this code does not handle is left as it was and reported as not set. needsDomTestPreload tells whether a test
 * source imports one of the screen libraries; comments and plain strings do not count.
 * FR188 (1), (2), (4): setJestDomTypes puts jest-dom matcher types where the type checker sees them (src/jest-dom.d.ts,
 * plus a tsconfig.json include entry when needed); needsJestDomTypes tells whether a test source imports jest-dom.
 * FR209 (1), (2): findPlaywrightSpecs finds the Playwright spec files; setPlaywrightSpecsIgnored lists them in bunfig.toml's [test] pathIgnorePatterns so bun test leaves them to Playwright.
 * FR250 (1): setRtlCleanupPreload lists "./test/rtl-cleanup.ts" in the [test] preload and writes it (an afterEach that calls Testing Library's cleanup), so renders do not pile up across test files.
 * FR203 (1): usesJestDomMatchers also sees jest-dom matcher calls without an import; setJestDomPreload registers the matchers at run time under bun test (test/jest-dom.ts, listed in the [test] preload).
 */

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export const DOM_TEST_PRELOAD_FILE = "test/happydom.ts";
export const DOM_TEST_PRELOAD_SOURCE = 'import { GlobalRegistrator } from "@happy-dom/global-registrator";\n\nGlobalRegistrator.register();\n';

export type DomTestPreloadResult =
  | { kind: "set"; set: string[] }
  | { kind: "unchanged" }
  | { kind: "not_set"; reason: string };

const PRELOAD_ENTRY = "./test/happydom.ts";
const TEST_TABLE = "[test]";
const ACCEPTED_ENTRIES = [PRELOAD_ENTRY, "test/happydom.ts"];
/** A `preload = [ ... ]` line on one line: quoted entries, optional trailing comma, optional trailing comment. */
const PRELOAD_LIST = /^(\s*preload\s*=\s*)\[(\s*(?:(?:"[^"]*"|'[^']*')(?:\s*,\s*(?:"[^"]*"|'[^']*'))*)?\s*,?\s*)\](\s*(?:#.*)?)$/;

type BunfigPlan = { kind: "write"; content: string } | { kind: "unchanged" } | { kind: "not_set"; reason: string };

/** The preload entry a plan adds, the spellings that count as already present, and an entry it is inserted right after. */
type PreloadSpec = { entry: string; accepted: string[]; after?: string[] };
const DOM_SPEC: PreloadSpec = { entry: PRELOAD_ENTRY, accepted: ACCEPTED_ENTRIES };

/** Decides the bunfig.toml change from its current text (null when the file is missing). Writes nothing. */
function planBunfig(text: string | null, spec: PreloadSpec = DOM_SPEC): BunfigPlan {
  const entryText = `"${spec.entry}"`;
  const preloadLine = `preload = [${entryText}]`;
  if (text === null) return { kind: "write", content: `${TEST_TABLE}\n${preloadLine}\n` };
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
    return { kind: "write", content: `${ensured}${blankLine}${TEST_TABLE}\n${preloadLine}\n` };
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
    updated.splice(header + 1, 0, preloadLine);
    return { kind: "write", content: updated.join("\n") };
  }
  const match = PRELOAD_LIST.exec(lines[preloadIndex]);
  if (!match) return { kind: "not_set", reason: "bunfig.toml's [test] preload is not a plain one-line list" };
  const raw = [...match[2].matchAll(/"([^"]*)"|'([^']*)'/g)];
  const entries = raw.map((m) => m[1] ?? m[2]);
  if (entries.some((entry) => spec.accepted.includes(entry))) return { kind: "unchanged" };
  const afterIndex = spec.after ? entries.findIndex((entry) => spec.after!.includes(entry)) : -1;
  if (afterIndex !== -1) {
    const items = raw.map((m) => m[0]);
    items.splice(afterIndex + 1, 0, entryText);
    updated[preloadIndex] = `${match[1]}[${items.join(", ")}]${match[3]}`;
    return { kind: "write", content: updated.join("\n") };
  }
  const existing = match[2].trim().replace(/,$/, "").trim();
  const inner = existing === "" ? entryText : `${existing}, ${entryText}`;
  updated[preloadIndex] = `${match[1]}[${inner}]${match[3]}`;
  return { kind: "write", content: updated.join("\n") };
}

/**
 * Sets the worktree up to run unit tests with a simulated page (FR184 (1), (2)). The bunfig.toml decision is made
 * first; when it is not_set nothing is written at all.
 */
export function setDomTestPreload(worktree: string): DomTestPreloadResult {
  return applyPreload(worktree, DOM_SPEC, DOM_TEST_PRELOAD_FILE, DOM_TEST_PRELOAD_SOURCE);
}

function applyPreload(worktree: string, spec: PreloadSpec, file: string, source: string): DomTestPreloadResult {
  const bunfigPath = join(worktree, "bunfig.toml");
  let plan: BunfigPlan;
  try {
    plan = planBunfig(existsSync(bunfigPath) ? readFileSync(bunfigPath, "utf-8") : null, spec);
  } catch {
    return { kind: "not_set", reason: "bunfig.toml cannot be read" };
  }
  if (plan.kind === "not_set") return plan;
  const preloadPath = join(worktree, file);
  const writePreload = !existsSync(preloadPath);
  const set: string[] = [];
  if (plan.kind === "write") {
    writeFileSync(bunfigPath, plan.content);
    set.push("bunfig.toml");
  }
  if (writePreload) {
    mkdirSync(dirname(preloadPath), { recursive: true });
    writeFileSync(preloadPath, source);
    set.push(file);
  }
  return set.length === 0 ? { kind: "unchanged" } : { kind: "set", set };
}

export const JEST_DOM_PRELOAD_FILE = "test/jest-dom.ts";
export const JEST_DOM_PRELOAD_SOURCE = 'import { expect } from "bun:test";\nimport * as matchers from "@testing-library/jest-dom/matchers";\nexpect.extend(matchers);\n';
const JEST_DOM_SPEC: PreloadSpec = { entry: "./test/jest-dom.ts", accepted: ["./test/jest-dom.ts", "test/jest-dom.ts"], after: ACCEPTED_ENTRIES };

/**
 * Registers jest-dom's matchers at run time under bun test (FR203 (1)): lists "./test/jest-dom.ts" in the [test]
 * preload (right after the happydom entry when there is one, else at the end) and writes test/jest-dom.ts when it is
 * missing. Refuses the same bunfig.toml shapes setDomTestPreload refuses, writing nothing.
 */
export function setJestDomPreload(worktree: string): DomTestPreloadResult {
  return applyPreload(worktree, JEST_DOM_SPEC, JEST_DOM_PRELOAD_FILE, JEST_DOM_PRELOAD_SOURCE);
}

export const RTL_CLEANUP_PRELOAD_FILE = "test/rtl-cleanup.ts";
export const RTL_CLEANUP_PRELOAD_SOURCE = 'import { afterEach } from "bun:test";\nimport { cleanup } from "@testing-library/react";\n\nafterEach(() => {\n  cleanup();\n});\n';
const RTL_CLEANUP_SPEC: PreloadSpec = { entry: "./test/rtl-cleanup.ts", accepted: ["./test/rtl-cleanup.ts", "test/rtl-cleanup.ts"], after: ACCEPTED_ENTRIES };

/**
 * Removes rendered screens after every test under bun test (FR250 (1)): lists "./test/rtl-cleanup.ts" in the [test]
 * preload (right after the happydom entry when there is one, else at the end) and writes test/rtl-cleanup.ts when it is
 * missing. Refuses the same bunfig.toml shapes setDomTestPreload refuses, writing nothing.
 */
export function setRtlCleanupPreload(worktree: string): DomTestPreloadResult {
  return applyPreload(worktree, RTL_CLEANUP_SPEC, RTL_CLEANUP_PRELOAD_FILE, RTL_CLEANUP_PRELOAD_SOURCE);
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

export const JEST_DOM_MATCHERS = [
  "toBeInTheDocument", "toHaveValue", "toHaveTextContent", "toBeVisible", "toBeDisabled", "toBeEnabled", "toHaveAttribute", "toHaveClass",
  "toBeChecked", "toHaveFocus", "toBeEmptyDOMElement", "toContainElement", "toHaveStyle", "toHaveDisplayValue", "toBeRequired", "toBeInvalid",
  "toBeValid", "toHaveFormValues", "toContainHTML", "toHaveAccessibleName", "toHaveAccessibleDescription", "toBePartiallyChecked",
  "toHaveErrorMessage", "toHaveRole", "toHaveSelection",
];

/**
 * True when the source imports jest-dom or calls one of its matchers as `.matcher(` (FR203 (1)). Comments and strings
 * never count. Pure: the input is not changed.
 */
export function usesJestDomMatchers(source: string): boolean {
  if (needsJestDomTypes(source)) return true;
  const tokens = tokenize(source);
  for (let i = 1; i + 1 < tokens.length; i++) {
    const token = tokens[i];
    if (token.kind !== "word" || !JEST_DOM_MATCHERS.includes(token.value)) continue;
    const before = tokens[i - 1];
    const after = tokens[i + 1];
    if (before.kind === "punct" && before.value === "." && after.kind === "punct" && after.value === "(") return true;
  }
  return false;
}

/**
 * FR184 (3), FR188 (3), FR203 (1), FR209 (1)-(3): which test set-up the server writes for a task's test file. `ignorePlaywright`
 * (bunfig.toml pathIgnorePatterns), `domPreload` (happy-dom preload), `jestDomTypes` (types for a jest-dom import), `jestDomMatchers`
 * (the matcher preload) and `matcherTypes` (the matcher preload also writes the types, since the test does not import jest-dom).
 */
export interface TestSetupPlan {
  ignorePlaywright: boolean;
  domPreload: boolean;
  jestDomTypes: boolean;
  jestDomMatchers: boolean;
  matcherTypes: boolean;
}

const NO_TEST_SETUP: TestSetupPlan = { ignorePlaywright: false, domPreload: false, jestDomTypes: false, jestDomMatchers: false, matcherTypes: false };

/**
 * The test set-up for a test file (the decision domPreloadForTest acts on). `testSource` is the file's text, or null when the task has
 * no test file or it cannot be read. Python projects get none. Pure: no I/O.
 */
export function testSetupPlan(input: { language: "python" | "typescript"; testSource: string | null }): TestSetupPlan {
  if (input.language === "python") return { ...NO_TEST_SETUP };
  if (input.testSource === null) return { ...NO_TEST_SETUP, ignorePlaywright: true };
  const source = input.testSource;
  const domPreload = needsDomTestPreload(source);
  const jestDomTypes = needsJestDomTypes(source);
  const jestDomMatchers = usesJestDomMatchers(source);
  return { ignorePlaywright: true, domPreload, jestDomTypes, jestDomMatchers, matcherTypes: jestDomMatchers && !jestDomTypes };
}

/**
 * FR206 (2), FR207 (1): after the worktree is reset (a fresh retry or a split) and the allowed packages are restored, or when the
 * protected red test is written back, the test set-up the reset removed is written again before the first prompt; otherwise none.
 * Pure: no I/O, no worktree, no job mutation.
 */
export function testSetupAfterReset(input: { language: "python" | "typescript"; redTestRestored: boolean; afterReset: boolean; testSource: string | null }): TestSetupPlan {
  if (!input.redTestRestored && !input.afterReset) return { ...NO_TEST_SETUP };
  return testSetupPlan(input);
}

/** FR203 (1) (a): the jest-dom version the server itself uses (server/package.json devDependency), pinned for projects. */
export const JEST_DOM_VERSION = "7.0.1";
export const JEST_DOM_PACKAGE = "@testing-library/jest-dom";
export const jestDomLabel = (): string => `${JEST_DOM_PACKAGE}@${JEST_DOM_VERSION}`;
export const jestDomInstallArgv = (): string[] => ["bun", "add", "--dev", "--exact", jestDomLabel()];

/** True when package.json lists jest-dom in dependencies or devDependencies. Unreadable text lists nothing. */
export function listsJestDom(packageJsonText: string): boolean {
  try {
    const pkg = JSON.parse(packageJsonText);
    return Boolean(pkg?.dependencies?.[JEST_DOM_PACKAGE] ?? pkg?.devDependencies?.[JEST_DOM_PACKAGE]);
  } catch {
    return false;
  }
}

/** @playwright/test itself or any of its subpaths (FR209 (1)). */
function isPlaywrightSpecifier(value: string): boolean {
  return value === "@playwright/test" || value.startsWith("@playwright/test/");
}

const SPEC_FILE_NAME = /\.(?:test|spec)\.(?:ts|tsx|js|jsx|mts|cts|mjs|cjs)$/;

/**
 * Finds the Playwright spec files in a worktree (FR209 (1)): `*.test.<ext>` / `*.spec.<ext>` files whose source imports
 * @playwright/test (or a subpath). node_modules and .git are skipped at any depth; mentions in comments or strings do
 * not count; unreadable files are skipped. Returns worktree-relative, forward-slash paths, sorted. Reads only.
 */
export function findPlaywrightSpecs(worktree: string): string[] {
  const found: string[] = [];
  const walk = (relDir: string): void => {
    let entries;
    try {
      entries = readdirSync(join(worktree, relDir), { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const rel = relDir === "" ? entry.name : `${relDir}/${entry.name}`;
      if (entry.isDirectory()) {
        if (entry.name !== "node_modules" && entry.name !== ".git") walk(rel);
      } else if (entry.isFile() && SPEC_FILE_NAME.test(entry.name)) {
        try {
          if (importsSpecifier(readFileSync(join(worktree, rel), "utf-8"), isPlaywrightSpecifier)) found.push(rel);
        } catch {
          // unreadable file: skipped
        }
      }
    }
  };
  walk("");
  return found.sort();
}

export type PlaywrightIgnoreResult =
  | { kind: "none" }
  | { kind: "set"; paths: string[] }
  | { kind: "unchanged" }
  | { kind: "not_set"; reason: string };

type IgnorePlan = { kind: "write"; content: string; added: string[] } | { kind: "unchanged" } | { kind: "not_set"; reason: string };

/** A `pathIgnorePatterns = [ ... ]` line on one line: quoted entries, optional trailing comma, optional trailing comment. */
const IGNORE_LIST = /^(\s*pathIgnorePatterns\s*=\s*)\[(\s*(?:(?:"[^"]*"|'[^']*')(?:\s*,\s*(?:"[^"]*"|'[^']*'))*)?\s*,?\s*)\](\s*(?:#.*)?)$/;

const samePath = (a: string, b: string): boolean => a.replace(/^\.\//, "") === b.replace(/^\.\//, "");

/** Decides the bunfig.toml change that lists the spec paths in [test] pathIgnorePatterns (null text: file missing). Writes nothing. */
function planPathIgnore(text: string | null, paths: string[]): IgnorePlan {
  const quote = (list: string[]): string => list.map((p) => `"${p}"`).join(", ");
  if (text === null) return { kind: "write", content: `${TEST_TABLE}\npathIgnorePatterns = [${quote(paths)}]\n`, added: paths };
  const lines = text.split("\n");
  const firstHeader = lines.findIndex((line) => line.trimStart().startsWith("["));
  const topLevel = firstHeader === -1 ? lines : lines.slice(0, firstHeader);
  if (topLevel.some((line) => /^\s*test(\.|\s*=)/.test(line))) {
    return { kind: "not_set", reason: "bunfig.toml sets test options with dotted keys (test.preload ...)" };
  }
  const testHeaders = lines.flatMap((line, index) => (line.trim() === TEST_TABLE ? [index] : []));
  if (testHeaders.length > 1) return { kind: "not_set", reason: "bunfig.toml has more than one [test] table" };
  const newLine = `pathIgnorePatterns = [${quote(paths)}]`;
  if (testHeaders.length === 0) {
    const ensured = text === "" || text.endsWith("\n") ? text : `${text}\n`;
    const blankLine = text === "" ? "" : "\n";
    return { kind: "write", content: `${ensured}${blankLine}${TEST_TABLE}\n${newLine}\n`, added: paths };
  }
  const header = testHeaders[0];
  let end = lines.length;
  for (let i = header + 1; i < lines.length; i++) {
    if (lines[i].trimStart().startsWith("[")) {
      end = i;
      break;
    }
  }
  const ignoreIndex = lines.findIndex((line, i) => i > header && i < end && /^\s*pathIgnorePatterns\s*=/.test(line));
  const updated = [...lines];
  if (ignoreIndex === -1) {
    updated.splice(header + 1, 0, newLine);
    return { kind: "write", content: updated.join("\n"), added: paths };
  }
  const match = IGNORE_LIST.exec(lines[ignoreIndex]);
  if (!match) return { kind: "not_set", reason: "bunfig.toml's [test] pathIgnorePatterns is not a plain one-line list" };
  const entries = [...match[2].matchAll(/"([^"]*)"|'([^']*)'/g)].map((m) => m[1] ?? m[2]);
  const added = paths.filter((p) => !entries.some((entry) => samePath(entry, p)));
  if (added.length === 0) return { kind: "unchanged" };
  const existing = match[2].trim().replace(/,$/, "").trim();
  const inner = existing === "" ? quote(added) : `${existing}, ${quote(added)}`;
  updated[ignoreIndex] = `${match[1]}[${inner}]${match[3]}`;
  return { kind: "write", content: updated.join("\n"), added };
}

/**
 * Keeps the worktree's Playwright specs out of bun test (FR209 (2)): lists them in bunfig.toml's [test]
 * pathIgnorePatterns. Nothing is written when there is no spec, when all are already listed, or when the bunfig.toml
 * has a shape this code does not handle (not_set).
 */
export function setPlaywrightSpecsIgnored(worktree: string): PlaywrightIgnoreResult {
  const specs = findPlaywrightSpecs(worktree);
  if (specs.length === 0) return { kind: "none" };
  const bunfigPath = join(worktree, "bunfig.toml");
  let plan: IgnorePlan;
  try {
    plan = planPathIgnore(existsSync(bunfigPath) ? readFileSync(bunfigPath, "utf-8") : null, specs);
  } catch {
    return { kind: "not_set", reason: "bunfig.toml cannot be read" };
  }
  if (plan.kind === "not_set" || plan.kind === "unchanged") return plan;
  writeFileSync(bunfigPath, plan.content);
  return { kind: "set", paths: plan.added };
}
