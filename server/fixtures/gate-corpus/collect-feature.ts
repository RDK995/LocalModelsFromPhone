/**
 * M63zzzzz-T2 / FR221: one-off collector for the FEATURE PLAN, CHECKS and CHECKS FIX-UP gate families of the gate corpus. Run from server/:
 *   bun fixtures/gate-corpus/collect-feature.ts
 * Walks every saved run under .harness/evidence/e2e/2026-* that has a feature.json and finds
 *  - the feature plan's accepted job list (feature.job_list, validated and saved as the plan call's answer; the raw reply is not saved) and the
 *    turned-down plan replies (turned_down, step "plan");
 *  - every feature-checks answer with the server's verdict (checks_proposals; fix-up answers are `fixup: true`, later attempts of the checks call
 *    carry `asked_jobs`).
 * It writes cases/feature-plan-*.json, cases/checks-*.json and cases/checks-fixup-*.json when the right answer is settled by a quote from the run's
 * diagnosis.md (checked against the text), and rewrites its own "Feature plan, checks and checks fix-up decisions left out" part of excluded.md
 * (from its marker line to the end); other families' cases, parts and entries are left as they are. It decides nothing itself: the replay is
 * src/jobs/gateCorpus.test.ts (validateFeaturePlan, validateFeatureChecks). Output is deterministic.
 */
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { keepValidChecks } from "../../src/jobs/featurePlan";
import { menuFor } from "../../src/jobs/checkMenu";
import { PYTHON_COMMANDS, TYPESCRIPT_COMMANDS } from "../../src/jobs/createProject";

const HERE = import.meta.dir;
const EVIDENCE = join(HERE, "../../../.harness/evidence/e2e");
const MARKER = "## Feature plan, checks and checks fix-up decisions left out";
const flat = (t: string) => t.replace(/\s+/g, " ");
/** The check menu went live in main() at this commit time (9872f3f3, M63zzr T3); before it a checks answer was checked against the project's step library, which is not saved. */
const MENU_ON = "2026-11-08T13:33:55Z";

