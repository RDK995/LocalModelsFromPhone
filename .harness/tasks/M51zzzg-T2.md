TASK

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION — detail: phone client method for the live route, a pure live-window model with between-calls wording, and fake-clock timing tests over the existing poller; ordinary implementation with a clear test oracle.

Goal:
Give the phone what the progress pop-up's lower part (the live window) needs, as testable code with no screen yet: a client method for M51zzzf's `GET /v1/jobs/{id}/live`, a pure helper that turns successive live-route answers plus the job record into what the window shows (the AI's words as they arrive, the last call's words kept between calls, and a plain-words line saying the AI is not writing right now and what the job is doing — including before the first call), and a fake-clock test proving a change in the job and in the live words reaches an open pop-up within about 2 seconds.

Relevant Requirements:
- FR93 (.harness/requirements.md 948-955): "... Its lower part is FR94's live window. While the pop-up is open it updates within about 2 seconds of a change on the Mac."
- FR94 (.harness/requirements.md 956-964, read it): the words the model is writing are shown live as they arrive; between model calls the last call's words are kept and the phone says what the job is doing instead.
- M51zzzg-AC3: A mobile test with a fake clock shows a change in the job (and in the live words) reaches an open pop-up within about 2 seconds.
- M51zzzg-AC4: Mobile tests show the live window appends arriving words from the live route, keeps the last call's words between calls, and shows the between-calls wording naming what the job is doing, including before the first call.

