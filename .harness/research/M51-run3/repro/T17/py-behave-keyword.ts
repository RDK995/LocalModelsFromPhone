/**
 * M51-T17 repro 1 (Python jobs 04/05/06, attempt-2 dry runs).
 * Claim: the recorded "undefined or pending" steps are exactly the steps where the approved feature uses a
 * library phrase under a keyword other than the one the library defines it with (behave matches by step type);
 * the server marks those steps "[already defined - do not define again]" and strips/rejects a definition of the
 * same text under the right keyword, so the model cannot repair it. A keyword-correct definition clears the dry run.
 */
import { mkdirSync, writeFileSync } from "fs";
import { join } from "path";
import { runRedGatePython } from "../../../../../server/src/jobs/redGatePython";
import {
  formatFailures,
  readStepLibraryFiles,
  stepDefinitionsRequest,
  stepFilesOnDisk,
  validateStepFiles,
} from "../../../../../server/src/jobs/stepDefinitions";
import type { Job } from "../../../../../server/src/jobs/jobStore";
import { check, cleanup, copyFixture, eventDetail, finish, loadRecord } from "./common";

// For each job: the keyword-correct definitions behave would need for the library-phrase steps used under another keyword.
const FIXES: Record<string, string> = {
  "04-py-farewell": `from typing import Any

from behave import given  # pyright: ignore[reportUnknownVariableType]


@given('the greeting is "{expected}"')
def step_given_greeting(context: Any, expected: str) -> None:
    context.greeting = expected
`,
  "05-py-greet-shout": `from typing import Any

from behave import given, then, when  # pyright: ignore[reportUnknownVariableType]


@given('the greeting is "{expected}"')
def step_given_greeting(context: Any, expected: str) -> None:
    context.greeting = expected


@when('the name "{name}"')
def step_when_name(context: Any, name: str) -> None:
    context.name = name


@then("I greet them")
def step_then_greet(context: Any) -> None:
    assert context.name != ""


@then('the name "{name}"')
def step_then_name(context: Any, name: str) -> None:
    assert context.name == name
`,
  "06-py-greet-default": `from typing import Any

from behave import given  # pyright: ignore[reportUnknownVariableType]


@given("I greet them")
def step_given_greet(context: Any) -> None:
    context.name = ""
`,
};

for (const name of Object.keys(FIXES)) {
  const job = loadRecord(name);
  const featurePath = `features/job-${job.id}.feature`;
  const stepPath = `features/steps/job_${job.id.replace(/-/g, "_")}_steps.py`;
  const dir = copyFixture("m51-py");
  try {
    writeFileSync(join(dir, featurePath), job.approved_scenarios.feature);
    const preJob = new Set(stepFilesOnDisk(dir));
    const library = readStepLibraryFiles(dir, "python", preJob);
    console.log(`\n== ${name}: library ${JSON.stringify([...library.keys()])}`);

    // (a) The prompt the server built for this job marks the wrong-keyword steps "already defined".
    const req = stepDefinitionsRequest(job as unknown as Job, "python", dir, featurePath, null, { model: "none", numCtx: 1 }, preJob);
    const user = String(req.messages[1].content);
    const marked = user.split("\n").filter((l) => l.startsWith("- [already defined") || l.startsWith("- [new]"));
    console.log(marked.join("\n"));
    check(!marked.some((l) => l.startsWith("- [new]")), `${name}: the prompt marks no step [new] (every step is a library phrase)`);
    check(!user.includes("pending_step"), `${name}: the prompt never mentions behave.api.pending_step`);

    // (b) Library-only dry run reproduces the recorded attempt-2 red_gate event exactly.
    const recorded = eventDetail(job, "red_gate", 2);
    const gate = await runRedGatePython({ folder: dir, language: "python", featureFiles: [featurePath], stepFiles: [] });
    const got = gate.ok ? "attempt 2: passed" : `attempt 2: failed\n${formatFailures(gate.failures, "", 2000)}`;
    check(got === recorded, `${name}: library-only dry run == recorded red_gate attempt 2`, { got, recorded });
    if (!gate.ok) {
      // What the model is shown next time (jobs.ts:1000): failures plus runner output, which carries behave's own snippet.
      const previous = formatFailures(gate.failures, gate.output, 4000);
      check(previous.includes("from behave.api.pending_step import StepNotImplementedError") && previous.includes("def step_impl(context):"), `${name}: the attempt-3 feedback carries behave's snippet importing behave.api.pending_step with an unannotated context`);
      const types = [...new Set(gate.failures.map((f) => f.step))];
      console.log(`   undefined step texts: ${JSON.stringify(types)}`);
    }

    // (c) The server refuses a keyword-correct definition because its text is already in the library.
    const v = validateStepFiles({ files: [{ path: stepPath, content: FIXES[name] }] }, "python", preJob, library);
    check("error" in v && /is already defined in features\/steps\/greet_steps\.py/.test(v.error), `${name}: validateStepFiles rejects the keyword-correct definition as a redefinition`, v);
    if ("error" in v) console.log(`   server says: ${v.error}`);

    // (d) Written anyway (bypassing the server's check), the dry run has no undefined step.
    mkdirSync(join(dir, "features/steps"), { recursive: true });
    writeFileSync(join(dir, stepPath), FIXES[name]);
    const fixed = await runRedGatePython({ folder: dir, language: "python", featureFiles: [featurePath], stepFiles: [stepPath] });
    const kinds = fixed.ok ? [] : fixed.failures.map((f) => f.kind);
    check(!kinds.includes("dry_run") && !kinds.includes("compile_error"), `${name}: with keyword-correct definitions the dry run passes (later stages: ${fixed.ok ? "ok" : [...new Set(kinds)].join(",")})`, fixed);
  } finally {
    cleanup(dir);
  }
}

// (e) Job 06 attempt 3: the server removed "I greet them" twice from one reply (events[8], events[9]). A reply
// defining it under both @given and @when (the repair attempt-2's feedback calls for) is stripped the same way.
{
  const dir = copyFixture("m51-py");
  try {
    const preJob = new Set(stepFilesOnDisk(dir));
    const library = readStepLibraryFiles(dir, "python", preJob);
    const reply = `from typing import Any

from behave import given, then, when  # pyright: ignore[reportUnknownVariableType]


@given("I greet them")
def step_given(context: Any) -> None:
    context.name = None


@when("I greet them")
def step_when(context: Any) -> None:
    context.result = None


@then('the default is "{expected}"')
def step_then(context: Any, expected: str) -> None:
    assert context.result == expected
`;
    const v = validateStepFiles({ files: [{ path: "features/steps/job_x_steps.py", content: reply }] }, "python", preJob, library);
    const removed = "files" in v ? (v.removed ?? []).map((r) => r.pattern) : [];
    check(JSON.stringify(removed) === JSON.stringify(["I greet them", "I greet them"]), "06 shape: a @given + @when 'I greet them' reply loses both (two removal events, as recorded)", v);
  } finally {
    cleanup(dir);
  }
}

finish();
