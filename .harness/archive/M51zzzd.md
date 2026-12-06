## M51zzzd — Opening the Jobs screen loads the project list with the phone's token, so the project choices and the New job preselect appear on the live phone

Status: DONE

### Outcome

Fix within the agreed requirements (FR89: tapping a project opens Jobs filtered to it and a ready project is preselected in New job; FR90: the Jobs screen shows "All" then one choice per project in FR63's list as the Mac reports it; .harness/requirements.md:917-929; AC86 at 1590-1595), found in the M52 phone-session redo on 2026-10-25 (owner quote: "All worked out until I've tried to add a job. Then it was select a project first, even thought I got to the job by clicking on the project"; screenshot .harness/evidence/M52/owner-session-2026-10-25-redo/04-0642-jobs-from-m52-ts-tap-no-project-chips-pick-a-project-first-FR89-FAIL.png; owner decision "Fix it first, then retest"). Diagnosis M52-T4 (.harness/evidence/M52/redo-diagnosis.md, CLASS: GAP_WITHIN_REQUIREMENTS): mobile/src/app/jobs.tsx:93-100 calls client.listProjects() right after poller.start(), before the poller's async load has run await getToken()/client.setToken (jobs.tsx:77-78) on the screen's fresh client (jobs.tsx:58); the request goes without Authorization (api/client.ts:317-319), the Mac answers 401, and .catch(() => {}) swallows it, so projects stays [] for the visit: only the "All" chip, no New job chips, no preselect (jobs.tsx:115), Create says "Pick a project first." (jobsScreen.ts:86,96). Present since M49 (23fab1a); the ☰ menu path is predicted to fail the same way. Tests missed it because no mobile test renders a screen or runs the focus effect: the FR89/FR90 tests are pure functions over hand-made non-empty lists plus source-text structure checks. The live bundle is current and GET /v1/projects with the token returns m51-ts, m51-py, m52-ts, all ready. Now: the Jobs screen gets the phone's token before asking the Mac for projects, on every way in (project tap and ☰ menu), through a testable helper beside mobile/src/ui/jobsScreen.ts; a test reproducing the live failure (a fake client that refuses the project list until a token is set, with an asynchronous token read) is red on the code before the fix and green after. Existing tests: no standing OK covers FR89-FR91, so an existing test that pins replaced behaviour may be edited only after the owner's OK (stop and ask); the diagnosis expects none. Phone only (C1): no server file changes. Ends with the full mobile suite (the batch is this one milestone) and a read-only check that the bundle host serves the fix; no restart without asking the owner. Then M52's phone session is redone from step 0, reusing m52-ts. Signals: none (C1, 1-2 production files, ~3 worker tasks, one outcome; readiness is a read-only check, not a live proof).

Owns: none (fix within FR89/FR90, owned by M51zzzb/M51zzza). Traces to: FR89, FR90, AC86, AC50.

### Architecture

C1

### As-Built

.harness/as-built/M51zzzd.md — RECORDED: 4 of 4 files attributed, C1 observed, 2 edges; claim mismatches NONE


### Acceptance Criteria

- [x] **M51zzzd-AC1**: A mobile test reproduces the live failure path: the Jobs screen's project-list loading, driven with a fake API client whose project-list call refuses (as the Mac's 401 does) unless the token was set first and an asynchronous token read, returns the Mac's projects with the token set before the project list is asked for; the test fails on the code at this milestone's Baseline (red recorded) and passes after the fix.
- [x] **M51zzzd-AC2**: Mobile tests show the Jobs screen loads its project list only through that tested sequence on every way in (project tap and ☰ menu; no project-list call before the token is set), and that with the list so loaded a tap on a ready project gives a filter row of "All" plus every listed project and that project preselected in New job, so Create does not say "Pick a project first." (FR89, FR90).
- [x] **M51zzzd-AC3**: `cd mobile && bun run typecheck` exits 0 and the full mobile `bun test` suite passes, with counts recorded; `git diff <Baseline> HEAD -- server shared` is empty; no existing FR89-FR91 test is edited unless the owner said OK first (recorded).
- [x] **M51zzzd-AC4**: A read-only check (GET only, no restart; any restart of the bundle host is asked first) shows the bundle host serves the fixed project-loading code, with the commands, exit statuses and matching lines recorded under .harness/evidence/M51zzzd/, ready for M52's redone phone session.

### Baseline

0594f48a48db97767b30f6c065f04c08219b8528 on m51zzzd-jobs-token-before-projects


### Evidence

