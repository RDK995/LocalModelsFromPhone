TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION - wiring an already-built pure corrector into one stage of jobs.ts, with job-API tests; clear test oracle.

Goal:
Wire the pure skeleton corrector (server/src/jobs/outlineRepairs.ts, committed in T1 40ecd247: `repairStepFileSkeletons<T extends {path; content}>(files, steps, defined): { files: T[]; repairs: OutlineRepair[] }`, `OutlineRepair = { file; step; kind }`, kinds "and_but_keyword" | "copied_quotes" | "dropped_quotes" | "unescaped" | "parameters") into the TypeScript step-definitions stage of /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/jobs.ts (FR152 (1)-(3)). Build red, green, refactor: write the failing job-API test first.

1. server/src/jobs/stepDefinitions.ts: export ONE small helper that gives jobs.ts the corrector with the SAME "defined" decision the step-definitions request and markedSteps use (the private `definedDecider(language, worktree, preJob)` ~line 384). E.g.
     export function repairNewStepSkeletons<T extends StepFile-like>(job: Job, language: Language, worktree: string, preJob: ReadonlySet<string>, files: T[]): { files: T[]; repairs: OutlineRepair[] }
   returning files unchanged and repairs [] when language !== "typescript"; otherwise
   repairStepFileSkeletons(files, job.approved_scenarios?.plain_text.steps ?? [], definedDecider(language, worktree, preJob)).
   Do not duplicate the defined logic.
2. server/src/jobs/jobs.ts step-definitions stage (~line 1855): right after `validateStepFiles(...)` returns files (inside `if ("files" in checked)`), apply the helper to `checked.files` and keep its repairs in a local (declared next to `removedRedefinitions`/`removedUnusedImports`, reset per attempt like them). The files written to disk and checked are the corrected ones. After the model_calls push, next to the existing "M51d"/"M51k" event loops (~line 1882-1889), push one event per repair:
     job.events.push({ at, kind: "step_definitions_outline_repairs", detail: `attempt ${attempt}: ${r.file}: ${r.kind} "${r.step}"` });
   (keep this detail shape: it names the file, the kind and the step.)
   The model's reply as stored and sent back is UNCHANGED: `previousReply = replyText` and the model_calls reply record keep the raw model reply; do not touch them. Python: no change (helper is a no-op). Every check, the attempt count, the hints and when they fire, the reply format and the runner are unchanged. The existing step-matching check runs unchanged afterwards (on the corrected files, as it reads them from disk).
