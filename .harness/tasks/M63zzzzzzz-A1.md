TASK  M63zzzzzzz-A1  (tier: Cheap / haiku, reason_code BOUNDED_LOW_RISK — mechanical move of one settled milestone's detail to its archive file)

Goal:
.harness/milestones.md is 5000+ lines. Archive the settled milestone M63zzzzzzx exactly per "Archiving settled milestones" in /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md (read lines 55 onward to the next `## ` heading).

Acceptance Criteria:
- Confirm `## M63zzzzzzx —` in .harness/milestones.md has `Status: DONE` and still holds full detail (not already a stub). If not DONE or already archived, change nothing and return FAIL with what you saw.
- Write .harness/archive/M63zzzzzzx.md holding the moved detail unchanged (byte-for-byte, no summarising), following the format of an existing archive file such as .harness/archive/M63zzzzzzw.md (read it first).
- In .harness/milestones.md leave the heading, `Status:` line, `### Outcome` section and a `Detail:` pointer exactly as the template and the M63zzzzzzw stub in milestones.md show (grep -n '^## M63zzzzzzw' and copy its stub shape).
- Reconcile: `wc -l` of milestones.md before and after, and of the archive file; report the arithmetic showing no line was lost.
- Do not touch any other milestone, .harness/state.json, or any file other than those two.

Files Allowed To Change:
- .harness/milestones.md (M63zzzzzzx section only)
- .harness/archive/M63zzzzzzx.md (new)

Constraints:
- Do not commit; do not switch branches. Never git stash/reset/checkout --/restore/clean. Use a short python3 script or careful edits; no shell polling loops.

Tests:
python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json --milestones .harness/milestones.md --requirements .harness/requirements.md   (run from /Users/ryankenny/Projects/CodingHarnessv2; report exit status — note M63zzzzzzz is mid-phase, so report any errors verbatim)

Return:
- Summary
- Files changed
- Tests run (command, exit status, output)
- Line reconciliation
- Unresolved issues
