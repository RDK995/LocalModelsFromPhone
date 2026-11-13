/**
 * M63zzzzz-T3 / FR221: one-off collector for the SCENARIO PROPOSAL and SCENARIO REVIEW VERDICT HANDLING gate families of the gate corpus. Run from server/:
 *   bun fixtures/gate-corpus/collect-scenarios.ts
 * Walks every saved run's job records (.harness/evidence/e2e/2026-* / jobs/*.json) and takes
 *  - every scenario proposal call (model_calls step "proposal": the reply as saved and the server's verdict, ok or invalid), and
 *  - every scenario review call (model_calls step "scenario_review": the reviewer's reply as saved, and the proposal it reviewed, which is the
 *    reply of the last proposal call before it that the server accepted).
 * A decision becomes a case (cases/scenario-proposal-*.json, cases/review-verdict-*.json) only when the run's diagnosis.md settles the right answer
 * with a quote (the PROPOSALS and REVIEWS tables below, quotes checked against the diagnosis text). Every other decision is a line in its own
 * "Scenario proposal and review verdict decisions left out" part of excluded.md (from its marker line to the end); other families' cases and parts
 * are left as they are. It decides nothing itself: the replay is src/jobs/gateCorpus.test.ts (checkMenuProposal; checkVerdict, matchReviewScenarioNames,
 * unanswerableObjections). Output is deterministic.
 */
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const HERE = import.meta.dir;
const EVIDENCE = join(HERE, "../../../.harness/evidence/e2e");
const MARKER = "## Scenario proposal and review verdict decisions left out";
const flat = (t: string) => t.replace(/\s+/g, " ");
/** The check menu went live at this commit time (9872f3f3, M63zzr T3); before it a proposal was checked against the project's step library, which is not saved. */
const MENU_ON = "2026-11-08T13:33:55Z";

type Label = { outcome: string; quote: string };
const SMR8PJ = "2026-11-12T14-26-47-866Z-smr8pj";
const KX2OF4 = "2026-11-12T17-49-02-346Z-kx2of4";
const SLIP = (run: string) => `${run.slice(-6)}: labelled reviewer scenario names`;
/** Proposal calls: run | job id prefix | call number (1-based, in order). Right answer "accepted" or "rejected". */
const PROPOSALS: Record<string, Label> = {
  [`${SMR8PJ}|9d19c0af|1`]: { outcome: "rejected", quote: "The code refused it because a text value may not hold a line break" },
  [`${SMR8PJ}|9d19c0af|2`]: { outcome: "accepted", quote: "Proposal call 2: a valid proposal" },
  [`${SMR8PJ}|9d19c0af|3`]: { outcome: "rejected", quote: 'The code refused both times: "this is a When step, so it belongs in the When group, not Given"' },
  [`${SMR8PJ}|9d19c0af|4`]: { outcome: "rejected", quote: 'The code refused both times: "this is a When step, so it belongs in the When group, not Given"' },
  [`${SMR8PJ}|9d19c0af|5`]: { outcome: "rejected", quote: "It was refused for the line break, and that was the third and last attempt." },
  [`${KX2OF4}|1943081d|1`]: { outcome: "accepted", quote: "Proposal 1 (coder model) was valid" },
  [`${KX2OF4}|1943081d|2`]: { outcome: "rejected", quote: "moving the step to When would leave the Given group empty, so the reply was rejected" },
  [`${KX2OF4}|1943081d|3`]: { outcome: "accepted", quote: "Retry gave the original proposal back, review 2 failed it word for word as before" },
  [`${KX2OF4}|1943081d|4`]: { outcome: "rejected", quote: "the next three rewrites again put a When or Then step (`I look at the project files`, `the file {string} exists`) under Given" },
  [`${KX2OF4}|1943081d|5`]: { outcome: "rejected", quote: "the next three rewrites again put a When or Then step (`I look at the project files`, `the file {string} exists`) under Given" },
  [`${KX2OF4}|1943081d|6`]: { outcome: "rejected", quote: "the next three rewrites again put a When or Then step (`I look at the project files`, `the file {string} exists`) under Given" },
};
/** Review calls: run | job id prefix | review number (1-based). The reviewer's reasons name scenarios with the shown "(new)" label: after FR219 (1) and FR217 (1) none is left to send back. */
const SET_ASIDE = "all objections set aside";
const REVIEWS: Record<string, Label & { slip?: string }> = {
  [`${SMR8PJ}|9d19c0af|1`]: { outcome: SET_ASIDE, quote: "In this run, every reason falls under (a) or (b), so proposal call 2 would have been offered for approval.", slip: SLIP(SMR8PJ) },
  [`${KX2OF4}|1943081d|1`]: { outcome: SET_ASIDE, quote: "Expect the `scenario_review_unanswerable_objection_set_aside` event, all three objections set aside, and the proposal going on to the owner instead of being sent back.", slip: SLIP(KX2OF4) },
  [`${KX2OF4}|1943081d|2`]: { outcome: SET_ASIDE, quote: "Expect the `scenario_review_unanswerable_objection_set_aside` event, all three objections set aside, and the proposal going on to the owner instead of being sent back.", slip: SLIP(KX2OF4) },
};

const diagnosisOf = (run: string) => join(EVIDENCE, run, "diagnosis.md");
function checked(run: string, l: Label): Record<string, unknown> {
  if (!flat(readFileSync(diagnosisOf(run), "utf8")).includes(flat(l.quote))) throw new Error(`quote not found in ${diagnosisOf(run)}: ${l.quote}`);
  return { diagnosis: `.harness/evidence/e2e/${run}/diagnosis.md`, quote: l.quote };
}

