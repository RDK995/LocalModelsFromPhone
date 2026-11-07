## M63zs — One command starts a background driver on the Mac that runs the fix loop's steps itself, each judgement step in a fresh Claude session, stops at every agreed stop or a step failing twice, alerts the owner's phone, and is proven by a practice run with fake steps

Status: DONE

### Outcome

FR141 (AC139 build and practice part). Owner 2026-11-07: a completely automated loop of test, fix, test, fix ("Background on the Mac (Recommended)", "Phone notification (Recommended)", "Automate first (Recommended)", write-up "Yes, save it and build (Recommended)"). Split from AC139 at planning on IMPLEMENTATION_PLUS_LIVE_PROOF: this part builds and proves the driver with fake steps; M63zt starts it for real. Signals for this part: none beyond that (one subsystem, the Mac ops / e2e tooling C9: a driver program under server/scripts/, its stop command, the alert sender, .harness/e2e/routine.md rewritten for the driver; about 3-4 production files; 3-5 worker tasks). The driver runs FR137's steps in order with no one at the keyboard: run a feature through the runner and wait for it; on a fail, a fresh diagnosing session; then a session that writes the amendment and plans the fix milestone (no requirements round, standing OK quoted); harness implement and review of that milestone; test-server stop, move-aside, start; the re-run. Each judgement step is a fresh headless Claude session (claude CLI 2.1.319 at ~/.local/bin/claude) allowed to edit, run commands and commit in this repository without prompts; it never pushes, never commits on or merges into main, never restarts the real server (com.harness.server, 127.0.0.1:7789) and sends it GET only. Steps with no judgement (runner launch and wait, test-server control) may be done by the driver itself. The driver survives the starting terminal closing and keeps the Mac awake (caffeinate). It stops at every FR137 stop and when one step fails to finish twice in a row (crash, no result or its time limit); at any stop or FR138's end condition it sends a short plain-words alert to the owner's phone; other notes go to the round log only. One command stops it cleanly, keeping commits and the round log. How the alert reaches the phone is settled from what works at task planning (first choice: Claude's own phone notification); if no channel can send from the background, the milestone is BLOCKED and the owner told. The project's hook forbids shell while/until polling: the driver is a program, not a shell loop. Built red, green, refactor; focused tests and server typecheck only (owner 2026-10-18).

Owns: FR141. Traces to: FR141, AC139, FR137, FR134, FR136, FR138.

### Architecture

C9

### As-Built

.harness/as-built/M63zs.md — RECORDED: C9 and NEW-e2e-round-log observed, 8 edges; 3 claim mismatches (e2e-round-log not claimed; C9 Responsibility text does not list the loop driver/sessions/alerts/practice run, only D-M63zs-1 does; C9 Location ops/ but files are under server/scripts/)


### Acceptance Criteria

- [x] **M63zs-AC1**: One documented command starts the driver in the background; a practice run with fake steps (no real model, no live run, no real server) shows it keeps running after the starting terminal's shell exits, keeps the Mac awake while running, and runs the steps in FR137's order with each judgement step as its own fresh process (AC139, FR141 (1), (2)).
- [x] **M63zs-AC2**: In the practice run a pass goes on to the next feature in turn, and a fail goes through diagnose, amend, plan, build, review, test-server restart with move-aside, and the re-run, each recorded in a practice round log (AC139, FR137, FR141 (1)).
- [x] **M63zs-AC3**: The practice run stops at a planted FR137 stop (a diagnosis with no fix) and at a planted step that fails twice; each stop sends the alert with a plain-words reason, and the documented stop command ends a running loop cleanly with the round log kept (AC139, FR141 (3), (4), (5)).
- [x] **M63zs-AC4**: One real alert sent by the driver's alert sender is recorded as reaching the owner's phone (the send's result filed; the owner's receipt is not asked for mid-build), and the routine (.harness/e2e/routine.md) describes the driver-run loop with every judgement step's session given only its own inputs (AC139, FR141 (4), FR137 as amended).
- [x] **M63zs-AC5**: Checks show the driver's sessions are started without push rights and refuse main (no push in any step's command or instructions; a step on main is refused), and the practice run sent nothing to 127.0.0.1:7789; server typecheck and the milestone's focused tests pass with counts recorded (AC139, FR141 (2)).

