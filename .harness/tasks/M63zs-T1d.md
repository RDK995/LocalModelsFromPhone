TASK M63zs-T1d — One real ntfy alert from a detached process, result filed, channel record updated

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: run one already-verified command once and file its printed line; documentation update.

Context: T1c (committed on this branch) switched server/scripts/e2e-alert.ts to ntfy. The owner said "subscribed in ntfy" (2026-11-07): the owner's iPhone ntfy app is subscribed to the owner's ntfy topic, stored only in ~/.config/harness-e2e/alert.json. The topic is a secret — treat it like a password.

Goal:
Exactly ONE real send through the sender from a detached process, its result filed, and the channel record updated for the change.

Acceptance Criteria:
- Make the send exactly once, detached, from server/, with this exact text:
  `cd /Users/ryankenny/Projects/CodingHarnessv2/server && nohup bun run scripts/e2e-alert.ts send --text 'Test from the Mac: the automatic test loop can now reach your phone through ntfy. Nothing to do.' > /private/tmp/claude-501/-Users-ryankenny-Projects-CodingHarnessv2/1de7a148-1597-4323-aa29-4ee1d8a96b73/scratchpad/ntfy-send.out 2>&1 < /dev/null & echo "spawned $!"`
  then (a separate command after a few seconds, e.g. `sleep 8`) `cat` that .out file and get the exit status from it or by re-reading (the printed line is `alert: sent via ntfy (HTTP <status>, id <id>)` or `alert: not sent: <reason>`). Do not send a second time, whatever the result.
- Append "Send 3 (ntfy)" to `.harness/evidence/e2e/driver/alert-test-send.md`: UTC time, the command (as above — it contains no topic), the printed line, and "Delivery: awaiting owner confirmation (HTTP 200 is not receipt)". HTTP status and the ntfy message id may be recorded.
- Update `.harness/e2e/driver-alert.md`: replace the top `Status:` line with the new status — channel ntfy (public server https://ntfy.sh, owner's ntfy topic read at send time from ~/.config/harness-e2e/alert.json fields ntfy_server/ntfy_topic, mode 600, outside the repo), the send result, delivery awaiting owner — and keeping "Previous status" history; add a section "## 4. ntfy phone app (owner decision 2026-11-07)" recording: both Messages texts showed "Not Delivered", the owner's manual retry failed, Messages cannot sign in to an Apple Account on this Mac ("An unknown error has occurred"); owner: "switch to the notification app"; owner: "subscribed in ntfy"; the sender now POSTs the text to <ntfy_server>/<owner's ntfy topic> with a Title header; the Messages/osascript path was removed in T1c; the send result. Keep all earlier sections unchanged.
- Never write, print or echo the topic or alert.json's contents. Refer to it only as "owner's ntfy topic".

Files Allowed To Change:
- .harness/evidence/e2e/driver/alert-test-send.md
- .harness/e2e/driver-alert.md

Constraints:
- No code change. Never contact 127.0.0.1:7789. Never push. Never `git stash`. Do not commit.
- The project's PreToolUse hook rejects Bash commands containing the words `while` or `until`.

Tests:
python3 /private/tmp/claude-501/-Users-ryankenny-Projects-CodingHarnessv2/1de7a148-1597-4323-aa29-4ee1d8a96b73/scratchpad/topic-leak-check.py && grep -n 'Send 3 (ntfy)' /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/driver/alert-test-send.md && grep -n '## 4. ntfy' /Users/ryankenny/Projects/CodingHarnessv2/.harness/e2e/driver-alert.md

Return:
- Summary (include the UTC send time and the printed line verbatim)
- Files changed
- Tests run
- Test result
- Unresolved issues
