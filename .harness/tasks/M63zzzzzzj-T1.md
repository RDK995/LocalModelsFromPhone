TASK (M63zzzzzzj T1, Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION: new pure source rewrite beside dropMatcherMessages plus its red-check wiring)

Goal:
When a task's red test is checked and locked, an exact whole-text check on a container element is widened to "contains": `expect(<x>.textContent).toBe("<literal>")` / `.toEqual("<literal>")` becomes `.toContain("<same literal>")` when `<x>` comes from querySelector / querySelectorAll with a container tag selector. The change is recorded exactly the way matcher-message-dropped is recorded today.

Relevant Requirements:
.harness/requirements.md FR247 parts (1) and (4) (lines 5225-5269), AC246 (lines 7210-7216). Milestone: .harness/milestones.md section "## M63zzzzzzj" (### Outcome, "Fix (FR247 (1))"). Diagnosis: .harness/evidence/e2e/2026-11-17T02-51-15-527Z-b7jxqq/diagnosis.md. Job 2's real locked test: server/fixtures/red-tests/tests/2026-11-17T02-51-15-527Z-b7jxqq__bdd8d3df__t0-a1.json (lines 26 and 41 of src/ListScreen.test.tsx).

Design (agreed at planning):
- New pure exported function in server/src/jobs/redRules.ts, next to dropMatcherMessages (line ~1297) and following its shape: widenContainerText(source: string): { source: string; changes: <same change type or a parallel one with line numbers and before/after text> }.
  - Matches `expect(<x>.textContent).toBe(<string literal>)` and `.toEqual(<string literal>)`, where the expect target may be written `<x>.textContent`, `<x>?.textContent`, `<x>!.textContent`, `<x>[n].textContent`, `<x>?.[n].textContent`, `<x>?.[n]?.textContent`, `<x>[n]!.textContent` and similar.
  - `<x>` must be a name bound in the same test (the same `it(`/`test(` body; a simple text scan for `const|let <x> = ... .querySelector(All)?("<selector>")` before the expect inside that block is enough), directly or by indexing (`const first = items[0]` where items is such a name counts too).
  - The selector's tag (the leading tag name of the selector string, e.g. "li", "ul li" -> last compound's tag "li", "li.item" -> "li") must be one of: li, ul, ol, div, tr, section, form, main, article.
  - The expected value must be a string literal ('...', "..." or a template literal without ${}). Non-literal expected values are left alone.
  - Rewrite only the matcher name to toContain, keeping the literal and everything else on the line byte for byte.
  - Left alone: any other tag (button, h1-h6, header, label, span, p, ...), getByText / getByRole / screen.* lookups, toHaveTextContent, non-textContent properties.
- RedContentResult (line ~1216) gains an optional field, e.g. textWidened?: <change[]>, set the same way messagesDropped is (redContentCheck, line ~1435-1439: apply after dropMatcherMessages on its output, and map lines back to as-written lines the way asWrittenMessageLines does).
- server/src/jobs/jobs.ts: wherever messagesDropped is turned into worker feedback (~4424, ruleFeedback("matcher-message-dropped", ...)) and into a red_test_paths_corrected event (~5612, ruleReason("matcher-message-dropped", ...)), add the same for textWidened with rule reason "container-text-widened". Check ruleFeedback / ruleReason accept the new reason name (add a wording entry next to matcher-message-dropped's if they use a lookup table; the wording names each line, like matcher-message-dropped's). grep for every other messagesDropped use in jobs.ts and mirror it if it is the same kind of recording.
- The rewritten source is what gets locked (the same way the message-dropped source is).

Acceptance Criteria (M63zzzzzzj-AC1):
- New unit test file server/src/jobs/redContainerText.test.ts:
  (a) `const items = container.querySelectorAll("li"); expect(items?.[0].textContent).toBe("Buy milk");` -> the expect becomes `expect(items?.[0].textContent).toContain("Buy milk");`, one change recorded naming that line. Also use job 2's real locked test content from the fixture above: both lines 26 and 41 widened, nothing else in the file changed.
  (b) `const button = container.querySelector("button"); expect(button?.textContent).toBe("Delete");` unchanged, no change recorded.
  (c) `expect(container.querySelector("header")?.textContent).toBe("Hello");` and a header bound by name -> unchanged.
  (d) `expect(screen.getByText("Buy milk").textContent).toBe("Buy milk")` -> unchanged.
  (e) a non-literal expected value (`toBe(name)`) on an li -> unchanged.
  (f) redContentCheck on a red test containing (a) returns textWidened naming the line and returns the widened source.
- A route-level check that the red_test_paths_corrected event with "container-text-widened" is recorded and the worker feedback names the line: add a case in a NEW file server/src/http/jobsRedContainerText.test.ts, modelled on server/src/http/jobsRedMatcherMessage.test.ts (copy its helpers; do not edit that file).
- Red first: show the new tests failing before the implementation (save the failing output to .harness/evidence/M63zzzzzzj-T1-red.log).
- Every existing test in the Tests line passes with no expect line changed.

Relevant Files:
- server/src/jobs/redRules.ts (dropMatcherMessages ~1297, RedContentResult ~1216, redContentCheck ~1381, asWrittenMessageLines)
- server/src/jobs/jobs.ts (~4424, ~5612, ruleFeedback, ruleReason)
- server/src/jobs/redMatcherMessage.test.ts, server/src/http/jobsRedMatcherMessage.test.ts (patterns; must keep passing unchanged)

Files Allowed To Change:
- server/src/jobs/redRules.ts
- server/src/jobs/jobs.ts
- server/src/jobs/taskRedGreen.ts (added after attempt 3 by the orchestrator: checkRedStage passes red-content fields through and writes the corrected source that is locked; the design's 'rewritten source is what gets locked' requires it; mirror of messagesDropped only)
- server/src/jobs/redContainerText.test.ts (new)
- server/src/http/jobsRedContainerText.test.ts (new)
- .harness/evidence/M63zzzzzzj-T1-red.log (new)

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzj-rules.txt and follow every line.
- Do not touch any prompt, reply schema, server/check-menu/ phrase, known-good reply, fixture, or gateCorpus.test.ts.

Tests:
cd server && bun test src/jobs/redContainerText.test.ts src/http/jobsRedContainerText.test.ts src/jobs/redRules.test.ts src/jobs/redMatcherMessage.test.ts src/jobs/redContent.test.ts src/http/jobsRedMatcherMessage.test.ts src/jobs/gateCorpus.test.ts && bun run typecheck

Return:
- Result (PASS/FAIL/BLOCKED), Summary, Files changed, Tests run, Test result (pass/fail counts), Red evidence, Unresolved issues
