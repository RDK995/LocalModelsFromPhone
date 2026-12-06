// FR243 (1), (2): which files a task may not change, which file each failure in a check's output points at, and whether
// the task is BLOCKED (every failure points at an off-limits file). Pure; never throws.
// The only I/O is realpathSync on the project root, to recognise paths printed under the root's resolved (symlink-free) name.
import { realpathSync } from "fs";

export interface OffLimitsContext {
  /** The locked red test (project-relative), when the task has one. */
  lockedRedTest?: string;
  /** Other locked check files. */
  lockedChecks: readonly string[];
  /** Files the task may change. */
  jobFiles: readonly string[];
  /** Files the server wrote (set-up, preload, kit, FR241 files). */
  serverFiles: readonly string[];
}

export type FailureKind = "type" | "syntax" | "import" | "crash" | "assertion" | "lint" | "unknown";
export interface FailurePointer {
  file: string | null;
  kind: FailureKind;
  text: string;
}

const ANSI = /\u001b\[[0-9;]*m/g;

const forwardSlashes = (path: string): string => path.replace(/\\/g, "/").replace(/\/+$/, "");

/** The literal root, plus the symlink-resolved real path of it when that differs (a root that cannot be resolved has none). */
function rootNames(projectRoot: string): string[] {
  const names = [forwardSlashes(projectRoot)];
  try {
    const resolved = forwardSlashes(realpathSync(projectRoot));
    if (resolved !== names[0]) names.push(resolved);
  } catch {
    // The root does not exist (or cannot be read): only the literal name applies.
  }
  return names;
}

function normalisePath(path: string, projectRoot?: string): string {
  let p = path.trim().replace(/\\/g, "/");
  if (projectRoot !== undefined && projectRoot !== "") {
    for (const root of rootNames(projectRoot)) {
      if (p.startsWith(`${root}/`)) {
        p = p.slice(root.length + 1);
        break;
      }
    }
  }
  while (p.startsWith("./")) p = p.slice(2);
  return p;
}

const inNodeModules = (p: string): boolean => /(^|\/)node_modules\//.test(p);

/** True when the project-relative (or absolute under projectRoot) path may not be changed by the task. Off-limits wins over jobFiles. */
export function isOffLimits(path: string, ctx: OffLimitsContext, projectRoot?: string): boolean {
  const p = normalisePath(path, projectRoot);
  const norm = (f: string): string => normalisePath(f, projectRoot);
  if (inNodeModules(p)) return true;
  if (ctx.lockedRedTest !== undefined && norm(ctx.lockedRedTest) === p) return true;
  if (ctx.lockedChecks.some((f) => norm(f) === p)) return true;
  if (ctx.serverFiles.some((f) => norm(f) === p)) return true;
  return !ctx.jobFiles.some((f) => norm(f) === p);
}

const TSC_PAREN = /^(.+?)\((\d+),(\d+)\): error (TS\d+): (.*)$/;
const TSC_DASH = /^(.+?):(\d+):(\d+) - error (TS\d+): (.*)$/;
const TSC_BARE = /^error (TS\d+): (.*)$/;
const LINT_COMPACT = /^(\S+\.[A-Za-z]+):(\d+):(\d+)[:\s]\s*(.*)$/;
const LINT_HEADER = /^(\/?[\w@.\-/\\]+\.(?:[cm]?[jt]sx?|vue|svelte))$/;
const LINT_PROBLEM = /^\s+\d+:\d+\s+(?:error|warning)\s+(.*)$/;
const BUN_HEADER = /^(\S+\.(?:test|spec)\.[cm]?[jt]sx?):$/;
const BUN_ERROR = /^error:\s*(.*)$/;
const FRAME = /^\s*at\s+(?:.*?\()?([^\s()]+?):\d+:\d+\)?\s*$/;
const FILE_IN_TEXT = /[\w@./\\-]+\.(?:[cm]?[jt]sx?|json|toml)\b/g;

function crashKind(message: string, block: string): FailureKind {
  if (/^expect\(/.test(message) || /^\s*(?:Expected|Received)\b/m.test(block)) return "assertion";
  if (/Cannot find (?:module|package)|module not found|Export named .* not found/i.test(message)) return "import";
  if (/SyntaxError|Unexpected|Expected .* but found/i.test(message)) return "syntax";
  return "crash";
}

/** One pointer per distinct failure in a check run's output (tsc, bun test, lint); [] when none is recognised. */
export function failurePointers(output: string, opts?: { projectRoot?: string }): FailurePointer[] {
  const root = opts?.projectRoot;
  const lines = output.replace(ANSI, "").split("\n");
  const found: FailurePointer[] = [];
  const seen = new Set<string>();
  const add = (file: string | null, kind: FailureKind, text: string): void => {
    const key = `${kind}|${file ?? ""}|${text}`;
    if (seen.has(key)) return;
    seen.add(key);
    found.push({ file, kind, text });
  };
  let testFile: string | null = null;
  let lintFile: string | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].replace(/\r$/, "");
    const trimmed = line.trim();
    let m = TSC_PAREN.exec(trimmed) ?? TSC_DASH.exec(trimmed);
    if (m) {
      add(normalisePath(m[1], root), "type", `${m[4]}: ${m[5]}`);
      continue;
    }
    m = TSC_BARE.exec(trimmed);
    if (m) {
      add(/tsconfig\.json/.test(m[2]) ? "tsconfig.json" : null, "type", `${m[1]}: ${m[2]}`);
      continue;
    }
    m = BUN_HEADER.exec(trimmed);
    if (m) {
      testFile = normalisePath(m[1], root);
      lintFile = null;
      continue;
    }
    m = BUN_ERROR.exec(trimmed);
    if (m) {
      const block: string[] = [];
      let j = i + 1;
      for (; j < lines.length && j < i + 25; j++) {
        const next = lines[j].trim();
        if (BUN_ERROR.test(next) || next.startsWith("(fail)") || next.startsWith("(pass)") || BUN_HEADER.test(next)) break;
        block.push(lines[j]);
      }
      i = j - 1;
      const kind = crashKind(m[1], block.join("\n"));
      const frames = block
        .map((l) => FRAME.exec(l)?.[1])
        .filter((f): f is string => f !== undefined)
        .map((f) => normalisePath(f, root));
      const named = (m[1].match(FILE_IN_TEXT) ?? []).map((f) => normalisePath(f, root));
      const fromPath = /from '([^']+)'/.exec(m[1]);
      if (fromPath) named.unshift(normalisePath(fromPath[1], root));
      let file: string | null;
      if (kind === "assertion") file = testFile ?? frames[0] ?? null;
      else {
        const candidates = [...frames, ...named];
        file = candidates.find((c) => !inNodeModules(c)) ?? candidates[0] ?? testFile;
      }
      add(file, kind, m[1]);
      continue;
    }
    m = LINT_COMPACT.exec(trimmed);
    if (m && !/^at\b/.test(trimmed) && !/error TS\d+/.test(trimmed)) {
      add(normalisePath(m[1], root), "lint", m[4]);
      continue;
    }
    if (LINT_HEADER.test(trimmed) && lines[i + 1] !== undefined && LINT_PROBLEM.test(lines[i + 1])) {
      lintFile = normalisePath(trimmed, root);
      continue;
    }
    m = LINT_PROBLEM.exec(line);
    if (m && lintFile !== null) add(lintFile, "lint", m[1]);
  }
  return found;
}

