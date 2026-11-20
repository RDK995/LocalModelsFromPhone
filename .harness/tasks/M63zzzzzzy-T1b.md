TASK  M63zzzzzzy-T1b  (tier: Cheap / haiku, reason_code BOUNDED_LOW_RISK — a test written from a stated assertion)

Standing constraints: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzy-rules.txt first; every line applies.

Goal:
Cover AC1(c): add tests proving a value happy-dom's querySelector throws on is refused by nonCssSelectorReason and by checkBlank("selector", ...).

Relevant Requirements:
FR261 (1); M63zzzzzzy-AC1 (c): "refuses ... (c) a value happy-dom throws on as a selector; the refusal starts 'is not a CSS selector'".

Acceptance Criteria:
- A NEW test file server/src/jobs/checkMenuCssSelectorSyntax.test.ts (do not edit the existing checkMenuCssSelector.test.ts — it is committed; new files only) that:
  1. first confirms, for each chosen value, that `new Window().document.querySelector(value)` (happy-dom, `import { Window } from "happy-dom"`) throws — so the test really exercises the throw branch (pick values with NO ":" pseudo so the pseudo-list rule does not catch them first; try candidates like "div >", "a[", ">>", "div,", "#", "a((" and keep only ones that actually throw; keep at least two);
  2. asserts nonCssSelectorReason(value) (from server/src/jobs/cssSelector.ts) is a string starting "is not a CSS selector" and containing "I click the button with the text {string}";
  3. asserts checkBlank("selector", value, commands) (from server/src/jobs/checkMenu.ts; see the committed checkMenuCssSelector.test.ts for how commands is built) returns the same string.
- If NO candidate makes happy-dom throw, return BLOCKED with the candidates tried and what happened — do not change production code.

Relevant Files:
- server/src/jobs/cssSelector.ts (read only)
- server/src/jobs/checkMenuCssSelector.test.ts (read only; pattern)

Files Allowed To Change:
- server/src/jobs/checkMenuCssSelectorSyntax.test.ts (new)

Constraints:
- Follow existing patterns. Do not change production code. Do not weaken tests.

Tests:
cd server && bun test src/jobs/checkMenuCssSelectorSyntax.test.ts src/jobs/checkMenuCssSelector.test.ts
cd server && bun run typecheck
cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts

Return:
- Summary (which values throw)
- Files changed
- Tests run (each command, exit status, counts)
- Test result
- Unresolved issues
