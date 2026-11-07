## M63zq — Fix loop Round 2: Run 1's leftovers are moved aside, the test server runs M63zp's code, and test feature (a) is re-run live with the real model without asking first, its evidence is filed, and it either passes or the loop takes the diagnosis's next step and tells the owner in plain words

Status: DONE

### Outcome

AC137 (live part; FR137 step 5 as amended). Proof only. Signals: IMPLEMENTATION_PLUS_LIVE_PROOF - one signal, proof only (no implementation), not split, as M63zo. Starts only after M63zp is DONE. Following the routine as M63zp leaves it: no runner running; the test server (pid 62976 on a9ba35fd, if still up) is stopped; M63zp's move-aside command moves Run 1's leftovers of e2e-front-end-screen in ~/.phone-models-test (projects.json entry and project folder, feature db893b7a, job 291c76df) to a dated folder, kept; the test server is restarted on HEAD (M63zp's code); Round 2 runs e2e-front-end-screen with the real model through the runner, detached, as Run 3 (fix milestone M63zp). No owner OK is asked for the run: FR137 as amended ("Fully on its own (Recommended)") starts each live run without asking; the owner's answer to Run 2 also OK'd one new hour-long run. A pass is recorded and the loop goes on to the next feature per FR138 (its own milestone); a fail goes to a fresh diagnosing agent, and the routine's next step is taken as FR137 as amended says (the proposed fix taken as agreed and the owner told afterwards in plain words, or, at a listed stop, the owner asked); writing and planning that next fix is the routine session's work after this milestone. The owner's real server is not restarted and gets read-only requests only. A real-model run takes about an hour: the runner runs detached through the exit-status wrapper and the session waits with a Monitor until-loop; the owner's chat is slow while it runs (shared Ollama).

Owns: none (traces only). Traces to: AC137, FR137, FR138, FR134, FR135, FR136.

### Architecture

C9, C4, C16, C7

### As-Built

.harness/as-built/M63zq.md — NOTHING TO RECORD: 0 files outside .harness/ changed (proof-only); 4 claim mismatches (C9, C4, C16, C7 claimed, none touched; C16 not under ## Components, only in decision records).

### Acceptance Criteria

- [x] **M63zq-AC1**: Before the round, with no runner running and the test server stopped, M63zp's move-aside command moves Run 1's leftovers of e2e-front-end-screen in the test server's data folder (projects.json entry and project folder, feature db893b7a, job 291c76df) to a dated folder that is kept; a read-only check then records the test server restarted on HEAD's code (including M63zp's change) and the real server's pid, start time and jobs, features and projects listings, and the real server's busy check is run as the routine says (AC137, FR137 step 5).
- [x] **M63zq-AC2**: With the real model and without asking the owner first, the loop re-runs test feature (a) on the test server through the runner and its project is created without a 409; its run folder under `.harness/evidence/e2e/<run id>/` holds the report, the feature and job records, the request log and the test project's git log, and the round log records it as Run 3, Round 2, with fix milestone M63zp (AC137, FR137).
- [x] **M63zq-AC3**: The round either passes, recorded in the round log, or a fresh agent's diagnosis file exists and the routine's next step as FR137 as amended says is recorded word for word in the round log - the plain-words note telling the owner the failure, the fix taken under the standing OK and the next run, or, at a stop FR137 still lists, the plain-words question and the owner's answer (AC137, FR137).
- [x] **M63zq-AC4**: The real server was not restarted (pid and start time unchanged) and the runner's log shows it was sent GET requests only (AC137, FR134).

### Baseline

a61ef2ac7330947f79480e1396cf6323c5c88fe9 on m63zq-round2-live-rerun (tree clean apart from the owner's untracked reports/ and research_notes/ files, left alone and not committed)

### Evidence

Phase 1 (implementation, handed off CONTINUE while the live run is in flight). No owner OK asked (FR137 as amended).
- T1 — pre-round check, test server stop, move-aside, test server start on HEAD, real-server snapshot, detached launch   Mid attempt 3 (ORDINARY_IMPLEMENTATION: live-environment operation), worker PASS; verifier PASS (.harness/evidence/M63zq-T1-verifier.log). Record: .harness/evidence/M63zq/precheck-and-launch.md, real-jobs-before.json, real-features-before.json, real-projects-before.json.
  - Code commit a61ef2ac (commit time 2026-11-06T20:46:56Z; M63zp's 300a8372 and 08d61fc6 are ancestors). No runner running before (pgrep empty).
  - Real server (GET only): pid 54255, started Thu 5 Nov 22:13:12 2026; 65 jobs (ready_for_sign_off 57, stuck 3, waiting_for_you 2, approved 2, thrown_away 1; none running/queued/planning - idle); 4 features (a32f6a77 running, left alone); 7 projects.
  - Test server `stop` exit 0 ("stopped (pid 62976)"), `status` "not running". `move-aside --project e2e-front-end-screen` exit 0, printed: `moved: /Users/ryankenny/.phone-models-test/moved-aside/2026-11-06T21-01-43-482Z-e2e-front-end-screen (entry, folder, 1 features, 1 jobs, 1 worktrees)`; dated folder kept (features/, jobs/, projects/, worktrees/, projects.json-entry.json; verifier listed it); projects.json held no e2e-front-end-screen entry right after (grep -c 0). `start` exit 0, `status` running pid 75590, started Fri 6 Nov 21:01:47 2026 (after HEAD's commit time).
  - Runner launched once 2026-11-06T21:01:57Z through the exit-status wrapper, with --real-url and --real-token-file: wrapper pid 75620, bun runner pid 75622 (both alive at 01:41 elapsed). Stdout .harness/evidence/e2e/stdout/e2e-front-end-screen-20261106T210157Z.txt; exit file .harness/evidence/e2e/stdout/e2e-front-end-screen-20261106T210157Z.exit (absent while running). Verifier saw projects.json holding e2e-front-end-screen again after the launch (the runner's own POST /v1/projects re-creating the test project - consistent with no 409; to be confirmed from requests.jsonl). Token greps 0 in every written file.
  - Commit 7d22a7cb.

Phase 1 continuation (run finished 2026-11-06T21:31:36Z; exit file 1 = fail).
- T2 — Run 3 round-log entry and read-only checks   Cheap attempt 1, PASS; verifier PASS (.harness/evidence/M63zq-T2-verifier.log; its Tests exit 1 is the packet's final `grep -c` counting 0 removed lines, as expected). Commit 11865a30 (also files the run folder and the stdout/exit files).
  - Run 3: run id 2026-11-06T21-31-36-405Z-lk68ew, Round 2, code a61ef2ac (report.md says 4b517fd7: HEAD at run end; a61ef2ac..4b517fd7 changed only .harness/). Result fail: job f80c1dc1 stuck, "The step definitions failed their checks 4 times; the last failure was the red gate."; feature 79478229 paused.
  - Run folder holds report.md, feature.json, jobs/f80c1dc1-....json, requests.jsonl, git-log.txt, runner.log, real-server.jsonl (check a). POST /v1/projects 201, 0 responses 409 (check b) - the move-aside worked.
  - Real server: pid 54255 started Thu 5 Nov 22:13:12 2026, unchanged; real-server.jsonl 118 lines, all GET (checks c, d). Test server still running pid 75590.
- T3 — fresh diagnosing agent (routine (2))   Top attempt 4 (AMBIGUOUS: unclear live failure, fix taken without the owner's review), PASS; verifier PASS with citation spot-checks (.harness/evidence/M63zq-T3-verifier.log). Diagnosis: .harness/evidence/e2e/2026-11-06T21-31-36-405Z-lk68ew/diagnosis.md. Cause: the model's TypeScript step expressions held the literal path "src/main.tsx"; in a Cucumber expression "/" is alternation, so 4 feature lines stayed undefined (stuck.output `---U--U-U--U`); the app's step-matching check skips any TypeScript expression with "/" (server/src/jobs/scenarios.ts:112, stepDefinitions.ts:441) and the red gate only says "is undefined" (redGateTypescript.ts:231). Proposed fix (app code, ~20 lines + a unit test, no existing assertion changes claimed): unmatchedNewSteps reads a lone "/" as a literal slash and reports such steps unmatched, with a message saying "/" means "or" and to use {string} or "\/".
- Routine (3): no stop applies (Round 2 < 5; a fix is proposed; real server idle; no assertion change). Fix taken under the standing OK, recorded with the helper (--diagnosis, --milestone M63zr, --agreement 'FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)")', --note); the note to the owner is in the round log's Run 3 entry word for word. Planning/building M63zr is the routine session's work after this milestone.

AC evidence: AC1 - .harness/evidence/M63zq/precheck-and-launch.md, M63zq-T1-verifier.log. AC2 - round-log.md ## Run 3, the run folder, .harness/evidence/M63zq/run3-checks.md (a, b), M63zq-T2-verifier.log. AC3 - diagnosis.md, M63zq-T3-verifier.log, round-log.md ## Run 3 (Agreement, Note to owner, Fix milestone). AC4 - run3-checks.md (c, d), real-server.jsonl, M63zq-T2-verifier.log.

### Validation

Proof-only milestone (no code changed); no test suite applies. Reviewer re-runs read-only:
`cat .harness/evidence/e2e/stdout/e2e-front-end-screen-20261106T210157Z.exit` (1); `grep -n '^## ' .harness/evidence/e2e/2026-11-06T21-31-36-405Z-lk68ew/diagnosis.md` (three headings); `sed -n '/^## Run 3/,$p' .harness/evidence/e2e/round-log.md`; non-GET lines of .harness/evidence/e2e/2026-11-06T21-31-36-405Z-lk68ew/requests.jsonl (POST /v1/projects 201, no 409); `grep -vc '"method":"GET"' .harness/evidence/e2e/2026-11-06T21-31-36-405Z-lk68ew/real-server.jsonl` (0); `ps -o pid=,lstart= -p 54255` (Thu 5 Nov 22:13:12 2026). Artifacts: .harness/evidence/M63zq/run3-checks.md, M63zq-T2-verifier.log, M63zq-T3-verifier.log.

### Review

Cycle 1: PASS (tier Top, model opus, reason HIGHEST_TASK_TOP — T3 diagnosis routed Top inside the diff; scope FULL, diff a61ef2ac..d4782a9b). AC1-AC4 PASS; 0 BLOCKER, 0 IMPORTANT, 1 OPTIONAL (recorded under Follow-ups). Validation log: .harness/evidence/M63zq-review.log. No report file (PASS).

### Review Cycles

0

### Follow-ups

- Review OPTIONAL (M63zq cycle 1): Run 3's round-log entry already names fix milestone M63zr and tells the owner the fix 'is being built now', though M63zr is not yet planned (routine step (3).5 says tell the owner once the fix milestone is planned). Plan M63zr and its requirements amendment before the next run; if M63zr differs from the note, correct the Run 3 note via the helper and tell the owner. Future note criteria could be worded 'after the fix milestone is planned'.
- Next loop step (routine (4)): plan M63zr from Run 3's diagnosis (app code fix in stepDefinitions.ts unmatchedNewSteps + unmatched-message hint), amend requirements under the FR137 standing OK, build and review, then move Run 3's leftovers aside, restart the test server and re-run feature (a) as Run 4 (Round 3). The implementer must confirm no existing M51za/patternUnmodelled test assertion changes.
- The round-log helper appendRun does not write the "Loop ended (last entry only)" line; T2 added it by hand.
- Planned 2026-11-06 as the second part of AC137's split (see M63zp). 4 criteria; shape OK (live round over HTTP on the test server). Proof only, one signal, not split further. Replaces M63zo's live re-run (M63zo settled DEFERRED; its AC2 is carried here as M63zq-AC2, re-worded for Round 2 by AC137).
- Round numbering: Round 1 was M63zn's fix (Run 2 its re-run); M63zp's setup-only fix counts as a round (FR137 as amended), so Run 3 is Round 2. The loop stops for the owner after 5 rounds without the end condition.
