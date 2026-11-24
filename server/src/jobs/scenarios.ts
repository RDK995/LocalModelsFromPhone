/**
 * Scenario proposals (FR66, component C16): the step library of a project, the
 * schema the job model must answer in, validation of its reply, and rendering
 * of a valid proposal as a `.feature` file and as plain text. Pure apart from
 * reading step files; no model is involved here.
 */

import { existsSync, readdirSync, readFileSync } from "fs";
import { join } from "path";

export type Step = { phrase: string; args: string[] } | { new_step: string };
export type Examples = { header: string[]; rows: string[][] };
/** M51n: "new" is behaviour the job adds (fails until the job is done); "keeps_working" is behaviour the project already has. */
export type ScenarioLabel = "new" | "keeps_working";
const SCENARIO_LABELS: readonly ScenarioLabel[] = ["new", "keeps_working"];
/** `label` is optional in the type only so job records written before M51n still load; `checkProposal` always sets it. */
export type ProposedScenario = { name: string; label?: ScenarioLabel; given: Step[]; when: Step[]; then: Step[]; examples?: Examples };
export type Proposal = { feature: string; scenarios: ProposedScenario[] };
export type StepKind = "given" | "when" | "then";
/** `kind` is the step's effective keyword (And/But inherit their group); set for the Python kit only, absent on TypeScript and on records written before M51e. */
export type PlainStep = { keyword: string; text: string; new: boolean; kind?: StepKind };
/** A step definition of the library: `step` matches any keyword; `any` is a phrase of unknown keyword (the server store). */
export type LibraryEntry = { keyword: StepKind | "step" | "any"; pattern: string };

export const MAX_SCENARIOS = 3;

// ---------------------------------------------------------------- step library

function stepFiles(dir: string, ext: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
    const full = join(dir, e.name);
    if (e.isDirectory()) out.push(...stepFiles(full, ext));
    else if (e.isFile() && e.name.endsWith(ext)) out.push(full);
  }
  return out;
}

const unescapeLiteral = (s: string): string => s.replace(/\\(.)/g, "$1");

