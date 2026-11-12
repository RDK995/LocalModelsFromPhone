TASK M63zzzzy-T1 (tier Top, model opus, reason_code AMBIGUOUS: designing the gate corpus case format and labelling red-stage decisions from run diagnoses, where a wrong label is hard to detect and several red-stage decisions (crash/preload, path checks, locking) have no existing replay oracle)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzy-rules.txt first and follow it exactly. Working directory: /Users/ryankenny/Projects/CodingHarnessv2 (branch m63zzzzy-gate-corpus-red-done is checked out).

Goal:
Build the gate decision corpus and its one fast replay test for the RED-STAGE gate family (FR221 first part): a corpus under server/fixtures/gate-corpus/ with one case per red-stage decision (acceptance, rejection, repair, locking) found in the saved runs, and server/src/jobs/gateCorpus.test.ts that replays every case through the current server code, prints counts per gate, and fails naming the case when any replayed decision differs from its right answer. Design the case format so a second gate family ("already-done", task T2, done next by another worker) can be added as more cases + one more replay adapter in the same test without restructuring. Do NOT do already-done cases in this task.

Relevant Requirements:
- .harness/requirements.md lines 4537-4549 (FR221), 6391-6393 (AC220), 3148-3189 (FR186: the existing red-test replay this extends; read all of it), 2908-2928 (FR179 plan replay).
- Milestone section `## M63zzzzy` in .harness/milestones.md (lines ~3822-3862): criteria M63zzzzy-AC1, AC2, AC3, AC4.

Acceptance Criteria:
- Red-stage decisions in the saved runs (.harness/evidence/e2e/2026-*/jobs/*.json; each run dir also has diagnosis.md and report.md where written) are each a corpus case or an excluded.md entry. Decision kinds: acceptance (red passed / red_passed event), rejection (check_failed with a "Red stage:" reason, red_test_* events), repair (e.g. the bun:test import repair), locking (the test file locked after red passes). Work out from the code (server/src/jobs/taskRedGreen.ts, redContent.ts, redPaths.ts, redCrash.ts, domTestPreload.ts, and their tests) which pure, exported functions decide each kind, and replay through those. Prefer deterministic extraction: a collector written as a test-support file or a one-off you run, whose output (the case JSON files) is committed. A collector file, if kept, lives under server/fixtures/gate-corpus/ (not server/scripts).
- Each case stores: case id, gate ("red"), decision kind, run id, job id, task/attempt, the gate input as saved in the run (model reply / test file text, files, the job state the decision needs), the right answer, and the label source (diagnosis path + short quote, or the labels.json entry).
- FR186 red-test fixtures (server/fixtures/red-tests/tests/*.json with labels.json and known-wrong.json) are brought in or referenced (referencing by id is fine), and NONE is relabelled differently from labels.json/auto_label. Their known-wrong list semantics (FR186 (4)) must not be loosened: a fixture on known-wrong.json may be excluded from the gate the same way redReplay does, and listed as such.
- AC2 known slips each have at least one case, listed by case id in your return: Run 37's good red test wrongly rejected by the M63zzzl (FR182) out-of-task read check (find which run that is via .harness/evidence/e2e/run-table.md and diagnoses; FR186 says run c0sinu had such a wrong turn-down); the server's screen-test preload crash and the preload lost after a fresh retry (runs 2026-11-11T07-47-25-097Z-c5c5u1, 2026-11-11T12-22-07-557Z-r61via); the out-of-project path variants (runs 2026-11-10T02-21-40-896Z-i35hy6, 2026-11-11T08-06-04-160Z-dv17lz, 2026-11-12T08-02-22-353Z-vs5mqp; see also server/fixtures/red-outputs/ and src/jobs/redOutsideRead.test.ts, redClimbingPaths.test.ts). The right answer for a slip case is what the code SHOULD decide per the diagnosis; if current code still decides it wrongly, the case is not dropped — put it on a committed known-wrong list for the corpus (server/fixtures/gate-corpus/known-wrong.json, may only shrink) and say so; the test passes on current code.
- server/src/jobs/gateCorpus.test.ts (bun:test): loads every case, replays it, prints a line per gate with counts (e.g. "red: N cases, R right, W wrong (K known-wrong), X excluded"; also per decision kind), and has one failing expectation per wrong case whose message names the case id. Runs in seconds: no model, no network, no real worktree, no running the replayed test.
- Show it can fail: temporarily alter one case's right answer, run the test, confirm it fails naming that case, then restore the file exactly (do not leave the alteration). Report the command and the failing output line.
- server/fixtures/gate-corpus/excluded.md lists every red-stage decision left out, each with run id, decision (job/task/attempt/kind) and reason.
- server/fixtures/gate-corpus/README.md (short): case format, how labels are sourced, how to add a later run's cases.
- Report the case count per run (a table run id -> red cases) in your return.

Relevant Files:
- server/src/jobs/redReplay.ts, redReplay.test.ts, redReplayCertain.test.ts (FR186 replay to extend; read, do not edit)
- server/scripts/red-test-collect.ts (FR186 collector; read for how red decisions are found in job JSON; do not edit)
- server/src/jobs/planReplay.ts, planReplay.test.ts (FR179 pattern)
- server/src/jobs/taskRedGreen.ts, redContent.ts, redPaths.ts, redCrash.ts, domTestPreload.ts
- server/fixtures/red-tests/, server/fixtures/red-outputs/
- .harness/evidence/e2e/run-table.md, .harness/evidence/e2e/2026-*/{diagnosis.md,report.md,jobs/*.json}

Files Allowed To Change:
- server/src/jobs/gateCorpus.test.ts (new)
- server/src/jobs/gateCorpus*.test.ts (new, only if a second test-support file is genuinely needed)
- server/fixtures/gate-corpus/** (new)

Constraints:
- Follow existing repository patterns (redReplay/planReplay style, bun:test).
- Do not change unrelated behaviour. No server source outside tests and fixtures changes (see rules file). No change to existing tests or existing fixtures.
- Do not introduce dependencies.
- Do not weaken tests.
- Keep the corpus reasonably sized: store only the parts of the job state a decision needs, not whole job JSON files.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/gateCorpus.test.ts && bun test src/jobs/redReplay.test.ts src/jobs/planReplay.test.ts && bun run typecheck

Return:
- Summary (including the case format and which function replays each decision kind)
- Files changed
- Tests run (with the printed per-gate count lines)
- Test result
- Case count per run; AC2 slip case ids; known-wrong corpus entries with reason; excluded count
- The fail-demonstration command and output line
- Unresolved issues
