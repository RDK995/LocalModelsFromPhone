TASK — M63ze T1: step-definition exhaustion sends the checks back once (server)

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new job lifecycle path closely modelled on the existing sendBackMislabelled send-back; clear stubbed-model test oracle".

Goal:
When a job (single or feature) has used FR67's 4 step-definition attempts in `writeAndProveChecks` (not in the locked-check `rewrite` mode) and has never had this kind of send-back, it is NOT made stuck: its approved checks go back to the scenario proposer (FR66) with the reason of each of the 4 attempts, the rewrite passes FR78(A) as usual, and the new proposal waits for the owner's approval carrying a short plain-words note. After the owner approves, the job gets a fresh 4 attempts; a second exhaustion makes it stuck exactly as today.

Relevant Requirements:
- .harness/requirements.md lines 1496-1511 (FR131) — read them.
- AC129 (requirements.md lines 2520-2530), send-back part. AC131 (lines 2540-2546) for the existing-test rule.

Acceptance Criteria (this task covers M63ze-AC1 and M63ze-AC2):
- M63ze-AC1: Server tests with a stubbed model show that a job whose 4 step-definition attempts (FR67) all fail is not made *stuck* the first time: its checks go back to the scenario proposer with the reason of each of the 4 attempts, approved feature checks put in by code (FR125) given as rewritable for this send-back only; the rewrite passes FR78(A) as usual and the job waits for the owner's approval with a short plain-words note that the checks were sent back because tests could not be written for them, and why; an owner rejection here is handled as usual and this send-back is not one of the owner's 3 rejections (FR131, AC129).
- M63ze-AC2: Server tests show that once the owner approves the rewrite the job gets a fresh 4 step-definition attempts, and a second exhaustion makes it *stuck* as today; at most one such send-back per job, and it does not use FR67's mislabel/locked-check cap of 2; nothing is committed to the project before the red gate passes; the job record keeps the send-back, its reasons and both versions (FR131, AC129).

Design (decided; follow it):
1. server/src/jobs/jobStore.ts, `JobProposal`: add two optional fields, documented with FR131 comments:
   - `untestable_sent_back?: { at: string; reasons: string[]; feature_checks?: ProposedScenario[] }` — set on the approved proposal whose checks were sent back after the 4 step-definition attempts all failed. `reasons` = the 4 per-attempt lines already collected in `stepsTried` (e.g. "attempt 1: red gate failed - ..."). `feature_checks` = a structuredClone of `job.feature_checks` at the moment of the send-back (the version before), only when the job has feature checks. Its decision stays "approved" (not an owner rejection, so MAX_REJECTIONS is unaffected).
   - `untestable_note?: { note: string; reasons: string[] }` — set on every proposal offered while this send-back is open (see 3). `note` is plain words, exactly: "These checks were sent back and rewritten because tests could not be written for them." `reasons` = the same per-attempt lines.
   Do NOT reuse `checks_sent_back`/`sent_back`: `sendBacksUsed()` counts `checks_sent_back`, and this send-back must not use MAX_MISLABEL_SEND_BACKS.
2. server/src/jobs/jobs.ts, `writeAndProveChecks` (around line 2007, `if (attempt === MAX_STEP_DEFINITION_ATTEMPTS)`): when `!rewrite` and no proposal of the job has `untestable_sent_back`, call a new private method `sendBackUntestable(job, stepsTried)` and return instead of making it stuck. Otherwise keep today's stuck path unchanged. The existing mislabel branch (just above) keeps its precedence. `sendBackUntestable` mirrors `sendBackMislabelled` (lines ~2021-2078): remove the job's worktree and branch (same error handling -> stuck), set `job.worktree = null`, mark the latest approved proposal (the one without either send-back marker) with `untestable_sent_back`, `approved_scenarios = null`, state "clarifying", stage/current_task/waiting_for null, push event `{ kind: "checks_sent_back_untestable", detail: "The checks were sent back to be rewritten because tests could not be written for them: <reasons joined>" }`, save, and `this.enqueue(job.id, () => this.proposeScenarios(job.id))`. Nothing is committed (the frozen-checks commit at ~line 1986 only happens after the red gate passes; do not change that).
3. "Open" send-back helper (pure function in jobs.ts): the send-back is open when some proposal p has `untestable_sent_back` and no proposal after p has decision "approved". While it is open:
   - `proposeScenarios` (~line 3368) does NOT call `putInFeatureChecks`; instead, when the job has `feature_checks`, the reply must have at least N = job.feature_checks.length scenarios (else the reply is rejected with a plain reason naming N, through the existing invalid-reply path), and code sets `label: "new"` on the first N scenarios. The first N scenarios of the rewrite are, by this convention, the rewritten feature checks in the same order.
   - `proposalRequest` (~line 3750) adds a block: the approved checks of proposal <n> were sent back because tests could not be written for them; the 4 attempt reasons as "- " lines; "Rewrite the checks so that a test can prove each one." For a feature job, instead of `featureChecksBlock(job.feature_checks)` (copy exactly), it adds a block listing the feature checks (render them the same way featureChecksBlock does, or via renderPlainText) saying that for this rewrite only they may be changed or replaced, and that the first N scenarios of the answer must be the rewritten versions of them, in this order. The schema at ~line 3820 uses the full `proposalSchema(library)` while open.
   - When the proposal is pushed (~line 3462), add `untestable_note: { note, reasons }` (alongside, not instead of, the existing `sent_back` logic).
   FR78(A)'s scenario review runs unchanged (as usual).
