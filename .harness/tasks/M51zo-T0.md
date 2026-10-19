TASK — M51zo T0

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "move settled milestone detail to an archive file unchanged, following an existing precedent".

Goal:
Archive the settled milestone M51zp's detail from .harness/milestones.md to a new file .harness/archive/M51zp.md, exactly as M51zm was archived (precedent: .harness/archive/M51zm.md and the M51zm stub in .harness/milestones.md, lines ~1392-1403).

Relevant Requirements:
- Harness archiving rule: settled milestone detail moved unchanged, not summarised. The milestone heading, the `Status:` line, `### Outcome` with its text, and a `Detail: \`.harness/archive/M51zp.md\`` pointer stay in milestones.md.

Acceptance Criteria:
- .harness/archive/M51zp.md exists and holds the M51zp section's lines from `### Architecture` (line ~1414) through the last line before `## M51zn` (line ~1460), byte-identical to those lines in `git show HEAD:.harness/milestones.md`, laid out as .harness/archive/M51zm.md is (copy its header/first lines form exactly).
- .harness/milestones.md's M51zp section becomes: heading, blank, `Status: DONE`, blank, `### Outcome`, blank, the outcome text unchanged (including any `Owns:` line kept in the M51zm stub's position), blank, `Detail: \`.harness/archive/M51zp.md\``, blank — same shape as the M51zm stub.
- Nothing else in milestones.md changes (verify: `git diff --stat` shows only milestones.md and the new archive file; the removed lines of milestones.md all appear in the archive file).
- Report `wc -l .harness/milestones.md` before and after, and `wc -l .harness/archive/M51zp.md`.

Relevant Files:
- .harness/milestones.md (M51zp section lines 1404-1460)
- .harness/archive/M51zm.md (precedent, reference only)

Files Allowed To Change:
- .harness/milestones.md (only the M51zp section)
- .harness/archive/M51zp.md (new)

Constraints:
- Move content without summarising or rewording it.
- Do not touch any other milestone's section.
- No git stash, no commits.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && git diff --stat && python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json --milestones .harness/milestones.md --requirements .harness/requirements.md

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
