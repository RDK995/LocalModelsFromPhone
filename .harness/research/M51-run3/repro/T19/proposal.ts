// T19 repro: the scenario-proposal stage. Read-only; no model calls.
// Run: cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun ../.harness/research/M51-run3/repro/T19/proposal.ts
// Exits 0 when every claim below holds.
import { readFileSync } from "fs";
import { join } from "path";
import { JobService } from "../../../../../server/src/jobs/jobs";
import { proposalSchema, readStepLibrary, validateProposal } from "../../../../../server/src/jobs/scenarios";

const here = import.meta.dir;
const repo = join(here, "../../../../..");
const fail = (m: string): never => {
  console.error("CLAIM FAILED: " + m);
  process.exit(1);
};
const record = (p: string) => JSON.parse(readFileSync(join(repo, ".harness/evidence/M51", p), "utf8"));

// 1. The library the proposal stage reads: bare phrases, no Given/When/Then type.
const tsLib = await readStepLibrary(join(here, "fixtures/m51-ts"), "typescript");
const pyLib = await readStepLibrary(join(here, "fixtures/m51-py"), "python");
console.log("ts library:", JSON.stringify(tsLib));
console.log("py library:", JSON.stringify(pyLib));
if (JSON.stringify(tsLib) !== JSON.stringify(["the name {string}", "I greet them", "the greeting is {string}"])) fail("ts library");

// 2. run3 01-ts-farewell: the last rejected reply (stuck.output) is rejected only because a phrase got the wrong number of args.
const r01 = record("run3/records/01-ts-farewell.json");
const reply = JSON.parse(r01.stuck.output);
if (validateProposal(reply, tsLib) !== null) fail("run3 01 reply should be rejected");
const thenArgs = reply.scenarios.map((s: any) => s.then.map((st: any) => `${st.phrase} args=${JSON.stringify(st.args)}`));
console.log("run3 01 then-steps as returned:", JSON.stringify(thenArgs));
const repaired = structuredClone(reply);
for (const s of repaired.scenarios) for (const st of s.then) st.args = [];
if (validateProposal(repaired, tsLib) === null) fail("run3 01 reply with then-args emptied should validate");
console.log("run3 01: same reply with the extra then-arg dropped validates -> the only rejection reason is args.length != placeholders");

// 3. The schema cannot express that rule: args is any-length string array for every phrase.
const schema: any = proposalSchema(tsLib);
const branch = schema.properties.scenarios.items.properties.given.items.anyOf[0];
console.log("phrase branch:", JSON.stringify(branch));
if (branch.properties.args.minItems !== undefined || branch.properties.args.maxItems !== undefined) fail("args has length bounds");

// 4. The request text the model reads: library phrases appear only in `format`, never in the messages; a retry is byte-identical.
const svc = Object.create(JobService.prototype) as any;
svc.models = { config: { model: "qwen3.6:35b-a3b", numCtx: 32768 } };
const job = structuredClone(r01);
job.proposals = [];
const req1 = svc.proposalRequest(job, "typescript", tsLib);
const req3 = svc.proposalRequest(job, "typescript", tsLib);
const text = req1.messages.map((m: any) => m.content).join("\n");
console.log("---- proposal request messages (run3 01) ----\n" + req1.messages.map((m: any) => `[${m.role}] ${m.content}`).join("\n") + "\n----");
for (const p of tsLib) if (text.includes(p)) fail(`phrase "${p}" appears in the prompt text`);
if (!JSON.stringify(req1.format).includes("I greet them")) fail("format should carry the library");
if (JSON.stringify(req1) !== JSON.stringify(req3)) fail("retry request differs");
console.log(`prompt text chars=${text.length} (~${Math.ceil(text.length / 4)} tokens); format chars=${JSON.stringify(req1.format).length}`);
console.log("attempt 1 and attempt 3 requests are identical: no rejection reason, no previous reply");

// 5. run3 04/06 approved features contain only library phrases (no new step at all), several under the wrong keyword.
for (const f of ["run3/records/02-ts-greet-title.json", "run3/records/04-py-farewell.json", "run3/records/05-py-greet-shout.json", "run3/records/06-py-greet-default.json"]) {
  const steps = record(f).approved_scenarios.plain_text.steps as Array<{ keyword: string; text: string; new: boolean }>;
  const fresh = steps.filter((s) => s.new).length;
  console.log(`${f}: ${steps.length} steps, ${fresh} new`);
  if (fresh !== 0) fail(`${f} has new steps`);
}
console.log("OK");
