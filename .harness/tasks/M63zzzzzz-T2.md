TASK M63zzzzzz-T2 — the server test that keeps the screen kit layer in step with the base kit

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — a new test file written from the assertions stated below, against files that already exist.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzz-rules.txt and follow it exactly.

Goal:
A new bun:test file server/src/jobs/screenKitLayer.test.ts that reads kits/typescript/ and kits/typescript-screen/ from the repository (path from import.meta.dir, e.g. join(import.meta.dir, "../../../kits")) and fails if the screen layer drifts from the base kit.

Relevant Requirements:
FR242 (1), AC241 (see rules file for line ranges). Milestone criterion M63zzzzzz-AC3.

Acceptance Criteria (each its own test() or clearly separate expect):
- Every key/value in base package.json "scripts" appears in the layer's "scripts" with the same value.
- Every base "dependencies" and "devDependencies" entry appears in the layer (in dependencies or devDependencies) with the same version.
- The layer has react, react-dom, @types/react, @types/react-dom, @happy-dom/global-registrator and @testing-library/react.
- Every version in the layer's dependencies and devDependencies is an exact pin: matches /^\d+\.\d+\.\d+$/ (no ^, ~, *, latest, ranges, tags).
- The layer package.json has "kenCodeKit" === "typescript-screen".
- Layer tsconfig.json: compilerOptions.lib contains "DOM" (case-insensitive) and "ES2022"; compilerOptions.jsx === "react-jsx"; every other base compilerOptions key is present with the same value (lib excluded); every base "include" entry is kept.
- Files present in the layer: package.json, tsconfig.json, bunfig.toml, test/happydom.ts, src/App.tsx, src/App.test.tsx, README.md; and kits/typescript-screen.proof.sh exists.
- bunfig.toml contains the preload entry "./test/happydom.ts" (import PRELOAD_ENTRY-equivalent value; DOM_TEST_PRELOAD_FILE / DOM_TEST_PRELOAD_SOURCE are exported from ./domTestPreload — test/happydom.ts content equals DOM_TEST_PRELOAD_SOURCE).
- README.md mentions "kenCodeKit" and "typescript-screen".
- Red first: before writing the assertions fully, show one assertion failing against a deliberately wrong expectation is NOT needed; instead confirm the test fails if pointed at the base kit dir instead of the layer (e.g. run once with the layer path swapped locally, then restore) and report that you did.

Relevant Files:
- kits/typescript/package.json, kits/typescript/tsconfig.json
- kits/typescript-screen/ (all files)
- server/src/jobs/domTestPreload.ts (exports DOM_TEST_PRELOAD_FILE, DOM_TEST_PRELOAD_SOURCE)
- server/src/jobs/greetingKitsFixture.test.ts (existing style of a test that reads kits/)

Files Allowed To Change:
- server/src/jobs/screenKitLayer.test.ts (new)

Constraints:
- Follow existing repository patterns (look at greetingKitsFixture.test.ts for how kits are located and read).
- Do not change any other file. If the layer files fail an assertion stated above, do NOT edit the kit; return FAIL naming the file and the mismatch.
- Do not weaken tests. tsconfig.json files are plain JSON (no comments) — JSON.parse is fine.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/screenKitLayer.test.ts src/jobs/greetingKitsFixture.test.ts src/http/projectsCreate.test.ts src/http/projectsCreateEmpty.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Unresolved issues
