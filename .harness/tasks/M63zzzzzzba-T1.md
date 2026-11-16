TASK M63zzzzzzba-T1 — a screen feature's framework question is dropped by a fixed rule and recorded as "React (screen kit)"

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — new deterministic filter wired into the existing question round and its stored round/answer bookkeeping; the round/answers interaction needs reading, not just a stated input/output.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzba-rules.txt and follow it exactly.

Goal:
When a feature is a screen feature — `feature.language === "typescript" && needsScreen(feature.description)` (needsScreen from server/src/jobs/screenKit.ts:62; at question time there is no job list, so pass none; this mirrors the lay-on rule at server/src/http/featureRoutes.ts:250) — the feature question round drops, by a fixed rule in code applied to the model's PARSED reply (after validateFeatureReply, server/src/jobs/featureQuestions.ts:84-103), every question that asks which framework or library to build the screen with. The owner never sees a dropped question. The feature instead records, once, an already-answered entry whose answer is exactly "React (screen kit)", stored with the other questions/answers so the existing prompt builder buildFeatureQuestionPrompt (featureQuestions.ts:184-212) — and so the feature plan prompt (featurePlan.ts:540-546) — shows it to later planning through the EXISTING "question / Options / Answer" formatting. A non-screen feature (non-TypeScript, or needsScreen false) is untouched: its framework question is shown as today.

Fixed rule (put it in server/src/jobs/screenKit.ts next to needsScreen, exported, pure, documented with a short comment citing FR242 (3)):
- `isFrameworkQuestion(q: { question: string; options: { label: string }[] }): boolean` — TRUE when the question text or any option label contains, as whole words case-insensitively, one of a fixed word list: framework, library / libraries, React, Vue, Angular, Svelte, plain TypeScript, plain HTML, plain JavaScript, vanilla, DOM. Keep the list in one exported constant with a comment. Words only, no model call.
- A fixed exported constant for the recorded entry, e.g. `SCREEN_KIT_FRAMEWORK_ANSWER = "React (screen kit)"` and a fixed question text such as "Which framework or library should the screen be built with?" with one option {label: "React (screen kit)", suggested: true}.

Behaviour to get right (read featureQuestions.ts runFeatureQuestion at :219, round grouping :46-58, and the answers route featureRoutes.ts:392-420 before coding):
- The recorded entry is stored already answered, so it is never pending, never counted as awaiting an owner answer, and the answers route still maps the owner's answers onto ONLY the questions shown to them (the answers route maps by index within the open round — make sure the recorded entry cannot shift that mapping; e.g. store it in a way the route skips, such as a separate marker field on FeatureQuestion like `server_answer: true` excluded where pending/shown questions are computed, or a separate placement — your choice, explain it).
- Recorded at most once per feature, even if later rounds ask a framework question again (those are dropped too).
- If dropping leaves a round with no questions, the feature must behave as if the model asked nothing further in that round (whatever the existing code does for a reply with no questions / ready-to-plan) — not leave an empty open round the owner must answer.
- What the owner sees (the feature GET / question list the route returns as questions to answer) holds only the other question(s). If the owner-facing JSON also lists answered history, the recorded entry may appear there as answered, but must not appear as a question to answer.
- No prompt text and no model reply schema text changes anywhere (git diff from Baseline must show no change to prompt strings or schema). No new model call.

Relevant Requirements:
FR242 (3), AC241. Milestone criterion M63zzzzzzba-AC1:
"Question round: a route test whose stub model reply for a screen feature holds a framework question and one other question shows the owner only the other question and the feature recording "React (screen kit)" as the framework answer; a non-screen feature's framework question is still shown; git diff from Baseline changes no prompt or schema text (AC241, FR242 (3))."

Acceptance Criteria (tests you add):
- New route test file server/src/http/featureScreenKitQuestions.test.ts, modelled on server/src/http/featureQuestions.test.ts (fake model: startFakeOllama at scripts/fake-ollama.ts:71; see featureQuestions.test.ts:39-43 and featureQuestionRounds.test.ts:32-38):
  (a) a TypeScript feature whose description is a screen request (use the e2e-front-end-screen request from .harness/e2e/test-features.json, read in the test by feature id) and whose stub reply holds a framework question (e.g. "Which framework should the screen use?" options React / Vue / plain TypeScript) plus one other question: the owner is shown only the other question; the stored feature has an entry answered "React (screen kit)"; answering the one shown question through the answers route works and records that answer on the right question.
  (b) after (a), the next model request (captured by the fake) contains "React (screen kit)" in the questions-and-answers text (proving later planning sees it).
  (c) a non-screen TypeScript feature (the e2e-word-count request from test-features.json) with the same stub reply: the framework question IS shown, nothing is recorded.
  (d) a screen feature whose stub reply holds ONLY a framework question: owner is shown no question to answer and the feature proceeds as for a reply with no questions (assert whatever state the existing code uses for that).
  (e) the recorded entry appears once even when a second round's reply again holds a framework question.
- Unit tests for isFrameworkQuestion in server/src/jobs/screenKit.test.ts are NOT allowed (existing file — do not edit); put them in a new server/src/jobs/screenKitQuestions.test.ts: TRUE for framework/library/React/Vue/"plain TypeScript"/DOM in question or an option; FALSE for e.g. "Should items be sorted?" and "What should the button say?".
- Red first: write the tests, see them fail, then implement.

Relevant Files:
- server/src/jobs/featureQuestions.ts (287 lines; validateFeatureReply :84-103, buildFeatureQuestionPrompt :184-212, runFeatureQuestion :219)
- server/src/jobs/featureStore.ts (FeatureQuestion :19-26)
- server/src/http/featureRoutes.ts (askNext :194-197, answers route :392-420, lay-on rule :250)
- server/src/jobs/screenKit.ts (needsScreen :62)
- server/src/http/featureQuestions.test.ts, server/src/http/featureQuestionRounds.test.ts (patterns only — do not edit)
- web client: if a FeatureQuestion field you add is rendered by the app (grep the app/web sources for `questions`), make sure it does not show the recorded entry as a question to answer; report what you found. Do not change the app unless required; if required, say so and stop (return BLOCKED) rather than editing outside the allowed files.

Files Allowed To Change:
- server/src/jobs/screenKit.ts
- server/src/jobs/featureQuestions.ts
- server/src/jobs/featureStore.ts (only to add an optional field to FeatureQuestion, if you need one)
- server/src/http/featureRoutes.ts
- server/src/http/featureScreenKitQuestions.test.ts (new)
- server/src/jobs/screenKitQuestions.test.ts (new)

Constraints:
- Follow existing repository patterns (bun:test, neighbours' style, short doc comments citing FR242 (3)).
- Do not change unrelated behaviour; Python features and non-screen features unchanged.
- Do not introduce dependencies.
- Do not weaken tests; do not edit existing test files. If an existing test fails because of this change, STOP and return BLOCKED naming file:line and the old/new expect it would need.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/featureScreenKitQuestions.test.ts src/jobs/screenKitQuestions.test.ts src/jobs/screenKit.test.ts src/http/featureQuestions.test.ts src/http/featureQuestionRounds.test.ts src/jobs/featureQuestions.test.ts src/jobs/featureQuestionRounds.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary (word list; where/how the recorded entry is stored and why the answers mapping is safe; what the empty-round case does)
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Unresolved issues
