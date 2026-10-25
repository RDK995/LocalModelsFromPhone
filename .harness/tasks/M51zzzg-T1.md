TASK

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION — detail: new pure phone helper turning a job record into plain-sentence commentary across ~40 event kinds plus several record sections, a shared-type widening, and a server HTTP test; ordinary implementation with a clear test oracle.

Goal:
Add a pure, testable helper `mobile/src/ui/jobProgress.ts` that (a) says whether the Job screen's state line is a progress button (only while the job is `clarifying` or `running`) and (b) builds the progress pop-up's read-only running commentary: plain sentences, newest first, built by code (no model call, no network, no client) from the job record the phone already gets from GET /v1/jobs/{id}. Widen the shared `JobView` type so the phone can read the record fields the commentary uses, and prove with a server HTTP test that GET /v1/jobs/{id} serves every one of those fields.

Relevant Requirements:
- FR93 (.harness/requirements.md 948-955): "On the Job screen, while the job is *clarifying* or *running*, the state line is a button. Tapping it opens a pop-up that can be closed. Its top part is a running commentary in plain sentences, newest first, built by code (no model call) from what the job record already holds (FR76: events, stage and task changes, each check command with its result, questions asked, proposals, package and library-step requests, retries and send-backs). ... Other states keep today's state line. The commentary is read-only."
- M51zzzg-AC1 (the button rule part): mobile tests show the state line is a button only while the job is clarifying or running, and every other state keeps today's state line.
- M51zzzg-AC2: Mobile tests show the commentary, built from a fixture job record (events, stage and task, checks with their results, questions, a retry), lists plain sentences newest first, is read-only and makes no model call; a server or shared test shows GET /v1/jobs/{id} serves every field the commentary reads.

Acceptance Criteria:
- shared/api.ts `JobView` gains OPTIONAL fields (optional so older fixtures and records still type-check), each with a short doc comment naming FR93 and mirroring server/src/jobs/jobStore.ts `Job` (~line 224):
  - `events?: Array<{ at: string; kind: string; detail?: string }>` (mirror `JobEvent`, jobStore.ts:78)
  - `task_splits?: Array<{ at: string; task: number; original: unknown; into: unknown[] }>` (or a minimal typed shape of what you read, e.g. `{ title?: string }` items — check `PlannedTask` in jobStore.ts)
  - `locked_check_send_backs?: Array<{ at: string; task: number; scenario: string; reason: string }>` (only the fields you read; extra server fields are ignored, as the JobView doc comment says)
  - `decisions?: Array<{ kind: "approve" | "send_back" | "throw_away" | "resume" | "stop"; at: string; note?: string }>`
  - Add nothing else to JobView unless the commentary reads it. Do not change existing fields.
