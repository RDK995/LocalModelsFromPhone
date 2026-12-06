## M63zzd — The fix loop prefers a code fix over new instructions: the diagnosis must say which kind of fix it proposes and why a prompt-only fix has no code alternative, and the driver checks it

Status: DONE

### Outcome

FR150 (AC148). Owner direction 2026-11-07 in chat, not a fix loop round; agreement: owner, 2026-11-07 in chat: "Every fix should be deterministic or mechanical where possible I'm also open to fine tuning model weights if this will improve performance, constantly turning the prompts is helpful but can cause regression"; fine-tuning then withdrawn: "Leave the model fine tuning for now as I'd like to easily upgrade models in the future when newer better ones become available" (no fine-tuning is planned); on timing, asked "The loop is building its third fix of the night... I'd like to make two code changes. First, the loop picks a code fix over new instructions whenever one exists. Second, the app writes the outline of each test step itself, so the model only fills in the middle. When should I do this?", answered "After this fix (Recommended)". Mac ops / e2e tooling (C9). Signals: none (one subsystem; production files server/scripts/e2e-driver-sessions.ts (diagnosePrompt ~line 166-171, planFixPrompt ~line 177-200), server/scripts/e2e-driver.ts (diagnose ~line 344-358) and .harness/e2e/routine.md (2) steps 4-5 and (3); tests beside the existing ones in server/scripts/e2e-driver-sessions.test.ts and server/scripts/e2e-driver.test.ts; 1-2 worker tasks; one outcome). Part 1: the diagnose prompt drops "the proposed fix may then be a prompt or rule change" and says to prefer a deterministic code fix (generate, validate, auto-correct, remove the failure class) over prompt or instruction wording, a prompt-only fix only when no mechanical fix exists with the reason under Proposed fix; diagnosis.json gains, on its own line (the phone_update line and its tests stay as they are), "fix_kind" ("code" | "prompt" | "both" | "none"; "none" exactly when fix_proposed is false) and "why_not_code" (non-empty, required for "prompt"). Part 2: the driver's diagnose step treats a diagnosis.json whose fix_kind is missing, unknown or disagrees with fix_proposed, or a "prompt" without a non-empty trimmed why_not_code, as "no result: diagnosis.json is not valid" (not finished, retried by today's rule); a finished result carries fixKind. Part 3: the plan-fix prompt says a "code" or "both" diagnosis is planned as the code change (wording may only accompany it) and a "prompt" one quotes why_not_code in the amendment. Part 4: routine.md says the same and shows the new shape. Unchanged: fix_proposed, real_server_busy, phone_update, the retry rule, limits, other steps, fix-plan.json, the plan-fix stop rule, the round log format. STOP FOR THE OWNER before the driver change is built: the existing tests in server/scripts/e2e-driver.test.ts that fake a diagnosis.json without fix_kind (the diagOk helpers and inline echo lines, about six, near lines 189, 203, 212, 350, 469 and 484) would stop finishing; adding "fix_kind":"code" to those fixture lines changes no expect line, and is done only with the owner's one class-level OK (assertions unchanged), recorded here; without it the milestone is BLOCKED. No existing expect line may change. Built red, green, refactor. Focused tests and server typecheck only (`cd server && bun run typecheck`; owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run is the proof (after M63zzd-M63zzf the driver is restarted with --round 3 --feature e2e-front-end-screen, 2 tries left). OWNER OK RECORDED 2026-11-07 (FR150): class-level OK for adding "fix_kind":"code" to the existing faked diagnosis.json fixtures in server/scripts/e2e-driver.test.ts, no expect line changed: "Yes, add it (Recommended)".

Owns: FR150. Traces to: FR150, AC148, FR137, FR141.

### Architecture

C9

### As-Built

.harness/as-built/M63zzd.md — RECORDED: C9 observed, 6 of 12 files attributed, 1 edge; 2 claim mismatches (C9 Location ops/ vs observed server/scripts/, per D-M63zs-1; untracked server/scripts/e2e-runner-package.test.ts outside the range)

### Acceptance Criteria

- [x] **M63zzd-AC1**: A test shows the diagnose prompt holds the code-first rule (prefer a deterministic code fix; a prompt-only fix only when no mechanical fix exists, saying why) and asks for fix_kind and why_not_code in diagnosis.json, and no longer holds "the proposed fix may then be a prompt or rule change"; and the plan-fix prompt states that a code or both diagnosis is planned as the code change and a prompt one quotes why_not_code (AC148 (a), (c), FR150 (1), (3)).
- [x] **M63zzd-AC2**: A test shows the diagnose step does not finish ("no result: diagnosis.json is not valid") when fix_kind is missing, is not one of code/prompt/both/none, disagrees with fix_proposed, or is prompt without a non-empty why_not_code, and finishes with its fix kind when valid (AC148 (b), FR150 (2)).
- [x] **M63zzd-AC3**: A driver run (runDriver with a fake claude) whose diagnose session writes a diagnosis.json without fix_kind retries the diagnose step by today's rule and ends as today's step-failed-twice outcome without starting a plan-fix session (AC148 (b), FR150 (2)).
- [x] **M63zzd-AC4**: .harness/e2e/routine.md (2) and (3) state the code-first rule and the diagnosis.json shape with fix_kind and why_not_code; the existing routine-reading tests (server/scripts/e2e-dry-run.test.ts, server/scripts/e2e-round-log.test.ts) still pass (AC148, FR150 (4)).
- [x] **M63zzd-AC5**: git diff of existing test files from Baseline shows no changed or removed expect line, and any changed fixture line only adds fix_kind under the owner's recorded class-level OK; server typecheck (`cd server && bun run typecheck`) and the milestone's focused tests (e2e-driver-sessions.test.ts, e2e-driver.test.ts, e2e-dry-run.test.ts, e2e-round-log.test.ts) pass with counts recorded (AC148, FR150 (5)).

