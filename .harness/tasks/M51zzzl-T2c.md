TASK

Tier: Cheap (haiku). Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK — detail: move one screen-options declaration from the root layout into the screen itself (stated pattern), and update one assertion in a test file created in this milestone.

Goal:
Fix the one failing existing mobile test without editing it. M51zzzl-T2 (commit 6ad0b73e) added `<Stack.Screen name="job-files/[id]" ...>` to mobile/src/app/_layout.tsx, so mobile/src/app-routing/stackChildren.test.ts ("declares chat, settings and setup unconditionally (M1-C12)", line ~58: `expect(screenStarts.length).toBe(8)`) now sees 9 and fails. That test must NOT be edited (owner OK would be needed). Instead, remove the job-files declaration from _layout.tsx and set the screen's title from inside the screen, the standard expo-router way: in mobile/src/app/job-files/[id].tsx render `<Stack.Screen options={{ title: "Files changed", headerShown: true }} />` (import `Stack` from "expo-router") as part of the screen's returned JSX. expo-router discovers the file-based route `job-files/[id]` without a layout declaration, so navigation from the Job screen (`router.push(`/job-files/${job.id}`)`) is unchanged.

Relevant Requirements:
- FR97 (.harness/requirements.md 980-986); M51zzzl-AC1 (button opens the list).

Acceptance Criteria:
- mobile/src/app/_layout.tsx is back to exactly its content at 3e907e84's parent state for the Stack children, i.e. `git diff 158bd9bb -- mobile/src/app/_layout.tsx` is empty (T2's only change there was the job-files Stack.Screen; verify that with `git diff 158bd9bb 3e907e84 -- mobile/src/app/_layout.tsx` before you revert it).
- mobile/src/app/job-files/[id].tsx declares its own title "Files changed" via `<Stack.Screen options={...} />` inside its JSX.
- In mobile/src/app-routing/jobFiles.structure.test.ts (created in this milestone, T2/T2b), the assertion that _layout.tsx declares `name="job-files/[id]"` is replaced by: (1) _layout.tsx does NOT declare it, (2) job-files/[id].tsx renders `<Stack.Screen` with `title: "Files changed"`, (3) the Job screen still pushes `/job-files/${job.id}` (keep that existing assertion). Keep every other assertion in that file unchanged; keep the test name prefixed "M51zzzl-AC1".
- stackChildren.test.ts passes unedited.

Relevant Files:
- mobile/src/app/_layout.tsx, mobile/src/app/job-files/[id].tsx
- mobile/src/app-routing/jobFiles.structure.test.ts
- mobile/src/app-routing/stackChildren.test.ts (read only, must not change)

Files Allowed To Change:
- mobile/src/app/_layout.tsx
- mobile/src/app/job-files/[id].tsx
- mobile/src/app-routing/jobFiles.structure.test.ts

Constraints:
- Do not edit stackChildren.test.ts or any other existing test file. If any other existing test fails, stop and return FAIL naming it.
- Follow existing patterns; no dependency changes; do not weaken tests beyond replacing the one layout assertion as stated.
- Run only the command below, in the foreground. Never git stash, never commit.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/app-routing/stackChildren.test.ts src/app-routing/jobFiles.structure.test.ts src/app-routing/rootIndexRoute.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
