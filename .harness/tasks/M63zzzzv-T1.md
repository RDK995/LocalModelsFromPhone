TASK M63zzzzv-T1 (tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: source-rewriting import repair with several bounds cases, plus owner-OK'd changes to existing assertions that must be listed exactly)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzv-rules.txt first and follow it exactly (it contains the OWNER OK for changing a specific kind of existing assertion).

Goal:
FR218 (1): a JS/TS test file that calls bun:test names but has NO bun:test import of any form gets one new line `import { <names> } from "bun:test";` added by the red check's import repair, so the green stage's whole-project typecheck no longer fails on describe/it/expect; and redEditRepairs then reports those names in namesAdded with globalsSupplied empty.

Relevant Requirements:
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 4430-4466 (FR218; item (1) and (3) are yours; (2) is another task's) and lines 6242-6249 (AC217).
- Milestone: .harness/milestones.md section `## M63zzzzv` (AC1, AC2, AC4).

What to build (server/src/jobs/redCrash.ts, addCalledBunTestNames ~line 288, reached via addMissingBunTestImports from redContentCheck):
- Today it returns unchanged unless the file has exactly one named bun:test import. Add: when the source has NO bun:test import of any form — use the same test as BUN_TEST_IMPORT in server/src/jobs/redEditCheck.ts:27 (from "bun:test", require("bun:test"), side-effect import "bun:test"; a star `import * as b from "bun:test"` and a default import also count as a bun:test import because they use `from "bun:test"`) — compute the bun:test names the file calls but does not bind or declare, with the SAME call rule and the SAME bound/declared filter as today (bound = names bound by any import clause in the file, IMPORT_BINDING_CLAUSE; declared = const/let/var/function/class <name>). If any, insert ONE new line `import { <names joined ", "> } from "bun:test";\n` at the top of the file: after a leading shebang line (`#!...`) and after any leading comment block (consecutive leading lines that are `//` comments or a `/* ... */` block, plus — your choice, document it — blank lines between them), before the first other line. Every other byte unchanged. Return the names in `added` in BUN_TEST_NAMES order (so the ihrhde fixture gives [describe, it, expect]; check BUN_TEST_NAMES order gives that, and if not, say so rather than reorder BUN_TEST_NAMES).
- Exactly one named bun:test import: exactly as today. Two or more named, or only star/default/side-effect/require: unchanged. Python / non-JS-TS file: unchanged (already). No bun:test import and no bun:test name called: unchanged.
- Consider how moveWrongPackageBunNames (same file, ~line 230) interacts: it already inserts a new bun:test line when it moves names from a wrong package and there is no named bun:test import. After it runs, addCalledBunTestNames sees that new named import and works as today — keep that path working (the existing tests for it must still pass unchanged).
- server/src/jobs/redEditCheck.ts redEditRepairs (~line 53): globalsSupplied is [] whenever namesAdded (r.importsAdded) is non-empty; otherwise exactly as today. Update the doc comment on globalsSupplied accordingly. Do not change filterRedTypecheck's wording.
- Check that redContentCheck (server/src/jobs/redContent.ts) then writes the file and the job's red stage records red_test_imports_added (server/src/jobs/jobs.ts ~4592) for this case with no further change; if it needs a change to do so, make the smallest one and explain.

Acceptance Criteria:
- AC1: New test file server/src/jobs/redCrashNoImport.test.ts: load fixture server/fixtures/red-tests/tests/2026-11-12T15-25-06-342Z-ihrhde__933708ab__t0-a1.json (field `text`, `test_file` src/word-count.test.ts); addMissingBunTestImports gives source === `import { describe, it, expect } from "bun:test";\n` + text and added [describe, it, expect]; redContentCheck/redEditRepairs on it give importsAdded/namesAdded with those names and globalsSupplied []; a REAL tsc --noEmit (follow the pattern in server/src/jobs/jestDomTypes.test.ts:24, :167, :190, :194 — server's node_modules typescript, symlinked node_modules, the kit's tsconfig from /Users/ryankenny/Projects/CodingHarnessv2/kits/typescript/tsconfig.json, plus a src/word-count.ts exporting countWords) exits 0 on the repaired file and fails with TS2593 or TS2304 on the unrepaired file. Write the test first and show it failing (red) before the code change.
- AC2: tests for the bounds: one named import adds names exactly as before; two named imports unchanged; only star / default / side-effect / require bun:test import unchanged; a locally declared name (e.g. `function describe`) or a name bound by another import is not added; a shebang and a leading comment block stay above the new line; a Python test file unchanged; a file with no bun:test import calling no bun:test name unchanged. Job-API: the existing test server/src/http/jobsRedEditCheck.test.ts 'AC4: the attempt-2 draft's edit turn ...' (lines ~166-180, REAL_DRAFT has no bun:test import) now expects red_test_imports_added in kinds(job) and the worktree file to be the draft with the new import line — change its assertions :173, :176, :177 under the owner OK (e.g. :173 the handled line now says the server adds describe, it, expect to the bun:test import). If that test's scripted flow no longer reaches red_passed for another reason, report it.
- AC3 (owner OK only): existing assertions of the OK'd kind are changed so they expect the import line to be added: redCrash.test.ts 'returns the identical source when there is no named bun:test import' noImport case (~:224) now expects the added line and added ["describe"] (rename the test title if it no longer describes it; star case ~:225 stays exactly as is); redEditCheck.test.ts ~:151-154 (namesAdded holds the called names, globalsSupplied []; the writes-nothing check at :154 is NOT of the OK'd kind — keep it), :163, :173 (handled line now says the server adds them). Any further assertion found of the same kind may change; ANY other existing assertion change is BLOCKED. List every changed existing expect line as file:line, old -> new in your return.
- AC4: all Tests below pass; typecheck exit 0.

Relevant Files:
- server/src/jobs/redCrash.ts (addMissingBunTestImports, addCalledBunTestNames, moveWrongPackageBunNames, BUN_TEST_NAMES, IMPORT_BINDING_CLAUSE)
- server/src/jobs/redEditCheck.ts (BUN_TEST_IMPORT, redEditRepairs)
- server/src/jobs/redContent.ts (redContentCheck)
- server/src/jobs/redCrash.test.ts, server/src/jobs/redEditCheck.test.ts, server/src/http/jobsRedEditCheck.test.ts
- server/src/jobs/jestDomTypes.test.ts (real-tsc pattern)

Files Allowed To Change:
- server/src/jobs/redCrash.ts
- server/src/jobs/redEditCheck.ts
- server/src/jobs/redContent.ts (only if needed; explain)
- server/src/jobs/redCrashNoImport.test.ts (new)
- server/src/jobs/redCrash.test.ts, server/src/jobs/redEditCheck.test.ts, server/src/http/jobsRedEditCheck.test.ts (owner-OK'd assertion changes only)
- other existing test files ONLY for an assertion of exactly the OK'd kind (list it)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- Unchanged: every prompt and schema; the green typecheck command; FR181 (3)'s wrong-package move; Python files; every other red check.
- Another worker (T2) is editing server/src/jobs/planAccept.ts and new plan/split test files at the same time; do not touch them.

Tests:
- `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/redCrashNoImport.test.ts src/jobs/redCrash.test.ts src/jobs/redEditCheck.test.ts src/jobs/redContent.test.ts src/jobs/redTestShape.test.ts`
- `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRedEditCheck.test.ts src/http/jobsRedCrash.test.ts src/http/jobsRedTestShape.test.ts`
- `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts src/jobs/planReplay.test.ts`
- `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck`

Return:
- Summary; Files changed; Tests run with pass/fail counts and exit statuses; the replay score lines verbatim (before at baseline were: plan `accepted 40 of 175, 130 context incomplete`; red `red tests: good accepted 36 of 40, fake turned down 5 of 5, unlabelled accepted 44 of 71, 5 context incomplete`) — if the red replay score changes, explain which fixture and why it is not wrong outside known-wrong.json; every changed existing expect line file:line old -> new; red-before-green evidence; Unresolved issues; Terminal status PASS/FAIL/BLOCKED/CONTINUE.
