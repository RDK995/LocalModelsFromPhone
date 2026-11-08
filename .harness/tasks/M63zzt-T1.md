TASK M63zzt-T1 — Read-only pre-check, then restart the test server through the trial wrapper

Tier: Mid (sonnet). Routing: reason_code NOT_LOW_RISK — live environment on the owner's Mac; a wrong action (touching the real server or ~/.phone-models) is expensive and hard to undo. Procedure is explicit.

Common rules: read .harness/tasks/M63zzt-common.txt first and obey it. No code changes in this task.

Goal:
Record a read-only pre-check, restart the TEST server (port 7799) through the trial wrapper, and record that it answers. Write everything to .harness/evidence/M63zzt/precheck.md (UTC timestamps, each command and its verbatim output, trimmed where long).

Relevant Requirements:
AC164 (.harness/requirements.md lines 3853-3859), FR137 (lines 1572-1643). Milestone M63zzt in .harness/milestones.md (line ~3183).

Acceptance Criteria (M63zzt-AC1):
1. No runner or driver process running: `cd server && bun run scripts/e2e-driver.ts status` output; `ps -axo pid,ppid,lstart,command` filtered for e2e-driver / e2e-runner / runner (record matching lines, cut to ~250 chars). NOTE, known and expected: this session was launched by `bun run /Users/ryankenny/.claude/jobs/19e4cb85/tmp/build-menu.ts` (pid ~93005) which started a `claude -p /harness:implement M63zzt ... --name e2e-build-M63zzt` session (pid ~3232). Those are the milestone-build script and this session, NOT the e2e driver or runner; record them and say so. If a real e2e-driver (`scripts/e2e-driver.ts run`) or e2e runner process IS running, STOP: do not restart anything, record it, return BLOCKED.
2. Real server untouched, GET only: the pid listening on 127.0.0.1:7789 (`lsof -nP -iTCP:7789 -sTCP:LISTEN`) and its start time (`ps -o pid,lstart,command -p <pid>`), taken BEFORE and AGAIN AFTER the test-server restart — must be identical. One GET to 127.0.0.1:7789 (e.g. `curl -s -m 5 http://127.0.0.1:7789/health` or whatever GET health path exists; find it in server/src) — status code only, no body containing secrets.
3. `~/.phone-models` unchanged: before and after the restart, record `ls -la ~/.phone-models` and `shasum -a 256` of each regular file directly in it whose name ends .json (NOT the contents; do not print file contents, they may hold secrets). Before and after must match.
4. `cat ~/.phone-models-trial/job-model.json` (this one is safe) names model `qwen3.6:35b-a3b` and review_model `qwen3.8:27b`.
5. The branch the test server runs: the test server runs the code in /Users/ryankenny/Projects/CodingHarnessv2 (server/scripts/test-server.ts:30,214-217). Record `git branch --show-current` and `git rev-parse HEAD` (expected m63zzt-restart-loop-trial-model at a3acf596 or a later commit on it), and for each of M63zzq, M63zzr, M63zzs, M63zzu, M63zzv, M63zzn find its "<id> DONE" commit (`git log --oneline --grep '^<id> DONE'`) and show `git merge-base --is-ancestor <sha> HEAD; echo $?` = 0.
6. Test server status before (how test-server.ts reports status — read its usage at the top of server/scripts/test-server.ts), then restart it ONLY via `bash /Users/ryankenny/.phone-models-trial/test-server.sh <subcommand>` (the subcommand that restarts / stops+starts per the usage; run as a single foreground command with a timeout; if it needs stop then start, that's two invocations of the wrapper). Never use launchctl. Then show it answers on 127.0.0.1:7799 (a GET health request, status code) and the new pid/start time.

Relevant Files:
- server/scripts/test-server.ts (read only), server/scripts/e2e-driver.ts (read only, usage lines 7-30)
- /Users/ryankenny/.phone-models-trial/test-server.sh, job-model.json (read only)

Files Allowed To Change:
- .harness/evidence/M63zzt/precheck.md (new)

Tests:
test -s .harness/evidence/M63zzt/precheck.md && curl -s -o /dev/null -w '%{http_code}\n' -m 5 http://127.0.0.1:7799/<health path you used>   (put the exact command you used at the end of precheck.md under "Verification command")

Return: the worker return contract (Summary, Files Changed, Tests Run, Validation Artifact, Result, Current Commit, Handoff Artifact, Completed Work, Remaining Work, Unresolved Issues). In Summary give: real server pid+start before/after, test server pid+start after, job model line, ancestor results.
