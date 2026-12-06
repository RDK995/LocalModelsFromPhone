TASK

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK - mechanical move of settled milestone detail, verified by byte comparison.

Goal:
Archive the detail of settled milestone M63zy (Status: DONE) out of .harness/milestones.md per "Archiving settled milestones" in /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md (lines 55-100).
1. M63zy's section in /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md is the block starting at the line `## M63zy — The loop's background sessions run with the harness loaded; ...` (about line 2784) and ending just before the line starting `## M63zx` (about line 2835). Confirm the exact range with grep -n '^## ' before cutting.
2. Write that whole block, byte for byte unchanged (heading through the last line before `## M63zx`), to /Users/ryankenny/Projects/CodingHarnessv2/.harness/archive/M63zy.md.
3. Replace the block in milestones.md with the archived shape used by the already-archived neighbour M63zw (about lines 2772-2783; read it to copy its shape exactly): heading line unchanged, blank, `Status: DONE`, blank, `### Outcome`, blank, the outcome paragraph unchanged, blank, the `Owns:` line unchanged if M63zw's shape keeps one, blank, `` Detail: `.harness/archive/M63zy.md` ``, blank line before `## M63zx`.
4. Change nothing else in milestones.md.

Relevant Requirements:
Harness state hygiene (milestones.md over 400 lines).

Acceptance Criteria:
- .harness/archive/M63zy.md equals the removed block exactly (extract the block from `git show HEAD:.harness/milestones.md` with sed -n and cmp against the archive file; report IDENTICAL). Note HEAD's milestones.md lacks two lines the working copy adds in the M63zzc section further down; the M63zy line numbers are the same in both.
- `git diff -- .harness/milestones.md` shows only removal of M63zy's detail lines plus the already-present M63zzc Status/Baseline edits (do not touch those).

Relevant Files:
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/archive/M63zw.md (example of an archive file)

Files Allowed To Change:
- .harness/milestones.md (M63zy section only)
- .harness/archive/M63zy.md (new)

Constraints:
- Content moved unchanged, never summarised.
- Another worker is editing server/src concurrently; do not touch anything under server/.
- Do not commit. Never git stash, git reset --hard, git checkout -- <path>, git restore, git clean. Do not touch any other .harness file, including .harness/evidence/e2e/ (others' uncommitted files).
- Never push; never touch the server at 127.0.0.1:7789 or launchctl.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && git show HEAD:.harness/milestones.md | sed -n '<start>,<end>p' | cmp - .harness/archive/M63zy.md && git diff --stat -- .harness/milestones.md

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
