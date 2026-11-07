TASK M63zs-C3 — Cycle 1 correction F5: record the loop driver and ntfy alerts as architecture deviation D-M63zs-1

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: decision record appended to a document; content given in this packet.

Context: finding F5 in /Users/ryankenny/Projects/CodingHarnessv2/.harness/reviews/M63zs-cycle1.md. Follow the format of the existing entry "### D-M63zi-1" in /Users/ryankenny/Projects/CodingHarnessv2/.harness/architecture.md (find it with grep -n 'D-M63zi-1'); entries live under "## Deviations".

Acceptance Criteria:
- A new entry is appended at the end of the "## Deviations" section (after the last existing D-... entry, before any following "## " heading if one exists), headed:
  ### D-M63zs-1 — FR141's unattended loop driver is Mac-side test tooling in `server/scripts/` (C9 role); its sessions run without prompts inside stated limits, and its alerts go to the owner's phone through ntfy
- Fields, in this order, each one line like D-M63zi-1:
  Milestone: M63zs (implementation and review cycle 1, 2026-11-07)
  Material: yes — agreed by the owner 2026-11-07: FR141 (a fully automated loop, background on the Mac, each judgement step a fresh Claude session allowed to edit, run commands and commit without prompts; .harness/requirements.md FR141) and the alert channel decision recorded in .harness/e2e/driver-alert.md section 4 ("ntfy phone app (owner decision 2026-11-07)")
  Change: a paragraph stating: the driver (`server/scripts/e2e-driver.ts`, `e2e-driver-core.ts`, `e2e-driver-sessions.ts`) lives in server/scripts in the C9 role beside the D-M63zi-1 test server; it starts headless `claude` sessions with `--permission-mode bypassPermissions`, limited by SESSION_DENY_RULES and the prompt rules in e2e-driver-sessions.ts, within those text rules' stated limits; sessions never push, never commit on or merge into main, never restart the real server (com.harness.server, 127.0.0.1:7789) and send it GET only; the driver refuses to run a step on main. Alerts (`server/scripts/e2e-alert.ts`) go by HTTPS POST to an ntfy server, with the server and topic read at send time only from ~/.config/harness-e2e/alert.json (outside the repo). FR141 is added to Requirement Coverage by this record: FR141 -> C9.
  Why: one sentence — FR141 needs the loop to run with no one at the keyboard and to reach the owner's phone; the driver is Mac-side tooling around the existing runner and test server, so it needs no new component, but the unattended sessions are a new trust boundary and ntfy a new outbound service, which a later reader needs on record.
- If "## Requirement Coverage" is a table or list where D-M63zi-1 also added FR134 directly, add FR141 -> C9 there in the same style; if FR134 is not listed there directly (coverage is recorded only through the deviation), add nothing there. Report which.
- Do NOT write any ntfy topic, phone number, URL path with a topic, or token. The word "ntfy" and the server name are fine.
- No other line in architecture.md changes. `grep -n 'D-M63zs-1\|FR141' .harness/architecture.md` shows the new entry.

Files Allowed To Change:
- .harness/architecture.md

Constraints:
- Use the Edit tool. Do not change code or tests. Do not commit. Never push; never `git stash`.
- The project's PreToolUse hook rejects Bash commands containing the words `while` or `until`.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && grep -n 'D-M63zs-1\|FR141 -> C9' .harness/architecture.md && git diff --stat -- .harness/architecture.md

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
