/**
 * Pure helpers for FR174: a red-stage test file that crashes while loading is sent
 * back instead of accepted, and bun:test names the file calls but does not import
 * are added to its bun:test import. Nothing calls these yet.
 */

const BUN_UNHANDLED_HEADER = "# Unhandled error between tests";
const BUN_PASS_SUMMARY = /^\s*0 pass\b/m;
const BUN_EXPORT_MISSING = /Export named '.*' not found in module/;
const BUN_CRASH_ERRORS = ["ReferenceError", "TypeError", "SyntaxError"];

const PYTEST_COLLECTION_MARKERS = ["ERROR collecting", "error during collection"];
const PYTEST_CRASH_ERRORS = ["NameError", "SyntaxError", "IndentationError"];

const ERROR_LINE = /^([A-Z][A-Za-z]*Error)(:|$)/;
const DASHES_LINE = /^-+$/;

const JS_TS_FILE = /\.(ts|tsx|js|jsx|mjs|cjs)$/;
// Named bun:test import. Group 1 is "type" for a type-only import; group 2 is the braces contents;
// group 3 is the quote character.
const BUN_TEST_NAMED_IMPORT = /\bimport(\s+type)?\s*\{([^}]*)\}\s*from\s*(["'])bun:test\3;?/g;
// Binding clause of an import: the text between `import` and `from`, without quotes or semicolons.
const IMPORT_BINDING_CLAUSE = /\bimport\s+([^'";]*?)\bfrom\b/g;

export const BUN_TEST_NAMES: readonly string[] = [
  "describe",
  "it",
  "test",
  "expect",
  "beforeEach",
  "afterEach",
  "beforeAll",
  "afterAll",
  "mock",
  "spyOn",
];

function indexOfDashesLine(lines: string[], from: number): number {
  for (let i = from; i < lines.length; i++) {
    if (DASHES_LINE.test(lines[i].trim())) return i;
  }
  return -1;
}

/** The first crashing `# Unhandled error between tests` block's error line, or null. */
function bunCrashLine(output: string): string | null {
  const lines = output.split("\n");
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim() !== BUN_UNHANDLED_HEADER) continue;

    // The block starts after its dashed underline and runs to the next dashed line (or end of output).
    const underline = indexOfDashesLine(lines, i + 1);
    let start = i + 1;
    let end = lines.length;
    if (underline !== -1) {
      start = underline + 1;
      const closing = indexOfDashesLine(lines, underline + 1);
      if (closing !== -1) end = closing;
    }

    for (let j = start; j < end; j++) {
      const trimmed = lines[j].trim();
      const match = ERROR_LINE.exec(trimmed);
      if (match === null) continue;
      const isCrash = BUN_CRASH_ERRORS.includes(match[1]) && !BUN_EXPORT_MISSING.test(trimmed);
      if (isCrash) return trimmed;
      break;
    }
    i = end - 1;
  }
  return null;
}

/** Bun rule: a crashing between-tests block AND a `0 pass` summary line. */
function bunCrashBeforeTests(output: string): string | null {
  const crash = bunCrashLine(output);
  if (crash === null) return null;
  return BUN_PASS_SUMMARY.test(output) ? crash : null;
}

/** Pytest rule: the first error line after a collection marker, if it is a NameError, SyntaxError or IndentationError. */
function pytestCrashBeforeTests(output: string): string | null {
  const lines = output.split("\n");
  const marker = lines.findIndex((line) => PYTEST_COLLECTION_MARKERS.some((m) => line.includes(m)));
  if (marker === -1) return null;

  for (const line of lines.slice(marker + 1)) {
    const cleaned = line.replace(/^E\s+/, "").trim();
    const match = ERROR_LINE.exec(cleaned);
    if (match === null) continue;
    return PYTEST_CRASH_ERRORS.includes(match[1]) ? cleaned : null;
  }
  return null;
}

/**
 * FR174 (1): the error line when a test run's output shows the test file crashed while loading,
 * before any test ran; otherwise null.
 */
export function crashBeforeTests(output: string): string | null {
  return bunCrashBeforeTests(output) ?? pytestCrashBeforeTests(output);
}

/** The plain red-stage rejection reason. */
export function crashReason(testFile: string, errorLine: string): string {
  return `Red stage: ${testFile} crashed before any test ran (${errorLine}). Fix the test file so its tests run and fail on the missing code.`;
}

/** FR174 (2): add bun:test names the file calls but does not import or declare. */
export function addMissingBunTestImports(
  file: string,
  source: string,
): { source: string; added: string[] } {
  const unchanged = { source, added: [] as string[] };
  if (!JS_TS_FILE.test(file)) return unchanged;

  const namedImports = [...source.matchAll(BUN_TEST_NAMED_IMPORT)].filter((m) => m[1] === undefined);
  if (namedImports.length !== 1) return unchanged;
  const importMatch = namedImports[0];
  const entries = importMatch[2]
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry !== "");

  const bound = new Set<string>();
  for (const entry of entries) {
    const alias = /^[$\w]+\s+as\s+([$\w]+)$/.exec(entry);
    bound.add(alias ? alias[1] : entry);
  }
  for (const m of source.matchAll(IMPORT_BINDING_CLAUSE)) {
    if (m.index === importMatch.index) continue;
    for (const word of m[1].match(/[A-Za-z_$][\w$]*/g) ?? []) bound.add(word);
  }

  const added = BUN_TEST_NAMES.filter((name) => {
    if (bound.has(name)) return false;
    if (new RegExp(`\\b(const|let|var|function|class)\\s+${name}\\b`).test(source)) return false;
    return new RegExp(`(?<![.\\w$])${name}(\\s*\\(|\\.[A-Za-z_$][\\w$]*\\s*\\()`).test(source);
  });
  if (added.length === 0) return unchanged;

  // Replace only the braces of the import; every other byte stays the same.
  const matchText = importMatch[0];
  const bracesStart = matchText.indexOf("{");
  const bracesEnd = bracesStart + importMatch[2].length + 2;
  const newBraces = `{ ${[...entries, ...added].join(", ")} }`;
  const rewritten = matchText.slice(0, bracesStart) + newBraces + matchText.slice(bracesEnd);
  const at = importMatch.index ?? 0;
  return {
    source: source.slice(0, at) + rewritten + source.slice(at + matchText.length),
    added,
  };
}

/** Event detail for red_test_imports_added. taskNumber is 1-based. */
export function importsAddedDetail(taskNumber: number, testFile: string, names: string[]): string {
  return `task ${taskNumber}: ${testFile}: added ${names.join(", ")} to its bun:test import`;
}
