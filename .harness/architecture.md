# Architecture

## Status

AGREED

## Overview

Two halves joined only by the tailnet. On the phone, an Expo Go app (C1–C3) holds all durable
user state — conversations and the token — and resends full history with every prompt, so the
Mac keeps no sessions. On the Mac, one small Bun server (C4–C7) is the only thing that talks to
Ollama: it owns the "one model resident, one reply at a time" rules, the confirmation checks, and
an in-memory event log per reply so a dropped stream can resume. The Expo dev server (C8) hands the
JS bundle to Expo Go; Mac-side tooling (C9) installs, supervises and exposes both over Tailscale.

Web search (FR18–FR25, added 2026-09-29): when a conversation's switch is on, C6 runs an Ollama
tool-calling loop and hands each tool call to C12, which calls a separate loopback-only Bun search
service (C13). C13 reads pages itself (SSRF-guarded) and runs a short-lived Python helper (C14)
per search: `ddgs` first, a headless browser as fallback. C13 is its own process so OpenCode can
share it later; nothing new is exposed to the tailnet.

## Diagram

```mermaid
flowchart TD
  C1["C1 — Phone screens"]
  C2["C2 — App server client"]
  C3["C3 — Phone storage"]
  C4["C4 — Server HTTP layer"]
  C5["C5 — Model manager"]
  C6["C6 — Generation manager"]
  C7["C7 — Ollama client"]
  C8["C8 — App bundle host"]
  C9["C9 — Mac ops tooling"]
  C10["C10 — Tailscale Serve (existing)"]
  C11["C11 — Ollama (existing)"]
  C12["C12 — Web tools"]
  C13["C13 — Search service"]
  C14["C14 — Search helper (Python)"]
  C15["C15 — Public web (external)"]

  C1 -->|"I1: typed API calls, reply event stream"| C2
  C1 -->|"I2: conversations, token read/write"| C3
  C1 -->|"I3: JS bundle fetch over tailnet"| C8
  C2 -->|"I4: HTTPS + bearer token, SSE"| C10
  C10 -->|"I5: proxied HTTP to 127.0.0.1:7789"| C4
  C4 -->|"I6: list / load / unload / status"| C5
  C4 -->|"I7: start / resume / cancel reply"| C6
  C5 -->|"I8: busy? cancel active reply"| C6
  C5 -->|"I9: tags, ps, load, unload"| C7
  C6 -->|"I10: streamed chat"| C7
  C7 -->|"I11: Ollama HTTP on 127.0.0.1:11434"| C11
  C9 -->|"I12: LaunchAgent, token file"| C4
  C9 -->|"I13: LaunchAgent, network exposure"| C8
  C9 -->|"I14: HTTPS port mapping, remove /app"| C10
  C6 -->|"I15: tools for this round, execute one tool call"| C12
  C12 -->|"I16: HTTP on 127.0.0.1:7790 search / read"| C13
  C13 -->|"I17: one subprocess per search, JSON on stdout"| C14
  C13 -->|"I18: SSRF-guarded page fetch"| C15
  C14 -->|"I19: search-engine queries (ddgs, headless browser)"| C15
  C9 -->|"I20: LaunchAgent"| C13
  C9 -->|"I21: Python venv, ddgs, Playwright + Chromium install"| C14
```

## Components

### C1 — Phone screens

Responsibility: The Expo Go UI — model list with load/unload and confirmations, chat list, chat
view with streaming, thinking and Stop, the per-chat web-search switch, live web steps and
tappable sources, and the password settings screen.
Location: `mobile/app/` (expo-router routes) and `mobile/src/ui/`
Depends on: C2, C3, C8
Realises: FR1, FR2, FR3, FR5, FR6, FR7, FR8, FR9, FR10, FR13, FR16, FR18, FR20, FR22

### C2 — App server client

Responsibility: Every HTTP call to the server, SSE parsing, and resume-after-drop (Last-Event-ID
retry with backoff on transport drop, AppState foreground), mapping every error to a typed,
user-facing outcome.
Location: `mobile/src/api/` (SSE reader, recovery policy and error wording ported from
`phoneToLocalModel/web/src`)
Depends on: C10
Realises: FR9, FR11, FR13, FR16, FR22, FR23

### C3 — Phone storage

