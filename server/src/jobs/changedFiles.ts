/**
 * The changed files of a job and one changed file whole (FR97, component C16): which files the job changed
 * (lines added and removed, FR72) and, for one of them, every line of the file as on the job branch's final
 * commit, each marked added, removed (at the place it was removed) or unchanged. Only read-only git commands
 * run (diff, show, rev-parse): nothing is written and nothing is checked out.
 */

const GIT_TIMEOUT_MS = 120_000;
/** A file longer than this many lines is not shown whole. */
export const MAX_WHOLE_FILE_LINES = 5000;

export interface ChangedFile {
  path: string;
  added: number;
  removed: number;
  status: "added" | "modified" | "deleted";
  /** False for a binary file (git cannot count its lines) or one that is not plain text. */
  text: boolean;
}

export interface FileLine {
  kind: "added" | "removed" | "unchanged";
  text: string;
}

export interface WholeFile {
  path: string;
  status: ChangedFile["status"];
  lines: FileLine[];
}

export interface FileRefusal {
  refused: "not_plain_text" | "too_long" | "not_changed";
  reason: string;
}

async function gitBytes(cwd: string, args: string[]): Promise<Uint8Array> {
  const proc = Bun.spawn(["git", ...args], { cwd, stdout: "pipe", stderr: "pipe", stdin: "ignore", timeout: GIT_TIMEOUT_MS });
  const [out, err, code] = await Promise.all([new Response(proc.stdout).bytes(), new Response(proc.stderr).text(), proc.exited]);
  if (code !== 0) throw new Error(`git ${args[0]} failed (exit ${code})${err.trim() ? `: ${err.trim()}` : ""}`);
  return out;
}

async function git(cwd: string, args: string[]): Promise<string> {
  return new TextDecoder().decode(await gitBytes(cwd, args));
}

/** The commit a ref names, or null when there is none. */
export async function resolveCommit(cwd: string, ref: string): Promise<string | null> {
  try {
    return (await git(cwd, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`])).trim() || null;
  } catch {
    return null;
  }
}

/** Every file that differs between `base` and `head`, with lines added and removed. */
export async function listChangedFiles(cwd: string, base: string, head: string): Promise<ChangedFile[]> {
  const numstat = await git(cwd, ["diff", "--numstat", "--no-renames", "-z", base, head]);
  const nameStatus = (await git(cwd, ["diff", "--name-status", "--no-renames", "-z", base, head])).split("\0").filter(Boolean);
  const statuses = new Map<string, ChangedFile["status"]>();
  for (let i = 0; i + 1 < nameStatus.length; i += 2) {
    const code = nameStatus[i]![0];
    statuses.set(nameStatus[i + 1]!, code === "A" ? "added" : code === "D" ? "deleted" : "modified");
  }
  const files: ChangedFile[] = [];
  for (const entry of numstat.split("\0").filter(Boolean)) {
    const [added, removed, ...rest] = entry.split("\t");
    const path = rest.join("\t");
    const binary = added === "-" && removed === "-";
    files.push({ path, added: binary ? 0 : Number(added) || 0, removed: binary ? 0 : Number(removed) || 0, status: statuses.get(path) ?? "modified", text: !binary });
  }
  return files;
}

const NOT_PLAIN_TEXT: FileRefusal = { refused: "not_plain_text", reason: "This file is not plain text, so it cannot be shown." };

function lineCount(bytes: Uint8Array): number {
  let n = 0;
  for (const b of bytes) if (b === 10) n++;
  return bytes.length > 0 && bytes[bytes.length - 1] !== 10 ? n + 1 : n;
}

/** One changed file whole, or the reason it is not shown. Only a file in `listChangedFiles` is served. */
export async function wholeFile(cwd: string, base: string, head: string, path: string): Promise<WholeFile | FileRefusal> {
  const file = (await listChangedFiles(cwd, base, head)).find((f) => f.path === path);
  if (!file) return { refused: "not_changed", reason: "This file was not changed by the job." };
  if (!file.text) return NOT_PLAIN_TEXT;
  const content = await gitBytes(cwd, ["show", `${file.status === "deleted" ? base : head}:${path}`]);
  if (content.includes(0)) return NOT_PLAIN_TEXT;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(content);
  } catch {
    return NOT_PLAIN_TEXT;
  }
  if (lineCount(content) > MAX_WHOLE_FILE_LINES) {
    return { refused: "too_long", reason: `This file is longer than ${MAX_WHOLE_FILE_LINES.toLocaleString("en").replace(",", " ")} lines, so it is not shown.` };
  }
  const diff = await git(cwd, ["diff", "--no-renames", "--unified=1000000", base, head, "--", path]);
  const lines: FileLine[] = [];
  let inHunk = false;
  for (const line of diff.split("\n")) {
    if (!inHunk) {
      if (line.startsWith("@@")) inHunk = true;
      continue;
    }
    if (line.startsWith("@@") || line.startsWith("\\")) continue;
    const mark = line[0];
    if (mark === " ") lines.push({ kind: "unchanged", text: line.slice(1) });
    else if (mark === "+") lines.push({ kind: "added", text: line.slice(1) });
    else if (mark === "-") lines.push({ kind: "removed", text: line.slice(1) });
  }
  return { path, status: file.status, lines };
}