4. Owner rejection while open: handled exactly as today (the reject path re-proposes; the send-back stays open, so the next proposal also gets the note and rewritable checks). The approved-then-sent-back proposal is not counted as a rejection.
5. After approve(): the existing approve path stores approved_scenarios and queues the job; `writeAndProveChecks` then runs a fresh 4 attempts (loop starts at 1). Second exhaustion: a proposal already has `untestable_sent_back`, so today's stuck path runs, with today's reason text.
6. Do not handle the feature's saved checks (FR112 replacement) — that is task T2. Do not touch mobile or shared/api.ts — task T3.

Relevant Files:
- server/src/jobs/jobs.ts (writeAndProveChecks 1580-2078; sendBackMislabelled ~2021; sendBacksUsed ~280; proposeScenarios 3313-~3500; proposalRequest ~3740-3830; approve ~1274; reject path; MAX_REJECTIONS check ~1528)
- server/src/jobs/jobStore.ts (JobProposal ~90-120, Job ~234-300)
- server/src/jobs/featureJobChecks.ts (putInFeatureChecks)
- server/src/http/jobsMislabelSendBack.test.ts — the closest existing test to copy the harness/stub setup from.

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/jobStore.ts
- server/src/http/jobsUntestableSendBack.test.ts (new)
- Existing server test files ONLY where a test pins the behaviour FR131 replaces — a job made *stuck* at its FIRST step-definition exhaustion (owner OK 2026-11-04 "Yes, update them (Recommended)", AC131). The likely ones: server/src/http/jobsRedGate.test.ts, jobsRedGatePython.test.ts, jobsStepDefinitionReview.test.ts, jobsStepDefinitionReviewPython.test.ts, jobsStepFileChecks.test.ts, jobsStepParameterReplay01.test.ts, jobsStuckReason.test.ts, jobsMislabelSendBack.test.ts, jobsStuckExits.test.ts, featureJobProvesChecks.test.ts. Keep each such edit minimal: the test's assertions about the stuck record stay as they are; drive the job through the one send-back (approve the rewrite, then 4 more failing attempts) so it ends stuck as before, OR assert the send-back where the test is about the first exhaustion. List EVERY existing test you edit by file and test name, with one line saying what changed. If any other existing test (not pinning first-exhaustion stuck) would need a change, do not change it: stop and report it under Unresolved Issues.

Constraints:
- Follow existing repository patterns (sendBackMislabelled is the model). Add FR131 comments in the style of the surrounding FR67 comments.
- Red, green, refactor: write the new tests first and see them fail, then implement.
- Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests.
- Focused tests only. NEVER run the full server suite (`bun test` with no paths) — it is over the shell time limit. Run test files in the foreground, never in the background.
- Do not touch the live Mac server: no restarts, no HTTP POST/PUT/DELETE against it. Tests use their own in-process servers and stubs only.
- Do not touch reports/ or research_notes/ (untracked owner files). No git commits, no git stash.

New tests (server/src/http/jobsUntestableSendBack.test.ts), names prefixed "M63ze-AC1:" / "M63ze-AC2:", stubbed model, through the HTTP job routes as the existing tests do:
- AC1: 4 failing step-definition attempts -> job not stuck; state goes back to proposal, then waiting_for "approval"; the approved proposal carries `untestable_sent_back.reasons` with 4 entries; the proposer's request (captured from the stub) contains each of the 4 reasons; the new proposal carries `untestable_note` with the exact note text and the reasons; the scenario review was called for the rewrite; the number of rejected proposals is unchanged (not an owner rejection). A feature-job variant (job with `feature_checks`): the proposer request offers the feature checks as rewritable, and the approved-for-review proposal holds the model's rewritten first scenario (not the original feature check put in by code). Owner rejects the rewrite -> re-proposed as usual, still with the note; only 3 owner rejections end the job as today.
- AC2: approve the rewrite -> exactly 4 more step-definition calls; all fail -> stuck with today's reason; no third proposal round; a job that had 2 mislabel send-backs still gets this send-back (separate cap) — or, equivalently, this send-back leaves `sendBacksUsed` unchanged; no commit on the job branch before the red gate passes (check the frozen_checks commit is absent / git log of the branch); the job record keeps both proposals (original approved with `untestable_sent_back`, rewrite) and the event.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck && bun test src/http/jobsUntestableSendBack.test.ts src/http/jobsRedGate.test.ts src/http/jobsRedGatePython.test.ts src/http/jobsStepDefinitionReview.test.ts src/http/jobsStepDefinitionReviewPython.test.ts src/http/jobsStepFileChecks.test.ts src/http/jobsStepParameterReplay01.test.ts src/http/jobsStuckReason.test.ts src/http/jobsStuckExits.test.ts src/http/jobsMislabelSendBack.test.ts src/http/jobsMislabelReplay02.test.ts src/http/jobsLockedCheckSendBack.test.ts src/http/jobsLockedCheckResume.test.ts src/http/featureChecksPutIn.test.ts src/http/featureJobProvesChecks.test.ts

Return:
- Summary
- Files changed
- Existing tests edited (file, test name, what changed) — or "none"
- Tests run (exact command) and test result (pass/fail counts)
- Unresolved issues (including any other test file you suspect pins first-exhaustion stuck but is not in the Tests list)
