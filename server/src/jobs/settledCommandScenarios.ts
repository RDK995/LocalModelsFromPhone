import type { ProposedScenario, Step } from "./scenarios";
import { PYTHON_MENU, TYPESCRIPT_MENU } from "./checkMenu";

/**
 * M63zzj (FR156 part 2): a scenario labelled new whose When runs one of the project's own commands (typecheck, build or lint) and
 * whose Then only expects that command to succeed. If the command already passes on the untouched worktree, the scenario cannot
 * fail before the work, so it is not new. This module only recognises the form; jobs.ts runs the command and sets the label.
 */
export type SettledCommandName = "typecheck" | "build" | "lint";

const COMMAND_WORDS: ReadonlyArray<[SettledCommandName, RegExp]> = [
  ["typecheck", /\btype[\s-]?check/i],
  ["build", /\bbuild\b/i],
  ["lint", /\blint\b/i],
];
const SUCCESS = /\b(succeeds?|succeeded|passes|passed|exits? with (?:a |an )?(?:success(?:ful)?|zero)(?: code| status)?|exits? (?:with )?(?:code |status )?(?:0|zero)|(?:reports?|has|shows?|with|without|produces?) no (?:type )?errors?|without errors)\b/i;
const SPECIFIC = /["'“]|\b(output|outputs|prints?|shows?|contains?|message|warnings?|includes?|lists?|files?|directory|folder|bundle)\b/i;

/** A step's plain text: a new step's text, or a library phrase with its arguments put in place of its placeholders. */
function stepText(step: Step): string {
  if ("new_step" in step) return step.new_step;
  const args = [...step.args];
  return step.phrase.replace(/\{[a-z]+\}/g, (m) => args.shift() ?? m);
}

/** The command a When names, or null when its steps do not all name the same one. */
function commandOfWhen(when: readonly Step[]): SettledCommandName | null {
  if (when.length === 0) return null;
  const names = when.map((s) => COMMAND_WORDS.find(([, re]) => re.test(stepText(s)))?.[0] ?? null);
  return names[0] !== null && names.every((n) => n === names[0]) ? names[0] : null;
}

/** The scenarios labelled new that are of the form above, with the command each names. */
export function commandSettledCandidates(scenarios: readonly ProposedScenario[]): Array<{ name: string; command: SettledCommandName }> {
  const out: Array<{ name: string; command: SettledCommandName }> = [];
  for (const s of scenarios) {
    if (s.label !== "new" || s.examples) continue;
    const command = commandOfWhen(s.when);
    if (command === null || s.then.length === 0) continue;
    if (!s.then.every((t) => SUCCESS.test(stepText(t)) && !SPECIFIC.test(stepText(t)))) continue;
    out.push({ name: s.name, command });
  }
  return out;
}

/**
 * M63zzk (FR157 part 2): the quoted project file paths named by a scenario's Given steps, for example "src/main.tsx" or "package.json".
 * A quoted word (no spaces) holding a "/" or a file extension; for a library-phrase step its arguments count as the quoted parts.
 * A scenario whose Given names a file the untouched worktree lacks cannot be settled by running the command there.
 */
export function givenFilePaths(scenario: Pick<ProposedScenario, "given">): string[] {
  const out: string[] = [];
  collectFilePaths(scenario.given, out);
  return out;
}

/** M63zzzg (FR177 part 1): the quoted project file paths in every step (Given, When and Then) of a scenario, in order, without repeats. */
export function scenarioFilePaths(scenario: Pick<ProposedScenario, "given" | "when" | "then">): string[] {
  const out: string[] = [];
  collectFilePaths(scenario.given, out);
  collectFilePaths(scenario.when, out);
  collectFilePaths(scenario.then, out);
  return out;
}

/** M63zzzt-T2 (FR190 (2)): the check-menu step whose argument is an npm package name, not a file path. */
const PACKAGE_LISTED_PHRASE = "package.json lists the package {string}";
/** M63zzzt-T2 (FR190 (2)): a scoped npm package name, for example @vitejs/plugin-react. */
const SCOPED_PACKAGE_NAME = /^@[a-z0-9-~][a-z0-9-._~]*\/[a-z0-9-~][a-z0-9-._~]*$/;
const FILE_EXTENSION = /\.[A-Za-z][A-Za-z0-9]*$/;

/** M63zzzzzzv: whether the menu entries with this phrase exist (null for a library step). */
function menuBlanks(phrase: string): string[][] | null {
  const found = [...TYPESCRIPT_MENU, ...PYTHON_MENU].filter((e) => e.phrase === phrase);
  return found.length === 0 ? null : found.map((e) => e.blanks);
}
/** M63zzzzzzv: whether argument `i` is a path blank on any menu entry with this phrase. */
function pathBlankAt(phrase: string, i: number): boolean {
  return (menuBlanks(phrase) ?? []).some((b) => b[i] === "path" || b[i] === "pypath");
}

/** The file-path detection shared by givenFilePaths and scenarioFilePaths: appends each new path found in `steps` to `out`. */
function collectFilePaths(steps: readonly Step[], out: string[]): void {
  const consider = (word: string) => {
    if (/\s/.test(word) || word === "" || word.includes("://")) return;
    if (SCOPED_PACKAGE_NAME.test(word) && !FILE_EXTENSION.test(word)) return;
    if (word.includes("/") || FILE_EXTENSION.test(word)) if (!out.includes(word)) out.push(word);
  };
  for (const step of steps) {
    if (!("new_step" in step) && step.phrase === PACKAGE_LISTED_PHRASE) continue;
    for (const m of stepText(step).matchAll(/"([^"]*)"|'([^']*)'|“([^”]*)”/g)) consider(m[1] ?? m[2] ?? m[3] ?? "");
    if (!("new_step" in step)) {
      // M63zzzzzzv (FR258 (2)): on a menu step only a "path" / "pypath" argument is a file; a text argument such as "window.alert" is not.
      const blanks = menuBlanks(step.phrase);
      step.args.forEach((arg, i) => {
        if (blanks === null || pathBlankAt(step.phrase, i)) consider(String(arg));
      });
    }
  }
}

/**
 * M63zzzv (FR192 (1)): the files a scenario checks. Everything scenarioFilePaths returns, plus every bare file name written in the
 * text of a library phrase itself (its placeholders and quoted parts removed), for example package.json in
 * "package.json has the script {string}". A step's arguments are not newly considered, so a scoped package name is never a path.
 */
export function checkedFilePaths(scenario: Pick<ProposedScenario, "given" | "when" | "then">): string[] {
  const out = scenarioFilePaths(scenario);
  for (const step of [...scenario.given, ...scenario.when, ...scenario.then]) {
    if ("new_step" in step) continue;
    const text = step.phrase.replace(/"[^"]*"|'[^']*'|“[^”]*”/g, " ").replace(/\{[^}]*\}/g, " ");
    for (const raw of text.split(/\s+/)) {
      const word = raw.replace(/^[^A-Za-z0-9_.]+|[^A-Za-z0-9_]+$/g, "");
      if (word !== "" && !word.startsWith(".") && FILE_EXTENSION.test(word) && !out.includes(word)) out.push(word);
    }
  }
  return out;
}
