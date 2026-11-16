## M63zzzzzzbb — On a screen kit project the kit's packages count as allowed and the old mid-job set-up paths do nothing

Status: DONE

### Outcome

Last part of FR242 (AC241), owns FR242; split 2026-11-16 from M63zzzzzzb with M63zzzzzzba (signals recorded there). Agreement: owner 2026-11-15 in a harness:roast-requirements round after the review of Runs 76-88 (requirements commit b28620aa, Decisions entry "2026-11-15 - Three loop-wide changes after Runs 76-88"; full interpretation agreed: "Yes, write it up"). The kit's packages count as allowed: on a kit project (marker present) a task importing them gets no package question (server/src/jobs/importedPackages.ts / packageInstall.ts); a package outside the kit still asks as today. FR242 (4) fallback: the existing mid-job set-up paths stay and do nothing on a kit project: the FR162 (2) React tsconfig repair (server/src/jobs/reactTsconfig.ts), the FR240 DOM lib path (jobsTsconfigDom / safety net) and the happy-dom preload (server/src/jobs/domTestPreload.ts) see the kit's settings as already set: no edit, no commit, no install; on a non-kit project they act as today. Both screen test features (e2e-front-end-screen, e2e-list-screen) are built with React from now on through this path (with M63zzzzzzba). Planned tasks: T1 kit packages allowed + route tests (Mid); T2 fallback paths quiet on a kit project + route tests (Mid); T3 AC checks and focused groups (Cheap). Deterministic code, no prompt tweak (owner 2026-11-07; the 2026-11-15 decision: no prompt tweaks). Existing test assertions unchanged, except an assertion that checks exactly the behaviour this requirement replaces (standing rule 2026-11-08: update it and record file:line, old and new expect in Follow-ups); any other existing expect line changing is a stop for the owner. Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group in the foreground, never backgrounded (at most about 8 files per run). Builds may download needed packages from the normal registry (owner 2026-11-08). The owner's real server (127.0.0.1:7789) is read-only and the e2e fix-loop driver is not started by the build. No live step.

Owns: FR242. Traces to: FR242, AC241, FR162, FR240, FR150, FR70, FR205. Depends on: M63zzzzzzba.

### Architecture

C16, C4

### As-Built

