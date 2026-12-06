TASK

Tier: Cheap (haiku). Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK — detail: one structure-test case written from an assertion this packet states, in a new test file from T1.

Goal:
Add one test case proving the Job screen's settings button (the header, with its menu/settings entry, supplied by the root layout) is unchanged by FR92: the Job screen sets no header options of its own, and the root layout's `job/[id]` entry is still exactly title "Job" with the header shown.

Relevant Requirements:
FR92 (.harness/requirements.md 935-948): "... Scenario approval and the settings button are unchanged."
- M51zzze-AC4 (clause): "... and scenario approval and the settings button are unchanged."

Acceptance Criteria:
- A new `it("M51zzze-AC4: leaves the settings button unchanged", ...)` in mobile/src/app-routing/jobQuestionFlow.structure.test.ts asserting:
  1. the source of mobile/src/app/job/[id].tsx (the file's existing `s` variable / `src(...)` helper) contains none of: "setOptions", "headerRight", "headerLeft", "Stack.Screen", "HeaderMenu", "navigation.setOptions";
  2. the source of mobile/src/app/_layout.tsx contains a `<Stack.Screen` whose `name="job/[id]"` is followed by options `title: "Job"` and `headerShown: true` (use a regex like /name="job\/\[id\]"\s*options=\{\{\s*title: "Job",\s*headerShown: true,\s*\}\}/).
- The test passes against the current code (it documents existing behaviour; no source change).

Relevant Files:
- mobile/src/app-routing/jobQuestionFlow.structure.test.ts (add the case inside its existing describe, reuse its `src` helper)
- mobile/src/app/_layout.tsx (lines ~100-106), mobile/src/app/job/[id].tsx (read only)

Files Allowed To Change:
- mobile/src/app-routing/jobQuestionFlow.structure.test.ts

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests; do not change any other case in the file.
- Do not edit any source file or any other test file. Never git stash, never commit.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/app-routing/jobQuestionFlow.structure.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
