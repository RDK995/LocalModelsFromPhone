TASK

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK - mechanical move of settled milestone detail, verified by byte comparison.

Goal:
Archive the detail of settled milestone M63zza (Status: DONE) out of .harness/milestones.md per "Archiving settled milestones" in /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md.
1. M63zza's section in /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md is the block starting at the line `## M63zza — In the red stage a failing unit-test run is called a success ...` (line 2820) and ending just before the line starting `## M63zzb —` (line 2876). Confirm the exact range with grep -n '^## ' before cutting.
2. Write that whole block, byte for byte unchanged (heading through the last line before `## M63zzb —`, i.e. lines 2820-2875), to /Users/ryankenny/Projects/CodingHarnessv2/.harness/archive/M63zza.md.
3. Replace the block in milestones.md with the archived shape used by the already-archived neighbour M63zz (the section just above it, lines 2808-2819; read it to copy its shape exactly): heading line unchanged, blank, `Status: DONE`, blank, `### Outcome`, blank, the outcome paragraph unchanged, blank, the `Owns:` line unchanged, blank, `` Detail: `.harness/archive/M63zza.md` ``, blank line before `## M63zzb —`.
4. Change nothing else in milestones.md.

Relevant Requirements:
Harness state hygiene (milestones.md over 400 lines).

Acceptance Criteria:
- `git show HEAD:.harness/milestones.md | sed -n '2820,2875p' | cmp - .harness/archive/M63zza.md` reports no difference.
- `git diff -- .harness/milestones.md` shows only removal of M63zza's detail lines (plus any M63zzf-section edits made by the orchestrator further down, which you must not touch).

Relevant Files:
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/archive/M63zz.md (example of an archive file)

Files Allowed To Change:
- .harness/milestones.md (M63zza section only)
- .harness/archive/M63zza.md (new)

Constraints:
- Content moved unchanged, never summarised.
- Another worker edits server/src concurrently; do not touch anything else.
- Do not commit. Never git stash, git reset --hard, git checkout -- <path>, git restore, git clean. Do not touch any other .harness file, including .harness/evidence/e2e/ (others' uncommitted files).
- Never push; never touch the server at 127.0.0.1:7789 or launchctl.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && git show HEAD:.harness/milestones.md | sed -n '2820,2875p' | cmp - .harness/archive/M63zza.md && git diff --stat -- .harness/milestones.md

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
