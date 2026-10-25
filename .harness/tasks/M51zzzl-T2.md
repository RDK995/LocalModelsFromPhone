TASK

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION — detail: new expo-router screen plus a gated button on the Job screen, wired to T1's verified logic, with source-structure tests as the oracle.

Goal:
Wire FR97 "Files changed" into the phone's screens using the logic and API calls T1 built (mobile/src/ui/jobChangedFiles.ts, APIClient.getJobFiles/getJobFile): a "Files changed" button on the Job screen for ready_for_sign_off and approved jobs only, opening a new screen that lists the job's changed files with lines added and removed; tapping a file shows the whole file read-only with added lines green, removed lines red at their place, unchanged lines plain, a deleted file all red, and a refusal (non-text, over 5 000 lines, or any other failure) in words.

Relevant Requirements:
- FR97 (.harness/requirements.md 980-986): "On a job that is *ready for sign-off* or *approved*, a "Files changed" button lists the files the job changed with lines added and removed (FR72). Tapping one opens a read-only view of the whole file as on the job's branch, with added lines highlighted green and removed lines shown in red at the place they were removed. A deleted file is shown whole in red. A file the Mac reads as not plain text, or longer than 5 000 lines, is not shown; the screen says why in words. For an *approved* job the file is read from its kept branch (the worktree is gone). Today's in-line diff at sign-off may be replaced by this view."
- AC95 (requirements.md 1702-1706), mobile part.

Acceptance Criteria (prefix test names with the id):
- M51zzzl-AC1: Mobile tests show the Files changed button only on ready_for_sign_off and approved jobs, and that it lists each changed file with its lines added and removed.
- M51zzzl-AC2: Mobile tests show the file view's added lines in green, removed lines in red at their place, unchanged lines plain, a deleted file wholly red, and the refusal wording for a non-text or over-5 000-line file.
(T1 already proved the logic half: gate over all states, rows, colour roles, refusal words — tests in mobile/src/ui/jobChangedFiles.test.ts. This task proves the screens use that logic.)

What to build:
1. mobile/src/app/job/[id].tsx: a "Files changed" TouchableOpacity, testID="job-files-changed", rendered only under `canShowFiles(job)` (import from "@/ui/jobChangedFiles"). Place it so it shows for BOTH ready_for_sign_off and approved — note the existing sign-off section (~667-730, testID="job-signoff") renders only for ready_for_sign_off, so the button must sit outside that gate. Pressing it navigates (expo-router `useRouter().push`, as mobile/src/app/projects.tsx:40/138 does) to the new screen for this job id. Leave the existing in-line sign-off diff (testID signoff-files / signoff-file-*) in place: FR97 says it "may" be replaced, and removing it would require editing existing tests.
2. New screen mobile/src/app/job-files/[id].tsx (expo-router dynamic route; register a Stack.Screen name="job-files/[id]" with title "Files changed", headerShown true, in mobile/src/app/_layout.tsx next to "job/[id]" ~100-106). It:
   - loads via `loadJobFiles(client, id)` and shows each row from `toFileRows` as a tappable item testID={`job-file-row-${row.path}`} showing the path and `row.line` (+added −removed) and its status word; a failure shows the result's message in words (look.danger), testID="job-files-error".
   - tapping a row loads `loadJobFile(client, id, path)` and shows the whole file read-only (a ScrollView of Text lines, monospace style like styles.mono in job/[id].tsx), testID="job-file-view", each line coloured by `toFileViewLines` colorRole: "success" -> look.success, "danger" -> look.danger, "text" -> look.text; a refusal shows the loader's message in words, testID="job-file-refusal". Provide a way back to the list (a "Back to files" button testID="job-file-back", or push a second route — your choice, keep it simple).
   - gets the API client and theme the same way job/[id].tsx does (read how it builds its client — clientRef / token / useLook / font) and copy that pattern; do not invent a new client setup.
3. Tests (new file only): mobile/src/app-routing/jobFiles.structure.test.ts, reading the .tsx sources as mobile/src/app-routing/jobDelete.structure.test.ts does (the screens are not bun-importable). Assert, with test names prefixed M51zzzl-AC1 / M51zzzl-AC2:
   - AC1: job/[id].tsx renders testID="job-files-changed" inside `{canShowFiles(job) && (` and is not inside the ready_for_sign_off-only sign-off block; it navigates to the job-files route; _layout.tsx declares "job-files/[id]"; job-files/[id].tsx calls loadJobFiles and toFileRows and renders job-file-row-${...} with the +/− line; plus, using the real canShowFiles over all 11 JobStates (list as in jobDelete.structure.test.ts), the button shows for exactly ready_for_sign_off and approved.
   - AC2: job-files/[id].tsx calls loadJobFile and toFileViewLines, maps "success" to look.success, "danger" to look.danger, "text" to look.text, renders lines in the order given (a single map over the lines, no sort/filter), renders testID job-file-refusal with the loader's message; plus a behavioural check through the real toFileViewLines/fileRefusalMessage that a deleted file is all "danger" and that ServerError("not_plain_text", NOT_PLAIN_TEXT_MESSAGE) / ServerError("too_long", TOO_LONG_MESSAGE) produce those words.

Relevant Files:
- mobile/src/app/job/[id].tsx (868 lines; sign-off section 667-730; imports 25-90)
- mobile/src/app/_layout.tsx (Stack screens 51-110)
- mobile/src/app/projects.tsx (router push pattern)
- mobile/src/ui/jobChangedFiles.ts (T1; read only), mobile/src/api/client.ts (read only)
- mobile/src/app-routing/jobDelete.structure.test.ts (pattern; read only)

Files Allowed To Change:
- mobile/src/app/job/[id].tsx
- mobile/src/app/job-files/[id].tsx (new)
- mobile/src/app/_layout.tsx
- mobile/src/app-routing/jobFiles.structure.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests.
- Do NOT edit any existing test file. Adding a screen or button may trip an existing structure test (for example one that lists every Stack.Screen or every Job-screen button). If an existing test fails or seems to need a change, stop and return FAIL naming the test and the assertion — the owner must agree before any existing-test edit outside FR93-FR97's replaced behaviour.
- No server change, no shared/api.ts change, no change to mobile/src/ui/jobChangedFiles.ts unless a stated behaviour is missing (explain in Summary), no live action, no restart.
- Do not run the full mobile or server suite; run only the command below, in the foreground (never in the background, never with `&`).
- Never git stash, never commit.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/app-routing/jobFiles.structure.test.ts src/ui/jobChangedFiles.test.ts src/app-routing/jobDelete.structure.test.ts src/app-routing/jobsScreens.structure.test.ts src/app-routing/changeBoxPosition.structure.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
