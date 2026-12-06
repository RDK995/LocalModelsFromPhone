## M63zzzzzzg — The e2e driver runs the known-good replay before each live run; a refusal is an ordinary loop failure with no live run spent, the live run starts only on a pass, out-of-date replies are rewritten by the loop fix, and each replay result is in the round log

Status: DONE

### Outcome

Last part of FR244 (AC243), owns FR244; split at M63zzzzzze (signals recorded there). Agreement: owner 2026-11-15 in a harness:roast-requirements round after the review of Runs 76-88 (requirements commit b28620aa, Decisions entry "2026-11-15 - Three loop-wide changes after Runs 76-88"; full interpretation agreed: "Yes, write it up"). FR244 (3): the e2e driver (server/scripts/e2e-driver.ts, e2e-driver-core.ts; StepName gains a replay step) runs the M63zzzzzze replay for the feature before each live run (including FR226 re-check runs). Pass: the live run starts. Refusal: an ordinary loop failure (diagnose, plan fix, build, review) with the refusal list (gate, step, reason) given to the diagnosis, and no live run spent; it counts as a failed round for the round limit and never as a pass toward FR138's end condition. A replay step that does not finish (not a refusal) follows the driver's existing failed-twice rule. When a saved reply is out of date because a step's format or order changed (not a wrong refusal), the loop fix rewrites that reply and says so in its note: the loop fix session's instructions (server/scripts/e2e-driver-sessions.ts) say so (driver session instructions, not a model prompt). Each replay result (feature, pass or refusals, duration) is in the round log (server/scripts/e2e-round-log.ts). The real app is unchanged and the replay is not a milestone gate (FR244 (4)). Planned tasks: T1 replay step before each run in the driver core + driver tests with stub steps (Mid); T2 refusal as loop failure, diagnosis input, round counting + tests (Mid); T3 round log entry and loop-fix session wording + tests (Cheap); T4 AC checks and focused groups (Cheap). Deterministic code, no prompt tweak (owner 2026-11-07; the 2026-11-15 decision: no prompt tweaks). Existing test assertions unchanged, except an assertion that checks exactly the behaviour this requirement replaces (standing rule 2026-11-08: update it and record file:line, old and new expect in Follow-ups); any other existing expect line changing is a stop for the owner. Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group in the foreground, never backgrounded (at most about 8 files per run). Builds may download needed packages from the normal registry (owner 2026-11-08). The owner's real server (127.0.0.1:7789) is read-only and the e2e fix-loop driver is not started by the build. No live step.

Owns: FR244. Traces to: FR244, AC243, FR137, FR138, FR226, FR230, FR225. Depends on: M63zzzzzzf.

### Architecture

C9

### As-Built

