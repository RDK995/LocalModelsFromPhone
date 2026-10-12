/**
 * M51 T18 repro (read-only, no model calls): replay job 01-ts-farewell's saved run-3 proposal reply
 * through the server's own validateProposal / proposalSchema / renderFeature (server/src/jobs/scenarios.ts),
 * with the step library read from a copy of the m51-ts fixture's step files at its base commit 41adcdb.
 *
 * Run: cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun ../.harness/research/M51-run3/repro/T18/replay-proposal.ts
 * Exits 0 only when every claim below holds; prints CLAIM-FAILED and exits 1 otherwise.
 */
import { readFileSync } from "fs";
import { join } from "path";
import { proposalSchema, readStepLibrary, renderFeature, validateProposal, type Proposal } from "../../../../../server/src/jobs/scenarios";

const ROOT = "/Users/ryankenny/Projects/CodingHarnessv2";
const HERE = join(ROOT, ".harness/research/M51-run3/repro/T18");
let failed = 0;
function claim(label: string, ok: boolean, extra = ""): void {
  console.log(`${ok ? "OK  " : "CLAIM-FAILED"} ${label}${extra ? `\n      ${extra}` : ""}`);
  if (!ok) failed++;
}
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));
const record = (p: string) => JSON.parse(readFileSync(join(ROOT, p), "utf8"));

// ---- 1. the library the server offered (fixture step files at 41adcdb; no server-held library existed)
const library = await readStepLibrary(join(HERE, "fixture-m51-ts-41adcdb"), "typescript");
console.log("library:", JSON.stringify(library));
claim("library is the three fixture phrases", JSON.stringify(library) === JSON.stringify(["the name {string}", "I greet them", "the greeting is {string}"]));

// ---- 2. the saved reply (run3 record, $.stuck.output = attempt 3's raw reply; attempts 1-2 were not saved)
const run3 = record(".harness/evidence/M51/run3/records/01-ts-farewell.json");
const raw: string = run3.stuck.output;
claim("saved reply is under the 4000-char cut, so it is complete", raw.length < 4000, `length ${raw.length}`);
const reply = JSON.parse(raw);
claim("saved reply parses as JSON (so detail 'not a valid scenario proposal', not 'not JSON')", typeof reply === "object");
claim("validateProposal(reply) is null - the server rejects it", validateProposal(reply, library) === null);

// ---- 3. it conforms to the schema sent as Ollama `format` (minimal checker for the keywords proposalSchema uses)
function conforms(v: unknown, s: any, path = "$"): string | null {
  if (s.anyOf) return s.anyOf.some((b: any) => conforms(v, b, path) === null) ? null : `${path}: no anyOf branch`;
  if (s.enum && !s.enum.includes(v)) return `${path}: not in enum`;
  if (s.type === "string") return typeof v === "string" ? null : `${path}: not string`;
  if (s.type === "array") {
    if (!Array.isArray(v)) return `${path}: not array`;
    if (s.minItems !== undefined && v.length < s.minItems) return `${path}: too few`;
    if (s.maxItems !== undefined && v.length > s.maxItems) return `${path}: too many`;
    for (let i = 0; i < v.length; i++) { const e = conforms(v[i], s.items, `${path}[${i}]`); if (e) return e; }
    return null;
  }
  if (s.type === "object") {
    if (typeof v !== "object" || v === null || Array.isArray(v)) return `${path}: not object`;
    for (const r of s.required ?? []) if (!(r in (v as any))) return `${path}: missing ${r}`;
    for (const k of Object.keys(v as any)) {
      if (!(k in s.properties)) { if (s.additionalProperties === false) return `${path}: extra ${k}`; continue; }
      const e = conforms((v as any)[k], s.properties[k], `${path}.${k}`); if (e) return e;
    }
    return null;
  }
  return null;
}
const schemaError = conforms(reply, proposalSchema(library));
claim("the rejected reply CONFORMS to proposalSchema(library) - the format constraint allowed it", schemaError === null, schemaError ?? "");

// ---- 4. which rule: every Then step is {phrase:"I greet them", args:[<1 value>]}; the phrase has 0 placeholders
const thens = reply.scenarios.flatMap((s: any) => s.then);
claim("all 3 Then steps use phrase 'I greet them' with exactly one arg",
  thens.length === 3 && thens.every((t: any) => t.phrase === "I greet them" && t.args.length === 1),
  JSON.stringify(thens));
