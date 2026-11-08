/**
 * M51zzt (FR88): the known-trap check. A model-free, pure read of the step-definition files a job has just written, looking for
 * step definitions that can never pass however the code under test behaves. A trap found goes back to the model with a plain-words
 * reason (it uses one FR67 attempt). Conservative: anything this check cannot read for certain is left alone - no false refusal.
 *
 * Traps handled here: (1) a Python (behave) step function declaring more parameters than its pattern supplies (the TypeScript form
 * of trap (1) is `stepParameterProblems`, M51zzd, and is not repeated here), (2) a cucumber-js `{string}` where the approved
 * scenarios have no quoted text, (5) a pattern that matches every sentence of its keyword. Trap (4) and trap (3) (a new step stores
 * its result under an attribute a later library step does not read) are below.
 */

import { patternRegex, patternUnmodelled } from "./scenarios";
import { worldValuesSet } from "./importCorrections";

export type StepTrap = { trap: 1 | 2 | 3 | 4 | 5 | 6; file: string; step: string; detail: string };

export type StepTrapInput = {
  language: "typescript" | "python";
  files: { path: string; text: string }[];
  /** The approved feature text(s) the new steps belong to. */
  featureTexts: readonly string[];
  /**
   * The project's features/environment.py (behave's only hook file), when the caller can read it ("" when the project has none).
   * Trap (4) under Python is conservative: with no environment text the hooks cannot be known, so it is never reported.
   */
  environmentText?: string;
  /** Trap (3): the step-definition files the project had before the job (the library), with their text. */
  libraryFiles?: { path: string; text: string }[];
};