export interface BlockDecision {
  blocked: boolean;
  files: string[];
  pointers: FailurePointer[];
  reason: string;
}

/**
 * FR243 (2): blocked when every failure points at an off-limits file and none at a file the task may change or at no file.
 * An assertion mismatch in the locked red test is ordinary red-green during an attempt; once an attempt has ended
 * (`attemptEnd`) with it still failing, it counts as pointing at the locked test.
 */
export function blockDecision(input: {
  output: string;
  ctx: OffLimitsContext;
  attemptEnd?: boolean;
  projectRoot?: string;
}): BlockDecision {
  const { ctx, projectRoot } = input;
  const pointers = failurePointers(input.output, { projectRoot });
  const notBlocked = (reason: string): BlockDecision => ({ blocked: false, files: [], pointers, reason });
  if (pointers.length === 0) return notBlocked("No failure was recognised.");
  const locked = ctx.lockedRedTest === undefined ? null : normalisePath(ctx.lockedRedTest, projectRoot);
  const files: string[] = [];
  for (const p of pointers) {
    if (p.file === null) return notBlocked("A failure points at no file.");
    const off =
      p.kind === "assertion" && p.file === locked ? input.attemptEnd === true : isOffLimits(p.file, ctx, projectRoot);
    if (!off) return notBlocked(`A failure points at ${p.file}, which the task may change.`);
    if (!files.includes(p.file)) files.push(p.file);
  }
  return { blocked: true, files, pointers, reason: `Every failure points at a file the task may not change: ${files.join(", ")}.` };
}
