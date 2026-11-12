/**
 * M63zzzzy-T1 / FR221: one-off collector for the RED-STAGE gate family of the gate corpus. Run from server/:
 *   bun fixtures/gate-corpus/collect.ts
 * It walks every saved run under .harness/evidence/e2e/2026-*, finds each red-stage decision (a red finish rebuilt by the
 * FR186 collector, a red task_stages entry, a red_test_* repair event, a red_passed lock) and writes it as a case under
 * cases/ when its right answer is settled (labels.json / auto_label, or a diagnosis quote below), else as an excluded.md line.
 * It never replays anything; the replay is src/jobs/gateCorpus.test.ts. Output is deterministic (sorted).
 */
import { existsSync, readdirSync, readFileSync, rmSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { collectRedTests, type RedTestFixture } from "../../scripts/red-test-collect";

const HERE = import.meta.dir;
const EVIDENCE = join(HERE, "../../../.harness/evidence/e2e");
const RED = join(HERE, "../red-tests");
const fr186 = new Set(readdirSync(join(RED, "tests")).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)));
const labels = JSON.parse(readFileSync(join(RED, "labels.json"), "utf8")) as { fake: { id: string; diagnosis: string; why: string }[]; good: { id: string; diagnosis: string; why: string }[] };
const fr186Known = JSON.parse(readFileSync(join(RED, "known-wrong.json"), "utf8")) as string[];

type Case = Record<string, unknown> & { id: string };
const cases: Case[] = [];
const excluded: string[] = [];
const ex = (run: string, decision: string, reason: string) => excluded.push(`| ${run} | ${decision} | ${reason} |`);
const accepted = ["accepted", "accepted after repair"];

/** Hand labels for the FR221 known slips; each right answer quotes the run's diagnosis. */
const SLIPS: Record<string, { case_id: string; replay: string; outcomes: string[]; diagnosis: string; quote: string; slip: string }> = {
  "2026-11-11T08-06-04-160Z-dv17lz__7b19b353__t2-a1": {
    case_id: "red-slip-dv17lz-climbing-path-variable", replay: "content", outcomes: ["accepted after repair", "turned down"], slip: "out-of-project path through a variable (const root = import.meta.dir; join(root, '../index.html'))",
    diagnosis: ".harness/evidence/e2e/2026-11-11T08-06-04-160Z-dv17lz/diagnosis.md",
    quote: "The model wrote `const root = import.meta.dir;` and then `join(root, \"../index.html\")`, so no call matched and nothing was corrected or rejected.",
  },
  "2026-11-10T02-21-40-896Z-i35hy6__16812996__t0-a1": {
    case_id: "red-slip-i35hy6-climbing-path", replay: "content", outcomes: ["accepted after repair", "turned down"], slip: "out-of-project path (import.meta.dir, '..')",
    diagnosis: ".harness/evidence/e2e/2026-11-10T02-21-40-896Z-i35hy6/diagnosis.md",
    quote: "The red check accepted the test at 02:35:14 (\"vite.config.test.ts fails as expected\") and protected it. The test could never pass after that",
  },
};

