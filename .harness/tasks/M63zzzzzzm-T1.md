TASK (M63zzzzzzm T1, Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION: new preload setter on an existing mechanism plus a real two-file bun test fixture)

Goal:
Add a server-owned Testing Library cleanup preload to server/src/jobs/domTestPreload.ts and prove (unit + real `bun test` fixture) that it fixes renders piling up across test files.

Relevant Requirements:
.harness/requirements.md FR250 (line 5365 to ~5410), parts (1) and (4); AC249 (line 7369). Milestone: .harness/milestones.md "## M63zzzzzzm" Outcome, criteria AC1 and AC2.

Design:
- New exports in domTestPreload.ts:
  RTL_CLEANUP_PRELOAD_FILE = "test/rtl-cleanup.ts"
  RTL_CLEANUP_PRELOAD_SOURCE = 'import { afterEach } from "bun:test";\nimport { cleanup } from "@testing-library/react";\n\nafterEach(() => {\n  cleanup();\n});\n'
  setRtlCleanupPreload(worktree: string): DomTestPreloadResult — built on the existing applyPreload / PreloadSpec, spec { entry: "./test/rtl-cleanup.ts", accepted: ["./test/rtl-cleanup.ts", "test/rtl-cleanup.ts"], after: ACCEPTED_ENTRIES } (inserted right after the happydom entry when present, else at the end — same as JEST_DOM_SPEC). Writes the file only when missing; refuses the same bunfig shapes (writing nothing).
- setDomTestPreload, setJestDomPreload and planBunfig's behaviour for them stay byte-for-byte the same. Update the header doc comment with an FR250 (1) line.
- Do NOT touch jobs.ts or anything else (wiring is a later task).

Acceptance Criteria:
- M63zzzzzzm-AC1 (new file server/src/jobs/rtlCleanupPreload.test.ts): on a bunfig.toml of exactly '[test]\npreload = ["./test/happydom.ts"]\n' setRtlCleanupPreload returns { kind: "set", set: ["bunfig.toml", "test/rtl-cleanup.ts"] }, bunfig becomes '[test]\npreload = ["./test/happydom.ts", "./test/rtl-cleanup.ts"]\n' and test/rtl-cleanup.ts equals RTL_CLEANUP_PRELOAD_SOURCE; a second call returns { kind: "unchanged" }; with an existing entry in either spelling ("./test/rtl-cleanup.ts" or "test/rtl-cleanup.ts") bunfig is unchanged; with happydom and jest-dom entries the new entry lands right after happydom; each refused shape (dotted test.preload top-level key, two [test] tables, a multi-line preload list) returns not_set and writes nothing (no bunfig change, no test/rtl-cleanup.ts); and a regression check that setDomTestPreload and setJestDomPreload on a fresh worktree give the same results/content as before (compare with the existing exact expectations used in domTestPreload.test.ts / jestDomMatchers.test.ts).
- M63zzzzzzm-AC2 (new file server/src/jobs/rtlCleanupFixture.test.ts): a temp project (package.json {"name":"fixture","type":"module"}, a tsconfig with jsx react-jsx if needed, node_modules symlinked to server/node_modules as domTestPreload.test.ts ~line 218 does) with src/A.test.tsx that renders one component once (e.g. <p>hello</p>) using @testing-library/react, and src/B.test.tsx with two tests that each render a <button>Go</button> component and call screen.getByRole("button"). With only setDomTestPreload applied, plain `bun test` (Bun.spawnSync([process.execPath, "test"], { cwd, timeout })) exits non-zero and its output contains "multiple elements" (or "Found multiple elements with the role"); after setRtlCleanupPreload(dir) the same plain `bun test` exits 0 with "0 fail". If the fixture does NOT fail without the cleanup preload (i.e. the bug cannot be reproduced in this shape), try the file-order variants (A must be the first file bun loads); if it still cannot be reproduced, STOP and return FAIL with the outputs — do not weaken the test.
- Red first: write both test files before implementing; run them and save the failing output to .harness/evidence/M63zzzzzzm-T1-red.log.

Relevant Files:
- server/src/jobs/domTestPreload.ts (applyPreload ~95, JEST_DOM_SPEC ~121)
- server/src/jobs/domTestPreload.test.ts, server/src/jobs/jestDomMatchers.test.ts (patterns; must pass unchanged)

Files Allowed To Change:
- server/src/jobs/domTestPreload.ts
- server/src/jobs/rtlCleanupPreload.test.ts (new)
- server/src/jobs/rtlCleanupFixture.test.ts (new)
- .harness/evidence/M63zzzzzzm-T1-red.log (new)

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzm-rules.txt and follow every line.

Tests:
cd server && bun test src/jobs/rtlCleanupPreload.test.ts src/jobs/rtlCleanupFixture.test.ts src/jobs/domTestPreload.test.ts src/jobs/jestDomMatchers.test.ts && bun run typecheck

Return:
- Result (PASS/FAIL/BLOCKED), Summary, Files changed, Tests run, Test result (pass/fail counts), Red evidence, Unresolved issues
