# M63zzzzzy cycle 1 review: CHANGES REQUIRED

| Criterion | Result |
|---|---|
| M63zzzzzy-AC1 | PASS (jobs.ts checkRed already-done path passes serverFiles; jobsRedAlreadyDoneServerFiles.test.ts passes) |
| M63zzzzzy-AC2 | PASS (RunContext.allowedInstallFiles seeded per task, cleared on reset; jobsRedInstallCarryOver.test.ts passes incl. control) |
| M63zzzzzy-AC3 | FAIL (no expect line changed, no prompt/schema change, typecheck exit 0; but a focused group has a failing test) |

Re-run: typecheck exit 0; new files + planReplay + redReplay 21 pass 0 fail; packages group (8 files) 56 pass 0 fail; already-done group (4 files) 24 pass 1 fail.

## Finding 1
Severity: IMPORTANT

Problem: jobsRedPartlyDone.test.ts "M63zzzzzq-AC2 (b)" fails in the milestone's own validation group (24 pass, 1 fail). AC3 requires the focused groups to pass.

Evidence: server/src/http/jobsRedPartlyDone.test.ts ~line 158. Re-run by reviewer, fails. The milestone's Follow-ups record it failing at Baseline 4280aeb7 (not re-verified by me), suspected from M63zzzzzw T2.

Why it matters: A failing focused test is a finding whether or not this milestone caused it. AC3 cannot be PASS while it fails, and a red test in the already-done area hides regressions in the code this milestone touched.

Suggested correction: Either fix the regression (or its test setup) in a corrective task, with the owner's OK for any expect-line change, or have the owner explicitly accept the failure and amend AC3 to exclude it, recording that decision. The FR241 code itself needs no change.