const TS_STEP = /\b(Given|When|Then)\s*\(\s*(["'`])((?:\\.|(?!\2)[^\\])*)\2/g;
const PY_STEP = /^[ \t]*@(given|when|then|step)\s*\(\s*(["'])((?:\\.|(?!\2)[^\\])*)\2/gm;

/** The step patterns defined in one step file's text, unescaped, in order of appearance. */
export function extractStepPatterns(text: string, language: "typescript" | "python"): string[] {
  return [...text.matchAll(language === "typescript" ? TS_STEP : PY_STEP)].map((m) => unescapeLiteral(m[3]));
}

/** M51e: the (keyword, pattern) of every step definition in one step file's text, in order of appearance. */
export function extractStepDefinitions(text: string, language: "typescript" | "python"): LibraryEntry[] {
  return [...text.matchAll(language === "typescript" ? TS_STEP : PY_STEP)].map((m) => ({
    keyword: m[1].toLowerCase() as LibraryEntry["keyword"],
    pattern: unescapeLiteral(m[3]),
  }));
}

/** M51e: the project's step definitions as (keyword, pattern) pairs, in stable order, without duplicates. Read-only. */
export async function readStepLibraryEntries(projectFolder: string, language: "typescript" | "python"): Promise<LibraryEntry[]> {
  const files = stepFiles(join(projectFolder, "features", "steps"), language === "typescript" ? ".ts" : ".py");
  const seen = new Set<string>();
  const out: LibraryEntry[] = [];
  for (const file of files) {
    for (const e of extractStepDefinitions(readFileSync(file, "utf8"), language)) {
      const key = `${e.keyword}\0${e.pattern}`;
      if (!seen.has(key)) {
        seen.add(key);
        out.push(e);
      }
    }
  }
  return out;
}

/** The step phrases defined in the project's step files, in stable order, without duplicates. Read-only. */
export async function readStepLibrary(projectFolder: string, language: "typescript" | "python"): Promise<string[]> {
  const ts = language === "typescript";
  const files = stepFiles(join(projectFolder, "features", "steps"), ts ? ".ts" : ".py");
  const seen = new Set<string>();
  for (const file of files) {
    for (const p of extractStepPatterns(readFileSync(file, "utf8"), language)) seen.add(p);
  }
  return [...seen];
}

/** A step pattern (cucumber expression or behave parse string) as a regex over whole step texts. */
export function patternRegex(pattern: string): RegExp {
  const body = pattern
    .split(/(\{[^{}]*\})/)
    .map((part) => {
      if (!/^\{[^{}]*\}$/.test(part)) return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      switch (part) {
        case "{string}":
          return `("[^"]*"|'[^']*')`;
        case "{int}":
          return "-?\\d+";
        case "{float}":
          return "-?\\d*\\.?\\d+";
        case "{word}":
          return "\\S+";
        default:
          return ".+";
      }
    })
    .join("");
  return new RegExp(`^${body}$`);
}

/** True when the pattern uses syntax patternRegex does not model (cucumber optional text or alternation, escapes, odd braces, or not a regex at all). */
export function patternUnmodelled(pattern: string, language: "typescript" | "python"): boolean {
  if (/\\/.test(pattern)) return true;
  if (language === "typescript" && /[()/]/.test(pattern)) return true;
  const open = (pattern.match(/\{/g) ?? []).length;
  const close = (pattern.match(/\}/g) ?? []).length;
  if (open !== close) return true;
  try {
    patternRegex(pattern);
  } catch {
    return true;
  }
  return false;
}

// ---------------------------------------------------------------- schema

type Schema = Record<string, unknown>;
const str: Schema = { type: "string" };
const strings: Schema = { type: "array", items: str };

/** The JSON schema for a scenario proposal; the library phrases are the only allowed `phrase` values. `maxScenarios` is FR66's 3 for a single job's proposal; `minScenarios` is 0 for a feature job's own scenarios beside its put-in feature checks (FR125). */
export function proposalSchema(library: string[], maxScenarios: number = MAX_SCENARIOS, minScenarios: number = 1): Schema {
  const newStep: Schema = {
    type: "object",
    properties: { new_step: str },
    required: ["new_step"],
    additionalProperties: false,
  };
  const branches: Schema[] = [];
  if (library.length > 0) {
    branches.push({
      type: "object",
      properties: { phrase: { type: "string", enum: [...library] }, args: strings },
      required: ["phrase", "args"],
      additionalProperties: false,
    });
  }
  branches.push(newStep);
  const step: Schema = branches.length === 1 ? newStep : { anyOf: branches };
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
          properties: {
            name: str,
            label: { type: "string", enum: [...SCENARIO_LABELS] },
            given: steps,
            when: steps,
            then: steps,
            examples: {
              type: "object",
              properties: { header: { ...strings, minItems: 1 }, rows: { type: "array", items: strings, minItems: 1 } },
              required: ["header", "rows"],
              additionalProperties: false,
            },
          },
          required: ["name", "label", "given", "when", "then"],
          additionalProperties: false,
        },
      },
    },
    required: ["feature", "scenarios"],
    additionalProperties: false,
  };
}

// ---------------------------------------------------------------- validation

const PLACEHOLDER = /\{[^{}]*\}/g;
const placeholders = (phrase: string): string[] => phrase.match(PLACEHOLDER) ?? [];
/** How many values a library phrase takes: the same {placeholder} count `validateStep` enforces. */
export const placeholderCount = (phrase: string): number => placeholders(phrase).length;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isStrings = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");
const nonEmpty = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";

/** M51zq: `libraryMatch` names the new step and library pattern behind a library-match rejection, so a retry can drop review advice that clashes with it. */
type Checked<T> = { ok: true; value: T } | { ok: false; reason: string; libraryMatch?: { step: string; pattern: string }; libraryMatches?: { scenario: string; step: string; pattern: string }[] };
const fail = (reason: string): { ok: false; reason: string } => ({ ok: false, reason });
const GROUP_NAMES = { given: "Given", when: "When", then: "Then" } as const;

/** M51zzb: the first refused character outside double quotes; text between a pair of double quotes is not checked, an unpaired final quote checks the rest. */
function firstSpecialOutsideQuotes(text: string): string | undefined {
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (c === '"') {
      const close = text.indexOf('"', i + 1);
      if (close !== -1) i = close;
    } else if ((NEW_STEP_SPECIAL_CHARACTERS as readonly string[]).includes(c)) return c;
  }
  return undefined;
}

/**
 * M63x (FR126): a new step with special characters outside double quotes is repaired, not refused: each whitespace-separated word
 * holding one outside quotes is wrapped in double quotes. Returns the quoted text, or the first refused character when a word to
 * wrap already holds a double quote (or the repair would still leave one outside quotes).
 */
function quoteSpecialWords(text: string): { text: string } | { refused: string } {
  const first = firstSpecialOutsideQuotes(text);
  if (first === undefined) return { text };
  const parts = text.split(/(\s+)/);
  let out = "";
  let offset = 0; // start of the current part in `text`, to tell whether the special character sits outside quotes
  for (const part of parts) {
    if (part === "" || /^\s+$/.test(part)) out += part;
    else {
      const special = wordHoldsSpecialOutside(text, offset, part);
      if (!special) out += part;
      else if (part.includes('"')) return { refused: first };
      else {
        // Fix 2026-11-24 (live job f8b81ce1): sentence punctuation ending the word stays outside the quotes, so "a/b, and" quotes "a/b",
        // not "a/b," (a package name or path never ends in these marks).
        const tail = /[,.;:!?]+$/.exec(part)?.[0] ?? "";
        const core = tail.length > 0 && tail.length < part.length ? part.slice(0, part.length - tail.length) : part;
        out += core === part ? `"${part}"` : `"${core}"${tail}`;
      }
    }
    offset += part.length;
  }
  return firstSpecialOutsideQuotes(out) === undefined ? { text: out } : { refused: first };
}

/** M63x: whether the word at `offset` holds a special character outside double quotes (same pairing rule as `firstSpecialOutsideQuotes`, over the whole step). */
function wordHoldsSpecialOutside(text: string, offset: number, word: string): boolean {
  const end = offset + word.length;
  for (let i = 0; i < end; i++) {
    const c = text[i]!;
    if (c === '"') {
      const close = text.indexOf('"', i + 1);
      if (close !== -1) i = close;
    } else if (i >= offset && NEW_STEP_SPECIAL_CHARACTERS.includes(c)) return true;
  }
  return false;
}

function validateStep(v: unknown, library: Set<string>, where: string): Checked<Step> {
  if (!isRecord(v)) return fail(`${where}: a step must be an object with a "phrase" and "args", or a "new_step".`);
  if (typeof v.phrase === "string") {
    const at = `${where} "${v.phrase}"`;
    if (!library.has(v.phrase)) return fail(`${at}: this phrase is not in the step library. Use a library phrase exactly, or give the step as new_step.`);
    if (!isStrings(v.args)) return fail(`${at}: "args" must be a list of strings.`);
    const wanted = placeholders(v.phrase).length;
    if (v.args.length !== wanted) {
      return fail(
        wanted === 0
          ? `${at}: this phrase has no {placeholders}, so it takes no values, but ${v.args.length} ${v.args.length === 1 ? "was" : "were"} given. Give "args" as an empty list.`
          : `${at}: this phrase has ${wanted} {placeholder${wanted === 1 ? "" : "s"}}, so it takes exactly ${wanted} value${wanted === 1 ? "" : "s"}, but ${v.args.length} ${v.args.length === 1 ? "was" : "were"} given.`
      );
    }
    return { ok: true, value: { phrase: v.phrase, args: [...v.args] } };
  }
  if (nonEmpty(v.new_step)) {
    const quoted = quoteSpecialWords(v.new_step);
    if ("refused" in quoted) {
      const braces = quoted.refused === "{" || quoted.refused === "}";
      return fail(newStepPlainWordsReason(where, v.new_step, quoted.refused) + (braces ? ` ${NEW_STEP_BRACE_REASON}` : ""));
    }
    return { ok: true, value: { new_step: quoted.text } };
  }
  return fail(`${where}: a step needs either a "phrase" (a library phrase) or a non-empty "new_step".`);
}

function validateSteps(v: unknown, library: Set<string>, scenario: string, group: keyof typeof GROUP_NAMES): Checked<Step[]> {
  const name = GROUP_NAMES[group];
  if (!Array.isArray(v) || v.length === 0) return fail(`${scenario}: the ${name} group must be a list with at least one step.`);
  const out: Step[] = [];
  for (const s of v) {
    const step = validateStep(s, library, `${scenario}, ${name} step`);
    if (!step.ok) return step;
    out.push(step.value);
  }
  return { ok: true, value: out };
}

function validateExamples(v: unknown, scenario: string): Checked<Examples> {
  const at = `${scenario}, Examples table`;
  if (!isRecord(v) || !isStrings(v.header) || v.header.length === 0) return fail(`${at}: "header" must be a non-empty list of strings.`);
  if (!Array.isArray(v.rows) || v.rows.length === 0) return fail(`${at}: "rows" must be a non-empty list of rows.`);
  const width = v.header.length;
  const rows: string[][] = [];
  for (const r of v.rows) {
    if (!isStrings(r)) return fail(`${at}: every row must be a list of strings.`);
    if (r.length !== width) return fail(`${at}: every row must have ${width} cell${width === 1 ? "" : "s"} (one per header column), but a row has ${r.length}.`);
    rows.push([...r]);
  }
  return { ok: true, value: { header: [...v.header], rows } };
}

/** M51za: a new step is plain text, so braces in it are refused; the value goes in quotes instead of a {placeholder}. */
export const NEW_STEP_BRACE_REASON =
  'A new step is plain text with no placeholders, so it must not contain { or }. Write the actual value in quotes instead, for example I call farewell with "Ken" instead of I call farewell with {string}.';

/** M51zw: the characters a new step must not contain; the step-definition tools read them as special. */
export const NEW_STEP_SPECIAL_CHARACTERS: readonly string[] = ["(", ")", "{", "}", "/", "\\"];

/** M51zw: the worked example of a plain-words new step. */
export const NEW_STEP_PLAIN_WORDS_EXAMPLE = 'I say farewell to "Ken"';

/** M51zw: the plain-words rule, stated up front in the proposal request and reused in the refusal reason. */
export const NEW_STEP_PLAIN_WORDS_RULE =
  `A new step must be plain words: it must not contain any of ( ) { } / \\ because the step-definition tools read them as special characters. Text between a pair of double quotes is not checked, so a double-quoted value may hold any character; for example write ${NEW_STEP_PLAIN_WORDS_EXAMPLE}, not I call farewell("Ken").`;

/** M51zw: why a new step is refused: names the scenario, the step and the character, then states the rule. */
export const newStepPlainWordsReason = (where: string, step: string, ch: string): string =>
  `${where} "${step}": this new step contains the character "${ch}". ${NEW_STEP_PLAIN_WORDS_RULE}`;

/** M51zb: a literal new step as it sits in a scenario's steps list: concrete, quoted, no { or } in the step text. */
export const NEW_STEP_EXAMPLE = '{"new_step": "farewell returns \\"Goodbye, Ken!\\""}';

/** M51zb: where a new step goes; run 6 replies used new_step as an Examples column name. */
export const NEW_STEP_PLACE = "new_step is a step in a scenario's steps list (given, when or then), never an Examples column name.";

/** M51zd: the literal new When/Then step the own-values rule points at; it contains no { or }. */
export const NEW_STEP_OWN_VALUES_EXAMPLE = 'I call farewell with "Ken"';

/** M51zd: a new When or Then step carries its own values, because it cannot read a library step's values (run 7: a frozen step held the name). */
export const NEW_STEP_OWN_VALUES =
  "A new When or Then step must carry every value it needs in its own words, because a new step cannot read the values of a library step; " +
  `for example write ${NEW_STEP_OWN_VALUES_EXAMPLE}, not I call farewell.`;

/** M51zd: a library When step whose code ignores the job's new detail is not reused; the proposal writes a new When step that carries the detail (run 7: a frozen step ignored the title). */
export const LIBRARY_WHEN_IGNORES_DETAIL =
  "If a library When step ignores the new detail this job adds (for example a title or a name the job asks for), do not reuse it: " +
  "write a new When step that carries that detail instead.";

/** M51zj: a step marked new must not be worded as a step the library already defines (run 8: the library Then was proposed as new and its definition later stripped). */
export const NEW_STEP_MATCHES_LIBRARY = "A step marked new must be worded as your own new step, not a library step";

/** M51zq: the worked example of a reworded new step in the library-match reason. */
const NEW_STEP_REWORD_EXAMPLE = 'greet returns "Hello, friend!"';

/** M51zj: the library pattern a new step's text matches, or undefined. Python (keyedLibrary) matches only under the step's keyword, `step` or `any`; patterns the regex does not model never match. */
function libraryPatternMatching(text: string, kind: StepKind, library: readonly string[], keyedLibrary?: readonly LibraryEntry[]): string | undefined {
  const language = keyedLibrary ? "python" : "typescript";
  const candidates = keyedLibrary
    ? keyedLibrary.filter((e) => e.keyword === kind || e.keyword === "step" || e.keyword === "any").map((e) => e.pattern)
    : library;
  return candidates.find((p) => !patternUnmodelled(p, language) && patternRegex(p).test(text));
}

export const NO_NEW_STEP_REASON =
  "The plan adds no new step to check: every step is already in the step library. Add at least one new step (new_step) that checks the behaviour this job asks for. " +
  `Write it as a step in a steps list, for example ${NEW_STEP_EXAMPLE}. ${NEW_STEP_PLACE}`;

export const NO_NEW_SCENARIO_REASON =
  "Every scenario is labelled keeps_working. At least one scenario must be labelled new: a behaviour this job adds, which fails until the job is done.";

/**
 * The typed proposal, or the specific reason the model's reply does not meet the rules (scenario, step and rule broken).
 * `keyedLibrary` (Python kit, M51e) decides which phrases are existing steps: a library phrase under a keyword it is not
 * defined under is a new step. With `requireNewStep`, a plan with no new step at all is rejected. Never throws.
 */
export function checkProposal(value: unknown, library: string[], keyedLibrary?: readonly LibraryEntry[], requireNewStep = false): Checked<Proposal> {
  try {
    if (!isRecord(value)) return fail("The reply must be a JSON object with a feature and scenarios.");
    if (!nonEmpty(value.feature)) return fail('The proposal needs a non-empty "feature" title.');
    const list = value.scenarios;
    if (!Array.isArray(list) || list.length < 1 || list.length > MAX_SCENARIOS) return fail(`"scenarios" must be a list of 1 to ${MAX_SCENARIOS} scenarios.`);
    const lib = new Set(library);
    const scenarios: ProposedScenario[] = [];
    for (const [i, s] of list.entries()) {
      if (!isRecord(s) || !nonEmpty(s.name)) return fail(`Scenario ${i + 1}: every scenario needs a non-empty "name".`);
      const at = `Scenario "${s.name}"`;
      if (s.label !== undefined && s.label !== "new" && s.label !== "keeps_working") {
        return fail(`${at}: "label" must be exactly "new" or "keeps_working".`);
      }
      if (scenarios.some((x) => x.name === s.name)) return fail(`${at}: two scenarios have this name. Give every scenario its own name.`);
      const given = validateSteps(s.given, lib, at, "given");
      if (!given.ok) return given;
      const when = validateSteps(s.when, lib, at, "when");
      if (!when.ok) return when;
      const then = validateSteps(s.then, lib, at, "then");
      if (!then.ok) return then;
      const scenario: ProposedScenario = { name: s.name, label: s.label ?? "new", given: given.value, when: when.value, then: then.value };
      if (s.examples !== undefined) {
        const examples = validateExamples(s.examples, at);
        if (!examples.ok) return examples;
        scenario.examples = examples.value;
      }
      scenarios.push(scenario);
    }
    // M51zzp: collect every new step the library already defines, so one rejection names them all.
    const matches: { scenario: string; step: string; pattern: string }[] = [];
    let anotherNew = false; // a step that still counts as new once the matched ones are treated as library steps
    let matchedWhenIsNew = false;
    for (const sc of scenarios) {
      for (const kind of ["given", "when", "then"] as const) {
        for (const st of sc[kind]) {
          if ("new_step" in st) {
            const pattern = libraryPatternMatching(st.new_step, kind, library, keyedLibrary);
            if (pattern === undefined) anotherNew = true;
            else {
              matches.push({ scenario: sc.name, step: st.new_step, pattern });
              if (sc.when.some((w) => "new_step" in w)) matchedWhenIsNew = true;
            }
          } else if (keyedLibrary && !keyedLibrary.some((e) => e.pattern === st.phrase && (e.keyword === kind || e.keyword === "step" || e.keyword === "any"))) {
            anotherNew = true;
          }
        }
      }
    }
    if (matches.length > 0) {
      const named = matches.map((m) => `Scenario "${m.scenario}": the new step "${m.step}" matches the library step "${m.pattern}".`).join(" ");
      const first = matches[0]!;
      // M51zq: a new When is not a library step to reuse, so only rewording is offered (with an example).
      // M51zzp: so is a plan where using the library steps would leave no new step (a dead end).
      const rewordOnly = matchedWhenIsNew || !anotherNew;
      const remedy = rewordOnly
        ? `word your new step differently so no library step matches it, for example ${NEW_STEP_REWORD_EXAMPLE}.`
        : `either use the library step as ${matches.map((m) => `{"phrase": "${m.pattern}", "args": [...]}`).join(" or ")}, or word your new step differently so no library step matches it.`;
      return { ok: false, reason: `${named} ${NEW_STEP_MATCHES_LIBRARY}: ${remedy}`, libraryMatch: { step: first.step, pattern: first.pattern }, libraryMatches: matches };
    }
    if (!scenarios.some((sc) => sc.label === "new")) return fail(NO_NEW_SCENARIO_REASON);
    const proposal: Proposal = { feature: value.feature, scenarios };
    if (requireNewStep) {
      const anyNew = renderPlainText(proposal, keyedLibrary ?? library.map((pattern) => ({ keyword: "any" as const, pattern }))).steps.some((st) => st.new);
      if (!anyNew) return fail(NO_NEW_STEP_REASON);
    }
    return { ok: true, value: proposal };
  } catch {
    return fail("The reply was not a valid scenario proposal.");
  }
}

/** The typed proposal, or null when the model's reply does not meet the shape rules (the no-new-step rule is `checkProposal`'s). Never throws. */
export function validateProposal(value: unknown, library: string[]): Proposal | null {
  const r = checkProposal(value, library);
  return r.ok ? r.value : null;
}

// ---------------------------------------------------------------- rendering

/** One line of free text: no line breaks, no leading Gherkin markers (#, @, |). */
function line(text: string): string {
  return text.replace(/\s+/g, " ").trim().replace(/^[#@|\s]+/, "");
}

function cell(text: string): string {
  return text.replace(/\s+/g, " ").trim().replace(/\\/g, "\\\\").replace(/\|/g, "\\|");
}

function quote(arg: string): string {
  return `"${arg.replace(/\s+/g, " ").replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

function stepText(step: Step): string {
  if ("new_step" in step) return line(step.new_step);
  let i = 0;
  return step.phrase.replace(PLACEHOLDER, (ph) => {
    const arg = step.args[i++] ?? "";
    return ph === "{string}" ? quote(arg) : arg.replace(/\s+/g, " ").trim();
  });
}

/** Steps of one scenario with their keywords: the first of each group, then And. */
function keyed(sc: ProposedScenario): { keyword: string; kind: StepKind; step: Step }[] {
  const groups: [string, StepKind, Step[]][] = [["Given", "given", sc.given], ["When", "when", sc.when], ["Then", "then", sc.then]];
  return groups.flatMap(([kw, kind, steps]) => steps.map((step, i) => ({ keyword: i === 0 ? kw : "And", kind, step })));
}

function table(ex: Examples, indent: string): string[] {
  return [ex.header, ...ex.rows].map((r) => `${indent}| ${r.map(cell).join(" | ")} |`);
}

/** M51n: the Gherkin tag above a keeps_working scenario in the approved feature file; the red gate requires those scenarios to pass. */
export const KEEPS_WORKING_TAG = "@keeps_working";

export function renderFeature(p: Proposal): string {
  const out: string[] = [`Feature: ${line(p.feature)}`];
  for (const sc of p.scenarios) {
    out.push("");
    if (sc.label === "keeps_working") out.push(`  ${KEEPS_WORKING_TAG}`); // M51n: the red gate reads the label from this tag
    out.push(`  ${sc.examples ? "Scenario Outline" : "Scenario"}: ${line(sc.name)}`);
    for (const { keyword, step } of keyed(sc)) out.push(`    ${keyword} ${stepText(step)}`);
    if (sc.examples) out.push("", "    Examples:", ...table(sc.examples, "      "));
  }
  return out.join("\n") + "\n";
}

/**
 * M51e: for the Python kit pass the keyword-aware `library`: behave matches a step only among definitions registered under
 * its keyword (or `@step`), so a library phrase used under another keyword is a new step. Without it (TypeScript) only
 * `new_step` steps are new.
 */
export function renderPlainText(p: Proposal, library?: readonly LibraryEntry[]): { text: string; steps: PlainStep[] } {
  const steps: PlainStep[] = [];
  const out: string[] = [`Feature: ${line(p.feature)}`];
  for (const sc of p.scenarios) {
    const label = sc.label === undefined ? "" : sc.label === "new" ? " (new)" : " (keeps working)";
    out.push("", `${sc.examples ? "Scenario Outline" : "Scenario"}: ${line(sc.name)}${label}`);
    for (const { keyword, kind, step } of keyed(sc)) {
      const isNew =
        "new_step" in step ||
        (library !== undefined && !library.some((e) => e.pattern === step.phrase && (e.keyword === kind || e.keyword === "step" || e.keyword === "any")));
      const text = stepText(step);
      steps.push(library === undefined ? { keyword, text, new: isNew } : { keyword, text, new: isNew, kind });
      out.push(`  ${keyword} ${text}${isNew ? " (new)" : ""}`);
    }
    if (sc.examples) out.push("  Examples:", ...table(sc.examples, "    "));
  }
  return { text: out.join("\n") + "\n", steps };
}