const repairs: { run: string; job: any; e: any }[] = [];
const seen = new Map<string, string>(); // job|task|attempt|at -> first id
const finishKeys = new Set<string>(); // job|task|attempt with a rebuilt finish
const runs = readdirSync(EVIDENCE).filter((d) => d.startsWith("2026-") && existsSync(join(EVIDENCE, d, "jobs"))).sort();
for (const run of runs) {
  const fixtures = collectRedTests(join(EVIDENCE, run));
  for (const f of fixtures) {
    finishKeys.add(`${f.job_id}|${f.task}|${f.attempt}`);
    const key = `${f.job_id}|${f.task}|${f.attempt}|${f.at}`;
    const dup = seen.get(key);
    const decision = `job ${f.job_id.slice(0, 8)} task ${f.task} attempt ${f.attempt} ${f.verdict === "accepted" ? "acceptance" : "rejection"}`;
    if (dup !== undefined) { ex(run, decision, `same decision as ${dup} (the job file was carried into this resumed run)`); continue; }
    seen.set(key, f.id);
    const kind = f.verdict === "accepted" ? "acceptance" : "rejection";
    const base = { gate: "red", kind, run_id: run, job_id: f.job_id, task: f.task, attempt: f.attempt, saved: { verdict: f.verdict, reason: f.reason } };
    const input = fr186.has(f.id) ? { red_fixture: f.id } : { fixture: f };
    const slip = SLIPS[f.id];
    if (slip) {
      cases.push({ id: slip.case_id, ...base, replay: slip.replay, slip: slip.slip, input, right_answer: { outcomes: slip.outcomes }, label_source: { diagnosis: slip.diagnosis, quote: slip.quote } });
      continue;
    }
    const fake = labels.fake.find((l) => l.id === f.id);
    const good = labels.good.find((l) => l.id === f.id);
    if (fr186Known.includes(f.id)) { ex(run, decision, `FR186 known-wrong fixture ${f.id} (server/fixtures/red-tests/known-wrong.json): excluded from the gate as redReplay does`); continue; }
    if (fake || good) {
      const l = (fake ?? good)!;
      cases.push({ id: `red-${f.id}`, ...base, replay: "content", ...(f.id.includes("c0sinu") && good ? { slip: "Run 37: good red test turned down by the M63zzzl (FR182) out-of-task read check" } : {}), input, right_answer: { outcomes: fake ? ["turned down"] : accepted }, label_source: { labels_json: fake ? "fake" : "good", diagnosis: l.diagnosis, quote: l.why } });
      continue;
    }
    if (f.auto_label === "good") {
      cases.push({ id: `red-${f.id}`, ...base, replay: "content", input, right_answer: { outcomes: accepted }, label_source: { auto_label: "good", rule: "FR186 (2): accepted by the server and the task later passed green (committed)" } });
      continue;
    }
    ex(run, decision, "unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it");
  }
  // red task_stages entries with no rebuilt finish, repair events and locks, per job file.
  for (const name of readdirSync(join(EVIDENCE, run, "jobs")).filter((n) => n.endsWith(".json")).sort()) {
    let job: any;
    try { job = JSON.parse(readFileSync(join(EVIDENCE, run, "jobs", name), "utf8")); } catch { continue; }
    const j8 = String(job.id).slice(0, 8);
    for (const s of job.task_stages ?? []) {
      if (s.stage !== "red") continue;
      const k = `stage|${job.id}|${s.task}|${s.attempt}|${s.at}`;
      if (seen.has(k)) continue;
      seen.set(k, run);
      if (!finishKeys.has(`${job.id}|${s.task}|${s.attempt}`)) ex(run, `job ${j8} task ${s.task} attempt ${s.attempt} red ${s.result} (task_stages)`, "no red finish could be rebuilt from model_calls, so there is no gate input to replay");
    }
    for (const e of job.events ?? []) {
      const repair = e.kind === "red_test_imports_added" || e.kind === "red_test_paths_corrected";
      if (!repair && e.kind !== "red_passed") continue;
      const k = `event|${job.id}|${e.at}|${e.kind}`;
      if (seen.has(k)) continue;
      seen.set(k, run);
      if (repair) { repairs.push({ run, job, e }); continue; }
      ex(run, `job ${j8} task ${Number(/^task (\d+):/.exec(String(e.detail))?.[1]) - 1} locking (red_passed at ${e.at})`, "locking is decided inline in workTask (server/src/jobs/jobs.ts, protected_tests); no pure exported function replays it and server source may not change in M63zzzzy");
    }
  }
}

