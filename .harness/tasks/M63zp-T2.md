TASK M63zp-T2 — round-log helper records the standing OK's agreement and the note to the owner

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — small isolated function with stated input and output, settled by a focused test.

Goal:
Let the round-log helper write two more lines into a run's entry, for a fix taken under FR137's standing OK: an "Agreement" line and a "Note to owner (word for word)" line. The existing entry format that appendRun writes stays exactly as it is.

Relevant Requirements:
FR137 as amended 2026-11-06 (step (3) no longer asks; the session takes the proposed fix as agreed, records the standing OK as the agreement, and tells the owner afterwards in a short plain-words note), AC137, milestone criterion M63zp-AC1.

Acceptance Criteria:
- In server/scripts/e2e-round-log.ts, a new exported function
  `setStandingOkFields(path: string, runId: string, fields: { agreement?: string; note?: string }): void`.
  It finds the entry by its `- Run id: <runId>` line exactly as setLaterFields does (same errors: missing log, unknown run id — changing nothing).
  For each given field: if the entry already has the line (`- Agreement: ` / `- Note to owner (word for word): `), it replaces it; otherwise it inserts it right after the entry's `- Fix milestone: ` line, Agreement first, then Note. If the entry has no Fix milestone line, throw and change nothing. Values are flattened to one line with the existing `oneLine`.
- appendRun's output, LATER_LABELS, LaterFields and setLaterFields behaviour are unchanged.
- The command line `set` gains `--agreement <text>` and `--note <text>`; when either is given, setStandingOkFields is called for them (after setLaterFields for the other flags). Update the usage string and the header comment.
- New test file server/scripts/e2e-round-log-standing-ok.test.ts (bun:test, temp folder) showing: lines inserted after Fix milestone in Agreement-then-Note order on the right entry of a two-entry log, the other entry untouched; a second call replaces rather than duplicates; a note with newlines is flattened; unknown run id throws and leaves the file byte-identical; the CLI `set --log <p> --run <id> --milestone M63zp --agreement "..." --note "..."` exits 0 and the file has all three lines. Name tests with the prefix `M63zp-AC1:`.

Relevant Files:
- server/scripts/e2e-round-log.ts (read in full)
- server/scripts/e2e-round-log.test.ts (conventions only; do not edit)

Files Allowed To Change:
- server/scripts/e2e-round-log.ts
- server/scripts/e2e-round-log-standing-ok.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour.
- Do not introduce dependencies. Do not weaken tests; do not edit any existing test file.
- Do not edit .harness/e2e/routine.md (another task owns it).
- Do not commit; never run git stash or reset.
- Never run the full server test suite and never run anything in the background. Run only the commands under Tests, in the foreground.

Tests:
cd server && bun test scripts/e2e-round-log-standing-ok.test.ts scripts/e2e-round-log.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues

Previous Attempt(s):
- Attempt 1 (Cheap, haiku): implemented setStandingOkFields, the CLI flags, and server/scripts/e2e-round-log-standing-ok.test.ts (6 tests). That code is still in the working tree. The Tests command exited 0 (12 pass). The verifier FAILED it because one criterion clause has no test: calling setStandingOkFields on a log path that does not exist must throw and create nothing. The Agreement value's flattening also has no test of its own.
  This attempt: keep the implementation. Add a test that the missing-log call throws and leaves no file at that path, and a test that an Agreement value with line breaks is flattened. Every clause of the criteria must have a test that exercises it.
