TASK  M63zzs-T1 — new blank types for the check menu (FR165 (1) blanks, FR163 (2))

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "small isolated pure function with stated inputs/outputs and unit tests"

Goal:
Add four new menu blank types to server/src/jobs/checkMenu.ts — "tag", "attribute", "keypath", "function" — checked by `checkBlank`, so that a menu proposal using them is rejected by code with a reason naming scenario, step and blank (the existing `checkMenuProposal` already builds `Scenario "<name>", step "<Kw> <phrase>": "<value>" <rule>` from checkBlank's rule; keep that).

Relevant Requirements:
FR165 (1) last sentence (.harness/requirements.md lines 2465-2467): tag `/^[a-z][a-z0-9-]{0,31}$/`; attribute `/^[A-Za-z_:][A-Za-z0-9_.:-]{0,63}$/`; key path = dot-separated names, at most 8 (each name non-empty, no whitespace, no dots; suggest /^[A-Za-z0-9_$@-]+$/ per segment, 1-8 segments, total <= 200 chars); function name = a JavaScript identifier (/^[A-Za-z_$][A-Za-z0-9_$]{0,63}$/). FR163 (2): reasons in plain words with an example value, like the existing cases.

Acceptance Criteria:
- `MenuBlank` gains "tag" | "attribute" | "keypath" | "function"; `checkBlank` returns undefined for valid values and a plain-words rule (ending with an example such as `such as "header"`) for invalid ones, for each new type.
- A new test file server/src/jobs/checkMenuBlanks.test.ts tests valid and invalid values for each of the four types (e.g. tag "header","h1","my-el" ok; "Header","1h","", 33 chars bad; attribute "type","data-x","aria-label","xml:lang" ok; "1x","a b","" bad; keypath "compilerOptions.jsx","scripts.build" ok; "a..b","",".a","a.b.c.d.e.f.g.h.i" (9) bad; function "greet","_x","$y" ok; "1f","a-b","a.b","" bad).
- The same test file shows checkMenuProposal rejecting a bad value of each new type with a reason containing `Scenario "`, `step "`, and the bad value. To do this without depending on the real menu (other tasks add the real entries), pass a small hand-made `menu: MenuEntry[]` in opts with one Given/When/Then entry per new blank (e.g. Then "the page has an element {string}" with blanks ["tag"]).
- Do not add any entry to TYPESCRIPT_MENU in this task.

Relevant Files:
- server/src/jobs/checkMenu.ts (checkBlank ~line 155)
- server/src/jobs/checkMenuProposal.test.ts (existing test style; read only)

Files Allowed To Change:
- server/src/jobs/checkMenu.ts
- server/src/jobs/checkMenuBlanks.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour or existing blank rules.
- Do not edit any existing test file. Do not weaken tests.
- No new dependencies. Never run git stash/reset/checkout/restore/clean. Do not commit.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/checkMenuBlanks.test.ts src/jobs/checkMenuProposal.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
