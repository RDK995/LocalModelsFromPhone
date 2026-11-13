/**
 * M63zzzzz-T1 / FR221: one-off collector for the PLAN AND SPLIT ACCEPTANCE gate family of the gate corpus. Run from server/:
 *   bun fixtures/gate-corpus/collect-plan.ts
 * Writes cases/plan-*.json (one per FR179 fixture whose right answer is settled), the plan entries of context-incomplete.json, and rewrites
 * the "Plan and split acceptance decisions left out" part of excluded.md (from its marker line to the end); the other families' cases,
 * parts of excluded.md and entries are left as they are. The fixtures are referenced (server/fixtures/plan-replies/replies/<id>.json),
 * never copied. It decides nothing itself: the replay is src/jobs/gateCorpus.test.ts (adapter "plan_accept", through the same
 * contextFor + acceptPlanReply that src/jobs/planReplay.ts replays); here replayAll is only asked which fixtures are "context incomplete".
 * Labels: an id on plan-replies/accepted.json is "accepted" (FR179's label); otherwise only a PLAN_LABELS entry below (a run's diagnosis.md
 * path and a short quote, checked against the diagnosis text) settles it; anything else is an excluded.md line. Output is deterministic.
 */
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadAcceptedIds, loadPlanReplyFixtures, replayAll } from "../../src/jobs/planReplay";

const HERE = import.meta.dir;
const REPLIES = join(HERE, "../plan-replies");
const EVIDENCE = join(HERE, "../../../.harness/evidence/e2e");
const MARKER = "## Plan and split acceptance decisions left out";
const flat = (t: string) => t.replace(/\s+/g, " ");

/** Hand labels from a run's diagnosis.md for fixtures not on accepted.json: fixture ids (after the run id) -> right answer and quote. */
const PLAN_LABELS: { run: string; ids: string[]; outcome: "rejected"; quote: string }[] = [
  { run: "2026-11-09T10-53-16-590Z-el70k7", ids: ["24ce62b3__split-1", "24ce62b3__split-2"], outcome: "rejected", quote: "The automatic split was tried twice and both answers were invalid" },
  { run: "2026-11-09T18-33-53-308Z-tbjuyo", ids: ["ab1b6ec1__split-1", "ab1b6ec1__split-2"], outcome: "rejected", quote: "The split was skipped because the planner gave no usable split in 2 tries." },
  { run: "2026-11-09T20-40-12-856Z-44zbdm", ids: ["eaf552a4__split-1", "eaf552a4__split-2"], outcome: "rejected", quote: "The task split failed twice (the planner named a scenario that was not approved" },
  { run: "2026-11-10T00-35-31-021Z-82swzo", ids: ["b554f8ee__split-1", "b554f8ee__split-2"], outcome: "rejected", quote: "The planner gave no usable split, so the server asked a task question" },
  { run: "2026-11-10T03-49-27-072Z-vzcoje", ids: ["85a2fabe__split-1", "85a2fabe__split-2"], outcome: "rejected", quote: "the planner gave no valid split in 2 tries" },
  { run: "2026-11-10T07-48-47-032Z-7j7v7s", ids: ["346442f3__split-1"], outcome: "rejected", quote: "the first split was rejected (it named index.html and src/App.tsx, which were not the failing task's files)" },
  { run: "2026-11-10T07-48-47-032Z-7j7v7s", ids: ["346442f3__split-2"], outcome: "rejected", quote: "The second split was accepted but is broken" },
  { run: "2026-11-10T09-50-36-124Z-q4z53o", ids: ["0005d750__split-1", "0005d750__split-2"], outcome: "rejected", quote: "the split was skipped (\"the planner gave no usable split in 2 tries\")" },
  { run: "2026-11-10T10-31-13-818Z-9hursh", ids: ["f88d18c6__split-1", "f88d18c6__split-2"], outcome: "rejected", quote: "the split planner gave no usable split" },
  { run: "2026-11-11T07-47-25-097Z-c5c5u1", ids: ["a25adaaa__split-1", "a25adaaa__split-2"], outcome: "rejected", quote: "The split planner gave invalid answers twice (`task_split_skipped`)." },
  { run: "2026-11-11T12-22-07-557Z-r61via", ids: ["1c44f603__split-2", "1c44f603__split-3"], outcome: "rejected", quote: "The split planner gave two invalid answers (`task_split_skipped`)" },
  { run: "2026-11-12T08-02-22-353Z-vs5mqp", ids: ["78026487__split-1", "78026487__split-2"], outcome: "rejected", quote: "The task split was skipped (planner gave no usable split in 2 tries)" },
];

