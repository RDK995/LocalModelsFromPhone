/**
 * FR200 (1): a red-stage test that names a task file with the wrong JavaScript/TypeScript file ending (`./src/app.js` when the
 * task file is `src/app.ts`) is rewritten to the task file. Pure: it never touches the file system; the project's files are
 * seen only through the injected `exists`. A path that exists, a path that is a task file and a path in a comment are left alone.
 */

import { posix } from "path";
import { projectPath } from "./projectPath";

export interface EndingCorrection {
  before: string;
  after: string;
}

export interface EndingsResult {
  source: string;
  corrections: EndingCorrection[];
  /** The first named path that more than one task file could be meant for (the rule's reason is built in redRules); null when none. */
  ambiguous: { named: string; candidates: string[] } | null;
}

const FAMILY = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"]);
const PATH_PART = /(?<![\w@./-])(\.\/)?((?:[\w@-][\w@.-]*\/)*[\w@-][\w@.-]*\.(?:ts|tsx|js|jsx|mjs|cjs))(?![\w@/-])/g;

interface Edit {
  start: number;
  end: number;
  text: string;
}

/** The string and template literals in code (comments skipped): their body text and where the body starts in `source`. */
function literals(source: string): { body: string; offset: number }[] {
  const found: { body: string; offset: number }[] = [];
  let i = 0;
  while (i < source.length) {
    const c = source[i];
    if (c === "/" && source[i + 1] === "/") {
      const newline = source.indexOf("\n", i);
      i = newline === -1 ? source.length : newline;
    } else if (c === "/" && source[i + 1] === "*") {
      const close = source.indexOf("*/", i + 2);
      i = close === -1 ? source.length : close + 2;
    } else if (c === "'" || c === '"' || c === "`") {
      let k = i + 1;
      while (k < source.length && source[k] !== c) {
        if (source[k] === "\\") k++;
        else if (source[k] === "\n" && c !== "`") break;
        k++;
      }
      const end = Math.min(k, source.length);
      found.push({ body: source.slice(i + 1, end), offset: i + 1 });
      i = Math.min(k + 1, source.length);
    } else {
      i++;
    }
  }
  return found;
}

const partsOf = (path: string): { folder: string; stem: string; ending: string } => {
  const ending = posix.extname(path);
  return { folder: posix.dirname(path), stem: posix.basename(path, ending), ending };
};

export function correctFileEndings(input: {
  testFile: string;
  source: string;
  taskFiles: readonly string[];
  exists: (path: string) => boolean;
}): EndingsResult {
  const { testFile, source } = input;
  const tasks: string[] = [];
  for (const raw of input.taskFiles) {
    const t = projectPath(raw);
    if (t.ok) tasks.push(t.path);
  }
  const taskKeys = new Set(tasks);
  const edits: Edit[] = [];
  const corrections: EndingCorrection[] = [];
  let ambiguous: EndingsResult["ambiguous"] = null;

  for (const lit of literals(source)) {
    PATH_PART.lastIndex = 0;
    for (let m = PATH_PART.exec(lit.body); m !== null; m = PATH_PART.exec(lit.body)) {
      const prefix = m[1] ?? "";
      const named = `${prefix}${m[2]}`;
      const tidy = projectPath(named);
      if (!tidy.ok || taskKeys.has(tidy.path) || input.exists(tidy.path)) continue;
      const me = partsOf(tidy.path);
      if (!FAMILY.has(me.ending)) continue;
      const candidates = tasks.filter((t) => {
        const other = partsOf(t);
        return FAMILY.has(other.ending) && other.ending !== me.ending && other.folder === me.folder && other.stem === me.stem;
      });
      if (candidates.length === 0) continue;
      if (candidates.length > 1) {
        ambiguous ??= { named, candidates };
        continue;
      }
      const after = `${prefix}${candidates[0]}`;
      const start = lit.offset + m.index;
      edits.push({ start, end: start + named.length, text: after });
      if (!corrections.some((c) => c.before === named && c.after === after)) corrections.push({ before: named, after });
    }
  }

  let out = source;
  for (const e of [...edits].sort((x, y) => y.start - x.start)) out = out.slice(0, e.start) + e.text + out.slice(e.end);
  return { source: out, corrections, ambiguous };
}