// Repairs: a case when the repaired finish is a good-labelled case (the repaired test went on to pass green).
for (const { run, job, e } of repairs) {
  const task = Number(/^task (\d+):/.exec(String(e.detail))?.[1]) - 1;
  const j8 = String(job.id).slice(0, 8);
  const decision = `job ${j8} task ${task} repair ${e.kind} at ${e.at}`;
  // the finish whose check made the repair: the same job and task, nearest in time to the event.
  const dist = (c: Case) => Math.abs(Date.parse(String((c as any).input.fixture?.at ?? fixtureAt((c as any).input.red_fixture))) - Date.parse(e.at));
  const finish = cases.filter((c) => c.job_id === job.id && c.task === task && c.kind === "acceptance").filter((c) => dist(c) <= 5000).sort((a, b) => dist(a) - dist(b))[0];
  const detail = String(e.detail).replace(/^task \d+: /, "");
  if (!finish || !(finish as any).right_answer.outcomes.includes("accepted")) { ex(run, decision, finish ? "the repaired finish has no settled label (not a good-labelled case), so whether the repair was right is not settled" : "no labelled red finish within 5 s of the repair event, so which saved test text was repaired is not settled"); continue; }
  const right: Record<string, unknown> = { outcomes: ["accepted after repair"] };
  if (e.kind === "red_test_imports_added") right.imports_added = /added (.+) to its bun:test import/.exec(detail)?.[1].split(/, | and /) ?? [];
  else right.paths_corrected = [...detail.matchAll(/"([^"]+)" -> "([^"]+)"/g)].map((m) => ({ before: m[1], after: m[2] }));
  cases.push({ id: `red-repair-${finish.id.slice(4)}`, gate: "red", kind: "repair", run_id: finish.run_id, job_id: job.id, task, attempt: finish.attempt, saved: { event: e.kind, detail: e.detail }, replay: "content", input: (finish as any).input, right_answer: right, label_source: { ...(finish as any).label_source, repair_event: `${e.kind} ${e.at}: ${detail}` } });
}

function fixtureAt(id: string | undefined): string {
  return id === undefined ? "" : (JSON.parse(readFileSync(join(RED, "tests", `${id}.json`), "utf8")) as RedTestFixture).at;
}

