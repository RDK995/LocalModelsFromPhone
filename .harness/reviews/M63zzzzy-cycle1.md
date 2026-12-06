# M63zzzzy cycle 1 review - CHANGES REQUIRED

Validation re-run by reviewer (log .harness/evidence/M63zzzzy-review.log): gateCorpus 57 pass 0 fail (66ms); redReplay+planReplay+alreadyDoneNeedsRed 24 pass 0 fail; typecheck exit 0. Alteration demo (red-slip-i35hy6-climbing-path outcomes -> ["__wrong__"]) => "(fail) ... case red-slip-i35hy6-climbing-path replays to its right answer", restored. collect.ts and collect-already-done.ts regenerate cases/ and excluded.md byte-identically. All 48 files referenced by cases are committed. FR186 labels: 12 labelled ids all referenced, 0 relabelled. Full suite not run (caller + owner standing rule 2026-10-18; exceeds shell limit).

Acceptance Criterion: M63zzzzy-AC1
Implementation Evidence: server/fixtures/gate-corpus/cases/ (51 red, 3 already-done), collect.ts, collect-already-done.ts; excluded.md 77 locking rows
Test Evidence: server/src/jobs/gateCorpus.test.ts (per-case tests)
Result: FAIL - no locking case; locking excluded for a tooling reason (no exported pure function), not because the evidence leaves the answer unsettled

Acceptance Criterion: M63zzzzy-AC2
Implementation Evidence: cases red-2026-11-09T21-48-31-247Z-c0sinu__93fdfa37__t0-a2 (Run 37 = run-table row 37 c0sinu, confirmed), red-slip-c5c5u1-preload-crash (known-wrong), red-slip-r61via-matcher-preload, red-slip-i35hy6-climbing-path, red-slip-dv17lz-climbing-path-variable, red-slip-vs5mqp-relative-outside-read
Test Evidence: gateCorpus.test.ts per-case tests
Result: FAIL - r61via case replays only which preload a test needs (usesJestDomMatchers), which was already right in the run; it does not show the slip (preload not put back after a fresh retry)

Acceptance Criterion: M63zzzzy-AC3
Implementation Evidence: server/src/jobs/gateCorpus.test.ts
Test Evidence: reviewer run 57 pass/66ms, per-gate and per-kind count lines printed; reviewer alteration demo fails naming the case
Result: PASS

Acceptance Criterion: M63zzzzy-AC4
Implementation Evidence: excluded.md (run | decision | reason, 183 red + 22 already-done); git diff 280ad7b0 --name-only: server changes only gateCorpus.test.ts (new), fixtures/gate-corpus/**, 7 new red-tests fixtures; no existing test file touched
Test Evidence: typecheck exit 0; redReplay+planReplay(+alreadyDoneNeedsRed) 24 pass 0 fail, counts in review log
Result: PASS

Severity: IMPORTANT
Problem: FR221 and AC1 name red-stage locking as a decision family to case. All 77 locking decisions are in excluded.md with reason "decided inline in workTask ... server source may not change in M63zzzzy". FR221 allows leaving a case out only when the evidence does not settle its right answer; this is a replay-tooling limit, so the agreed scope was narrowed without a decision. The milestone Evidence itself flags it for reviewer/owner judgement (milestones.md line 3877).
Evidence: server/fixtures/gate-corpus/excluded.md (77 "locking" rows); server/fixtures/gate-corpus/README.md "locking is excluded"; server/src/jobs/jobs.ts ~3800 (protected_tests set inline)
Why it matters: AC1 is not met as written; nobody has decided that locking moves elsewhere, so it could silently drop out of FR221 entirely (M63zzzzz's ACs do not mention locking).
Suggested correction: Recommended: get the owner's decision and record it - move the locking cases to the FR222 second-part milestone (milestones.md ~line 3965), which already pulls locking out of jobs.ts into the rule table, by amending M63zzzzy-AC1 to drop "locking" and adding "locking decisions from the saved runs are corpus cases" to that milestone's ACs. Alternative (not recommended, breaches AC4 and duplicates FR222): a no-behaviour-change pure extraction of the lock decision here.

Severity: IMPORTANT
Problem: The r61via known-slip case (red-slip-r61via-matcher-preload, kind "repair") replays needsDomTestPreload/usesJestDomMatchers on the locked test text. That decision was right in the run too; the slip was restoreAllowedPackages/setUpAfterInstall not putting the matcher preload back after task_retry_fresh. The case passes identically on the slipping code and the fixed code, so it does not show the slip AC2 requires; its kind "repair" also mislabels a packages_restored event as a red repair.
Evidence: server/fixtures/gate-corpus/cases/red-slip-r61via-matcher-preload.json; milestones.md M63zzzzy Evidence AC2 ("the loss itself in jobs.ts restoreAllowedPackages/setUpAfterInstall is excluded")
Why it matters: AC2 FAIL; a regression of the r61via slip would not be caught by the corpus, and M63zzzzz-AC2's "a case for every known slip" assertion would be satisfied by a case that proves nothing about it.
Suggested correction: Same decision route as the locking finding: record (owner) that the r61via fresh-retry case is built where the restore decision becomes replayable (FR222 part 2), amending AC2 and listing it there; or replay the post-retry set-up decision directly if a pure function for it exists. Either way relabel this case's kind (e.g. "set-up") and say in its note what it does and does not cover.

Severity: OPTIONAL
Problem: A case whose replay returns "context incomplete" is counted but never compared (mismatch() returns null), so 2 red acceptance cases are never checked, and a case that drifts into "context incomplete" passes silently.
Evidence: server/src/jobs/gateCorpus.test.ts mismatch() first line
Why it matters: weakens "fails on any wrong decision"; the corpus can quietly lose coverage.
Suggested correction: keep a list of expected context-incomplete ids (like known-wrong.json) and fail when a case not on it replays "context incomplete", or move those 2 cases to excluded.md.

Severity: OPTIONAL
Problem: red-slip-c5c5u1-preload-crash's right answer "server fault" is not an outcome the run_output adapter can return (crash | broken runner name | outside read | valid red), so a gate fix alone can never make it right and the "list only shrinks" guard cannot fire.
Evidence: server/src/jobs/gateCorpus.test.ts runOutput adapter; server/fixtures/gate-corpus/known-wrong.json
Why it matters: the fix milestone may be surprised that the case stays wrong after a correct gate change.
Suggested correction: note in known-wrong.json's reason (or README) that the fix must also teach runOutput the "server fault" outcome.

Architectural drift: none (new test in server/src/jobs (C16), fixtures only).

Verdict: CHANGES REQUIRED (2 IMPORTANT, 2 OPTIONAL). Both IMPORTANT findings share one root cause - locking and the fresh-retry set-up are decided inline in jobs.ts and AC4 forbids extracting them here - and need an owner decision recorded.
