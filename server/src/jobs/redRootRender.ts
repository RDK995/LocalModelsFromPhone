/**
 * FR207 (2): a React 18 root render (`root.render(<App />)`, `createRoot(div).render(<App />)`) is asynchronous, so a test that
 * reads the DOM straight after it sees nothing. Each bare root render in a JS/TS test file is wrapped in `act(() => { ... });`
 * and `act` is imported from "react" once. Pure: it never touches the file system. A render that cannot be rewritten with
 * certainty rewrites nothing and is reported as uncertain, so the red stage can turn the test down.
 */

export interface RootRenderResult {
  source: string;
  /** One "line N" description per wrapped statement. */
  wrapped: string[];
  /** Set when a match could not be rewritten with certainty; nothing was rewritten then. */
  uncertain: string | null;
}

/** For each character: true when it is code (not inside a comment, string or template literal). */
function codeMask(source: string): boolean[] {
  const mask: boolean[] = new Array<boolean>(source.length).fill(true);
  let i = 0;
  for (; i < source.length; ) {
    const c = source[i];
    if (c === "/" && source[i + 1] === "/") {
      const nl = source.indexOf("\n", i);
      const end = nl === -1 ? source.length : nl;
      mask.fill(false, i, end);
      i = end;
    } else if (c === "/" && source[i + 1] === "*") {
      const close = source.indexOf("*/", i + 2);
      const end = close === -1 ? source.length : close + 2;
      mask.fill(false, i, end);
      i = end;
    } else if (c === "'" || c === '"' || c === "`") {
      let k = i + 1;
      while (k < source.length && source[k] !== c) {
        if (source[k] === "\\") k++;
        else if (source[k] === "\n" && c !== "`") break;
        k++;
      }
      const end = Math.min(k + 1, source.length);
      mask.fill(false, i, end);
      i = end;
    } else {
      i++;
    }
  }
  return mask;
}

/** Index just after the `)` matching the `(` at `open`, or -1 when the brackets never balance. */
function closeParen(source: string, mask: boolean[], open: number): number {
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (!mask[i]) continue;
    if (source[i] === "(") depth++;
    else if (source[i] === ")" && --depth === 0) return i + 1;
  }
  return -1;
}

/** True when the position sits inside the parentheses of an `act(` / `React.act(` call. */
function insideAct(source: string, mask: boolean[], pos: number): boolean {
  const stack: boolean[] = [];
  for (let i = 0; i < pos; i++) {
    if (!mask[i]) continue;
    if (source[i] === "(") stack.push(/(?:^|[^\w$])act\s*$/.test(source.slice(Math.max(0, i - 12), i)));
    else if (source[i] === ")") stack.pop();
  }
  return stack.some(Boolean);
}

const lineOf = (source: string, pos: number): number => source.slice(0, pos).split("\n").length;
const NAMESPACE = String.raw`(?:[\w$]+\s*\.\s*)?`;

export function wrapRootRenders(source: string): RootRenderResult {
  const unchanged: RootRenderResult = { source, wrapped: [], uncertain: null };
  if (!source.includes("createRoot")) return unchanged;
  const mask = codeMask(source);
  const names = new Set<string>();
  for (const m of source.matchAll(new RegExp(String.raw`\b(?:const|let|var)\s+([\w$]+)\s*(?::[^=;]+)?=\s*${NAMESPACE}createRoot\s*\(`, "g"))) {
    if (mask[m.index]) names.add(m[1]);
  }

  // Each candidate: where the statement starts and where the render's `(` is.
  const candidates: { start: number; open: number }[] = [];
  if (names.size > 0) {
    const named = new RegExp(String.raw`(?<![\w$.])(?:${[...names].map((n) => n.replace(/\$/g, "\\$")).join("|")})\s*\.\s*render\s*\(`, "g");
    for (const m of source.matchAll(named)) if (mask[m.index]) candidates.push({ start: m.index, open: m.index + m[0].length - 1 });
  }
  for (const m of source.matchAll(new RegExp(String.raw`(?<![\w$.])${NAMESPACE}createRoot\s*\(`, "g"))) {
    if (!mask[m.index]) continue;
    const end = closeParen(source, mask, m.index + m[0].length - 1);
    if (end === -1) continue;
    const chained = /^\s*\.\s*render\s*\(/.exec(source.slice(end));
    if (chained) candidates.push({ start: m.index, open: end + chained[0].length - 1 });
  }
  candidates.sort((a, b) => a.start - b.start);

  const edits: { start: number; end: number; text: string }[] = [];
  const wrapped: string[] = [];
  for (const c of candidates) {
    if (insideAct(source, mask, c.start)) continue;
    const uncertain = (why: string): RootRenderResult => ({ ...unchanged, uncertain: `line ${lineOf(source, c.start)}: ${why}` });
    const lineStart = source.lastIndexOf("\n", c.start - 1) + 1;
    const prefix = source.slice(lineStart, c.start).trimEnd();
    if (prefix !== "" && !/[;{}]$/.test(prefix)) return uncertain("the render is part of a larger expression");
    const close = closeParen(source, mask, c.open);
    if (close === -1) return uncertain("the brackets do not balance");
    const after = /^[ \t]*(;|(?=\r?\n|$))/.exec(source.slice(close));
    if (after === null) return uncertain("the statement does not end after the render");
    const end = close + after[0].length;
    edits.push({ start: c.start, end, text: `act(() => { ${source.slice(c.start, end)} });` });
    wrapped.push(`line ${lineOf(source, c.start)}`);
  }
  if (edits.length === 0) return unchanged;

  if (!/import\s*\{[^}]*\bact\b[^}]*\}\s*from\s*['"]react['"]/.test(source)) {
    let insertAt = 0;
    let text = 'import { act } from "react";\n';
    let lastEnd = -1;
    for (const m of source.matchAll(/^import\s(?:[\s\S]*?\sfrom\s)?['"][^'"\n]+['"];?/gm)) if (mask[m.index]) lastEnd = m.index + m[0].length;
    if (lastEnd !== -1) {
      insertAt = lastEnd;
      text = '\nimport { act } from "react";';
    }
    edits.push({ start: insertAt, end: insertAt, text });
  }
  let out = source;
  for (const e of [...edits].sort((x, y) => y.start - x.start)) out = out.slice(0, e.start) + e.text + out.slice(e.end);
  return { source: out, wrapped, uncertain: null };
}

/** The fixed reason a test is turned down at red when a root render cannot be wrapped with certainty (FR207 (2)). */
export function rootRenderReason(testFile: string): string {
  return `Red stage: ${testFile}: \`root.render\` in React 18 is asynchronous; wrap it in \`act(() => ...)\` imported from \`react\`.`;
}

/** Event detail for red_test_paths_corrected when root renders were wrapped. taskNumber is 1-based. */
export function rootRendersWrappedDetail(taskNumber: number, testFile: string, wrapped: readonly string[]): string {
  return `task ${taskNumber}: ${testFile}: wrapped ${wrapped.length} root render(s) in act`;
}

/** The plain sentence the model is told when the server wrapped root renders in its test. */
export function rootRendersWrappedFeedback(): string {
  return "`root.render` in React 18 is asynchronous; it was wrapped in `act(() => ...)` imported from `react`";
}
