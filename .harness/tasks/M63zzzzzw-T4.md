TASK M63zzzzzw-T4  (tier: Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: one test for an existing branch, assertion stated below; no production change expected)

Read first: /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzw-rules.txt (session rules; follow exactly).
Already done: T1 (454e946b) matcher-message repair; T2 (ded842ef) typecheck gate in checkRedStage (server/src/jobs/taskRedGreen.ts,
new optional input typecheckFile, rule typecheck-failed); T3 (97f05ad5) green send-back.

Goal:
Close the gap left by T2: the typecheck gate's TIMEOUT branch has no test. FR239 (1) says: "A timeout is recorded as a red run and
does not reject." Find the gate in checkRedStage (grep typecheckFile / typecheck-failed in server/src/jobs/taskRedGreen.ts) and the
existing unit tests T2 added for it (grep -l typecheckFile server/src/jobs/*.test.ts). Add ONE new test file that calls checkRedStage
with a typecheckFile command that times out (use the same timeout mechanism the gate uses — e.g. a command such as `sleep 30` with
whatever timeout input/default the code reads; read how the gate detects a timeout and trigger exactly that, keeping the test under
~15 s) on a red test that would otherwise be accepted, and asserts:
  1. the red stage is NOT rejected with typecheck-failed (the result is the same accept/outcome as with no typecheck command, given
     the rest of the red checks pass), and
  2. a red check/run for the typecheck is recorded as the code records it for a timeout (assert whatever field the gate sets on a
     timeout — read the code; e.g. a "red" check entry marked timed out).
If the code's timeout behaviour does NOT match FR239 (1) (a timeout rejects, or nothing is recorded), do not change production code:
return FAIL naming the line and what it does.

Red -> Green: this tests existing code, so the test should pass at once; to show it can fail, temporarily invert one assertion,
run it, see it fail, restore it, and say so in your return.

Relevant Requirements: FR239 (1); AC238. Milestone criterion M63zzzzzw-AC2.

Acceptance Criteria:
- New file server/src/jobs/redTypecheckGateTimeout.test.ts passes, asserting (1) and (2) above.
- GR and TC pass. No other file changed.

Files Allowed To Change:
- server/src/jobs/redTypecheckGateTimeout.test.ts (new)

Constraints: no production change, no existing test edited, no dependency.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/redTypecheckGateTimeout.test.ts
then GR and TC (from the rules file).

Return:
- Summary
- Files changed
- Tests run (each command, pass/fail counts)
- Test result
- Unresolved issues
