## M51zf — A failed scenario check sent back to the worker keeps the failing scenario and step lines

Status: DONE

### Outcome

b-06-A, server part, "show the AI the full error" (owner decision 2026-10-18 Q1 "Fix our bugs first (Recommended)" on the run-7 diagnosis (.harness/evidence/M51/run7-diagnosis/diagnosis.md); diagnosis b option 06-A). In run 7 job 06 the frozen steps passed `None` and the worker's `greet(name='friend')` returned "Hello, None!", but trimFailureOutput (server/src/jobs/trimOutput.ts) dropped behave's Scenario and step lines, so the worker saw only "ASSERT FAILED:" on each of its 5 attempts. Trimmed failure output now keeps the failing scenario's name line and the failing step line (and any captured output behave prints for it) for behave, and the same for cucumber-js, so the worker sees which scenario and which step failed. Read as within FR69's "Failure output is trimmed (the failing assertion, plus stack frames in the task's files)": the failing step is part of the failing assertion's report. The MAX_TRIMMED_CHARS cap, the stack-frame rule and the fallback are unchanged. The other half of option 06-A (kit Then steps assert with a message) changes the starter kits the fixture projects were made from and is not built here (Follow-ups). After M51ze. Third of five milestones from that decision (MULTIPLE_OUTCOMES). Signals counted for this part: none named (one subsystem; about 1 production file, trimOutput.ts; about 1 worker task; no live proof); not split. Code and offline tests only.

Owns: none owned. Traces to: AC47, AC49, AC52.

### Architecture

C16 (jobs and projects, D-M36-1)

### As-Built

.harness/as-built/M51zf.md - RECORDED - 4/4 files attributed; component C16 (C4, C7 context only); 2 edges; claim mismatches NONE

### Acceptance Criteria

- [x] **M51zf-AC1**: Through the server API with a scripted fake Ollama, a Python job whose task's scenarios check fails at a `Then` step whose assert has no message (run 7 job 06 form, behave printing `ASSERT FAILED:` with nothing after it) sends the next worker turn a failure message that contains the failing scenario's `Scenario:` line and the failing `Then` step line as well as the assertion line.
- [x] **M51zf-AC2**: In tests, trimFailureOutput keeps the failing scenario and failing step lines from behave output and from cucumber-js output, still drops stack frames that name none of the task's files and banner/progress/passing lines, still caps at MAX_TRIMMED_CHARS and still falls back to the first non-frame lines when nothing matches; the existing trimOutput tests pass unchanged.
- [x] **M51zf-AC3**: `cd server && bun test && bun run typecheck` pass with no test removed or weakened.

### Baseline

de18d8600e80e095d373e21e0f780335d761ede2 on m51zf-failure-keeps-scenario-step

### Evidence

