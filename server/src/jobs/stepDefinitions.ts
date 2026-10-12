/**
 * Step definitions for a job (FR67, component C16): the schema the job model answers in, the
 * request that asks for them, validation of its reply (only NEW files under features/steps/),
 * and the hashes of the checks once the red gate has passed. No model is called here.
 */

import { createHash } from "crypto";
import { existsSync, readdirSync, readFileSync, rmSync } from "fs";
import { isAbsolute, join } from "path";
import type { OllamaChatRequest } from "../ollama/client";
import { JOB_MODEL, JOB_NUM_CTX } from "./jobModel";
import type { GateFailure } from "./redGate";
import type { Job } from "./jobStore";
import { extractStepPatterns } from "./scenarios";

type Language = "typescript" | "python";
export type StepFile = { path: string; content: string };
export interface FrozenChecks {
  at: string;
  files: Array<{ path: string; sha256: string }>;
  /** The commit on the job branch that holds exactly these files (set once they are committed). */
  commit?: string;
}

const MAX_FILES = 5;
const FILE_LIMIT = 6000;

export const STEP_DEFINITIONS_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    files: {
      type: "array",
      minItems: 1,
      maxItems: MAX_FILES,
      items: {
        type: "object",
        properties: { path: { type: "string" }, content: { type: "string" } },
        required: ["path", "content"],
        additionalProperties: false,
      },
    },
  },
  required: ["files"],
  additionalProperties: false,
};

const extensionOf = (language: Language) => (language === "typescript" ? ".ts" : ".py");

/**
 * The files the reply names, or the reason the whole attempt is rejected. Never throws, writes nothing.
 * `preJob` is the set of step files that existed before the job's first attempt: only those are refused as existing.
 * `library` maps each step pattern defined in those files to the file that defines it: a reply may not define one again.
 */
export function validateStepFiles(
  value: unknown,
  language: Language,
  preJob: ReadonlySet<string>,
  library: ReadonlyMap<string, string> = new Map()
): { files: StepFile[] } | { error: string } {
  const list = (value as { files?: unknown } | null)?.files;
  if (typeof value !== "object" || value === null || !Array.isArray(list) || list.length < 1 || list.length > MAX_FILES) {
    return { error: `The reply must be JSON with 1 to ${MAX_FILES} files: {"files":[{"path","content"}]}.` };
  }
  const files: StepFile[] = [];
  for (const f of list) {
    if (typeof f !== "object" || f === null || typeof f.path !== "string" || typeof f.content !== "string") {
      return { error: "Each file needs a string path and a string content." };
    }
    const path: string = f.path;
    const segments = path.split("/");
    if (isAbsolute(path) || path.includes("\\") || segments.some((s) => s === ".." || s === "." || s === "")) {
      return { error: `The path "${path}" is not allowed: use a relative path under features/steps/.` };
    }
    if (!path.startsWith("features/steps/") || segments.length < 3) {
      return { error: `The path "${path}" is outside features/steps/. Only new step-definition files may be written.` };
    }
    if (!path.endsWith(extensionOf(language))) {
      return { error: `The path "${path}" must end in ${extensionOf(language)}.` };
    }
    if (files.some((x) => x.path === path)) {
      return { error: `The reply names the file "${path}" more than once. Name each new file once.` };
    }
    if (preJob.has(path)) {
      return { error: `The file "${path}" already exists. Only new step-definition files may be written; do not rewrite existing ones.` };
    }
    files.push({ path, content: f.content });
  }
  const again: string[] = [];
  for (const f of files) {
    for (const pattern of extractStepPatterns(f.content, language)) {
      const where = library.get(pattern);
      if (where !== undefined) again.push(`The step "${pattern}" is already defined in ${where}. Do not define it again; your feature steps can use it as it is.`);
    }
  }
  if (again.length > 0) return { error: [...new Set(again)].join(" ") };
  return { files };
}

/** Each step pattern defined in the given pre-job step files of the worktree, mapped to the first file that defines it. */
export function readStepLibraryFiles(worktree: string, language: Language, preJob: ReadonlySet<string>): Map<string, string> {
  const out = new Map<string, string>();
  for (const p of [...preJob].sort()) {
    if (!p.endsWith(extensionOf(language))) continue;
    for (const pattern of extractStepPatterns(readFileSync(join(worktree, p), "utf8"), language)) if (!out.has(pattern)) out.set(pattern, p);
  }
  return out;
}