.harness/as-built/M63zzzzzzbb.md — RECORDED (claim mismatches: 3 — C4 claimed but only two test files under its location changed, no C4 production file; C9 observed only from a pre-existing uncommitted test file not part of this milestone, not claimed; C16 has no ### C16 entry in ## Components, defined by D-M36-1 and later decisions)

### Acceptance Criteria

- [x] **M63zzzzzzbb-AC1**: Packages: on a kit project a task importing react, react-dom, @testing-library/react or happy-dom gets no package question; a package outside the kit still asks as today (AC241, FR242 (3)).
- [x] **M63zzzzzzbb-AC2**: Fallback: on a kit project the React tsconfig repair, the DOM lib path and the happy-dom preload make no edit, no commit and no install (route tests); on a non-kit project they act as today, their existing tests passing unchanged (AC241, FR242 (4)).
- [x] **M63zzzzzzbb-AC3**: Existing test assertions unchanged (git diff of existing test files from Baseline changes no expect line, or each standing-rule update - only ones checking exactly a framework question shown for a screen feature - listed file:line old/new in Follow-ups); FR221 gate corpus and plan replay pass; server typecheck and the focused groups pass with counts recorded (AC241).

### Baseline

7d5b890dc0736137a3bd360f382df61af46595d7 on m63zzzzzzbb-screen-kit-packages-fallback

### Evidence

- T1 (781bdc82) kit packages allowed: Mid/sonnet (ORDINARY_IMPLEMENTATION), attempt 3 PASS; verifier: 7 files 44 pass 0 fail 267 expect, typecheck 0 (.harness/evidence/M63zzzzzzbb-T1-verifier.log). AC1.
- T2 (dddffbf8) fallback paths quiet on a kit project (hasScreenKit guards in jobs.ts): Mid/sonnet (ORDINARY_IMPLEMENTATION), attempt 3 PASS; verifier: 7 files 73 pass 0 fail 313 expect, typecheck 0 (.harness/evidence/M63zzzzzzbb-T2-verifier.log). AC2.
- T2b (829aeb23) route cases (c)/(e) prove their trigger was reached: Cheap/haiku (BOUNDED_LOW_RISK), attempt 1 PASS; verifier: 6 pass 0 fail 83 expect (.harness/evidence/M63zzzzzzbb-T2b-verifier.log). AC2.
- T3 AC checks: Cheap/haiku (BOUNDED_LOW_RISK), attempt 1 PASS; verifier re-ran all: test files changed since Baseline are only A (jobsScreenKitFallback, jobsScreenKitPackages, screenKitPackages) - no existing test file modified, no expect line changed; fallback group 7 files 73 pass 0 fail 315 expect; package/kit group 8 files 61 pass 0 fail 376 expect; planReplay/redReplay/gateCorpus/featurePlan 4 files 184 pass 0 fail 450 expect (gate corpus red: 1 known-wrong, labelled); typecheck exit 0; kits/ diff empty (.harness/evidence/M63zzzzzzbb-T3-validation.log, .harness/evidence/M63zzzzzzbb-T3-verifier.log). AC1-AC3.
- Note: T1/T2 attempt history before the continuation-1 handoff is reconstructed from commits and logs only (previous orchestrator cut off at its turn cap without recording); no failed attempt is evidenced in the repository.

### Validation

- `cd server && bun test src/http/jobsScreenKitFallback.test.ts src/http/jobsReactTsconfig.test.ts src/http/jobsTsconfigDom.test.ts src/http/jobsTsconfigDomSafetyNet.test.ts src/http/jobsDomTestPreload.test.ts src/jobs/reactTsconfig.test.ts src/jobs/domTestPreload.test.ts` (73 pass 0 fail)
- `cd server && bun test src/http/jobsScreenKitPackages.test.ts src/jobs/screenKitPackages.test.ts src/http/jobsPackages.test.ts src/http/jobsReactPairInstall.test.ts src/jobs/importedPackages.test.ts src/jobs/packageInstall.test.ts src/http/featureScreenKit.test.ts src/jobs/screenKit.test.ts` (61 pass 0 fail)
- `cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/gateCorpus.test.ts src/http/featurePlan.test.ts` (184 pass 0 fail)
- `cd server && bun run typecheck` (exit 0)

### Review

- Cycle 1: PASS — tier Mid, model sonnet (reason MID_ROUTED_TASK: T1, T2 Mid; T2b, T3 Cheap), diff 7d5b890d..93b9c597, scope SUBSTANTIVE; AC1 PASS, AC2 PASS, AC3 PASS; findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; no report file.

### Review Cycles

0

### Follow-ups

- Split 2026-11-16 at pick-up from M63zzzzzzb (signals in M63zzzzzzba's Outcome). Original M63zzzzzzb-AC3/AC4/AC5 are this part's AC1/AC2/AC3, wording unchanged; AC3's Baseline is this part's Baseline.
- Standing rules carried: focused tests only, foreground groups of at most about 8 files from server/, never backgrounded; deterministic code, no prompt tweak; existing expect lines unchanged unless they check exactly the behaviour replaced (record file:line old/new here), any other expect change is a stop for the owner; owner's real server 127.0.0.1:7789 read-only; the e2e fix-loop driver is not started by the build; needed packages may be downloaded from the normal registry.
- Pre-existing untracked/modified files (e2e driver evidence, .harness/drafts/, other evidence logs) left alone and not committed at planning (ownership unclear).
- Pick-up size check 2026-11-16: 3 criteria; shape OK (route tests); one signal MULTIPLE_OUTCOMES (kit packages allowed vs. old set-up paths quiet) - seam check: both are FR242's 'the kit counts as already set up' outcome and AC3 is shared, so not split further.