- T1 (trimFailureOutput keeps the failing scenario header, failing step line and behave's captured output for it, behave and cucumber-js; packet .harness/tasks/M51zf-T1.md): Mid (sonnet), attempt 3, routed ORDINARY_IMPLEMENTATION. Worker returned FAIL as the packet instructed: one existing assertion, server/src/http/jobsThinkingOff.test.ts l.172 `expect(text(w[7])).not.toContain("HELLO")`, failed because the kept step line quotes `"HELLO, ANN!"`. Not a capability failure; the guard was routed as T2. Verifier with T2 present (.harness/evidence/M51zf-T1-verifier.log): focused `bun test src/jobs/trimOutput.test.ts src/http/jobsFailureScenarioLines.test.ts` 18 pass / 0 fail EXIT=0; `bun run typecheck` EXIT=0; full suite as 7 foreground groups covering all 113 test files exactly once (.harness/evidence/M51zf-T1-files.txt), 1254 pass / 0 fail, every EXIT=0; trimOutput.test.ts additions only (158/0); AC1 test runs real createServer/createProject/behave with no stub. The verifier's file-scope FAIL named jobsThinkingOff.test.ts, which is T2's file. Accepted with T2 and committed 4324f34.
- T2 (jobsThinkingOff M51r-AC2 attempt-3 guard asserts on w[7]'s last message, the read result, instead of all of w[7]; packet .harness/tasks/M51zf-T2.md): Cheap (haiku), attempt 1, PASS. Verifier (.harness/evidence/M51zf-T2-verifier.log): `bun test src/http/jobsThinkingOff.test.ts` 2 pass / 0 fail EXIT=0, typecheck EXIT=0; only that file, exact packet replacement; MARK-ONE/MARK-TWO assertions unchanged. Committed 8122da2 (before T1, so each commit is green).
- M51zf-AC1: server/src/http/jobsFailureScenarioLines.test.ts it("M51zf-AC1: a message-less assert failing at a Then step sends the worker the Scenario: line and the Then step line as well as ASSERT FAILED:").
- M51zf-AC2: server/src/jobs/trimOutput.test.ts describe "trimFailureOutput keeps the failing scenario and step (M51zf)" (l.180-270); existing tests l.7-112 unchanged and passing.
- M51zf-AC3: typecheck EXIT=0 and full suite 1254 / 0 across 113 files (.harness/evidence/M51zf-T1-verifier.log); one existing assertion narrowed by T2 with its intent kept (see Follow-ups).

### Validation

- Milestone validation for the reviewer: `cd server && bun test && bun run typecheck`. The full suite takes ~16 minutes, over the 10-minute per-call limit: run it as foreground groups of explicit files (list in .harness/evidence/M51zf-T1-files.txt), never as a background run. Last result: PASS, 1254 pass / 0 fail, typecheck clean (.harness/evidence/M51zf-T1-verifier.log).

### Review

- Cycle 1: PASS (tier Mid -> reviewer sonnet; reason ORDINARY_IMPLEMENTATION; diff de18d86..2327e9b; whole-milestone scope). Per-criterion: AC1 PASS, AC2 PASS, AC3 PASS. Findings 0 BLOCKER / 0 IMPORTANT / 0 OPTIONAL. Reviewer re-ran focused tests (20/0), typecheck (clean) and the full suite as 113 files in 4 foreground groups (1254 pass/0 fail); confirmed T2's narrowing of jobsThinkingOff.test.ts l.172 keeps its intent. No review log file written.

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-18 (owner decision 2026-10-18 Q1 "Fix our bugs first (Recommended)" on the run-7 diagnosis (.harness/evidence/M51/run7-diagnosis/diagnosis.md)). Size/shape: 3 criteria (run it); shape OK (AC1 through the server API with the scripted fake Ollama); complexity signals for this part: none named; part 3 of a five-way plan split on MULTIPLE_OUTCOMES.
- Ordering: inserted before M51 by the owner decision 2026-10-18 Q1 "Fix our bugs first (Recommended)" on the run-7 diagnosis (.harness/evidence/M51/run7-diagnosis/diagnosis.md) and owner decision 2026-10-18 Q2 "Adding is fine (Recommended)" on the run-7 diagnosis (.harness/evidence/M51/run7-diagnosis/diagnosis.md): M51zd a-A2 (proposal request: a new When/Then carries every value it needs in its own words; a library When that ignores the new detail is replaced by a new When) -> M51ze b-04-A (plan check: a task's unit test file must already exist or be one of that task's files; one planning-prompt sentence) -> M51zf b-06-A server part (trimmed failure output keeps the failing scenario and step lines) -> M51zg c-C (branch-check script re-runs each ready job's checks from its branch in a scratch clone) -> M51zh Q2 (branch-check script accepts tests added to an existing test file, still flags changed or removed existing tests) -> M51 resumes for run 8 only with a fresh owner OK for one restart and one run. Split five ways on MULTIPLE_OUTCOMES: five independently demonstrable outcomes on separate seams (proposal prompt in jobs.ts/scenarios.ts; validatePlan in taskPlan.ts + planner prompt; trimOutput.ts; m51-branch-checks.sh re-runs; m51-branch-checks.sh test-change classification), as M51za-M51zc were. Ordered as a job meets them, then the evidence script; re-runs before the Q2 rule so the Q2 milestone's offline run-7 check grades job 05 with both. Code and offline tests only: nothing on the Mac changes, no model call. Owns no requirement: these make FR66, FR67, FR68, FR69 and M51-AC3/AC4 work as agreed; no requirement is amended.
- For review: T2 narrowed jobsThinkingOff.test.ts l.172 from `text(w[7])` to w[7]'s last message (the read result). The verifier inferred, not printed, that this message is the read result (w[7] has 4 messages; the 3rd is the read action). Reviewer should confirm the narrowing keeps the guard's intent.
- For review: the worker says the behave and cucumber-js fixtures in trimOutput.test.ts (including the pretty-formatter case ~l.228) are real scratch runs; the verifier did not check provenance. The server's cucumber-js run uses the progress formatter, which prints `1) <name> # file.feature:N` and no `Scenario:` keyword; the rule keys on that index line there.