const fixtures = loadPlanReplyFixtures(join(REPLIES, "replies"));
const accepted = new Set(loadAcceptedIds(join(REPLIES, "accepted.json")));
const replayed = new Map(replayAll(fixtures).map((r) => [r.id, r]));
const labelOf = new Map<string, (typeof PLAN_LABELS)[number]>();
for (const l of PLAN_LABELS) for (const i of l.ids) labelOf.set(`${l.run}__${i}`, l);

const cases: Record<string, unknown>[] = [];
const incomplete: { id: string; reason: string }[] = [];
const excluded: string[] = [];
for (const f of fixtures) {
  const num = Number(f.id.split("-").pop());
  const base = { id: `plan-accept-${f.id}`, gate: "plan-accept", kind: f.step, run_id: f.run_id, job_id: f.job_id, task: null, attempt: num, saved: { outcome: f.outcome, at: f.at }, replay: "plan_accept", input: { plan_reply_fixture: f.id, note: "the saved model reply and accept context, referenced from the FR179 fixture, never copied" } };
  let right: string | undefined;
  let label_source: Record<string, unknown> | undefined;
  if (accepted.has(f.id)) {
    right = "accepted";
    label_source = { accepted_json: "server/fixtures/plan-replies/accepted.json", note: "FR179's label: the accept step must keep accepting this reply" };
  } else {
    const l = labelOf.get(f.id);
    if (l !== undefined) {
      const diagnosis = `.harness/evidence/e2e/${l.run}/diagnosis.md`;
      if (!flat(readFileSync(join(EVIDENCE, l.run, "diagnosis.md"), "utf8")).includes(flat(l.quote))) throw new Error(`quote not found in ${diagnosis}: ${l.quote}`);
      right = l.outcome;
      label_source = { diagnosis, quote: l.quote };
    }
  }
  if (right === undefined || label_source === undefined) {
    const where = existsSync(join(EVIDENCE, f.run_id, "diagnosis.md")) ? "its diagnosis.md does not settle it" : "the run has no diagnosis.md";
    excluded.push(`| ${f.run_id} | job ${f.job_id.slice(0, 8)} ${f.step} ${num} (saved ${f.outcome}; replays ${replayed.get(f.id)!.verdict}) | unlabelled: not on plan-replies/accepted.json and ${where} |`);
    continue;
  }
  cases.push({ ...base, right_answer: { outcomes: [right] }, label_source });
  const r = replayed.get(f.id)!;
  if (r.verdict === "context incomplete") incomplete.push({ id: base.id, reason: `The saved reply's accept context is incomplete (missing: ${(r.missing ?? []).map((m) => `"${m}"`).join(", ")}), so the verdict depends on parts the saved run cannot show and the replay returns context incomplete. Right answer ${right} (diagnosis); it is counted, not compared, until the context can be recovered.` });
}
// FR221 (AC1/AC4): walk every saved run's plan and split calls so none drops out silently. A call is matched to the FR179 fixture it is
// (same run, job, step and call number; already a case or an excluded line above), or is a new excluded line: a carried-over copy of an
// earlier run's decision (same job, step, time and reply as a fixture of another run), or an unlabelled new decision.
const byId = new Map(fixtures.map((f) => [f.id, f]));
const newLines: string[] = [];
let saved = 0;
let matched = 0;
for (const run of readdirSync(EVIDENCE).filter((d) => d.startsWith("2026-") && existsSync(join(EVIDENCE, d, "jobs"))).sort()) {
  for (const file of readdirSync(join(EVIDENCE, run, "jobs")).sort()) {
    const job = JSON.parse(readFileSync(join(EVIDENCE, run, "jobs", file), "utf8"));
    const j8 = String(job.id).slice(0, 8);
    const counts: Record<string, number> = {};
    for (const m of (job.model_calls ?? []).filter((x: any) => x.step === "plan" || x.step === "split")) {
      const n = (counts[m.step] = (counts[m.step] ?? 0) + 1);
      saved++;
      const own = byId.get(`${run}__${j8}__${m.step}-${n}`);
      if (own !== undefined && own.at === m.at && own.reply === m.reply) {
        matched++;
        continue;
      }
      const decision = `job ${j8} ${m.step} ${n} (saved ${m.outcome === "ok" ? "accepted" : m.outcome}) at ${m.at}`;
      const copy = fixtures.find((f) => f.run_id !== run && f.job_id === job.id && f.step === m.step && f.at === m.at && f.reply === m.reply);
      if (copy !== undefined) {
        newLines.push(`| ${run} | ${decision} | same decision as ${copy.id} (the job file was carried into this resumed run) |`);
        continue;
      }
      if (existsSync(join(EVIDENCE, run, "diagnosis.md"))) throw new Error(`${run} ${decision}: the run has a diagnosis.md but no FR179 fixture; label it, do not guess`);
      newLines.push(`| ${run} | ${decision} | unlabelled: the run has no diagnosis.md |`);
    }
  }
}
const fixtureLines = excluded.length;
excluded.push(...newLines);
excluded.sort();
const accounted = cases.length + fixtureLines + newLines.length;
console.log(`reconciliation: ${saved} saved plan/split calls = ${cases.length} cases + ${fixtureLines} excluded fixture lines + ${newLines.length} new excluded lines (${matched} calls matched to the ${fixtures.length} FR179 fixtures)`);
const reconciled = saved === accounted && matched === fixtures.length;

