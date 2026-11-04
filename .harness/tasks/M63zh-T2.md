TASK M63zh-T2 — phone logic: one row per planned job (its latest try), earlier tries tucked under a line, and an "earlier try" view for the job screen

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — pure helper functions in mobile/src/ui with a clear unit-test oracle; no screen code in this task.

Goal:
Pure, tested helpers the screens (next task) will use so that each planned job of a feature is shown once, as its latest try with that try's live state; its earlier tries are available as a tucked-away list; and a job that is not its planned job's latest try can say so. Screens are NOT changed in this task.

Background (decided, do not re-decide):
- A feature's `jobs` (shared/api.ts FeatureView `jobs`, ~line 511) is every try, oldest first. An entry's plan job number is `entry.index ?? position + 1` (see `latestAttempt` in mobile/src/ui/featureCards.ts and `latestEntriesByIndex` in server/src/jobs/featureJobs.ts:37). The latest try of plan job n is the LAST entry with that number.
- Entries carry `outcome?` ("approved" | "stuck" | "not_agreed" | "thrown_away"), `ended_at?` (ISO), and — from task M63zh-T1, already in shared/api.ts — `stopped_reason?: string` (plain words, e.g. "Stuck: the build failed.").
- When a try was made: `feature.job_requests` entries have `job_id` and `at` (ISO).
- Live state: `JobView.state` from the jobs list, labelled with `JOB_STATE_LABELS` (mobile/src/ui/jobsScreen.ts:22) — as the card's `jobRow` already does (featureCards.ts:78-91).
- Time words: reuse `formatUpdatedAt` (mobile/src/ui/conversationList.ts:28).

Relevant Requirements:
FR133 (.harness/requirements.md, search "[FR133]"), FR107, FR108, FR109, FR117, FR127, AC130.

Acceptance Criteria:
1. `featureJobRows(f: FeatureView, polled?: Map<string, JobView>)` in mobile/src/ui/featurePlan.ts returns ONE row per plan job number that has at least one entry, in number order, built from that number's latest entry: `id` = latest try's id; `state` = `JOB_STATE_LABELS[polled.get(id).state]` when `polled` has it, else the outcome words as today, else "In progress"; `label` = `Job ${n}: ${title} — ${state}` as today. When the job has earlier tries the row also has `earlier: EarlierTry[]` (oldest first) and `earlierLine: "1 earlier try"` or `"${k} earlier tries"`; a row with no earlier tries has NEITHER key present (so the existing test "M62-AC3: featureJobRows" in mobile/src/ui/featurePlan.test.ts passes UNCHANGED — do not edit it).
2. `EarlierTry` = `{ id: string; state: string; when: string; why: string }`: `state` = live label if polled has it, else outcome words, else "In progress"; `when` = `Ran ${formatUpdatedAt(at)}` using the matching `job_requests` entry's `at` (by `job_id`), else `Ended ${formatUpdatedAt(ended_at)}`, else `""`; `why` = `stopped_reason` if present, else the outcome words followed by "." (e.g. "Stuck."), else `""`.
3. `earlierTryOf(f: FeatureView, jobId: string, polled?: Map<string, JobView>)` (exported from mobile/src/ui/featurePlan.ts, or a new mobile/src/ui/featureTries.ts re-used by featurePlan.ts — your choice, keep one source of truth) returns `null` when `jobId` is the latest try of its plan job or is not in `f.jobs`; otherwise `{ line: "An earlier try of job ${n}", latestId, latestState }` where `latestState` is the latest try's state words as in AC1.
4. The feature card (`toFeatureCards`, mobile/src/ui/featureCards.ts) keeps showing each planned job once from its latest try; if it does not already, make it so. New tests prove, for a feature whose job 1 has a stuck first try and a running second try: the card has exactly one row for job 1, its stateWords is the running label (not "Stuck"), its target is the second try's id; the bar counts job 1 once (plan length parts); the waiting words "Job n of m" use the plan length; "n of m checks pass" comes from the last check run. Do not change existing card tests.
5. New test file mobile/src/ui/featureLatestTry.test.ts, test names prefixed `M63zh-AC1:` (rows, card, counts, row target is the latest try), `M63zh-AC2:` (earlier list: line wording singular and plural, each try's state, when, why, ids for opening its job screen), `M63zh-AC3:` (earlierTryOf null for the latest/unknown, the line, latestId and latestState for an earlier one). Red first: write the tests, run them and see them fail, then implement, then refactor.

Relevant Files:
- mobile/src/ui/featurePlan.ts (featureJobRows ~line 60, OUTCOME_WORDS, FeatureJobRow)
- mobile/src/ui/featureCards.ts (latestAttempt, jobRow, toFeatureCards)
- mobile/src/ui/jobsScreen.ts (JOB_STATE_LABELS)
- mobile/src/ui/conversationList.ts (formatUpdatedAt)
- mobile/src/ui/featurePlan.test.ts, mobile/src/ui/featureCards.test.ts (read for fixtures; do not edit)
- shared/api.ts (FeatureView, JobView)

Files Allowed To Change:
- mobile/src/ui/featurePlan.ts
- mobile/src/ui/featureCards.ts
- mobile/src/ui/featureTries.ts (new, optional)
- mobile/src/ui/featureLatestTry.test.ts (new)

Constraints:
- Follow existing repository patterns.
- Do not change unrelated behaviour. Do not change any screen (.tsx) file.
- Do not introduce dependencies.
- Do not weaken tests. Do NOT edit any existing test file. If an existing test breaks, stop and report it (file and test name) under Unresolved Issues — do not edit it.
- Never touch the live Mac or a running server. Do not use git stash. Do not commit.
- Run only the focused tests below, in the foreground.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/ui/featureLatestTry.test.ts src/ui/featurePlan.test.ts src/ui/featureCards.test.ts src/ui/featureCardsLook.test.ts src/ui/featureCardWholeTap.test.ts src/ui/featureCardOneTap.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
