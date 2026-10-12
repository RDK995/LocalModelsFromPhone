// T19 repro: the task-worker turn parser and the check-output trimmer at 6b36c3f (== HEAD for server/). Read-only; no model calls.
// Run: cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun ../.harness/research/M51-run3/repro/T19/worker.ts
// Exits 0 when every claim below holds.
import { readFileSync } from "fs";
import { join } from "path";
import { WORKER_ACTION_SCHEMA, parseWorkerAction } from "../../../../../server/src/jobs/workerTurn";
import { trimFailureOutput } from "../../../../../server/src/jobs/trimOutput";

const repo = join(import.meta.dir, "../../../../..");
const fail = (m: string): never => {
  console.error("CLAIM FAILED: " + m);
  process.exit(1);
};
const err = (s: string) => {
  const r = parseWorkerAction(s);
  return "error" in r ? r.error.slice(0, 60) : "OK " + JSON.stringify(r.action);
};

// 1. Replies cut off by num_predict (empty content, or JSON cut mid-way) and fenced JSON are all "not JSON".
for (const s of ["", '{"action":"read","path":"src/kit/far', '```json\n{"action":"finish","summary":"done"}\n```']) {
  const e = err(s);
  console.log(JSON.stringify(s.slice(0, 30)), "->", e);
  if (!e.startsWith("Your reply was not JSON")) fail("expected not-JSON for " + JSON.stringify(s));
}

// 2. Near-valid reads are rejected whole: no line range, or line numbers as strings.
for (const s of ['{"action":"read","path":"src/kit/farewell.py"}', '{"action":"read","path":"src/kit/farewell.py","start_line":"1","end_line":"40"}']) {
  const e = err(s);
  console.log(s, "->", e);
  if (!e.startsWith('Your "read" action was missing a field')) fail("expected missing-field for " + s);
}

// 3. The grammar sent to Ollama (format) cannot prevent that: it requires only "action" and has no per-action branches.
const sc = WORKER_ACTION_SCHEMA as { required: string[]; anyOf?: unknown; oneOf?: unknown };
console.log("WORKER_ACTION_SCHEMA.required =", JSON.stringify(sc.required), "anyOf/oneOf present:", sc.anyOf !== undefined || sc.oneOf !== undefined);
if (JSON.stringify(sc.required) !== '["action"]' || sc.anyOf || sc.oneOf) fail("schema shape");

// 4. trimFailureOutput keeps the assertion headline but drops the diff lines that carry the actual and expected values.
//    The rerun 01 stuck.output (record) shows the headline and the "+ actual - expected" line with no value lines.
const rec = JSON.parse(readFileSync(join(repo, ".harness/evidence/M51/rerun/records/01-ts-farewell.json"), "utf8"));
console.log("rerun 01 $.stuck.output =\n" + rec.stuck.output);
if (/Goodbye|'/.test(rec.stuck.output)) fail("record output unexpectedly carries values");
const raw = [
  "Failures:",
  '1) Scenario: returns formatted farewell for a given name # features/job-x.feature:3',
  "   ✔ Given I greet them # features/steps/greet.steps.ts:12",
  '   ✔ When I call farewell with "Ken" # features/steps/farewell.steps.ts:8',
  '   ✖ Then I should get back "Goodbye, Ken!" # features/steps/farewell.steps.ts:20',
  "       AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:",
  "       + actual - expected",
  "",
  "       + 'Goodbye, Ken'",
  "       - 'Goodbye, Ken!'",
  "",
  "1 scenario (1 failed)",
  "3 steps (2 passed, 1 failed)",
].join("\n");
const trimmed = trimFailureOutput(raw, ["src/farewell.ts", "src/farewell.test.ts"]);
console.log("---- trimmed (sample node:assert output, values are illustrative) ----\n" + trimmed + "\n----");
if (trimmed.includes("'Goodbye, Ken'") || trimmed.includes("'Goodbye, Ken!'")) fail("value lines kept");
if (!trimmed.includes("Expected values to be strictly equal")) fail("headline dropped");
console.log("OK");
