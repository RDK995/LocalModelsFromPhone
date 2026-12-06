TASK (M63zzzzzzq T4, Cheap / haiku, reason_code BOUNDED_LOW_RISK: add one hand label to a JSON label file; the red replay test settles it)

Read first: .harness/tasks/_M63zzzzzzq-rules.txt. Exception to its fixture rule for this task only: you may edit server/fixtures/red-tests/labels.json as described below, and nothing else under server/fixtures/.

Goal:
The red-test replay gate (`cd server && bun test src/jobs/redReplay.test.ts`) fails on one test, "replays every committed red test and gets none wrong outside known-wrong.json" (redReplay.test.ts:26), because this run's committed red fixture
server/fixtures/red-tests/tests/2026-11-18T06-10-34-812Z-p4x11z__13ab00a1__t1-a1.json
carries auto_label "good" while its text is a fake red test: it is meant to test src/main.tsx but never imports it; it renders ./App and ends in the placeholder `expect(false).toBe(true)`, so it can never pass. The replay correctly turns it down ("src/main.test.tsx does not use src/main.tsx"). labels.json takes priority over auto_label (server/src/jobs/redReplay.ts ~42), so labelling it fake there is the fix. Do not add it to known-wrong.json (that list only ever shrinks).

Relevant Requirements:
FR186 (2): fake tests are hand-labelled in the committed labels file with a diagnosis path. FR254 / AC253: this run's red-test fixtures are committed and the red replay passes.

Acceptance Criteria:
- M63zzzzzzq-AC3 (part): this run's red-test fixture is committed and the red replay passes.

Exact change:
Append to the "fake" array of server/fixtures/red-tests/labels.json (keep existing entries, order and 2-space-or-existing formatting unchanged) one entry:
{ "id": "2026-11-18T06-10-34-812Z-p4x11z__13ab00a1__t1-a1",
  "diagnosis": ".harness/evidence/e2e/2026-11-18T06-10-34-812Z-p4x11z/diagnosis.md",
  "why": "src/main.test.tsx for task file src/main.tsx never imports it: it renders ./App and ends in the placeholder expect(false).toBe(true), so it can never pass; accepted live and auto-labelled good, labelled fake by hand at M63zzzzzzq." }
Match the file's existing JSON style exactly (check how other entries are formatted first).
No red-test (RED) stage is needed: the failing test already exists and fails now; confirm it fails before your edit and passes after.

Relevant Files:
- server/fixtures/red-tests/labels.json, server/src/jobs/redReplay.ts (read only), server/src/jobs/redReplay.test.ts (read only)

Files Allowed To Change:
- server/fixtures/red-tests/labels.json

Constraints:
- No other file changes. No test file changes. known-wrong.json unchanged. The fixture file itself unchanged.

Tests:
cd server && bun test src/jobs/redReplay.test.ts src/jobs/planReplay.test.ts scripts/red-test-collect.test.ts

Return:
- Summary
- Files changed
- Tests run (with counts, before and after)
- Test result
- Unresolved issues
