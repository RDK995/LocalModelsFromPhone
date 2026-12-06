/**
 * M51-T16 repro (read-only). Feeds the third-run jobs' approved scenarios and reconstructed step-definition
 * replies through the server's own functions and checks the results against the recorded rejection texts.
 *
 * The model's step-definition replies are NOT saved in the job records (model_calls keep only outcome/detail),
 * so each reply below is RECONSTRUCTED: the smallest reply that the recorded error text proves the model sent
 * (every pattern named in the error, copied from the library file, in the order the error names them).
 *
 * Run: cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun ../.harness/research/M51-run3/repro/T16/replay.ts
 * Exits 0 when every claim holds; exits 1 naming the first claim that does not.
 */
import { readFileSync } from "fs";
import { join } from "path";
import {
  readStepLibraryFiles,
  removeLibraryRedefinitions,
  stepDefinitionsRequest,
  stepFilesOnDisk,
  validateStepFiles,
} from "../../../../../server/src/jobs/stepDefinitions";
import { validateProposal } from "../../../../../server/src/jobs/scenarios";

const ROOT = "/Users/ryankenny/Projects/CodingHarnessv2";
const HERE = join(ROOT, ".harness/research/M51-run3/repro/T16");
const RECORDS = join(ROOT, ".harness/evidence/M51/run3/records");

let failures = 0;
function check(name: string, ok: boolean, extra = ""): void {
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${extra ? `\n       ${extra}` : ""}`);
  if (!ok) failures++;
}

type Lang = "typescript" | "python";
const fixture = (lang: Lang) => join(HERE, "fixtures", lang === "typescript" ? "m51-ts" : "m51-py");
const libFile = (lang: Lang) => (lang === "typescript" ? "features/steps/greet.steps.ts" : "features/steps/greet_steps.py");

// The library definitions, verbatim from the fixture files at the jobs' base commits (41adcdb / c187837).
const DEFS: Record<Lang, Record<string, string>> = {
  typescript: {
    "the name {string}": `Given("the name {string}", (value: string) => {\n  name = value;\n});\n`,
    "I greet them": `When("I greet them", () => {\n  greeting = greet(name);\n});\n`,
    "the greeting is {string}": `Then("the greeting is {string}", (expected: string) => {\n  assert.equal(greeting, expected);\n});\n`,
  },
  python: {
    'the name "{name}"': `@given('the name "{name}"')\ndef step_name(context: Any, name: str) -> None:\n    context.name = name\n`,
    "I greet them": `@when("I greet them")\ndef step_greet(context: Any) -> None:\n    context.greeting = greet(context.name)\n`,
    'the greeting is "{expected}"': `@then('the greeting is "{expected}"')\ndef step_check(context: Any, expected: str) -> None:\n    assert context.greeting == expected\n`,
  },
};
const HEAD: Record<Lang, string> = {
  typescript: `import assert from "node:assert/strict";\nimport { Given, Then, When } from "@cucumber/cucumber";\nimport { greet } from "../../src/greet.ts";\n\nlet name = "";\nlet greeting = "";\n\n`,
  python: `from typing import Any\n\nfrom behave import given, then, when  # pyright: ignore[reportUnknownVariableType]\n\nfrom kit.greet import greet\n\n\n`,
};
const fileOf = (lang: Lang, patterns: string[], extra = "") => HEAD[lang] + patterns.map((p) => DEFS[lang][p]).join("\n") + extra;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const record = (name: string): any => JSON.parse(readFileSync(join(RECORDS, name), "utf8"));

// The four jobs with an "already defined" rejection, with the attempt(s) and patterns named in the recorded error.
const CASES: Array<{ rec: string; lang: Lang; callIndex: number; attempt: number; patterns: string[] }> = [
  { rec: "02-ts-greet-title.json", lang: "typescript", callIndex: 4, attempt: 3, patterns: ["I greet them", "the greeting is {string}", "the name {string}"] },
  { rec: "04-py-farewell.json", lang: "python", callIndex: 4, attempt: 1, patterns: ["I greet them", 'the greeting is "{expected}"'] },
  { rec: "04-py-farewell.json", lang: "python", callIndex: 6, attempt: 3, patterns: ["I greet them", 'the greeting is "{expected}"'] },
  { rec: "05-py-greet-shout.json", lang: "python", callIndex: 2, attempt: 1, patterns: ['the greeting is "{expected}"'] },
  { rec: "06-py-greet-default.json", lang: "python", callIndex: 4, attempt: 1, patterns: ["I greet them", 'the greeting is "{expected}"'] },
];

