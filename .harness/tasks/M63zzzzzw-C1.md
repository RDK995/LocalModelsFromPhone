TASK M63zzzzzw-C1   (tier: Mid, model sonnet, reason ORDINARY_IMPLEMENTATION; correction for review cycle 1 finding F1)

Read first: .harness/tasks/_M63zzzzzw-rules.txt (session rules, test groups). All of them apply.

Goal:
Correct review finding F1 in `.harness/reviews/M63zzzzzw-cycle1.md` (read the "Finding 1" section in full). The line numbers in `MatcherMessageChange` (`line`/`endLine`) must be the lines of the test file AS THE MODEL WROTE IT (`input.source` of redContentCheck), not of the source after the earlier content corrections (an added `bun:test` import line, an act wrap, import/path rewrites). Then `redEditRepairs(...).messagesDropped` + `filterRedTypecheck` count the per-edit TS2554 line (tsc run on the file as written) as handled. Built red -> green -> refactor.

Relevant Requirements:
FR239 (2) in .harness/requirements.md (lines 4955-4999; read the (2) part): "redEditRepairs reports the same repair, so the per-edit typecheck says the red check will make it (TS2554 lines on corrected lines handled)". AC238 lines 6897-6901.

Current code (read it; do not trust this summary):
- server/src/jobs/redRules.ts ~289 `MatcherMessageChange` (doc comment says line..endLine are the original source lines -- currently false); ~298 matcherMessageDroppedDetail (event text) and ~303 matcherMessageDroppedFeedback (model feedback) both print `line ${c.line}`; ~1292 `dropMatcherMessages(source)`; ~1413 `redContentCheck` calls `dropMatcherMessages(roots.source)` (roots.source = after addMissingBunTestImports, climbing paths, endings, import corrections, wrapRootRenders).
- server/src/jobs/redEditCheck.ts ~37 `redEditRepairs` (calls redContentCheck on the as-written source and passes r.messagesDropped through); ~73 `filterRedTypecheck` matches `TOO_MANY_ARGS` line numbers against messagesDropped line..endLine.
- server/src/jobs/taskRedGreen.ts ~208 the red typecheck gate (tsc runs on the corrected file; handled = repairsOf(written) union corrected). Must keep working.
- server/src/jobs/jobs.ts ~4092 (red-held feedback) and ~5100 (red_test_paths_corrected event) use the changes.

Required behaviour:
1. `MatcherMessageChange.line`/`endLine` are the as-written (input.source) line numbers of the call, in every case, including when earlier corrections inserted lines above it (no bun:test import in the test, an act wrap adding lines, etc.). The doc comment then is true; reword it if needed.
2. The event detail and the model feedback must be right for the file the model will see next (the corrected file written to disk). If the as-written and corrected numbers can differ, either add a field for the corrected-file line (e.g. `correctedLine`) and have matcherMessageDroppedDetail/matcherMessageDroppedFeedback print that one, or otherwise make the text unambiguous. Do not change any other rule's text, any prompt or schema.
3. Mapping approach is your choice but must be exact, not a guess: e.g. compute `dropMatcherMessages(input.source)` for the as-written numbers and pair it one-to-one (same count, same collapsed `before`/`after`, in order) with the changes on roots.source; or carry a line map through the earlier corrections. If pairing cannot be established for some change, use a deterministic, documented fallback (e.g. shift by the number of lines the earlier corrections added above the call) and cover it with a test.
4. The red gate (taskRedGreen.ts) and redReplay results unchanged.

