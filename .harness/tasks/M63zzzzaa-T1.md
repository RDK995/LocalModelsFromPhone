TASK M63zzzzaa-T1 — the pure path tidier projectPath.ts with its table-driven test; commit-ready 9hursh fixtures

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — a small isolated pure function with stated inputs and outputs (FR196 (1)) and a table test that settles it; no caller changes in this task.

Goal:
Create server/src/jobs/projectPath.ts, a pure module (no file system, no mutation, no imports beyond node:path's posix if you want it) exporting projectPath, samePath and canonicalFiles exactly as FR196 (1) describes, plus server/src/jobs/projectPath.test.ts, a table-driven bun test over every spelling in FR196 (5). No other source file changes in this task.

Relevant Requirements:
FR196 (1) and (5) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (search "- [FR196]"; read items (1) and (5) in full). Criterion M63zzzza-AC1 in .harness/milestones.md (search "M63zzzza-AC1").

Interface (decided; later tasks call these exactly):
```ts
export type ProjectPathTidy = "dot_slash" | "root_slash" | "collapsed" | "from_base" | "under_root";
export type ProjectPathRefusal = "climbs_out" | "absolute_outside" | "empty" | "not_a_path";
export type ProjectPathOptions = { base?: string; fromBase?: "dotted" | "dotted_or_bare"; projectRoot?: string };
export type ProjectPathResult =
  | { ok: true; path: string; tidied: ProjectPathTidy[] }
  | { ok: false; kind: ProjectPathRefusal; raw: string };
export function projectPath(raw: string, opts?: ProjectPathOptions): ProjectPathResult;
export function samePath(a: string, b: string, opts?: ProjectPathOptions): boolean; // both ok and equal paths
export function canonicalFiles(list: readonly string[], opts?: ProjectPathOptions): { files: string[]; refused: { raw: string; kind: ProjectPathRefusal }[] };
// files: tidied, first-seen order kept, repeats (after tidying) dropped; refused: the not-ok entries in order
```

Rules (FR196 (1), in order):
1. trim; blank -> empty. A backslash, NUL or newline anywhere -> not_a_path (so `C:\x` is not_a_path? NO — see below: a drive letter is absolute_outside; check the drive-letter pattern `^[A-Za-z]:[\\/]` BEFORE the backslash rule).
2. `~` or `~/...` -> absolute_outside. Drive letter (`^[A-Za-z]:[\\/]`) -> absolute_outside.
3. Absolute (leading "/"): if projectRoot is given and the path equals projectRoot or starts with projectRoot + "/" -> strip it (tidied `under_root`); the project root itself -> empty. Otherwise if its first segment is a system top folder (Users, home, tmp, var, etc, usr, private, opt, System, Volumes, Library, Applications, bin, sbin, dev, proc, root, mnt) -> absolute_outside. Otherwise read web-root style: drop the leading slash(es) (tidied `root_slash`), so `/src/main.tsx` is `src/main.tsx`.
4. With `base` (a project-relative folder; "" or "." means the root) and fromBase "dotted": a path starting with `./` or `../` is joined to base (tidied `from_base`). With "dotted_or_bare": also a bare name with no "/" is joined to base (tidied `from_base`). Without base/fromBase, a leading `./` is just dropped (tidied `dot_slash`) and a leading `../` climbs from the root.
5. Collapse: drop "." segments and empty segments (repeated "/"), resolve ".." (tidied `collapsed` when a ".." or inner "." / "//" was removed; dropping only leading "./" is `dot_slash`), drop a trailing "/" (also tidied `collapsed`). A ".." that goes above the project root -> climbs_out. Result "" -> empty.
6. Never silently fix a path that leaves the project: those are refusals, reported with `raw` = the original input.
`tidied` lists each kind once, in the order applied; an already-canonical input has `tidied: []`.

Acceptance Criteria (M63zzzza-AC1 — the table must include at least these rows, each asserting the full result):
- `/src/main.tsx`, `./src/main.tsx`, `src/main.tsx` -> ok path `src/main.tsx` (tidied root_slash / dot_slash / [] respectively)
- `./App.css` with { base: "src", fromBase: "dotted" } -> `src/App.css` (from_base); bare `App.css` with { base: "src", fromBase: "dotted_or_bare" } -> `src/App.css`; bare `App.css` with fromBase "dotted" -> `App.css` (not joined); `index.html` with base "" and "dotted_or_bare" -> `index.html`
- `../vite.config.ts` with { base: "", fromBase: "dotted" } -> climbs_out; `../vite.config.ts` with no options -> climbs_out
- `/Users/ryankenny/.phone-models-test/worktrees/abc/vite.config.ts` with { projectRoot: "/Users/ryankenny/.phone-models-test/worktrees/abc" } -> `vite.config.ts` (under_root); the same path without projectRoot -> absolute_outside
- `./+page.svelte` and `+page.svelte` (base "src/routes", dotted_or_bare) -> `src/routes/+page.svelte`; `./main` (base "src", dotted) -> `src/main` (no extension added)
- `././src/a.ts` -> `src/a.ts`; `src/lib/../a.ts` -> `src/a.ts` (collapsed); `src/` -> `src`
- `.` -> empty; `""` and `"   "` -> empty; `~/x` -> absolute_outside; `C:\x` (the JS string "C:\\x") -> absolute_outside; `/etc/passwd` -> absolute_outside; `a\b` -> not_a_path; `a\nb` -> not_a_path
- `@vitejs/plugin-react` -> ok path `@vitejs/plugin-react` (returned as a path)
- samePath("/src/main.tsx", "./src/main.tsx") is true; samePath("src/a.ts", "src/b.ts") false; samePath with a refused side is false
- canonicalFiles(["./a.ts", "a.ts", "/src/main.tsx", "../x", "b.ts"]) -> files ["a.ts", "src/main.tsx", "b.ts"], refused [{ raw: "../x", kind: "climbs_out" }]
- Write the test red first (run it, see it fail because the module is missing), then implement.

Untracked fixtures (do not edit their content): these six files exist untracked and are committed with this task by the orchestrator; just confirm they exist and parse as JSON (a short test in projectPath.test.ts is NOT needed; report their presence in Summary):
- server/fixtures/plan-replies/replies/2026-11-10T10-31-13-818Z-9hursh__f88d18c6__plan-1.json
- server/fixtures/plan-replies/replies/2026-11-10T10-31-13-818Z-9hursh__f88d18c6__split-1.json
- server/fixtures/plan-replies/replies/2026-11-10T10-31-13-818Z-9hursh__f88d18c6__split-2.json
- server/fixtures/red-tests/tests/2026-11-10T10-31-13-818Z-9hursh__f88d18c6__t1-a1.json
- server/fixtures/red-tests/tests/2026-11-10T10-31-13-818Z-9hursh__f88d18c6__t1-a2.json
- server/fixtures/red-tests/tests/2026-11-10T10-31-13-818Z-9hursh__f88d18c6__t1-a3.json

Relevant Files:
- server/src/jobs/redTestShape.ts (lines ~25-50: withoutDotSlash and resolveSpecifier, for the house style only; do NOT change it)
- server/src/jobs/taskPlanScenarioFiles.ts (~line 15: stripDotSlash, style only; do NOT change it)
- any small existing server/src/jobs/*.test.ts for bun:test import style

Files Allowed To Change:
- server/src/jobs/projectPath.ts (new)
- server/src/jobs/projectPath.test.ts (new)

Constraints:
- Follow existing repository patterns (TypeScript, bun:test `import { describe, expect, test } from "bun:test"`). No new dependencies. Do not edit any existing file.
- Never push, never switch branches, never commit, never git stash / reset --hard / checkout -- / restore / clean. No shell polling loops; run commands once in the foreground. Do not start any server. Never copy tokens into any file or output.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/projectPath.test.ts && bun run typecheck

Return:
- Summary (include the fixture presence check)
- Files changed
- Tests run
- Test result
- Unresolved issues
