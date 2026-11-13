TASK M63zzzzza-T1 (tier Top, model opus, reason_code ARCHITECTURE: designs the one red-stage rules table every later red rule (M63zzzzza T2, M63zzzzzb, M63zzzzzc) is built on, and moves decision logic across redContent/redCrash/redPaths/redTestShape and their callers without any behaviour change)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzza-rules.txt first and follow it exactly.

Goal:
Create server/src/jobs/redRules.ts holding ONE red-stage rules table, and make the content-stage rules from redContent.ts, redCrash.ts, redPaths.ts and redTestShape.ts rows of it that are decided through it, with no change in behaviour. (The gate rules of redGate.ts / redGateTypescript.ts / redGatePython.ts are task T2, not this task; the modules redEndings, redTaskFileImport, redMissingImport, redRootRender, redUnrenderedProps, redEditCheck, redIsolation and the red decisions in jobs.ts are a later milestone and stay as they are.)

Relevant Requirements:
- FR222 (.harness/requirements.md lines 4550-4554), AC221 (6394-6395).
- .harness/milestones.md section "## M63zzzzza" (line 3912): criteria AC1-AC3. Read the "## M63zzzzzb" section (line 3950) too so your table can take its rows later without redesign.

Acceptance Criteria:
- redRules.ts exports the table (e.g. `export const RED_RULES: readonly RedRule[]`) where each row has at least: a stable `id`, the `module` the detector lives in, `detects` (plain text: what the rule detects), `decision` typed as exactly "accept" | "reject" | "repair" | "warn", and its plain `reason` (the reason text, or the function that builds the exact reason string the server already produces). Shape it so T2 can add gate rows and M63zzzzzb can add the other modules' rows by appending rows, not by changing the type.
- Every accept/reject/repair/warn rule currently decided in redContent.ts (redContentCheck), redCrash.ts, redPaths.ts and redTestShape.ts — including the crash/outside-read decisions taskRedGreen.ts makes with redCrash helpers — is a row. Enumerate them from the code; do not invent rules and do not drop one.
- The decision and the reason come from the table: callers (redContentCheck, taskRedGreen.ts, jobs.ts where it uses these modules) obtain the decision/reason via the row (e.g. a lookup by id or a decide function in redRules.ts), not from their own inline literal. redContentCheck (the composer and its rule ordering) moves into redRules.ts or is driven by the table's row order — your design choice, but the order in which repairs and rejections apply must be exactly today's. Calls to the later-milestone modules (redEndings, redTaskFileImport, redMissingImport, redRootRender, redUnrenderedProps) stay as direct calls in the same place in the order.
- redContent.ts, redCrash.ts, redPaths.ts, redTestShape.ts are each removed or reduced to their rows' detectors (pure detection/repair helpers: what was found, not what is decided or the reason text). Reason-string builders move to redRules.ts. Helpers other non-red modules import (e.g. taskCodeFiles, resolveSpecifier, IMPORT_EXTENSIONS, codeOnly, matchingClose used by redEditCheck/redTaskFileImport/redUnrenderedProps/redMissingImport) may stay where they are.
- Behaviour byte-identical: every reason string, event detail, repaired source, and corpus decision unchanged. G1 gate count lines and red replay score line must equal the baseline in .harness/evidence/M63zzzzza-baseline.log exactly.
- Existing tests: only import-path edits (an import line's module path or the names moved between import lines). Note server/src/http/jobsOutOfTaskFault.test.ts does `import * as realShape from "../jobs/redTestShape"` and likely mocks that module: make sure whatever it mocks is still the code path it intercepts (if a mocked function moves, you may change only the import path/module it mocks, and the test must still exercise the same fault). If a test cannot keep passing with import-only edits, STOP and return BLOCKED naming the test — do not change an assertion.
- New test server/src/jobs/redRules.test.ts: ids unique; each decision is one of the four; detects and reason non-empty for every row; at least one row for each of redContent, redCrash, redPaths, redTestShape (T2 will extend this for the gate modules); and for each row a lookup through the table returns that row.
- Add a short header comment in redRules.ts saying it is the one place red-stage decisions are made (FR222) and how to add a row.

Relevant Files:
- server/src/jobs/redContent.ts, redCrash.ts, redPaths.ts, redTestShape.ts, taskRedGreen.ts, jobs.ts (only its imports from these four modules, lines ~25-47, and their uses), redReplay.ts, redEditCheck.ts, redTaskFileImport.ts, redMissingImport.ts, redUnrenderedProps.ts (importers)
- Importer list: every file under server/src importing "./redContent", "./redCrash", "./redPaths", "./redTestShape" or "../jobs/redTestShape" (grep them; ~40 files, mostly tests).
- server/src/jobs/gateCorpus.test.ts, server/fixtures/gate-corpus/README.md (read only)

Files Allowed To Change:
- server/src/jobs/redRules.ts (new), server/src/jobs/redRules.test.ts (new)
- server/src/jobs/redContent.ts, redCrash.ts, redPaths.ts, redTestShape.ts (reduce or delete)
- server/src/jobs/taskRedGreen.ts, server/src/jobs/jobs.ts, redReplay.ts, redEditCheck.ts, redTaskFileImport.ts, redMissingImport.ts, redUnrenderedProps.ts — import lines and the call sites of moved functions only
- existing test files under server/src/jobs/ and server/src/http/ — import lines only (and a vi/mock module path if a mocked module moved)
- server/fixtures/gate-corpus/README.md and collector scripts only if they import a moved module (import path only)

Constraints:
- Follow existing repository patterns (TypeScript, bun:test, FR comments). No new dependencies. Do not weaken tests. No behaviour change. Do not touch the .harness/ tree except you may READ .harness/evidence/M63zzzzza-baseline.log.

Tests:
G1, G2, G3, G4, G5, G6, G7, G8, G9 and TC from the rules file, each its own foreground call.

Return:
- Summary (the table shape, and the row list: id | module | decision)
- Files changed, and separately: every existing test file edited with the exact import lines before/after
- Tests run (per group exit + count lines; G1 gate count lines and replay score line verbatim, compared with the baseline log)
- Test result
- Unresolved issues (anything in the four modules you judged not a rule, and why)
