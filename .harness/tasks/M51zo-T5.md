TASK — M51zo T5

Routing: tier Top, model opus, reason_code DIFFICULT_CONCURRENCY, detail "intermittent order failure in a deep-research test that passes alone and failed only inside a group run; likely concurrent page reads or shared state; cause unknown".

Goal:
Find why `server/src/http/deepResearchUnreadable.test.ts` > "Deep research replaces unreadable pages (M22 FR47a) > AC1: a bot-check page and a near-empty page are replaced by the next unread results, with no extra search" failed once in the M51zo T4 grouped full-suite run (group 3, files 21-30 of `.harness/evidence/M51zo/server-suite-files-rerun.txt`; output in `.harness/evidence/M51zo/server-suite-rerun.log`: readCalls order mismatch, received good.example/two before good.example/one, deepResearchUnreadable.test.ts:223) while it passed alone and passed in the T2 run. Make it deterministic.

Background:
- No commit since 97111b1 (start of this batch) touched the deep-research code or this test, so this is most likely a pre-existing intermittent failure (non-deterministic ordering of concurrent reads, timing, or state shared with another file in group 3), not a regression.
- Step 1 (reproduce): run group 3's ten files together in the foreground several times (and the test file alone repeatedly, e.g. with `--rerun-each`) to estimate how often it fails. Read the deep-research code that produces the reads the test records (find it from the test's imports) and the assertion at line ~223.
- Step 2 (decide): check the requirement the test cites (FR47a in .harness/requirements.md; grep it) for whether the order of replacement reads is promised.
  - If the order is promised (or the code is meant to read in result order), fix the source so the order is deterministic.
  - If the cause is test isolation (shared state, leaked timers, a fake not reset), fix the test's setup/fixture, never its assertions.
  - If the order is NOT promised and the only fix would be relaxing the assertion to ignore order, do NOT change it: return FAIL with the evidence and say so (that is a human decision).

Acceptance Criteria (task):
- The AC1 test passes reliably: group 3's ten files together pass at least 5 consecutive foreground runs, and the file alone passes with `--rerun-each 20` (or equivalent), with no assertion removed or weakened and no skip/only/timeout change.
- The server test files for any code you change pass (explicit files, foreground), and `cd server && bun run typecheck` exits 0.
- Your log states the root cause with evidence (failure rate before, after).

Relevant Files:
- server/src/http/deepResearchUnreadable.test.ts and the deep-research source it exercises
- .harness/evidence/M51zo/server-suite-rerun.log, .harness/evidence/M51zo/server-suite-files-rerun.txt

Files Allowed To Change:
- server/src/** (source; test files only for setup/fixture/isolation, never assertions)
- .harness/evidence/M51zo-T5-worker.log

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies.
- Never run the plain full `bun test`; run explicit files in the foreground with a Bash timeout under 600000 ms; never in the background.
- Shell hook rejects any command text containing the word "while" and a standalone `sleep`.
- Do not touch ~/Projects/ken-code, the live server, or restart anything. No git stash, no commits, no branch changes.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/deepResearchUnreadable.test.ts --rerun-each 20 && bun test <group 3's ten files from server-suite-files-rerun.txt lines 21-30> && bun run typecheck

Return:
- Summary (root cause)
- Files changed
- Tests run (with failure rates before/after)
- Test result
- Unresolved issues
