TASK M63zzzzzn-T2   (tier: Mid, model sonnet, reason ORDINARY_IMPLEMENTATION)

Read first: .harness/tasks/_M63zzzzzn-rules.txt (session rules, test groups). T1 (commit 5da6b900) already changed steps.run in e2e-driver.ts; leave that behaviour as it is.

Goal:
The stale-driver guard (FR230 (1)): the fix-loop driver notices when its own code (e2e-driver.ts and the local files it imports) has changed since it started, and instead of running a test on its old in-memory code it stops its loop with a new "code-changed" outcome and starts a fresh detached copy of itself that carries on at the same feature, round and pending resume point. Built red -> green -> refactor with a new test file.

Relevant Requirements:
FR230 (1), AC229 in .harness/requirements.md (grep -n 'FR230'). Background: .harness/evidence/e2e/2026-11-14T15-52-47-112Z-znrbpk/diagnosis.md (the driver process started before a fix was built kept the old code).

Exact behaviour:
1. Fingerprint helper (exported, e.g. `driverCodeFingerprint(entry: string): string` — put it where it fits, e2e-driver.ts or a small helper in e2e-driver-core.ts; must not import anything heavy): sha256 over the contents of the entry file and every local file reached through its relative import lines — a small static scan of `from "./..."` / `from "../..."` (also `import "./..."` if trivial), recursively, resolving `.ts` (and `/index.ts` if needed), only files inside server/ (ignore paths that escape server/ or do not exist), each file visited once, in a deterministic order (e.g. sorted paths; include path + contents in the hash).
2. e2e-driver-core.ts: new optional DriverDeps hook `codeChanged?: () => boolean`. In runLoop's for-loop (about lines 343-392), before the run attempt and AFTER any forceFresh restart, call it when present; when it returns true, runLoop returns an outcome with a new StopKind "code-changed" carrying { feature, round, resumeFrom? } (resumeFrom = the resume point that the run step was about to use, if any). It must NOT call roundLog.end and must NOT call deps.alert. alertText gets a plain case for "code-changed" so the exhaustive switch typechecks (it is never sent). Hook absent or false: the loop behaves exactly as today. Look at how other outcomes are shaped (the Outcome/LoopOutcome type) and extend that type minimally.
3. DriverStart run variant gains `resumeFrom?: string`: `{ at: "run"; feature?: string; resumeFrom?: string }`; runLoop's first run step uses it as the resume point (look at how a resumed run step is driven today via steps.run(feature, { resumeFrom }) and the resume-loop logic, and make the first iteration use start.resumeFrom).
4. e2e-driver.ts run(): compute the fingerprint once at driver start; pass `codeChanged: () => driverCodeFingerprint(<this file>) !== startPrint` in deps. New CLI option `--resume-from <runId>` (add to VALUE_OPTIONS ~678; valid only with --feature, mirror how --resume-run is validated) giving DriverStart { at: "run", feature, resumeFrom }. On a "code-changed" outcome run(): logs "the driver's code changed since it started; starting a fresh copy", writes outcome.json as for other outcomes, and spawns a detached fresh copy the same way start() does (~752-789: same driver.log, same bun entry, pid file written with the child's pid) with argv from an exported pure builder, e.g. `freshCopyArgs(originalArgs: string[], o: { feature: string; round: number; resumeFrom?: string }): string[]` which keeps every other option unchanged and removes --feature/--round/--start-at/--milestone/--resume-run/--resume-from (with their values), then appends `--feature <f> --round <r>` and `--resume-from <id>` when pending. Record the spawn in commands.log the way other commands are recorded. run() must NOT delete the pid file on that path (the fresh copy now owns it; today run() deletes it at normal end ~867 and on error ~884 — skip the deletion for code-changed). Factor the spawn so start() and this path share it if that is simple.

Acceptance Criteria (M63zzzzzn-AC1):
- runLoop with a codeChanged hook that turns true before a run step returns outcome kind "code-changed" with the feature, round and pending resume point, calls no alert and does not end the round log;
- with the hook false or absent the loop runs as today;
- the fingerprint covers e2e-driver.ts and the local files it imports, and changes when one of them changes (test with a temp dir of fake .ts files: entry imports ./a which imports ../b inside the root; changing b changes the print; changing an unrelated file does not);
- the fresh copy's argument list keeps every other option and names the same feature, round and (when pending) --resume-from;
- --resume-from with --feature starts the loop at a resumed run step (test via runLoop with DriverStart { at: "run", feature, resumeFrom } and fake steps recording the opts passed to steps.run; plus, if feasible without running the real driver, the CLI parse → DriverStart mapping; if the mapping lives inline in run(), extract a small exported pure function for it and test that).

Relevant Files:
- server/scripts/e2e-driver-core.ts (StopKind 90-104, DriverStart 107-109, DriverDeps 110-132, alertText 172-205, runLoop 215-453)
- server/scripts/e2e-driver.ts (start 752-789, run 791-887, VALUE_OPTIONS 678-681, parseArgs 692-698)
- server/scripts/e2e-driver-core.test.ts, e2e-driver-resume-loop.test.ts (fake deps patterns; do not change their expect lines)

Files Allowed To Change:
- server/scripts/e2e-driver-core.ts
- server/scripts/e2e-driver.ts
- server/scripts/e2e-driver-code-changed.test.ts (new)

Constraints:
- Follow existing patterns. Do not change unrelated behaviour. No new dependencies (node:crypto is fine). Do not weaken tests. Never run the driver for real; tests use pure functions and fake deps. All session rules apply.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-driver-code-changed.test.ts scripts/e2e-driver-core.test.ts scripts/e2e-driver-resume-loop.test.ts scripts/e2e-driver-resume-run.test.ts scripts/e2e-driver-resume.test.ts scripts/e2e-driver.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (commands, verbatim bun summary lines)
- Test result
- Red evidence (the new tests failing before the change: names)
- Unresolved issues
