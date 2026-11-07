TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION - a pure text-correction function over TypeScript step files with a clear unit-test oracle; parsing string literals and call boundaries needs care, not structural risk.

Goal:
Add a PURE, exported step-file skeleton corrector for TypeScript (FR152 parts (1)-(3), the pure half only; T2 wires it into jobs.ts later - do NOT edit jobs.ts). Build red, green, refactor: write the failing tests first.

Put it in a NEW file /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/outlineRepairs.ts, using the existing outline builder in server/src/jobs/stepOutlines.ts (`effectiveKeyword`, `stepOutline`, `outlineExpression`, `stepOutlines`, type `StepOutline`; read it, do not change it) and `patternRegex` from server/src/jobs/scenarios.ts (turns a Cucumber expression into a RegExp; `PlainStep` = { keyword, text, new, kind? } is in the same file).

Suggested signature (you may refine names, keep it pure - no fs, no job):
  export type OutlineRepairKind = "and_but_keyword" | "copied_quotes" | "dropped_quotes" | "unescaped" | "parameters";
  export type OutlineRepair = { file: string; step: string; kind: OutlineRepairKind };
  export function repairStepFileSkeletons(
    files: ReadonlyArray<{ path: string; content: string }>,
    steps: readonly PlainStep[],
    defined: (step: PlainStep, index: number) => boolean,
  ): { files: Array<{ path: string; content: string }>; repairs: OutlineRepair[] }
`defined` is the same decision the step-definitions request uses (T2 passes it); the NEW steps with an outline are `stepOutlines(steps, defined)` plus, for each, the step text it came from (you need the text for (2)(a)/(b) - compute per step index: for each index where !defined(step,i) and the text has no <placeholder>, outline = stepOutline(effectiveKeyword(steps,i), step.text)). Only files whose path ends in `.ts` are touched; any other file is returned unchanged. If `files` contains other properties (e.g. the StepFile type in stepDefinitions.ts), preserve them (generic `<T extends {path: string; content: string}>` is fine).

