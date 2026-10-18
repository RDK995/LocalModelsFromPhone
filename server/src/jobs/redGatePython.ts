/** Python adapter for the red gate: pyright, lint, strict dry run, real run (behave). */

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { delimiter, join } from "path";
import { KEEPS_WORKING_TAG } from "./scenarios";
import { DEFAULT_GATE_TIMEOUT_MS, existingScenarioDetail, keepsWorkingDetail, truncateOutput, usesReplacedStep, type GateFailure, type GateInput, type GateResult } from "./redGate";

interface Run {
  code: number;
  output: string;
  timedOut: boolean;
}

async function run(cmd: string[], cwd: string, timeoutMs: number, extra: { stdin?: string; pythonPath?: string } = {}): Promise<Run> {
  const env: Record<string, string | undefined> = { ...process.env };
  if (extra.pythonPath) env.PYTHONPATH = [extra.pythonPath, process.env.PYTHONPATH].filter(Boolean).join(delimiter);
  const proc = Bun.spawn(cmd, {
    cwd,
    env,
    stdout: "pipe",
    stderr: "pipe",
    stdin: extra.stdin === undefined ? "ignore" : Buffer.from(extra.stdin),
  });
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    proc.kill();
  }, timeoutMs);
  try {
    const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
    return { code, output: out + err, timedOut };
  } finally {
    clearTimeout(timer);
  }
}

// Reads Python source on stdin and prints, as JSON, the step texts of @then definitions with no assertion.
const LINT_SCRIPT = `
import ast
import json
import sys

tree = ast.parse(sys.stdin.read())
SKIP = (ast.FunctionDef, ast.AsyncFunctionDef, ast.Lambda, ast.ClassDef)


def decorator_is_then(node):
    target = node.func if isinstance(node, ast.Call) else node
    if isinstance(target, ast.Name):
        return target.id.lower() == "then"
    if isinstance(target, ast.Attribute):
        return target.attr.lower() == "then"
    return False


def call_name(node):
    if isinstance(node.func, ast.Name):
        return node.func.id
    if isinstance(node.func, ast.Attribute):
        return node.func.attr
    return ""


def has_assertion(node):
    for child in ast.iter_child_nodes(node):
        if isinstance(child, SKIP):
            continue
        if isinstance(child, (ast.Assert, ast.Raise)):
            return True
        if isinstance(child, ast.Call) and call_name(child).lower().startswith("assert"):
            return True
        if has_assertion(child):
            return True
    return False


missing = []
for node in ast.walk(tree):
    if not isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
        continue
    for decorator in node.decorator_list:
        if not decorator_is_then(decorator):
            continue
        if has_assertion(node):
            continue
        first = decorator.args[0] if isinstance(decorator, ast.Call) and decorator.args else None
        if isinstance(first, ast.Constant) and isinstance(first.value, str):
            missing.append(first.value)
        else:
            missing.append(ast.unparse(first) if first is not None else node.name)
print(json.dumps(missing))
`;

/** Step texts of @then definitions in the source whose body holds no assertion. */
export async function lintThenAssertionsPy(source: string, folder: string): Promise<string[]> {
  const r = await run(["uv", "run", "python", "-c", LINT_SCRIPT], folder, DEFAULT_GATE_TIMEOUT_MS, { stdin: source });
  if (r.code !== 0) throw new Error(`The Python lint could not read the step file (exit ${r.code}).\n${truncateOutput(r.output)}`);
  const line = r.output.trim().split("\n").pop() ?? "[]";
  return JSON.parse(line) as string[];
}

// A small behave formatter: behave's own JSON formatter drops the error text of errored steps
// (needed to tell a pending NotImplementedError apart) and the undefined steps of a dry run.
const FORMATTER_MODULE = "red_gate_formatter";
const FORMATTER = `import json

from behave.formatter.base import Formatter


class RedGateFormatter(Formatter):
    name = "red-gate-json"
    description = "Scenario and step results as JSON, including the error text of errored steps"

    def __init__(self, stream_opener, config):
        super().__init__(stream_opener, config)
        self.scenarios = []
        self.current = None
        self.results = {}

    def scenario(self, scenario):
        self.current = {"name": scenario.name.strip(), "file": str(scenario.filename), "tags": [str(tag) for tag in scenario.effective_tags], "steps": []}
        self.scenarios.append(self.current)

    def step(self, step):
        if self.current is not None:
            self.current["steps"].append({"key": id(step), "step_type": step.step_type, "name": step.name})

    def result(self, step):
        self.results[id(step)] = {"status": step.status.normalized_name, "error": step.error_message or ""}

    def close(self):
        for scenario in self.scenarios:
            for step in scenario["steps"]:
                step.update(self.results.get(step.pop("key"), {"status": "noresult", "error": ""}))
        stream = self.open()
        stream.write(json.dumps(self.scenarios))
        super().close()
`;

