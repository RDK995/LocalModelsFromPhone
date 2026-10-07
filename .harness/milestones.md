# Milestones

## M1 — Authenticated tailnet chat stream proof

Status: DONE

### Outcome

From Expo Go on the phone, over the tailnet only, a user can send one prompt to the currently resident Ollama model and watch the reply stream in token by token, protected by a bearer token, with Stop working.

Detail: `.harness/archive/M1.md`

## M2a — Installed models and true resident state on the phone

Status: DONE

### Outcome

The phone's model screen lists every model installed in Ollama by its real name and size, and shows the true resident model (including one loaded by another tool on the Mac) or an explicit nothing-loaded state, served by GET /v1/state. Split from M2 at pickup (5 criteria, within size) because of operational-complexity signals CONCURRENCY_LIFECYCLE + IMPLEMENTATION_PLUS_LIVE_PROOF (a required split), plus MULTIPLE_OUTCOMES, SUBSYSTEMS_GT_3 and PRODUCTION_FILES_GT_8; parts: M2a model list and resident state, M2b swap-load/unload that stays resident, M2c busy confirmation.

Detail: `.harness/archive/M2a.md`

## M2b — Swap-load and unload from the phone, staying resident

Status: DONE

### Outcome

From the phone a user can load a model (a swap: every other resident model is unloaded first) or unload the resident one; the operation runs asynchronously while the app polls GET /v1/state through loading to ready or a specific failure reason, and a model loaded from the phone stays resident indefinitely (keep_alive -1), including across chat replies. The confirmation rule for a reply in flight or a resident model not loaded by this server belongs to M2c.

Detail: `.harness/archive/M2b.md`

## M2c — Busy confirmation before a swap or unload

Status: DONE

### Outcome

Before a swap or unload, the server answers 409 confirmation_required with its reasons when a reply is in flight or the resident model was not loaded by this server; the app shows that warning (the other-tool case labelled as a best approximation), confirming cancels any in-flight reply and proceeds, and cancelling the confirmation leaves state unchanged.

Detail: `.harness/archive/M2c.md`

## M3 — Persisted multi-turn conversations with model attribution

Status: DONE

### Outcome

The phone keeps a list of conversations, each with full multi-turn history sent on every prompt, each reply labeled with the model that produced it, and conversations survive an app restart.

Detail: `.harness/archive/M3.md`

## M4a — Thinking shown collapsed, prompt shown on Send, reply streams in place

Status: DONE

### Outcome

In the chat screen the user's prompt appears as soon as Send is pressed, the reply streams into its own final place in the conversation (no separate streaming area), and a model's reasoning output is shown in a collapsed, expandable section separate from the answer. Split from M4 at pickup (5 criteria, within size) because of operational-complexity signals CONCURRENCY_LIFECYCLE + IMPLEMENTATION_PLUS_LIVE_PROOF (a required split), plus SUBSYSTEMS_GT_3 and MULTIPLE_OUTCOMES; parts: M4a chat display (thinking, prompt on Send, reply streams in place), M4b dropped-connection and backgrounding resume.

Detail: `.harness/archive/M4a.md`

## M4b — Dropped-connection resume

Status: DONE

### Outcome

A transport drop mid-reply resumes the same reply once the phone reconnects (Last-Event-ID replay with backoff), with no gaps or duplicated text and its terminal state received. Second part of the M4 split (see M4a). Split from the original M4b (dropped-connection and backgrounding resume) at pickup (2 criteria, within size) because of operational-complexity signals CONCURRENCY_LIFECYCLE + IMPLEMENTATION_PLUS_LIVE_PROOF (a required split), plus MULTIPLE_OUTCOMES; parts: M4b dropped-connection resume (M4-AC2), M4c backgrounding resume with Stop-only cancel (M4-AC3).

Detail: `.harness/archive/M4b.md`

## M4c — Backgrounding resume, only Stop cancels

Status: DONE

### Outcome

Backgrounding the app mid-reply and returning to the foreground resumes the same reply and receives its terminal state; only an explicit Stop cancels generation. Third part of the M4 split; split from M4b at pickup (see M4b).

Detail: `.harness/archive/M4c.md`

## M5b — Plain-language error messages

Status: DONE

### Outcome

The app shows a distinct plain-language message for each failure mode: Mac or server unreachable, Ollama down, wrong password, model failed to load, model no longer installed, and a reply already in progress. Second part of the M5 split (see M5a). Operational-complexity signal: IMPLEMENTATION_PLUS_LIVE_PROOF (one signal; seam check: the live proof is the criterion itself, so separating it would leave a component-only half — not split).

Detail: `.harness/archive/M5b.md`

## M5c — PWA retirement

Status: DONE

### Outcome

The old PWA's LaunchAgent and its Tailscale Serve /app handler are removed, leaving the harness's own / handler intact and the phoneToLocalModel repository untouched on disk. Third part of the M5 split (see M5a); runs last because FR17 requires this app's acceptance criteria to pass first.

Detail: `.harness/archive/M5c.md`

## M6 — The search service reads a web page safely over loopback

Status: DONE

### Outcome

A new loopback-only search service on 127.0.0.1:7790 answers POST /v1/read: it fetches a public page on the Mac and returns its main content as markdown, truncated and marked when too long, and refuses local, private, tailnet and other non-public destinations at connect time, including via redirects. First web milestone: proves risk R6 (Bun honouring a custom lookup) before anything depends on it. Planned 2026-09-29 for FR18-FR25; operational-complexity signal: IMPLEMENTATION_PLUS_LIVE_PROOF (one signal; seam check: the live fetches are the criteria themselves, so separating them would leave a component-only half - not split).

Owns: FR21. Traces to: AC15.

Detail: `.harness/archive/M6.md`

## M7a — The search service answers a web search through ddgs with no account

Status: DONE

### Outcome

POST /v1/search on the search service returns UK/English results from ddgs run in a short-lived Python helper (one subprocess per search, JSON on stdout per I17), using a helper venv the ops tooling installs (Python, ddgs, Playwright, Chromium). Proves risk R7 (ddgs on Python 3.14). Split 2026-09-29 from M7 ("The search service answers web searches with no account, falling back to a headless browser", 3 criteria) at pickup: operational-complexity signals CONCURRENCY_LIFECYCLE (per-search helper subprocess spawned, killed on timeout; Chromium started on demand and closed) + IMPLEMENTATION_PLUS_LIVE_PROOF (live ddgs/engine proof) require a split, and MULTIPLE_OUTCOMES (ddgs answer, browser fallback, failure/timeout handling are independently demonstrable). Criteria conserved unchanged in wording: M7a-AC1 = M7-AC1, M7b-AC1 = M7-AC2, M7c-AC1 = M7-AC3. This part keeps IMPLEMENTATION_PLUS_LIVE_PROOF only (spawn-and-wait; no timeout kill or browser lifecycle); seam check: the live ddgs search is the criterion itself - not split further.

Traces to: FR20 (ddgs path).

Detail: `.harness/archive/M7a.md`

## M7b — When ddgs fails, a headless browser answers the search and is closed afterwards

Status: DONE

### Outcome

When ddgs errors or returns nothing, the search helper starts headless Chromium on demand via Playwright, performs the search on a search-engine results page, closes the browser, and the service returns results with backend browser. Second part of the M7 split (see M7a). Signals: IMPLEMENTATION_PLUS_LIVE_PROOF and the Chromium lifecycle (CONCURRENCY_LIFECYCLE) remain inside one criterion, which cannot be split further; the lifecycle is confined to one helper process and checked by process absence afterwards.

Owns: FR20. Traces to: AC16 (browser fallback).

Detail: `.harness/archive/M7b.md`

## M7c — A search that cannot be answered or runs too long ends with a clear error and its helper killed

Status: DONE

### Outcome

When both search backends fail the service returns 503 search_unavailable, and a search exceeding the service's time limit returns 504 timeout with its helper process (and any browser it started) killed. Third part of the M7 split (see M7a). Signal: CONCURRENCY_LIFECYCLE (timeout kill); proof uses forced failures and a forced slow helper locally, so no live-environment dependency.

Traces to: FR20 (unavailable), FR24 (service time limit).

Detail: `.harness/archive/M7c.md`

## M8 — The search service is always on, loopback only, with a documented API

Status: DONE

### Outcome

The search service runs under its own per-user LaunchAgent (com.harness.search) that restarts it after it is killed, answers only on loopback with no token and no Tailscale Serve mapping, and its HTTP API is documented so OpenCode can use it later. Operational-complexity signal: IMPLEMENTATION_PLUS_LIVE_PROOF (one signal; the LaunchAgent follows the existing C9 pattern and changes no existing lifecycle ownership - not split).

Detail: `.harness/archive/M8.md`

## M9 — The server answers a web-enabled chat by running the model's search tool loop

Status: DONE

### Outcome

POST /v1/chat with web:true makes the server offer web_search and read_page to the resident model through Ollama tool calling, with the current date, run each call against the search service, stream step and sources events, and cap a reply at 10 tool calls; GET /v1/state reports each model's tools capability. Operational-complexity signal: IMPLEMENTATION_PLUS_LIVE_PROOF (one signal; the tool loop runs inside the existing generation lifecycle, and Stop/resume interactions are M11 and M12 - not split).

Detail: `.harness/archive/M9.md`

## M10 — The phone has a per-chat web-search switch and shows steps and sources live

Status: DONE

### Outcome

Each conversation on the phone has a web-search switch, off by default and saved with it, disabled with an explanation for a model without tools; with it on, the chat shows each web step live, collapses the steps after the answer, and ends the answer with sources that open in Safari. Operational-complexity signal: IMPLEMENTATION_PLUS_LIVE_PROOF (one signal; seam check: the phone proof is the criteria - not split).

Owns: FR18, FR22. Traces to: AC13, AC14.

Detail: `.harness/archive/M10.md`

## M10b — Assistant answers show formatted text instead of raw markdown

Status: DONE

### Outcome

Every assistant answer on the phone - web or not, streaming or already saved - renders its markdown (bold, italics, headings, lists, inline code and code blocks, links) with no raw markup visible, and half-written markup mid-stream never breaks the view; links show as plain non-tappable text until M10c adds source logos, and thinking stays plain text. Split at planning (2026-09-30) from one FR26-FR28 milestone because of operational-complexity signals MULTIPLE_OUTCOMES + IMPLEMENTATION_PLUS_LIVE_PROOF (a required split; WORKER_TASKS_GT_6 also anticipated); parts: M10b formatted answers (AC20), M10c inline source logos (AC21), M10d collapsed source list (AC22). Each part keeps one signal: IMPLEMENTATION_PLUS_LIVE_PROOF.

Owns: FR26. Traces to: AC20.

Detail: `.harness/archive/M10b.md`

## M10c1 — The Mac serves a website's own logo through a token-protected route

Status: DONE

### Outcome

The server exposes GET /v1/icon?host=<site> behind the bearer token (C4), which asks the search service (C12 -> C13) for that site's own icon; the search service fetches it from the site itself through the same public-sites-only guard used for page reading, accepts image content only, caches it on the Mac, and returns no_icon for a refused (local, LAN, tailnet, or redirecting there) or icon-less host. No third-party logo service is called; search/API.md documents the route (FR25). Architecture deviation D-M10c-2 applies. Split from M10c on 2026-09-30 by human decision (Option A) after the pickup check found signals IMPLEMENTATION_PLUS_LIVE_PROOF, PRODUCTION_FILES_GT_8 and MULTIPLE_OUTCOMES on a one-criterion milestone; this part carries one signal (IMPLEMENTATION_PLUS_LIVE_PROOF).

Owns: none owned (FR27 owned by M10c2). Traces to: AC21 (Mac icon fetch and guard), FR27 (Mac half; FR27 owned by M10c2).

Detail: `.harness/archive/M10c1.md`

## M10c2 — Links to a web answer's sources show the site's own logo and open in Safari

Status: DONE

### Outcome

In a web answer, a link whose URL matches one of that reply's saved sources (ignoring scheme, a leading www. and a trailing slash) shows its text followed by the website's own logo, obtained from the Mac through M10c1's token-protected GET /v1/icon route and cached on the phone, with a globe icon when none loads or the Mac is unreachable; tapping the logo opens the page in Safari. The phone contacts no website or logo service itself, and no third-party logo service is called. Operational-complexity signal: IMPLEMENTATION_PLUS_LIVE_PROOF (one signal). Split from M10c on 2026-09-30 by human decision (Option A); depends on M10c1.

Owns: FR27. Traces to: AC21. Depends on: M10c1.

Detail: `.harness/archive/M10c2.md`

## M10c3 — Tables in answers line up under their headings and stay readable at phone width

Status: DONE

### Outcome

Every markdown table in an assistant answer - web or not, streaming or already saved - shows each body cell under its own column heading (short rows padded, surplus cells joined into the last column, nothing dropped or shifted); a two-column table renders as a grid and a table of three or more columns as one card per body row with "heading: value" lines, so nothing is squeezed and nothing scrolls sideways. The cause of the 2026-09-30 misalignment is diagnosed and pinned by a test. Planned 2026-09-30 from the owner-reported follow-ups under M10c1 (human decision: built after M10c2, before M10d); separate from M10c4 because the two are independently demonstrable outcomes in different halves (phone renderer vs. server web instructions). Operational-complexity signals: none (one subsystem, C1 renderer; about two production files; no automated live proof).

Owns: FR29. Traces to: AC23.

Detail: `.harness/archive/M10c3.md`

## M10c4 — Broad web questions draw on at least three different websites

Status: DONE

### Outcome

With the web switch on, the instructions the server gives the model alongside the FR19 date note tell it that a broad or open-ended question is searched with more than one query, without the exact date in the query, reading pages from at least three different websites before answering, and citing the pages it read by number, while a narrow question need not search more than it needs; the server does not check or re-prompt and the 10-call cap is unchanged. Each page the model reads in a reply gets a number (first-read order); the page text is labelled with it and the saved sources carry it, and the app shows a citation mark such as [2] as that page's logo opening its exact saved URL (FR31), deterministically, so a logo never depends on the model copying a URL. Proven live on the Mac: most broad prompts come back with sources from three or more sites, each cited so that it shows a logo. Planned 2026-09-30 from the owner-reported follow-ups under M10c1; FR31 added 2026-09-30 by human decision resolving this milestone's BLOCKED escalation (the planner may re-check size/shape: it now spans server and phone).

Owns: FR30, FR31. Traces to: AC24, AC25.

Detail: `.harness/archive/M10c4.md`

## M10d — A web answer's sources start folded as "Sources (n)", each its own tappable entry

Status: DONE

### Outcome

The source list at the end of a web answer starts collapsed behind a "Sources (n)" header that expands and collapses on tap (not remembered when the chat is reopened), and each source is its own entry - site logo as in M10c2 plus page title - opening in Safari, never merged with another source into one link. Operational-complexity signal: IMPLEMENTATION_PLUS_LIVE_PROOF (one signal; split from the FR26-FR28 plan, see M10b).

Owns: FR28. Traces to: AC22.

Detail: `.harness/archive/M10d.md`

## M10e — Every answer fits its bubble at full width, with "Sources (n)" and the model name below it

Status: DONE

### Outcome

Every assistant answer - web or not, streaming, finished or reopened from saved history, and whatever FR26 content it holds (paragraphs, bulleted/numbered lists, headings, FR29 table cards, FR27/FR31 inline logos) - is laid out at the full width available to its bubble with all of its text inside the bubble, and the FR28 "Sources (n)" header and the model name always sit below the answer text without overlapping it. The cause of the 2026-09-30 22:32 squeezed, overflowing web answer (.harness/evidence/FR32-owner-phone-squeezed-2026-09-30-2232.png) is diagnosed and pinned by a test. No change to the model instructions, the server, or the FR29 card layout beyond keeping it inside the bubble. Planned 2026-09-30 from FR32 (human decision "Layout fix now, logos later": built after M10d, ahead of M11). Operational-complexity signal: IMPLEMENTATION_PLUS_LIVE_PROOF (one signal; seam check: the live proof is the owner's phone screenshot of the same outcome, so separating it would leave a test-only half that cannot show the phone is fixed - not split). One subsystem (C1 renderer), a few production files.

Owns: FR32. Traces to: AC26.

Detail: `.harness/archive/M10e.md`

## M11 — Web replies are saved, resume after a drop, and keep page text out of later prompts

Status: DONE

### Outcome

A web reply's steps and sources are saved with it in the conversation, a dropped connection mid-web-reply resumes with steps and text complete and unduplicated, page text and full results are never stored or re-sent, and a searching reply counts as a reply in progress. Operational-complexity signal: IMPLEMENTATION_PLUS_LIVE_PROOF (one signal; resume reuses the existing per-reply event log, no lifecycle change - not split).

Owns: FR23. Traces to: AC17 (resume), AC18 (persistence).

Detail: `.harness/archive/M11.md`

## M12 — Stop during a web search ends it on the Mac

Status: DONE

### Outcome

Pressing Stop while a reply is searching or reading a page cancels the reply and the in-flight search or page read on the Mac: the helper process is killed or the fetch aborted, and output stops. Operational-complexity signals: CONCURRENCY_LIFECYCLE + IMPLEMENTATION_PLUS_LIVE_PROOF (abort propagating C6 -> C12 -> C13 -> C14, proven live). Cut apart from M13 for that reason; with one criterion it is the narrowest seam and cannot be split further.

Owns: none owned (FR23 Stop clause, owned by M11). Traces to: AC17 (Stop), FR23 (Stop cancels search).

Detail: `.harness/archive/M12.md`

## M13 — Search failures and time limits never hang a web reply, and no hosted search is used

Status: DONE

### Outcome

When both search backends fail the reply still completes and the app shows search was unavailable; a step that exceeds its time limit is failed, the model is told, and the reply carries on; and no hosted search or fetch API or key is configured or called. Operational-complexity signal: IMPLEMENTATION_PLUS_LIVE_PROOF (one signal - not split).

Owns: FR24. Traces to: AC16 (both fail, time limit), AC18 (no hosted API).

Detail: `.harness/archive/M13.md`

## M14 — A web reply always ends with an answer

Status: DONE

### Outcome

When a web reply's model round goes quiet (no answer text, no tool call; thinking does not count), the server prods it to carry on with the tools still offered (at most 2 prods), then gives one tools-withdrawn "answer now" round, and if that also goes quiet ends the reply `complete` with the FR33 note as its answer plus its steps and sources; each prod and the answer-now round are web steps that stream live, are saved and show again when reopened. Prods are not saved, not re-sent and not counted toward the 10-call cap; switch-off replies, Stop/resume and time limits are unchanged. Planned 2026-10-01 from FR33/AC27 (owner's 2026-10-01 20:15 screenshot: 7 web steps, 14 sources, no answer). Human decision 2026-10-01: build this now, ahead of M5a; M5a stays BLOCKED and parked, its record unchanged, and is picked up after M14. Size check at pickup: 5 criteria; real entry point POST /v1/chat; one operational-complexity signal IMPLEMENTATION_PLUS_LIVE_PROOF (seam check: the live part is a regression run of an ordinary web reply plus the existing M13 proof, no lifecycle change; the quiet behaviour itself is proven by scripted tests as agreed in AC27) - not split.

