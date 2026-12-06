TASK

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK - mechanical move of settled milestone detail, verified by byte comparison.

Goal:
Archive the detail of the settled milestones M63zzb, M63zzc, M63zzd and M63zze (each Status: DONE) out of /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md per "Archiving settled milestones" in /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md.

In HEAD (commit 41cc9e14) the sections are:
- M63zzb: lines 2832-2885 (heading `## M63zzb — Step-definition checks on page markup ...`, ends just before `## M63zzc —`)
- M63zzc: lines 2886-2944 (ends just before `## M63zzd —`)
- M63zzd: lines 2945-3002 (ends just before `## M63zze —`)
- M63zze: lines 3003-3064 (ends just before `## M63zzf —`)
Confirm with `git show HEAD:.harness/milestones.md | grep -n '^## M63zz'` before cutting.

For each of the four:
1. Write the whole section, byte for byte unchanged (heading line through the last line before the next `## ` heading), to /Users/ryankenny/Projects/CodingHarnessv2/.harness/archive/<id>.md.
2. Replace the section in milestones.md with the archived shape used by the already-archived neighbour M63zza (lines 2820-2831; read it to copy its shape exactly): heading line unchanged, blank, `Status: DONE`, blank, `### Outcome`, blank, the outcome paragraph unchanged, blank, the `Owns:` line unchanged, blank, `` Detail: `.harness/archive/<id>.md` ``, blank line before the next `## ` heading.
3. Change nothing else in milestones.md. The orchestrator has already edited the M63zzg section further down (Status and Baseline lines); leave those edits as they are.

Relevant Requirements:
Harness state hygiene (milestones.md is about 3580 lines, over the 400-line archiving threshold).

Acceptance Criteria:
- For each id with its HEAD range, `git show HEAD:.harness/milestones.md | sed -n '<start>,<end>p' | cmp - .harness/archive/<id>.md` reports no difference.
- `git diff -- .harness/milestones.md` shows only removal of those four milestones' detail lines plus the four `Detail:` pointer lines, besides the orchestrator's pre-existing M63zzg Status/Baseline edits.

Relevant Files:
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/archive/M63zza.md (example of an archive file)

Files Allowed To Change:
- .harness/milestones.md (M63zzb, M63zzc, M63zzd, M63zze sections only)
- .harness/archive/M63zzb.md, .harness/archive/M63zzc.md, .harness/archive/M63zzd.md, .harness/archive/M63zze.md (new)

Constraints:
- Content moved unchanged, never summarised.
- Another worker edits server/scripts concurrently; do not touch anything else.
- Do not commit. Never git stash, git reset --hard, git checkout -- <path>, git restore, git clean. Do not touch any other .harness file, including .harness/evidence/e2e/ (others' uncommitted files).
- Never push; never touch the server at 127.0.0.1:7789 or launchctl.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && git show HEAD:.harness/milestones.md | sed -n '2832,2885p' | cmp - .harness/archive/M63zzb.md && git show HEAD:.harness/milestones.md | sed -n '2886,2944p' | cmp - .harness/archive/M63zzc.md && git show HEAD:.harness/milestones.md | sed -n '2945,3002p' | cmp - .harness/archive/M63zzd.md && git show HEAD:.harness/milestones.md | sed -n '3003,3064p' | cmp - .harness/archive/M63zze.md && git diff --stat -- .harness/milestones.md

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
