# M63zzt T2 driver start evidence

## Before start (2026-11-08T19:58:35Z)
`bun run scripts/e2e-driver.ts status` (exit 0): not running (last outcome: round-limit: round limit 5 reached)
`grep -c '^## Run ' round-log.md` = 19; last line 418 `## Run 19`

## Start (2026-11-08T19:58:37Z, once)
`bun run scripts/e2e-driver.ts start --round 0 --feature e2e-front-end-screen --test-server-cmd "bash /Users/ryankenny/.phone-models-trial/test-server.sh"`
Output: driver started: pid 4364 ; exit 0

## Right after (2026-11-08T19:58:39Z)
status: running: pid 4364, current step: no step recorded yet
current-step.json: not yet present
driver.log tail: ...caffeinate pid 4367 (earlier lines from the previous loop ended with "loop ended: round-limit: round limit 5 reached")

## Wait
One 580s wait ended exit 142 (alarm); the entry had already appeared (line 437) during it.
At 2026-11-08T20:08Z status: running: pid 4364, current step: build (milestone M63zzw) since 2026-11-08T20:01:47.005Z
current-step.json: {"step":"build","milestone":"M63zzw","startedAt":"2026-11-08T20:01:47.005Z","driverPid":4364}
driver.log tail:
2026-11-08T19:58:40.435Z step run attempt 1: finished
2026-11-08T19:59:30.469Z update sent via ntfy: HTTP 200, id GgOvGwG8cBHT
2026-11-08T20:01:46.957Z update sent via ntfy: HTTP 200, id kklCDsorLP3k

## Round-log entry (verbatim)
```
## Run 20
- Round: 0
- Feature: e2e-front-end-screen
- Run id: 2026-11-08T19-58-40-104Z-bc9ly9
- Run folder: .harness/evidence/e2e/2026-11-08T19-58-40-104Z-bc9ly9/
- Code commit: 8a27dbbbd556a26f7128dbb8168d84621b3a9625
- Result: fail
- Runner's reason: FAIL e2e-front-end-screen: POST /v1/projects was refused with 409: A project named "e2e-front-end-screen" already exists.
- Diagnosis: .harness/evidence/e2e/2026-11-08T19-58-40-104Z-bc9ly9/diagnosis.md
- Question to owner (word for word): -
- Owner's answer (word for word): -
- Question 2 to owner (word for word): -
- Owner's answer 2 (word for word): -
- Fix milestone: M63zzw
- Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)")
- Note to owner (word for word): The front end screen test stopped in its first second because the test server still had the project from an earlier run with the same name, so it refused to make a new one; nothing was built and the model was never asked anything. The fix makes the loop move any such leftover project out of the way before each run, and makes the report say plainly when a leftover was the cause. This is built as its own piece of work, and the same test runs again once it is done.
- Date: 2026-11-08T19:58:40.435Z
- Step: diagnose attempt 1: finished
- Phone update (problem): sent: The front end screen test stopped straight away because the test server still had the project from an earlier run under the same name, so it would not make a new one. Nothing was built and the model was never asked anything. The loop only clears old test projects after a fix, not before every run, so the fix is to have it clear them every time.
- Step: plan-fix attempt 1: finished
- Phone update (fix): sent: Before each test run, the loop will now check whether the test server still holds a project left over from an earlier run with the same name, and move it out of the way first. That should stop runs failing in their first second before any work starts. If a leftover ever still gets through, the report will say so plainly instead of looking like an app failure.
```

## Run folder (.harness/evidence/e2e/2026-11-08T19-58-40-104Z-bc9ly9)
ls: diagnosis.json diagnosis.md fix-plan.json git-log.txt jobs real-server.jsonl report.md requests.jsonl runner.log 
ls jobs/: (empty)
runner.log tail:
2026-11-08T19:58:40.374Z the owner's real server is idle; starting the run (it was never busy)
2026-11-08T19:58:40.376Z the run failed: POST /v1/projects was refused with 409: A project named "e2e-front-end-screen" already exists.
report.md line 6: - Where it stopped: in the project stage, with the feature in state "not started"

## Which holds
(b) holds, (a) does not. Stop reason: POST /v1/projects refused 409, project "e2e-front-end-screen" already exists on the test server (leftover). No job was created: no job event files, so checks_frozen count = 0 and step_definitions count = 0 (nothing to grep; jobs/ empty). The feature never reached the model.

## Final status
running: pid 4364, current step: build (milestone M63zzw) since 2026-11-08T20:01:47.005Z
Driver left running (pid 4364); it moved on to a fix build for M63zzw.
