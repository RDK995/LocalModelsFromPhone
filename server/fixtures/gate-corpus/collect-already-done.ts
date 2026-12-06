/**
 * M63zzzzy-T2 / FR221: one-off collector for the ALREADY-DONE gate family of the gate corpus. Run from server/:
 *   bun fixtures/gate-corpus/collect-already-done.ts
 * Writes cases/already-done-*.json (hand-labelled from a run's diagnosis.md) and rewrites the "already-done" part of excluded.md
 * (everything from its marker line on); the red part of excluded.md and the red cases are left as they are. It replays nothing;
 * the replay is src/jobs/gateCorpus.test.ts (adapter "already_done", through alreadyDoneEvidence). Output is deterministic.
 */
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const HERE = import.meta.dir;
const EVIDENCE = join(HERE, "../../../.harness/evidence/e2e");
const MARKER = "## Already-done decisions left out";
const PLAN_MARKER = "## Plan and split acceptance decisions left out"; // collect-plan.ts's part, kept as it is

const RUN = "2026-11-12T18-42-25-658Z-7ffwv2";
const DIAG = `.harness/evidence/e2e/${RUN}/diagnosis.md`;
const jobIds = (JSON.parse(readFileSync(join(EVIDENCE, RUN, "feature.json"), "utf8")).jobs as { id: string }[]).map((j) => j.id);
const mk = (index: number, outcome: string, saved: string, quote: string) => ({
  id: `already-done-7ffwv2-job${index}`, gate: "already-done", kind: index === 3 ? "ending" : "not-ending", run_id: RUN, job_id: jobIds[index - 1], task: index - 1, attempt: 0,
  saved: { job_outcome: saved }, replay: "already_done",
  input: { feature_fixture: "already-done/7ffwv2-feature.json", index, note: "the run's feature plan, check_runs and (no) base_check_run, referenced from the existing FR220 fixture, never copied" },
  right_answer: { outcomes: [outcome] },
  label_source: { diagnosis: DIAG, quote },
});
const cases = [
  mk(1, "not already done", "approved", "Jobs 1 and 2 were built and approved normally."),
  mk(2, "not already done", "approved", "Jobs 1 and 2 were built and approved normally."),
  mk(3, "not already done", "already_done", "a job whose real work was never done was closed as \"done by earlier work\""),
];
// this collector's own family only (already-done-*): delete its stale case files, never another family's
for (const f of readdirSync(join(HERE, "cases"))) if (["already-done-"].some((p) => f.startsWith(p))) rmSync(join(HERE, "cases", f));
for (const c of cases) writeFileSync(join(HERE, "cases", `${c.id}.json`), `${JSON.stringify(c, null, 2)}\n`);

const rows: string[] = [];
for (const run of readdirSync(EVIDENCE).filter((d) => d.startsWith("2026-")).sort()) {
  const p = join(EVIDENCE, run, "feature.json");
  if (run === RUN || !existsSync(p)) continue;
  let f: any;
  try { f = JSON.parse(readFileSync(p, "utf8")); } catch { continue; }
  const n = (f.jobs ?? []).length;
  if (n === 0 || ((f.check_runs ?? []).length === 0 && !f.base_check_run)) continue; // no saved check run: nothing for the decision to read
  const hasDiag = existsSync(join(EVIDENCE, run, "diagnosis.md"));
  const runs = (f.check_runs ?? []).length;
  rows.push(`| ${run} | ${n} job start(s): alreadyDoneEvidence${f.base_check_run ? " (a base_check_run is saved)" : ""}, ${runs} check run(s) saved | no job ended already done (outcomes ${[...new Set((f.jobs as any[]).map((j) => j.outcome ?? "none"))].join("/")}) and ${hasDiag ? "its diagnosis.md" : "no diagnosis.md"} does not settle whether the check was evaluated and refused; the saved data does not record a refusal |`);
}
rows.push("| (all runs) | first-plan base-check refusal (FR220 2: a planned check that already passes on the project's commit turns the plan down) | baseGate in server/src/jobs/featurePlan.ts is not exported and runs the real feature checks on a worktree; only the reason text (alreadyPassesReason) is a pure function, and server source may not change in M63zzzzy |");

const path = join(HERE, "excluded.md");
const text = readFileSync(path, "utf8");
const head = text.includes(MARKER) ? text.slice(0, text.indexOf(MARKER)).trimEnd() : text.trimEnd();
const planPart = text.includes(PLAN_MARKER) ? `\n${text.slice(text.indexOf(PLAN_MARKER)).trimEnd()}\n` : "";
writeFileSync(path, `${head}\n\n${MARKER}\n\nWritten by \`bun fixtures/gate-corpus/collect-already-done.ts\` (from server/). ${rows.length} decisions.\n\n| run | decision | reason |\n|---|---|---|\n${rows.join("\n")}\n${planPart}`);
console.log(`${cases.length} cases, ${rows.length} excluded`);