Responsibility: Persist conversations (including an in-flight reply's generation id and last
seq, the web-search switch, and each reply's web steps and sources) and the bearer token on the
phone.
Location: `mobile/src/store/` (conversation store ported from `phoneToLocalModel`)
Depends on: None
Realises: FR7, FR8, FR11, FR13, FR18, FR23

### C4 — Server HTTP layer

Responsibility: `Bun.serve` on `127.0.0.1:7789` — bearer auth wrapping all routes, request
validation, routing, SSE writing.
Location: `server/src/http/`
Depends on: C5, C6
Realises: FR12, FR13, FR14, FR16, FR18

### C5 — Model manager

Responsibility: Report installed and resident models, perform swap-load and unload with
`keep_alive: -1`, track which model this server loaded, report each model's `tools` capability,
and enforce the confirmation rule.
Location: `server/src/models/`
Depends on: C6, C7
Realises: FR1, FR2, FR3, FR4, FR5, FR6, FR18, FR23

### C6 — Generation manager

Responsibility: Admit one reply at a time globally, run it against the resident model (as a
tool-calling loop when web search is on, offering tools only while under the 10-call cap), keep a
seq-numbered event log for resume, and cancel on request.
Location: `server/src/generations/`
Depends on: C7, C12
Realises: FR4, FR8, FR9, FR10, FR11, FR18, FR19, FR23

### C7 — Ollama client

Responsibility: Thin typed wrapper over Ollama's `/api/tags`, `/api/ps`, `/api/generate`
(load/unload), `/api/show` (capabilities) and streamed `/api/chat` (with optional `tools` and
returned `tool_calls`).
Location: `server/src/ollama/`
Depends on: C11
Realises: FR1, FR2, FR3, FR4, FR5, FR10, FR12, FR18, FR19

### C8 — App bundle host

Responsibility: Serve the app's JS bundle to Expo Go — the Expo dev server in production mode
(`--no-dev --minify`), `REACT_NATIVE_PACKAGER_HOSTNAME` set to the Mac's tailnet name, port
8081.
Location: `mobile/` (run via C9's LaunchAgent)
Depends on: None
Realises: FR15

### C9 — Mac ops tooling

Responsibility: Mac-side commands — create and copy the token (refusing a group/world-readable
file), install/uninstall the LaunchAgents for C4 and C8, apply the Tailscale Serve mapping for
C4, install/uninstall a macOS packet-filter (pf) anchor that blocks inbound TCP 8081 on every
interface except loopback and the Tailscale interface (one-time admin password, run by the human),
retire the PWA, install/uninstall C13's LaunchAgent, and install C14's Python venv (`ddgs`,
Playwright) and Chromium.
Location: `ops/` (LaunchAgent and Serve installers ported from `phoneToLocalModel/src/host`)
Depends on: C4, C8, C10, C13, C14
Realises: FR13, FR14, FR15, FR17, FR20, FR25

### C10 — Tailscale Serve (existing)

Responsibility: Tailnet-only HTTPS in front of C4. Existing mapping (`/` → harness 7787) is left
alone; C4 gets its own HTTPS port (8443 → `127.0.0.1:7789`).
Location: external — Tailscale on the Mac
Depends on: C4
Realises: FR14

### C11 — Ollama (existing)

Responsibility: Model runtime on `127.0.0.1:11434`.
Location: external — `/opt/homebrew/bin/ollama`
Depends on: None
Realises: —

### C12 — Web tools

Responsibility: Inside the server, define the `web_search`/`read_page` tools and the current-date
note, execute one tool call against C13 (with a client timeout and the reply's abort signal), and
turn the outcome into step and source events plus the tool result text given to the model.
Location: `server/src/web/`
Depends on: C13
Realises: FR19, FR20, FR22, FR24

### C13 — Search service

Responsibility: A separate Bun process on `127.0.0.1:7790` answering search and page-read
requests: search via C14 with a time limit; page read via an SSRF-guarded fetch, main-content
extraction to markdown and truncation.
Location: `search/`
Depends on: C14, C15
Realises: FR20, FR21, FR24, FR25

### C14 — Search helper (Python)

Responsibility: One short-lived process per search that tries `ddgs` (UK/English) and, on error
or zero results, a headless Chromium search via Playwright, printing normalised results as JSON.
Location: `search/helper/`
Depends on: C15
Realises: FR20

### C15 — Public web (external)

Responsibility: Search engines and web pages on the public internet.
Location: external
Depends on: None
Realises: —

## Interfaces

**I1 C1→C2, I2 C1→C3** — in-process TypeScript modules. C2 exposes typed functions returning
either a value or a typed error (`unauthorized`, `unreachable`, `ollama_down`, `unknown_model`,
`model_not_resident`, `generation_in_flight`, `confirmation_required`, `load_failed`, …) and an
async iterator of reply events that transparently resumes across drops.

**I3 C1→C8** — Expo Go opens `exp://ryans-mac-studio.tailc3648a.ts.net:8081` over the tailnet.

**I4/I5 C2→C10→C4** — `https://ryans-mac-studio.tailc3648a.ts.net:8443`, all routes require
`Authorization: Bearer <token>`, else `401 {error:"unauthorized"}`. Error bodies are
`{error: <code>, message, ...}`. No response compression.

| Route | Request | Success | Failures |
| --- | --- | --- | --- |
| `GET /v1/state` | — | `200 {models:[{name,size_bytes,tools}], resident:{name,loaded_by_server}\|null, operation:{kind:"idle"\|"loading"\|"unloading", model?, error?}, generation:{id,model}\|null}` | `503 ollama_down` |
| `POST /v1/models/load` | `{name, confirm?}` | `202 {operation}` | `404 unknown_model`, `409 confirmation_required {reasons:["reply_in_progress"\|"not_loaded_by_server"]}`, `409 operation_in_progress` |
| `POST /v1/models/unload` | `{confirm?}` | `202 {operation}` | `409 confirmation_required`, `409 operation_in_progress` |
| `POST /v1/chat` | `{model, messages:[{role:"user"\|"assistant", content, sources?:[{title,url}]}], web?:boolean}` | `200 text/event-stream`, header `x-generation-id` | `409 model_not_resident`, `409 generation_in_flight {generation_id}`, `409 operation_in_progress` |
| `GET /v1/generations/{id}/events` | `Last-Event-ID` header | `200 text/event-stream`: replay after seq, then live | `404 unknown_generation` |
| `POST /v1/generations/{id}/cancel` | — | `200 {status}` | `404 unknown_generation` |

SSE events, each with `id: <seq>`: `thinking {text}`, `content {text}`, `done {status:"complete"|"cancelled", model, eval_count, tokens_per_second}`, `error {code, message}`. `done`/`error` are terminal.

Web additions (FR18–FR23): `tools` in `GET /v1/state` is true when `/api/show` lists the `tools`
capability. `web:true` on `POST /v1/chat` is accepted only when the model has `tools` (else
`409 tools_unsupported`). Assistant `sources` are rendered by the server into that turn's text
for the model (a short "Sources:" list); page text is never sent by the phone. Extra SSE events:
`step {step_id, kind:"search"|"read", status:"started"|"done"|"failed"|"unavailable", query?,
url?, detail?}` (a step is emitted `started` then once more with its final status) and
`sources {items:[{title,url}]}` (once, just before `done`, when the reply used the web). Both
are logged and replayed by C6 like every other event.

Load/unload are asynchronous: the app polls `GET /v1/state` while an operation is running.
Confirmed load/unload cancels any in-flight reply first. `generation_in_flight` carries the
blocking `generation_id`, so the client can always resume or cancel it.

**I6 C4→C5** — `state()`, `load(name, confirm)`, `unload(confirm)`, `assertResident(model)`.

**I7 C4→C6** — `start(model, messages) → {id, events}`, `events(id, afterSeq)`, `cancel(id)`.

**I8 C5→C6** — `active() → {id, model} | null`, `cancelActive()`.

**I9/I10 C5,C6→C7** — `tags()`, `ps()`, `load(name)` = `POST /api/generate {model, keep_alive:-1}`,
`unload(name)` = `POST /api/generate {model, keep_alive:0}`, `chat(model, messages, signal)` =
streamed `POST /api/chat {keep_alive:-1, think:true when supported}`.

**I12–I14 C9→C4/C8/C10** — `launchctl` LaunchAgents with restart-on-exit; token file
`~/.phone-models/token` (mode 0600) read by C4 at start; `tailscale serve --https=8443
http://127.0.0.1:7789`; `tailscale serve --set-path=/app off` for PWA retirement; a pf anchor loaded at boot by a
LaunchDaemon, passing TCP 8081 only on `lo0` and the Tailscale `utun` interface.

**I10 (web) C6→C7** — `chat(model, messages, signal, tools?)` streams as before and additionally
yields `tool_calls` from Ollama's streamed `/api/chat`; C6 appends the assistant tool-call message
and each `role:"tool"` result, then calls `chat` again. `tools` is omitted once 10 calls have run.
`show(name) → {capabilities}` backs the `tools` flag.

**I15 C6→C12** — `tools() → OllamaTool[]`, `systemNote(now) → string` (current date),
`execute(call, signal) → {toolResult: string, events: (step|source)[]}`. `execute` never throws
for search/read failure: failure becomes a `failed`/`unavailable` step and a tool result telling
the model so. It rejects only on abort (Stop).

**I16 C12→C13** — HTTP on `127.0.0.1:7790`, no auth, JSON. The documented API that OpenCode may
later wrap (FR25):

| Route | Request | Success | Failures |
| --- | --- | --- | --- |
| `POST /v1/search` | `{query, max_results?≤10}` | `200 {results:[{title,url,snippet}], backend:"ddgs"\|"browser"}` | `503 {error:"search_unavailable", detail}`, `504 {error:"timeout"}` |
| `POST /v1/read` | `{url}` | `200 {url, final_url, title, markdown, truncated}` | `400 {error:"blocked_destination"\|"bad_url"}`, `415 {error:"unsupported_content"}`, `502 {error:"fetch_failed", status?}`, `504 {error:"timeout"}` |
| `GET /v1/health` | — | `200 {ok:true}` | — |

Client disconnect aborts the work (subprocess killed, fetch aborted).

**I17 C13→C14** — `helper/.venv/bin/python helper/search.py --query <q> --max <n>`; stdout one
JSON object `{results:[{title,url,snippet}], backend}` or `{error, detail}`; exit 0 either way;
killed by C13 on timeout or abort.

**I18 C13→C15** — page fetch through `node:https`/`node:http` with a custom `lookup` that resolves
every A/AAAA record and rejects if any is non-public (FR21 list); the socket connects to the
checked address, so there is no rebinding gap. Redirects are followed manually (max 5), each hop
re-checked. Caps: 5 MiB body, 15 s, `text/html`/`text/plain`/`application/xhtml+xml` only.
Extraction: Defuddle over linkedom → markdown, truncated to 40 000 characters with a marker.

**I19 C14→C15** — `ddgs` text search, region `uk-en`; fallback Playwright headless Chromium
loading a search-engine results page and scraping result links.

**I20–I21 C9→C13/C14** — LaunchAgent `com.harness.search` (restart-on-exit, like I12);
`helper/.venv` created from Homebrew Python 3.14 with `ddgs` and `playwright`, then
`playwright install chromium`.

## Data

| Data | Owner | Where |
| --- | --- | --- |
| Bearer token | C9 creates; C4 reads | Mac: `~/.phone-models/token` (0600). Phone: `expo-secure-store` (C3). |
| Conversations `{id, title, created_at, updated_at, web_search:boolean, messages:[{id, role, content, thinking?, model?, status:"complete"\|"stopped"\|"error"\|"streaming", generation_id?, last_seq?, steps?:[{kind, status, query?, url?}], sources?:[{title,url}]}]}` | C3 | Phone: AsyncStorage, one key per conversation plus an index. `web_search` defaults to false for existing conversations. Page text and full search results are never stored. |
| Tool-call transcript for a web reply (assistant tool calls, tool results incl. page text) | C6 | Server memory only, for the life of the reply; dropped when it ends. |
| Model loaded by this server, current load/unload operation | C5 | Server memory only; lost on restart (resident model then reports `loaded_by_server:false`). |
| Active reply and per-reply event logs | C6 | Server memory only; logs kept 10 minutes after the terminal event. A server restart mid-reply surfaces as `unknown_generation` → "reply interrupted". |

## Technology Choices

| Choice | Decision | Why | Rejected |
| --- | --- | --- | --- |
| Phone runtime | Expo Go, current SDK, expo-router | Required (Constraints) | Dev/standalone builds (Non-Goals) |
| Streaming on phone | `expo/fetch` streaming body + ported SSE parser | Native streaming in Expo Go; reuses proven PWA parser | `react-native-sse`/EventSource polyfills (extra dependency, no resume control); WebSockets (no benefit over SSE, loses reuse) |
| Phone storage | AsyncStorage for chats, `expo-secure-store` for token | Both bundled in Expo Go; data is small | SQLite (unneeded for a handful of chats) |
| Server | Bun + `Bun.serve`, no framework, `idleTimeout: 255` | Matches neighbouring projects; `idleTimeout` avoids the PWA's cold-load stream kill | Hono/Express (no need); extending the harness or routing via OpenCode (Decisions) |
| Conversation state | Stateless server; phone resends full history | No server sessions to lose or rebuild; removes the PWA's hardest failure mode | Server-side sessions like the harness |
| Bundle delivery | Expo dev server in production mode under a LaunchAgent | The only way Expo Go loads a bundle without Expo's cloud | EAS Update (Expo account + cloud hosting); self-hosted updates server (not loadable by Expo Go); `--tunnel` (public ngrok URL, violates FR14) |
| Server exposure | Loopback bind + Tailscale Serve HTTPS on its own port 8443 | Leaves the harness's `/` mapping untouched; no path-prefix rewriting | A path under the existing 443 origin |
| Repo layout | One repo: `mobile/`, `server/`, `ops/`, `shared/` (API types, imported by both via Metro `watchFolders`) | One API type definition, no drift | Separate repos |
| Search placement | Separate loopback Bun process (C13), own LaunchAgent | FR25: shareable with OpenCode later; isolates scraping/browser failures from the chat server | Inside C4–C7 (not shareable); exposing it on the tailnet (not needed) |
| Search backend | `ddgs` per-search subprocess, Playwright headless Chromium fallback, both in one Python venv (C14) | Free, no account (FR20); both libraries are Python-first; no extra always-on process | `ddgs[api]` server (another daemon); SearXNG/degoog (heavier, same blocking; degoog ships no engines); Playwright under Bun (unproven); hosted APIs (FR20); whole service in Python (Constraints: Mac-side code targets Bun) |
| Page reading | `node:http(s)` with custom `lookup` + Defuddle over linkedom → markdown | Checks the address actually connected to; Defuddle kept code blocks in the 2026-09-29 test (`.harness/research/`) | Bun `fetch` (no lookup hook → rebinding gap); trafilatura (flattened code, invented a date); Jina/Firecrawl/Crawl4AI (hosted, Docker or heavy) |
| Tool calling | Ollama native `tools` on streamed `/api/chat` | All installed models report `tools`; no new runtime | OpenCode as the tool runner (not in the request path); prompt-parsed tool calls |

## Requirement Coverage

| Functional requirement | Component(s) |
| --- | --- |
| FR1 | C1, C5, C7 |
| FR2 | C1, C5, C7 |
| FR3 | C1, C5, C7 |
| FR4 | C5, C6, C7 |
| FR5 | C1, C5, C7 |
| FR6 | C1, C5 |
| FR7 | C1, C3 |
| FR8 | C1, C3, C6 |
| FR9 | C1, C2, C6 |
| FR10 | C1, C6, C7 |
| FR11 | C2, C3, C6 |
| FR12 | C4, C7 |
| FR13 | C1, C2, C3, C4, C9 |
| FR14 | C4, C9, C10 |
| FR15 | C8, C9 |
| FR16 | C1, C2, C4 |
| FR17 | C9 |
| FR18 | C1, C3, C4, C5, C6, C7 |
| FR19 | C6, C7, C12 |
| FR20 | C1, C9, C12, C13, C14 |
| FR21 | C13 |
| FR22 | C1, C2, C12 |
| FR23 | C2, C3, C5, C6 |
| FR24 | C12, C13 |
| FR25 | C9, C13 |

## Risks

- **R1 — Expo dev server listens beyond loopback.** Metro binds all interfaces and
  `--localhost` is reported not to restrict it (expo/expo#40465), so C8 is reachable on the home
  LAN on its own. Mitigated by C9's pf anchor (agreed). Trigger to revisit: the Tailscale
  interface name changes (e.g. a Tailscale reinstall), which would silently block the phone —
  C9's installer must resolve the interface by the Mac's tailnet IP, and AC10 must be re-proven
  from a LAN device and from the phone.
- **R2 — Expo Go SDK drift.** App Store Expo Go supports only recent SDKs; an Expo Go update on
  the phone can stop the project opening. Trigger: Expo Go reports an incompatible SDK → upgrade
  the project's SDK.
- **R3 — Deployment runs from the working tree.** C8 serves whatever is on disk (the PWA's
  `bun --watch` lesson). Mid-edit states can reach the phone. Trigger: live proofs flaking during
  implementation → serve from a separate checkout.
- **R4 — Something else loads a model.** Ollama loads on demand for any client, so another tool
  can make two models resident. C5 reports the truth; it does not police other clients.
- **R5 — Streaming through Tailscale Serve on iOS.** Proven for the PWA over the same proxy;
  `expo/fetch` on iOS is new here. First milestone should prove a token-by-token stream end to end.
- **R6 — SSRF guard depends on Bun's `node:http(s)` honouring a custom `lookup`.** Unverified
  (research 2026-09-29). The first web milestone must prove a hostname resolving to `127.0.0.1`
  and a redirect to a tailnet address are both refused at connect time. If Bun ignores `lookup`,
  move page fetching into C14 (Python, where resolver pinning is standard) — a Deviation, not a
  silent workaround.
- **R7 — `ddgs` on Python 3.14 and engine blocking.** Install on 3.14 is unverified, and engines
  intermittently block a single home IP (empty results rather than errors). Trigger: install
  fails → pin a compatible Python via Homebrew for the venv; blocking frequent → tune the
  fallback engine in C14. Results are best-effort by requirement.
- **R8 — Tool-calling quality varies by model.** Some models may ignore tools, call them badly,
  or loop. The 10-call cap bounds loops; acceptance is proven on at least one installed model and
  the others are observed, not guaranteed.
- **R9 — Prompt injection from page text.** Tools are read-only and the server has no other
  tools, so the impact is a misleading answer; page text is delimited as untrusted in the tool
  result.

## Open Architecture Questions

None

## Deviations

### D-M5b-1 — `operation.error_code` on `GET /v1/state`

Milestone: M5b
Material: no
Change: I5's `operation` object gains an optional `error_code` (`ollama_down` | `unknown_model` |
`load_failed`), set by C5 alongside the existing `error` string when a load fails. C2 maps it to
plain-language wording (FR16) instead of parsing the `error` string.
Why: the load/unload failure reason is otherwise free text; a typed code lets C2 tell "model no
longer installed" from "model failed to load" and "Ollama down" reliably. Additive field; no
component boundary, technology or responsibility changes.

### D-M7b-1 — Test-only `SEARCH_HELPER_FORCE_DDGS` hook on the search helper

Milestone: M7b
Material: no
Change: C14 (`search/helper/search.py`) reads an optional environment variable
`SEARCH_HELPER_FORCE_DDGS` (`fail` | `empty`) that makes only the ddgs step behave as if it raised
or returned nothing, so the browser fallback (I19) can be proven live through C13's real
`POST /v1/search` (the helper inherits C13's environment). Unset in normal operation. The browser
fallback uses Bing's results page (`cc=GB`, `setlang=en-GB`, locale en-GB).
Why: AC16 requires ddgs to be *forced* to fail or return nothing; an env hook is the smallest seam
that exercises the real entry point. Test hook alongside the existing `SEARCH_PORT`; no component
boundary, technology or responsibility changes.

### D-M7c-1 — Search time limit value, process-group kill, and test-only forcing hooks

Milestone: M7c
Material: no
Change: C13 enforces a 25 s default time limit on each helper run (FR24 names no value), overridable
by the test-only env var `SEARCH_TIMEOUT_MS` read in `search/src/index.ts`. C13 spawns the C14 helper
detached (its own process group) and SIGKILLs the whole group on timeout, client abort and after a
normal exit, so Playwright's driver and Chromium die with the helper. C14 gains a test-only env var
`SEARCH_HELPER_FORCE_BROWSER` (`fail` | `hang`) beside `SEARCH_HELPER_FORCE_DDGS`, so the 503 and
504 paths can be proven through `POST /v1/search` without the public network.
Why: I17 says the helper is "killed by C13 on timeout or abort"; killing only the helper PID leaves
Chromium behind. The limit value and hooks are implementation detail; no component boundary,
technology or responsibility changes. The later C12 client timeout (M9) must exceed 25 s.

### D-M10c-1 — The phone fetches each website's own icon directly (new edge C1 -> C15)

Milestone: M10c (planned 2026-09-30; FR26-FR28 split into M10b, M10c, M10d)
Material: yes
Status: WITHDRAWN (human, 2026-09-30) — the phone talks only to the Mac; superseded by D-M10c-2.
Never implemented.
Change: C1 gains a direct HTTPS request to the public web (C15) for a source site's own icon,
outside the tailnet, and caches fetched icons on the phone (C3 or an equivalent on-device cache),
falling back to a bundled globe icon. Until now the phone talked only to the Mac over the tailnet
(Overview: "two halves joined only by the tailnet"). FR26-FR28 are also not yet in the
Requirement Coverage table: FR26 -> C1; FR27 -> C1, C3, C15; FR28 -> C1.
Why: FR27 requires "the site's own icon, fetched by the phone directly from that website (no
third-party logo/favicon service)". Agreement: this is the human's own decision recorded in
`.harness/requirements.md` Decisions ("Website's own logo, not a globe icon (human, 2026-09-30),
fetched by the phone directly from the site; a third-party logo service (e.g. Google) was
rejected"). Recorded at planning so it is not a silent departure; to be confirmed as accepted
before M10c completes.

### D-M10c-2 — The Mac fetches each website's own icon; the phone asks the Mac (supersedes D-M10c-1)

Milestone: M10c (recorded 2026-09-30, before M10c started)
Material: yes
Change: no new edge to the public web. FR27 logos travel phone -> C2 -> C10 -> C4 -> C12 -> C13 ->
C15, reusing existing edges I1/I4/I5/I15/I16/I18:
- **C4 (I4)** gains `GET /v1/icon?host=<hostname>` (bearer auth like every route) ->
  `200` image bytes with the upstream image `Content-Type` and a `Cache-Control` max-age, or
  `404 {error:"no_icon"}` when the site has none, refuses, or is blocked; `400 bad_host` for a
  malformed host; `502`/`504` pass through as `icon_unavailable`. C4 validates the host is a DNS
  hostname (no scheme, path, port or IP literal) and delegates to C12.
- **C12 (I15)** gains `icon(host, signal) -> {bytes, contentType} | null`, a thin client of C13.
- **C13 (I16)** gains `GET /v1/icon?host=<hostname>` in its documented API (`search/API.md`):
  `200` image bytes | `404 {error:"no_icon"}` | `400 {error:"blocked_destination"|"bad_url"}` |
  `504 {error:"timeout"}`. It fetches `https://<host>/` through the I18 SSRF-guarded fetcher (same
  address checks, every redirect re-checked, connected address checked), takes the first
  `<link rel>` of `apple-touch-icon` / `icon` / `shortcut icon`, else `/favicon.ico`, and fetches
  that through the same guard. Image content only (`image/png`, `image/jpeg`, `image/gif`,
  `image/webp`, `image/x-icon`, `image/vnd.microsoft.icon`; SVG refused because React Native's
  `Image` cannot render it without a native module), capped at 256 KiB and 10 s overall.
  Results — including "no icon" — are cached by C13 on disk under its own cache directory keyed by
  normalised host (lower-case, leading `www.` stripped), so a site is fetched once; entries expire
  after 7 days (negative results after 1 day). No third-party favicon service is used.
- **C2** gains `siteIcon(host) -> dataUri | null` (null on any error; never throws into the UI).
- **C3** caches fetched icons on the phone (data URI per normalised host, including a "none"
  marker) so a render does not re-ask the Mac.
- **C1** renders the logo after a source-matched link text and in the source list, falling back to
  a bundled globe icon while loading, when `siteIcon` returns null, or when the Mac is unreachable.
  Icons are requested at display time, so replies saved before M10c get logos too.
Requirement Coverage additions: FR26 -> C1; FR27 -> C1, C2, C3, C4, C12, C13; FR28 -> C1.
The Overview's "two halves joined only by the tailnet" holds unchanged: the phone's only network
peer remains the Mac.
Why: the human decided on 2026-09-30 that the iPhone must talk only to the Mac, and chose "the Mac
fetches logos" over "globe icon only" (`.harness/requirements.md` FR27 and Decisions). C13 is the
only Mac component that already reaches arbitrary public sites under the FR21 guard, so icon
fetching lives there rather than adding a second public-web client in C4-C7. Agreement: the human
approved these architecture edits on 2026-09-30.

### D-M10c2-1 — Globe fallback is the system globe glyph; phone "no logo" is remembered for the session only

Milestone: M10c2
Material: no
Change: C1's fallback "bundled globe icon" (D-M10c-2) is rendered as the system globe glyph
U+1F310 in a `<Text>` (`mobile/src/ui/SourceLogo.tsx`) rather than a bundled image asset. C3's icon
cache (`mobile/src/store/iconCache.ts`) persists fetched logos per normalised host, but keeps a
"none" result in memory only for the app session instead of persisting it, so a logo that failed
because the Mac was briefly unreachable is retried on the next launch (the Mac's own negative cache
still prevents re-fetching the site).
Why: no new asset or dependency in Expo Go; `siteIcon` returns null for "no icon" and "Mac
unreachable" alike, and persisting that would pin a globe permanently. No component boundary,
technology or responsibility changes.

### D-M10c3-1 — FR29 readable tables are realised by C1

Milestone: M10c3 (planned 2026-09-30)
Material: no
Change: Requirement Coverage addition FR29 -> C1. Table cell alignment and the two-column grid /
three-or-more-column card layout live in C1's markdown parser and renderer (`mobile/src/ui/`),
alongside FR26.
Why: FR29 was added after this architecture was agreed; it is a rendering change inside C1's
existing responsibility (chat view). No component boundary, technology or responsibility changes.

### D-M10c4-1 — FR30 source-diversity guidance is realised by C12

Milestone: M10c4 (planned 2026-09-30)
Material: no
Change: Requirement Coverage addition FR30 -> C12. The FR30 guidance is added to the web
instructions C12 already gives the model with the current-date note (`server/src/web/`); C6's
tool loop and its 10-call cap are unchanged, and no server-side check or re-prompt is added.
Why: FR30 was added after this architecture was agreed; C12 already owns the model-facing web
instructions (FR19 date note). No component boundary, technology or responsibility changes.

### D-M14-1 — FR33 quiet-round handling in C6 and two new web step kinds

Milestone: M14 (planned 2026-10-01)
Material: no
Change: Requirement Coverage addition FR33 -> C6 (with C1/C2/C3 for display and storage). C6's
web tool loop detects a quiet round (blank content, no tool call), prods the model with tools still
offered (at most 2 per reply, not counted toward the 10-call cap), then runs one tools-withdrawn
answer-now round, and if that is quiet emits the FR33 note as the reply's content. The SSE `step`
event's `kind` gains `"continue"` (a prod) and `"answer_now"` (the tools-withdrawn round), each
emitted `started` then `done` with no query/url; C2 accepts them, C3 stores them in `steps`, C1
labels them "Asked the model to continue" / "Asked the model to answer now".
Why: FR33 was added after this architecture was agreed; C6 already owns the tool-calling loop and
the 10-call cap. Additive enum values on an existing event; no component boundary, technology or
responsibility changes.

### D-M15-1 — Deep research (FR34-FR40) realised inside existing components

Milestone: M15 (planned 2026-10-01)
Material: no
Change: Requirement Coverage additions FR34 -> C1, C2, C3, C4, C5; FR35, FR36, FR37, FR38 -> C6
(with C7 for `format`/`num_ctx`/`think`/`keep_alive` on chat requests and C12 for search/read
execution and page numbering); FR39 -> C13, C14; FR40 -> C6, C12, C13. The server-driven research
loop is a module of C6 (`server/src/generations/research.ts`), selected by an optional
`deep_research` boolean on POST /v1/chat; the SSE `step` event's `kind` gains `"plan"` and
`"write"`. Search-backend circuit breakers and the 24 h cache live in C13 (search service).
Why: FR34-FR40 were added after this architecture was agreed. C6 already owns running a reply
against the resident model, its event log, resume and cancellation; a deep research run is a reply.
No new component, boundary or technology (still Ollama, Bun, the existing search service).

### D-M17-1 — Deep research time budget and run status carried on existing SSE events

Milestone: M17 (implementation 2026-10-02)
Material: no
Change: FR36's budget is enforced inside C6's research module (`runResearch`): settings
`budgetMs` (default 480000, server setting `PHONE_MODELS_RESEARCH_BUDGET_MS` read by the server
entry point and passed through the generation manager) and `writeReserveFraction` (0.25). One
run-owned cancellation signal per phase (research, then write) combines the user's Stop with the
phase deadline and is passed to every C7 chat request and C12 search/read call; C12's FR24
per-request limits are unchanged. Additive optional fields on existing SSE events: `step` gains
`elapsed_ms` and `budget_ms`; `done` gains `research {status:"complete"|"partial"|"failed",
elapsed_ms, budget_ms}`. A deep research reply's `done.status` stays `"complete"` (the reply ended
with an answer); Stop stays `"cancelled"`. An unexpected failure inside the run ends with a plain
content sentence and `research.status:"failed"` rather than an `error` event.
Why: FR36 needs the run's status and elapsed time visible to the phone (M18) without a new event
type or a change to `done.status` values that ordinary replies and the phone already parse.
Additive optional fields; no component boundary, technology or responsibility changes. C13 is not
changed by M17.

### D-M18-1 — Deep-research model setting reported on `GET /v1/state` by the HTTP layer

Milestone: M18 (implementation 2026-10-02)
Material: no
Change: I5's state response gains `deep_research_model` (FR34), the value of the Mac-side server
setting `PHONE_MODELS_RESEARCH_MODEL` (default `qwen3.5:35b-a3b`, the one hardcoded copy, in
`server/src/http/server.ts`), read by the server entry point and passed to `createServer`. C4's
`GET /v1/state` handler adds it to C5's `state()` result rather than C5 reporting it, and C4's
`POST /v1/chat` validation refuses `deep_research` with web off (400 `deep_research_needs_web`) or a
model other than the configured one (409 `deep_research_model_not_loaded`). C2 gained parsing of
the existing deep-research event fields (plan/write steps, `elapsed_ms`/`budget_ms`,
`done.research`) and C3's stored message gained an optional `research` field.
Why: the setting is server configuration, not model state, and C5's `state()` keeps its existing
contract and tests; the refusals are request validation, which is C4's responsibility. Additive
fields only; no component boundary, technology or responsibility ownership changes.

### D-M19-1 — Two-stage Stop for a deep research run inside C6

Milestone: M19 (implementation 2026-10-02)
Material: no
Change: FR38's two-stage Stop is realised in C6 with no new route or event. A deep research
generation record carries a second "wrap up" controller; `POST /v1/generations/{id}/cancel`
(response shape unchanged) aborts it on the first call and the hard controller on a later call.
`runResearch` gains an optional `stopSignal` and the setting `stopWriteMs` (default 60000): the
first Stop aborts the research-phase signal (every in-flight search, read and model request) and
gives the write-up at most `stopWriteMs` (never past the final budget), ending `research.status:
"partial"`; a hard abort ends `done {status:"cancelled"}` with no report and now emits the pages-read
`sources` event before it. `cancelActive()` (a confirmed FR6 load/unload, C5) aborts both
controllers so an unload never waits for a write-up. Ordinary and web replies keep one-stage Stop.
Why: C6 already owns a reply's cancellation and the run-owned signals (D-M17-1); the cancel route
and SSE events already carry everything the phone needs, so no component boundary, technology or
responsibility ownership changes.

### D-M19b-1 — Research model loaded at the research `num_ctx`; FR41/FR42 realised across C5, C6 and C7

Milestone: M19b (implementation 2026-10-02; recorded at review cycle 1, finding M19b-R1-F1)
Material: no
Change: I9/I10's `load(name)` = `POST /api/generate {model, keep_alive:-1}` gains an optional
`options: {num_ctx}`. C7's `load(name, options?)` forwards it; C5 (`ModelManager`) is constructed
with the deep-research model name and C6's `researchNumCtx()`, and sends `{num_ctx}` only when
loading that model, so the first research call does not rebuild the runner (FR41). Loading any
other model sends no options, and no global Ollama context setting changes. FR41's per-call log
line and FR42's per-step `think`, `num_predict`, sampling, routine wall-clock cap and plan/write
thinking guard with a one-time `think:false` re-issue live in C6's research loop
(`runResearch`), on top of C7's existing `chat` request.
Why: C5 already owns loading and C6 already owns the research loop's requests (D-M15-1); passing
one request field through the existing load path changes no component boundary, technology or
responsibility ownership.

### D-M19e-1 — Step kind `model` for deep research model-call steps

Milestone: M19e
Material: no
Change: `StepEventData.kind` (shared/api.ts, I-stream step events) gains `"model"`; a deep research model-call step is `{step_id, kind: "model", status, detail: <label>}` with labels "Choosing searches", "Choosing pages", "Taking notes: <domain>", "Checking for gaps". Search and read steps in deep research carry the run's own step_id so the pre-await started step and the later outcome share one id.
Why: FR45 needs a started step before every model call, and the existing kinds name only search, read, plan and write. Additive wire value inside C6's existing step events; no component boundary, technology or ownership change. C2 rendering of it is M19f.

### D-M20-1 — Per-engine helper attempts, `x-cache` header, and in-memory breakers and cache in C13

Milestone: M20
Material: no
Change: The search helper's (C14) output gains an additive per-engine `attempts` list (each `{backend, outcome}` with outcome `ok` | `empty` | `rate_limited` | `captcha` | `error`) and accepts `--backends <list>` / `--no-browser`; it now asks the allowed ddgs engines one at a time in a fixed order (default `duckduckgo,bing,brave,mojeek`, set by `SEARCH_DDGS_BACKENDS` in search/src/index.ts) instead of ddgs's combined "auto" mode. The search service (C13) keeps per-engine circuit breakers (search/src/search/breakers.ts: rate-limited 1 h, CAPTCHA 24 h) and a 24 h result cache (search/src/cache/resultCache.ts: searches by normalised query + max_results, page reads by final URL), both in process memory, and its `/v1/search` and `/v1/read` responses gain an `x-cache: hit|miss` header. A search with every engine and the browser resting returns the existing 503 `search_unavailable` (FR20).
Why: FR39/FR40 need to know which engine blocked a search, which ddgs's combined mode hides. Additive fields and header inside existing interfaces; breakers and cache were already placed in C13 by D-M15-1. No component boundary, technology or ownership change. Side effects recorded for the human: Wikipedia is no longer asked first for ordinary web replies, and memory-only state empties when com.harness.search restarts.

### D-M22-1 — One shared page readability check in `shared/readability.ts`

Milestone: M22
Material: no
Change: `shared/` (until now message formats only) gains a small pure module, `shared/readability.ts` (`classifyPage`, `isBotChallenge`, `BOT_CHALLENGE_MARKERS` incl. "client challenge", `UNREADABLE_MIN_WORDS = 40`), imported by both the server (C6 via `server/src/generations/passages.ts`, C12 `read_page`) and the search service (C13 `/v1/read`, which no longer stores unreadable pages in its FR39 page cache). The FR43 markers and test moved there from passages.ts, which re-exports them.
Why: FR47 needs the same "is this page readable?" rule in two programs; one copy in the folder both already import means they cannot disagree, whereas having only C13 judge pages would let a stale search service silently re-admit bot-check pages. Logic placement only; no component boundary, technology or responsibility change.

### D-M25-1 — Coding-model list read from a Mac-side config file; flags reported on `GET /v1/state` by the HTTP layer; app mode stored by C3

Milestone: M25 (implementation 2026-10-05)
Material: no
Change: FR50's configured coding list is the JSON file `~/.phone-models/coding-models.json`
(`{"models": [...], "suggested": "..."}`; path overridable with `PHONE_MODELS_CODING_MODELS_FILE`),
read once at startup by the server entry point (`server/src/codingModels.ts`, `server/src/index.ts`)
and passed to `createServer`. A missing file means the built-in default (`qwen3-coder:30b` suggested,
`devstral:24b`); an invalid file stops the server from starting with a clear error. I5's state
response gains optional per-model `coding` and `coding_suggested` (`shared/api.ts`), added by C4's
`GET /v1/state` handler to C5's `state()` result, as D-M18-1 did for `deep_research_model`; C5's
`state()` contract is unchanged. C3 gains the persisted app mode (`mobile/src/store/appMode.ts`,
key `app_mode`), and C1 the mode control and the coding-mode model list.
Why: the coding list is server configuration, not model state; additive fields only; no component
boundary, technology or responsibility ownership changes. A config change takes effect on the
server's next restart (a Mac-side edit, no app change).

### D-M34-1 — Timing-study script calls Ollama directly; forgiving applier as a standalone server module

Milestone: M34 (implementation 2026-10-07)
Material: no
Change: The FR62 timing study is a Mac-only script, `server/scripts/timing-study.ts` (with the
test-only `server/scripts/fake-ollama.ts` and the stored edits under
`server/scripts/timing-study-edits/`), in the C9 Mac-ops-tooling role, following the M21
`server/scripts/ac29-live-run.ts` precedent. It calls C11's HTTP API (`/api/chat` non-streamed
with `format`, `/api/generate` load/unload, `/api/ps`, `/api/show`) directly rather than through
C7, because it needs raw, unwrapped responses as evidence and fields C7 does not expose; C7 is
unchanged. It loads and unloads models outside C5's one-model-resident bookkeeping and restores
the previously resident model (with its previous context length) when it finishes. FR68's
forgiving search/replace applier is a pure, dependency-free module at
`server/src/edits/forgivingApplier.ts`, importable by the server and by the study.
Why: a study tool is not part of the running server; reusing C7 would hide the raw figures the
study must record. The applier's home is provisional: which component owns the job pipeline (and
so the applier) is the material placement question deferred to M36, not decided here. No existing
component boundary, technology choice or responsibility ownership changes.

### D-M36-1 — New server component C16 (jobs and projects) owns listed projects, starter kits and the job lifecycle

Milestone: M36 (implementation 2026-10-08)
Material: yes — agreed by the owner 2026-10-08 (Decisions, "Jobs get their own server component", answer "Its own separate part (Recommended)")
Change: C16 — Jobs and projects, location `server/src/jobs/` (Bun, inside the existing server process and its bearer token, per Constraints). Responsibility: the listed-projects registry read from `~/.phone-models/projects.json` (override `PHONE_MODELS_PROJECTS_FILE`; `projects_root` field, default `~/Projects/ken-code`) and its per-entry checks (FR63); creating a project from a starter kit (FR64; kits are fixed templates under `kits/<language>/` at the repository root, copied verbatim, then `bun install`, `git init` and a first commit — no model takes part); and, in later milestones, job worktrees, running approved commands and the job lifecycle (FR65-FR77). It reuses the existing model connection (C7) rather than living inside chat (C6). C4 exposes its routes from a separate file, `server/src/http/projectRoutes.ts` (`GET /v1/projects`, `POST /v1/projects`), appended in `createServer`, so `buildRoutes`' seven chat routes are unchanged. Depends on: C7 (later milestones), C11 (later milestones). Realises: FR63-FR77 (FR63, FR64 from M36). FR68's forgiving applier (`server/src/edits/forgivingApplier.ts`, D-M34-1) belongs to C16; it is not moved in M36.
Why: a job is not a reply (unlike deep research, D-M15-1), so placing it in C6 would make chat own a long-running, file-writing lifecycle; the owner chose a separate part. Resolves the placement question D-M34-1 deferred to M36.

### D-M37-1 — Python kit install is re-run after the project folder is moved into place

Milestone: M37 (implementation 2026-10-08)
Material: no — inside C16's create step; no boundary, technology or ownership change
Change: D-M36-1 describes create as copy kit, `bun install`, `git init`, first commit. For `python` the install step is `uv sync` (kit at `kits/python/`, tools installed once by `ops/scripts/install-python-kit-tools.sh`); because a uv virtual environment's scripts embed the absolute staging path, the staging `.venv` is removed before the rename and `uv sync` is run again in `<projects root>/<name>`. `uv.lock` is in the first commit, as `bun.lock` is for TypeScript.
Why: without the re-sync, `uv run pytest` fails with exit 126 in the moved folder.

### D-M49-1 — Phone job screens poll the job routes; `GET /v1/jobs` reports the queue mode

Milestone: M49 (implementation 2026-10-10)
Material: no — inside C1/C2 on the phone and an additive response field on an existing C4/C16 route; no boundary, technology or ownership change
Change: FR74's "updates live while open" is realised by C1/C2 re-reading `GET /v1/jobs/{id}` (and `GET /v1/jobs` on the list) on a short interval while the screen is focused, and by reading from the server on every open; nothing is stored on the phone (C3 untouched for jobs). No job event stream is added. `GET /v1/jobs` returns `{ jobs, queue_mode }` (queue_mode `"start_at_once" | "run_on_my_word"`, previously only in the `POST /v1/jobs/run-queue` reply) so the phone can offer "Run queue" without side effects. The job wire shapes the phone reads are declared in `shared/api.ts`.
Why: the server has no job stream (only generation events use SSE); polling a plain GET reuses the existing client transport, and the Mac stays the source of truth.

### D-M53-1 — Whole features (FR100-FR108) realised inside C16, routes from a separate C4 file

Milestone: M53 (implementation 2026-10-26)
Material: no — inside existing components; no new component, boundary, technology or ownership change
Change: Requirement Coverage additions FR100-FR108 -> C16 (server, feature lifecycle and store) and C4 (routes), with C1/C2 for the phone milestones (M61-M63). A feature is kept by a feature store in C16, `server/src/jobs/featureStore.ts`, one JSON file per feature in `~/.phone-models/features` (override `PHONE_MODELS_FEATURES_DIR`; in tests `JobsOptions.featuresDir`, default the `features` folder beside the jobs folder), beside the job store. C4 exposes the feature routes from a separate file, `server/src/http/featureRoutes.ts` (`POST /v1/features`, `GET /v1/features`, `GET /v1/features/{id}` from M53), appended in `createServer` as `projectRoutes.ts`/`jobRoutes.ts` are; wire shapes are declared in `shared/api.ts` (as D-M49-1 did for jobs). The "feature underway" hold (FR100) is one C16 check used by both `POST /v1/jobs` and `POST /v1/features`. Until planning (FR103) gives a feature its title, the title is a stand-in: the description's first non-empty line, whitespace collapsed, cut to at most 60 characters (at a word boundary where possible) with "…" when shortened.
Why: FR100-FR108 were added after this architecture was agreed. A feature is a sequence of jobs on one project (D-M36-1 placed jobs and projects in C16), and like a job it is not a reply, so it does not belong in C6. No new component, boundary or technology (still Bun, Ollama, the existing server process and bearer token).

### D-M54-1 — Feature questions (FR102) in C16, reusing FR82's review-model path

Milestone: M54 (implementation 2026-10-27)
Material: no — inside existing components; no new component, boundary, technology or ownership change
Change: The feature question loop lives in C16 (`server/src/jobs/featureQuestions.ts`), with the server-made code map and scenario-name list in C16 (`server/src/jobs/codeMap.ts`, `buildCodeMap`, `listScenarioNames`, capped at `CODE_MAP_MAX_CHARS` 12000). Each feature-model call goes through `JobService.featureModelChat`, which reuses the existing FR82 review-model swap and FR41 log path to C7 unchanged. C4's `featureRoutes.ts` gains `POST /v1/features/{id}/answers` and `POST /v1/features/{id}/enough`; the feature record gains `questions` and `pause_reason` (wire shapes in `shared/api.ts`). The loop only runs when `JobsOptions.featureQuestions` is true (set in `server/src/index.ts`), so M53 behaviour and tests are unchanged without it.
Why: FR102 is part of the feature lifecycle C16 already owns (D-M53-1); the model swap is the review-model path FR82 already defined, so no ownership moves.

### D-M55-1 — Feature plan and approval (FR103, FR104 branch) in C16, routes in C4's featureRoutes.ts

Milestone: M55 (implementation 2026-10-27)
Material: no — inside existing components; no new component, boundary, technology or ownership change
Change: The planning call lives in C16 (`server/src/jobs/featurePlan.ts`: schema, `validateFeaturePlan`, `runFeaturePlan`), reusing FR66's `proposalSchema`/`checkProposal`/`renderFeature` from `scenarios.ts` for the feature checks and `JobService.featureModelChat` (now with an optional FR41 step, "feature_plan") for the call to C7. The feature record gains `plan`, `plan_rejections`, `branch` and `base_commit` (wire shapes in `shared/api.ts`). C4's `featureRoutes.ts` gains `POST /v1/features/{id}/plan/approve` and `POST /v1/features/{id}/plan/reject`. The feature branch is made by `createFeatureBranch` in C16's `worktree.ts` (only `git rev-parse HEAD` and `git branch` in the project folder). Planning only runs when `JobsOptions.featurePlanning` is true (set in `server/src/index.ts`), so M54 behaviour and tests are unchanged without it. On approval the feature is `running`; its jobs are M57.
Why: FR103/FR104 continue the feature lifecycle C16 owns (D-M53-1, D-M54-1); the git helper sits beside the job worktree helpers C16 already owns.

### D-M56-1 — Feature-model calls share JobService's one-at-a-time slot; restart repeats a cut-off call

Milestone: M56 (implementation 2026-10-27)
Material: no — inside existing components (C16 JobService and feature routes in C4); no new component, boundary, technology or ownership change
Change: The FR73 slot stays owned by C16's `JobService` (`server/src/jobs/jobs.ts`). `featureModelChat` now takes the slot: feature calls run one at a time in arrival order (`featureSlotTail` promise chain), wait (poll, `TaskLimits.featureWaitPollMs`, default 500 ms) while a job is running or about to start, and are counted in `featureCallsPending`. `isRunning()` (the FR73 predicate C4 already uses) is also true while a feature call is active, so FR73's existing refusals and message cover it. The job scheduler's `starting` hold includes pending feature calls, and the slot's release kicks it. Resuming a job, or an owner answer that would put a waiting job (package, library step, task question) back into running, is refused with 409 `feature_call_running` ("The Mac is busy with a feature's model call — try again when it finishes.") while a feature call is waiting or active — a case that could not arise before features. The feature record gains `waiting_for_mac` (wire shape in `shared/api.ts`), set through an optional `onWait` callback on the feature-model call. On startup `buildFeatureRoutes` clears stale `waiting_for_mac` and repeats the call of any feature left in `asking` or `planning` (FR108); job recovery (FR75) is unchanged.
Why: FR101 says feature calls take the same slot as a running job; keeping the slot in the component that already owns it avoids a second arbiter.


### D-M57-1 — Feature jobs (FR104) are ordinary C16 jobs made by `featureJobs.ts`; the feature reacts to FR72's approval through a sign-off listener

Milestone: M57 (implementation 2026-10-27)
Material: no — inside existing components (C16 job engine and feature code, C4 feature routes); no new component, boundary, technology or ownership change
Change: Feature jobs are made by `startFeatureJob` in `server/src/jobs/featureJobs.ts` (C16) and carry a `feature` link (feature id, index, total) on the job record (`jobStore.ts`); their worktree and branch `ken-code/<job id>` start from the feature branch's latest commit instead of the project's HEAD (FR68 amended for feature jobs). Making jobs from a feature is gated by `JobsOptions.featureJobs` (off by default) so the M55 plan-approval path and its tests are unchanged unless it is on. `JobService` gains `onSignOffApproved(listener)`, awaited at the end of `approveSignOff` only for a job with a `feature` link, after the job is saved as approved; a throwing listener never changes the approval. `buildFeatureRoutes` (C4) registers `onFeatureJobApproved`, which fast-forwards `ken-code/feature-<id>` with the new `fastForwardBranch` helper in `worktree.ts` (`git rev-parse`, `git merge-base --is-ancestor`, `git update-ref <ref> <new> <old>` only — no checkout, merge or push), then makes the next job at once, pauses the feature with the reason when the fast-forward is not possible, or marks it `done` with `done_at` (new optional field on the feature record and `FeatureView` in `shared/api.ts`).
Why: FR104 says feature jobs are ordinary jobs and the feature moves on when the owner approves one; a listener keeps jobs unaware of features (the milestone's seam check) and the gate keeps single jobs exactly as before.

### D-M58-1 — FR105's handoff note and request rewrite live in C16 (`featureHandoff.ts`, `featureRewrite.ts`); the next feature job is made in the background behind `JobsOptions.featureRewrite`

Milestone: M58 (implementation 2026-10-27)
Material: no — inside existing components (C16 feature and job code, C4 feature routes, C7 call path through `featureModelChat`); no new component, boundary, technology or ownership change
Change: `buildHandoffNote` (`server/src/jobs/featureHandoff.ts`) builds the note read-only from git (`rev-parse`, `diff --numstat`, `diff -U0` between each approved job's base commit and its kept branch) and from the feature/job records (description, answers, plan job titles and states, approved scenario names, last job's ending) — never from `model_calls`, proposals or plans — capped at 8000 characters by shortening the earliest approved jobs first; it reuses the code map's `declaredNames` (now exported). `featureRewrite.ts` gives the feature model (FR101 slot, new step `feature_rewrite`) the note, the code map of the feature branch (built on a temporary detached worktree made and always removed by the new `withBranchCheckout` in `worktree.ts`) and the planned request, with up to 3 attempts, falling back to the planned request without pausing the feature. The job is created with `planned_request`, `request_rewrite` and `handoff_note` on its first save (new optional fields on the job record and job view); its questions and scenario-proposal prompts carry the note through `handoffPromptBlock` only when `handoff_note` is set. With `JobsOptions.featureRewrite` on (production), plan approval and a feature job's sign-off approval answer at once and the next job is made in the background; with it off, M57's synchronous path is unchanged.
Why: FR105 needs a long model call just before each feature job; doing it in the background keeps the plan-approve and sign-off HTTP answers quick, and the gate keeps M57's tests and single jobs exactly as before.

### D-M63zh-1 — FR133's latest-try view is derived on the phone (C1/C2); C16 adds an additive `stopped_reason` on a feature's job entry

Milestone: M63zh (implementation 2026-11-04)
Material: no — inside C1/C2 on the phone and an additive optional field on an existing C16 record and its C4 wire shape; no boundary, technology or ownership change
Change: When a feature job ends stuck, not agreed or thrown away, `onFeatureJobEnded` (`server/src/jobs/featureJobs.ts`) also writes `stopped_reason` (plain words, `stoppedWords`) on that try's `jobs` entry, beside `outcome` and `ended_at`; entries are never removed or rewritten otherwise (FR108). The phone derives the latest try of each plan job from the entries' `index ?? position + 1` (`featureJobRows`, `earlierTryOf` in `mobile/src/ui/featurePlan.ts`), takes live state from `GET /v1/jobs`, takes "when it ran" from `job_requests[].at`, and the job screen reads `GET /v1/features/{id}` for its feature to decide whether it is an earlier try. No new route.
Why: the latest-try link is derivable on the phone from data the feature record already holds; only the reason a try stopped was not on the feature record, and reading every earlier job separately would cost one request per try.

### D-M63zi-1 — FR134's test server is Mac-side test tooling in `server/scripts/` (C9 role), running an unchanged second copy of C4/C16 on its own loopback port and test-only home

Milestone: M63zi (implementation 2026-11-06)
Material: no — no new component, boundary, technology or ownership change; the production server code (`server/src/`) is unchanged and the test copy is C4/C16 as built, configured only through the environment variables `server/src/index.ts` already reads
Change: `server/scripts/test-server.ts` (start/stop/restart/status) launches a second copy of the server from the current branch's code on its own port (not 7789), bound to 127.0.0.1 only, with its own token, jobs, features and worktrees folders, projects list and projects folder under the test-only home `~/.phone-models-test/`, reading (never writing) the real Ollama address, job model and coding/feature/review model settings. It is not a LaunchAgent and is not exposed on the tailnet (not reachable from the phone). `server/scripts/test-server-live-check.ts` proves isolation live, sending the owner's server (com.harness.server) GET requests only. FR134 is added to Requirement Coverage by this record: FR134 -> C9 (launcher, as Mac ops tooling) running C4 and C16 unchanged.
Why: FR134 needs an isolated server the automatic loop can start, stop and restart without the owner's OK; the existing environment variables make it a launcher rather than a code change, so it sits with the Mac-side tooling and needs no new component.

### D-M63zs-1 — FR141's unattended loop driver is Mac-side test tooling in `server/scripts/` (C9 role); its sessions run without prompts inside stated limits, and its alerts go to the owner's phone through ntfy
Milestone: M63zs (implementation and review cycle 1, 2026-11-07)
Material: yes — agreed by the owner 2026-11-07: FR141 (a fully automated loop, background on the Mac, each judgement step a fresh Claude session allowed to edit, run commands and commit without prompts; `.harness/requirements.md` FR141) and the alert channel decision recorded in `.harness/e2e/driver-alert.md` section 4 ("ntfy phone app (owner decision 2026-11-07)")
Change: The driver (`server/scripts/e2e-driver.ts`, `e2e-driver-core.ts`, `e2e-driver-sessions.ts`) lives in `server/scripts` in the C9 role beside the D-M63zi-1 test server; it starts headless `claude` sessions with `--permission-mode bypassPermissions`, limited by `SESSION_DENY_RULES` and the prompt rules in `e2e-driver-sessions.ts`, within those text rules' stated limits; sessions never push, never commit on or merge into `main`, never restart the real server (com.harness.server, 127.0.0.1:7789) and send it GET only; the driver refuses to run a step on `main`. Alerts (`server/scripts/e2e-alert.ts`) go by HTTPS POST to an ntfy server, with the server and topic read at send time only from `~/.config/harness-e2e/alert.json` (outside the repo). FR141 is added to Requirement Coverage by this record: FR141 -> C9.
Why: FR141 needs the loop to run with no one at the keyboard and to reach the owner's phone; the driver is Mac-side tooling around the existing runner and test server, so it needs no new component, but the unattended sessions are a new trust boundary and ntfy a new outbound service, which a later reader needs on record.
