TASK M63zzzzzk-T1 — Read-only readiness check before the one live fresh run of e2e-front-end-screen

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: read-only commands with stated outputs; nothing is started, stopped or changed.

Goal:
Record, in one evidence file, that the Mac is ready for one live fresh run of e2e-front-end-screen: the prerequisite milestones are DONE, the test server's state versus the current commit, the loop driver and runner are not running, and the owner's real server's pid and start time. Change nothing.

Relevant Requirements:
.harness/milestones.md section "## M63zzzzzk" criterion M63zzzzzk-AC1 (FR226, AC225).

Acceptance Criteria:
- `/Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M63zzzzzk/readiness.md` exists and records, each with the exact command, its exit status and its output (trimmed to the relevant lines), plus the UTC time of the check (`date -u +%Y-%m-%dT%H:%M:%SZ`):
  1. Prerequisites DONE: from `.harness/state.json` (object `milestones` keyed by id), the `status` of each of M63zzzzy, M63zzzzz, M63zzzzza, M63zzzzzb, M63zzzzzc, M63zzzzzd, M63zzzzze, M63zzzzzf, M63zzzzzg, M63zzzzzh, M63zzzzzi (e.g. `python3 -c "import json;m=json.load(open('.harness/state.json'))['milestones'];[print(k,m[k]['status']) for k in [...]]"`). Expected: all DONE.
  2. No runner and no driver running: `pgrep -fl e2e-runner` and `pgrep -fl e2e-driver` (expected: no output, exit 1), and `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run scripts/e2e-driver.ts status` (expected "not running ..."), and `ls -la /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/driver/` (whether driver.pid exists).
  3. Test server vs current commit: `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run scripts/test-server.ts status`; for its pid, `ps -o pid=,lstart=,command= -p <pid>`; and `git -C /Users/ryankenny/Projects/CodingHarnessv2 log -1 --format='%H %cI'` (HEAD and its commit time). The test server exposes no version endpoint, so state: "current commit: YES" only if the server's start time is later than HEAD's commit time, otherwise "current commit: NO (restart needed, the driver's way)". Do NOT run start, stop, restart or move-aside.
  4. Owner's real server on 127.0.0.1:7789: pid from `lsof -nP -iTCP:7789 -sTCP:LISTEN`, start time from `ps -o pid=,lstart=,command= -p <pid>`. Make NO HTTP request to 7789 at all.
  5. Git: `git -C /Users/ryankenny/Projects/CodingHarnessv2 branch --show-current` (expected m63zzzzzk-front-end-screen-live-run) and `git -C /Users/ryankenny/Projects/CodingHarnessv2 rev-parse HEAD main`. Do NOT fetch, pull or push.
  6. The feature exists: `grep -n '"e2e-front-end-screen"' /Users/ryankenny/Projects/CodingHarnessv2/.harness/e2e/test-features.json` (or wherever the driver's featuresPath default points; find it with `grep -n featuresPath server/scripts/e2e-driver.ts`).
- A final line: `Readiness: OK to run` if items 1, 2, 4, 6 hold (all DONE, nothing running, real server listening, feature present) — item 3 NO is allowed and only means the run task restarts the test server first; otherwise `Readiness: NOT OK: <reason>`.
- No other file is created or changed; nothing is started, stopped, restarted or committed.

Relevant Files:
- server/scripts/e2e-driver.ts (status command; featuresPath default; restartServer at ~384-400 for reference only)
- server/scripts/test-server.ts (status command)
- .harness/state.json

Files Allowed To Change:
- .harness/evidence/M63zzzzzk/readiness.md (create)

Constraints:
- Read-only. Never contact 127.0.0.1:7789 over HTTP. Never print or copy any token.
- Each shell call in the foreground, short; nothing backgrounded.
- Do not weaken tests (none involved).

Tests:
test -s /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M63zzzzzk/readiness.md && grep -E '^Readiness: ' /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M63zzzzzk/readiness.md

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
