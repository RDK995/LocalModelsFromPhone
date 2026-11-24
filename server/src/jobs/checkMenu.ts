/**
 * FR163: the server's fixed check menu. A job's checks are picked from this menu of ready-made, tested steps; the model only fills in
 * the blanks. The menu is data (one entry per step); the step definitions for every entry are one fixed file kept outside the server's
 * own typecheck (server/check-menu/<language>/ken-menu.steps.ts) and copied into a job's working copy as MENU_STEP_FILE.
 * The menu is append-only: a phrase once shipped is never removed or changed in meaning, so checks frozen by earlier jobs keep matching.
 * The menu proposal check (checkMenuProposal and its helpers) is pure; the job pipeline calls it for a menu job (JobService, FR163 (3)).
 */

import { readFileSync } from "fs";
import { join } from "path";
import { nonCssSelectorReason } from "./cssSelector";
import { NPM_NAME } from "./packageInstall";
import { checkProposal, MAX_SCENARIOS, patternRegex, placeholderCount, type LibraryEntry, type Proposal, type Step } from "./scenarios";

export type MenuBlank = "path" | "package" | "script" | "text" | "command" | "tag" | "attribute" | "keypath" | "function" | "selector" | "value"
  | "pypath" | "pytext" | "pyvalue" | "pypackage" | "pycommand" | "pyfunction";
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
  {
    keyword: "When",
    phrase: "I render the component in {string}",
    meaning: "Draws the component that the file exports by default, with the project's own React, and keeps the markup it produces.",
    example: 'I render the component in "src/App.tsx"',
    blanks: ["path"],
  },
  {
    keyword: "When",
    phrase: "I render the component {string} in {string}",
    meaning: "Draws the named component exported by the file, with the project's own React, and keeps the markup it produces.",
    example: 'I render the component "Greeting" in "src/Greeting.tsx"',
    blanks: ["function", "path"],
  },
  {
    keyword: "When",
    phrase: "I read the page {string}",
    meaning: "Reads a page file (such as index.html) so later steps can check the elements in it.",
    example: 'I read the page "index.html"',
    blanks: ["path"],
  },
  {
    keyword: "Then",
    phrase: "the page has an element {string}",
    meaning: "The rendered or read page has at least one element with this tag.",
    example: 'the page has an element "header"',
    blanks: ["tag"],
  },
  {
    keyword: "Then",
    phrase: "the page has an element {string} with the text {string}",
    meaning: "Some element with this tag has the given text inside it (tags removed, spaces collapsed).",
    example: 'the page has an element "h1" with the text "Welcome"',
    blanks: ["tag", "text"],
  },
  {
    keyword: "Then",
    phrase: "the page has an element {string} with the attribute {string} set to {string}",
    meaning: 'Some element with this tag has the attribute set to exactly this value. For a yes-or-no (boolean) attribute such as "disabled" or "checked", use "true" to mean some element with this tag has it and "false" to mean none has it; for any other attribute "true" and "false" are only those words, and to check that no element with this tag has the attribute use "the page has no element {string} with the attribute {string}". For "class", the same class names in any order count.',
    example: 'the page has an element "input" with the attribute "type" set to "text"',
    blanks: ["tag", "attribute", "text"],
  },
  {
    keyword: "Then",
    phrase: "the page contains the text {string}",
    meaning: "The text of the whole page (tags removed, spaces collapsed) includes the given text.",
    example: 'the page contains the text "Hello"',
    blanks: ["text"],
  },
  {
    keyword: "Then",
    phrase: "the JSON file {string} has the key {string}",
    meaning: "The JSON file (plain JSON, no comments) has a value at this dotted key path, such as compilerOptions.jsx.",
    example: 'the JSON file "package.json" has the key "scripts.build"',
    blanks: ["path", "keypath"],
  },
  {
    keyword: "Then",
    phrase: "the JSON file {string} has {string} set to {string}",
    meaning: "The value at this dotted key path in the JSON file, written as text (strings as they are, other values as JSON), equals the given text.",
    example: 'the JSON file "tsconfig.json" has "compilerOptions.jsx" set to "react-jsx"',
    blanks: ["path", "keypath", "text"],
  },
  {
    keyword: "Then",
    phrase: "the JSON file {string} has {string} including {string}",
    meaning: "The value at this dotted key path in the JSON file is a list that holds an item equal to the given text.",
    example: 'the JSON file "tsconfig.json" has "compilerOptions.lib" including "DOM"',
    blanks: ["path", "keypath", "text"],
  },
  {
    keyword: "When",
    phrase: "I call the function {string} in {string} with {string}",
    meaning: "Calls the named exported function of the file with this one text argument (waiting for it if it is async) and records what it returned or threw.",
    example: 'I call the function "slugify" in "src/slugify.ts" with "Hello World"',
    blanks: ["function", "path", "value"],
  },
  {
    keyword: "When",
    phrase: "I call the function {string} in {string} with no arguments",
    meaning: "Calls the named exported function of the file with no arguments (waiting for it if it is async) and records what it returned or threw.",
    example: 'I call the function "loadItems" in "src/items.ts" with no arguments',
    blanks: ["function", "path"],
  },
  {
    keyword: "Then",
    phrase: "the result is {string}",
    meaning: "What the function returned, written as text (strings as they are, other values as JSON), equals the given text.",
    example: 'the result is "hello-world"',
    blanks: ["text"],
  },
  {
    keyword: "Then",
    phrase: "the result contains {string}",
    meaning: "What the function returned, written as text, includes the given text.",
    example: 'the result contains "world"',
    blanks: ["text"],
  },
  {
    keyword: "Then",
    phrase: "the call failed with a message containing {string}",
    meaning: "The function threw an error (or its promise was rejected) and the error message includes the given text.",
    example: 'the call failed with a message containing "empty name"',
    blanks: ["text"],
  },
  {
    keyword: "When",
    phrase: "I open the component in {string}",
    meaning: "Opens the component that the file exports by default in a simulated browser page, with the project's own React, so later steps can type and click in it. Saved browser data from an earlier open in the same scenario is kept, so opening again works like refreshing the page; each scenario starts with none.",
    example: 'I open the component in "src/App.tsx"',
    blanks: ["path"],
  },
  {
    keyword: "When",
    phrase: "I open the component {string} in {string}",
    meaning: "Opens the named component exported by the file in a simulated browser page, with the project's own React, so later steps can type and click in it. Saved browser data from an earlier open in the same scenario is kept, so opening again works like refreshing the page; each scenario starts with none.",
    example: 'I open the component "Form" in "src/Form.tsx"',
    blanks: ["function", "path"],
  },
  {
    keyword: "When",
    phrase: "I open the page {string}",
    meaning: "Opens the HTML file in the simulated browser page and runs only its <script type=\"module\" src> files (inline scripts and non-module scripts are not run), so later steps can look at it, type and click in it. Saved browser data from an earlier open in the same scenario is kept, so opening again works like refreshing the page; each scenario starts with none.",
    example: 'I open the page "src/index.html"',
    blanks: ["path"],
  },
  {
    keyword: "When",
    phrase: "I type {string} into {string}",
    meaning: "Types the text into the first field on the opened page that matches the selector, the way a person would (the page reacts to it).",
    example: 'I type "Ada" into "input[type=text]"',
    blanks: ["text", "selector"],
  },
  {
    keyword: "When",
    phrase: "I click {string}",
    meaning: "Clicks the first element on the opened page that matches the selector; clicking a submit button submits its form.",
    example: 'I click "button[type=submit]"',
    blanks: ["selector"],
  },
  {
    keyword: "When",
    phrase: "I click the button with the text {string}",
    meaning: "Clicks the first button (or submit input) on the opened page whose text or value includes the given text.",
    example: 'I click the button with the text "Submit"',
    blanks: ["text"],
  },
  {
    keyword: "Then",
    phrase: "the field {string} has the value {string}",
    meaning: "The first field on the opened page that matches the selector currently holds exactly the given value.",
    example: 'the field "input[type=text]" has the value "Ada"',
    blanks: ["selector", "value"],
  },
  {
    keyword: "Then",
    phrase: "the element {string} has the text {string}",
    meaning: "On the opened simulated page, the first element the selector matches has the given text inside it (spaces collapsed).",
    example: 'the element "p#result" has the text "Ada"',
    blanks: ["selector", "text"],
  },
  {
    keyword: "Then",
    phrase: "the page has no element {string} with the attribute {string}",
    meaning: "The rendered or read page has at least one element with this tag, and none of them has this attribute (whatever its value).",
    example: 'the page has no element "input" with the attribute "placeholder"',
    blanks: ["tag", "attribute"],
  },
  {
    keyword: "Then",
    phrase: "the console logged {string}",
    meaning:
      "The opened page's own code wrote a message containing this text (spaces collapsed) with console.log, console.info, console.warn or console.error; this is not the output of a command and not about an element on the page.",
    example: 'the console logged "Test Value 123"',
    blanks: ["text"],
  },
  {
    keyword: "Then",
    phrase: "an alert popped up with the text {string}",
    meaning: "A browser pop-up (window.alert, confirm or prompt) showed this text (spaces collapsed); this is not about an element on the page.",
    example: 'an alert popped up with the text "Hello World"',
    blanks: ["text"],
  },
  {
    keyword: "Then",
    phrase: "no alert popped up",
    meaning: "No browser pop-up (window.alert, confirm or prompt) was shown; this is not about an element on the page.",
    example: "no alert popped up",
    blanks: [],
  },
];

