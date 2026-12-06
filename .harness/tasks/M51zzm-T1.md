TASK

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new behaviour in the job setup flow (server/src/jobs/jobs.ts send-back, proposal, scenario-review paths) with clear test oracle from AC76"

Goal:
Implement FR67's 2026-10-22 amendment ("the red gate settles a 'new' label that already passes") and FR78(A)'s matching amendment in the Ken Code job server, with tests through the server API using a scripted fake Ollama.

Relevant Requirements:
- FR67 (amended 2026-10-22): /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 606-646 (read the "Mislabelled scenarios go back" and "The red gate settles a 'new' label that already passes" paragraphs)
- FR78(A) (amended 2026-10-22): same file lines 726-762
- FR66 (code refusal of a proposal with no "new" scenario): find it in requirements.md
- AC76: same file lines 1399-1414

Behaviour to build (from FR67/FR78(A)):
1. When a send-back (sendBackMislabelled, server/src/jobs/jobs.ts ~1596) is for a sign `new_passed` (a *new* scenario that passed before the work), record that scenario name as SETTLED "keeps working" on the job (persisted in the job record, e.g. a `settled_labels` list on the job or derivable from all `checks_sent_back` notes - your choice, but it must survive store save/load).
2. Every proposal made after that (the rewrite, and every later rewrite for the rest of the job) has each scenario whose name matches a settled name set to keeps_working by code, overriding a proposer "new" label. Match by exact scenario name: a dropped or renamed scenario is not locked.
3. If the relabelling leaves the proposal with no "new" scenario, FR66's existing code refusal applies and the proposer is asked again (reuse the existing refusal path; do not invent a new one).
4. The FR78(A) scenario-review request (scenarioReviewRequest, ~2825) for each rewrite after a send-back additionally contains the sent-back note (the send-back reasons) and names which scenarios' labels the red gate has settled, and tells the reviewer its label rule (6) does not apply to them. A reviewer objection about a settled scenario's label cannot change its label (labels are re-applied by code after any rewrite). The review loop (up to 3 rewrites) and the owner-sees-objection path otherwise run exactly as before.
5. The sent-back note shown to the owner (the `sent_back` attached to the next proposal, ~2582, and MislabelSendBack reasons) names each scenario whose label the server set and why (e.g. "the server set its label to keeps working because it passed before the work").
6. Only the new_passed sign is settled: a *keeps working* scenario that fails (keeps_working_failed) is sent back exactly as before, with its label left to the proposer (not locked either way).
7. MAX_MISLABEL_SEND_BACKS (2 per job, jobs.ts:117) is unchanged.

Acceptance Criteria (each needs at least one named test in a new file server/src/http/jobsSettledLabels.test.ts, driven through the server HTTP API with a scripted fake Ollama, no live Mac - follow the patterns in server/src/http/jobsMislabelSendBack.test.ts and jobsScenarioReview.test.ts; name tests with the ids below):
- M51zzm-AC1: after a send-back for a *new* scenario that passed before the work, the rewritten proposal carries that scenario as *keeps working* even when the proposer labels it *new*, in that rewrite and in every later rewrite of the job; a scenario the rewrite drops or renames is not locked; and a rewrite left with no *new* scenario by the relabelling is refused by code (FR66) and proposed again.
- M51zzm-AC2: the scenario-review request for each rewrite after a send-back contains the sent-back note and names the settled scenario, and a scenario reviewer's label objection to a settled scenario does not change its label, while the review loop and FR78's owner-sees-objection path otherwise run as before.
- M51zzm-AC3: the owner's sent-back note names the relabelled scenario and why; a failing *keeps working* scenario is still sent back with its label left to the proposer; and the 2-send-back cap per job is unchanged.

