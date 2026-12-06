TASK

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK - small isolated pure function with stated inputs and outputs; every assertion is stated below; settled by its own unit tests.

Goal:
Add a pure, exported function `correctStepFileImports` in a NEW file server/src/jobs/importCorrections.ts, with unit tests in a NEW file server/src/jobs/importCorrections.test.ts, built Red -> Green -> Refactor. It corrects two mechanical import mistakes in TypeScript step files. Nothing calls it yet (a later task wires it into jobs.ts); do not edit any existing file.

Signature (exactly):
```ts
export type ImportCorrectionKind = "assert_default_import" | "cucumber_import_added";
export type ImportCorrection = { file: string; kind: ImportCorrectionKind; detail: string };
export function correctStepFileImports<T extends { path: string; content: string }>(
  files: ReadonlyArray<T>,
): { files: T[]; corrections: ImportCorrection[] };
```
Behaviour:
- Only files whose path ends with ".ts" are looked at. Any other file (e.g. a .py file) is returned as the SAME object, untouched.
- A .ts file that needs no correction is returned as the SAME object (content byte for byte unchanged). A corrected file is returned as `{ ...file, content: <new> }`.
- Correction 1 (kind "assert_default_import"): an import line of the form `import { <names> } from "node:assert/strict"` or `from "node:assert"`, double or single quotes, optional trailing `;`, where one of the comma-separated names is exactly `assert` (bare, NOT `assert as <alias>`), in any position of the list, is replaced by `import assert from "node:assert/strict";` and, when other names were listed, followed by a newline and `import { <others joined by ", "> } from "node:assert/strict";` (others in their original order, as written e.g. `fail` or `equal as eq`). Always double quotes and "node:assert/strict" in the output. Leave the line as written when: the only assert entry is aliased (`assert as x`), or the file already has a default assert import (`import assert from "node:assert..."` or `import assert, { ... } from "node:assert..."`, either quote, either module). `import type { ... }` lines are not touched. detail: `import { assert } from node:assert is now the default import` (any short wording naming the change is fine; it must contain "assert").
- Correction 2 (kind "cucumber_import_added"): for each of the names Given, When, Then, Before, After that the file CALLS — the name followed by optional whitespace and `(`, not preceded by an identifier character [A-Za-z0-9_$] or by `.` (so `x.Given(` and `myGiven(` do not count), and not inside a string literal or a comment — and that is not already imported (present as a name, or as the local name of an `X as Name` entry, in any `import { ... } from "@cucumber/cucumber"` line, either quote): add the missing names, in the fixed order Given, When, Then, Before, After, to the END of the name list of the FIRST `import { ... } from "@cucumber/cucumber"` line, keeping that line's existing names, order, spacing style and quotes (e.g. `import { Before, Then, When } from "@cucumber/cucumber";` + Given -> `import { Before, Then, When, Given } from "@cucumber/cucumber";`). When the file has no such named import line, insert `import { <missing names joined by ", "> } from "@cucumber/cucumber";\n` at the very start of the file (offset 0). And/But are NOT handled here (another repair owns them); namespace imports (`import * as c from "@cucumber/cucumber"`) are never edited. One correction record per file, whose detail names the added names, e.g. `added Given to the @cucumber/cucumber import` or `added an @cucumber/cucumber import of When`.
- Apply correction 1 first, then correction 2, to the same file. Records: one per correction made, in file order then kind order (assert first).

Relevant Requirements:
FR154 (1), (2), (3) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 2060-2087; AC152 (a)-(c) lines 3284-3293.

Acceptance Criteria (each a test in server/src/jobs/importCorrections.test.ts; name tests with "M63zzh-AC1"/"M63zzh-AC2"/"M63zzh-AC3"):
- M63zzh-AC1: `import { assert } from "node:assert/strict";\n...` becomes `import assert from "node:assert/strict";\n...` (assert whole output with toBe); `import { assert, fail } from "node:assert/strict";` becomes `import assert from "node:assert/strict";\nimport { fail } from "node:assert/strict";`; `import { fail, assert } from "node:assert";` (assert not first, non-strict module) becomes the same two lines; a single-quoted `import { assert } from 'node:assert/strict';` and `'node:assert'` become the double-quoted default import; `import { assert as a } from "node:assert/strict";` is left as written (same object, no record); a file with `import assert from "node:assert/strict";` plus `import { assert } from "node:assert";` is left as written.
- M63zzh-AC2: a file `import { Before, Then, When } from "@cucumber/cucumber";` that calls `Given("...", () => {})` becomes exactly `import { Before, Then, When, Given } from "@cucumber/cucumber";` with the rest unchanged (toBe on whole content); a file calling `When("...", ...)` with no @cucumber/cucumber import gets `import { When } from "@cucumber/cucumber";\n` prepended (toBe); a file whose only Given occurrence is `world.Given("x")` adds nothing (same object, no record); a file calling Then( with Then already imported adds nothing; a `Given(` inside a string literal or a `// Given(` comment adds nothing.
- M63zzh-AC3: a TypeScript step file with `import assert from "node:assert/strict";` and `import { Given, Then } from "@cucumber/cucumber";` calling Given( and Then( and a Python file `features/steps/x_steps.py` containing `from behave import given\n@given("x")\ndef f(c): pass\n` are both returned as the same objects (`toBe(input)`) with content unchanged and no records; a file needing both corrections returns two records exactly `[{ file: <path>, kind: "assert_default_import", detail: ... }, { file: <path>, kind: "cucumber_import_added", detail: ... }]` (check file and kind; detail contains "assert" / "Given" respectively).

Relevant Files:
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/outlineRepairs.ts (sibling pure repair; its findCalls shows a scanner that skips strings and comments, and fixImports edits the cucumber import line; follow its style; you may copy small helpers but do not modify that file)
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/stepDefinitions.test.ts lines 583-660 (test style with bun:test describe/it/expect)

Files Allowed To Change:
- server/src/jobs/importCorrections.ts (new)
- server/src/jobs/importCorrections.test.ts (new)

Constraints:
- Follow existing repository patterns (TypeScript, bun:test). Pure: no fs, no clock.
- Do not change unrelated behaviour; edit no existing file.
- Do not introduce dependencies.
- Do not weaken tests.
- Do not commit. Never git stash, git reset --hard, git checkout -- <path>, git restore, git clean. Never touch .harness/ (another worker edits it), never push, never touch 127.0.0.1:7789 or launchctl. No full test suite. No shell polling loops.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/importCorrections.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
