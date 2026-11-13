/**
 * FR189 (1), (2): a red-stage test that builds a path from its own folder (`resolve(import.meta.dir, '..', 'x')`) and climbs
 * above the project's root folder can never pass. This finds such calls and either rewrites them to drop the surplus climb
 * (when the file they name is a task file or exists) or reports the first call it cannot rewrite. Pure: it never touches the
 * file system. The detector only (what is found); the rules' decisions and the plain reason are rows of redRules.ts (FR222).
 */

import { posix } from "path";
import { pathKey, projectPath } from "./projectPath";
import { codeOnly } from "./redTestShape";

const PATH_CALL = /(?<![\w$.])((?:path\.posix\.|posix\.|path\.)?(?:resolve|join))\s*\(/g;
const DIR_ARGUMENT = new Set(["import.meta.dir", "import.meta.dirname", "__dirname"]);
const LITERAL_ARGUMENT = /^(["'`])([^"'`\\$\n]*)\1$/;
const FOLDER_VALUE = /^(?:import\.meta\.dir(?:name)?|__dirname|(?:path\.)?dirname\(\s*fileURLToPath\(\s*import\.meta\.url\s*\)\s*\))$/;
const TOP_LEVEL_DECLARATION = /(?<![\w$.])(?:const|let|var)[ \t]+([A-Za-z_$][\w$]*)[ \t]*=[ \t]*([^;\n]*?)[ \t]*;?[ \t]*$/gm;

export interface PathCorrection {
  before: string;
  after: string;
}

/** The first climbing call that cannot be rewritten: its text as written, and the in-project form to use instead. */
export interface UncorrectableClimb {
  call: string;
  form: string;
}

export interface ClimbingPathsFound {
  source: string;
  corrections: PathCorrection[];
  uncorrectable: UncorrectableClimb | null;
}

interface Arg {
  start: number;
  end: number;
}

interface Edit {
  start: number;
  end: number;
  text: string;
}

/** The top-level arguments (trimmed ranges) of the call whose `(` is at `open`, plus the index of its `)`; null when unbalanced. */
function callArguments(code: string, source: string, open: number): { args: Arg[]; close: number } | null {
  const args: Arg[] = [];
  let depth = 0;
  let from = open + 1;
  const push = (to: number): void => {
    let start = from;
    let end = to;
    while (start < end && /\s/.test(source[start])) start++;
    while (end > start && /\s/.test(source[end - 1])) end--;
    if (end > start) args.push({ start, end });
  };
  for (let i = open + 1; i < code.length; i++) {
    const c = code[i];
    if (c === "(" || c === "[" || c === "{") depth++;
    else if (c === ")" || c === "]" || c === "}") {
      if (depth === 0) {
        if (c !== ")") return null;
        push(i);
        return { args, close: i };
      }
      depth--;
    } else if (c === "," && depth === 0) {
      push(i);
      from = i + 1;
    }
  }
  return null;
}

function applyEdits(text: string, edits: readonly Edit[], offset: number): string {
  let out = text;
  for (const e of [...edits].sort((x, y) => y.start - x.start)) {
    out = out.slice(0, e.start - offset) + e.text + out.slice(e.end - offset);
  }
  return out;
}

/**
 * FR204 (1), (2): names bound at the top level of the test (brace depth 0) to the test's own folder, such as
 * `const root = import.meta.dir;`, and never assigned again anywhere in the file. `code` is the comment/string-stripped source.
 */
function folderAliases(code: string): Set<string> {
  const depthBefore: number[] = [];
  let depth = 0;
  for (let i = 0; i < code.length; i++) {
    depthBefore.push(depth);
    if (code[i] === "{") depth++;
    else if (code[i] === "}") depth--;
  }
  const aliases = new Set<string>();
  for (const m of code.matchAll(TOP_LEVEL_DECLARATION)) {
    const [, name, value] = m;
    if (depthBefore[m.index ?? -1] !== 0 || !FOLDER_VALUE.test(value)) continue;
    const escaped = name.replace(/\$/g, "\\$");
    const assigned = new RegExp(
      `(?<![\\w$.])${escaped}[ \\t]*(?:(?:\\*\\*|&&|\\|\\||\\?\\?|[-+*/%&|^]|<<|>>>?)?=(?![=>])|\\+\\+|--)|(?:\\+\\+|--)[ \\t]*${escaped}(?![\\w$])`,
      "g",
    );
    if ([...code.matchAll(assigned)].length === 1) aliases.add(name);
  }
  return aliases;
}

export function findClimbingPaths(input: {
  testFile: string;
  source: string;
  taskFiles?: readonly string[];
  exists: (path: string) => boolean;
}): ClimbingPathsFound {
  const { testFile, source } = input;
  const code = codeOnly(source);
  const aliases = folderAliases(code);
  const dir = posix.dirname(testFile);
  const dirParts = dir === "." ? [] : dir.split("/").filter((p) => p !== "" && p !== ".");
  const edits: Edit[] = [];
  const corrections: PathCorrection[] = [];
  let uncorrectable: UncorrectableClimb | null = null;

  PATH_CALL.lastIndex = 0;
  let match: RegExpExecArray | null;
  for (match = PATH_CALL.exec(code); match !== null; match = PATH_CALL.exec(code)) {
    const open = match.index + match[0].length - 1;
    const parsed = callArguments(code, source, open);
    if (parsed === null || parsed.args.length < 2) continue;
    const { args, close } = parsed;
    const first = source.slice(args[0].start, args[0].end);
    if (!DIR_ARGUMENT.has(first) && !aliases.has(first)) continue;
    const literals: { quote: string; value: string }[] = [];
    for (const a of args.slice(1)) {
      const m = LITERAL_ARGUMENT.exec(source.slice(a.start, a.end));
      if (m === null || m[2].startsWith("/")) break;
      literals.push({ quote: m[1], value: m[2] });
    }
    if (literals.length !== args.length - 1) continue;

    const target = posix.normalize(posix.join(dir, ...literals.map((l) => l.value)));
    const tidy = projectPath(target);
    if (tidy.ok || tidy.kind !== "climbs_out") continue;
    const leftOver = target.split("/").filter((p) => p !== ".." && p !== "").join("/");
    const callStart = match.index;
    const callText = source.slice(callStart, close + 1);

    if (leftOver !== "" && ((input.taskFiles?.some((f) => pathKey(f) === pathKey(leftOver)) ?? false) || input.exists(leftOver))) {
      // Drop exactly the surplus '..' segments: those that pop past the project root.
      const stack = [...dirParts];
      const local: Edit[] = [];
      args.slice(1).forEach((a, i) => {
        const kept: string[] = [];
        for (const seg of literals[i].value.split("/")) {
          if (seg === "" || seg === ".") continue;
          if (seg === "..") {
            if (stack.length === 0) continue;
            stack.pop();
          } else stack.push(seg);
          kept.push(seg);
        }
        if (kept.join("/") === literals[i].value) return;
        if (kept.length === 0) local.push({ start: args[i].end, end: a.end, text: "" });
        else local.push({ start: a.start, end: a.end, text: `${literals[i].quote}${kept.join("/")}${literals[i].quote}` });
      });
      const after = applyEdits(callText, local, callStart);
      edits.push({ start: callStart, end: close + 1, text: after });
      corrections.push({ before: callText, after });
    } else if (uncorrectable === null) {
      const name = leftOver === "" ? "." : posix.relative(dir, leftOver);
      const form = `${match[1]}(${source.slice(args[0].start, args[0].end)}, '${name}')`;
      uncorrectable = { call: callText, form };
    }
  }

  return { source: applyEdits(source, edits, 0), corrections, uncorrectable };
}
