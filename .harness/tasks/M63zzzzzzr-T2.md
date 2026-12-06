TASK — M63zzzzzzr T2: phone job page shows an "Added automatically" line for auto-allowed packages

Tier: Cheap (haiku). Routing: { tier: Cheap, model: haiku, reason_code: BOUNDED_LOW_RISK, detail: "small pure helper with stated input/output plus one display line; settled server type" }

Goal:
The phone job page lists, under an "Added automatically" line, every package request whose decision kind is "auto_allowed", as "<package> <version>" in request order. `pendingPackage` keeps returning null for any decided request, including auto_allowed.

Relevant Requirements:
FR255 (3), (5) — .harness/requirements.md lines 5581-5604.

Acceptance Criteria:
- AC4: new exported pure helper in mobile/src/ui/jobsScreen.ts, `autoAddedPackages(job: JobView): string | null`, returning null when there are no auto_allowed requests, otherwise "Added automatically: left-pad 1.3.0, react 18.2.0" (comma-separated "<package> <version>" for every request in `job.package_requests` with `decision?.kind === "auto_allowed"`, in array order). Requests with decision allow / refuse / unanswered / null are not listed (owner-answered requests on older jobs show as today, i.e. unchanged).
- AC4: mobile/src/app/job/[id].tsx renders that string as one Text line (use the same `styles.line` / `look.textSecondary` style as the neighbouring package lines near line 691-710) when the helper returns non-null. It does not depend on `pendingPackage` (an auto_allowed job is never waiting).
- AC3 (phone part): `pendingPackage` returns null for a job whose last package request has decision `{ kind: "auto_allowed", at }` even if waiting_for were "package" — add a test; change pendingPackage only if the test fails (it should already pass because decision !== null).
- AC4 (progress list; added by the orchestrator after T1 verification found mobile/src/ui/jobProgress.ts:165 would render an auto_allowed decision as "left unanswered"): in mobile/src/ui/jobProgress.ts add an event case `package_auto_allowed` next to `package_allowed` (~line 117) returning withDetail("The package was added automatically", detail); include "package_auto_allowed" in the has(...) list at ~line 162; and at ~line 165 render decision kind "auto_allowed" as "added automatically" (keep "allowed" / "refused" / "left unanswered" for the others). Add tests in mobile/src/ui/jobProgress.test.ts for both the event line and the fallback line (new `it` cases only).
- Tests in mobile/src/ui/jobsScreen.test.ts (add new `it`/`test` cases next to the existing pendingPackage tests near line 610-625): helper returns null with no requests, null with only owner-answered requests, lists two auto_allowed in order while skipping an allow one; pendingPackage null for auto_allowed.

The server type is already updated: `JobPackageRequest.decision.kind` in shared/api.ts includes "auto_allowed".

Relevant Files:
- mobile/src/ui/jobsScreen.ts (pendingPackage ~line 389-402)
- mobile/src/app/job/[id].tsx (imports ~line 30-55, pendingPackage use ~300, package block ~691-710)
- mobile/src/ui/jobsScreen.test.ts (pendingPackage tests ~610-625, pkgReq() helper)
- mobile/src/app-routing/jobsScreens.structure.test.ts (lists helper names the page imports ~line 71; read it — if it requires every jobsScreen helper used by the page to be listed, you may ADD "autoAddedPackages" to that list only if the test fails without it; adding to a list is allowed, changing or removing any existing entry is not)
- shared/api.ts (JobPackageRequest; read only)

Files Allowed To Change:
- mobile/src/ui/jobsScreen.ts
- mobile/src/app/job/[id].tsx
- mobile/src/ui/jobsScreen.test.ts
- mobile/src/app-routing/jobsScreens.structure.test.ts (add-only, see above)
- mobile/src/ui/jobProgress.ts
- mobile/src/ui/jobProgress.test.ts (new tests only)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies.
- Do not weaken tests. Do not change or delete ANY existing `expect` line; only add new tests. If an existing expect line seems to need changing, stop and return BLOCKED naming file:line.
- Never git stash, never commit.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/ui/jobsScreen.test.ts src/app-routing/jobsScreens.structure.test.ts src/ui/jobProgress.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (pass/fail counts)
- Test result
- Unresolved issues
