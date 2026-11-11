/**
 * FR210 (2): the explicit file paths a job's request names. Pure: no file system, no mutation.
 * A path is a whole whitespace-separated token (surrounding brackets, quotes and trailing sentence punctuation removed) of the form
 * `name.ending` or `folder/.../name.ending`, with an ending from the code and config list; each goes through projectPath (a refused
 * one is dropped) and the result is deduplicated by pathKey, in request order. Folders, dotfiles without an ending, package names
 * (`@scope/name`) and URLs are not paths.
 */

import { pathKey, projectPath } from "./projectPath";

const ENDINGS = "ts|tsx|js|jsx|mjs|cjs|json|html|css|svelte|vue|md|toml|yaml|yml|py";
// Segments never start with "@" (package names, at-rules); a final segment needs a name before its ending.
const PATH_TOKEN = new RegExp(`^(?:[A-Za-z0-9_.+-]+/)*[A-Za-z0-9_.+-]+\\.(?:${ENDINGS})$`);

/** The explicit file paths in `request`, canonical, deduplicated, in request order. */
export function requestFilePaths(request: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of request.split(/\s+/)) {
    if (raw === "" || raw.includes("://")) continue;
    const token = raw.replace(/^[(\[{'"`<]+/, "").replace(/[.,;:!?)\]}'"`>]+$/, "");
    if (!PATH_TOKEN.test(token)) continue;
    const p = projectPath(token);
    if (!p.ok) continue;
    const key = pathKey(p.path);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(p.path);
  }
  return out;
}
