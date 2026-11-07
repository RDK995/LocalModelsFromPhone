# Alert test send (M63zs-T1, FR141 (4))

- UTC time: 2026-11-07T10:29:08Z
- Process: detached (`nohup sh -c ... < /dev/null > <scratch log> 2>&1 &`, no terminal, shell returned at once)
- Command (from server/): `bun run scripts/e2e-alert.ts send --text "Test from the Mac: the automatic test loop can now reach your phone. Nothing to do."`
- Address: the owner's alert address, read at send time from `~/.config/harness-e2e/alert.json` (not recorded here)
- Exit status: 0
- Printed line: `alert: sent via messages`
- Honest reading: osascript `send` returned without error, so Messages accepted the message. That is not proof of receipt on the phone; the owner can confirm.
- Number of real sends: 1.

## Owner report and phase 4b diagnosis (2026-11-07)
Owner's words after the 2026-11-07T10:29:08Z send: "Nothing received." Messages accepted the send (exit 0) but it did not reach the phone. Cause found: no iMessage (Apple ID) account is signed in to Messages on this Mac (ActiveAccounts/OnlineAccounts empty), so the SMS relay cannot work; the resulting chat has service "any". Address shape is fine (international form, 13 chars). No code change, so no second send was made. Details: .harness/e2e/driver-alert.md section 2, Phase 4b.

## Phase 4c: owner change and send 2 (2026-11-07)
Owner's words: "Forwarding was off, turned it on now" (Text Message Forwarding to this Mac is now ON on the iPhone).

Pre-send re-check (read-only, `with timeout of 25 seconds`): accounts by service type/enabled/connection: SMS/true/connected; (type query unavailable)/true/connected; iMessage/false/disconnected; RCS/false/disconnected. `com.apple.imservice.ids.iMessage.plist` ActiveAccounts and OnlineAccounts: still both empty. The sender picks the enabled, connected SMS account (iMessage account is disabled), so no code change.

Send 2:
- UTC time: 2026-11-07T10:33:04Z
- Process: detached (`nohup sh -c ... < /dev/null > <scratch log> 2>&1 &`, no terminal)
- Command (from server/): `bun run scripts/e2e-alert.ts send --text "Test from the Mac: the automatic test loop can now reach your phone. Nothing to do."`
- Address: owner's alert address from alert.json (not recorded)
- Exit status: 0
- Printed line: `alert: sent via messages`
- Delivery: awaiting owner confirmation (exit 0 means Messages accepted it, NOT delivery).
- Real sends in total: 2. No further sends.

## Send 3 (ntfy)
- UTC time: 2026-11-07T11:16:06Z
- Process: detached (`nohup ... < /dev/null > <scratch log> 2>&1 &`, no terminal, shell returned at once; process had exited when checked)
- Command (from server/): `bun run scripts/e2e-alert.ts send --text 'Test from the Mac: the automatic test loop can now reach your phone through ntfy. Nothing to do.'`
- Channel: ntfy, public server https://ntfy.sh; the owner's ntfy topic read at send time from `~/.config/harness-e2e/alert.json` (not recorded here)
- Printed line: `alert: sent via ntfy (HTTP 200, id xfWFFAPbhRvy)`
- Exit status: not captured separately (process exited; printed line shows success)
- Delivery: awaiting owner confirmation (HTTP 200 is not receipt)
- Real sends in total: 3. No further sends.

- Owner receipt 2026-11-07: ARRIVED on the owner's phone (ntfy app). Owner pasted the text back verbatim: "Test from the Mac: the automatic test loop can now reach your phone through ntfy. Nothing to do."
