TASK — M63zzr T2: a menu job keeps only the saved feature checks that are on the menu; the others are dropped with `feature_check_not_on_menu`

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — a bounded change in the job proposal stage of server/src/jobs/jobs.ts with a stated oracle (tests through the job/feature API).

Repository: /Users/ryankenny/Projects/CodingHarnessv2 (server code in server/; run commands from server/). Branch m63zzr-feature-checks-menu. Do NOT commit; the orchestrator commits. T1 of this milestone (already committed) made the feature checks calls pick from the menu and moved `checkMenuBlock` into server/src/jobs/checkMenu.ts.

Goal:
For a menu job (`this.isMenuJob(job)`, server/src/jobs/jobs.ts ~line 743) made from a feature, the per-job feature checks put into its proposal (FR125/FR157: `putInFeatureChecks` at jobs.ts ~4002, the put-in count at ~4019, the schema room at ~4598-4602, and every other place that reads `job.feature_checks` for the put-in) hold only checks that are on the menu. A saved feature check that is not on the menu (it holds a `new_step`, a phrase that is neither a menu phrase nor an offered project library phrase from `offeredPhrases`, or a menu step whose blanks break the rules) is not put in: it is dropped once, with one `feature_check_not_on_menu` job event per dropped check naming the check (its scenario name) and the reason given by `checkMenuProposal`. Decided design: at the start of a menu job's proposal stage (where `menuOffer` is computed, ~line 3912), before the first proposal request, check each of `job.feature_checks` on its own with `checkMenuProposal({ feature: <any title>, scenarios: [check] }, { menu, library, commands: project.commands ?? TYPESCRIPT_COMMANDS, maxScenarios: 1, minScenarios: 1 })`; when any fails, persist the job with `feature_checks` set to the kept ones (in order) and push the events (follow how `check_menu_not_available` is pushed, ~3914-3915), so every later reader of `job.feature_checks` (put-in, put-in count, schema room, FR131 rewritable count) agrees. When none is kept, the job proceeds as a job with no feature checks. A non-menu job (checkMenu off, or Python) is untouched.

Relevant Requirements:
- .harness/requirements.md lines 2434-2449 (FR164 (1), last sentence: "A saved feature check that holds a step outside the menu (saved before the switch) is not put into a menu job: it is dropped with a `feature_check_not_on_menu` event naming it."); FR163 (3) at 2368-2433; FR125 at 1424-1435; FR157 at 2179-2211; AC162 at 3839-3844.
- Milestone: .harness/milestones.md "## M63zzr", criterion M63zzr-AC1 ("the feature checks put into a menu job hold only menu or project library steps, and a saved feature check holding an off-menu step is dropped with a `feature_check_not_on_menu` event").

Acceptance Criteria:
- New test file server/src/http/featureChecksPutInMenu.test.ts, written red first, modelled on server/src/http/featureChecksPutIn.test.ts and server/src/http/jobsCheckMenu.test.ts (scripted model, `checkMenu: true`, TypeScript project), shows through the job/feature API:
  (a) a menu job with two saved feature checks, one of menu picks and one holding a `new_step`: the job's events hold exactly one `feature_check_not_on_menu` event naming the new_step check; the first proposal request's schema leaves room for MAX_SCENARIOS - 1 own scenarios (maxItems 2), and the accepted proposal starts with the kept menu check only;
  (b) a saved check using an off-menu phrase that is not a library phrase is dropped the same way, with the reason in the event;
  (c) when every saved check is dropped, the proposal request's schema has the no-put-in form (maxItems 3, minItems 1) and the job proceeds;
  (d) with `checkMenu` off, the same saved new_step check is put in as today and no `feature_check_not_on_menu` event appears.
- Existing tests' assertions unchanged (no existing test file changed).
- `bun run typecheck` passes.

Relevant Files:
- server/src/jobs/jobs.ts: menuOf/isMenuJob ~733-746; proposal stage ~3900-4080 (menuOffer ~3912, check_menu_not_available ~3914, putInFeatureChecks ~4002, putIn count ~4019, check_menu_gaps ~4075); proposalRequest ~4500-4605
- server/src/jobs/featureJobChecks.ts (putInFeatureChecks)
- server/src/jobs/checkMenu.ts (offeredPhrases, checkMenuProposal)
- Tests to model on: server/src/http/featureChecksPutIn.test.ts, server/src/http/jobsCheckMenu.test.ts, server/src/jobs/featureJobChecks.test.ts

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/featureJobChecks.ts (only if a small helper belongs there)
- server/src/jobs/types.ts or wherever the job event kind union lives, only to add the `feature_check_not_on_menu` event kind if events are typed
- server/src/http/featureChecksPutInMenu.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests; no existing test file may change.
- Red → Green → Refactor.
- Never touch the owner's server on 127.0.0.1:7789; no launchctl. No git stash/reset/checkout --/restore/clean. Do not commit.
- No shell polling loops; run commands once in the foreground. Never run the whole server suite; only the tests below.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/featureChecksPutInMenu.test.ts src/http/featureChecksPutIn.test.ts src/jobs/featureJobChecks.test.ts src/http/jobsCheckMenu.test.ts src/http/jobsCheckMenuGate.test.ts src/http/featureChecksMenu.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (with pass/fail counts)
- Unresolved issues