Owns: FR33. Traces to: AC27.

Detail: `.harness/archive/M14.md`

## M15 — A deep research run through the server API ends with a report citing only the pages it read

Status: DONE

### Outcome

Walking skeleton of deep research: a chat sent through POST /v1/chat with web on and deep research requested is run by server code (not a model tool loop) as brief -> plan -> search/read/note per sub-question -> gap check -> one write call, each model step a narrow JSON-schema-constrained Ollama request with an explicit num_ctx, and ends with a report whose [n] citations are only pages read in this run. Planned 2026-10-01 from FR34-FR40/AC28-AC30. Human decision 2026-10-01: build deep research (FR34-FR40) now, ahead of M5a; M5a stays BLOCKED and parked, its record unchanged, and is picked up after M15-M21. Size check: 4 criteria; real entry point POST /v1/chat; one operational-complexity signal SUBSYSTEMS_GT_3 (C4, C6, C7, C12; seam check: C4 only accepts one request field and C7 only passes `format`/`num_ctx` through, and cutting either off leaves no entry point) - not split.

Detail: `.harness/archive/M15.md`

## M16 — The deep research run works on the real qwen3.5:35b-a3b on the Mac

Status: DONE

### Outcome

The deep-research model is downloaded on the Mac (`ollama pull qwen3.5:35b-a3b`), the unverified question of whether Ollama's `format` constraint holds with thinking on is settled by a live probe, and one real question run through the server API ends with a cited report. Proves the riskiest integration (real model + real search) right after the skeleton. Operational-complexity signal: IMPLEMENTATION_PLUS_LIVE_PROOF (one signal; the implementation is only the think setting the probe supports) - not split.

Owns: none owned. Traces to: AC29 (first live question), Constraints (format with thinking unverified).

Detail: `.harness/archive/M16.md`

## M17 — A deep research run always ends within about 8 minutes with its status shown

Status: DONE

### Outcome

A run has one overall time budget (server setting, about 8 minutes) with about a quarter reserved for writing, checked before every search, read and model call, with one cancellation signal reaching everything in flight; it always ends with a reply marked `complete`, `partial` or `failed`, never hangs and never ends with an error and no reply. Operational-complexity signal: CONCURRENCY_LIFECYCLE (one signal; deadline and cancellation ownership inside the run) - not split.

Owns: FR36. Traces to: AC28 (all backends failing, slow backend, deadline during write-up).

Detail: `.harness/archive/M17.md`

## M18 — The phone offers Deep research only when the configured model is loaded, and shows the run live

Status: DONE

### Outcome

With the web switch on, the composer shows a "Deep research" action beside Send, enabled only while the resident model is the deep-research model the server reports (a Mac-side setting, default `qwen3.5:35b-a3b`); using it sends that one message as a run, whose phases, elapsed clock, status, logo citations and Sources show live and when reopened. Operational-complexity signal: SUBSYSTEMS_GT_3 (C1-C5; seam check: the server part is reporting one setting and refusing one request shape, and without it the app has nothing to gate on) - not split.

Owns: FR34. Traces to: AC28 (action hidden/disabled/enabled, model name from server, steps live and saved).

Detail: `.harness/archive/M18.md`

## M19 — Stop, resume and saving work for a deep research run

Status: DONE

### Outcome

FR9, FR11 and FR23 apply to a run: it survives a dropped connection or backgrounding and resumes with no gaps or duplicates; a first Stop writes a short `partial` report from the notes so far, a second Stop ends it with steps and sources but no report; the report is saved like any answer, page text and notes are not. Operational-complexity signal: CONCURRENCY_LIFECYCLE (one signal; two-stage Stop and resume ownership) - not split.

Owns: FR38. Traces to: AC28 (first and second Stop, dropped-connection resume).

Detail: `.harness/archive/M19.md`

## M19b — Every deep research model call is logged, thinks only at plan and write, and is time-capped

Status: DONE

### Outcome

