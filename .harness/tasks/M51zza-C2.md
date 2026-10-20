TASK — M51zza cycle 1 correction C2 (finding F2, OPTIONAL)

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: rename one event-kind string literal and the test filters that read it.

Goal:
The automatic mislabel send-back (server/src/jobs/jobs.ts, sendBackMislabelled, the `job.events.push({ at, kind: "sent_back", detail: \`The checks were sent back to be proposed again: ...\` })` line) records its job event with kind "checks_sent_back" instead of "sent_back", so it can no longer be confused with FR72's owner sign-off send-back (jobs.ts ~:598, `kind: "sent_back", detail: note.trim()`), which stays "sent_back" unchanged. Read the finding: .harness/reviews/M51zza-cycle1.md, the "Severity: OPTIONAL" block.

Relevant Requirements:
FR67 (amended), AC65; FR72 (owner send-back at sign-off, unchanged).

Acceptance Criteria:
- The mislabel send-back event kind is "checks_sent_back"; the FR72 sign-off send-back event kind is still "sent_back" (server/src/http/jobsSendBack.test.ts unchanged and passing).
- Every M51zza test filter that counts the mislabel send-back event uses "checks_sent_back": server/src/http/jobsMislabelSendBack.test.ts (lines with `e.kind === "sent_back"`, ~:125, :179, :195, :212, :225, plus any added by correction C1), server/src/http/jobsMislabelReplay02.test.ts ~:86, server/src/http/jobsMislabelReplay05.test.ts ~:86. Only the string changes; every count and other assertion stays exactly as it is.
- If a JobEvent kind type/union or doc comment lists event kinds (check server/src/jobs/jobStore.ts), add "checks_sent_back" there; update the comment in server/src/jobs/jobQueue.ts ~:52 only if it would otherwise be wrong (it describes the owner send-back that queues a job; leave it if still accurate).
- Do not rename the proposal fields `sent_back` / `checks_sent_back` on JobProposal — only the event kind.

Relevant Files:
- server/src/jobs/jobs.ts
- server/src/jobs/jobStore.ts
- server/src/jobs/jobQueue.ts
- server/src/http/jobsMislabelSendBack.test.ts
- server/src/http/jobsMislabelReplay02.test.ts
- server/src/http/jobsMislabelReplay05.test.ts

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/jobStore.ts
- server/src/jobs/jobQueue.ts
- server/src/http/jobsMislabelSendBack.test.ts
- server/src/http/jobsMislabelReplay02.test.ts
- server/src/http/jobsMislabelReplay05.test.ts

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests.
- Red -> Green: change the test filters first and confirm the M51zza tests fail on the current code (the counts no longer match), then change jobs.ts.
- Focused tests only, never the full suite. Every test command runs in the FOREGROUND from server/, wrapped: `perl -e 'alarm shift; exec @ARGV' <secs> bun test <files>` (`timeout` is not installed). Never background, never poll.
- No live action. Do not commit; no git stash; do not edit .harness/.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && perl -e 'alarm shift; exec @ARGV' 300 bun test src/http/jobsMislabelSendBack.test.ts src/http/jobsMislabelReplay02.test.ts src/http/jobsMislabelReplay05.test.ts src/http/jobsSendBack.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && perl -e 'alarm shift; exec @ARGV' 300 bun run typecheck

Return:
- Summary
- Files changed
- Tests run (each command, pass/fail counts, exit status)
- Test result
- Red evidence (command and failure seen before the jobs.ts change)
- Unresolved issues
