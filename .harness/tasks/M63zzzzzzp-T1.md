TASK (M63zzzzzzp T1, Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION: a new pure source-rewrite module modelled on redRootRender.ts plus two RED_RULES rows and their wiring; ordinary implementation with a clear test oracle)

Read first: .harness/tasks/_M63zzzzzzp-rules.txt (standing constraints; breaking one is a failed attempt).

Goal:
At the red stage, a floating `@testing-library/user-event` call in a JS/TS red test is awaited (and its enclosing test()/it() callback made async) before the test is locked; when that cannot be done for sure the test is turned down with a fixed reason.

Relevant Requirements:
FR253 (1) and (4) — read .harness/requirements.md from line 5491 (the FR253 entry) and AC252 at line 7522. Milestone M63zzzzzzp Outcome in .harness/milestones.md (line ~4420), fix item (1).
Diagnosis: .harness/evidence/e2e/2026-11-18T04-37-26-380Z-1j656t/diagnosis.md (lines 11, 20, 30).

Acceptance Criteria (verbatim from the milestone):
- M63zzzzzzp-AC1: Await user-event calls at red: this run's attempt-1 red test (fixture 2026-11-18T04-37-26-380Z-1j656t__fa18533d__t0-a1) is rewritten by redContent so both `user.click(button)` calls are awaited inside async test callbacks, a red_test_paths_corrected event from row user-event-awaited is recorded and the worker told in one sentence, and its click tests pass with model call 9's App.tsx; the already-awaited fixture 2026-11-09T20-40-12-856Z-44zbdm__eaf552a4__t0-a3 and tests not importing user-event are unchanged; a call inside a nested non-async helper is turned down at red by row user-event-uncertain (AC252, FR253 (1), (4)).

Required design (decided):
- New module server/src/jobs/redUserEvent.ts, pure (no file system), modelled on server/src/jobs/redRootRender.ts (reuse its comment/string-aware scanning approach; you may export codeMask from redRootRender.ts and import it rather than copy it). Export e.g. `awaitUserEvents(source: string): { source: string; awaited: string[]; uncertain: string | null }` ("line N" per awaited call, like RootRenderResult).
  - Only acts when the file imports from "@testing-library/user-event" (default import e.g. `userEvent`, or namespace import). Otherwise returns source unchanged, awaited [], uncertain null.
  - Receivers: any identifier assigned from `<import>.setup(...)` (e.g. `const user = userEvent.setup()`), and the default/namespace import name itself.
  - Methods (v14): click, dblClick, tripleClick, type, keyboard, clear, selectOptions, deselectOptions, upload, hover, unhover, tab, paste, pointer.
  - A call statement `<receiver>.<method>(` that is not already preceded by `await` or `return` gets `await ` inserted; the enclosing test()/it() callback (arrow or function) gets `async` if it is not already async.
  - Uncertain (rewrite NOTHING, return uncertain reason) when such a call sits inside a nested non-async function other than the test callback, or the enclosing test()/it() callback cannot be found.
- server/src/jobs/redRules.ts: add RED_RULES rows "user-event-awaited" (repair, content stage, module "redContent", event red_test_paths_corrected via ruleReason, feedback exactly "user-event calls return promises; they were awaited") and "user-event-uncertain" (reject, fixed reason), placed next to "root-render-wrapped" (~line 670) and following its exact row shape (redRules.test.ts checks row shape — it must pass unchanged). In redContentCheck (~1527), apply awaitUserEvents right after wrapRootRenders (~1578), the same way roots are handled: rewritten source carried forward, a new result field (e.g. `userEventsAwaited?: string[]`), uncertain -> turned down with the user-event-uncertain reason.
- server/src/jobs/jobs.ts: next to the root-render-wrapped event (~5820) push a red_test_paths_corrected event with ruleReason("user-event-awaited", ...); add `${red.userEventsAwaited?.length ? `\n${ruleFeedback("user-event-awaited")}` : ""}` to the red-held feedback chain at ~4565 after the root-render-wrapped part. Touch nothing else in jobs.ts.
- server/src/jobs/taskRedGreen.ts: carry the new field in `added` (~165-177) exactly as rootRendersWrapped is carried.
- NOT a KNOWN_REPAIRS entry; knownRepairs.ts untouched.

Tests (new file server/src/jobs/redUserEvent.test.ts; red first):
 (a) the fixture server/fixtures/red-tests/tests/2026-11-18T04-37-26-380Z-1j656t__fa18533d__t0-a1.json `text`: both `user.click(button)` calls become `await user.click(button)` and their test callbacks become async; awaited has 2 entries; other tests in the file untouched.
 (b) through redContentCheck (see how redRootRender.test.ts calls it, ~line 64-96): the fixture passes the content check, the result carries the awaited list and the rewritten source.
 (c) the fixture 2026-11-09T20-40-12-856Z-44zbdm__eaf552a4__t0-a3 text is returned byte-identical with awaited []; a test file with no user-event import is returned byte-identical.
 (d) a call inside a nested non-async helper (e.g. `function clickIt() { user.click(b); }` inside a test) -> uncertain, nothing rewritten; through redContentCheck it is turned down with the user-event-uncertain fixed reason.
 (e) ruleFeedback("user-event-awaited") is exactly the sentence above; ruleReason("user-event-awaited", 1, "src/App.test.tsx", [...]) names task, file and count (match the root render texts tests ~98-105).
 (f) behavioural proof: in a temporary project (look for how other server tests build a bun + happy-dom + @testing-library project, e.g. server/src/jobs/rtlCleanupFixture.test.ts or redIsolationFixture.test.ts; reuse their helper/pattern), write the REWRITTEN fixture test as src/App.test.tsx plus model call 9's src/App.tsx, run `bun test`, and the two click tests pass (and show that the un-rewritten text fails them, if cheap). Model call 9's App.tsx: find it in .harness/evidence/e2e/2026-11-18T04-37-26-380Z-1j656t/real-server.jsonl (or jobs/fa18533d-ab3c-46f0-9327-9eb23b7d3994.json); copy only the App.tsx source into the test as a string constant. If you cannot find call 9, use a minimal App matching diagnosis line 11 (Submit button whose onClick sets state and renders `<p>Success!</p>`) and say so in your return.

Relevant Files:
- server/src/jobs/redRootRender.ts, server/src/jobs/redRootRender.test.ts (pattern)
- server/src/jobs/redRules.ts (RED_RULES ~623-760, redContentCheck ~1527-1600)
- server/src/jobs/jobs.ts (~4565, ~5810-5830 only)
- server/src/jobs/taskRedGreen.ts (~70, ~165-177)

Files Allowed To Change:
- server/src/jobs/redUserEvent.ts (new)
- server/src/jobs/redUserEvent.test.ts (new)
- server/src/jobs/redRootRender.ts (only to export codeMask, no behaviour change)
- server/src/jobs/redRules.ts
- server/src/jobs/jobs.ts (the two places above only)
- server/src/jobs/taskRedGreen.ts

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies in server/package.json.
- Do not weaken tests. No existing expect line changes. Do not edit any fixture.
- See .harness/tasks/_M63zzzzzzp-rules.txt.

Tests:
cd server && bun test src/jobs/redUserEvent.test.ts src/jobs/redRootRender.test.ts src/jobs/redRules.test.ts src/jobs/knownRepairs.test.ts src/jobs/redContent.test.ts
(also, once at the end: cd server && bun run typecheck ; cd server && bun test src/jobs/gateCorpus.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts ; cd server && bun test src/http/jobsRedGreen.test.ts)

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