### Baseline

3c9cbc2df190cf23f8c9319a18b59751420af4d7 on m63zzd-code-first-fixes

### Evidence

- M63zzd-AC1: server/scripts/e2e-driver-sessions.test.ts 'M63zzd-AC1' x2 (diagnose prompt holds the code-first rule and fix_kind/why_not_code, not "the proposed fix may then be a prompt or rule change"; plan-fix prompt plans code/both as the code change and quotes why_not_code for prompt); phone_update line unchanged (diff context); verifier .harness/evidence/M63zzd-T1-verifier.log
- M63zzd-AC2: server/scripts/e2e-driver.test.ts 'M63zzd-AC2' x10 (6 invalid: fix_kind missing, unknown, none with fix_proposed true, code with fix_proposed false, prompt without why_not_code, prompt with blank why_not_code -> "no result: diagnosis.json is not valid"; 4 valid kinds finish with fixKind); fixKind declared on DiagnoseResult (T3); verifiers .harness/evidence/M63zzd-T1-verifier.log, .harness/evidence/M63zzd-T3-verifier.log
- M63zzd-AC3: server/scripts/e2e-driver.test.ts 'M63zzd-AC3' (runDriver, fake claude writes diagnosis.json without fix_kind: 2 diagnose sessions, outcome failed-twice, no 'write and plan the fix' prompt); verifier .harness/evidence/M63zzd-T1-verifier.log
- M63zzd-AC4: .harness/e2e/routine.md (2) step 4 code-first rule and shape with phone_update/fix_kind/why_not_code, step 5 invalid cases with today's retry, (3) step 3 code/both planned as code change, prompt quotes why_not_code (verifier read the diff); e2e-dry-run.test.ts + e2e-round-log.test.ts 10 pass 0 fail, unchanged; verifier .harness/evidence/M63zzd-T2-verifier.log
- M63zzd-AC5: git diff 3c9cbc2d -- server/scripts/*.test.ts: 0 removed lines containing expect(; e2e-driver-sessions.test.ts additions only; e2e-driver.test.ts changed existing lines are the six diagnosis.json fixtures, each differing only by an added "fix_kind":"code" (owner class-level OK 2026-11-07) (verifier .harness/evidence/M63zzd-T1-verifier.log); e2e-driver-sessions + e2e-driver 149 pass 0 fail; e2e-driver.test.ts 61 pass 0 fail after T3; e2e-dry-run + e2e-round-log 10 pass 0 fail; bun run typecheck exit 0
- Tasks: T0 archive M63zx (Cheap/haiku, BOUNDED_LOW_RISK) attempt 1 PASS, 8cb716d3. T1 prompts + driver validation + tests (Mid/sonnet, ORDINARY_IMPLEMENTATION) attempt 3 PASS, c74ca0fb. T2 routine.md (Cheap/haiku, BOUNDED_LOW_RISK) attempt 1 PASS, 1459c299. T3 fixKind on DiagnoseResult, workaround removed (Cheap/haiku, BOUNDED_LOW_RISK) attempt 1 PASS, 2d72a254.

### Validation

- `cd server && bun test scripts/e2e-driver-sessions.test.ts scripts/e2e-driver.test.ts scripts/e2e-dry-run.test.ts scripts/e2e-round-log.test.ts && bun run typecheck` - per task: sessions+driver 149 pass 0 fail (T1), driver 61 pass 0 fail (T3), dry-run+round-log 10 pass 0 fail (T2); typecheck exit 0 (.harness/evidence/M63zzd-T1-verifier.log, .harness/evidence/M63zzd-T2-verifier.log, .harness/evidence/M63zzd-T3-verifier.log).

### Review

- Cycle 1: PASS (tier Mid, model sonnet, reason HIGHEST_TASK_MID; diff 3c9cbc2d..9eb5c0db). AC1-AC5 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Reviewer re-ran e2e-driver-sessions, e2e-driver, e2e-dry-run, e2e-round-log 159 pass 0 fail, typecheck clean (.harness/evidence/M63zzd-review.log); no existing expect line changed, six fixture lines only add fix_kind under the owner's class-level OK.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-07 from owner direction in chat (not the FR141 plan-fix session). 5 criteria; shape OK (the driver run through runDriver is the entry point, as the M63zs driver tests); signals none; one outcome, not split.
- Owner stop named in the Outcome: fixture lines in e2e-driver.test.ts need fix_kind added (no expect line changes); ask for one class-level OK before building the driver change.
- milestones.md is about 3500 lines (over 400): archive older settled detail as T0 at the start of this milestone, as M63zzc T0 did.
- Flaky existing test: e2e-driver.test.ts 'a session past its (short) time limit is killed and not finished' (300 ms limit) failed once under load for the T1 and T3 workers (ENOENT on a sleep-pids file) and passed on re-run; verifier ran it 3/3 at baseline 3c9cbc2d and 3/3 on the branch. Not caused by this milestone's diff (session code untouched); a separate fix if it recurs.