/** FR167: the Python check menu (behave parse patterns with quoted named fields); its step definitions are server/check-menu/python/ken_menu_steps.py. */
export const PYTHON_MENU: readonly MenuEntry[] = [
  {
    keyword: "Given",
    phrase: "the project folder has a pyproject.toml",
    meaning: "The project has a pyproject.toml file at its top level.",
    example: "the project folder has a pyproject.toml",
    blanks: [],
  },
  {
    keyword: "When",
    phrase: "I read the project's pyproject.toml",
    meaning: "Reads pyproject.toml so later steps can check its packages.",
    example: "I read the project's pyproject.toml",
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
    phrase: "I run the project command \"{command}\"",
    meaning: "Runs one of the project's own commands (no shell) and records how it ended and what it printed.",
    example: "I run the project command \"uv run pytest\"",
    blanks: ["pycommand"],
  },
  {
    keyword: "When",
    phrase: "I call the function \"{name}\" in \"{path}\" with \"{value}\"",
    meaning: "Calls the named function of the Python file with this one text argument (waiting for it if it is async) and records what it returned or raised.",
    example: "I call the function \"slugify\" in \"src/kit/slug.py\" with \"Hello World\"",
    blanks: ["pyfunction", "pypath", "pyvalue"],
  },
  {
    keyword: "When",
    phrase: "I call the function \"{name}\" in \"{path}\" with no arguments",
    meaning: "Calls the named function of the Python file with no arguments (waiting for it if it is async) and records what it returned or raised.",
    example: "I call the function \"load_items\" in \"src/kit/items.py\" with no arguments",
    blanks: ["pyfunction", "pypath"],
  },
  {
    keyword: "Then",
    phrase: "the file \"{path}\" exists",
    meaning: "The file is in the project folder.",
    example: "the file \"src/kit/slug.py\" exists",
    blanks: ["pypath"],
  },
  {
    keyword: "Then",
    phrase: "the file \"{path}\" does not exist",
    meaning: "The file is not in the project folder.",
    example: "the file \"src/kit/old.py\" does not exist",
    blanks: ["pypath"],
  },
  {
    keyword: "Then",
    phrase: "the file \"{path}\" contains \"{text}\"",
    meaning: "The file's text includes the given text.",
    example: "the file \"src/kit/slug.py\" contains \"def slugify\"",
    blanks: ["pypath", "pytext"],
  },
  {
    keyword: "Then",
    phrase: "the file \"{path}\" does not contain \"{text}\"",
    meaning: "The file's text does not include the given text.",
    example: "the file \"src/kit/slug.py\" does not contain \"TODO\"",
    blanks: ["pypath", "pytext"],
  },
  {
    keyword: "Then",
    phrase: "pyproject.toml lists the package \"{name}\"",
    meaning: "The package is listed under project dependencies or in a dependency group in pyproject.toml (names compared the way pip does, ignoring version).",
    example: "pyproject.toml lists the package \"requests\"",
    blanks: ["pypackage"],
  },
  {
    keyword: "Then",
    phrase: "the package \"{name}\" is installed",
    meaning: "The package is installed in the project's Python environment.",
    example: "the package \"requests\" is installed",
    blanks: ["pypackage"],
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
    phrase: "the command output contains \"{text}\"",
    meaning: "The command's output (standard output or error output) includes the given text.",
    example: "the command output contains \"passed\"",
    blanks: ["pytext"],
  },
  {
    keyword: "Then",
    phrase: "the JSON file \"{path}\" has the key \"{key}\"",
    meaning: "The JSON file (plain JSON, no comments) has a value at this dotted key path, such as scripts.build.",
    example: "the JSON file \"data/config.json\" has the key \"server.port\"",
    blanks: ["pypath", "keypath"],
  },
  {
    keyword: "Then",
    phrase: "the JSON file \"{path}\" has \"{key}\" set to \"{value}\"",
    meaning: "The value at this dotted key path in the JSON file, written as text (strings as they are, other values as JSON), equals the given text.",
    example: "the JSON file \"data/config.json\" has \"server.port\" set to \"8080\"",
    blanks: ["pypath", "keypath", "pyvalue"],
  },
  {
    keyword: "Then",
    phrase: "the TOML file \"{path}\" has the key \"{key}\"",
    meaning: "The TOML file has a value at this dotted key path, such as tool.ruff.line-length.",
    example: "the TOML file \"pyproject.toml\" has the key \"tool.ruff.line-length\"",
    blanks: ["pypath", "keypath"],
  },
  {
    keyword: "Then",
    phrase: "the TOML file \"{path}\" has \"{key}\" set to \"{value}\"",
    meaning: "The value at this dotted key path in the TOML file, written as text (strings as they are, other values as JSON), equals the given text.",
    example: "the TOML file \"pyproject.toml\" has \"tool.ruff.line-length\" set to \"100\"",
    blanks: ["pypath", "keypath", "pyvalue"],
  },
  {
    keyword: "Then",
    phrase: "the result is \"{value}\"",
    meaning: "What the function returned, written as text (strings as they are, other values as JSON), equals the given text.",
    example: "the result is \"hello-world\"",
    blanks: ["pyvalue"],
  },
  {
    keyword: "Then",
    phrase: "the result contains \"{text}\"",
    meaning: "What the function returned, written as text, includes the given text.",
    example: "the result contains \"world\"",
    blanks: ["pytext"],
  },
  {
    keyword: "Then",
    phrase: "the call failed with a message containing \"{text}\"",
    meaning: "The function raised an error and the error message includes the given text.",
    example: "the call failed with a message containing \"empty name\"",
    blanks: ["pytext"],
  },
];

