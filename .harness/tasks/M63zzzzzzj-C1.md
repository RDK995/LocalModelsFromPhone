TASK (M63zzzzzzj C1 — fix cycle 1, finding F1; Cheap / haiku, reason_code BOUNDED_LOW_RISK: one guard in a pure function plus two test cases whose assertions this packet states)

Goal:
widenContainerText must leave an exact container text check alone when its expected string literal is empty or only whitespace. Today `const list = container.querySelector("ul"); expect(list?.textContent).toBe("");` is rewritten to `toContain("")`, which always passes, so an "the list is empty" check silently becomes a no-op. The same path is reachable from the container-text-widened known repair (in fixableTextFailures, `"Delete".includes("")` is true, extra text "Delete").

Relevant Requirements:
- Review finding: .harness/reviews/M63zzzzzzj-cycle1.md, "## Findings" (the one IMPORTANT finding). Read it.
- .harness/requirements.md FR247 (1) and (2): extra text is allowed while the expected text is still required; an empty expected text requires nothing.

Design:
- server/src/jobs/redRules.ts, widenContainerText (~line 1429): for each TEXT_CHECK match, take the literal inside the matcher call (the part matched by LITERAL_SRC in m[3]: strip the surrounding `(`, `)`, whitespace and the quote characters '...', "..." or `...`). If what is between the quotes is empty or only whitespace (`/^\s*$/`), skip the match: no edit, no change recorded. Everything else in the function stays as it is.
- No change is needed in server/src/jobs/knownRepairs.ts: fixableTextFailures already returns null when no widenContainerText change covers a failure line, so the guard above makes the repair not apply. Do not edit knownRepairs.ts unless the new test proves otherwise (if so, say why in the return).

Acceptance Criteria:
1. New case in server/src/jobs/redContainerText.test.ts (this milestone's own file; add a case, do not change existing ones): source with `const list = container.querySelector("ul");` then `expect(list?.textContent).toBe("");` inside an `it(` block -> widenContainerText returns the source byte for byte unchanged and `changes` has length 0. Also cover a whitespace-only literal (`toBe(" ")`) the same way, and in the same source a non-empty check (`toBe("Buy milk")` on an li) is still widened (so the guard is per check, not per file).
2. New case in server/src/jobs/knownRepairsContainerText.test.ts (this milestone's own file; add a case modelled on its existing "applies"/"does not apply" cases): a protected test file whose failing line is `expect(list?.textContent).toBe("")` on querySelector("ul"), with a failure output whose expected is "" and received is "Delete", and a job whose scenario texts include "Delete" -> the container-text-widened repair does not apply (fixableTextFailures returns null / applies returns false, whichever the file's existing cases assert on), and the file is not changed.
3. Red first: run the two new cases before the redRules.ts change and save the failing output to .harness/evidence/M63zzzzzzj-C1-red.log.
4. All tests in the Tests line pass; no existing expect line in any file changes.

Relevant Files:
- server/src/jobs/redRules.ts (widenContainerText, TEXT_CHECK, LITERAL_SRC ~1405-1470)
- server/src/jobs/knownRepairs.ts (fixableTextFailures ~102; read only)
- server/src/jobs/redContainerText.test.ts, server/src/jobs/knownRepairsContainerText.test.ts (existing cases are the pattern)

Files Allowed To Change:
- server/src/jobs/redRules.ts
- server/src/jobs/redContainerText.test.ts (add cases only)
- server/src/jobs/knownRepairsContainerText.test.ts (add cases only)
- .harness/evidence/M63zzzzzzj-C1-red.log (new)

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzj-rules.txt and follow every line.
- Do not commit. Do not touch prompts, reply schemas, check-menu phrases, known-good replies, fixtures or gateCorpus.test.ts.

Tests:
cd server && bun test src/jobs/redContainerText.test.ts src/jobs/knownRepairsContainerText.test.ts src/jobs/redRules.test.ts src/jobs/knownRepairs.test.ts src/http/jobsRedContainerText.test.ts src/http/jobsOffLimitsContainerText.test.ts && bun run typecheck
then: cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts

Return:
- Result (PASS/FAIL/BLOCKED), Summary, Files changed, Tests run, Test result (pass/fail counts), Red evidence, Unresolved issues
