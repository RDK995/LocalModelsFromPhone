/**
 * Forgiving search/replace applier (FR68). Pure: text in, text or rejection out.
 *
 * Tiers, stopping at the first that finds any candidate:
 *   1. exact      - `search` occurs verbatim (one hit applies, several are ambiguous)
 *   2. whitespace - same-line-count windows equal after trimming and collapsing
 *                   internal space/tab runs; `replace` is re-indented to the match
 *   3. near       - best normalised similarity (1 - levenshtein / maxLength of the
 *                   whitespace-normalised text) >= threshold and strictly better
 *                   than every other window; `replace` is re-indented
 * Line endings (LF or CRLF) and a trailing newline outside the replaced region are kept.
 */

/** The stated similarity threshold: a near match must score at least 0.9 to apply. */
export const DEFAULT_SIMILARITY_THRESHOLD = 0.9;

export type MatchKind = "exact" | "whitespace" | "near";
export type RejectReason = "empty_search" | "no_match" | "ambiguous";
export type ApplyResult =
  | { ok: true; content: string; match: MatchKind; similarity: number; startLine: number }
  | { ok: false; reason: RejectReason; detail: string; content: string };

const normalizeLine = (line: string): string => line.trim().replace(/[ \t]+/g, " ");

const indentOf = (line: string): string => /^[ \t]*/.exec(line)![0];

/** Levenshtein distance with two rows. */
function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  let cur = new Array<number>(b.length + 1);
  for (let i = 1; i <= a.length; i++) {
    cur[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
      cur[j] = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + cost);
    }
    [prev, cur] = [cur, prev];
  }
  return prev[b.length]!;
}

function similarity(a: string, b: string): number {
  const max = Math.max(a.length, b.length);
  return max === 0 ? 1 : 1 - levenshtein(a, b) / max;
}

/** Shift every non-blank replace line by the indentation difference (window vs search). */
function reindent(lines: string[], searchIndent: string, windowIndent: string): string[] {
  if (searchIndent === windowIndent) return lines;
  if (windowIndent.startsWith(searchIndent)) {
    const add = windowIndent.slice(searchIndent.length);
    return lines.map((l) => (l.trim() === "" ? l : add + l));
  }
  if (searchIndent.startsWith(windowIndent)) {
    const drop = searchIndent.slice(windowIndent.length);
    return lines.map((l) => (l.startsWith(drop) ? l.slice(drop.length) : l));
  }
  return lines;
}

function reject(content: string, reason: RejectReason, detail: string): ApplyResult {
  return { ok: false, reason, detail, content };
}

export function applySearchReplace(
  content: string,
  search: string,
  replace: string,
  opts: { threshold?: number } = {},
): ApplyResult {
  const threshold = opts.threshold ?? DEFAULT_SIMILARITY_THRESHOLD;
  if (search.trim() === "") return reject(content, "empty_search", "search block is empty");

  const crlf = content.includes("\r\n");
  const text = crlf ? content.replace(/\r\n/g, "\n") : content;
  const search0 = search.replace(/\r\n/g, "\n");
  const replace0 = replace.replace(/\r\n/g, "\n");
  const out = (s: string): string => (crlf ? s.replace(/\n/g, "\r\n") : s);

  // Tier 1: exact.
  const hits: number[] = [];
  for (let i = text.indexOf(search0); i !== -1; i = text.indexOf(search0, i + 1)) hits.push(i);
  if (hits.length > 1) {
    return reject(content, "ambiguous", `search block occurs ${hits.length} times verbatim`);
  }
  if (hits.length === 1) {
    const at = hits[0]!;
    const next = text.slice(0, at) + replace0 + text.slice(at + search0.length);
    return {
      ok: true,
      content: out(next),
      match: "exact",
      similarity: 1,
      startLine: text.slice(0, at).split("\n").length,
    };
  }

  // Line windows for the looser tiers.
  const fileLines = text.split("\n");
  const trailingNewline = fileLines.length > 1 && fileLines[fileLines.length - 1] === "";
  if (trailingNewline) fileLines.pop();

  const searchLines = search0.split("\n");
  while (searchLines.length > 0 && searchLines[0]!.trim() === "") searchLines.shift();
  while (searchLines.length > 0 && searchLines[searchLines.length - 1]!.trim() === "") searchLines.pop();
  const n = searchLines.length;
  const normSearch = searchLines.map(normalizeLine);
  const searchIndent = indentOf(searchLines[0]!);

  const replaceLines = replace0 === "" ? [] : replace0.replace(/\n$/, "").split("\n");

  const apply = (start: number, match: MatchKind, score: number): ApplyResult => {
    const shifted = reindent(replaceLines, searchIndent, indentOf(fileLines[start]!));
    const lines = [...fileLines.slice(0, start), ...shifted, ...fileLines.slice(start + n)];
    const next = lines.join("\n") + (trailingNewline ? "\n" : "");
    return { ok: true, content: out(next), match, similarity: score, startLine: start + 1 };
  };

  const last = fileLines.length - n;
  if (last < 0) return reject(content, "no_match", "search block is longer than the file");

  const normFile = fileLines.map(normalizeLine);

  // Tier 2: whitespace-insensitive equality.
  const equal: number[] = [];
  for (let s = 0; s <= last; s++) {
    let same = true;
    for (let k = 0; k < n && same; k++) same = normFile[s + k] === normSearch[k];
    if (same) equal.push(s);
  }
  if (equal.length > 1) {
    return reject(content, "ambiguous", `search block matches ${equal.length} places ignoring whitespace`);
  }
  if (equal.length === 1) return apply(equal[0]!, "whitespace", 1);

  // Tier 3: best similarity. Windows whose length alone caps the score below the
  // best so far are skipped, which bounds the work on large files.
  const target = normSearch.join("\n");
  let best = -1;
  let bestStarts: number[] = [];
  for (let s = 0; s <= last; s++) {
    const win = normFile.slice(s, s + n).join("\n");
    const maxLen = Math.max(win.length, target.length);
    const cap = maxLen === 0 ? 1 : 1 - Math.abs(win.length - target.length) / maxLen;
    if (cap < best) continue;
    const score = similarity(win, target);
    if (score > best) {
      best = score;
      bestStarts = [s];
    } else if (score === best) {
      bestStarts.push(s);
    }
  }
  const shown = best.toFixed(3);
  if (best < threshold) {
    return reject(content, "no_match", `best similarity ${shown} is below threshold ${threshold}`);
  }
  if (bestStarts.length > 1) {
    return reject(content, "ambiguous", `${bestStarts.length} windows tie at similarity ${shown}`);
  }
  return apply(bestStarts[0]!, "near", best);
}
