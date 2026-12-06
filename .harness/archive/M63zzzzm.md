## M63zzzzm — A Playwright test file in a TypeScript job is kept out of bun test by the server (pathIgnorePatterns in bunfig.toml), so a task whose frozen scenario needs a Playwright spec is not stuck on a unit check that can never pass

Status: DONE

### Outcome

FR209 (AC208). Fix loop round 3's fix (FR137 steps 3 and 4). Run 2026-11-11T19-07-04-960Z-rr9vcm, diagnosis `.harness/evidence/e2e/2026-11-11T19-07-04-960Z-rr9vcm/diagnosis.md` (commit 49edc7e2), its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: jobs 1-3 approved; job 4 1db307f8 ("Add E2E test") task 2 wrote tests/e2e.spec.ts importing @playwright/test (allowed install @playwright/test@1.51.0); bun test collects *.spec.* as well as *.test.*, so every unit check ran the Playwright spec under bun and failed ("Playwright Test did not expect test.describe() to be called here"; 7 pass, 1 fail, 1 error) through a retry, a fresh retry and a split; the frozen scenarios require that file, so the job ended on a task question. Fix: in server/src/jobs/domTestPreload.ts, a Playwright spec finder (test files *.test.*/*.spec.* with a JS/TS ending outside node_modules and .git whose source imports @playwright/test or a sub-path, via the shared import matcher used by needsDomTestPreload) and a bunfig.toml planner that adds each found path to [test] pathIgnorePatterns, keeping existing preload and pathIgnorePatterns entries and refusing the same unhandled shapes as the preloads (plus a pathIgnorePatterns that is not a plain one-line list); in server/src/jobs/jobs.ts, called before each unit check of a TypeScript job's task and after an allowed package install, with bunfig.toml listed among the task files, one playwright_specs_ignored event and the fixed feedback line on a change, playwright_specs_not_ignored with the reason on an unhandled shape (never blocking), and nothing at all when no Playwright spec exists. Diagnosis part 2's fallback (explicit file list) and part 3 (task-question guard) are not taken (requirements 2026-11-11 amendment). Prompts, schemas, the happy-dom and jest-dom set-up, the unit check command, the ladder and the split are unchanged.

Owns: FR209. Traces to: FR209, AC208, FR184, FR137, FR150. Depends on: M63zzzzl.

### Architecture

C16

### As-Built

.harness/as-built/M63zzzzm.md — RECORDED; components C16; 4 of 24 files attributed, 1 edge; claim mismatches NONE

### Acceptance Criteria