- T1 (token before projects: loadProjectsWithToken helper in mobile/src/ui/jobsScreen.ts, jobs.tsx focus effect rewired, new tests mobile/src/ui/jobsLoadProjects.test.ts and mobile/src/app-routing/jobsLoadProjects.structure.test.ts) - Mid (ORDINARY_IMPLEMENTATION: async helper plus focus-effect rewiring; screen oracle structural only), attempt 3, PASS; verifier PASS (124/0 across 9 files, typecheck 0, red reproduced on a git-archive copy of Baseline, no existing test edited, files within allowed list). Commit 36ac1fe. Packet .harness/tasks/M51zzzd-T1.md; evidence .harness/evidence/M51zzzd/T1-red.log, T1-green.log, .harness/evidence/M51zzzd-T1-verifier.log.
- T2 (batch end + bundle check) - Cheap (BOUNDED_LOW_RISK), attempt 1, PASS; verifier PASS. Commit 08ec624. Packet .harness/tasks/M51zzzd-T2.md; evidence .harness/evidence/M51zzzd/T2-*.log, T2-manifest.json, .harness/evidence/M51zzzd-T2-verifier.log.
- M51zzzd-AC1: jobsLoadProjects.test.ts 'M51zzzd-AC1' - fake client refuses listProjects (UnauthorizedError) until setToken, async 5 ms token read; helper returns the three projects with calls ['setToken:t','listProjects']; no-token refusal reported ok:false. Red at Baseline: T1-red.log exit 1 (helper export missing; jobs.tsx still has .listProjects( ), reproduced independently by the verifier.
- M51zzzd-AC2: jobsLoadProjects.structure.test.ts 'M51zzzd-AC2' - jobs.tsx has no .listProjects( call; the focus effect (deps [mode], not guarded by the route parameter, so both the project tap and the menu's /jobs run it) calls loadProjectsWithToken(client, getToken); jobsLoadProjects.test.ts 'M51zzzd-AC2' - with the loaded list, a tap on m52-ts gives All + m51-ts, m51-py, m52-ts, m52-ts preselected, submitNewJob not refused with 'Pick a project first.'; the menu way in starts on All with every ready project offered. Screen checked structurally (no renderer); live proof is M52.
- M51zzzd-AC3: mobile typecheck exit 0; full mobile bun test 1076 pass 0 fail (73 files) exit 0; `git diff --stat 0594f48a HEAD -- server shared` empty; only the two new test files changed, no existing FR89-FR91 test edited, no owner OK needed.
- M51zzzd-AC4: GET only, no restart - manifest 200 (createdAt 07:02:06Z / 07:03:24Z, after fix commit 07:01:46Z), bundle 200 4045514 bytes; loadProjectsWithToken 4, '.listProjects().then' 0 (1 before the fix), 'Pick a project first' 1, jobs-filter-all 2; the served Jobs focus effect calls loadProjectsWithToken(client, getToken) right after poller.start() (T2-bundle-check.log). Ready for M52's redone phone session.

### Validation

- `cd mobile && bun test src/ui/jobsLoadProjects.test.ts src/app-routing/jobsLoadProjects.structure.test.ts src/ui/jobsScreen.test.ts src/ui/jobsProjectFilter.test.ts src/ui/projectJobsRoute.test.ts src/app-routing/jobsProjectFilter.structure.test.ts src/app-routing/projectToJobs.structure.test.ts src/app-routing/jobsScreens.structure.test.ts src/app-routing/keyboardHandling.test.ts && bun run typecheck`
- AC3: `cd mobile && bun run typecheck && bun test` (full mobile suite, foreground); `git diff --stat 0594f48a48db97767b30f6c065f04c08219b8528 HEAD -- server shared` (expect empty)
- AC4: read-only GET of http://127.0.0.1:8081/ (expo-platform: ios) and its launchAsset; expect loadProjectsWithToken present and '.listProjects().then' 0; no restart

### Review
- Cycle 1: PASS (Mid tier, sonnet reviewer; diff 0594f48a..2af1c4ad; per-criterion AC1-AC4 PASS; findings 0/0/0; validation re-run: mobile typecheck 0, full mobile bun test 1076 pass/0 fail across 73 files, git diff 0594f48a..HEAD -- server shared empty, no pre-existing test edited, fresh GET of bundle host shows loadProjectsWithToken x4 and .listProjects().then x0, no restart; log .harness/evidence/M51zzzd-review.log).


### Review Cycles

0

### Follow-ups

- Planned 2026-10-25 from M52-T4's diagnosis. Size/shape: 4 criteria (run it); shape OK (the mobile app's own test suite over the Jobs screen's loading path, as M51zzza/M51zzzb, plus a read-only check of the live bundle; live proof on the iPhone is M52/AC50). Operational signals: none.
- Ordering: Inserted after M51zzzc and before M52 on 2026-10-25: the M52 phone-session redo found FR89/FR90 failing live (M52-T4 diagnosis GAP_WITHIN_REQUIREMENTS) and the owner chose "Fix it first, then retest"; precedent M51zzs (fix inserted after a GAP_WITHIN_REQUIREMENTS diagnosis). M52 waits behind it and is then redone from step 0, reusing m52-ts.
- A failed project-list load (e.g. the Mac briefly unreachable) leaves the Jobs screen's project choices empty until it is reopened; FR89/FR90 do not require a retry. Possible later improvement: ask again on a later poll while the list is empty.
