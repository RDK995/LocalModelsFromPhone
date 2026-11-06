TASK M63zo-T0 — archive M63zm's detail out of .harness/milestones.md

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "mechanical move of one settled milestone's detail, verified by line arithmetic and diff".

Goal:
.harness/milestones.md is 3248 lines (rule: archive settled milestones past ~400). Move the settled milestone M63zm's detail, unchanged, into a new file .harness/archive/M63zm.md, leaving its stub in place exactly in the shape the earlier archived stubs use (look at the M63zl stub, which sits immediately before M63zm in milestones.md: heading, blank, Status line, blank, ### Outcome + its text, the Owns/Traces line if the M63zl stub keeps one, and a `Detail: \`.harness/archive/M63zm.md\`` line).

Relevant Requirements:
- Archiving rule: /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md, section "Archiving settled milestones". Read it.

Acceptance Criteria:
- .harness/archive/M63zm.md holds the M63zm section exactly as it is in HEAD's .harness/milestones.md (from its "## M63zm" heading up to, not including, the "## M63zn" heading), byte for byte; follow the shape of .harness/archive/M63zl.md for any header it has.
- In milestones.md the M63zm section is replaced by a stub matching the M63zl stub's shape; nothing else in milestones.md changes.
- Line arithmetic reconciles: (old wc -l) - (new wc -l) = (lines of the removed section) - (lines of the stub). Report the three numbers.

Relevant Files:
- .harness/milestones.md (M63zl stub starts at line 2644; M63zm at 2656; M63zn at 2724)
- .harness/archive/M63zl.md (shape reference)

Files Allowed To Change:
- .harness/milestones.md (M63zm section only)
- .harness/archive/M63zm.md (new)

Constraints:
- Do not summarise or reword anything; move bytes. Do not touch .harness/state.json, any other milestone, or anything outside the two files. Other agents may write files under .harness/evidence/ at the same time; ignore them. Do not edit the M63zo section.
- Do not run git commit, git stash or git add.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && git show HEAD:.harness/milestones.md | awk '/^## M63zm /{f=1} /^## M63zn /{f=0} f' > /private/tmp/claude-501/m63zo-t0-orig.md; diff <(sed -n '/^## M63zm /,$p' .harness/archive/M63zm.md) /private/tmp/claude-501/m63zo-t0-orig.md && wc -l .harness/milestones.md && git diff --stat -- .harness/milestones.md
(If the archive file has a header line before the heading, the sed above skips it; the diff must be empty.)

Return:
- Summary, Files changed, Tests run, Test result, the three line numbers, Unresolved issues
