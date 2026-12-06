TASK

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK - mechanical move of settled milestone detail, verified by byte comparison.

Goal:
Archive the detail of settled milestone M63zz (Status: DONE) out of .harness/milestones.md per "Archiving settled milestones" in /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md.
1. M63zz's section in /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md is the block starting at the line `## M63zz — The early step-matching check stops counting a step written with a slash ...` (line 2808) and ending just before the line starting `## M63zza —` (line 2867). Confirm the exact range with grep -n '^## ' before cutting.
2. Write that whole block, byte for byte unchanged (heading through the last line before `## M63zza —`), to /Users/ryankenny/Projects/CodingHarnessv2/.harness/archive/M63zz.md.
3. Replace the block in milestones.md with the archived shape used by the already-archived neighbour M63zx (the section just above it, about lines 2796-2807; read it to copy its shape exactly): heading line unchanged, blank, `Status: DONE`, blank, `### Outcome`, blank, the outcome paragraph unchanged, then whatever M63zx's shape keeps (e.g. the `Owns:` line), blank, `` Detail: `.harness/archive/M63zz.md` ``, blank line before `## M63zza —`.
4. Change nothing else in milestones.md.

Relevant Requirements:
Harness state hygiene (milestones.md over 400 lines).

Acceptance Criteria:
- .harness/archive/M63zz.md equals the removed block exactly: `git show HEAD:.harness/milestones.md | sed -n '2808,2866p' | cmp - .harness/archive/M63zz.md` reports no difference. Note the orchestrator may concurrently add lines in the M63zze section further down (after M63zz); M63zz's line numbers are the same in HEAD and the working copy.
- `git diff -- .harness/milestones.md` shows only removal of M63zz's detail lines (plus any M63zze-section edits made by the orchestrator, which you must not touch).

Relevant Files:
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/archive/M63zx.md (example of an archive file)

Files Allowed To Change:
- .harness/milestones.md (M63zz section only)
- .harness/archive/M63zz.md (new)

Constraints:
- Content moved unchanged, never summarised.
- Another worker edits server/src concurrently; do not touch anything else.
- Do not commit. Never git stash, git reset --hard, git checkout -- <path>, git restore, git clean. Do not touch any other .harness file, including .harness/evidence/e2e/ (others' uncommitted files).
- Never push; never touch the server at 127.0.0.1:7789 or launchctl.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && git show HEAD:.harness/milestones.md | sed -n '2808,2866p' | cmp - .harness/archive/M63zz.md && git diff --stat -- .harness/milestones.md

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
