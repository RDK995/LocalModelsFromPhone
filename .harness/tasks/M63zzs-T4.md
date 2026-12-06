TASK  M63zzs-T4 — The 14-entry menu test becomes a prefix check (owner OK, commit db89c322) (FR165 (4); AC163 (e), (f))

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "one owner-approved assertion change in one test, exact text stated below"

Goal:
In server/src/jobs/checkMenu.test.ts, test "has the 14 first-menu entries in order, found by language" (around lines 17-38), the last assertion is
  expect(TYPESCRIPT_MENU.map((e) => `${e.keyword} ${e.phrase}`)).toEqual([ <14 phrases> ]);
It fails now because 15 new entries were appended to TYPESCRIPT_MENU (correct, intended). Change ONLY that assertion so it checks that the FIRST 14 entries are exactly those 14 phrases, unchanged and in order, with more entries allowed after them:
  expect(TYPESCRIPT_MENU.slice(0, 14).map((e) => `${e.keyword} ${e.phrase}`)).toEqual([ <the same 14 phrases, untouched> ]);
and add one line after it:
  expect(TYPESCRIPT_MENU.length).toBeGreaterThanOrEqual(14);
Optionally rename the test title to "has the 14 first-menu entries first, in order, found by language". Leave the 14 phrase strings, their order, and the four other expect lines (menuFor toBe TYPESCRIPT_MENU, python undefined x2, MENU_STEP_FILE) exactly as they are.

Relevant Requirements:
FR165 (4) (.harness/requirements.md lines 2450-2471); owner approval recorded in .harness/milestones.md M63zzs Follow-ups ("Owner OK 2026-11-08 ... prefix check").

Relevant Files:
- server/src/jobs/checkMenu.test.ts (the only file to edit)
- server/src/jobs/checkMenu.ts (READ ONLY; TYPESCRIPT_MENU)

Files Allowed To Change:
- server/src/jobs/checkMenu.test.ts (only the one assertion described, plus optional title)

Constraints:
- No other test or expect line changes. No production code changes.
- No network needed. Never run git stash/reset/checkout/restore/clean, never push, never switch branch (stay on m63zzs-page-json-function-checks). Do not commit. Do not touch .harness/evidence. Never use launchctl or restart com.harness.server. No polling loops or sleeps; run commands once in the foreground. Never copy tokens anywhere.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/checkMenu.test.ts && bun run typecheck
(Expected: all checkMenu.test.ts tests pass, 0 fail; typecheck exit 0.)

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Unresolved issues
