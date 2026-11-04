# M64-T25 snapshot: feature a32f6a77-652d-43e8-be72-eec27b24617f (test-frontend-4)

Read-only GET snapshot taken during the owner's live phone session. Token sent as an Authorization Bearer header; token never printed or written.

## Time

- `date -u +%FT%TZ` → 2026-11-04T15:45:49Z
- `date +%FT%T%z` → 2026-11-04T15:45:49+0000 (phone 15:35 local matches the server pause-decision time 15:35:19Z, so local and UTC are the same here)

## Feature

Requests: `GET http://127.0.0.1:7789/v1/features/a32f6a77-652d-43e8-be72-eec27b24617f` → HTTP 200 → `feature-a32f6a77-snapshot.json` (75360 bytes)

Verbatim:
- state = "running"
- progress = "job 1 of 4"
- current_job = 1
- pause_step = null
- pause_reason = null
- pause_choices = null
- pause_suggested = null
- pause_decisions (4 entries; newest verbatim): {"at": "2026-11-04T15:35:19.260Z", "step": "job", "choice": "try_again", "reason": "Job 1 (Scaffold the Vite + Tailwind entry point) is stuck: The model gave no usable scenario proposal in 3 attempts."}
- updated_at = "2026-11-04T15:36:32.347Z"
- jobs = [{"id": "86c0f29e-5106-47d2-876e-fe99652a077a", "title": "Scaffold the Vite + Tailwind entry point", "outcome": "stuck", "ended_at": "2026-10-30T07:12:56.971Z"}, {"id": "7803dada-bd6d-4dfe-9c56-15fdcb1ba878", "title": "Scaffold the Vite + Tailwind entry point", "index": 1}]
- job_requests[1] = {"at": "2026-11-04T15:36:32.347Z", "index": 1, "job_id": "7803dada-bd6d-4dfe-9c56-15fdcb1ba878", "request_rewrite": {"outcome": "rewritten"}} (job_id / title: "Scaffold the Vite + Tailwind entry point" in jobs list; rewritten marker present)
- job_requests[0] = job 86c0f29e-5106-47d2-876e-fe99652a077a, request_rewrite.outcome "rewritten" (at 2026-10-30T07:12:03.319Z)

## Live

Request: `GET .../a32f6a77-652d-43e8-be72-eec27b24617f/live` → HTTP 200 → `feature-a32f6a77-live.json` (137 bytes, under the 4000-char limit, full body):

```
{"feature_id":"a32f6a77-652d-43e8-be72-eec27b24617f","kind":"waiting","step":null,"thinking":"","words":"","waiting":"Job 1 is starting"}
```

## Jobs

### Job 86c0f29e-5106-47d2-876e-fe99652a077a (old, stuck)

Request: `GET /v1/jobs/86c0f29e-5106-47d2-876e-fe99652a077a` → HTTP 200 → `job-86c0f29e-snapshot.json`
- state = "stuck"
- waiting_for = null
- stuck.reason = "The model gave no usable scenario proposal in 3 attempts."
- stuck.failing_check = "scenario_proposal"
- created_at = "2026-10-30T07:12:03.319Z"
- updated_at = "2026-10-30T07:12:56.965Z"

### Job 7803dada-bd6d-4dfe-9c56-15fdcb1ba878 (new, created by the Try again)

Request: `GET /v1/jobs/7803dada-bd6d-4dfe-9c56-15fdcb1ba878` → HTTP 200 → `job-7803dada-snapshot.json`
- state = "running"
- stage = "checking"
- waiting_for = null
- stuck = null
- work_started = true
- queued_at = "2026-11-04T15:42:52.329Z"
- created_at = "2026-11-04T15:36:32.346Z"
- updated_at = "2026-11-04T15:44:57.807Z"
- worktree.branch = "ken-code/7803dada-bd6d-4dfe-9c56-15fdcb1ba878"
- events (kind @ time): created 15:36:32.346Z; request_rewritten 15:36:32.346Z; no_questions 15:37:04.335Z; proposed 15:37:11.330Z; scenario_review 15:37:32.524Z; approved 15:42:52.329Z; worktree_created 15:42:53.503Z; feature_written 15:42:53.517Z; step_file_checks 15:45:02.106Z ("attempt 1: passed; safe fixes changed features/steps/job-7803dada-bd6d-4dfe-9c56-15fdcb1ba878.ts")
- last model_call: step "step_definitions", model "qwen3-coder-next:latest", outcome "ok", at 15:44:57.807Z

## Differences vs T22 (`.harness/evidence/M64/feature-a32f6a77-T22.json`)

| field | before (T22, 2026-10-30) | after (2026-11-04 15:45:49Z) |
|---|---|---|
| state | "paused" | "running" |
| progress | "job 1 of 4" | "job 1 of 4" (unchanged) |
| current_job | 1 | 1 (unchanged) |
| pause_step | "job" | null |
| pause_reason | "Job 1 (Scaffold the Vite + Tailwind entry point) is stuck: The model gave no usable scenario proposal in 3 attempts." | null |
| pause_choices | ["try_again", "replan", "stop"] | null |
| pause_suggested | "try_again" | null |
| updated_at | "2026-10-30T07:12:56.972Z" | "2026-11-04T15:36:32.347Z" |
| jobs | 1 entry (86c0f29e, outcome "stuck") | 2 entries (86c0f29e unchanged; new 7803dada, no outcome yet) |
| job_requests | 1 | 2 |
| pause_decisions | 3 | 4 (new try_again at 2026-11-04T15:35:19.260Z, step "job") |
| model_calls | 19 | 20 |
| plan_approved_at | "2026-10-30T07:11:09.180Z" | unchanged |

## Token counts (grep -c -F against each file; token value not printed)

- feature-a32f6a77-snapshot.json: 0
- feature-a32f6a77-live.json: 0
- job-86c0f29e-snapshot.json: 0
- job-7803dada-snapshot.json: 0
- snapshot-a32f6a77.md: checked by a grep run after this file was written (the file contains no token value; see handback)

Answer: RETRY STILL RUNNING — the Try again created job 7803dada-bd6d-4dfe-9c56-15fdcb1ba878 (queued 15:42:52Z, approved), which is now in stage "checking" (state "running"; step-file checks passed on attempt 1 at 15:45:02Z, last model call step_definitions ok at 15:44:57Z)
