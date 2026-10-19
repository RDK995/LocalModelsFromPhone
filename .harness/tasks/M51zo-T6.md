TASK — M51zo T6

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "second full server suite re-run as explicit foreground groups after T5; no code change; clear oracle (exit statuses)".

Goal: identical to .harness/tasks/M51zo-T4.md (read it and follow its Steps and Constraints exactly), except:
- This is the re-run after T5 fixed the intermittent deepResearchUnreadable AC1 failure found by T4.
- Write to .harness/evidence/M51zo/server-suite-files-rerun2.txt, server-suite-rerun2.log and server-tests-vs-97111b1-rerun2.log; leave the T2 and T4 files untouched.
- Use 12 groups of 10 files in sorted order, as T4 did.

Files Allowed To Change:
- .harness/evidence/M51zo/server-suite-files-rerun2.txt (new)
- .harness/evidence/M51zo/server-suite-rerun2.log (new)
- .harness/evidence/M51zo/server-tests-vs-97111b1-rerun2.log (new)

Tests:
The grouped `bun test <files>` runs and `cd server && bun run typecheck`, as in T4.

Return: as in T4.
