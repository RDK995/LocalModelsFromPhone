TASK M63zzzg-T0 — archive the settled milestones M63zzzc, M63zzzd, M63zzze out of .harness/milestones.md

Tier: Cheap (haiku). Routing: tier cheap, model haiku, reason_code BOUNDED_LOW_RISK — mechanical move of text, no wording change, checked by line counts and the state checker.

Goal:
.harness/milestones.md is far past 400 lines. Apply "Archiving settled milestones" in /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md (read that section first) to exactly three milestones: M63zzzc, M63zzzd, M63zzze (all Status: DONE). Do NOT touch M63zzzf, M63zzzg, M64 or any other section.

For each of the three:
1. Write `.harness/archive/<id>.md` containing that milestone's full section, byte-for-byte unchanged (from its "## <id> — ..." heading up to the line before the next "## " heading). Follow the shape of an existing archive file, e.g. `.harness/archive/M63zzzb.md` (look at it first).
2. Replace the section in milestones.md with the same stub shape the already-archived milestones use (see the M63zzzb section in milestones.md, around line 3142: heading, blank, Status line, blank, `### Outcome` + its text, then a `Detail: \`.harness/archive/<id>.md\`` line — copy that exact pattern, including blank lines).

Acceptance Criteria:
- The three archive files exist and each contains its milestone section unchanged.
- In milestones.md, each of the three sections is a stub in the existing stub pattern; nothing else in milestones.md changed (git diff shows only those three regions).
- Line reconciliation: (lines before) − (lines after) = (sum of archived-section lines) − (sum of stub lines). Report all four numbers.
- `python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json --milestones .harness/milestones.md --requirements .harness/requirements.md` exits 0 (run from the repo root).

Files Allowed To Change:
- .harness/milestones.md
- .harness/archive/M63zzzc.md (new)
- .harness/archive/M63zzzd.md (new)
- .harness/archive/M63zzze.md (new)

Constraints:
- Do not summarise or reword anything. Do not edit .harness/state.json.
- Never git stash/reset --hard/checkout -- <path>/restore/clean. Do not commit. Never push. Never contact 127.0.0.1:7789; never use launchctl. Never copy tokens anywhere. Foreground commands only; no polling loops.

Tests (run from repo root /Users/ryankenny/Projects/CodingHarnessv2, foreground):
python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json --milestones .harness/milestones.md --requirements .harness/requirements.md

Return:
- Summary
- Files changed
- Line counts (before, after, archived lines, stub lines)
- Tests run and result
- Unresolved issues
