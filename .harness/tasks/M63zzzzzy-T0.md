TASK M63zzzzzy-T0  (tier: Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: move one settled milestone's detail to its archive file unchanged)

Read first: /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzy-rules.txt (session rules; the archive file and milestones.md named below are the only .harness files you may touch).

Goal: archive settled milestone M63zzzzzw's detail (milestones.md is far over 400 lines).
In /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md, section "## M63zzzzzw — ..." runs from its heading to the line before "## M63zzzzzx — ...".
1. Write that whole section, byte for byte unchanged (heading through last line before the next "## " heading), to a NEW file .harness/archive/M63zzzzzw.md (it must not exist already; if it does, return BLOCKED).
2. In milestones.md replace the section with exactly: its heading line, blank, its `Status: ...` line, blank, `### Outcome`, blank, its Outcome paragraph(s) unchanged (everything between `### Outcome` and `### Architecture`, without trailing blank lines), blank, `Detail: \`.harness/archive/M63zzzzzw.md\``, blank. See the existing "## M63zzzzzv" stub for the exact shape.
3. Do not change any other line of milestones.md.

Acceptance Criteria:
- `diff <(sed -n '/^## M63zzzzzw /,/^## M63zzzzzx /p' <(git show HEAD:.harness/milestones.md) | sed '$d') .harness/archive/M63zzzzzw.md` prints nothing.
- `git diff --stat .harness/milestones.md` shows only deletions plus one added Detail line (one + line).
- Line counts: report wc -l of milestones.md before and after and of the archive file.

Relevant Files: .harness/milestones.md, .harness/archive/M63zzzzzv.md (shape example, read only).
Files Allowed To Change: .harness/milestones.md, .harness/archive/M63zzzzzw.md (new)
Constraints: no other file; no summarising; content moved verbatim.
Tests: the diff command in Acceptance Criteria (exit 0 with no output), and `python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json --milestones .harness/milestones.md --requirements .harness/requirements.md` (from repo root) exit 0.
Return: Summary; Files changed; Tests run (command, result); Test result (PASS/FAIL/BLOCKED); Unresolved issues.
