TASK M63zv-T3 — the driver's practice run proves the problem and fix updates end to end, including a sender that fails, and the milestone's safety and typecheck evidence is recorded

Routing: tier Mid, model sonnet, reason_code NOT_EASILY_VERIFIED, detail "practice run spawns the real driver process with fakes; the evidence must be read from its alerts and round log".

Goal:
T1 and T2 (committed on this branch) make the driver send an information-only phone update after a diagnosis ("problem") and after a planned fix ("fix"), via the same alert channel (`--alert-to-file` in practice), and note each outcome in the round log as `- Phone update (problem|fix): sent: <text>` or `... not sent: <detail>`. Extend the practice run (server/scripts/e2e-driver-practice.ts, entry `bun run scripts/e2e-driver-practice.ts [--out-dir <folder>]`) and its test so it proves this through the real driver process:

1. "full" scenario: additionally check (add to ScenarioResult/problems, do not change existing expected values) that the alerts recorded for the scenario are, in order: the problem update (contains the fake diagnosis's phone_update text), the fix update (contains the fake plan's phone_update text), then the end alert; that neither update contains "?"; that the round log has one `- Phone update (problem): sent:` and one `- Phone update (fix): sent:` line on the failed run's entry; and that the loop carried on (the existing expected step order, which already continues past diagnose and plan-fix, still holds — updates are not steps).
2. New scenario "update-not-sent": same plan as "full", but the alert sender fails for updates. Choose the least invasive fake that makes the update send fail while still running the real driver, e.g. a practice-only option or an alert target that cannot be written; if you need a driver option for it, add one only as a narrowly named practice/test option in e2e-driver.ts and say so. Check: round log has `- Phone update (problem): not sent:` and `- Phone update (fix): not sent:` lines; the loop still reaches end-condition with the same step order as "full".
3. Run the practice run once with `--out-dir ../.harness/evidence/M63zv/practice` (path relative to server/; confirm it lands in the repo's .harness/evidence/M63zv/practice) and keep its output files as evidence.
4. Write .harness/evidence/M63zv/safety.md with, each with the command and its output: `git log --oneline main -1` and `git rev-parse main` (expect 04bb92b7be06984856c1dd1c34b52e2533f656e3 unless the record shows otherwise; just record what it is), `git rev-parse origin/main`, `git status --porcelain`, a grep of the practice output folder for `7789` (expect none; practice runs with --no-real-url), and the result of the server typecheck `cd server && bun run typecheck`.

Relevant Requirements:
FR142 (4), (5); Edge Case "A problem or fix update fails to send"; AC140; FR141 (2). Milestone M63zv-AC1..AC4.

Acceptance Criteria:
- server/scripts/e2e-driver-practice.test.ts covers the new checks of "full" and the "update-not-sent" scenario (through the practice harness's existing pattern), and passes.
- Practice evidence under .harness/evidence/M63zv/practice/ shows for "full": alerts problem -> fix -> end, round log `sent` notes; for "update-not-sent": `not sent` notes and end-condition.
- .harness/evidence/M63zv/safety.md exists with the items above.
- No existing test's assertions change.
- Tests command passes with 0 failures; strict tsc passes; `bun run typecheck` exits 0.

Relevant Files:
- server/scripts/e2e-driver-practice.ts, server/scripts/e2e-driver-practice.test.ts
- server/scripts/fixtures/e2e-driver-practice/ (claude, runner, test-server)
- server/scripts/e2e-driver.ts, server/scripts/e2e-alert.ts (read; e2e-driver.ts change only if the fake sender needs a narrowly named option)

Files Allowed To Change:
- server/scripts/e2e-driver-practice.ts
- server/scripts/e2e-driver-practice.test.ts
- server/scripts/fixtures/e2e-driver-practice/claude
- server/scripts/e2e-driver.ts (only for a narrowly named practice/test sender option, if needed)
- .harness/evidence/M63zv/ (new evidence files)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- Never run a real `claude`; never contact 127.0.0.1:7789 (no request of any kind); never push, commit, stash, or touch main; never git checkout another branch.
- Foreground only; only the files in Tests; never the full suite. Kill any leftover e2e-driver / caffeinate process the practice run leaves and say so.

Tests:
cd server && bun test scripts/e2e-driver-practice.test.ts scripts/e2e-driver-core.test.ts scripts/e2e-driver.test.ts scripts/e2e-driver-sessions.test.ts scripts/e2e-round-log.test.ts && bunx tsc --noEmit --strict --skipLibCheck --target es2022 --module esnext --moduleResolution bundler --types bun-types scripts/e2e-driver-practice.ts scripts/e2e-driver-practice.test.ts scripts/e2e-driver.ts scripts/e2e-driver-core.ts scripts/e2e-round-log.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues

Note from T2 (committed): e2e-driver-practice.ts now exports `isUpdateLine(line)` — an alerts.txt line is an update when its text starts with "Practice: " (both fixture phone_update texts) or matches the core's two fallback wordings exactly; `ScenarioResult.alerts` holds only stop alerts and `ScenarioResult.updates: string[]` holds update lines. Build on that; if a scenario makes updates fail to send, they will be absent from alerts.txt and must be proven from the round log's `not sent` notes. This task's practice run is also the only end-to-end proof of the driver's real sendUpdate path and makeRoundLogSink.note (T2 has no direct test of those), so make the round-log checks explicit.