type Label = { outcome: "accepted" | "rejected"; quote: string };
/** Hand labels from a run's diagnosis.md (run id prefix -> right answer and a quote checked against the diagnosis text). */
const PLAN: Record<string, Label> = {
  "2026-11-12T12-36-19-678Z-572c8x": { outcome: "rejected", quote: "Nothing in the plan checks turns down a job that only adds tests for an earlier job." },
  "2026-11-12T11-29-24-017Z-g48dmq": { outcome: "rejected", quote: "Nothing stops a plan whose job only writes files in the harness-owned `features/` folder." },
  "2026-11-12T14-26-47-866Z-smr8pj": { outcome: "accepted", quote: "The feature questions, the feature plan and the feature checks all finished." },
  "2026-11-12T15-25-06-342Z-ihrhde": { outcome: "accepted", quote: "The questions, scenarios, feature plan and job plan all went through." },
  "2026-11-11T03-20-52-773Z-66jqk4": { outcome: "accepted", quote: "The feature questions, scenarios, feature plan and frozen checks all went through." },
};
/** Plans a diagnosis mentions but does not settle: the reason that goes on the excluded.md line. */
const PLAN_NOTES: Record<string, string> = {
  "2026-11-08T07-38-26-452Z-z6mkfx": "the diagnosis says the feature part \"went through cleanly\" (a statement about the run's steps), but jobs 2 and 3 of the plan write into the harness's features/ folder, which current code turns down (FR215) and a later diagnosis (g48dmq) says the plan step must; so \"accepted\" is not settled today",
};
/** Checks and fix-up answers, keyed run | C or F (fix-up) | attempt. */
const CHECKS: Record<string, Label & { why?: string }> = {
  "2026-11-12T14-26-47-866Z-smr8pj|C2": { outcome: "accepted", quote: "The feature questions, the feature plan and the feature checks all finished." },
  "2026-11-12T11-29-24-017Z-g48dmq|C3": { outcome: "rejected", quote: "checks try 3: job 1 had 3 checks (more than 2)" },
  "2026-11-12T11-29-24-017Z-g48dmq|F2": { outcome: "rejected", quote: "fix-up try 2: `Then the file \"features/word-count.feature\" exists` — folder checks may not look at" },
  "2026-11-12T11-29-24-017Z-g48dmq|F3": { outcome: "rejected", quote: "`I run the project command \"bunx cucumber features/word-count.feature --dry-run\"` — not an allowed command." },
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
const dup = (key: string, run: string, decision: string): boolean => {
  const first = seen.get(key);
  if (first === undefined) { seen.set(key, run); return false; }
  ex(run, decision, `same decision as run ${first} (the feature record was carried into this resumed run)`);
  return true;
};
const why = (run: string) => (existsSync(diagnosisOf(run)) ? "its diagnosis.md does not say whether this decision was right" : "the run has no diagnosis.md");

for (const run of readdirSync(EVIDENCE).filter((d) => d.startsWith("2026-") && existsSync(join(EVIDENCE, d, "feature.json"))).sort()) {
  const f = JSON.parse(readFileSync(join(EVIDENCE, run, "feature.json"), "utf8"));
  const language: string = f.language === "python" ? "python" : "typescript";
  const f8 = String(f.id).slice(0, 8);

  // Feature plan: the accepted job list, then the turned-down replies.
  const list = f.job_list;
  if (list) {
    const decision = `feature ${f8} plan accepted (job_list at ${list.at})`;
    if (!dup(`plan|${list.at}|${JSON.stringify(list.jobs)}`, run, decision)) {
      const l = PLAN[run];
      if (l === undefined) ex(run, decision, PLAN_NOTES[run] !== undefined ? `unlabelled: ${PLAN_NOTES[run]}` : `unlabelled: ${why(run)}`);
      else cases.push({ id: `feature-plan-${run}__plan`, gate: "feature-plan", kind: l.outcome === "accepted" ? "acceptance" : "rejection", run_id: run, job_id: f.id, task: null, attempt: 1, saved: { outcome: "accepted", at: list.at }, replay: "feature_plan", input: { plan: { too_big: false, title: list.title, jobs: list.jobs }, language, note: "the saved job_list (the plan call's answer after the server accepted and trimmed it); the raw reply is not saved" }, right_answer: { outcomes: [l.outcome] }, label_source: checked(run, l) });
    }
  }
  for (const t of (f.turned_down ?? []).filter((x: any) => x.step === "plan")) {
    const decision = `feature ${f8} plan attempt ${t.attempt} turned down at ${t.at}`;
    if (!dup(`planrej|${t.at}|${t.answer}`, run, decision)) ex(run, decision, `unlabelled: ${why(run)} (saved reason: ${String(t.reason).slice(0, 90)})`);
  }

  // Checks and fix-up answers, in order; kept names are the valid checks of earlier answers (as runFeaturePlan keeps them).
  let kept: string[] = [];
  const menu = menuFor(language);
  for (const c of f.checks_proposals ?? []) {
    const kind = c.fixup ? "F" : "C";
    const gate = c.fixup ? "checks-fixup" : "checks";
    const asked: number[] | undefined = c.fixup ? c.fixup_jobs : c.asked_jobs;
    const decision = `feature ${f8} ${c.fixup ? "fix-up" : "checks"} attempt ${c.attempt} ${c.accepted ? "accepted" : "turned down"} at ${c.at}`;
    const keptBefore = kept;
    if (dup(`checks|${c.at}|${JSON.stringify(c.answer)}`, run, decision)) continue;
    const pre = String(c.at) < MENU_ON;
    const l = CHECKS[`${run}|${kind}${c.attempt}`];
    if (pre) ex(run, decision, "ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the answer was checked against the project's step library, which the run does not save, so the replay input is incomplete");
    else if (l === undefined) ex(run, decision, `unlabelled: ${why(run)}${c.accepted ? "" : ` (saved reason: ${String(c.detail).slice(0, 90)})`}`);
    else cases.push({ id: `${gate}-${run}__${kind.toLowerCase()}${c.attempt}`, gate, kind: l.outcome === "accepted" ? "acceptance" : "rejection", run_id: run, job_id: f.id, task: null, attempt: c.attempt, saved: { outcome: c.accepted ? "accepted" : "rejected", reason: c.detail ?? null, at: c.at }, replay: "feature_checks", input: { answer: c.answer, jobs: c.jobs, language, ...(asked ? { asked_jobs: asked, kept_names: keptBefore } : {}), library: [], menu: true, note: "the saved answer and job list; the project's step library is taken as empty and the check menu as on (the runs on the menu take their phrases from it)" }, right_answer: { outcomes: [l.outcome] }, label_source: checked(run, l) });
    // names of the valid checks this answer gives, for the next answer's kept list
    if (menu !== undefined) {
      const ks = keepValidChecks(c.answer, c.jobs, [], undefined, { menu, commands: language === "python" ? PYTHON_COMMANDS : TYPESCRIPT_COMMANDS });
      kept = [...new Set([...kept, ...ks.kept.filter((x) => !asked || asked.includes(x.job)).map((x) => x.scenario.name)])];
    }
  }
}

// this collector's own family only (feature-plan-*, checks-*): delete its stale case files, never another family's
for (const f of readdirSync(join(HERE, "cases"))) if (["feature-plan-", "checks-"].some((p) => f.startsWith(p))) rmSync(join(HERE, "cases", f));
for (const c of cases) writeFileSync(join(HERE, "cases", `${c.id}.json`), `${JSON.stringify(c, null, 2)}\n`);
excluded.sort();
const path = join(HERE, "excluded.md");
const text = readFileSync(path, "utf8");
const head = text.includes(MARKER) ? text.slice(0, text.indexOf(MARKER)).trimEnd() : text.trimEnd();
// the scenario proposal / review verdict part (collect-scenarios.ts) follows this one at the end of excluded.md; keep it
const SCENARIOS_MARKER = "## Scenario proposal and review verdict decisions left out";
const scenariosPart = text.includes(SCENARIOS_MARKER) ? `\n${text.slice(text.indexOf(SCENARIOS_MARKER)).trimEnd()}\n` : "";
writeFileSync(path, `${head}\n\n${MARKER}\n\nWritten by \`bun fixtures/gate-corpus/collect-feature.ts\` (from server/). ${excluded.length} decisions.\n\n| run | decision | reason |\n|---|---|---|\n${excluded.join("\n")}\n${scenariosPart}`);
const n = (g: string) => cases.filter((c) => c.gate === g);
console.log(`${cases.length} cases (feature-plan ${n("feature-plan").length}, checks ${n("checks").length}, checks-fixup ${n("checks-fixup").length}), ${excluded.length} excluded`);
