TASK M63zs-T1c — Correction to T1: the phone alert sender sends through ntfy

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: small transport swap with a secret (the topic) that must never leak; checked by unit tests with fakes and a boolean leak check.

Context (owner decision 2026-11-07, recorded in .harness/milestones.md section "## M63zs", last Evidence paragraph): Messages on this Mac cannot sign in to an Apple Account, so both test texts were "Not Delivered". The owner chose the ntfy phone app. ~/.config/harness-e2e/alert.json (mode 600, outside the repo) now holds `"ntfy_server": "https://ntfy.sh"` and `"ntfy_topic": "<secret>"` (plus the old `"to"`, now unused). The owner's iPhone ntfy app is subscribed to that topic. The topic works like a password: anyone who knows it can read and post.

Goal:
`server/scripts/e2e-alert.ts` sends the alert as an HTTP POST of the plain-words text to `<ntfy_server>/<ntfy_topic>`, both read from alert.json at send time. Remove the Messages/osascript path entirely (decision: keep it small; history stays in git and in .harness/e2e/driver-alert.md).

Relevant Requirements:
.harness/requirements.md FR141 (4) (lines 1668-1698), AC139. Milestone M63zs-AC4.

Acceptance Criteria:
- Exports keep their shapes for callers: `sendAlert(text, opts?) => Promise<AlertResult>` with `AlertResult = { ok, channel, detail }`, `MAX_ALERT_CHARS = 400`, `DEFAULT_CONFIG_PATH`, `opts.toFile` file transport (unchanged behaviour), `opts.transport` injection, `opts.config` path override. The CLI usage line is unchanged (`send --text '<text>' [--to-file <path>] [--config <path>]`); output `alert: sent via ntfy (HTTP <status>, id <id>)` exit 0, or `alert: not sent: <reason>` exit 1.
- Replace `readAlertAddress` with a config reader (e.g. `readNtfyConfig(configPath)`) returning `{ ok: true, server, topic } | { ok: false, reason }`. Not ok when: file missing, bad JSON, `ntfy_server` not a string starting with `https://`, `ntfy_topic` empty or not matching `^[A-Za-z0-9_-]{1,64}$`. Reasons never contain the topic.
- Real transport: `fetch(server.replace(/\/+$/, "") + "/" + topic, { method: "POST", body: text, headers: { Title: "Test loop" } })` with a 20 s timeout (AbortSignal.timeout). Injectable as an HTTP function (e.g. `opts.fetchImpl`) so tests never touch the network. ok only when the response status is 2xx; detail `HTTP <status>, id <id>` where id is the `id` field of the JSON reply if present. Never throws.
- The topic never appears in any result, detail, printed line, error message or log: every failure detail (including a thrown fetch error whose message may contain the URL) has the topic replaced by `<owner's ntfy topic>` before it is returned. Test this with a fake fetch that throws an Error whose message contains the full URL.
- Header comment rewritten: channel ntfy (public server), config fields, the topic is a secret, 200 is not proof of receipt.
- Tests `server/scripts/e2e-alert.test.ts` (red first), fake config files in a temp dir and a fake HTTP function only: POST goes to `<server>/<topic>` with the text as body and a Title header; trailing slash on server handled; 200 with `{"id":"abc"}` gives ok and detail containing `abc`; 500 gives ok:false; thrown error masked; each bad config case gives ok:false without calling fetch; empty text refused; long text trimmed to 400; file transport still appends the line; CLI exit codes via injected transport as before. Tests for the removed osascript builder are removed with it (that code no longer exists) — no other existing assertion is weakened.

Relevant Files:
- server/scripts/e2e-alert.ts, server/scripts/e2e-alert.test.ts (current Messages version, T1 commit 537a414b)
- server/scripts/e2e-driver-core.ts / e2e-driver.ts callers if any (do not change them)

Files Allowed To Change:
- server/scripts/e2e-alert.ts
- server/scripts/e2e-alert.test.ts

Constraints:
- Do NOT make any real network send (a later task does the one real send). Do not read or print the topic: in tests use fake values like `test-topic-123`. Never print alert.json's contents.
- No new dependencies. Follow existing repository patterns. Red, green, refactor. Do not weaken tests.
- Never contact 127.0.0.1:7789. Never push. Never `git stash`. Do not commit.
- The project's PreToolUse hook rejects Bash commands containing the words `while` or `until`.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-alert.test.ts && bunx tsc --noEmit --strict --skipLibCheck --target es2022 --module esnext --moduleResolution bundler --types bun-types scripts/e2e-alert.ts scripts/e2e-alert.test.ts
Leak check (prints a count only): python3 /private/tmp/claude-501/-Users-ryankenny-Projects-CodingHarnessv2/1de7a148-1597-4323-aa29-4ee1d8a96b73/scratchpad/topic-leak-check.py   (must print 0 and exit 0)

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
