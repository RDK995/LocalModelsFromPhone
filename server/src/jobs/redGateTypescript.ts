/** TypeScript adapter for the red gate: typecheck, lint, strict dry run, real run (cucumber-js). */

import { mkdtempSync, readFileSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import ts from "typescript";
import { KEEPS_WORKING_TAG } from "./scenarios";
import { DEFAULT_GATE_TIMEOUT_MS, existingScenarioDetail, keepsWorkingDetail, truncateOutput, usesReplacedStep, type GateFailure, type GateInput, type GateResult } from "./redGate";

/** Step texts of Then(...) definitions whose callback body holds no assertion. */
export function lintThenAssertionsTs(source: string): string[] {
  const file = ts.createSourceFile("steps.ts", source, ts.ScriptTarget.Latest, true);
  const missing: string[] = [];
  const rootName = (expr: ts.Expression): string | undefined => {
    let e = expr;
    while (ts.isPropertyAccessExpression(e) || ts.isElementAccessExpression(e)) e = e.expression;
    return ts.isIdentifier(e) ? e.text : undefined;
  };
  const hasAssertion = (node: ts.Node): boolean => {
    if (ts.isThrowStatement(node)) return true;
    if (ts.isCallExpression(node)) {
      const root = rootName(node.expression);
      if (root === "assert" || root === "expect") return true;
    }
    return ts.forEachChild(node, (c) => (hasAssertion(c) ? true : undefined)) === true;
  };
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "Then") {
      const [pattern, ...rest] = node.arguments;
      const callback = [...rest].reverse().find((a) => ts.isArrowFunction(a) || ts.isFunctionExpression(a));
      if (callback && !hasAssertion(callback)) {
        const text =
          pattern && (ts.isStringLiteralLike(pattern) || ts.isNoSubstitutionTemplateLiteral(pattern))
            ? pattern.text
            : (pattern?.getText(file) ?? "");
        missing.push(text);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return missing;
}

interface Run {
  code: number;
  output: string;
  timedOut: boolean;
}

async function run(cmd: string[], cwd: string, timeoutMs: number): Promise<Run> {
  const proc = Bun.spawn(cmd, { cwd, stdout: "pipe", stderr: "pipe", stdin: "ignore" });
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

// Subset of the Cucumber message envelopes this adapter reads.
interface Envelope {
  pickle?: { id: string; name: string; uri?: string; tags?: { name: string }[]; steps: { id: string; text: string; type?: string }[] };
  testCase?: { id: string; pickleId: string; testSteps: { id: string; pickleStepId?: string }[] };
  testCaseStarted?: { id: string; testCaseId: string };
  testStepFinished?: {
    testCaseStartedId: string;
    testStepId: string;
    testStepResult: { status: string; message?: string; exception?: { type?: string; message?: string } };
  };
}

interface StepOutcome {
  step: string;
  type?: string;
  status: string;
  errorType?: string;
  message?: string;
}
interface ScenarioOutcome {
  scenario: string;
  /** The feature file the scenario came from (relative to the project folder). */
  uri: string;
  keepsWorking: boolean;
  steps: StepOutcome[];
}

/** One outcome per scenario run, steps in order. Empty when the runner produced no scenarios. */
function readMessages(file: string): ScenarioOutcome[] {
  let text = "";
  try {
    text = readFileSync(file, "utf8");
  } catch {
    return [];
  }
  const pickles = new Map<string, NonNullable<Envelope["pickle"]>>();
  const testCases = new Map<string, NonNullable<Envelope["testCase"]>>();
  const started = new Map<string, string>(); // testCaseStarted id -> testCase id
  const finished = new Map<string, Map<string, NonNullable<Envelope["testStepFinished"]>>>();
  const order: string[] = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    let e: Envelope;
    try {
      e = JSON.parse(line) as Envelope;
    } catch {
      continue;
    }
    if (e.pickle) pickles.set(e.pickle.id, e.pickle);
    if (e.testCase) testCases.set(e.testCase.id, e.testCase);
    if (e.testCaseStarted) {
      started.set(e.testCaseStarted.id, e.testCaseStarted.testCaseId);
      order.push(e.testCaseStarted.id);
    }
    if (e.testStepFinished) {
      const m = finished.get(e.testStepFinished.testCaseStartedId) ?? new Map();
      m.set(e.testStepFinished.testStepId, e.testStepFinished);
      finished.set(e.testStepFinished.testCaseStartedId, m);
    }
  }
  const outcomes: ScenarioOutcome[] = [];
  for (const id of order) {
    const tc = testCases.get(started.get(id) ?? "");
    const pickle = tc && pickles.get(tc.pickleId);
    if (!tc || !pickle) continue;
    const steps: StepOutcome[] = [];
    for (const testStep of tc.testSteps) {
      if (!testStep.pickleStepId) continue; // hooks
      const ps = pickle.steps.find((s) => s.id === testStep.pickleStepId);
      const f = finished.get(id)?.get(testStep.id);
      if (!ps || !f) continue;
      const r = f.testStepResult;
      steps.push({
        step: ps.text,
        type: ps.type,
        status: r.status,
        errorType: r.exception?.type,
        message: r.exception?.message ?? r.message,
      });
    }
    outcomes.push({ scenario: pickle.name, uri: pickle.uri ?? "", keepsWorking: (pickle.tags ?? []).some((t) => t.name === KEEPS_WORKING_TAG), steps });
  }
  return outcomes;
}

const isAssertionFailure = (s: StepOutcome): boolean =>
  /AssertionError/.test(s.errorType ?? "") ||
  /^\s*AssertionError\b/.test(s.message ?? "") ||
  /^\s*expect\(/.test(s.message ?? "");

async function cucumber(input: GateInput, args: string[], timeoutMs: number): Promise<{ run: Run; scenarios: ScenarioOutcome[] }> {
  const dir = mkdtempSync(join(tmpdir(), "red-gate-"));
  const messages = join(dir, "messages.ndjson");
  try {
    const r = await run(
      ["bun", "--bun", "cucumber-js", ...args, "--format", `message:${messages}`, ...input.featureFiles, ...existingFiles(input)],
      input.folder,
      timeoutMs
    );
    return { run: r, scenarios: readMessages(messages) };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Pre-existing feature files to run as well (FR84), without any that are already the job's own. */
function existingFiles(input: GateInput): string[] {
  return (input.existing?.featureFiles ?? []).filter((f) => !input.featureFiles.includes(f));
}

const NOT_RUN = new Set(["UNDEFINED", "PENDING", "AMBIGUOUS"]);

export async function runRedGateTypescript(input: GateInput): Promise<GateResult> {
  const timeoutMs = input.timeoutMs ?? DEFAULT_GATE_TIMEOUT_MS;
  let output = "";
  const fail = (failures: GateFailure[]): GateResult => ({ ok: false, failures, output: truncateOutput(output) });
  const timeout = (stage: string): GateResult =>
    fail([{ kind: "compile_error", detail: `The ${stage} did not finish within ${timeoutMs} ms and was stopped.` }]);

  // 1. compile
  const tc = await run(["bun", "run", "typecheck"], input.folder, timeoutMs);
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
    for (const step of lintThenAssertionsTs(source)) {
      lint.push({ kind: "no_assertion", file, step, detail: `The Then step "${step}" in ${file} has no assertion.` });
    }
  }
  if (lint.length > 0) return fail(lint);

  // 3. strict dry run
  const dry = await cucumber(input, ["--dry-run", "--strict"], timeoutMs);
  output += dry.run.output;
  if (dry.run.timedOut) return timeout("dry run");
  if (dry.scenarios.length === 0) {
    return fail([
      { kind: "compile_error", detail: `The step files could not be loaded (exit ${dry.run.code}).\n${truncateOutput(dry.run.output)}` },
    ]);
  }
  const patterns = input.existing?.patterns ?? [];
  const existing = new Set(existingFiles(input));
  const isExisting = (s: ScenarioOutcome): boolean => existing.has(s.uri);
  const usesReplaced = (s: ScenarioOutcome): boolean => s.steps.some((st) => usesReplacedStep(st.step, undefined, patterns));
  const dryFailures: GateFailure[] = [];
  for (const s of dry.scenarios) {
    if (isExisting(s) && !usesReplaced(s)) continue; // not judged
    for (const st of s.steps) {
      if (NOT_RUN.has(st.status)) {
        const how = `is ${st.status.toLowerCase()}`;
        dryFailures.push(
          isExisting(s)
            ? { kind: "existing_scenario_failed", scenario: s.scenario, file: s.uri, step: st.step, detail: existingScenarioDetail(s.scenario, s.uri, st.step, how) }
            : { kind: "dry_run", scenario: s.scenario, step: st.step, detail: `Step "${st.step}" is ${st.status.toLowerCase()}.` }
        );
      }
    }
  }
  if (dryFailures.length > 0) return fail(dryFailures);

  // 4. real run
  const real = await cucumber(input, ["--strict"], timeoutMs);
  output += real.run.output;
  if (real.run.timedOut) return timeout("scenario run");
  if (real.scenarios.length === 0) {
    return fail([
      { kind: "compile_error", detail: `The scenarios did not run (exit ${real.run.code}).\n${truncateOutput(real.run.output)}` },
    ]);
  }
  const failures: GateFailure[] = [];
  for (const s of real.scenarios) {
    const bad = s.steps.find((st) => st.status !== "PASSED");
    if (isExisting(s)) {
      if (bad && usesReplaced(s)) {
        const how = bad.status === "FAILED" ? `failed: ${bad.message ?? ""}` : `ended ${bad.status.toLowerCase()}`;
        failures.push({
          kind: "existing_scenario_failed",
          scenario: s.scenario,
          file: s.uri,
          step: bad.step,
          detail: existingScenarioDetail(s.scenario, s.uri, bad.step, how),
        });
      }
      continue;
    }
    if (s.keepsWorking) {
      if (bad) {
        const how = bad.status === "FAILED" ? `failed: ${bad.message ?? ""}` : `ended ${bad.status.toLowerCase()}`;
        failures.push({ kind: "keeps_working_failed", scenario: s.scenario, step: bad.step, detail: keepsWorkingDetail(s.scenario, bad.step, how) });
      }
    } else if (!bad) {
      failures.push({ kind: "passed", scenario: s.scenario, detail: `Scenario "${s.scenario}" passed. It must fail first.` });
    } else if (NOT_RUN.has(bad.status)) {
      const kind = bad.status.toLowerCase() as "undefined" | "pending" | "ambiguous";
      failures.push({ kind, scenario: s.scenario, step: bad.step, detail: `Step "${bad.step}" is ${kind}.` });
    } else if (bad.status !== "FAILED") {
      failures.push({ kind: "given_when_error", scenario: s.scenario, step: bad.step, detail: `Step "${bad.step}" ended ${bad.status.toLowerCase()}.` });
    } else if (bad.type !== "Outcome") {
      failures.push({ kind: "given_when_error", scenario: s.scenario, step: bad.step, detail: `Step "${bad.step}" failed before any Then step: ${bad.message ?? ""}` });
    } else if (!isAssertionFailure(bad)) {
      failures.push({
        kind: "then_not_assertion",
        scenario: s.scenario,
        step: bad.step,
        detail: `Then step "${bad.step}" failed with an error that is not an assertion failure: ${bad.message ?? ""}`,
      });
    }
  }
  return failures.length > 0 ? fail(failures) : { ok: true };
}
