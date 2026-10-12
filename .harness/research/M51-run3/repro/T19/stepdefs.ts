// T19 repro: the step-definition stage at 6b36c3f (== HEAD for server/). Read-only; no model calls.
// Run: cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun ../.harness/research/M51-run3/repro/T19/stepdefs.ts
// Exits 0 when every claim below holds.
import { readFileSync } from "fs";
import { join } from "path";
import { readStepLibraryFiles, stepDefinitionsRequest, stepIsDefined, validateStepFiles } from "../../../../../server/src/jobs/stepDefinitions";

const here = import.meta.dir;
const repo = join(here, "../../../../..");
const fail = (m: string): never => {
  console.error("CLAIM FAILED: " + m);
  process.exit(1);
};
const record = (p: string) => JSON.parse(readFileSync(join(repo, ".harness/evidence/M51", p), "utf8"));
const fx = (lang: "typescript" | "python") => join(here, "fixtures", lang === "typescript" ? "m51-ts" : "m51-py");
const preJob = (lang: "typescript" | "python") => new Set([lang === "typescript" ? "features/steps/greet.steps.ts" : "features/steps/greet_steps.py"]);

// 1. Every approved feature in all three runs: how many steps the prompt marks [new].
const jobs: Array<[string, "typescript" | "python"]> = [];
for (const run of ["records", "rerun/records", "run3/records"]) {
  for (const j of ["01-ts-farewell", "02-ts-greet-title", "03-ts-greet-hi-impossible", "04-py-farewell", "05-py-greet-shout", "06-py-greet-default"]) {
    jobs.push([`${run}/${j}.json`, j.includes("-ts-") ? "typescript" : "python"]);
  }
}
let maxChars = 0;
const zeroNew: string[] = [];
for (const [f, lang] of jobs) {
  const job = record(f);
  if (!job.approved_scenarios) continue;
  const req = stepDefinitionsRequest(job, lang, fx(lang), "features/job-x.feature", null, { model: "m", numCtx: 32768 }, preJob(lang));
  const user = req.messages[1].content;
  const newCount = (user.match(/^- \[new\]/gm) ?? []).length;
  const defCount = (user.match(/^- \[already defined - do not define again\]/gm) ?? []).length;
  // worst-case retry: the previous-failure text is capped at 4000 chars (jobs.ts:1000)
  const chars = req.messages.reduce((n, m) => n + m.content.length, 0) + 4000 + 80;
  maxChars = Math.max(maxChars, chars);
  console.log(`${f}: [new]=${newCount} [already defined]=${defCount} request chars (incl. 4000-char retry note)=${chars}`);
  if (newCount === 0) zeroNew.push(f);
}
console.log(`largest step-definition request: ${maxChars} chars ~ ${Math.ceil(maxChars / 3)} tokens at 3 chars/token (num_ctx 32768)`);
if (maxChars / 3 > 32768 / 4) fail("a step-definition request is larger than a quarter of num_ctx");
for (const f of ["run3/records/02-ts-greet-title.json", "run3/records/04-py-farewell.json", "run3/records/05-py-greet-shout.json", "run3/records/06-py-greet-default.json"]) {
  if (!zeroNew.includes(f)) fail(`${f} should have zero [new] steps`);
}
console.log("zero-[new] approved features:", JSON.stringify(zeroNew));

// 2. The prompt marks `Given the greeting is "Greeting"` as already defined although the python library defines it only under @then.
const pyPatterns = [...readStepLibraryFiles(fx("python"), "python", preJob("python")).keys()];
if (!stepIsDefined('the greeting is "Greeting"', pyPatterns)) fail("stepIsDefined should ignore the keyword");
const r04 = record("run3/records/04-py-farewell.json");
const r04req = stepDefinitionsRequest(r04, "python", fx("python"), "features/job-x.feature", null, { model: "m", numCtx: 32768 }, preJob("python"));
const marked = r04req.messages[1].content.split("\n").filter((l: string) => l.startsWith("- ["));
console.log("run3 04 marked steps:\n  " + marked.join("\n  "));
if (!marked.includes('- [already defined - do not define again] Given the greeting is "Greeting"')) fail("run3 04 Given marked as defined");

// 3. The schema forces at least one file, and a reply whose files only (re)define library steps is rejected whole.
const lib = readStepLibraryFiles(fx("python"), "python", preJob("python"));
const empty = validateStepFiles({ files: [] }, "python", preJob("python"), lib);
console.log("files:[] ->", JSON.stringify(empty));
if (!("error" in empty)) fail("empty reply accepted");
// What a model must write to make `Given the greeting is "Greeting"` defined in behave: a @given with the library's pattern.
const givenFix = `from typing import Any\n\nfrom behave import given  # pyright: ignore[reportUnknownVariableType]\n\n\n@given('the greeting is "{expected}"')\ndef step_given_greeting(context: Any, expected: str) -> None:\n    context.greeting = expected\n`;
const r = validateStepFiles({ files: [{ path: "features/steps/job_x_steps.py", content: givenFix }] }, "python", preJob("python"), lib);
console.log("@given('the greeting is \"{expected}\"') ->", JSON.stringify(r));
if (!("error" in r)) fail("a @given for a pattern the library has only as @then should be rejected (M51d keys by pattern, not type)");
// With one extra new step the same definition is silently removed instead (run3 05 attempt 2, run3 06 attempt 3).
const r2 = validateStepFiles(
  { files: [{ path: "features/steps/job_x_steps.py", content: givenFix + `\n\n@given("a new thing")\ndef step_new(context: Any) -> None:\n    context.x = 1\n` }] },
  "python",
  preJob("python"),
  lib
);
console.log("with an extra new step ->", JSON.stringify(r2));
if (!("files" in r2) || !r2.removed || r2.removed[0].pattern !== 'the greeting is "{expected}"') fail("expected silent removal");

// 4. A retry carries the rejection reason but never the previous reply.
const withPrev = stepDefinitionsRequest(r04, "python", fx("python"), "features/job-x.feature", "PREVIOUS-REASON", { model: "m", numCtx: 32768 }, preJob("python"));
if (withPrev.messages.length !== 2 || !withPrev.messages[1].content.includes("PREVIOUS-REASON")) fail("retry shape");
if (withPrev.messages.some((m: { role: string }) => m.role === "assistant")) fail("retry carries previous reply");
console.log("retry: 2 messages (system,user); reason appended to user text; no assistant/previous reply");
console.log("OK");