function walk(dir: string, rel: string, out: string[]): void {
  if (!existsSync(dir)) return;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "__pycache__" || e.name === "node_modules") continue;
    if (e.isDirectory()) walk(join(dir, e.name), `${rel}/${e.name}`, out);
    else if (e.isFile()) out.push(`${rel}/${e.name}`);
  }
}

/** Every file (any extension) under features/steps/, relative to the worktree. */
export function stepFilesOnDisk(worktree: string): string[] {
  const out: string[] = [];
  walk(join(worktree, "features/steps"), "features/steps", out);
  return out;
}

/** Remove every file under features/steps/ that is not in `keep`, so an attempt starts from the pre-job state. */
export function removeStepFilesExcept(worktree: string, keep: ReadonlySet<string>): void {
  for (const p of stepFilesOnDisk(worktree)) if (!keep.has(p)) rmSync(join(worktree, p), { force: true });
}

/** Every feature file and step-definition file under features/, relative to the worktree, sorted. */
export function checkFiles(worktree: string, language: Language): string[] {
  const all: string[] = [];
  walk(join(worktree, "features"), "features", all);
  const ext = extensionOf(language);
  return all
    .filter((p) => p.endsWith(".feature") || (p.startsWith("features/steps/") && p.endsWith(ext)))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

export function hashChecks(worktree: string, language: Language, at: string): FrozenChecks {
  return {
    at,
    files: checkFiles(worktree, language).map((path) => ({
      path,
      sha256: createHash("sha256").update(readFileSync(join(worktree, path))).digest("hex"),
    })),
  };
}

export function formatFailures(failures: GateFailure[], output: string, limit: number): string {
  const lines = failures.map((f) => `- ${f.kind}${f.file ? ` (${f.file})` : ""}: ${f.detail}`).join("\n");
  const text = output.trim() === "" ? lines : `${lines}\n\nRunner output:\n${output}`;
  return text.length <= limit ? text : `${text.slice(0, limit)}...`;
}

const clip = (s: string) => (s.length <= FILE_LIMIT ? s : `${s.slice(0, FILE_LIMIT)}\n...`);

/** A step pattern (cucumber expression or behave parse string) as a regex over whole step texts. */
function patternRegex(pattern: string): RegExp {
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

/** True when the step text is matched by one of the library's step patterns. */
export function stepIsDefined(text: string, patterns: Iterable<string>): boolean {
  for (const p of patterns) if (patternRegex(p).test(text)) return true;
  return false;
}

const NOT_WRITTEN_YET =
  "The code these new steps exercise does not exist yet, or does not yet have the new behaviour: it is written later, " +
  "after these checks are frozen. Your step definitions must still pass the typecheck, and every scenario must fail " +
  "on a Then assertion - not when the step file is loaded, and not in a Given or When step (an error there is " +
  "rejected, and so is a Then step that fails with an error that is not an assertion).";

// M51c: how a step definition reaches not-yet-written code so the strict typecheck passes and a Then assertion fails.
const PYTHON_EXAMPLE = `import importlib
from typing import Any

from behave import then, when  # pyright: ignore[reportUnknownVariableType]


@when("I say farewell to them")
def step_farewell(context: Any) -> None:
    try:
        farewell = getattr(importlib.import_module("kit.farewell"), "farewell")
        context.result = farewell(context.name)
    except Exception as error:  # not written yet: keep the error for the Then step
        context.result = error


@then('the farewell is "{expected}"')
def step_check(context: Any, expected: str) -> None:
    assert context.result == expected, f"expected {expected!r}, got {context.result!r}"
`;

const TYPESCRIPT_EXAMPLE = `import assert from "node:assert/strict";
import { Then, When } from "@cucumber/cucumber";

let result: unknown;

When("I say farewell to {string}", async (name: string) => {
  const modulePath: string = "../../src/farewell.ts";
  try {
    const mod = await import(modulePath);
    result = mod.farewell(name);
  } catch (error) {
    result = error; // not written yet: keep the error for the Then step
  }
});

Then("the farewell is {string}", (expected: string) => {
  assert.equal(result, expected);
});
`;

function notWrittenYet(language: Language): string {
  const how =
    language === "python"
      ? "The typecheck is pyright in strict mode (uv run pyright). It fails on an import of a module that does not exist " +
        "yet, on a call that does not match a function's current signature, and on an unused import (import only the " +
        "names your file uses: leave out of the behave import line any of given/when/then that your file does not use). " +
        "So do not import the new code at the top of the file. In the When step, look it up at run time with " +
        "importlib.import_module and getattr, call it inside try/except Exception, and keep the result (or the error) on " +
        "context; the Then step only asserts on what was kept. Example for a new function farewell in src/kit/farewell.py " +
        "(use your job's own module, function and steps):\n```python\n" +
        PYTHON_EXAMPLE +
        "```"
      : "The typecheck is tsc in strict mode (bun run typecheck). It fails on a static import of a file or an export that " +
        "does not exist yet, and on a call that does not match a function's current signature. So do not import the new " +
        "code at the top of the file. In the When step, load it with a dynamic import of a path held in a string variable " +
        "(await import(modulePath), which the typecheck does not resolve), call it inside try/catch, and keep the result " +
        "(or the error) in a variable; the Then step only asserts on what was kept. Example for a new function farewell in " +
        "src/farewell.ts (use your job's own module, function and steps):\n```typescript\n" +
        TYPESCRIPT_EXAMPLE +
        "```";
  return `${NOT_WRITTEN_YET}\n\n${how}`;
}

export function stepDefinitionsRequest(
  job: Job,
  language: Language,
  worktree: string,
  featurePath: string,
  previous: string | null,
  config: { model: string; numCtx: number } = { model: JOB_MODEL, numCtx: JOB_NUM_CTX },
  preJob: ReadonlySet<string> = new Set(stepFilesOnDisk(worktree))
): OllamaChatRequest {
  const steps = job.approved_scenarios?.plain_text.steps ?? [];
  const patterns = [...readStepLibraryFiles(worktree, language, preJob).keys()];
  const seen = new Set<string>();
  const marked: string[] = [];
  for (const s of steps) {
    const line = `${s.keyword} ${s.text}`;
    if (seen.has(line)) continue;
    seen.add(line);
    // The library decides; the `new` flag is only the fallback when no pattern matches.
    const defined = stepIsDefined(s.text, patterns) || !s.new;
    marked.push(`- ${defined ? "[already defined - do not define again]" : "[new]"} ${line}`);
  }
  const patternFile = [...preJob].filter((p) => p.endsWith(extensionOf(language))).sort()[0];
  const parts = [
    `Language: ${language}\n\nThe approved feature (${featurePath}):\n${job.approved_scenarios?.feature ?? ""}`,
    `The approved steps, each marked new (needs a definition) or already defined in the project's step library:\n${marked.join("\n") || "(none)"}`,
  ];
  if (patternFile) {
    const text = readFileSync(join(worktree, patternFile), "utf8");
    const imports = text.split("\n").filter((l) => /^(import|from)\s/.test(l));
    const framework = imports.filter((l) => /cucumber|behave/.test(l));
    parts.push(
      `Pattern to follow (an existing step file of this project; import from the same module with the same names and case as its import line, keeping only the names your file uses, and write step functions the same way; do not change this file):\n--- ${patternFile}\n${clip(text)}`,
      (framework.length > 0 ? framework : imports).map((l) => `Take your import from this line, keeping only the names your file uses (the strict typecheck rejects an unused import): ${l}`).join("\n") || "(the pattern file has no import line)"
    );
  }
  parts.push(notWrittenYet(language));
  if (previous) parts.push(`Your previous attempt was rejected. What went wrong:\n${previous}\n\nFix it and answer again.`);
  return {
    model: config.model,
    messages: [
      {
        role: "system",
        content:
          "You write step definitions for a behaviour-driven coding job. Write definitions for the NEW steps only, in NEW files " +
          "under features/steps/ (never change existing files, never write outside features/steps/). Every Then step must " +
          "assert something about the result. The implementation does not exist yet, so the scenarios must fail on an " +
          "assertion for now. Import the decorators/functions from the same module with the same names and case as the pattern file, leaving out any your file does not use. " +
          'Reply with JSON only: {"files":[{"path":"...","content":"..."}]}.',
      },
      { role: "user", content: parts.join("\n\n") },
    ],
    format: STEP_DEFINITIONS_SCHEMA,
    options: { num_ctx: config.numCtx },
    think: false,
  };
}
