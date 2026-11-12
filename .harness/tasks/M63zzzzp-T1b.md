TASK M63zzzzp-T1b — two added unit tests: importsCorrected order and the rewritten specifier not offered to correctMissingImports (FR212 (1))

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — tests written from assertions this packet states.

Read first: .harness/tasks/_M63zzzzp-rules.txt (session hard rules; obey all).

Context: T1 (commit 7dff8a3e) added server/src/jobs/redTaskFileImport.ts and wired it into redContentCheck
(server/src/jobs/redContent.ts) before correctMissingImports, with importsCorrected = [...task-file corrections, ...missing-import
corrections]. Another worker is concurrently editing server/src/jobs/taskRedGreen.ts and adding server/src/http/jobsRedTaskFileImport.test.ts;
do not touch those.

Goal: APPEND (do not modify existing lines of) server/src/jobs/redTaskFileImport.test.ts with a new describe block holding two tests,
calling redContentCheck directly:
1. Order: testFile "src/index.test.ts", taskFiles ["src/index.ts","package.json"], exists = () => false, existingFiles =
   Map { "src/countWords.ts" => "export function countWords(s: string): number { return 0; }\n" }, source:
   `import { expect, test } from "bun:test";\nimport { countWords } from "../index";\nimport { countWords as cw } from "./lib/words";\ntest("x", () => { expect(countWords("a")).toBe(cw("a")); });\n`
   Wait: "./lib/words" has names [countWords], exported only by src/countWords.ts, and its last segment "words" matches no task code
   file base name ("index"), so T1's step leaves it and correctMissingImports rewrites it to "./countWords".
   Assert importsCorrected toEqual [{ before: "../index", after: "./index" }, { before: "./lib/words", after: "./countWords" }]
   (task-file correction first). If the received value differs, do NOT change the implementation: report it verbatim and return FAIL.
2. Not offered: same inputs but source with only `import { countWords } from "../index";` and a test using it, with existingFiles
   Map { "src/countWords.ts" => "export function countWords..." } — assert importsCorrected toEqual exactly
   [{ before: "../index", after: "./index" }] (length 1; no second entry rewriting "./index" to "./countWords") and the result source
   contains `from "./index"` and not `./countWords`.

Acceptance Criteria:
- Both tests added and pass; no existing line of the file changed (git diff shows only added lines).

Files Allowed To Change:
- server/src/jobs/redTaskFileImport.test.ts (append only)

Tests:
- cd server && bun test src/jobs/redTaskFileImport.test.ts src/jobs/redMissingImport.test.ts
- cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
- cd server && bun run typecheck

Return:
- the worker Return contract. Write test output to .harness/evidence/M63zzzzp-T1b-worker.log.
