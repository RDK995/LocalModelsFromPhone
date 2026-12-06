TASK M63zzzzm-T1 — Tier: Mid (sonnet). Routing: tier=Mid model=sonnet reason_code=ORDINARY_IMPLEMENTATION detail="new finder + bunfig.toml planner beside the existing preload planner; TOML-shape edge cases"

Goal:
In server/src/jobs/domTestPreload.ts, add (1) a Playwright spec finder and (2) a bunfig.toml planner/applier that keeps the found specs out of `bun test` via `[test] pathIgnorePatterns`, with new unit tests in a NEW file server/src/jobs/playwrightSpecs.test.ts. No jobs.ts change in this task (T2 wires it in).

Relevant Requirements:
FR209 (1), (2), (4)(a)-(d) and AC208 (a)-(d) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md — read FR209 at lines 4054-4086 and AC208 at lines 5788-5795 yourself.

Required interface (T2 depends on these exact names):
- `export function findPlaywrightSpecs(worktree: string): string[]` — walks the worktree (skipping `node_modules` and `.git` directories at any depth), keeps files whose base name matches `*.test.<ext>` or `*.spec.<ext>` with ext in ts, tsx, js, jsx, mts, cts, mjs, cjs, and whose source imports `@playwright/test` or a sub-path of it (`@playwright/test/...`), using the existing shared matcher `importsSpecifier` (with a new `isPlaywrightSpecifier`), so mentions in comments or strings do not count. Returns worktree-relative paths with forward slashes, sorted. Unreadable files are skipped. Pure apart from reading.
- `export type PlaywrightIgnoreResult = { kind: "none" } | { kind: "set"; paths: string[] } | { kind: "unchanged" } | { kind: "not_set"; reason: string };`
- `export function setPlaywrightSpecsIgnored(worktree: string): PlaywrightIgnoreResult` — `none` when findPlaywrightSpecs returns nothing (nothing written, bunfig.toml not even created). Otherwise plans bunfig.toml from its text (null when missing) and: missing file -> write `[test]\npathIgnorePatterns = ["<p1>", "<p2>"]\n`; no [test] table -> append a `[test]` table like planBunfig does; [test] with no pathIgnorePatterns line -> insert `pathIgnorePatterns = [...]` right after the `[test]` header; existing one-line pathIgnorePatterns list -> add each path not already listed (exact string match, also treat a leading "./" as the same path) at the end, keeping existing entries, quoting style of new entries `"..."`, and any trailing comment. `set.paths` = the paths newly added (in order). Everything already listed -> `unchanged`, nothing written. The existing `preload` line and every other line are kept byte-for-byte.
- Unhandled shapes -> `not_set` with a reason, writing nothing: top-level dotted `test.` keys (reuse the existing reason text "bunfig.toml sets test options with dotted keys (test.preload ...)"), more than one `[test]` table (reuse "bunfig.toml has more than one [test] table"), a `pathIgnorePatterns` that is not a plain one-line list (new reason: "bunfig.toml's [test] pathIgnorePatterns is not a plain one-line list"), unreadable file ("bunfig.toml cannot be read"). Share the dotted-key/two-table checks with planBunfig if you can do it without changing planBunfig's behaviour; otherwise duplicate them.

Acceptance Criteria (covered by tests in server/src/jobs/playwrightSpecs.test.ts, temp dirs under os.tmpdir()):
- (a) A worktree with `tests/e2e.spec.ts` (`import { test } from "@playwright/test"; test.describe("x", () => {});`), a stub package `node_modules/@playwright/test` (package.json + index.js whose top level throws an Error, so running the spec under bun fails), an ordinary `src/sum.test.tsx` using `bun:test` that passes, and a bunfig.toml `[test]\npreload = ["./test/happydom.ts"]\n` with that preload file present (it can be a no-op file): BEFORE set-up, `bun test` run in that worktree (Bun.spawnSync / spawn with cwd = worktree, foreground, timeout) exits non-zero; AFTER setPlaywrightSpecsIgnored returns `{kind:"set", paths:["tests/e2e.spec.ts"]}`, `bun test` in that worktree exits 0 and its output names src/sum.test.tsx and not tests/e2e.spec.ts; bunfig.toml still holds the preload entry and now lists the spec in [test] pathIgnorePatterns.
- (b) A spec that names "@playwright/test" only in a comment and only in a string (e.g. `const s = "@playwright/test";`) is not found and gets `none`; files in node_modules and .git that import it are not found; a `*.spec.ts` importing `@playwright/test/reporter` is found.
- (c) A second setPlaywrightSpecsIgnored on the same worktree returns `unchanged` and leaves bunfig.toml byte-identical (and its mtime/contents unwritten — checking contents is enough).
- (d) Each unhandled shape (dotted `test.preload` key at top level; two `[test]` tables; a multi-line `pathIgnorePatterns = [\n "a",\n]`) returns `not_set` with its reason and leaves bunfig.toml byte-identical; a worktree with no Playwright spec returns `none` and no bunfig.toml is created.
- Existing pathIgnorePatterns entries are kept and a path already listed (incl. "./tests/e2e.spec.ts") is not added again.
- Existing tests unchanged: `bun test src/jobs/domTestPreload.test.ts` still passes; planBunfig/setDomTestPreload/setJestDomPreload/setJestDomTypes behaviour unchanged.

Relevant Files:
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/domTestPreload.ts (planBunfig lines 37-87, tokenize/importsSpecifier lines 185-276)
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/domTestPreload.test.ts (style reference; do NOT edit)

Files Allowed To Change:
- server/src/jobs/domTestPreload.ts
- server/src/jobs/playwrightSpecs.test.ts (new)

Constraints:
- Follow existing repository patterns (doc comments citing FR209, like the file's existing FR184/FR203 comments).
- Do not change unrelated behaviour. Do not introduce dependencies (the Playwright stub lives only in the temp worktree).
- Do not weaken tests; do not edit any existing test file.
- Session hard rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzm-rules.txt and obey every line.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/playwrightSpecs.test.ts src/jobs/domTestPreload.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
