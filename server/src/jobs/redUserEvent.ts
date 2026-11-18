/**
 * FR253 (1): `@testing-library/user-event` (v14) calls return promises, so a test that reads the DOM straight after
 * `user.click(button);` sees nothing. Each floating call in a JS/TS test file gets `await ` and the enclosing `test()` / `it()`
 * callback is made `async`. Pure: it never touches the file system. A call that cannot be awaited with certainty rewrites
 * nothing and is reported as uncertain, so the red stage can turn the test down.
 */
import { codeMask } from "./redRootRender";

export interface UserEventResult {
  source: string;
  /** One "line N" description per awaited call. */
  awaited: string[];
  /** Set when a call could not be awaited with certainty; nothing was rewritten then. */
  uncertain: string | null;
}

const METHODS = "click|dblClick|tripleClick|type|keyboard|clear|selectOptions|deselectOptions|upload|hover|unhover|tab|paste|pointer";
const lineOf = (source: string, pos: number): number => source.slice(0, pos).split("\n").length;
const esc = (name: string): string => name.replace(/\$/g, "\\$");

interface Fn {
  /** Where the function expression starts (its `async`, `function` keyword or parameter list). */
  start: number;
  isAsync: boolean;
  bodyStart: number;
  bodyEnd: number;
}

/** Index of the bracket matching the one at `open`, or -1. */
function matching(source: string, mask: boolean[], open: number): number {
  const o = source[open];
  const c = o === "(" ? ")" : o === "{" ? "}" : "]";
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (!mask[i]) continue;
    if (source[i] === o) depth++;
    else if (source[i] === c && --depth === 0) return i;
  }
  return -1;
}

/** Where a function starting at `pos` really starts: at its `async` keyword when it has one. */
function withAsync(source: string, pos: number): { start: number; isAsync: boolean } {
  const m = /(?:^|[^\w$.])(async\s+)$/.exec(source.slice(Math.max(0, pos - 12), pos));
  return m === null ? { start: pos, isAsync: false } : { start: pos - m[1].length, isAsync: true };
}

