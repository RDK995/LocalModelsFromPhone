HANDOFF 1 for M63zzzzzc-T2 (written by the orchestrator; continuation 1 of at most 2, same tier Top/opus)

A previous worker for this packet was cut off by the runtime at its turn limit (INTERRUPTED, no report). Its uncommitted work is in the tree, relative to the T1 commit 3e2d29a2:

- server/src/jobs/jobs.ts            (~66 lines changed)
- server/src/jobs/redRules.ts        (~21 lines changed)
- server/src/jobs/redDispute.test.ts (~9 lines added)
- server/src/http/jobsRedDispute.test.ts (new, untracked)

Nothing of it has been verified. Start with `git diff 3e2d29a2 -- server/src/jobs` and read server/src/http/jobsRedDispute.test.ts in full. Judge it against the packet yourself: keep what is right, fix or redo what is not, and finish the packet (all behaviour items, AC1-AC4 HTTP tests, the two "Carried from T1's verification" items, every Tests group in its own foreground call). Only the files in the packet's Files Allowed To Change may differ from 3e2d29a2 under server/ (the untracked orkerTurn.ts, e2e-runner-package.test.ts and fixtures/red-tests files are not yours). Do not commit.

Budget your turns: you have about 40. If you run low, stop at a clean point, write .harness/tasks/M63zzzzzc-T2-handoff2.md (what is done, what remains, test state) and return CONTINUE with that path.
