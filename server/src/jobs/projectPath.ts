/**
 * The one path tidier (FR196 (1)). Pure: no file system, no mutation.
 * `path` is project-relative, posix separators, no leading "./" or "/", no "." or ".." segments, no trailing "/".
 */
export type ProjectPathTidy = "dot_slash" | "root_slash" | "collapsed" | "from_base" | "under_root";
export type ProjectPathRefusal = "climbs_out" | "absolute_outside" | "empty" | "not_a_path";
export type ProjectPathOptions = { base?: string; fromBase?: "dotted" | "dotted_or_bare"; projectRoot?: string };
export type ProjectPathResult =
  | { ok: true; path: string; tidied: ProjectPathTidy[] }
  | { ok: false; kind: ProjectPathRefusal; raw: string };

// A leading "/" whose first segment is one of these is a machine path, not a web-root URL.
const SYSTEM_TOP_FOLDERS = new Set([
  "Users", "home", "tmp", "var", "etc", "usr", "private", "opt", "System", "Volumes", "Library",
  "Applications", "bin", "sbin", "dev", "proc", "root", "mnt",
]);
const DRIVE_LETTER = /^[A-Za-z]:[\\/]/;
const NOT_A_PATH_CHARACTER = /[\\\u0000\n\r]/;

const refuse = (kind: ProjectPathRefusal, raw: string): ProjectPathResult => ({ ok: false, kind, raw });

/** The folder segments of `base` ("" or "." is the root). */
function folderSegments(base: string | undefined): string[] {
  const folder: string[] = [];
  for (const segment of (base ?? "").split("/")) {
    if (segment === "" || segment === ".") continue;
    if (segment === "..") folder.pop();
    else folder.push(segment);
  }
  return folder;
}

/** The part of an absolute path under `projectRoot` (without its leading "/"), or null when it is not under it. */
function underProjectRoot(text: string, projectRoot: string | undefined): string | null {
  const root = (projectRoot ?? "").replace(/\/+$/, "");
  if (root === "") return null;
  if (text === root) return "";
  if (text.startsWith(`${root}/`)) return text.slice(root.length + 1);
  return null;
}

/** Drops "." and empty segments and resolves "..". `changed` is true when anything was removed. */
function collapse(rel: string): { path: string; changed: boolean; climbs: boolean } {
  const stack: string[] = [];
  let changed = false;
  for (const segment of rel.split("/")) {
    if (segment === "" || segment === ".") {
      changed = true;
    } else if (segment === "..") {
      if (stack.length === 0) return { path: "", changed, climbs: true };
      stack.pop();
      changed = true;
    } else {
      stack.push(segment);
    }
  }
  return { path: stack.join("/"), changed, climbs: false };
}

function finish(rel: string, raw: string, tidied: ProjectPathTidy[]): ProjectPathResult {
  const collapsed = collapse(rel);
  if (collapsed.climbs) return refuse("climbs_out", raw);
  if (collapsed.path === "") return refuse("empty", raw);
  if (collapsed.changed) tidied.push("collapsed");
  return { ok: true, path: collapsed.path, tidied };
}

export function projectPath(raw: string, opts: ProjectPathOptions = {}): ProjectPathResult {
  const text = raw.trim();
  if (text === "") return refuse("empty", raw);
  if (text === "~" || text.startsWith("~/") || DRIVE_LETTER.test(text)) return refuse("absolute_outside", raw);
  if (NOT_A_PATH_CHARACTER.test(text)) return refuse("not_a_path", raw);

  const tidied: ProjectPathTidy[] = [];

  if (text.startsWith("/")) {
    const underRoot = underProjectRoot(text, opts.projectRoot);
    if (underRoot !== null) {
      tidied.push("under_root");
      return finish(underRoot, raw, tidied);
    }
    const stripped = text.replace(/^\/+/, "");
    if (SYSTEM_TOP_FOLDERS.has(stripped.split("/")[0])) return refuse("absolute_outside", raw);
    tidied.push("root_slash");
    return finish(stripped, raw, tidied);
  }

  const base = folderSegments(opts.base);
  const dotted = text.startsWith("./") || text.startsWith("../");
  const bare = !text.includes("/") && text !== "." && text !== "..";
  const joins =
    base.length > 0 && (opts.fromBase === "dotted" ? dotted : opts.fromBase === "dotted_or_bare" && (dotted || bare));

  if (joins) {
    const folder = [...base];
    let tail = text;
    for (;;) {
      if (tail.startsWith("./")) {
        tail = tail.slice(2);
      } else if (tail.startsWith("../")) {
        if (folder.length === 0) return refuse("climbs_out", raw);
        folder.pop();
        tail = tail.slice(3);
      } else {
        break;
      }
    }
    tidied.push("from_base");
    return finish([...folder, tail].filter((part) => part !== "").join("/"), raw, tidied);
  }

  let body = text;
  let droppedDotSlash = false;
  while (body.startsWith("./")) {
    body = body.slice(2);
    droppedDotSlash = true;
  }
  if (droppedDotSlash) tidied.push("dot_slash");
  return finish(body, raw, tidied);
}

export function samePath(a: string, b: string, opts?: ProjectPathOptions): boolean {
  const left = projectPath(a, opts);
  const right = projectPath(b, opts);
  return left.ok && right.ok && left.path === right.path;
}

/** Tidied files in first-seen order with repeats dropped; the refused entries are returned separately, in order. */
export function canonicalFiles(
  list: readonly string[],
  opts?: ProjectPathOptions,
): { files: string[]; refused: { raw: string; kind: ProjectPathRefusal }[] } {
  const files: string[] = [];
  const seen = new Set<string>();
  const refused: { raw: string; kind: ProjectPathRefusal }[] = [];
  for (const raw of list) {
    const result = projectPath(raw, opts);
    if (!result.ok) {
      refused.push({ raw: result.raw, kind: result.kind });
      continue;
    }
    if (seen.has(result.path)) continue;
    seen.add(result.path);
    files.push(result.path);
  }
  return { files, refused };
}

/** The canonical path when `raw` is ok, else `raw` as written; for comparing paths where one side may be refused. */
export function pathKey(raw: string, opts?: ProjectPathOptions): string {
  const result = projectPath(raw, opts);
  return result.ok ? result.path : raw;
}
