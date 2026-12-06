TASK M63zzzj-T0 — archive settled milestone M63zzzh

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "mechanical move of one milestone's detail to its archive file".

Goal:
Apply "Archiving settled milestones" from /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md (read that section first, and copy the exact stub format used by an already-archived milestone, e.g. the "## M63zzzg" section of .harness/milestones.md and .harness/archive/M63zzzg.md) to milestone M63zzzh only: its section is /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md lines 3214-3268 (heading "## M63zzzh"). Move its detail, unchanged and unsummarised, into the new file .harness/archive/M63zzzh.md; leave in milestones.md its heading, Status, ### Outcome and a Detail: pointer exactly as the M63zzzg stub does.

Acceptance Criteria:
- .harness/archive/M63zzzh.md exists with the moved text verbatim.
- wc -l reconciles: lines removed from milestones.md == lines in the archive file minus whatever the stub format duplicates (state the arithmetic).
- No other milestone section changes (M63zzzi, M63zzzj, M64 untouched).
- python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json --milestones .harness/milestones.md --requirements .harness/requirements.md exits 0 (run from /Users/ryankenny/Projects/CodingHarnessv2).

Files Allowed To Change:
- .harness/milestones.md (M63zzzh section only)
- .harness/archive/M63zzzh.md (new)
- .harness/state.json only if the template says archived milestones need a field there (mirror M63zzzg's entry)

Constraints:
- Do not commit. Never push, never git stash/reset/restore/clean/checkout -- . Leave all other uncommitted files alone. No polling loops. Never copy tokens anywhere. Do not touch server code.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json --milestones .harness/milestones.md --requirements .harness/requirements.md

Return:
- Summary (with the wc -l before/after arithmetic)
- Files changed
- Tests run
- Test result
- Unresolved issues
