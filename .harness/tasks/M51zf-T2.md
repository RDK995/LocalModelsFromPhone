TASK  M51zf-T2 — narrow jobsThinkingOff's "attempt 2's change is gone" guard to the file read attempt 3 receives, since the failure output now legitimately quotes the failing step

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "one assertion in one test, exact replacement stated here".

Background: M51zf-T1 (uncommitted in the tree; do not touch its files) makes trimmed failure output keep the failing scenario and step lines (M51zf-AC1). In server/src/http/jobsThinkingOff.test.ts the M51r-AC2 test asserts at l.172 `expect(text(w[7])).not.toContain("HELLO");`. `text(w[7])` joins ALL of attempt 3's messages, including the first user message, which carries the failure output. That failure output now contains the frozen step line `Then the greeting shouts "HELLO, ANN!" # features/steps/shout.steps.ts:5`, so the assertion fails although nothing is wrong. The guard's intent (comment at l.168: "attempt 3 reads the file: attempt 2's uncommitted change is gone, so is attempt 1's") is about the FILE CONTENT attempt 3 reads, which is the last message of w[7] (w[7] has 4 messages: system, user, assistant read action, read result).

Goal: in server/src/http/jobsThinkingOff.test.ts replace exactly the line
    expect(text(w[7])).not.toContain("HELLO");
with
    // the read result (the file as attempt 3 finds it) has none of attempt 2's change; the failure
    // output in w[7]'s first user message may quote the failing step, which names "HELLO" (M51zf)
    expect(w[7].messages[w[7].messages.length - 1].content).not.toContain("HELLO");
Change nothing else in the file. The MARK-ONE / MARK-TWO assertions on text(w[7]) at l.170-171 stay as they are.

Relevant Requirements: FR81 / M51r-AC2 (the ladder's second rung is a fresh-conversation retry from the last commit); M51zf-AC1, M51zf-AC3 in .harness/milestones.md.

Acceptance Criteria:
- M51zf-AC3: `cd server && bun test && bun run typecheck` pass with no test removed or weakened.

Relevant Files:
- server/src/http/jobsThinkingOff.test.ts (l.165-173)

Files Allowed To Change:
- server/src/http/jobsThinkingOff.test.ts (that one line only)

Constraints:
- Do not edit any other file. Do not use git stash; do not commit.
- If after the change the test still fails, do not change anything further: report the failing assertion and its output and return FAIL.
- Red -> Green: run the test first and see it fail at l.172, then make the change and see it pass.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsThinkingOff.test.ts && bun run typecheck
(Foreground only. Append the output and exit status to .harness/evidence/M51zf-T2-worker.log.)

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
