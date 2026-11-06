TASK M63zm-T0 — archive M63zk's detail out of .harness/milestones.md

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "mechanical move of one settled milestone's detail, verified by line arithmetic and diff".

Goal:
.harness/milestones.md is 3214 lines (rule: archive settled milestones past ~400). Move the settled milestone M63zk's detail, unchanged, into a new file .harness/archive/M63zk.md, leaving its stub in place exactly in the shape the earlier archived stubs use (look at the M63zj stub, which sits immediately before M63zk in milestones.md: heading, blank, Status line, blank, ### Outcome + its text, the Owns/Traces line if the M63zj stub keeps one, and a `Detail: \`.harness/archive/M63zk.md\`` line).

Relevant Requirements:
- Archiving rule: /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/milestones-template.md, section "Archiving settled milestones". Read it.

Acceptance Criteria:
- .harness/archive/M63zk.md holds the M63zk section exactly as it is in HEAD's .harness/milestones.md (from its "## M63zk" heading up to, not including, the "## M63zl" heading), byte for byte; follow the shape of .harness/archive/M63zj.md for any header it has.
- In milestones.md the M63zk section is replaced by a stub matching the M63zj stub's shape; nothing else in milestones.md changes.
- Line arithmetic reconciles: (old wc -l) - (new wc -l) = (lines of the removed section) - (lines of the stub). Report the three numbers.

Relevant Files:
- .harness/milestones.md (M63zj stub starts at line 2620; M63zk at 2632; M63zl at 2692)
- .harness/archive/M63zj.md (shape reference)

Files Allowed To Change:
- .harness/milestones.md (M63zk section only)
- .harness/archive/M63zk.md (new)

Constraints:
- Do not summarise or reword anything; move bytes. Do not touch .harness/state.json, any other milestone, or anything outside the two files. Other agents may write files under .harness/evidence/ at the same time; ignore them.
- Do not run git commit, git stash or git add.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && git show HEAD:.harness/milestones.md | awk '/^## M63zk /{f=1} /^## M63zl /{f=0} f' > /private/tmp/claude-501/m63zk-orig.md; diff <(sed -n '/^## M63zk /,$p' .harness/archive/M63zk.md) /private/tmp/claude-501/m63zk-orig.md && wc -l .harness/milestones.md && git diff --stat -- .harness/milestones.md
(If the archive file has a header line before the heading, the sed above skips it; the diff must be empty.)

Return:
- Summary, Files changed, Tests run, Test result, the three line numbers, Unresolved issues
