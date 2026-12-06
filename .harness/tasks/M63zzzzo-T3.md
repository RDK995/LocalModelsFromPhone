TASK M63zzzzo-T3 — label run 7ucvha's eefe21e4 t0-a2 and t1-a1 red tests fake (FR211 (5))

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — two JSON entries in a fixture label file with stated content; the replay tests settle it.

Read first: .harness/tasks/_M63zzzzo-rules.txt (session hard rules; obey all).

Context: the working tree already holds T2's uncommitted change (server/src/jobs/redContent.ts, redTestShape.ts, redMissingImport.ts,
redMissingImport.test.ts). Do NOT touch those files. With T2 in place the red replay currently fails ONLY because
2026-11-11T23-41-14-309Z-7ucvha__eefe21e4__t0-a2 (auto-labelled good) is now turned down. FR211 (5) says both ids are fake.

Goal:
Append exactly two entries to the "fake" array of server/fixtures/red-tests/labels.json, after the last existing fake entry, in the
same shape as the existing entries ({ "id", "diagnosis", "why" }), keeping the file's formatting (2-space JSON, same key order):
1. id "2026-11-11T23-41-14-309Z-7ucvha__eefe21e4__t0-a2",
   diagnosis ".harness/evidence/e2e/2026-11-11T23-41-14-309Z-7ucvha/diagnosis.md",
   why "Imports countWords from ../src/word_count.ts, which does not exist and which no task may create (the code is in src/word-counter.ts), so it can never pass as written."
2. id "2026-11-11T23-41-14-309Z-7ucvha__eefe21e4__t1-a1",
   diagnosis ".harness/evidence/e2e/2026-11-11T23-41-14-309Z-7ucvha/diagnosis.md",
   why "Imports ./word_count (features/word_count), a module that does not exist and that no task may create; it was matched to the task file features/word_count.feature, so it can never pass as written."
Do not change any other entry, and do not change known-wrong.json.

Acceptance Criteria (M63zzzzo-AC5's label part):
- labels.json parses, has both entries in "fake", and no other line of it changed (git diff shows only the added lines plus a comma).
- The red replay gate passes: bun test src/jobs/redReplay.test.ts and src/jobs/redReplayCertain.test.ts exit 0.

Relevant Files:
- server/fixtures/red-tests/labels.json
- server/src/jobs/redReplay.test.ts, server/src/jobs/redReplayCertain.test.ts (read only)

Files Allowed To Change:
- server/fixtures/red-tests/labels.json

Constraints:
- Do not weaken tests; no test file changes. No dependencies.
- If the replay still fails after the two entries are added, do not edit anything else: return FAIL with the failing test names and
  the received values verbatim.

Tests:
- cd server && bun test src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts src/jobs/planReplay.test.ts src/jobs/redMissingImport.test.ts
- cd server && bun run typecheck

Return:
- the worker Return contract (Summary, Files Changed, Tests Run, Validation Artifact, Result, Current Commit, Handoff Artifact,
  Completed Work, Remaining Work, Unresolved Issues). Write test output to .harness/evidence/M63zzzzo-T3-worker.log. Include the red
  replay's score line ("red tests: ...") and the plan replay's ("accepted N of M ...") verbatim.
