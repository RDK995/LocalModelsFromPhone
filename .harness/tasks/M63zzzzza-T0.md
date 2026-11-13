TASK M63zzzzza-T0 (tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK: run fixed commands and record their output; no code change)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzza-rules.txt first and follow it exactly.

Goal:
Record the BEFORE results of every test group, on the unchanged baseline tree, into one evidence file.

Relevant Requirements:
- FR222 / AC221 (.harness/requirements.md lines 4550-4554, 6394-6395); milestone M63zzzzza criteria AC2, AC3.

Acceptance Criteria:
- `git diff --stat c920baa6 -- server` prints nothing before you start (if it prints anything, stop and report BLOCKED).
- Run G1, G2, G3, G4, G5, G6, G7, G8 and TC (not G9) exactly as written, each as its own foreground call.
- Write /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M63zzzzza-baseline.log: for each group, a header line "== G<n> exit=<code>" followed by the verbatim lines the rules file says to record. Then a final "TOTAL pass=<sum> fail=<sum> expect=<sum>" line over G1-G8.

Relevant Files:
- .harness/tasks/_M63zzzzza-rules.txt

Files Allowed To Change:
- .harness/evidence/M63zzzzza-baseline.log (new)

Constraints:
- No source or test change. Do not weaken tests. Do not fix failures; record them.

Tests:
The groups G1-G8 and TC in the rules file.

Return:
- Summary
- Files changed
- Tests run (per group exit code and pass/fail/expect counts)
- Test result
- Unresolved issues
