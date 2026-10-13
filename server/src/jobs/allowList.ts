/**
 * The command allow-list (FR70, component C16). Every command a model influences (the worker's
 * check requests and the planner's `unit_test_command`) passes `checkCommand` before it is run.
 * A command is a list of words run without a shell. It is allowed only when its words start with
 * one of the allowed commands, word for word; extra trailing words (a test file, a flag) are allowed
 * unless one reaches outside the worktree (`reachesOutside`: an absolute path, `~`, or a `..` segment,
 * also as the value of `--flag=value` or `-fvalue`), since those words come from model text (FR63).
 * Allowed: the project's own FR63 commands, then the language's test, typecheck, lint and format
 * tools in LANGUAGE_TOOLS. Refused before anything else: any git command (git is issued only by the
 * server, inside the job worktree) and a first word that is a path to an executable. Commands the
 * server takes from the owner's config for a named check are not passed here (FR70 lists them as
 * allowed). This is an allow-list, not a sandbox (FR70 accepted risk). Pure: no I/O. A path argument that
 * reaches outside through a symlink is caught by `checkCommandInWorktree` (workerActions.ts), which
 * resolves each of `pathCandidates` against the worktree after this check passes.
 */

import type { ProjectCommands } from "./projects";

export type AllowListLanguage = "typescript" | "python";

const split = (text: string) => text.trim().split(/\s+/).filter((w) => w !== "");

/** The language's own test, typecheck, lint, scenarios and format tools (FR70). Matched as whole-word prefixes. */
export const LANGUAGE_TOOLS: Record<AllowListLanguage, readonly string[][]> = {
  typescript: [
    "bun test",
    "bunx tsc",
    "tsc",
    "bunx biome lint",
    "bunx biome format",
    "bunx biome check",
    "biome lint",
    "biome format",
    "biome check",
    "bun --bun cucumber-js",
    "bunx cucumber-js",
    "bun run test",
    "bun run typecheck",
    "bun run lint",
    "bun run scenarios",
    "bun run format",
  ].map(split),
  python: [
    "uv run pytest",
    "uv run pyright",
    "uv run mypy",
    "uv run behave",
    "uv run ruff check",
    "uv run ruff format",
    "pytest",
    "pyright",
    "mypy",
    "behave",
    "ruff check",
    "ruff format",
  ].map(split),
};

/** The unit test commands a plan may use: the project's own `commands.unit`, then the language's test runners, without repeats. */
export function allowedUnitTestCommands(commands: ProjectCommands, language: AllowListLanguage): string[] {
  const own = typeof commands.unit === "string" && commands.unit.trim() !== "" ? [split(commands.unit)] : [];
  const runners = (language === "python" ? ["uv run pytest", "pytest"] : ["bun test", "bun run test"]).map(split);
  return [...new Set([...own, ...runners].map((p) => p.join(" ")))];
}

/** Git subcommands named in the refusal because a job must never do them (FR70). */
const NAMED_GIT = new Set(["push", "merge", "rebase"]);

/** The project's FR63 commands as prefixes; a per-file command stops before its `{file}` word. Empty ones are dropped. */
function projectPrefixes(commands: ProjectCommands): string[][] {
  const prefixes = [commands.unit, commands.typecheck, commands.lint, commands.scenarios, commands.format].filter((c): c is string => typeof c === "string").map(split);
  for (const template of [commands.lint_file, commands.typecheck_file]) {
    if (typeof template !== "string") continue;
    const words = split(template);
    const at = words.findIndex((w) => w.includes("{file}"));
    prefixes.push(at === -1 ? words : words.slice(0, at));
  }
  return prefixes.filter((p) => p.length > 0);
}

const startsWith = (argv: string[], prefix: readonly string[]) => prefix.length > 0 && prefix.length <= argv.length && prefix.every((w, i) => argv[i] === w);

/** A path that leaves the worktree: absolute (`/x`, a backslash or drive-letter root), home-relative (`~`), or with a `..` segment. */
const leaves = (path: string) => /^[/\\~]/.test(path) || /^[A-Za-z]:[/\\]/.test(path) || path.split(/[/\\]/).includes("..");

/**
 * The paths one argument word could name: the word itself, the value of a `--flag=value` (or any
 * `key=value`) word, and the value glued to a short flag (`-c/etc/x`). Empty values are dropped.
 */
export function pathCandidates(word: string): string[] {
  const candidates = [word];
  const eq = word.indexOf("=");
  if (eq !== -1) candidates.push(word.slice(eq + 1));
  if (/^-[^-]/.test(word)) candidates.push(word.slice(2));
  return candidates.filter((c) => c !== "");
}

/** Whether one argument word could name a path outside the worktree by its text alone (see `pathCandidates`). */
export function reachesOutside(word: string): boolean {
  return pathCandidates(word).some(leaves);
}

/**
 * The argument words after the longest allowed command `argv` starts with, or null when it starts with
 * none. These are the words that come from model text; the matched command's own words do not.
 */
export function commandArguments(argv: string[], commands: ProjectCommands, language: AllowListLanguage): string[] | null {
  const matched = [...projectPrefixes(commands), ...LANGUAGE_TOOLS[language]].filter((p) => startsWith(argv, p));
  if (matched.length === 0) return null;
  return argv.slice(Math.max(...matched.map((p) => p.length)));
}

export function checkCommand(argv: string[], commands: ProjectCommands, language: AllowListLanguage): { ok: true } | { ok: false; reason: string } {
  const words = argv.filter((w) => w.trim() !== "");
  if (words.length === 0 || words.length !== argv.length) {
    return words.length === 0 ? { ok: false, reason: "Refused: the command is empty." } : { ok: false, reason: "Refused: the command has empty words." };
  }
  const shown = argv.join(" ");
  const first = argv[0];
  if (first.toLowerCase() === "git") {
    const sub = (argv[1] ?? "").toLowerCase();
    const named = NAMED_GIT.has(sub) ? ` A job never runs git ${sub}.` : "";
    return { ok: false, reason: `Refused: "${shown}" was not run. Git commands are issued only by the server, never by the worker.${named}` };
  }
  if (first.includes("/") || first.includes("\\")) {
    return { ok: false, reason: `Refused: "${shown}" was not run. The first word "${first}" is a path to a program; name an allowed command instead.` };
  }
  const args = commandArguments(argv, commands, language);
  if (args !== null) {
    // the matched command's own words are the owner's or the tool's; only the words after it are screened
    const outside = args.find(reachesOutside);
    if (outside === undefined) return { ok: true };
    return { ok: false, reason: `Refused: "${shown}" was not run. The argument "${outside}" names a path outside the worktree (an absolute path, ~, or ..); use a path relative to the worktree instead.` };
  }
  const project = projectPrefixes(commands);
  const tools = LANGUAGE_TOOLS[language];
  const allowed = [...new Set([...project, ...tools].map((p) => p.join(" ")))].join(", ");
  return { ok: false, reason: `Refused: "${shown}" was not run. It is not on the allow-list. Allowed commands (extra arguments may follow): ${allowed}.` };
}
