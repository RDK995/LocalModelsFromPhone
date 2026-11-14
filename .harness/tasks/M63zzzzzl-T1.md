TASK M63zzzzzl-T1 — A queued job that the scheduler does not start names what holds it (reply field waiting_to_start_because + waiting_to_start event)

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: scheduler/job service change across jobQueue.ts, jobs.ts, jobRoutes.ts and the shared api type, with a new HTTP test.

Goal:
When JobScheduler.kick() does not start the earliest queued job, a plain reason for it is available; the job reply (GET /v1/jobs and GET /v1/jobs/{id}) carries it as `waiting_to_start_because` (string, or null when the job is not queued or nothing holds it), and a `waiting_to_start` event with the reason as detail is recorded on the waiting job when the reason is new or has changed — except when the holder is a job that is plainly running (state running), which shows in the reply field only.

Relevant Requirements:
.harness/requirements.md FR228 (lines 4596-4623), item (1); AC227 (lines 6439-6446). Milestone .harness/milestones.md `## M63zzzzzl`, criterion M63zzzzzl-AC1 (verbatim):
"A queued job's reason: tests show the earliest queued job behind an interrupted job, a stopped job and a job waiting for a package answer of another project, behind an unfinished start check and behind a pending feature call each giving its plain waiting_to_start_because in the job reply and exactly one waiting_to_start event with that reason, a second event only when the reason changes, and a job queued behind a plainly running job showing the field with no new event; a started or non-queued job has the field null (AC227, FR228 (1))."

Acceptance Criteria:
- Reason texts (exact shapes, from FR228 (1)): "job <id> (<project>) is <state>" where <state> is a plain phrase for the holder's state (e.g. "interrupted", "stopped", "waiting for a package answer", "waiting for a library step answer", "waiting for a task question answer", "running" — pick plain wording consistent with how the code names these states, and use it consistently); "the start check for job <id> has not finished" (id = the job currently being gated in beginJob, JobService.gating); "a feature model call is in progress" (featureCallsPending > 0). If several hold, pick deterministically (e.g. the start check / feature call first since kick checks starting() first, else the first holder in the jobs list) and document the choice in a code comment.
- The holder set and queue order are exactly the existing holdsQueue / kick rules — do not change which jobs hold the queue or which job starts next.
- `waiting_to_start_because` is computed at reply time (not persisted as a stale field), is null for any job not in the queued state and for a queued job that is not the earliest (or decide: every queued job may show the reason since all wait behind the same holder — either is acceptable, but the earliest queued job must show it and a started/non-queued job must show null). Add it to `JobView` in shared/api.ts as `waiting_to_start_because: string | null` (or optional if that is the convention for computed fields there).
- The waiting_to_start event: recorded on the earliest queued job when kick() finds it held and the reason differs from the last waiting_to_start event's detail on that job (so exactly one per distinct reason; a second only when the reason changes); never recorded when the holder is a plainly running job (state running). Make sure the event actually gets recorded in each tested case — i.e. kick() (or the reason recording) is reached when a job becomes queued behind a holder that already exists, when the gating start check is in flight, and when a feature call is pending; if kick() is not currently called on some of those paths, add the minimal call needed. Saving uses the existing JobStore save path.
- New test file server/src/http/jobsQueueWaitReason.test.ts (HTTP level, built like server/src/http/jobsQueue.test.ts / jobsOllamaVersion.test.ts / jobsPackages.test.ts helpers) covering every case in AC1: earliest queued job behind (a) an interrupted job, (b) a stopped job, (c) a job waiting for a package answer — each of ANOTHER project; (d) behind an unfinished start check (a version gate / installed-models listing that does not answer until the test releases it); (e) behind a pending feature call; each giving its waiting_to_start_because in the reply and exactly one waiting_to_start event with that reason; (f) a second event only when the reason changes; (g) a job queued behind a plainly running job shows the field and gets no new event; (h) a started job and a non-queued job have the field null. Write the test first and record it failing (red) before the implementation.
- Existing tests unchanged: in particular server/src/http/jobsQueue.test.ts:181 expects `events.at(-1)` to be the approved event for a job queued behind a running job — that is why a running holder records no event. Do not edit any existing test file.

Relevant Files:
- server/src/jobs/jobQueue.ts (121 lines; holdsQueue 24-29, JobScheduler 30+, constructor start/starting params ~26-28, kick() 36-48)
- server/src/jobs/jobs.ts (gating 834, set 1710 / cleared 1719 in beginJob 1703; featureCallsPending 839; scheduler constructed ~900 with starting callback `() => this.gating !== null || this.featureCallsPending > 0`; approved event 1592 "proposal N; queued"; start_refused 1736)
- server/src/jobs/jobStore.ts (JobEvent 88, Job 244, save 367)
- server/src/http/jobRoutes.ts (served() at 63; GET /v1/jobs 172-176; GET /v1/jobs/{id} 198-202)
- shared/api.ts (JobView 365-414)
- tests to copy setup from: server/src/http/jobsQueue.test.ts (createServer at 91, fakeOllama 60, api helper 117), server/src/http/jobsOllamaVersion.test.ts (world() at 59 with a version promise and fake tags), server/src/http/jobsPackages.test.ts (package-wait state), server/src/http/jobsStop.test.ts / jobsRestart.test.ts (stopped / interrupted states)

Files Allowed To Change:
- server/src/jobs/jobQueue.ts
- server/src/jobs/jobs.ts
- server/src/jobs/jobStore.ts (only if the event kind needs registering in a type union)
- server/src/http/jobRoutes.ts
- shared/api.ts
- server/src/http/jobsQueueWaitReason.test.ts (create)
- any other file whose only change is adding the new event kind to an exhaustive union/switch the typecheck demands (list it in your return)
- .harness/evidence/M63zzzzzl-T1-*.log (your red/green logs)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour, prompts, schemas, queue order or holding rules.
- Do not introduce dependencies. Do not weaken or edit existing tests.
- Another worker may be editing server/scripts/e2e-runner.ts and adding server/scripts/e2e-runner-queue-check.test.ts at the same time; do not touch those, and a typecheck error located only in those files is not yours (report it, do not fix it).
- Never contact 127.0.0.1:7789. Do not commit; no git stash/reset/checkout/restore/clean.
- Run tests from server/, in the foreground, at most ~8 files per bun test run.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsQueueWaitReason.test.ts src/http/jobsQueue.test.ts src/http/jobsOllamaVersion.test.ts src/http/jobsModelConfig.test.ts src/http/jobsPackages.test.ts src/http/jobsStop.test.ts src/http/jobsRestart.test.ts && bun run typecheck

Return:
- Summary (include the exact reason strings used)
- Files changed
- Tests run (with pass/fail counts; red run included)
- Test result
- Unresolved issues