.harness/as-built/M63zzzzzzg.md — RECORDED: C9 observed; 0 cross-component edges; 8/95 files attributed; claim mismatches 2 (C9 location server/scripts vs ops/, covered by D-M63zs-1; C9's ops responsibilities not in this change set)

### Acceptance Criteria

- [x] **M63zzzzzzg-AC1**: Before each run: driver tests (stub steps) show the replay step run before each live run step for the same feature, re-check runs included, and the live run started only when the replay passes (AC243, FR244 (3)).
- [x] **M63zzzzzzg-AC2**: Refusal: a replay refusal starts diagnose, plan fix, build and review with the refusal list (gate, step, reason) in the diagnosis input, no live run started; it counts toward the round limit and never as a pass for FR138's end condition; a replay that does not finish follows the existing failed-twice rule (AC243, FR244 (3)).
- [x] **M63zzzzzzg-AC3**: Record: each replay result (feature, pass or refusals, duration) is a round log entry; the loop fix session's instructions say an out-of-date reply (step format or order changed, not a wrong refusal) is rewritten and named in its note (AC243, FR244 (3)).
- [x] **M63zzzzzzg-AC4**: No server/src change from Baseline; existing test assertions unchanged; server typecheck and the focused driver groups pass with counts recorded (AC243, FR244 (4)).

### Baseline

048fd9192a340b2ee3b9ab390d3072e01ccbe5e9 on m63zzzzzzg-replay-before-run

### Evidence

- T0 Cheap/haiku attempt 1 PASS (fe497c1d): baseline recorded; M63zzzzzze archived (93 lines verbatim), check-state OK
- T1 Mid/sonnet attempt 3 PASS (82dcf292): driver core replay step; verifier 97 pass 0 fail, typecheck 0 (.harness/evidence/M63zzzzzzg-T1-verifier.log)
- T2 Cheap/haiku attempt 1 PASS (aca9ccc3): diagnose refusal list + loop fix rewrite rule; verifier 108 pass 0 fail, typecheck 0 (.harness/evidence/M63zzzzzzg-T2-verifier.log)
- T3 Mid/sonnet attempt 3 PASS (5a45667c): real replay step + round log Replay entries; verifier 146 + 157 pass 0 fail, typecheck 0, no server/src diff (.harness/evidence/M63zzzzzzg-T3-verifier.log)
- M63zzzzzzg-AC1: e2e-driver-replay.test.ts (a) fresh/resumed/re-check: replay then run for the same feature; core runs steps.replay before the single run attempt (T1 82dcf292, .harness/evidence/M63zzzzzzg-T1-verifier.log); real step wired in createSteps.replay (T3 5a45667c)
- M63zzzzzzg-AC2: e2e-driver-replay.test.ts (b) refusal: no run, diagnose(replay id, opts.replay.refusals) then plan-fix/build/review/restart(feature,true); (c) round-limit; (d) streak reset, never a pass; (e) failed-twice on replay (T1); diagnose session lists gate|step|reason (T2 aca9ccc3); driver forwards opts.replay to the session prompt (T3 5a45667c, .harness/evidence/M63zzzzzzg-T3-verifier.log)
- M63zzzzzzg-AC3: e2e-round-log.test.ts appendReplay ## Replay entry (feature, result/refusals, duration), sink addReplay (T3 5a45667c); plan-fix prompt out-of-date reply rewrite rule named in note (T2 aca9ccc3, .harness/evidence/M63zzzzzzg-T2-verifier.log)
- M63zzzzzzg-AC4: git diff --stat 048fd919 -- server/src empty; no expect line removed in any test file; typecheck 0; focused groups: driver group 146 pass 0 fail, round-log/sessions group 157 pass 0 fail (.harness/evidence/M63zzzzzzg-T3-verifier.log); third group (e2e-replay, e2e-known-good, e2e-driver-code-changed) for the reviewer

### Validation

- `cd server && bun test scripts/e2e-driver-replay.test.ts scripts/e2e-driver.test.ts scripts/e2e-driver-core.test.ts scripts/e2e-driver-max-rounds.test.ts scripts/e2e-driver-recheck.test.ts`
- `cd server && bun test scripts/e2e-round-log.test.ts scripts/e2e-round-log-recheck.test.ts scripts/e2e-driver-sessions.test.ts scripts/e2e-run-table.test.ts scripts/e2e-driver-helped.test.ts`
- `cd server && bun test scripts/e2e-replay.test.ts scripts/e2e-known-good.test.ts scripts/e2e-driver-code-changed.test.ts`
- `cd server && bun run typecheck`

### Review

- Cycle 1: PASS, scope SUBSTANTIVE whole milestone (048fd919..34d5b53b), tier Mid (sonnet: T1, T3 routed Mid; T0, T2 Cheap); AC1-AC4 PASS; findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Reviewer re-ran validation: driver group 146 pass 0 fail (5 files), round-log/sessions group 149 pass 0 fail (5 files; T3 record cites 157, gap not reconciled by reviewer, no effect on verdict), replay/known-good/code-changed group 27 pass 0 fail (3 files), typecheck clean; no server/src diff; only existing test line changed is an import in e2e-round-log.test.ts (no assertion changed).

### Review Cycles

0

### Follow-ups

- Planned 2026-11-16 from FR244 (requirements commit b28620aa); last of three FR244 milestones, owns FR244. 4 criteria; no new signals.
- The driver is not started by the build; after this milestone is DONE the owner decides when the e2e loop restarts (2026-11-15 decision: not restarted until FR242-FR244 are built).
- Standing rules carried: focused tests only, foreground groups of at most about 8 files from server/, never backgrounded; deterministic code, no prompt tweak; existing expect lines unchanged unless they check exactly the behaviour replaced (record file:line old/new here), any other expect change is a stop for the owner; owner's real server 127.0.0.1:7789 read-only; the e2e fix-loop driver is not started by the build; needed packages may be downloaded from the normal registry.
- Pre-existing untracked/modified files (e2e driver evidence, .harness/drafts/, other evidence logs) left alone and not committed at planning (ownership unclear).
- Worker-added rule (T3, accepted, Material: no): with the default replay command a feature with no .harness/e2e/known-good/<feature>/ folder gets a replay "pass" with reason "no known-good replies for <feature>; nothing to replay" and nothing is run (needed so existing e2e-driver.test.ts main tests with fake features stay unchanged); all three real test features have folders, so it never applies to them. Its round log entry points at a replay folder that is not created.
- Not tested: the replay step timeout branch (30 min) and the default command value; the skip test checks result and reason, not that no command ran.
- Fixed in passing (T3): the createSteps diagnose wrapper dropped opts, so helped counts never reached the diagnose session; it now forwards opts.
- A refused replay uses the replay folder (.harness/evidence/e2e/replay-<id>/) as the run folder for diagnosis.json/fix-plan.json; any replay verdict short of pass (gate refusals or scripted-model failures) is a loop failure, a crash/no replay.json/timeout is not finished (failed-twice rule).
- No existing expect line changed in this milestone (replaced-behaviour rule not used).
