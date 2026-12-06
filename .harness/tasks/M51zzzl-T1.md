TASK

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION — detail: new phone API calls plus a pure logic module (gate, list rows, file-view line model, refusal wording) with unit tests as the oracle.

Goal:
Give the phone the logic and API calls for FR97 "Files changed": two APIClient methods for the server routes built in M51zzzk, and a pure, bun-testable module mobile/src/ui/jobChangedFiles.ts that decides when the button shows, turns the file list into rows, turns a file view into coloured lines, and turns refusals into words. No screen (.tsx) change in this task — T2 wires the screens.

Relevant Requirements:
- FR97 (.harness/requirements.md 980-986): "On a job that is *ready for sign-off* or *approved*, a "Files changed" button lists the files the job changed with lines added and removed (FR72). Tapping one opens a read-only view of the whole file as on the job's branch, with added lines highlighted green and removed lines shown in red at the place they were removed. A deleted file is shown whole in red. A file the Mac reads as not plain text, or longer than 5 000 lines, is not shown; the screen says why in words."
- AC95 (requirements.md 1702-1706), mobile part.

Acceptance Criteria (prefix test names with the id):
- M51zzzl-AC1 (logic part): the Files changed gate is true only for ready_for_sign_off and approved (false for every other JobState), and the list maps each changed file to a row with its path and lines added and removed.
- M51zzzl-AC2 (logic part): the file view maps added lines to green (the theme's success colour role), removed lines to red (danger role) in the server's order (so a removed line stays at its place), unchanged lines plain (text role); a deleted file's lines are all red; a not_plain_text or too_long refusal (HTTP 422 from the server) becomes the server's reason in words, with a sensible plain-words fallback per code if the reason is missing.

Server contract (already built, do not change; shared/api.ts 187-218, server/src/http/jobRoutes.ts 192-224, server/src/jobs/changedFiles.ts):
- GET /v1/jobs/{id}/files -> JobChangedFilesResponse { job_id, state, branch, base_commit, head_commit, files: JobChangedFile[] }, JobChangedFile { path, added, removed, status: "added"|"modified"|"deleted", text: boolean }.
- GET /v1/jobs/{id}/file?path=<url-encoded path> -> JobFileView { job_id, path, status, lines: JobFileLine[] }, JobFileLine { kind: "added"|"removed"|"unchanged", text }.
- Refusals: body { error: code, message, reason }: 422 not_plain_text ("This file is not plain text, so it cannot be shown."), 422 too_long ("This file is longer than 5000 lines, so it is not shown." - check exact text in changedFiles.ts:97), 404 not_changed, 409 wrong_state (including "The job's branch is no longer there, so its files cannot be shown."), 400 invalid_request.

What to build:
1. mobile/src/api/client.ts: `getJobFiles(id): Promise<JobChangedFilesResponse>` and `getJobFile(id, path): Promise<JobFileView>` using this.jobCall exactly like getJobLive (client.ts ~519) and deleteJob (~547); encode id and path with encodeURIComponent. Check how jobCall turns an error body into ServerError (client.ts ServerError at 244) so the module below can read the code and the words (message/reason).
2. mobile/src/ui/jobChangedFiles.ts (new), pure (no react-native import), for example:
   - `FILES_STATES` / `canShowFiles(job: Pick<JobView,"state">): boolean` — ready_for_sign_off and approved only.
   - `toFileRows(resp)` -> rows { path, status, line: "+<added> −<removed>" (same shape as toSignOffView in mobile/src/ui/jobsScreen.ts ~521), plus a short status word for deleted/added files if useful }.
   - `toFileViewLines(view)` -> { text, kind, colorRole: "success" | "danger" | "text" } in server order.
   - `fileRefusalMessage(err: unknown): string` — 422 codes to the server's reason in words (fallbacks: not plain text / longer than 5 000 lines), other ServerError codes to their message, anything else to a generic plain-words message.
   - loaders in the style of loadSignOff (jobsScreen.ts ~533, `attempt(...)` returning Result) : `loadJobFiles(client, id)` and `loadJobFile(client, id, path)` returning ok/failure with the words from fileRefusalMessage on failure.
   Follow the shape and naming conventions of mobile/src/ui/jobDelete.ts (M51zzzj) and jobsScreen.ts.
3. Tests (new files only): mobile/src/ui/jobChangedFiles.test.ts (gate over all 11 JobStates — list them as in mobile/src/app-routing/jobDelete.structure.test.ts; rows; line colour roles including a removed line between unchanged lines staying in place; deleted file all danger; refusal wording for not_plain_text, too_long, missing reason, wrong_state, non-ServerError) and mobile/src/api/clientJobFiles.test.ts (fake fetch in the style of mobile/src/api/clientJobDelete.test.ts: correct method and URL with encoded path, parsed body returned, 422 body becomes ServerError with code).

Relevant Files:
- shared/api.ts (read only; types)
- mobile/src/api/client.ts, mobile/src/api/clientJobDelete.test.ts (pattern)
- mobile/src/ui/jobsScreen.ts (toSignOffView, loadSignOff, attempt, Result), mobile/src/ui/jobDelete.ts and jobDelete.test.ts (pattern)
- server/src/jobs/changedFiles.ts, server/src/http/jobRoutes.ts 192-224 (read only; contract)

Files Allowed To Change:
- mobile/src/api/client.ts
- mobile/src/ui/jobChangedFiles.ts (new)
- mobile/src/ui/jobChangedFiles.test.ts (new)
- mobile/src/api/clientJobFiles.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests.
- Do NOT edit any existing test file. If an existing test fails or seems to need a change, stop and return FAIL naming it (the owner must agree first).
- No server change, no shared/api.ts change, no screen (.tsx) change, no live action, no restart.
- Do not run the full mobile or server suite; run only the command below, in the foreground (never in the background, never with `&`).
- Never git stash, never commit.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/ui/jobChangedFiles.test.ts src/api/clientJobFiles.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