const QUOTED = /"[^"]*"|'[^']*'/;
const PLACEHOLDER = /\{[^{}]*\}/g;
const ONLY_PLACEHOLDER = /^\{[^{}]*\}$/;
// `.*`, `(.*)`, `^.*$`, `^(.+)$` and the like
const CATCH_ALL_REGEX = /^\^?\(?\.[*+]\)?\$?$/;
const TS_STRING_STEP = /\b(Given|When|Then)\s*\(\s*(["'`])((?:\\.|(?!\2)[^\\])*)\2/g;
const TS_REGEX_STEP = /\b(Given|When|Then)\s*\(\s*\/((?:\\.|[^/\\\n])+)\/[a-z]*\s*,/g;
const PY_STEP = /@(given|when|then|step)\(\s*[uU]?(["'])((?:\\.|(?!\2)[^\\\n])*)\2\s*\)[ \t]*\r?\n[ \t]*def\s+\w+\s*\(/g;

const sentencesOf = (featureTexts: readonly string[]): string[] => {
  const out: string[] = [];
  for (const text of featureTexts)
    for (const line of text.split(/\r?\n/)) {
      const m = /^\s*(?:Given|When|Then|And|But|\*)\s+(.*?)\s*$/.exec(line);
      if (m) out.push(m[1]);
    }
  return out;
};

/** The index of the parenthesis closing the one at `open`, or null when the text is unbalanced. */
function closeParen(s: string, open: number): number | null {
  let depth = 0;
  for (let i = open; i < s.length; i++) {
    const c = s[i];
    if (c === '"' || c === "'") {
      for (i++; i < s.length && s[i] !== c && s[i] !== "\n"; i++) if (s[i] === "\\") i++;
      continue;
    }
    if (c === "(" || c === "[" || c === "{") depth++;
    else if (c === ")" || c === "]" || c === "}") {
      depth--;
      if (depth === 0) return c === ")" ? i : null;
    }
  }
  return null;
}

/** The top-level comma-separated parts of a Python parameter list. */
function splitParams(list: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (c === '"' || c === "'") {
      for (i++; i < list.length && list[i] !== c; i++) if (list[i] === "\\") i++;
    } else if (c === "(" || c === "[" || c === "{") depth++;
    else if (c === ")" || c === "]" || c === "}") depth--;
    else if (c === "," && depth === 0) {
      parts.push(list.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(list.slice(start));
  return parts.map((p) => p.trim()).filter((p) => p !== "");
}

/** The behave matcher a Python file selects: "parse" (the default), "re", or "unknown" when it cannot be read for certain. */
function pythonMatcher(text: string): "parse" | "re" | "unknown" {
  const calls = [...text.matchAll(/use_step_matcher\s*\(([^)]*)\)/g)];
  if (calls.length === 0) return "parse";
  const args = calls.map((c) => /^\s*["'](\w+)["']\s*$/.exec(c[1])?.[1]);
  if (args.every((a) => a === "parse")) return "parse";
  return args.every((a) => a === "parse" || a === "re") ? "re" : "unknown";
}

function pythonTraps(file: { path: string; text: string }): StepTrap[] {
  const matcher = pythonMatcher(file.text);
  if (matcher === "unknown") return [];
  const traps: StepTrap[] = [];
  for (const m of file.text.matchAll(new RegExp(PY_STEP.source, "g"))) {
    const pattern = m[3];
    if (/\\/.test(pattern)) continue;
    const step = `@${m[1]}(${m[2]}${pattern}${m[2]})`;
    const trimmed = pattern.trim();
    if (matcher === "parse" && ONLY_PLACEHOLDER.test(trimmed)) {
      traps.push({ trap: 5, file: file.path, step, detail: "its pattern is only a placeholder, so it fits every sentence of its keyword" });
      continue;
    }
    if (matcher === "re" && CATCH_ALL_REGEX.test(trimmed)) {
      traps.push({ trap: 5, file: file.path, step, detail: "its pattern fits every sentence of its keyword" });
      continue;
    }
    if (matcher !== "parse") continue;
    if (/\{\{|\}\}/.test(pattern) || (pattern.match(/\{/g) ?? []).length !== (pattern.match(/\}/g) ?? []).length) continue;
    const open = m.index! + m[0].length - 1;
    const close = closeParen(file.text, open);
    if (close === null) continue;
    const params = splitParams(file.text.slice(open + 1, close));
    if (params.length === 0 || params.some((p) => p.startsWith("*") || p.includes("="))) continue;
    const declared = params.length - 1;
    const supplied = (pattern.match(PLACEHOLDER) ?? []).length;
    if (declared > supplied)
      traps.push({
        trap: 1,
        file: file.path,
        step,
        detail: `its function takes ${declared} parameter${declared === 1 ? "" : "s"} after context but the pattern supplies ${supplied}`,
      });
  }
  return traps;
}

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Line comments removed (a `//` only counts at the start of a line or after whitespace, so URLs in strings survive). */
const stripTsComments = (text: string): string => text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " ")).replace(/(^|\s)\/\/.*$/gm, "$1");
const stripPyComments = (text: string): string => text.replace(/(^|\s)#.*$/gm, "$1");

const TS_ASSIGN = (n: string): RegExp =>
  new RegExp(`(?<![\\w$.])${escapeRe(n)}\\s*(?:=(?![=>])|\\+=|-=|\\*=|/=|\\|\\|=|&&=|\\?\\?=|\\+\\+|--)|(?:\\+\\+|--)\\s*${escapeRe(n)}(?![\\w$])`);
const TS_MUTATE = (n: string): RegExp =>
  new RegExp(`(?<![\\w$.])${escapeRe(n)}\\s*(?:\\.(?:push|pop|shift|unshift|splice|set|add|delete|clear|sort|reverse|fill)\\s*\\(|\\[[^\\]\\n]*\\]\\s*(?:=(?![=>])|\\+=)|\\.\\w+\\s*(?:=(?![=>])|\\+=))`);

/** Trap (4), TypeScript: a top-level let/var (assigned) or literal const (mutated) a step changes and no Before hook resets. */
function typescriptStateTraps(file: { path: string; text: string }): StepTrap[] {
  const text = stripTsComments(file.text);
  // Step callbacks: keyword, display, and the span of the call.
  const steps: { index: number; step: string; params: string; body: string }[] = [];
  const add = (index: number, matchEnd: number, step: string): void => {
    const open = text.indexOf("(", index);
    const close = open < 0 ? null : closeParen(text, open);
    if (close === null) return;
    const rest = text.slice(matchEnd, close);
    const arrow = rest.search(/=>|\{/);
    steps.push({ index, step, params: arrow < 0 ? "" : rest.slice(0, arrow), body: rest.slice(arrow < 0 ? 0 : arrow) });
  };
  for (const m of text.matchAll(new RegExp(TS_STRING_STEP.source, "g"))) add(m.index!, m.index! + m[0].length, `${m[1]}(${m[2]}${m[3]}${m[2]})`);
  for (const m of text.matchAll(new RegExp(TS_REGEX_STEP.source, "g"))) add(m.index!, m.index! + m[0].length, `${m[1]}(/${m[2]}/)`);
  steps.sort((a, b) => a.index - b.index);
  if (steps.length === 0) return [];
  // Before hooks (not BeforeAll: that runs once). Any call to a function defined in this file is unreadable: leave the file alone.
  const topFns = new Set<string>();
  for (const m of text.matchAll(/^(?:export\s+)?(?:async\s+)?function\s+(\w+)|^(?:export\s+)?(?:const|let)\s+(\w+)\s*(?::[^=\n]+)?=\s*(?:async\s*)?(?:\([^)]*\)|\w+)\s*(?::[^=\n]+)?=>/gm)) topFns.add(m[1] ?? m[2]);
  const befores: string[] = [];
  for (const m of text.matchAll(/\bBefore\s*\(/g)) {
    const close = closeParen(text, m.index! + m[0].length - 1);
    if (close === null) return []; // unreadable
    befores.push(text.slice(m.index!, close));
  }
  const traps: StepTrap[] = [];
  for (const d of text.matchAll(/^(?:export\s+)?(let|var|const)\s+([A-Za-z_$][\w$]*)\s*(?::[^=;\n]+)?(?:=\s*([^\n]*))?/gm)) {
    const [, kind, name, init = ""] = d;
    const literal = /^(?:\[|\{|new\s+(?:Map|Set|Array)\b|Array\s*\()/.test(init.trim());
    if (kind === "const" && !literal) continue;
    const changes = kind === "const" ? [TS_MUTATE(name)] : literal ? [TS_ASSIGN(name), TS_MUTATE(name)] : [TS_ASSIGN(name)];
    const declares = new RegExp(`\\b(?:let|const|var)\\s+${escapeRe(name)}\\b`);
    const changer = steps.find(
      (s) => !new RegExp(`(?<![\\w$.])${escapeRe(name)}\\b`).test(s.params) && !declares.test(s.body) && changes.some((re) => re.test(s.body))
    );
    if (!changer) continue;
    const mention = new RegExp(`(?<![\\w$.])${escapeRe(name)}(?![\\w$])`);
    if (befores.some((b) => mention.test(b) || [...topFns].some((f) => new RegExp(`\\b${escapeRe(f)}\\s*\\(`).test(b)))) continue;
    traps.push({ trap: 4, file: file.path, step: changer.step, detail: name });
  }
  return traps;
}

/** Trap (4), Python behave: module-level names a step function changes (global assignment or mutation) that no hook resets. */
function pythonStateTraps(file: { path: string; text: string }, environmentText: string | undefined): StepTrap[] {
  if (environmentText === undefined) return [];
  const text = stripPyComments(file.text);
  const env = stripPyComments(environmentText);
  const steps: { step: string; params: string; body: string }[] = [];
  for (const m of text.matchAll(new RegExp(PY_STEP.source, "g"))) {
    const open = m.index! + m[0].length - 1;
    const close = closeParen(text, open);
    if (close === null) return [];
    const after = text.slice(close);
    const end = after.search(/\n(?=[^\s])/);
    steps.push({ step: `@${m[1]}(${m[2]}${m[3]}${m[2]})`, params: text.slice(open + 1, close), body: end < 0 ? after : after.slice(0, end) });
  }
  if (steps.length === 0) return [];
  const traps: StepTrap[] = [];
  for (const d of text.matchAll(/^([A-Za-z_]\w*)\s*(?::[^=\n]+)?=(?!=)\s*([^\n]*)/gm)) {
    const [, name, init] = d;
    const literal = /^(?:\[|\{|list\s*\(|dict\s*\(|set\s*\()/.test(init.trim());
    const n = escapeRe(name);
    const bare = new RegExp(`(?<![\\w.])${n}(?!\\w)`);
    const globalDecl = new RegExp(`^\\s*global\\s+[^\\n]*\\b${n}\\b`, "m");
    const assign = new RegExp(`(?<![\\w.])${n}\\s*(?:[-+*/|&]?=(?!=))`);
    const mutate = new RegExp(`(?<![\\w.])${n}\\s*(?:\\.(?:append|extend|update|add|insert|pop|clear|setdefault|remove|discard)\\s*\\(|\\[[^\\]\\n]*\\]\\s*(?:[-+*/|&]?=(?!=)))`);
    const changer = steps.find((s) => {
      if (bare.test(s.params)) return false;
      if (globalDecl.test(s.body)) return assign.test(s.body) || mutate.test(s.body);
      return literal && mutate.test(s.body) && !assign.test(s.body);
    });
    if (!changer) continue;
    // Any mention in features/environment.py, or in a before_scenario of this file, is read as a possible reset.
    if (new RegExp(`(?<!\\w)${n}(?!\\w)`).test(env) || new RegExp(`\\bdef\\s+before_scenario\\b[\\s\\S]*?${n}\\b`).test(text)) continue;
    traps.push({ trap: 4, file: file.path, step: changer.step, detail: name });
  }
  return traps;
}

function typescriptTraps(file: { path: string; text: string }, sentences: readonly string[]): StepTrap[] {
  const traps: StepTrap[] = [];
  for (const m of file.text.matchAll(new RegExp(TS_REGEX_STEP.source, "g"))) {
    if (CATCH_ALL_REGEX.test(m[2].trim()))
      traps.push({ trap: 5, file: file.path, step: `${m[1]}(/${m[2]}/)`, detail: "its pattern fits every sentence of its keyword" });
  }
  for (const m of file.text.matchAll(new RegExp(TS_STRING_STEP.source, "g"))) {
    const pattern = m[3];
    const step = `${m[1]}(${m[2]}${pattern}${m[2]})`;
    if (/\\/.test(pattern) || patternUnmodelled(pattern, "typescript")) continue;
    if (ONLY_PLACEHOLDER.test(pattern.trim())) {
      traps.push({ trap: 5, file: file.path, step, detail: "its expression is only a placeholder, so it fits every sentence of its keyword" });
      continue;
    }
    // Trap (2): a {string} where every approved sentence the definition fits by its fixed words has no quoted text.
    const parts = pattern.split(/(\{[^{}]*\})/);
    const holes = parts.filter((p) => ONLY_PLACEHOLDER.test(p));
    if (!holes.includes("{string}")) continue;
    const fixed = new RegExp(`^${parts.map((p) => (ONLY_PLACEHOLDER.test(p) ? "(.*)" : p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))).join("")}$`);
    const strict = patternRegex(pattern);
    const fits = sentences.filter((s) => fixed.test(s));
    if (fits.length === 0 || fits.some((s) => strict.test(s))) continue;
    for (let k = 0; k < holes.length; k++) {
      if (holes[k] !== "{string}") continue;
      if (fits.some((s) => QUOTED.test(fixed.exec(s)![k + 1]))) continue;
      traps.push({
        trap: 2,
        file: file.path,
        step,
        detail: `its {string} needs quoted text, but the approved scenario sentence${fits.length === 1 ? "" : "s"} it fits (${fits.slice(0, 3).map((s) => `"${s}"`).join(", ")}) ha${fits.length === 1 ? "s" : "ve"} none there`,
      });
      break;
    }
  }
  return traps;
}

// ---------------------------------------------------------------- trap (3): attribute handed from a new step to a library step

type Lang = "typescript" | "python";
type AttrDef = { keyword: string; pattern: string; file: string; isNew: boolean; sets: Set<string>; reads: Set<string> };

// Attributes behave itself provides on context: reading one is not reading a step's value.
const BEHAVE_CONTEXT = new Set(["config", "feature", "scenario", "step", "text", "table", "tags", "failed", "aborted", "log_capture", "stdout_capture", "stderr_capture", "userdata", "root", "execute_steps", "set_root_attribute"]);

/** The attributes a step body sets and reads on `ctx` ("context" or "this"); null when the body uses the object in a way that cannot be read for certain. */
function attributeUse(rawBody: string, ctx: string, lang: Lang): { sets: Set<string>; reads: Set<string> } | null {
  const c = escapeRe(ctx);
  // A TypeScript `this: Type` parameter declaration is not a use of this.
  const body = lang === "typescript" ? rawBody.replace(/\bthis\s*:/g, "thisType:") : rawBody;
  // The object handed on whole, indexed, spread or used by a dynamic helper: cannot be read for certain.
  if (new RegExp(`(?<![\\w$.])${c}(?![\\w$])(?!\\s*\\.)`).test(body)) return null;
  if (lang === "python" && new RegExp(`\\b(?:setattr|getattr|hasattr|delattr|vars)\\s*\\(\\s*${c}\\b`).test(body)) return null;
  if (lang === "python" && (new RegExp(`${c}\\s*\\.\\s*(?:__dict__|execute_steps)`).test(body) || new RegExp(`^[^=\\n(]*${c}\\.\\w+[^=\\n(]*,[^=\\n(]*=(?!=)`, "m").test(body) || new RegExp(`\\b(?:for|as)\\s+${c}\\.`).test(body))) return null;
  if (lang === "typescript" && new RegExp(`\\[[^\\]\\n]*${c}\\.\\w+[^\\]\\n]*\\]\\s*=(?!=)|\\{[^}\\n]*:\\s*${c}\\.\\w+[^}\\n]*\\}\\s*=(?!=)`).test(body)) return null;
  const sets = new Set<string>();
  const reads = new Set<string>();
  for (const m of body.matchAll(new RegExp(`(?<![\\w$.])${c}\\s*\\.\\s*([A-Za-z_$][\\w$]*)`, "g"))) {
    const name = m[1];
    const rest = body.slice(m.index! + m[0].length);
    if (name.startsWith("_")) continue;
    if (lang === "python" && BEHAVE_CONTEXT.has(name)) continue;
    if (/^\s*=(?!=|>)/.test(rest)) sets.add(name);
    else if (/^\s*(?:\+|-|\*|\/|\||&|\?\?)=|^\s*(?:\+\+|--)/.test(rest) || (lang === "typescript" && /^\s*(?:\|\||&&)=/.test(rest))) {
      sets.add(name);
      reads.add(name);
    } else if (lang === "python" && /^\s*:[^=\n]*=(?!=)/.test(rest) && /(?:^|\n)[ \t]*$/.test(body.slice(0, m.index!))) sets.add(name);
    else reads.add(name);
  }
  return { sets, reads };
}

/** Step definitions of the files with the attributes each sets and reads; null when any file cannot be read for certain. */
function attributeDefinitions(files: { path: string; text: string }[], lang: Lang, isNew: boolean): AttrDef[] | null {
  const out: AttrDef[] = [];
  for (const file of files) {
    if (lang === "python") {
      if (pythonMatcher(file.text) !== "parse" || /use_step_matcher/.test(file.text)) return null;
      const text = stripPyComments(file.text);
      const found = [...text.matchAll(new RegExp(PY_STEP.source, "g"))];
      if ((text.match(/^[ \t]*@(?:given|when|then|step)\b/gm) ?? []).length !== found.length) return null;
      for (const m of found) {
        if (/\\/.test(m[3]) || patternUnmodelled(m[3], "python")) return null;
        const open = m.index! + m[0].length - 1;
        const close = closeParen(text, open);
        if (close === null) return null;
        const first = splitParams(text.slice(open + 1, close))[0]?.split(/[:=]/)[0].trim();
        if (first === undefined || !/^[A-Za-z_]\w*$/.test(first)) return null;
        const after = text.slice(close);
        const end = after.search(/\n(?=[^\s])/);
        const use = attributeUse(end < 0 ? after : after.slice(0, end), first, lang);
        if (use === null) return null;
        out.push({ keyword: m[1], pattern: m[3], file: file.path, isNew, ...use });
      }
    } else {
      const text = stripTsComments(file.text);
      if (/\bsetWorldConstructor\b/.test(text)) return null;
      const found = [...text.matchAll(new RegExp(TS_STRING_STEP.source, "g"))];
      if ((text.match(/\b(?:Given|When|Then)\s*\(/g) ?? []).length !== found.length) return null;
      for (const m of found) {
        if (/\\/.test(m[3]) || patternUnmodelled(m[3], "typescript") || m[2] === "`") return null;
        const open = text.indexOf("(", m.index!);
        const close = closeParen(text, open);
        if (close === null) return null;
        const use = attributeUse(text.slice(m.index! + m[0].length, close), "this", lang);
        if (use === null) return null;
        out.push({ keyword: m[1].toLowerCase(), pattern: m[3], file: file.path, isNew, ...use });
      }
      // Hooks may set attributes for every scenario: read as sets of a definition-less pseudo entry (or unreadable).
      for (const h of text.matchAll(/\b(?:Before|BeforeAll|BeforeStep|After|AfterStep|AfterAll)\s*\(/g)) {
        const close = closeParen(text, h.index! + h[0].length - 1);
        if (close === null) return null;
        const use = attributeUse(text.slice(h.index!, close), "this", lang);
        if (use === null) return null;
        out.push({ keyword: "hook", pattern: "", file: file.path, isNew, sets: use.sets, reads: new Set() });
      }
    }
  }
  return out;
}

/** The scenarios of a feature text as ordered (keyword, sentence) steps, Background steps first; scenarios with outline placeholders are left out. */
function scenarioSteps(featureText: string): { name: string; steps: { keyword: "given" | "when" | "then"; text: string }[] }[] {
  const out: { name: string; steps: { keyword: "given" | "when" | "then"; text: string }[] }[] = [];
  const background: { keyword: "given" | "when" | "then"; text: string }[] = [];
  let current: { name: string; steps: { keyword: "given" | "when" | "then"; text: string }[]; skip: boolean } | null = null;
  let inBackground = false;
  let last: "given" | "when" | "then" | null = null;
  for (const line of featureText.split(/\r?\n/)) {
    const head = /^\s*(Scenario Outline|Scenario Template|Scenario|Example|Background)\s*:\s*(.*?)\s*$/.exec(line);
    if (head) {
      last = null;
      inBackground = head[1] === "Background";
      if (current && !current.skip) out.push(current);
      current = inBackground ? null : { name: head[2], steps: [...background], skip: /Outline|Template/.test(head[1]) };
      continue;
    }
    const m = /^\s*(Given|When|Then|And|But|\*)\s+(.*?)\s*$/.exec(line);
    if (!m) continue;
    const kw: "given" | "when" | "then" | null = m[1] === "Given" ? "given" : m[1] === "When" ? "when" : m[1] === "Then" ? "then" : last;
    if (kw === null || /<[^<>\s][^<>]*>/.test(m[2])) {
      if (current) current.skip = true;
      continue;
    }
    last = kw;
    (inBackground ? background : current?.steps)?.push({ keyword: kw, text: m[2] });
  }
  if (current && !current.skip) out.push(current);
  return out;
}

function attributeTraps(input: StepTrapInput): StepTrap[] {
  const library = (input.libraryFiles ?? []).filter((f) => !input.files.some((n) => n.path === f.path));
  if (!input.libraryFiles || input.libraryFiles.length === 0) return [];
  if (input.language === "python" && input.environmentText === undefined) return [];
  const newDefs = attributeDefinitions(input.files, input.language, true);
  const libDefs = attributeDefinitions(library, input.language, false);
  if (newDefs === null || libDefs === null) return [];
  const envText = input.environmentText ? stripPyComments(input.environmentText) : "";
  const defs = [...newDefs, ...libDefs].filter((d) => d.keyword !== "hook");
  const hookSets = new Set([...newDefs, ...libDefs].filter((d) => d.keyword === "hook").flatMap((d) => [...d.sets]));
  const ctx = input.language === "python" ? "context" : "this";
  const traps: StepTrap[] = [];
  const seen = new Set<string>();
  for (const feature of input.featureTexts)
    for (const scenario of scenarioSteps(feature)) {
      const chain: AttrDef[] = [];
      for (const step of scenario.steps) {
        const hits = defs.filter(
          (d) =>
            (input.language === "typescript" || d.keyword === step.keyword || d.keyword === "step") &&
            patternRegex(d.pattern).test(step.text)
        );
        if (hits.length !== 1) {
          chain.length = 0;
          break;
        }
        chain.push(hits[0]);
      }
      if (chain.length === 0) continue;
      const allSets = new Set<string>(hookSets);
      for (const d of chain) for (const a of d.sets) allSets.add(a);
      chain.forEach((newStep, i) => {
        if (!newStep.isNew || newStep.sets.size === 0) return;
        for (const lib of chain.slice(i + 1)) {
          if (lib.isNew) continue;
          for (const b of lib.reads) {
            if (allSets.has(b) || (input.language === "python" && new RegExp(`(?<!\\w)${escapeRe(b)}(?!\\w)`).test(envText))) continue;
            const stepText = input.language === "python" ? `@${newStep.keyword}(${JSON.stringify(newStep.pattern)})` : `${newStep.keyword.charAt(0).toUpperCase()}${newStep.keyword.slice(1)}(${JSON.stringify(newStep.pattern)})`;
            const key = `${newStep.file}\0${stepText}\0${b}`;
            if (seen.has(key)) continue;
            seen.add(key);
            const libStep = `${lib.keyword.charAt(0).toUpperCase()}${lib.keyword.slice(1)} ${lib.pattern}`;
            traps.push({
              trap: 3,
              file: newStep.file,
              step: stepText,
              detail: `this step stores its result in ${[...newStep.sets].map((a) => `${ctx}.${a}`).join(", ")}, but the later library step \`${libStep}\` (${lib.file}) reads ${ctx}.${b}, which no step of scenario "${scenario.name}" sets; store the result where that library step reads it`,
            });
          }
        }
      });
    }
  return traps;
}

// ---------------------------------------------------------------- trap (6): this.<name> read but never set (TypeScript)

// Provided by cucumber-js itself, so reading them is not reading a step's value. `parameters` reads are left to the
// M63zzi correction (this.parameters?.paths?.[0] becomes process.cwd()), so the trap does not flag them either.
const CUCUMBER_WORLD = new Set(["parameters", "attach", "log", "link"]);

/** A TypeScript `this.<name>` read that no step, hook or world constructor in the new or the project's step files sets. */
function unsetReadTraps(input: StepTrapInput): StepTrap[] {
  if (input.language !== "typescript") return [];
  const all = [...input.files, ...(input.libraryFiles ?? [])].map((f) => stripTsComments(f.text).replace(/\bthis\s*:/g, "thisType:"));
  // `this` handed on whole, indexed or spread: what it holds cannot be read for certain.
  if (all.some((t) => /(?<![\w$.])this(?![\w$])(?!\s*\.)/.test(t) )) return [];
  const set = worldValuesSet(all);
  const members = new Set<string>();
  for (const t of all) for (const m of t.matchAll(/^[ \t]*(?:(?:public|private|protected|readonly|static|async|get|set)\s+)*([A-Za-z_$][\w$]*)\s*(?:[:(;?!]|$)/gm)) members.add(m[1]);
  const traps: StepTrap[] = [];
  for (const file of input.files) {
    const text = stripTsComments(file.text).replace(/\bthis\s*:/g, "thisType:");
    const seen = new Set<string>();
    for (const m of text.matchAll(/(?<![\w$.])this\s*\.\s*([A-Za-z_$][\w$]*)/g)) {
      const name = m[1];
      if (seen.has(name) || set.has(name) || CUCUMBER_WORLD.has(name) || name.startsWith("_")) continue;
      if (/^\s*\(/.test(text.slice(m.index! + m[0].length))) continue; // a method call: a class member, not a value
      if (members.has(name)) continue;
      seen.add(name);
      traps.push({ trap: 6, file: file.path, step: `this.${name}`, detail: `this.${name} is read but never set; use process.cwd() for the project folder` });
    }
  }
  return traps;
}

/** The known traps in the step-definition files, in file order. Empty when nothing can be shown for certain. */
export function findStepTraps(input: StepTrapInput): StepTrap[] {
  const sentences = sentencesOf(input.featureTexts);
  const traps: StepTrap[] = [];
  for (const file of input.files) {
    if (input.language === "python") traps.push(...pythonTraps(file), ...pythonStateTraps(file, input.environmentText));
    else traps.push(...typescriptTraps(file, sentences), ...typescriptStateTraps(file));
  }
  traps.push(...attributeTraps(input), ...unsetReadTraps(input));
  return traps;
}

const FIX: Record<number, string> = {
  1: "Give each function exactly one parameter per placeholder in its pattern (after context, under Python) and none when the pattern has no placeholder.",
  2: "Write the expression to fit the scenario sentence exactly: use {string} only where the sentence has quoted text, otherwise write the words or use {word} or {int}.",
  3: "Store the result under the attribute the existing library step reads (library step files cannot be changed), so that step finds it.",
  4: "Keep that value on context (this in cucumber-js), or reset it in a Before hook (cucumber-js) or before_scenario (behave) so each scenario starts clean.",
  5: "Write a pattern with the fixed words of the one scenario step it is for, so it does not fit every sentence.",
  6: "Do not read a this.<name> value that no step or hook sets: use process.cwd() for the project folder, or set the value in a Before hook.",
};

const stateDetail = (name: string): string =>
  `${name} is kept at module level and changed by this step, but nothing resets it before each scenario, so one scenario's value leaks into the next; keep it on context/this, or reset it in a Before hook / before_scenario`;

/** The reason sent back to the model for the traps found: file, step and trap in plain words, then how to fix them. */
export function stepTrapReason(traps: readonly StepTrap[]): string {
  const fixes = [...new Set(traps.map((t) => t.trap))].map((n) => FIX[n]).filter((f) => f !== undefined);
  return (
    "Your step definitions were not run: these step definitions have a known trap that means they could never pass as written.\n" +
    traps.map((t) => `- in ${t.file}: ${t.step}: trap (${t.trap}): ${t.trap === 4 ? stateDetail(t.detail) : t.detail}`).join("\n") +
    `\n${fixes.join(" ")} The feature cannot change.`
  );
}