/** Path of the fixed step file inside a job's working copy. */
export const MENU_STEP_FILE = "features/steps/ken-menu.steps.ts";

const MENU_STEP_SOURCES: Readonly<Record<string, string>> = {
  typescript: join(import.meta.dir, "..", "..", "check-menu", "typescript", "ken-menu.steps.ts"),
  python: join(import.meta.dir, "..", "..", "check-menu", "python", "ken_menu_steps.py"),
};

/** Path of the Python fixed step file inside a job's working copy. */
export const PYTHON_MENU_STEP_FILE = "features/steps/ken_menu_steps.py";

/** Path of the fixed step file inside a job's working copy for a language; undefined when the language has no menu. */
export function menuStepFilePath(language: string): string | undefined {
  return language === "typescript" ? MENU_STEP_FILE : language === "python" ? PYTHON_MENU_STEP_FILE : undefined;
}

/** The menu for a project language; undefined when the language has none. */
export function menuFor(language: string): readonly MenuEntry[] | undefined {
  return language === "typescript" ? TYPESCRIPT_MENU : language === "python" ? PYTHON_MENU : undefined;
}

/** The text of the fixed step file for a language; undefined when the language has no menu. */
export function menuStepFileContent(language: string): string | undefined {
  const source = menuFor(language) === undefined ? undefined : MENU_STEP_SOURCES[language];
  return source === undefined ? undefined : readFileSync(source, "utf8");
}

// ---------------------------------------------------------------- the menu proposal check (FR163 (2), (3))

/** The project's own commands a menu `command` blank may name. */
export type MenuCommands = { unit?: string; typecheck?: string; lint?: string; scenarios?: string; scripts?: Record<string, string> };

