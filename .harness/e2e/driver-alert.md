# Driver phone alert: channel probe (M63zs-T1, FR141 (4), AC139)

Status: WORKING, RECEIPT CONFIRMED BY OWNER (send 3, 2026-11-07T11:16:06Z; owner 2026-11-07: the alert arrived, text pasted back verbatim). Earlier status: SENT VIA NTFY, DELIVERY AWAITING OWNER. Channel: ntfy (public server https://ntfy.sh; the owner's ntfy topic is read at send time from `~/.config/harness-e2e/alert.json` fields `ntfy_server` and `ntfy_topic`; file mode 600, outside the repo). Send result: printed `alert: sent via ntfy (HTTP 200, id xfWFFAPbhRvy)`. Delivery awaiting owner confirmation (HTTP 200 is not receipt). Previous status was: NOT DELIVERING (phase 4b, 2026-11-07). The owner reported "Nothing received." for the 10:29:08Z Messages send; Messages accepted it but no iMessage account is signed in on this Mac (see Phase 4b). Before that: WORKING (phase 4, 2026-11-07) via macOS Messages (osascript), address from `~/.config/harness-e2e/alert.json`. Earlier attempts were BLOCKED on permissions (history kept below). Sends are recorded in .harness/evidence/e2e/driver/alert-test-send.md.

## 1. Claude's own phone notification
Tried: `~/.local/bin/claude --help`, `claude agents --help`, `claude remote-control --help` (CLI 2.1.319).
Result: no command or flag sends a notification to the Claude phone app. `remote-control` / `--remote-control` start a controllable session visible in the phone app; that starts a model session, not a message, and was not run. `--bg` / `agents` manage background sessions only.
Decision: NO.

## 2. macOS Messages (iMessage) via osascript
Attempt 1 (before permission): `osascript -e 'tell application "Messages" to get {id, service type, enabled} of every account'` hung 120 s, `AppleEvent timed out (-1712)` (Automation dialog). Also `ls ~/Library/Messages` gives "Operation not permitted".
Attempt 2 (after the owner granted Messages control, 2026-11-07), every call wrapped in `with timeout of 25 seconds`:
- `get count of accounts` -> 4. `get id of every account` -> 3 UUIDs + `PlaceholderAccount`. `get enabled of every account` -> true, true, false, false. `get connection status of every account` -> connected, connected, disconnected, disconnected. `get description of every account` -> missing value x3 + PlaceholderAccount.
- `get service type of account 1` -> `SMS`. `get service type of account 2` -> `AppleEvent handler failed (-10000)` (same failure for the `every account` form). `get name of every account` -> -1728 (no such property).
- `get id of every participant` -> `<account UUID>:e:` for 3 participants; `get handle of every participant` -> `e:` (empty handle); names are the owner's own name. `participants of account N` -> -10000. `get count of chats` -> 0.
- `plutil -p ~/Library/Preferences/com.apple.imservice.ids.iMessage.plist` -> `ActiveAccounts` and `OnlineAccounts` both EMPTY, i.e. no iMessage (Apple ID) account is signed in to Messages on this Mac. `com.apple.madrid.plist` is not readable; `MobileMeAccounts` domain does not exist.
- Contacts "my card" (another place to find a handle): `tell application "Contacts" to get count of (emails of my card)` timed out (-1712), a second Automation dialog nobody can answer from here.
Reading: the Automation permission now works, but Messages exposes no usable handle for the owner (self participants have an empty handle, no chats exist, no iMessage account is active). Only an SMS account (needs a paired iPhone relay) is connected. Without an address there is nothing to send to, and guessing one is not allowed.
Decision: NOT WORKING. Nothing was sent.

Attempt 3 (phase 3, 2026-11-07, after the owner said Contacts was allowed): `tell application "Contacts" to get name` answers ("Contacts"), but every data query still times out with `AppleEvent timed out (-1712)` under `with timeout of 25/30/40 seconds`: `count of phones of my card` + `count of emails of my card` (twice), and `count of people`. Contacts is running (pid present). So the owner's card address cannot be read from a background shell; the permission is still pending or not applying to this process chain. Nothing sent, no code built.
Decision: BLOCKED. Needed: at the Mac, check System Settings > Privacy & Security > Contacts (and Automation) and make sure the app that launches these sessions (terminal / Claude) is switched on, or just create `~/.config/harness-e2e/alert.json` (`{"to": "..."}`, mode 600, outside the repo).

Phase 4 (2026-11-07): the Contacts path was dropped. The owner created `~/.config/harness-e2e/alert.json` (`{"to": "..."}`, should be mode 600, outside the repo; never in the repo). `server/scripts/e2e-alert.ts` reads the owner's alert address from it at send time (missing file, bad JSON or empty `to` gives `alert: not sent: no alert address configured ...`). The address goes to osascript as an argument (`on run argv`), never into the script text, results or printed lines. The AppleScript picks an enabled, connected iMessage account if any, else the enabled, connected SMS account (relay through the paired iPhone), then `send theText to participant theAddr of chosen`, all inside `with timeout of 25 seconds`.
Result: one detached real send exited 0 and printed `alert: sent via messages`. `send` returning without error means Messages accepted it; it is not proof of receipt.
Decision (phase 4, superseded by 4b): accepted, but NOT proven; owner said "Nothing received."

Phase 4b diagnosis (2026-11-07, after the owner's words "Nothing received." against the 10:29:08Z send); read-only probes, each under `with timeout of 25 seconds`, address never printed:
- a. Accounts: ids = 236A47D3-..., 65E9FFFD-..., PlaceholderAccount, 5F0F01C4-...; enabled true,true,false,false; connection connected,connected,disconnected,disconnected; account 1 (236A47D3) service type SMS (the one the send used); account 2 (65E9FFFD) service type still fails -10000 when queried, it is a second connected account of unknown type. The alert chat belongs to `account id 236A47D3...` (the SMS account).
- b. `get count of chats` now 1 (was 0): a chat exists for the alert address; its id has the form `any;-;<+number>`, i.e. service "any" (not `SMS;-;` or `iMessage;-;`): Messages never bound it to a working service. `~/Library/Messages/chat.db`: `Operation not permitted` / `authorization denied` even with `sqlite3 -readonly`, so is_sent/is_delivered/error could not be read.
- c. Address shape: starts with `+44`, 13 chars, digits only after the `+`, no spaces: correct international form. Not the cause.
- d. `plutil -p com.apple.imservice.ids.iMessage.plist` -> `ActiveAccounts` and `OnlineAccounts` both EMPTY (no iMessage / Apple ID sign-in in Messages on this Mac). `com.apple.sms.plist` has only a relay migration key; `com.apple.imdsmsrecordstore.plist` empty; `com.apple.MobileSMS.plist` unreadable; `log show` for imagent/Messages returned nothing. SMS relay (Text Message Forwarding) only works when this Mac is signed in to iMessage with the same Apple ID as the iPhone and forwarding is on for this Mac; the "connected" SMS account is nominal.
Cause: no iMessage sign-in on this Mac, so Messages "accepted" the send into a chat with service "any" and nothing went out. Not a code problem (account choice, number form and send form are all fine); no code change, so NO second send was made.
Needed from the owner: (1) on the Mac, Messages > Settings > iMessage, sign in with the same Apple ID as the iPhone; (2) on the iPhone, Settings > Messages > Text Message Forwarding, switch this Mac on (code may appear on the Mac). Then re-send one test alert.

Phase 4c (2026-11-07): owner's words: "Forwarding was off, turned it on now" (Text Message Forwarding on the iPhone, now ON). Read-only re-check: accounts SMS/true/connected, second account (type query unavailable)/true/connected, iMessage/false/disconnected, RCS/false/disconnected; iMessage plist ActiveAccounts/OnlineAccounts still empty. Sender still picks the enabled, connected SMS account; no code change. Send 2 at 2026-11-07T10:33:04Z from a detached process: exit 0, printed `alert: sent via messages`. Delivery: awaiting owner confirmation (exit 0 is not delivery). Record: .harness/evidence/e2e/driver/alert-test-send.md.

## 3. Other channels with no new account and no phone app
`mail`, `sendmail`, `msmtp`: `mail` and `sendmail` exist (macOS built-ins), but no relay is configured (`postconf -n` shows no relayhost), the owner's address is not known to the machine, and local mail would not reach a phone. `msmtp` is not installed. Not viable.

## Needed to proceed (history, before phase 4; now resolved by alert.json)
One of, at the Mac, by the owner: (a) sign in to iMessage in Messages (Settings > Accounts) so an iMessage account is active, AND either allow Automation for Contacts or put the owner's own iMessage address in `~/.config/harness-e2e/alert.json` (mode 600, outside the repo, never in the repo); or (b) just create that config file with the address, if Messages is already signed in on the Mac in a way not visible to scripting. Then re-run T1: build `server/scripts/e2e-alert.ts` (handle read from the config file at send time) and send the one test alert.

## 4. ntfy phone app (owner decision 2026-11-07)
- Both Messages texts showed "Not Delivered" on the owner's phone.
- The owner's manual retry in Messages failed.
- Messages cannot sign in to an Apple Account on this Mac ("An unknown error has occurred").
- Owner: "switch to the notification app".
- Owner: "subscribed in ntfy" (the owner's iPhone ntfy app is subscribed to the owner's ntfy topic).
- The sender now POSTs the text to `<ntfy_server>/<owner's ntfy topic>` with a `Title` header. Both values come from `~/.config/harness-e2e/alert.json` at send time; neither is written in the repo or in this record.
- The Messages/osascript path was removed in T1c (commit bdb038ee and earlier M63zs T1c work on this branch).
- Send 3 at 2026-11-07T11:16:06Z, from a detached process: printed `alert: sent via ntfy (HTTP 200, id xfWFFAPbhRvy)`. HTTP 200 means ntfy accepted the message, not that the phone received it. Delivery: awaiting owner confirmation.
- Real sends in total: 3. No further sends.


Owner receipt 2026-11-07 (relayed by the coordinator in this session): the ntfy test alert ARRIVED on the owner's phone; text pasted back verbatim: "Test from the Mac: the automatic test loop can now reach your phone through ntfy. Nothing to do." Decision: ntfy is the working alert channel (M63zs-AC4 send and receipt).