// isolate per step: put each step alone into a known-good one-scenario proposal
const base = { feature: "f", scenarios: [{ name: "n", given: [{ phrase: "the name {string}", args: ["Ken"] }], when: [{ phrase: "I greet them", args: [] }], then: [{ phrase: "the greeting is {string}", args: ["Goodbye, Ken!"] }] }] };
claim("control: the known-good base proposal validates", validateProposal(base, library) !== null);
const badSteps: string[] = [];
reply.scenarios.forEach((s: any, si: number) => {
  for (const group of ["given", "when", "then"] as const) {
    s[group].forEach((step: any, i: number) => {
      const p = clone(base) as any;
      p.scenarios[0][group] = [step];
      if (validateProposal(p, library) === null) badSteps.push(`scenarios[${si}].${group}[${i}]`);
    });
  }
});
console.log("steps that fail alone:", JSON.stringify(badSteps));
claim("only the three Then steps fail; every Given and When step is valid",
  JSON.stringify(badSteps) === JSON.stringify(["scenarios[0].then[0]", "scenarios[1].then[0]", "scenarios[2].then[0]"]));

// ---- 5. it is the args-count rule (scenarios.ts:124), not a 'Then reuses a When phrase' rule
const argsDropped = clone(reply);
for (const s of argsDropped.scenarios) for (const t of s.then) t.args = [];
claim("same reply with Then args emptied VALIDATES -> Then reusing the When phrase is allowed; the arg count was the fault",
  validateProposal(argsDropped, library) !== null);
const intended = clone(reply);
for (const s of intended.scenarios) for (const t of s.then) t.phrase = "the greeting is {string}";
claim("same reply with Then phrase swapped to 'the greeting is {string}' (args kept) VALIDATES", validateProposal(intended, library) !== null);

// ---- 6. why the rule protects: rendering ignores surplus args, so the expected value would vanish from the feature
const rendered = renderFeature(reply as Proposal);
claim("if not rejected, the Then would render as 'Then I greet them' with no expected value (no assertion possible)",
  rendered.includes("    Then I greet them\n") && !rendered.includes("Goodbye, Alice!"), rendered.split("\n").slice(0, 6).join(" / "));

// ---- 7. the first run's accepted 01 proposal already had a Then reusing the When phrase (args [])
const run1 = record(".harness/evidence/M51/records/01-ts-farewell.json");
const run1Proposal = run1.proposals[0].proposal;
claim("run-1 proposal 1 has Then 'I greet them' with args [] and validates against the same library",
  run1Proposal.scenarios[0].then[0].phrase === "I greet them" && validateProposal(run1Proposal, library) !== null);
const rerun = record(".harness/evidence/M51/rerun/records/01-ts-farewell.json");
claim("rerun proposal 1 (accepted) validates against the same library", validateProposal(rerun.proposals[0].proposal, library) !== null);

// ---- 8. the record keeps only the last reply; attempts 1-2 survive only as generic detail lines
const proposalCalls = run3.model_calls.filter((c: any) => c.step === "proposal");
claim("3 proposal calls, all 'invalid' with the same generic detail",
  proposalCalls.length === 3 && proposalCalls.every((c: any) => c.outcome === "invalid" && c.detail === "The reply was not a valid scenario proposal."));

// ---- 9. the proposal prompt (jobs.ts proposalRequest) says nothing about args or placeholders, and has no retry feedback
const src = readFileSync(join(ROOT, "server/src/jobs/jobs.ts"), "utf8");
const start = src.indexOf("  private proposalRequest(");
const body = src.slice(start, src.indexOf("\n  private enqueue(", start));
claim("proposalRequest body found", start > 0 && body.length > 0);
claim("prompt text never mentions args / placeholder / {string} / the library phrases", !/args|placeholder|\{string\}|library/i.test(body.replace(/format: proposalSchema\(library\)|library: string\[\]/g, "")));
claim("the only retry input is the owner's rejection notes (p.decision.note) - no validator reason", /p\.decision\.note/.test(body) && !/detail|stepsTried|lastOutput/.test(body));

console.log(failed === 0 ? "\nALL CLAIMS HOLD" : `\n${failed} CLAIM(S) FAILED`);
process.exit(failed === 0 ? 0 : 1);
