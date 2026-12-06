TASK M63zzzzz-T5 (tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK: evidence-only demonstration; alter one case, run one test, restore exactly; no committed change)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzz-rules.txt first and follow it exactly. Working directory: /Users/ryankenny/Projects/CodingHarnessv2 (branch m63zzzzz-gate-corpus-all-gates is checked out).

Goal:
Produce the M63zzzzz-AC3 evidence that the gate corpus test fails naming the case when any one case is altered to the wrong answer, for EACH of the eight gates: feature-plan, checks, checks-fixup, scenario-proposal, review-verdict, red, plan-accept (plan and split acceptance), already-done. Write the evidence to .harness/evidence/M63zzzzz-T5-fail-demo.log. Leave every corpus file byte-identical to how you found it.

Relevant Requirements:
- .harness/requirements.md lines 6391-6393 (AC220).
- Milestone `## M63zzzzz` in .harness/milestones.md: criterion M63zzzzz-AC3 ("fails naming the case when any one case is altered to the wrong answer (one altered case per gate shown in Evidence, not committed)").

Acceptance Criteria:
- Before starting, record `git status --porcelain server/fixtures/gate-corpus server/src/jobs/gateCorpus.test.ts` and `shasum` of every file you will alter.
- For each of the eight gates, in turn: pick one case file under server/fixtures/gate-corpus/cases/ for that gate that is NOT on known-wrong.json; change only its labelled right answer to the opposite/wrong value (read gateCorpus.test.ts and README.md to see which field holds the label); run the test once; record in the log the gate, the case file, the field changed (old -> new), the exact command, the exit status, and the failing output line(s) that name the case; then restore the file exactly (copy a backup made before the edit back over it) and confirm its shasum matches the original.
- Also, once: remove the `slip` field from one slip case (e.g. cases/red-slip-r61via-matcher-preload.json), run the test, record the failing line naming that slip, restore exactly (shasum match).
- After all eight, run the test once more unaltered and record its pass/fail count line and exit status 0.
- Final `git status --porcelain` on the same paths matches the one recorded at the start; shasums all match.

Relevant Files:
- server/src/jobs/gateCorpus.test.ts, server/fixtures/gate-corpus/README.md, server/fixtures/gate-corpus/cases/, server/fixtures/gate-corpus/known-wrong.json

Files Allowed To Change:
- .harness/evidence/M63zzzzz-T5-fail-demo.log (new)
- Corpus case files only temporarily, each restored byte-identical before you return.

Constraints:
- No source change. Do not commit. Backups go under /tmp, not in the repository.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/gateCorpus.test.ts

Return:
- Summary
- Files changed (should be only the log)
- Tests run, with the final unaltered count line
- Test result
- Table: gate | case file | field old -> new | exit status | failing line naming the case
- shasum restore confirmation
- Unresolved issues
