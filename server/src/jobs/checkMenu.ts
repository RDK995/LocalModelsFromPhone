/**
 * FR163: the server's fixed check menu. A job's checks are picked from this menu of ready-made, tested steps; the model only fills in
 * the blanks. The menu is data (one entry per step); the step definitions for every entry are one fixed file kept outside the server's
 * own typecheck (server/check-menu/<language>/ken-menu.steps.ts) and copied into a job's working copy as MENU_STEP_FILE.
 * The menu is append-only: a phrase once shipped is never removed or changed in meaning, so checks frozen by earlier jobs keep matching.
 * Nothing in the job pipeline uses this module yet.
 */

import { readFileSync } from "fs";
import { join } from "path";

export type MenuBlank = "path" | "package" | "script" | "text" | "command";
export type MenuEntry = {
  keyword: "Given" | "When" | "Then";
  /** The exact Cucumber expression. */
  phrase: string;
  /** One plain-words meaning. */
  meaning: string;
  /** The filled-in step text, without the keyword. */
  example: string;
  /** One type per {string}, in order. */
  blanks: MenuBlank[];
};

export const TYPESCRIPT_MENU: readonly MenuEntry[] = [
  {
    keyword: "Given",
    phrase: "the project folder has a package.json",
    meaning: "The project has a package.json file at its top level.",
    example: "the project folder has a package.json",
    blanks: [],
  },
  {
    keyword: "When",
    phrase: "I read the project's package.json",
    meaning: "Reads package.json so later steps can check its packages and scripts.",
    example: "I read the project's package.json",
    blanks: [],
  },
  {
    keyword: "When",
    phrase: "I look at the project files",
    meaning: "Looks at the files in the project folder so later steps can check them.",
    example: "I look at the project files",
    blanks: [],
  },
  {
    keyword: "When",
    phrase: "I run the project command {string}",
    meaning: "Runs one of the project's own commands (no shell) and records how it ended and what it printed.",
    example: 'I run the project command "bun run typecheck"',
    blanks: ["command"],
  },
  {
    keyword: "Then",
    phrase: "the file {string} exists",
    meaning: "The file is in the project folder.",
    example: 'the file "src/App.tsx" exists',
    blanks: ["path"],
  },
  {
    keyword: "Then",
    phrase: "the file {string} does not exist",
    meaning: "The file is not in the project folder.",
    example: 'the file "src/old.ts" does not exist',
    blanks: ["path"],
  },
  {
    keyword: "Then",
    phrase: "the file {string} contains {string}",
    meaning: "The file's text includes the given text.",
    example: 'the file "src/App.tsx" contains "export default"',
    blanks: ["path", "text"],
  },
  {
    keyword: "Then",
    phrase: "the file {string} does not contain {string}",
    meaning: "The file's text does not include the given text.",
    example: 'the file "src/App.tsx" does not contain "TODO"',
    blanks: ["path", "text"],
  },
  {
    keyword: "Then",
    phrase: "package.json lists the package {string}",
    meaning: "The package is listed under dependencies or devDependencies in package.json.",
    example: 'package.json lists the package "react"',
    blanks: ["package"],
  },
  {
    keyword: "Then",
    phrase: "the package {string} is installed",
    meaning: "The package's folder is in node_modules (node_modules/<name>/package.json exists).",
    example: 'the package "react" is installed',
    blanks: ["package"],
  },
  {
    keyword: "Then",
    phrase: "package.json has the script {string}",
    meaning: "package.json has a script with this name.",
    example: 'package.json has the script "build"',
    blanks: ["script"],
  },
  {
    keyword: "Then",
    phrase: "the command succeeded",
    meaning: "The command that was run ended with exit status 0.",
    example: "the command succeeded",
    blanks: [],
  },
  {
    keyword: "Then",
    phrase: "the command failed",
    meaning: "The command that was run ended with an exit status that is not 0.",
    example: "the command failed",
    blanks: [],
  },
  {
    keyword: "Then",
    phrase: "the command output contains {string}",
    meaning: "The command's output (standard output or error output) includes the given text.",
    example: 'the command output contains "0 errors"',
    blanks: ["text"],
  },
];

/** Path of the fixed step file inside a job's working copy. */
export const MENU_STEP_FILE = "features/steps/ken-menu.steps.ts";

const MENU_STEP_SOURCES: Readonly<Record<string, string>> = {
  typescript: join(import.meta.dir, "..", "..", "check-menu", "typescript", "ken-menu.steps.ts"),
};

/** The menu for a project language; undefined when the language has none (Python comes later). */
export function menuFor(language: string): readonly MenuEntry[] | undefined {
  return language === "typescript" ? TYPESCRIPT_MENU : undefined;
}

/** The text of the fixed step file for a language; undefined when the language has no menu. */
export function menuStepFileContent(language: string): string | undefined {
  const source = menuFor(language) === undefined ? undefined : MENU_STEP_SOURCES[language];
  return source === undefined ? undefined : readFileSync(source, "utf8");
}