- [x] **M63zzzzm-AC1**: A worktree with tests/e2e.spec.ts importing @playwright/test (throwing when run under bun) and one ordinary src/*.test.tsx: after the server's set-up, bun test in that worktree runs only the ordinary file and exits 0; bunfig.toml has the spec in [test] pathIgnorePatterns and keeps existing preload entries; one playwright_specs_ignored event and the fixed feedback line are recorded (AC208 (a), FR209 (1), (2)).
- [x] **M63zzzzm-AC2**: A spec naming @playwright/test only in a comment or string is not ignored; a repeat set-up writes nothing and records no event; an unhandled bunfig.toml shape (dotted test. keys, two [test] tables, a pathIgnorePatterns that is not a plain one-line list) writes nothing and records playwright_specs_not_ignored with the reason; a worktree with no Playwright spec gets no write and no event (AC208 (b), (c), (d), FR209 (2)).
- [x] **M63zzzzm-AC3**: A job-API test where a TypeScript task's unit check would fail on a Playwright spec passes once the server has ignored it, with the event and the feedback line in the worker's next request; the DOM preload and jest-dom job-API tests (src/http/jobsDomTestPreload.test.ts, jobsJestDomMatchers.test.ts, jobsJestDomTypes.test.ts, jobsFreshRetryTestSetup.test.ts, jobsPackagesRestore.test.ts) and src/jobs/domTestPreload.test.ts pass with their assertions unchanged (AC208 (e), (f), FR209 (3), (4)).
- [x] **M63zzzzm-AC4**: git diff of existing test files from Baseline shows no changed or removed expect line; schemas and prompts unchanged; the plan replay keeps every accepted id and the red replay gets none wrong outside known-wrong.json; run rr9vcm fixtures committed; server typecheck and the focused test groups pass with counts recorded (AC208 (f), FR209 (3), (4)).

### Baseline

9a9294372baf7fcad3272c4dfe002d7f3df7ea9c on m63zzzzm-playwright-spec-ignore

### Evidence

- T0 — archive M63zzzzk detail (milestones.md 4210 -> 4156 lines): Cheap (BOUNDED_LOW_RISK); Cheap haiku attempt 1 PASS (worker validation exit 0; archive 65 lines; Detail pointer at 3617); commit 67affbb7; .harness/evidence/M63zzzzm-T0-worker.log
- T1 — findPlaywrightSpecs + setPlaywrightSpecsIgnored (bunfig.toml [test] pathIgnorePatterns planner) in domTestPreload.ts; new src/jobs/playwrightSpecs.test.ts: Mid (ORDINARY_IMPLEMENTATION); Mid sonnet attempt 3 PASS (re-verified on 7ef434c7 after coordinator hand-off: playwrightSpecs + domTestPreload 43 pass/0 fail, typecheck 0; files in allowed list; tests weakened NO); commit 7cb1804b; .harness/evidence/M63zzzzm-T1-verifier.log
- T2 — ignorePlaywrightSpecs wired into domPreloadForTest, in-turn check action and setUpAfterInstall in jobs.ts; new src/http/jobsPlaywrightSpecs.test.ts: Mid (ORDINARY_IMPLEMENTATION); Mid sonnet attempt 3 PASS (re-verified on 7ef434c7: packet group 1 19 pass/0 fail, group 2 53 pass/0 fail, typecheck 0; files in allowed list; tests weakened NO; design conformance checked); commit 7ef434c7; .harness/evidence/M63zzzzm-T2-verifier-2.log
- M63zzzzm-AC1: src/jobs/playwrightSpecs.test.ts "(a) bun test fails before, passes after, naming only the ordinary test" (real bun test in a temp worktree with a throwing @playwright/test stub; preload kept; spec in pathIgnorePatterns) (T1 7cb1804b) - .harness/evidence/M63zzzzm-T1-verifier.log; event + fixed feedback line: src/http/jobsPlaywrightSpecs.test.ts (exactly one playwright_specs_ignored, detail "task 1: kept tests/e2e.spec.ts out of bun test; set bunfig.toml", feedback in a worker request) (T2 7ef434c7) - .harness/evidence/M63zzzzm-T2-verifier-2.log
- M63zzzzm-AC2: src/jobs/playwrightSpecs.test.ts "(b)" comment/string/node_modules/.git not found, @playwright/test/reporter found, no-spec none with no bunfig created; "(c)" repeat unchanged byte-identical; "(d)" dotted test.preload, two [test] tables, multi-line pathIgnorePatterns not_set with reason and byte-identical; existing-entries/"./" case; unreadable bunfig not_set (T1) - .harness/evidence/M63zzzzm-T1-verifier.log; job level: not_set event pushed with dedupe, and no-spec job test records no playwright event and creates no bunfig.toml (jobsPlaywrightSpecs.test.ts, T2) - .harness/evidence/M63zzzzm-T2-verifier-2.log
- M63zzzzm-AC3: src/http/jobsPlaywrightSpecs.test.ts: TypeScript task with tests/e2e.spec.ts + throwing stub reaches ready_for_sign_off, bunfig.toml committed with the spec, event and feedback line in the worker's request (T2); jobsDomTestPreload, jobsJestDomMatchers, jobsJestDomTypes 19 pass/0 fail (with the new test); jobsFreshRetryTestSetup, jobsPackagesRestore, domTestPreload, playwrightSpecs 53 pass/0 fail; no existing test file in the diff - .harness/evidence/M63zzzzm-T2-verifier-2.log
- M63zzzzm-AC4: git diff 9a929437 HEAD -- server: only domTestPreload.ts, jobs.ts modified + two new test files; 0 removed/changed expect lines in existing test files; no prompt or schema file changed; rr9vcm fixtures (7 plan-replies, 4 red-tests) tracked, added in 9a929437; validation group 2 (jobsFreshRetryTestSetup, jobsPackagesRestore, jobsRedGreen, jobsLadder) 28 pass/0 fail exit 0; replays (planReplay, redReplay, redReplayCertain) 20 pass/0 fail exit 0; typecheck exit 0 (navigator run on 7ef434c7, 2026-11-11)

### Validation

- `cd server && bun test src/jobs/domTestPreload.test.ts src/http/jobsDomTestPreload.test.ts src/http/jobsJestDomMatchers.test.ts src/http/jobsJestDomTypes.test.ts`
- `cd server && bun test src/http/jobsFreshRetryTestSetup.test.ts src/http/jobsPackagesRestore.test.ts src/http/jobsRedGreen.test.ts src/http/jobsLadder.test.ts`
- `cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts`
- `cd server && bun run typecheck`

### Review

Cycle 1 (2026-11-11): PASS — tier Mid, model sonnet, reason MID_ROUTED_TASK_IN_DIFF, whole milestone, diff 9a929437..d0fbdbcd; AC1-AC4 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; reviewer re-ran DOM preload + Playwright group 62 pass/0 fail, fresh-retry/packages-restore/red-green/ladder 28/0, replays 20/0, typecheck clean (no review log written)

### Review Cycles

0

### Follow-ups

- Planned 2026-11-11 from fix loop round 3 (FR137 steps 3 and 4), run 2026-11-11T19-07-04-960Z-rr9vcm, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 4 criteria; signals none; one outcome.
- Interpretation (recorded): diagnosis parts 1 and 2 taken; part 2's fallback (unit check with an explicit file list) left out because bun 1.4.0 honours [test] pathIgnorePatterns for bun test and a bun run test script (checked by hand in a scratch folder on 2026-11-11); part 3 (a task question whose every option removes a frozen-scenario file treated as a failed attempt) not taken: telling that from free-text options is not certain (FR150), and with parts 1-2 this run's question no longer arises.
- No existing test is expected to need an assertion change: nothing is written when no Playwright spec exists. If any existing expect line has to change, that is a stop for the owner (the e2e driver's session rule).
- The 2026-11-11T19-07-04-960Z-rr9vcm plan-reply fixtures (1db307f8 plan-1, split-1; 7963075c plan-1, plan-2; 8a7fb6a9 plan-1, plan-2; db6d1baf plan-1) and red-test fixtures (1db307f8, 7963075c, 8a7fb6a9, db6d1baf t0-a1) are committed with this plan.
- 2026-11-11 coordinator hand-off: the first orchestrator was cut off after committing T0-T2 without recording them; T1 and T2 re-verified independently on 7ef434c7 (verifier logs above). T2 verifier caveats: jobsPlaywrightSpecs.test.ts does not itself run the check without the fix (the failure under bun is shown by playwrightSpecs.test.ts (a), same stub shape); its bunfig.toml assertion is substring-only and its feedback check spans all worker requests (the line only exists after set-up). Not blocking; reviewer may judge.
- milestones.md is 4156 lines (over the ~400 archive line); T0 archived M63zzzzk this phase; further archiving left to later phases.