3. New job-API test, M63zzf-AC3, appended at the END of the `describe("step definitions and the red gate", ...)` block in server/src/http/jobsRedGate.test.ts (see helpers `approved(proposal, stepReplies)`, `waitForFrozen`, `gateEvents`, `reply`, and the "M63zr-AC3" test ~line 313): a TypeScript scenario whose approved steps contain an And step that is new (find out how the proposal JSON produces an And step - e.g. two entries in a `then` array; check the scenarios/proposal code in server/src/jobs/scenarios.ts if unsure) and a scripted reply whose step file defines that step with `And("...", ...)` (importing And from @cucumber/cucumber) and whose Then assertions fail (so the red gate passes, like `good`). Assert: the job reaches frozen checks on attempt 1 (exactly one step_definitions request: `requests.slice(from).filter((r) => r.format?.properties?.files).length === 1`), no `step_file_checks` failure and no `step_match_check` event, `gateEvents(job)` contains "attempt 1: passed"; a `step_definitions_outline_repairs` event whose detail contains the file path, "and_but_keyword" and the step text; the step file on disk in the worktree has the keyword call (e.g. `Then(`) and no `And(`, and its import has no And; and the reply stored (the last step_definitions model_call's reply text field, whatever replyRecord stores - check `replyRecord` in jobs.ts) still contains `And(` unchanged. Script exactly the replies the test consumes.
4. The two OWNER-ALLOWED existing tests in server/src/http/jobsRedGate.test.ts, "M63zr-AC3: a definition copying the slash from the feature line ..." (~line 313, fixture slashCopied) and "M63zz-AC2: two definitions that each copy a slash ..." (~line 327, twoSlashCopied): with the correction, attempt 1 no longer gets the step-matching feedback. The owner allowed changing THESE TWO tests' lines (2026-11-07, "Yes, auto-correct (Recommended)") to expect the correction instead. Change only lines inside these two `it` blocks (you may change the scripted replies list, the expect lines, and the test title to describe the correction while keeping the id "M63zr-AC3" / "M63zz-AC2" at its start). They should now assert what actually happens: e.g. the step_definitions_outline_repairs event(s) naming the file and each corrected step with kind copied_quotes (and parameters where the callback was empty), no step_match_check event, and the outcome of attempt 1 (frozen on attempt 1 if the corrected file passes every check; if instead a later check such as lint fails on attempt 1 and attempt 2 passes, assert that truthfully and report why in your return). Keep LITERAL_SLASH_HINT import used elsewhere.
5. STOP RULE: no other existing expect line, in jobsRedGate.test.ts or any other test file, may be changed or removed. If any other existing test fails because of this change, do NOT edit it: stop and return BLOCKED naming the test, the file and the line.
6. Scan for other affected tests: the job-API test files under server/src/http/ that feed TypeScript step-definition replies (grep -rl 'step_definitions' server/src/http/*.test.ts) - list any fixture whose step-file text contains an And( or But( call, or a Given/When/Then call whose first-argument literal is a NEW step's text with quotes copied in, with double quotes removed, or with the step's `/`, `(`, `{` or `\` left unescaped where the outline escapes them. The orchestrator's quick grep found no And(/But( and no escaped-quote literals outside jobsRedGate.test.ts; confirm or refute, and for each candidate you find, run that test file once (foreground, whole file) and report its pass/fail counts. Report the scan result explicitly ("no other candidates" or the list).

Relevant Requirements:
FR152 (1)-(4), AC150 (c) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (grep -n 'FR152'). Milestone M63zzf in .harness/milestones.md (grep -n '^## M63zzf').

Acceptance Criteria:
- M63zzf-AC3: through the job API with a scripted model, a reply using And( passes the step-file checks and step matching on attempt 1 and reaches the red gate, with a step_definitions_outline_repairs event naming the file and step, and the reply stored unchanged.
- M63zzf-AC4 (partial): no existing expect line changed except inside "M63zr-AC3" (~line 313) and "M63zz-AC2" (~line 327); typecheck and the focused tests pass.

Relevant Files:
- server/src/jobs/jobs.ts (~line 1790-1960)
- server/src/jobs/stepDefinitions.ts (~line 384 definedDecider; StepFile type)
- server/src/jobs/outlineRepairs.ts (read only)
- server/src/http/jobsRedGate.test.ts
- server/src/http/jobsRedGatePython.test.ts (run only)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/stepDefinitions.ts
- server/src/http/jobsRedGate.test.ts (new test appended; lines inside the two owner-allowed `it` blocks only)
- server/src/jobs/stepDefinitions.test.ts (new tests only, if you add a unit test for the helper)

Constraints:
- Follow existing repository patterns. No new dependencies. Do not weaken tests.
- Run jobsRedGate.test.ts and jobsRedGatePython.test.ts WHOLE (never filtered with -t; their tests depend on earlier ones). They are slow: run each command once in the FOREGROUND with a long timeout (up to 600000 ms); never background a command, never poll or sleep.
- Do not run the full test suite.
- Do not leave backup files (no sed -i.bak leftovers); do not create files outside the allowed list except a worker log under .harness/evidence/M63zzf-T2-worker.log.
- Do not commit. Never git stash, git reset --hard, git checkout -- <path>, git restore, git clean. Never push. Never touch 127.0.0.1:7789 or launchctl. Leave others' uncommitted files (.harness/evidence/e2e/, reports/, research_notes/, server/scripts/e2e-runner-package.test.ts) alone.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/stepDefinitions.test.ts && bun test src/http/jobsRedGate.test.ts && bun test src/http/jobsRedGatePython.test.ts && bun run typecheck

Return:
- Summary (including exactly what the two owner-allowed tests now assert, and the scan result)
- Files changed
- Tests run
- Test result (pass/fail counts per command)
- Unresolved issues
