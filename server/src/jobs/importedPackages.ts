/**
 * FR234 (2): the package names a TypeScript/JavaScript source file imports, for the package-list guard before a task commit.
 * Pure: text in, names out. Comments are blanked first by a small scanner that keeps string and template literals as they are,
 * so an import written inside a comment does not count (an import-shaped text inside a string literal still does).
 */
import { builtinModules } from "node:module";

const BUILTINS = new Set(builtinModules);

/** The source with every line and block comment replaced by spaces (newlines kept); string and template literals untouched. */
function withoutComments(source: string): string {
  let out = "";
  let i = 0;
  while (i < source.length) {
    const c = source[i];
    const next = source[i + 1];
    if (c === "/" && next === "/") {
      while (i < source.length && source[i] !== "\n") {
        out += " ";
        i++;
      }
    } else if (c === "/" && next === "*") {
      const end = source.indexOf("*/", i + 2);
      const stop = end === -1 ? source.length : end + 2;
      out += source.slice(i, stop).replace(/[^\n]/g, " ");
      i = stop;
    } else if (c === '"' || c === "'" || c === "`") {
      let j = i + 1;
      while (j < source.length && source[j] !== c && !(c !== "`" && source[j] === "\n")) j += source[j] === "\\" ? 2 : 1;
      out += source.slice(i, j + 1);
      i = j + 1;
    } else {
      out += c;
      i++;
    }
  }
  return out;
}

const SPECIFIER_PATTERNS = [
  /\bimport\s+[^'"`;]*?\bfrom\s*(['"])([^'"\n]+)\1/g, // import x from "x", import { a } from "x", import type ...
  /\bexport\s+[^'"`;]*?\bfrom\s*(['"])([^'"\n]+)\1/g, // export { a } from "x", export * from "x"
  /\bimport\s*(['"])([^'"\n]+)\1/g, // import "x"
  /\bimport\s*\(\s*(['"])([^'"\n]+)\1\s*\)/g, // import("x")
  /\brequire\s*\(\s*(['"])([^'"\n]+)\1\s*\)/g, // require("x")
];

/** The package a bare specifier names (`@scope/name/sub` -> `@scope/name`, `name/sub` -> `name`), or null when it names none. */
export function packageOfSpecifier(specifier: string): string | null {
  const s = specifier.trim();
  if (s === "" || s.startsWith(".") || s.startsWith("/") || s.startsWith("#") || s.startsWith("node:") || s.startsWith("bun:")) return null;
  const parts = s.split("/");
  const name = s.startsWith("@") ? (parts.length >= 2 && parts[1] !== "" ? `${parts[0]}/${parts[1]}` : null) : parts[0];
  if (name === null || name === "bun" || BUILTINS.has(s) || BUILTINS.has(name)) return null;
  return name;
}

/** FR234 (2): the sorted, distinct package names the source imports (import/export-from, side-effect import, import(), require()). */
export function importedPackages(source: string): string[] {
  const text = withoutComments(source);
  const names = new Set<string>();
  for (const pattern of SPECIFIER_PATTERNS) {
    for (const match of text.matchAll(pattern)) {
      const name = packageOfSpecifier(match[2]);
      if (name) names.add(name);
    }
  }
  return [...names].sort();
}
