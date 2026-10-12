/**
 * M51-T17 repro 2 (job 06 attempt 3 typecheck).
 * Claim: the fixture's pyright config (pyproject [tool.pyright] typeCheckingMode = "strict") reports
 * reportMissingTypeStubs as an error for `from behave.api.pending_step import ...` (behave ships no py.typed),
 * and the five recorded errors are reproduced by a step file of the recorded shape: line 4 that import,
 * line 8 an unannotated helper `def _get_greet(context):` left unused. In standard mode the stub error disappears.
 * The file below is a RECONSTRUCTION of the recorded positions, not the model's reply (which is not stored).
 */
import { readFileSync, writeFileSync } from "fs";
import { join } from "path";
import { runRedGatePython } from "../../../../../server/src/jobs/redGatePython";
import { check, cleanup, copyFixture, finish, loadRecord } from "./common";

const job = loadRecord("06-py-greet-default");
const STEP = `features/steps/job_${job.id.replace(/-/g, "_")}_steps.py`;
const RECONSTRUCTED = `"""Reconstruction of the recorded error positions (not the model's reply)."""

# line 4 below: the import behave's own dry-run snippet suggests
from behave.api.pending_step import StepNotImplementedError


# line 8 below: an unannotated helper that nothing calls
def _get_greet(context):
    pass
`;

/** "line:col - error: message (rule)" lines of a pyright report, path stripped. */
const errorLines = (text: string): string[] =>
  [...text.matchAll(/:(\d+:\d+ - error: .*)$/gm)].map((m) => m[1].trim()).sort();

const recorded = errorLines(job.stuck.output.split("\n\nRunner output:")[0]);
console.log("recorded errors (stuck.output, job 06):\n  " + recorded.join("\n  "));

const dir = copyFixture("m51-py");
try {
  const pyproject = readFileSync(join(dir, "pyproject.toml"), "utf8");
  check(/\[tool\.pyright\][\s\S]*typeCheckingMode = "strict"/.test(pyproject), 'fixture pyproject.toml sets [tool.pyright] typeCheckingMode = "strict"');

  // Control: the untouched fixture (whose greet_steps.py does `from behave import given, then, when`) passes the typecheck.
  const control = await runRedGatePython({ folder: dir, language: "python", featureFiles: ["features/greet.feature"], stepFiles: [] });
  check(control.ok || !control.failures.some((f) => f.kind === "compile_error"), "control: fixture as shipped passes strict pyright (top-level behave import is fine)", control);

  writeFileSync(join(dir, STEP), RECONSTRUCTED);
  const gate = await runRedGatePython({ folder: dir, language: "python", featureFiles: ["features/greet.feature"], stepFiles: [STEP] });
  const detail = gate.ok ? "" : gate.failures.map((f) => f.detail).join("\n");
  const got = errorLines(detail);
  console.log("reproduced errors:\n  " + got.join("\n  "));
  check(!gate.ok && gate.failures[0].kind === "compile_error" && /exit 1/.test(gate.failures[0].detail), "the red gate stops at compile_error, exit 1 (redGatePython.ts:186-190)");
  check(JSON.stringify(got) === JSON.stringify(recorded), "the five recorded pyright errors are reproduced exactly (same line:col, message and rule)", { got, recorded });

  // Same file, fixture switched to standard mode (in the throwaway copy only): no stub error, no unused-symbol errors.
  writeFileSync(join(dir, "pyproject.toml"), pyproject.replace('typeCheckingMode = "strict"', 'typeCheckingMode = "standard"'));
  const std = await runRedGatePython({ folder: dir, language: "python", featureFiles: ["features/greet.feature"], stepFiles: [STEP] });
  const stdText = std.ok ? "" : std.failures.map((f) => f.detail).join("\n");
  check(!/reportMissingTypeStubs/.test(stdText), "in standard mode reportMissingTypeStubs is not reported (strict mode is what makes it an error)", std);

  // A file-level suppression comment on that import line clears the stub error under strict mode.
  writeFileSync(join(dir, "pyproject.toml"), pyproject);
  writeFileSync(
    join(dir, STEP),
    RECONSTRUCTED.replace(
      "from behave.api.pending_step import StepNotImplementedError",
      "from behave.api.pending_step import StepNotImplementedError  # pyright: ignore[reportMissingTypeStubs]"
    )
  );
  const ign = await runRedGatePython({ folder: dir, language: "python", featureFiles: ["features/greet.feature"], stepFiles: [STEP] });
  const ignText = ign.ok ? "" : ign.failures.map((f) => f.detail).join("\n");
  check(!/reportMissingTypeStubs/.test(ignText), "with `# pyright: ignore[reportMissingTypeStubs]` on the import the stub error goes (other strict errors remain)", ign);
} finally {
  cleanup(dir);
}
finish();
