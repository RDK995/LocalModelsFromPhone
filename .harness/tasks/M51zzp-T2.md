TASK M51zzp-T2

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: change the proposal retry loop to carry the round's rejection history and detect repeats against any earlier rejected reply; tested through the server API with the scripted fake Ollama.

Goal:
In the scenario-proposal retry loop in server/src/jobs/jobs.ts (about lines 2530-2585, the `rejectedAttempt` built at ~2578, and proposalRequest at ~2930-2990 which sends `rejected.reply` + `rejected.reason`), make a proposal retry:
(a) carry EVERY earlier proposal-check rejection reason from the same proposal round (the up-to-3 attempts of one proposal round, MAX_PROPOSAL_ATTEMPTS), in order, latest last, with a sentence stating that the latest reason takes precedence over earlier ones;
(b) when the model's reply is the same as ANY reply already rejected in that round (not only the immediately previous one), say it is a repeat and name the step to change (same logic as today's repeat note: libraryMatch?.step, else the first quoted string in the reason).

Background (from .harness/evidence/M51zzi/try6/diagnosis.md):
- Today rejectedAttempt = { reply, reason } is overwritten each attempt, so attempt 3's request only shows attempt 2's reply and reason; the repeat note (M51zq, AC57(c)) compares only with that one reply. In live try 6, attempt 3 returned byte-for-byte attempt 1's proposal (which was rejected for a library match), after attempt 2 was rejected for a different reason (plain words), and it was not flagged; the round ended stuck.
- Keep the existing structure of the retry request: one assistant message with the latest rejected reply, then the user message "Your previous answer was rejected. What went wrong:\n<reason>\n\nFix it and answer again." Put the earlier reasons into that user message before the latest reason, e.g. a block "Earlier answers in this round were also rejected for:\n- attempt 1: <reason>\n..." then "The latest reason, below, takes precedence:" then the latest reason (with its repeat note / reviewer objection / precedence parts as today). Exact wording is yours, but it must contain each earlier reason's text and state precedence of the latest.
- On the FIRST retry (only one rejection so far) the request must be exactly as today (no earlier-reasons block), so existing AC57 tests pass unchanged.
- Repeat note: when the reply equals the immediately previous rejected reply, keep today's exact wording ("Your answer is the same as the one just rejected..."). When it equals an EARLIER rejected reply of the round (not the previous one), say e.g. `Your answer is the same as the one rejected at attempt <n>. Change the step "<step>".` (step from that attempt's own check result is fine). Use the existing sameJson helper for comparison.
- "Same round": the rejection history resets wherever the loop's attempts reset today (a new proposal round, e.g. after review-triggered re-proposal, starts fresh only if today's rejectedAttempt resets there - mirror where rejectedAttempt is reset to null).
- FR66's 3 proposal attempts (MAX_PROPOSAL_ATTEMPTS) are unchanged.

Relevant Requirements:
- .harness/requirements.md FR66, AC57 (c); M51zzp-AC3 in .harness/milestones.md (section "## M51zzp").

Acceptance Criteria (this task's share of M51zzp-AC3):
- New API-level test file server/src/http/jobsProposalRoundHistory.test.ts, modelled on server/src/http/jobsProposalRetryFixes.test.ts (same scripted fake Ollama setup and server API calls):
  a) three proposal attempts: attempt 1 rejected for reason A, attempt 2 rejected for a different reason B, attempt 3 request (the third proposal request the fake Ollama receives) contains reason A's text and reason B's text, B after A, and a precedence sentence.
  b) attempt 3 returns byte-for-byte attempt 1's reply after a different attempt 2 -> if a 4th request would exist... NOTE there are only 3 attempts; so test the repeat flag this way: attempt 1 reply X rejected, attempt 2 reply Y rejected, attempt 3 reply X -> the job ends stuck after 3 attempts as today, AND the recorded rejection reason for attempt 3 (proposal_rejected event / model_calls detail, whichever the existing tests read) says it is a repeat of attempt 1 and names the step. Also cover with a setup where the round allows the next request to be observed if the existing tests have such a pattern; otherwise the recorded reason suffices.
  c) the job still gets exactly 3 proposal attempts then stuck (FR66 unchanged).
- Every existing test in server/src/http/jobsProposalRetryFixes.test.ts and other existing tests pass UNCHANGED. If one cannot, STOP and report (do not edit it).
- Do not assert the library-match reason's specific remedy wording (another task changes it); assert reason texts you script or that are stable (e.g. plain-words reason, NO_NEW_SCENARIO_REASON).

Relevant Files:
- server/src/jobs/jobs.ts
- server/src/http/jobsProposalRetryFixes.test.ts (read as the model)
- server/src/http/jobsProposalRoundHistory.test.ts (new)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsProposalRoundHistory.test.ts (new)

Constraints:
- Another worker is concurrently editing server/src/jobs/scenarios.ts and scenarios.test.ts (it will add an optional libraryMatches field to checkProposal's failure; libraryMatch stays the first match). Do not touch those files.
- Follow existing patterns (`// M51zzp: ...` comments). No new dependencies.
- Red first: add new tests, see them fail, then change code.
- Do not commit. Never git stash. Foreground only; do NOT run the full server suite.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsProposalRoundHistory.test.ts src/http/jobsProposalRetryFixes.test.ts src/http/jobsMislabelSendBack.test.ts && bun run typecheck

Return:
- Summary (including the Red you observed)
- Files changed
- Tests run
- Test result (pass/fail counts, exit status)
- Unresolved issues
