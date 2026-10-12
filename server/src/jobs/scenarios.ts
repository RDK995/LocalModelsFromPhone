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
export type ProposedScenario = { name: string; given: Step[]; when: Step[]; then: Step[]; examples?: Examples };
export type Proposal = { feature: string; scenarios: ProposedScenario[] };
export type StepKind = "given" | "when" | "then";
/** `kind` is the step's effective keyword (And/But inherit their group); set for the Python kit only, absent on TypeScript and on records written before M51e. */
export type PlainStep = { keyword: string; text: string; new: boolean; kind?: StepKind };
/** A step definition of the library: `step` matches any keyword; `any` is a phrase of unknown keyword (the server store). */
export type LibraryEntry = { keyword: StepKind | "step" | "any"; pattern: string };

const MAX_SCENARIOS = 3;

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

// ---------------------------------------------------------------- schema

type Schema = Record<string, unknown>;
const str: Schema = { type: "string" };
const strings: Schema = { type: "array", items: str };

/** The JSON schema for a scenario proposal; the library phrases are the only allowed `phrase` values. */
export function proposalSchema(library: string[]): Schema {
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
        minItems: 1,
        maxItems: MAX_SCENARIOS,
        items: {
          type: "object",
          properties: {
            name: str,
            given: steps,
            when: steps,
            then: steps,
            examples: {
              type: "object",
              properties: { header: strings, rows: { type: "array", items: strings } },
              required: ["header", "rows"],
              additionalProperties: false,
            },
          },
          required: ["name", "given", "when", "then"],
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

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isStrings = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");
const nonEmpty = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";

function validateStep(v: unknown, library: Set<string>): Step | null {
  if (!isRecord(v)) return null;
  if (typeof v.phrase === "string") {
    if (!library.has(v.phrase) || !isStrings(v.args)) return null;
    if (v.args.length !== placeholders(v.phrase).length) return null;
    return { phrase: v.phrase, args: [...v.args] };
  }
  if (nonEmpty(v.new_step)) return { new_step: v.new_step };
  return null;
}

function validateSteps(v: unknown, library: Set<string>): Step[] | null {
  if (!Array.isArray(v) || v.length === 0) return null;
  const out: Step[] = [];
  for (const s of v) {
    const step = validateStep(s, library);
    if (!step) return null;
    out.push(step);
  }
  return out;
}

function validateExamples(v: unknown): Examples | null {
  if (!isRecord(v) || !isStrings(v.header) || v.header.length === 0 || !Array.isArray(v.rows) || v.rows.length === 0) return null;
  const width = v.header.length;
  const rows: string[][] = [];
  for (const r of v.rows) {
    if (!isStrings(r) || r.length !== width) return null;
    rows.push([...r]);
  }
  return { header: [...v.header], rows };
}

/** The typed proposal, or null when the model's reply does not meet the rules. Never throws. */
export function validateProposal(value: unknown, library: string[]): Proposal | null {
  try {
    if (!isRecord(value) || !nonEmpty(value.feature)) return null;
    const list = value.scenarios;
    if (!Array.isArray(list) || list.length < 1 || list.length > MAX_SCENARIOS) return null;
    const lib = new Set(library);
    const scenarios: ProposedScenario[] = [];
    for (const s of list) {
      if (!isRecord(s) || !nonEmpty(s.name)) return null;
      const given = validateSteps(s.given, lib);
      const when = validateSteps(s.when, lib);
      const then = validateSteps(s.then, lib);
      if (!given || !when || !then) return null;
      const scenario: ProposedScenario = { name: s.name, given, when, then };
      if (s.examples !== undefined) {
        const examples = validateExamples(s.examples);
        if (!examples) return null;
        scenario.examples = examples;
      }
      scenarios.push(scenario);
    }
    return { feature: value.feature, scenarios };
  } catch {
    return null;
  }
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

export function renderFeature(p: Proposal): string {
  const out: string[] = [`Feature: ${line(p.feature)}`];
  for (const sc of p.scenarios) {
    out.push("", `  ${sc.examples ? "Scenario Outline" : "Scenario"}: ${line(sc.name)}`);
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
    out.push("", `${sc.examples ? "Scenario Outline" : "Scenario"}: ${line(sc.name)}`);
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
