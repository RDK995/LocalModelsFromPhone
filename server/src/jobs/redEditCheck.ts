/**
 * FR213 (1), (2): what the red check repairs on its own, worked out in memory at edit time, and the per-edit typecheck
 * lines that follow from it. Nothing here writes a file; the red check still makes and reports every repair itself.
 */

import { posix } from "path";
import { pathKey } from "./projectPath";
import { redContentCheck, ruleReason, type MatcherMessageChange } from "./redRules";
import { IMPORT_EXTENSIONS, resolveSpecifier, taskCodeFiles } from "./redTestShape";

export type RedEditHandled = {
  testFile: string;
  /** The bun:test names the red check would add to the import. */
  namesAdded: string[];
  /**
   * Owner Option A 2026-11-12: the bun:test globals bun test supplies at run time because the test has no bun:test import;
   * empty when it has one or when the red check adds the names to a new import line (FR218; then namesAdded covers them).
   */
  globalsSupplied: string[];
  /** Every specifier or path rewrite the red check would make, as it reports it. */
  rewrites: { before: string; after: string }[];
  /** FR239 (2): matcher calls whose message argument the red check drops (original line numbers). */
  messagesDropped?: MatcherMessageChange[];
  /** For a relative specifier: the task code file it names that does not exist yet, else null. */
  taskCodeFileFor: (specifier: string) => string | null;
};

const BUN_TEST_GLOBALS = ["describe", "it", "test", "expect", "beforeEach", "afterEach", "beforeAll", "afterAll", "mock", "spyOn", "jest"];
const BUN_TEST_IMPORT = /\bfrom\s*["']bun:test["']|\brequire\(\s*["']bun:test["']\s*\)|\bimport\s*["']bun:test["']/;

const ENDINGS = [".ts", ".tsx", ".js", ".jsx", ".mts", ".cts"];
const withoutEnding = (p: string): string => {
  const e = posix.extname(p);
  return ENDINGS.includes(e) || IMPORT_EXTENSIONS.includes(e) ? p.slice(0, p.length - e.length) : p;
};

export function redEditRepairs(input: {
  testFile: string;
  source: string;
  taskFiles: readonly string[];
  exists: (path: string) => boolean;
  existingFiles?: ReadonlyMap<string, string>;
  packageName?: string;
  fileOwners?: ReadonlyMap<string, number>;
  laterJobFiles?: ReadonlyMap<string, number>;
  outOfTask?: "certain_only";
}): RedEditHandled {
  const r = redContentCheck(input);
  const missing = taskCodeFiles(input.testFile, input.taskFiles)
    .map((f) => pathKey(f))
    .filter((f) => ENDINGS.includes(posix.extname(f)) && !input.exists(f));
  return {
    testFile: input.testFile,
    namesAdded: r.importsAdded,
    globalsSupplied: r.importsAdded.length > 0 || BUN_TEST_IMPORT.test(input.source) ? [] : BUN_TEST_GLOBALS,
    rewrites: [...(r.pathsCorrected ?? []), ...(r.endingsCorrected ?? []), ...(r.importsCorrected ?? [])],
    ...(r.messagesDropped !== undefined ? { messagesDropped: r.messagesDropped } : {}),
    taskCodeFileFor: (specifier) => {
      if (!specifier.startsWith("./") && !specifier.startsWith("../")) return null;
      const path = resolveSpecifier(input.testFile, specifier);
      if (path === null) return null;
      const base = withoutEnding(path);
      return missing.find((f) => withoutEnding(f) === base || withoutEnding(f) === `${base}/index`) ?? null;
    },
  };
}

const NAME_CODES = /TS(2304|2582|2593)/;
const NAME = /Cannot find name '([^']+)'/;
const MODULE = /Cannot find module '([^']+)'/;
const TOO_MANY_ARGS = /\((\d+),\d+\).*TS2554.*Expected 1 arguments, but got 2/;

export function filterRedTypecheck(output: string, red: RedEditHandled): { remaining: string[]; handledLine: string | null } {
  const remaining: string[] = [];
  const names: string[] = [];
  const supplied: string[] = [];
  const rewrites: { before: string; after: string }[] = [];
  const kept: { specifier: string; file: string }[] = [];
  const messages: MatcherMessageChange[] = [];
  for (const line of output.split("\n")) {
    if (!line.includes(red.testFile)) continue;
    const name = NAME_CODES.test(line) ? NAME.exec(line)?.[1] : undefined;
    if (name !== undefined && red.namesAdded.includes(name)) {
      if (!names.includes(name)) names.push(name);
      continue;
    }
    if (name !== undefined && red.globalsSupplied.includes(name)) {
      if (!supplied.includes(name)) supplied.push(name);
      continue;
    }
    // FR239 (2): an extra argument on a line of a call whose message argument the red check drops.
    const at = TOO_MANY_ARGS.exec(line);
    const dropped = at === null ? undefined : (red.messagesDropped ?? []).find((c) => Number(at[1]) >= c.line && Number(at[1]) <= c.endLine);
    if (dropped !== undefined) {
      if (!messages.includes(dropped)) messages.push(dropped);
      continue;
    }
    const specifier = line.includes("TS2307") ? MODULE.exec(line)?.[1] : undefined;
    if (specifier !== undefined) {
      const rewrite = red.rewrites.find((w) => w.before === specifier);
      if (rewrite !== undefined) {
        if (!rewrites.some((w) => w.before === specifier)) rewrites.push(rewrite);
        continue;
      }
      const file = red.taskCodeFileFor(specifier);
      if (file !== null) {
        if (!kept.some((k) => k.specifier === specifier)) kept.push({ specifier, file });
        continue;
      }
    }
    remaining.push(line);
  }
  if (names.length === 0 && supplied.length === 0 && rewrites.length === 0 && kept.length === 0 && messages.length === 0) return { remaining, handledLine: null };
  const addedNames = red.namesAdded.filter((n) => names.includes(n));
  return {
    remaining,
    handledLine: ruleReason("edit-typecheck-handled", red.testFile, remaining.length === 0, { addedNames, supplied, rewrites, kept, messages }),
  };
}