Acceptance Criteria:
- F1 corrected: for a source with NO bun:test import and `expect(a).toBe(1, "msg");` on as-written line 4 (reviewer's probe in the report), `redEditRepairs(...).messagesDropped[0].line === 4`, and `filterRedTypecheck("src/a.test.ts(4,13): error TS2554: Expected 1 arguments, but got 2.", red)` gives `remaining: []` and a non-null handledLine.
- M63zzzzzw-AC1 still holds: the fixture 2026-11-15T16-47-03-452Z-yf1yca__e5d423bb__t0-a2 still reports the five lines; toHaveProperty / toBe(x, someVariable) untouched; the route event still recorded.
- Event/feedback text names the line the model sees in the corrected file (test it for the no-import case).

Tests:
- Add cases to server/src/jobs/redMatcherMessage.test.ts (added by this milestone; its existing expect lines may stay as they are -- prefer not changing them; if one must change because it asserted the corrected-source number, say so explicitly in your return with the old and new line): the reviewer's no-import probe through redEditRepairs + filterRedTypecheck; a redContentCheck case showing as-written `line` and the corrected-file number in the detail/feedback text.
- Show the new filterRedTypecheck case failing before the fix (red evidence: test name + failing assertion), then passing.
- No existing expect line that existed at db1309f2 changes, in any file.

Relevant Files:
- server/src/jobs/redRules.ts, server/src/jobs/redEditCheck.ts, server/src/jobs/taskRedGreen.ts, server/src/jobs/jobs.ts
- server/src/jobs/redMatcherMessage.test.ts, server/src/http/jobsRedMatcherMessage.test.ts (read; route test must keep passing)

Files Allowed To Change:
- server/src/jobs/redRules.ts
- server/src/jobs/redEditCheck.ts
- server/src/jobs/taskRedGreen.ts (only if needed)
- server/src/jobs/jobs.ts (only if needed)
- server/src/jobs/redMatcherMessage.test.ts

Note: another task (M63zzzzzw-C2) is concurrently editing server/src/http/jobsRedCrash.test.ts (setup try/finally only). Do not touch it; ignore it in your diff.

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. Prompts and schemas unchanged. Never commit; the orchestrator commits.

Tests (from /Users/ryankenny/Projects/CodingHarnessv2/server, each its own foreground call):
bun test src/jobs/redMatcherMessage.test.ts src/jobs/redTypecheckGate.test.ts src/jobs/redTypecheckGateTimeout.test.ts src/jobs/redEditCheck.test.ts src/jobs/redContent.test.ts
bun test src/http/jobsRedMatcherMessage.test.ts src/http/jobsRedTypecheckGate.test.ts src/http/jobsRedEditCheck.test.ts
bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
bun run typecheck

Return:
- Summary
- Files changed
- Tests run (commands, verbatim bun summary lines)
- Test result
- Red evidence (new case failing before the change)
- Interpretations made
- Unresolved issues

Previous Attempt (attempt 3, Mid/sonnet): FAIL on Required behaviour 3 only.
- Built: redRules.ts MatcherMessageChange line/endLine as-written + required correctedLine; exported asWrittenMessageLines pairing dropMatcherMessages(input.source) with corrected-source changes (count, before, after, in order), fallback shifting by total lines added; detail/feedback print correctedLine; redMatcherMessage.test.ts cases (f), (g), (h). These changes are STILL IN THE WORKING TREE (uncommitted); build on them, do not discard them.
- Verifier (.harness/evidence/M63zzzzzw-C1-verifier.log): all four test commands pass (46/0, 7/0, 16/0, typecheck 0); (f), (g) cover F1. But test (h), named as the fallback case, actually takes the PAIRED branch (probe: paired branch taken: true), and the fallback would give the same line there, so no test exercises the fallback.
- Escalated: tier Top (opus), attempt 4.
- Needed now: make (h) (or a new case) genuinely drive the fallback branch -- an input where pairing fails -- and assert a result that differs from what the paired branch would give, or that otherwise proves the fallback ran; verify by temporarily breaking the fallback and seeing the test fail (record that). If the fallback is truly unreachable from redContentCheck, you may instead remove it in favour of a provably exact mapping and say why; either way no untested branch and no mislabelled test. Everything else in the packet still applies; re-run all its Tests.
