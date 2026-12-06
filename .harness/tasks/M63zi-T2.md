TASK M63zi-T2 — live isolation check on the Mac: test server vs the owner's real server

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — one new proof script built on the T1 launcher, run once live; the safety rules (GET-only to the real server, no restart) are explicit and checkable from the script's own request log.

Goal:
A new script `server/scripts/test-server-live-check.ts` proves on this Mac that the test server is isolated from the owner's real server, and is run once, live, with its evidence filed under `.harness/evidence/M63zi/`.

Background (decided, do not re-decide):
- The launcher is `server/scripts/test-server.ts` (task M63zi-T1, committed). Read it first; use its exported functions (or its CLI) with its DEFAULT home `~/.phone-models-test/` and default port — that is the real test-server setup this check proves. The test server may be started, stopped and restarted freely.
- The owner's real server is launchd job `com.harness.server` on 127.0.0.1:7789, token in `~/.phone-models/token`. It may ONLY be sent GET requests, and it must NEVER be restarted, stopped, or touched with launchctl other than read-only `launchctl list com.harness.server` / `launchctl print gui/$(id -u)/com.harness.server` to read its pid. Reading its token file to send GETs is allowed (FR134: read-only requests).
- Real data to fingerprint (read only): `~/.phone-models/jobs/`, `~/.phone-models/features/`, `~/.phone-models/projects.json`, the `projects_root` folder named in that file (default `~/Projects/ken-code/`) — top-level listing only, and `~/.phone-models/worktrees/` top-level listing. Fingerprint = sha256 of each file in jobs/ and features/ and of projects.json, plus a sha256 of each folder's sorted top-level name listing.

Steps the script performs, in order, logging every HTTP request it sends (method, URL, status) to a request log:
1. Before: real server pid (from launchctl, read-only) and its start time (`ps -o lstart= -p <pid>`); real fingerprints; real GET /v1/jobs and /v1/features (save bodies). If the real server has a job or feature step running, stop and report BUSY without starting anything. BUSY RULE (owner decision 2026-11-06, "Waiting isn't busy", amended after attempt 3): the real server is busy ONLY when something is actually running or queued — a job in state `running`, `queued` or `clarifying`; or a feature in state `asking` or `planning` (its own model call); or a feature with `waiting_for_mac === true`. A feature in state `running`, `paused`, `waiting_for_you` or `waiting_for_plan_approval` whose jobs are none of `running`/`queued`/`clarifying` is NOT busy — it only waits for the owner. Jobs in `waiting_for_you`, `stuck`, `ready_for_sign_off` etc. are NOT busy. (Attempt 3 wrongly treated feature state `running` itself as busy; the owner's feature a32f6a77 is `running` but only waiting for the owner, which must not block.) Put the rule in one exported pure function (e.g. `isRealServerBusy(jobs, features)` returning the busy job/feature ids) so it is unit-tested.
2. Start the test server (launcher). GET /v1/jobs, /v1/features, /v1/projects on it with its token: record they are empty lists (if a previous run left items in the test home, that is acceptable only if the test home is reset first — the script may delete and recreate `~/.phone-models-test/` before starting, after checking that path is exactly `<homedir>/.phone-models-test`). Record that a GET with the real token to the test server is refused.
3. On the test server only: create a new empty project from the TypeScript kit (read server/src/http routes for the project-create POST and its body; give it a name like `m63zi-check-<timestamp>`), wait until it is ready, ask for a feature on it (POST /v1/features with a short description), then stop that feature (POST /v1/features/{id}/stop; if stop is not allowed in the state it is in, wait briefly and retry until it is, bounded to ~5 minutes; record the final state). Record the feature id.
4. Restart the test server (launcher restart), confirm it serves again and still lists that feature (its own data persisted), then stop it.
5. After: real GET /v1/features — the test feature id is NOT in it; real fingerprints again — byte-identical to before; real server pid and start time — identical to before.
6. Write to `.harness/evidence/M63zi/`: `live-check.json` (all before/after values, ids, pass/fail per check), `requests.log` (every request; every line to port 7789 must be GET), `report.md` (short plain-words summary with PASS/FAIL per check), and a copy of the test server's `server.log`. Exit 0 only if every check passes.

Relevant Requirements:
FR134, AC132; milestone criteria M63zi-AC1 (live part), M63zi-AC3 (com.harness.server pid and start time unchanged), M63zi-AC4 (.harness/milestones.md section "## M63zi").

Acceptance Criteria (for this task):
1. The script exists and does steps 1-6; any request it would send to 127.0.0.1:7789 that is not GET is impossible by construction (one helper for the real server that only issues GET).
2. It is run once live: `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun scripts/test-server-live-check.ts` exits 0, and `.harness/evidence/M63zi/live-check.json`, `requests.log`, `report.md` and the server log copy exist and show every check PASS.
3. A small unit test `server/scripts/test-server-live-check.test.ts` (no live calls) covers the pure parts: the fingerprint function (identical dirs -> equal, one changed byte -> different) and that the real-server helper refuses any method other than GET, and the busy rule: a `running` feature with only `waiting_for_you`/`ready_for_sign_off`/`stuck` jobs -> not busy; a `running` or `queued` or `clarifying` job -> busy; an `asking` or `planning` feature -> busy; `waiting_for_mac: true` -> busy. Red first for this test, then implement.

Previous Attempt (attempt 3, Mid/sonnet, BLOCKED — not a code failure): script and unit test were built (5 pass 0 fail, typecheck 0) and are left UNTRACKED in the tree at server/scripts/test-server-live-check.ts and server/scripts/test-server-live-check.test.ts — build on them, do not start over. Its live run exited 2 "BUSY: 0 job(s), 1 feature(s) active" because BUSY_FEATURE_STATES included `running`; the owner has since ruled waiting is not busy (rule above). Change the busy rule, add its unit tests (red first), then do the live run. Evidence of attempt 3: .harness/evidence/M63zi-T2-worker.log. If under the new rule the real server is genuinely busy, do not wait or retry: return BLOCKED with the busy job/feature ids and states.
4. If step 1 reports BUSY, do not wait or retry: return BLOCKED with the reason. If anything about the real server looks like it would need a restart or a non-GET request, stop and return BLOCKED.

Relevant Files:
- server/scripts/test-server.ts (launcher, from T1)
- server/src/http/*.ts routes for projects and features; shared/api.ts state names
- server/src/jobs/projects.ts (projects.json shape)

Files Allowed To Change:
- server/scripts/test-server-live-check.ts (new)
- server/scripts/test-server-live-check.test.ts (new)
- .harness/evidence/M63zi/ (new files only)

Constraints:
- Follow existing repository patterns. No new dependencies. Do not weaken tests; do not edit existing tests, server/src, or test-server.ts (if the launcher has a bug that blocks this, stop and report it under Unresolved Issues).
- Never restart, stop, or send a non-GET request to the owner's real server. Never write under ~/.phone-models/ or the real projects root.
- Do not use git stash / restore / reset / clean. Do not commit. Leave the test server stopped at the end.
- Run only the commands below, in the foreground.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/test-server-live-check.test.ts && bun run typecheck && bun scripts/test-server-live-check.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
