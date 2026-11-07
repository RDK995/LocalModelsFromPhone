# Driver phone alert: channel probe (M63zs-T1, FR141 (4), AC139)

Status: BLOCKED. No channel was confirmed able to send from a background process. Probe run 2026-11-07 on this Mac. No alert was sent, no code was built.

## 1. Claude's own phone notification
Tried: `~/.local/bin/claude --help`, `claude agents --help`, `claude remote-control --help` (CLI 2.1.319).
Result: no command or flag sends a notification to the Claude phone app. `remote-control` / `--remote-control` start a controllable session visible in the phone app; that starts a model session, not a message, and was not run. `--bg` / `agents` manage background sessions only.
Decision: NO.

## 2. macOS Messages (iMessage) via osascript
Command: `osascript -e 'tell application "Messages" to get {id, service type, enabled} of every account'` (run from the agent's shell, Messages already running).
Result: hung until the 120 s limit, then `execution error: Messages got an error: AppleEvent timed out. (-1712)` exit 1. A second probe (`get description of every account`) hung the same way and was killed.
Also: `ls ~/Library/Messages` gives "Operation not permitted" (no Full Disk Access), and `screencapture` could not capture a display, so no one can see or answer a dialog from this session.
Reading: the first AppleEvent to Messages is almost certainly waiting on the macOS "wants to control Messages" Automation permission dialog, which nobody can answer from here. Until that is allowed (or Messages is not signed in), the owner's handle cannot be discovered and nothing can be sent.
Decision: NOT WORKING YET. Needs the owner (see below).

## 3. Other channels with no new account and no phone app
`mail`, `sendmail`, `msmtp`: `mail` and `sendmail` exist (macOS built-ins), but no relay is configured (`postconf -n` shows no relayhost), the owner's address is not known to the machine, and local mail would not reach a phone. `msmtp` is not installed. Not viable.

## Needed to proceed
The owner, at the Mac, must allow Automation for the app that runs the harness (Terminal or the Claude host) to control Messages (System Settings > Privacy and Security > Automation), and Messages must be signed in to iMessage. Then re-run T1; the plan after that: discover the handle at send time from Messages' account (nothing stored in the repo), build `server/scripts/e2e-alert.ts`, send the one test alert.
