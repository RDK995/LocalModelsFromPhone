TASK M63zzzq-T2 — checkMenuProposal writes a yes-or-no attribute's value in one standard form

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "rewrite inside the long pure menu-proposal validator, which must return rewritten args without mutating its input and before the text-blank rule rejects an empty value".

Goal:
In server/src/jobs/checkMenu.ts, for the menu step `the page has an element {string} with the attribute {string} set to {string}` (menu entry ~line 162-168), when the attribute blank (args[1]) is an HTML boolean attribute, checkMenuProposal returns the proposal with the value (args[2]) in a standard form: "true", "" or the attribute's own name (case-insensitive) becomes "true"; "false" (case-insensitive) becomes "false"; any other value is turned down. Update the entry's meaning text. Pin the list equal to the step file's list.

Relevant Requirements:
.harness/requirements.md FR187 (2), (3), (5) (~lines 3196-3212), AC186 (b) (~line 4731); milestone criterion M63zzzq-AC2 in .harness/milestones.md.

Acceptance Criteria:
- Export from checkMenu.ts `export const BOOLEAN_ATTRIBUTES: readonly string[]` with exactly these entries in this order: ["allowfullscreen", "async", "autofocus", "autoplay", "checked", "controls", "default", "defer", "disabled", "formnovalidate", "hidden", "inert", "ismap", "itemscope", "loop", "multiple", "muted", "nomodule", "novalidate", "open", "playsinline", "readonly", "required", "reversed", "selected"] and a comment that it must stay identical to the list in server/check-menu/typescript/ken-menu.steps.ts (FR187).
- In checkMenuProposal, for that step when args[1].toLowerCase() is in the list: "true"/""/own name (any case) -> "true"; "false" (any case) -> "false", in the RETURNED proposal (value.ok true, value.value's step args). The normalisation must happen before the blank rules run (today the "text" blank rule rejects "" with "is not usable text"), so a "" value is accepted and comes back as "true". Any other value (e.g. "yes") returns { ok: false } with a reason of the same shape as the other step reasons, starting with `Scenario "<name>", step "Then <phrase>"` (the existing `where` form) and saying that the value is not allowed because "<attribute>" is a yes-or-no attribute that takes "true" (it is there) or "false" (it is not) — the reason must contain both "\"true\"" and "\"false\"".
- Non-boolean attributes (e.g. "type" set to "submit", or "Submit") come back unchanged; other steps unchanged. The caller's input object is not mutated (build new step objects/arrays).
- The entry's meaning text keeps its first sentence's sense and adds that for a yes-or-no (boolean) attribute such as "disabled" or "checked", "true" means some element with this tag has it and "false" means none has it. Its keyword, phrase, example and blanks are unchanged. No other menu entry changes. (Note the existing test checkMenu.test.ts only requires a non-empty meaning; checkMenuPlainPageMenu.test.ts checks a different entry.)
- New test file server/src/jobs/checkMenuBooleanAttrProposal.test.ts (follow server/src/jobs/checkMenuProposal.test.ts for how checkMenuProposal is called with the real menu): run 82swzo's real scenario (take it from .harness/evidence/e2e/2026-11-10T00-35-31-021Z-82swzo/ — the scenario "Submit button is disabled while input is empty", step `the page has an element "button" with the attribute "disabled" set to "true"`; read diagnosis.md / jobs/ there to copy its real step list; if you cannot find the full scenario, build one with that step and say so) comes back ok with "true"; "disabled", "DISABLED", "" and "True" come back "true"; "false" and "FALSE" come back "false"; "Disabled" attribute name (mixed case) with "" is also treated as boolean; "yes" is turned down with a reason containing the scenario name, the step phrase, "\"true\"" and "\"false\""; "type" set to "submit" is unchanged; the input is not mutated; the meaning mentions "true" and "false" and the phrase/blanks/example equal their old values (hard-code the old phrase, blanks ["tag","attribute","text"] and example 'the page has an element "input" with the attribute "type" set to "text"'); and a pin test reads the step file with menuStepFileContent("typescript"), extracts the line matching /^const BOOLEAN_ATTRIBUTES: readonly string\[\] = (\[.*\]);$/m, JSON.parses the bracket part, and expects it toEqual the exported BOOLEAN_ATTRIBUTES.

Relevant Files:
- server/src/jobs/checkMenu.ts (menu entry ~162-168; checkBlank ~500-560; checkMenuProposal ~666-790, note the final per-step loop with `where` and `checkBlank`)
- server/check-menu/typescript/ken-menu.steps.ts (read only; holds the step-side BOOLEAN_ATTRIBUTES one-line list, already committed-in-tree from task T1)
- server/src/jobs/checkMenuProposal.test.ts (pattern)

Files Allowed To Change:
- server/src/jobs/checkMenu.ts
- server/src/jobs/checkMenuBooleanAttrProposal.test.ts (new)

Constraints:
- Hard rules (unattended run): never push; never commit, never switch branches (the orchestrator commits on m63zzzq-boolean-attribute-check); never touch main/master; never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (none expected); do not start the fix-loop driver; never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, fixtures, reports/, server/check-menu/**, server/src/jobs/checkMenuBooleanAttr.test.ts) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message.
- Tests: only the focused tests named under Tests, each bun test command in the foreground (about 8 files at most per command). Never run the whole server suite.
- Existing tests' assertions must stay unchanged (no expect line changed or removed in an existing test file). Adding new tests is fine. Made-up model answers in existing tests may be edited only if an assertion is otherwise unchanged — list each such edit; prefer not to. If the fix seems to need an existing assertion changed, stop and return BLOCKED with the reason.
- Do not change prompts, other menu entries/phrases, the Python menu, or the red/green stages.
- Build Red -> Green -> Refactor: write the new tests first and see them fail, then implement.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/checkMenuBooleanAttrProposal.test.ts src/jobs/checkMenu.test.ts src/jobs/checkMenuBlanks.test.ts src/jobs/checkMenuProposal.test.ts src/jobs/checkMenuPage.test.ts src/jobs/planReplay.test.ts && bun test src/jobs/checkMenuPlainPage.test.ts src/jobs/checkMenuInteraction.test.ts src/jobs/checkMenuSelectorBlank.test.ts src/jobs/checkMenuPlainPageMenu.test.ts src/jobs/checkMenuBooleanAttr.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts per command, typecheck exit)
- Unresolved issues