interface StepOutcome {
  step_type: string;
  name: string;
  /** behave status, or "noresult" when behave reported nothing for the step. */
  status: string;
  error: string;
}
interface ScenarioOutcome {
  name: string;
  /** The feature file the scenario came from (relative to the project folder). */
  file?: string;
  /** behave tag names, without the @. */
  tags?: string[];
  steps: StepOutcome[];
}

function readScenarios(file: string): ScenarioOutcome[] {
  try {
    const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
    return Array.isArray(parsed) ? (parsed as ScenarioOutcome[]) : [];
  } catch {
    return [];
  }
}

async function behave(input: GateInput, dryRun: boolean, timeoutMs: number): Promise<{ run: Run; scenarios: ScenarioOutcome[] }> {
  const dir = mkdtempSync(join(tmpdir(), "red-gate-py-"));
  const results = join(dir, "results.json");
  try {
    writeFileSync(join(dir, `${FORMATTER_MODULE}.py`), FORMATTER);
    const args = ["uv", "run", "behave", ...(dryRun ? ["--dry-run"] : [])];
    args.push("--format", `${FORMATTER_MODULE}:RedGateFormatter`, "--outfile", results, "--format", "plain", ...input.featureFiles, ...existingFiles(input));
    const r = await run(args, input.folder, timeoutMs, { pythonPath: dir });
    return { run: r, scenarios: readScenarios(results) };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Pre-existing feature files to run as well (FR84), without any that are already the job's own. */
function existingFiles(input: GateInput): string[] {
  return (input.existing?.featureFiles ?? []).filter((f) => !input.featureFiles.includes(f));
}

const lastLine = (text: string): string => text.trim().split("\n").pop()?.trim() ?? "";
const isPendingError = (s: StepOutcome): boolean => /^(?:[\w.]*\.)?\w*NotImplementedError\b/.test(lastLine(s.error));

export async function runRedGatePython(input: GateInput): Promise<GateResult> {
  const timeoutMs = input.timeoutMs ?? DEFAULT_GATE_TIMEOUT_MS;
  let output = "";
  const fail = (failures: GateFailure[]): GateResult => ({ ok: false, failures, output: truncateOutput(output) });
  const timeout = (stage: string): GateResult =>
    fail([{ kind: "compile_error", detail: `The ${stage} did not finish within ${timeoutMs} ms and was stopped.` }]);

  // 1. compile (pyright also reports syntax errors)
  const tc = await run(["uv", "run", "pyright"], input.folder, timeoutMs);
  output += tc.output;
  if (tc.timedOut) return timeout("typecheck");
  if (tc.code !== 0) {
    return fail([{ kind: "compile_error", detail: `The typecheck failed (exit ${tc.code}).\n${truncateOutput(tc.output)}` }]);
  }

  // 2. lint
  const lint: GateFailure[] = [];
  for (const file of input.stepFiles) {
    let source: string;
    try {
      source = readFileSync(join(input.folder, file), "utf8");
    } catch (error) {
      const why = error instanceof Error ? error.message : String(error);
      return fail([{ kind: "compile_error", file, detail: `Cannot read the step file ${file}: ${why}` }]);
    }
    let missing: string[];
    try {
      missing = await lintThenAssertionsPy(source, input.folder);
    } catch (error) {
      const why = error instanceof Error ? error.message : String(error);
      return fail([{ kind: "compile_error", file, detail: why }]);
    }
    for (const step of missing) {
      lint.push({ kind: "no_assertion", file, step, detail: `The Then step "${step}" in ${file} has no assertion.` });
    }
  }
  if (lint.length > 0) return fail(lint);

  // 3. strict dry run
  const dry = await behave(input, true, timeoutMs);
  output += dry.run.output;
  if (dry.run.timedOut) return timeout("dry run");
  if (dry.scenarios.length === 0) {
    // behave raises AmbiguousStep while loading the step files; any other load error is a compile error.
    const kind = /AmbiguousStep/.test(dry.run.output) ? "ambiguous" : "compile_error";
    return fail([
      { kind, detail: `The step files could not be loaded (exit ${dry.run.code}).\n${truncateOutput(dry.run.output)}` },
    ]);
  }
  const patterns = input.existing?.patterns ?? [];
  const existing = new Set(existingFiles(input));
  const isExisting = (s: ScenarioOutcome): boolean => existing.has(s.file ?? "");
  const usesReplaced = (s: ScenarioOutcome): boolean => s.steps.some((st) => usesReplacedStep(st.name, st.step_type, patterns));
  const dryFailures: GateFailure[] = [];
  for (const s of dry.scenarios) {
    if (isExisting(s) && !usesReplaced(s)) continue; // not judged
    for (const st of s.steps) {
      // A dry run reports no result for an undefined step.
      if (st.status === "noresult" || st.status === "undefined" || st.status === "pending") {
        const how = "is undefined or pending";
        dryFailures.push(
          isExisting(s)
            ? { kind: "existing_scenario_failed", scenario: s.name, file: s.file, step: st.name, detail: existingScenarioDetail(s.name, s.file ?? "", st.name, how) }
            : { kind: "dry_run", scenario: s.name, step: st.name, detail: `Step "${st.name}" is undefined or pending.` }
        );
      }
    }
  }
  if (dryFailures.length > 0) return fail(dryFailures);

  // 4. real run
  const real = await behave(input, false, timeoutMs);
  output += real.run.output;
  if (real.run.timedOut) return timeout("scenario run");
  if (real.scenarios.length === 0) {
    return fail([
      { kind: "compile_error", detail: `The scenarios did not run (exit ${real.run.code}).\n${truncateOutput(real.run.output)}` },
    ]);
  }
  const failures: GateFailure[] = [];
  for (const s of real.scenarios) {
    const bad = s.steps.find((st) => st.status !== "passed");
    if (isExisting(s)) {
      if (bad && usesReplaced(s)) {
        const how = bad.status === "failed" || bad.status === "error" ? `${bad.status}: ${lastLine(bad.error)}` : `ended ${bad.status}`;
        failures.push({
          kind: "existing_scenario_failed",
          scenario: s.name,
          file: s.file,
          step: bad.name,
          detail: existingScenarioDetail(s.name, s.file ?? "", bad.name, how),
        });
      }
      continue;
    }
    if ((s.tags ?? []).includes(KEEPS_WORKING_TAG.slice(1))) {
      if (bad) {
        const how = bad.status === "failed" || bad.status === "error" ? `${bad.status}: ${lastLine(bad.error)}` : `ended ${bad.status}`;
        failures.push({ kind: "keeps_working_failed", scenario: s.name, step: bad.name, detail: keepsWorkingDetail(s.name, bad.name, how) });
      }
      continue;
    }
    if (!bad) {
      failures.push({ kind: "passed", scenario: s.name, detail: `Scenario "${s.name}" passed. It must fail first.` });
      continue;
    }
    const at = { scenario: s.name, step: bad.name };
    const isThen = bad.step_type === "then";
    if (bad.status === "undefined") {
      failures.push({ kind: "undefined", ...at, detail: `Step "${bad.name}" is undefined.` });
    } else if (bad.status === "pending" || (bad.status === "error" && isPendingError(bad))) {
      failures.push({ kind: "pending", ...at, detail: `Step "${bad.name}" is pending (NotImplementedError).` });
    } else if (bad.status === "failed" && isThen) {
      // behave reports an AssertionError as "failed": this scenario fails in a Then step, as it should.
    } else if (bad.status === "error" && isThen) {
      failures.push({
        kind: "then_not_assertion",
        ...at,
        detail: `Then step "${bad.name}" failed with an error that is not an assertion failure: ${lastLine(bad.error)}`,
      });
    } else {
      failures.push({
        kind: "given_when_error",
        ...at,
        detail: `Step "${bad.name}" ended ${bad.status} before any Then step could fail: ${lastLine(bad.error)}`,
      });
    }
  }
  return failures.length > 0 ? fail(failures) : { ok: true };
}
