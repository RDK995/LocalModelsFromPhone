TASK

Goal:
Archive settled milestones out of /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md (currently 1842 lines) so the file is short, moving content unchanged into .harness/archive/M<n>.md files.

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "mechanical move of settled milestone text; verified by line reconciliation and check-state.py".

Relevant Requirements:
Archiving rule in /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md, section "Archiving settled milestones" (read it in full).

Acceptance Criteria:
- Every milestone section (a "## M..." heading up to the next "## " heading) whose own line "Status: DONE" (status line begins with "Status: DONE") is archived, EXCEPT the last such DONE milestone by position in the file (the most recently settled one) — leave that one whole.
- Never touch milestones whose Status is anything else (TODO, IN_PROGRESS, REVIEW, BLOCKED, DEFERRED, WITHDRAWN, etc.). Leave them whole. In particular M51zz, M51zza, M51zzb, M51zzc, M52 and M51zy stay whole.
- For each archived milestone: write its complete section text, byte-for-byte unchanged, to .harness/archive/<id>.md (e.g. .harness/archive/M12.md). If that file already exists, STOP and report it instead of overwriting (unless its content already equals the section exactly).
- In milestones.md, replace the archived section with exactly: its heading line, blank, its Status line, blank, "### Outcome", blank, the outcome text unchanged, blank, "Detail: `.harness/archive/<id>.md`", blank.
- Already-archived stubs (sections that already contain a "Detail:" pointer and no other subsections) are left as they are.
- Reconciliation: report wc -l of milestones.md before and after, and the sum of archive lines written; show the arithmetic accounting for stub lines kept.
- Do it with a script (python3), not by hand; keep the script in /private/tmp/claude-501/-Users-ryankenny-Projects-CodingHarnessv2/83066e91-0e52-4518-8c44-e5442445fa31/scratchpad, not in the repo.

Relevant Files:
- .harness/milestones.md
- .harness/archive/

Files Allowed To Change:
- .harness/milestones.md
- .harness/archive/*.md (new files only)

Constraints:
- Do not edit .harness/state.json, requirements.md, architecture.md, or any source code.
- Do not summarise or drop any text. Do not run git commit, git stash, or git add.

Tests:
python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py /Users/ryankenny/Projects/CodingHarnessv2/.harness/state.json --milestones /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md --requirements /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md   (must exit 0, as it does before your change — run it first to confirm the baseline)

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