const SCRIPT_NAME = /^[A-Za-z0-9:_-]{1,64}$/;
const TAG_NAME = /^[a-z][a-z0-9-]{0,31}$/;
const ATTRIBUTE_NAME = /^[A-Za-z_:][A-Za-z0-9_.:-]{0,63}$/;
const KEYPATH_NAME = /^[A-Za-z0-9_$@-]+$/;
const KEYPATH_MAX_SEGMENTS = 8;
const KEYPATH_MAX_LENGTH = 200;
const FUNCTION_NAME = /^[A-Za-z_$][A-Za-z0-9_$]{0,63}$/;
const PY_PACKAGE_NAME = /^[A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9])?$/;
const PY_FUNCTION_NAME = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;
/** FR215: the folders checks may not look at, one definition for checkBlank's "path"/"pypath" and the plan check. */
export const TS_HARNESS_FOLDERS = ["features", "node_modules", ".git"] as const;
export const PY_HARNESS_FOLDERS = ["features", ".venv", ".git"] as const;

/**
 * FR215: the paths in `text` that start in one of `folders` (folder, then "/"), as written, deduped, in order. A path starts at
 * the beginning of the text or after a character that is not part of a path, so "src/features/a.ts" and "features" do not match.
 */
export function harnessFolderPaths(text: string, folders: readonly string[]): string[] {
  const names = folders.map((f) => f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  const found = new RegExp(`(?<![\\w./~-])(?:\\./)?(?:${names})/[^\\s"'\`)\\]>,;]*`, "g");
  const out: string[] = [];
  for (const m of text.matchAll(found)) {
    const path = m[0].replace(/[.:!?]+$/, "");
    if (!out.includes(path)) out.push(path);
  }
  return out;
}

const tidy = (s: string): string => s.trim().replace(/\s+/g, " ");

/** Undefined when the value fits the blank's type, else the broken rule in plain words. */
export function checkBlank(type: MenuBlank, value: string, commands: MenuCommands): string | undefined {
  switch (type) {
    case "path": {
      if (value === "" || value.length > 200) return "is not a file path; use a non-empty path of at most 200 characters, such as \"src/App.tsx\"";
      if (value.startsWith("/") || value.includes("\\") || value.split("/").includes("..")) {
        return "is not a project-relative path; use a path inside the project with no leading \"/\", no \"..\" and no backslash, such as \"src/App.tsx\"";
      }
      if (TS_HARNESS_FOLDERS.some((d) => value === d || value.startsWith(`${d}/`))) {
        return "is in a folder checks may not look at; use a path outside features/, node_modules/ and .git/, such as \"src/App.tsx\"";
      }
      return undefined;
    }
    case "package":
      return value.length <= 214 && NPM_NAME.test(value) ? undefined : "is not a package name; use the npm name, such as \"react\"";
    case "script":
      return SCRIPT_NAME.test(value) ? undefined : "is not a script name; use letters, digits, \":\", \"_\" or \"-\" (at most 64), such as \"build\"";
    case "text":
      return value.trim() !== "" && value.length <= 200 && !/[\n\r]/.test(value)
        ? undefined
        : "is not usable text; use one line of text, not empty, at most 200 characters";
    case "command": {
      const cmd = tidy(value);
      if (commands.scenarios !== undefined && cmd === tidy(commands.scenarios)) {
        return "is the scenarios command, which checks may not run; use the project's unit, typecheck or lint command, or \"bun run <script>\"";
      }
      if ([commands.unit, commands.typecheck, commands.lint].some((c) => c !== undefined && tidy(c) !== "" && tidy(c) === cmd)) return undefined;
      const m = /^bun run (\S+)$/.exec(cmd);
      if (m && SCRIPT_NAME.test(m[1]!)) return undefined;
      return "is not an allowed command; use the project's unit, typecheck or lint command, or \"bun run <script>\"";
    }
    case "tag":
      return TAG_NAME.test(value) ? undefined : "is not an HTML tag name; use lowercase letters, digits and \"-\", starting with a letter (at most 32), such as \"header\"";
    case "attribute":
      return ATTRIBUTE_NAME.test(value)
        ? undefined
        : "is not an attribute name; use letters, digits, \"_\", \".\", \":\" or \"-\", starting with a letter, \"_\" or \":\" (at most 64), such as \"aria-label\"";
    case "keypath": {
      const segments = value.split(".");
      const ok = value.length <= KEYPATH_MAX_LENGTH && segments.length <= KEYPATH_MAX_SEGMENTS && segments.every((g) => KEYPATH_NAME.test(g));
      return ok
        ? undefined
        : "is not a key path; use 1 to 8 names joined by \".\", each made of letters, digits, \"_\", \"$\", \"@\" or \"-\" (at most 200 characters), such as \"compilerOptions.jsx\"";
    }
    case "function":
      return FUNCTION_NAME.test(value)
        ? undefined
        : "is not a function name; use a JavaScript name of letters, digits, \"_\" or \"$\", not starting with a digit (at most 64), such as \"greet\"";
    case "pypath": {
      if (value.includes('"')) return "may not hold a double quote (the field sits inside quotes in the step text)";
      if (value === "" || value.length > 200) return "is not a file path; use a non-empty path of at most 200 characters, such as \"src/kit/app.py\"";
      if (value.startsWith("/") || value.includes("\\") || value.split("/").includes("..")) {
        return "is not a project-relative path; use a path inside the project with no leading \"/\", no \"..\" and no backslash, such as \"src/kit/app.py\"";
      }
      if (PY_HARNESS_FOLDERS.some((d) => value === d || value.startsWith(`${d}/`))) {
        return "is in a folder checks may not look at; use a path outside features/, .venv/ and .git/, such as \"src/kit/app.py\"";
      }
      return undefined;
    }
    case "pytext":
    case "pyvalue": {
      if (value.includes('"')) return "may not hold a double quote (the field sits inside quotes in the step text)";
      if (value.length > 200 || /[\n\r]/.test(value)) return "is not usable text; use one line of text of at most 200 characters";
      return type === "pytext" && value.trim() === "" ? "is not usable text; use one line of text, not empty, at most 200 characters" : undefined;
    }
    case "value":
      return value.length <= 200 && !/[\n\r]/.test(value) ? undefined : "is not usable text; use one line of text of at most 200 characters (it may be empty)";
    case "pypackage":
      return value.length <= 214 && PY_PACKAGE_NAME.test(value) ? undefined : "is not a package name; use the PyPI name, such as \"requests\"";
    case "pycommand": {
      const cmd = tidy(value);
      if (commands.scenarios !== undefined && cmd === tidy(commands.scenarios)) {
        return "is the scenarios command, which checks may not run; use the project's unit, typecheck or lint command";
      }
      if ([commands.unit, commands.typecheck, commands.lint].some((c) => c !== undefined && tidy(c) !== "" && tidy(c) === cmd)) return undefined;
      return "is not an allowed command; use the project's unit, typecheck or lint command";
    }
    case "pyfunction":
      return PY_FUNCTION_NAME.test(value)
        ? undefined
        : "is not a function name; use a Python name of letters, digits or \"_\", not starting with a digit (at most 64), such as \"greet\"";
    case "selector":
      if (value.trim() === "" || value.length > 200 || /[\n\r]/.test(value)) {
        return "is not a CSS selector; use one line of at most 200 characters, such as \"input[type=text]\"";
      }
      return nonCssSelectorReason(value);
  }
}

const FILL: Record<string, string> = { "{string}": '"x"', "{int}": "1", "{float}": "1.5", "{word}": "x" };
const fillIn = (phrase: string): string => phrase.replace(/\{[^{}]*\}/g, (ph) => FILL[ph] ?? "x");
const safeRegex = (pattern: string): RegExp | undefined => {
  try {
    return patternRegex(pattern);
  } catch {
    return undefined;
  }
};

/** The phrases a menu job may pick: every menu phrase, and the project's library phrases that do not clash with the menu. */
export function offeredPhrases(menu: readonly MenuEntry[], library: string[]): { menu: string[]; library: string[] } {
  const menuRegexes = menu.map((e) => safeRegex(e.phrase));
  const kept = library.filter((lib) => {
    if (menu.some((e) => e.phrase === lib)) return false;
    const libRegex = safeRegex(lib);
    if (libRegex !== undefined && menu.some((e) => libRegex.test(e.example))) return false;
    const filled = fillIn(lib);
    return !menuRegexes.some((r) => r?.test(filled));
  });
  return { menu: menu.map((e) => e.phrase), library: [...new Set(kept)] };
}

type Schema = Record<string, unknown>;

/** The JSON schema for a menu proposal: like proposalSchema, but a step is only a listed phrase with its values, and there is no Examples table. */
export function menuProposalSchema(offered: string[], maxScenarios: number = MAX_SCENARIOS, minScenarios: number = 1): Schema {
  const str: Schema = { type: "string" };
  // FR217 (2): a step value is one line, so no line break (LF or CR) in an args item.
  const argStr: Schema = { type: "string", pattern: "^[^\\n\\r]*$" };
  const step: Schema = {
    type: "object",
    properties: { phrase: { type: "string", enum: [...offered] }, args: { type: "array", items: argStr } },
    required: ["phrase", "args"],
    additionalProperties: false,
  };
  const steps: Schema = { type: "array", items: step, minItems: 1 };
  return {
    type: "object",
    properties: {
      feature: str,
      scenarios: {
        type: "array",
        minItems: minScenarios,
        maxItems: maxScenarios,
        items: {
          type: "object",
          properties: { name: str, label: { type: "string", enum: ["new", "keeps_working"] }, given: steps, when: steps, then: steps },
          required: ["name", "label", "given", "when", "then"],
          additionalProperties: false,
        },
      },
      not_checked: { type: "array", items: { type: "string", maxLength: 200 }, maxItems: 5 },
    },
    required: ["feature", "scenarios"],
    additionalProperties: false,
  };
}

/** FR163 (3): the check menu as a numbered list (keyword, phrase, meaning, example), then the project's library phrases a menu job may also use. */
export function checkMenuBlock(menu: readonly MenuEntry[], library: string[]): string {
  const values = (n: number) => (n === 0 ? "takes no values (args: [])" : `takes ${n} value${n === 1 ? "" : "s"} (args: ${n} string${n === 1 ? "" : "s"})`);
  const entries = menu.map((e, i) => `${i + 1}. ${e.keyword} "${e.phrase}" - ${values(e.blanks.length)}. ${e.meaning} Example: ${e.keyword} ${e.example}`);
  const text =
    `The check menu (the only steps a scenario may use, with each {string} filled in; there are no new steps, no Scenario Outline and no Examples table):\n${entries.join("\n")}`;
  if (library.length === 0) return text;
  const lines = library.map((phrase) => `- "${phrase}" - ${values(placeholderCount(phrase))}`);
  return `${text}\n\nThe project's library step phrases, which may be used too (use a phrase exactly, with exactly this many values in args):\n${lines.join("\n")}`;
}

const POINTER = "Pick steps only from the check menu list in the request.";
const isRec = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const GROUPS = [["given", "Given"], ["when", "When"], ["then", "Then"]] as const;

/** FR172 (4): a menu step that was listed under another group and was moved to the end of its own group. */
export type MenuStepMove = { scenario: string; step: string; from: "Given" | "When" | "Then"; to: "Given" | "When" | "Then"; kind?: "open-first" };
export type MenuProposalResult = { ok: true; value: Proposal; notChecked: string[]; moved?: MenuStepMove[] } | { ok: false; reason: string };

/** One plain-words line naming each moved step, for a job event. */
export function movedStepsDetail(moved: readonly MenuStepMove[]): string {
  const groupMoves = moved.filter((m) => m.kind === undefined);
  const group = groupMoves.length === 0 ? "" : `Menu steps listed under the wrong group were moved to their own group: ${groupMoves.map((m) => `${m.step} (scenario "${m.scenario}", from ${m.from} to ${m.to})`).join("; ")}.`;
  const open = moved.filter((m) => m.kind === "open-first").map((m) => `The open step "${m.step}" was moved to the front of ${m.to} in scenario "${m.scenario}" so the page is open before it is used.`);
  return [group, ...open].filter((x) => x !== "").join(" ");
}

const fillBlanks = (phrase: string, args: string[]): string => {
  let i = 0;
  return phrase.replace(/\{string\}/g, () => `"${args[i++] ?? ""}"`);
};

/** HTML yes-or-no attributes (FR187). Must stay identical to the BOOLEAN_ATTRIBUTES list in server/check-menu/typescript/ken-menu.steps.ts. */
export const BOOLEAN_ATTRIBUTES: readonly string[] = ["allowfullscreen", "async", "autofocus", "autoplay", "checked", "controls", "default", "defer", "disabled", "formnovalidate", "hidden", "inert", "ismap", "itemscope", "loop", "multiple", "muted", "nomodule", "novalidate", "open", "playsinline", "readonly", "required", "reversed", "selected"];
const BOOLEAN_ATTR_PHRASE = "the page has an element {string} with the attribute {string} set to {string}";
export const ABSENT_ATTR_PHRASE = "the page has no element {string} with the attribute {string}";
const wordValued = (attr: string): boolean => attr.startsWith("aria-") || attr.startsWith("data-") || ["contenteditable", "draggable", "spellcheck"].includes(attr);
const RUN_PHRASE = "I run the project command {string}";
const OUTPUT_PHRASE = "the command output contains {string}";
/** FR259 (1), (4): steps that read a command's result, steps that need an open page, and the steps that open one. */
const RUN_PHRASES: readonly string[] = [RUN_PHRASE, 'I run the project command "{command}"'];
const COMMAND_RESULT_PHRASES: readonly string[] = [OUTPUT_PHRASE, "the command succeeded", "the command failed", 'the command output contains "{text}"'];
const SCREEN_PHRASES: readonly string[] = ["I type {string} into {string}", "I click {string}", "I click the button with the text {string}", "the field {string} has the value {string}", "the element {string} has the text {string}", "an alert popped up with the text {string}", "no alert popped up", "the console logged {string}"];
const OPEN_PHRASES: readonly string[] = ["I open the component in {string}", "I open the component {string} in {string}", "I open the page {string}"];

/** FR236 (2): a command that runs the project's test runner (bun test), by the unit command, "bun run test", or a "bun run <name>" script that runs it. */
function isTestRunnerCommand(command: string, commands: MenuCommands): boolean {
  const cmd = tidy(command);
  if (commands.unit !== undefined && tidy(commands.unit) !== "" && tidy(commands.unit) === cmd) return true;
  if (/^bun test(\s|$)/.test(cmd) || cmd === "bun run test") return true;
  const m = /^bun run (\S+)$/.exec(cmd);
  if (m === null || commands.scripts === undefined || !Object.prototype.hasOwnProperty.call(commands.scripts, m[1]!)) return false;
  return /^bun test(\s|$)/.test(tidy(commands.scripts[m[1]!]!));
}

/** FR236 (2): the words a test runner prints as its own totals ("4 pass", "0 fail", "Ran 4 tests", "expect() calls"); a passing run prints no test names. */
function isRunnerTotal(text: string): boolean {
  const t = text.trim();
  return /^\d*\s*(pass|fail)$/i.test(t) || t.includes("expect() call") || /^Ran \d+ tests?/.test(t);
}

/**
 * Fix 2026-11-24 (FR132 with FR163): why checks carried from an earlier try cannot be a menu job's checks (a new step, or a phrase not on
 * the menu), or undefined when they fit. Checks approved before menu mode was on are new steps whose code the menu job never writes.
 */
export function carriedChecksOffMenu(proposal: unknown, opts: Parameters<typeof checkMenuProposal>[1]): string | undefined {
  const verdict = checkMenuProposal(proposal, opts);
  return verdict.ok ? undefined : verdict.reason;
}

/** The typed menu proposal and its not_checked list, or the first reason it breaks the menu rules (scenario, step, blank and rule). Never throws. */
export function checkMenuProposal(
  value: unknown,
  opts: { menu: readonly MenuEntry[]; library: string[]; commands: MenuCommands; maxScenarios?: number; minScenarios?: number; keyedLibrary?: readonly LibraryEntry[] }
): MenuProposalResult {
  const fail = (reason: string): { ok: false; reason: string } => ({ ok: false, reason });
  try {
    const offered = offeredPhrases(opts.menu, opts.library);
    const allowed = new Set([...offered.menu, ...offered.library]);
    const max = opts.maxScenarios ?? MAX_SCENARIOS;
    const min = opts.minScenarios ?? 1;
    if (!isRec(value)) return fail("The reply must be a JSON object with a feature and scenarios.");
    // Menu-only rules on the raw reply, so the reasons name the menu rather than the step library.
    const list = value.scenarios;
    if (Array.isArray(list)) {
      if (list.length < min || list.length > max) return fail(`"scenarios" must be a list of ${min} to ${max} scenarios.`);
      for (const s of list) {
        if (!isRec(s)) continue;
        const at = `Scenario "${String(s.name)}"`;
        if (s.examples !== undefined) return fail(`${at}: menu jobs take no Examples table; write each scenario with its own values.`);
        for (const [group, kw] of GROUPS) {
          const steps = s[group];
          if (!Array.isArray(steps)) continue;
          for (const st of steps) {
            if (!isRec(st)) continue;
            if (st.new_step !== undefined) return fail(`${at}, ${kw} step: menu jobs pick only listed steps, not a new step. ${POINTER}`);
            if (typeof st.phrase === "string" && !allowed.has(st.phrase)) {
              return fail(`${at}, step "${kw} ${st.phrase}": this phrase is not on the menu. ${POINTER}`);
            }
          }
        }
      }
    }
    // The base shape (names, labels, step groups, args) is checkProposal's; its scenario limit is fixed, so only 1 to MAX_SCENARIOS reaches it.
    let proposal: Proposal;
    if (Array.isArray(list) && list.length === 0) {
      if (typeof value.feature !== "string" || value.feature.trim() === "") return fail('The proposal needs a non-empty "feature" title.');
      proposal = { feature: value.feature, scenarios: [] };
    } else {
      const base = checkProposal(value, [...allowed], opts.keyedLibrary);
      if (!base.ok) return fail(base.reason);
      proposal = base.value;
    }
    const byPhrase = new Map(opts.menu.map((e) => [e.phrase, e]));
    // FR172 (4): a menu step listed under another group goes to the end of its own group, unless that would empty a group the scenario had.
    const moved: MenuStepMove[] = [];
    let refusal: string | undefined;
    proposal = {
      ...proposal,
      scenarios: proposal.scenarios.map((sc) => {
        const next: Record<(typeof GROUPS)[number][0], Step[]> = { given: [], when: [], then: [] };
        const appended: Record<(typeof GROUPS)[number][0], Step[]> = { given: [], when: [], then: [] };
        const own: MenuStepMove[] = [];
        let firstRefusal: string | undefined;
        for (const [group, kw] of GROUPS) {
          for (const st of sc[group] as Step[]) {
            const entry = "phrase" in st && offered.menu.includes(st.phrase) ? byPhrase.get(st.phrase) : undefined;
            if (entry === undefined || entry.keyword === kw) {
              next[group].push(st);
              continue;
            }
            const target = GROUPS.find(([, k]) => k === entry.keyword)![0];
            appended[target].push(st);
            own.push({ scenario: sc.name, step: `${entry.keyword} ${fillBlanks((st as { phrase: string }).phrase, (st as { args: string[] }).args)}`, from: kw, to: entry.keyword });
            firstRefusal ??= `Scenario "${sc.name}", step "${kw} ${(st as { phrase: string }).phrase}": this is a ${entry.keyword} step, so it belongs in the ${entry.keyword} group, not ${kw}.`;
          }
        }
        if (own.length === 0) return sc;
        const result = { given: [...next.given, ...appended.given], when: [...next.when, ...appended.when], then: [...next.then, ...appended.then] };
        if (GROUPS.some(([g]) => (sc[g] as Step[]).length > 0 && result[g].length === 0)) {
          refusal ??= firstRefusal;
          return sc;
        }
        moved.push(...own);
        return { ...sc, ...result };
      }),
    };
    if (refusal !== undefined) return fail(refusal);
    // FR187: a yes-or-no attribute's value is written as "true" or "false"; this runs before the blank rules (which reject an empty text).
    let boolRefusal: string | undefined;
    proposal = {
      ...proposal,
      scenarios: proposal.scenarios.map((sc) => {
        const out = { ...sc } as Record<string, unknown>;
        for (const [group, kw] of GROUPS) {
          out[group] = (sc[group] as Step[]).map((st) => {
            if (!("phrase" in st) || st.phrase !== BOOLEAN_ATTR_PHRASE || !offered.menu.includes(st.phrase) || st.args.length !== 3) return st;
            const attr = st.args[1]!.toLowerCase();
            if (!BOOLEAN_ATTRIBUTES.includes(attr)) {
              // FR252 (2): an ordinary attribute has no "true"/"false" meaning; "false" means it is not there, "true" is turned down.
              if (wordValued(attr)) return st;
              const word = st.args[2]!.toLowerCase();
              const absentOffered = offered.menu.includes(ABSENT_ATTR_PHRASE);
              if (word === "false" && absentOffered) return { ...st, phrase: ABSENT_ATTR_PHRASE, args: [st.args[0]!, st.args[1]!] };
              if (word === "true") {
                boolRefusal ??= `Scenario "${sc.name}", step "${kw} ${st.phrase}": "${st.args[2]}" is not a value of "${st.args[1]}", which is not a yes-or-no attribute; set it to the value the attribute should have${absentOffered ? `, or use "Then ${ABSENT_ATTR_PHRASE}" to check that no "${st.args[0]}" element has it` : ""}.`;
              }
              return st;
            }
            const v = st.args[2]!.toLowerCase();
            if (v === "true" || v === "" || v === attr) return { ...st, args: [st.args[0]!, st.args[1]!, "true"] };
            if (v === "false") return { ...st, args: [st.args[0]!, st.args[1]!, "false"] };
            boolRefusal ??= `Scenario "${sc.name}", step "${kw} ${st.phrase}": "${st.args[2]}" is not allowed because "${st.args[1]}" is a yes-or-no attribute; set it to "true" (it is there) or "false" (it is not).`;
            return st;
          });
        }
        return out as unknown as typeof sc;
      }),
    };
    if (boolRefusal !== undefined) return fail(boolRefusal);
    // FR236 (2), (3): a passing test run prints no test names, so an output check for other words after a test-runner run can never pass; TypeScript menu only.
    if (opts.menu === TYPESCRIPT_MENU) {
      for (const sc of proposal.scenarios) {
        let lastRun: string | undefined;
        for (const st of [...sc.given, ...sc.when, ...sc.then] as Step[]) {
          if (!("phrase" in st)) continue;
          if (st.phrase === RUN_PHRASE) lastRun = st.args[0];
          else if (st.phrase === OUTPUT_PHRASE && lastRun !== undefined && isTestRunnerCommand(lastRun, opts.commands) && !isRunnerTotal(st.args[0]!)) {
            return fail(`Scenario "${sc.name}": a passing test run does not print test names, so "the command output contains "${st.args[0]}"" after "${lastRun}" can never pass; check the page or a file instead.`);
          }
        }
      }
    }
    for (const sc of proposal.scenarios) {
      const at = `Scenario "${sc.name}"`;
      for (const [group, kw] of GROUPS) {
        for (const st of sc[group] as Step[]) {
          if (!("phrase" in st)) continue;
          const entry = byPhrase.get(st.phrase);
          if (entry === undefined || !offered.menu.includes(st.phrase)) {
            // A library phrase: the project's own step, args not blank-checked. Python (M51e) keys a library step by keyword, so it is only usable under its own.
            const keyed = opts.keyedLibrary;
            if (keyed !== undefined && !keyed.some((e) => e.pattern === st.phrase && (e.keyword === group || e.keyword === "step" || e.keyword === "any"))) {
              const own = keyed.filter((e) => e.pattern === st.phrase).map((e) => e.keyword);
              return fail(`${at}, step "${kw} ${st.phrase}": this library step is not defined under ${kw}${own.length > 0 ? ` (it is a ${own.join("/")} step)` : ""}. ${POINTER}`);
            }
            continue;
          }
          const where = `${at}, step "${kw} ${st.phrase}"`;
          if (entry.keyword !== kw) return fail(`${where}: this is a ${entry.keyword} step, so it belongs in the ${entry.keyword} group, not ${kw}.`);
          if (st.args.length !== entry.blanks.length) {
            return fail(`${where}: this phrase takes exactly ${entry.blanks.length} value${entry.blanks.length === 1 ? "" : "s"}, but ${st.args.length} ${st.args.length === 1 ? "was" : "were"} given.`);
          }
          for (const [i, blank] of entry.blanks.entries()) {
            const rule = checkBlank(blank, st.args[i]!, opts.commands);
            if (rule !== undefined) {
              // FR217 (2): a value holding a line break is shown JSON-escaped, so the reason stays one line.
              const value = st.args[i]!;
              return fail(/[\n\r]/.test(value) ? `${where}: ${JSON.stringify(value)} holds a line break, and it ${rule}` : `${where}: "${st.args[i]}" ${rule}`);
            }
          }
        }
      }
    }
    // FR259 (1), (4): a command result needs a command run before it, and a screen step needs an open page before it (a later open step in When is moved to the front of When).
    const openMoves: MenuStepMove[] = [];
    const walked: typeof proposal.scenarios = [];
    for (const original of proposal.scenarios) {
      let sc = original;
      let movedOpen = false;
      for (;;) {
        let hasRun = false;
        let hasOpen = false;
        let bad: { kind: "command" | "page"; kw: string; text: string } | undefined;
        for (const [group, kw] of GROUPS) {
          for (const st of sc[group] as Step[]) {
            if (bad !== undefined || !("phrase" in st) || !offered.menu.includes(st.phrase)) continue;
            let next = 0;
            const text = st.phrase.replace(/\{(string|\w+)\}/g, (_m, name: string) => (name === "string" ? `"${st.args[next++] ?? ""}"` : (st.args[next++] ?? ""))); // Python blanks sit inside quotes already
            if (RUN_PHRASES.includes(st.phrase)) hasRun = true;
            else if (OPEN_PHRASES.includes(st.phrase)) hasOpen = true;
            else if (COMMAND_RESULT_PHRASES.includes(st.phrase) && !hasRun) bad = { kind: "command", kw, text };
            else if (SCREEN_PHRASES.includes(st.phrase) && !hasOpen) bad = { kind: "page", kw, text };
          }
        }
        if (bad === undefined) break;
        if (bad.kind === "command") {
          return fail(`Scenario "${sc.name}": "${bad.kw} ${bad.text}" checks a command's result, but this scenario runs no command before it; add 'When I run the project command ...' first, or check the page instead.`);
        }
        const whenSteps = sc.when as Step[];
        const at = whenSteps.findIndex((st) => "phrase" in st && OPEN_PHRASES.includes(st.phrase) && offered.menu.includes(st.phrase));
        // Moving only helps when the open step is not already first in When (a screen step under Given stays before it) and only once per scenario.
        if (at <= 0 || movedOpen) {
          return fail(`Scenario "${sc.name}": "${bad.kw} ${bad.text}" uses the page, but this scenario opens no page before it; add 'When I open the component in ...' or 'When I open the page ...' first.`);
        }
        const open = whenSteps[at] as { phrase: string; args: string[] };
        sc = { ...sc, when: [open as Step, ...whenSteps.filter((_, i) => i !== at)] } as typeof sc;
        openMoves.push({ scenario: sc.name, step: `When ${fillBlanks(open.phrase, open.args)}`, from: "When", to: "When", kind: "open-first" });
        movedOpen = true;
      }
      walked.push(sc);
    }
    proposal = { ...proposal, scenarios: walked };
    moved.push(...openMoves);
    let notChecked: string[] = [];
    if (value.not_checked !== undefined) {
      const n = value.not_checked;
      if (!Array.isArray(n) || n.length > 5 || !n.every((x) => typeof x === "string" && x.trim() !== "" && x.length <= 200)) {
        return fail('"not_checked" must be a list of at most 5 non-empty strings, each at most 200 characters.');
      }
      notChecked = [...n];
    }
    return { ok: true, value: proposal, notChecked, ...(moved.length > 0 ? { moved } : {}) };
  } catch {
    return fail("The reply was not a valid menu proposal.");
  }
}