// Slips that need the red run output or the preload decision instead of the content check.
const C5 = "2026-11-11T07-47-25-097Z-c5c5u1";
{
  const job = JSON.parse(readFileSync(join(EVIDENCE, C5, "jobs", "a25adaaa-6bee-430e-b202-cf42a36c78dc.json"), "utf8"));
  const marker = "The previous attempt failed: ";
  const user = job.model_calls.map((c: any) => c.request?.messages?.find((m: any) => m.role === "user")?.content ?? "").find((u: string) => u.includes(marker) && u.includes("expect.extend"));
  const after = user.slice(user.indexOf(marker) + marker.length);
  const output = after.slice(after.indexOf("\n") + 1).split("\n\n").length > 0 ? after.slice(after.indexOf("\n") + 1, after.indexOf("Ran 1 test across 1 file.") + "Ran 1 test across 1 file. [130.00ms]".length) : "";
  cases.push({
    id: "red-slip-c5c5u1-preload-crash", gate: "red", kind: "rejection", run_id: C5, job_id: job.id, task: 0, attempt: 1, slip: "screen-test (jest-dom) preload written by the server crashed and was blamed on the test file",
    saved: { verdict: "turned down", reason: job.task_stages[0].detail }, replay: "run_output",
    input: { test_file: "src/App.test.tsx", output, output_source: "the attempt-2 red prompt's \"The previous attempt failed:\" block (the shown red run output)", roots: ["/Users/ryankenny/.phone-models-test/worktrees/a25adaaa-6bee-430e-b202-cf42a36c78dc"], cwd: "/Users/ryankenny/.phone-models-test/worktrees/a25adaaa-6bee-430e-b202-cf42a36c78dc", server_files: ["test/jest-dom.ts"] },
    right_answer: { outcomes: ["server fault"] },
    label_source: { diagnosis: `.harness/evidence/e2e/${C5}/diagnosis.md`, quote: "The server then reported it to the worker as a fault in the test file, though the server wrote that file itself." },
  });
}
cases.push({
  id: "red-slip-vs5mqp-relative-outside-read", gate: "red", kind: "acceptance", run_id: "2026-11-12T08-02-22-353Z-vs5mqp", job_id: "78026487-81d7-4a5c-ad47-09eea0bbe42a", task: 0, attempt: 1, slip: "out-of-project relative read (Bun.file(\"../package.json\")) among genuine failures",
  saved: { verdict: "accepted", reason: null }, replay: "run_output",
  input: { test_file: "src/index.test.ts", red_output_file: "server/fixtures/red-outputs/2026-11-12T08-02-22-353Z-vs5mqp__78026487__t0-a1.txt", roots: ["/work"], cwd: "/work", note: "the saved output's ENOENT path is relative; /work stands in for the worktree, as in redOutsideRead.test.ts" },
  right_answer: { outcomes: ["outside read"] },
  label_source: { diagnosis: ".harness/evidence/e2e/2026-11-12T08-02-22-353Z-vs5mqp/diagnosis.md", quote: "At red it already failed with `ENOENT: no such file or directory, open '../package.json'` — not because the script was missing." },
});
cases.push({
  id: "red-slip-r61via-matcher-preload", gate: "red", kind: "repair", run_id: "2026-11-11T12-22-07-557Z-r61via", job_id: "1c44f603-4042-4df9-8df7-ed1a8fa4c0df", task: 0, attempt: 2, slip: "jest-dom matcher preload lost after a fresh retry",
  saved: { event: "packages_restored after task_retry_fresh (happy-dom preload set, jest-dom matcher preload not set)" }, replay: "preload",
  input: { red_fixture: "2026-11-11T12-22-07-557Z-r61via__1c44f603__t0-a2-2", note: "the protected (locked) test; the decision replayed is which test set-up it needs, which the fresh retry must put back" },
  right_answer: { outcomes: ["dom preload + jest-dom matchers"] },
  label_source: { diagnosis: ".harness/evidence/e2e/2026-11-11T12-22-07-557Z-r61via/diagnosis.md", quote: "re-installed the allowed packages (`packages_restored`, including `@testing-library/jest-dom@6.4.0`) and the happy-dom preload, but **not** the jest-dom matcher preload" },
});
ex("2026-11-11T12-22-07-557Z-r61via", "job 1c44f603 task 0: set-up put back after task_retry_fresh (restoreAllowedPackages / setUpAfterInstall)", "decided inside jobs.ts with a real worktree; only the pure needs-which-preload decision is replayed (case red-slip-r61via-matcher-preload)");

const OUT = join(HERE, "cases");
mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(OUT)) if (!f.startsWith("already-done-")) rmSync(join(OUT, f)); // the already-done cases come from collect-already-done.ts
const priorExcluded = existsSync(join(HERE, "excluded.md")) ? readFileSync(join(HERE, "excluded.md"), "utf8") : "";
const alreadyDonePart = priorExcluded.includes("## Already-done decisions left out") ? priorExcluded.slice(priorExcluded.indexOf("## Already-done decisions left out")) : "";
const ids = new Set<string>();
for (const c of cases) {
  if (ids.has(c.id)) throw new Error(`duplicate case id ${c.id}`);
  ids.add(c.id);
  writeFileSync(join(OUT, `${c.id}.json`), `${JSON.stringify(c, null, 2)}\n`);
}
excluded.sort();
writeFileSync(join(HERE, "excluded.md"), [
  "# Gate corpus: red-stage decisions left out",
  "",
  "Written by `bun fixtures/gate-corpus/collect.ts` (from server/). Each line is a red-stage decision in the saved runs that is not a case, with the reason. FR221: a decision whose right answer the evidence does not settle is listed here, never guessed.",
  "",
  `${excluded.length} decisions.`,
  "",
  "| run | decision | reason |",
  "|---|---|---|",
  ...excluded,
  "",
  ...(alreadyDonePart ? [alreadyDonePart.trimEnd(), ""] : []),
].join("\n"));
console.log(`${cases.length} cases, ${excluded.length} excluded`);