/** Every function with a body (arrow or `function`) in the file. */
function functionsOf(source: string, mask: boolean[]): Fn[] {
  const fns: Fn[] = [];
  for (const m of source.matchAll(/\bfunction\b\s*\*?\s*[\w$]*\s*\(/g)) {
    if (!mask[m.index]) continue;
    const paramsEnd = matching(source, mask, m.index + m[0].length - 1);
    if (paramsEnd === -1) continue;
    let open = -1;
    for (let i = paramsEnd + 1; i < source.length; i++) {
      if (mask[i] && source[i] === "{") {
        open = i;
        break;
      }
    }
    const close = open === -1 ? -1 : matching(source, mask, open);
    if (close === -1) continue;
    fns.push({ ...withAsync(source, m.index), bodyStart: open, bodyEnd: close });
  }
  for (const m of source.matchAll(/=>/g)) {
    if (!mask[m.index]) continue;
    let k = m.index - 1;
    for (; k >= 0 && /\s/.test(source[k]); k--);
    let paramsStart = -1;
    if (source[k] === ")" && mask[k]) {
      let depth = 0;
      for (let i = k; i >= 0; i--) {
        if (!mask[i]) continue;
        if (source[i] === ")") depth++;
        else if (source[i] === "(" && --depth === 0) {
          paramsStart = i;
          break;
        }
      }
    } else {
      const id = /[\w$]+$/.exec(source.slice(0, k + 1));
      if (id !== null) paramsStart = k + 1 - id[0].length;
    }
    if (paramsStart === -1) continue;
    let b = m.index + 2;
    for (; b < source.length && /\s/.test(source[b]); b++);
    let bodyEnd: number;
    if (source[b] === "{" && mask[b]) {
      bodyEnd = matching(source, mask, b);
      if (bodyEnd === -1) continue;
    } else {
      let depth = 0;
      bodyEnd = source.length;
      for (let i = b; i < source.length; i++) {
        if (!mask[i]) continue;
        const ch = source[i];
        if (ch === "(" || ch === "[" || ch === "{") depth++;
        else if (ch === ")" || ch === "]" || ch === "}") {
          if (--depth < 0) {
            bodyEnd = i;
            break;
          }
        } else if ((ch === "," || ch === ";") && depth === 0) {
          bodyEnd = i;
          break;
        }
      }
    }
    fns.push({ ...withAsync(source, paramsStart), bodyStart: b, bodyEnd });
  }
  return fns;
}

/** True when the function is passed straight to `test(` / `it(` (or `.only`, `.skip`, `.todo`, `.concurrent`, `.serial`). */
function isTestCallback(source: string, mask: boolean[], fn: Fn): boolean {
  let k = fn.start - 1;
  for (; k >= 0 && /\s/.test(source[k]); k--);
  if (k < 0 || !mask[k]) return false;
  let open = -1;
  if (source[k] === "(") open = k;
  else if (source[k] === ",") {
    let depth = 0;
    for (let i = k - 1; i >= 0; i--) {
      if (!mask[i]) continue;
      const ch = source[i];
      if (ch === ")" || ch === "]" || ch === "}") depth++;
      else if (ch === "(" || ch === "[" || ch === "{") {
        if (depth === 0) {
          open = ch === "(" ? i : -1;
          break;
        }
        depth--;
      }
    }
  }
  return open !== -1 && /(?:^|[^\w$.])(?:test|it)(?:\s*\.\s*(?:only|skip|todo|concurrent|serial))*\s*$/.test(source.slice(Math.max(0, open - 40), open));
}

export function awaitUserEvents(source: string): UserEventResult {
  const unchanged: UserEventResult = { source, awaited: [], uncertain: null };
  if (!source.includes("@testing-library/user-event")) return unchanged;
  const mask = codeMask(source);

  const imports = new Set<string>();
  for (const m of source.matchAll(/\bimport\s+([^;'"]*?)\s+from\s*['"]@testing-library\/user-event['"]/g)) {
    if (!mask[m.index]) continue;
    const clause = m[1];
    const ns = /\*\s*as\s+([\w$]+)/.exec(clause);
    if (ns) imports.add(ns[1]);
    const def = /^([\w$]+)\s*(?:,|$)/.exec(clause);
    if (def) imports.add(def[1]);
    for (const n of clause.matchAll(/\b(?:userEvent|default)\s+as\s+([\w$]+)|\{[^}]*?\b(userEvent)\b[^}]*\}/g)) imports.add(n[1] ?? n[2]);
  }
  if (imports.size === 0) return unchanged;
  const importAlt = [...imports].map(esc).join("|");

  const receivers = new Set<string>();
  const setupRe = new RegExp(String.raw`\b(?:const|let|var)\s+([\w$]+)\s*(?::[^=;]+)?=\s*(?:await\s+)?(?:${importAlt})(?:\s*\.\s*default)?\s*\.\s*setup\s*\(`, "g");
  for (const m of source.matchAll(setupRe)) if (mask[m.index]) receivers.add(m[1]);

  const direct = `(?:${importAlt})(?:\\s*\\.\\s*default)?`;
  const alt = [direct, ...[...receivers].map(esc)].join("|");
  const callRe = new RegExp(String.raw`(?<![\w$.])(?:${alt})\s*\.\s*(?:${METHODS})\s*\(`, "g");

  const fns = functionsOf(source, mask);
  const awaitAt: number[] = [];
  const asyncAt = new Set<number>();
  for (const m of source.matchAll(callRe)) {
    const p = m.index;
    if (!mask[p]) continue;
    const uncertain = (why: string): UserEventResult => ({ ...unchanged, uncertain: `line ${lineOf(source, p)}: ${why}` });
    const lineStart = source.lastIndexOf("\n", p - 1) + 1;
    const prefix = source.slice(lineStart, p).trimEnd();
    if (/(?:^|[^\w$.])(?:await|return)$/.test(prefix) || prefix.endsWith("=>")) continue;
    if (prefix !== "" && !/[;{}]$/.test(prefix)) return uncertain("the call is part of a larger expression");

    let inner: Fn | null = null;
    for (const f of fns) {
      if (f.bodyStart <= p && p < f.bodyEnd && (inner === null || f.bodyEnd - f.bodyStart < inner.bodyEnd - inner.bodyStart)) inner = f;
    }
    if (inner === null) return uncertain("the call is not inside a function");
    if (isTestCallback(source, mask, inner)) {
      if (!inner.isAsync) asyncAt.add(inner.start);
    } else if (!inner.isAsync) {
      return uncertain("the call is inside a nested function that is not async");
    }
    awaitAt.push(p);
  }
  if (awaitAt.length === 0) return unchanged;

  const edits = [...awaitAt.map((at) => ({ at, text: "await " })), ...[...asyncAt].map((at) => ({ at, text: "async " }))];
  let out = source;
  for (const e of edits.sort((a, b) => b.at - a.at)) out = out.slice(0, e.at) + e.text + out.slice(e.at);
  return { source: out, awaited: awaitAt.map((p) => `line ${lineOf(source, p)}`), uncertain: null };
}
