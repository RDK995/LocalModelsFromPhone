# M63zh-T4 handoff (continuation 2, turn budget reached, server suite incomplete)

Last completed step: server group G5b (other.txt lines 13-24). Mobile typecheck and mobile suite done.

## Remaining (exact)
1. Run G5c, G5d, G5e, G5f (scratchpad lists g5_2, g5_3, g5_4, g5_5 = 12, 12, 12, 4 files; paths already stripped of `server/`). Command: `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bash -c "bun test \$(cat $S/g5_2) > .harness/evidence/M63zh-T4-server-G5c.log 2>&1; echo EXIT=\$?"`, foreground, timeout 600000. Log names: G5c, G5d, G5e, G5f. Scratchpad: /private/tmp/claude-501/-Users-ryankenny-Projects-CodingHarnessv2/0cb59d62-1b5b-4bc6-9b36-47bca512e608/scratchpad
2. Update M63zh-T4-summary.md with the G5c-G5f rows and the server totals (sum of groups).
3. jobsRestart.test.ts (1 file) cannot finish in one foreground call (6 tests, two failing at ~200 s each, shared state so -t filtering is invalid). Needs a decision: run it on a longer foreground limit, or record it as not completed.
4. Not a new group: do not re-run any counted group.

## Working tree
Only new untracked files under .harness/evidence/M63zh-T4-*. No source or test file changed. No commit. No bun test running at handoff.

## Counted so far
212 of 252 files (see summary). Union check against the 252-file set: 0 missing, 0 extra, 0 duplicates; the 40 unrun files are g5_2..g5_5.

## Open issues
- Failing tests (verbatim in summary): G2a 1, G2b 11 plus ECONNRESET, G3b1 3, G4b2 2, G5a 1.
- jobsRestart.test.ts not completed (see step 3).
