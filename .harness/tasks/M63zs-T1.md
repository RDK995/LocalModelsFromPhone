TASK M63zs-T1 — Phone alert sender: settle the channel, build it, send one real alert

Routing: tier Mid, model sonnet, reason_code NOT_EASILY_VERIFIED, detail: which channel reaches the owner's phone from a background process must be probed on this Mac; the send's exit result is the only oracle.

Goal:
A small alert sender the loop driver can call from a background (detached, no terminal) process to put a short plain-words message on the owner's iPhone, with the channel chosen from what actually works on this Mac, plus one real alert sent from a detached process and its result filed.

Relevant Requirements:
.harness/requirements.md FR141 (lines 1668-1698; especially (4) and "how the alert reaches the phone, settled at planning; if no alert can be sent from the background, the build stops and the owner is told"), AC139 (lines 2764-2774). Milestone M63zs-AC4 in .harness/milestones.md (section "## M63zs").

Acceptance Criteria:
- Channel probe, in this order, recorded in `.harness/e2e/driver-alert.md` (what was tried, the exact command, its exit status/output, the decision and why):
  1. Claude's own phone notification: is there any way to make the Claude app on the phone show a notification from a headless/background process using the installed CLI (`~/.local/bin/claude`, 2.1.319; check `claude --help`, `claude agents --help`, `claude remote-control`-style options)? Do NOT start a paid/long model session to test this; a CLI capability that does not exist is a "no".
  2. macOS Messages (iMessage) to the owner's own account via `osascript` (Messages signed in on this Mac delivers to the owner's iPhone). Discover the owner's own iMessage handle from the Messages app's configured account (e.g. AppleScript against Messages' accounts/services) rather than guessing.
  3. Any other channel that needs NO new third-party account and NO app install on the phone.
  Use the first that works. Do not sign up for any third-party service. If none can send from a background process, stop and return BLOCKED with the probe record — do not invent one.
- `server/scripts/e2e-alert.ts` exports `sendAlert(text: string, opts?: AlertOptions): Promise<AlertResult>` where `AlertResult = { ok: boolean; channel: string; detail: string }`, with the transport injectable (`opts.transport`) and a file transport (`opts.toFile` path: appends one line `<ISO time>\t<text>` and returns ok, channel "file") used by practice runs and tests. The real transport never throws; a failure is `ok: false` with the reason in `detail`.
- CLI: `cd server && bun run scripts/e2e-alert.ts send --text '<text>' [--to-file <path>]` exits 0 when sent, 1 when not, and prints one line `alert: sent via <channel>` or `alert: not sent: <reason>`.
- The owner's handle (phone number / Apple ID email) is NOT written into any file in the repository. Either discover it at send time, or keep it in a config file outside the repo (e.g. `~/.config/harness-e2e/alert.json`, mode 600); document which in the header comment and in `.harness/e2e/driver-alert.md` (without the handle itself). No token is ever written anywhere.
- Text is sent as given; the sender rejects empty text and trims to at most 400 characters.
- Unit tests `server/scripts/e2e-alert.test.ts` (red first): file transport appends the line; an injected failing transport gives ok:false and CLI exit 1; empty text refused; long text trimmed; the real transport's AppleScript (or command) is built with the text safely escaped (quotes, backslashes, newlines) — test the builder function, do not send in tests.
- ONE real send, from a detached process (spawned so it outlives its parent, no terminal attached — e.g. `nohup ... &` from a shell that then exits, or Bun spawn detached + unref), with this exact text: `Test from the Mac: the automatic test loop can now reach your phone. Nothing to do.` Record in `.harness/evidence/e2e/driver/alert-test-send.md`: the UTC time, the command used (no handle), the exit status, the printed line. Exactly one real send in total for this task (do not send again on retries of your own work unless the first send failed).

Relevant Files:
- server/scripts/e2e-runner.ts, server/scripts/e2e-round-log.ts (existing script style: header comment, exported functions, `import.meta.main` CLI)
- server/scripts/e2e-round-log.test.ts (test style, bun:test)
- /Users/ryankenny/.claude/CLAUDE.md "Ask questions like I'm 10" (style of the alert words)

Files Allowed To Change:
- server/scripts/e2e-alert.ts (new)
- server/scripts/e2e-alert.test.ts (new)
- .harness/e2e/driver-alert.md (new)
- .harness/evidence/e2e/driver/alert-test-send.md (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies.
- Do not weaken tests. Red, green, refactor.
- Never contact 127.0.0.1:7789 (owner's real server). Never push. Never `git stash`. Do not commit (the orchestrator commits).
- The project's PreToolUse hook rejects shell commands containing the words `while` or `until` (even inside strings): avoid those words in Bash commands; use a script file if you need a loop.
- If macOS shows a permission dialog (Automation for Messages) you cannot answer, record that and return BLOCKED with what is needed.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-alert.test.ts

Return:
- Summary (include the channel chosen and the real send's exit status and printed line)
- Files changed
- Tests run
- Test result
- Unresolved issues

Previous Attempt (cumulative):
- Attempt 3 (Mid, sonnet), 2026-11-07, phase 1: BLOCKED, not a capability failure. Probes 1 and 3 settled NO (see .harness/e2e/driver-alert.md, keep those sections, update section 2 and the Status). Probe 2 hung 120 s with AppleEvent timed out (-1712): the macOS Automation permission dialog. No code was built and no alert sent.
- Since then the owner granted the Messages control permission at the Mac (2026-11-07). Orchestrator re-probe, 2026-11-07: `osascript -e 'with timeout of 25 seconds' -e 'tell application "Messages" to get {service type, enabled} of every account' -e 'end timeout'` returned at once with `execution error: Messages got an error: AppleEvent handler failed. (-10000)` exit 1. So the event is now delivered (no timeout), but that property query fails. Try other Messages dictionary forms (e.g. `get id of every account`, `get description of every account`, `every service`, `participants`/`buddies`, `send "..." to participant <handle> of account id <id>`, `account 1 whose service type = iMessage`) and `sdef /System/Applications/Messages.app` to read the real dictionary. Use short AppleScript timeouts (`with timeout of 25 seconds`) on every probe. There is no `timeout` command on this Mac.
- Retry note: this is a fresh attempt at the same rung (Mid); the ladder was not climbed because the earlier stop was an external permission, not a failure.
- Attempt 3 rerun (Mid, sonnet), 2026-11-07, phase 2: BLOCKED, not a capability failure. Messages now answers (no -1712). Findings (full record in .harness/e2e/driver-alert.md section 2): 4 accounts; enabled true,true,false,false; connection connected,connected,disconnected,disconnected; account 1 service type `SMS`; account 2 service type query fails -10000; self participants have empty handle `e:`; 0 chats; com.apple.imservice.ids.iMessage.plist ActiveAccounts/OnlineAccounts empty (no iMessage account signed in). Contacts `get count of (emails of my card)` timed out -1712 (second Automation dialog).
- Since then (2026-11-07) the owner allowed the Contacts access dialog ("allowed contacts"). They did NOT create ~/.config/harness-e2e/alert.json.

Instructions for this attempt (phase 3, Mid, sonnet — fresh attempt at the same rung; the earlier stops were external permissions):
1. Read the owner's own address from their contact card in Contacts: e.g. `osascript -e 'with timeout of 25 seconds' -e 'tell application "Contacts" to get value of phones of my card' -e 'end timeout'` and the same for `emails`. NEVER print, log, record or commit the address itself: in shell commands pipe the result into a count or a masked form (e.g. last 2 digits only, or just "found N phones, M emails") so the value never appears in any output you keep. In every record and in your return, refer to it only as "owner's card address".
2. Confirm Messages can send to it: prefer an enabled, connected iMessage account if one exists; otherwise the enabled, connected SMS account (account 1, service type SMS, relayed through the paired iPhone). An SMS to the owner's own phone number through the relay is the expected route. Use `sdef /System/Applications/Messages.app` for the real dictionary forms (`send "..." to participant "<addr>" of account id "<id>"`, or `buddy`/`participant` forms). Use `with timeout of 25 seconds` on every AppleScript call.
3. Build the sender per the acceptance criteria above. At send time the address comes from, in order: `~/.config/harness-e2e/alert.json` `{"to": "..."}` if present (optional override, not required), else the owner's contact card (Contacts "my card": first mobile/iPhone phone, else first phone, else first email). The address never appears in `detail`, in the CLI's printed line, in thrown errors or in any file; `detail` may say "owner's card address" or "alert.json address". Test the address-choosing function with fake card data (no real Contacts call in tests).
4. Exactly one real send from a detached process with the exact test text above, result filed in .harness/evidence/e2e/driver/alert-test-send.md (no address). Note: osascript's `send` returning without error means Messages accepted it; record that honestly (it is not proof of receipt).
5. Update .harness/e2e/driver-alert.md: keep sections 1 and 3, update section 2 and the Status with what worked, the source of the address (without the address), and how the sender finds it.
6. If Contacts still times out (-1712), or the card has no phone/email, or Messages refuses the send, stop and return BLOCKED with the exact result.

- Attempt 3 rerun (Mid, sonnet), 2026-11-07, phase 3: BLOCKED, not a capability failure. Contacts answers `get name` but every card-data request times out -1712. No address read, no code built, nothing sent.
- Since then (2026-11-07) the owner created `~/.config/harness-e2e/alert.json` themselves: mode 600, a non-empty `"to"` field holding their mobile number (orchestrator confirmed mode and field presence without printing the value).

Instructions for this attempt (phase 4, Mid, sonnet — fresh attempt at the same rung; the earlier stops were external):
1. The address comes ONLY from `~/.config/harness-e2e/alert.json` `{"to": "..."}` (path overridable via `opts.configPath` / `--config <path>` for tests). Drop the Contacts path entirely (do not call Contacts). Missing file, unreadable JSON, or empty/absent `to` gives `ok: false` with a plain reason such as "no alert address configured" — never throws. Do not require or check mode 600 to send, but the header comment and driver-alert.md say the file should be mode 600 and outside the repo.
2. NEVER print, log, record or commit the address. In shell probes, never `cat` the file; read it only inside the program or pipe into a length/masked form. In every record and in your return refer to it only as "owner's alert address". `detail`, the CLI line, and errors may say "alert.json address" but never the value.
3. Tests use a fake config file in a temp dir and a fake/injected transport — never the real `~/.config/harness-e2e/alert.json`, never a real send. Test: config reading (present / missing / bad JSON / empty to), file transport, failing transport -> ok:false and CLI exit 1, empty text refused, long text trimmed to 400, AppleScript builder escapes quotes, backslashes and newlines (and that the address is passed safely too, e.g. via `on run argv` arguments rather than interpolation, which is preferred).
4. Real transport: Messages via `osascript`, `with timeout of 25 seconds`. Prefer an enabled, connected iMessage account if one exists; otherwise the enabled, connected SMS account (service type SMS, relayed through the paired iPhone). Use `sdef /System/Applications/Messages.app` for the real dictionary forms. Passing text and address as `osascript` argv (`on run argv`) avoids escaping problems and keeps the address out of the script text.
5. Exactly one real send from a detached process (e.g. a shell `nohup ... > <scratch log> 2>&1 &` that then exits, or Bun spawn detached+unref), exact text `Test from the Mac: the automatic test loop can now reach your phone. Nothing to do.` File the result in `.harness/evidence/e2e/driver/alert-test-send.md`: UTC time, command (no address), exit status, printed line. `send` returning without error means Messages accepted it; record that honestly (not proof of receipt). If it fails, you may make at most one corrected second send only if the first clearly did not go out; record both.
6. Update `.harness/e2e/driver-alert.md`: keep sections 1 and 3 and the earlier history, update section 2 and the Status: channel used, address source (alert.json, without the value), how the sender finds it.
7. If Messages refuses the send, stop and return BLOCKED with the exact result (no address in it).
8. Before returning, run `grep -rn` for the address digits is NOT allowed (it would print them); instead run a program-side check: a small bun one-liner that reads alert.json and reports only `true/false` for whether its `to` value appears in any of the four changed files and in the evidence log. Report that boolean.

- Attempt 3 rerun (Mid, sonnet), 2026-11-07, phase 4: worker PASS — sender built (server/scripts/e2e-alert.ts, 11 tests), one real detached send 2026-11-07T10:29:08Z, exit 0, printed "alert: sent via messages" (Messages accepted it, through the SMS account; no iMessage account is signed in).
- Owner report 2026-11-07 after that send, verbatim: "Nothing received." The send was accepted by Messages but did NOT reach the owner's phone. Exit 0 is therefore not evidence for M63zs-AC4; T1 is not accepted on it.

Instructions for this attempt (phase 4b, Mid, sonnet — DIAGNOSE first; code already exists, keep it unless the diagnosis needs a change):
1. Find out why Messages accepted the 10:29:08Z send but it did not arrive. Read-only probes first, each AppleScript with `with timeout of 25 seconds`; never print the owner's alert address (mask it: length, last 2 digits at most, or true/false comparisons done inside a program):
   a. Which account/service the send actually used (the account's id, service type, enabled, connection status). Note account 2 whose service-type query failed -10000 — what is it?
   b. Whether a chat now exists for the owner's alert address and its messages' state: e.g. `get id of every chat`, the chat's account/service, and in `~/Library/Messages/chat.db` (read-only, `sqlite3 -readonly`; may be "Operation not permitted" — record if so) the message row for that text: `is_sent`, `is_delivered`, `error`, `service`, `date`. Do not select the handle id column's value into output; select only masked/boolean forms.
   c. Number format: does the stored `to` look like an international form (+ and country code) vs national? Report only the shape (e.g. "starts with +44, 13 chars" or "starts with 0, 11 chars"), not digits.
   d. Whether SMS relay looks enabled (Messages SMS account connection state; any relay/forwarding prefs readable under ~/Library/Preferences such as com.apple.madrid / com.apple.imagent — report key names and booleans only).
2. Decide the cause from evidence. If a code change is clearly indicated (e.g. wrong account chosen, needs `+`-normalised number, needs `buddy` vs `participant` form), make it in server/scripts/e2e-alert.ts with a test, then make AT MOST ONE further real send from a detached process with the exact text `Test from the Mac: the automatic test loop can now reach your phone. Nothing to do.`, appended to .harness/evidence/e2e/driver/alert-test-send.md with what changed and why. If no diagnosed change exists, DO NOT send again.
3. If the cause is something only the owner can change (e.g. "Text Message Forwarding" off on the iPhone for this Mac, no iMessage sign-in, the number in alert.json in the wrong form — do NOT edit alert.json yourself), return BLOCKED stating exactly what the owner must change, in plain words.
4. Record everything (commands, exit statuses, masked results, conclusion) in .harness/e2e/driver-alert.md section 2 and Status, including the owner's words "Nothing received." against the 10:29:08Z send. Also add the owner's words to alert-test-send.md.

- Attempt 3 rerun (Mid, sonnet), 2026-11-07, phase 4b diagnosis: BLOCKED (owner-side). Send used account 1 (SMS); the chat it created has service "any"; no iMessage sign-in on this Mac (ActiveAccounts/OnlineAccounts empty); address shape is correct international form; chat.db unreadable. No code defect, no second send.
- Owner update 2026-11-07, verbatim: "Forwarding was off, turned it on now" — Text Message Forwarding to this Mac is now ON on the iPhone. This is the diagnosed change.

Instructions for this attempt (phase 4c, Mid, sonnet):
1. Record the owner's words "Forwarding was off, turned it on now" in .harness/e2e/driver-alert.md (section 2 and Status) and in .harness/evidence/e2e/driver/alert-test-send.md.
2. Read-only re-check first (AppleScript `with timeout of 25 seconds`; never print the address or a chat id — count/boolean/masked only; do NOT run `get id of every chat`): accounts' enabled/connection/service type, and whether com.apple.imservice.ids.iMessage.plist ActiveAccounts/OnlineAccounts are still empty. Record results.
3. Then make the ONE further real send, from a detached process, same sender, same exact text `Test from the Mac: the automatic test loop can now reach your phone. Nothing to do.` File in alert-test-send.md as send 2: UTC time, command (no address), exit status, printed line, the pre-send re-check result, and "Delivery: awaiting owner confirmation" — exit 0 is NOT delivery. No further sends after this, whatever the result.
4. No code change unless the re-check shows the sender would pick a now-available iMessage account wrongly; if so, explain and stop before sending (return BLOCKED) rather than changing code.
