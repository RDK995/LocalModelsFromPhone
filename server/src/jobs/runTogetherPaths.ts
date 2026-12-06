/**
 * FR210 (1): a plan's file entry that is several file names written together ("vite.config.ts.src/app.htmlsrc/app.css") is cut
 * apart when known names cover it end to end, else the reply is sent back. Pure: no file system, no mutation of the input.
 * "Known names" are the file entries listed anywhere in the reply (other than the entry itself) plus the paths the job's request names.
 */

import { pathKey, projectPath } from "./projectPath";
import { requestFilePaths } from "./requestPaths";

const ENDING_LIST = [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".json", ".html", ".css", ".svelte", ".vue", ".md", ".toml", ".yaml", ".yml", ".py"];
// Longest first, so ".json" wins over ".js" at one position.
const ENDINGS_LONGEST_FIRST = [...ENDING_LIST].sort((a, b) => b.length - a.length);
const endsWithListedEnding = (s: string): boolean => ENDING_LIST.some((e) => s.endsWith(e));

interface Occurrence {
  name: string;
  start: number;
  end: number;
}

/** Non-overlapping occurrences of known names in the entry, leftmost first and longest first; an occurrence that is the whole entry is dropped. */
function occurrencesIn(entry: string, known: readonly string[]): Occurrence[] {
  const all: Occurrence[] = [];
  for (const name of known) {
    if (name === "" || name === entry) continue;
    for (let at = entry.indexOf(name); at >= 0; at = entry.indexOf(name, at + 1)) all.push({ name, start: at, end: at + name.length });
  }
  all.sort((a, b) => a.start - b.start || b.end - a.end);
  const out: Occurrence[] = [];
  let reach = 0;
  for (const o of all) {
    if (o.start < reach) continue;
    out.push(o);
    reach = o.end;
  }
  return out;
}

/** (b): a folder segment (not the last) holding a listed ending with more text right after it. */
function folderSegmentHasEndingThenText(entry: string): boolean {
  const segments = entry.split("/");
  return segments.slice(0, -1).some((seg) => {
    for (let i = 0; i < seg.length; i++) {
      if (seg[i] !== ".") continue;
      const ending = ENDINGS_LONGEST_FIRST.find((e) => seg.startsWith(e, i));
      if (ending !== undefined && i + ending.length < seg.length) return true;
    }
    return false;
  });
}

/** Whether the entry is several names joined, and the known names that cover it end to end when they do. */
export function judgeEntry(entry: string, known: readonly string[]): { runTogether: boolean; cover?: string[] } {
  const occ = occurrencesIn(entry, known);
  const offBoundary = occ.some((o) => o.start !== 0 && entry[o.start - 1] !== "/");
  const byNames = occ.length >= 2 && offBoundary;
  if (!byNames && !folderSegmentHasEndingThenText(entry)) return { runTogether: false };
  let pos = 0;
  for (let i = 0; i < occ.length; i++) {
    const gap = occ[i].start - pos;
    const sep = entry.slice(pos, occ[i].start);
    if (i === 0 ? gap !== 0 : !(gap === 0 || (gap === 1 && (sep === "." || sep === "/")))) return { runTogether: true };
    pos = occ[i].end;
  }
  if (occ.length < 2 || pos !== entry.length) return { runTogether: true };
  return { runTogether: true, cover: occ.map((o) => o.name) };
}

export interface RunTogetherResult {
  /** The reply to carry on with: the input unchanged unless an entry was cut apart. */
  content: string;
  /** One clause per entry cut apart: `task <n>: "<entry>" -> <name>, <name>`. */
  split: string[];
  /** One reason per entry that could not be cut apart, in task order. */
  reasons: string[];
}

/** FR210 (1): checks every task's files in the reply as the model wrote it. An unparseable reply or one without a tasks array is left to the normal path. */
export function cutRunTogetherPaths(content: string, request?: string): RunTogetherResult {
  const unchanged: RunTogetherResult = { content, split: [], reasons: [] };
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    return unchanged;
  }
  const tasks = (parsed as { tasks?: unknown } | null)?.tasks;
  if (!Array.isArray(tasks)) return unchanged;
  const listed = tasks.map((t) => {
    const files = (t as { files?: unknown } | null)?.files;
    return Array.isArray(files) ? files : [];
  });
  const fromRequest = request === undefined || request === "" ? [] : requestFilePaths(request);
  const split: string[] = [];
  const reasons: string[] = [];
  const nextFiles = listed.map((files) => [...files] as unknown[]);
  tasks.forEach((_t, ti) => {
    const rewritten: unknown[] = [];
    let changed = false;
    for (const entry of listed[ti]) {
      if (typeof entry !== "string") {
        rewritten.push(entry);
        continue;
      }
      const known = new Set<string>(fromRequest);
      for (const other of listed.flat()) {
        if (typeof other !== "string" || other === entry || !endsWithListedEnding(other)) continue;
        const p = projectPath(other);
        known.add(p.ok ? p.path : other);
      }
      const verdict = judgeEntry(entry, [...known]);
      if (!verdict.runTogether) {
        rewritten.push(entry);
      } else if (verdict.cover === undefined) {
        reasons.push(`Task ${ti + 1} lists "${entry}", which looks like several file names joined together; list each file separately.`);
        rewritten.push(entry);
      } else {
        split.push(`task ${ti + 1}: "${entry}" -> ${verdict.cover.join(", ")}`);
        for (const name of verdict.cover) {
          const key = pathKey(name);
          const have = [...listed[ti].filter((f) => f !== entry), ...rewritten].some((f) => typeof f === "string" && pathKey(f) === key);
          if (!have) rewritten.push(name);
        }
        changed = true;
      }
    }
    if (changed) nextFiles[ti] = rewritten;
  });
  if (reasons.length > 0) return { content, split: [], reasons };
  if (split.length === 0) return unchanged;
  const out = {
    ...(parsed as object),
    tasks: tasks.map((t, i) => (nextFiles[i] === undefined || nextFiles[i].length === listed[i].length && nextFiles[i].every((f, k) => f === listed[i][k]) ? t : { ...(t as object), files: nextFiles[i] })),
  };
  return { content: JSON.stringify(out), split, reasons: [] };
}