Settled interfaces already in the code (do not change):
- shared/api.ts `JobLiveWords { job_id: string; in_flight: boolean; step: string | null; words: string }` — `words` is what the current or last model call has written so far (server keeps the last call's words after it ends; `in_flight` false between calls; before any call `words` is "" and `step` null).
- Server route `GET /v1/jobs/{id}/live` (server/src/http/jobRoutes.ts:165), 404 for an unknown job, bearer token like the other job routes.
- mobile/src/ui/jobsScreen.ts `createJobPoller<T>({ load, onUpdate, intervalMs = 2000, timers })` (~line 568) — the Job screen already polls GET /v1/jobs/{id} with it every 2000 ms.
- mobile/src/ui/jobProgress.ts (from task T1 of this milestone): `progressButtonShown(state)`, `jobCommentary(job): CommentaryLine[]` (newest first). Read it; do not change it.

Acceptance Criteria:
- mobile/src/api/client.ts gains `getJobLive(id: string): Promise<JobLiveWords>` beside `getJob` (~line 511), using `this.jobCall("GET", \`/v1/jobs/${encodeURIComponent(id)}/live\`, "get live words")` with a one-line FR94 doc comment; import `JobLiveWords` the way the file imports other shared types.
- New `mobile/src/ui/jobLiveWindow.ts` exports:
  - `export interface LiveWindowState { words: string; writing: boolean; step: string | null; seenCall: boolean }` and `export const EMPTY_LIVE_WINDOW: LiveWindowState` (words "", writing false, step null, seenCall false).
  - `nextLiveWindow(prev: LiveWindowState, live: JobLiveWords): LiveWindowState` — pure. While `live.in_flight` the words shown are `live.words` (so as the route's words grow, the shown text grows: arriving words are appended); when not in flight and `live.words` is non-empty the shown words are `live.words` (the last call's words, kept); when not in flight and `live.words` is "" the previous shown words are kept (never blanked by an empty between-calls answer). `seenCall` becomes true once any answer had `in_flight` true or non-empty words. Never mutates `prev`.
  - `liveWindowNote(state: LiveWindowState, job: JobView): string | null` — null while `state.writing`; otherwise a plain-words sentence that the AI is not writing right now and what the job is doing, named from the job record: use `STAGE_LABELS` (mobile/src/ui/jobsScreen.ts:36) for `job.stage`, the current task "task n of N" when `current_task` and `plan` are set, and for a `clarifying` job with no stage say it is getting the job's questions ready. Before the first call (`!state.seenCall`) the sentence says the AI has not started writing yet (e.g. "The AI hasn't started writing yet. The job is <doing>."); after a call, e.g. "The AI isn't writing right now. The job is <doing>." Exact wording is yours, but it must be plain English (no `_`, no raw stage ids), start with a capital, end with a full stop, and contain the stage/what-it-is-doing words.
  - `createLiveWordsPoller(opts: { load: () => Promise<JobLiveWords>; onUpdate: (r: PollUpdate<JobLiveWords>) => void; intervalMs?: number; timers?: ... })` — a thin wrapper over `createJobPoller` with the same 2000 ms default, so the screen can start it when the pop-up opens and stop it when it closes.
- New test `mobile/src/ui/jobLiveWindow.test.ts` (bun test, style of mobile/src/ui/jobsScreen.test.ts; check that file for any existing fake-timers helper for createJobPoller and reuse its approach), test names prefixed `M51zzzg-AC3:` / `M51zzzg-AC4:`:
  1. AC4 append: feeding `nextLiveWindow` successive in-flight answers "The", "The AI", "The AI writes" shows each in turn, `writing` true, note null.
  2. AC4 keep: then an answer `{ in_flight: false, words: "The AI writes" }` keeps the words, `writing` false, and the note names what the job is doing for a fixture job with `stage: "final_checks"` (assert it contains the STAGE_LABELS text for that stage, lowercased or as-is per your wording) ; then `{ in_flight: false, words: "" }` still keeps "The AI writes".
  3. AC4 before first call: from `EMPTY_LIVE_WINDOW` with `{ in_flight: false, step: null, words: "" }` and a `clarifying` job with stage null, words are "", the note says the AI has not started writing yet and names what the job is doing; and for a `running` job at stage `working` with current_task 1 of a 3-task plan, the note mentions task 2 of 3 (or the numbering jobsScreen.ts uses for `taskLine` — match it).
  4. AC3 fake clock: with a fake `timers` object (a manual clock you advance), start both a job poller (`createJobPoller` over a fake `getJob`) and `createLiveWordsPoller` over a fake `getJobLive`, with their onUpdate feeding `jobCommentary` and `nextLiveWindow` (as the open pop-up will). After the first loads, change the fake job (add an event) and the fake live words (more words); advance the clock by 2000 ms (and let promises settle) and assert the new commentary line and the new words have arrived; assert that advancing only 1999 ms after a change is not required for correctness but that no more than 2000 ms is needed (i.e. assert arrival at <= 2000 ms). Stop both pollers and assert no further loads happen when the clock advances.
  5. Client: a test (in the same new file, or a new `mobile/src/api/clientJobLive.test.ts`) that `getJobLive("a b")` calls `GET <base>/v1/jobs/a%20b/live` with the bearer token, using whatever fetch-stub approach existing mobile client tests use (find one with grep for `getJob(` or `jobCall` in mobile/src/**/*.test.ts); if no client test pattern exists, stub `globalThis.fetch` and restore it after.

Relevant Files:
- mobile/src/api/client.ts (job methods ~508-583)
- mobile/src/ui/jobsScreen.ts (STAGE_LABELS 36, toJobView/taskLine ~143, createJobPoller ~568) — read only
- mobile/src/ui/jobProgress.ts (T1) — read only
- shared/api.ts (JobLiveWords ~179, JobView) — read only
- mobile/src/ui/jobsScreen.test.ts (poller test style) — read only

Files Allowed To Change:
- mobile/src/api/client.ts
- mobile/src/ui/jobLiveWindow.ts (new)
- mobile/src/ui/jobLiveWindow.test.ts (new)
- mobile/src/api/clientJobLive.test.ts (new, only if you choose it)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests.
- Do NOT edit any existing test file. If an existing test fails or seems to need a change, stop and return FAIL naming the test and why — editing existing tests needs the owner's OK.
- No server or shared/api.ts change, no change under mobile/src/app/ (the screen is wired in a later task).
- Never git stash, never commit, never run a whole suite; run only the command below, in the foreground.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/ui/jobLiveWindow.test.ts src/ui/jobProgress.test.ts src/ui/jobsScreen.test.ts $(ls src/api/clientJobLive.test.ts 2>/dev/null) && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
