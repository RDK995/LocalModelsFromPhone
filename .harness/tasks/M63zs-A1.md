TASK M63zs-A1 — Archive settled milestones out of .harness/milestones.md

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: mechanical move of text, verified by line-count reconciliation and the state checker.

Goal:
.harness/milestones.md (about 3378 lines) is brought down by moving the detail of settled milestones into .harness/archive/M<id>.md, content unchanged, per "Archiving settled milestones" in /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md (lines 55 onwards — read the whole section first and follow it exactly).

Acceptance Criteria:
- Every milestone section in milestones.md whose Status is DONE, or that a human explicitly closed short of DONE with the decision recorded in it, has its full section text (from its `## ` heading up to the next `## ` heading) written byte-for-byte to .harness/archive/<id>.md (id as in the heading, e.g. M51zzi), and in milestones.md is replaced by: heading line, blank, `Status: <status>`, blank, `### Outcome`, blank, the outcome text unchanged, blank, ``Detail: `.harness/archive/<id>.md` ``.
- If .harness/archive/<id>.md already exists, do not overwrite it; report it and leave that section untouched.
- Never archive: M63zs (active), any BLOCKED, TODO, IN_PROGRESS or REVIEW milestone, or the single most recently settled milestone (per the template's recency rule). Sections already reduced to a Detail pointer are left as they are.
- Any text in milestones.md before the first `## M` heading is left unchanged.
- Reconciliation: report wc -l of milestones.md before and after, and the total lines written to new archive files; show that (before - after) equals (lines moved - lines of the stubs left behind), computed by a script.
- `python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json --milestones .harness/milestones.md --requirements .harness/requirements.md` exits 0 after the change (if it exited non-zero before you started, report its output from before and after and do not try to fix unrelated problems).

Relevant Files:
- .harness/milestones.md, .harness/archive/ (existing archive files show the format)
- /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md

Files Allowed To Change:
- .harness/milestones.md
- .harness/archive/*.md (new files only)

Constraints:
- Do it with a Python script (write it in /private/tmp/claude-501/-Users-ryankenny-Projects-CodingHarnessv2/1de7a148-1597-4323-aa29-4ee1d8a96b73/scratchpad/), not by hand. Run it once as a dry run printing which ids it would archive and which it would skip and why, then for real.
- Do not edit any section's text other than reducing archived sections to the stub. Do not touch .harness/state.json. Do not commit. Never push; never `git stash`.
- The project's PreToolUse hook rejects Bash commands containing the words `while` or `until`.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && wc -l .harness/milestones.md && python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json --milestones .harness/milestones.md --requirements .harness/requirements.md

Return:
- Summary (ids archived, ids skipped with reason)
- Files changed
- Tests run
- Test result
- Unresolved issues
