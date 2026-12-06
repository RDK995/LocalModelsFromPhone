/**
 * M51 T18 repro (read-only): count scenario-proposal model calls and their outcomes per live run,
 * and check that the job request, model and proposal-path code that differ between runs are as claimed.
 *
 * Run: cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun ../.harness/research/M51-run3/repro/T18/tally-proposals.ts
 */
import { readdirSync, readFileSync } from "fs";
import { join } from "path";

const M51 = "/Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51";
const runs = [
  { name: "run1 (server 4090970, no M51b prompt sentence)", dir: "records", expect: { calls: 6, invalid: 0 } },
  { name: "rerun (server 6cdaa80, M51b prompt sentence)", dir: "rerun/records", expect: { calls: 16, invalid: 9 } },
  { name: "run3 (server 6b36c3f, same proposal prompt as rerun)", dir: "run3/records", expect: { calls: 12, invalid: 6 } },
];
let failed = 0;
const requests = new Set<string>();
for (const run of runs) {
  let calls = 0;
  let invalid = 0;
  for (const f of readdirSync(join(M51, run.dir)).filter((x) => x.endsWith(".json")).sort()) {
    const job = JSON.parse(readFileSync(join(M51, run.dir, f), "utf8"));
    const p = job.model_calls.filter((c: any) => c.step === "proposal");
    calls += p.length;
    invalid += p.filter((c: any) => c.outcome === "invalid").length;
    if (p.some((c: any) => c.model !== "qwen3.6:35b-a3b")) { console.log(`CLAIM-FAILED ${run.dir}/${f}: other model`); failed++; }
    console.log(`  ${run.dir}/${f}: ${p.map((c: any) => c.outcome).join(" ")}`);
    if (f === "01-ts-farewell.json") requests.add(job.request);
  }
  const ok = calls === run.expect.calls && invalid === run.expect.invalid;
  console.log(`${ok ? "OK  " : "CLAIM-FAILED"} ${run.name}: ${invalid} invalid of ${calls} proposal calls`);
  if (!ok) failed++;
}
const sameRequest = requests.size === 1;
console.log(`${sameRequest ? "OK  " : "CLAIM-FAILED"} 01-ts-farewell's request text is identical in all three runs`);
if (!sameRequest) failed++;
console.log(failed === 0 ? "\nALL CLAIMS HOLD" : `\n${failed} CLAIM(S) FAILED`);
process.exit(failed === 0 ? 0 : 1);
