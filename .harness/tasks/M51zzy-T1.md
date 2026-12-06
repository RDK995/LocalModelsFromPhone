TASK — M51zzy T1

Tier: Mid (model sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — record audit over git history; an omission is easy to miss and costly later (the list governs which test edits are allowed), so not Cheap.

Goal:
The Decisions entry "Owner-approved edits to existing tests" in .harness/requirements.md (bullet starting at line ~2472) lists every owner-approved existing-test edit by commit, and a git-history audit of the batch M51zzt-M51zzx proves no other edit to a pre-existing test file was made.

Relevant Requirements:
- AC83 (.harness/requirements.md; find with `grep -n 'AC83' .harness/requirements.md`).
- AC62 (it points to this list).

Acceptance Criteria:
- M51zzy-AC1: The Decisions entry "Owner-approved edits to existing tests" in .harness/requirements.md lists every owner-approved existing-test edit: AC62's two (2c0229c), M51zzm 70747ac, M51zzq dee35a4, M51zzr 05a1b47 and a8a41cf, M51zzs 7918ad5, and every edit made under the 2026-10-24 standing OK in M51zzt-M51zzx, each by commit; `git log` over the batch shows no other existing-test edit.

Relevant Files:
- .harness/requirements.md — the Decisions bullet "Owner-approved edits to existing tests" (~lines 2472-2486). It already names M51zzt 7daac4d, M51zzu 8e39a0c, M51zzv ecd42d9, M51zzw c124d2e. Nothing for M51zzx yet.
- Batch range: 712a7a7 (M51zzt baseline) .. 8fe67d6 (M51zzx DONE). Milestone boundaries: M51zzt 712a7a7..8cdfeaa, M51zzu ..27e8b99, M51zzv ..015524c, M51zzw ..fd6dd28, M51zzx fd6dd28..8fe67d6.
- .harness/archive/M51zzt.md .. M51zzv.md and .harness/milestones.md sections "## M51zzw" / "## M51zzx" (their Evidence lines mention any existing-test edits) — read only.

Files Allowed To Change:
- .harness/requirements.md (only the "Owner-approved edits to existing tests" Decisions bullet)
- .harness/evidence/M51zzy/T1-test-edits.md (new; the audit table)

Constraints:
- Do not change any code or test file. Do not change any other part of requirements.md.
- Method: for every commit in 712a7a7..8fe67d6, list test files (`*.test.ts`, `*.test.tsx`, `test_*.py`, files under test fixture dirs used by tests) that were Modified, Deleted or Renamed AND existed at 712a7a7 (`git log --name-status --format='%h %s' 712a7a7..8fe67d6`, then `git cat-file -e 712a7a7:<path>`). Added (A) files and files first created inside the batch are new tests, not existing-test edits — but a file created in the batch and later edited in the batch is not "pre-existing"; note such cases separately.
- For each pre-existing-test edit, check whether a test assertion/fixture actually changed versus only new tests appended (an edit that only ADDS new `it`/`test` blocks is not an edit of an existing test; inspect `git show <sha> -- <path>`). Classify each as: ADD_ONLY, or EXISTING_TEST_EDITED (name the test).
- Write .harness/evidence/M51zzy/T1-test-edits.md: a table commit | milestone | file | classification | listed in Decisions? ; then a conclusion line.
- If an EXISTING_TEST_EDITED commit is already in the Decisions bullet, fine. If one is missing and the milestone's own record (archive/milestones Evidence) shows it was made under the 2026-10-24 standing OK, add it to the bullet in the same style ("M51zzX <sha> (`file` test name: what changed, why under FR...)"). If any edit is neither listed nor recorded as under the standing OK or an owner OK, do NOT add it — report it under Unresolved issues (that is an owner decision).
- If no M51zzx existing-test edit exists, add a short clause to the bullet stating it, e.g. "M51zzx: none (only new tests added in m51-live-jobs.test.ts, 1a9f7a4)." so the list is complete for M51zzt-M51zzx.
- Keep the earlier fixed entries (AC62 2c0229c, M51zzm 70747ac, M51zzq dee35a4, M51zzr 05a1b47 a8a41cf, M51zzs 7918ad5) present and unchanged.

Tests:
git log --name-status --format='%h %s' 712a7a7..8fe67d6 -- '*.test.ts' '*.test.tsx' '*test_*.py' ; sed -n '/Owner-approved edits to existing tests/,/Any other existing-test edit/p' .harness/requirements.md

Return:
- Summary
- Files changed
- Tests run
- Test result (PASS when every EXISTING_TEST_EDITED commit in the range is listed by sha, and the earlier fixed entries are present)
- Unresolved issues
