# M63zzzzzzj cycle 1 review

Diff reviewed: `git diff 879dc72f HEAD` (Baseline 879dc72f .. HEAD 74b45486).

Validation re-run (foreground): group1 60 pass / 0 fail, group2 37 / 0, group3 (gateCorpus + redReplay + planReplay) 177 / 0, `bun run typecheck` exit 0. Full output: .harness/evidence/M63zzzzzzj-review.log. Full suite not run, per the caller's constraint (owner rule: focused groups only, full suite at batch end).

## Acceptance criteria

Acceptance Criterion: M63zzzzzzj-AC1
Implementation Evidence: server/src/jobs/redRules.ts: widenContainerText, containerTextWidenedDetail/Feedback, ROWS "container-text-widened", redContentCheck textWidened; taskRedGreen.ts textWidened pass-through; jobs.ts red_test_paths_corrected event + worker feedback
Test Evidence: server/src/jobs/redContainerText.test.ts (a)-(f), including job 2's fixture lines 26/42/43, and button/header/getByText/non-literal checks left alone; server/src/http/jobsRedContainerText.test.ts route test: event detail names line 8, model told, protected hash of the widened file
Result: PASS

Acceptance Criterion: M63zzzzzzj-AC2
Implementation Evidence: server/src/jobs/knownRepairs.ts: container-text-widened entry, fixableTextFailures, scenarioTextsOf, RepairContext.protectedTests/scenarioTexts; jobs.ts knownRepairsFirst rctx + keepProtectedFileInStep (+ redBefore rollback)
Test Evidence: server/src/jobs/knownRepairsContainerText.test.ts (real fixture + verbatim failures; 26/42/43 widened; form check in a test with no failing line left alone; "Remove" scenario does not apply; button and received-mismatch cases do not apply); server/src/http/jobsOffLimitsContainerText.test.ts (committed HEAD content, hash = sha256, last check exit 0, ready_for_sign_off, no off_limits_decision call or review request; "Remove" -> no repair, decision asked)
Result: PASS

Acceptance Criterion: M63zzzzzzj-AC3
Implementation Evidence: jobs.ts ladder question point -> containerTextWidenOffer / waitForTaskAnswer with [WIDEN_EARLIER_CHECK_OPTION, STOP_OPTION]; widenEarlierCheck (repair run, commit, keepProtectedFileInStep, container_text_widened_by_owner event)
Test Evidence: server/src/http/jobsContainerTextQuestion.test.ts (a) fixed question, 0 task_question model calls; (b) widen -> 26/42/43 committed, hash in step, check re-run, ready_for_sign_off; (c) stop; (d) control: a non-matching failure keeps the model-written question
Result: PASS

Acceptance Criterion: M63zzzzzzj-AC4
Implementation Evidence: test-file diff from 879dc72f: 5 files added, plus knownRepairs.test.ts:26 (the owner-approved append only, old -> new list + "container-text-widened"); no prompt, schema or menu phrase removed; .harness/e2e/known-good unchanged; all 9 b7jxqq fixtures tracked
Test Evidence: re-run groups 60/0, 37/0, 177/0; typecheck exit 0 (.harness/evidence/M63zzzzzzj-review.log)
Result: PASS

## Findings

Severity:
IMPORTANT

Problem:
widenContainerText rewrites an empty-string exact check, `expect(list?.textContent).toBe("")`, to `toContain("")`. That always passes, so a "the list is empty" check silently becomes a no-op and is locked.

Evidence:
server/src/jobs/redRules.ts widenContainerText: TEXT_CHECK / LITERAL_SRC accept any literal, including "". Probe: `const list = container.querySelector("ul"); expect(list?.textContent).toBe("");` returns one change, `-> toContain("")`. The same path is reachable from the container-text-widened repair: in server/src/jobs/knownRepairs.ts fixableTextFailures, `"Delete".includes("")` is true and the extra text is "Delete".

Why it matters:
Checking that a ul or div is empty is a common pattern. Both the red rule and the known repair weaken it to a check that cannot fail, and nobody decided that. The intent of FR247 is to allow extra text while still requiring the expected text, and an empty expected text requires nothing.

Suggested correction:
In widenContainerText, leave a check alone when its literal is empty or only whitespace. Add a redContainerText.test.ts case asserting that `toBe("")` on a querySelector("ul") is left unchanged, and a knownRepairsContainerText.test.ts case asserting the repair does not apply when the expected text is "".

## Verdict

CHANGES REQUIRED (0 BLOCKER, 1 IMPORTANT, 0 OPTIONAL). Scope: SUBSTANTIVE. Architecture: every change stays inside C16 (server/src/jobs), so there is no drift.
