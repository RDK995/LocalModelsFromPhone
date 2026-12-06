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

const C0_ATTEMPT_1 = "2026-11-09T21-48-31-247Z-c0sinu__93fdfa37__t0-a1";
const repairs: { run: string; job: any; e: any }[] = [];
const locks: { run: string; job: any; e: any }[] = [];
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
    if (f.id === C0_ATTEMPT_1) continue; // settled below by the hand case red-slip-c0sinu-server-install-blamed (its decision is the changed-files check, not the content check)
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
      locks.push({ run, job, e });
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

// Locks (red_passed): a case when the run's diagnosis says which test was locked at that pass and the run saves what it locked.
/** Hand labels: run|job8|red_passed at -> diagnosis quote (verbatim; line breaks and indents count as one space). */
const LOCKS: Record<string, string> = {
  "2026-11-09T02-15-53-178Z-3xz2oe|4f8ed6f5|2026-11-09T02:31:54.441Z": "The server's red check recorded this as \"index.test.ts fails as expected\" and then **protected** the file (`job.protected_tests` now holds its sha256).",
  "2026-11-09T17-29-38-313Z-faso38|3fd82fa7|2026-11-09T17:49:33.412Z": "`checkRedStage` (server/src/jobs/taskRedGreen.ts) still accepted it: \"src/routes/+page.test.ts fails as expected\". The file then became a protected test.",
  "2026-11-09T18-33-53-308Z-tbjuyo|ab1b6ec1|2026-11-09T18:53:51.922Z": "The red gate accepted the test (\"package.test.ts fails as expected\") and protected it.",
  "2026-11-09T19-44-39-431Z-rbu9pd|30a7f91b|2026-11-09T19:57:11.447Z": "The task logged \"src/main.test.tsx fails as expected\" and the file was saved as a protected test.",
  "2026-11-09T20-40-12-856Z-44zbdm|eaf552a4|2026-11-09T21:05:12.607Z": "The red gate counted that as the right kind of failure, passed it at 21:05:12, and locked the test file.",
  "2026-11-09T23-20-02-277Z-9nwcru|6ad305b1|2026-11-09T23:38:20.454Z": "the red stage accepted `src/components/MessageForm.test.tsx` (23:38:20, `red_passed`), and that file became a protected test.",
  "2026-11-10T01-21-09-928Z-6n0h3r|920d06e4|2026-11-10T01:47:00.432Z": "the test file is frozen (protected test, sha256 recorded)",
  "2026-11-10T02-21-40-896Z-i35hy6|16812996|2026-11-10T02:35:14.790Z": "The red check accepted the test at 02:35:14 (\"vite.config.test.ts fails as expected\") and protected it.",
  "2026-11-10T22-54-57-027Z-xpsbb1|920e21e8|2026-11-10T23:04:35.211Z": "The red check passed (the file was missing, so every test failed) and `index.test.ts` was **protected**.",
  "2026-11-11T00-26-16-109Z-ipthuz|962ab0f9|2026-11-11T01:00:25.989Z": "The red gate passed (01:00:25) and the file was locked.",
  "2026-11-11T03-20-52-773Z-66jqk4|f85b01c3|2026-11-11T03:37:32.934Z": "The protected red test `src/App.test.tsx` calls jest-dom matchers",
  "2026-11-11T08-48-27-072Z-zuagv3|49a94db8|2026-11-11T09:10:50.154Z": "it accepted this (`red_passed` 09:10:50) and the file became protected.",
  "2026-11-11T10-38-00-935Z-t3w504|1c44f603|2026-11-11T11:06:15.586Z": "its green code passed the protected test on turn 12.",
  "2026-11-11T12-22-07-557Z-r61via|1c44f603|2026-11-11T12:23:29.357Z": "Attempt 2 (12:23:29): red passed (`Cannot find module './App'`). The test file was protected.",
  "2026-11-11T23-41-14-309Z-7ucvha|eefe21e4|2026-11-12T01:14:44.069Z": "The red stage passed the test anyway (\"features/word_count.test.ts fails as expected\", 01:14:44Z). It failed because the feature file did not exist yet. After that the test was protected, so the worker could not change it.",
  "2026-11-12T08-02-22-353Z-vs5mqp|78026487|2026-11-12T09:29:58.003Z": "The file was then locked (protected test, sha256 493b14…).",
  "2026-11-12T12-36-19-678Z-572c8x|9b33a055|2026-11-12T13:03:06.680Z": "so it already wrote `src/word-count.test.ts` (it is in job 1's `protected_tests`)",
};
const flat = (t: string) => t.replace(/\s+/g, " ");
for (const { run, job, e } of locks) {
  const j8 = String(job.id).slice(0, 8);
  const task = Number(/^task (\d+):/.exec(String(e.detail))?.[1]) - 1;
  const decision = `job ${j8} task ${task} locking (red_passed at ${e.at})`;
  const testFile = /^task \d+: (.+) fails as expected$/.exec(String(e.detail))?.[1];
  const diagnosis = join(EVIDENCE, run, "diagnosis.md");
  const quote = LOCKS[`${run}|${j8}|${e.at}`];
  if (quote === undefined) { ex(run, decision, existsSync(diagnosis) ? "the run's diagnosis.md does not say which test was locked at this red pass" : "the run has no diagnosis.md, so nothing settles which test was locked at this red pass"); continue; }
  if (!flat(readFileSync(diagnosis, "utf8")).includes(quote)) throw new Error(`lock quote not in ${diagnosis}: ${quote}`);
  // what the run saves: job.protected_tests at the end of the run; it holds this lock only when no later red pass re-locked the path.
  const passes = (job.events as any[]).filter((x) => x.kind === "red_passed");
  const pathOf = (x: any) => /^task \d+: (.+) fails as expected$/.exec(String(x.detail))?.[1];
  const lastPass = (p: string) => passes.filter((x) => pathOf(x) === p).map((x) => String(x.at)).sort().at(-1);
  const saved = (job.protected_tests ?? []).find((t: any) => t.path === testFile);
  if (testFile === undefined || saved === undefined || lastPass(testFile) !== e.at) { ex(run, decision, "the diagnosis settles which test was locked, but the run does not save what was locked at this pass: the job's protected_tests holds only the last lock of each path, and this path was locked again later or dropped"); continue; }
  const before = (job.protected_tests as { path: string; sha256: string }[]).filter((t) => t.path !== testFile && (lastPass(t.path) ?? "") !== "" && lastPass(t.path)! < e.at);
  const stage = (job.task_stages ?? []).find((s: any) => s.stage === "red" && s.result === "passed" && s.task === task && Math.abs(Date.parse(s.at) - Date.parse(e.at)) <= 5000);
  const attempt = stage?.attempt ?? null;
  cases.push({
    id: `red-lock-${run}__${j8}__t${task}-${String(e.at).slice(11, 19).replace(/:/g, "")}`, gate: "red", kind: "locking", run_id: run, job_id: job.id, task, attempt,
    saved: { event: "red_passed", at: e.at, detail: e.detail }, replay: "lock",
    input: { test_file: testFile, sha256: saved.sha256, protected_before: before, note: "sha256: the run's saved protected_tests entry for the test (its last lock). protected_before: the saved entries for other paths whose last red pass came earlier (the locks still held at the end of the run; locks dropped later are not saved)" },
    right_answer: { outcomes: ["locked"], locked: { path: testFile, sha256: saved.sha256 } },
    label_source: { diagnosis: `.harness/evidence/e2e/${run}/diagnosis.md`, quote },
  });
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
// c0sinu: the red stage's "only the test file may change" check counted the server's own allowed install (bun.lock, package.json) as the worker's change.
cases.push({
  id: "red-slip-c0sinu-server-install-blamed", gate: "red", kind: "rejection", run_id: "2026-11-09T21-48-31-247Z-c0sinu", job_id: "93fdfa37-4a3e-4d21-a30a-49ba98cf9439", task: 0, attempt: 1, slip: "server-installed package (bun.lock, package.json from the owner-allowed @testing-library/svelte install) blamed on the worker as other changed files",
  saved: { verdict: "turned down", reason: "Red stage: only the test file src/routes/+page.test.ts may change, but bun.lock, package.json also changed. Those changes were undone. Write only the test in src/routes/+page.test.ts." }, replay: "red_changed_files",
  input: {
    test_file: "src/routes/+page.test.ts", changed_besides_test: ["bun.lock", "package.json"], server_files: ["bun.lock", "package.json"],
    note: "covers: checkRedStage's changed-files check (the first check) when it is told the server's own install files (the task's manifestFiles) are the server's, on a scratch git repo; the saved call did not pass them (only the preload files). Does not cover: how jobs.ts builds the serverFiles list it passes to checkRed (jobs.ts, manifestFiles), only that the gate does not count the files it is given",
  },
  right_answer: { outcomes: ["server files not counted"] },
  label_source: { diagnosis: ".harness/evidence/e2e/2026-11-09T21-48-31-247Z-c0sinu/diagnosis.md", quote: "Those two files were changed by the server's own allowed install of `@testing-library/svelte`, not by the worker." },
});
cases.push({
  id: "red-slip-vs5mqp-relative-outside-read", gate: "red", kind: "acceptance", run_id: "2026-11-12T08-02-22-353Z-vs5mqp", job_id: "78026487-81d7-4a5c-ad47-09eea0bbe42a", task: 0, attempt: 1, slip: "out-of-project relative read (Bun.file(\"../package.json\")) among genuine failures",
  saved: { verdict: "accepted", reason: null }, replay: "run_output",
  input: { test_file: "src/index.test.ts", red_output_file: "server/fixtures/red-outputs/2026-11-12T08-02-22-353Z-vs5mqp__78026487__t0-a1.txt", roots: ["/work"], cwd: "/work", note: "the saved output's ENOENT path is relative; /work stands in for the worktree, as in redOutsideRead.test.ts" },
  right_answer: { outcomes: ["outside read"] },
  label_source: { diagnosis: ".harness/evidence/e2e/2026-11-12T08-02-22-353Z-vs5mqp/diagnosis.md", quote: "At red it already failed with `ENOENT: no such file or directory, open '../package.json'` — not because the script was missing." },
});
cases.push({
  id: "red-slip-r61via-matcher-preload", gate: "red", kind: "set-up", run_id: "2026-11-11T12-22-07-557Z-r61via", job_id: "1c44f603-4042-4df9-8df7-ed1a8fa4c0df", task: 0, attempt: 2, slip: "jest-dom matcher preload lost after a fresh retry",
  saved: { event: "task_retry_fresh (12:23:49) then packages_restored: happy-dom preload set again, jest-dom matcher preload not set" }, replay: "set_up_after_reset",
  input: {
    red_fixture: "2026-11-11T12-22-07-557Z-r61via__1c44f603__t0-a2-2", language: "typescript", red_test_restored: true, after_reset: true,
    note: "covers: which test set-up workTask writes back after the reset of a fresh retry, before the first prompt (testSetupAfterReset), for the protected red test of attempt 2; a regression that drops the matcher preload there makes this case wrong. Does not cover: the package re-installs themselves (restoreAllowedPackages), whether the files are written correctly on disk, or the set-up written on a finish",
  },
  right_answer: { outcomes: ["dom preload + jest-dom matchers"] },
  label_source: { diagnosis: ".harness/evidence/e2e/2026-11-11T12-22-07-557Z-r61via/diagnosis.md", quote: "re-installed the allowed packages (`packages_restored`, including `@testing-library/jest-dom@6.4.0`) and the happy-dom preload, but **not** the jest-dom matcher preload" },
});
// Other saved resets whose diagnosis does not say what test set-up had to come back.
for (const [run, job, decision] of [
  ["2026-11-11T16-45-52-018Z-88akbb", "2c0c29e2", "task 0: set-up put back after task_retry_fresh (17:10:15) and task_split (17:11:58)"],
  ["2026-11-11T19-07-04-960Z-rr9vcm", "1db307f8", "task 1: set-up put back after task_retry_fresh (20:38:58) and task_split (20:41:53)"],
  ["2026-11-11T21-18-17-225Z-ac098s", "27d00832", "task 0: set-up put back after task_retry_fresh (21:34:14)"],
  ["2026-11-11T22-05-13-161Z-v8tuaq", "37ee6953", "task 0: set-up put back after task_retry_fresh (22:36:50) and task_split (22:39:05)"],
]) ex(run, `job ${job} ${decision}`, "unlabelled: the diagnosis does not say which test set-up the reset had to put back");

const OUT = join(HERE, "cases");
mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(OUT)) if (f.startsWith("red-")) rmSync(join(OUT, f)); // only this collector's own family (red-*): the other families' cases belong to their collectors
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
