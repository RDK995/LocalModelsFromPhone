/**
 * FR205 (2): a JavaScript/TypeScript red test that reads `.props` from a JSX element, or a `React.createElement` / `createElement`
 * call, of a capitalised component the test imports can never pass when that element is never rendered: an element only holds
 * the props it was given. The reads found: inline `(<App />).props`; a bound name (`const app = <App />`, optional parentheses)
 * read as `app.props` or `app?.props` when the name is never assigned again; and the same two forms for createElement(App).
 * Pure: it works on the test source only, and comments and string literals never count.
 */

import { codeOnly, matchingClose } from "./redTestShape";

// The clause of an import statement, up to `from`. The specifier's quotes are blanked by codeOnly, so it is not matched.
const IMPORT_CLAUSE = /\bimport\s+((?:type\s+)?[^;'"`]*?)\s*\bfrom\b/g;
const CAPITALISED = /^[A-Z][\w$]*$/;
// `.props` or `?.props` straight after an element (or its closing parenthesis).
const PROPS_READ = /^\s*\??\.\s*props(?![\w$])/;
// An opening parenthesis that wraps an expression, not a call's argument list: `(` not preceded by a name or a closing bracket.
const WRAPPED = /(?<![\w$)\]])\(\s*$/;
// `const app =`, `let app =`, `var app =`, with an optional parenthesis, at the end of the text before the element.
const BOUND = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*\(?\s*$/;
// The `const`, `let` or `var` keyword just before a name, at the end of the text before it.
const DECLARATION_KEYWORD = /\b(?:const|let|var)\s+$/;

const escapeRegExp = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The local names the test's import statements bring in that start with a capital letter (`A as B` gives B). */
function importedCapitalisedNames(code: string): string[] {
  const names = new Set<string>();
  for (const clause of code.matchAll(IMPORT_CLAUSE)) {
    for (const part of clause[1].replace(/[{}]/g, ",").split(",")) {
      const local = part.trim().replace(/^type\s+/, "").split(/\s+as\s+/).pop() ?? "";
      if (CAPITALISED.test(local)) names.add(local);
    }
  }
  return [...names];
}

/** The index just past the JSX element whose opening `<name` tag starts at `start`, or -1 when it has no end. */
function jsxEnd(code: string, start: number, name: string): number {
  let depth = 0;
  let k = start + 1;
  for (; k < code.length; k++) {
    const c = code[k];
    if (c === "{") depth++;
    else if (c === "}") depth--;
    else if (c === ">" && depth === 0) break;
  }
  if (k >= code.length) return -1;
  if (code[k - 1] === "/") return k + 1;
  const close = new RegExp(`</${escapeRegExp(name)}\\s*>`).exec(code.slice(k + 1));
  return close === null ? -1 : k + 1 + close.index + close[0].length;
}

/** The elements of `name` in `code`: where each starts and the index just past it (-1 when it has no end). */
function elementsOf(code: string, name: string): { start: number; end: number }[] {
  const n = escapeRegExp(name);
  const start = new RegExp(`(?<![\\w$.])(?:(?:React\\s*\\.\\s*)?createElement\\s*\\(\\s*${n}(?![\\w$])|<${n}(?![\\w$]))`, "g");
  return [...code.matchAll(start)].map((m) => {
    const head = m[0];
    if (head.startsWith("<")) return { start: m.index ?? 0, end: jsxEnd(code, m.index ?? 0, name) };
    const open = (m.index ?? 0) + head.indexOf("(");
    const close = matchingClose(code, open);
    return { start: m.index ?? 0, end: close < 0 ? -1 : close + 1 };
  });
}

/** True when `name` is assigned with a plain or compound assignment (`name = `, `name += `, ...). A `const`/`let`/`var` declaration is not one. */
function assignedAgain(code: string, name: string): boolean {
  const n = escapeRegExp(name);
  const assign = new RegExp(`(?<![\\w$.])${n}\\s*(?:\\*\\*|\\?\\?|&&|\\|\\||[-+*/%&|^])?=(?![=>])`, "g");
  return [...code.matchAll(assign)].some((m) => !DECLARATION_KEYWORD.test(code.slice(0, m.index ?? 0)));
}

/** True when `code` reads `.props` (or `?.props`) off the bare name. */
function readsPropsOf(code: string, name: string): boolean {
  const n = escapeRegExp(name);
  return new RegExp(`(?<![\\w$.])${n}\\s*\\??\\.\\s*props(?![\\w$])`).test(code);
}

/** True when `name` (a component the test imports) has an element whose `.props` is read, inline or through a bound name. */
function unrenderedPropsRead(code: string, name: string): boolean {
  for (const { start, end } of elementsOf(code, name)) {
    if (end < 0) continue;
    const before = code.slice(0, start);
    let afterElement = end;
    if (WRAPPED.test(before)) {
      const close = /^\s*\)/.exec(code.slice(end));
      if (close === null) continue;
      afterElement = end + close[0].length;
    }
    if (PROPS_READ.test(code.slice(afterElement))) return true;
    const bound = BOUND.exec(before);
    if (bound !== null && bound[1] !== undefined && !assignedAgain(code, bound[1]) && readsPropsOf(code, bound[1])) return true;
  }
  return false;
}

/**
 * FR205 (2): the first capitalised component the test imports whose `.props` the test reads off an element that is never
 * rendered, or null when there is none. Lower-case elements, components that are rendered and other `.props` reads never count.
 */
export function unrenderedPropsComponent(source: string): string | null {
  const code = codeOnly(source);
  for (const name of importedCapitalisedNames(code)) {
    if (unrenderedPropsRead(code, name)) return name;
  }
  return null;
}

/** FR205 (2): the red-stage rejection when the test reads .props from `name`, which is never rendered. */
export function unrenderedPropsReason(testFile: string, name: string): string {
  return `Red stage: ${testFile}: the test reads .props from <${name} />, which is never rendered: an element only holds the props you passed it, so this check can never pass. Render it (for example with @testing-library/react's render) and look for what is on the page.`;
}
