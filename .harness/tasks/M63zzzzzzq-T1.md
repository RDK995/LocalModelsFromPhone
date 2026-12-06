TASK (M63zzzzzzq T1, Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION: one added refusal rule in validateFeatureChecks and keepValidChecks plus tests; ordinary implementation with a clear test oracle)

Read first: .harness/tasks/_M63zzzzzzq-rules.txt (standing rules; breaking one is a failed attempt).

Goal:
A feature checks answer that gives job N a Then step `the file {string} does not contain {string}` or `the file {string} does not exist` on a path P is refused (validateFeatureChecks) / that job reported missing (keepValidChecks) when some later job M (M > N) builds on N directly or through a chain of builds_on AND M's title or request names P (plain substring match of the path text). Nothing else about either function changes.

Relevant Requirements:
FR254 (1) and (3) — .harness/requirements.md lines 5544-5580; AC253 lines 7565-7570; milestone Outcome .harness/milestones.md section "## M63zzzzzzq".

Acceptance Criteria (verbatim):
- M63zzzzzzq-AC1: Later-job clash refused at planning: validateFeatureChecks refuses a two-job plan where job 1 has `the file "src/App.tsx" does not contain "onClick"` and job 2 (builds_on [1]) asks to add a click handler in src/App.tsx, with a reason naming job 1, job 2 and src/App.tsx; the same for `the file {string} does not exist` and for a chain (job 3 builds on 2 builds on 1); the same plan without job 2, or with a later job that does not build on job 1 or does not name the path, is accepted; keepValidChecks keeps the other jobs' checks and reports only the clashing job missing; replan/fixup modes apply the rule; this run's accepted checks answer with its four-job list is refused naming job 2, job 3 and src/App.tsx (AC253, FR254 (1), (3)).

Design (decided; follow it):
- Code: server/src/jobs/featurePlan.ts. validateFeatureChecks is at ~270-329, keepValidChecks at ~337-376. Plan job type FeaturePlanJob (server/src/jobs/featureStore.ts ~30-51: title, request, builds_on: number[], 1-based job numbers).
- Apply the rule to the CHECKED scenarios (after checkProposal / checkMenuProposal succeed), so menu form and library form are both covered: a Step is `{ phrase, args }` (scenarios.ts:11); match `phrase === "the file {string} does not contain {string}"` (args[0]=path, args[1]=text) and `phrase === "the file {string} does not exist"` (args[0]=path). Check how library-form (non-menu) steps come out of checkProposal; if library steps carry the same phrase/args shape, one helper covers both. new_step steps are ignored.
- Write one small exported pure helper (e.g. `laterJobClash(jobNo, scenario, jobs)` returning the reason string or undefined) used by both functions.
- "Builds on through a chain": M depends on N if N is in M.builds_on, or some K in M.builds_on depends on N (transitively; guard against cycles).
- Refusal reason, exact wording: `check "<name>" of job N says <path> does not contain "<text>", but job M builds on job N and changes <path>; an earlier job's check cannot forbid what a later job adds` and for does-not-exist: `check "<name>" of job N says <path> does not exist, but job M builds on job N and changes <path>; an earlier job's check cannot forbid what a later job adds`. Use the lowest such M. validateFeatureChecks returns it via its existing `bad(...)` path (no extra prefix wrapper unless the existing pattern for refusals adds one — keep consistent with neighbouring returns).
- validateFeatureChecks replan/fixup: `jobs` is already the whole list; the rule is applied to each answered scenario's job against later jobs of that whole list — no special-casing needed beyond using `jobs`.
- keepValidChecks: a job any of whose checked scenarios clashes goes to `missing` (its checks not kept); other jobs unchanged.
- No change to prompts, reply schema, menu phrases/meanings (server/src/jobs/checkMenu.ts untouched), check names, caps.

Tests (new file server/src/jobs/featureChecksLaterJobClash.test.ts; model on server/src/jobs/featureChecksCall.test.ts / featureChecksFixUp.test.ts for how answers, library and menu are built):
1. two-job plan, job 1 check `the file "src/App.tsx" does not contain "onClick"`, job 2 builds_on [1] request "In src/App.tsx, add a click handler ..." -> ok false, detail contains "job 1", "job 2", "src/App.tsx".
2. same with `the file "src/old.ts" does not exist` and a later job naming src/old.ts -> refused, "does not exist".
3. chain: job 3 builds_on [2], job 2 builds_on [1] (job 2 does not name the path), job 3 names it -> refused naming job 1 and job 3.
4. accepted: plan without job 2; later job not building on job 1 (builds_on []) that names the path; later job building on 1 that does not name the path.
5. keepValidChecks: the clashing job is in missing, other jobs' checks kept.
6. replan mode and fixup mode each refuse the clash.
7. this run's answer: .harness/evidence/e2e/2026-11-18T06-10-34-812Z-p4x11z/feature.json (untracked evidence; do NOT edit or commit it) has plan.jobs (four jobs) and job_list.checks (accepted checks: [{scenario, job}]). Copy the four jobs (title, request, builds_on and any required fields) and the checks into a NEW committed fixture file server/fixtures/feature-checks/p4x11z-checks.json (rebuild an answer `{ feature, scenarios: [{...scenario, job}] }` in the test, in the form validateFeatureChecks accepts in the mode this run used — if checks_proposals or turned_down in feature.json shows the raw accepted answer, prefer that). Assert validateFeatureChecks refuses it with detail containing "job 2", "job 3" and "src/App.tsx". Also assert in the same test that the answer WITHOUT the absent steps' scenario would be accepted, so the refusal is proven to come from this rule.

Relevant Files:
- server/src/jobs/featurePlan.ts
- server/src/jobs/featureStore.ts (read only)
- server/src/jobs/scenarios.ts, server/src/jobs/checkMenu.ts (read only)
- server/src/jobs/featureChecksCall.test.ts, server/src/jobs/featureChecksFixUp.test.ts, server/src/jobs/gateCorpus.test.ts (read only, patterns)

Files Allowed To Change:
- server/src/jobs/featurePlan.ts
- server/src/jobs/featureChecksLaterJobClash.test.ts (new)
- server/fixtures/feature-checks/p4x11z-checks.json (new; the rules file's "no fixture under server/fixtures/ changed" means existing ones — this new one is allowed)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. Existing expect lines unchanged.

Tests:
cd server && bun test src/jobs/featureChecksLaterJobClash.test.ts src/jobs/featurePlanMenu.test.ts src/jobs/featurePlanTestsOnly.test.ts src/jobs/featureChecksFixUp.test.ts src/jobs/featureChecksCall.test.ts src/jobs/featurePlanMovedSteps.test.ts src/jobs/gateCorpus.test.ts
cd server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Unresolved issues
