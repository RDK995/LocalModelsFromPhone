TASK

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK - mechanical move of settled milestone detail, verified by byte comparison.

Goal:
Archive the detail of settled milestone M63zw (Status: DONE) out of .harness/milestones.md per "Archiving settled milestones" in /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md (lines 55-100).
1. M63zw's section in /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md is the block starting at the line `## M63zw — The step-definitions request shows the model how ...` (about line 2772) and ending just before the line starting `## M63zy` (about line 2823). Confirm the exact range with grep -n '^## ' before cutting.
2. Write that whole block, byte for byte unchanged (heading through the last line before `## M63zy`), to /Users/ryankenny/Projects/CodingHarnessv2/.harness/archive/M63zw.md.
3. Replace the block in milestones.md with the archived shape used by the already-archived neighbour M63zr (about lines 2760-2771; read it to copy its shape exactly): the heading line unchanged, blank, `Status: DONE`, blank, `### Outcome`, blank, the outcome paragraph unchanged, blank, the `Owns:` line unchanged if M63zr's shape keeps one, blank, `` Detail: `.harness/archive/M63zw.md` ``, blank line before `## M63zy`.
4. Change nothing else in milestones.md.

Relevant Requirements:
Harness state hygiene (milestones.md over 400 lines).

Acceptance Criteria:
- .harness/archive/M63zw.md equals the removed block exactly (check: extract the block from `git show HEAD:.harness/milestones.md` with sed -n and cmp/diff against the archive file; report IDENTICAL).
- milestones.md line count drops by (block length - kept lines); `git diff -- .harness/milestones.md` shows only removal of M63zw's detail lines, nothing outside that section.

Relevant Files:
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/archive/M63zr.md (example of an archive file)

Files Allowed To Change:
- .harness/milestones.md (M63zw section only)
- .harness/archive/M63zw.md (new)

Constraints:
- Content moved unchanged, never summarised.
- Another worker is editing server/src concurrently; do not touch anything under server/.
- Do not commit, never git stash/reset/restore/checkout/clean. Do not touch any other .harness file.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && git show HEAD:.harness/milestones.md | sed -n '<start>,<end>p' | cmp - .harness/archive/M63zw.md && git diff --stat -- .harness/milestones.md

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
