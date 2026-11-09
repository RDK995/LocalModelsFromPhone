/**
 * Lockfile sync helpers (FR176, AC175). Pure functions only: no I/O and no process spawning.
 * They say which manifest is watched, which lockfiles count as a lockfile change, whether the
 * dependency sections of a manifest changed between two copies, and which commands check or
 * sync the lockfile. The job runner wires them in (M63zzzf-T2/T3).
 */

export type LockLanguage = "typescript" | "python";

const TS_DEPENDENCY_SECTIONS = ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"];

/** The manifest whose dependency sections are watched: "package.json" (typescript) / "pyproject.toml" (python). */
export function manifestFile(language: LockLanguage): string {
  return language === "typescript" ? "package.json" : "pyproject.toml";
}

/** Paths that count as "the lockfile changed": typescript ["bun.lock", "bun.lockb"]; python ["uv.lock"]. */
export function lockFiles(language: LockLanguage): string[] {
  return language === "typescript" ? ["bun.lock", "bun.lockb"] : ["uv.lock"];
}

/** The lockfile a successful sync adds to the commit: "bun.lock" / "uv.lock". */
export function lockfileToCommit(language: LockLanguage): string {
  return language === "typescript" ? "bun.lock" : "uv.lock";
}

/** True when the manifest's dependency sections differ between `before` (HEAD's copy, null when absent) and `after` (worktree copy, null when absent). */
export function dependencySectionsChanged(language: LockLanguage, before: string | null, after: string | null): boolean {
  return language === "typescript"
    ? typescriptSectionsChanged(before, after)
    : pythonSectionsChanged(before, after);
}

/** typescript ["bun","install","--frozen-lockfile"]; python ["uv","lock","--check"]. */
export function frozenCheckArgv(language: LockLanguage): string[] {
  return language === "typescript" ? ["bun", "install", "--frozen-lockfile"] : ["uv", "lock", "--check"];
}

/** typescript [["bun","install"]]; python [["uv","lock"],["uv","sync"]] (run in order, stop at the first failure). */
export function syncArgvs(language: LockLanguage): string[][] {
  return language === "typescript"
    ? [["bun", "install"]]
    : [
        ["uv", "lock"],
        ["uv", "sync"]
      ];
}

// ---- TypeScript -----------------------------------------------------------

function typescriptSectionsChanged(before: string | null, after: string | null): boolean {
  const parsedBefore = parseManifest(before);
  const parsedAfter = parseManifest(after);
  if (parsedBefore === undefined || parsedAfter === undefined) return true;
  return TS_DEPENDENCY_SECTIONS.some(
    (section) => canonicalJson(sectionOf(parsedBefore, section)) !== canonicalJson(sectionOf(parsedAfter, section))
  );
}

/** Returns the parsed manifest, `{}` for a null file, or undefined when the text does not parse. */
function parseManifest(text: string | null): Record<string, unknown> | undefined {
  if (text === null) return {};
  try {
    const value: unknown = JSON.parse(text);
    return isPlainObject(value) ? value : {};
  } catch {
    return undefined;
  }
}

function sectionOf(manifest: Record<string, unknown>, section: string): unknown {
  return manifest[section] ?? {};
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** JSON text with object keys sorted at every level, so key order alone never differs. */
function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (isPlainObject(value)) {
    const keys = Object.keys(value).sort();
    return `{${keys.map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

// ---- Python ---------------------------------------------------------------

const PY_PROJECT_ASSIGNMENT = /^(dependencies|optional-dependencies)\s*=/;

function pythonSectionsChanged(before: string | null, after: string | null): boolean {
  return normalisePythonSections(before ?? "") !== normalisePythonSections(after ?? "");
}

/**
 * Collects the watched text of a pyproject.toml: the `dependencies` and `optional-dependencies`
 * assignments inside [project], and every line of [project.optional-dependencies],
 * [dependency-groups] and their sub-tables. Comments and blank lines are dropped.
 */
function normalisePythonSections(text: string): string {
  const lines = text.split(/\r?\n/);
  const kept: string[] = [];
  let table = "";
  let watchingTable = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    const header = tableHeaderName(line);
    if (header !== undefined) {
      table = header;
      watchingTable = isWatchedTable(header);
      if (watchingTable) kept.push(line);
      continue;
    }
    if (watchingTable) {
      if (isKeptLine(line)) kept.push(line);
      continue;
    }
    if (table === "project" && PY_PROJECT_ASSIGNMENT.test(line)) {
      // Follow the value across lines until its brackets close again.
      const statement: string[] = [line];
      let depth = bracketDelta(line);
      let j = i;
      while (depth > 0 && j + 1 < lines.length) {
        j++;
        statement.push(lines[j].trim());
        depth += bracketDelta(lines[j]);
      }
      i = j;
      for (const part of statement) if (isKeptLine(part)) kept.push(part);
    }
  }
  return kept.join("\n");
}

/** A TOML table header is a whole line of the form `[name]` or `[[name]]`; returns the name. */
function tableHeaderName(trimmed: string): string | undefined {
  const match = /^\[\[?\s*([^\]]+?)\s*\]\]?(\s*#.*)?$/.exec(trimmed);
  return match ? match[1].replace(/\s+/g, "") : undefined;
}

function isWatchedTable(name: string): boolean {
  return (
    name === "project.optional-dependencies" ||
    name === "dependency-groups" ||
    name.startsWith("dependency-groups.") ||
    name.startsWith("project.optional-dependencies.")
  );
}

function isKeptLine(trimmed: string): boolean {
  return trimmed !== "" && !trimmed.startsWith("#");
}

/**
 * Net bracket depth change of one line, ignoring brackets inside quoted strings and anything
 * after a comment. Counts [] and {} so inline tables are followed too.
 */
function bracketDelta(line: string): number {
  let depth = 0;
  let quote: string | null = null;
  for (let k = 0; k < line.length; k++) {
    const ch = line[k];
    if (quote !== null) {
      if (ch === "\\" && quote === '"') k++;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === "#") break;
    else if (ch === "[" || ch === "{") depth++;
    else if (ch === "]" || ch === "}") depth--;
  }
  return depth;
}
