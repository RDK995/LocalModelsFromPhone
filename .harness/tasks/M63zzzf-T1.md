TASK M63zzzf-T1 — pure lockfile-sync helper: did the dependency sections change, and which commands check / sync the lockfile

Tier: Cheap (haiku). Routing: tier cheap, model haiku, reason_code BOUNDED_LOW_RISK — a small isolated pure module with stated inputs and outputs and named unit tests; no wiring into the job runner (that is T2/T3).

Goal:
Create server/src/jobs/lockfileSync.ts exporting exactly this interface (later tasks depend on these names and shapes):

```ts
export type LockLanguage = "typescript" | "python";
/** The manifest whose dependency sections are watched: "package.json" (typescript) / "pyproject.toml" (python). */
export function manifestFile(language: LockLanguage): string;
/** Paths that count as "the lockfile changed": typescript ["bun.lock", "bun.lockb"]; python ["uv.lock"]. */
export function lockFiles(language: LockLanguage): string[];
/** The lockfile a successful sync adds to the commit: "bun.lock" / "uv.lock". */
export function lockfileToCommit(language: LockLanguage): string;
/** True when the manifest's dependency sections differ between `before` (HEAD's copy, null when absent) and `after` (worktree copy, null when absent). */
export function dependencySectionsChanged(language: LockLanguage, before: string | null, after: string | null): boolean;
/** typescript ["bun","install","--frozen-lockfile"]; python ["uv","lock","--check"]. */
export function frozenCheckArgv(language: LockLanguage): string[];
/** typescript [["bun","install"]]; python [["uv","lock"],["uv","sync"]] (run in order, stop at the first failure). */
export function syncArgvs(language: LockLanguage): string[][];
```

dependencySectionsChanged rules:
- TypeScript: sections are `dependencies`, `devDependencies`, `optionalDependencies`, `peerDependencies`. A null file, or a missing section, counts as an empty object. Parse each side with JSON.parse; if either non-null side does not parse, return true (let the frozen check decide). Compare each section by a canonical form (keys sorted) so key order alone is not a change. Changes to `scripts`, `name`, `version` or any other field are NOT a change.
- Python (no TOML library exists in the repo and none may be added; write a small line scanner): the watched content is (a) inside the `[project]` table, the `dependencies = [...]` array assignment (may span several lines; follow brackets until the closing `]`, ignoring brackets inside quoted strings) and an inline `optional-dependencies = ...` assignment if present; (b) the whole `[project.optional-dependencies]` table; (c) the whole `[dependency-groups]` table (and any table whose header starts with `dependency-groups.` or `project.optional-dependencies.`). A table runs until the next line that is a `[...]` header. Normalise by trimming each line and dropping blank lines and full-line `#` comments, then compare the two sides' normalised text. A null file is empty. Changing `name`, `version`, `[tool.*]` or other keys is NOT a change.

Relevant Requirements:
FR176 (1); AC175 (a), (c), (e). .harness/requirements.md lines 2780-2813 and 4217-4226.

Acceptance Criteria:
- M63zzzf-AC1: The pure helper says dependency sections changed for an added or changed entry in dependencies, devDependencies, optionalDependencies or peerDependencies (and the Python [project].dependencies, [project].optional-dependencies, [dependency-groups]) and not for a scripts-only or name-only change; it returns `bun install --frozen-lockfile` / `uv lock --check` as the frozen check and `bun install` / `uv lock`, `uv sync` as the sync (AC175 (a), (c), (e), FR176 (1)).

Unit tests required in server/src/jobs/lockfileSync.test.ts (bun:test; name each test with "M63zzzf-AC1"):
- TS: added entry in each of the four sections -> true (one test per section, or one table test covering all four); changed version of an existing dependency -> true; scripts-only change -> false; name-only change -> false; same deps in different key order -> false; before null and after with dependencies -> true; before null and after with no dependency sections -> false; unparsable after -> true.
- Python: added entry to multi-line [project].dependencies -> true; added entry in [project.optional-dependencies] -> true; added entry in [dependency-groups] -> true; name-only change -> false; [tool.x] change -> false; comment/blank-line-only change inside dependencies -> false.
- frozenCheckArgv / syncArgvs / manifestFile / lockFiles / lockfileToCommit return exactly the values above for both languages.

Relevant Files:
- server/src/jobs/packageInstall.ts (style reference: MANIFEST_FILES, InstallRunner; do not change it)

Files Allowed To Change:
- server/src/jobs/lockfileSync.ts (new)
- server/src/jobs/lockfileSync.test.ts (new)

Constraints:
- Red -> Green -> Refactor: write the test file first, see it fail (module missing / wrong results), then implement.
- Pure module: no I/O, no process spawning, no imports outside the standard library / TypeScript types. No new dependencies.
- Do not change any existing file. Do not weaken tests. Never git stash/reset --hard/checkout -- <path>/restore/clean. Do not commit. Do not touch .harness/. Never push. Never contact 127.0.0.1:7789; never use launchctl. Never copy tokens anywhere.
- Run tests in the foreground; never background a command; no polling loops.

Tests (run from server/, foreground):
cd server && bun test src/jobs/lockfileSync.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts)
- Unresolved issues