Relevant Files:
- server/src/jobs/jobs.ts (117 cap; 120 MISLABEL_WORDS; 185-189 mislabelSigns; 1507-1576 red gate + mislabel detection; 1596-1650 sendBackMislabelled; ~2540-2600 proposeScenarios review loop and proposal push; 2825-2860 scenarioReviewRequest; 2862+ proposalRequest)
- server/src/jobs/redGateTypescript.ts (keepsWorking tag)
- the job/proposal types (find where MislabelSendBack and Job are declared)
- server/src/http/jobsMislabelSendBack.test.ts, jobsRedGateLabels.test.ts, jobsScenarioReview.test.ts, jobsSendBack.test.ts (existing patterns and behaviour that must stay passing)
- mobile/ only if the owner-facing sent_back note shape changes in a way the phone parses - prefer keeping the existing shape (reasons[].reason text) so mobile needs no change.

Files Allowed To Change:
- server/src/jobs/jobs.ts
- the file declaring the Job/proposal/MislabelSendBack types, if separate (state which)
- server/src/http/jobsSettledLabels.test.ts (new)

Constraints:
- Follow existing repository patterns (Red -> Green -> Refactor: write the failing tests first and confirm they fail for the right reason).
- Do not change unrelated behaviour. Do not introduce dependencies.
- Do not weaken or edit existing tests; existing FR67/FR78 tests must keep passing unchanged.
- No live Ollama, no server restart, no live Mac action. Never run the full server suite (~16 min) - only the focused command below. Run nothing in the background.
- Do not git commit, stash, reset or checkout. Do not touch .harness/.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsSettledLabels.test.ts src/http/jobsSendBack.test.ts src/http/jobsMislabelSendBack.test.ts src/http/jobsRedGateLabels.test.ts src/http/jobsScenarioReview.test.ts src/http/jobsMislabelReplay02.test.ts src/http/jobsMislabelReplay05.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues

---

REVISION 2 (2026-10-22, owner decision recorded at ef4c059 - supersedes the "Do not weaken or edit existing tests" constraint for one file only)

Routing (revision 2): tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "re-issue after owner decision widened Files Allowed To Change; attempt 3 returned BLOCKED on the packet's own constraint, not a falsified implementation"

Additional File Allowed To Change:
- server/src/http/jobsMislabelSendBack.test.ts - ONLY this edit: in the M51zza tests that script a new_passed send-back and then expect the rewrite to reach the owner (the "M51zza-AC3 ... fresh 4 attempts" test, "an attempt that fails before the red gate neither breaks nor extends a streak", "after a send-back, cancel while waiting for approval ...", "after a send-back, 3 owner rejections ..."), the REWRITE proposal the fake model returns after the send-back must carry one extra *new* scenario (e.g. add a helper like proposalWithExtraNew() returning proposal() plus one extra scenario labelled new), so that after the server relabels "Shout at Ann" as keeps working the rewrite still has a *new* scenario. Nothing else in those tests changes: no assertion removed, loosened or reworded, no timeout changed, no other test in the file touched. If an existing assertion compares the rewrite to proposal() exactly and would now differ only by the extra scenario or the settled label, report it under Unresolved issues instead of changing it, unless the change is the minimal one that keeps the same intent (state each such line explicitly in your return).

Previous Attempt (attempt 3, Mid, sonnet): implemented the behaviour; result BLOCKED because the four M51zza tests above went stuck (rewrite had no new scenario after relabelling -> FR66 refusal x3). Its work is parked and is your starting point:
- .harness/evidence/M51zzm/T1-attempt3-jobs.ts.patch (applies cleanly to server/src/jobs/jobs.ts: `git apply .harness/evidence/M51zzm/T1-attempt3-jobs.ts.patch` from the repo root)
- .harness/evidence/M51zzm/T1-attempt3-jobsSettledLabels.test.ts (copy to server/src/http/jobsSettledLabels.test.ts)
Review both critically against the behaviour list above rather than trusting them; it was never independently verified. Reported then: jobsSettledLabels 6/6, jobsSendBack/RedGateLabels/ScenarioReview/replays pass, typecheck 0, jobsMislabelSendBack 2 pass 2 fail.

Tests (unchanged): see above. All must pass.
