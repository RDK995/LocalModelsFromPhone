TASK M63zzzi-T4 — fix-loop driver adds each run's new plan / split replies to the fixture set; two session prompt lines

Tier: Cheap (haiku). Routing record: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "thread one optional config field and call an existing function beside refreshRunTable; two prompt lines; behaviour stated exactly and test-settled".

Goal:
After every fix-loop run that left a run folder, the e2e driver adds that run's new plan / split replies to server/fixtures/plan-replies/replies/ using the existing `addRunReplies`. A failure is one log line and never changes the run step's result. The plan-fix session prompt's commit step names server/fixtures/plan-replies/, and the build / review session prompt names the replay test as a focused test.

Relevant Requirements:
FR179 (3), (4) and AC178 (d): .harness/requirements.md (search "FR179" and "AC178"). Milestone M63zzzi Outcome item (e) and criterion M63zzzi-AC4 in .harness/milestones.md (section "## M63zzzi").

Existing pieces (already committed; do not change their behaviour):
- server/scripts/plan-replay-collect.ts exports `addRunReplies(runFolder, outDir): { added: string[]; existing: string[] }`. It writes <outDir>/replies/<id>.json for each saved plan/split call in <runFolder>/jobs/*.json, leaves an existing file untouched (idempotent by id), and never touches <outDir>/accepted.json. It has an `if (import.meta.main)` guard, so importing it is safe.
- server/scripts/e2e-driver.ts: `StepsConfig` (~line 67), `createSteps` (~line 186), `refreshRunTable()` (~line 308, the pattern to copy for the one-line failure log: `(cfg.log ?? ((l) => console.log(`${iso()} ${l}`)))(...)` with newlines collapsed), the `steps.run` wrapper (~line 448-456), and `paths(argv)` (~line 577) which builds the real driver's config. The run step's result carries `runId` only when the runner left a run folder (folder = join(cfg.evidenceDir, runId)).
- server/scripts/e2e-driver-sessions.ts: `planFixPrompt` step 5 (~line 202: "5. Commit your changes (requirements, milestones, state, round log) on the current branch.") and `implementPrompt`'s "Tests:" line (~line 227).

Specification:
1. StepsConfig gets an optional field `planRepliesDir?: string` with a doc comment: where each run's new plan / split replies are added (FR179 (4)); absent: none are added. (Absent must mean "not collected", so existing tests that build a config without it never write into the real fixture folder.)
2. `paths(argv)` sets `planRepliesDir: at("--plan-replies-dir", "server/fixtures/plan-replies")` (resolved against repoRoot like the others).
3. In createSteps add `addPlanReplies(runId: string): void`: if `cfg.planRepliesDir` is unset, return; otherwise call `addRunReplies(join(cfg.evidenceDir, runId), cfg.planRepliesDir)` in try/catch; on a throw, log exactly one line `plan replies not added: <message with newlines collapsed to spaces>` through the same logger refreshRunTable uses. No line on success is required (you may log `plan replies added: <n>` only when n > 0; if you do, test it).
4. The steps.run wrapper: capture runOnly's result; in the finally block, if the result has a `runId`, call addPlanReplies(runId) BEFORE refreshRunTable(); the returned result is exactly runOnly's (never changed by collection, including when collection throws).
5. e2e-driver-sessions.ts:
   - planFixPrompt step 5 becomes: "5. Commit your changes (requirements, milestones, state, round log, and any new files under server/fixtures/plan-replies/) on the current branch."
   - implementPrompt's "Tests:" line: append one sentence after the existing text: "Always include the plan replay test among them: `cd server && bun test src/jobs/planReplay.test.ts`." Keep the existing text of that line otherwise unchanged.
6. New tests (red first, then green), added as new `it(...)` cases (do not edit existing cases):
   - server/scripts/e2e-driver.test.ts, using that file's existing helpers (config(), fakeRunner, runFolder, T, repo):
     a. A run whose runner leaves a run folder with jobs/<job>.json holding one plan model_call (copy the minimal shape from scripts/plan-replay-collect.test.ts makeRun: id, task_rule, approved_scenarios.proposal.scenarios, events, model_calls with step "plan", request.messages system+user) with `planRepliesDir: join(T, "fx")`: after steps.run, join(T,"fx","replies") holds exactly one .json file named `<runId>__<job8>__plan-1.json`, and join(T,"fx","accepted.json") does not exist.
     b. Idempotent: running the add twice for the same run folder (e.g. a second steps.run where the fake runner reuses/leaves the same folder, or pre-create the fixture file and check its content is untouched) leaves the file count and content unchanged.
     c. A failure is one log line and does not change the step result: set planRepliesDir to a path whose parent is a regular file (so mkdirSync throws), pass `log: (l) => lines.push(l)`; the run result equals what the same run returns with planRepliesDir unset (finished, result, runId), and exactly one captured line starts with "plan replies not added:".
     d. With planRepliesDir unset, nothing is written (no replies folder appears under T).
     e. paths([]).cfg.planRepliesDir ends with "server/fixtures/plan-replies".
     If the existing fakeRunner cannot leave a jobs/ folder, add a new small fake runner helper in the test file rather than changing the existing one.
   - server/scripts/e2e-driver-sessions.test.ts: the plan-fix prompt contains "server/fixtures/plan-replies/"; the build and review prompts each contain "bun test src/jobs/planReplay.test.ts". Use that file's existing context fixtures (CTX).

Acceptance Criteria:
- The new tests pass and fail before the change (red then green).
- Every existing test in e2e-driver.test.ts, e2e-driver-sessions.test.ts, e2e-driver-core.test.ts, e2e-driver-leftover.test.ts and plan-replay-collect.test.ts passes with no existing expect line changed or removed.
- `bun run typecheck` exit 0.
- accepted.json is never written by the driver.

Relevant Files:
- server/scripts/e2e-driver.ts, server/scripts/e2e-driver.test.ts
- server/scripts/e2e-driver-sessions.ts, server/scripts/e2e-driver-sessions.test.ts
- server/scripts/plan-replay-collect.ts, server/scripts/plan-replay-collect.test.ts (shapes; read only)

Files Allowed To Change:
- server/scripts/e2e-driver.ts
- server/scripts/e2e-driver.test.ts (new cases only)
- server/scripts/e2e-driver-sessions.ts
- server/scripts/e2e-driver-sessions.test.ts (new cases only)
- .harness/evidence/M63zzzi-T4-worker.log (new)

Constraints:
- Follow existing patterns (bun:test, TypeScript, "FR179" in comments). No new dependencies.
- Do not change plan-replay-collect.ts, any src/ file, the fixtures, accepted.json, or any existing test's assertions.
- Never git stash, reset, checkout, restore or clean; never commit; never switch branch. Leave others' uncommitted files (.harness/evidence/e2e/, .harness/as-built/M63zzt.md, reports/, research_notes/, server/scripts/e2e-runner-package.test.ts) alone.
- Never start the real driver; never contact 127.0.0.1:7789; never run launchctl. Run tests once each in the foreground with a timeout; never background, never poll.
- Write a short log of commands run and their pass/fail counts to .harness/evidence/M63zzzi-T4-worker.log.

Tests (from /Users/ryankenny/Projects/CodingHarnessv2/server):
- bun test scripts/e2e-driver.test.ts scripts/e2e-driver-sessions.test.ts scripts/e2e-driver-leftover.test.ts scripts/plan-replay-collect.test.ts
- bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts and exit status)
- Unresolved issues
