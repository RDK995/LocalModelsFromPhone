// FR261: the check menu's "selector" blank takes a real CSS selector. jQuery / Playwright style pseudo-classes
// such as :contains( are not CSS, so a check using one can never pass; refuse them when the check is proposed.
import { Window } from "happy-dom";

const NOT_CSS_PSEUDO = ["contains", "has-text", "text", "visible", "hidden", "eq", "first", "last"];

const STANDARD_PSEUDO = new Set([
  "hover", "active", "focus", "focus-within", "focus-visible", "visited", "link", "checked", "disabled", "enabled", "required", "optional",
  "read-only", "read-write", "placeholder-shown", "default", "indeterminate", "valid", "invalid", "in-range", "out-of-range", "empty", "root",
  "target", "first-child", "last-child", "only-child", "first-of-type", "last-of-type", "only-of-type", "nth-child", "nth-last-child",
  "nth-of-type", "nth-last-of-type", "not", "is", "where", "has", "lang", "dir", "any-link", "scope", "defined", "autofill",
  "before", "after", "first-line", "first-letter", "placeholder", "selection", "marker", "backdrop", "file-selector-button",
]);

/** The selector with quoted text and [...] attribute brackets blanked out, so a ":" inside them is not read as a pseudo. */
function withoutQuotedAndBrackets(value: string): string {
  let out = "";
  let quote: string | undefined;
  let depth = 0;
  for (const ch of value) {
    if (quote !== undefined) {
      if (ch === quote) quote = undefined;
      continue;
    }
    if (ch === "'" || ch === '"') quote = ch;
    else if (ch === "[") depth++;
    else if (ch === "]") depth = Math.max(0, depth - 1);
    else if (depth === 0) out += ch;
  }
  return out;
}

const refusal = (found: string): string =>
  `is not a CSS selector (${found} is not CSS); use a plain CSS selector such as "input[type=text]". To click a button by its text use \`I click the button with the text {string}\``;

/** The plain-words reason a selector value is not real CSS, or undefined when it is acceptable. */
export function nonCssSelectorReason(value: string): string | undefined {
  const bare = withoutQuotedAndBrackets(value);
  for (const m of bare.matchAll(/(::?)([A-Za-z][A-Za-z0-9-]*)/g)) {
    const name = m[2]!.toLowerCase();
    if (m[1] === ":" && NOT_CSS_PSEUDO.includes(name)) return refusal(`:${name}`);
    if (!STANDARD_PSEUDO.has(name)) return refusal(`${m[1]}${name}`);
  }
  const window = new Window();
  try {
    window.document.querySelector(value);
  } catch {
    return refusal(`"${value}"`);
  } finally {
    void window.happyDOM.close();
  }
  return undefined;
}

export const isCssSelector = (value: string): boolean => nonCssSelectorReason(value) === undefined;
