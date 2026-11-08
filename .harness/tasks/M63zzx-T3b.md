TASK M63zzx-T3b — apply the saved fixture patch and change the two owner-approved expect lines from 2 to 1

Tier: Cheap (haiku). Routing: tier=Cheap model=haiku reason_code=BOUNDED_LOW_RISK detail="apply a saved, verified patch (git apply --check passes) plus two literal number changes the owner approved; oracle is one test file"

Background (do not re-investigate): since commit 9872f3f3 the server always runs with the check menu on, so a job is approved once, not twice. The owner decided on 2026-11-08: "Change the test (Recommended)" — the two numbers go from 2 to 1. A fixture-only patch that makes 7 of 8 tests pass already exists.

Goal:
All 8 tests in server/scripts/e2e-runner.test.ts pass, with exactly two expect lines changed (the owner-approved ones below) and no other expect line changed or removed.

Steps:
1. From the repo root /Users/ryankenny/Projects/CodingHarnessv2 run: `git apply .harness/evidence/M63zzx/T3-partial.patch` (do not edit the patch).
2. In server/scripts/e2e-runner.test.ts change exactly these two lines (line numbers as of HEAD b9c20a45, before the patch; after the patch they move up by 8):
   - HEAD :169 `expect(posts.filter((p) => p === "/v1/jobs/{id}/approve").length).toBe(2); // the first checks, then the FR131 rewrite`
     → `expect(posts.filter((p) => p === "/v1/jobs/{id}/approve").length).toBe(1); // one approval: a check menu job never runs out of steps (FR164), so there is no FR131 rewrite`
   - HEAD :191 `expect(last?.n).toBe(2);` → `expect(last?.n).toBe(1);`
   - Also update the comment line HEAD :185 `// AC5: the job's last approved proposal is the FR131 rewrite, proposal 2.` to `// AC5: the job's last approved proposal is proposal 1 (check menu on, FR164: no FR131 rewrite).` and, in the file header comment at :12, replace `(with one FR131 rewrite)` with `(one approval; the check menu is on)`. Comments only.
   - Do NOT change :192 (`["Shout loudly at Ann"]`) or any other expect line.
3. Run the Tests below.

Relevant Requirements: FR168 (3), AC167 (e); milestone M63zzx-AC1, AC3, AC4 (AC4's no-expect-change rule has an owner-approved exception for exactly these two lines).

Acceptance Criteria:
- `cd server && bun test scripts/e2e-runner.test.ts` → 8 pass, 0 fail.
- `git diff b9c20a45 -- server/scripts/e2e-runner.test.ts | grep -E '^[-+].*expect\('` prints exactly 4 lines: the two old lines above (with `-`) and the two new ones (with `+`), nothing else.
- `cd server && bun run typecheck` exits 0.

Relevant Files:
- server/scripts/e2e-runner.test.ts
- .harness/evidence/M63zzx/T3-partial.patch (read only)

Files Allowed To Change:
- server/scripts/e2e-runner.test.ts

Constraints:
- Production code is off limits. No .skip/.todo. No expect line other than the two above may change.
- Run tests in the foreground only; never background; never the whole suite. Never contact 127.0.0.1:7789, never start the fix-loop driver, never stop pid 3933.
- Do not touch the untracked server/scripts/e2e-runner-package.test.ts or anything under .harness/ except what you are told to read.
- Do not commit, stash, checkout or reset.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-runner.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
