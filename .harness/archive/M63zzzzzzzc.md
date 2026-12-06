## M63zzzzzzzc — The phone shows a Getting ready feature job on the feature row, the Jobs tab and its job page, saying it is fitting the job to the code and when it is waiting for the Mac

Status: DONE

### Outcome

FR263 (3) and the phone part of AC262. Third part of the planning split of FR263 (see M63zzzzzzza). M63zzzzzzza adds the `getting_ready` state and its "Getting ready" label; this part makes sure the feature's job row (mobile/src/ui/featureScreen.ts and the feature screen) and the Jobs tab show it, and that the job page (mobile/src/app/job/[id].tsx) for a `getting_ready` job says in plain words that it is fitting the job to the code as it is now, with the elapsed time, says it is waiting for the Mac when the feature's `waiting_for_mac` (FR101) is set, offers Open feature and offers no Delete or Try again of its own. FR263 is owned in state by M63zzzzzzza; this part traces it. Size/shape: 4 criteria; real entry point is the app server client data and the job and feature page renders, as for M63zzzzzzu; no complexity signal (phone only).

Owns: none (traces only). Traces to: FR263, AC262, FR101, FR127. Depends on: M63zzzzzzza.

### Architecture

C1, C2

### As-Built

.harness/as-built/M63zzzzzzzc.md — RECORDED: C1 observed (C2 context only); 5 of 148 files attributed (143 untracked outside mobile unmapped); 2 claim mismatches (C2 claimed but no C2 file in diff; C1 Location says mobile/app/ but route is mobile/src/app/job/[id].tsx)

### Acceptance Criteria

- [x] **M63zzzzzzzc-AC1**: A feature whose current job is `getting_ready` shows "Getting ready" on that job's row on the feature screen and on the job's line in the Jobs tab (FR263 (1), AC262).
- [x] **M63zzzzzzzc-AC2**: The job page for a `getting_ready` job says in plain words that it is fitting the job to the code as it is now, with the time elapsed since the job was made; when the job's feature has `waiting_for_mac` set it says the job is waiting for the Mac instead (FR263 (3), AC262).
- [x] **M63zzzzzzzc-AC3**: The job page for a `getting_ready` job offers Open feature (to its feature) and offers no Delete and no Try again of its own (FR263 (3), AC262).
- [x] **M63zzzzzzzc-AC4**: Tests are new or added cases only; existing tests' assertions unchanged; app typecheck and the focused tests pass with counts recorded (AC262).

### Baseline

9f66a60f73557bc2ce6884607dd56267509ad192 on m63zzzzzzzc-getting-ready-phone (tree outside .harness had only untracked files not owned by this milestone; nothing committed as baseline)

### Evidence

- T1 — AC1 feature row / Features card / Jobs tab label   Mid (sonnet, ORDINARY_IMPLEMENTATION), attempt 3, PASS — tests only, label already shown via featureJobRows / toFeatureCards / toJobRows. Commit 75b0d237. Verifier: `.harness/evidence/M63zzzzzzzc-T1-verifier.log` (110 pass, 0 fail, tsc exit 0).
- T2 — AC2/AC3 job page getting-ready section   Mid (sonnet, ORDINARY_IMPLEMENTATION), attempt 3, FAIL at verification only: implementation and run passed (46/0, tsc clean) but nothing tested AC3 "no Try again" or the fetched-feature wiring; implementation kept, gap routed as T2b. `.harness/evidence/M63zzzzzzzc-T2-verifier.log`.
- T2b — the two missing structure cases   Cheap (haiku, BOUNDED_LOW_RISK), attempt 1, PASS. T2+T2b verified together and committed 17b9404e. `.harness/evidence/M63zzzzzzzc-T2b-verifier.log` (48 pass, 0 fail, tsc exit 0; no tracked test file changed).
- New mobile/src/ui/jobGettingReady.ts: gettingReadyView (GETTING_READY_LINE / GETTING_READY_WAITING_LINE, elapsed via formatElapsed, featureId) and canDeleteOnJobPage; job page renders job-getting-ready-line / -elapsed / -feature-link (Open feature to /feature/<id>).

### Validation

`cd mobile && bun test src/ui/featureGettingReadyRow.test.ts src/ui/featurePlan.test.ts src/ui/featureLatestTry.test.ts src/ui/jobsScreen.test.ts src/ui/jobGettingReady.test.ts src/app-routing/jobGettingReady.structure.test.ts src/app-routing/jobStuckFeatureLink.structure.test.ts src/app-routing/jobDelete.structure.test.ts src/app-routing/jobsScreens.structure.test.ts && bun run typecheck`, plus `git diff 9f66a60f HEAD -- server shared` must be empty — the reviewer runs it once. Per-task verifier runs: T1 110 pass 0 fail (4 files), tsc exit 0; T2+T2b 48 pass 0 fail (5 files), tsc exit 0. Focused subset only, per owner instruction.

### Review

Cycle 1 (Mid/sonnet, reason MID_TASK_IN_DIFF, diff 9f66a60f..b3740aec, whole milestone): PASS, SUBSTANTIVE, 0 BLOCKER / 0 IMPORTANT / 0 OPTIONAL; AC1-AC4 all PASS. Reviewer re-ran the 9-file mobile group 158 pass / 0 fail, tsc clean, server+shared diff empty; log .harness/evidence/M63zzzzzzzc-review.log.

### Review Cycles

0

### Follow-ups

- Planned 2026-12-02 (FR263 (3)), third part of the planning split recorded under M63zzzzzzza.
- Before the phone has fetched the job list, a getting_ready job's feature row says "In progress" (Features card "Started"); it reads "Getting ready" once the jobs fetch returns it (existing behaviour, pinned by featureGettingReadyRow.test.ts case 4).
- Job page imports canDeleteOnJobPage as canDelete so the existing jobDelete.structure.test.ts assertion `{canDelete(job) && (` keeps matching unchanged (AC4); a rename would need an owner OK to edit that assertion.
- Job page coverage is helper tests plus source-structure tests (project pattern); nothing renders the page.
- Reviewer note (no finding): the job page fetches the feature once per job id, so `waiting_for_mac` does not refresh while the page stays open.