Part (1) And/But: a call `And(` or `But(` (identifier at a word boundary, optional whitespace before `(`) whose first argument is a string literal ("..." or '...' or a template literal without ${}) is rewritten to:
  - the keyword of the outline of the new step its expression matches (match = the literal's value, as a Cucumber expression via patternRegex, matches the step's text; or the value equals the outline expression) - note an And step after a Then has outline keyword Then;
  - else the keyword of the nearest earlier Given/When/Then call in the same file (after earlier rewrites in that file);
  - else Given.
  Only the identifier changes. Then the `@cucumber/cucumber` import line(s) (`import { ... } from "@cucumber/cucumber";`, single or double quotes) gains each keyword now used that it lacks and drops And and But from its names; keep the other names and their order, append added names (sorted or in first-use order - pick one and test it). Each rewritten call is one repair { file, step: <the matched step text, or the literal's value when no step matched>, kind: "and_but_keyword" }.

Part (2) expression correction: for a Given/When/Then call (after part 1) whose first argument is a string literal with value V, and a new step with outline O (expression E, parameters P) and text T:
  (a) copied quotes: V equals T exactly (the quotes in T copied in - in the TS source they appear escaped as \" inside a "..." literal or unescaped inside '...' or `...`; compare the DECODED literal value with T) -> kind "copied_quotes";
  (b) dropped quotes: V equals T with every double quote removed -> kind "dropped_quotes";
  (c) unescaped: V equals E with the backslash escapes removed (i.e. E with each `\X` replaced by `X`) and V !== E -> kind "unescaped";
  Only when T contains a quoted value is (a)/(b) relevant; do not "repair" a literal that already equals E. If V matches one of (a)-(c) for exactly one new step (first such step if several give the same outline), the literal is replaced by JSON.stringify(E) (a double-quoted literal, as the outline line writes it). Then the callback: when it is an arrow function or function expression with an EMPTY parameter list `()` (async allowed) and P is non-empty, its parameter list becomes `(${P.join(", ")})` -> an additional repair of kind "parameters"; when its parameter count already equals P.length, leave it; when it does not fit (different non-zero count), leave the parameters as written (today's checks decide). One repair per correction { file, step: T, kind }.
  A literal that matches none of (a)-(c) is left byte for byte.

Part (3): a file needing no correction is returned with its content IDENTICAL (same string); repairs list empty when nothing changed. Only the call keyword identifier, the first-argument literal, the empty parameter list and the import line may change; every other byte of the file stays as written.

Examples to cover in tests (the fixtures in server/src/http/jobsRedGate.test.ts ~lines 87-175 show the real shapes; HEAD_WHEN imports `{ Then, When }`):
- steps [Given `the name "Ann"` (new:false), When `I read the files index.html, vite.config.ts, and "src/main.tsx"` (new), Then `the greeting shouts "HELLO, ANN!"` (new)], defined = (s) => !s.new. File:
  `import assert from "node:assert/strict";\nimport { Then, When } from "@cucumber/cucumber";\nWhen("I read the files index.html, vite.config.ts, and \"src/main.tsx\"", () => {});\nThen("the greeting shouts {string}", (expected: string) => {\n  assert.equal("nothing yet", expected);\n});\n`
  (written in TS source with \\" as in the jobsRedGate fixture `slashCopied`) -> the When literal becomes "I read the files index.html, vite.config.ts, and {string}" and the callback `(value1: string) => {}`; repairs copied_quotes + parameters; the Then call is unchanged.
- twoSlashCopied shape: two calls each copying quotes -> both corrected.
- dropped quotes: `When("I read the file src/a/one.ts", () => {})` for step `I read the file "src/a/one.ts"` -> `When("I read the file {string}", (value1: string) => {})`.
- unescaped: step `the page has a (main) area / footer` (no quotes) whose outline expression is `the page has a \\(main) area \\/ footer`; a literal `"the page has a (main) area / footer"` -> replaced by the outline expression literal.
- non-fitting parameters: a copied-quote literal with callback `(a: string, b: string) => {}` for an outline with one parameter -> the literal is corrected, the parameters left as written, no "parameters" repair.
- And/But: steps [Given `the name "Ann"` new:false, Then `the page loads` new, And `index.html references "/src/main.tsx"` new]; file with `import { And, Then } from "@cucumber/cucumber";` and `And("index.html references {string}", (p: string) => {...})` -> `Then(` and the import becomes `import { Then } from "@cucumber/cucumber";`. A But( whose expression matches no new step after a When call -> When (import gains When if missing). A file whose first call is And( matching nothing -> Given, import gains Given.
- A correct file (keywords Given/When/Then, outline expressions, fitting parameters) -> content === input and repairs [].
- A non-.ts file -> unchanged.

Tests: put them in /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/stepDefinitions.test.ts in a NEW describe at the end of the file named "step-file skeleton repairs (M63zzf, FR152)"; each `it` name contains its criterion id: "M63zzf-AC1" for And/But, import line and byte-identical cases; "M63zzf-AC2" for (a)/(b)/(c), typed parameters and non-fitting parameters.

STOP RULE: no existing expect line in any test file may be changed or removed. Add only.

Relevant Requirements:
FR152 (1)-(3), AC150 (a), (b) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (grep -n 'FR152'). Milestone M63zzf in .harness/milestones.md (grep -n '^## M63zzf').

Acceptance Criteria:
- M63zzf-AC1 (unit part): And(/But( rewritten to the effective keyword of the new step it defines, else the nearest earlier call's keyword, else Given; the import line gains it and drops And/But; a file needing no correction is returned byte for byte.
- M63zzf-AC2: copied quotes (escaped or not), dropped quotes, unescaped outline expression -> outline expression; empty parameter list -> typed parameters; non-fitting parameters left as written.

Relevant Files:
- server/src/jobs/stepOutlines.ts (read only)
- server/src/jobs/scenarios.ts (read only; patternRegex, PlainStep)
- server/src/jobs/stepDefinitions.test.ts
- server/src/http/jobsRedGate.test.ts (read only, fixtures ~lines 87-175)

Files Allowed To Change:
- server/src/jobs/outlineRepairs.ts (new)
- server/src/jobs/stepDefinitions.test.ts (new tests only, appended)

Constraints:
- Follow existing repository patterns (look at stepOutlines.ts style). No new dependencies. Do not weaken tests.
- Run tests in the FOREGROUND, once, with a timeout; never background a command, never poll or sleep.
- Do not run the full test suite.
- Another worker edits .harness/milestones.md concurrently; do not touch .harness/ except writing a worker log under .harness/evidence/ if you wish.
- Do not commit. Never git stash, git reset --hard, git checkout -- <path>, git restore, git clean. Never push. Never touch 127.0.0.1:7789 or launchctl.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/stepDefinitions.test.ts && bun run typecheck

Return:
- Summary (include the exported signature)
- Files changed
- Tests run
- Test result (pass/fail counts)
- Unresolved issues