const cases: Record<string, unknown>[] = [];
const excluded: string[] = [];
const ex = (run: string, decision: string, reason: string) => excluded.push(`| ${run} | ${decision} | ${reason} |`);
const seen = new Map<string, string>();
const why = (run: string) => (existsSync(diagnosisOf(run)) ? "its diagnosis.md does not say whether this decision was right" : "the run has no diagnosis.md");

for (const run of readdirSync(EVIDENCE).filter((d) => d.startsWith("2026-") && existsSync(join(EVIDENCE, d, "jobs"))).sort()) {
  const fj = join(EVIDENCE, run, "feature.json");
  const language: string = existsSync(fj) && JSON.parse(readFileSync(fj, "utf8")).language === "python" ? "python" : "typescript";
  for (const file of readdirSync(join(EVIDENCE, run, "jobs")).sort()) {
    const job = JSON.parse(readFileSync(join(EVIDENCE, run, "jobs", file), "utf8"));
    const j8 = String(job.id).slice(0, 8);
    const featureChecks = job.feature_checks ?? [];
    let p = 0;
    let r = 0;
    let lastOk: string | null = null; // reply of the last accepted proposal call: what the next review read
    for (const m of (job.model_calls ?? []).filter((x: any) => x.step === "proposal" || x.step === "scenario_review")) {
      const isProposal = m.step === "proposal";
      const n = isProposal ? ++p : ++r;
      const key = `${run}|${j8}|${n}`;
      const decision = isProposal ? `job ${j8} proposal call ${n} (saved ${m.outcome === "ok" ? "accepted" : m.outcome}) at ${m.at}` : `job ${j8} scenario review ${n} at ${m.at}`;
      const wasLastOk = lastOk;
      if (isProposal && m.outcome === "ok") lastOk = m.reply;
      const dupKey = `${isProposal ? "p" : "r"}|${j8}|${m.at}|${m.reply}`;
      const first = seen.get(dupKey);
      if (first !== undefined) {
        ex(run, decision, `same decision as run ${first} (the job record was carried into this resumed run)`);
        continue;
      }
      seen.set(dupKey, run);
      const l = isProposal ? PROPOSALS[key] : REVIEWS[key];
      if (String(m.at) < MENU_ON) {
        ex(run, decision, isProposal ? "ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete" : `unlabelled: ${why(run)}`);
        continue;
      }
      if (l === undefined) {
        ex(run, decision, `unlabelled: ${why(run)}${isProposal && m.detail ? ` (saved reason: ${String(m.detail).replace(/\s+/g, " ").slice(0, 90)})` : ""}`);
        continue;
      }
      if (job.untestable_review_sent_back || job.carried_checks_sent_back || (job.proposals ?? []).some((x: any) => x.untestable_sent_back)) throw new Error(`${key}: an open untestable send-back changes how the reply is put together; not replayed`);
      if (isProposal) {
        cases.push({
          id: `scenario-proposal-${run}__${j8}-p${n}`, gate: "scenario-proposal", kind: l.outcome === "accepted" ? "acceptance" : "rejection", run_id: run, job_id: job.id, task: null, attempt: n,
          saved: { outcome: m.outcome === "ok" ? "accepted" : "rejected", reason: m.detail ?? null, at: m.at }, replay: "scenario_proposal",
          input: { reply: m.reply, feature_checks: featureChecks, language, library: [], note: "the proposal call's reply as saved; the feature checks the job held are put in by code (putInFeatureChecks) and the whole is checked with the check menu (checkMenuProposal); the project's step library is taken as empty" },
          right_answer: { outcomes: [l.outcome] }, label_source: checked(run, l),
        });
      } else {
        if (wasLastOk === null) throw new Error(`${key}: no accepted proposal before this review`);
        const rl = l as Label & { slip?: string };
        cases.push({
          id: `review-verdict-${run}__${j8}-r${n}`, gate: "review-verdict", kind: rl.outcome === SET_ASIDE ? "set-aside" : "sent-back", run_id: run, job_id: job.id, task: null, attempt: n,
          saved: { outcome: "sent back to the proposer", at: m.at }, replay: "review_verdict",
          input: { reply: m.reply, proposal_reply: wasLastOk, feature_checks: featureChecks, language, library: [], note: "the reviewer's reply as saved, handled as scenario review handling does (checkVerdict, then matchReviewScenarioNames, then unanswerableObjections) against the proposal it reviewed; the browser set-aside and the untestable removal are not replayed (no reason in these cases is marked untestable)" },
          right_answer: { outcomes: [rl.outcome], sent_back: [] }, ...(rl.slip ? { slip: rl.slip } : {}), label_source: checked(run, rl),
        });
      }
    }
  }
}

// this collector's own family only (scenario-proposal-*, review-verdict-*): delete its stale case files, never another family's
for (const f of readdirSync(join(HERE, "cases"))) if (["scenario-proposal-", "review-verdict-"].some((p) => f.startsWith(p))) rmSync(join(HERE, "cases", f));
for (const c of cases) writeFileSync(join(HERE, "cases", `${c.id}.json`), `${JSON.stringify(c, null, 2)}\n`);
excluded.sort();
const path = join(HERE, "excluded.md");
const text = readFileSync(path, "utf8");
const head = text.includes(MARKER) ? text.slice(0, text.indexOf(MARKER)).trimEnd() : text.trimEnd();
writeFileSync(path, `${head}\n\n${MARKER}\n\nWritten by \`bun fixtures/gate-corpus/collect-scenarios.ts\` (from server/). ${excluded.length} decisions.\n\n| run | decision | reason |\n|---|---|---|\n${excluded.join("\n")}\n`);
const n = (g: string) => cases.filter((c) => c.gate === g);
console.log(`${cases.length} cases (scenario-proposal ${n("scenario-proposal").length}, review-verdict ${n("review-verdict").length}), ${excluded.length} excluded`);