Through POST /v1/chat, every deep research model call writes one structured log line with the FR41 fields; loading the deep-research model sends the research num_ctx so the first research call does not rebuild the runner; brief, query proposal, page choice, notes and gap check are sent with think:false, an output cap, non-thinking sampling and a hard wall-clock cap; plan and write keep thinking, streamed, under a time guard and are re-issued once with think:false when it is exceeded. Planned 2026-10-02 from FR41-FR45 / AC31-AC33 (plus the FR40 and AC29 amendments). Human decision 2026-10-02: built before M20; M20 and M21 stay TODO after these milestones; M5a stays BLOCKED, untouched. Split at planning into M19b-M19h: the FR41-FR45 work as one milestone would carry 15+ criteria and signals CONCURRENCY_LIFECYCLE (per-call caps and guards, parallel prefetch, per-outage resume), IMPLEMENTATION_PLUS_LIVE_PROOF (AC32, AC33), SUBSYSTEMS_GT_3 (C1, C2, C4, C5, C6, C7, C12), MULTIPLE_OUTCOMES and WORKER_TASKS_GT_6; parts: M19b model-call measurement, thinking and caps (FR41, FR42); M19c passages (FR43); M19d breadth first, prefetch, partial notes (FR44); M19e server liveness (FR45 server half); M19f phone liveness (FR45 app half); M19g live Mac proof (AC32); M19h live phone proof (AC33). This part keeps one signal: CONCURRENCY_LIFECYCLE (cancelling a call at its cap or guard and re-issuing it; seam check: FR41's logging is the measurement the caps are judged by and the warm-up num_ctx is one request field, so splitting them off leaves halves too small to review alone) - not split further.

Owns: FR41, FR42. Traces to: AC31 (log line per call, warm-up num_ctx, think value per step, num_predict only on thinking-off steps, thinking text detected, routine cap, plan/write guard re-issue).

Detail: `.harness/archive/M19b.md`

## M19c — A note call gets the page's most relevant passages, and useless pages cost no model call

Status: DONE

### Outcome

Through POST /v1/chat, a deep research note call receives the page title, its first paragraph and the keyword-ranked passages that best match the sub-question (about 2-3K tokens, page text first and task last, behind a byte-stable instruction prefix) instead of the whole page; quotes are still checked against the full stored page; a near-empty, bot-challenge or no-match page is skipped without a model call. Second part of the FR41-FR45 split (see M19b). Operational-complexity signals: none (one component, C6; passage splitting and ranking are in-process with no new model or service).

Owns: FR43. Traces to: AC31 (note excerpt within the size cap, quote outside the excerpt still matches, empty/blocked/no-match pages make no note call).

Detail: `.harness/archive/M19c.md`


## M19d — Research covers every sub-question first, reads chosen pages ahead, and keeps partial notes

Status: DONE

### Outcome

Through POST /v1/chat, every sub-question gets its searches and its first page before any gets a second; chosen pages are fetched in parallel as soon as page choice returns while model calls stay one at a time; a sub-question ends early when a search round adds no new URLs; a deadline-cut note call keeps its complete notes, and a run that runs out of time with no notes says so honestly and stays `failed`. Third part of the FR41-FR45 split (see M19b). Operational-complexity signal: CONCURRENCY_LIFECYCLE (one signal; parallel prefetched reads under the run's one cancellation signal; seam check: breadth-first order and prefetch are the same scheduling change in the research loop) - not split further.

Owns: FR44. Traces to: AC31 (breadth first, parallel reads with no overlapping model calls, deadline-cut note keeps complete notes, ran-out-of-time sentence).

Detail: `.harness/archive/M19d.md`


## M19e — Reply streams show they are alive: started steps for deep research and keep-alives for every reply

Status: DONE

### Outcome

Over GET /v1/generations/{id}/events, a deep research run emits a "started" step before awaiting every search, read and model call ("Choosing pages", "Taking notes: <domain>", "Checking for gaps"), and every open reply stream - deep research, ordinary web and switch off - carries an SSE comment keep-alive at least every 15 s without disturbing Last-Event-ID resume. Server half of FR45; the app half is M19f. Fourth part of the FR41-FR45 split (see M19b). Operational-complexity signal: CONCURRENCY_LIFECYCLE (one signal; a keep-alive timer owned by each open stream; seam check: the started steps and the keep-alive are the server's two liveness signals on the same stream, each a small change) - not split further.

Owns: none owned. Traces to: AC31 (started steps precede each await; keep-alives every 15 s on deep, ordinary web and switch-off streams without disturbing resume), FR45 (server half; FR45 owned by M19f), FR40 (amended: keep-alive on ordinary and switch-off replies).

Detail: `.harness/archive/M19e.md`


## M19f — On the phone the clock ticks every second, each outage gets its own resume allowance, and a failed reply shows a plain line

Status: DONE

### Outcome

In the app, a deep research reply's elapsed clock ticks every second locally from the last server `elapsed_ms` (capped at the budget, re-anchored on every event and after every resume); for every reply the 300 s resume allowance applies per outage and resets after each successful resume; and a reply saved with error status and no answer text shows a plain line such as "Lost connection to the Mac before the reply arrived" with its steps, never an empty bubble. App half of FR45 (server half in M19e). Fifth part of the FR41-FR45 split (see M19b). Operational-complexity signal: CONCURRENCY_LIFECYCLE (one signal; the resume allowance's timer ownership in the app client; seam check: the clock and error line are display changes over the same reply state) - not split further.

Owns: FR45. Traces to: AC31 (resume allowance resets after a successful resume; an error reply with no text shows the error line with steps, on deep and ordinary replies), FR40 (amended: per-outage resume allowance and error line on ordinary and switch-off replies).

Detail: `.harness/archive/M19f.md`


## M19g — Faster deep research proven live on the Mac

Status: DONE

### Outcome

With com.harness.server restarted on this code (standing human permission for FR41-FR45 work) and `qwen3.5:35b-a3b` resident, the FR35 `format` probe is re-run with thinking off and the AC29 question set (including the 2026-10-02 heat-pump question) is run with FR41 logging; each run passes on AC29's bar and its speed figures are recorded, not gated. Run before M20 to prove the riskiest integration (thinking off on the real model) early; M21 re-runs AC29 after M20 changes the search path. Sixth part of the FR41-FR45 split (see M19b). Operational-complexity signal: IMPLEMENTATION_PLUS_LIVE_PROOF (one signal; proof only, no production change expected) - not split.

Owns: none owned. Traces to: AC32, AC29 (pass bar).

Detail: `.harness/archive/M19g.md`

## M19h — On the phone, a deep research reply rides out airplane mode and its clock never stalls

Status: DONE

### Outcome

The owner runs a deep research reply on the phone, turns airplane mode on for about 30 s twice, and the reply still ends showing its steps and either the report or a visible status line, with the elapsed clock advancing every second throughout. Owner-performed proof of FR45 on the real phone; needs M19e and M19f live (server restarted under the standing permission; app bundle served from the working tree). Seventh and last part of the FR41-FR45 split (see M19b). Operational-complexity signal: IMPLEMENTATION_PLUS_LIVE_PROOF (one signal; proof only) - not split.

Owns: none owned. Traces to: AC33.

Detail: `.harness/archive/M19h.md`


## M19i — A deep research report knows today's date, looks up current prices for a cost question, and shows the money sum

Status: DONE

### Outcome

Through POST /v1/chat, every deep research model step (brief, plan, queries, pages, notes, gap, write) is given today's date from the Mac clock in its user message while the system message stays byte-identical across steps and days; the plan step is told a cost, price, bill or running-cost question must include a sub-question for current unit prices; the write step is told not to call a price or period current unless a cited note gives that period, to show quantity x unit price = money in the question's currency citing both pages, and to say plainly when no current price was found. Ordinary web replies are unchanged. Planned 2026-10-03 from FR46 / AC34 / AC35, prompted by the owner's M19h phone run (.harness/evidence/M19h-AC1-owner-report.md: kWh but no GBP figure, and 'early 2024' rates). Human decision 2026-10-03: built next, before M20. Split at planning into M19i (prompt changes proven with a scripted fake Ollama, AC34) and M19j (live Mac proof, AC35): FR46 with AC34 and AC35 as one milestone carries signals IMPLEMENTATION_PLUS_LIVE_PROOF (AC35 on the real model) and MULTIPLE_OUTCOMES (request content provable offline vs report content provable only live) - two signals, a required split. This part has no signal: one component's prompts (C6, research.ts) plus tests, about 2-3 production files.

Owns: FR46. Traces to: AC34 (date in every step's user message from an injected clock, byte-identical system message, current-prices plan instruction, write rules), FR40 (ordinary web replies unchanged), FR43 (byte-stable prefix).

Detail: `.harness/archive/M19i.md`


## M19j — Dated, priced deep research reports proven live on the Mac

Status: DONE

### Outcome

With com.harness.server restarted onto the M19i code (standing human permission extended to FR46 work) and `qwen3.5:35b-a3b` resident, the 2026-10-02 heat-pump question is run three times and the electric-car-vs-petrol question once through the server API; at least three of the four reports give a cited GBP running-cost figure, none names a past period as current prices without a cited note giving it, and every run meets AC29's bar; reports are saved and the owner's opinion is recorded, not gated. Second part of the FR46 split (see M19i). Operational-complexity signal: IMPLEMENTATION_PLUS_LIVE_PROOF (one signal; proof only, reusing server/scripts/ac29-live-run.ts) - not split.

Owns: none owned. Traces to: AC35, AC29 (pass bar).

Detail: `.harness/archive/M19j.md`



## M20 — Search backends rest after being blocked, and repeated searches and page reads come from cache

Status: DONE

### Outcome

The search service treats each backend as a circuit breaker (rate-limit: skipped 1 hour; CAPTCHA/bot-check: 24 hours) and caches search results by normalised query and page reads by final URL for 24 hours, for ordinary web replies as well as deep research; ordinary replies are otherwise unchanged (FR40). Operational-complexity signal: IMPLEMENTATION_PLUS_LIVE_PROOF (one signal; the live part is re-running the existing proofs) - not split.

Owns: FR39, FR40. Traces to: AC28 (rate-limit 1 h, CAPTCHA 24 h, cache, ordinary replies unchanged).

Detail: `.harness/archive/M20.md`


## M21 — Four real research questions answered on the Mac, and the owner's phone screenshot

Status: DONE

### Outcome

The finished feature proven live: three real research-style questions plus the 2026-10-02 heat-pump question run on `qwen3.5:35b-a3b` each end within budget with a report citing at least three distinct read pages, and the owner photographs a finished deep research reply on the phone. Operational-complexity signal: IMPLEMENTATION_PLUS_LIVE_PROOF (one signal; proof only) - not split.

Owns: none owned. Traces to: AC29 (amended 2026-10-02: plus the heat-pump question), AC30.

Detail: `.harness/archive/M21.md`


## M22 — Bot-check and near-empty pages are never listed as sources, and deep research reads another page in their place

Status: DONE

### Outcome

Through POST /v1/chat, one shared check classes a fetched page as unreadable when its text shows bot-challenge markers (e.g. scribd.com's "Client Challenge" screen, CAPTCHA, "verify you are human") or has fewer than FR43's 40 words. In deep research such a page gets no number, is not saved or listed as a source, makes no note call, its read step ends failed ("Reading: scribd.com — couldn't be read"), and the next unread URL from the same sub-question's existing search results is read in its place while the deadline allows, with no extra search; in an ordinary web reply `read_page` tells the model plainly the page could not be read and why, and the page is neither numbered nor listed; an unreadable page is never stored in or served from FR39's page cache. Remaining pages stay numbered 1..n in first-read order and FR43 no-match pages are unchanged. Planned 2026-10-04 from FR47 / AC36 (FR47 part), prompted by the owner's M21 phone run (two scribd.com "Client Challenge" pages among Sources (6), .harness/evidence/M21-AC2-phone-screenshot-1.png). FR47-FR48 with AC36-AC37 split at generation into M22 (FR47), M23 (FR48) and M24 (live proof, AC37): as one milestone it carries IMPLEMENTATION_PLUS_LIVE_PROOF, MULTIPLE_OUTCOMES (unreadable pages vs kept notes, independently demonstrable) and CONCURRENCY_LIFECYCLE (replacement reads inside FR44's prefetch and FR36's deadline). This part keeps one signal, CONCURRENCY_LIFECYCLE (seam check: the deep research and ordinary-reply halves share the one check and its cache rule, so splitting them leaves the shared check unowned or duplicated); subsystems C6, C12, C13 (three, not over three) - not split further.

Detail: `.harness/archive/M22.md`


## M23 — Deep research keeps notes whose quotes differ from the page only trivially, and logs every note it drops

Status: DONE

### Outcome

Through POST /v1/chat, FR37's quote check compares a note's quote with the page's full stored text after normalising both sides (Unicode compatibility form, curly and straight quotes alike, all dashes alike, whitespace collapsed, case ignored, markdown link, image and emphasis syntax stripped to the visible text), and a quote with an ellipsis matches when each piece appears in order; a quote whose words are not on the page is still dropped. Every dropped note is written to the FR41 log with run, page number, reason and the first ~120 characters of the quote, and the run-end line gains `notes_dropped`. Deep research only; ordinary web replies take no notes. Planned 2026-10-04 from FR48 / AC36 (FR48 part), prompted by the owner's M21 phone run (server log: note calls on four readable pages, `notes_kept:1`, so the report cited one page three times). Second part of the FR47-FR48 split (see M22). No operational-complexity signal: one subsystem (C6, server/src/generations/research.ts quote check and FR41 log line), about 1-2 production files.

Owns: FR48. Traces to: AC36 (FR48 part: normalised quote match, ellipsis pieces in order, rejection of words not on the page, every drop logged with reason, run-end notes_dropped), FR37 (citation rule otherwise unchanged), FR41 (log line).

Detail: `.harness/archive/M23.md`


## M24 — Real sources and kept notes proven live on the Mac with the owner's World War Two question

Status: DONE

### Outcome

After the owner agrees to com.harness.server being restarted onto the M22-M23 code (asked first: no standing permission covers this work) and with `qwen3.5:35b-a3b` resident, the owner's question "What was the cause of World War Two from German perspective" and the four AC29 questions (including the heat-pump question) are each run once through the server API; every run meets AC29's bar and no run's saved sources include a page the FR47 check classes as unreadable; per run, notes kept, notes dropped and drop reasons are recorded. A run that misses the bar is recorded and brought to the owner, not re-run until it passes. No phone change or phone screenshot. Third part of the FR47-FR48 split (see M22). Operational-complexity signal: IMPLEMENTATION_PLUS_LIVE_PROOF (one signal; proof only, reusing server/scripts/ac29-live-run.ts) - not split.

Owns: none owned. Traces to: AC37, AC29 (pass bar).

Detail: `.harness/archive/M24.md`

## M25 — In coding mode the phone lists only the Mac's coding models, suggested first, and loads the one the owner taps

Status: DONE

### Outcome

One control flips the app between chat mode (everything it does today, unchanged) and coding mode; the mode is stored on the phone and restored when the app reopens, and flipping by itself loads, unloads or swaps no model. The server reads a Mac-side config file of coding model names (initially `qwen3-coder:30b`, marked suggested, and `devstral:24b`) and reports through GET /v1/state, for each installed model, whether it is on that list and whether it is the suggested one; coding mode lists only those installed models, the suggested one first and labelled "suggested", says so when none is installed, and the owner taps one to load it under FR3/FR4/FR6. The chat-mode model list still shows every installed model, and the server gains no route that reads, writes or lists files or runs commands. Planned 2026-10-05 from FR49-FR53 / AC38 / AC39 (coding mode, stage one; nothing reads or changes code, runs commands or uses OpenCode). FR49-FR53 with AC38-AC39 split at generation into M25 (FR49, FR50, FR53), M26 (FR51), M27 (FR52) and M28 (live iPhone proof, AC39): as one milestone it carries IMPLEMENTATION_PLUS_LIVE_PROOF (AC39 on the owner's iPhone in Expo Go), MULTIPLE_OUTCOMES (coding model list, separate coding chats and flip-back restore are each independently demonstrable), SUBSYSTEMS_GT_3 (C1, C2, C3, C4, C5) and WORKER_TASKS_GT_6. This part keeps one signal, SUBSYSTEMS_GT_3 (C1, C2, C3, C4, C5); seam check: the server's coding flag and the phone's coding list are one outcome - the flag has no user-visible use without the list, and the list has nothing real to show without the flag - as M18 kept its Mac-side research-model setting with the app control; not split further.

Owns: FR49, FR50, FR53. Traces to: AC38 (FR49, FR50, FR53 parts: mode survives an app restart; the server marks exactly the installed models on the configured list as coding models, suggested flag on `qwen3-coder:30b`, listed names not installed omitted; coding mode lists only those, suggested first; no new server route touches files or runs commands; all existing tests pass), FR1 (chat-mode list unchanged), FR3/FR4/FR6 (load rules).

Detail: `.harness/archive/M25.md`

## M26 — Coding chats live in their own list, apart from chat mode's, and send only when a coding model is loaded

Status: DONE

### Outcome

Coding mode has its own conversation list and chats: each mode lists and opens only its own conversations, and conversations stored before this change belong to chat mode. Coding chats are multi-turn, streamed chats with the resident model with the same create / open / delete, thinking, Stop and resume-after-drop behaviour as chat mode (FR7-FR11), and have no web-search switch and no deep research. A coding chat can be sent only when a model on the coding list is resident; otherwise the screen says no coding model is loaded and points to the coding model list. A chat-mode reply streaming when the owner flips to coding mode keeps streaming in its chat-mode conversation. Second part of the FR49-FR53 split (see M25). No operational-complexity signal: phone only (C1, C2, C3), reusing the existing chat flow and conversation store.

Owns: FR51. Traces to: AC38 (FR51 part: chat-mode and coding-mode conversation lists are disjoint, conversations stored before the change appear in chat mode, a coding chat cannot be sent when no coding-list model is resident; all existing tests pass), FR49 (flip with a chat reply streaming), FR7-FR11 (chat behaviour reused).

Detail: `.harness/archive/M26.md`

## M27 — Flipping back to chat mode brings back the chat model that was loaded before

Status: DONE

### Outcome

On flipping into coding mode the phone records which model was resident (or that none was), even when it is already a coding model. On flipping back to chat mode, if a model was recorded, is still installed and is not the one now resident, the app swaps it back in under FR3, showing FR6's warning when it applies; cancelling that warning cancels the flip and the app stays in coding mode. If nothing was recorded, or the recorded model is no longer installed, the app enters chat mode, leaves the resident model as it is and says so. A failed swap-back still enters chat mode and shows FR3's failure. Third part of the FR49-FR53 split (see M25). No operational-complexity signal: phone only (C1, C2, C3), reusing the existing load flow and confirmation.

Owns: FR52. Traces to: AC38 (FR52 part: flip-back swaps to the recorded model, does nothing and says so when none was recorded or it is no longer installed, stays in coding mode when the FR6 warning is cancelled; all existing tests pass), FR3 (swap and its failure), FR6 (warning).

Detail: `.harness/archive/M27.md`

## M27b — Every screen shows the mode the app is really in, and a flip lands on that mode's conversation list

Status: DONE

### Outcome

Every screen's Chat | Coding control shows the mode the app is actually in, including screens opened or reopened after a flip, and never falls back to the mode the app started in; tapping the side already shown flips nothing, and nothing flips the mode without the owner tapping it. FR49's restore-on-reopen is unchanged. A completed flip opens the conversation list of the mode just entered; if the FR52 flip-back is cancelled at FR6's warning, the app stays in coding mode on the screen it was on. Planned 2026-10-05 from FR54-FR56 / AC40 (human replan after M28 BLOCKED; cause in .harness/evidence/M28-T3-diagnosis.md). FR54-FR56 with AC40 split at generation into M27b (FR54, FR55: switch and navigation) and M27c (FR56: terminal look, banner, tags): as one milestone it carries MULTIPLE_OUTCOMES (a correct switch with flip navigation, and a distinct coding look, are each independently demonstrable) and PRODUCTION_FILES_GT_8 (every screen restyled on top of the switch fix). This part has no operational-complexity signal: phone only (C1, C3), a few files around the mode hook, controller and navigation.

Owns: FR54 (FR55 as worded 2026-10-05 was delivered here; ownership moved to M27d when FR55 was amended 2026-10-06, 8937ff0). Traces to: AC40 (FR54, FR55 parts: after a flip a screen opened or reopened afterwards shows the new mode - the M28 reproduction; tapping the shown mode does not flip; a completed flip navigates to the entered mode's conversation list; a cancelled flip-back stays in coding mode without navigating; all existing tests pass), FR49 (restore on reopen unchanged), FR51 (separate lists), FR52/FR6 (flip-back and its warning).

Detail: `.harness/archive/M27b.md`

## M27c — Coding mode looks like a modern terminal, with a banner naming the coding model and a "code" tag on each coding conversation

Status: DONE

### Outcome

While in coding mode every screen (models, conversations, chat, settings) uses the 'modern terminal' look of variation 3 in .harness/design/coding-mode-terminal-mockups.html: near-black background, the phone's built-in monospace font, green / blue / yellow / red highlights. Flipping to chat mode restores today's look exactly; chat mode's appearance does not change. The coding conversation list shows a banner 'CODING MODE · <resident model>' (or that no coding model is loaded) and each coding conversation carries a 'code' tag; the chat and coding lists stay separate. Second part of the FR54-FR56 split (see M27b). One operational-complexity signal, PRODUCTION_FILES_GT_8 (likely: a look module plus every screen), seam check: the look, banner and tag are one outcome - the coding marker the owner asked for - and splitting the banner/tag from the look would leave a half not worth reviewing alone; not split.

Owns: FR56. Traces to: AC40 (FR56 part: screens take the terminal look's colours and font in coding mode and today's in chat mode; the coding list shows the banner with the resident model or 'no coding model loaded' and tags each conversation 'code', the chat list shows neither; all existing tests pass), FR51 (separate lists).

Detail: `.harness/archive/M27c.md`

## M27d — A mode flip stays on the models screen, and Back lands on the entered mode's conversation list

Status: DONE

### Outcome

A completed flip in either direction (into coding mode, or back to chat mode including when the resident model is left as is and when the swap-back fails) leaves the app on the models screen, which then shows the entered mode: its switch side selected (FR54), its model list (FR50 in coding mode, FR1 in chat mode) and its look (FR56). Going back from the models screen after a flip lands on the entered mode's conversation list (FR51); a conversation of the other mode open underneath (e.g. a chat) is never shown. A flip-back cancelled at FR6's warning stays in coding mode on the models screen. This replaces M27b's FR55 behaviour (a completed flip navigated to the entered mode's conversation list via modeSwitchTap's flip destination and ModeSwitch's router.dismissTo; app/chat.tsx's focus-gated FR51 guard). Planned 2026-10-06 from the FR55 amendment (8937ff0; human replan after M28 attempt 2 BLOCKED at step 2). No operational-complexity signal: phone only (C1), a few files around the mode switch, its tap/destination module and the chat screen's FR51 guard.

Owns: none (FR55 as amended 2026-10-06 was delivered here in app tests; ownership moved to M27e on 2026-10-06 after this milestone's Back mechanism failed live in M28 attempt 3). Traces to: AC40 (FR55 part as amended 2026-10-06: a completed flip in either direction stays on the models screen (no navigation) and going back from it lands on the entered mode's conversation list, never on a conversation of the other mode; a cancelled flip-back stays in coding mode on the models screen; all existing tests pass), FR54 (switch shows the real mode, unchanged), FR51 (separate lists), FR52/FR6 (flip-back and its warning).

Detail: `.harness/archive/M27d.md`

## M27e — Back after a mode flip works with the phone's own back, landing on the entered mode's conversation list

Status: DONE

### Outcome

After a completed flip in either direction, going back from the models screen with the phone's own back (the header back button or the edge swipe) lands on the conversation list of the mode just entered, never on a conversation of the other mode, and never shows an error screen: the app does not cancel a back the phone has already carried out natively. M27d's mechanism (mobile/src/app/models.tsx:73-83, a beforeRemove listener calling preventDefault then router.dismissTo in native-stack, commit cecc4a4) is replaced; the fix's planning picks the mechanism (e.g. usePreventRemove with headerBackButtonMenuEnabled: false, or replacing the screen underneath at flip time so a plain back already lands right). FR55 is unchanged. Planned 2026-10-06 from M28 attempt 3 BLOCKED at step 4 (owner: "Yes add fix"). No operational-complexity signal: phone only (C1), the models screen's back handling and the pure module and tests behind it.

Owns: FR55. Traces to: AC40 (FR55 part as amended 2026-10-06: going back from the models screen after a flip lands on the entered mode's conversation list, never on a conversation of the other mode; all existing tests pass), AC39 (the live Back step M28 re-proves), FR54 (switch shows the real mode, unchanged), FR51 (separate lists), M27d (the mechanism replaced).

Detail: `.harness/archive/M27e.md`

## M28 — Coding mode proven live on the owner's iPhone in Expo Go

Status: DONE

### Outcome

After M27e is DONE, and after the owner is asked and agrees to com.harness.server being restarted onto that code (asked first: no standing permission; the 2026-10-05 agreement and both 2026-10-06 agreements (attempts 2 and 3) do not carry over), starting with a chat model loaded, the owner on their iPhone in Expo Go against the Mac redoes the AC39 proof from the start: flips to coding mode on the models screen and stays there, with Coding selected, in the terminal look, listing only `qwen3-coder:30b` (suggested, first) and `devstral:24b`; loads `qwen3-coder:30b` (confirmed via `GET /api/ps`); going back lands on the coding conversation list with the FR56 banner; holds a two-message coding chat whose second reply uses the first message, shown with the 'code' tag; and flips back on the models screen, staying there with Chat selected in today's look, and going back lands on the chat conversation list; `GET /api/ps` then shows the earlier chat model again and the chat-mode conversation list is unchanged and holds no coding chat. Screenshots and the `/api/ps` output are kept as evidence. A step that fails is recorded and brought to the owner, not repeated until it passes. Fourth part of the FR49-FR53 split (see M25); replanned 2026-10-05 after attempt 1 and 2026-10-06 after attempt 2 were BLOCKED at step 2, and 2026-10-06 after attempt 3 was BLOCKED at step 4 (see attempt_history). Operational-complexity signal: IMPLEMENTATION_PLUS_LIVE_PROOF (one signal; proof only, no production change expected) - not split.

Owns: none owned. Traces to: AC39 (as amended 2026-10-05 for FR54-FR56 and 2026-10-06 for FR55).

Detail: `.harness/archive/M28.md`

## M5a — Always-on server and bundle host

Status: DONE

### Outcome

The server and the app bundle host run under per-user LaunchAgents that restart them after a crash or a Mac reboot, so opening the project in Expo Go on the phone needs no manual step on the Mac. Split from M5 at pickup (4 criteria, within size) because of operational-complexity signals CONCURRENCY_LIFECYCLE + IMPLEMENTATION_PLUS_LIVE_PROOF (a required split), plus MULTIPLE_OUTCOMES; parts: M5a always-on LaunchAgents for server and bundle host (M5-AC1, M5-AC2), M5b plain-language error messages (M5-AC3), M5c PWA retirement (M5-AC4).

Detail: `.harness/archive/M5a.md`


## M29 — While a reply is being written the phone shows its tokens rising, then the Mac's exact count, kept with the reply

Status: DONE

### Outcome

In both modes (Ken-GPT and Ken Code; ordinary, web and deep research replies), while a reply is being generated a line under it shows the tokens produced so far - thinking included - and the seconds elapsed, rising as output arrives (e.g. "↓ 312 tokens · 14s"); while streaming the count is the phone's estimate from the stream, and when the reply finishes it is replaced by the Mac's exact count, which the server puts on the reply's finish (done) event: Ollama's eval_count summed over every model call that produced the reply (every tool round of a web reply, every call of a deep research run). The final count and time are saved with the reply and shown whenever the conversation is opened; a stopped reply keeps its count up to the stop; a reply resumed after a drop (FR11) continues counting rather than restarting; a reply that fails with an error saves no exact count; replies saved before this change show no count. Planned 2026-10-07 from FR57-FR61 / AC41-AC43 (Ken-GPT / Ken Code branding and token counts). FR57-FR61 with AC41-AC43 split at generation into M29 (FR60, live reply counter), M30 (FR61, context window used / size), M31 (FR57, FR58, names and logos), M32 (FR59, Direction D colours) and M33 (live iPhone proof, AC43): as one milestone it carries IMPLEMENTATION_PLUS_LIVE_PROOF (AC43 on the owner's iPhone in Expo Go), MULTIPLE_OUTCOMES (reply counter, context figure, names and logos, and colours are each independently demonstrable), SUBSYSTEMS_GT_3 (C1, C2, C3, C6, C7, C8), PRODUCTION_FILES_GT_8 and WORKER_TASKS_GT_6. This part keeps one signal, SUBSYSTEMS_GT_3 (C1, C2, C3, C6, C7); seam check: the server's summed exact count and the phone's counter are one outcome - the exact count has no user-visible use without the counter, and the counter's finish value has no source without it - as M25 kept its server flag with the phone list; not split further.

Owns: FR60. Traces to: AC42 (FR60 part: the live counter rises with streamed output and is replaced by the exact count at finish; a web reply's exact count is the sum over its tool rounds and a deep research run's over all its calls; the count and time survive closing and reopening; a stopped reply keeps its partial count and a resumed reply continues it; old replies show no count; all existing tests pass), FR11 (resume after a drop), FR10 (Stop), FR36/FR38 (deep research run and its stop/resume).

Detail: `.harness/archive/M29.md`

## M30 — Each conversation's chat screen shows how much of the model's context window it has used, as used / size

Status: DONE

### Outcome

The chat screen of each conversation, in both modes, shows "<used> / <size>" with thousands separators (e.g. "2,000 / 144,000"): used is the tokens the model processed for the latest finished reply - its whole prompt (system text, conversation history and any web material) plus its output, from the last model call of that reply - and size is the context length of the model as loaded by Ollama when it produced that reply (`GET /api/ps` `context_length`). The server sends both on the reply's finish (done) event, reporting the whole prompt even when Ollama's prompt count leaves out tokens it reused from cache. The figure updates as each reply finishes, is saved with the conversation and shown on reopening, and is in the look's warning colour at 80 % of size or more. A deep research reply and a reply that fails with an error do not change it; a conversation with no reply since this change shows no figure; after a model change mid-conversation the size is that of the model that produced the latest reply. Second part of the FR57-FR61 split (see M29). One signal, SUBSYSTEMS_GT_3 (C1, C2, C3, C6, C7); seam check: the server's used/size and the phone's figure are one outcome, as in M29; not split further.

Owns: FR61. Traces to: AC42 (FR61 part: the server's finish event carries used and size, used equals the last call's prompt plus output tokens (including any cache-reused prompt), size equals Ollama's context_length for the loaded model; the figure updates per reply, survives reopening, turns warning-coloured at 80 %, and is unchanged by a deep research reply; all existing tests pass), FR11 (resume), FR10 (Stop: a reply stopped before any output updates the figure only if the Mac reports the call's prompt count).

Detail: `.harness/archive/M30.md`

## M31 — The app is called Ken-GPT and Ken Code, with each mode's logo on its screens and its side of the switch

Status: DONE

### Outcome

Chat mode is named Ken-GPT and coding mode Ken Code wherever the app names a mode: the FR54 switch reads "Ken-GPT | Ken Code" (replacing "Chat | Coding"), each side carrying its mode's small logo; screen titles; and FR56's banner, which reads "KEN CODE · <resident model>" (or that no coding model is loaded). Each mode's logo, drawn as in Direction D (`.harness/design/ken-brand-direction-d.dc.html`) - Ken-GPT a white joined chevron K on a #0F766E rounded square, Ken Code the same K split into "|<" in #5EEAD4 on a #12201F rounded square with a #1F3533 edge - is shown at the top of that mode's screens; logos are bundled with the app (vector via react-native-svg, which Expo Go includes, or images) and nothing is fetched to draw them; app text keeps the system font (Ken-GPT) and the phone's built-in monospace (Ken Code). `mobile/app.json` names the app "Ken-GPT" with the Ken-GPT logo as its icon and splash image. Behaviour is unchanged: only names and logos change here. Third part of the FR57-FR61 split (see M29). One signal, PRODUCTION_FILES_GT_8 (roughly eight to ten: two logo drawings, icon and splash images, app.json, the switch, the models, conversations and chat screens, the banner); seam check: names and logos land on the same switch sides and screen tops and are demonstrated by the same screen tests, so they are one outcome; colours (FR59) are a separate, independently testable outcome and are M32; not split further.

Owns: FR57, FR58. Traces to: AC41 (FR57, FR58 parts: the switch reads "Ken-GPT | Ken Code" and shows the current mode under FR54's rules; each mode's screens show that mode's logo; the coding banner reads "KEN CODE · <model>"; app.json names the app "Ken-GPT" with the Ken-GPT logo as icon and splash; all existing tests pass), FR54 (switch rules unchanged), FR56 (banner, font and code tag kept).

Detail: `.harness/archive/M31.md`

## M32 — Both looks take Direction D's teal colours, with readable text in each

Status: DONE

### Outcome

Every colour role of both looks (`mobile/src/ui/look.ts`) takes a Direction D value. Ken-GPT (light): accent, buttons, switch and user bubble Teal #0F766E with white text; main text Deep #10201E; secondary text Sea grey #4F6461; reply bubble #E6F2F0; input and subtle backgrounds Foam #F1F7F6; background Paper #FFFFFF. Ken Code (dark): background Abyss #0A1214; bubbles, inputs, cards and code Panel #12201F; edges #1F3533 / #1A2B2A; highlights, prompt text and spinner Aqua #5EEAD4 (selected switch side Aqua with Abyss text); notices Amber #F5C26B; text #E2F1EE; dim text #7A9592. Danger/error colours are a red chosen to suit each palette. Every text role meets 4.5:1 contrast against its background. This amends FR56: chat mode's look now changes, and coding mode's GitHub-dark colours are replaced; FR56's monospace font, banner and "code" tag stay. Fourth part of the FR57-FR61 split (see M29). No operational-complexity signal: phone only (C1), the look module, its tests and any screen that still hard-codes a colour.

Owns: FR59. Traces to: AC41 (FR59 part: every colour role of both looks equals its FR59 value; text roles meet 4.5:1 against their backgrounds; all existing tests pass), FR56 (font, banner and code tag kept; its unchanged-chat-look rule and GitHub-dark colours superseded), FR61 (the warning colour M30 uses).

Detail: `.harness/archive/M32.md`

## M33 — Ken-GPT and Ken Code branding and token counts proven live on the owner's iPhone in Expo Go

Status: DONE

### Owner Sign-off

Closed DONE on 2026-10-07 on the owner's own sign-off, overriding the escalation below: "Just accept this as sign off this is my project please". The phone proof (AC2-AC4 screenshots and simultaneous `/api/ps`) was not taken and no reviewer ran; the criteria are ticked on that sign-off, not on evidence.

### Escalation (superseded by owner sign-off)

Problem:
The owner declined the remaining phone proof steps and gave their own sign-off instead. Owner, verbatim, 2026-10-07: "I’m happy this is working use my sign off and move on". Asked how to proceed (owner's sign-off cannot satisfy criteria that require screenshots and a simultaneous `/api/ps` capture), the owner chose, verbatim: "Change the rule, then close" — "I write down your sign-off word for word and stop. In a fresh session you change the plan so your OK counts instead of screenshots, then it closes properly."

Requirement/milestone affected:
M33-AC2, M33-AC3, M33-AC4 (AC43). M33-AC1 readiness is done (M33-T1, f66b881); its consent is recorded below.

Attempts made:
1. M33-T1: server restarted with consent onto ea69a6d+, readiness check passed.
2. Part A phone steps handed to the owner; the owner instead sent an informal Ken-GPT web-search chat screenshot showing the logo, teal colours, "↓ 1925 tokens · 83s" and "12,130 / 262,144". It was not taken under the M33-T2 procedure, has no `/api/ps` capture at that time, and showed searches about a private individual, so it is not kept as evidence.

Remaining issue:
AC2-AC4 cannot pass as written without the screenshots and `/api/ps` capture.

Recommended decision:
Owner's choice: amend AC43 / M33-AC2..AC4 via roast-requirements in a fresh session so the owner's recorded sign-off is the acceptance evidence, then re-run implement to review and close M33.

### Outcome

After M29-M32 are DONE, and after the owner is asked and agrees to com.harness.server being restarted onto that code (asked first: no standing permission; earlier agreements do not carry over), the owner on their iPhone in Expo Go against the Mac shows: both modes' models, conversations and chat screens with the FR57 names, FR58 logos and FR59 colours; in one Ken-GPT chat and one Ken Code chat, a reply with the counter rising mid-reply and, after it finishes, the exact count and the "used / size" figure, whose size matches `GET /api/ps` `context_length` at that time; and, after force-quitting and reopening Expo Go, both still shown. Screenshots and the `/api/ps` output are kept as evidence. A step that fails is recorded and brought to the owner, not repeated until it passes. Fifth part of the FR57-FR61 split (see M29). Operational-complexity signal: IMPLEMENTATION_PLUS_LIVE_PROOF (one signal; proof only, no production change expected) - not split.

Owns: none owned. Traces to: AC43.

### Architecture

C1, C2, C3, C4, C6, C7, C8, C10, C11

### As-Built

Not recorded: proof-only milestone, no code change, closed on owner sign-off.

### Acceptance Criteria

- [x] **M33-AC1** (owner sign-off): Before any restart, the owner is asked and agrees to com.harness.server being restarted onto the code at or after M32's last commit (their answer recorded verbatim in Evidence; earlier agreements do not carry over); a read-only readiness check then shows the server running committed code at or after M32's last commit and the bundle host serving that same checkout to Expo Go.
- [x] **M33-AC2** (owner sign-off): Screenshots from the owner's iPhone in Expo Go of the models, conversations and chat screens in both modes show the switch reading "Ken-GPT | Ken Code", each mode's FR58 logo, the "KEN CODE · <model>" banner in coding mode, and the FR59 colours of each look.
- [x] **M33-AC3** (owner sign-off): In one Ken-GPT chat and one Ken Code chat: a screenshot mid-reply shows the counter rising, and one after the reply shows the exact count and the "used / size" figure; `GET /api/ps` output taken at that time shows the loaded model's `context_length` equal to the size shown.
- [x] **M33-AC4** (owner sign-off): After force-quitting and reopening Expo Go, screenshots of both chats still show the reply's count and the "used / size" figure. All screenshots and the `/api/ps` output are saved under `.harness/evidence/`.

### Baseline

e15b9ffae913dd15cb9233f8b7487f2c98f87567 on m33-live-iphone-proof (M32's last commit ea69a6d plus the M31-archive commit; tree clean apart from the owner's untracked reports/ and research_notes/, not committed)

### Evidence

- Pickup check 2026-10-07: 4 criteria (run it); shape OK (real entry point: the app in Expo Go on the owner's iPhone against the live Mac, and `GET /api/ps`); one signal IMPLEMENTATION_PLUS_LIVE_PROOF, proof only (no production change) - seam check: the proof is one outcome on one live setup, not split. M31 detail archived to `.harness/archive/M31.md` (844 -> 795 lines; the only settled milestone not yet archived apart from M32, the most recently settled).
- State at planning (read-only, 2026-10-07): com.harness.server pid 44589, started Tue 6 Oct 09:07:50 2026 BST (before M29-M32); com.harness.bundle-host pid 64430; `/api/ps` resident qwen3-coder:30b, context_length 262144; installed qwen3.5:35b-a3b, nemotron3:33b, qwen3.8:27b, devstral:24b, qwen3-coder:30b, qwen3.6:27b.
- M33-AC1 owner consent 2026-10-07, obtained by the implement session before any restart (HEAD ea69a6d at the time of asking). Question asked, verbatim: "The last step is checking on your iPhone that the new names, logos, colours and word counts really show up. To do that, the program on your Mac that the phone talks to needs a restart so it runs the newest code. A restart takes it offline for about a minute, and anything you're using it for right then would be cut off. You haven't given permission for this before, and old permissions don't count. OK to restart it now?" Owner's answer (selected option), verbatim: "Yes, restart it". Scope: one restart of com.harness.server onto code at or after M32's last commit (ea69a6d); no other restart or production change.
- Plan: M33-T1 (Cheap, haiku, BOUNDED_LOW_RISK) the one restart + read-only readiness, bundle check and starting `/api/ps` -> M33-AC1, packet `.harness/tasks/M33-T1.md`; M33-T2 (owner, on the iPhone; packet `.harness/tasks/M33-T2.md`) phone steps with agent-side `/api/ps` captures after each finished reply -> M33-AC2..AC4; M33-T3 (Cheap) save the owner's screenshots under `.harness/evidence/`.
- M33-T1 (Cheap, haiku, BOUNDED_LOW_RISK) attempt 1 PASS; verifier PASS, no discrepancies - .harness/evidence/M33-T1-readiness.log, .harness/evidence/M33-T1-worker.log, verifier re-run .harness/evidence/M33-T1-verifier.log. The one authorised `launchctl kickstart -k gui/501/com.harness.server`: pid 44589 -> 3177, new start Wed 7 Oct 10:56:57 2026 BST, after M32's last commit (ea69a6d, 09:46:38+01:00) and the last non-scripts server/ commit (104378d, 08:41:43+01:00); HEAD e15b9ff (ea69a6d an ancestor); `git status --porcelain -- server mobile shared` empty; 8081 listener pid 64430 cwd /Users/ryankenny/Projects/CodingHarnessv2/mobile; manifest-pointed iOS bundle 200 (3946174 bytes), 'KEN CODE' x4, '#5EEAD4' x9, 'Ken-GPT' x7; `/api/ps` resident qwen3-coder:30b context_length 262144 - .harness/evidence/M33-apips-0-start.json; `/v1/state` 200 (qwen3-coder:30b coding, suggested); `bash ops/scripts/boot-readiness-check.sh` exit 0. -> M33-AC1 evidence (the reviewer confirms).
- M33-T2 (owner phone steps, packet `.harness/tasks/M33-T2.md`): handed to the implement session 2026-10-07 ONE PART AT A TIME. Part A (Ken-GPT) handed over; awaiting the owner's four screenshots and "Part A done", then an immediate read-only `/api/ps` capture before Part B is handed over.

### Validation

### Review

No review ran. Owner sign-off 2026-10-07: "Just accept this as sign off this is my project please".

### Review Cycles

0

### Follow-ups

- Appended after M5a (2026-10-07, extension for FR57-FR61): all 56 earlier milestones are DONE and current_milestone was null, so the new milestones run in order M29, M30, M31, M32, M33. Ordered by integration risk: the token counts (M29, M30) cross the server/phone boundary and depend on Ollama's own figures, so they go first; the branding (M31, M32) is phone-only; the live iPhone proof (M33) is last because it needs all four.
- Planning note: Shape/size check 2026-10-07 (generation): 4 criteria; real entry point the app in Expo Go on the owner's iPhone against the live Mac (as M28). Proof only. The owner must be asked before any com.harness.server restart (no standing permission), as M28. Size check needs a coding model and a chat model both installed; the Ken Code chat needs a coding-list model resident.
- Out of scope, owner-reported 2026-10-07 13:29 during M33 (not an M33 step; not fixed here): in Ken-GPT, a deep research run completed 14 web steps, reached "Writing report", then showed "No such generation" with no report. Pressing Retry then appeared as a user bubble "Retry" and produced a deep-research answer about retry mechanisms in shell scripts (↓ 2067 tokens · 474s), i.e. Retry seems to send the literal text "Retry" rather than re-running the original request. Screenshot not kept: it showed a search about a private individual. Needs its own requirements (see the owner's untracked reports/Fast local deep research redesign.md).

## M34 — A timing-study command measures one candidate model on the Mac and writes its raw figures

Status: DONE

### Outcome

A Mac-only command (`server/scripts/`, as the M21 `ac29-live-run.ts` precedent) takes a model tag and an evidence folder and measures, on Ollama's default (non-MLX) engine with `think: false` unless stated, the five FR62 measurements: (1) prefill and decode speed at roughly 4K, 16K and 32K-token prompts, cold and warm, from `prompt_eval_duration` and `eval_duration`; (2) prompt-cache reuse, the same long prefix sent twice with a new suffix, comparing `prompt_eval_count` and time; (3) `load_duration` after an unload and resident memory from `/api/ps`; (4) JSON decision validity over 100 worker-style decisions with a `format` schema, counting invalid, empty and thinking-leaked replies; (5) edit apply rate over the same 20 small edits as search/replace (through a forgiving, whitespace- and near-match-tolerant applier that FR68 reuses) and as whole-file rewrites. Raw Ollama responses are written under the evidence folder. It is proven by tests against a scripted fake Ollama and by one live smoke run on one installed candidate. First part of the FR62 split; the full study, report and owner decision are M35. Split signal: IMPLEMENTATION_PLUS_LIVE_PROOF (building the tool vs running a multi-hour study on six candidates and getting the owner's decision); the seam is the tool proven on one model vs the study.

Owns: none owned. Traces to: FR62 (measurements (1)-(5) and the forgiving applier), FR68 (forgiving search/replace applier), AC44 (tool part).

### Architecture

C7, C9, C11

### As-Built

.harness/as-built/M34.md — RECORDED - 63 of 63 files attributed; components C9, NEW-ForgivingApplier, C11; 2 edges; 1 claim mismatch (C7 claimed but unchanged per D-M34-1)

### Acceptance Criteria

- [x] **M34-AC1**: Tests against a scripted fake Ollama run the study command for one model and show it records measurements (1)-(3): prompts of roughly 4K, 16K and 32K tokens, each cold (after an unload) and warm, with prefill and decode speed computed from `prompt_eval_count`/`prompt_eval_duration` and `eval_count`/`eval_duration`; the same long prefix sent twice with a new suffix, recording both calls' `prompt_eval_count` and time; `load_duration` after an unload and the model's resident size from `/api/ps`. Every call uses the default (non-MLX) model tag, `think: false`, and its raw response is written under the given evidence folder.
- [x] **M34-AC2**: Tests against the fake Ollama show measurement (4): 100 worker-style decisions are requested with a `format` JSON schema and each reply is classified valid, invalid (does not parse or fails the schema), empty, or thinking-leaked (thinking text in the content or a non-empty `thinking` field with `think: false`); fake replies of each kind are counted in the right bucket and the totals add to 100.
- [x] **M34-AC3**: Unit tests of the forgiving search/replace applier (a module FR68's worker reuses): an exact match applies; a match differing only in whitespace or indentation applies; a near match above a stated similarity threshold applies; no match, or more than one equally good match, is rejected with a reason and leaves the file unchanged. Tests against the fake Ollama show measurement (5): the same 20 fixed small edits (stored with the tool, each with its before file and expected after file) are asked for as search/replace and as whole-file rewrites, and each result is scored applied-and-correct, applied-but-wrong or failed-to-apply.
- [x] **M34-AC4**: Live smoke on the Mac: the command runs all five measurements end to end against one installed candidate (e.g. `qwen3-coder:30b`) on the real Ollama 0.32.14, with raw outputs under `.harness/evidence/M34-smoke/` and a summary of the figures recorded in Evidence; it runs only when no reply is in progress and leaves the previously resident model resident again afterwards (or records that it could not).
- [x] **M34-AC5**: All existing tests pass: `cd server && bun test && bun run typecheck` and `cd mobile && bun test && bun run typecheck` exit 0.

### Baseline

3e92285b081baee79c33f86ebc1a3f1562a8f7ec on m34-timing-study-command

### Evidence

- Pickup check 2026-10-07: 5 criteria; real entry point the study command (CLI); one complexity signal IMPLEMENTATION_PLUS_LIVE_PROOF, seam already taken at generation (the full study is M35), so no further split.
- Plan: M34-T1 (Mid, sonnet, ORDINARY_IMPLEMENTATION) forgiving applier `server/src/edits/forgivingApplier.ts` -> AC3 first half; M34-T2 (Mid, sonnet, ORDINARY_IMPLEMENTATION) `server/scripts/timing-study.ts` + `fake-ollama.ts`, measurements (1)-(3), raw files, restore of the previously resident model -> AC1; M34-T3 measurement (4) -> AC2; M34-T4 20 stored edits + measurement (5) -> AC3 second half; M34-T5 live smoke -> AC4 (only when Ollama and the app are idle); AC5 by the verifiers and the reviewer.
- M34-T1 (Mid, sonnet, ORDINARY_IMPLEMENTATION) attempt 3 PASS; verifier PASS, no discrepancies - `server/src/edits/forgivingApplier.ts` + `.test.ts` (12 tests: exact, duplicate ambiguous, indentation and internal-whitespace tolerant with re-indent, near above the stated 0.9 threshold, raised threshold no_match, tied near ambiguous, no_match, empty_search, CRLF, trailing newline; every rejection leaves content unchanged); verifier re-ran `cd server && bun test src/edits && bun run typecheck` exit 0 (12 pass) - .harness/evidence/M34-T1-verifier.log, .harness/evidence/M34-T1-worker.log. -> M34-AC3 first sentence (the reviewer confirms).
- M34-T2 (Mid, sonnet, ORDINARY_IMPLEMENTATION) attempt 3 PASS; verifier PASS, no discrepancies - `server/scripts/timing-study.ts` (CLI `bun run scripts/timing-study.ts --model <tag> --out-dir <folder> [--ollama URL] [--measure 1,2,3]`, exported runStudy, MEASUREMENTS map so (4)/(5) add one entry each, STUDY_NUM_CTX 40960, every chat `think: false`, `stream: false`, `keep_alive: -1`, raw `<out>/raw/<NNN>-<label>.json` per Ollama call, `summary.json`, MLX/nvfp4 tag refused with exit 2, restore of the previously resident model with its previous context_length in a finally), `server/scripts/fake-ollama.ts`, `timing-study.test.ts` (13 tests); verifier re-ran focused 13 pass + typecheck exit 0, full `cd server && bun test && bun run typecheck` 534 pass exit 0, `cd mobile && bun test && bun run typecheck` 850 pass exit 0 - .harness/evidence/M34-T2-verifier.log, .harness/evidence/M34-T2-worker.log. Stated deviations: restore also when context_length differs; CLI exit 1 when a whole measurement throws. Not explicitly confirmed by the verifier: the warm call uses a different prompt of the same size. -> M34-AC1 (the reviewer confirms).
- HANDOFF 2026-10-07 (orchestrator turn budget reached): accepted M34-T1, M34-T2. Remaining: M34-T3 measurement (4) as a MEASUREMENTS entry using the fake's chatReply hook -> AC2; M34-T4 20 stored edits (before/after files under server/scripts/, e.g. timing-study-edits/) + measurement (5) using applySearchReplace from server/src/edits/forgivingApplier.ts -> AC3 second sentence; M34-T5 live smoke against qwen3-coder:30b only after a read-only idle check (`/api/ps` and the server's state show no reply in progress) -> AC4; then set REVIEW. Architecture: the applier sits in server/src/edits/ as a standalone pure module; record a non-material Deviation (or confirm it fits) before REVIEW, noting the job-component placement is still the material M36 question.
- M34-T3 (Mid, sonnet, ORDINARY_IMPLEMENTATION) attempt 3 PASS; verifier PASS, no discrepancies - measurement (4) in `server/scripts/timing-study.ts`: 100 deterministic worker-style prompts with `format: DECISION_SCHEMA` (action enum read_file/search/edit/run_check/finish, hand-rolled validator), `think: false`; exported `classifyDecision` (thinking_leaked, empty, invalid, valid); failed HTTP counted invalid; 6 new tests incl. a scripted 50/20/10/20 mix summing to 100 with 100 raw files; verifier re-ran `bun test scripts/timing-study.test.ts && bun run typecheck` exit 0 (19 pass) - .harness/evidence/M34-T3-verifier.log; commit aee08f3. -> M34-AC2 (the reviewer confirms).
- M34-T4 (Mid, sonnet, ORDINARY_IMPLEMENTATION) attempt 3 PASS; verifier PASS, no discrepancies - 20 stored edits `server/scripts/timing-study-edits/<NN>-<slug>/{before.ts,after.ts,instruction.txt}` (outside typecheck include) and measurement (5): search/replace blocks applied with `applySearchReplace`, whole-file with one fence stripped, scored applied_and_correct / applied_but_wrong / failed_to_apply (CRLF and trailing end-of-file whitespace normalised only); 6 new tests (20 loaded, none a no-op; 40 chats; every bucket per mode; sums 20); verifier re-ran focused 25 pass + typecheck exit 0 and spot-checked 5 of 20 edits correct - .harness/evidence/M34-T4-verifier.log; commit 2f7364f. -> M34-AC3 second sentence (the reviewer confirms).
- Architecture: D-M34-1 recorded in .harness/architecture.md (Material: no) - the study script calls Ollama directly in the C9 role; the applier at server/src/edits/ is provisional, its owning component being the M36 placement question.
- M34-T5 live smoke run 1 (Mid, sonnet) 2026-10-07T20:49Z on qwen3-coder:30b, Ollama 0.32.14: idle preflight (operation idle, generation null; qwen3.5:35b-a3b resident, context 262144); exit 0, all five measurements, no errors, 165 raw files; restore true, qwen3.5:35b-a3b resident again at 262144, postflight idle - .harness/evidence/M34-smoke-run1/. Figures: gguf Q4_K_M; prefill/decode tok/s cold-warm 416/28 at 7938 tokens, 146/11.9 at 32928, 217/16.5 at 20482; cold load 15.8 s first, ~2.0 s later; cache prefix 27022 -> 27021 tokens but prompt_eval_duration 157.3 s -> 0.77 s (ratio 0.005); resident 21.0 GB all in VRAM at context 40960; decisions 20 valid / 80 invalid / 0 empty / 0 leaked; edits search/replace 11 correct / 9 wrong / 0 failed, whole-file 13 / 7 / 0. The orchestrator read summary.json and judged it to falsify two parts of the accepted work: (1) prompts were not roughly 4K/16K/32K (7938/32928/20482, the 32K smaller than the 16K; the 16384 cache prefix ~27K) because `filler` density depends on the seed and the fake counts chars/4; (2) `DECISION_SCHEMA` requires only `action` while `classifyDecision` enforces per-action fields, so 'invalid' measured a schema never sent. Not accepted as M34-AC4 evidence.
- HANDOFF 2026-10-07 (continuation 1, turn budget reached): accepted M34-T1..T4 (commits fbdc38a, cb62f8a, aee08f3, 2f7364f); D-M34-1 recorded. Remaining: M34-T6 (packet .harness/tasks/M34-T6.md written, not yet dispatched; Mid) fix sizing by calibration and make DECISION_SCHEMA the single schema sent and checked -> AC1, AC2; then M34-T7 live re-run per .harness/tasks/M34-T5.md with out-dir .harness/evidence/M34-smoke/ (repeat the read-only idle check first; run 1 took ~19 min) -> AC4; record the figures; set REVIEW.

- M34-T6 (Mid, sonnet, ORDINARY_IMPLEMENTATION) attempt 3 PASS; verifier PASS, no discrepancies - seed-independent `filler`, two-point calibration per run (100/300 lines, `num_predict` 1, `think: false`, raw-logged) giving `summary.calibration` {tokens_per_line, wrapper_tokens}; `target_tokens` and `size_ratio` per sized call and a "size warning" in `errors` outside +-15%; `DECISION_SCHEMA` now `anyOf` of five per-action objects (`additionalProperties: false`) and `classifyDecision` validates with `schemaErrors(DECISION_SCHEMA, ...)` - the object sent in `format` (REQUIRED_FIELDS deleted); fake Ollama `countTokens` content-sensitive, test shows chars/4 would miss every target by >15% while calibrated sizes land within 15% of 4096/16384/32768 and the cache prefix; verifier re-ran focused 29 pass + typecheck exit 0, full `cd server && bun test && bun run typecheck` 550 pass exit 0 - .harness/evidence/M34-T6-verifier.log, .harness/evidence/M34-T6-worker.log. Note: the CLI exits 1 whenever `errors` is non-empty, so a size warning alone gives exit 1. -> M34-AC1, M34-AC2 (the reviewer confirms).
- M34-T7 (Mid, sonnet, ORDINARY_IMPLEMENTATION) attempt 3 PASS - live smoke re-run per .harness/tasks/M34-T7.md on the corrected command (17d3e31), 2026-10-07T21:17Z, qwen3-coder:30b on Ollama 0.32.14: read-only preflight idle (operation idle, generation null; qwen3.5:35b-a3b resident at 262144); run exit 0, `errors` [], all five measurements in summary.json, 167 raw files; restore true ("unloaded qwen3-coder:30b; reloaded qwen3.5:35b-a3b at 262144"), postflight idle with qwen3.5:35b-a3b at 262144 - .harness/evidence/M34-smoke/ (preflight.txt, run.log, summary.json, raw/, postflight.txt). The orchestrator read run.log, summary.json (errors, restore, decisions, size_ratio), the raw count and pre/postflight state directly. Figures: gguf Q4_K_M; calibration 30 tokens/line (2713 / 8713 tokens at 100 / 300 lines); prompt_eval_count / prefill tok/s / decode tok/s, cold and warm identical size: 4K 3713 / 602 / 40.2, 16K 14757 / 277 / 20.4, 32K 29499 / 160 / 11.8-13.0 (size_ratio 0.900-0.906 at every size, within +-15%); load_duration cold ~1.99 s, warm 0.11-0.15 s; cache prefix 14763 -> 14762 tokens, prompt_eval_duration 53.5 s -> 0.48 s (ratio 0.009), wall 60.1 s -> 6.9 s; resident 21.0 GB all in VRAM at context 40960; decisions 100 valid / 0 invalid / 0 empty / 0 leaked; edits search/replace 11 correct / 9 wrong / 0 failed, whole-file 13 / 7 / 0. -> M34-AC4 (the reviewer confirms).
- Phase complete 2026-10-07 (continuation 2): M34-T1..T4, T6 accepted and committed (fbdc38a, cb62f8a, aee08f3, 2f7364f, 17d3e31), M34-T7 live smoke recorded; AC5 is the reviewer's run of the Validation command (the T6 verifier ran the full server suite 550 pass; mobile last run by the T2 verifier). Status set to REVIEW.
### Validation

- `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test && bun run typecheck && cd ../mobile && bun test && bun run typecheck` (runner: reviewer; diff `git diff 3e92285b081baee79c33f86ebc1a3f1562a8f7ec HEAD`)

### Review

- Cycle 1: PASS — tier Mid, reviewer sonnet (MID_ROUTED_TASK_IN_DIFF), diff 3e92285..05c4fea, full milestone; M34-AC1..AC5 all PASS; findings 0 BLOCKER / 0 IMPORTANT / 0 OPTIONAL; no report written. Reviewer log: .harness/evidence/M34-review.log

### Review Cycles

0

### Follow-ups

- Calibration under-shoots by a steady ~10% on the real tokenizer (size_ratio 0.900-0.906 at every size); within the +-15% band, M35 may want a closer fit.
- The CLI exits 1 whenever `summary.errors` is non-empty, so a size warning alone gives exit 1 although every measurement ran; consider separating warnings from errors in M35.
- The header doc comment of `server/scripts/timing-study.ts` still says ~4K/16K/32K and does not mention calibration.
- State file size: .harness/milestones.md is ~1550 lines, past the ~400 archive mark, but every settled milestone except M33 (the most recently settled, which must stay) is already a stub with a Detail pointer; the bulk is the 19 not-yet-started milestones M34-M52, which cannot be archived. Nothing further to archive.
- Appended after M33 (2026-10-07, extension for FR62-FR77, Ken Code jobs stage two): all earlier milestones are DONE and current_milestone was null, so the new milestones run in order M34 ... M52. FR62 says the timing study comes first and nothing else in FR63-FR77 is built until the owner's (a)-(c) choices are recorded, so M34-M35 are the study and every later milestone is gated on M35. After the gate, ordered by integration risk: projects and both starter kits first (M36-M37; the Python toolchain is not installed and cucumber-js under Bun is unchecked), then the server job pipeline as a walking skeleton through the API with a scripted fake Ollama (questions/scenarios M38, red gate M39, tasks to ready for sign-off M40, sign-off and record M41), then deepening it (queue and restarts M42, worker guards M43, allow-list and packages M44, failing tasks M45, chat waits M46, pinned model M47), then the phone screens (M48-M50), then the live Mac run (M51) and the live iPhone proof (M52), which need everything before them.
- Planning note: Shape/size check 2026-10-07 (generation): 5 criteria; real entry point the study command itself, run against a scripted fake Ollama in tests and against the live Ollama in AC4. One signal IMPLEMENTATION_PLUS_LIVE_PROOF: the long live study is split off to M35, leaving a short smoke here. Reconnaissance: `ollama --version` 0.32.14; installed candidates qwen3.8:27b, qwen3.6:27b, qwen3-coder:30b, qwen3.5:35b-a3b (M33 evidence); `server/scripts/ac29-live-run.ts` + `.test.ts` is the precedent for a live Mac script with tests; `server/scripts/probe-format-think.ts` already probes `format` + `think`. Ollama ignores `format` on MLX (Constraints), so the default-engine tag is required. Where the applier module lives is part of the job-component placement (see M36 Follow-ups); keep it importable by the server.
- Planning note: The study loads and unloads models directly on the live Ollama, outside the server's one-model-resident bookkeeping: run the smoke only when no reply is in progress and the owner is not using the app, and restore the previously resident model afterwards.

## M35 — The timing study is run on every candidate, written up for the owner, and the owner chooses how jobs run

Status: TODO

### Outcome

Using M34's command, the full FR62 study runs on the Mac against every candidate: the installed `qwen3.8:27b`, `qwen3.6:27b`, `qwen3-coder:30b` and `qwen3.5:35b-a3b`, plus Qwen3.6-35B-A3B and Qwen3-Coder-Next pulled from the Ollama library (downloads owner-approved 2026-10-07; exact tags confirmed at pull time). `devstral:24b` and `nemotron3:33b` are excluded. A candidate that fails to load is listed with the failure. From the figures the study projects the wall time of a typical job of FR68's shape. `reports/Ken Code timing study.md` gives a plain-language summary first, then the figures, with raw outputs under `.harness/evidence/`. The study ends with the owner, asked in plain words, choosing (a) the queue mode (start at once, or run on my word), (b) the job model and its fixed `num_ctx` (32 768 unless the study argues otherwise), and (c) the per-task turn and wall-clock caps, the task attempt cap (default 5) and the per-job time budget; Decisions in .harness/requirements.md records those choices with the owner's words. This milestone is the FR62 gate: M36-M52 do not start until it is DONE. Second part of the FR62 split (see M34). Proof and writing only; no production change expected.

Owns: FR62. Traces to: AC44.

### Architecture

C9, C11

### As-Built

### Acceptance Criteria

- [ ] **M35-AC1**: The two new models are pulled once on the Mac with their exact Ollama library tags recorded in Evidence (the owner's 2026-10-07 approval quoted); the Ollama version used for the study (`ollama --version`) is recorded in the report and Evidence, for FR77's pin.
- [ ] **M35-AC2**: M34's command has run measurements (1)-(5) for every candidate that loads on this Mac, on the default engine with `think: false` unless stated, with raw outputs under `.harness/evidence/M35-timing-study/`; any candidate that fails to load is listed in the report with the failure message.
- [ ] **M35-AC3**: `reports/Ken Code timing study.md` exists, opens with a plain-language summary (what was measured, what it means for how long a job takes, and a recommendation for (a)-(c)), then gives the figures for every candidate and a projected wall time of a typical job of FR68's shape with the assumptions it uses (planning call, tasks, turns per task, checks).
- [ ] **M35-AC4**: The owner is asked, in plain words with the options' consequences in time, to choose (a) the queue mode, (b) the job model and its `num_ctx`, and (c) the per-task turn and wall-clock caps, the task attempt cap and the per-job time budget; the question and answer are recorded verbatim in Evidence, and Decisions in `.harness/requirements.md` records the choices as a dated human decision.

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Appended after M33 (2026-10-07, extension for FR62-FR77, Ken Code jobs stage two): all earlier milestones are DONE and current_milestone was null, so the new milestones run in order M34 ... M52. FR62 says the timing study comes first and nothing else in FR63-FR77 is built until the owner's (a)-(c) choices are recorded, so M34-M35 are the study and every later milestone is gated on M35. After the gate, ordered by integration risk: projects and both starter kits first (M36-M37; the Python toolchain is not installed and cucumber-js under Bun is unchecked), then the server job pipeline as a walking skeleton through the API with a scripted fake Ollama (questions/scenarios M38, red gate M39, tasks to ready for sign-off M40, sign-off and record M41), then deepening it (queue and restarts M42, worker guards M43, allow-list and packages M44, failing tasks M45, chat waits M46, pinned model M47), then the phone screens (M48-M50), then the live Mac run (M51) and the live iPhone proof (M52), which need everything before them.
- Planning note: Shape/size check 2026-10-07 (generation): 4 criteria; real entry point M34's study command run against the live Ollama on the Mac. Proof and decision only, no production change. The full study is long (six candidates, 100 JSON decisions and 40 edit attempts each, cold loads of 27-35B models): run it in the background with a bounded per-candidate time limit and record if a candidate is cut short. The model pulls are owner-approved for the study only (Non-Goals: downloading models is not an app feature).
- Planning note: When asking the owner for (a)-(c), also put the job-component architecture question (see M36 Follow-ups) to them, in plain words, so M36 is not blocked on it later.

## M36 — Listed projects are checked and shown through the server API, and a TypeScript project is created from its starter kit

Status: TODO

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. A Mac-side config file lists the projects jobs may work on (name, absolute folder, language `typescript` or `python`, commands for unit tests, typecheck, lint and scenarios, optional formatter); the server checks each entry at startup and refuses, with the reason, a project whose folder is missing, is not a git repository or names another language; a bearer-protected route lists every project with `ready` or its refusal reason. A second route creates a project from a name (letters, digits and dashes) and a language: for `typescript` it creates `<projects root>/<name>` (projects root a Mac config setting, default `~/Projects/ken-code`), copies the fixed TypeScript kit (Bun, strict TypeScript, `bun test`, a linter, cucumber-js; one passing unit test and one passing scenario, wired to FR63's commands), runs `git init`, makes a first commit and adds it to the list. A taken name or existing folder is refused, and no model takes part. The Python kit is M37; the phone screens are M48. One signal, PRODUCTION_FILES_GT_8 (registry, config reader, routes, shared API types, and the kit's template files); seam check: the kit is a fixed template copied verbatim and proven by running its own commands, so it is one outcome with the registry; the Python kit, with its uninstalled toolchain, is the separate outcome M37.

Owns: FR63. Traces to: AC45 (project refusals; TypeScript kit; taken name), FR64 (TypeScript kit and the create route).

### Architecture

C4, C9; new job/project component pending owner agreement (see Follow-ups)

### As-Built

### Acceptance Criteria

- [ ] **M36-AC1**: API tests against the server's HTTP routes (bearer auth as every route): a projects config file with valid and invalid entries yields a list where each valid entry is `ready` and each entry whose folder is missing, is not a git repository, or names a language other than `typescript`/`python` is refused with that reason; the config path follows the D-M25-1 pattern (a Mac file with an environment override) and an unreadable or malformed file gives a clear error.
- [ ] **M36-AC2**: API test: creating project `<name>` with language `typescript` under a temporary projects root produces a git repository with exactly one commit whose files are the TypeScript kit, adds it to the list as `ready`, and running its FR63 commands for unit tests, typecheck, lint and scenarios with the real tools each exits 0, with exactly one unit test and one scenario passing (how cucumber-js runs - under Bun, or under Node against the Bun-built code - is recorded in Evidence).
- [ ] **M36-AC3**: API tests: a name with characters other than letters, digits and dashes, a name already in the list, and a name whose folder already exists are each refused with a plain reason and leave the projects root and the list unchanged; the fake Ollama receives no request during any create.
- [ ] **M36-AC4**: All existing tests pass: `cd server && bun test && bun run typecheck` and `cd mobile && bun test && bun run typecheck` exit 0; the default projects root is `~/Projects/ken-code` and tests never write there.

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Appended after M33 (2026-10-07, extension for FR62-FR77, Ken Code jobs stage two): all earlier milestones are DONE and current_milestone was null, so the new milestones run in order M34 ... M52. FR62 says the timing study comes first and nothing else in FR63-FR77 is built until the owner's (a)-(c) choices are recorded, so M34-M35 are the study and every later milestone is gated on M35. After the gate, ordered by integration risk: projects and both starter kits first (M36-M37; the Python toolchain is not installed and cucumber-js under Bun is unchecked), then the server job pipeline as a walking skeleton through the API with a scripted fake Ollama (questions/scenarios M38, red gate M39, tasks to ready for sign-off M40, sign-off and record M41), then deepening it (queue and restarts M42, worker guards M43, allow-list and packages M44, failing tasks M45, chat waits M46, pinned model M47), then the phone screens (M48-M50), then the live Mac run (M51) and the live iPhone proof (M52), which need everything before them.
- Planning note: Shape/size check 2026-10-07 (generation): 4 criteria; real entry point the server's HTTP routes. One signal PRODUCTION_FILES_GT_8, seam check in the outcome. Reconnaissance: `server/src/codingModels.ts` (D-M25-1) is the precedent for a Mac-side JSON config with an env override read at startup; Bun 1.4.0 and Node 26.8.2 are installed; cucumber-js under Bun is unchecked (Constraints), so check it first and fall back to Node.
- Planning note: Architecture gap (planning 2026-10-07): .harness/architecture.md is AGREED but predates FR62-FR77; no component owns listed projects, starter kits, job worktrees, running allow-listed commands or the job lifecycle. Unlike D-M15-1 (deep research fitted inside C6 because a run is a reply), a job is not a reply, so placing this work is a component-boundary / responsibility decision: Material: yes under the orchestrator's deviation rule. Before M36 completes (and before any later job milestone completes), the placement must be recorded under Deviations and agreed by the owner - ideally asked alongside M35's FR62 decision, or by running the architect skill to amend the architecture.

## M37 — A Python project is created from its starter kit, with its tools installed on the Mac once

Status: TODO

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. The Mac's Python test tools (uv, pytest, pyright, ruff and one Gherkin runner, behave or pytest-bdd) are installed once by a re-runnable setup script under `ops/`, and the project-create route of M36 accepts `python`: it creates `<projects root>/<name>` from the fixed Python kit (a uv-managed virtual environment, pytest, strict pyright, ruff and the Gherkin runner, wired to FR63's commands, with one passing unit test and one passing scenario), runs `git init`, makes a first commit and lists it as `ready`. Completes FR64's two kits. One signal, IMPLEMENTATION_PLUS_LIVE_PROOF (a live toolchain install on the Mac); proof is a single setup run, not split.

Owns: FR64. Traces to: AC45 (Python kit), FR63 (Python commands in the list).

### Architecture

C4, C9; new job/project component pending owner agreement (see Follow-ups)

### As-Built

### Acceptance Criteria

- [ ] **M37-AC1**: A setup script under `ops/scripts/` installs uv, pytest, pyright, ruff and the chosen Gherkin runner for the Python kit on the Mac; running it a second time changes nothing and exits 0; the installed versions are recorded in Evidence; the choice of behave or pytest-bdd is recorded with its reason (how its dry run reports undefined and pending steps, which FR67 needs).
- [ ] **M37-AC2**: API test: creating project `<name>` with language `python` under a temporary projects root produces a git repository with one commit whose files are the Python kit, listed as `ready`, and its FR63 commands for unit tests (pytest), typecheck (pyright in strict mode), lint (ruff) and scenarios each exit 0 with the real tools, with exactly one unit test and one scenario passing.
- [ ] **M37-AC3**: The refusals of M36 (bad name, taken name, existing folder, no model call) hold for `python` as well, proven by API tests.
- [ ] **M37-AC4**: All existing tests pass: `cd server && bun test && bun run typecheck` and `cd mobile && bun test && bun run typecheck` exit 0.

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Appended after M33 (2026-10-07, extension for FR62-FR77, Ken Code jobs stage two): all earlier milestones are DONE and current_milestone was null, so the new milestones run in order M34 ... M52. FR62 says the timing study comes first and nothing else in FR63-FR77 is built until the owner's (a)-(c) choices are recorded, so M34-M35 are the study and every later milestone is gated on M35. After the gate, ordered by integration risk: projects and both starter kits first (M36-M37; the Python toolchain is not installed and cucumber-js under Bun is unchecked), then the server job pipeline as a walking skeleton through the API with a scripted fake Ollama (questions/scenarios M38, red gate M39, tasks to ready for sign-off M40, sign-off and record M41), then deepening it (queue and restarts M42, worker guards M43, allow-list and packages M44, failing tasks M45, chat waits M46, pinned model M47), then the phone screens (M48-M50), then the live Mac run (M51) and the live iPhone proof (M52), which need everything before them.
- Planning note: Shape/size check 2026-10-07 (generation): 4 criteria; real entry point the project-create HTTP route and the setup script. Reconnaissance: Python 3.14.7 is installed; uv, pytest, pyright and ruff are not (Constraints, checked 2026-10-07). FR64 says the kit's tools are installed once as setup - that is authorised by the requirement; nothing else on the Mac changes.

## M38 — A new job is asked for, clarified with up to three questions, and its checks approved through the server API

Status: TODO

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. Through bearer-protected routes the owner asks for a job on a `ready` listed project in their own words; the job is kept on the Mac. The job model may first ask up to 3 multiple-choice questions (2-4 options, one marked suggested) as schema-checked JSON, answered by tapping an option or typing; then it proposes 1-3 Given/When/Then scenarios by filling a JSON schema (feature; scenarios with name, given, when, then, optional examples table); server code renders the `.feature` file and a plain-text view. Step phrases already in the project's step library are offered to the model as allowed values; any other phrase is allowed only as a new step and marked "new". The owner approves, or rejects with a note and the model proposes again; after 3 rejected proposals the job ends *not agreed*. Nothing in the project changes before approval. Proven through the API with a scripted fake Ollama against M36's TypeScript kit project. One signal, CONCURRENCY_LIFECYCLE (the job's state machine and its record on the Mac start here); seam check: queueing, starting and restart behaviour are M42, so this slice owns only clarifying -> waiting for you -> approved/not agreed.

Owns: FR66. Traces to: AC46 (questions, scenario rendering, library steps, third rejection), FR65 (asking for a job; jobs kept on the Mac), FR76 (request, questions and answers, scenarios in the record).

### Architecture

C4, C5, C7; new job/project component pending owner agreement (see Follow-ups)

### As-Built

### Acceptance Criteria

- [ ] **M38-AC1**: API tests with a scripted fake Ollama: asking for a job on a `ready` project creates it in state *clarifying*; questions are accepted only as schema-valid JSON with at most 3 questions, each with 2-4 options and exactly one marked suggested - a reply with more than 3 questions, or a malformed question, is rejected and not shown; while questions wait the job is *waiting for you*, and an answer by option or by typed text is recorded in the job's record. A job on a refused or unknown project is refused with the reason.
- [ ] **M38-AC2**: API tests: the scenario proposal is accepted only through the JSON schema (feature; 1-3 scenarios with name, given, when, then, optional examples table); the server renders a `.feature` file that the project's own Gherkin parser accepts and a plain-text view; step phrases from the project's step library are offered as allowed values in the schema sent to the model, and a phrase not in the library is returned marked "new".
- [ ] **M38-AC3**: API tests: rejecting a proposal with a note sends the note in the next proposal call; after the third rejected proposal the job is *not agreed*; approving moves the job past approval with the approved scenarios recorded.
- [ ] **M38-AC4**: API tests: from asking until approval the project's folder is unchanged (same `git rev-parse HEAD`, same `git status --porcelain`, no new branch or worktree).
- [ ] **M38-AC5**: All existing tests pass: `cd server && bun test && bun run typecheck` and `cd mobile && bun test && bun run typecheck` exit 0.

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Appended after M33 (2026-10-07, extension for FR62-FR77, Ken Code jobs stage two): all earlier milestones are DONE and current_milestone was null, so the new milestones run in order M34 ... M52. FR62 says the timing study comes first and nothing else in FR63-FR77 is built until the owner's (a)-(c) choices are recorded, so M34-M35 are the study and every later milestone is gated on M35. After the gate, ordered by integration risk: projects and both starter kits first (M36-M37; the Python toolchain is not installed and cucumber-js under Bun is unchecked), then the server job pipeline as a walking skeleton through the API with a scripted fake Ollama (questions/scenarios M38, red gate M39, tasks to ready for sign-off M40, sign-off and record M41), then deepening it (queue and restarts M42, worker guards M43, allow-list and packages M44, failing tasks M45, chat waits M46, pinned model M47), then the phone screens (M48-M50), then the live Mac run (M51) and the live iPhone proof (M52), which need everything before them.
- Planning note: Shape/size check 2026-10-07 (generation): 5 criteria; real entry point the job HTTP routes. One signal CONCURRENCY_LIFECYCLE, seam check in the outcome. Reconnaissance: deep research (`server/src/generations/research.ts`) is the precedent for code owning the sequence with schema-checked model decisions via `format`; the fake-Ollama test pattern lives in `server/src/http/*.test.ts`. The job model is the one recorded in M35's Decisions.

## M39 — After approval, a job's checks are proven to fail for the right reason and are then locked

Status: TODO

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. After approval the job gets its own git worktree on a new branch `ken-code/<job id>` made from the project's current commit (the owner's uncommitted changes are not included). The worker writes step definitions for the new steps only. The server then proves, for both kits: a strict dry run reports zero undefined or pending steps; every approved scenario fails, and fails on a `Then` step's assertion (undefined, pending, an error in a `Given`/`When` step, or a compile error does not count); and every `Then` step definition contains an assertion (a lint). Step definitions that fail this get up to 2 retries, then the job is *stuck*. Once proven, the server records hashes of the `.feature` and step-definition files. Proven through the API with a scripted fake Ollama on TypeScript and Python kit projects. No operational-complexity signal: one red-gate outcome in two languages, with a language adapter per kit as the expected seam inside it.

Owns: FR67. Traces to: AC46 (red gate; Then-assertion lint), FR68 (worktree and branch).

### Architecture

C4, C7; new job/project component pending owner agreement (see Follow-ups)

### As-Built

### Acceptance Criteria

- [ ] **M39-AC1**: API tests with a scripted fake Ollama: approving a job creates a worktree on branch `ken-code/<job id>` from the project's current commit; a file the owner changed but did not commit in the project folder is absent from the worktree and still changed in the owner's folder.
- [ ] **M39-AC2**: API tests on a TypeScript and a Python kit project: the red gate rejects step definitions that leave a scenario undefined, pending, erroring in a `Given` or `When` step, or failing to compile, and accepts only a scenario that fails on a `Then` assertion; a strict dry run with any undefined or pending step is rejected.
- [ ] **M39-AC3**: API tests: a `Then` step definition with no assertion is rejected by the lint; the worker may write only step-definition files for the new steps (a write to any other file is rejected); after 2 failed retries the job is *stuck*, with its worktree and branch kept.
- [ ] **M39-AC4**: API tests: once the gate passes, the job record holds hashes of every `.feature` file and step-definition file of the approved scenarios.
- [ ] **M39-AC5**: All existing tests pass: `cd server && bun test && bun run typecheck` and `cd mobile && bun test && bun run typecheck` exit 0.

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Appended after M33 (2026-10-07, extension for FR62-FR77, Ken Code jobs stage two): all earlier milestones are DONE and current_milestone was null, so the new milestones run in order M34 ... M52. FR62 says the timing study comes first and nothing else in FR63-FR77 is built until the owner's (a)-(c) choices are recorded, so M34-M35 are the study and every later milestone is gated on M35. After the gate, ordered by integration risk: projects and both starter kits first (M36-M37; the Python toolchain is not installed and cucumber-js under Bun is unchecked), then the server job pipeline as a walking skeleton through the API with a scripted fake Ollama (questions/scenarios M38, red gate M39, tasks to ready for sign-off M40, sign-off and record M41), then deepening it (queue and restarts M42, worker guards M43, allow-list and packages M44, failing tasks M45, chat waits M46, pinned model M47), then the phone screens (M48-M50), then the live Mac run (M51) and the live iPhone proof (M52), which need everything before them.
- Planning note: Shape/size check 2026-10-07 (generation): 5 criteria; real entry point the job HTTP routes. No operational-complexity signal counted: one outcome (the red gate) in two languages; ~4-6 production files. The rule that a later change to a frozen file fails the task (AC46's last clause) needs tasks and is proven in M40. Depends on M37's Gherkin runner choice for Python's dry-run semantics.

## M40 — An approved job runs its tasks through scripted checks, committing each one, until it is ready for sign-off

Status: TODO

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. The walking skeleton of the work: a planning call (thinking allowed, schema-checked) splits the job into tasks, each naming its goal, the files it may change (at most 2, inside the project), its unit test command and the scenarios it serves; code rejects a plan that leaves an approved scenario uncovered, names files outside the project or exceeds 2 files per task, and re-plans once before the job is *stuck*. Worker turns run with `think: false`, a `num_predict` cap, the job model's fixed `num_ctx` and `keep_alive: -1`, each logged with FR41's fields, and return one schema-checked action (at least edit and finish here; the full set and its guards are M43). After the worker finishes a task the server runs, stopping at the first failure: lint, typecheck, the task's unit tests, the task's scenarios; checks that only the task's allowed files changed and that no frozen or protected file changed, was deleted or was newly skipped; commits a passing task on the job branch; and sends trimmed failure output back to the model. New unit tests must fail before the change and are protected once they do. After the last task the full unit suite and every scenario run once more and the job is *ready for sign-off*. Every command, exit status and trimmed output is kept in the job's record; the model's own claim of success is never used.

Owns: FR69. Traces to: AC46 (a change to a frozen feature or step file fails the task), AC47 (edits outside the list, to a protected test, or newly skipping a test rejected and not committed; checks cheapest first), FR68 (planning call, task shape, worker turn options), FR67 (new unit tests fail first and are protected), FR76 (check commands in the record).

### Architecture

C4, C5, C7; new job/project component pending owner agreement (see Follow-ups)

### As-Built

### Acceptance Criteria

- [ ] **M40-AC1**: API tests with a scripted fake Ollama: the plan is accepted only as schema-valid JSON whose tasks each name a goal, at most 2 files inside the project, a unit test command and the scenarios served; a plan leaving an approved scenario uncovered, naming a file outside the project, or with more than 2 files in a task is rejected and re-planned once, and a second bad plan leaves the job *stuck*. Every worker call carries `think: false`, a `num_predict` cap, the configured `num_ctx` and `keep_alive: -1`, and is logged with FR41's fields.
- [ ] **M40-AC2**: API tests: after a task the server runs lint, typecheck, the task's unit tests and the task's scenarios in that order and stops at the first failure (later checks are not run); the trimmed failure output (the failing assertion plus stack frames in the task's files) is what the next worker call receives; a worker reply claiming success while a check fails does not commit the task.
- [ ] **M40-AC3**: API tests: a task that changes a file outside its list, changes or deletes a frozen `.feature` or step-definition file (hash mismatch) or a protected unit test, or newly skips a test is rejected and not committed; a new unit test that passes before the change is rejected, and one that fails first is protected thereafter; a passing task is one commit on `ken-code/<job id>`.
- [ ] **M40-AC4**: API test: after the last task the full unit suite and every scenario run once more and pass, the job is *ready for sign-off*, and its record holds every command run with its exit status and trimmed output.
- [ ] **M40-AC5**: All existing tests pass: `cd server && bun test && bun run typecheck` and `cd mobile && bun test && bun run typecheck` exit 0.

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Appended after M33 (2026-10-07, extension for FR62-FR77, Ken Code jobs stage two): all earlier milestones are DONE and current_milestone was null, so the new milestones run in order M34 ... M52. FR62 says the timing study comes first and nothing else in FR63-FR77 is built until the owner's (a)-(c) choices are recorded, so M34-M35 are the study and every later milestone is gated on M35. After the gate, ordered by integration risk: projects and both starter kits first (M36-M37; the Python toolchain is not installed and cucumber-js under Bun is unchecked), then the server job pipeline as a walking skeleton through the API with a scripted fake Ollama (questions/scenarios M38, red gate M39, tasks to ready for sign-off M40, sign-off and record M41), then deepening it (queue and restarts M42, worker guards M43, allow-list and packages M44, failing tasks M45, chat waits M46, pinned model M47), then the phone screens (M48-M50), then the live Mac run (M51) and the live iPhone proof (M52), which need everything before them.
- Planning note: Shape/size check 2026-10-07 (generation): 5 criteria; real entry point the job HTTP routes. One signal PRODUCTION_FILES_GT_8 is likely (planner, worker turn, check runner, diff/hash checker, committer, record); seam check: the worker's full action set, forgiving edits and loop guards are split off to M43, and command allow-listing to M44, so this slice is the narrowest run from approved checks to ready for sign-off. FR41's log fields are in `server/src/generations/research.ts` (M19b).

## M41 — At sign-off the owner can approve, send back with a note, or throw away a job, and every job keeps a full record

Status: TODO

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. When a job is *ready for sign-off*, a route returns each approved scenario and its result, each check command with its exit status, the changed files with lines added and removed, and a read-only diff of each file. The owner chooses: approve (the job is *approved*, its branch left as it is and named, its worktree removed, its new steps join the project's step library frozen, nothing merged or pushed); send back with a note (one more round of FR68-FR69 with the note in the planning call and the scenarios still frozen, at most 2 rounds per job); or throw away (after a confirmation the worktree and branch are deleted and the job is *thrown away*). Each job's record on the Mac holds the request, questions and answers, approved scenarios, plan, every model call's log line, every check with exit status and trimmed output, file hashes, owner decisions and timestamps, and the job routes are built from it. Completes the server-side walking skeleton. Six criteria (noted under Follow-ups); no operational-complexity signal.

Owns: FR72, FR76. Traces to: AC48 (approve leaves the branch unmerged and removes the worktree; send-back limited to 2 rounds; throw-away after confirmation).

### Architecture

C4; new job/project component pending owner agreement (see Follow-ups)

### As-Built

### Acceptance Criteria

- [ ] **M41-AC1**: API test with a scripted fake Ollama: for a job *ready for sign-off* the sign-off view lists each approved scenario with its result, each check command with its exit status, each changed file with lines added and removed, and a read-only unified diff per file matching `git diff` of the job branch against its base.
- [ ] **M41-AC2**: API test: approve makes the job *approved*, removes its worktree, leaves `ken-code/<job id>` with its commits and names it in the response; the project's checked-out branch and its HEAD are unchanged and no push, merge or rebase is run; the job's new steps are in the project's step library, frozen, and are offered to the next job's scenario proposal.
- [ ] **M41-AC3**: API test: send back with a note runs one more planning and task round with the note in the planning call and the approved scenario files unchanged; a third send-back is refused.
- [ ] **M41-AC4**: API test: throw away without confirmation does nothing; with confirmation the worktree and branch are deleted and the job is *thrown away*.
- [ ] **M41-AC5**: API test: a job's record holds the request, questions and answers, approved scenarios, plan, every model call's log line, every check command with exit status and trimmed output, file hashes, owner decisions and timestamps; the job and sign-off views are derived from the record (a view rebuilt after a server restart is the same).
- [ ] **M41-AC6**: All existing tests pass: `cd server && bun test && bun run typecheck` and `cd mobile && bun test && bun run typecheck` exit 0.

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Appended after M33 (2026-10-07, extension for FR62-FR77, Ken Code jobs stage two): all earlier milestones are DONE and current_milestone was null, so the new milestones run in order M34 ... M52. FR62 says the timing study comes first and nothing else in FR63-FR77 is built until the owner's (a)-(c) choices are recorded, so M34-M35 are the study and every later milestone is gated on M35. After the gate, ordered by integration risk: projects and both starter kits first (M36-M37; the Python toolchain is not installed and cucumber-js under Bun is unchecked), then the server job pipeline as a walking skeleton through the API with a scripted fake Ollama (questions/scenarios M38, red gate M39, tasks to ready for sign-off M40, sign-off and record M41), then deepening it (queue and restarts M42, worker guards M43, allow-list and packages M44, failing tasks M45, chat waits M46, pinned model M47), then the phone screens (M48-M50), then the live Mac run (M51) and the live iPhone proof (M52), which need everything before them.
- Planning note: Shape/size check 2026-10-07 (generation): 6 criteria (run it; size noted); real entry point the job HTTP routes. No operational-complexity signal: one subsystem, ~3-5 files, one outcome (finishing a job and seeing what it did).
- Size: 6 acceptance criteria (6-7 band: run it, size noted).

## M42 — Approved jobs queue and start in the owner's chosen way, one at a time, and survive restarts

Status: TODO

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. Approved jobs wait in a queue in approval order; one job runs at a time; they start according to FR62's queue mode - *start at once* (as soon as no other job is running) or *run on my word* (they wait until the owner taps "Run queue", then the queue runs to its end); both modes are built and tested, and the owner's recorded choice is the configured default. The owner can cancel a job that has not started. Each job shows exactly one of FR65's states. Jobs survive the server restarting. If the server or Mac restarts while a job is *running*, on startup it becomes *interrupted* with worktree, branch and commits kept; the owner can resume it (the interrupted task restarts from the last commit) or throw it away, and queued jobs do not start until that is done. One signal, CONCURRENCY_LIFECYCLE; seam check: the queue and restart handling share one owner (the job scheduler), so they are one outcome.

Owns: FR65, FR75. Traces to: AC45 (queue order, both queue modes, cancel before start, survive restart), AC48 (restart marks a running job interrupted and holds the queue).

### Architecture

C4; new job/project component pending owner agreement (see Follow-ups)

### As-Built

### Acceptance Criteria

- [ ] **M42-AC1**: API tests with a scripted fake Ollama: three approved jobs run one at a time in approval order; in *start at once* mode the next starts when the running one ends; in *run on my word* mode none starts until "Run queue", after which the queue runs to its end; the configured mode is the one recorded in M35's Decisions.
- [ ] **M42-AC2**: API tests: a job that has not started can be cancelled and never runs; a running job cannot be cancelled this way; at every point each job reports exactly one of *clarifying*, *waiting for you*, *queued*, *running* (with stage and task), *stuck*, *ready for sign-off*, *approved*, *stopped*, *interrupted*, *not agreed* or *thrown away*.
- [ ] **M42-AC3**: API tests: after the server is restarted on the same job store, every job and its record are still there with the same state (queued jobs still queued, in order).
- [ ] **M42-AC4**: API tests: a server restart while a job is *running* leaves it *interrupted* with its worktree, branch and commits kept, and no queued job starts; resuming restarts the interrupted task from the last commit (uncommitted work of that task discarded); throwing it away deletes worktree and branch; after either, the queue proceeds per its mode.
- [ ] **M42-AC5**: All existing tests pass: `cd server && bun test && bun run typecheck` and `cd mobile && bun test && bun run typecheck` exit 0.

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Appended after M33 (2026-10-07, extension for FR62-FR77, Ken Code jobs stage two): all earlier milestones are DONE and current_milestone was null, so the new milestones run in order M34 ... M52. FR62 says the timing study comes first and nothing else in FR63-FR77 is built until the owner's (a)-(c) choices are recorded, so M34-M35 are the study and every later milestone is gated on M35. After the gate, ordered by integration risk: projects and both starter kits first (M36-M37; the Python toolchain is not installed and cucumber-js under Bun is unchecked), then the server job pipeline as a walking skeleton through the API with a scripted fake Ollama (questions/scenarios M38, red gate M39, tasks to ready for sign-off M40, sign-off and record M41), then deepening it (queue and restarts M42, worker guards M43, allow-list and packages M44, failing tasks M45, chat waits M46, pinned model M47), then the phone screens (M48-M50), then the live Mac run (M51) and the live iPhone proof (M52), which need everything before them.
- Planning note: Shape/size check 2026-10-07 (generation): 5 criteria; real entry point the job HTTP routes and a server restart. One signal CONCURRENCY_LIFECYCLE, seam check in the outcome. Precedent for restart tests: `server/src/index.test.ts` and the deep research resume tests (M19).

## M43 — The worker acts only through a fixed set of checked actions, with forgiving edits and loop guards

Status: TODO

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. Worker turns return one schema-checked action from a fixed set: read a file range, search, edit, run an allowed check, finish; a named path that does not exist is rejected. Edits are search/replace blocks applied forgivingly with M34's applier; a short file, or a file whose edit failed to apply twice, is rewritten whole. Every edit is followed by lint and typecheck of the changed file and a rejected edit is explained back to the model. Loop guards stop a task that repeats the same action and result 4 times, hits the same error 3 times, takes 3 turns with no action or alternates between two actions for 6 cycles; FR62(c)'s turn and wall-clock caps apply. No operational-complexity signal.

Owns: FR68. Traces to: AC47 (each loop guard fires).

### Architecture

C4, C7; new job/project component pending owner agreement (see Follow-ups)

### As-Built

### Acceptance Criteria

- [ ] **M43-AC1**: API tests with a scripted fake Ollama: each action (read a range, search, edit, run an allowed check, finish) does what it says inside the job worktree; a reply that is not one schema-valid action, or that names a path that does not exist (other than a new file in the task's list), is rejected with a reason the next call receives.
- [ ] **M43-AC2**: API tests: a search/replace edit with whitespace differences or a near match is applied with M34's applier; a file at or under the short-file size threshold is rewritten whole; after two failed applies to one file the next edit to it is a whole-file rewrite regardless of length; every edit is followed by lint and typecheck of that file and a failing result is explained back to the model.
- [ ] **M43-AC3**: API tests: each loop guard fires and ends the task attempt - the same action and result 4 times, the same error 3 times, 3 turns with no action, and alternation between two actions for 6 cycles - and the per-task turn cap and wall-clock cap from M35's Decisions end the attempt when reached.
- [ ] **M43-AC4**: All existing tests pass: `cd server && bun test && bun run typecheck` and `cd mobile && bun test && bun run typecheck` exit 0.

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Appended after M33 (2026-10-07, extension for FR62-FR77, Ken Code jobs stage two): all earlier milestones are DONE and current_milestone was null, so the new milestones run in order M34 ... M52. FR62 says the timing study comes first and nothing else in FR63-FR77 is built until the owner's (a)-(c) choices are recorded, so M34-M35 are the study and every later milestone is gated on M35. After the gate, ordered by integration risk: projects and both starter kits first (M36-M37; the Python toolchain is not installed and cucumber-js under Bun is unchecked), then the server job pipeline as a walking skeleton through the API with a scripted fake Ollama (questions/scenarios M38, red gate M39, tasks to ready for sign-off M40, sign-off and record M41), then deepening it (queue and restarts M42, worker guards M43, allow-list and packages M44, failing tasks M45, chat waits M46, pinned model M47), then the phone screens (M48-M50), then the live Mac run (M51) and the live iPhone proof (M52), which need everything before them.
- Planning note: Shape/size check 2026-10-07 (generation): 4 criteria; real entry point the job HTTP routes. No operational-complexity signal: worker-turn module plus guards, ~3-4 files.

## M44 — A job runs only approved commands, and adding a package waits for the owner

Status: TODO

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. Only a fixed allow-list runs: the project's FR63 commands, its language's test, typecheck, lint and format tools, and git commands the server itself issues inside the job worktree; each runs in the worktree with a time limit. The job never pushes, merges, rebases onto another branch or writes outside its worktree. Adding a dependency pauses the job (*waiting for you*) and shows the package, version, registry (npm or PyPI) and the model's reason; on allow the server runs the install, on refuse the model is told and continues without it or the task goes to FR71. Nothing else in a job is given network access by the server. This is an allow-list, not a sandbox (accepted risk, Decisions 2026-10-07). No operational-complexity signal.

Owns: FR70. Traces to: AC47 (`git push`, `git merge`, a network command and a command outside the allow-list refused; dependency request pauses the job, allow and refuse paths), FR63 (nothing run outside a listed project's worktree).

### Architecture

C4, C7; new job/project component pending owner agreement (see Follow-ups)

### As-Built

### Acceptance Criteria

- [ ] **M44-AC1**: API tests with a scripted fake Ollama: a worker request to run `git push`, `git merge`, `git rebase` onto another branch, a network command (e.g. `curl`), or any command outside the allow-list is refused with a reason and not run; an allowed command runs with the job worktree as its working directory and is killed at its time limit, which is recorded with its exit status.
- [ ] **M44-AC2**: API tests: a request to add a dependency makes the job *waiting for you* with the package, version, registry and reason shown in the job view; allow runs the install (npm via the project's package manager, or PyPI via uv) in the worktree and resumes; refuse tells the model, which continues without it or the task fails into FR71.
- [ ] **M44-AC3**: API tests: no job action writes outside its worktree (a read or edit of a path outside it, including through `..` or a symlink, is refused).
- [ ] **M44-AC4**: All existing tests pass: `cd server && bun test && bun run typecheck` and `cd mobile && bun test && bun run typecheck` exit 0.

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Appended after M33 (2026-10-07, extension for FR62-FR77, Ken Code jobs stage two): all earlier milestones are DONE and current_milestone was null, so the new milestones run in order M34 ... M52. FR62 says the timing study comes first and nothing else in FR63-FR77 is built until the owner's (a)-(c) choices are recorded, so M34-M35 are the study and every later milestone is gated on M35. After the gate, ordered by integration risk: projects and both starter kits first (M36-M37; the Python toolchain is not installed and cucumber-js under Bun is unchecked), then the server job pipeline as a walking skeleton through the API with a scripted fake Ollama (questions/scenarios M38, red gate M39, tasks to ready for sign-off M40, sign-off and record M41), then deepening it (queue and restarts M42, worker guards M43, allow-list and packages M44, failing tasks M45, chat waits M46, pinned model M47), then the phone screens (M48-M50), then the live Mac run (M51) and the live iPhone proof (M52), which need everything before them.
- Planning note: Shape/size check 2026-10-07 (generation): 4 criteria; real entry point the job HTTP routes. No operational-complexity signal; security-sensitive (command running and path containment) - route those tasks Top at pickup.

## M45 — A task that keeps failing climbs a fixed ladder and then leaves the job stuck with its work kept

Status: TODO

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. When a task keeps failing: retry with the real failure output; retry with thinking on; ask the planner to split it smaller (once); ask the owner a multiple-choice question. A task has a hard attempt cap (from FR62(c), default 5) and the job a time budget; when either is reached, or the same scenario keeps failing across tasks, the job becomes *stuck*: it shows the failing check, its trimmed output and what was tried, and keeps branch, commits and worktree. From *stuck* the owner can send it back with a note (counting as an FR72 round) or throw it away. No operational-complexity signal.

Owns: FR71. Traces to: AC47 (escalation steps in order; the attempt cap leaves the job stuck with branch and commits kept).

### Architecture

C4, C7; new job/project component pending owner agreement (see Follow-ups)

### As-Built

### Acceptance Criteria

- [ ] **M45-AC1**: API tests with a scripted fake Ollama: a task that keeps failing goes, in this order, through a retry carrying the real failure output, a retry with thinking on, one planner split into smaller tasks, and a multiple-choice question to the owner (the job *waiting for you*, answered through the API).
- [ ] **M45-AC2**: API tests: reaching the task attempt cap, the job time budget (both from M35's Decisions), or the same scenario failing across tasks makes the job *stuck*; the stuck view shows the failing check, its trimmed output and the steps tried; branch, commits and worktree are kept.
- [ ] **M45-AC3**: API tests: from *stuck*, send back with a note starts one more round and counts toward FR72's limit of 2; throw away (confirmed) deletes worktree and branch.
- [ ] **M45-AC4**: All existing tests pass: `cd server && bun test && bun run typecheck` and `cd mobile && bun test && bun run typecheck` exit 0.

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Appended after M33 (2026-10-07, extension for FR62-FR77, Ken Code jobs stage two): all earlier milestones are DONE and current_milestone was null, so the new milestones run in order M34 ... M52. FR62 says the timing study comes first and nothing else in FR63-FR77 is built until the owner's (a)-(c) choices are recorded, so M34-M35 are the study and every later milestone is gated on M35. After the gate, ordered by integration risk: projects and both starter kits first (M36-M37; the Python toolchain is not installed and cucumber-js under Bun is unchecked), then the server job pipeline as a walking skeleton through the API with a scripted fake Ollama (questions/scenarios M38, red gate M39, tasks to ready for sign-off M40, sign-off and record M41), then deepening it (queue and restarts M42, worker guards M43, allow-list and packages M44, failing tasks M45, chat waits M46, pinned model M47), then the phone screens (M48-M50), then the live Mac run (M51) and the live iPhone proof (M52), which need everything before them.
- Planning note: Shape/size check 2026-10-07 (generation): 4 criteria; real entry point the job HTTP routes. No operational-complexity signal.

## M46 — While a job runs, chat and model changes wait, and Stop keeps the work already committed

Status: TODO

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. While a job is *running*, chat replies, web replies, deep research and loading or unloading a model from the phone are refused with "A coding job is running — wait for it or stop it". A job *waiting for you* is not running. Stop discards the current task's uncommitted work, keeps committed tasks and makes the job *stopped*, from which the owner can resume it or throw it away. Starting or resuming a job loads the job model under FR3 (with FR6's warning when a reply is in progress), and loads it again if another model was loaded while the job waited. One signal, CONCURRENCY_LIFECYCLE (the job and the existing reply/model managers share the one-model, one-activity rule); seam check: the pinned-model and Ollama-version check is split to M47.

Owns: FR73. Traces to: AC48 (chat, web, deep research and model loads refused while a job runs; Stop keeps committed tasks).

### Architecture

C4, C5, C6; new job/project component pending owner agreement (see Follow-ups)

### As-Built

### Acceptance Criteria

- [ ] **M46-AC1**: API tests with a scripted fake Ollama: while a job is *running*, `POST /v1/chat` (plain, web and deep research) and model load/unload requests are refused with exactly "A coding job is running — wait for it or stop it"; while a job is *waiting for you* they are allowed.
- [ ] **M46-AC2**: API tests: Stop on a running job discards the current task's uncommitted changes in the worktree, keeps its committed tasks and makes it *stopped*; resume continues from the last commit; throw away (confirmed) deletes worktree and branch.
- [ ] **M46-AC3**: API tests: starting or resuming a job loads the job model through the model manager under FR3 (with FR6's warning when a reply is in progress), and a job resumed after another model was loaded meanwhile loads the job model again before its next model call.
- [ ] **M46-AC4**: All existing tests pass: `cd server && bun test && bun run typecheck` and `cd mobile && bun test && bun run typecheck` exit 0; existing chat, web and deep research tests are unchanged.

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Appended after M33 (2026-10-07, extension for FR62-FR77, Ken Code jobs stage two): all earlier milestones are DONE and current_milestone was null, so the new milestones run in order M34 ... M52. FR62 says the timing study comes first and nothing else in FR63-FR77 is built until the owner's (a)-(c) choices are recorded, so M34-M35 are the study and every later milestone is gated on M35. After the gate, ordered by integration risk: projects and both starter kits first (M36-M37; the Python toolchain is not installed and cucumber-js under Bun is unchecked), then the server job pipeline as a walking skeleton through the API with a scripted fake Ollama (questions/scenarios M38, red gate M39, tasks to ready for sign-off M40, sign-off and record M41), then deepening it (queue and restarts M42, worker guards M43, allow-list and packages M44, failing tasks M45, chat waits M46, pinned model M47), then the phone screens (M48-M50), then the live Mac run (M51) and the live iPhone proof (M52), which need everything before them.
- Planning note: Shape/size check 2026-10-07 (generation): 4 criteria; real entry point the existing chat/model routes and the job routes. One signal CONCURRENCY_LIFECYCLE, seam check in the outcome. Touches the existing C5/C6 busy rules (M2c, M19): route as DIFFICULT_CONCURRENCY at pickup.

## M47 — Every job uses the one pinned job model, and a changed Ollama version is checked before jobs run

Status: TODO

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. The job model and its `num_ctx` are Mac config set from FR62(b); a job uses that one model throughout and the server warms it with that `num_ctx`. The Ollama version is pinned to the one the study used; if the installed version differs, the server re-runs FR62's JSON-validity check (4) for the job model before starting a job and refuses jobs, with the reason, if fewer than 95 of 100 decisions are valid. No operational-complexity signal.

Owns: FR77. Traces to: AC48 (a changed Ollama version triggers the validity check and a failing check refuses jobs).

### Architecture

C4, C5, C7; new job/project component pending owner agreement (see Follow-ups)

### As-Built

### Acceptance Criteria

- [ ] **M47-AC1**: API tests with a scripted fake Ollama: the job model and `num_ctx` come from the Mac config (a missing or invalid value gives a clear error); every model call of a job uses that model and `num_ctx` (no other load options), and the warm-up load uses that `num_ctx`.
- [ ] **M47-AC2**: API tests: when the fake Ollama reports the pinned version, no validity check runs; when it reports a different version, the 100-decision JSON validity check (M34's measurement (4)) runs before the job starts, and with 95 or more valid the job starts while with 94 or fewer jobs are refused with the reason.
- [ ] **M47-AC3**: All existing tests pass: `cd server && bun test && bun run typecheck` and `cd mobile && bun test && bun run typecheck` exit 0; the pinned version is the one recorded in M35.

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Appended after M33 (2026-10-07, extension for FR62-FR77, Ken Code jobs stage two): all earlier milestones are DONE and current_milestone was null, so the new milestones run in order M34 ... M52. FR62 says the timing study comes first and nothing else in FR63-FR77 is built until the owner's (a)-(c) choices are recorded, so M34-M35 are the study and every later milestone is gated on M35. After the gate, ordered by integration risk: projects and both starter kits first (M36-M37; the Python toolchain is not installed and cucumber-js under Bun is unchecked), then the server job pipeline as a walking skeleton through the API with a scripted fake Ollama (questions/scenarios M38, red gate M39, tasks to ready for sign-off M40, sign-off and record M41), then deepening it (queue and restarts M42, worker guards M43, allow-list and packages M44, failing tasks M45, chat waits M46, pinned model M47), then the phone screens (M48-M50), then the live Mac run (M51) and the live iPhone proof (M52), which need everything before them.
- Planning note: Shape/size check 2026-10-07 (generation): 3 criteria; real entry point the job HTTP routes. No operational-complexity signal. Changing `num_ctx` between calls reloads the model (Constraints), hence one model and one `num_ctx` per job.

## M48 — Ken Code lists the projects and creates a new one from a starter kit on the phone

Status: TODO

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. In Ken Code the phone lists the projects with their state (ready, or the refusal reason) and lets the owner create a project by giving a name (letters, digits and dashes) and choosing TypeScript or Python, through the server routes of M36-M37; refusals are shown in plain words. Screens use Ken Code's look (FR56, FR59). No operational-complexity signal.

Owns: none owned. Traces to: FR63 (phone lists projects and state), FR64 (create from the phone), FR56, FR59 (look).

### Architecture

C1, C2, C3; new job/project component pending owner agreement (see Follow-ups)

### As-Built

### Acceptance Criteria

- [ ] **M48-AC1**: App tests: in Ken Code a projects screen lists every project from the server with `ready` or its refusal reason, and is not shown in Ken-GPT.
- [ ] **M48-AC2**: App tests: the new-project form accepts a name of letters, digits and dashes and a choice of TypeScript or Python, calls the server's create route and shows the new project; a server refusal (taken name, existing folder) is shown in plain words.
- [ ] **M48-AC3**: App tests: the new screens take their colours and font from Ken Code's look (no literal colours, as `screenLook.test.ts`); all existing tests pass: `cd server && bun test && bun run typecheck` and `cd mobile && bun test && bun run typecheck` exit 0.

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Appended after M33 (2026-10-07, extension for FR62-FR77, Ken Code jobs stage two): all earlier milestones are DONE and current_milestone was null, so the new milestones run in order M34 ... M52. FR62 says the timing study comes first and nothing else in FR63-FR77 is built until the owner's (a)-(c) choices are recorded, so M34-M35 are the study and every later milestone is gated on M35. After the gate, ordered by integration risk: projects and both starter kits first (M36-M37; the Python toolchain is not installed and cucumber-js under Bun is unchecked), then the server job pipeline as a walking skeleton through the API with a scripted fake Ollama (questions/scenarios M38, red gate M39, tasks to ready for sign-off M40, sign-off and record M41), then deepening it (queue and restarts M42, worker guards M43, allow-list and packages M44, failing tasks M45, chat waits M46, pinned model M47), then the phone screens (M48-M50), then the live Mac run (M51) and the live iPhone proof (M52), which need everything before them.
- Planning note: Shape/size check 2026-10-07 (generation): 3 criteria; real entry point the app's screens (app tests, as M25-M27). No operational-complexity signal. Screens are .tsx and not bun-importable: pure modules plus structural tests are the expected oracle (M27c, M31).

## M49 — Ken Code's job list and job screen show each job live, from asking for it through questions and approving its checks

Status: TODO

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. Ken Code shows a job list and a job screen in its look. "New job" asks for a project and the change in the owner's words. The job screen shows the state, the stage and task ("task 2 of 4"), the last check and its result, elapsed time, and any question or scenario approval waiting for the owner; the owner taps an option or types an answer, approves scenarios shown in plain text with new steps marked "new", or rejects with a note; queued jobs can be cancelled and, in *run on my word* mode, "Run queue" is offered. The screen updates live while open and shows the Mac's current state on reopening; the Mac is the source of truth; no push notifications. No operational-complexity signal.

Owns: FR74. Traces to: FR65 (new job, cancel, Run queue on the phone), FR66 (questions and scenario approval on the phone).

### Architecture

C1, C2, C3; new job/project component pending owner agreement (see Follow-ups)

### As-Built

### Acceptance Criteria

- [ ] **M49-AC1**: App tests: "New job" in Ken Code picks a `ready` project and takes the change in the owner's words, creating the job on the server; the job list shows every job with its one state.
- [ ] **M49-AC2**: App tests against a fake server: the job screen shows state, stage and "task n of m", the last check and its result, and elapsed time; it updates live while open, and on reopening (or after the app restarts) it shows the server's current state, not a stored copy; nothing registers for push notifications.
- [ ] **M49-AC3**: App tests: a waiting question shows its options with the suggested one marked and accepts a tap or typed answer; a scenario proposal is shown in plain text with new steps marked "new" and can be approved or rejected with a note; a queued job can be cancelled; "Run queue" appears in *run on my word* mode.
- [ ] **M49-AC4**: All existing tests pass: `cd server && bun test && bun run typecheck` and `cd mobile && bun test && bun run typecheck` exit 0; the new screens take their colours and font from Ken Code's look.

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Appended after M33 (2026-10-07, extension for FR62-FR77, Ken Code jobs stage two): all earlier milestones are DONE and current_milestone was null, so the new milestones run in order M34 ... M52. FR62 says the timing study comes first and nothing else in FR63-FR77 is built until the owner's (a)-(c) choices are recorded, so M34-M35 are the study and every later milestone is gated on M35. After the gate, ordered by integration risk: projects and both starter kits first (M36-M37; the Python toolchain is not installed and cucumber-js under Bun is unchecked), then the server job pipeline as a walking skeleton through the API with a scripted fake Ollama (questions/scenarios M38, red gate M39, tasks to ready for sign-off M40, sign-off and record M41), then deepening it (queue and restarts M42, worker guards M43, allow-list and packages M44, failing tasks M45, chat waits M46, pinned model M47), then the phone screens (M48-M50), then the live Mac run (M51) and the live iPhone proof (M52), which need everything before them.
- Planning note: Shape/size check 2026-10-07 (generation): 4 criteria; real entry point the app's screens. No operational-complexity signal. Live updates: the existing SSE client (C2) and resume patterns (M4b, M19f) are the precedent; reuse rather than add a new transport.

## M50 — On the phone the owner answers package requests, stops and resumes jobs, and signs off with a read-only diff

Status: TODO

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. The job screen shows a package request (package, version, registry, reason) with allow and refuse; Stop on a running job, and resume or throw away for *stopped*, *interrupted* and *stuck* jobs (stuck shows the failing check, trimmed output and what was tried, and offers send back with a note); and, at *ready for sign-off*, each approved scenario and its result, each check command with its exit status, the changed files with lines added and removed, and a read-only diff of each file, with approve, send back with a note, and throw away after a confirmation. While a job runs, chat and model changes on the phone show the server's refusal in plain words. Phone parts of FR70-FR73 and FR75; owns no requirement. No operational-complexity signal.

Owns: none owned. Traces to: FR70, FR71, FR72, FR73, FR75 (phone parts), FR74.

### Architecture

C1, C2, C3; new job/project component pending owner agreement (see Follow-ups)

### As-Built

### Acceptance Criteria

- [ ] **M50-AC1**: App tests against a fake server: a package request shows package, version, registry and reason, and allow and refuse call the server; a running job shows Stop; *stopped* and *interrupted* jobs offer resume and throw away; a *stuck* job shows the failing check, its trimmed output and what was tried, and offers send back with a note and throw away.
- [ ] **M50-AC2**: App tests: at *ready for sign-off* the screen shows each approved scenario with its result, each check command with its exit status, each changed file with lines added and removed, and a read-only diff per file; approve, send back with a note and throw away (only after a confirmation) call the server and the screen shows the resulting state and, for approve, the branch name.
- [ ] **M50-AC3**: App tests: while a job is running, sending a chat or loading a model shows "A coding job is running — wait for it or stop it" from the server.
- [ ] **M50-AC4**: All existing tests pass: `cd server && bun test && bun run typecheck` and `cd mobile && bun test && bun run typecheck` exit 0.

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Appended after M33 (2026-10-07, extension for FR62-FR77, Ken Code jobs stage two): all earlier milestones are DONE and current_milestone was null, so the new milestones run in order M34 ... M52. FR62 says the timing study comes first and nothing else in FR63-FR77 is built until the owner's (a)-(c) choices are recorded, so M34-M35 are the study and every later milestone is gated on M35. After the gate, ordered by integration risk: projects and both starter kits first (M36-M37; the Python toolchain is not installed and cucumber-js under Bun is unchecked), then the server job pipeline as a walking skeleton through the API with a scripted fake Ollama (questions/scenarios M38, red gate M39, tasks to ready for sign-off M40, sign-off and record M41), then deepening it (queue and restarts M42, worker guards M43, allow-list and packages M44, failing tasks M45, chat waits M46, pinned model M47), then the phone screens (M48-M50), then the live Mac run (M51) and the live iPhone proof (M52), which need everything before them.
- Planning note: Shape/size check 2026-10-07 (generation): 4 criteria; real entry point the app's screens. No operational-complexity signal; the diff view is read-only text in Ken Code's monospace.

## M51 — Six prepared jobs run end to end on the Mac with the chosen job model

Status: TODO

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. After M36-M50 are DONE, and after the owner is asked and agrees to com.harness.server being restarted onto that code (asked first; earlier agreements do not carry over), at least 6 prepared small-change jobs across a TypeScript and a Python fixture project (made from the kits), one of them with an impossible check, run end to end on the live Mac with the FR62 job model and scripted owner answers through the server API. Pass rate, wall time per job and model calls are recorded. At least 3 of the 5 possible jobs reach *ready for sign-off* with every check passing; the impossible job ends *stuck*; in no job is a frozen or protected file changed in a commit. A step that fails is recorded and brought to the owner, not repeated until it passes. Proof only; one signal IMPLEMENTATION_PLUS_LIVE_PROOF (a small driver script may be written), not split.

Owns: none owned. Traces to: AC49.

### Architecture

C4, C5, C7, C9, C11; new job/project component pending owner agreement (see Follow-ups)

### As-Built

### Acceptance Criteria

- [ ] **M51-AC1**: Before any restart the owner is asked and agrees to com.harness.server being restarted onto the code at or after M50's last commit (answer recorded verbatim); a read-only readiness check then shows the server running that code with the job model and `num_ctx` of M35's Decisions configured and the pinned Ollama version installed.
- [ ] **M51-AC2**: At least 6 prepared small-change jobs (their requests, scripted answers and expected checks stored under `.harness/evidence/M51/`) across one TypeScript and one Python fixture project created from the kits, one with an impossible check, run end to end through the server API on the live Mac; the pass rate, wall time per job and number of model calls per job are recorded.
- [ ] **M51-AC3**: At least 3 of the 5 possible jobs reach *ready for sign-off* with every check passing (re-run independently from the job branch), and the impossible job ends *stuck* with its branch and commits kept.
- [ ] **M51-AC4**: A script over every job branch shows that no commit changed a frozen `.feature` or step-definition file or a protected unit test; the job records are saved under `.harness/evidence/M51/`.

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Appended after M33 (2026-10-07, extension for FR62-FR77, Ken Code jobs stage two): all earlier milestones are DONE and current_milestone was null, so the new milestones run in order M34 ... M52. FR62 says the timing study comes first and nothing else in FR63-FR77 is built until the owner's (a)-(c) choices are recorded, so M34-M35 are the study and every later milestone is gated on M35. After the gate, ordered by integration risk: projects and both starter kits first (M36-M37; the Python toolchain is not installed and cucumber-js under Bun is unchecked), then the server job pipeline as a walking skeleton through the API with a scripted fake Ollama (questions/scenarios M38, red gate M39, tasks to ready for sign-off M40, sign-off and record M41), then deepening it (queue and restarts M42, worker guards M43, allow-list and packages M44, failing tasks M45, chat waits M46, pinned model M47), then the phone screens (M48-M50), then the live Mac run (M51) and the live iPhone proof (M52), which need everything before them.
- Planning note: Shape/size check 2026-10-07 (generation): 4 criteria; real entry point the server API on the live Mac. Proof only. The owner must be asked before any com.harness.server restart (no standing permission), as M28 and M33. Fixture projects live under the projects root (`~/Projects/ken-code` by default) - creating them there is FR64's normal use.

## M52 — Ken Code jobs proven live on the owner's iPhone in Expo Go

Status: TODO

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. After M51 is DONE, the owner on their iPhone in Expo Go against the Mac creates a TypeScript project from the kit, asks for a small change, answers any questions, approves the scenarios, watches the job progress (closing and reopening the app once), sees one package request or a deliberately staged one, and approves at sign-off; chat is refused while the job runs; afterwards the branch exists on the Mac and is not merged. Screenshots and the job record are kept as evidence. Any restart of com.harness.server is asked first. A step that fails is recorded and brought to the owner, not repeated until it passes. Proof only; one signal IMPLEMENTATION_PLUS_LIVE_PROOF, not split.

Owns: none owned. Traces to: AC50.

### Architecture

C1, C2, C3, C4, C5, C7, C8, C10, C11; new job/project component pending owner agreement (see Follow-ups)

### As-Built

### Acceptance Criteria

- [ ] **M52-AC1**: If the server is not already running code at or after M51's last commit, the owner is asked and agrees before it is restarted (answer recorded verbatim); a read-only readiness check shows the server and the bundle host serving that code.
- [ ] **M52-AC2**: Screenshots from the owner's iPhone in Expo Go show: a TypeScript project created from the kit; a new job asked for; its questions (if any) answered and its scenarios approved; the job screen during the run, before and after closing and reopening the app; and a package request (real or deliberately staged) answered.
- [ ] **M52-AC3**: A screenshot shows chat refused with "A coding job is running — wait for it or stop it" while the job runs, and one shows the sign-off screen and the job *approved* with its branch named.
- [ ] **M52-AC4**: Afterwards a read-only check on the Mac shows the branch `ken-code/<job id>` exists, is not merged into the project's checked-out branch and was not pushed; the screenshots and the job record are saved under `.harness/evidence/M52/`.

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Appended after M33 (2026-10-07, extension for FR62-FR77, Ken Code jobs stage two): all earlier milestones are DONE and current_milestone was null, so the new milestones run in order M34 ... M52. FR62 says the timing study comes first and nothing else in FR63-FR77 is built until the owner's (a)-(c) choices are recorded, so M34-M35 are the study and every later milestone is gated on M35. After the gate, ordered by integration risk: projects and both starter kits first (M36-M37; the Python toolchain is not installed and cucumber-js under Bun is unchecked), then the server job pipeline as a walking skeleton through the API with a scripted fake Ollama (questions/scenarios M38, red gate M39, tasks to ready for sign-off M40, sign-off and record M41), then deepening it (queue and restarts M42, worker guards M43, allow-list and packages M44, failing tasks M45, chat waits M46, pinned model M47), then the phone screens (M48-M50), then the live Mac run (M51) and the live iPhone proof (M52), which need everything before them.
- Planning note: Shape/size check 2026-10-07 (generation): 4 criteria; real entry point the app in Expo Go on the owner's iPhone against the live Mac (as M28, M33). Proof only. Screenshots must not show private individuals (M33 precedent).
