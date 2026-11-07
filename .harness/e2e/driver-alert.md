# Driver phone alert: channel probe (M63zs-T1, FR141 (4), AC139)

Status: BLOCKED (third time; phase 3 below). No channel was confirmed able to send from a background process. Probes run 2026-11-07 on this Mac. No alert was sent, no code was built.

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

## 3. Other channels with no new account and no phone app
`mail`, `sendmail`, `msmtp`: `mail` and `sendmail` exist (macOS built-ins), but no relay is configured (`postconf -n` shows no relayhost), the owner's address is not known to the machine, and local mail would not reach a phone. `msmtp` is not installed. Not viable.

## Needed to proceed
One of, at the Mac, by the owner: (a) sign in to iMessage in Messages (Settings > Accounts) so an iMessage account is active, AND either allow Automation for Contacts or put the owner's own iMessage address in `~/.config/harness-e2e/alert.json` (mode 600, outside the repo, never in the repo); or (b) just create that config file with the address, if Messages is already signed in on the Mac in a way not visible to scripting. Then re-run T1: build `server/scripts/e2e-alert.ts` (handle read from the config file at send time) and send the one test alert.
