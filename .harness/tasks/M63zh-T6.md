TASK M63zh-T6 — diagnose the 8 batch-regression test files: which commit, and is it a stale test or a real bug

Tier: Top (opus). Routing: reason_code AMBIGUOUS — deciding whether a failing existing test pins behaviour FR130-FR133 deliberately replaced, or reveals a production bug, is a judgement against the requirements with no single command as oracle. Diagnosis only; no source or test change.

Goal:
For every failing test in the 8 files classed BATCH REGRESSION in .harness/evidence/M63zh-T5-classification.md, find the batch commit that made it fail and say which of these it is, with evidence:
  A. STALE TEST, COVERED: it pins one of the four behaviours AC131 names as replaced (a job made *stuck* at its first step-definition exhaustion; a retry proposing its checks again and waiting for approval; one feature-screen or card row per try; counts over every try), and can be brought to FR130-FR133 the same way earlier covered edits were (see .harness/evidence/M63zh-AC131-existing-test-edits.md: e.g. an `alreadySentBackOnce(id)` step or scripted replies for the send-back added; no assertion line removed or changed). Name the class and describe the exact minimal edit.
  B. STALE TEST, NOT COVERED: it pins behaviour FR130-FR133 changed, but outside those four classes, or the update would need an assertion changed or removed. Say exactly what behaviour it pins, which FR replaced it, and what edit it would need.
  C. PRODUCTION BUG: the code at HEAD does something FR130-FR133 (or an older still-current FR) does not ask for. Give the root cause (file:line), the requirement it breaks, and a proposed fix.
Fix nothing.

Context:
- Batch = M63ze, M63zf, M63zg, M63zh; batch baseline f3bff460; HEAD on branch m63zh-latest-try-only. `git log --oneline f3bff460..HEAD` lists its commits (29).
- Requirements: .harness/requirements.md — FR130 (~line 1480), FR131 (~1496), FR132, FR133 and AC129-AC131 (~2530-2546). Read them in full.
- The files (under server/): src/http/jobActionsServed.test.ts, src/http/jobsJobModel.test.ts, src/http/jobsLibraryStepReplacement.test.ts, src/http/jobsQueue.test.ts, src/http/jobsProposals.test.ts, src/http/jobsStop.test.ts, scripts/review-bench.test.ts, src/http/jobsRestart.test.ts. HEAD logs: .harness/evidence/M63zh-T5-head-*.log. Several look like "job never reaches stuck because it is now sent back" (FR131), a review count doubling (4 -> 8: a fresh 4 attempts after send-back?), extra chats (4 -> 7), "The proposal needs a non-empty \"feature\" title" (FR130's rule or the scenario review?), and a state "queued" instead of "running" — confirm or refute each; do not assume.
- To find the introducing commit you may run a single test file (or `-t` one test) at a given commit in a TEMPORARY detached worktree under the scratchpad (/private/tmp/claude-501/-Users-ryankenny-Projects-CodingHarnessv2/0cb59d62-1b5b-4bc6-9b36-47bca512e608/scratchpad/wt-bisect), with node_modules symlinked from /Users/ryankenny/Projects/CodingHarnessv2/server/node_modules (no dependency change in the batch). Remove the worktree at the end (`git worktree remove --force`, `git worktree prune`; `git worktree list` must show only the main checkout). Prefer reading the diffs to running many bisect steps.

Acceptance Criteria:
1. Every failing test (verbatim name) in the 8 files has: introducing commit (sha + subject), class A/B/C, and the evidence (the requirement text quoted, the code or test line cited by file:line).
2. For A: the exact minimal edit, showing no assertion line is removed or changed. For B: the behaviour, the replacing FR, the edit needed. For C: root cause file:line, the requirement broken, a proposed fix and the test(s) that would prove it.
3. Written to .harness/evidence/M63zh-T6-diagnosis.md.

Files Allowed To Change:
- .harness/evidence/M63zh-T6-* (new files only); the temporary worktree (removed at the end)

Constraints:
- No source or test edit anywhere. No commit, no git stash, no checkout/reset of the main checkout.
- Every test run FOREGROUND, Bash timeout 600000, wrapped: `perl -e 'alarm 580; exec @ARGV' bun test <file> [-t <name>]`; `pgrep -fl "bun test"` empty before each. Never background, never poll. jobsRestart.test.ts and jobsStop.test.ts take minutes at HEAD — prefer `-t` on one test or reading code.
- Never touch the live Mac: no server restart, no requests to the running server; never touch ~/.phone-models; no Expo.
- Do not touch reports/ or research_notes/.

Tests:
No validation command; the diagnosis file is the deliverable. Cite the logs/commands behind each conclusion.

Return:
- One table: file, test, introducing commit, class, one-line reason
- For each C: root cause and proposed fix
- Worktree removed (git worktree list output)
- Result PASS if every failing test is classified with evidence; CONTINUE with a handoff at .harness/tasks/M63zh-T6.md.handoff.md if you near your turn budget
