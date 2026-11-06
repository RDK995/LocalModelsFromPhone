TASK M63zp-T4 — the loop's routine runs on its own, keeps FR137's stops, and moves a failed feature's leftovers aside before its re-run

Tier: Mid (sonnet). Routing: reason_code NOT_EASILY_VERIFIED — the routine is prose the loop session follows; no command settles whether every stop is kept, so it needs careful reading against FR137, not a mechanical edit.

Goal:
Rewrite the parts of .harness/e2e/routine.md that FR137's 2026-11-06 amendment changes, so a session following it: takes the diagnosis's proposed fix without asking and tells the owner afterwards; starts every live run without asking; still stops for the owner at every stop FR137 still lists; counts a setup-only fix as a round; and before re-running a failed feature, stops the test server and moves that feature's leftovers aside with one named command.

Relevant Requirements:
FR137 including its "Amended 2026-11-06" paragraph (.harness/requirements.md lines 1572-1605 — read them word for word), AC137 (line 2691), the decision at lines 4042-4050. Milestone criteria M63zp-AC1, M63zp-AC2, M63zp-AC3 (routine part).

Acceptance Criteria:
- Section "(3) Ask the owner" becomes a section headed "(3) Take the fix and tell the owner" (keep the "(3)" prefix; update every cross-reference to it). It says:
  1. If Round is 5, do not take a fix: tell the owner in plain words the loop stopped at the limit of 5 rounds, give the diagnosis in plain words, go to Stop (as today).
  2. If the diagnosis proposes no fix, stop and ask the owner in plain words what next (write question and answer into the round log, as today's Question/Owner's answer fields).
  3. Otherwise take the proposed fix as agreed under FR137's standing OK. No question is asked and nothing waits for the owner.
  4. Record the agreement in the run's round log entry with the helper: `cd server && bun run scripts/e2e-round-log.ts set --log <path> --run <run id> --agreement 'FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)")'`.
  5. Once the fix milestone is planned (step (4).2), tell the owner in a short plain-words note: what failed, the fix being made, the milestone it is built in, and the next run. Follow the owner's way of being told (Fixed facts item 8: plain words, no identifiers in the note; identifiers go in the log). Write the note word for word with `--note '<note>'` on the same helper. The note asks nothing and the loop does not wait for a reply. Replace the worked example question with a worked example note in the owner's style.
  The owner may still say stop, or ask for a different fix, at any time; if they do, that is followed (record it as the Question/Owner's answer fields).
- Section (4): (4).1 quotes the standing OK as the agreement instead of the owner's yes (exact text: `FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)")`), no separate requirements round. Add: a setup-only fix (routine, test tooling or test data, no app code) is planned, built and reviewed the same way and counts as a round. (4).5 becomes: a test edit that keeps the test's assertions unchanged goes ahead; a fix that needs an existing test's assertions changed stops for the owner — ask in plain words first (as the stops below). Add: if the fix milestone becomes BLOCKED in the harness, the loop stops for the owner and brings the problem in plain words.
- Section (1): state that each live run, including the hour-long detached runner, starts without asking the owner.
- Section (2).6 (real server busy) stays a stop for the owner as it is.
- Section (5) becomes, in order: 1. confirm no runner process is still running; 2. from `server/`, `bun run scripts/test-server.ts stop`, then `status` must say not running; 3. if the next run is the re-run of a failed feature, `bun run scripts/test-server.ts move-aside --project <that feature's name>` (the runner names the test project after the feature) — it moves that project's projects.json entry and project folder, its features, its jobs and their worktrees in the test home to a dated folder `~/.phone-models-test/moved-aside/<UTC time>-<name>/`, deleting nothing; it refuses and moves nothing while the test server is running; it must exit 0 and print a line starting `moved: ` or `nothing to move: `; write that printed line into the fix milestone's evidence; 4. `start`, then `status`, both exit 0; 5. reset the streak and re-run as today. Add the move-aside command to Fixed facts item 3 (the test server).
- Section "Stop" lists every stop FR137 as amended still has: the 5-round limit; the final phone run and any restart of the owner's real server (End condition, unchanged); a diagnosis that proposes no fix; a diagnosis that says the real server was busy ((2).6); a fix milestone that becomes BLOCKED in the harness; a fix that needs an existing test's assertions changed; and the owner saying stop. Keep the existing 5-round explanation paragraph.
- "Rules that apply throughout": replace "No existing test is edited without the owner's OK." with the amended rule (assertion changes stop for the owner; edits keeping assertions unchanged go ahead), and add "The loop does not ask the owner before a fix or a live run (FR137 as amended); it tells the owner afterwards." Keep every other rule.
- "Dry run" section: add a bullet for `cd server && bun run scripts/e2e-dry-run.ts --clean-rerun` (output `.harness/evidence/e2e/dry-run-clean-rerun/`): runs the first feature, stops the test server, runs move-aside for its project, starts the test server, runs the same feature again; exits 0 only when both pass, the second makes its project without a 409, and the moved-aside folder is kept (listed in `moved-aside.md`). Update the helper bullet's usage to add `[--agreement <text>] [--note <text>]`.
- "Round log format": the existing fenced block after "Entry (one per run):" must stay BYTE-IDENTICAL (two existing tests read its labels and pin them exactly). Do not rename the heading "## Round log format" or the text "Entry (one per run):". After that block, add a second fenced block introduced by a line like "Lines added to a fail's entry when a fix is taken under the standing OK (written by the helper right after Fix milestone):" containing exactly:
  ```
  - Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)")   (written when the fix is taken)
  - Note to owner (word for word): <note>                                                  (written when the owner is told)
  ```
  and extend the "Who writes what, and when" paragraph to cover them.
- Do not change the Header block, Counters, End condition, or (2).1-(2).5.

Relevant Files:
- .harness/e2e/routine.md (read in full)
- .harness/requirements.md lines 1572-1605, 2691-2698, 4042-4050 (read only)
- server/scripts/e2e-round-log.test.ts lines 29-66 and server/scripts/e2e-dry-run.test.ts lines 16-27 (read only — they parse the routine; see why the entry block must not change)

Files Allowed To Change:
- .harness/e2e/routine.md

Constraints:
- Write in the routine's existing style: short numbered steps, plain words.
- Do not edit any code or test file. Do not commit; never run git stash or reset.
- Never run the full server test suite and never run anything in the background.

Tests:
cd server && bun test scripts/e2e-round-log.test.ts
(also confirm with `git diff -- .harness/e2e/routine.md` that the "Entry (one per run):" fenced block is unchanged)

Return:
- Summary (list where each AC item landed, by section)
- Files changed
- Tests run
- Test result
- Unresolved issues
