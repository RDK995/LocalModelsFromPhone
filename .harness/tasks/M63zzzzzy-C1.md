TASK M63zzzzzy-C1  (tier: Top, model opus, reason_code AMBIGUOUS, detail: unclear-root-cause bug; a pre-existing focused test fails and the cause is only suspected (M63zzzzzw T2 red typecheck gate), so the fix may be in code or may show the test checks replaced behaviour)

Read first: /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzy-rules.txt (session rules; follow exactly).

Finding: Cycle 1 review F1 (IMPORTANT), report /Users/ryankenny/Projects/CodingHarnessv2/.harness/reviews/M63zzzzzy-cycle1.md (read it).
server/src/http/jobsRedPartlyDone.test.ts "M63zzzzzq-AC2 (b): the already-done check fails at typecheck, so the red is turned
down as today with the first failing line added" (~line 154-170) fails: line ~158 expects the first check_failed detail containing
"passed before any code was written" to be `task 2: ${AT_ONCE_TEXT}` and receives undefined. It also fails at Baseline 4280aeb7
(so this milestone's FR241 change is not the cause). Suspected, unconfirmed: M63zzzzzw T2 (commit ded842ef, "red test typechecked
before lock"; red typecheck gate, server/src/jobs/redRules.ts / redTypecheckGate / jobs.ts red stage), which may now catch the test's
TS2322 type error earlier with a different send-back, so the "passed at once" turn-down never happens.

Goal:
1. Diagnose, with evidence (event list / check_failed details the job actually records in this test; `git log`/`git show` of the
   responsible commit; the requirement text for both behaviours), why the test fails now. Name the commit and code path.
2. Decide which case holds:
   (A) a genuine regression: a later change broke behaviour that is still required (FR233 / M63zzzzzq-AC2 (b) still holds and is
       not superseded by a later requirement). Then fix it in production code (smallest change), so the test passes with its
       assertions unchanged, without breaking the later milestone's tests (M63zzzzzw: jobsRedTypecheckGate, jobsRedMatcherMessage,
       jobsRedEditCheck, redTypecheckGate, redMatcherMessage tests).
   (B) the test checks exactly an old behaviour that a later agreed requirement replaced (quote both requirement texts from
       .harness/requirements.md with line numbers). Then change NOTHING and return BLOCKED with the diagnosis: changing an
       expect line is the owner's call.
   (C) the test itself is broken by its set-up (not its assertions), e.g. a fake-reply sequence that no longer lines up because the
       server now makes an extra model call. A set-up-only fix (reply list, fixture) with NO expect line changed is allowed only if
       it is plainly the same scenario; say exactly what changed and why. If in doubt, treat as (B).
Red -> Green: the failing test is the red. Confirm it fails first (run it once), then fix.

Acceptance Criteria:
- (A)/(C): `bun test src/http/jobsRedPartlyDone.test.ts` all pass; V1 group passes in full; no expect line existing at Baseline
  changed in any file (`git diff 4280aeb7 -- server/src '*.test.ts'` shows no changed/removed `expect` line); the M63zzzzzw tests
  listed below pass; GR and TC pass; no prompt text, schema or validatePlan change.
- (B): no file changed; BLOCKED return with the diagnosis and both requirement quotes.

Relevant Files:
- server/src/http/jobsRedPartlyDone.test.ts (the failing test; read)
- server/src/jobs/jobs.ts (red stage, checkRed already-done path ~5094-5170)
- server/src/jobs/redRules.ts and the red typecheck gate code M63zzzzzw added (find via `git show --stat ded842ef 644ddcd3`)
- .harness/requirements.md (FR233 and the FR M63zzzzzw owns; grep for "FR233" and for M63zzzzzw in .harness/archive/M63zzzzzw.md)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/redRules.ts
- the red typecheck gate source file(s) M63zzzzzw added under server/src/jobs/ (production code only; name them in your return)
- server/src/http/jobsRedPartlyDone.test.ts ONLY for case (C) set-up, never an expect line
No other file.

Constraints: follow existing patterns; no unrelated behaviour change; no new dependencies; do not weaken tests; no prompt/schema change.

Tests (cd /Users/ryankenny/Projects/CodingHarnessv2/server, each its own foreground call):
- bun test src/http/jobsRedPartlyDone.test.ts
- V1 (from the rules file)
- bun test src/http/jobsRedTypecheckGate.test.ts src/http/jobsRedMatcherMessage.test.ts src/http/jobsRedEditCheck.test.ts src/http/jobsRedAlreadyDoneServerFiles.test.ts src/http/jobsRedInstallCarryOver.test.ts
- bun test src/jobs/redTypecheckGate.test.ts src/jobs/redMatcherMessage.test.ts src/jobs/redEditCheck.test.ts src/jobs/redContent.test.ts
- GR, TC (from the rules file)
(If a named test file does not exist, say so and skip it; do not invent one.)

Return: Summary (diagnosis, case A/B/C, evidence); Files changed; Tests run (command, pass/fail counts); Test result (PASS/FAIL/BLOCKED); Unresolved issues.
