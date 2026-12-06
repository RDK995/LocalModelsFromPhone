TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION - a new pure function with exactly stated input/output; escaping rules make it more than mechanical.

Goal:
Add a pure, exported TypeScript step-outline builder in a NEW module /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/stepOutlines.ts, with tests in a NEW file server/src/jobs/stepOutlines.test.ts (bun:test, same style as server/src/jobs/stepDefinitions.test.ts). Build red, green, refactor: write the failing tests first. Nothing else uses it yet (a later task wires it into stepDefinitions.ts); do not edit any existing file.

Exact interface (types from ./scenarios: `PlainStep = { keyword: string; text: string; new: boolean; kind?: StepKind }`, `StepKind = "given" | "when" | "then"`):

```ts
export type OutlineKeyword = "Given" | "When" | "Then";
export type StepOutline = {
  keyword: OutlineKeyword;
  expression: string;       // the Cucumber expression (raw, not TS-quoted)
  parameters: string[];     // ["value1: string", "value2: string", ...], one per {string}
  line: string;             // the first line: `${keyword}(${JSON.stringify(expression)}, (${parameters.join(", ")}) => {`
  outline: string;          // `${line}\n});`
};
export function effectiveKeyword(steps: readonly PlainStep[], index: number): OutlineKeyword;
export function outlineExpression(text: string): { expression: string; strings: number };
export function stepOutline(keyword: OutlineKeyword, text: string): StepOutline;
export function stepOutlines(steps: readonly PlainStep[], defined?: (step: PlainStep, index: number) => boolean): StepOutline[];
```

Rules:
- effectiveKeyword: if steps[index].kind is set, its capitalised form ("then" -> "Then"). Else if steps[index].keyword is exactly "Given", "When" or "Then", that. Else (And, But, *, anything else) effectiveKeyword(steps, index - 1) when index > 0, else "Given".
- outlineExpression: each double-quoted value (regex /"[^"]*"/g, quotes included) is replaced by `{string}`; in the text OUTSIDE those values, each of the four characters `\`, `/`, `(` and `{` gets a backslash before it (so `{string}` inserted for a quoted value is never escaped). Nothing else is escaped (`)` and `}` stay as they are; a lone unpaired `"` stays as literal text). Numbers stay literal (no {int}/{float}). `strings` = number of {string} inserted.
- stepOutline: parameters value1..valueN of type string (N = strings), `line` and `outline` exactly as in the type comments above. With no parameters the line is e.g. `Then("the build succeeds", () => {`.
- stepOutlines: for each step in order, skip it when `defined(step, index)` is true (default: `(s) => !s.new`) or its text holds a `<placeholder>` (the regex /<[^<>\s][^<>]*>/, the same one unmatchedNewSteps in stepDefinitions.ts uses); otherwise stepOutline(effectiveKeyword(steps, index), step.text). The effective keyword of a skipped step still counts as the previous keyword for a following And/But. Return one entry per distinct `outline` string, in first-appearance order.

Named examples the tests MUST assert exactly (test names containing 'M63zze-AC1'):
1. steps [Then `the page loads` (new), And `index.html references "/src/main.tsx"` (new, no kind)] -> second outline line is exactly `Then("index.html references {string}", (value1: string) => {` and its outline `Then("index.html references {string}", (value1: string) => {\n});`.
2. steps [Given `a project` (new), But `no file "a.txt" or "b.txt"` (new)] -> `Given("no file {string} or {string}", (value1: string, value2: string) => {`.
3. A step with kind set wins over position: [Then `x` , And `y` with kind "when"] -> And step keyword "When".
4. First step And with no kind -> "Given".
5. Escaping: text `the path a/b (c) {d} \e is "x/y (z)"` -> expression exactly `the path a\/b \(c) \{d} \\e is {string}` (as a JS value: "the path a\\/b \\(c) \\{d} \\\\e is {string}"), and line equals `Then(` + JSON.stringify(that expression) + `, (value1: string) => {` for keyword Then.
6. Numbers literal: `I wait 3 seconds and see 2.5` -> expression `I wait 3 seconds and see 2.5`, parameters [].
7. Duplicate outline: [Then `the name is "Ann"`, Then `the name is "Bob"`] -> one outline.
8. A step with new: false gives none; a step `I enter <name>` gives none; with a custom `defined` predicate returning true for a step, that step gives none.
9. (8 continued) a defined Then followed by a new And: the And still gets Then.

Relevant Requirements:
FR151 (1) and AC149 (a) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (grep -n 'FR151' to locate). Milestone M63zze in .harness/milestones.md (grep -n '^## M63zze').

Acceptance Criteria:
- M63zze-AC1: the tests above pass and show the builder's exact output.

Relevant Files:
- server/src/jobs/scenarios.ts (PlainStep, StepKind; read only)
- server/src/jobs/stepDefinitions.ts (read only; placeholder regex in unmatchedNewSteps ~line 448)
- server/src/jobs/stepDefinitions.test.ts (style reference; read only)

Files Allowed To Change:
- server/src/jobs/stepOutlines.ts (new)
- server/src/jobs/stepOutlines.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. Do not edit any existing file.
- Another worker edits .harness/milestones.md concurrently; do not touch .harness/.
- Run commands in the FOREGROUND only, never in the background; no sleep loops.
- Do not commit. Never git stash, git reset --hard, git checkout -- <path>, git restore, git clean. Never push. Never touch 127.0.0.1:7789 or launchctl. Do not run the full test suite.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/stepOutlines.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
