TASK M63zh-T1 — a feature's job entry records, in plain words, why that try stopped

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — one additive field on an existing server record and wire type, set at the one place a feature job's ending is recorded; clear HTTP test oracle.

Goal:
When a feature job ends stuck, not agreed or thrown away, the server records on that job's entry in the feature record (`feature.jobs[i]`) a new optional field `stopped_reason: string` — plain words of why that try stopped — alongside the `outcome` and `ended_at` it already records. The phone (later task) shows it in the "earlier tries" list. Nothing else about the entry or the record changes; every try stays in `jobs` (FR108).

Relevant Requirements:
FR133 (in .harness/requirements.md, search "[FR133]"): earlier tries are listed "each with its state, when it ran and, in plain words, why it stopped". FR108 (the feature record keeps every try unchanged). AC130.

Acceptance Criteria:
- `onFeatureJobEnded` in server/src/jobs/featureJobs.ts sets `stopped_reason` on the ended entry, in the same update that sets `outcome` and `ended_at`. Words (no "Job n (title)" head, start with a capital, end with a full stop):
  - stuck: `Stuck: <job.stuck.reason>` — when `job.stuck?.reason` is missing use `Stuck: it could not finish.` (do not double a trailing full stop if the reason already ends with one).
  - not_agreed: `Not agreed: 3 proposals were rejected.`
  - thrown_away: `Thrown away.`
  Reuse or factor the existing `pauseWords` wording rather than writing a second divergent copy; `pause_reason` text must stay byte-for-byte what it is today.
- An approved entry gets no `stopped_reason`.
- The server feature record type (server/src/jobs/featureStore.ts, the `jobs` entry type around line 125-135) and the wire type in shared/api.ts (FeatureView `jobs` entry, line ~511) gain `stopped_reason?: string` with a one-line doc comment citing FR133.
- New server test file server/src/http/featureTriesStoppedReason.test.ts, test names prefixed `M63zh-AC2:` / `M63zh-AC3:`, exercising the real HTTP entry points the neighbouring tests use (copy the setup pattern of server/src/http/featureRetryKeepsChecks.test.ts or featureRetrySkip.test.ts): a feature job that becomes stuck shows, in `GET /v1/features/{id}`, its entry with `outcome: "stuck"`, `ended_at` and the `stopped_reason` words; after `POST /v1/features/{id}/try-again`, `GET /v1/features/{id}` lists BOTH entries — the first unchanged (same id, title, outcome, ended_at, stopped_reason) and the second for the same plan index (M63zh-AC3: the record keeps every try). Add a not_agreed or thrown_away case if the existing test helpers make that cheap; otherwise a focused unit test of the words function is acceptable for those two.
- Red first: run the new test before the implementation and see it fail; then implement; then refactor.

Relevant Files:
- server/src/jobs/featureJobs.ts (pauseWords ~line 247, onFeatureJobEnded ~line 259)
- server/src/jobs/featureStore.ts (feature `jobs` entry type)
- shared/api.ts (FeatureView, ~lines 481-559, `jobs?:` at ~511)
- server/src/http/featureRetryKeepsChecks.test.ts, server/src/http/featureRetrySkip.test.ts (setup patterns only; do not edit)

Files Allowed To Change:
- server/src/jobs/featureJobs.ts
- server/src/jobs/featureStore.ts
- shared/api.ts
- server/src/http/featureTriesStoppedReason.test.ts (new)

Constraints:
- Follow existing repository patterns.
- Do not change unrelated behaviour. `pause_reason`, `paused_job`, pause choices are unchanged.
- Do not introduce dependencies.
- Do not weaken tests. Do NOT edit any existing test file. If an existing test breaks, stop and report it (file and test name) under Unresolved Issues — do not edit it.
- Never touch the live Mac: no server restart, no requests to a running server on this machine (tests start their own in-process servers as the existing tests do), never touch ~/.phone-models. Do not use git stash. Do not commit.
- Run only the focused tests below, in the foreground (the full suite takes ~16 minutes and is not run here).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/featureTriesStoppedReason.test.ts src/http/featureRetryKeepsChecks.test.ts src/http/featureRetrySkip.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