- `mobile/src/ui/jobProgress.ts` exports:
  - `progressButtonShown(state: JobState): boolean` — true for exactly `clarifying` and `running`, false for the other nine states (list in shared/api.ts `JobState`).
  - `export interface CommentaryLine { at: string; text: string }` and `jobCommentary(job: JobView): CommentaryLine[]` — newest first (sorted by `at` descending; ties keep a stable, deterministic order). Each `text` is a plain English sentence (starts with a capital letter, ends with a full stop, no raw identifiers such as `step_file_checks` or JSON). Sources, all read from the record passed in:
    - every `events` entry: a sentence chosen by `kind` (cover every kind the server pushes — grep `events.push` across server/src/jobs/*.ts for the full list; e.g. `questions_asked` -> "The AI asked you N questions." when it can say, `answered` -> "Your answers were sent.", `proposed` -> "The AI proposed the checks.", `checks_frozen` -> "The checks were locked.", `task_committed`, `check_failed`, `stuck`, retries, send-backs, `package_requested`, `library_step_requested`, ...), including the event's `detail` in the sentence when it is plain text that helps; an unknown kind still gives a plain sentence (e.g. words of the kind with underscores turned into spaces, capitalised, plus the detail), never throws.
    - every `checks` entry: a sentence naming the check, the command run and its result, e.g. "Task 2: ran the unit tests (bun test) — passed." / "... — failed (exit 1)." (task null = final checks). Use `CHECK_LABELS` or similar if jobsScreen.ts already has check labels; do not show the output body.
    - the stage and current task: where the record shows them (current `stage` via `STAGE_LABELS` in mobile/src/ui/jobsScreen.ts:36, `current_task` with the plan's task count when `plan` is present), as one sentence dated at `updated_at`, e.g. "Now: working on task 2 of 3." Stage/task changes that the server records as events are covered by the events rule.
    - `questions` (when no `questions_asked` event already covers them, do not duplicate — pick one source and say which in a comment), `proposals` (each proposal and its decision), `package_requests`, `library_step_requests`, `library_step_refusals`, `task_question`, `task_splits`, `locked_check_send_backs`, `decisions`: one sentence each, dated at its `at`.
    - A "retry" (a task's check failing and the task being tried again, or the ladder's retry/fresh retry — find how the record shows it: events and/or repeated checks for the same task) gives a sentence that says it is trying again.
  - The module imports only types (and, if useful, label constants from mobile/src/ui/jobsScreen.ts); it must not import the API client, `fetch`, or any model/Ollama code. It returns new arrays and never mutates the job passed in.
- New test `mobile/src/ui/jobProgress.test.ts` (bun test, style of mobile/src/ui/jobQuestionFlow.test.ts), test names prefixed `M51zzzg-AC1:` / `M51zzzg-AC2:`:
  1. AC1: `progressButtonShown` is true for `clarifying` and `running` and false for each of the other nine states (iterate an explicit list of all eleven).
  2. AC2: a fixture JobView with events (several kinds including at least one unknown kind), `stage` + `current_task` + a plan, checks with a pass and a fail, questions, and a retry, produces sentences sorted newest first (assert the exact order of `at` values and a few exact texts), every text matches /^[A-Z].*\.$/s and contains no `_`.
  3. AC2 read-only: the fixture deep-equals a structuredClone taken before the call.
  4. AC2 no model call: the source text of mobile/src/ui/jobProgress.ts imports nothing from the api client or fetch (read the file with `fs` and assert it has no `fetch(`, no `api/client`, no `ollama`), as earlier mobile tests check source text.
  5. A job record with no optional fields (older record shape) gives a result without throwing.
- New server test `server/src/http/jobsProgressFields.test.ts` (style of server/src/http/jobsLiveRoute.test.ts: createServer with a fake `ollama`, port 0, temp dirs, setValidToken, createProject), test name prefixed `M51zzzg-AC2:`: create a job through the HTTP API (it reaches questions with the fake model), then `GET /v1/jobs/{id}` and assert the JSON has every top-level key the commentary reads — at least `state`, `stage`, `current_task`, `plan`, `updated_at`, `events` (an array with at least one entry having `at` and `kind`), `checks`, `questions`, `proposals`, `package_requests`, `library_step_requests`, `library_step_refusals`, `task_question`, `task_splits`, `locked_check_send_backs`, `decisions` — present (arrays may be empty, nullable ones may be null). Keep the list in the test in one constant with a comment that it must list every JobView field jobProgress.ts reads.

Relevant Files:
- shared/api.ts (JobState ~166, JobCheckView, JobPackageRequest, JobLibraryStepRequest, JobTaskQuestion, JobView ~297)
- server/src/jobs/jobStore.ts (Job ~224, JobEvent 78, TaskSplit, LockedCheckSendBack) — read only
- server/src/jobs/*.ts `events.push` sites — read only, for the list of event kinds
- mobile/src/ui/jobsScreen.ts (JOB_STATE_LABELS 22, STAGE_LABELS 36, check labels if any) — read only
- mobile/src/ui/jobQuestionFlow.test.ts (test style) — read only
- server/src/http/jobsLiveRoute.test.ts (server test pattern) — read only

Files Allowed To Change:
- mobile/src/ui/jobProgress.ts (new)
- mobile/src/ui/jobProgress.test.ts (new)
- shared/api.ts
- server/src/http/jobsProgressFields.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests.
- Do NOT edit any existing test file. If an existing test fails or seems to need a change, stop and return FAIL naming the test and why — editing existing tests needs the owner's OK.
- No job-engine change (nothing under server/src/jobs/ changes). No change to mobile/src/app/ (the screen is wired in a later task).
- Never git stash, never commit, never run a whole suite; run only the command below, in the foreground.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/ui/jobProgress.test.ts src/ui/jobsScreen.test.ts && bun run typecheck && cd ../server && bun test src/http/jobsProgressFields.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
