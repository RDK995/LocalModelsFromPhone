/**
 * M51-T17 repro 3 (job 03, TypeScript).
 * Claims:
 *  - cucumber-js finds new step files under features/steps/ (cucumber.json import glob), so the attempt-3
 *    "undefined" is not a discovery problem: a definition using {string} for the quoted value clears the dry run;
 *    a definition that is absent, or that wraps the placeholder in quotes ("{string}"), reproduces the recorded
 *    two undefined steps exactly (which of the two the model wrote is not recorded).
 *  - the recorded TS2552 and TS2322 errors come from the shapes the model wrote (lowercase given/when; assigning the
 *    `unknown` catch variable to a narrower declared type); the server's own TypeScript example typechecks.
 * The step files here are RECONSTRUCTIONS (the replies are not stored), not the model's text.
 */
import { writeFileSync } from "fs";
import { join } from "path";
import { runRedGateTypescript } from "../../../../../server/src/jobs/redGateTypescript";
import { formatFailures, stepDefinitionsRequest, stepFilesOnDisk } from "../../../../../server/src/jobs/stepDefinitions";
import type { Job } from "../../../../../server/src/jobs/jobStore";
import { check, cleanup, copyFixture, eventDetail, finish, loadRecord } from "./common";

const job = loadRecord("03-ts-greet-hi-impossible");
const featurePath = `features/job-${job.id}.feature`;

const steps = (change: string, call: string) => `import assert from "node:assert/strict";
import { Given, Then, When } from "@cucumber/cucumber";

let result: unknown;

Given("I have a greet function", () => {
  result = undefined;
});

When(${JSON.stringify(change)}, (_value: string) => {
  result = undefined;
});

When(${JSON.stringify(call)}, (_value: string) => {
  result = undefined;
});

When("I run the existing tests", () => {
  result = undefined;
});

Then("the result is checked", () => {
  assert.equal(result, "x");
});
`;

async function gateWith(files: Record<string, string>) {
  const dir = copyFixture("m51-ts");
  try {
    writeFileSync(join(dir, featurePath), job.approved_scenarios.feature);
    for (const [p, c] of Object.entries(files)) writeFileSync(join(dir, p), c);
    return await runRedGateTypescript({ folder: dir, language: "typescript", featureFiles: [featurePath], stepFiles: Object.keys(files) });
  } finally {
    cleanup(dir);
  }
}

// Prompt: both steps the dry run later called undefined were marked [new] - the model was asked to define them.
{
  const dir = copyFixture("m51-ts");
  try {
    writeFileSync(join(dir, featurePath), job.approved_scenarios.feature);
    const preJob = new Set(stepFilesOnDisk(dir));
    const user = String(stepDefinitionsRequest(job as unknown as Job, "typescript", dir, featurePath, null, { model: "none", numCtx: 1 }, preJob).messages[1].content);
    const marked = user.split("\n").filter((l) => /^- \[(new|already)/.test(l));
    console.log(marked.join("\n"));
    check(marked.includes('- [new] When I change the greeting to "Hi"') && marked.includes('- [new] When I call the greet function with "World"'), "03 prompt marks both later-undefined steps [new]");
    check(/let result: unknown;/.test(user) && /catch \(error\) \{\n {4}result = error;/.test(user), "03 prompt's TypeScript example keeps the result as `unknown` and assigns the catch variable to it");
  } finally {
    cleanup(dir);
  }
}

const recorded3 = eventDetail(job, "red_gate", 3);

// {string} form: no undefined steps (discovery and dry-run command work).
const good = await gateWith({ "features/steps/new-repro.steps.ts": steps("I change the greeting to {string}", "I call the greet function with {string}") });
const goodKinds = good.ok ? [] : good.failures.map((f) => f.kind);
check(!goodKinds.includes("dry_run") && !goodKinds.includes("compile_error"), `{string} definitions in a NEW file are found: no dry_run failure (later stages: ${good.ok ? "ok" : [...new Set(goodKinds)].join(",")})`, good);

// Quoted-placeholder form: the recorded attempt-3 event exactly.
const quoted = await gateWith({ "features/steps/new-repro.steps.ts": steps('I change the greeting to "{string}"', 'I call the greet function with "{string}"') });
const quotedText = quoted.ok ? "attempt 3: passed" : `attempt 3: failed\n${formatFailures(quoted.failures, "", 2000)}`;
check(quotedText === recorded3, 'patterns with "{string}" in quotes reproduce the recorded attempt-3 red_gate event exactly', { quotedText, recorded3 });

// Compile errors of attempts 1 and 2, reconstructed shapes.
const tsErrors = await gateWith({
  "features/steps/new-greet.steps.ts": `import { Given, When } from "@cucumber/cucumber";

let greeting: string = "";

Given("I have a greet function", () => {});
given("unused lowercase", () => {});
When("I change the greeting to {string}", (_v: string) => {});
when("unused lowercase", () => {});

When("I call the greet function with {string}", async (_v: string) => {
  try {
    greeting = "x";
  } catch (error) {
    greeting = error;
  }
});
`,
  "features/steps/new-change-greeting.steps.ts": `import { When } from "@cucumber/cucumber";

let result: string | Error | undefined;

When("I run the existing tests", async () => {
  try {
    result = undefined;
  } catch (error) {
    result = error;
  }
  void result;
});
`,
});
const tsDetail = tsErrors.ok ? "" : tsErrors.failures.map((f) => f.detail).join("\n");
console.log(tsDetail);
check(/error TS2552: Cannot find name 'given'\. Did you mean 'Given'\?/.test(tsDetail) && /error TS2552: Cannot find name 'when'\. Did you mean 'When'\?/.test(tsDetail), "lowercase given/when reproduce the recorded TS2552 errors");
check(/error TS2322: Type 'unknown' is not assignable to type 'string'\./.test(tsDetail), "assigning the catch variable to a `string` reproduces the recorded TS2322 (attempt 1)");
check(/error TS2322: Type 'unknown' is not assignable to type 'string \| Error \| undefined'\./.test(tsDetail), "assigning the catch variable to `string | Error | undefined` reproduces the recorded TS2322 (attempt 2)");
check(/The typecheck failed \(exit 2\)/.test(tsDetail), "the gate reports exit 2 as recorded");

finish();
