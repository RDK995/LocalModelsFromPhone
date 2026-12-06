TASK

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION — detail: wire the settled helpers from T1/T2 into the Job screen (state-line button, closable pop-up, live poller started/stopped with the pop-up) plus a small open/close helper and structure tests; ordinary UI implementation.

Goal:
On the Job screen (mobile/src/app/job/[id].tsx), while the job is clarifying or running, the state line (`testID="job-state"`, ~line 261) is a button; tapping it opens a closable pop-up whose top part is the read-only running commentary (newest first) and whose lower part is the live window of the AI's words with its between-calls line. While the pop-up is open it updates within about 2 seconds (the screen's existing 2000 ms job poll feeds the commentary; a live-words poller runs only while the pop-up is open). Every other state keeps today's state line unchanged.

Relevant Requirements:
- FR93 (.harness/requirements.md 948-955) and FR94's phone window (956-964) — read both.
- M51zzzg-AC1: Mobile tests show the state line is a button only while the job is clarifying or running, opens the pop-up and closes it, and that every other state keeps today's state line.
- M51zzzg-AC3 / AC4 behaviour is already proven on the helpers (T2); this task must use those helpers, not re-implement them.

Settled interfaces already in the code (read, do not change):
- mobile/src/ui/jobProgress.ts: `progressButtonShown(state)`, `jobCommentary(job): CommentaryLine[]` (`{ at, text }`, newest first).
- mobile/src/ui/jobLiveWindow.ts: `LiveWindowState`, `EMPTY_LIVE_WINDOW`, `nextLiveWindow(prev, live)`, `liveWindowNote(state, job)`, `createLiveWordsPoller({ load, onUpdate, intervalMs?, timers? })`.
- mobile/src/api/client.ts: `getJobLive(id)`.
- mobile/src/ui/jobsScreen.ts: `createJobPoller` (the screen's job poll, ~2000 ms, already in [id].tsx ~95-125).

Acceptance Criteria:
- New pure helper `mobile/src/ui/jobProgressPopup.ts` exporting:
  - `openProgressPopup(state: JobState): boolean` — returns true only when `progressButtonShown(state)` (a tap on a non-button line opens nothing).
  - `progressPopupStillOpen(open: boolean, state: JobState): boolean` — the pop-up stays open only while `open` and the job is still clarifying or running; when the job moves to any other state it closes (that state shows today's plain state line again).
  - `closeProgressPopup(): false` (or equivalent) so the close path is a named, testable step.
- mobile/src/app/job/[id].tsx:
  - `const [progressOpen, setProgressOpen] = useState(false)`; reset to false when `id` changes; an effect closes it via `progressPopupStillOpen` when `job.state` changes.
  - When `progressButtonShown(job.state)`, the state line renders inside a `TouchableOpacity` (as the screen's other buttons do) with `testID="job-state-button"`, `accessibilityRole="button"`, an accessibility label such as "Show progress", wrapping the same `Text testID="job-state"` (keep that testID and the same `{view.stateLabel}` text so existing tests and looks still hold); `onPress` sets `progressOpen` from `openProgressPopup(job.state)`. Otherwise the state line is rendered exactly as today (plain `Text`, no touchable).
  - A React Native `Modal` (import from "react-native"; `visible={progressOpen}`, `transparent` or not as fits the screen's look, `onRequestClose` closing it) with `testID="job-progress-popup"`, using the screen's `look` colours and font like the rest of the screen:
    - a Close button (`testID="job-progress-close"`) that calls `setProgressOpen(closeProgressPopup())`;
    - top part: a read-only `ScrollView` listing `jobCommentary(job)` lines (text only, no inputs, `testID="job-progress-commentary"`); each line may show its time;
    - lower part (`testID="job-progress-live"`): the live window's `words` (monospace or the screen's code font if one exists) and, when `liveWindowNote(liveState, job)` is non-null, that note.
  - Live state: `const [live, setLive] = useState<LiveWindowState>(EMPTY_LIVE_WINDOW)`; an effect keyed on `[id, progressOpen]` that, when open, creates `createLiveWordsPoller({ load: async () => { token as the job poller does; return client.getJobLive(String(id)); }, onUpdate: r => r.ok && setLive(prev => nextLiveWindow(prev, r.value)) })`, starts it, and stops it in the cleanup (on close, on leaving the screen, on id change). Reset `live` to `EMPTY_LIVE_WINDOW` when `id` changes. A failed live load leaves the last shown words in place (no crash, no alert).
  - Nothing else on the screen changes (scenario approval, questions flow, sign-off, Cancel, Stop/Resume all untouched).
- New tests (bun test), names prefixed `M51zzzg-AC1:`:
  1. `mobile/src/ui/jobProgressPopup.test.ts`: for all eleven `JobState`s (explicit list), `openProgressPopup` is true only for clarifying and running; `progressPopupStillOpen(true, s)` is true only for those two; `progressPopupStillOpen(false, s)` is false for all; `closeProgressPopup()` is false. An open -> close sequence (open on running, then close) ends closed; open on clarifying then the state moves to `waiting_for_you` ends closed.
  2. `mobile/src/app-routing/jobProgressPopup.structure.test.ts` (style of mobile/src/app-routing/jobQuestionFlow.structure.test.ts, reading the .tsx source): the screen imports from `@/ui/jobProgress`, `@/ui/jobLiveWindow`, `@/ui/jobProgressPopup`; uses `progressButtonShown(`, `openProgressPopup(`, `progressPopupStillOpen(`, `closeProgressPopup(`, `jobCommentary(`, `nextLiveWindow(`, `liveWindowNote(`, `createLiveWordsPoller(`, `getJobLive(`; has `testID="job-state-button"`, `testID="job-progress-popup"`, `testID="job-progress-close"`, `testID="job-progress-commentary"`, `testID="job-progress-live"`, still has `testID="job-state"`; the `job-state-button` touchable is rendered only under a `progressButtonShown(` condition; the live poller's effect cleanup calls `.stop()`; the commentary area contains no `TextInput`.

Relevant Files:
- mobile/src/app/job/[id].tsx (state line ~261, job poller ~95-125, imports 10-72)
- mobile/src/ui/jobProgress.ts, mobile/src/ui/jobLiveWindow.ts (read only)
- mobile/src/ui/HeaderMenuView.tsx (an existing `Modal` use, for style) — read only
- mobile/src/app-routing/jobQuestionFlow.structure.test.ts (structure-test style) — read only

Files Allowed To Change:
- mobile/src/app/job/[id].tsx
- mobile/src/ui/jobProgressPopup.ts (new)
- mobile/src/ui/jobProgressPopup.test.ts (new)
- mobile/src/app-routing/jobProgressPopup.structure.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests.
- Do NOT edit any existing test file. If an existing test (e.g. mobile/src/app-routing/jobsScreens.structure.test.ts, jobQuestionFlow.structure.test.ts, mobile/src/ui/screenLook.test.ts, which read [id].tsx) fails or seems to need a change, stop and return FAIL naming the test, the assertion and why — editing existing tests needs the owner's OK.
- No server, shared/api.ts, jobProgress.ts or jobLiveWindow.ts change.
- Never git stash, never commit, never run a whole suite; run only the command below, in the foreground.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/ui/jobProgressPopup.test.ts src/app-routing/jobProgressPopup.structure.test.ts src/app-routing/jobsScreens.structure.test.ts src/app-routing/jobQuestionFlow.structure.test.ts src/ui/screenLook.test.ts src/ui/jobQuestionFlow.test.ts src/ui/jobProgress.test.ts src/ui/jobLiveWindow.test.ts && bun run typecheck && bun run lint

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
