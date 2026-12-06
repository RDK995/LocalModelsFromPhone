TASK M63zzzz-T1 — run.json in moveAside, and resolveCheckpoint

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — small isolated functions with stated inputs/outputs, settled by new unit tests.

Goal:
(a) `moveAside` in server/scripts/test-server.ts takes an optional `runId` (CLI flag `--run-id <id>` on the `move-aside` command) and, when given, writes `run.json` into the snapshot folder it creates. (b) A new module server/scripts/e2e-checkpoint.ts exports `resolveCheckpoint` that maps a run id to exactly one snapshot folder, never by timestamps.

Relevant Requirements:
FR198 (1) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (search "- [FR198]"); milestone M63zzzz-AC1 in .harness/milestones.md (search "M63zzzz-AC1").

Interface (decided; later tasks depend on it exactly):
- `moveAside(opts: TestServerOptions & { project: string; now?: Date; runId?: string })`. When `runId` is a non-empty string and status would be "moved", write `<snapshot>/run.json` = `{ "run_id": runId, "feature_ids": [...moved feature ids], "job_ids": [...moved job ids], "moved_at": <ISO string of opts.now ?? new Date()> }` pretty-printed (JSON.stringify(x, null, 2) + "\n"). Add `runJson?: string` (absolute path of run.json) to the "moved" result. Without runId: behaviour and result exactly as today (no run.json). A runId containing "/", "\\" or ".." is refused like a bad project name.
- CLI: `move-aside --project <name> [--run-id <id>]`; when run.json was written, the printed "moved:" line additionally ends with `; run.json <run_id>`. Update the usage strings to mention --run-id.
- New file server/scripts/e2e-checkpoint.ts:
  `export type CheckpointResolution = { status: "found"; folder: string; by: "run_json" | "feature_id"; runJson?: { run_id: string; feature_ids: string[]; job_ids: string[]; moved_at: string } } | { status: "none"; reason: string };`
  `export function resolveCheckpoint(opts: { runId: string; home: string; evidenceRoot: string }): CheckpointResolution`
  Rules: snapshots are the direct subfolders of `<home>/moved-aside/`. (1) Those whose run.json parses and has run_id === runId: exactly one -> found by "run_json"; more than one -> none (reason names the count, "ambiguous"). (2) If zero matched by run.json: read `<evidenceRoot>/<runId>/feature.json`, take its `id` (string); missing/unreadable/no id -> none. Among snapshots that have NO run.json, those with a file `features/<id>.json` — exactly one -> found by "feature_id"; zero or more than one -> none. Never parse or compare timestamps or folder names. A snapshot whose run.json names a different run is not eligible for the feature-id match. Reasons are one plain sentence.
  The module should be plain functions with node:fs, following the style of test-server.ts. Later tasks will add restore/rewind functions to this same file.

Acceptance Criteria:
- New test file server/scripts/test-server-run-id.test.ts (temp dirs via mkdtempSync under os.tmpdir(); follow server/scripts/test-server-move-aside.test.ts for how a fake home is built and how isolation/realHome is handled) proves: moveAside with runId writes run.json with the moved feature and job ids and moved_at from `now`; without runId no run.json and result unchanged; bad runId refused; resolveCheckpoint finds by run.json; two snapshots with the same run_id -> none; no run.json + exactly one feature match -> found by feature_id; two feature matches -> none; no match -> none; missing evidence feature.json -> none; a snapshot whose folder-name timestamp would "fit" but has no matching run.json/feature is not chosen.
- Existing tests unchanged and still passing.

Relevant Files:
- server/scripts/test-server.ts (moveAside ~line 307, CLI ~line 395)
- server/scripts/test-server-move-aside.test.ts (patterns)
- Evidence feature.json shape example: /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/2026-11-10T10-31-13-818Z-9hursh/feature.json (has top-level "id")

Files Allowed To Change:
- server/scripts/test-server.ts
- server/scripts/e2e-checkpoint.ts (new)
- server/scripts/test-server-run-id.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken or edit any existing test's assertions.
- Do not touch server/src/**. Do not touch ~/.phone-models-test or ~/.phone-models. Never contact 127.0.0.1:7789 except GET; you do not need any server.
- Never push, never switch branches, never git stash / reset --hard / checkout -- / restore / clean. Do not commit. No shell polling loops; run commands once in the foreground.
- Never copy tokens into any file or output.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/test-server-run-id.test.ts scripts/test-server-move-aside.test.ts scripts/test-server.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
