TASK M63zzzzs-T2 (tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: one menu entry's blank type plus a step-runs-the-function test against a small project; needs locating the TypeScript step definition and how menu steps are run)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzs-rules.txt first and follow it exactly.

Goal:
FR215 part (2): the TypeScript check-menu entry "I call the function {string} in {string} with {string}" (server/src/jobs/checkMenu.ts ~199-202, `blanks: ["function", "path", "text"]`) takes `value` as its third blank (like the Python entry's `pyvalue`), so `with ""` and `with "   "` fit the menu; the step definition passes the text exactly as written, so the function is called with an empty (or blank) string. Part (1) (harness folders in the plan check) is already done in commit 0289c235; do not touch it.

Relevant Requirements:
- FR215 (2), (3), (4) and AC214 in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (lines ~4309-4347 and ~6100-6106).
- Milestone: /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md, section "## M63zzzzs" (criterion M63zzzzs-AC5 and Follow-ups).

Acceptance Criteria:
- AC5: The TypeScript menu step 'When I call the function "wordCount" in "src/wordCount.ts" with ""' and 'with "   "' fit the menu (checkMenuProposal accepts them — find the function that checks a proposed step against the menu, e.g. in checkMenu.ts, and how existing tests such as src/jobs/checkMenuProposal.test.ts / checkMenuJsonFunction.test.ts call it) and, run against a small project (temp dir with src/wordCount.ts exporting wordCount; follow how an existing test runs a menu step's definition against a project — grep checkMenuJsonFunction.test.ts and other tests that execute step code), call the function with that exact input ("" and "   ") and record its result (e.g. wordCount("") -> 0, and the recorded/compared result matches). The `text` blank still refuses an empty value elsewhere (a checkBlank("text", "") test, or another entry using `text`).
- AC6 (your share): no changed or removed expect line in any existing test file; prompts and schemas unchanged apart from the menu block's wording of this entry's blank type, if the menu shown to the model names blank types (report whether it does and what changed); plan replay keeps every accepted id and red replay gets none wrong outside known-wrong.json (score lines before — run the replay first — and after); typecheck passes.

Stop rule: if making this change requires changing ANY existing expect line (e.g. an existing test asserts this entry's blanks are ["function","path","text"] or that `with ""` is refused), do NOT change it: revert your edits to non-test files for this part, and return BLOCKED with the file:line and the expect line, so the orchestrator drops (2) and records why.

Relevant Files:
- server/src/jobs/checkMenu.ts (menu entry ~199-208; checkBlank "text" ~508, "value" ~556; the step-definition source for this entry — locate it)
- server/src/jobs/checkMenuJsonFunction.test.ts, checkMenuProposal.test.ts, checkMenuBlanks.test.ts (patterns)

Files Allowed To Change:
- server/src/jobs/checkMenu.ts (this entry's blank type and, only if needed, its step definition so the text is passed as written)
- the file holding this entry's TypeScript step definition, if it is not checkMenu.ts (name it in your return)
- server/src/jobs/checkMenuCallEmpty.test.ts (new)

Constraints:
- Only this entry's blank changes; the `text` blank type, checkBlank's rules and every other menu entry unchanged. No new dependencies. Do not weaken tests.
- Red -> Green: write the new test first and see it fail, then implement.

Tests:
- cd server && bun test src/jobs/checkMenuCallEmpty.test.ts src/jobs/checkMenu.test.ts src/jobs/checkMenuBlanks.test.ts src/jobs/checkMenuJsonFunction.test.ts src/jobs/checkMenuProposal.test.ts src/jobs/checkMenuPython.test.ts src/jobs/featurePlanMenu.test.ts src/jobs/featurePlanHarnessFolders.test.ts
- cd server && bun test src/http/featureChecksFixUp.test.ts src/http/featureChecksFixUpPause.test.ts src/http/featureChecksMenu.test.ts src/http/featureChecksPutInMenu.test.ts src/http/featureJobs.test.ts
- cd server && bun test src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts src/jobs/planReplay.test.ts
- cd server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (each command, pass/fail counts)
- Test result
- Replay score/summary lines before and after
- Whether the menu block shown to the model names blank types, and any wording change
- Any edited made-up model answer in an existing test (file:line) — assertions unchanged
- Unresolved issues
- Terminal status: PASS, FAIL, BLOCKED or CONTINUE (with handoff path .harness/tasks/M63zzzzs-T2-handoff.md)