### Baseline

6ae38778412eca57077d708977a80c8ca1fcdf53 on m63zs-loop-driver (tree clean apart from the owner's untracked reports/ and research_notes/ files, left alone and not committed)

### Evidence

Phase 1 (implementation). Accepted and committed:
- T2 — loop driver core (server/scripts/e2e-driver-core.ts)   Mid attempt 3, PASS (ORDINARY_IMPLEMENTATION); verifier 20 pass exit 0 (.harness/evidence/M63zs-T2-verifier.log); commit f6579a5b
- T2b — alert texts under 400 characters   Cheap attempt 1, PASS; verifier 21 pass exit 0 (.harness/evidence/M63zs-T2b-verifier.log); commit 7e4dbed0
- T3 — headless session launcher (server/scripts/e2e-driver-sessions.ts; flags from claude 2.1.319 --help: -p, --output-format json, --permission-mode bypassPermissions, --permission-prompts none, deny rules in --disallowedTools and --settings, --name)   Top attempt 4 (SECURITY), verifier FAIL on one gap (build/review prompt did not state its input/output) → correction T3b Cheap attempt 1, PASS; verifier 58 pass exit 0, strict tsc exit 0, fixture byte-identical to live --help (.harness/evidence/M63zs-T3-verifier.log, M63zs-T3b-verifier.log); committed together
Blocked:
- T1 — phone alert sender   Mid attempt 3, BLOCKED: no channel can send from the background yet (probe record .harness/e2e/driver-alert.md). Not a capability failure; ladder not climbed.
Not started (packets on disk): T4 driver command, T5 practice run, T6 routine rewrite.

Problem:
The driver has no way yet to put a message on the owner's phone from the background. Claude's CLI (2.1.319) has no phone-notification command. Sending an iMessage through the Messages app with osascript hangs for 120 s and fails with "AppleEvent timed out (-1712)", twice; this is almost certainly macOS's "wants to control Messages" permission dialog waiting for a click nobody can give from here. Mail has no relay. No other channel exists without a new account or a phone app.

Requirement/milestone affected:
FR141 (4), AC139; M63zs-AC4 (one real alert), and T1/T4/T5 which use the sender. FR141 says: if no alert can be sent from the background, the build stops and the owner is told.

Attempts made:
1. T1 (Mid, sonnet): `claude --help`, `claude agents --help`, `claude remote-control --help` — no notification path.
2. T1: `osascript -e 'tell application "Messages" to get {id, service type, enabled} of every account'` — exit 1 after 120 s, -1712; second probe hung the same way and was killed; `ls ~/Library/Messages` "Operation not permitted".
3. T1: `mail`/`sendmail` present, no relayhost (`postconf -n`), owner address unknown; `msmtp` absent.

Remaining issue:
The Messages permission (and that Messages is signed in to iMessage) can only be given by the owner at the Mac. A permission dialog may already be showing on the Mac's screen.

Recommended decision:
Owner allows the harness's app (Terminal / Claude) to control Messages — click Allow on the dialog if it is showing, or turn it on in System Settings > Privacy & Security > Automation — and confirms Messages is signed in. Then the next implementation phase reruns T1 (sender, one real send from a detached process), T4, T5 and T6. Alternative: the owner names another channel (would need a new account or phone app, which FR141 planning ruled out).

Unblocked 2026-11-07 (owner, at the Mac): "I've given the permissions on the Mac now continue with implement loop" — the Messages control permission is granted. Next phase reruns T1 (probe, sender, one real send from a detached process), then T4, T5, T6.

Phase 2 (implementation, 2026-11-07) BLOCKED again on T1, for a new reason:
- T1 — phone alert sender   Mid attempt 3 rerun, BLOCKED. The Messages permission works now (requests answer at once, no -1712), but Messages has no address for the owner: no active iMessage account (com.apple.imservice.ids.iMessage.plist ActiveAccounts/OnlineAccounts empty), 0 chats, the self participants' handle is empty; account 2's service-type query fails -10000. Asking Contacts for the owner's own card timed out -1712 (a second Automation dialog). Nothing guessed, nothing sent, no code built. Orchestrator re-checked the chat count and the plist. Record: .harness/e2e/driver-alert.md. T4, T5, T6 not started (T4 needs the sender).

Problem:
Messages accepts the harness's requests now, but it has no iMessage address for the owner to send to, and the other place to look (Contacts) is behind its own unanswered permission dialog.

Requirement/milestone affected:
FR141 (4), AC139; M63zs-AC4; T1, and T4/T5 which use the sender.

Attempts made:
1. Phase 1: Messages request timed out (-1712), the permission dialog. Owner granted it.
2. Phase 2: Messages answers; no active iMessage account, 0 chats, empty self handle; Contacts query -1712.

Remaining issue:
The sender needs the owner's own iMessage address (phone number or Apple ID email), or Messages signed in to iMessage.

Recommended decision:
Owner, at the Mac: check Messages > Settings > iMessage is signed in; then create ~/.config/harness-e2e/alert.json (mode 600, outside the repo) with {"to": "<phone number or Apple ID email>"}. The next phase reruns T1 reading the address from that file at send time, sends the one test text, then T4, T5, T6.

Unblocked again 2026-11-07 (owner): chose option 2, "allowed contacts" — the Contacts access pop-up is allowed; no alert.json address file was made. Next phase reruns T1 reading the owner's address from their contact card, then T4, T5, T6.

Phase 3 (implementation, 2026-11-07) BLOCKED a third time on T1:
- T1 — phone alert sender   Mid attempt 3 rerun, BLOCKED. Contacts answers `get name`, but every card-data request (`count of phones of my card`, `count of emails of my card` at 25 s and 40 s, `count of people` at 30 s) times out -1712. Orchestrator re-ran `count of phones of my card` (20 s): -1712, exit 1. No address read, nothing guessed, nothing sent, no code built. Record: .harness/e2e/driver-alert.md. T4, T5, T6 not started (T4 needs the sender).

Problem:
The sender still cannot get the owner's own address. Contacts answers simple requests, but every request for card data times out, so the access the owner allowed does not reach the process the harness runs in (or a further dialog is waiting). Messages itself is ready: the SMS account is connected and only lacks a destination.

Requirement/milestone affected:
FR141 (4), AC139; M63zs-AC4; T1, and T4/T5 which use the sender.

Attempts made:
1. Phase 1: Messages request timed out (-1712), the permission dialog. Owner granted it.
2. Phase 2: Messages answers; no active iMessage account, 0 chats, empty self handle; Contacts query -1712.
3. Phase 3 (after "allowed contacts"): Contacts `get name` answers; card-data queries -1712 at 20-40 s, four times (worker) plus once (orchestrator).

Remaining issue:
The sender needs the owner's own address (phone number or Apple ID email) from somewhere a background process can read.

Recommended decision:
Quickest: owner creates ~/.config/harness-e2e/alert.json (mode 600, outside the repo) containing {"to": "<own mobile number>"}; the sender reads it first and sends over the connected SMS account. Alternative: owner checks System Settings > Privacy & Security > Contacts (and Automation > Contacts) that the terminal / Claude app running the harness is switched on. Next phase reruns T1, then T4, T5, T6.

Unblocked a third time 2026-11-07 (owner): chose option 1 — created ~/.config/harness-e2e/alert.json (mode 600, one "to" field, the owner's mobile number) outside the repository. Next phase reruns T1 reading the address from that file (no Contacts lookup), then T4, T5, T6.

Phase 4 (implementation, 2026-11-07), T1 code verified, delivery awaiting the owner:
- T1 — phone alert sender (server/scripts/e2e-alert.ts, e2e-alert.test.ts; address read at send time from ~/.config/harness-e2e/alert.json and passed to osascript as argv; Contacts path dropped)   Mid attempt 3 rerun, worker PASS; verifier 11 pass exit 0, strict tsc exit 0, owner's alert address in no changed file (boolean check, re-run by orchestrator: false for all) (.harness/evidence/M63zs-T1-worker.log, M63zs-T1-verifier.log). Code committed; T1 NOT accepted for M63zs-AC4 until the owner confirms receipt.
- Send 1, detached, 2026-11-07T10:29:08Z: exit 0, "alert: sent via messages" (SMS account). Owner: "Nothing received."
- Diagnosis (worker, read-only): send went through account 1 (SMS); its chat's service is "any"; no Apple ID signed in to Messages on this Mac (iMessage ActiveAccounts/OnlineAccounts empty; iMessage account disabled/disconnected); address is in correct international form; chat.db unreadable. No code defect.
- Owner: "Forwarding was off, turned it on now" (iPhone Text Message Forwarding to this Mac).
- Send 2, detached, 2026-11-07T10:33:04Z: exit 0, "alert: sent via messages". Delivery: awaiting owner confirmation. Pre-send re-check still showed no Apple ID signed in to Messages on the Mac. No further sends.
- Record: .harness/e2e/driver-alert.md, .harness/evidence/e2e/driver/alert-test-send.md. T4, T5, T6 not started (held until the sender is shown to reach the phone).

Owner decision 2026-11-07, alert channel changed from Messages to ntfy: both test texts (10:29Z, 10:33Z) showed "Not Delivered" on the Mac and the owner's own manual retry failed the same way; Messages on the Mac cannot sign in to an Apple Account ("An unknown error has occurred", also after a password reset and with Tailscale off). Offered: keep fixing Apple sign-in, a free phone notification app (ntfy, no account), or email. Owner: "switch to the notification app". This knowingly lifts the planning-time exclusion of a phone app for the alert channel. Setup: the ntfy server and an unguessable topic are stored only in ~/.config/harness-e2e/alert.json (fields ntfy_server, ntfy_topic; mode 600, outside the repository); the owner installs the ntfy iPhone app and subscribes to that topic. The topic is a secret: never write it into the repository, logs or evidence.

Phase 5 (implementation, 2026-11-07):
- T1c — alert sender switched to ntfy (server/scripts/e2e-alert.ts, e2e-alert.test.ts: POST of the text to <ntfy_server>/<owner's ntfy topic>, Title header, 20 s timeout, both read from alert.json at send time; topic masked in every failure detail; Messages/osascript path removed)   Mid attempt 3, worker PASS; verifier 16 pass exit 0, strict tsc exit 0, topic leak check 0 files, no remaining import of the removed functions (.harness/evidence/M63zs-T1c-worker.log, M63zs-T1c-verifier.log). Verifier FAIL was on criteria with no dedicated test (CLI success line, 20 s timeout, header comment, option name configPath vs the packet's "config"); orchestrator judged: timeout and CLI line present in code (lines 68, 109), CLI success line exercised by the live send T1d, configPath is the existing name (packet wording error). Accepted; commit bdb038ee.
- T1d — one real ntfy send, detached, 2026-11-07T11:16:06Z: printed `alert: sent via ntfy (HTTP 200, id xfWFFAPbhRvy)` (orchestrator re-read the output file); Cheap attempt 1, PASS; commit e15e0fe4. Owner receipt 2026-11-07: ARRIVED on the phone, text pasted back verbatim ("Test from the Mac: the automatic test loop can now reach your phone through ntfy. Nothing to do."). Record: .harness/e2e/driver-alert.md, .harness/evidence/e2e/driver/alert-test-send.md. M63zs-AC4 alert part: sent and received (routine part pending T6).
- T4 — driver command (server/scripts/e2e-driver.ts start|run|stop|status, e2e-driver.test.ts; e2e-round-log.ts additions appendStepNote/endRoundLog)   Mid attempt 3, worker PASS 34 pass; verifier tests exit 0 but strict tsc exit 2 (TS2367 in the test's fakeRunner) and untested stop/caffeinate details (.harness/evidence/M63zs-T4-verifier.log) -> correction T4b Cheap attempt 1, PASS: dead branch removed, caffeinate `-i -s -w <driver pid>` asserted; verifier 34 pass, 149 expects, strict tsc exit 0, round-log diff 38 insertions 0 deletions, no leftover processes (.harness/evidence/M63zs-T4b-verifier.log; its FAIL on e2e-round-log.ts being outside T4b's list is a misattribution: that file is T4's, in T4's allowed list). Accepted together.
Phase 6 (implementation, 2026-11-07):
- T5 — practice run with fake steps (server/scripts/e2e-driver-practice.ts, e2e-driver-practice.test.ts, fixtures/e2e-driver-practice/{claude,runner,test-server}; e2e-driver.ts unchanged, --repo-root points build/review at the practice state file)   Mid attempt 3 (NOT_EASILY_VERIFIED), PASS; verifier 5 pass 71 expects exit 0, four scenarios as planned, no 7789 in any commands.log/driver.log, no ntfy request, alerts only to files, no nested .git, no leftover processes; red-first not verifiable (.harness/evidence/M63zs-T5-worker.log, M63zs-T5-verifier.log); commit 41a2753f. Evidence: .harness/evidence/e2e/practice/summary.md (Overall PASS): full end-condition (run:pass > run:fail > diagnose > plan-fix > build > review > restart > run:pass > run:pass > run:pass > end; 4 judgement steps, 4 distinct pids), no-fix, failed-twice (2 diagnose pids), stop-command stop-requested ("driver stopped", round log ended and kept); one alert each; starting shell exited while the driver was alive; caffeinate -i -s -w <driver pid> seen.
- T6 — routine rewritten for the driver (.harness/e2e/routine.md)   Cheap attempt 1, PASS; verifier PASS with one discrepancy (build/review bullets claimed instructions implementPrompt does not give) (.harness/evidence/M63zs-T6-verifier.log) -> T6b Cheap attempt 1, PASS (.harness/evidence/M63zs-T6b-verifier.log); commit 79d6b1e3.
- T6c — milestone validation then failed 4 tests in e2e-round-log.test.ts: T6 had added a "Step:" label to the round-log entry field list, which e2e-round-log.ts reads. Correction: the line moved out of the list into a note paragraph (no code or test changed). Cheap attempt 1, PASS; verifier 14 pass 0 fail (.harness/evidence/M63zs-T6c-verifier.log); commit d86c1aeb.
- A1 — archiving check: nothing eligible (227 sections already stubs; M63zq is the most recently settled, protected); milestones.md unchanged.
- AC5 checks: e2e-driver-sessions.test.ts (deny rules for git push / checkout main / switch main; no arg mentions push outside them), e2e-driver.test.ts "branchCheck is ok on a work branch and refused on main"; practice has7789 false in every scenario.
- The pre-existing `caffeinate -i -t 300` process was left alone.

### Validation

- `cd server && bun test scripts/e2e-alert.test.ts scripts/e2e-driver-core.test.ts scripts/e2e-driver-sessions.test.ts scripts/e2e-driver.test.ts scripts/e2e-driver-practice.test.ts scripts/e2e-round-log.test.ts scripts/e2e-round-log-standing-ok.test.ts` -> exit 0, 134 pass, 0 fail, 703 expect() calls, 7 files (.harness/evidence/M63zs-validation.log)
- `cd server && bunx tsc --noEmit --strict --skipLibCheck --target es2022 --module esnext --moduleResolution bundler --types bun-types scripts/e2e-alert.ts scripts/e2e-alert.test.ts scripts/e2e-driver-core.ts scripts/e2e-driver-core.test.ts scripts/e2e-driver-sessions.ts scripts/e2e-driver-sessions.test.ts scripts/e2e-driver.ts scripts/e2e-driver.test.ts scripts/e2e-driver-practice.ts scripts/e2e-driver-practice.test.ts scripts/e2e-round-log.ts` -> exit 0, no output (server/tsconfig.json covers src/** only, so `bun run typecheck` does not check these files)

### Review

Cycle 1 (2026-11-07): CHANGES REQUIRED, scope SUBSTANTIVE, diff 6ae38778..46cd55cd, report .harness/reviews/M63zs-cycle1.md, log .harness/evidence/M63zs-review.log. AC1-AC5 PASS; findings 0 BLOCKER, 5 IMPORTANT (F1-F5), 3 OPTIONAL (O1-O3).
Pre-correction: d2c1ab7cd9968f92f0c08cc7eeedc311de43a0fc (46cd55cd plus the committed review report and log; no code change)
Corrections: C1 Mid (sonnet) attempt 3 PASS (d9b66b1b): F1, F2, F4, O1, O2, O3; C2 Mid (sonnet) attempt 3 PASS (f31435e6): F3; C3 Cheap (haiku) attempt 1 PASS (52b41f1e): F5 (D-M63zs-1, Material: yes, agreed by the owner via FR141 and the 2026-11-07 ntfy decision). All eight findings RESOLVED.
Correction validation (verifiers, foreground): core/driver/practice/round-log 5 files 69 pass 0 fail (.harness/evidence/M63zs-C1-verifier.log); sessions 62 pass 0 fail (.harness/evidence/M63zs-C2-verifier.log); strict tsc over the driver files exit 0 (both). No real alert sent, nothing to 127.0.0.1:7789.
Correction diff: `git diff d2c1ab7cd9968f92f0c08cc7eeedc311de43a0fc HEAD`. Files changed (excluding .harness/ records): server/scripts/e2e-driver-core.ts, server/scripts/e2e-driver-core.test.ts, server/scripts/e2e-driver.ts, server/scripts/e2e-driver.test.ts, server/scripts/e2e-driver-sessions.ts, server/scripts/e2e-driver-sessions.test.ts, .harness/e2e/routine.md, .harness/architecture.md.
Files no finding named: server/scripts/e2e-driver.test.ts (F2/F4/O2 'a driver test') and server/scripts/e2e-driver-sessions.test.ts (F3 'a sessions test'). Test files only, each within its finding's suggested correction but not named by path; no production file outside the findings changed.

Cycle 2 (2026-11-07): CHANGES REQUIRED, scope SUBSTANTIVE, diff d2c1ab7c..e1053af8, report .harness/reviews/M63zs-cycle2.md, log .harness/evidence/M63zs-review-cycle2.log. AC1-AC5 PASS; cycle 1 findings all resolved; new findings 0 BLOCKER, 2 IMPORTANT (N1, N2), 1 OPTIONAL (O-a).
Pre-correction: 22004319ac3a7326c6ad52d8c4a5347af862be13 (e1053af8 plus the committed cycle 2 review report and log; no code change)
Corrections: C4 Mid (sonnet) attempt 3: worker PASS, verifier FAIL on one untested clause (whitespace-only stop, reason string not asserted; code correct on reading) -> C4b Cheap (haiku) attempt 1 PASS, test-only addition; C4+C4b accepted together (09c1f614): N1, O-a code part. C5 Cheap (haiku) attempt 1 PASS (d049de2c): N2, O-a routine part. All three findings RESOLVED.
Correction validation (verifiers, foreground): core/driver/practice/round-log 4 files 64 pass 0 fail, 381 expect() calls, strict tsc over the driver files exit 0 (.harness/evidence/M63zs-C4b-verifier.log; earlier C4-only run 63 pass, .harness/evidence/M63zs-C4-verifier.log); round-log 2 files 14 pass 0 fail, routine greps as required (.harness/evidence/M63zs-C5-verifier.log). New tests reasoned red against the 22004319 code by the C4 verifier (not run red). No real alert sent, alert.json not read, nothing to 127.0.0.1:7789.
Correction diff: `git diff 22004319ac3a7326c6ad52d8c4a5347af862be13 HEAD`. Files changed (excluding .harness/ task and evidence records): server/scripts/e2e-driver.ts, server/scripts/e2e-driver.test.ts, server/scripts/e2e-driver-core.ts, server/scripts/e2e-driver-core.test.ts, .harness/e2e/routine.md.
Files no finding named: server/scripts/e2e-driver.test.ts and server/scripts/e2e-driver-core.test.ts are not named by path, but N1's suggested correction asks for 'a driver test' and 'a core test' and O-a's for the F4 driver test. Test files only; no production file outside the findings changed.

Cycle 3 (final): PASS — fresh reviewer, tier Mid/sonnet (HIGHEST_TASK_MID: correction tasks C4, C4b, C5 Mid/Cheap), diff 22004319..d6dc4ebf, every criterion graded: AC1-AC5 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Focused tests 150 pass 0 fail 780 expect(); strict tsc exit 0. Log .harness/evidence/M63zs-review-cycle3.log. No report file (PASS). Cycle-2 review tier corrected to Top/opus in state (security-relevant session branch rules).

### Review Cycles

2

### Follow-ups

- As-built (M63zs): architecture.md C9 text drifted — its Responsibility does not mention the loop driver, sessions, alerts or practice run (only D-M63zs-1 does), and its Location says ops/ while the files are under server/scripts/; e2e-round-log appears as an unclaimed component. Recorded, not a gate.
- Owner 2026-11-07: "keep it in the app project for now" — the loop driver stays in this repository (server/scripts/), not moved into the harness as a general tool; revisit later if wanted.
- Planned 2026-11-07 from FR141/AC139 (owner-agreed). Ordered before M63zr: the ids are out of order because existing milestones are never renumbered; the order is M63zs, M63zt, then M63zr (built by the driver), then Run 4 and later rounds by the driver, then M64.
- server/tsconfig.json includes only src/**, so `bun run typecheck` does not check server/scripts/; the new driver files are typechecked with an explicit strict tsc over the files (record that command in Validation).
- e2e-driver-sessions.ts passes only PATH, HOME and GIT_TERMINAL_PROMPT to sessions; whether a headless claude can sign in with only those is unconfirmed (confirm at M63zt's first real step, or widen the env in T4).
- T3 test gaps the verifier named: plan-fix prompt does not say 'and nothing else' for its inputs; diagnose 'commit only those two files' is stated but untested; while/until and tokens rules checked by word presence only.
- Cosmetic: a clipped reason in an alert ends '....' (clip dots plus sentence period).
- T4: the core has no stop kind for plan-fix's 'milestone null + stop' (FR137 assertions stop); the driver returns not-finished with the reason, not retried, so the loop ends "failed-twice" with the reason in the alert. Decide whether a dedicated stop kind is wanted.
- T4: diagnose code paths fixed to server/src and server/scripts; test-server token file fixed at ~/.phone-models-test/token (no options).
- T1c: CLI success line and the 20 s fetch timeout have no dedicated unit test (the live send exercised the CLI line).
- milestones.md is about 3380 lines, but nothing is archivable (A1): 227 sections are already stubs and M63zq is protected as the most recently settled.
- T5: practice round-log "Run folder" pointers name .harness/evidence/e2e/<run id>/ but practice runs live under <scenario>/repo/runs/<run id>/; the driver passes its default --base-url 127.0.0.1:7799 and token-file path to the fake runner (never contacted).
- T6 routine notes: FR141 (5) "ends cleanly" vs the code's SIGTERM then SIGKILL after 20 s; plan-fix assertion/unplannable stops surface as failed-twice; the move-aside line is not written to the round log; the 8-session-limit stop was added to the routine from the code.
- Cycle 1 C1: the driver-error path's round-log end and its guard are covered by code reading only; no test asserts endRoundLog is called there (verifier note).
- Cycle 1 C3: D-M63zs-1 says 'FR141 is added to Requirement Coverage by this record' following the D-M63zi-1 precedent; the Requirement Coverage table itself lists neither FR134 nor FR141.
- Cycle 2 C4b: e2e-driver.test.ts 'a session past its (short) time limit is killed and not finished' (300 ms limit) failed once with ENOENT on sleep-pids in the C4b worker's run, then passed (worker rerun, verifier run); untouched by this cycle; likely a timing race in the test.
- Cycle 2 C4: createRoundLog runs before the roundLogStarted flag is set, so if createSteps throws after the round log file is created the header-only log is left without an end line (verifier observation; outside O-a's wording).
- Cycle 2 C5: the routine's Stop intro still says each stop 'is written to the round log', which the new driver-error bullet qualifies.
