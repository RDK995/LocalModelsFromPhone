HANDOFF — M51y-T2 (written by the orchestrator, continuation 2)

The previous Top attempt was INTERRUPTED at its turn limit (no report). Its work is in the
working tree, uncommitted and NOT verified. You may keep, change or discard any of it; it
is a starting point, not an accepted result. HEAD is e83bbb6 (T1 accepted). Diff the tree
with `git diff e83bbb6` plus the untracked server/src/http/jobsReviewModel.test.ts.

What the tree holds (orchestrator's reading of `git diff`, not a claim of correctness):
- jobModel.ts: JobCallLog gains `model: string`.
- jobs.ts: `reviewModelName` getter (config.reviewModel, else job model when no config);
  `reviewSwapped` set feeding `isRunning()`; `ensureReviewModel(id)` / `restoreJobModel(id)`;
  the STEP-DEFINITION review loop calls ensureReviewModel before each call and
  restoreJobModel in a finally; both review requests and both model_calls entries name the
  review model; chatLogged's FR41 log line carries `model: request.model`.
  NOT visible in the diff: any swap around the SCENARIO review loop (reviewScenarios) —
  check whether AC1/AC2/AC4 hold there; the new tests at lines ~254 and ~373 expect it.
- fake-ollama.ts: +23 lines (load delay / load failure hooks?) — check.
- scripts/m51s-check-proof.test.ts: forwarded review calls now expected on FAKE_REVIEW_MODEL.
- server/src/http/jobsReviewModel.test.ts (new, 391 lines, 7 tests for AC1/AC2/AC4).

What its last test run showed (.harness/evidence/M51y-T2-worker.log, partial; the run was
killed by the orchestrator after hanging >10 min):
1. FAIL src/http/jobsModelReplies.test.ts:170 "M51g-AC2: each scenario-proposal call writes
   exactly one FR41 line" — the exact key list of the FR41 line now has "model". The packet
   requires the new field, so this exact-keys expectation may be updated (add "model"); say so
   in your summary.
2. HANG in src/http/jobsStepDefinitionReview.test.ts — the full suite never got past it.
   Find why (e.g. a model port whose ensureLoaded never resolves in those tests, a stop path
   awaiting the reload, or isRunning() staying true via reviewSwapped). Do not "fix" it by
   loosening the test.

Run long suites with a timeout (e.g. `timeout 600 bun test ...` or bun's --timeout) so a hang
cannot eat your turns, and run the focused file first. Finish within your turn budget; if you
cannot, write a CONTINUE handoff at .harness/tasks/M51y-T2-handoff-2.md describing the tree.
