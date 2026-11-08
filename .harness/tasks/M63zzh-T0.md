TASK

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK - mechanical move of one settled milestone's detail, verified by byte comparison.

Goal:
Archive the detail of the settled milestone M63zzf (Status: DONE) out of /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md per "Archiving settled milestones" in /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md (lines 55-65).

In HEAD (commit 988d2432) the M63zzf section is lines 2880-2936 (heading `## M63zzf — The server corrects the step-definition skeleton ...`, ending just before `## M63zzg —` at line 2937). Confirm with `git show HEAD:.harness/milestones.md | grep -n '^## M63zz'` before cutting.

1. Write the whole section, byte for byte unchanged (heading line through line 2936, the last line before `## M63zzg`), to /Users/ryankenny/Projects/CodingHarnessv2/.harness/archive/M63zzf.md.
2. Replace the section in milestones.md with the archived shape used by the already-archived neighbour M63zze (lines 2868-2879; read it and copy its shape exactly): heading line unchanged, blank, `Status: DONE`, blank, `### Outcome`, blank, the outcome paragraph unchanged, blank, the `Owns:` line unchanged, blank, `` Detail: `.harness/archive/M63zzf.md` ``, blank line before the `## M63zzg` heading.
3. Change nothing else in milestones.md. The orchestrator has already edited the M63zzh section further down (Status and Baseline lines); leave those edits as they are. Do not touch M63zzg, M63zzh or M64.

Relevant Requirements:
Harness state hygiene (milestones.md is about 3460 lines, over the 400-line archiving threshold).

Acceptance Criteria:
- `git show HEAD:.harness/milestones.md | sed -n '2880,2936p' | cmp - .harness/archive/M63zzf.md` reports no difference (exit 0).
- `git diff -- .harness/milestones.md` shows only removal of M63zzf's detail lines plus one `Detail:` pointer line, besides the orchestrator's pre-existing M63zzh Status/Baseline edits.

Relevant Files:
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/archive/M63zze.md (example of an archive file)

Files Allowed To Change:
- .harness/milestones.md (M63zzf section only)
- .harness/archive/M63zzf.md (new)

Constraints:
- Content moved unchanged, never summarised.
- Another worker edits server/src concurrently; do not touch anything else.
- Do not commit. Never git stash, git reset --hard, git checkout -- <path>, git restore, git clean. Do not touch any other .harness file, including .harness/evidence/e2e/ (others' uncommitted files).
- Never push; never touch the server at 127.0.0.1:7789 or launchctl.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && git show HEAD:.harness/milestones.md | sed -n '2880,2936p' | cmp - .harness/archive/M63zzf.md && git diff --stat -- .harness/milestones.md

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
