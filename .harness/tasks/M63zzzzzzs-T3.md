TASK — M63zzzzzzs T3: structure tests for the task-question card's confirm, refresh and reset wiring

Tier: Cheap (haiku). Routing: { tier: Cheap, model: haiku, reason_code: BOUNDED_LOW_RISK, detail: "test-only additions; the assertions are stated below" }

Goal:
Add source-text structure assertions to mobile/src/app-routing/jobsScreens.structure.test.ts that pin the job page's task-question wiring built in T2 (commit 0a1c0da3). Test-only: no production file changes.

Relevant Requirements:
FR256 (1), (4) — .harness/requirements.md lines 5605-5621.

Acceptance Criteria (each a new `it` inside the existing `describe("job/[id].tsx task question card (FR256)", ...)` block, using the file's `src("app/job/[id].tsx")` text `s`):
- AC2: the Send onPress goes through the shared confirm flow: the source slice between `testID="job-task-question-option-` and `testID="job-task-question-send"` contains `runConfirmable(async (c) =>` and `sendTaskAnswer(clientRef.current, job.id, pickedOption, c)`.
- AC2: runConfirmable's confirm path is the same as the package card's: the source contains `Alert.alert("Are you sure?", result.message` and `void call(true).then(` (once, inside runConfirmable), and the package Allow button still calls `runConfirmable((c) => allowPackage(clientRef.current, job.id, c))`.
- AC4: a failure carrying a reloaded job is shown with both the message and the job: the source contains a `showFailure` function whose body (slice from `const showFailure` to the next `};`) contains `setActionError(r.message)` and `setJob(r.job)`; and the source between `const runConfirmable` and `const handleThrowAway` calls `showFailure(` at least twice (first call and confirmed retry).
- AC1: the picked option resets when a new question arrives: the source contains `setPickedOption(null);` inside a `useEffect` whose dependency list is `[questionAskedAt]`, and `const questionAskedAt = job?.task_question?.at;`.
- AC1: the hooks for the card come before the page's first early return: `s.indexOf("const [pickedOption, setPickedOption]")` is less than `s.indexOf("if (deletedMessage !== null) {")`.

If any assertion fails against the current source, do NOT change the production file: return FAIL with the failing assertion and the relevant source lines.

Relevant Files:
- mobile/src/app/job/[id].tsx (read only)
- mobile/src/app-routing/jobsScreens.structure.test.ts

Files Allowed To Change:
- mobile/src/app-routing/jobsScreens.structure.test.ts (new tests only)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour.
- Do not change or delete ANY existing `expect` line; only add new `it` cases.
- Never git stash, never commit.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/app-routing/jobsScreens.structure.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (pass/fail counts)
- Test result
- Unresolved issues
