TASK M63zzzzzza-T1 — the fixed screen rule needsScreen

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — a new pure function whose word list must be fitted against 15 saved real job lists; the fit is the work.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzza-rules.txt and follow it exactly.

Goal:
A new module server/src/jobs/screenKit.ts exporting a pure, deterministic `needsScreen(request: string, jobs?: ScreenRuleJob[]): boolean` (ScreenRuleJob = { title?: string; request?: string; description?: string; files?: string[] }, exported), plus server/src/jobs/screenKit.test.ts. No model call, no I/O inside needsScreen.

Rule (FR242 (2)):
- TRUE when the feature request, or any job's title/request/description, names a UI word from a fixed word list in code (must include screen, page, form, button, input, and similar UI words you choose, e.g. "text field", "ui", "user interface", "web page", "front end"/"frontend", "click", "header"? — choose carefully, see below), matched as whole words case-insensitively; OR any job's `files` entry ends in `.tsx` or `.html`; OR any of those texts mentions a file name ending `.tsx` or `.html` (e.g. "`src/App.tsx`").
- A negated mention does NOT count: "no screen", "without a screen", "without any UI", "no user interface", "not a page" etc. (e2e-word-count's request "A small word-count tool with no screen: it counts the words in a text given to it, with tests" must give FALSE).
- The word list must keep every saved e2e-word-count approved job list FALSE. A bare word like "input" may appear in non-UI senses ("the input text", "given input") in those lists; you may narrow such words to UI phrases (e.g. "input field", "input box", "text input", "<input>") or use other fixed, explainable rules, but the FR's words screen, page, form, button, input must each be able to trigger TRUE in a UI phrasing. Document the list and any narrowing in a short comment.
- If no fixed rule can make all saved word-count lists FALSE while keeping the TRUE cases below, STOP and return BLOCKED quoting the offending job text and file.

Relevant Requirements:
FR242 (2), AC241. Milestone criterion M63zzzzzza-AC1.

Acceptance Criteria (tests in screenKit.test.ts):
- TRUE for "Front end screen with a header a text input field and a submit button" (e2e-front-end-screen) and "A list screen where items can be added and removed" (e2e-list-screen) — read these from .harness/e2e/test-features.json in the test (by feature id), not copied.
- TRUE for a job list (request text not UI) whose one job title/request names a button; another naming a form.
- TRUE for a job with files ["src/App.tsx"]; and one with files ["public/index.html"]; and a job request mentioning `src/index.html`.
- FALSE for the e2e-word-count request (read from test-features.json).
- FALSE for every saved e2e-word-count feature plan: the test discovers every .harness/evidence/e2e/**/feature.json (recursive, incl. dry-run/) whose top-level "project" is "e2e-word-count" (or whose request/description matches the word-count request) and that has plan.jobs, and asserts needsScreen(feature's request/description, plan.jobs) is false for each; the test also asserts the count found is >= 15 (navigator found 15: 11 run dirs + 4 under dry-run/) and prints/records the count. If a feature.json also carries job_list.jobs or other job lists, check those too. If the evidence dir is absent, the test must fail, not skip.
- FALSE for plain non-UI requests, e.g. "A CLI that sums numbers"; FALSE for "without a screen", "no UI".
- needsScreen performs no model call (it is synchronous, pure; a test can assert it returns a boolean synchronously).

Relevant Files:
- .harness/e2e/test-features.json (the three requests, lines ~4-18)
- .harness/evidence/e2e/2026-11-12T12-36-19-678Z-572c8x/feature.json (example; approved jobs at plan.jobs[], each {title, request, builds_on}; top-level "project", "description")
- server/src/jobs/featureStore.ts (Feature / FeaturePlanJob types, ~line 60-140)
- server/src/jobs/interactionSteps or similar existing fixed-word rules (e.g. grep usesInteractionSteps) for code style

Files Allowed To Change:
- server/src/jobs/screenKit.ts (new)
- server/src/jobs/screenKit.test.ts (new)

Constraints:
- Follow existing repository patterns (bun:test, tabs/spaces as neighbours, short doc comment citing FR242 (2)).
- Do not change unrelated behaviour; nothing calls needsScreen yet (T3 wires it).
- Do not introduce dependencies.
- Do not weaken tests. Red first: write the tests, see them fail (module missing / stub returning false), then implement.
- Another worker is concurrently creating server/src/jobs/screenKitLay.ts and screenKitLay.test.ts and server/fixtures/greeting-kits/typescript-screen/; do not touch those. If typecheck fails only inside those files, report it, do not fix.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/screenKit.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary (include the final word list, any narrowing, and the number of saved word-count feature files checked)
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Unresolved issues
