TASK

Goal:
When the same scenario shows the same mislabel sign on two red-gate runs in a row, stop the step-definition attempts and send the job back to the scenario proposer; the rewritten proposal is scenario-reviewed as usual and waits for the owner carrying a sent-back note; at most 2 send-backs per job, a third such sign makes the job stuck. Prove it through the server API with a scripted fake Ollama.

Routing: tier Top, model opus, reason_code DIFFICULT_CONCURRENCY, detail "new job lifecycle transition out of the async step-definition attempt loop back to proposal and waiting-for-approval, then a restart with fresh attempts; a wrong re-entry (double run, stale attempt counter, rejection miscount, early commit) is easy to make and hard to see".

Relevant Requirements:
In /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md: FR67 (lines 606-629, read the whole of it, especially the last sentences "Mislabelled scenarios go back"), FR66 (593-605), FR71 (666-673), FR78 (709-733), AC65 (1232-1243).

Acceptance Criteria:
- M51zza-AC3: Through the server API with a scripted fake Ollama, after a send-back the rewritten proposal goes through FR78(A)'s scenario review as usual (up to 3 rewrites) and then waits for the owner's approval with a sent-back note in the job API naming the scenario and what happened; the send-back is not counted as one of the owner's 3 rejections; after approval the step-definition attempts restart with a fresh 4; no commit is made in the project before the red gate passes.
- M51zza-AC4: Through the server API, a third mislabel sign after 2 send-backs makes the job *stuck* (FR71) with a reason naming the send-backs; a single mislabel sign followed by a different result on the next red-gate run does not send the job back (the attempts continue under FR67's 4).
- (Supports AC1/AC2, written in a later task as replays of recorded jobs:) the send-back happens on the SECOND red-gate run with the same sign for the same scenario, not after 4 attempts, with a job event and a reason that names the scenario, says what happened ("passed before the work although marked new" / "failed although marked keeps working") and includes the trimmed red-gate output.

Definitions you must implement exactly:
- A "red-gate run" is an attempt in which the red gate actually ran. An attempt that failed earlier in the chain (FR79 lint/typecheck, FR78(B) step-definition review) is not a red-gate run and neither breaks nor extends a streak. Decide and document in a code comment; this is the reading the orchestrator has taken.
- "Mislabel sign": a *new* scenario that passes in the red gate (did not fail first), or a *keeps working* scenario that fails. Other red-gate failures (undefined/pending steps, Given/When errors, a new scenario failing outside a Then, missing assertion lint) are NOT mislabel signs.
- "Same sign twice in a row": the same scenario name with the same sign kind on two consecutive red-gate runs. If on run N scenario S shows sign X and on run N+1 S does not show X (different result), no send-back; the streak restarts.
- On send-back: no more step-definition attempts in this round; the job goes back to proposeScenarios (jobs.ts ~2234) with the reason fed to the proposer (as an owner-rejection note feeds it today, or equivalent) so the rewrite knows which scenario and what happened plus the trimmed output; FR78(A) scenario review runs as usual (up to 3 rewrites; the existing review_objection behaviour unchanged); the job then waits for the owner exactly as for a first proposal.
- The re-offered proposal carries a new optional field in the job API, on the proposal object in server/src/jobs/jobStore.ts JobProposal, named exactly `sent_back` with this shape (M51zzb's phone code will read it; keep the name and shape):
  `sent_back?: { reasons: Array<{ scenario: string; sign: "new_passed" | "keeps_working_failed"; reason: string }>; output: string }`
  `reason` is a plain sentence naming the scenario and what happened; `output` is the trimmed red-gate output (cap 4000 chars like the stuck output). A proposal not produced by a send-back has no `sent_back` field.
- A job event `{ kind: "sent_back", detail: <sentence naming the scenario and what happened> }` is pushed when the send-back happens.
- A send-back is not an owner rejection: the MAX_REJECTIONS count (jobs.ts:1083-1085, counting proposals with decision kind "rejected") must not count it. Do not give the superseded approved proposal a "rejected" decision. Choose a representation that keeps the existing rejection count and the existing approved-proposal lookups correct (e.g. a distinct decision kind or a separate marker) and check every place in jobs.ts and server/src/http that reads proposals[].decision or approved_scenarios.
- Count send-backs per job (persisted in the job record, e.g. `send_backs: number` or derived from events — your choice, but it must survive the job store's save/load). At most 2. When a third same-sign-twice condition occurs after 2 send-backs, the job becomes stuck through the existing stuck path with job.stuck.reason naming the 2 send-backs (e.g. "The checks were sent back 2 times for mislabelled scenarios and scenario <name> is still <what happened>."), failing_check "red_gate", the trimmed output, and steps_tried.
- After the owner approves the re-offered proposal, the step-definition phase starts again with a fresh MAX_STEP_DEFINITION_ATTEMPTS (4) and a fresh streak. Make sure approved_scenarios / frozen_checks / the rendered feature reflect the NEW approved proposal, and that nothing is committed in the project (worktree git) before the red gate passes — check how and where frozen checks and the feature file are written and committed today and make sure the first round's uncommitted feature/step files do not leak into the second round in a way that breaks it.
- Do not change the existing behaviour when there is no mislabel streak: 4 attempts then stuck with the existing reason.

Relevant Files:
- server/src/jobs/jobs.ts (2907 lines): MAX_REJECTIONS :65; MAX_STEP_DEFINITION_ATTEMPTS :80-81; stuck helper :198-202; approve :885; reject :1071 (rejection count :1083-1085); step-definition loop from ~:1165, red-gate handling ~:1368-1376, exhausted-attempts stuck ~:1414-1418; proposeScenarios ~:2234, review_objection set ~:2326-2359, proposal pushed ~:2352.
- server/src/jobs/jobStore.ts (JobProposal :85-94, Job.proposals :176) and its load/normalise code for older records.
- server/src/jobs/redGate.ts, redGatePython.ts, redGateTypescript.ts (the shape of gate.failures: find how a passing new scenario and a failing keeps-working scenario are reported, and use structured data rather than parsing text if it exists).
- Existing API tests with scripted fake Ollama to copy the style from: server/src/http/jobsRedGateLabels.test.ts, server/src/http/jobsRedGate.test.ts, server/src/http/jobsProposals.test.ts, server/src/http/jobsScenarioReview.test.ts, server/src/http/jobsStuckReason.test.ts.

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/jobStore.ts
- server/src/jobs/redGate.ts, server/src/jobs/redGatePython.ts, server/src/jobs/redGateTypescript.ts (only if a structured mislabel indicator must be added to their result; keep existing fields)
- server/src/http/jobRoutes.ts (only if needed for the API)
- server/src/http/jobsMislabelSendBack.test.ts (new; your AC3 and AC4 tests)

Constraints:
- Red -> Green -> Refactor: write jobsMislabelSendBack.test.ts first and see it fail on the current code, then implement.
- Tests must go through the server API (HTTP routes, as the existing jobs*.test.ts do) with a scripted fake Ollama, a real temp project and the real red gate, as the existing red-gate tests do. AC3 tests: send-back -> rewritten proposal, with at least one scenario-review rewrite in the script showing FR78(A) still runs -> waiting for owner with `sent_back` note -> rejections count unaffected (e.g. owner can still reject 3 times before not_agreed, or assert the count) -> approve -> 4 fresh step-definition attempts available -> project git has no new commit before the red gate passes. AC4 tests: 2 send-backs then a third sign -> stuck with reason naming the send-backs; sign then different result -> no send-back, attempts continue.
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken or edit existing tests.
- Owner instruction: NEVER run the full `bun test`. Run only the focused files below from server/, in the FOREGROUND (never background).
- Do not git commit, git add, git stash, git checkout or git reset.
- No live model (no real Ollama).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsMislabelSendBack.test.ts src/http/jobsRedGate.test.ts src/http/jobsRedGateLabels.test.ts src/http/jobsRedGatePython.test.ts src/http/jobsProposals.test.ts src/http/jobsScenarioReview.test.ts src/http/jobsStuckReason.test.ts && bun run typecheck

Return:
- Summary (including: the representation chosen for the superseded proposal and for the send-back count; how the red-gate result identifies a mislabel sign; how you kept the first round's files from being committed or leaking)
- Files changed
- Tests run (exact command)
- Test result (pass/fail counts, typecheck exit status)
- Unresolved issues
