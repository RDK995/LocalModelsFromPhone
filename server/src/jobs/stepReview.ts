/**
 * FR78 (B): the project files a job's new step definitions import, so the step-definition reviewer can read what the
 * steps call. Read-only: nothing here writes. Only files inside the worktree are returned; packages are skipped.
 */

import { existsSync, readFileSync, statSync } from "fs";
import { dirname, join, relative, resolve, sep } from "path";

type Language = "typescript" | "python";

/** The longest text of one imported file sent to the reviewer; longer files are cut and marked. */
export const IMPORTED_FILE_CLIP_CHARS = 8000;

export interface ImportedFile {
  path: string;
  content: string;
}

const clipText = (text: string, max: number): string =>
  text.length <= max ? text : `${text.slice(0, max)}\n…[clipped: ${text.length - max} more characters]`;

const insideWorktree = (worktree: string, abs: string): boolean => {
  const root = resolve(worktree);
  const target = resolve(abs);
  return target === root || target.startsWith(root + sep);
};

const isFile = (path: string): boolean => {
  try {
    return existsSync(path) && statSync(path).isFile();
  } catch {
    return false;
  }
};

/** Relative import specifiers in TypeScript/JavaScript text (`from "./x"`, `import "./x"`, `require("./x")`, `import("./x")`). */
function tsSpecifiers(text: string): string[] {
  const out: string[] = [];
  const patterns = [/\bfrom\s*["']([^"']+)["']/g, /\bimport\s*["']([^"']+)["']/g, /\brequire\s*\(\s*["']([^"']+)["']\s*\)/g, /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g];
  for (const re of patterns) for (const m of text.matchAll(re)) out.push(m[1]);
  return out.filter((s) => s.startsWith("."));
}

const TS_EXTENSIONS = [".ts", ".tsx", ".mts", ".js", ".jsx", ".mjs", ".cjs", ".json"];

function resolveTs(spec: string, fromDir: string): string | null {
  const base = resolve(fromDir, spec);
  const bare = base.replace(/\.(js|jsx|mjs|cjs)$/, "");
  const candidates = [base, ...TS_EXTENSIONS.map((e) => base + e), ...(bare !== base ? TS_EXTENSIONS.map((e) => bare + e) : []), ...TS_EXTENSIONS.map((e) => join(base, `index${e}`))];
  return candidates.find(isFile) ?? null;
}

/** Python module references in the text: leading dots, dotted module, and names imported from it. */
function pythonImports(text: string): Array<{ dots: number; module: string; names: string[] }> {
  const out: Array<{ dots: number; module: string; names: string[] }> = [];
  for (const line of text.split("\n")) {
    const from = /^\s*from\s+(\.*)([\w.]*)\s+import\s+(.+)$/.exec(line);
    if (from) {
      const names = from[3].replace(/[()#].*$/, "").split(",").map((n) => n.trim().split(/\s+as\s+/)[0]).filter((n) => /^\w+$/.test(n));
      out.push({ dots: from[1].length, module: from[2], names });
      continue;
    }
    const plain = /^\s*import\s+([\w.,\s]+?)(\s+as\s+\w+)?\s*(#.*)?$/.exec(line);
    if (plain) for (const m of plain[1].split(",").map((s) => s.trim()).filter(Boolean)) out.push({ dots: 0, module: m, names: [] });
  }
  return out;
}

function resolvePython(imp: { dots: number; module: string; names: string[] }, fromDir: string, worktree: string): string[] {
  const roots: string[] = [];
  if (imp.dots > 0) {
    let dir = fromDir;
    for (let i = 1; i < imp.dots; i++) dir = dirname(dir);
    roots.push(dir);
  } else {
    roots.push(fromDir, resolve(worktree));
  }
  const found: string[] = [];
  const modulePath = imp.module === "" ? [] : imp.module.split(".");
  for (const root of roots) {
    const base = join(root, ...modulePath);
    const candidates = [modulePath.length > 0 ? `${base}.py` : "", join(base, "__init__.py")].filter(Boolean);
    // `from pkg import name` may name a submodule.
    for (const n of imp.names) candidates.push(join(base, `${n}.py`));
    for (const c of candidates) if (isFile(c)) found.push(c);
    if (found.length > 0) break;
  }
  return found;
}

/**
 * The project files the given step files import: relative TypeScript/JavaScript imports, and Python modules that resolve to a
 * file in the worktree. Packages, files outside the worktree, and the step files themselves are skipped; each file once,
 * its text clipped to `maxChars`.
 */
export function collectImportedFiles(
  worktree: string,
  language: Language,
  stepFiles: ReadonlyArray<{ path: string; content: string }>,
  maxChars: number = IMPORTED_FILE_CLIP_CHARS
): ImportedFile[] {
  const own = new Set(stepFiles.map((f) => resolve(worktree, f.path)));
  const seen = new Set<string>();
  const out: ImportedFile[] = [];
  for (const f of stepFiles) {
    const fromDir = dirname(resolve(worktree, f.path));
    const resolved: string[] =
      language === "typescript"
        ? tsSpecifiers(f.content).flatMap((s) => resolveTs(s, fromDir) ?? [])
        : pythonImports(f.content).flatMap((i) => resolvePython(i, fromDir, worktree));
    for (const abs of resolved) {
      if (!insideWorktree(worktree, abs) || own.has(abs) || seen.has(abs)) continue;
      const rel = relative(resolve(worktree), abs);
      if (rel.split(sep).some((part) => part === "node_modules" || part === ".venv" || part === ".git")) continue;
      seen.add(abs);
      try {
        out.push({ path: rel.split(sep).join("/"), content: clipText(readFileSync(abs, "utf8"), maxChars) });
      } catch {
        // unreadable: left out
      }
    }
  }
  return out;
}

/**
 * FR83: the project's step-definition files (the code files under features/steps/ for the language) as they were at the job's
 * base commit, read from git so a file the job changes shows only its pre-job form and a file the job adds is not listed.
 * Sorted by path. Empty when the commit has no such files or git cannot read it.
 */
export function readPreJobStepFiles(worktree: string, language: Language, baseCommit: string): ImportedFile[] {
  const ext = language === "typescript" ? ".ts" : ".py";
  const run = (args: string[]): string | null => {
    const r = Bun.spawnSync(["git", ...args], { cwd: worktree, stdout: "pipe", stderr: "ignore", stdin: "ignore" });
    return r.exitCode === 0 ? new TextDecoder().decode(r.stdout) : null;
  };
  const listed = run(["ls-tree", "-r", "--name-only", baseCommit, "--", "features/steps"]);
  if (listed === null) return [];
  const out: ImportedFile[] = [];
  for (const path of listed.split("\n").filter((p) => p.endsWith(ext)).sort()) {
    const content = run(["show", `${baseCommit}:${path}`]);
    if (content !== null) out.push({ path, content });
  }
  return out;
}