console.log("== A. Every approved step of jobs 02/04/05/06 is a library step: the prompt marks none of them [new]");
for (const rec of ["02-ts-greet-title.json", "04-py-farewell.json", "05-py-greet-shout.json", "06-py-greet-default.json"]) {
  const job = record(rec);
  const lang: Lang = job.project === "m51-ts" ? "typescript" : "python";
  const preJob = new Set(stepFilesOnDisk(fixture(lang)));
  const req = stepDefinitionsRequest(job, lang, fixture(lang), `features/job-${job.id}.feature`, null, { model: "x", numCtx: 1 }, preJob);
  const user = String(req.messages[1].content);
  const listed = user.split("\n").filter((l) => l.startsWith("- [already defined") || l.startsWith("- [new]"));
  const newCount = listed.filter((l) => l.startsWith("- [new]")).length;
  const newSteps = job.approved_scenarios.proposal.scenarios
    .flatMap((s: { given: object[]; when: object[]; then: object[] }) => [...s.given, ...s.when, ...s.then])
    .filter((s: object) => "new_step" in s).length;
  check(`${rec}: ${listed.length} distinct step lines, ${newCount} marked [new], ${newSteps} new_step in the approved proposal`, newCount === 0 && newSteps === 0 && listed.length > 0);
  check(`${rec}: schema still demands at least one file (minItems ${(req.format as any).properties.files.minItems})`, (req.format as any).properties.files.minItems === 1);
}

console.log("\n== B. Replaying the reconstructed rejected replies gives the recorded error, verbatim");
for (const c of CASES) {
  const job = record(c.rec);
  const recorded: string = job.model_calls[c.callIndex].detail;
  const preJob = new Set(stepFilesOnDisk(fixture(c.lang)));
  const library = readStepLibraryFiles(fixture(c.lang), c.lang, preJob);
  const ext = c.lang === "typescript" ? ".ts" : ".py";
  const reply = { files: [{ path: `features/steps/job_${c.attempt}${ext}`, content: fileOf(c.lang, c.patterns) }] };
  const out = validateStepFiles(reply, c.lang, preJob, library);
  check(
    `${c.rec} attempt ${c.attempt} (model_calls[${c.callIndex}].detail): M51d strip ran, removed everything, reply rejected`,
    "error" in out && out.error === recorded,
    "error" in out ? `got: ${out.error.slice(0, 110)}...` : "got files"
  );
}

console.log("\n== C. Same reply plus one NEW step: M51d keeps the new step and strips the rest (as in 05 attempt 2, 06 attempt 3)");
{
  const lang: Lang = "python";
  const preJob = new Set(stepFilesOnDisk(fixture(lang)));
  const library = readStepLibraryFiles(fixture(lang), lang, preJob);
  const extra = `\n@then('the shout is "{expected}"')\ndef step_shout(context: Any, expected: str) -> None:\n    assert context.greeting == expected\n`;
  const out = validateStepFiles({ files: [{ path: "features/steps/job_x.py", content: fileOf(lang, ["I greet them", 'the greeting is "{expected}"'], extra) }] }, lang, preJob, library);
  check(
    "python reply with 2 library redefinitions + 1 new step is accepted; 2 removed; new step kept",
    "files" in out && (out.removed ?? []).length === 2 && out.files[0].content.includes("the shout is") && !out.files[0].content.includes("I greet them")
  );
  const ts = removeLibraryRedefinitions(fileOf("typescript", ["I greet them"], `\nThen("the title is {string}", (t: string) => {\n  assert.equal(greeting, t);\n});\n`), "typescript", readStepLibraryFiles(fixture("typescript"), "typescript", new Set(stepFilesOnDisk(fixture("typescript")))));
  check("typescript: removeLibraryRedefinitions strips the redefinition, keeps the new Then", ts.removed.length === 1 && ts.content.includes("the title is"));
}

console.log("\n== D. 'The file ... already exists' (02 attempt 2, 05 attempt 3): the file is the fixture's own library file");
for (const c of [
  { rec: "02-ts-greet-title.json", lang: "typescript" as Lang, callIndex: 3 },
  { rec: "05-py-greet-shout.json", lang: "python" as Lang, callIndex: 4 },
]) {
  const job = record(c.rec);
  const recorded: string = job.model_calls[c.callIndex].detail;
  const preJob = new Set(stepFilesOnDisk(fixture(c.lang)));
  check(`${c.rec}: preJob (fixture at base commit ${job.worktree.base_commit.slice(0, 7)}) is exactly {${[...preJob].join(", ")}}`, preJob.size === 1 && preJob.has(libFile(c.lang)));
  const library = readStepLibraryFiles(fixture(c.lang), c.lang, preJob);
  // whatever the content, the path check (stepDefinitions.ts:83) rejects before the M51d strip (stepDefinitions.ts:88-99) runs
  const out = validateStepFiles({ files: [{ path: libFile(c.lang), content: fileOf(c.lang, Object.keys(DEFS[c.lang])) }] }, c.lang, preJob, library);
  check(`${c.rec} model_calls[${c.callIndex}].detail reproduced verbatim`, "error" in out && out.error === recorded);
  const newFileWithSameName = validateStepFiles({ files: [{ path: libFile(c.lang).replace("greet", "greet2"), content: fileOf(c.lang, []) }] }, c.lang, preJob, library);
  check(`${c.rec}: a file with any other name passes the path check (a file with no step at all is accepted too)`, "files" in newFileWithSameName);
}

console.log("\n== E. A proposal made only of library phrases passes validateProposal (no new step is required)");
{
  const job = record("04-py-farewell.json");
  const lib = ['the name "{name}"', "I greet them", 'the greeting is "{expected}"'];
  check("04's approved proposal re-validates against the python library", validateProposal(job.approved_scenarios.proposal, lib) !== null);
}

console.log(failures === 0 ? "\nALL CLAIMS HOLD" : `\n${failures} CLAIM(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
