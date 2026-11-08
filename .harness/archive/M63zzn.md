## M63zzn — The fix-loop run table's "Stage reached" comes from where each run actually stopped, so a run stuck on a job shows jobs, not plan

Status: DONE

### Outcome

FR160 (AC158). Owner direction 2026-11-08 in chat (same request as FR159; agreement: owner, 2026-11-08 in chat: asked "Overnight the loop made 5 code fixes, but the test still never got past its first job ("add the React packages"). Each run found a new small way to get stuck while setting up the checks for that job. I think more of the same won't get there. What next?", answered "Fixed checks for setup (Recommended)" (option text: "Jobs that only set things up (add packages, create the project) get the same built-in checks every time instead of model-invented ones. I plan it, it gets built and reviewed (about an hour), then the loop runs again with 5 tries.")). Small reporting fix to the FR153 run table: lastStage in server/scripts/e2e-run-table.ts (~line 71) reads the last entry of the report's "How long each stage took" list, which holds only finished stages, so every row says "plan". The stage now comes from the report's "Where it stopped" line as server/scripts/e2e-runner.ts (~line 450) writes it: "it did not stop early" -> done, "while the jobs were running" -> jobs, "in the <name> stage" -> <name>; any other text or no line -> today's value; "Most common stop stage" counts the same value. Kept separate from M63zzm (seam check: an independently demonstrable outcome in a different part of the code, the e2e scripts). Signals: none (1 production file, 1-2 worker tasks, one outcome). Recon (planning): e2e-run-table.test.ts fixtures write "Where it stopped: at job j1" with a stage list ending in jobs and expect "jobs" and "Most common stop stage: jobs (1)"; that text does not match the new patterns, so the fallback keeps them; no existing expect line should change; if building finds one, that is a stop for the owner. No existing expect line may change. Built red, green, refactor. Focused test (server/scripts/e2e-run-table.test.ts) and server typecheck only (owner 2026-10-18). The owner's real server is not touched, the fix-loop driver is not started, and .harness/evidence/e2e/driver/* is not touched; the driver's next refresh rewrites run-table.md.

Owns: FR160. Traces to: FR160, AC158, FR153, FR150.

### Architecture

C16

### As-Built

- .harness/as-built/M63zzn.md — RECORDED; 3 of 9 files attributed; NEW-e2e-tooling observed; 2 edges; 1 claim mismatch: C16 (server/src/jobs/) claimed but no file under it changed; NEW-e2e-tooling observed but not claimed.

### Acceptance Criteria

- [x] **M63zzn-AC1**: Over small fixture run folders, and through the script's command line (`bun run scripts/e2e-run-table.ts --evidence-dir <dir> --out <path>`) writing the table file, "Stage reached" is jobs for "Where it stopped: while the jobs were running, ...", <name> for "in the <name> stage", done for "it did not stop early", and the last finished stage of "How long each stage took" for any other text or no line; the "Most common stop stage" line counts the same value (AC158 (a), FR160 (1)).
- [x] **M63zzn-AC2**: git diff of existing test files from Baseline shows no changed or removed expect line; server typecheck (`cd server && bun run typecheck`) and the focused test server/scripts/e2e-run-table.test.ts pass with counts recorded (AC158 (b), FR160 (2)).

### Baseline

5f1d31202ac9637423de53f694de60a7c65b1bf2 on m63zzn-stop-stage-from-report

### Evidence

- T0 archive settled M63zzu, M63zzm — Cheap (haiku), attempt 1, PASS; verifier PASS (`.harness/evidence/M63zzn-T0-verifier.log`); commit c04c40dc.
- T1 stopStage from "Where it stopped" + 6 new M63zzn-AC1 tests (cases jobs/verify/done/fallback, summary count, CLI `bun run scripts/e2e-run-table.ts --evidence-dir --out`) — Cheap (haiku), attempt 1, PASS; red 6 pass/5 fail before, green 11/0 after; verifier PASS (`.harness/evidence/M63zzn-T1-verifier.log`); commit 6e6ec192.
- AC1: server/scripts/e2e-run-table.test.ts M63zzn-AC1 tests; AC2: no removed expect line in the test diff from Baseline, typecheck exit 0, focused test 11 pass 0 fail.

### Validation

- `cd server && bun test scripts/e2e-run-table.test.ts` — 11 pass, 0 fail, 60 expect()
- `cd server && bun run typecheck` — exit 0
- `git diff 5f1d31202ac9637423de53f694de60a7c65b1bf2 HEAD -- server/scripts/e2e-run-table.test.ts | grep '^-' | grep expect` — empty

### Review

- Cycle 1: PASS — reviewer tier Mid (sonnet, review floor over a Cheap/haiku implementation), diff 5f1d3120..fff934ce; AC1-AC2 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; log .harness/evidence/M63zzn-review.log (focused test 11 pass 0 fail, 60 expect; typecheck exit 0; test diff from Baseline removes no expect line).

### Review Cycles

0

### Follow-ups

- Planned 2026-11-08 with M63zzm from the same owner direction. 2 criteria; signals none; one outcome; kept separate (seam check).
- Re-ordered 2026-11-08 (fixed check menu plan): built after M63zzq, M63zzr, M63zzs, M63zzu and M63zzv; the restart is M63zzt.
- Next after DONE: the fix-loop driver restarts with --round 0 --feature e2e-front-end-screen, 5 tries; not by this milestone.
- milestones.md is ~3620 lines after archiving M63zzu, M63zzm; nearly all remaining sections are already stubs, so the ~400-line target is not reachable by archiving alone.
- Untracked server/scripts/e2e-runner-package.test.ts (dated 2026-11-07, not this milestone's) sits in the tree; left untouched.

