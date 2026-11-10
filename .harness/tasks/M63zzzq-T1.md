TASK M63zzzq-T1 — the TypeScript check-menu attribute step understands HTML boolean attributes

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "one step body in one file with a stated input/output rule; settled by new cucumber tests".

Goal:
In server/check-menu/typescript/ken-menu.steps.ts, the step `the page has an element {string} with the attribute {string} set to {string}` (~line 294-301) compares the attribute value exactly. React renders disabled={true} as disabled="", so "disabled" set to "true" can never pass. Make the step understand HTML boolean attributes.

Relevant Requirements:
.harness/requirements.md FR187 (1) and (3) (lines ~3178-3210), AC186 (a) (~line 4731); milestone criterion M63zzzq-AC1 in .harness/milestones.md (M63zzzq section).

Acceptance Criteria:
- Add, near the step, exactly one top-level declaration on ONE line, in this exact form (a later task's test parses it with a regex, so keep the name, the single line and the double-quoted lowercase strings in this order):
  const BOOLEAN_ATTRIBUTES: readonly string[] = ["allowfullscreen", "async", "autofocus", "autoplay", "checked", "controls", "default", "defer", "disabled", "formnovalidate", "hidden", "inert", "ismap", "itemscope", "loop", "multiple", "muted", "nomodule", "novalidate", "open", "playsinline", "readonly", "required", "reversed", "selected"];
  with a one-line comment above it saying it must stay identical to the list in server/src/jobs/checkMenu.ts (FR187).
- When the attribute (lowercased) is in that list: the value "true", "" or the attribute's own name (all compared case-insensitively) passes when some element with the tag has the attribute at all (any value, including "" or "false"); the value "false" (case-insensitive) passes when no element with the tag has the attribute. Any other value for a boolean attribute keeps today's exact-match behaviour.
- Every other attribute keeps the exact match exactly as today.
- Unchanged for every case: the existing "the page has no \"<tag>\" element" failure when there is no element with the tag. Failure messages keep today's form: the step text (which carries tag, attribute and value) followed by ": no \"<tag>\" element has it (found: <JSON of found values>)" for the present/exact cases; for the "false" case use ": a \"<tag>\" element has it (found: <JSON of found values>)".
- New test file server/src/jobs/checkMenuBooleanAttr.test.ts, built like server/src/jobs/checkMenuPage.test.ts (same fixture project setup through createProject and menuStepFileContent("typescript"), running real cucumber on a feature file). Cases: an App rendering <button type="submit" disabled>Go</button> (so the page has disabled="") passes "button"/"disabled" set to "true", to "disabled", to "" and to "TRUE"/"Disabled" style case variants (at least one), and fails set to "false"; an App whose button has no disabled attribute passes "false" and fails "true", "disabled" and ""; "button"/"type" set to "submit" passes and set to "true" fails (exact match). Each failing case asserts the failure output contains the step text and "found:". Keep the number of cucumber runs modest (group scenarios per run where checkMenuPage.test.ts does so).

Relevant Files:
- server/check-menu/typescript/ken-menu.steps.ts (step at ~294-301; helpers elementsOf ~244, attributesOf ~257)
- server/src/jobs/checkMenuPage.test.ts (pattern for a cucumber fixture test)
- server/src/jobs/checkMenu.ts (menuStepFileContent, MENU_STEP_FILE; read only)

Files Allowed To Change:
- server/check-menu/typescript/ken-menu.steps.ts
- server/src/jobs/checkMenuBooleanAttr.test.ts (new)

Constraints:
- Hard rules (unattended run): never push; never commit, never switch branches (the orchestrator commits on m63zzzq-boolean-attribute-check); never touch main/master; never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (none expected); do not start the fix-loop driver; never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, fixtures, reports/) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message.
- Tests: only the focused tests named under Tests, each bun test command in the foreground (about 8 files at most per command). Never run the whole server suite.
- Existing tests' assertions must stay unchanged (no expect line changed or removed in an existing test file). Adding new tests (new files or new test blocks) is fine. If the fix seems to need an existing assertion changed, stop and return BLOCKED with the reason.
- Build Red -> Green -> Refactor: write the new tests first and see them fail, then implement.
- Do not change server/src/jobs/checkMenu.ts (another task does) or any other step.
- The step file must still pass its own typecheck (it is part of bun run typecheck or its own check; run the Tests line).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/checkMenuBooleanAttr.test.ts src/jobs/checkMenuPage.test.ts src/jobs/checkMenuPlainPage.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts, typecheck exit)
- Unresolved issues

Previous Attempt(s):
- Attempt 1 (Cheap, haiku): implemented the step change in server/check-menu/typescript/ken-menu.steps.ts (BOOLEAN_ATTRIBUTES one-line list and the boolean branch) and added server/src/jobs/checkMenuBooleanAttr.test.ts (two cucumber runs). That work is STILL IN THE WORKING TREE (uncommitted) and the orchestrator judged the step-file code correct: keep it as is. The verifier re-ran the Tests line: exit 0, 16 pass. It failed the attempt on coverage only: four packet sub-clauses had no test. This attempt must ONLY add test scenarios to server/src/jobs/checkMenuBooleanAttr.test.ts (do not change the step file unless a new test exposes a real bug, and then say so) covering:
  (a) a boolean attribute present with the value "false" (e.g. raw markup <button disabled="false">, or a plain HTML/static page if a React fixture cannot produce it; if neither fixture style can render a literal disabled="false", use another boolean attribute the fixture can render with a literal "false" value, e.g. a data-free <details open="false"> in JSX via spread {...{open: "false"}} only if it typechecks; otherwise state why in Unresolved) counts as present: "set to \"false\"" fails and "set to \"true\"" passes;
  (b) "FALSE" (upper case) behaves like "false" (passes on the enabled button, fails on the disabled one);
  (c) a boolean attribute with any other value, e.g. "disabled" set to "yes", keeps the exact match (fails on <button disabled> since the found value is "");
  (d) a page with no element of the tag (e.g. "select" with the attribute "disabled" set to "true" / "false") fails with the unchanged message containing: the page has no "select" element.
  Fold these into the existing two cucumber runs (more scenarios per run), not new runs, where possible.
