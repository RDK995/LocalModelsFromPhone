TASK

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK - mechanical move of settled milestone detail, verified by byte comparison.

Goal:
Archive the detail of settled milestone M63zx (Status: DONE) out of .harness/milestones.md per "Archiving settled milestones" in /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md.
1. M63zx's section in /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md is the block starting at the line `## M63zx — The test runner answers a job's package request: ...` (about line 2796) and ending just before the line starting `## M63zz —` (about line 2856). Confirm the exact range with grep -n '^## ' before cutting.
2. Write that whole block, byte for byte unchanged (heading through the last line before `## M63zz —`), to /Users/ryankenny/Projects/CodingHarnessv2/.harness/archive/M63zx.md.
3. Replace the block in milestones.md with the archived shape used by the already-archived neighbour M63zy (the section just above it, about lines 2784-2795; read it to copy its shape exactly): heading line unchanged, blank, `Status: DONE`, blank, `### Outcome`, blank, the outcome paragraph unchanged, then whatever M63zy's shape keeps (e.g. the `Owns:` line), blank, `` Detail: `.harness/archive/M63zx.md` ``, blank line before `## M63zz —`.
4. Change nothing else in milestones.md.

Relevant Requirements:
Harness state hygiene (milestones.md over 400 lines).

Acceptance Criteria:
- .harness/archive/M63zx.md equals the removed block exactly: `git show HEAD:.harness/milestones.md | sed -n '<start>,<end>p' | cmp - .harness/archive/M63zx.md` reports no difference. Note the orchestrator may concurrently add lines in the M63zzd section further down (after M63zx); M63zx's line numbers are the same in HEAD and the working copy.
- `git diff -- .harness/milestones.md` shows only removal of M63zx's detail lines (plus any M63zzd-section edits made by the orchestrator, which you must not touch).

Relevant Files:
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/archive/M63zy.md (example of an archive file)

Files Allowed To Change:
- .harness/milestones.md (M63zx section only)
- .harness/archive/M63zx.md (new)

Constraints:
- Content moved unchanged, never summarised.
- Other workers edit server/scripts and .harness/e2e/routine.md concurrently; do not touch anything else.
- Do not commit. Never git stash, git reset --hard, git checkout -- <path>, git restore, git clean. Do not touch any other .harness file, including .harness/evidence/e2e/ (others' uncommitted files).
- Never push; never touch the server at 127.0.0.1:7789 or launchctl.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && git show HEAD:.harness/milestones.md | sed -n '<start>,<end>p' | cmp - .harness/archive/M63zx.md && git diff --stat -- .harness/milestones.md

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
