TASK

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "mechanical move of settled milestone detail to archive files, verified by line reconciliation"

Goal:
Archive settled milestones in /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md (currently ~1964 lines) so it falls well under ~400 lines, following "Archiving settled milestones" in /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md (read that section first and follow it exactly).

Relevant Requirements:
Harness state-size rule (not a product requirement).

Acceptance Criteria:
- Every milestone section whose Status is DONE (or closed short of DONE by a recorded human decision) and that still carries full detail is moved, unchanged and unsummarised, to .harness/archive/<id>.md (one file per milestone; 143 archive files already exist - follow their exact format, look at e.g. .harness/archive/M51zb.md), leaving in milestones.md only its heading, Status line, `### Outcome` and a `Detail:` pointer, in the same form the already-archived stubs (e.g. M1 at the top of the file) use.
- NEVER archive: M51zzm (active), M51zzi (BLOCKED), M52 (BLOCKED/TODO), any milestone with Status TODO, IN_PROGRESS, REVIEW, BLOCKED or DEFERRED, and the most recently settled milestone (M51zzl - keep it in full).
- Reconcile: record `wc -l` of milestones.md before and after; for each archived milestone the removed lines must be accounted for by the archive file written. Report the numbers.
- `python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json --milestones .harness/milestones.md --requirements .harness/requirements.md` (run from /Users/ryankenny/Projects/CodingHarnessv2) exits 0 afterwards (if it exited non-zero before you started, report both outputs).

Relevant Files:
- .harness/milestones.md
- .harness/archive/
- /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md

Files Allowed To Change:
- .harness/milestones.md
- .harness/archive/*.md (new files only; do not edit existing archive files)

Constraints:
- Move content byte-for-byte; never summarise or reword.
- Do not touch .harness/state.json, any source code, or .harness/evidence/.
- Do not run git commit, git stash, or any git command that changes state.
- Another worker is editing server/ source concurrently; do not touch server/.

Tests:
python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json --milestones .harness/milestones.md --requirements .harness/requirements.md  (from /Users/ryankenny/Projects/CodingHarnessv2); plus wc -l reconciliation.

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
