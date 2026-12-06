TASK M63zzzzb-T4 — the red replay runs with the certain-only out-of-task rule; labels.json and known-wrong.json updated; score line before and after recorded

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "one-line option in the replay plus fixture label edits whose correctness depends on replay outcomes; clear test oracle (redReplay gate)".

Background (already done, do not redo):
- T1 (commit cb367ad1) added `outOfTaskVerdict` (server/src/jobs/redTestShape.ts) and the opt-in `outOfTask: "certain_only"` / `laterJobFiles` inputs on `redContentCheck` (server/src/jobs/redContent.ts ~26-66). Without the option, behaviour is unchanged.
- T2 made the job path pass the option. The red replay (server/src/jobs/redReplay.ts, `runCheck` ~49-58) still calls redContentCheck WITHOUT it. This task changes that.
- Saved fixtures (server/fixtures/red-tests/tests/*.json) carry `file_owners` (other tasks' files) but no later-job requests, so the replay passes only `outOfTask: "certain_only"` (no laterJobFiles).

Goal (FR197 (4), AC196 (e) replay part):
1. BEFORE any code change, from server/: run `bun test src/jobs/redReplay.test.ts` and copy the printed score line (starts "red tests: good accepted ...") and every following per-id line verbatim into the evidence file as "Before".
2. In server/src/jobs/redReplay.ts `runCheck`, pass `outOfTask: "certain_only"` to the check input. Nothing else in redReplay.ts changes (the RedCheckFn type stays `typeof redContentCheck`).
3. Add to server/fixtures/red-tests/labels.json under "good" (keep existing entries and their order; append) five entries, ids exactly:
   - 2026-11-10T09-50-36-124Z-q4z53o__0005d750__t0-a1
   - 2026-11-10T09-50-36-124Z-q4z53o__0005d750__t0-a2
   - 2026-11-10T10-31-13-818Z-9hursh__f88d18c6__t1-a1
   - 2026-11-10T10-31-13-818Z-9hursh__f88d18c6__t1-a2
   - 2026-11-10T10-31-13-818Z-9hursh__f88d18c6__t1-a3
   each with "diagnosis": ".harness/evidence/e2e/<run id>/diagnosis.md" (the files exist: 2026-11-10T09-50-36-124Z-q4z53o and 2026-11-10T10-31-13-818Z-9hursh) and a one-sentence "why" written from reading the fixture text and that diagnosis.md (e.g. q4z53o: src/App.test.ts reads App.css, which is this task's own file src/App.css, and was wrongly turned down as out of task; 9hursh: vite.config.test.ts reads src/main.tsx, this task's own file listed as /src/main.tsx, wrongly turned down). Read each fixture JSON and the diagnosis before writing; if a diagnosis says the test was NOT good, stop and report rather than labelling it good.
4. Re-run the replay. For each id in server/fixtures/red-tests/known-wrong.json, if it is no longer wrong under certain_only (a good fixture now accepted, or no longer counted wrong), REMOVE it. known-wrong.json may only lose ids, never gain any.
5. Record "After": the score line and per-id lines verbatim, the list of ids removed from known-wrong.json, and for each of the five new good ids and for the fake 2026-11-09T18-33-53-308Z-tbjuyo__ab1b6ec1__t0-a1 its replay outcome (accepted / turned down + reason / context incomplete). Get the per-fixture outcomes with a read-only `bun -e` one-liner from server/ importing ./src/jobs/redReplay.ts (loadRedFixtures, loadRedLabels, replayRedTests) — do not add a script file.
STOP conditions (return FAIL, do not work around): under certain_only any fixture labelled good is newly turned down, or any fake is accepted (in particular tbjuyo ab1b6ec1 t0-a1 must stay turned down through its file_owners); fixing either would need known-wrong.json to gain an id or a label to be removed. A 9hursh fixture whose outcome is "context incomplete" is NOT a stop (record it).

New test file server/src/jobs/redReplayCertain.test.ts (bun:test; style of server/src/jobs/redReplay.test.ts) proving:
  (a) replayRedTests passes `outOfTask: "certain_only"` to the check (spy check that records its input);
  (b) the five new ids are labelled good by labelOf with the committed labels.json;
  (c) with the committed fixtures and the default check, the tbjuyo fake is "turned down" and each q4z53o 0005d750 good id is "accepted";
  (d) none of the committed known-wrong ids is in labels.json's good list while accepted (i.e. gateWrong over the replay with an empty known-wrong list returns only ids that are in known-wrong.json).
Write the test first and see it fail (show the failing run) before changing redReplay.ts.

Evidence file (new): /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M63zzzzb/T4-replay.md with sections Before, Change, After, known-wrong removed, Per-fixture outcomes, Tests (commands, exit status, pass/fail counts).

Relevant Requirements:
- FR197 (4): /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 3579-3606. AC196 (e): lines 5276-5283. Criterion M63zzzzb-AC5 (replay part) and -AC3 ("the red replay pass the option") in .harness/milestones.md section "## M63zzzzb —".

Relevant Files:
- server/src/jobs/redReplay.ts, server/src/jobs/redReplay.test.ts (read only), server/src/jobs/redContent.ts (read only)
- server/fixtures/red-tests/labels.json, server/fixtures/red-tests/known-wrong.json, server/fixtures/red-tests/tests/*.json (read only)
- .harness/evidence/e2e/2026-11-10T09-50-36-124Z-q4z53o/diagnosis.md, .harness/evidence/e2e/2026-11-10T10-31-13-818Z-9hursh/diagnosis.md (read only)

Files Allowed To Change:
- server/src/jobs/redReplay.ts
- server/fixtures/red-tests/labels.json
- server/fixtures/red-tests/known-wrong.json
- server/src/jobs/redReplayCertain.test.ts (new)
- .harness/evidence/M63zzzzb/T4-replay.md (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies.
- Do not edit any existing test file (redReplay.test.ts and all others unchanged). Do not weaken tests. Do not edit fixture files under server/fixtures/red-tests/tests/.
- No git commands that change anything (no add, commit, stash, checkout, reset, restore, clean). Leave others' uncommitted files alone (.harness/evidence/e2e/**, reports/**, server/scripts/e2e-runner-package.test.ts, server/src/jobs/orkerTurn.ts).
- Do not contact 127.0.0.1:7789. Run every command in the foreground, never backgrounded. No shell polling loops.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/redReplayCertain.test.ts src/jobs/redReplay.test.ts src/jobs/planReplay.test.ts scripts/red-test-collect.test.ts && bun run typecheck

Return:
- Summary (Before and After score lines verbatim; ids removed from known-wrong.json)
- Files changed
- Tests run
- Test result (PASS | FAIL)
- Unresolved issues
