TASK M63zzzzzza-T2 — layScreenKit: lay the screen kit onto a feature branch as one server commit

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — new git/file/install module with merge rules; bounded, testable, no structural risk.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzza-rules.txt and follow it exactly.

Goal:
A new module server/src/jobs/screenKitLay.ts exporting

  export type ScreenKitResult =
    | { result: "present" }
    | { result: "set"; commit: string; files: string[]; kept: string[] }
    | { result: "failed"; reason: string; kept: string[] };
  export const SCREEN_KIT_COMMIT_MESSAGE = "Screen kit set up by the server";
  export const SCREEN_KIT_MARKER = "typescript-screen"; // package.json "kenCodeKit" value (see kits/typescript-screen/package.json)
  export async function layScreenKit(opts: {
    projectFolder: string;   // the project's own git folder
    branch: string;          // the feature branch (e.g. ken-code/feature-<id>), already created by createFeatureBranch
    kitDir?: string;         // default join(kitsDir(), "typescript-screen") — kitsDir() from ./createProject (KEN_CODE_KITS_DIR override)
    install?: (dir: string) => Promise<{ ok: true } | { ok: false; detail: string }>; // default: `bun install` in dir
  }): Promise<ScreenKitResult>

plus a small fixture layer server/fixtures/greeting-kits/typescript-screen/ and tests server/src/jobs/screenKitLay.test.ts.

Behaviour (FR242 (2)):
- Works on `branch`, never on the project folder's own checkout: the project's checked-out branch, HEAD, index and working tree must be unchanged afterwards (FR104). Use a temporary worktree of the branch (see withBranchCheckout / createFeatureBranch in server/src/jobs/worktree.ts; withBranchCheckout is --detach, so either add a worktree that checks out the branch itself, or commit detached and then move refs/heads/<branch> with `git update-ref` guarded by the old sha). Always remove the temp worktree (also on failure) and prune.
- If the branch's package.json has "kenCodeKit": "typescript-screen" → return { result: "present" }; no install, no commit.
- Otherwise, for every file in the kit layer folder (recursive; skip node_modules/.git if any):
  * package.json: merge — start from the project's package.json (create from the kit's if absent); add every kit dependencies / devDependencies / scripts entry the project does not have; where the project already has the same key its own value is kept; add "kenCodeKit": "typescript-screen". Keep the project's other fields and key order; write with 2-space indent + trailing newline.
  * tsconfig.json: if absent, copy the kit's. If present and plain JSON: add "DOM" to compilerOptions.lib when no entry equals "dom" case-insensitively (if lib absent, set it to the kit's lib), set compilerOptions.jsx to "react-jsx" when absent; keep every other option. If the project already has a different jsx value, keep it and list tsconfig.json in kept. If not plain JSON (comments etc.), leave byte-for-byte and list in kept.
  * any other file (bunfig.toml, test/happydom.ts, src/App.tsx, src/App.test.tsx, README.md, ...): copy when the project lacks it; when the project has it with different bytes, leave it byte-for-byte and list its relative path in kept; identical bytes → nothing.
- Then install in the temp worktree (opts.install, default runs `bun install` there with a timeout like createProject's step()). On failure return { result: "failed", reason, kept } with a plain reason in the createProject style, e.g. `Setting up the screen kit failed at bun install: <detail>`; nothing committed, branch ref unchanged.
- On success commit exactly the written kit files + package.json + tsconfig.json (if changed) + the lockfile (bun.lock, and bun.lockb if present) — never node_modules — as one commit with message SCREEN_KIT_COMMIT_MESSAGE using the server's identity (commitPaths in server/src/jobs/taskGuards.ts:153 or the same IDENTITY). Return { result: "set", commit: <sha>, files: <sorted relative paths committed>, kept }.

Fixture layer server/fixtures/greeting-kits/typescript-screen/: a small stand-in for kits/typescript-screen/ for the server's own tests: package.json = server/fixtures/greeting-kits/typescript/package.json's scripts/devDependencies plus "kenCodeKit": "typescript-screen" and at most one tiny extra exact-pinned dependency (or none — it must not force a heavy download); tsconfig.json with "DOM" in lib and jsx react-jsx; bunfig.toml with the preload; test/happydom.ts (may be a trivial file); src/App.tsx placeholder. Add one line to server/fixtures/greeting-kits/README.md naming it. It must not break server/src/jobs/greetingKitsFixture.test.ts (run it).

Relevant Requirements:
FR242 (2), AC241, FR104. Milestone criteria M63zzzzzza-AC2 (merge/commit parts), M63zzzzzza-AC3 (present / kept / failed parts).

Acceptance Criteria (tests in screenKitLay.test.ts, temp git projects in tmpdir with their own commits, feature branch made with createFeatureBranch):
- set: one new commit on the branch, message exactly "Screen kit set up by the server", parent = old branch tip; its files include the kit files, package.json, tsconfig.json and bun.lock; package.json has the kit's packages and marker and keeps a project-own script, dependency and field; tsconfig.json has DOM in lib, jsx react-jsx and keeps a project-own option (e.g. strict / outDir); no node_modules in the commit.
- project folder untouched: its HEAD sha, checked-out branch name, `git status --porcelain` output (include an uncommitted owner file before the call) are identical before and after.
- present: on a branch whose package.json has the marker → "present", branch tip unchanged, installer not called.
- kept: a project with its own src/App.tsx (different bytes) → that file is byte-for-byte unchanged on the branch and "src/App.tsx" is in kept.
- failed: an installer returning { ok: false, detail: "boom" } → result "failed", reason is plain and contains "bun install", branch tip unchanged, temp worktree gone (git worktree list shows only the project folder).
- at least one test uses the default installer (real `bun install`) against the fixture layer and shows bun.lock in the commit (packages may download from the normal registry).
- Red first: write tests, see them fail, then implement.

Relevant Files:
- server/src/jobs/createProject.ts (kitsDir 17-23, step() 78-84 failure text, install 127-128, commit 133-138)
- server/src/jobs/worktree.ts (createFeatureBranch ~50, withBranchCheckout ~63, run helper)
- server/src/jobs/taskGuards.ts (commitPaths ~153, IDENTITY, git helper)
- server/src/jobs/reactTsconfig.ts (existing plain-JSON tsconfig handling to reuse or mirror)
- kits/typescript-screen/ (the real layer: package.json marker "kenCodeKit")
- server/fixtures/greeting-kits/ (fixture kits), server/src/jobs/greetingKitsFixture.test.ts

Files Allowed To Change:
- server/src/jobs/screenKitLay.ts (new)
- server/src/jobs/screenKitLay.test.ts (new)
- server/fixtures/greeting-kits/typescript-screen/** (new)
- server/fixtures/greeting-kits/README.md (one added line)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour; nothing calls layScreenKit yet (T3 wires it).
- Do not introduce dependencies to the server.
- Do not weaken tests.
- Another worker is concurrently creating server/src/jobs/screenKit.ts and screenKit.test.ts; do not touch those. If typecheck fails only inside those files, report it, do not fix.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/screenKitLay.test.ts src/jobs/greetingKitsFixture.test.ts src/jobs/screenKitLayer.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Unresolved issues
