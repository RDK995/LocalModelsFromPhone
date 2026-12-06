TASK M63zzzzzl-T2 — FR228 (2): the start check has a time limit, so a queued job whose start check never answers is refused instead of holding the queue forever

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: race in verdictToStart feeding the existing start_refused path, plus a new HTTP test.

Goal:
In server/src/jobs/jobs.ts, `verdictToStart()` (~1775) awaits `reviewModelRefusal()` (which awaits `this.models.installedModels()`, ~1762) and `this.versionGate.verdict()` (~1781) with no limit. If either never answers, `startAfterVerdict` (~1721) never finishes, `this.gating` is never cleared and every queued job of every project waits forever.
1. Race the installed-models listing and the version verdict (together, i.e. the whole check after the configRefusal short-circuit) against a time limit. Default 120000 ms. Make it settable through an optional JobModelOptions field (interface ~684, next to `ollamaVersion` / `installedModels`; e.g. `startCheckLimitMs?: number`, with a doc comment citing FR228 (2)). If createServer (server/src/http/server.ts) must thread it for the HTTP test, add only that passthrough.
2. On timeout the verdict is exactly `{ ok: false, reason: "The start check did not answer within 2 minutes; the job was refused." }` (this text, word for word, even when the limit is shortened for a test). The existing path then makes the job stuck with a `start_refused` event whose detail equals `stuck.reason`, clears `gating` in the existing `finally`, and calls `scheduler.kick()`, so the next queued job starts. Do not add a new refusal path. Clear the timer when the check answers first (no dangling timer keeping the process or tests alive). A gate that answers under the limit behaves exactly as today. verdictToStart must still never throw.
3. The resume path (~1395) also calls verdictToStart; it gets the same limit automatically — that is intended; do not change it otherwise.
4. New test file server/src/http/jobsStartCheckTimeout.test.ts (follow the style of server/src/http/jobsOllamaVersion.test.ts / jobsModelConfig.test.ts), with the limit shortened (e.g. 200 ms):
   (a) a never-resolving version gate (ollamaVersion that never resolves) → the queued job becomes stuck; its last start_refused event's detail equals its stuck reason and is the text above; a second queued job (approved after the first) then starts (leaves queued / becomes running or later).
   (b) separately, a never-resolving installed-models listing (with a job model config naming a review model, so it is consulted) → same outcome as (a).
   (c) a gate that answers under the limit → job starts as today (no start_refused).
   Write the tests first and record the red run (the new tests failing / timing out before the change) in .harness/evidence/M63zzzzzl-T2-red.log; keep each test's own bun timeout bounded (e.g. a few seconds) so red fails rather than hangs.

Relevant Requirements: .harness/requirements.md FR228 lines 4596-4625, (2) at 4611-4614; AC227 at line 6439. Criterion M63zzzzzl-AC2 (in .harness/state.json / .harness/milestones.md `## M63zzzzzl`): "The start check limit: with the limit shortened for the test, a never-resolving version gate, and separately a never-resolving installed-models listing, make the queued job stuck with a start_refused event whose detail equals its stuck reason and says the start check did not answer in time, and the next queued job then starts; a gate that answers under the limit behaves as today."

Acceptance Criteria:
- AC2's three cases each have a named passing test in jobsStartCheckTimeout.test.ts.
- Every test in the Tests line passes; typecheck exit 0; planReplay and redReplay pass.
- No existing test file is edited (git diff of existing test files is empty).
- Every prompt and schema unchanged; queue order and holding rules unchanged; FR228 (1) behaviour from T1 (waiting_to_start_because, waiting_to_start event) unchanged.

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/server.ts (only an option passthrough, if needed)
- server/src/http/jobsStartCheckTimeout.test.ts (new)
- .harness/evidence/M63zzzzzl-T2-*.log

Constraints:
- Unattended run: nobody is at the keyboard; never ask questions — if blocked, return FAIL with the reason. Never push; never commit. Never git stash, reset --hard, checkout -- <path>, restore, clean. Never restart com.harness.server, never use launchctl; 127.0.0.1:7789 GET only (tests never contact it). No shell while/until polling loops or sleep-and-check. Never copy tokens into any file/log/message.
- Tests from server/, foreground only, never backgrounded, at most ~8 files per bun test run. No full suite.
- Do not touch .harness/evidence/e2e/**, server/src/jobs/orkerTurn.ts, server/scripts/e2e-runner-package.test.ts (not this task's). Do not change any existing test's assertions; if the change cannot pass without that, stop and return FAIL naming the test and line.
- Built red, green, refactor.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsStartCheckTimeout.test.ts src/http/jobsQueueWaitReason.test.ts src/http/jobsQueue.test.ts src/http/jobsOllamaVersion.test.ts src/http/jobsModelConfig.test.ts src/http/jobsRestart.test.ts src/http/jobsStop.test.ts && bun run typecheck && bun test src/jobs/planReplay.test.ts && bun test src/jobs/redReplay.test.ts

Return: Summary; Files changed; Tests run (counts per command); Test result (PASS/FAIL); Red evidence path; Unresolved issues.
