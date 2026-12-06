TASK M63zzzzu-T3 (tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK: a schema pattern on one property and one refusal-message format change in one file, with stated inputs and outputs)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzu-rules.txt first and follow it exactly.

Goal:
FR217 (2) "one-line values" for menu jobs:
(a) In server/src/jobs/checkMenu.ts `menuProposalSchema` (lines ~624-653), each step's `args` items get `pattern: "^[^\\n\\r]*$"` (i.e. the JS string `^[^\n\r]*$` as a regex source — the JSON schema pattern must reject any string containing a newline or carriage return). Only the args items change; every other schema part stays byte-identical (`feature`, `name`, the `not_checked` items etc. keep the plain `str`). Introduce a separate const for the args item, do not mutate the shared `str`.
(b) In `checkMenuProposal`, at the blank refusal (line ~810: `if (rule !== undefined) return fail(\`${where}: "${st.args[i]}" ${rule}\`);`): when the value contains "\n" or "\r", the reason shows the value with JSON.stringify (so it is one line, escaped, e.g. `"line one\nline two"` with a literal backslash-n) and says it holds a line break; a value without a line break gives exactly today's text, character for character. Suggested wording for the line-break case: `${where}: ${JSON.stringify(value)} holds a line break; a step value must be on one line. It also ${rule}` — or similar, as long as: the whole reason contains no "\n" or "\r" character, contains JSON.stringify(value), and contains the words "line break". Keep `rule` in the message.
Do NOT touch jobs.ts (another worker, T2, is editing it now).

Requirements: FR217 in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 4396-4429 (part (2)); AC216 lines 6197-6204. Milestone section "## M63zzzzu" in .harness/milestones.md (its AC3 and AC4).

Acceptance Criteria:
- M63zzzzu-AC3: menuProposalSchema's step args items carry pattern ^[^\n\r]*$ (assert the schema object: scenarios.items.properties.given/when/then.items.properties.args.items.pattern equals "^[^\\n\\r]*$" as a JS string literal, and that `new RegExp(pattern)` rejects "a\nb" and "a\rb" and accepts "a b" and ""); checkMenuProposal refusing a text value "line one\nline two" (use a TypeScript menu entry whose blank is type "text" — find one in TYPESCRIPT_MENU; check checkBlank "text" around line 528 refuses a value with a line break) gives a reason that has no newline/CR character, contains `"line one\\nline two"` (JSON-escaped) and contains "line break"; a refused value with no line break (e.g. "bad name!" in a blank that refuses it — pick a blank type that refuses "bad name!", or another value that is refused with no line break) reads exactly as today: assert the full reason string equals the old format `${where}: "${value}" ${rule}` built in the test from checkBlank's return.
- Your share of AC4: no existing test file changed; no expect line changed; schema changed only by the args pattern; replays unchanged (report score lines before and after your change); typecheck passes.

Relevant Files:
- server/src/jobs/checkMenu.ts (checkBlank 511-596, menuProposalSchema 624-653, checkMenuProposal 689+, refusal line ~810)
- server/src/jobs/checkMenuProposal.test.ts, server/src/jobs/checkMenuBlanks.test.ts (patterns for calling checkMenuProposal; do not change them). checkMenuProposal.test.ts:132 expects a refusal for a line-break value — it must still pass unchanged.

Files Allowed To Change:
- server/src/jobs/checkMenu.ts
- server/src/jobs/checkMenuLineBreak.test.ts (new)

Constraints:
- Follow existing patterns; no new dependencies; do not weaken tests; existing tests' assertions unchanged (if one would need to change, STOP and return BLOCKED naming file:line and received value). Prompts unchanged.
- Red -> Green: write the new test first, see it fail, then implement.

Tests:
- cd server && bun test src/jobs/checkMenuLineBreak.test.ts src/jobs/checkMenuProposal.test.ts src/jobs/checkMenuBlanks.test.ts src/jobs/checkMenuMoveGroup.test.ts src/jobs/checkMenuPythonProposal.test.ts src/jobs/checkMenu.test.ts
- cd server && bun test src/http/jobsCheckMenu.test.ts
- cd server && bun test src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts src/jobs/planReplay.test.ts
- cd server && bun run typecheck

Return:
- Summary; Files changed; Tests run (each command, pass/fail counts); Replay score lines before and after; any edited made-up model answer (none expected); Interpretation choices; Unresolved issues; Terminal status PASS, FAIL, BLOCKED or CONTINUE (handoff path .harness/tasks/M63zzzzu-T3-handoff.md).