// this collector's own family only (plan-accept-*): delete its stale case files, never another family's
for (const f of readdirSync(join(HERE, "cases"))) if (["plan-accept-"].some((p) => f.startsWith(p))) rmSync(join(HERE, "cases", f));
for (const c of cases) writeFileSync(join(HERE, "cases", `${c.id}.json`), `${JSON.stringify(c, null, 2)}\n`);

const ciPath = join(HERE, "context-incomplete.json");
const prior = (JSON.parse(readFileSync(ciPath, "utf8")) as { id: string; reason: string }[]).filter((e) => !e.id.startsWith("plan-accept-"));
writeFileSync(ciPath, `${JSON.stringify([...prior, ...incomplete], null, 2)}\n`);

const path = join(HERE, "excluded.md");
const text = readFileSync(path, "utf8");
const head = text.includes(MARKER) ? text.slice(0, text.indexOf(MARKER)).trimEnd() : text.trimEnd();
// the feature plan / checks part (collect-feature.ts) follows this one at the end of excluded.md; keep it
const FEATURE_MARKER = "## Feature plan, checks and checks fix-up decisions left out";
const featurePart = text.includes(FEATURE_MARKER) ? `\n${text.slice(text.indexOf(FEATURE_MARKER)).trimEnd()}\n` : "";
writeFileSync(path, `${head}\n\n${MARKER}\n\nWritten by \`bun fixtures/gate-corpus/collect-plan.ts\` (from server/). ${excluded.length} decisions.\n\n| run | decision | reason |\n|---|---|---|\n${excluded.join("\n")}\n${featurePart}`);
console.log(`${cases.length} cases (${cases.filter((c) => c.kind === "plan").length} plan, ${cases.filter((c) => c.kind === "split").length} split), ${incomplete.length} context incomplete, ${excluded.length} excluded`);
if (!reconciled) {
  console.error(`UNACCOUNTED: ${saved} saved calls, ${accounted} accounted for, ${matched} of ${fixtures.length} fixtures matched to a saved call`);
  process.exit(1);
}
