TASK  M63zzzzzzza-ARCH  (tier: Cheap / haiku, reason_code BOUNDED_LOW_RISK — mechanical move of settled milestone detail into archive files; line-count reconciliation is the oracle)

Goal:
Archive the detail of settled milestones in /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md (about 5092 lines) into /Users/ryankenny/Projects/CodingHarnessv2/.harness/archive/<id>.md, moving content unchanged, per the rule in /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md lines 55-115 (read it).

Acceptance Criteria:
- A section is a `## M...` heading line through the line before the next `## M` heading (or end of file). Its id is the token after `## ` up to the space before the dash.
- Archive exactly the sections whose `Status:` line is `Status: DONE` AND that contain no line starting with "Detail: `.harness/archive/" (already archived) AND whose id is not `M63zzzzzzz` (the most recently settled milestone, protected). Never touch sections with any other status (TODO, IN_PROGRESS, REVIEW, BLOCKED, DEFERRED). Expect roughly 330 sections.
- For each: write the section text byte-for-byte to .harness/archive/<id>.md. If that file already exists, do NOT overwrite it: stop and report the id (do not archive that section).
- Replace the section in milestones.md with a stub in exactly the format of the existing archived stubs already in the file (find one with `grep -n 'Detail: `.harness/archive/' .harness/milestones.md | head -3` and copy its shape): heading line unchanged, `Status: DONE`, `### Outcome`, the outcome text unchanged (the lines under `### Outcome` up to the next `###` heading), and `Detail: \`.harness/archive/<id>.md\``.
- Do it with one Python script you write in /tmp (run with `python3 -I`), not by hand. Before running, save `wc -l` of milestones.md. After: reconcile — (lines before) - (lines after) must equal (sum of lines in archive files written) - (sum of stub lines written); print all four numbers. Also confirm each archive file's content equals the original section text (the script can assert this before writing milestones.md).
- Afterwards run: `python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py /Users/ryankenny/Projects/CodingHarnessv2/.harness/state.json --milestones /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md --requirements /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md` and report its exit status and output (last 20 lines).

Files Allowed To Change:
- .harness/milestones.md
- .harness/archive/<id>.md (new files only)

Constraints:
- Do not change state.json. Do not commit, stash, reset or switch branch. Never summarise or drop content. Do not edit any section other than the archived ones.
- If any reconciliation check fails, restore milestones.md from your saved copy (make one in /tmp before writing), delete the archive files you wrote in this run, and return FAIL with the numbers.

Tests:
the reconciliation printout and check-state.py above

Return:
- Summary (count archived, ids of first and last, any skipped and why)
- Files changed
- Tests run (wc -l before/after, archive line total, stub line total, check-state exit status)
- Test result
- Unresolved issues
