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

### Outcome

After M29-M32 are DONE, and after the owner is asked and agrees to com.harness.server being restarted onto that code (asked first: no standing permission; earlier agreements do not carry over), the owner on their iPhone in Expo Go against the Mac shows: both modes' models, conversations and chat screens with the FR57 names, FR58 logos and FR59 colours; in one Ken-GPT chat and one Ken Code chat, a reply with the counter rising mid-reply and, after it finishes, the exact count and the "used / size" figure, whose size matches `GET /api/ps` `context_length` at that time; and, after force-quitting and reopening Expo Go, both still shown. Screenshots and the `/api/ps` output are kept as evidence. A step that fails is recorded and brought to the owner, not repeated until it passes. Fifth part of the FR57-FR61 split (see M29). Operational-complexity signal: IMPLEMENTATION_PLUS_LIVE_PROOF (one signal; proof only, no production change expected) - not split.

Owns: none owned. Traces to: AC43.

Detail: `.harness/archive/M33.md`

## M34 — A timing-study command measures one candidate model on the Mac and writes its raw figures

Status: DONE

### Outcome

A Mac-only command (`server/scripts/`, as the M21 `ac29-live-run.ts` precedent) takes a model tag and an evidence folder and measures, on Ollama's default (non-MLX) engine with `think: false` unless stated, the five FR62 measurements: (1) prefill and decode speed at roughly 4K, 16K and 32K-token prompts, cold and warm, from `prompt_eval_duration` and `eval_duration`; (2) prompt-cache reuse, the same long prefix sent twice with a new suffix, comparing `prompt_eval_count` and time; (3) `load_duration` after an unload and resident memory from `/api/ps`; (4) JSON decision validity over 100 worker-style decisions with a `format` schema, counting invalid, empty and thinking-leaked replies; (5) edit apply rate over the same 20 small edits as search/replace (through a forgiving, whitespace- and near-match-tolerant applier that FR68 reuses) and as whole-file rewrites. Raw Ollama responses are written under the evidence folder. It is proven by tests against a scripted fake Ollama and by one live smoke run on one installed candidate. First part of the FR62 split; the full study, report and owner decision are M35. Split signal: IMPLEMENTATION_PLUS_LIVE_PROOF (building the tool vs running a multi-hour study on six candidates and getting the owner's decision); the seam is the tool proven on one model vs the study.

Owns: none owned. Traces to: FR62 (measurements (1)-(5) and the forgiving applier), FR68 (forgiving search/replace applier), AC44 (tool part).

Detail: `.harness/archive/M34.md`

## M35 — The timing study is run on every candidate, written up for the owner, and the owner chooses how jobs run

Status: DONE

### Outcome

Using M34's command, the full FR62 study runs on the Mac against every candidate: the installed `qwen3.8:27b`, `qwen3.6:27b`, `qwen3-coder:30b` and `qwen3.5:35b-a3b`, plus Qwen3.6-35B-A3B and Qwen3-Coder-Next pulled from the Ollama library (downloads owner-approved 2026-10-07; exact tags confirmed at pull time). Seventh candidate added by the owner 2026-10-08: `huihui_ai/Qwen3.6-abliterated:27b`, pulled and timed after the six by `.harness/evidence/M35-timing-study/run-extra.sh` (log `driver-extra.log`); once installed it is also a chat option (Decisions 2026-10-08). `devstral:24b` and `nemotron3:33b` are excluded. A candidate that fails to load is listed with the failure. From the figures the study projects the wall time of a typical job of FR68's shape. `reports/Ken Code timing study.md` gives a plain-language summary first, then the figures, with raw outputs under `.harness/evidence/`. The study ends with the owner, asked in plain words, choosing (a) the queue mode (start at once, or run on my word), (b) the job model and its fixed `num_ctx` (32 768 unless the study argues otherwise), and (c) the per-task turn and wall-clock caps, the task attempt cap (default 5) and the per-job time budget; Decisions in .harness/requirements.md records those choices with the owner's words. This milestone is the FR62 gate: M36-M52 do not start until it is DONE. Second part of the FR62 split (see M34). Proof and writing only; no production change expected.

Owns: FR62. Traces to: AC44.

Detail: `.harness/archive/M35.md`

## M36 — Listed projects are checked and shown through the server API, and a TypeScript project is created from its starter kit

Status: DONE

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. A Mac-side config file lists the projects jobs may work on (name, absolute folder, language `typescript` or `python`, commands for unit tests, typecheck, lint and scenarios, optional formatter); the server checks each entry at startup and refuses, with the reason, a project whose folder is missing, is not a git repository or names another language; a bearer-protected route lists every project with `ready` or its refusal reason. A second route creates a project from a name (letters, digits and dashes) and a language: for `typescript` it creates `<projects root>/<name>` (projects root a Mac config setting, default `~/Projects/ken-code`), copies the fixed TypeScript kit (Bun, strict TypeScript, `bun test`, a linter, cucumber-js; one passing unit test and one passing scenario, wired to FR63's commands), runs `git init`, makes a first commit and adds it to the list. A taken name or existing folder is refused, and no model takes part. The Python kit is M37; the phone screens are M48. One signal, PRODUCTION_FILES_GT_8 (registry, config reader, routes, shared API types, and the kit's template files); seam check: the kit is a fixed template copied verbatim and proven by running its own commands, so it is one outcome with the registry; the Python kit, with its uninstalled toolchain, is the separate outcome M37.

Detail: `.harness/archive/M36.md`

## M37 — A Python project is created from its starter kit, with its tools installed on the Mac once

Status: DONE

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. The Mac's Python test tools (uv, pytest, pyright, ruff and one Gherkin runner, behave or pytest-bdd) are installed once by a re-runnable setup script under `ops/`, and the project-create route of M36 accepts `python`: it creates `<projects root>/<name>` from the fixed Python kit (a uv-managed virtual environment, pytest, strict pyright, ruff and the Gherkin runner, wired to FR63's commands, with one passing unit test and one passing scenario), runs `git init`, makes a first commit and lists it as `ready`. Completes FR64's two kits. One signal, IMPLEMENTATION_PLUS_LIVE_PROOF (a live toolchain install on the Mac); proof is a single setup run, not split.

Detail: `.harness/archive/M37.md`

## M38 — A new job is asked for, clarified with up to three questions, and its checks approved through the server API

Status: DONE

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. Through bearer-protected routes the owner asks for a job on a `ready` listed project in their own words; the job is kept on the Mac. The job model may first ask up to 3 multiple-choice questions (2-4 options, one marked suggested) as schema-checked JSON, answered by tapping an option or typing; then it proposes 1-3 Given/When/Then scenarios by filling a JSON schema (feature; scenarios with name, given, when, then, optional examples table); server code renders the `.feature` file and a plain-text view. Step phrases already in the project's step library are offered to the model as allowed values; any other phrase is allowed only as a new step and marked "new". The owner approves, or rejects with a note and the model proposes again; after 3 rejected proposals the job ends *not agreed*. Nothing in the project changes before approval. Proven through the API with a scripted fake Ollama against M36's TypeScript kit project. One signal, CONCURRENCY_LIFECYCLE (the job's state machine and its record on the Mac start here); seam check: queueing, starting and restart behaviour are M42, so this slice owns only clarifying -> waiting for you -> approved/not agreed.

Owns: FR66. Traces to: AC46 (questions, scenario rendering, library steps, third rejection), FR65 (asking for a job; jobs kept on the Mac), FR76 (request, questions and answers, scenarios in the record).

Detail: `.harness/archive/M38.md`

## M39 — After approval, a job's checks are proven to fail for the right reason and are then locked

Status: DONE

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. After approval the job gets its own git worktree on a new branch `ken-code/<job id>` made from the project's current commit (the owner's uncommitted changes are not included). The worker writes step definitions for the new steps only. The server then proves, for both kits: a strict dry run reports zero undefined or pending steps; every approved scenario fails, and fails on a `Then` step's assertion (undefined, pending, an error in a `Given`/`When` step, or a compile error does not count); and every `Then` step definition contains an assertion (a lint). Step definitions that fail this get up to 2 retries, then the job is *stuck*. Once proven, the server records hashes of the `.feature` and step-definition files. Proven through the API with a scripted fake Ollama on TypeScript and Python kit projects. No operational-complexity signal: one red-gate outcome in two languages, with a language adapter per kit as the expected seam inside it.

Owns: FR67. Traces to: AC46 (red gate; Then-assertion lint), FR68 (worktree and branch).

Detail: `.harness/archive/M39.md`
Superseded: M39-AC2/AC3 (up to 2 retries, 3 attempts) superseded by FR67 as amended 2026-10-13, Decisions entry owner-agreed "Yes" 2026-10-13 (M51o, requirements commit 3061f3a): 4 step-definition attempts shared across lint/typecheck, review and red gate.

## M40a — An approved job is planned into checked tasks, and each task's work is run through lint, typecheck, unit tests and scenarios in order

Status: DONE

### Outcome

Split from M40 on 2026-10-08 when picked up, before any work: original criteria M40-AC1 and M40-AC2 are M40a-AC1 and M40a-AC2 here, M40-AC3, M40-AC4 and M40-AC5 are M40b-AC1, M40b-AC2 and M40b-AC3 (5 of 5 conserved, wording unchanged), triggered by operational-complexity signals CONCURRENCY_LIFECYCLE (new job states for planning and running tasks), PRODUCTION_FILES_GT_8, WORKER_TASKS_GT_6 and MULTIPLE_OUTCOMES (planning-and-checking a task is demonstrable apart from guarding, committing and reaching sign-off). Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. The first half of the work loop: a planning call (thinking allowed, schema-checked) splits the job into tasks, each naming its goal, the files it may change (at most 2, inside the project), its unit test command and the scenarios it serves; code rejects a plan that leaves an approved scenario uncovered, names files outside the project or exceeds 2 files per task, and re-plans once before the job is *stuck*. Worker turns run with `think: false`, a `num_predict` cap, the job model's fixed `num_ctx` and `keep_alive: -1`, each logged with FR41's fields, and return one schema-checked action (at least edit and finish here; the full set and its guards are M43). After the worker finishes a task the server runs, stopping at the first failure: lint, typecheck, the task's unit tests, the task's scenarios; and sends trimmed failure output back to the model. The model's own claim of success is never used. File guards, fail-first unit tests, committing, the final run and *ready for sign-off* are M40b; the repository-wide test criterion is M40b-AC3, and the reviewer's broad validation still runs on this part.

Traces to: FR69 (planning call, checks cheapest first, trimmed failure output), FR68 (planning call, task shape, worker turn options), AC47 (checks cheapest first) (FR69 is owned by M40b).

Detail: `.harness/archive/M40a.md`
Superseded: M40a-AC1 (re-plan once, 2 plan attempts) superseded by FR68 as amended 2026-10-20 and AC65 (M51zz, requirements commit c1a14fa): re-plan up to twice, 3 plan attempts in total.

## M40b — Each passing task is guarded and committed, and after the last one the job is ready for sign-off with every check in its record

Status: DONE

### Outcome

Second part of the M40 split (see M40a). Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. After a task's checks pass the server checks that only the task's allowed files changed and that no frozen or protected file changed, was deleted or was newly skipped; new unit tests must fail before the change and are protected once they do; a passing task is committed on the job branch `ken-code/<job id>`. After the last task the full unit suite and every scenario run once more and the job is *ready for sign-off*. Every command, exit status and trimmed output is kept in the job's record; the model's own claim of success is never used.

Owns: FR69. Traces to: AC46 (a change to a frozen feature or step file fails the task), AC47 (edits outside the list, to a protected test, or newly skipping a test rejected and not committed), FR67 (new unit tests fail first and are protected), FR76 (check commands in the record).

Detail: `.harness/archive/M40b.md`

## M41 — At sign-off the owner can approve, send back with a note, or throw away a job, and every job keeps a full record

Status: DONE

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. When a job is *ready for sign-off*, a route returns each approved scenario and its result, each check command with its exit status, the changed files with lines added and removed, and a read-only diff of each file. The owner chooses: approve (the job is *approved*, its branch left as it is and named, its worktree removed, its new steps join the project's step library frozen, nothing merged or pushed); send back with a note (one more round of FR68-FR69 with the note in the planning call and the scenarios still frozen, at most 2 rounds per job); or throw away (after a confirmation the worktree and branch are deleted and the job is *thrown away*). Each job's record on the Mac holds the request, questions and answers, approved scenarios, plan, every model call's log line, every check with exit status and trimmed output, file hashes, owner decisions and timestamps, and the job routes are built from it. Completes the server-side walking skeleton. Six criteria (noted under Follow-ups); no operational-complexity signal.

Owns: FR72, FR76. Traces to: AC48 (approve leaves the branch unmerged and removes the worktree; send-back limited to 2 rounds; throw-away after confirmation).

Detail: `.harness/archive/M41.md`

## M42 — Approved jobs queue and start in the owner's chosen way, one at a time, and survive restarts

Status: DONE

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. Approved jobs wait in a queue in approval order; one job runs at a time; they start according to FR62's queue mode - *start at once* (as soon as no other job is running) or *run on my word* (they wait until the owner taps "Run queue", then the queue runs to its end); both modes are built and tested, and the owner's recorded choice is the configured default. The owner can cancel a job that has not started. Each job shows exactly one of FR65's states. Jobs survive the server restarting. If the server or Mac restarts while a job is *running*, on startup it becomes *interrupted* with worktree, branch and commits kept; the owner can resume it (the interrupted task restarts from the last commit) or throw it away, and queued jobs do not start until that is done. One signal, CONCURRENCY_LIFECYCLE; seam check: the queue and restart handling share one owner (the job scheduler), so they are one outcome.

Owns: FR65, FR75. Traces to: AC45 (queue order, both queue modes, cancel before start, survive restart), AC48 (restart marks a running job interrupted and holds the queue).

Detail: `.harness/archive/M42.md`

## M43 — The worker acts only through a fixed set of checked actions, with forgiving edits and loop guards

Status: DONE

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. Worker turns return one schema-checked action from a fixed set: read a file range, search, edit, run an allowed check, finish; a named path that does not exist is rejected. Edits are search/replace blocks applied forgivingly with M34's applier; a short file, or a file whose edit failed to apply twice, is rewritten whole. Every edit is followed by lint and typecheck of the changed file and a rejected edit is explained back to the model. Loop guards stop a task that repeats the same action and result 4 times, hits the same error 3 times, takes 3 turns with no action or alternates between two actions for 6 cycles; FR62(c)'s turn and wall-clock caps apply. No operational-complexity signal.

Owns: FR68. Traces to: AC47 (each loop guard fires).

Detail: `.harness/archive/M43.md`

## M44a — A job runs only approved commands and never reads or writes outside its worktree

Status: DONE

### Outcome

Split from M44 on 2026-10-09 when picked up, before any work: original criteria M44-AC1, M44-AC3 and M44-AC4 are M44a-AC1, M44a-AC2 and M44a-AC3 here, M44-AC2 is M44b-AC1 (4 of 4 conserved, wording unchanged), triggered by operational-complexity signals MULTIPLE_OUTCOMES (running only allow-listed commands inside the worktree is demonstrable apart from a dependency request pausing the job for the owner) and CONCURRENCY_LIFECYCLE (a running job pausing mid-task for the owner, resuming on the owner's answer, and that new waiting state surviving a server restart). Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. Only a fixed allow-list runs: the project's FR63 commands, its language's test, typecheck, lint and format tools, and git commands the server itself issues inside the job worktree; each runs in the worktree with a time limit. The job never pushes, merges, rebases onto another branch or writes outside its worktree. Nothing else in a job is given network access by the server. This is an allow-list, not a sandbox (accepted risk, Decisions 2026-10-07). The dependency request, its pause and the install are M44b; the repository-wide test criterion is M44a-AC3, and the reviewer's broad validation still runs on M44b.

Owns: none (FR70 is owned by M44b). Traces to: AC47 (`git push`, `git merge`, a network command and a command outside the allow-list refused), FR63 (nothing run outside a listed project's worktree), FR70 (allow-list and worktree containment).

Detail: `.harness/archive/M44a.md`

## M44b — Adding a package waits for the owner, and allow or refuse carries on the job

Status: DONE

### Outcome

Second part of the M44 split (see M44a). Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. Adding a dependency pauses the job (*waiting for you*) and shows the package, version, registry (npm or PyPI) and the model's reason; on allow the server runs the install, on refuse the model is told and continues without it or the task goes to FR71. The approved install is the only network access the server gives a job. One signal CONCURRENCY_LIFECYCLE (the job pauses mid-task and resumes on the owner's answer); seam check: the allow-list and path containment are M44a, so this part is only the pause and its two answers - not split further.

Owns: FR70. Traces to: AC47 (dependency request pauses the job, allow and refuse paths), FR70 (dependency requests).

Detail: `.harness/archive/M44b.md`

## M45 — A task that keeps failing climbs a fixed ladder and then leaves the job stuck with its work kept

Status: DONE

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. When a task keeps failing: retry with the real failure output; retry with thinking on; ask the planner to split it smaller (once); ask the owner a multiple-choice question. A task has a hard attempt cap (from FR62(c), default 5) and the job a time budget; when either is reached, or the same scenario keeps failing across tasks, the job becomes *stuck*: it shows the failing check, its trimmed output and what was tried, and keeps branch, commits and worktree. From *stuck* the owner can send it back with a note (counting as an FR72 round) or throw it away. No operational-complexity signal.

Owns: FR71. Traces to: AC47 (escalation steps in order; the attempt cap leaves the job stuck with branch and commits kept).

Detail: `.harness/archive/M45.md`

## M46 — While a job runs, chat and model changes wait, and Stop keeps the work already committed

Status: DONE

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. While a job is *running*, chat replies, web replies, deep research and loading or unloading a model from the phone are refused with "A coding job is running — wait for it or stop it". A job *waiting for you* is not running. Stop discards the current task's uncommitted work, keeps committed tasks and makes the job *stopped*, from which the owner can resume it or throw it away. Starting or resuming a job loads the job model under FR3 (with FR6's warning when a reply is in progress), and loads it again if another model was loaded while the job waited. One signal, CONCURRENCY_LIFECYCLE (the job and the existing reply/model managers share the one-model, one-activity rule); seam check: the pinned-model and Ollama-version check is split to M47.

Owns: FR73. Traces to: AC48 (chat, web, deep research and model loads refused while a job runs; Stop keeps committed tasks).

Detail: `.harness/archive/M46.md`

## M47 — Every job uses the one pinned job model, and a changed Ollama version is checked before jobs run

Status: DONE

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. The job model and its `num_ctx` are Mac config set from FR62(b); a job uses that one model throughout and the server warms it with that `num_ctx`. The Ollama version is pinned to the one the study used; if the installed version differs, the server re-runs FR62's JSON-validity check (4) for the job model before starting a job and refuses jobs, with the reason, if fewer than 95 of 100 decisions are valid. No operational-complexity signal.

Owns: FR77. Traces to: AC48 (a changed Ollama version triggers the validity check and a failing check refuses jobs).

Detail: `.harness/archive/M47.md`

## M48 — Ken Code lists the projects and creates a new one from a starter kit on the phone

Status: DONE

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. In Ken Code the phone lists the projects with their state (ready, or the refusal reason) and lets the owner create a project by giving a name (letters, digits and dashes) and choosing TypeScript or Python, through the server routes of M36-M37; refusals are shown in plain words. Screens use Ken Code's look (FR56, FR59). No operational-complexity signal.

Owns: none owned. Traces to: FR63 (phone lists projects and state), FR64 (create from the phone), FR56, FR59 (look).

Detail: `.harness/archive/M48.md`

## M49 — Ken Code's job list and job screen show each job live, from asking for it through questions and approving its checks

Status: DONE

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. Ken Code shows a job list and a job screen in its look. "New job" asks for a project and the change in the owner's words. The job screen shows the state, the stage and task ("task 2 of 4"), the last check and its result, elapsed time, and any question or scenario approval waiting for the owner; the owner taps an option or types an answer, approves scenarios shown in plain text with new steps marked "new", or rejects with a note; queued jobs can be cancelled and, in *run on my word* mode, "Run queue" is offered. The screen updates live while open and shows the Mac's current state on reopening; the Mac is the source of truth; no push notifications. No operational-complexity signal.

Detail: `.harness/archive/M49.md`

## M50 — On the phone the owner answers package requests, stops and resumes jobs, and signs off with a read-only diff

Status: DONE

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. The job screen shows a package request (package, version, registry, reason) with allow and refuse; Stop on a running job, and resume or throw away for *stopped*, *interrupted* and *stuck* jobs (stuck shows the failing check, trimmed output and what was tried, and offers send back with a note); and, at *ready for sign-off*, each approved scenario and its result, each check command with its exit status, the changed files with lines added and removed, and a read-only diff of each file, with approve, send back with a note, and throw away after a confirmation. While a job runs, chat and model changes on the phone show the server's refusal in plain words. Phone parts of FR70-FR73 and FR75; owns no requirement. No operational-complexity signal.

Detail: `.harness/archive/M50.md`

## M51a — A job's step definitions get a fair red gate: the model is shown which steps are new and how the project writes them, its own failed attempt never blocks the retry, and a red-gate stop is recorded in full

Status: DONE

### Outcome

Fixes the red-gate failures of M51 records 01-03: the model redefined library step "I greet them" (ambiguous); attempt 2 was refused because attempt 1's own file "features/steps/farewell.steps.ts" "already exists"; it imported `given` instead of `Given` (TS2552) twice; and the red-gate stop left the record's `stuck` field null. Inserted before M51's rerun by the owner's decision C (2026-10-11); not a split of M51, no named operational-complexity signal (one subsystem, server/src/jobs; about 4 production files; about 4 worker tasks; no live proof).

Detail: `.harness/archive/M51a.md`

## M51b — The scripted six-job run can no longer stall on what a real owner would have caught: placeholder scenarios and unanswered task questions

Status: DONE

### Outcome

Fixes the M51 job 04 chain: its scenarios were approved with placeholder values ("name", "expected") for all three, its task then failed, was split, hit the no-action loop guard and asked a task question, and the driver had no answer for it, so the job held the one-job queue (as the requirements' edge case says it should: "the queue behind it does not start") and 05/06 waited out the driver's 75-minute limit. Also the branch-checks FROZEN-ADD labelling follow-up. Inserted before M51's rerun by the owner's decision C (2026-10-11); not a split of M51, no named operational-complexity signal (the scenario-proposal prompt plus the M51 scripts; about 4 production files; about 4 worker tasks; no live proof).

Owns: none owned. Traces to: AC46, AC49.

Detail: `.harness/archive/M51b.md`

## M51c — A Python job's step definitions can pass the red gate before the code they test exists, and the model is told how

Status: DONE

### Outcome

Fixes the rerun's red-gate failures of jobs 04-py-farewell and 06-py-greet-default (records under .harness/evidence/M51/rerun/records/): all six attempts failed `uv run pyright` (strict, kits/python/pyproject.toml:27-31) with errors that come from the code not existing yet - 04 `Import "kit.farewell" could not be resolved (reportMissingImports)`, 06 `Argument missing for parameter "name" (reportCallIssue)` against greet's current signature - plus 06's strict `Import "then" is not accessed (reportUnusedImport)`. FR67 says a compile-time error does not count as red, so the gate stays as it is and the request changes: the model is told the code under test does not exist yet and shown a way to reach it that typechecks and fails on a Then assertion. Inserted before M51's third run by the owner's decision of 2026-10-12; not a split of M51, no named operational-complexity signal (one subsystem, server/src/jobs; about 2-3 production files; about 3 worker tasks; no live proof).

Owns: none owned. Traces to: AC46.

Detail: `.harness/archive/M51c.md`

## M51d — A step-definition reply that redefines library steps keeps its new steps, and a scenario-proposal stop is recorded in full

Status: DONE

### Outcome

Fixes the rerun's remaining pre-gate stalls: 03-ts-greet-hi-impossible lost all three step-definition attempts to the M51a library check ("The step \"I greet them\" is already defined in features/steps/greet.steps.ts") and never reached the red gate, and 02-ts-greet-title lost its first attempt the same way; 05-py-greet-shout ended stuck with `stuck: null` after "The model gave no usable scenario proposal in 3 attempts" (jobs.ts:1822-1830 sets state but not job.stuck); 02's approved scenarios used a file path ("src/greet.ts") as the expected greeting, which the driver's placeholder check did not catch. Supersedes M51a-AC3's reject-the-whole-reply behaviour for replies that also define new steps (a reply with nothing but redefinitions is still rejected with M51a's explanation). Inserted before M51's third run by the owner's decision of 2026-10-12; not a split of M51, no named operational-complexity signal (server/src/jobs plus the M51 driver script; about 3-4 production files; about 3-4 worker tasks; no live proof).

Owns: none owned. Traces to: AC46, AC49.

Detail: `.harness/archive/M51d.md`

## M51e — Python jobs tell set-up, action and check steps apart: a library step used as another kind is a new step, and the job's matching definition for it is kept and passes the red gate

Status: DONE

### Outcome

Rank 1 of .harness/research/M51-run3-failures.md (T17 1, T19 F2; T16 F3 in part) under the owner's Q3 answer "Allow its own copy" (2026-10-12). Fixes the run-3 Python failures: behave matches a step only among definitions registered under that step's keyword (step_registry.py:180-188), but the server reads the library, offers phrases, marks steps [new]/[already defined] and strips redefinitions by text alone (scenarios.ts:35-40, :67-78, :120-129; stepDefinitions.ts:181-182, :287-291, :381-382), so 04, 05, 06 had library phrases under a keyword the library lacks reported "undefined" at the dry run, and keyword-correct definitions such as @given('the greeting is "{expected}"') were removed as redefinitions. For the Python kit the library becomes (keyword, phrase); a library phrase used under a keyword it is not defined under is a new step the job may define under that keyword. The TypeScript kit is unchanged: cucumber-js matches a phrase under any keyword, so there a library phrase stays a library step. Excludes T18 F5 (Then-only assertion phrases; needs a requirements note, not picked). Inserted before M51's fourth run by the owner's decision of 2026-10-12; not a split of M51, no named operational-complexity signal (one subsystem, server/src/jobs: stepLibrary/scenarios/stepDefinitions/jobs, about 4 production files; about 3 worker tasks; no live proof).

Owns: none owned. Traces to: AC46, AC47, AC49.

Detail: `.harness/archive/M51e.md`

## M51f — A plan that checks nothing new is sent back, and every rejected plan or step-definition answer is retried with the reason and the model's earlier answer

Status: DONE

### Outcome

Ranks 2 and 3 of .harness/research/M51-run3-failures.md (T16 F1/F2, T17 4, T19 F1 in part; T18 F2/F3, T19 F3) under the owner's Q2 answer "Send it back" (2026-10-12). Fixes the run-3 "already defined" family (02, 04, 05, 06: approved features with 0 new steps, so no valid step-definition reply existed - the reply needs at least one file, stepDefinitions.ts:34, and validateProposal accepts an all-library proposal, scenarios.ts:154-178) and the blind retries (01's three proposals rejected by the placeholder/value-count rule at scenarios.ts:124 with the generic reason at jobs.ts:1792/:1803, each retry byte-identical; step-definition retries carry the reason but not the earlier reply). Uses M51e's rule for what is new in a Python job. The rejection of a no-new-step plan is a server validation rule inside FR66's propose-again loop and counts toward the existing 3-attempt give-up (M51d-AC2), not the owner's 3 rejections. Seam check (one signal considered, MULTIPLE_OUTCOMES): kept together because a sent-back plan helps only when its reason reaches the model, which is rank 3. Inserted before M51's fourth run by the owner's decision of 2026-10-12; not a split of M51 (server/src/jobs: scenarios/jobs/stepDefinitions, about 3 production files; about 3-4 worker tasks; no live proof).

Owns: none owned. Traces to: AC46, AC47, AC49.

Detail: `.harness/archive/M51f.md`

## M51g — Every model answer in a job is kept, clipped, in its record, and scenario and step-definition calls are logged like the other job calls

Status: DONE

### Outcome

Rank 4 of .harness/research/M51-run3-failures.md (T16 F4, T17 5, T18 F2, T19 F7). Diagnostic: only one of the three runs' proposal replies was ever saved (01 attempt 3, in stuck.output) and no step-definition or worker reply was saved, so several verdicts in the report stay INFERRED (03 attempt 3, 06 attempt 3, 01 attempts 1-2, rerun 05's proposals). Removes no failure directly; makes the fourth run's failures diagnosable from the record. Inserted before M51's fourth run by the owner's decision of 2026-10-12; not a split of M51, no named operational-complexity signal (server/src/jobs: jobs/jobStore/jobModel, about 3 production files; about 2 worker tasks; no live proof).

Owns: none owned. Traces to: AC46, AC47, AC49.

Detail: `.harness/archive/M51g.md`

## M51h — A worker turn that thinks has room to finish, and a reply cut off at the length limit is reported as cut off

Status: DONE

### Outcome

Rank 5 of .harness/research/M51-run3-failures.md (T19 F4). All 11 worker replies rejected as "Your reply was not JSON" across the runs were thinking turns (FR71's retry-with-thinking-on rung) cut off at num_predict 4096 (jobModel.ts:46, jobs.ts:1499-1500) after 109-134 s and about 16,000 characters of thinking, and three in a row ended run-1 job 04 via the loop guard. Thinking worker turns get a larger cap of 8192 (JOB_THINK_NUM_PREDICT: about 4 minutes at the observed ~34 tokens/s, inside the 8-minute task wall clock of FR62(c); 8192 plus the largest logged worker prompt of 5,119 tokens fits num_ctx 32,768); thinking-off turns keep 4096. Inserted before M51's fourth run by the owner's decision of 2026-10-12; not a split of M51, no named operational-complexity signal (server/src/jobs: jobModel/jobs/workerTurn, about 3 production files; about 2 worker tasks; no live proof).

Owns: none owned. Traces to: AC46, AC47, AC49.

Detail: `.harness/archive/M51h.md`
Superseded: M51h-AC1 (thinking-on worker turn sent num_predict 8192, thinking-off 4096) superseded by FR81 and amended FR68/FR71, Decisions entry owner-agreed 2026-10-13 (M51r, requirements commit 3061f3a): every job call runs with thinking off, so the thinking-on path no longer exists.

## M51i — The six M51 jobs run once with a stronger job model, to tell a weak model from a faulty job pipeline

Status: DONE

### Outcome

Diagnostic, inserted before M51 resumes by the owner's decision of 2026-10-13 after four 0/5 runs ("find the real cause first", verbatim in M51 Evidence). The same six prepared jobs (`.harness/evidence/M51/jobs/01..06`, unchanged) run once, through the server API with the M51 driver, on the same server code as M51's fourth run, with only the job model swapped for a stronger one for the trial, then the job model is put back. The result is a written diagnosis, decided by a rule fixed here before the run: if at least 3 of the 5 possible jobs reach *ready for sign-off* with every check passing, the local job model is the main cause; if none does, the job pipeline is at fault (whatever the model); 1 or 2 is a mixed result and the per-job stop reasons are compared with run 4's. Proof only, not a split of M51 (M51's four criteria are unchanged and are not evidenced by this trial, because AC49 requires the FR62 job model); one named signal IMPLEMENTATION_PLUS_LIVE_PROOF (the readiness script gains an optional model override; no server code changes), not split. Which stronger model, and where it runs, is not settled by the owner's decision and is open (see Escalation).

Owns: none owned. Traces to: AC49 (diagnostic for it; does not evidence it).

Detail: `.harness/archive/M51i.md`

## M51j — A scenario proposal is asked for with the rules its checker enforces: how many values each library step takes, and that one new step is required

Status: DONE

### Outcome

Faults from .harness/evidence/M51i/diagnosis.md Section 4 items 3 and 4 (both models). The model sees the project's library step phrases only as a JSON-schema enum (server/src/jobs/scenarios.ts:97-100 proposalSchema; jobs.ts:1808, :1920), with nothing saying how many values each phrase takes; both models gave values to the kit's "I greet them" (no {placeholders}) and were rejected (scenarios.ts:159-165; trial recs 01, 02, 04, 05, 06; run 4 recs 02, 05, 06). The proposal system message says "Reuse the existing step phrases wherever possible; only when none fits, give a step as new_step" (jobs.ts:1887-1924), while the checker requires at least one new step (checkProposal requireNewStep true, jobs.ts:1837; NO_NEW_STEP_REASON scenarios.ts:199-200, the owner's 2026-10-12 Q2 "Send it back"); both models were rejected for it (trial 01, 02, 03; run 4 02). The request is made to state both rules; the rules themselves are unchanged. Inserted before M51's fifth run by the owner's decision of 2026-10-13 ("Fix our mistakes (Recommended)", M51 Evidence); not a split of M51. No named operational-complexity signal (server/src/jobs: jobs.ts, scenarios.ts, about 2 production files; 1-2 worker tasks; no live proof).

Owns: none owned. Traces to: AC46, AC47, AC49.

Detail: `.harness/archive/M51j.md`

## M51k — A Python job's step definitions are not failed at the red gate for an import they do not use

Status: DONE

### Outcome

Fault from .harness/evidence/M51i/diagnosis.md Section 4 item 5 (both models; trial recs 04, 05, 06; run 4 recs 04, 06): Python step-definition replies copy `import importlib` from the step-definition prompt's own example (server/src/jobs/stepDefinitions.ts:320 PYTHON_EXAMPLE) without using it, and the red gate's strict typecheck (`uv run pyright`, server/src/jobs/redGatePython.ts:186; kits/python/pyproject.toml typeCheckingMode "strict") then fails them: "error: Import \"importlib\" is not accessed (reportUnusedImport)". An unused import in a Python step-definition reply is removed before the typecheck and recorded in the job's events (as M51d does for library-step redefinitions); every other type error still fails. Inserted before M51's fifth run by the owner's decision of 2026-10-13 ("Fix our mistakes (Recommended)", M51 Evidence); not a split of M51. No named operational-complexity signal (server/src/jobs: redGatePython/stepDefinitions/jobs, about 2-3 production files; 1-2 worker tasks; no live proof).

Owns: none owned. Traces to: AC46, AC47, AC49.

Detail: `.harness/archive/M51k.md`

## M51l — A plan whose unit test command the job may not run is sent back with the reason

Status: DONE

### Outcome

Fault from .harness/evidence/M51i/diagnosis.md Section 4 "Allow-list vs accepted plan" (run 4 job 06): the accepted plan's unit_test_command "python -m pytest tests/test_greet.py -q" is not on the allow-list (server/src/jobs/allowList.ts:43-56), so the task's unit check failed six times with exit 126 while the worker's own "uv run pytest tests/test_greet.py -q" exited 0. validatePlan (server/src/jobs/taskPlan.ts:54, called at jobs.ts:1166 and the task-split planner at jobs.ts:1341) checks no command against the allow-list (checkCommandInWorktree, workerActions.ts:71). A plan or task-split plan with a unit_test_command the allow-list refuses is rejected and retried with the reason through M51f's retry, and the plan request names the unit test commands the project's language allows. Inserted before M51's fifth run by the owner's decision of 2026-10-13 ("Fix our mistakes (Recommended)", M51 Evidence); not a split of M51. No named operational-complexity signal (server/src/jobs: taskPlan/jobs, about 2 production files; 1-2 worker tasks; no live proof).

Owns: none owned. Traces to: AC46, AC47, AC49.

Detail: `.harness/archive/M51l.md`

## M51m — Every job that ends stuck says why in its record

Status: DONE

### Outcome

Fault from .harness/evidence/M51i/diagnosis.md Section 3 (trial 06: record `stuck` null while state "stuck"; the stop text only in events) and M51 Follow-ups (first run 01-03, rerun 05: same). Several server paths set state "stuck" without the record's `stuck` field (located in server/src/jobs/jobs.ts at :840, :881, :914, :1066, :1801, :1980; the worker confirms which). Every path that ends a job stuck sets `stuck` with a reason (and the failing check where one is known) matching its stuck event. Inserted before M51's fifth run by the owner's decision of 2026-10-13 ("Fix our mistakes (Recommended)", M51 Evidence); not a split of M51. No named operational-complexity signal (server/src/jobs/jobs.ts, 1-2 production files; 1-2 worker tasks; no live proof; no lifecycle ownership change - the state transitions stay as they are).

Owns: none owned. Traces to: AC46, AC47, AC49.

Detail: `.harness/archive/M51m.md`

## M51n — Each proposed scenario is labelled new or keeps working, and only the new ones must fail first

Status: DONE

### Outcome

FR80 and the label part of amended FR66/FR67. The scenario proposal schema gains a per-scenario label, *new* or *keeps working*; a proposal with no *new* scenario is refused by code and proposed again; at the red gate a *new* scenario must fail on a Then assertion and a *keeps working* scenario must pass (a failing one goes back with its reason and uses an attempt); labels are kept in the job record and shown on the phone's scenario approval and sign-off screens. From run 5 job 05 ("Greet normally without loud argument" required to fail). Signals counted: none named (server jobs pipeline + app screens, 2 subsystems; ~4 production files; 2-3 worker tasks); not split.

Owns: FR80. Traces to: AC51, AC52.

Detail: `.harness/archive/M51n.md`

## M51o — Step definitions are tidied, linted and typechecked before they are locked, within four attempts in all

Status: DONE

### Outcome

FR79 and the attempt budget of amended FR67. After the model writes step definitions the server runs the project's safe automatic fixes on just those files (formatter; linter fix mode where the language tool has one, e.g. `ruff check --fix`), then the project's lint and typecheck; errors in the new step files go back with the trimmed output and use one attempt; lint/typecheck, review (M51q) and red-gate failures share 4 attempts in total (was 3). From run 5 jobs 04 (locked step file with a lint error) and 06 (unused import). Signals counted: none named; not split.

Owns: FR79. Traces to: AC51, AC52.

Detail: `.harness/archive/M51o.md`

## M51p — Proposed scenarios get a fresh-context review before the owner sees them

Status: DONE

### Outcome

FR78(A). Every scenario proposal is reviewed by a separate job-model call that carries none of the proposer's conversation and returns a schema-checked *pass* or *fail* with reasons; a fail goes back to the proposer, up to 3 rewrites that are not owner rejections; after the third failed rewrite the owner sees the last version with the objection and decides; invalid verdicts are re-asked twice then count as a fail; every review call is logged with FR41's fields. From run 5 jobs 01, 02, 04, 06. Signals counted: none named (server + app objection display); not split.

Owns: FR78. Traces to: AC51, AC52.

Detail: `.harness/archive/M51p.md`

## M51q — Step definitions get a fresh-context review before the red gate

Status: DONE

### Outcome

FR78(B), owned with FR78 by M51p. After M51o's lint and typecheck pass, a separate job-model call given the request, questions and answers, the `.feature`, the new step definitions and the project files they import (read-only), and none of the writer's conversation, returns *pass* or *fail* with reasons; a fail uses one of the 4 shared attempts. Signals counted: none named; not split.

Owns: none owned. Traces to: FR78(B), AC51, AC52.

Detail: `.harness/archive/M51q.md`

## M51r — Jobs run on the coder model with thinking off, and a task's second retry is a fresh conversation

Status: DONE

### Outcome

FR81 and amended FR68/FR71. Every job call runs with thinking off (planning included); FR71's second rung becomes a retry from the task's last commit in a fresh conversation with the failure output; a job configured with `qwen3-coder-next:latest` at num_ctx 32768 loads it through FR3's path and leaves it loaded when the job leaves *running*. Code and tests only: switching the Mac's job-model file is M51s's, with the owner's OK. Signals counted: none named; not split.

Owns: FR81. Traces to: AC52.

Detail: `.harness/archive/M51r.md`

## M51s — The check reviews and the lint step catch run 5's bad checks live on the Mac with the coder model

Status: DEFERRED

### Outcome

Proof of AC51, using run 5's records (.harness/evidence/M51/run5/records/) as fixtures, after M51n-M51r are DONE. A proof script drives the server's own review, lint/typecheck and red-gate paths against live Ollama with `qwen3-coder-next:latest`. Needs the owner's OK first: switching the Mac's job-model file, live model time (the 52 GB model unloads the chat models), and any server restart. One signal IMPLEMENTATION_PLUS_LIVE_PROOF (a fixture script plus the live run); seam checked: the script is test code only, so not split.

Owns: none owned. Traces to: AC51.

Detail: `.harness/archive/M51s.md`

## M51t — The two check reviews accept new steps and calls to code the change will write, and give the same verdict every time

Status: DONE

### Outcome

Amended FR78 (owner decisions 2026-10-15: Decisions "Fix the check reviews and re-run AC51's proof", commit 9436133; and "Update plan, carry on"), after the first AC51 live run (M51s, DEFERRED; .harness/evidence/M51s/) failed known-good checks. The FR78(A) scenario review's instructions say a step not yet in the step library is expected and is never a reason to fail on its own; the FR78(B) step-definition review's instructions say calling code the approved change will write (e.g. a new argument the request adds) is expected and is not a reason to fail; both review calls run with temperature 0 and a fixed seed, so the same inputs get the same verdict. Code and offline tests only: nothing on the Mac changes; the live proof is M51u. FR78 ownership moves here from M51p (DONE before the amendment). Signals counted: none named (one subsystem, server/src/jobs; about 2-3 production files; about 3 worker tasks; no live proof); not split.

Owns: FR78. Traces to: AC51, AC52.

Detail: `.harness/archive/M51t.md`
Superseded: M51t-AC3 (re-asks sent with the same fixed seed) superseded by FR78 as amended 2026-10-21 and AC73 (M51zzj, requirements commit 9b1841b): every re-ask carries a reply-only reminder and a different fixed seed; the first call keeps temperature 0, seed 78.

## M51u — The amended check reviews get all twelve of run 5's check sets right in one live run on the Mac

Status: DEFERRED

### Outcome

Re-run of AC51's live proof as amended 2026-10-15, after M51t is DONE. Replaces M51s's live run (M51s DEFERRED by the owner's decision of 2026-10-15; its first run, .harness/evidence/M51s/, is kept as the record of the reviews before the amendment). Reuses the accepted proof script (M51s-T1, e09930d, server/scripts/m51s-check-proof.ts) with `--out ../.harness/evidence/M51u` so the first run's evidence is not overwritten. Pass bar: all twelve sets (six of run 5's bad sets, six known-good) right in one run, and a bad set counts as caught only when the review's reason names its run 5 fault (job 05: the mislabelled *new* scenario). If the run misses, AC51 allows one more round of fixes and one more run: set this milestone BLOCKED with the misses, and the fixes go in a correction milestone inserted before a second run; if that run also misses, the work goes back to the owner. The Mac's job-model file stays on `qwen3-coder-next:latest` (num_ctx 32768). Nothing runs on the Mac without a fresh owner OK for the roughly 10 minutes of Mac time. Signals counted: at most IMPLEMENTATION_PLUS_LIVE_PROOF (any script change is test code only); seam checked: not split.

Owns: none owned. Traces to: AC51.

Detail: `.harness/archive/M51u.md`

## M51v — The check reviews carry worked examples of good checks, expect new checks to fail first, keep whole replies, and the lint record names what it fixed

Status: DONE

### Outcome

Correction milestone for AC51's one allowed round of fixes (owner decision 2026-10-16, answer "1": fix and retry), after M51u's live run (DEFERRED; .harness/evidence/M51u/) got 2 of the 6 known-good sets right and named the run 5 fault for only 2 of the 5 bad proposals. The fixes come from M51u's escalation: (a) both review prompts carry worked examples, written from the good sets M51u's reviews wrongly rejected, shown as passes; (b) the step-definition review is told the red gate requires a *new* scenario to fail before the change is made, so an assertion that fails until then is expected; (c) the review reply length: neither the review call's output limit nor the job record's clip cuts a review reply short (bad/06's reply was cut off mid-string), and a reply stopped at the length limit is reported as cut off and re-asked; (d) M51u-AC3's evidence gap is a fix, not a run artefact: job 06's unused import was shown removed (unused_imports_removed), but the lint/typecheck record only says "safe fixes changed <file>" and never names job 04's lint error, so the record must name each finding the safe fixes resolved. Within amended FR78 and FR79 as written; requirements.md is unchanged. Code and offline tests only: nothing runs on the Mac; the second and final live run is M51w. Signals counted: none named (one subsystem, server/src/jobs; about 2-3 production files: jobs.ts, stepFileChecks.ts; about 4 worker tasks; no live proof); not split.

Owns: none owned. Traces to: AC51, AC52.

Detail: `.harness/archive/M51v.md`
Superseded: M51v-AC3 (a reply cut off at the length limit re-asked like any invalid verdict, up to twice, so three cut-off calls) superseded by FR78 as amended 2026-10-21 and AC73 (M51zzj, requirements commit 9b1841b): review replies capped at 2 048 tokens and a cut-off reply re-asked exactly once, so at most two cut-off calls.

## M51w — The check reviews get all twelve of run 5's check sets right in the second and final live run on the Mac

Status: DEFERRED

### Outcome

Second and final live run of AC51's proof (owner decision 2026-10-16, answer "1"), after M51v is DONE. AC51 allows one more round of fixes and one more run after a miss; M51v is that round and this is that run. This is the last allowed fix round: if this run misses any of the twelve sets, set this milestone BLOCKED with the misses and the work goes back to the owner; no further correction milestone is inserted without a new owner decision. Reuses the accepted proof script (M51s-T1, e09930d, server/scripts/m51s-check-proof.ts) with `--out ../.harness/evidence/M51w` so the M51s and M51u runs are kept. Pass bar unchanged: all twelve sets (six of run 5's bad sets, six known-good) right in one run, and a bad set counts as caught only when the review's reason names its run 5 fault (job 05: the mislabelled *new* scenario). Nothing runs on the Mac without a fresh owner OK for the roughly 10 minutes of Mac time: M51u's 2026-10-15 OK covered its run only. The Mac's job-model file stays on `qwen3-coder-next:latest` (num_ctx 32768). Signals counted: at most IMPLEMENTATION_PLUS_LIVE_PROOF (no code change planned; any script change is test code only); seam checked: not split.

Owns: none owned. Traces to: AC51.

Detail: `.harness/archive/M51w.md`

## M51x — The step-definition review is shown the project's existing step files, marked as not under review

Status: DONE

### Outcome

FR83 (owner decision 2026-10-16, Decisions "A separate review model, and the step-definition review sees existing step files", commit 744b87c), after M51w (DEFERRED; .harness/evidence/M51w/). FR78(B)'s request includes the project's step-definition files as they were before the job (the step library's code), marked as already in the project and not under review, so the review can tell a step the feature reuses from a missing one and can fail new files that define an existing step again. Code and offline tests only: nothing on the Mac changes. Planned as three milestones from that decision (M51x FR83, M51y FR82, M51z the one live AC51 run): the decision carries two independently demonstrable outcomes (MULTIPLE_OUTCOMES) and FR82 changes which model is loaded during and after a job (CONCURRENCY_LIFECYCLE) - two signals require a split - and the live proof (IMPLEMENTATION_PLUS_LIVE_PROOF) is kept apart from the code. Signals counted for this part: none named (one subsystem, server/src/jobs; about 1-2 production files; about 2 worker tasks; no live proof); not split.

Owns: FR83. Traces to: AC53, AC51, AC52.

Detail: `.harness/archive/M51x.md`

## M51y — Both check reviews run on a separate review model swapped in for each review, and the job model is always loaded back

Status: DONE

### Outcome

FR82 and the 2026-10-16 amendments to FR77, FR78 and FR81 (owner decision 2026-10-16, Decisions "A separate review model, and the step-definition review sees existing step files", commit 744b87c), after M51x. Both FR78 reviews run on the review model named in `~/.phone-models/job-model.json` beside the job model (qwen3.8:27b on the Mac), thinking off, at the job's num_ctx (32768); the job model does all writing, planning and coding. Each review is a swap: load the review model, review, load the job model back before the writer's next call; when the job leaves *running* the job model is the one left loaded. Swap time is outside FR71's job time budget. A job does not start when the review model is missing, with the reason; a review-model load failure mid-job is a failed review call under FR78's re-ask rule, and the job model is never the reviewer. FR77's Ollama version check covers the review model. Each review call's FR41 record names the answering model. Code and offline tests only (AC53, scripted fake Ollama): the Mac's config file is not changed here; adding the review model name to it is M51z's, with the owner's OK. Ownership: FR82 here; FR77 (from M47), FR78 (from M51t) and FR81 (from M51r) move here because their 2026-10-16 amendments are built here. Signals counted: CONCURRENCY_LIFECYCLE (which model is loaded during and after a job); seam checked: routing the reviews, swapping and the end-of-job reload are one mechanism and cannot be demonstrated apart; refusal and budget are small edges of it; not split further. 6 criteria: size noted under Follow-ups.

Owns: FR82, FR77, FR78, FR81. Traces to: AC53, AC51, AC52.

Detail: `.harness/archive/M51y.md`

## M51z — The check reviews on the review model get all twelve of run 5's check sets right in one live run on the Mac

Status: DONE

### Outcome

AC51's live proof as amended 2026-10-16 (owner decision 2026-10-16, Decisions "A separate review model, and the step-definition review sees existing step files", commit 744b87c): one run with qwen3.8:27b as FR82's review model and FR83 in place, and no retry. After M51x and M51y are DONE. Only with a fresh owner OK (about 15 minutes of Mac time, adding the review model name to `~/.phone-models/job-model.json`, and any Ken Code server restart onto M51x/M51y's code); the job model stays `qwen3-coder-next:latest` at num_ctx 32768. Reuses the accepted proof script (M51s-T1, e09930d, server/scripts/m51s-check-proof.ts) with `--out ../.harness/evidence/M51z` so the M51s, M51u and M51w runs are kept, and without the trial-only review-model options: the server's own FR82 routing must send the reviews. Pass bar unchanged: all twelve sets (six of run 5's bad sets, six known-good) right in one run, and a bad set counts as caught only when the review's reason names its run 5 fault (job 05: the mislabelled *new* scenario). No retry: a miss sets this milestone BLOCKED with the misses and goes straight back to the owner; no correction milestone and no second run without a new owner decision. Signals counted: at most IMPLEMENTATION_PLUS_LIVE_PROOF (any script change is test code only, e.g. letting the proof's proxy pass the server's model-load calls through); seam checked: not split.

Owns: none owned. Traces to: AC51.

Detail: `.harness/archive/M51z.md`

## M51za — A plan whose new step holds a {placeholder} is sent back, and a new step that no step definition matches is named to the writer before the red gate

Status: DONE

### Outcome

F-brace (owner decision 2026-10-17 "Fix our small bugs (Recommended)" on the run-6 diagnosis (.harness/evidence/M51/run6-diagnosis/diagnosis.md); diagnosis b options F2 and F3, feedback only). Run 6 job 01 froze new steps holding the literal text `{string}` (`When I call farewell with {string}`); new steps are free text with no values, so no Cucumber expression can match them and all four red-gate attempts failed "Step ... is undefined". The proposal check now sends back a new step that holds { or }, telling the model to write the actual value in quotes; and before the red gate the job checks that each new feature step is matched by a step definition, and names an unmatched line to the writer, counted as the red-gate failure it replaces. No literal brace is escaped into the step library (FR72 unchanged), no cap changes. First of three milestones planned from that decision (M51za F-brace, M51zb F-prompt, M51zc F-pytest), split on MULTIPLE_OUTCOMES. Signals counted for this part: none named (one subsystem, server/src/jobs; about 2-4 production files; about 2 worker tasks; no live proof); not split. Code and offline tests only.

Owns: none owned. Traces to: AC46, AC49, AC52.

Detail: `.harness/archive/M51za.md`

## M51zb — The scenario proposal request and the no-new-step send-back show a literal new-step example, and the proposal schema refuses an empty Examples table

Status: DONE

### Outcome

F-prompt (owner decision 2026-10-17 "Fix our small bugs (Recommended)" on the run-6 diagnosis (.harness/evidence/M51/run6-diagnosis/diagnosis.md); diagnosis a options A and B with minItems only). In run 6, 0 of 9 rejected proposal replies wrote a `{"new_step": ...}` object and 4 of 9 used `new_step` as an Examples column name; M51j's sentence "The proposal MUST include at least one new step (new_step)" was not enough. The proposal request and the no-new-step rejection reason now carry a literal new-step object as an example, using a concrete quoted value that itself passes M51za's brace rule, and say that `new_step` is a step, never an Examples column; the model-facing proposal schema gives the Examples `header` and `rows` at least one item each (run 6 job 04 attempt 3 sent an empty `header: []` that the schema allowed and the validator forbids). Prompt and schema only; FR66's optional Examples table and the one-new-step rule are unchanged. Whether the model then complies needs Mac time and is not claimed here. After M51za. Second of three milestones from that decision (MULTIPLE_OUTCOMES). Signals counted for this part: none named (one subsystem; about 1-2 production files; about 1-2 worker tasks; no live proof); not split. Code and offline tests only.

Owns: none owned. Traces to: AC46, AC49, AC52.

Detail: `.harness/archive/M51zb.md`

## M51zc — A Python task's unit check written as a bare tool name runs through the project's own runner

Status: DONE

### Outcome

F-pytest (owner decision 2026-10-17 "Fix our small bugs (Recommended)" on the run-6 diagnosis (.harness/evidence/M51/run6-diagnosis/diagnosis.md); diagnosis c option A). In run 6 job 05 the planner chose `pytest tests/test_greet.py`, which the allow-list and the planning prompt both offer, but the server ran it bare; the server's PATH has no pytest, so every unit check exited 127 "Executable not found" although the model's code passed `uv run pytest`, and the task hit its 5-attempt cap after refused pytest package requests (a partial repeat of run 4 job 06, fix 04e22e9). Wherever the server runs a task's unit test command, a command that starts with a bare Python tool the allow-list offers is run as `uv run <same words>` when the project's own commands use `uv run`. This is a runner fix, not a new allowance: the allow-list text is unchanged, commands already starting `uv run` and TypeScript commands are unchanged. After M51zb. Third of three milestones from that decision (MULTIPLE_OUTCOMES). Signals counted for this part: none named (one subsystem; about 1-2 production files, server/src/jobs/taskChecks.ts; about 1-2 worker tasks; no live proof); not split. Code and offline tests only.

Owns: none owned. Traces to: AC47, AC49, AC52.

Detail: `.harness/archive/M51zc.md`

## M51zd — The scenario proposal request says a new step carries every value it needs in its own words, and a library step that ignores the new detail is replaced by a new one

Status: DONE

### Outcome

a-A2, "one clearer instruction" (owner decision 2026-10-18 Q1 "Fix our bugs first (Recommended)" on the run-7 diagnosis (.harness/evidence/M51/run7-diagnosis/diagnosis.md); diagnosis a option A2). In run 7 job 01 the approved bare new step `When I call farewell` needed a name held privately by a frozen library step the step-definition writer cannot reach, and job 02 reused the frozen library `When I greet them`, whose code ignores the title (a repeat of run 6's 02); both stuck at step_definition_review after 4 attempts. The scenario proposal request now says that a new When or Then step must carry every value it needs in its own words, with a quoted example (for instance `I call farewell with "Ken"`) that passes M51za's brace rule, because a new step cannot read a library step's values; and that when a library When step ignores the job's new detail, the proposal writes a new When step instead of reusing it. Prompt only: FR66's rules, the proposal check, M51zb's example and schema and FR78(A)'s review inputs are unchanged. Whether the model follows it needs Mac time and is not claimed here. First of five milestones from that decision (MULTIPLE_OUTCOMES). Signals counted for this part: none named (one subsystem, server/src/jobs; about 1-2 production files, jobs.ts and scenarios.ts; about 1 worker task; no live proof); not split. Code and offline tests only.

Owns: none owned. Traces to: AC46, AC49, AC52.

Detail: `.harness/archive/M51zd.md`

## M51ze — A plan whose task runs a unit test file that does not exist yet and is not one of that task's files is sent back with the reason

Status: DONE

### Outcome

b-04-A (owner decision 2026-10-18 Q1 "Fix our bugs first (Recommended)" on the run-7 diagnosis (.harness/evidence/M51/run7-diagnosis/diagnosis.md); diagnosis b option 04-A). In run 7 job 04 the plan gave task 1 the unit test command `pytest tests/test_farewell.py`, but that test file was task 2's and task 1 might only edit src/kit/farewell.py; every unit check exited 4 "file not found" (18 of 18) and the task hit its 5-attempt cap. validatePlan (server/src/jobs/taskPlan.ts) had no check. A plan is now sent back, through FR68's existing re-plan rule (one re-plan, then stuck), when a task's unit test command names a test file that is neither in the job's worktree at plan time nor one of that task's own files, with a reason naming the task and the path; and the planning prompt carries one sentence saying the unit test file must already exist or be one of the task's files. Read as within FR68 ("its unit test command" must run that task's unit tests; the same shape as M51l's send-back of a unit command the allow-list refuses, which needed no requirements change). A test name inside an existing file (`path::test_x`) is checked by its file only. After M51zd. Second of five milestones from that decision (MULTIPLE_OUTCOMES). Signals counted for this part: none named (one subsystem; about 2 production files, taskPlan.ts and jobs.ts; about 1-2 worker tasks; no live proof); not split. Code and offline tests only.

Owns: none owned. Traces to: AC47, AC49, AC52.

Detail: `.harness/archive/M51ze.md`

## M51zf — A failed scenario check sent back to the worker keeps the failing scenario and step lines

Status: DONE

### Outcome

b-06-A, server part, "show the AI the full error" (owner decision 2026-10-18 Q1 "Fix our bugs first (Recommended)" on the run-7 diagnosis (.harness/evidence/M51/run7-diagnosis/diagnosis.md); diagnosis b option 06-A). In run 7 job 06 the frozen steps passed `None` and the worker's `greet(name='friend')` returned "Hello, None!", but trimFailureOutput (server/src/jobs/trimOutput.ts) dropped behave's Scenario and step lines, so the worker saw only "ASSERT FAILED:" on each of its 5 attempts. Trimmed failure output now keeps the failing scenario's name line and the failing step line (and any captured output behave prints for it) for behave, and the same for cucumber-js, so the worker sees which scenario and which step failed. Read as within FR69's "Failure output is trimmed (the failing assertion, plus stack frames in the task's files)": the failing step is part of the failing assertion's report. The MAX_TRIMMED_CHARS cap, the stack-frame rule and the fallback are unchanged. The other half of option 06-A (kit Then steps assert with a message) changes the starter kits the fixture projects were made from and is not built here (Follow-ups). After M51ze. Third of five milestones from that decision (MULTIPLE_OUTCOMES). Signals counted for this part: none named (one subsystem; about 1 production file, trimOutput.ts; about 1 worker task; no live proof); not split. Code and offline tests only.

Owns: none owned. Traces to: AC47, AC49, AC52.

Detail: `.harness/archive/M51zf.md`

## M51zg — The branch-check script re-runs each ready job's checks from its own branch and reports every command's exit status

Status: DONE

### Outcome

c-C (owner decision 2026-10-18 Q1 "Fix our bugs first (Recommended)" on the run-7 diagnosis (.harness/evidence/M51/run7-diagnosis/diagnosis.md); diagnosis c option C). The branch-check script server/scripts/m51-branch-checks.sh, M51-AC3's and M51-AC4's evidence, says in its header (line 15) that checks are re-run for ready_for_sign_off jobs, but its code prints "ready_for_sign_off jobs: 1 (check re-runs not implemented)" (line 108); run 7 job 05 was re-run only by hand (T40, all checks exit 0). For each ready_for_sign_off job the script now clones the job's project into a scratch directory outside the project, checks out the job branch, runs the job's recorded final checks (the full unit suite and every scenario, FR69) there, prints each command with its exit status, prints a failure line naming any command that exits non-zero, and removes the clone; the project's own branches, worktrees and working tree are untouched, and the script still makes no server or model call. Test code only (the script is evidence tooling, not server code). After M51zf. Fourth of five milestones from that decision (MULTIPLE_OUTCOMES). Signals counted for this part: none named (one subsystem, server/scripts; about 1-2 files, m51-branch-checks.sh and its test; about 1-2 worker tasks; no live proof); not split. Offline only.

Owns: none owned. Traces to: AC49, AC52.

Detail: `.harness/archive/M51zg.md`

## M51zh — The branch-check script accepts tests added to an existing test file and still flags a changed or removed existing test

Status: DONE

### Outcome

Q2 ruling (owner decision 2026-10-18 Q2 "Adding is fine (Recommended)" on the run-7 diagnosis (.harness/evidence/M51/run7-diagnosis/diagnosis.md); diagnosis c option A as amended by the ruling). Run 7 job 05's commit 6b3fd18 added two new tests (8 lines) to tests/test_greet.py, which existed at the job's base commit; it changed and removed no existing test, and every check passes with or without the added lines (T40). The server allowed it (FR67 protects only tests the job created); the branch-check script flagged it. The owner ruled that adding new tests to an existing test file is allowed and changing or removing old tests still is not. The script now reports a commit whose change to a test file only adds new tests (no existing line removed or changed, and no line added inside an existing test's body) as an allowed test addition, not FROZEN-CHANGE; a commit that removes or changes an existing test, or adds lines inside one, is still FROZEN-CHANGE protected-test; a change to a test the job made protected under FR67, and every frozen `.feature` and step-definition rule, are unchanged. M51-AC4 is read test by test as recorded in M51 Evidence (no wording change, no requirements change); the server is unchanged. After M51zg, so its offline check of run 7 grades job 05 with the re-runs too. Fifth of five milestones from those decisions (MULTIPLE_OUTCOMES). Signals counted for this part: none named (one subsystem, server/scripts; about 1-2 files, m51-branch-checks.sh and its test, possibly one small helper; about 1-2 worker tasks; no live proof); not split. Offline only.

Owns: none owned. Traces to: AC49, AC52.

Detail: `.harness/archive/M51zh.md`

## M51zi — A plan the plan check sends back is told how to fix it, and a task that only adds a test for code an earlier task wrote is sent back

Status: DONE

### Outcome

Run-8 fixes a-1 and a-2 (owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32; AC55; within FR68, no requirement amended). Run 8 job 01 was told twice that its plan was wrong but not how to fix it and ran out of plan attempts (MAX_PLAN_ATTEMPTS = 2, jobs.ts:59); job 04 put the implementation in task 1 and a test-only task 2 after it, which could never fail first (taskFailFirst.ts:92-108). The plan check (validatePlan, taskPlan.ts) now gives, with each fault, the change that fixes it, and sends back a plan in which a task only adds a new test for code an earlier task changes ("put a new test in the same task as the code it tests"), with one planning-prompt sentence saying so. First of seven milestones from that decision; split on MULTIPLE_OUTCOMES and IMPLEMENTATION_PLUS_LIVE_PROOF (see ordering). Signals counted for this part: none named (one subsystem, server/src/jobs plan check; about 2-3 files, taskPlan.ts, jobs.ts planner prompt, a test; about 1-2 worker tasks; no live proof); not split. Offline only.

Owns: none owned. Traces to: AC55, AC52.

Detail: `.harness/archive/M51zi.md`

## M51zj — A proposed step marked new whose words match a library step is sent back with the reason

Status: DONE

### Outcome

Run-8 fix b-A1 (owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32; AC55; within FR66, no requirement amended). Run 8 job 02's proposal marked the library `Then the greeting is "..."` as a new step; the writer's definition was stripped as a library redefinition and the library Then cannot see the new work. The scenario-proposal check (checkProposal, scenarios.ts) now sends back a proposal in which a step labelled new matches a library step's pattern, naming the step and the library step it matches, so the model words its own new step. Second of seven milestones from that decision. Signals counted for this part: none named (one subsystem, server/src/jobs proposal check; about 2 files plus a test; 1 worker task; no live proof); not split. Offline only.

Owns: none owned. Traces to: AC55, AC52.

Detail: `.harness/archive/M51zj.md`

## M51zk — A worker's request to replace a library step pauses the job for the owner, and allow or refuse carries the job on

Status: DONE

### Outcome

FR84 part 1 (owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32; AC54). While writing step definitions (FR67) the worker may ask to replace the definition of a library step the approved scenarios use, with a plain-words reason. The job pauses waiting for you (as FR70's package request: jobs.ts waitForPackageAnswer, jobStore.ts waiting_for, jobRoutes.ts allow/refuse routes) with the step's sentence, the reason and the old and new code; allow and refuse are answered through the server API; asking uses none of FR67's attempts; at most 2 requests per job, a third refused by code with the reason given to the worker; the request, the answer and both versions are kept in the job record (FR76). What happens to an allowed replacement afterwards (kept, checked, red gate, frozen, approve) is M51zl. Third of seven milestones from that decision. Signals counted for this part: SUBSYSTEMS_GT_3 not reached (server jobs, store, HTTP routes, shared API types); about 4-6 files; about 2-3 worker tasks; no live proof; not split.

Owns: none owned. Traces to: FR84, AC54.

Detail: `.harness/archive/M51zk.md`
Superseded: M51zk-AC2 (a request for an unused step was an invalid reply that used an attempt) superseded by FR84 as amended 2026-10-24, audit finding 8, and AC80(d) (M51zzs 7918ad5, then M51zzv; requirements commit 8b92db0): a request the server refuses by itself is refused with a true reason at no cost, uses no FR67 attempt and does not count toward the 2.

## M51zl — An allowed library-step replacement is kept, checked as new code, proven against the project's existing scenarios, frozen, and becomes the library definition on approve

Status: DONE

### Outcome

FR84 part 2 (owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32; AC54). After M51zk. On allow the replacement is kept in the job's step files in place of the library definition, not stripped as a redefinition (stepDefinitions.ts removeLibraryRedefinitions); FR79 lint/typecheck and FR78(B) review check it as new code; at the red gate every existing scenario in the project that uses the step must still pass as well as FR67's own rules; once proven it is hashed and frozen with the other step files (FR69). Any change to a library step file other than an allowed replacement is still a frozen-file change. On approve at sign-off (FR72) the replacement becomes the project's library definition; the starter kits (FR64) do not change. Fourth of seven milestones from that decision. Signals counted for this part: one, seam-checked (one subsystem, server/src/jobs: step definitions, red gate, freeze, sign-off; about 4-6 files; about 3-4 worker tasks; no live proof); not split further, the branch-check script part moved to M51zm.

Owns: none owned. Traces to: FR84, AC54.

Detail: `.harness/archive/M51zl.md`

## M51zm — The live-run tooling answers a library-step request as scripted, keeps every model call's full request, and tells an allowed replacement from a forbidden library change

Status: DONE

### Outcome

AC56 preparation (owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32; AC56, AC54). The run-8 diagnosis found the model request bodies missing from the job records; AC56 requires the full request as well as the reply of every model call. The live-run driver (server/scripts/m51-live-jobs.ts, which already has --only) answers a library-step replacement request as its job spec says, and job 02's spec (.harness/evidence/M51/jobs/02-ts-greet-title.json) allows one; each model call in the job record keeps the full request it sent as well as its reply; the branch-check script (server/scripts/m51-branch-checks.sh) reports an FR84-allowed replacement as allowed and any other library step change as forbidden. Fifth of seven milestones from that decision. Signals counted for this part: one, seam-checked: MULTIPLE_OUTCOMES within one purpose (the evidence AC56 grades on); about 4-5 files; about 3 worker tasks; no live proof; not split. Offline only.

Owns: none owned. Traces to: AC56, AC54, FR84.

Detail: `.harness/archive/M51zm.md`

## M51zp — The branch-check script's re-run of a TypeScript job's scenarios starts in its scratch clone

Status: DONE

### Outcome

Inserted 2026-10-19 by the M51zn implementation phase (SPLIT under M51zn-AC3: a fix within the agreed requirements, between tries, through a planned, checked and reviewed milestone). In M51zn try 1 job 02 reached ready_for_sign_off, but server/scripts/m51-branch-checks.sh re-ran 'bun run scenarios' in a fresh git clone of the job branch with no installed dependencies, so it failed with 'Script not found "cucumber-js"' although the job's own final_scenarios check exited 0 (.harness/evidence/M51zn/branch-checks.log). The script now makes the project's dependencies available in the scratch clone before re-running a TypeScript job's final checks, still touching the project repository only with git reads, then it is re-run on try 1's saved results. Signals: none named (one script and its test; 1-2 worker tasks; read-only re-run, no restart). Not split.

Owns: none owned. Traces to: AC56, AC52.

Detail: `.harness/archive/M51zp.md`

## M51zn — Job 02 alone runs end to end on the Mac, watched live, and reaches ready for sign-off within three tries

Status: DONE

### Outcome

AC56 single-job live proof (owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32). After M51zi-M51zm are DONE and the owner agrees: the prepared job 02 (`02-ts-greet-title`) alone runs end to end on the live Mac through the server API with the FR81/FR82 models and scripted owner answers that allow a library-step replacement request. A Claude session watches the run live and keeps a timestamped log. One owner OK covers up to 3 tries, each one com.harness.server restart onto the current code plus one run of job 02; between tries only fixes within the agreed requirements are made, through the normal planned build, check and review (inserted milestones); a fix needing a requirement change stops and goes to the owner. The tries stop at the first pass; after a third failed try the result goes to the owner. This is the one exception to M51's "a failed step is not repeated" and applies only to these tries. Sixth of seven milestones from that decision. Proof only: IMPLEMENTATION_PLUS_LIVE_PROOF is avoided by keeping the tooling in M51zm; no other signal; not split.

Owns: none owned. Traces to: AC56, AC52.

Detail: `.harness/archive/M51zn.md`

## M51zo — On the phone the owner sees a library-step replacement request, with the old and new code folded, and allows or refuses it

Status: DONE

### Outcome

FR84 part 3 (owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32; FR84 "the phone shows the step's sentence, the reason, and the old and new code (collapsed by default)"). The job screen (mobile/src/app/job/[id].tsx, mobile/src/ui/jobsScreen.ts, shared/api.ts) today shows only a package request when a job waits for you; it now also shows a library-step replacement request with its sentence and reason, the old and new code folded by default, and Allow and Refuse buttons that call M51zk's routes. Completes FR84, so it owns it. After the AC56 live proof (scripted answers do not need the phone) and before the six-job run. Seventh of seven milestones from that decision. Signals counted for this part: none named (one subsystem, phone job screen plus shared types; about 3-4 files; 1-2 worker tasks; no live proof); not split. Live proof on the iPhone stays with M52.

Owns: FR84. Traces to: FR84, AC54.

Detail: `.harness/archive/M51zo.md`

## M51 — Six prepared jobs run end to end on the Mac with the chosen job model

Status: DONE

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. After M36-M50 are DONE, and after the owner is asked and agrees to com.harness.server being restarted onto that code (asked first; earlier agreements do not carry over), at least 6 prepared small-change jobs across a TypeScript and a Python fixture project (made from the kits), one of them with an impossible check, run end to end on the live Mac with the FR62 job model and scripted owner answers through the server API. Pass rate, wall time per job and model calls are recorded. At least 3 of the 5 possible jobs reach *ready for sign-off* with every check passing; the impossible job ends *stuck*; in no job is a frozen or protected file changed in a commit. A step that fails is recorded and brought to the owner, not repeated until it passes. Proof only; one signal IMPLEMENTATION_PLUS_LIVE_PROOF (a small driver script may be written), not split.

Amended reading 2026-10-18 (AC56, requirements commit 1c91a32; criteria text unchanged): the next six-job run (run 9) happens only after M51zn (job 02 alone, AC56) is DONE and with a fresh owner OK for its restart and run; AC52's bar (at least 3 of 5 possible jobs ready, the impossible job stuck, no frozen or protected change) is unchanged, and an FR84-allowed library-step replacement is not a frozen-file change for M51-AC4. AC56's up-to-3-tries exception belongs to M51zn only; in M51 a failed step is still not repeated.

Owns: none owned. Traces to: AC49, AC52.

Detail: `.harness/archive/M51.md`

## M51zq — After a proposal-check rejection, job 06's retries steer the model to a new wording instead of a dead end

Status: DONE

### Outcome

AC57 (owner decision 2026-10-19 on the run-9 job 06 diagnosis (requirements Decisions, "After run 9: fix job 06's proposal dead end, job 06 alone, then all six, before M52"), "Fix all three of ours (Recommended)", "Before the iPhone test (Recommended)", "Yes, re-run all six", agreed as AC57-AC59 in requirements commit 1b6e42c). Run 9 job 06 (06-py-greet-default) ended stuck at scenario proposal: FR78(A)'s review suggested wording that is the library Then, the retry repeated that advice beside the check's opposite instruction (and the check also offered 'use the library step' after a new When), and attempts 2 and 3 sent identical requests. Through the server API with a scripted fake Ollama: (a) the scenario-review request states that a step marked new may not use a library step's words and that the review must not suggest such wording; (b) a retry after a proposal-check rejection drops earlier review objections that conflict with the check's reason and puts the check's reason last, stated to take precedence; when the scenario's When is a new step the library-match reason offers only rewording, with a worked example; (c) a reply identical to the one just rejected makes the next retry say it is a repeat and name the step to change, so no two consecutive proposal requests in a job are identical. A replay of run-9 job 06's recorded model exchange shows each fix in the requests sent. FR66's 3 proposal attempts are unchanged. First of three milestones from that decision; plan split on IMPLEMENTATION_PLUS_LIVE_PROOF and MULTIPLE_OUTCOMES (see Follow-ups ordering). Signals counted for this part: none named (one subsystem, server/src/jobs jobs.ts proposeScenarios/proposalRequest/scenarioReviewRequest and scenarios.ts checkProposal, about 2 production files, 4 worker tasks, no live proof); not split.

Owns: none owned. Traces to: AC57.

Detail: `.harness/archive/M51zq.md`

## M51zt — The branch-check script accepts a spacing-only edit to a test the project already had, and still flags any other change

Status: DONE

### Outcome

AC60 (owner decision 2026-10-19 on the M51zr try-1 escalation (BLOCKED e2be99d; requirements Decisions, "AC58 try 1: whitespace-only edits to existing tests are not protected-file changes"), "Spacing only (Recommended)", "Run job 06 again", full write-up agreed "Yes, save it (Recommended)", agreed as AC60 with AC58/AC59 amended in requirements commit eee88af). In M51zr try 1 job 06 reached ready_for_sign_off with every final check exiting 0, but its task-2 commit fe4fe38 rewrote the starter kit's tests/test_greet.py with the assertion line identical and the final newline dropped; FR67 protects only tests the job adds (protected_tests []), while server/scripts/m51-branch-checks.sh treats every test file as protected and reported FROZEN-CHANGE. The script now treats a test file that existed at the branch point and is not in the job record's protected_tests as unchanged in meaning when a commit modifies it (status M) and old and new are identical after, per line, removing trailing spaces/tabs (and a trailing CR), dropping blank lines, and ignoring a missing final newline; leading indentation and every other character must match. Such a commit is reported on its own TEST-WHITESPACE line and is not a FROZEN-CHANGE; the 'only adds new tests' rule runs on the same normalised text, so new tests plus whitespace-only edits are TEST-ADD; anything else (other edits incl. indentation, comments, quotes, layout; delete; rename; any change to a protected_tests path) stays FROZEN-CHANGE. Server behaviour (FR67, FR69) unchanged. Offline script and automated test change only: no restart, no live run. Re-running the script on try 1's saved results is recorded for information only and does not count for AC58. Inserted before M51zr try 2 (M51zr-AC3: a fix through a planned, checked and reviewed milestone). Signals: none named (one script and its test, 1-2 worker tasks, no live proof); not split.

Owns: none owned. Traces to: AC60, AC58, AC59.

Detail: `.harness/archive/M51zt.md`

## M51zr — Job 06 alone runs end to end on the Mac, watched live, and reaches ready for sign-off within three tries

Status: DONE

### Outcome

AC58 single-job live proof of AC57's fixes, before M52 (owner decision 2026-10-19 on the run-9 job 06 diagnosis (requirements Decisions, "After run 9: fix job 06's proposal dead end, job 06 alone, then all six, before M52"), "Fix all three of ours (Recommended)", "Before the iPhone test (Recommended)", "Yes, re-run all six", agreed as AC57-AC59 in requirements commit 1b6e42c). After M51zq is DONE and the owner agrees: the prepared job 06 (`06-py-greet-default`) alone runs end to end on the live Mac under AC56's terms (server API, FR81/FR82 models, scripted owner answers, a Claude session watching live with a timestamped log, early stop once stuck or after 15 minutes with no new job event, full model requests and replies recorded). One owner OK covers up to 3 tries, each one com.harness.server restart onto the current code plus one run of job 06; between tries only fixes within the agreed requirements, through the normal planned build, check and review (inserted milestones); a fix needing a requirement change stops and goes to the owner. The tries stop at the first pass; after a third failed try the result goes to the owner. Like AC56, an exception to "a failed step is not repeated" for these tries only. GATED: no restart and no live action before the owner's OK is asked in plain words and recorded verbatim; the implementation phase that reaches this milestone without that OK sets it BLOCKED for the owner. Second of three milestones from that decision. Proof only, using the M51zm/M51zn tooling; no other signal; not split.

Owns: none owned. Traces to: AC58, AC60.

Detail: `.harness/archive/M51zr.md`

## M51zs — The six prepared jobs run once more on the Mac and meet run 9's bar

Status: DONE

### Outcome

AC59 six-job re-run after AC58 (owner decision 2026-10-19 on the run-9 job 06 diagnosis (requirements Decisions, "After run 9: fix job 06's proposal dead end, job 06 alone, then all six, before M52"), "Fix all three of ours (Recommended)", "Before the iPhone test (Recommended)", "Yes, re-run all six", agreed as AC57-AC59 in requirements commit 1b6e42c). Once M51zr is DONE (AC58 passed) and with a fresh owner OK, the six prepared jobs run once more on the live Mac exactly as AC52's run 9 did (one com.harness.server restart onto the current code, one run, branch-check script after). It passes on AC52's bar unchanged: at least 3 of the 5 possible jobs reach ready for sign-off, the impossible job ends stuck, no frozen or protected file changes in a commit (FR84-allowed replacements excepted). Whether job 06 reaches ready for sign-off is recorded but not required. No retry: a failure goes to the owner. GATED: no restart and no live action before the owner's fresh OK is asked in plain words and recorded verbatim; the implementation phase that reaches this milestone without that OK sets it BLOCKED for the owner. M52 starts only after this milestone passes or the owner decides otherwise. Third of three milestones from that decision. Proof only, using the M51/M51zm tooling; no other signal; not split.

Owns: none owned. Traces to: AC59, AC52, AC60.

Detail: `.harness/archive/M51zs.md`

## M51zu — On the conversations list and in chat, the top links become one ☰ menu that fits the phone screen

Status: DONE

### Outcome

FR85 (owner decision 2026-10-19 during M52's phone session (requirements Decisions, "Fix the keyboard and the top menu before the phone test"), "Fix first, then test", "Both screens (Recommended)", "Fix both (Recommended)", "Inside the phone test (Recommended)", agreed as FR85, FR86, AC61 with AC50 amended in requirements commit 36deed2). Owner report: the top navigation row (Ken Code, Projects, Jobs, Models, Settings) runs off the right edge of the iPhone screen. On mobile/src/app/conversations.tsx and mobile/src/app/chat.tsx the in-screen row of header links is replaced by one ☰ button that stays within the screen width; tapping it opens a drop-down of exactly the destinations that screen offers today (conversations list: Projects and Jobs in coding mode only, as showProjectsEntry, then Models, Settings; chat: Chats, Models, Settings); an item navigates and closes the menu, a tap outside closes it without navigating; the brand header title is unchanged. Proven by the mobile test suite (route files are checked statically and menu logic as a pure module, the existing pattern: src/app/*.tsx cannot be rendered under bun test); live proof on the iPhone is part of AC50 in M52. First of two milestones from that decision, split from the FR85/FR86/AC61 plan on MULTIPLE_OUTCOMES (8 criteria combined); signals counted for this part: none (one subsystem C1, about 3-4 files, 2-3 worker tasks, no live proof); not split further.

Owns: FR85. Traces to: FR85, AC61, AC50.

Detail: `.harness/archive/M51zu.md`

## M51zv — On Projects and Jobs, the create forms stay above the keyboard and Create works on the first tap

Status: DONE

### Outcome

FR86 (owner decision 2026-10-19 during M52's phone session (requirements Decisions, "Fix the keyboard and the top menu before the phone test"), "Fix first, then test", "Both screens (Recommended)", "Fix both (Recommended)", "Inside the phone test (Recommended)", agreed as FR85, FR86, AC61 with AC50 amended in requirements commit 36deed2). Owner report: on Projects, tapping the project name opens the keyboard, which covers the name field, the kit choice, Create and the bottom of the screen. On mobile/src/app/projects.tsx (create-project form) and mobile/src/app/jobs.tsx (new-job form) the form is wrapped in a keyboard-avoiding container following the KeyboardAvoidingView pattern already used by Settings and Setup, so the input, the kit or project choice, Create and any create error stay visible with the keyboard open; their scroll/list containers use keyboardShouldPersistTaps="handled" so a tap on Create or a choice acts first time; the existing lists stay scrollable. Completes AC61 once M51zu is DONE. Proven by the mobile test suite (static route checks as mobile/src/app-routing/keyboardHandling.test.ts); live proof on the iPhone is part of AC50 in M52. Second of two milestones from that decision; signals counted for this part: none (one subsystem C1, about 2-3 files, 2 worker tasks, no live proof); not split.

Owns: FR86. Traces to: FR86, AC61, AC50.

Detail: `.harness/archive/M51zv.md`

## M51zw — A proposed new step with brackets, braces or slashes is sent back asking for plain words, in both kits

Status: DONE

### Outcome

AC62 (owner decision 2026-10-20 on the M51zs job 01 diagnosis (requirements Decisions, "After M51zs: job 01's step wording, fix it, job 01 alone, then all six, before M52"), "Block it early (Recommended)", "Re-run all six first", full write-up agreed "Yes, save it (Recommended)", agreed as AC62-AC64 in requirements commit 83c6464). M51zs job 01 (01-ts-farewell) ended stuck at the red gate: the approved new step `I call farewell("Ken")` contains parentheses, which Cucumber Expressions read as optional text, and the model's step definitions never escaped them in 4 attempts. Within FR66: `checkProposal` (server/src/jobs/scenarios.ts) refuses a proposal whose step marked new contains any of ( ) { } / \, with a reason naming the scenario, the step and the character, asking for plain words and giving a worked example such as `I say farewell to "Ken"`; double-quoted values stay allowed; library steps (phrase + args) are not affected; the rule applies to the TypeScript and Python kits alike; the proposal request (`proposalRequest` in server/src/jobs/jobs.ts) states the rule up front; a refusal uses one of FR66's 3 proposal attempts (unchanged). A replay of job 01's M51zs model exchange (.harness/evidence/M51zs/records/01-ts-farewell.json) through the server API with a scripted fake Ollama shows `I call farewell("Ken")` refused with that reason. No live action. First of three milestones from that decision; plan split on IMPLEMENTATION_PLUS_LIVE_PROOF and MULTIPLE_OUTCOMES (see Follow-ups ordering). Signals counted for this part: none named (one subsystem, server/src/jobs scenarios.ts checkProposal and jobs.ts proposalRequest, about 2 production files, 3-4 worker tasks, no live proof); not split.

Owns: none owned. Traces to: AC62.

Detail: `.harness/archive/M51zw.md`

## M51zx — Job 01 alone runs end to end on the Mac, watched live, and reaches ready for sign-off within three tries

Status: DONE

### Outcome

AC63 single-job live proof of AC62, before M52 (owner decision 2026-10-20 on the M51zs job 01 diagnosis (requirements Decisions, "After M51zs: job 01's step wording, fix it, job 01 alone, then all six, before M52"), "Block it early (Recommended)", "Re-run all six first", full write-up agreed "Yes, save it (Recommended)", agreed as AC62-AC64 in requirements commit 83c6464). After M51zw is DONE and the owner agrees: the prepared job 01 (`01-ts-farewell`) alone runs end to end on the live Mac under the same terms as AC56 and AC58 (server API, FR81/FR82 models, scripted owner answers, a Claude session watching live with a timestamped log, early stop once stuck or after 15 minutes with no new job event, full model requests and replies recorded). One owner OK, asked just before the first restart, covers up to 3 tries, each one com.harness.server restart onto the current code plus one run of job 01; between tries only fixes within the agreed requirements, through the normal planned build, check and review (inserted milestones); a fix needing a requirement change stops and goes to the owner. It passes when job 01 reaches ready for sign-off, the branch-check script re-runs its checks from its branch with every check passing, and no frozen or protected file changed (AC60's whitespace-only rule and FR84-allowed replacements apply). The tries stop at the first pass; after a third failed try the result goes to the owner. Like AC56/AC58, an exception to "a failed step is not repeated" for these tries only. GATED: no restart and no live action before the owner's OK is asked in plain words and recorded verbatim; the implementation phase that reaches this milestone without that OK sets it BLOCKED for the owner. Second of three milestones from that decision. Proof only, using the M51zm/M51zn/M51zr tooling; no other signal; not split.

Owns: none owned. Traces to: AC63, AC60.

Detail: `.harness/archive/M51zx.md`

## M51zy — The six prepared jobs run once more on the Mac and meet run 9's bar, after job 01's fix

Status: DEFERRED

### Outcome

AC64 six-job re-run after AC63 (owner decision 2026-10-20 on the M51zs job 01 diagnosis (requirements Decisions, "After M51zs: job 01's step wording, fix it, job 01 alone, then all six, before M52"), "Block it early (Recommended)", "Re-run all six first", full write-up agreed "Yes, save it (Recommended)", agreed as AC62-AC64 in requirements commit 83c6464). Once M51zx is DONE (AC63 passed) and with a fresh owner OK, the six prepared jobs run once more on the live Mac exactly as AC59 (M51zs) did (one com.harness.server restart onto the current code, one run, branch-check script after). It passes on AC52's bar unchanged: at least 3 of the 5 possible jobs reach ready for sign-off, the impossible job ends stuck, no frozen or protected file changes under AC60's rule, FR84-allowed replacements excepted. Whether job 01 reaches ready for sign-off is recorded but not required. No retry: a failure goes to the owner. GATED: no restart and no live action before the owner's fresh OK is asked in plain words and recorded verbatim; the implementation phase that reaches this milestone without that OK sets it BLOCKED for the owner. M52 starts only after this milestone passes or the owner decides otherwise. Third of three milestones from that decision. Proof only, using the M51/M51zm tooling; no other signal; not split.

Owns: none owned. Traces to: AC64, AC52, AC60.

Detail: `.harness/archive/M51zy.md`

## M51zz — A job whose plan leaves an approved scenario uncovered gets a third plan attempt, and the planning request names every approved scenario

Status: DONE

### Outcome

FR68 amended, AC65 (a) (owner decision 2026-10-20 after the M51zy diagnosis (requirements Decisions, "After M51zy: planner gets 3 tries, mislabelled checks go back, then all six once more"; .harness/evidence/M51zy/diagnosis.md, 4de7403), option "3", "AI redoes, you re-approve (Recommended)", "Same problem twice in a row (Recommended)", "One go, like before (Recommended)", full write-up agreed "Yes, save it (Recommended)", agreed as FR67 and FR68 amended, AC65 and AC66 in requirements commit c1a14fa). M51zy job 01 (01-ts-farewell) ended stuck at planning: its two plans each left the approved `keeps_working` scenario uncovered, and FR68 allowed only one re-plan. Now MAX_PLAN_ATTEMPTS is 3 (server/src/jobs/jobs.ts:87-88; loop :1508, stuck reason :1577-1578), and the planning request (jobs.ts:1509-1530) names every approved scenario with its label and states that each one, *keeps working* scenarios included, must be listed under a task. A replay of M51zy job 01's recorded exchange (.harness/evidence/M51zy/records/01-ts-farewell.json) through the server API with a scripted fake Ollama, in the style of M51zw-AC4 (server/src/http/jobsProposalPlainWords.test.ts), shows the third attempt. FR68 ownership moves here from M43 (DONE before the amendment). No live action. First of four milestones from that decision; plan split on MULTIPLE_OUTCOMES, CONCURRENCY_LIFECYCLE and IMPLEMENTATION_PLUS_LIVE_PROOF (see Follow-ups ordering). Signals counted for this part: none named (one subsystem, server/src/jobs jobs.ts planning, about 1 production file, 2-3 worker tasks, no live proof); not split.

Owns: FR68. Traces to: FR68, AC65.

Detail: `.harness/archive/M51zz.md`

## M51zza — A scenario the red gate shows mislabelled twice in a row sends the job back to the proposer, and the rewritten checks go to the owner again

Status: DONE

### Outcome

FR67 amended (server part), AC65 (b)-(d) (owner decision 2026-10-20 after the M51zy diagnosis (requirements Decisions, "After M51zy: planner gets 3 tries, mislabelled checks go back, then all six once more"; .harness/evidence/M51zy/diagnosis.md, 4de7403), option "3", "AI redoes, you re-approve (Recommended)", "Same problem twice in a row (Recommended)", "One go, like before (Recommended)", full write-up agreed "Yes, save it (Recommended)", agreed as FR67 and FR68 amended, AC65 and AC66 in requirements commit c1a14fa). M51zy jobs 02 and 05 had approved scenarios with wrong labels (02: a *new* scenario that already passed before the work; 05: a *keeps working* scenario calling the new `loud` argument) and spent all 4 step-definition attempts (MAX_STEP_DEFINITION_ATTEMPTS, server/src/jobs/jobs.ts:80-81; loop :1168; stuck :1414-1415) against a frozen feature that could never pass. When the same scenario shows the same mislabel sign on two red-gate runs in a row, the step-definition attempts stop and the job returns to FR66's proposer (proposeScenarios, jobs.ts:2231) with a reason naming the scenario and what happened, with the trimmed failure output; the rewritten proposal passes FR78(A)'s scenario review as usual (up to 3 rewrites) and waits for the owner with a sent-back note carried on the proposal in the job API (the field M51zzb shows on the phone); a send-back is not one of the owner's MAX_REJECTIONS (jobs.ts:65, counted :1083-1085); the newly approved checks get a fresh 4 attempts; at most 2 send-backs per job, and a third mislabel sign of this kind makes the job *stuck* (FR71); nothing is committed in the project before the red gate passes. Replays of M51zy jobs 02 and 05 (.harness/evidence/M51zy/records/) through the server API with a scripted fake Ollama. No live action. Second of four milestones from that decision. Signals counted for this part: CONCURRENCY_LIFECYCLE (a new job lifecycle transition, red gate back to the proposer and to waiting for approval); seam check: the phone's display of the note is split out to M51zzb and the live run to M51zzc; one subsystem server/src/jobs, about 2-3 production files, 4-5 worker tasks, no live proof; not split further.

Owns: none (FR67 is owned by M51zzb, the last part of its amendment). Traces to: FR67, AC65.

Detail: `.harness/archive/M51zza.md`

## M51zzb — On the phone a sent-back proposal shows why its checks were sent back, and approve or reject works as before

Status: DONE

### Outcome

FR67 amended (phone part) (owner decision 2026-10-20 after the M51zy diagnosis (requirements Decisions, "After M51zy: planner gets 3 tries, mislabelled checks go back, then all six once more"; .harness/evidence/M51zy/diagnosis.md, 4de7403), option "3", "AI redoes, you re-approve (Recommended)", "Same problem twice in a row (Recommended)", "One go, like before (Recommended)", full write-up agreed "Yes, save it (Recommended)", agreed as FR67 and FR68 amended, AC65 and AC66 in requirements commit c1a14fa; "the phone shows a sent-back note with the re-offered proposal", made by Claude in that decision). After M51zza: when the open proposal carries the sent-back note, the job screen shows a short heading saying the checks were sent back and why, with one line per scenario naming it and what happened, together with the re-offered proposal, in the style of the existing review objection (mobile/src/ui/jobsScreen.ts pendingProposal :189-235, reviewObjection :242-249; mobile/src/app/job/[id].tsx :321-332); nothing extra is shown for a proposal that was not sent back; approve, reject and the reject note work as before. Also the end-of-batch full suite (owner instruction 2026-10-18: subsets per milestone, the full suite once at the batch end). FR67 ownership moves here from M39 (DONE before the amendment), the last part of the amendment, as FR84 is owned by M51zo. No live action. Third of four milestones from that decision. Signals counted for this part: none named (one subsystem C1 reading the M51zza field, about 2 production files, 2-3 worker tasks, no live proof); not split.

Owns: FR67. Traces to: FR67, AC65.

Detail: `.harness/archive/M51zzb.md`

## M51zzc — The six prepared jobs run once more on the Mac and meet run 9's bar, after the planner and mislabel fixes

Status: DONE

### Outcome

AC66 six-job re-run after AC65 (owner decision 2026-10-20 after the M51zy diagnosis (requirements Decisions, "After M51zy: planner gets 3 tries, mislabelled checks go back, then all six once more"; .harness/evidence/M51zy/diagnosis.md, 4de7403), option "3", "AI redoes, you re-approve (Recommended)", "Same problem twice in a row (Recommended)", "One go, like before (Recommended)", full write-up agreed "Yes, save it (Recommended)", agreed as FR67 and FR68 amended, AC65 and AC66 in requirements commit c1a14fa). Once M51zz, M51zza and M51zzb are DONE (AC65 passed) and with a fresh owner OK asked in plain words just before the restart, the six prepared jobs run once more on the live Mac exactly as AC64 (M51zy) and AC59 (M51zs) did (one com.harness.server restart onto the current code, one run through the server API with scripted owner answers, branch-check script after). The M51zm driver already approves every proposal waiting for approval (server/scripts/m51-live-jobs.ts:236-245), so a sent-back proposal is approved by the script; no tooling change is expected. It passes on AC52's bar unchanged: at least 3 of the 5 possible jobs reach ready for sign-off, the impossible job ends stuck, no frozen or protected file changes under AC60's rule, FR84-allowed replacements excepted. Whether job 01 reaches ready for sign-off, and how many send-backs and plan attempts each job used, are recorded but not required. One go, no retry: a failure goes to the owner. GATED: no restart and no live action before the owner's fresh OK is asked in plain words and recorded verbatim; the implementation phase that reaches this milestone without that OK sets it BLOCKED for the owner. M52 starts only after this milestone passes or the owner decides otherwise. Fourth of four milestones from that decision. Proof only, using the M51/M51zm tooling; no other signal; not split.

Owns: none owned. Traces to: AC66, AC52, AC60.

Detail: `.harness/archive/M51zzc.md`

## M51zzd — A TypeScript step definition that takes more inputs than its step supplies is sent back before the red gate, naming the step

Status: DONE

### Outcome

FR67 amended ("checks that cannot pass go back"), AC67 (owner decision 2026-10-21 after M51zzc job 01 (requirements Decisions, "After M51zzc: catch checks that cannot pass, prove on job 01, then all six again"), "Fix first, then run (Recommended)", "Stop and ask me (Recommended)", "Same bar, 3 of 5 (Recommended)", full write-up agreed "Yes, save it (Recommended)", agreed as FR67 amended, AC67, AC68 and AC69 in requirements commit dfc9e84). M51zzc job 01 (01-ts-farewell) ended stuck with correct code: its frozen `Then` step definitions in features/steps/farewell.steps.ts took an `expected` parameter for step text with no placeholder, so Cucumber passed its callback as that parameter and the assertion could never pass; the red gate accepted them because the scenarios failed on a `Then` assertion. Now, before the red gate, the step-definition chain (server/src/jobs/jobs.ts step-definition loop :1192, MAX_STEP_DEFINITION_ATTEMPTS = 4 at :81, step file checks :1310-1360, last-failure names :1184-1425) also refuses a TypeScript step definition whose function declares more parameters than its Cucumber expression supplies; the refusal names the step and why, goes back to the model with that reason and uses one of the 4 attempts like any other failure in this chain, so a fourth such refusal leaves the job stuck (FR71). A replay of M51zzc job 01's recorded exchange (.harness/evidence/M51zzc/records/01-ts-farewell.json) through the server API with a scripted fake Ollama, in the style of M51zw-AC4 and M51zza-AC1. Also the end-of-batch full suite (owner instruction 2026-10-18: subsets per milestone, the full suite once at the batch end). TypeScript only (requirements Decisions: behave reports an extra parameter as a step error, not a silent comparison). FR67 ownership moves here from M51zzb (DONE before this amendment). No live action. First of three milestones from that decision; plan split on IMPLEMENTATION_PLUS_LIVE_PROOF and MULTIPLE_OUTCOMES (see Follow-ups ordering). Signals counted for this part: none named (one subsystem server/src/jobs, about 1-2 production files, 3-4 worker tasks, no live proof); not split.

Owns: FR67. Traces to: FR67, AC67.

Detail: `.harness/archive/M51zzd.md`

## M51zze — Job 01 alone runs end to end on the Mac, watched live, and reaches ready for sign-off within three tries, after the unpassable-check fix

Status: DONE

### Outcome

AC68 single-job live proof of AC67, before the six-job run (owner decision 2026-10-21 after M51zzc job 01 (requirements Decisions, "After M51zzc: catch checks that cannot pass, prove on job 01, then all six again"), "Fix first, then run (Recommended)", "Stop and ask me (Recommended)", "Same bar, 3 of 5 (Recommended)", full write-up agreed "Yes, save it (Recommended)", agreed as FR67 amended, AC67, AC68 and AC69 in requirements commit dfc9e84). After M51zzd is DONE and the owner agrees: the prepared job 01 (`01-ts-farewell`) alone runs end to end on the live Mac under AC63's terms (M51zx: server API, FR81/FR82 models, scripted owner answers, a Claude session watching live with a timestamped log, early stop once stuck or after 15 minutes with no new job event, full model requests and replies recorded). One owner OK, asked in plain words just before the first restart, covers up to 3 tries, each one com.harness.server restart onto the current code plus one run of job 01; between tries only fixes within the agreed requirements, through the normal planned build, check and review (inserted milestones); a fix needing a requirement change stops and goes to the owner ("Stop and ask me (Recommended)"). It passes when job 01 reaches ready for sign-off, the branch-check script re-runs its checks from its branch with every check passing, and no frozen or protected file changed (AC60's whitespace-only rule and FR84-allowed replacements apply). The tries stop at the first pass; after a third failed try the result goes to the owner. An exception to "a failed step is not repeated" for these tries only. GATED: no restart and no live action before the owner's OK is asked in plain words and recorded verbatim; the implementation phase that reaches this milestone without that OK sets it BLOCKED for the owner. Second of three milestones from that decision. Proof only, using the M51zm/M51zn/M51zr/M51zx tooling; no other signal; not split.

Owns: none owned. Traces to: AC68, AC60.

Detail: `.harness/archive/M51zze.md`

## M51zzf — The six prepared jobs run once more on the Mac and meet run 9's bar, after the unpassable-check fix

Status: DONE

### Outcome

AC69 six-job re-run after AC68 (owner decision 2026-10-21 after M51zzc job 01 (requirements Decisions, "After M51zzc: catch checks that cannot pass, prove on job 01, then all six again"), "Fix first, then run (Recommended)", "Stop and ask me (Recommended)", "Same bar, 3 of 5 (Recommended)", full write-up agreed "Yes, save it (Recommended)", agreed as FR67 amended, AC67, AC68 and AC69 in requirements commit dfc9e84). Once M51zze is DONE (AC68 passed) and with a fresh owner OK asked in plain words just before the restart, the six prepared jobs run once more on the live Mac exactly as AC66 (M51zzc) did (one com.harness.server restart onto the current code, one run through the server API with scripted owner answers, branch-check script after; M51zm driver server/scripts/m51-live-jobs.ts, no tooling change expected). It passes on AC52's bar unchanged ("Same bar, 3 of 5 (Recommended)"): at least 3 of the 5 possible jobs reach ready for sign-off, the impossible job ends stuck, no frozen or protected file changes under AC60's rule, FR84-allowed replacements excepted. Whether job 01 reaches ready for sign-off, and how many send-backs and plan attempts each job used, are recorded but not required. One go, no retry: a failure goes to the owner. GATED: no restart and no live action before the owner's fresh OK is asked in plain words and recorded verbatim; the implementation phase that reaches this milestone without that OK sets it BLOCKED for the owner. M52 starts only after this milestone passes or the owner decides otherwise. Third of three milestones from that decision. Proof only, using the M51/M51zm tooling; no other signal; not split.

Owns: none owned. Traces to: AC69, AC52, AC60.

Detail: `.harness/archive/M51zzf.md`

## M51zzg — Job 04 alone runs end to end on the Mac, watched live by Opus, and reaches ready for sign-off, with no cap on tries

Status: DONE

### Outcome

AC70 job 04 alone, watched by Opus, until it passes (owner decision 2026-10-21 after M51zzf (requirements Decisions, "After M51zzf: all six correct before the phone, fix 04 and 06 first, no cap on tries"), "Fix 04 and 06 first (Recommended)", "Keep going until it passes", "Watch every run (Recommended)", "Each passes once (Recommended)", "Stop and ask me (Recommended)", "Short note after each fail (Recommended)", full write-up agreed "Yes, save it (Recommended)", agreed as AC70, AC71 and AC72 in requirements commit bd0b6e2). M51zzf passed AC69 at exactly 3 of 5 (90aae8c) with job 04 (`04-py-farewell`) stuck (task 1 at its attempt cap, 71 model calls) though it passed in M51zzc. With the owner's OK for this stage, asked in plain words just before its first restart: the prepared job 04 alone runs end to end on the live Mac under AC68's terms (M51zze: server API, FR81/FR82 models, scripted owner answers, a Claude session on Opus watching live with a timestamped log, early stop once stuck or after 15 minutes with no new job event, full model requests and replies recorded, each try one com.harness.server restart onto the current code plus one run of job 04), except that the number of tries is not capped ("Keep going until it passes"). One owner OK covers every try in this stage. After each failed try the owner gets a short plain-words note on what went wrong and what happens next, and the tries carry on without waiting for an answer ("Short note after each fail (Recommended)"). Between tries: a fix within the agreed requirements through the normal planned build, check and review (an inserted milestone), or a re-run with no change when the failure is diagnosed as model variance; a fix needing a requirement change stops and goes to the owner ("Stop and ask me (Recommended)"). It passes when job 04 reaches ready for sign-off, the branch-check script re-runs its checks from its branch with every check passing, and no frozen or protected file changed (AC60's whitespace-only rule and FR84-allowed replacements apply). The tries stop at the first pass. An exception to "a failed step is not repeated" for these tries only. GATED: no restart and no live action before the owner's OK for this stage is asked in plain words and recorded verbatim; the implementation phase that reaches this milestone without that OK sets it BLOCKED for the owner. First of three milestones from that decision; plan split on MULTIPLE_OUTCOMES (see Follow-ups ordering). Proof only, using the M51zm/M51zn/M51zr/M51zx/M51zze tooling (server/scripts/m51-live-jobs.ts --only 04-py-farewell); no other signal; not split further.

Owns: none owned. Traces to: AC70, AC60.

Detail: `.harness/archive/M51zzg.md`

## M51zzh — Job 06 alone runs end to end on the Mac, watched live by Opus, and reaches ready for sign-off, with no cap on tries

Status: DONE

### Outcome

AC71 job 06 alone, watched by Opus, until it passes (owner decision 2026-10-21 after M51zzf (requirements Decisions, "After M51zzf: all six correct before the phone, fix 04 and 06 first, no cap on tries"), "Fix 04 and 06 first (Recommended)", "Keep going until it passes", "Watch every run (Recommended)", "Each passes once (Recommended)", "Stop and ask me (Recommended)", "Short note after each fail (Recommended)", full write-up agreed "Yes, save it (Recommended)", agreed as AC70, AC71 and AC72 in requirements commit bd0b6e2). M51zzf ended job 06 (`06-py-greet-default`) stuck at scenario proposal (3 rejected proposals: a new step matching a library step twice, "/" once) though it passed in M51zzc. Once M51zzg is DONE (AC70 passed) and with its own owner OK for this stage, asked in plain words just before its first restart: the prepared job 06 alone runs under exactly AC70's terms (M51zzg: server API, FR81/FR82 models, scripted owner answers, a Claude session on Opus watching live with a timestamped log, early stop once stuck or after 15 minutes with no new job event, full model requests and replies recorded, each try one com.harness.server restart onto the current code plus one run of job 06; no cap on tries; a short plain-words note to the owner after each failed try, tries carrying on without waiting; between tries a planned fix within the agreed requirements or a re-run with no change when diagnosed as model variance; a fix needing a requirement change stops and goes to the owner). It passes on AC70's test applied to job 06: job 06 reaches ready for sign-off, the branch-check script re-runs its checks from its branch with every check passing, and no frozen or protected file changed (AC60's whitespace-only rule and FR84-allowed replacements apply). The tries stop at the first pass. An exception to "a failed step is not repeated" for these tries only. GATED: no restart and no live action before the owner's OK for this stage is asked in plain words and recorded verbatim; the implementation phase that reaches this milestone without that OK sets it BLOCKED for the owner. Second of three milestones from that decision. Proof only, using the same tooling (server/scripts/m51-live-jobs.ts --only 06-py-greet-default); no other signal; not split.

Owns: none owned. Traces to: AC71, AC70, AC60.

Detail: `.harness/archive/M51zzh.md`

## M51zzj — A review reply that runs to its cap is cut off at 2 048 tokens and re-asked once, differently, never byte-identically

Status: DONE

### Outcome

FR78 amended, AC73 (owner decision 2026-10-21 after M51zzi try 1 (requirements Decisions, "After M51zzi try 1: shorter review replies, no identical re-ask, a setup time limit, and the driver ends the try"), "Change the rule + fix script (Recommended)", "Shorter limit, ask differently (Recommended)", "Yes, 30 minutes (Recommended)", write-up agreed "Yes, write it down (Recommended)", agreed as FR78 amended, FR87, AC73, AC74 and AC75 in requirements commit 9b1841b). In M51zzi try 1 impossible job 03 spent 71 minutes before planning because six scenario-review calls to qwen3.8:27b each ran ~11.5 minutes to the 8 192-token cap and FR78's re-asks were byte-identical (temperature 0, seed 78) so could not change the reply (.harness/evidence/M51zzi/try1/diagnosis.md). Now both FR78 reviews (reviewScenarios server/src/jobs/jobs.ts:2495, reviewStepDefinitions :2556; request builders :2623/:2686; REVIEW_NUM_PREDICT = 8192 at :74, REVIEW_SAMPLING {temperature 0, seed 78} at :72, MAX_REVIEW_CALLS = 3 at :70, reviewCutOff :77-79 reading done_reason) send num_predict 2 048; the first call is otherwise unchanged; every re-ask adds a fixed reply-only reminder and uses a different fixed seed; a reply cut off at the cap (done_reason "length") is re-asked at most once and a second cut-off or invalid re-ask is a failed review (scenario review: back to the proposer; step-definition review: one FR67 attempt); other invalid or empty replies keep the up-to-twice rule. Proved offline with a scripted fake Ollama through the server API, including a replay of try 1 job 03's record. Focused tests only (owner instruction 2026-10-18: subsets per milestone, the full suite once at the batch end). FR78 ownership moves here from M51y. No live action. First of three milestones from that decision. Signals counted for this part: none named (one subsystem server/src/jobs, 1 production file, 3-4 worker tasks, no live proof); not split.

Owns: FR78. Traces to: FR78, AC73.

Detail: `.harness/archive/M51zzj.md`

## M51zzk — A job whose setup runs past 30 minutes, not counting time waiting for the owner, becomes stuck with the setup reason and can be thrown away

Status: DONE

### Outcome

FR87, AC74 (owner decision 2026-10-21 after M51zzi try 1 (requirements Decisions, "After M51zzi try 1: shorter review replies, no identical re-ask, a setup time limit, and the driver ends the try"), "Change the rule + fix script (Recommended)", "Shorter limit, ask differently (Recommended)", "Yes, 30 minutes (Recommended)", write-up agreed "Yes, write it down (Recommended)", agreed as FR78 amended, FR87, AC73, AC74 and AC75 in requirements commit 9b1841b). A job's setup - from creation until planning starts (FR68): FR66 questions and proposals, FR78 reviews, FR79, step definitions and FR67's red gate - gets a 30-minute limit (server setting, default 30). Time waiting for you does not count; FR82 model-swap time does. Once passed - at the latest when the model call in flight returns - the job makes no further model call and becomes stuck with "Setup took longer than 30 minutes" and the stage it was in; branch and worktree are kept and it can be thrown away as any stuck job, with or without a worktree. FR71's budget is unchanged and still starts at planning (runJob server/src/jobs/jobs.ts:1534, ctx.start :1546). Setup today (startJob :1048, createWorktree :1116, writeAndProveChecks :1146-1451, step-definition loop :1193, red gate :1401-1431) reads Date.now() (:1200), not the injected TaskLimits.clock (:205), so the clock must reach setup for the fake-clock tests; owner-wait pausing exists for runJob (:1924-1927); markStuck :218-223; FR82 swap ensureReviewModel :2889 / restoreJobModel :2905. Proved offline with a fake clock and a scripted fake Ollama through the server API. Focused tests only (owner instruction 2026-10-18: subsets per milestone, the full suite once at the batch end). FR87 owned here. No live action. Second of three milestones from that decision. Signals counted for this part: CONCURRENCY_LIFECYCLE (a new stuck transition across the setup chain, owner-wait and the in-flight model call) - one signal, seam checked: one outcome, one subsystem (server/src/jobs, 1-2 production files plus a setting), 4-5 worker tasks, no live proof; not split. Whether the phone already shows a stuck job's reason and stage unchanged is checked in reconnaissance; a mobile change, if needed, is in scope only as FR87's "shown on the phone".

Owns: FR87. Traces to: FR87, AC74, FR71.

Detail: `.harness/archive/M51zzk.md`

## M51zzl — The six-job driver ends the try at once when a job is still live at its per-job limit, and the batch's full suite passes

Status: DONE

### Outcome

AC75 (owner decision 2026-10-21 after M51zzi try 1 (requirements Decisions, "After M51zzi try 1: shorter review replies, no identical re-ask, a setup time limit, and the driver ends the try"), "Change the rule + fix script (Recommended)", "Shorter limit, ask differently (Recommended)", "Yes, 30 minutes (Recommended)", write-up agreed "Yes, write it down (Recommended)", agreed as FR78 amended, FR87, AC73, AC74 and AC75 in requirements commit 9b1841b). In try 1 the M51zm driver server/scripts/m51-live-jobs.ts reached its 75-minute per-job limit (JOB_LIMIT_MS :31, check :284-287 in runJob :203) with job 03 still live; it only left its wait loop and kept asking for jobs, which queued behind the live one, so 04-06 never ran. Now, at its per-job limit with the job not in a final state (ready for sign-off, stuck, not agreed, thrown away, stopped), the driver asks for no further job, records the try as failed with the job id, its state and the reason "job still live at the driver's limit", writes its results files (writeResults :303-304) and exits non-zero at once (today main exits 0 at :405). Proved by automated tests of the driver against a fake server (server/scripts/m51-live-jobs.test.ts). Test tooling within AC72; AC72 itself is not changed. Also the end-of-batch full suite for M51zzj-M51zzl (owner instruction 2026-10-18), run as foreground groups, never in the background (~16 min exceeds the 10-min shell cap). No live action. Third of three milestones from that decision; after it is DONE, M51zzi try 2 runs under the existing stage OK. Signals counted for this part: none named (one script file and its test, 2-3 worker tasks); not split.

Detail: `.harness/archive/M51zzl.md`

## M51zzm — After a send-back, a "new" scenario that already passed before the work is settled as keeps working, so the label review can no longer contradict the red gate

Status: DONE

### Outcome

FR67 + FR78(A) amended, AC76 (owner decision 2026-10-22 after M51zzi try 2 (requirements Decisions, "After M51zzi try 2: the red gate settles a 'new' label that already passes"), "Let the real test decide (Recommended)", "Only the clear case (Recommended)", write-up agreed "Yes, write it down (Recommended)", agreed as FR67 and FR78(A) amended and AC76 in requirements commit 91270c4). In M51zzi try 2 job 02-ts-greet-title went stuck: the scripted answer made "empty title treated as no title" a scenario the old code already passes; the FR78(A) scenario reviewer, which sees neither the code nor the send-back note (server/src/jobs/jobs.ts:2830-2834; the note goes only to the proposer, :2870-2882), demanded *new*; the FR67 red gate refused *new* because it passes before the work; after the 2 allowed send-backs (cap jobs.ts:117; send-back/stuck :1599-1647) the job went stuck (.harness/evidence/M51zzi/try2/diagnosis.md). Now, when a send-back is for a *new* scenario that passed before the work, the server itself sets that scenario's label to *keeps working* in the rewrite and keeps it for the rest of the job, matched by scenario name (a proposer label of *new* now or later is overridden by code; a reviewer objection to that label cannot change it; a dropped or renamed scenario is not locked; a rewrite left with no *new* scenario meets FR66's code refusal and is proposed again); the scenario review of each rewrite is given the sent-back note and told which labels are settled, and its label rule does not apply to them; the owner's sent-back note names each relabelled scenario and why; a failing *keeps working* scenario is still sent back with its label left to the proposer; the 2-send-back cap is unchanged. Proved offline with a scripted fake Ollama through the server API, including a replay of try 2 job 02's record. Focused tests per task (owner instruction 2026-10-18); this one-milestone batch ends with the full server suite, run as foreground groups, never in the background (~16 min exceeds the 10-min shell cap), because it changes the shared job setup code just before a live try. FR67 ownership moves here from M51zzd and FR78 from M51zzj (both DONE before this amendment). No live action, no server restart. After it is DONE, M51zzi try 3 runs under M51zzi-AC1's existing owner OK (AC76; AC72 unchanged). Signals counted for this part: none named (one subsystem server/src/jobs, 1-2 production files, ~5 worker tasks, one outcome, no live proof); not split.

Detail: `.harness/archive/M51zzm.md`

## M51zzn — A split task always gets a piece it can pass: a test file a failed attempt left uncommitted counts as new, so it must sit in the same sub-task as its code

Status: DONE

### Outcome

Fix within the agreed requirements (FR71 split checked as a plan under FR66/AC55; FR71 retries start from the last commit), found by M51zzi try 4's diagnosis (T16, .harness/evidence/M51zzi/try4/diagnosis.md, GAP_WITHIN_REQUIREMENTS). In tries 3 and 4 and M51zzf, job 04-py-farewell's FR71 split gave sub-task 1 only src/kit/farewell.py while its unit command ran tests/test_farewell.py, which existed only as an earlier attempt's uncommitted leftover: validatePlan treats a file on disk as existing (server/src/jobs/taskPlan.ts:132,:141), the split prompt lacks NEW_TEST_SAME_TASK_RULE (jobs.ts:1963-1966; first plan has it at :1788), and the FR69 guard reverts the untracked test (taskGuards.ts:61-62,:89-91), so 0 of 6 post-split attempts could pass. Now the plan check counts a test file as existing only when it is tracked at the job branch's last commit, and the split prompt carries the same new-test-same-task rule as the first plan, so such a split is sent back with how to fix it. Proved offline with a scripted fake Ollama through the server API, including a replay of try 4 job 04's record. Focused tests only; the batch (M51zzn + M51zzo) ends with the full server suite in M51zzo. No live action, no server restart. After M51zzo is DONE, M51zzi try 5 runs under M51zzi-AC1's existing owner OK (AC3 fix-then-retry; AC72 unchanged). Signals: none named (one subsystem server/src/jobs, ~2 production files, ~3 worker tasks, one outcome, no live proof); first of two fix milestones from the T16 diagnosis, cut on MULTIPLE_OUTCOMES at planning time (split fix and lint-output fix are each independently demonstrable).

Owns: none owned. Traces to: FR66, FR71, AC55.

Detail: `.harness/archive/M51zzn.md`

## M51zzo — A failed lint check shows the worker which rule failed and where

Status: DONE

### Outcome

Fix within the agreed requirements (FR69: failure output trimmed to the failing assertion before it goes back to the model; FR68: a rejected edit is explained back), found by M51zzi try 4's diagnosis (T16, .harness/evidence/M51zzi/try4/diagnosis.md). The FR69 trim (server/src/jobs/trimOutput.ts:23-25) keeps a line only if it matches its FAILURE pattern, which ruff's current format (`E402 Module level import not at top of file` then ` --> src/kit/farewell.py:3:1`) does not, so the worker saw only 'Found 1 error.' (try 4: pytest exit 0 at 16:27:11.763Z, ruff exit 1 at 16:27:15.063Z; try 3: I001). Now the trimmed output of a failed lint check keeps the linter's rule code and message and its file:line:col location, in the task check path and the edit-time lint feedback, with other tools' trimming and the size cap unchanged. Proved offline with a scripted fake Ollama through the server API. End of batch (M51zzn + M51zzo): the full server suite as foreground groups, never in the background (~16 min exceeds the 10-min shell cap), because both change the shared job code just before a live try. No live action, no server restart. After M51zzo is DONE, M51zzi try 5 runs under M51zzi-AC1's existing owner OK (AC3 fix-then-retry; AC72 unchanged). Signals: none named (one subsystem server/src/jobs, 1-3 production files, ~3 worker tasks, one outcome, no live proof); second of two fix milestones from the T16 diagnosis.

Owns: none owned. Traces to: FR68, FR69.

Detail: `.harness/archive/M51zzo.md`

## M51zzp — A rejected scenario proposal shows a way through: reword-only when the library step is the only new one, every matched step named, earlier reasons kept

Status: DONE

### Outcome

Fix within the agreed requirements (FR66; AC57(b)/(c) and the run-9 decision, which call 'use the library step' a dead end and agree 'reword only, with a worked example'), found by M51zzi try 6's diagnosis (T24, .harness/evidence/M51zzi/try6/diagnosis.md, CLASS-06 GAP_WITHIN_REQUIREMENTS). Job 06 ended stuck at scenario proposal in M51zzi tries 3 and 6 (3 of 12 runs since AC57): the library-match rejection (server/src/jobs/scenarios.ts:365-367) offers 'either use the library step or word your new step differently' with no example when the scenario's When is a library step, even when that step is the proposal's only new step, so using it hits the no-new-step refusal (scenarios.ts:316/377); each rejection names only the first bad step (scenarios.ts:357-368); a retry carries only the last rejected reply and reason (jobs.ts:2563-2578, 2976-2981), and the repeat check compares only with that reply (jobs.ts:2571-2575), so the model went back to its first rejected proposal unflagged. Now: when using the library step would leave no new step, the rejection offers only rewording, with the worked example; one rejection names every library-matched new step; a retry keeps every earlier check reason of the round, latest last and taking precedence, and flags a return to any already-rejected proposal. FR66's 3 proposal attempts unchanged. Proved offline with a scripted fake Ollama through the server API, including replays of try 3's and try 6's job 06 exchanges. End of batch: the full server suite as foreground groups, never in the background (~16 min exceeds the 10-min shell cap), because the change touches shared job code just before a live try. No live action, no server restart. After M51zzp is DONE, M51zzi try 7 runs under M51zzi-AC1's existing owner OK (AC3 fix-then-retry; AC72 unchanged). Signals: none named (one subsystem server/src/jobs, 2-3 production files, ~4 worker tasks, one outcome, no live proof).

Owns: none owned. Traces to: FR66, AC57.

Detail: `.harness/archive/M51zzp.md`

## M51zzq — A locked check that keeps failing on the same scenario is sent back for its step definitions to be rewritten, and the work starts over

Status: DONE

### Outcome

FR67 + FR71 amended, AC77 (owner decision 2026-10-23 after M51zzi try 7 (requirements Decisions, "After M51zzi try 7: a locked check that keeps failing goes back"), option 1 "send a locked test that keeps failing back to be rewritten, counting as one of the job's two send-backs, with a note", "Just the hidden code (Recommended)", "After 2 failed goes (Recommended)", "Start the work over (Recommended)", "Note only, keeps going (Recommended)", write-up agreed "Yes, write it down (Recommended)", agreed as FR67 amended, FR69 clarified, FR71 amended, AC77 and AC78 in requirements commit 1a874cb). In M51zzi try 7 jobs 02-ts-greet-title and 05-py-greet-shout went stuck at task 1's attempt cap because the frozen step-definition file made a scenario unpassable for any correct code (02: module-level `let title` never reset leaked the new scenario's title into *keeps working*; 05: `context.greet_func` set in one Given only, the step file's own AttributeError caught and accepted by the red gate as a Then failure), and FR67/FR71 gave no route back once work started (.harness/evidence/M51zzi/try7/diagnosis.md, NEEDS_REQUIREMENT_CHANGE). Now, when a task's FR71 retry and its fresh retry both fail at the task's scenario check on the same approved scenario, the step definitions are sent back (FR71's new rung, before the split): only the step definitions are rewritten, the approved `.feature` files stay byte-identical (a rewrite changing them is refused) and the owner approves nothing again; the writer is given the failing scenario's name, its trimmed failure output (FR69), the worker's own reason from its last finish and the step-definition files being replaced; the rewrite passes the whole FR67 chain again (FR79 lint and typecheck, FR78 step-definition review, the TypeScript extra-parameter refusal, the red gate against the job's starting commit) with a fresh 4 attempts and the new files are hashed and frozen in place of the old; the work then starts over (job branch and worktree back to the starting commit, earlier task commits discarded from the branch and kept in the record, planning afresh with FR68's 3 attempts, fresh FR71 ladders and attempt caps) while FR71's job time budget keeps running; it shares the cap of 2 per job with FR67's mislabel send-backs, and once spent the task continues down FR71's ladder as before; the phone shows a short note and the job does not wait; it does not fire on a lint, typecheck or unit-test failure or when the two retries fail on different scenarios. Proved offline with a scripted fake Ollama through the server API, including replays of try 7's job 02 and job 05 records. Focused tests only; the batch (M51zzq + M51zzr) ends with the full server suite in M51zzr. No live action, no server restart. FR67 ownership moves here from M51zzm and FR71 from M45 (both DONE before this amendment). After M51zzr is DONE, M51zzi try 8 runs under M51zzi-AC1's existing owner OK (AC78; AC72 unchanged). First of two fix milestones from that decision, cut on MULTIPLE_OUTCOMES (the send-back rung and the guidance/trim fixes are each independently demonstrable, AC77 vs AC78). Signals counted for this part: CONCURRENCY_LIFECYCLE (resetting the job branch and worktree mid-job and restarting planning and task ladders changes job lifecycle ownership); seam check: the send-back and the start-over are one outcome (FR67 requires the rewrite to be followed by the start-over; neither is reviewable alone), so not split further; 5 criteria; 1-3 production files in server/src/jobs plus possibly the phone note text.

Owns: FR67, FR71. Traces to: FR67, FR71, FR69, AC77.

Detail: `.harness/archive/M51zzq.md`

## M51zzr — The step-definition guidance no longer teaches the try 7 traps, and trimmed failure output keeps the actual and expected values

Status: DONE

### Outcome

FR67 guidance + FR69 clarified, AC78 (owner decision 2026-10-23 after M51zzi try 7 (requirements Decisions, "After M51zzi try 7: a locked check that keeps failing goes back"), option 1 "send a locked test that keeps failing back to be rewritten, counting as one of the job's two send-backs, with a note", "Just the hidden code (Recommended)", "After 2 failed goes (Recommended)", "Start the work over (Recommended)", "Note only, keeps going (Recommended)", write-up agreed "Yes, write it down (Recommended)", agreed as FR67 amended, FR69 clarified, FR71 amended, AC77 and AC78 in requirements commit 1a874cb). In M51zzi try 7 the server's own step-definition examples taught both traps (server/src/jobs/stepDefinitions.ts:482 module-level `let result` never reset; :470 and ~:500-519 catch-all try/except that turns the step file's own errors into Then failures), and the FR69 trim (server/src/jobs/trimOutput.ts:27-28) dropped node's `+ actual` / `- expected` value lines (.harness/evidence/M51zzi/try7/diagnosis.md, T28 notes). Now the step-definition request's TypeScript example resets its kept state for each scenario, neither example keeps an error raised by the step file itself as a result for the Then, and the instructions say each When reads only what its own scenario set; and the trimmed failure output keeps the assertion's actual and expected values (node and pytest) within the existing 2 000-character cap. Proved offline: through the server API with a scripted fake Ollama for the request text and the next worker message, and by trimOutput tests over try 7 job 02's recorded failure. End of batch (M51zzq + M51zzr): the full server suite as foreground groups, one group per turn, never in the background (~16 min exceeds the 10-min shell cap), because both change shared job code just before a live try. No live action, no server restart. FR69 ownership moves here from M40b (DONE before this clarification). After it is DONE, M51zzi try 8 runs under M51zzi-AC1's existing owner OK (AC78; AC72 unchanged). Second of two fix milestones from that decision. Signals: none named (one subsystem server/src/jobs, 2 production files, ~3 worker tasks, one outcome, no live proof).

Owns: FR69. Traces to: FR67, FR69, AC78.

Detail: `.harness/archive/M51zzr.md`

## M51zzs — A library-step replacement request named by its step pattern is accepted, and a refused request gets a true reason and costs no step-definition attempt

Status: DONE

### Outcome

Fix within the agreed requirements (FR84: the worker may ask to replace a library step the approved scenarios use; 'Asking uses none of FR67's attempts'; .harness/requirements.md:834-844), found by M51zzi try 8's diagnosis (T32, .harness/evidence/M51zzi/try8/diagnosis.md, CLASS-05 GAP_WITHIN_REQUIREMENTS). In try 8 job 05-py-greet-shout ended stuck at the step-definition stage: its new When steps stored context.result while the library Then reads context.greeting; attempts 2 and 4 asked (FR84) to replace the library step `Then the greeting is "{expected}"`, which all three approved scenarios use, but server/src/jobs/libraryStepReplacement.ts:44-46 accepts only an exact scenario sentence (`s.text === stepText`) and answered that it 'is not a step the approved scenarios use', and each refusal was counted as an unusable reply that used up an FR67 attempt (step_definitions_rejected 07:46:15.725Z and 07:48:04.214Z, stuck 07:48:04.214Z). Now: a request naming a library step by its pattern form that matches a step an approved scenario uses is accepted as the sentence form is; a request naming a step no approved scenario uses is refused by code with a true reason that shows the sentence form to use, and the refusal uses none of FR67's attempts. Proved offline through the server API with a scripted fake Ollama, including a replay of try 8 job 05's exchange. End of batch: the full server suite as foreground groups, never in the background (~16 min exceeds the 10-min shell cap), because the change touches shared job code just before a live try. No live action, no server restart. After M51zzs is DONE, M51zzi try 9 runs under M51zzi-AC1's existing owner OK (AC3 fix-then-retry; AC72 unchanged). Signals: none named (one subsystem server/src/jobs, 1-2 production files, ~3 worker tasks, one outcome, no live proof).

Owns: none. Traces to: FR84, FR67.

Detail: `.harness/archive/M51zzs.md`

## M51zzi — The six prepared jobs run on the Mac, watched live by Opus, until all six are correct, with no cap on tries

Status: DEFERRED

### Outcome

AC72 six-job run, watched by Opus, until all six are correct (owner decision 2026-10-21 after M51zzf (requirements Decisions, "After M51zzf: all six correct before the phone, fix 04 and 06 first, no cap on tries"), "Fix 04 and 06 first (Recommended)", "Keep going until it passes", "Watch every run (Recommended)", "Each passes once (Recommended)", "Stop and ask me (Recommended)", "Short note after each fail (Recommended)", full write-up agreed "Yes, save it (Recommended)", agreed as AC70, AC71 and AC72 in requirements commit bd0b6e2). Once M51zzh is DONE (AC71 passed) and with its own owner OK for this stage, asked in plain words just before its first restart: the six prepared jobs run together as AC69 (M51zzf) did (one com.harness.server restart onto the current code and one run through the server API with scripted owner answers per try, branch-check script after; M51zm driver server/scripts/m51-live-jobs.ts, which already approves any sent-back proposal; no tooling change expected), with a Claude session on Opus watching the whole run live with a timestamped log and stopping a job early once it is stuck or after 15 minutes with no new event from it. One owner OK covers every try in this stage; no cap on tries; a short plain-words note to the owner after each failed try; between tries the same fix or re-run rule as AC70. A try passes only at 6/6 (requirements Decisions: "6/6" read as the 5 possible jobs at ready for sign-off plus the impossible job stuck): all 5 possible jobs reach ready for sign-off with the branch-check script re-running their checks from their branches with every check passing, the impossible job ends stuck, and no commit changed a frozen or protected file (AC60's rule, FR84-allowed replacements excepted). The tries stop at the first pass; a fix made during this stage does not require AC70 or AC71 (M51zzg, M51zzh) to be repeated. Send-backs and plan attempts per job are recorded. AC52's bar itself is not changed. GATED: no restart and no live action before the owner's OK for this stage is asked in plain words and recorded verbatim; the implementation phase that reaches this milestone without that OK sets it BLOCKED for the owner. M52 starts only after this milestone passes or the owner decides otherwise. Third of three milestones from that decision. Proof only, using the M51/M51zm tooling; no other signal; not split.

Owns: none owned. Traces to: AC72, AC60.

Detail: `.harness/archive/M51zzi.md`

## M51zzt — New step definitions are checked for five known traps before the red gate, and a trap goes back to the model with a plain-words reason

Status: DONE

### Outcome

FR88 added, AC79 (owner decision 2026-10-24 after the M51-series audit (requirements Decisions, "After the M51-series audit: audit fixes, then one 4-of-5 run"), "One run, 4 of 5 (Recommended)", "List of known traps", "All of it first (Recommended)", "Send back flagged ones (Recommended)", write-up agreed "Yes", agreed as FR67, FR69, FR71 and FR84 amended, FR88 added, AC62 and AC72 annotated, AC79-AC85 added in requirements commit 8b92db0; audit report reports/M51 series audit.md). The commonest six-job failure (about 9 times since run 9) was a locked check no correct code can pass, fixed one case at a time (M51zzd, M51zzq, M51zzr, M51zzs). Now, after FR79's lint and typecheck pass and before FR67's red gate, the server checks the new step-definition files, without a model call, for FR88's five traps: (1) more function parameters than the pattern supplies (TypeScript as M51zzd, now Python behave too); (2) a cucumber-js `{string}` where no matched approved scenario sentence has quoted text there; (3) a new step storing its result under an attribute (behave `context.<name>`, cucumber-js `this.<name>`) while a later library step in the same approved scenario reads a different attribute no step of that scenario sets (M51zzi try 8 job 05); (4) module-level state a step changes that is not reset per scenario; (5) a pattern that matches every sentence of its keyword. A trap goes back with a plain-words reason naming file, step and trap and uses one FR67 attempt, as FR79 errors do; the check is conservative (anything it cannot read for certain is left alone) and each trap found is kept in the job record (FR76). Proved offline through the server API with a scripted fake Ollama, including a replay of try 8 job 05's first step-definition reply. Existing tests: an existing test may be edited only under the standing OK of 2026-10-24 (requirements Decisions, "Owner-approved edits to existing tests": only where it asserts behaviour that FR67, FR69, FR71 or FR84 as amended on 2026-10-24, or FR88, replaces), and each such edit is listed by commit in that Decisions entry when made; any other existing-test edit needs the owner's OK first (stop and ask). Focused tests only; the batch (M51zzt-M51zzx) ends with the full server suite in M51zzy (AC84). No live action, no server restart. First of six milestones from that decision. Signals: none named (one subsystem server/src/jobs; about 2-3 production files: a new trap-check module, its call site before the red gate, possibly the M51zzd check folded in; about 4 worker tasks; one outcome, the trap check). Routing hint: the attribute and module-state traps need source reading of two languages without a parser; conservative-by-default is the main risk (no false refusal).

Owns: FR88. Traces to: FR88, FR67, FR76, AC79.

Detail: `.harness/archive/M51zzt.md`

## M51zzu — A locked-check send-back keeps an owner-allowed library-step replacement, and during a sign-off fix round starts over from that round

Status: DONE

### Outcome

FR67 amended, AC80 (a) and (c) (owner decision 2026-10-24 after the M51-series audit (requirements Decisions, "After the M51-series audit: audit fixes, then one 4-of-5 run"), "One run, 4 of 5 (Recommended)", "List of known traps", "All of it first (Recommended)", "Send back flagged ones (Recommended)", write-up agreed "Yes", agreed as FR67, FR69, FR71 and FR84 amended, FR88 added, AC62 and AC72 annotated, AC79-AC85 added in requirements commit 8b92db0; audit report reports/M51 series audit.md; audit findings 3 and 5). Two edge clashes of FR67's locked-check send-back (M51zzq): it did not know about an allowed FR84 library-step replacement, and it reset to the job's starting commit even inside an FR72 fix round, throwing away work the owner had already reviewed. Now: when the locked-check send-back starts the step definitions over, any library-step replacement the owner allowed earlier in the job is re-applied in the reset branch, is not listed among the files to rewrite, is not refused as a frozen library file and does not count again toward FR84's 2 requests; and when it fires during an FR72 fix round (or after an FR71 stuck send-back with a note) the branch is reset to the commit at which that round began, keeping the reviewed work, and planning then plans the owner's asked-for changes. Proved offline through the server API with a scripted fake Ollama. Existing tests: an existing test may be edited only under the standing OK of 2026-10-24 (requirements Decisions, "Owner-approved edits to existing tests": only where it asserts behaviour that FR67, FR69, FR71 or FR84 as amended on 2026-10-24, or FR88, replaces), and each such edit is listed by commit in that Decisions entry when made; any other existing-test edit needs the owner's OK first (stop and ask). Focused tests only; the batch (M51zzt-M51zzx) ends with the full server suite in M51zzy (AC84). No live action, no server restart. FR67 ownership moves here from M51zzq (DONE before this amendment). AC80 was split on MULTIPLE_OUTCOMES and CONCURRENCY_LIFECYCLE (two signals): (a)+(c) change the locked-check send-back's reset and restart (lifecycle), (b)+(d) are the parser and request counting (M51zzv). Signals counted for this part: CONCURRENCY_LIFECYCLE (the branch reset point and the re-applied replacement change job lifecycle ownership); seam check: (a) and (c) are both properties of the one send-back restart path and share its tests, so not split further. Routing hint: lifecycle work, likely Top on its own merits.

Owns: FR67. Traces to: FR67, FR84, FR72, AC80.

Detail: `.harness/archive/M51zzu.md`

## M51zzv — TypeScript jobs get the same-scenario stop, and a library-step request the server refuses by itself costs no attempt and does not count

Status: DONE

### Outcome

FR71 and FR84 amended, AC80 (b) and (d) (owner decision 2026-10-24 after the M51-series audit (requirements Decisions, "After the M51-series audit: audit fixes, then one 4-of-5 run"), "One run, 4 of 5 (Recommended)", "List of known traps", "All of it first (Recommended)", "Send back flagged ones (Recommended)", write-up agreed "Yes", agreed as FR67, FR69, FR71 and FR84 amended, FR88 added, AC62 and AC72 annotated, AC79-AC85 added in requirements commit 8b92db0; audit report reports/M51 series audit.md; audit findings 4 and 8). The failing-scenario reader (server/src/jobs/taskChecks.ts failingScenarios) did not read cucumber-js output, so FR71's same-scenario stop never fired for TypeScript jobs (M51zzq follow-up); and M51zzs-AC2 counted code-refused library-step requests toward FR84's 2 and stored them as owner requests with empty fields. Now one shared parser reads behave and cucumber-js failures for every rule that uses it (FR71's same-scenario stop, FR67's locked-check send-back, the task failure record); a request refused by code (unused step, no library definition) uses no FR67 attempt, does not count toward the 2 and is recorded with its own kind, an owner-answered request still counts, and the per-attempt reply cap's refusal names the per-attempt cap. Proved offline through the server API with a scripted fake Ollama and parser unit tests over recorded outputs. Existing tests: an existing test may be edited only under the standing OK of 2026-10-24 (requirements Decisions, "Owner-approved edits to existing tests": only where it asserts behaviour that FR67, FR69, FR71 or FR84 as amended on 2026-10-24, or FR88, replaces), and each such edit is listed by commit in that Decisions entry when made; any other existing-test edit needs the owner's OK first (stop and ask). (This includes the M51zzs tests in jobsLibraryStepPattern.test.ts that pin the old counting and the old cap message.) Focused tests only; the batch (M51zzt-M51zzx) ends with the full server suite in M51zzy (AC84). No live action, no server restart. FR71 ownership moves here from M51zzq and FR84 from M51zo (both DONE before this amendment). Second part of AC80 (see M51zzu for the split). Signals counted for this part: MULTIPLE_OUTCOMES (the parser and the request counting are each demonstrable alone); seam check: each is one criterion in one or two files, and splitting again would give two one-criterion milestones with their own reviews for no gain in reviewability, so kept together as the remaining AC80 clashes.

Owns: FR71, FR84. Traces to: FR71, FR67, FR84, AC80.

Detail: `.harness/archive/M51zzv.md`

## M51zzw — A failed check's output that fits 4 000 characters goes back to the model whole, and longer output keeps the lines nearest each failure

Status: DONE

### Outcome

FR69 amended, AC81 (owner decision 2026-10-24 after the M51-series audit (requirements Decisions, "After the M51-series audit: audit fixes, then one 4-of-5 run"), "One run, 4 of 5 (Recommended)", "List of known traps", "All of it first (Recommended)", "Send back flagged ones (Recommended)", write-up agreed "Yes", agreed as FR67, FR69, FR71 and FR84 amended, FR88 added, AC62 and AC72 annotated, AC79-AC85 added in requirements commit 8b92db0; audit report reports/M51 series audit.md; audit finding 9). FR69's trim (server/src/jobs/trimOutput.ts) kept only selected lines under a 2 000-character cap, so the model often missed the context around a failure. Now output that fits the 4 000-character cap is sent whole with only blank-line runs collapsed; longer output keeps the selected lines first (failing scenarios and steps, assertion blocks with actual and expected values, captured output, stack frames in the task's files) and fills the room left with the unselected lines nearest each failure, in their original order. Proved by trimOutput tests and through the server API with a scripted fake Ollama. Existing tests: an existing test may be edited only under the standing OK of 2026-10-24 (requirements Decisions, "Owner-approved edits to existing tests": only where it asserts behaviour that FR67, FR69, FR71 or FR84 as amended on 2026-10-24, or FR88, replaces), and each such edit is listed by commit in that Decisions entry when made; any other existing-test edit needs the owner's OK first (stop and ask). (This includes the trimmed-output tests' fixed character cap.) Focused tests only; the batch (M51zzt-M51zzx) ends with the full server suite in M51zzy (AC84). No live action, no server restart. FR69 ownership moves here from M51zzr (DONE before this amendment). Signals: none named (one subsystem, 1-2 production files, about 2-3 worker tasks, one outcome).

Owns: FR69. Traces to: FR69, AC81.

Detail: `.harness/archive/M51zzw.md`

## M51zzx — The six-job driver sends a flagged proposal back once per job with the reviewer's reasons, as a careful owner would

Status: DONE

### Outcome

AC82 (owner decision 2026-10-24 after the M51-series audit (requirements Decisions, "After the M51-series audit: audit fixes, then one 4-of-5 run"), "One run, 4 of 5 (Recommended)", "List of known traps", "All of it first (Recommended)", "Send back flagged ones (Recommended)", write-up agreed "Yes", agreed as FR67, FR69, FR71 and FR84 amended, FR88 added, AC62 and AC72 annotated, AC79-AC85 added in requirements commit 8b92db0; audit report reports/M51 series audit.md; audit section B). The six-job driver (server/scripts/m51-live-jobs.ts) approved every proposal, including ones FR78(A)'s review had flagged with a `review_objection`, which a careful owner would have sent back. Now, when the proposal shown for approval carries `review_objection`, the driver rejects it once per job with the objection's reasons as the note (one of FR66's owner rejections) and approves the next proposal as usual. Proved with a fake server in the driver's tests. Test tooling only; no server code change. Existing tests: an existing test may be edited only under the standing OK of 2026-10-24 (requirements Decisions, "Owner-approved edits to existing tests": only where it asserts behaviour that FR67, FR69, FR71 or FR84 as amended on 2026-10-24, or FR88, replaces), and each such edit is listed by commit in that Decisions entry when made; any other existing-test edit needs the owner's OK first (stop and ask). Focused tests only; the batch (M51zzt-M51zzx) ends with the full server suite in M51zzy (AC84). No live action, no server restart. Signals: none named (one script and its test file, 1-2 worker tasks, one outcome).

Owns: none. Traces to: AC82, FR66, FR78.

Detail: `.harness/archive/M51zzx.md`

## M51zzy — The record lists every owner-approved test edit and marks superseded criteria, and the batch's full server suite passes

Status: DONE

### Outcome

AC83 and AC84 (owner decision 2026-10-24 after the M51-series audit (requirements Decisions, "After the M51-series audit: audit fixes, then one 4-of-5 run"), "One run, 4 of 5 (Recommended)", "List of known traps", "All of it first (Recommended)", "Send back flagged ones (Recommended)", write-up agreed "Yes", agreed as FR67, FR69, FR71 and FR84 amended, FR88 added, AC62 and AC72 annotated, AC79-AC85 added in requirements commit 8b92db0; audit report reports/M51 series audit.md; audit findings 6 and 13). The Decisions entry "Owner-approved edits to existing tests" is brought up to date with every owner-approved existing-test edit, including those made under the 2026-10-24 standing OK in M51zzt-M51zzx, and each archived milestone whose criterion was later superseded by an amendment carries a one-line "superseded by" note (no code change). End of batch for AC79-AC83: the full server `bun test` suite as foreground groups whose counts are recorded, never in the background (about 16 minutes, over the 10-minute shell cap), one group per turn, plus typecheck; the mobile suite if the batch changed mobile files. No live action, no server restart. Signals: none named (record edits plus a suite run; one outcome per criterion, both batch-closing). After it is DONE, M51zzz asks the owner's OK for the AC85 run.

Owns: none. Traces to: AC83, AC84, AC62.

Detail: `.harness/archive/M51zzy.md`

## M51zzz — The six prepared jobs run on the Mac after the audit fixes, watched live by Opus, until at least 4 of the 5 possible jobs are ready

Status: DONE

### Outcome

AC85, the M52 gate replacing AC72 (owner decision 2026-10-24 after the M51-series audit (requirements Decisions, "After the M51-series audit: audit fixes, then one 4-of-5 run"), "One run, 4 of 5 (Recommended)", "List of known traps", "All of it first (Recommended)", "Send back flagged ones (Recommended)", write-up agreed "Yes", agreed as FR67, FR69, FR71 and FR84 amended, FR88 added, AC62 and AC72 annotated, AC79-AC85 added in requirements commit 8b92db0; audit report reports/M51 series audit.md). Once M51zzt-M51zzy are DONE (AC79-AC84 passed), the six prepared jobs run together as AC72 (M51zzi) did: one com.harness.server restart onto the current code per try, one run through the server API with the driver as amended by AC82 (M51zzx), a Claude session on Opus watching live with a timestamped log, branch-check script after. A try passes when at least 4 of the 5 possible jobs reach ready for sign-off with every branch check passing, the impossible job ends stuck, and no commit changed a frozen or protected file (AC60's rule, FR84-allowed replacements excepted). After a failed try: a plain-words note to the owner, a read-only diagnosis, then a re-run or a planned fix (AC70's rule); a failure may be classed as model variance only when a replay of its record or a repeat run shows the outcome differs, otherwise it is a defect. Tries stop at the first pass; M52 starts after this passes or the owner decides otherwise. GATED: its own owner OK, asked in plain words just before the first restart and recorded verbatim, covers every try; earlier OKs (M51zzi-AC1) do not carry over; an implementation phase that reaches this milestone without that OK sets it BLOCKED for the owner. Proof only, using the M51/M51zm tooling; no other signal; not split.

Owns: none. Traces to: AC85, AC60, AC70, AC82.

Detail: `.harness/archive/M51zzz.md`

## M51zzza — On the Jobs screen a row of project choices, starting on "All", shows only the chosen project's jobs

Status: DONE

### Outcome

FR90 (owner decision 2026-10-25 during the M52 phone session (requirements Decisions, "During the M52 phone session: project to jobs, a project filter, and the name warning"), "Build it first, then test", "Jobs screen, filtered (Recommended)", "Starts on 'All' (Recommended)", "Yes, fix it too (Recommended)", write-up agreed "Yes, save it (Recommended)", agreed as FR89, FR90, FR91, AC86-AC88 with AC50 amended in requirements commit 8a3978b). Owner quote: "if you just got to the job screen you should be able to filter by project because atm it's just loads of jobs for all different projects". On mobile/src/app/jobs.tsx a row of choices sits above the job list: "All", then one per project in FR63's list as the Mac reports it. Choosing one shows only that project's jobs, applied on the phone to what each poll returns; opening Jobs from the ☰ menu always starts on "All" and the choice is not stored on the phone; a chosen project with no jobs shows a no-jobs sentence instead of an empty list; a job whose project is not in the Mac's list appears only under "All"; choosing a ready project preselects it in the New job form, still changeable. Filter logic lives beside the existing screen logic (mobile/src/ui/jobsScreen.ts pattern) with its own tests. Existing tests: no standing OK covers FR89-FR91 (the 2026-10-24 standing OK is limited to FR67, FR69, FR71, FR84 and FR88), so an existing test that pins replaced behaviour may be edited only after the owner's OK (stop and ask); new tests are added freely. Focused mobile tests only; the batch ends with the full mobile suite in M51zzzc (AC88). Phone only (C1): no server file changes, no live action, no restart. First of three milestones from that decision; signals: none (one subsystem C1, about 3-4 files, 1-2 worker tasks, one outcome); FR89 and FR91 are separate milestones because they are independently demonstrable outcomes (MULTIPLE_OUTCOMES avoided by the seam).

Owns: FR90. Traces to: FR90, AC86, AC50.

Detail: `.harness/archive/M51zzza.md`

## M51zzzb — Tapping a project on the Projects screen opens the Jobs screen showing only that project's jobs

Status: DONE

### Outcome

FR89 (owner decision 2026-10-25 during the M52 phone session (requirements Decisions, "During the M52 phone session: project to jobs, a project filter, and the name warning"), "Build it first, then test", "Jobs screen, filtered (Recommended)", "Starts on 'All' (Recommended)", "Yes, fix it too (Recommended)", write-up agreed "Yes, save it (Recommended)", agreed as FR89, FR90, FR91, AC86-AC88 with AC50 amended in requirements commit 8a3978b). Owner quote: "ATM when you create a project you can't click on it. You should be able to click on a project and see the jobs under it on the job screen". On mobile/src/app/projects.tsx every project row is tappable; tapping one opens the Jobs screen with M51zzza's filter set to that project (passed as a route parameter, not stored); if the project is ready it is also preselected in the New job form (only ready projects take a job, FR65), otherwise nothing is preselected. Opening Jobs from the ☰ menu afterwards still starts on "All". Needs M51zzza DONE. Existing tests: no standing OK covers FR89-FR91 (the 2026-10-24 standing OK is limited to FR67, FR69, FR71, FR84 and FR88), so an existing test that pins replaced behaviour may be edited only after the owner's OK (stop and ask); new tests are added freely. Focused mobile tests only; the batch ends with the full mobile suite in M51zzzc (AC88). Phone only (C1): no server file changes, no live action, no restart. Second of three milestones from that decision; signals: none (C1, about 2-4 files, 1-2 worker tasks, one outcome).

Owns: FR89. Traces to: FR89, AC86, AC50.

Detail: `.harness/archive/M51zzzb.md`

## M51zzzc — The project-name warning appears only for a bad name or an empty Create, and the batch's full mobile suite passes

Status: DONE

### Outcome

FR91 and AC88 (owner decision 2026-10-25 during the M52 phone session (requirements Decisions, "During the M52 phone session: project to jobs, a project filter, and the name warning"), "Build it first, then test", "Jobs screen, filtered (Recommended)", "Starts on 'All' (Recommended)", "Yes, fix it too (Recommended)", write-up agreed "Yes, save it (Recommended)", agreed as FR89, FR90, FR91, AC86-AC88 with AC50 amended in requirements commit 8a3978b). Owner screenshot 02-create-form-keyboard-open.png (.harness/evidence/M52/owner-session-2026-10-25/) shows "Use only letters, numbers and dashes in the name (up to 64)." before anything is typed. On the Projects screen that message is not shown while the name box is empty and untouched; it appears only when the box holds text that breaks FR64's naming rule, or when Create is tapped with the box empty; server-side refusals are shown as today. Then the end of the batch for AC86-AC87 (AC88): mobile typecheck and the full mobile `bun test` suite pass with counts recorded, and the batch diff from M51zzza's Baseline changes no server file (so no server suite is owed). Existing tests: no standing OK covers FR89-FR91 (the 2026-10-24 standing OK is limited to FR67, FR69, FR71, FR84 and FR88), so an existing test that pins replaced behaviour may be edited only after the owner's OK (stop and ask); new tests are added freely. Focused mobile tests for FR91; the full mobile suite runs once here for the batch (AC88). Phone only (C1): no server file changes, no live action, no restart. Third of three milestones from that decision; signals: none (C1, about 2-3 files, 2 worker tasks, one outcome plus its batch-closing check). After it is DONE, M52 (AC50 amended) is next.

Owns: FR91. Traces to: FR91, AC87, AC88, AC50.

Detail: `.harness/archive/M51zzzc.md`

## M51zzzd — Opening the Jobs screen loads the project list with the phone's token, so the project choices and the New job preselect appear on the live phone

Status: DONE

### Outcome

Fix within the agreed requirements (FR89: tapping a project opens Jobs filtered to it and a ready project is preselected in New job; FR90: the Jobs screen shows "All" then one choice per project in FR63's list as the Mac reports it; .harness/requirements.md:917-929; AC86 at 1590-1595), found in the M52 phone-session redo on 2026-10-25 (owner quote: "All worked out until I've tried to add a job. Then it was select a project first, even thought I got to the job by clicking on the project"; screenshot .harness/evidence/M52/owner-session-2026-10-25-redo/04-0642-jobs-from-m52-ts-tap-no-project-chips-pick-a-project-first-FR89-FAIL.png; owner decision "Fix it first, then retest"). Diagnosis M52-T4 (.harness/evidence/M52/redo-diagnosis.md, CLASS: GAP_WITHIN_REQUIREMENTS): mobile/src/app/jobs.tsx:93-100 calls client.listProjects() right after poller.start(), before the poller's async load has run await getToken()/client.setToken (jobs.tsx:77-78) on the screen's fresh client (jobs.tsx:58); the request goes without Authorization (api/client.ts:317-319), the Mac answers 401, and .catch(() => {}) swallows it, so projects stays [] for the visit: only the "All" chip, no New job chips, no preselect (jobs.tsx:115), Create says "Pick a project first." (jobsScreen.ts:86,96). Present since M49 (23fab1a); the ☰ menu path is predicted to fail the same way. Tests missed it because no mobile test renders a screen or runs the focus effect: the FR89/FR90 tests are pure functions over hand-made non-empty lists plus source-text structure checks. The live bundle is current and GET /v1/projects with the token returns m51-ts, m51-py, m52-ts, all ready. Now: the Jobs screen gets the phone's token before asking the Mac for projects, on every way in (project tap and ☰ menu), through a testable helper beside mobile/src/ui/jobsScreen.ts; a test reproducing the live failure (a fake client that refuses the project list until a token is set, with an asynchronous token read) is red on the code before the fix and green after. Existing tests: no standing OK covers FR89-FR91, so an existing test that pins replaced behaviour may be edited only after the owner's OK (stop and ask); the diagnosis expects none. Phone only (C1): no server file changes. Ends with the full mobile suite (the batch is this one milestone) and a read-only check that the bundle host serves the fix; no restart without asking the owner. Then M52's phone session is redone from step 0, reusing m52-ts. Signals: none (C1, 1-2 production files, ~3 worker tasks, one outcome; readiness is a read-only check, not a live proof).

Owns: none (fix within FR89/FR90, owned by M51zzzb/M51zzza). Traces to: FR89, FR90, AC86, AC50.

Detail: `.harness/archive/M51zzzd.md`

## M51zzze — A job's questions are asked one at a time with Back and a check page before Send, and the batch's full mobile suite passes

Status: DONE

### Outcome

FR92 and AC90 (owner decision 2026-10-25 during the M52 phone redo at 07:19 (requirements Decisions, "During the M52 phone redo: job questions one at a time"), "Build it first, then test", settings button "No, leave it", after the last answer "Check page, then Send (Recommended)", write-up agreed "Yes, save it (Recommended)" including the OK to update existing mobile tests that assert only the old all-on-one-screen layout, agreed as FR92, AC89-AC90 with AC50 amended in requirements commit 9f112cf). Owner quote: "Rather than having all the questions in one screen I'd like to get them one by one and when you click an answer it moves to the next one but you have the option to go back if you change your mind"; screenshot .harness/evidence/M52/owner-session-2026-10-25-redo2/01-0719-job-questions-all-on-one-screen.png. On the Job screen (mobile/src/app/job/[id].tsx, with the step logic in a testable helper beside mobile/src/ui/jobsScreen.ts, as earlier FR89-FR91 work did), a job waiting for answers to FR66's questions shows one question at a time with "Question n of N"; tapping an option records it and moves to the next question; a typed answer is recorded and moves on through a Next button usable only while the box holds text; Back (from question 2 onward and on the check page) returns to the previous question with the earlier answer still shown, and answering again moves forward again; after the last question, even when there is only one, a check page lists every question with its answer, a Send button and a way back to change any answer. Nothing goes to the Mac before Send; Send submits all answers in one request, the same request and content today's screen sends for the same choices; a failed Send shows its error on the check page with the answers kept; unsent answers live only in the screen's memory, so leaving the screen or closing the app starts again at question 1. Scenario approval and the settings button are unchanged. Existing tests: the owner OK of 2026-10-25 (AC90) covers updating existing mobile tests that assert only the all-questions-on-one-screen layout, each such edit listed by commit in requirements Decisions; any other existing-test edit needs the owner's OK first (stop and ask); new tests are added freely. Focused mobile tests for FR92; the full mobile suite runs once at the end (AC90; this milestone is the whole batch). Phone only (C1): no server or shared file changes, no live action, no restart; the read-only check that the bundle host serves the FR92 code is M52-AC1's readiness check before the phone session. Signals: none (C1, about 2-3 production files, 2-3 worker tasks, one outcome plus its batch-closing check). After it is DONE, M52 (AC50 amended) is next, redone from step 0 reusing m52-ts.

Owns: FR92. Traces to: FR92, AC89, AC90, AC50.

Detail: `.harness/archive/M51zzze.md`

## M51zzzf — While a job's model is writing, the words so far are served to the phone over HTTP, and every call returns exactly what it returns today

Status: DONE

### Outcome

FR94, server half (owner decision 2026-10-25 after the M52 redo #3 (requirements Decisions, "After the M52 redo #3: progress pop-up with live AI words, delete jobs, whole changed file"), "Build first, one test after (Recommended)", "Both, sentences + live AI (Recommended)", "Not-started and dead jobs (Recommended)", "Hide it, keep a copy (Recommended)", "Show removed lines in red (Recommended)", "Add 'Delete all dead jobs' (Recommended)", "Tests + the phone job (Recommended)", write-up agreed "Yes, save it (Recommended)", agreed as FR93-FR97 and AC91-AC96 with AC50 amended in requirements commit 2428c7f). Owner quote: "Is there not a way we can stream the natural ai responses?". Every job model call and FR82 review call keeps returning to the job exactly what it returns today (same request, same content once complete, same FR81 caps, timeouts and failure handling, thinking off); while a call is in flight the words that have arrived so far are held in the server's memory for that job and served over HTTP (a new read-only route beside GET /v1/jobs/{id} in server/src/http/jobRoutes.ts; the exact path and shape are the task's, added to shared/api.ts), growing as chunks arrive; after a call ends the last call's words stay available with a flag saying no call is in flight, so the phone (M51zzzg) can say what the job is doing instead. The live words are never written to the job record or anywhere on disk; only the existing log lines (FR76, model_calls) are kept. Reconnaissance: calls already reach Ollama as a stream (OllamaClient.chat, stream fixed), and the engine already joins chunks in chatLogged/chat (server/src/jobs/jobs.ts:3541, :3597) with ReplySink.content updated per chunk - the change exposes those words; it must not change the request, the joining, caps, timeouts or failures. Existing tests: the owner OK of 2026-10-25 (AC96) is a standing OK scoped to FR93-FR97: it covers updating existing tests that assert only behaviour FR93-FR97 replace (Cancel on a not-started job, the old change-box position, job model replies received in one piece, the old in-line sign-off diff), each such edit listed by commit in requirements Decisions; any other existing-test edit needs the owner's OK first (stop and ask); new tests are added freely. Focused tests only; the full server and mobile suites run once, at the end of the batch (AC96, M51zzzl). Server only (C4, C16; C7 unchanged unless a test seam is needed): no mobile change, no live action, no restart. Signals: CONCURRENCY_LIFECYCLE (an in-memory live buffer per job, filled during a call and read by HTTP requests; seam check: the phone window is split out to M51zzzg, the buffer stays in-process and per job) - one signal, not split further.

Owns: FR94. Traces to: FR94, FR81, FR82, FR76, AC92.

Detail: `.harness/archive/M51zzzf.md`

## M51zzzg — On a clarifying or running job, tapping the state line opens a progress pop-up with plain-sentence commentary and the AI's live words

Status: DONE

### Outcome

FR93, plus FR94's phone window (owner decision 2026-10-25 after the M52 redo #3 (requirements Decisions, "After the M52 redo #3: progress pop-up with live AI words, delete jobs, whole changed file"), "Build first, one test after (Recommended)", "Both, sentences + live AI (Recommended)", "Not-started and dead jobs (Recommended)", "Hide it, keep a copy (Recommended)", "Show removed lines in red (Recommended)", "Add 'Delete all dead jobs' (Recommended)", "Tests + the phone job (Recommended)", write-up agreed "Yes, save it (Recommended)", agreed as FR93-FR97 and AC91-AC96 with AC50 amended in requirements commit 2428c7f). Owner quote: "While in clarifying I'd like it be a clickable button that you opens a pop up that is very chatty giving you the latest progress" / "When running this should also be clickable with the chatty pop up". On the Job screen (mobile/src/app/job/[id].tsx, with the logic in a testable helper beside mobile/src/ui/jobsScreen.ts, as FR89-FR92 work did), while the job is clarifying or running the state line is a button; tapping it opens a pop-up that can be closed. Its top part is a read-only running commentary in plain sentences, newest first, built by code (no model call) from what GET /v1/jobs/{id} already returns (events, stage and task changes, each check command with its result, questions asked, proposals, package and library-step requests, retries and send-backs). Its lower part is the live window: it shows the words from M51zzzf's live route as they arrive and, between calls or before the first, says in plain words that the AI is not writing right now and what the job is doing (for example running checks). While open it updates within about 2 seconds of a change on the Mac. Other states keep today's state line. Existing tests: the owner OK of 2026-10-25 (AC96) is a standing OK scoped to FR93-FR97: it covers updating existing tests that assert only behaviour FR93-FR97 replace (Cancel on a not-started job, the old change-box position, job model replies received in one piece, the old in-line sign-off diff), each such edit listed by commit in requirements Decisions; any other existing-test edit needs the owner's OK first (stop and ask); new tests are added freely. Focused tests only; the full server and mobile suites run once, at the end of the batch (AC96, M51zzzl). Phone (C1, C2) plus any shared type the phone needs (shared/api.ts); no job-engine change. Signals: none (C1/C2, about 3-4 production files, 3 worker tasks, one outcome).

Owns: FR93. Traces to: FR93, FR94, FR76, AC91, AC92.

Detail: `.harness/archive/M51zzzg.md`

## M51zzzh — On the scenario check step, the "What should change?" box sits above Approve and Reject

Status: DONE

### Outcome

FR95 (owner decision 2026-10-25 after the M52 redo #3 (requirements Decisions, "After the M52 redo #3: progress pop-up with live AI words, delete jobs, whole changed file"), "Build first, one test after (Recommended)", "Both, sentences + live AI (Recommended)", "Not-started and dead jobs (Recommended)", "Hide it, keep a copy (Recommended)", "Show removed lines in red (Recommended)", "Add 'Delete all dead jobs' (Recommended)", "Tests + the phone job (Recommended)", write-up agreed "Yes, save it (Recommended)", agreed as FR93-FR97 and AC91-AC96 with AC50 amended in requirements commit 2428c7f). Owner quote: "What should I change should be above approve and reject." On the "Check these scenarios" step of the Job screen (mobile/src/app/job/[id].tsx, Approve :439, box :453, Reject :467 today) the box is placed above the Approve and Reject buttons; behaviour is unchanged and FR86's keyboard rule applies. Existing tests: the owner OK of 2026-10-25 (AC96) is a standing OK scoped to FR93-FR97: it covers updating existing tests that assert only behaviour FR93-FR97 replace (Cancel on a not-started job, the old change-box position, job model replies received in one piece, the old in-line sign-off diff), each such edit listed by commit in requirements Decisions; any other existing-test edit needs the owner's OK first (stop and ask); new tests are added freely. Focused tests only; the full server and mobile suites run once, at the end of the batch (AC96, M51zzzl). Phone only (C1): no server or shared change. Signals: none (one file, 1-2 worker tasks).

Owns: FR95. Traces to: FR95, FR86, AC93.

Detail: `.harness/archive/M51zzzh.md`

## M51zzzi — Through the server, a not-started or dead job can be deleted: it leaves every list, keeps its record with a deletion mark, and "delete all dead jobs" returns how many

Status: DONE

### Outcome

FR96, server half (owner decision 2026-10-25 after the M52 redo #3 (requirements Decisions, "After the M52 redo #3: progress pop-up with live AI words, delete jobs, whole changed file"), "Build first, one test after (Recommended)", "Both, sentences + live AI (Recommended)", "Not-started and dead jobs (Recommended)", "Hide it, keep a copy (Recommended)", "Show removed lines in red (Recommended)", "Add 'Delete all dead jobs' (Recommended)", "Tests + the phone job (Recommended)", write-up agreed "Yes, save it (Recommended)", agreed as FR93-FR97 and AC91-AC96 with AC50 amended in requirements commit 2428c7f). Owner quote: "I need an option to delete pending jobs". New job routes beside cancel and throw-away in server/src/http/jobRoutes.ts (paths and shapes the task's, added to shared/api.ts): delete one job, and delete all dead jobs optionally for one project. Delete is allowed for clarifying, waiting_for_you, queued (not started) and stuck, stopped, thrown_away, not_agreed (dead), and refused with a reason (409) for running, ready_for_sign_off, approved and interrupted. Deleting a not-started job cancels it first (FR65: it never runs); deleting a stuck or stopped job that still has a worktree or branch first removes them as throw-away does (FR72). The record stays where it is (~/.phone-models/jobs/<id>.json) unchanged apart from a deletion mark with its time; deleted jobs no longer appear in GET /v1/jobs under any filter, and GET /v1/jobs/{id} says the job was deleted. Nothing is erased. FR73's chat-waits rule does not apply. Existing tests: the owner OK of 2026-10-25 (AC96) is a standing OK scoped to FR93-FR97: it covers updating existing tests that assert only behaviour FR93-FR97 replace (Cancel on a not-started job, the old change-box position, job model replies received in one piece, the old in-line sign-off diff), each such edit listed by commit in requirements Decisions; any other existing-test edit needs the owner's OK first (stop and ask); new tests are added freely. Focused tests only; the full server and mobile suites run once, at the end of the batch (AC96, M51zzzl). Server (C4, C16): no mobile change, no live action, no restart. Signals: CONCURRENCY_LIFECYCLE (cancelling a queued job and removing a worktree before marking; reuses the existing cancel and throw-away paths) - one signal; seam check: the phone buttons are split out to M51zzzj.

Owns: FR96. Traces to: FR96, FR65, FR72, FR73, AC94.

Detail: `.harness/archive/M51zzzi.md`

## M51zzzj — On the phone, a not-started or dead job has a Delete button with a confirmation, and the Jobs screen deletes all dead jobs shown after one confirmation

Status: DONE

### Outcome

FR96, phone half (owner decision 2026-10-25 after the M52 redo #3 (requirements Decisions, "After the M52 redo #3: progress pop-up with live AI words, delete jobs, whole changed file"), "Build first, one test after (Recommended)", "Both, sentences + live AI (Recommended)", "Not-started and dead jobs (Recommended)", "Hide it, keep a copy (Recommended)", "Show removed lines in red (Recommended)", "Add 'Delete all dead jobs' (Recommended)", "Tests + the phone job (Recommended)", write-up agreed "Yes, save it (Recommended)", agreed as FR93-FR97 and AC91-AC96 with AC50 amended in requirements commit 2428c7f). The Job screen has a Delete button with a confirmation for the seven deletable states; for a not-started job it replaces today's Cancel (mobile/src/app/job/[id].tsx :694-700). The Jobs screen (mobile/src/app/jobs.tsx, logic in mobile/src/ui/jobsScreen.ts) has "Delete all dead jobs": after one confirmation it deletes every dead job shown under the current filter (FR90) through M51zzzi's route and reports how many, or says there are none and deletes nothing. Deleted jobs disappear from the list and filters; opening a deleted job's id (old link or notification) says it was deleted; a job deleted while its progress pop-up is open closes the pop-up and says the job is gone. Existing tests: the owner OK of 2026-10-25 (AC96) is a standing OK scoped to FR93-FR97: it covers updating existing tests that assert only behaviour FR93-FR97 replace (Cancel on a not-started job, the old change-box position, job model replies received in one piece, the old in-line sign-off diff), each such edit listed by commit in requirements Decisions; any other existing-test edit needs the owner's OK first (stop and ask); new tests are added freely. Focused tests only; the full server and mobile suites run once, at the end of the batch (AC96, M51zzzl). Phone (C1, C2): no server change. Signals: none (C1/C2, about 3-4 production files, 2-3 worker tasks, one outcome).

Owns: none owned. Traces to: FR96, FR90, FR93, AC94.

Detail: `.harness/archive/M51zzzj.md`

## M51zzzk — Through the server, a ready-for-sign-off or approved job lists its changed files and serves each whole file with added and removed lines marked in place

Status: DONE

### Outcome

FR97, server half (owner decision 2026-10-25 after the M52 redo #3 (requirements Decisions, "After the M52 redo #3: progress pop-up with live AI words, delete jobs, whole changed file"), "Build first, one test after (Recommended)", "Both, sentences + live AI (Recommended)", "Not-started and dead jobs (Recommended)", "Hide it, keep a copy (Recommended)", "Show removed lines in red (Recommended)", "Add 'Delete all dead jobs' (Recommended)", "Tests + the phone job (Recommended)", write-up agreed "Yes, save it (Recommended)", agreed as FR93-FR97 and AC91-AC96 with AC50 amended in requirements commit 2428c7f). Owner quote: "On a finished job you should have a button that shows the files changed and clicking on them shows you the full code in that file with new code highlighted". New read-only job routes (paths and shapes the task's, added to shared/api.ts) beside the sign-off view (server/src/jobs/signOff.ts:48, jobRoutes.ts:163): for a ready_for_sign_off job (from the worktree's branch) or an approved job (from its kept branch; the worktree is gone), the list of files the job changed with lines added and removed (FR72), and for one file the whole file as on the branch's final commit with added lines and removed lines marked at the place they were removed; a deleted file is served whole as removed; a file the Mac reads as not plain text, or longer than 5 000 lines, is refused with a reason in words; other states are refused. Existing tests: the owner OK of 2026-10-25 (AC96) is a standing OK scoped to FR93-FR97: it covers updating existing tests that assert only behaviour FR93-FR97 replace (Cancel on a not-started job, the old change-box position, job model replies received in one piece, the old in-line sign-off diff), each such edit listed by commit in requirements Decisions; any other existing-test edit needs the owner's OK first (stop and ask); new tests are added freely. Focused tests only; the full server and mobile suites run once, at the end of the batch (AC96, M51zzzl). Server (C4, C16): no mobile change, no live action, no restart. Signals: none (one route file plus a helper, 2-3 worker tasks, one outcome).

Owns: FR97. Traces to: FR97, FR72, AC95.

Detail: `.harness/archive/M51zzzk.md`

## M51zzzl — On the phone, Files changed lists a finished job's files and opens each whole file with green and red lines, and the batch's full server and mobile suites pass

Status: DONE

### Outcome

FR97, phone half, and AC96 end of batch (owner decision 2026-10-25 after the M52 redo #3 (requirements Decisions, "After the M52 redo #3: progress pop-up with live AI words, delete jobs, whole changed file"), "Build first, one test after (Recommended)", "Both, sentences + live AI (Recommended)", "Not-started and dead jobs (Recommended)", "Hide it, keep a copy (Recommended)", "Show removed lines in red (Recommended)", "Add 'Delete all dead jobs' (Recommended)", "Tests + the phone job (Recommended)", write-up agreed "Yes, save it (Recommended)", agreed as FR93-FR97 and AC91-AC96 with AC50 amended in requirements commit 2428c7f). On a job that is ready_for_sign_off or approved, a "Files changed" button lists the files the job changed with lines added and removed; tapping one opens a read-only view of the whole file from M51zzzk's routes, added lines highlighted green, removed lines shown in red at the place they were removed, a deleted file whole in red, and the refusal for non-text or over-5 000-line files in words. Today's in-line diff at sign-off may be replaced by this view. Then the end-of-batch check for AC91-AC95 (AC96): server typecheck and the full server suite (run in foreground groups: the whole suite takes about 16 minutes, over the 10-minute shell limit) and mobile typecheck and the full mobile suite pass with counts recorded, and every existing test edited in the batch asserted only behaviour FR93-FR97 replace and is listed by commit in requirements Decisions. Existing tests: the owner OK of 2026-10-25 (AC96) is a standing OK scoped to FR93-FR97: it covers updating existing tests that assert only behaviour FR93-FR97 replace (Cancel on a not-started job, the old change-box position, job model replies received in one piece, the old in-line sign-off diff), each such edit listed by commit in requirements Decisions; any other existing-test edit needs the owner's OK first (stop and ask); new tests are added freely. Focused tests only; the full server and mobile suites run once, at the end of the batch (AC96, M51zzzl). Phone (C1, C2) plus the batch check. Signals: none (C1/C2, about 3 production files, 3 worker tasks; one outcome plus its batch-closing check, as M51zzzc and M51zzze). After it is DONE, M52 (AC50 amended) is next: server restart with the owner's OK, Mac readiness re-check, then the phone run.

Owns: none owned. Traces to: FR97, FR93, FR94, FR95, FR96, AC95, AC96, AC50.

Detail: `.harness/archive/M51zzzl.md`

## M51zzzm — On the Jobs screen, "Delete all dead jobs" is a small link after the last job and still deletes only the filter's dead jobs after one confirmation

Status: DONE

### Outcome

FR98 (owner decision 2026-10-26 during the M52 final phone run at 08:42 (requirements Decisions, "During the M52 final run: smaller delete-all, one project choice"), "Shrink it, move it down (Recommended)", "Hide New job on 'All' (Recommended)", "Build them first, then test", write-up agreed "Yes, save it (Recommended)", agreed as FR98, FR99 and AC97-AC99 with FR89/FR90/FR96 amended by them and AC50 amended in requirements commit 9f5a2043). Owner quote: "Need to remove delete all dead jobs this is a huge button that will be rarely pressed." On the Jobs screen (mobile/src/app/jobs.tsx, logic in mobile/src/ui/jobsScreen.ts) the full-width "Delete all dead jobs" button above the job list (M51zzzj) becomes a small text link after the last job, reached by scrolling to the end of the list, and shown in the same place when the current filter has no jobs. Its behaviour is FR96's unchanged: one confirmation naming the current filter, deletes every dead job shown under that filter (all projects under "All") through M51zzzi's route, then reports how many, or that there were none. Existing tests: the owner OK of 2026-10-26 (AC99) is a standing OK scoped to FR98/FR99: it covers updating existing mobile tests that assert only the old layout (the full-width "Delete all dead jobs" button above the list, the project row inside New job, preselection in that row) to FR98/FR99, each such edit listed by commit in requirements Decisions; any other existing-test edit needs the owner's OK first (stop and ask); new tests are added freely. Focused tests only; mobile typecheck and the full mobile suite run once, at the end of the batch (AC99, M51zzzn). Phone only (C1, C2): no server change. Signals: none (C1/C2, about 1-2 production files, 1-2 worker tasks, one outcome).

Owns: FR98. Traces to: FR98, FR96, FR90, AC97, AC50.

Detail: `.harness/archive/M51zzzm.md`

## M51zzzn — New job asks for the job in the project chosen in the Jobs filter and is hidden with words on "All" or a not-ready project, and the batch's full mobile suite passes

Status: DONE

### Outcome

FR99 and AC99 end of batch (owner decision 2026-10-26 during the M52 final phone run at 08:42 (requirements Decisions, "During the M52 final run: smaller delete-all, one project choice"), "Shrink it, move it down (Recommended)", "Hide New job on 'All' (Recommended)", "Build them first, then test", write-up agreed "Yes, save it (Recommended)", agreed as FR98, FR99 and AC97-AC99 with FR89/FR90/FR96 amended by them and AC50 amended in requirements commit 9f5a2043). Owner quote: "We don't need the jobs on the bottom and the top, just top is fine." The New job form on the Jobs screen (mobile/src/app/jobs.tsx, mobile/src/ui/jobsScreen.ts, mobile/src/ui/jobsProjectFilter.ts) loses its own row of projects (FR89/FR90 preselection, M51zzzb/M51zzzd): a new job is asked for in the project chosen in FR90's filter row. With "All" chosen the form is hidden and the screen says "Pick a project to start a job" in its place; with a chosen project not ready for jobs (FR65) the form is hidden and the screen says in words that the project is not ready yet. Tapping a project on Projects (FR89) still opens Jobs with that project chosen, so New job is ready at once when the project is ready. Then the end-of-batch check for AC97-AC98 (AC99): mobile typecheck and the full mobile suite pass with counts recorded, no server file changes, and every existing test edited in the batch asserted only the old layout and is listed by commit in requirements Decisions. Existing tests: the owner OK of 2026-10-26 (AC99) is a standing OK scoped to FR98/FR99: it covers updating existing mobile tests that assert only the old layout (the full-width "Delete all dead jobs" button above the list, the project row inside New job, preselection in that row) to FR98/FR99, each such edit listed by commit in requirements Decisions; any other existing-test edit needs the owner's OK first (stop and ask); new tests are added freely. Focused tests only; mobile typecheck and the full mobile suite run once, at the end of the batch (AC99, M51zzzn). Phone only (C1, C2): no server change. Signals: none (C1/C2, about 2-3 production files, 2-3 worker tasks; one outcome plus its batch-closing check, as M51zzzc, M51zzze and M51zzzl). After it is DONE, M52 (AC50 amended 2026-10-26) is next: a read-only check that the bundle host serves the FR98/FR99 code (no server restart expected), then the phone run redone from step 0 reusing m52-ts.

Owns: FR99. Traces to: FR99, FR89, FR90, FR65, AC98, AC99, AC50.

Detail: `.harness/archive/M51zzzn.md`

## M52 — Ken Code jobs proven live on the owner's iPhone in Expo Go

Status: DONE

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. After M51 is DONE, and (amended AC50, 2026-10-19) only after AC61 passes (M51zu and M51zv DONE), the owner on their iPhone in Expo Go against the Mac creates a TypeScript project from the kit, asks for a small change, answers any questions, approves the scenarios, watches the job progress (closing and reopening the app once), sees one package request or a deliberately staged one, and approves at sign-off; chat is refused while the job runs; afterwards the branch exists on the Mac and is not merged. Screenshots and the job record are kept as evidence; the screenshots also show the FR85 ☰ menu open and the Projects create form visible with the keyboard open (FR86). Any restart of com.harness.server is asked first. A step that fails is recorded and brought to the owner, not repeated until it passes. Proof only; one signal IMPLEMENTATION_PLUS_LIVE_PROOF, not split. (AC64, 2026-10-20) It also waits behind M51zw, M51zx and M51zy: it starts only after AC64 passes (M51zy DONE) or the owner decides otherwise. (AC66, 2026-10-20) AC64 no longer gates it (M51zy DEFERRED); it now waits behind M51zz, M51zza, M51zzb and M51zzc: it starts only after AC66 passes (M51zzc DONE) or the owner decides otherwise. (AC69, 2026-10-21) AC66 no longer gates it (M51zzc DONE, AC66 passed, 1807e3a); it now waits behind M51zzd, M51zze and M51zzf: it starts only after AC69 passes (M51zzf DONE) or the owner decides otherwise. (AC72, 2026-10-21) AC69 no longer gates it (M51zzf DONE, AC69 passed at exactly 3 of 5, 90aae8c); it now waits behind M51zzg, M51zzh and M51zzi: it starts only after AC72 passes (M51zzi DONE) or the owner decides otherwise. (AC85, 2026-10-24) AC72 no longer gates it (M51zzi DEFERRED); M51zzz DONE (AC85 passed, 56e4efd) cleared the gate. (AC50 amended 2026-10-25, owner decision 2026-10-25 during the M52 phone session (requirements Decisions, "During the M52 phone session: project to jobs, a project filter, and the name warning"), "Build it first, then test", "Jobs screen, filtered (Recommended)", "Starts on 'All' (Recommended)", "Yes, fix it too (Recommended)", write-up agreed "Yes, save it (Recommended)", agreed as FR89, FR90, FR91, AC86-AC88 with AC50 amended in requirements commit 8a3978b) Phone steps 0-2 passed on 2026-10-25 (screenshots .harness/evidence/M52/owner-session-2026-10-25/), then the session paused for FR89-FR91: it now waits behind M51zzza, M51zzzb and M51zzzc and starts only after AC86-AC88 pass (M51zzzc DONE) or the owner decides otherwise; it is then redone from step 0, reusing the project m52-ts created on 2026-10-25 rather than creating another; the screenshots also show tapping m52-ts on Projects to open its jobs and the Jobs screen's project filter in use; before the session a read-only check confirms the bundle host serves the FR89-FR91 code. Still BLOCKED on the owner's phone session. (2026-10-25, M52 redo) The redo from step 0 failed at FR89 on the live phone (Jobs from a project tap had no project choices; Create said "Pick a project first."); diagnosis M52-T4 GAP_WITHIN_REQUIREMENTS (.harness/evidence/M52/redo-diagnosis.md); owner chose "Fix it first, then retest": it now waits behind M51zzzd and starts only after M51zzzd is DONE or the owner decides otherwise; it is then redone from step 0, reusing m52-ts. Still BLOCKED on the owner's phone session. (AC50 amended again 2026-10-25, owner decision 2026-10-25 during the M52 phone redo at 07:19 (requirements Decisions, "During the M52 phone redo: job questions one at a time"), "Build it first, then test", settings button "No, leave it", after the last answer "Check page, then Send (Recommended)", write-up agreed "Yes, save it (Recommended)" including the OK to update existing mobile tests that assert only the old all-on-one-screen layout, agreed as FR92, AC89-AC90 with AC50 amended in requirements commit 9f112cf) The redo #2 from step 0 reached step 6 at 07:19 (steps 0-5 worked; screenshot .harness/evidence/M52/owner-session-2026-10-25-redo2/01-0719-job-questions-all-on-one-screen.png) and the owner asked for the job questions one at a time (FR92): it now waits behind M51zzze and starts only after AC89-AC90 pass (M51zzze DONE) or the owner decides otherwise; it is then redone from step 0, still reusing m52-ts; if the job asks questions the screenshots also show one question on screen, Back used once, and the check page (FR92); before the session a read-only check confirms the bundle host serves the FR92 code; the job left waiting for answers at 07:19 is not used. Still BLOCKED on the owner's phone session. (2026-10-25, redo #3) The redo #3 from step 0 (10:24-11:50) covered steps 0-6 and took job 763cdd49-52c0-4279-add7-67b313b9bb38 to ready for sign-off; the owner then asked for five new changes, chose "Build first, one test after (Recommended)", and approves job 763cdd49 now: M52 now waits behind a roast-requirements round (fresh session) for those five changes and the milestones it produces (implemented and reviewed), then one more phone run covering the new screens and the leftover steps 7-10. Still BLOCKED. (AC50 amended 2026-10-25, owner decision 2026-10-25 after the M52 redo #3 (requirements Decisions, "After the M52 redo #3: progress pop-up with live AI words, delete jobs, whole changed file"), "Build first, one test after (Recommended)", "Both, sentences + live AI (Recommended)", "Not-started and dead jobs (Recommended)", "Hide it, keep a copy (Recommended)", "Show removed lines in red (Recommended)", "Add 'Delete all dead jobs' (Recommended)", "Tests + the phone job (Recommended)", write-up agreed "Yes, save it (Recommended)", agreed as FR93-FR97 and AC91-AC96 with AC50 amended in requirements commit 2428c7f) It now waits behind M51zzzf, M51zzzg, M51zzzh, M51zzzi, M51zzzj, M51zzzk and M51zzzl and starts only after AC91-AC96 pass (M51zzzl DONE) or the owner decides otherwise; then com.harness.server is restarted for the new code only after the owner agrees, a read-only check confirms the server and bundle host serve it, and one phone run covers FR93-FR97 and the leftover steps (close/reopen while a job runs, chat refused while it runs, a package request or none reported, sign-off approved with the Branch line), reusing m52-ts; steps already passed need not be redone unless the owner asks. Still BLOCKED. (AC50 amended 2026-10-26, owner decision 2026-10-26 during the M52 final phone run at 08:42 (requirements Decisions, "During the M52 final run: smaller delete-all, one project choice"), "Shrink it, move it down (Recommended)", "Hide New job on 'All' (Recommended)", "Build them first, then test", write-up agreed "Yes, save it (Recommended)", agreed as FR98, FR99 and AC97-AC99 with FR89/FR90/FR96 amended by them and AC50 amended in requirements commit 9f5a2043) The final phone run paused at 08:42 before step 2 (screenshot .harness/evidence/M52/owner-session-2026-10-26/): it now waits behind M51zzzm and M51zzzn and starts only after AC97-AC99 pass (M51zzzn DONE) or the owner decides otherwise; it is then redone from step 0, still reusing m52-ts; the screenshots also show the small "Delete all dead jobs" link at the bottom of the list and New job without its own project row (FR98, FR99). No server change, so no restart is expected; a read-only check before the session confirms the bundle host serves the FR98/FR99 code. Still BLOCKED.

Owns: none owned. Traces to: AC50, AC86, AC87, AC88, AC89, AC90, AC91, AC92, AC93, AC94, AC95, AC96, AC97, AC98, AC99.

Detail: `.harness/archive/M52.md`

## M53 — Through the server, a feature can be asked for on a ready project, is kept on the Mac across restarts, and holds its project until it ends

Status: DONE

### Outcome

FR100 (server). Walking skeleton of whole features: over HTTP the owner asks for a feature in their own words on a project ready for jobs (FR65; the same rule as FR99's New job); the feature is kept on the Mac (a feature store beside the job store), survives the server restarting, and shows one state from FR100's list (*asking* at first). From the moment it is asked for until it is *done*, *stopped* or *not agreed* the project is held: a new single job (FR65) or another feature on that project is refused with "This project has a feature underway: <feature title>"; other projects are unaffected. Before planning (FR103) gives the feature its title, the server needs a stand-in title for that message (a technical choice the milestone records; for example the description shortened). No model call yet (questions are M54). Architecture: features are realised inside C16 (jobs and projects, D-M36-1), with routes exposed by C4 from a separate route file as projectRoutes.ts/jobRoutes.ts are, and wire shapes declared in shared/api.ts (D-M49-1); the first implementing milestone records this under ## Deviations as Material: no (as D-M15-1 did for deep research). If implementation finds features need a new component or move a responsibility, that is material: stop and get the owner's agreement. Batch: Ken Code whole features, stage three (FR100-FR108, AC100-AC105, requirements commit 21076d0b, research reports/Whole features with local models.md). Owner choices that bind every milestone of the batch: one shared feature copy (feature branch); approve or send back the list (no editing or reordering); every job keeps today's owner stops; a failed job pauses and asks; the planner is FR82's review model with thinking on; up to 8 questions plus "That's enough"; up to 6 jobs; one feature per project at once; feature checks show progress only, never block. Existing tests (AC104): no existing test is edited without the owner's OK — stop and ask before any such edit, and list each OK'd edit by commit in requirements Decisions; the M51-audit standing OK (AC84) and the FR98/FR99 OK (AC99) do not cover FR100-FR108; new tests are added freely. Focused tests only in this milestone (owner 2026-10-18); server typecheck, the full server suite, mobile typecheck and the full mobile suite run once, at the end of the batch (AC104, M63). Single jobs outside a feature must behave exactly as before. Signals: none (C4/C16, about 3-4 production files, 2-3 worker tasks, one outcome).

Owns: FR100. Traces to: FR100, FR65, FR99, AC100.

Detail: `.harness/archive/M53.md`

## M54 — A feature reads the project's code and asks up to 8 questions one at a time, then moves to planning

Status: DONE

### Outcome

FR102, with FR101's call rules (model, thinking, context, schema attempts, log). Before asking, the feature model is given the owner's description, a code map made by server code (the project's file list and the names of the functions, classes and exported items in each file, capped in size), the project's step library phrases and scenario names, and is told to ask only what these cannot answer. It asks up to 8 questions, one call each, one at a time as FR92 shows job questions: multiple-choice with 2-4 options and one suggested; the owner taps an option or types an answer; each call sees all earlier answers; the model may say it has enough; "That's enough, write the plan" ends the questions; after the 8th answer planning starts (the feature is *planning*; the plan itself is M55). Each call goes to FR82's review model with thinking on at num_ctx 32 768, schema-checked, logged with FR41's fields, loading it unloads the job model; a schema failure is repeated up to twice and a third pauses the feature with the reason. Sharing the one-at-a-time slot with jobs is M56. Existing tests (AC104): no existing test is edited without the owner's OK — stop and ask before any such edit, and list each OK'd edit by commit in requirements Decisions; the M51-audit standing OK (AC84) and the FR98/FR99 OK (AC99) do not cover FR100-FR108; new tests are added freely. Focused tests only in this milestone (owner 2026-10-18); server typecheck, the full server suite, mobile typecheck and the full mobile suite run once, at the end of the batch (AC104, M63). Single jobs outside a feature must behave exactly as before. Signals: SUBSYSTEMS_GT_3 (C4, C5, C7, C16) — one signal, seam checked: the model swap and the FR41 log reuse FR82's existing review-model path unchanged, and the outcome is one demonstrable flow; not split.

Owns: FR102. Traces to: FR102, FR101, FR92, FR82, FR41, AC100.

Detail: `.harness/archive/M54.md`

## M55 — A feature proposes a job list with feature checks, and the owner approves it into a feature branch or sends it back with a note

Status: DONE

### Outcome

FR103, and FR104's branch creation on approval. The feature model returns, as one schema-checked answer, a feature title, an ordered list of 1-6 jobs (short title, plain-words request, the earlier jobs it builds on) and 2-4 feature checks in FR66's schema form, rendered by server code into well-formed `.feature` text; it is told each job is one small visible change touching one or two files, 3-4 jobs is the aim, and more than 6 must be answered "too big" with a suggested split. Code refuses more than 6 jobs, a job building on a later or unknown job, or fewer than 2 or more than 4 checks, and asks again (FR101's three attempts). The feature waits for plan approval; the owner approves, or rejects with a note and the model plans again with it; 3 rejections end the feature *not agreed*. "Too big" can only be rejected with a note or the feature stopped (stop is M60). On approval the server creates `ken-code/feature-<feature id>` from the project's current commit (the owner's uncommitted changes not included); nothing in the project changes before approval. Running the jobs is M57. Existing tests (AC104): no existing test is edited without the owner's OK — stop and ask before any such edit, and list each OK'd edit by commit in requirements Decisions; the M51-audit standing OK (AC84) and the FR98/FR99 OK (AC99) do not cover FR100-FR108; new tests are added freely. Focused tests only in this milestone (owner 2026-10-18); server typecheck, the full server suite, mobile typecheck and the full mobile suite run once, at the end of the batch (AC104, M63). Single jobs outside a feature must behave exactly as before. Signals: none (C4/C16 plus the existing C7 call path, about 3-4 production files, 3-4 worker tasks, one outcome).

Owns: FR103. Traces to: FR103, FR104, FR101, FR66, AC100.

Detail: `.harness/archive/M55.md`

## M56 — Feature-model calls share the Mac's one-at-a-time slot with jobs, and a call cut off by a restart is repeated

Status: DONE

### Outcome

FR101's slot rule, and FR108's restart rule for feature-model calls. Feature-model calls take the same one-at-a-time slot as a *running* job: while one runs, FR73's refusals apply to chat, web, deep research and model loading; a feature call waits for a running job to finish and the feature says it is waiting for the Mac. A feature whose model call was cut off by a server or Mac restart repeats that call on startup (its jobs follow FR75, unchanged). Placed before any feature job runs (M57) so a feature call and a job can never use the Mac at once. Existing tests (AC104): no existing test is edited without the owner's OK — stop and ask before any such edit, and list each OK'd edit by commit in requirements Decisions; the M51-audit standing OK (AC84) and the FR98/FR99 OK (AC99) do not cover FR100-FR108; new tests are added freely. Focused tests only in this milestone (owner 2026-10-18); server typecheck, the full server suite, mobile typecheck and the full mobile suite run once, at the end of the batch (AC104, M63). Single jobs outside a feature must behave exactly as before. Signals: CONCURRENCY_LIFECYCLE — one signal, seam checked: the slot is the existing FR73 one-at-a-time slot, reused, and the outcome is one rule demonstrable over HTTP; not split.

Owns: FR101. Traces to: FR101, FR73, FR108, FR75, AC100, AC102.

Detail: `.harness/archive/M56.md`

## M57 — An approved feature runs its jobs one at a time from the feature branch, each approval moving the branch on, until the feature is done

Status: DONE

### Outcome

FR104 (and FR108's *done*). After plan approval the feature's jobs run one at a time in list order. Each is an ordinary job (FR65-FR99) except: its worktree and branch `ken-code/<job id>` are made from the feature branch's latest commit (amends FR68 for feature jobs); its request is the planned request here (FR105's rewrite and handoff note fill the same seam in M58). When the owner approves a job (FR72) the server fast-forwards the feature branch to the job's final commit (job branch kept) and makes and queues the next job at once; feature jobs wait in FR65's queue; a fast-forward that is not possible pauses the feature with the reason. FR69's full run therefore covers every earlier job's checks. The last approval makes the feature *done*, naming the branch; nothing is merged or pushed. Existing tests (AC104): no existing test is edited without the owner's OK — stop and ask before any such edit, and list each OK'd edit by commit in requirements Decisions; the M51-audit standing OK (AC84) and the FR98/FR99 OK (AC99) do not cover FR100-FR108; new tests are added freely. Focused tests only in this milestone (owner 2026-10-18); server typecheck, the full server suite, mobile typecheck and the full mobile suite run once, at the end of the batch (AC104, M63). Single jobs outside a feature must behave exactly as before. Signals: CONCURRENCY_LIFECYCLE (a hook on job approval moving the feature on) — one signal, seam checked: jobs stay ordinary and the feature reacts to FR72's approval; not split.

Owns: FR104. Traces to: FR104, FR68, FR72, FR65, FR69, FR108, AC101.

Detail: `.harness/archive/M57.md`

## M58 — Each feature job's request is rewritten against the code as it now is, using a code-derived handoff note

Status: DONE

### Outcome

FR105, and FR104's handoff to the job's question and scenario calls. Just before each feature job is made, server code builds a handoff note from the feature branch: the description and answers, the approved list with each job's state, and for each approved job its files changed (lines added and removed), the function, class and exported names it added and its approved scenario names, plus how the last job ended; never a failed or thrown-away attempt's model conversation; capped in size, earliest jobs shortened first. The feature model gets the note, the code map (M54) and the planned request and returns the request rewritten to fit the code, keeping the planned goal; the job runs with it and its data carries the rewritten and planned requests; a rewrite that fails FR101's attempts falls back to the planned request and the job record says so. The job's question and scenario calls get the note and are told not to ask again what the feature's answers settle; everything else in the job is unchanged. Existing tests (AC104): no existing test is edited without the owner's OK — stop and ask before any such edit, and list each OK'd edit by commit in requirements Decisions; the M51-audit standing OK (AC84) and the FR98/FR99 OK (AC99) do not cover FR100-FR108; new tests are added freely. Focused tests only in this milestone (owner 2026-10-18); server typecheck, the full server suite, mobile typecheck and the full mobile suite run once, at the end of the batch (AC104, M63). Single jobs outside a feature must behave exactly as before. Signals: none (C16 with the existing C7 call path and C4 job data, about 3-4 production files, 3-4 worker tasks).

Owns: FR105. Traces to: FR105, FR104, FR101, FR102, AC101.

Detail: `.harness/archive/M58.md`

## M59 — After each feature job is approved the feature checks run on the feature branch and show progress without ever blocking, and the feature keeps a full record

Status: DONE

### Outcome

FR107, and FR108's feature record. After each feature job approval, and once more at the last, the server runs the feature checks against the feature branch's latest commit in a temporary worktree with the project's scenario command and the step library as it stands; each check passes, fails or is *not yet runnable* (a step with no definition yet). The feature's data shows "n of m feature checks pass" and each result. The checks never stop, pause or fail a feature and are never added to the project's own scenarios. Each feature job's scenario proposal (FR66) is offered the feature checks' step phrases as allowed new steps. The feature's record on the Mac holds every part FR108 lists. Placed after M57 and M58 so the record can hold handoff notes, rewrites and check runs. Existing tests (AC104): no existing test is edited without the owner's OK — stop and ask before any such edit, and list each OK'd edit by commit in requirements Decisions; the M51-audit standing OK (AC84) and the FR98/FR99 OK (AC99) do not cover FR100-FR108; new tests are added freely. Focused tests only in this milestone (owner 2026-10-18); server typecheck, the full server suite, mobile typecheck and the full mobile suite run once, at the end of the batch (AC104, M63). Single jobs outside a feature must behave exactly as before. Signals: none (C16 and C4, about 3 production files, 3 worker tasks; the record criterion closes FR108's server record).

Owns: FR107. Traces to: FR107, FR108, FR66, AC101, AC102.

Detail: `.harness/archive/M59.md`

## M60 — When a feature job does not finish, the feature pauses and the owner can try again, skip, re-plan the rest or stop the feature

Status: DONE

### Outcome

FR106. If a feature job becomes *stuck*, *not agreed* or *thrown away*, or is stopped and thrown away, the feature is *paused* and offers: try again (suggested; a new job for the same planned job, rewritten afresh from the feature branch's latest commit); skip it (only when no later job builds on it; the feature goes on); re-plan the rest (a new list for the jobs not yet approved, given the handoff note and reason, approved as in FR103, feature checks unchanged, 3 rejections return to *paused*); stop the feature (*stopped*, branch kept with every approved job). The owner can stop a feature at any time, including a "too big" plan; a running job is stopped as FR73's Stop does and thrown away. A feature never deletes its branch. Existing tests (AC104): no existing test is edited without the owner's OK — stop and ask before any such edit, and list each OK'd edit by commit in requirements Decisions; the M51-audit standing OK (AC84) and the FR98/FR99 OK (AC99) do not cover FR100-FR108; new tests are added freely. Focused tests only in this milestone (owner 2026-10-18); server typecheck, the full server suite, mobile typecheck and the full mobile suite run once, at the end of the batch (AC104, M63). Single jobs outside a feature must behave exactly as before. Signals: CONCURRENCY_LIFECYCLE (stopping a running job from the feature) — one signal, seam checked: it reuses FR73's Stop and FR65's throw-away unchanged; not split.

Owns: FR106. Traces to: FR106, FR103, FR105, FR73, AC102.

Detail: `.harness/archive/M60.md`

## M61 — On the phone, New feature asks for a feature in the chosen project, features list above single jobs, and a feature's questions are answered one at a time

Status: DONE

### Outcome

FR100 and FR102 on the phone, and FR108's feature list and live updates. On the Jobs screen, "New feature" appears with a ready project chosen in FR90's filter and is hidden as FR99 hides New job; it asks for the feature in the owner's words. Features are listed above single jobs, follow the filter and show their one state ("job n of m" when running). The feature screen shows the waiting question alone (2-4 options, suggested marked, or typed words) with "That's enough, write the plan", says when it is waiting for the Mac or paused (with the reason), and re-reads the server while open as FR74 does (D-M49-1 polling). Phone only (C1, C2) over the M53-M56 routes. Existing tests (AC104): no existing test is edited without the owner's OK — stop and ask before any such edit, and list each OK'd edit by commit in requirements Decisions; the M51-audit standing OK (AC84) and the FR98/FR99 OK (AC99) do not cover FR100-FR108; new tests are added freely. Focused tests only in this milestone (owner 2026-10-18); server typecheck, the full server suite, mobile typecheck and the full mobile suite run once, at the end of the batch (AC104, M63). Single jobs outside a feature must behave exactly as before. Signals: none (C1/C2, about 3-4 production files, 2-3 worker tasks).

Owns: none (traces only). Traces to: FR100, FR102, FR108, FR90, FR99, FR92, FR74, AC103.

Detail: `.harness/archive/M61.md`

## M62 — On the phone, the proposed job list and feature checks can be approved or sent back with a note, and a feature job opens its job screen with the rewritten request

Status: DONE

### Outcome

FR103 and FR105 on the phone, and FR108's job list on the feature screen. The feature screen shows the proposed list (titles, requests, "builds on") and the feature checks in plain text with Approve and Reject with a note, or the "too big" answer with its suggested split (Reject with a note or Stop, never Approve). A running feature shows its job list with each job's state and "job n of m"; tapping a job opens its existing job screen, which shows the rewritten request with the planned one beneath it when the job's questions or scenarios reach the owner. Phone only (C1, C2). Existing tests (AC104): no existing test is edited without the owner's OK — stop and ask before any such edit, and list each OK'd edit by commit in requirements Decisions; the M51-audit standing OK (AC84) and the FR98/FR99 OK (AC99) do not cover FR100-FR108; new tests are added freely. Focused tests only in this milestone (owner 2026-10-18); server typecheck, the full server suite, mobile typecheck and the full mobile suite run once, at the end of the batch (AC104, M63). Single jobs outside a feature must behave exactly as before. Signals: none (C1/C2, about 3 production files, 2-3 worker tasks).

Owns: none (traces only). Traces to: FR103, FR105, FR108, AC103.

Detail: `.harness/archive/M62.md`

## M63 — On the phone, a feature shows its check progress, pause choices, stop and finish, and the batch's full server and mobile suites pass

Status: DONE

### Outcome

FR108 on the phone (and FR106/FR107 there), then the end of batch (AC104). The feature screen shows "n of m feature checks pass" with each check's result; a paused feature offers try again (suggested), skip only when the server says it is allowed, re-plan the rest and stop; Stop is offered at any time with a confirmation; a *done* feature shows the final feature-check result and names the feature branch, nothing merged or pushed. Then AC104: server typecheck and the full server suite (about 25 minutes; run in foreground groups of about 20 files, never in the background), mobile typecheck and the full mobile suite, all pass with counts recorded; single jobs outside a feature behave exactly as before; no existing test was edited without the owner's OK. Existing tests (AC104): no existing test is edited without the owner's OK — stop and ask before any such edit, and list each OK'd edit by commit in requirements Decisions; the M51-audit standing OK (AC84) and the FR98/FR99 OK (AC99) do not cover FR100-FR108; new tests are added freely. Focused tests only in this milestone (owner 2026-10-18); server typecheck, the full server suite, mobile typecheck and the full mobile suite run once, at the end of the batch (AC104, M63). Single jobs outside a feature must behave exactly as before. Signals: none (C1/C2, about 2-3 production files, 3 worker tasks; one outcome plus its batch-closing check, as M51zzzl and M51zzzn).

Owns: FR108. Traces to: FR108, FR106, FR107, AC103, AC104.

Detail: `.harness/archive/M63.md`

## M63a — Through the server, "delete all dead jobs" deletes only dead single jobs and leaves every feature job in place

Status: DONE

### Outcome

FR110 on the server (AC107). POST /v1/jobs/delete-dead, with and without a project, deletes only dead single jobs (jobs not made by a feature); a job made by a feature, dead or not (for example a stuck attempt that was tried again), is never deleted by it and stays in its feature's record; the count it returns covers only the single jobs it deleted. Deleting one job by itself (POST /v1/jobs/{id}/delete, FR96) is unchanged, including for a dead feature job. Server only (C4, C16 as M51zzzi). Existing tests (AC108): an existing test may be updated only where it pins the replaced behaviour (features listed above single jobs in one list; both forms on one screen; delete-all removing feature jobs; owner OK 2026-10-27), and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Focused tests only in this milestone (owner 2026-10-18); server typecheck, the full server suite, mobile typecheck and the full mobile suite run once, at the end of the batch (AC108, M63c). Planned 2026-10-27 from requirements 28b3e9c7 (FR109-FR110, AC106-AC108), inserted before M64. Signals: none (C4/C16, about 1-2 production files, 2-3 worker tasks).

Owns: FR110. Traces to: FR110, FR96, FR98, AC107, AC108.

Detail: `.harness/archive/M63a.md`

## M63b — The Jobs screen opens on a Features tab left of a Jobs tab, the Jobs tab lists only single jobs, and each tab shows only its own new-item form

Status: DONE

### Outcome

FR109 tabs, Jobs tab and forms on the phone (AC106 part). Under FR90's filter row the Jobs screen has two tabs, Features on the left and Jobs on the right; it always opens on Features, from the menu and from a project tap (FR89), and the chosen tab is not stored on the phone; the filter applies to both tabs. The Jobs tab lists only single jobs, otherwise as today (FR90, FR96, FR98), and its small "Delete all dead jobs" link covers only the dead single jobs shown (FR110, served by M63a). The Features tab shows only the New feature form and the Jobs tab only the New job form, each hidden with words under "All" and for a not-ready project as FR99 says; a project held by a feature still refuses as FR100 says. An empty tab says so in words. In this slice the Features tab lists features as the screen does today; the closed/open cards are M63c. Phone only (C1, C2). Existing tests (AC108): an existing test may be updated only where it pins the replaced behaviour (features listed above single jobs in one list; both forms on one screen; delete-all removing feature jobs; owner OK 2026-10-27), and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Focused tests only in this milestone (owner 2026-10-18); server typecheck, the full server suite, mobile typecheck and the full mobile suite run once, at the end of the batch (AC108, M63c). Signals: none (C1/C2, about 2-3 production files, 3 worker tasks).

Owns: none (traces only). Traces to: FR109, FR110, FR89, FR90, FR98, FR99, FR100, AC106.

Detail: `.harness/archive/M63b.md`

## M63c — On the Features tab each feature is a closed card that opens to show its jobs and an Open feature button, and the batch's full server and mobile suites pass

Status: DONE

### Outcome

FR109 feature cards on the phone (AC106 rest), then the end of batch (AC108). One card per feature that follows the filter, newest first, naming its project under "All"; every card starts closed each time the screen opens. Closed: title, a bar with one part per planned job (done / running / not started), the state in words (FR100, "job n of m" while running), "n of m checks pass" (FR107), and "Job n of m: waiting for you" when the current job waits for the owner (questions, checks, package request or sign-off). Tapping opens it and tapping again closes it. Open: the planned jobs in order with their states; a started job opens its existing job screen (latest attempt when tried more than once); a not-started job shows its planned request and what it builds on; an "Open feature >" button opens the existing feature screen (FR108). FR109 is phone only: if the feature list lacks per-job detail the phone uses the existing feature detail route; any server change needed is a stop-and-ask. Then AC108: server typecheck and the full server suite (about 25+ minutes; foreground groups of about 20 files, never in the background), mobile typecheck and the full mobile suite, all pass with counts recorded. Existing tests (AC108): an existing test may be updated only where it pins the replaced behaviour (features listed above single jobs in one list; both forms on one screen; delete-all removing feature jobs; owner OK 2026-10-27), and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Focused tests only in this milestone (owner 2026-10-18); server typecheck, the full server suite, mobile typecheck and the full mobile suite run once, at the end of the batch (AC108, M63c). Signals: none (C1/C2, about 2-3 production files, 3-4 worker tasks; one outcome plus its batch-closing check, as M63 and M51zzzn).

Owns: FR109. Traces to: FR109, FR108, FR107, FR100, AC106, AC108.

Detail: `.harness/archive/M63c.md`

## M63d — The Features and Jobs tabs are one full-width bar of two equal halves with a teal underline on the chosen tab, not pill buttons, and the heading stays "Jobs"

Status: DONE

### Outcome

FR109 *Look* for the tab bar on the phone (AC109 tab part). Under FR90's filter row the Features|Jobs tabs become one full-width bar split into two equal halves (Features left, Jobs right), each at least 44 points tall, with a thin divider line under the whole bar; the chosen tab's label is bold and teal with a teal line (about 2 points) under its half, the other tab's label plain grey with no line; the tabs are no longer bordered pill buttons styled like the project filter chips. The screen heading stays "Jobs" on both tabs and the floating settings button is not moved. Everything M63b proved about the tabs still holds (opens on Features from the menu and a project tap, tab not stored, filter on both tabs, one form per tab with FR99's hidden states, empty-tab words). Existing tests (AC110): an existing test may be updated only where it pins the replaced tab or card look (pill-style tabs; the old card layout; owner OK 2026-10-28), and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Focused tests only in this milestone (owner 2026-10-18); mobile typecheck and the full mobile suite run once, at the end of the batch (AC110, M63e). Server code is not changed (AC110); phone only (C1). Colours follow the app's existing teal/grey palette, not new colours (requirements decision 2026-10-28). Signals: none (C1, about 1-2 production files: mobile/src/ui/jobsTabs.ts and mobile/src/app/jobs.tsx; 2-3 worker tasks).

Owns: none (traces only). Traces to: FR109, FR90, FR99, AC109, AC110.

Detail: `.harness/archive/M63d.md`

## M63e — Each feature card looks like the mockup closed and open, and the batch's full mobile suite passes

Status: DONE

### Outcome

FR109 *Look* for the feature cards on the phone (AC109 card part), then the end of batch (AC110). Closed card: first row the feature title, then its project (only under "All"), then a ▸ at the right end; under it the feature's request in grey, at most two lines, cut off with "…"; then the per-job bar in three clearly different shades (done / running / not started); then one row with the state in words on the left (including "Job n of m: waiting for you") and "n of m checks pass" on the right; then a small grey hint "Tap to show its n jobs". The whole card is one tappable button that opens and closes it. Open card: ▾ and "Tap to hide its jobs", then the planned jobs inside one box with a rounded border, one row per job at least 44 points tall showing its number, its name, its state and a ›; under the box the bordered "Open feature ›" button with teal text. Everything M63c proved about the cards still holds. If the feature list lacks the request text the phone uses what GET /v1/features already returns; any server change is a stop-and-ask (AC110: server code is not changed). Then AC110: mobile typecheck and the full mobile suite pass with counts recorded. Existing tests (AC110): an existing test may be updated only where it pins the replaced tab or card look (pill-style tabs; the old card layout; owner OK 2026-10-28), and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Focused tests only in this milestone (owner 2026-10-18); mobile typecheck and the full mobile suite run once, at the end of the batch (AC110, M63e). Server code is not changed (AC110); phone only (C1). Colours follow the app's existing teal/grey palette, not new colours (requirements decision 2026-10-28). Signals: none (C1, about 1-2 production files: mobile/src/ui/featureCards.ts and mobile/src/app/jobs.tsx; 3 worker tasks; one outcome plus its batch-closing check, as M63c and M51zzzn).

Owns: none (traces only). Traces to: FR109, FR107, FR108, FR100, AC109, AC110.

Detail: `.harness/archive/M63e.md`

## M63f — Jobs is reached only by tapping a project: the menu has no Jobs entry, the heading is the project's name, and there is no project filter row

Status: DONE

### Outcome

FR111 on the phone, its way in and heading (AC111 navigation part). The ☰ menu (conversations list in coding mode) no longer lists Jobs: it shows Projects, Models and Settings. Tapping a project on the Projects screen (FR89) is the only way to the Jobs screen, which opens on the Features tab and always shows that one project: the screen heading is the project's name instead of "Jobs" on both tabs, on one line, cut off with "…" when too long; the back control to Projects stays as today. The row of project choices ("All" and one per project) is removed and the Features | Jobs tab bar (FR109 *Look*) sits directly under the header; both tabs list only that project's features and single jobs. Opening the Jobs screen without a project (for example an old /jobs link) goes to the Projects screen instead. Existing tests (AC112): an existing test may be updated only where it pins the removed behaviour (the filter row and "All"; the ☰ menu's Jobs entry; the "Jobs" heading; "Pick a project" messages; cards naming a project under "All"; owner OK 2026-10-28, "Yes, update them"), and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Focused tests only in this milestone (owner 2026-10-18); mobile typecheck and the full mobile suite run once, at the end of the batch (AC112, M63g). Server code is not changed (AC112); phone only (C1). Signals: none (C1, about 3-4 production files: mobile/src/app/_layout.tsx, the header menu helper (headerMenu.ts JOBS_ITEM), mobile/src/app/jobs.tsx, possibly mobile/src/app/projects.tsx; 3 worker tasks).

Owns: FR111. Traces to: FR111, FR89, FR90, FR85, FR109, AC111, AC112.

Detail: `.harness/archive/M63f.md`

## M63g — The Jobs screen's forms, empty states, Delete all and feature cards act on its one project, and the batch's full mobile suite passes

Status: DONE

### Outcome

FR111 on the phone, the one project throughout (AC111 rest), then the end of batch (AC112). Both tabs' empty states say so in words naming the project. New feature and New job always ask in the screen's project and follow FR99's other rules (hidden with words when the project is not ready; a project held by a feature still refuses as FR100 says); the "Pick a project to start a job" and "Pick a project to start a feature" messages go. "Delete all dead jobs" (FR98, FR110) acts on that project's dead single jobs only, and its confirmation names the project. Feature cards never name a project (the 'project only under "All"' detail of FR109 *Look* goes). Everything AC106 and AC109 prove still holds apart from what FR111 removes (filter, "All", menu entry, "Jobs" heading). Accepted side effect (FR111): a job whose project is not in the Mac's project list is no longer visible on the phone; it stays on the Mac unchanged - nothing is built for it. Then AC112: mobile typecheck and the full mobile suite pass with counts recorded. Existing tests (AC112): an existing test may be updated only where it pins the removed behaviour (the filter row and "All"; the ☰ menu's Jobs entry; the "Jobs" heading; "Pick a project" messages; cards naming a project under "All"; owner OK 2026-10-28, "Yes, update them"), and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Focused tests only in this milestone (owner 2026-10-18); mobile typecheck and the full mobile suite run once, at the end of the batch (AC112, M63g). Server code is not changed (AC112); phone only (C1). Signals: none (C1, about 2-3 production files: mobile/src/app/jobs.tsx, mobile/src/ui/featureCards.ts, the delete-all link helper; 3 worker tasks; one outcome plus its batch-closing check, as M63c and M63e).

Owns: none (traces only). Traces to: FR111, FR98, FR99, FR100, FR109, FR110, AC111, AC112.

Detail: `.harness/archive/M63g.md`

## M63h — A feature's plan is written in two calls - the job list first, then 1-2 checks per job that each name the job they check

Status: DONE

### Outcome

FR112 on the server, the two calls (AC113 server part, re-plan aside). Planning (FR103) becomes two feature-model calls, each with FR101's schema check, attempts and log line. The plan call returns the title and the job list, or "too big", as today, and no checks. Only when it returns a list does the checks call run: it is given the owner's description and answers, the code map, the step library phrases and scenario names (FR102), and the job list, and returns for each job 1-2 feature checks in FR66's Given/When/Then form, each naming the one job (by its number) whose visible result it checks; it is told to check only what the jobs build, that it may use new step phrases, and not to use a library phrase that checks something else. Refused and asked again (FR101's attempts, then the feature pauses with the reason): a job with no check or more than 2; a check naming no job or an unknown job; two checks with the same name; a check failing FR66's form. The 2-4 checks per feature rule is replaced by 1-2 per job. A rejection with a note runs both calls again, the checks call given the new list. The feature record (FR108) keeps every checks call and every set of checks proposed. The feature's HTTP answer (GET /v1/features/<id>) carries each check's job number so the phone (M63l) and the jobs (M63j) can use it. Existing tests (AC116): an existing test may be updated only where it pins the behaviour this batch replaces (one planning call returning checks; 2-4 checks per feature; owner OK 2026-10-28, recorded in AC116), and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Focused tests only in this milestone (owner 2026-10-18); server and mobile typecheck and the full suites run once, at the end of the batch (AC116, M63l). Server only (C4, C7, C16); no phone change in this slice. Signals: none (about 3-4 production files: server/src/jobs/featurePlan.ts, featureStore.ts, the feature route/types; 3-4 worker tasks; one outcome).

Owns: FR112. Traces to: FR112, FR101, FR102, FR103, FR108, FR66, AC113, AC116.

Detail: `.harness/archive/M63h.md`

## M63i — Re-planning the rest of a feature keeps the approved jobs' checks, writes checks for the new jobs only, and drops checks of removed jobs

Status: DONE

### Outcome

FR112 *Re-plan the rest* on the server (AC113 re-plan part). After the re-plan call (FR106), the approved jobs' checks are kept unchanged; the checks call writes checks for the new jobs only, given the kept checks as well as the whole list; checks of jobs dropped by the re-plan are removed. The new list and its new checks are shown and approved together as FR106 says, and the record keeps the re-plan's checks call. Builds on M63h's checks-call and job-number shape. Existing tests (AC116): an existing test may be updated only where it pins the behaviour this batch replaces (checks unchanged on re-plan; owner OK 2026-10-28, recorded in AC116), and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Focused tests only in this milestone (owner 2026-10-18); server and mobile typecheck and the full suites run once, at the end of the batch (AC116, M63l). Server only (C4, C7, C16). Signals: none (about 1-2 production files: server/src/jobs/featurePlan.ts re-plan path and its caller; 2 worker tasks; one outcome).

Owns: none (traces only). Traces to: FR112, FR106, FR108, AC113, AC116.

Detail: `.harness/archive/M63i.md`

## M63j — Each feature job must carry its own feature checks in its scenarios, reaches ready for sign-off only when they pass, and leaves them in the project's scenarios

Status: DONE

### Outcome

FR113 on the server (AC114). A feature job's scenario proposal (FR66) must contain that job's feature checks (FR112, by job number) word for word, labelled *new*; the model may add other scenarios as FR66 allows. A proposal that leaves one out or changes it is refused and asked again as FR66 does with other bad proposals. They then go through the job's check approval, red gate, work and FR69's checks like any other new scenario, so the job reaches *ready for sign-off* only when they pass, and on approval they are part of the project's scenarios on the feature branch. A job needing a tool asks through the existing package request (nothing new to build). FR107's progress run after each approval is unchanged (a later job's checks show as failing or *not yet runnable* until that job is done). Existing tests (AC116): an existing test may be updated only where it pins the behaviour this batch replaces (feature checks never added to the project's scenarios; owner OK 2026-10-28, recorded in AC116), and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Focused tests only in this milestone (owner 2026-10-18); server and mobile typecheck and the full suites run once, at the end of the batch (AC116, M63l). Server only (C4, C7, C16). Signals: none of the named six (about 3-4 production files: the scenario-proposal check in the job pipeline, server/src/jobs/featureHandoff.ts, featureChecks.ts, featureJobs.ts; 3-4 worker tasks; one outcome). Riskiest slice of the batch: it changes what the job pipeline accepts, so routing should treat the proposal-check change as at least Mid.

Owns: FR113. Traces to: FR113, FR112, FR104, FR107, FR66, FR69, AC114, AC116.

Detail: `.harness/archive/M63j.md`

## M63k — A new TypeScript or Python project starts empty - tools and config only - and every project command passes on it

Status: DONE

### Outcome

FR114 on the server (AC115). Both starter kits (kits/typescript, kits/python) keep their tools, config and FR63 commands (typecheck, lint, unit tests, scenarios) but carry no source code, unit test, scenario or step definition. On a new, empty project each of the project's commands succeeds (no tests or scenarios counts as passing), so creation still runs the kit's checks as today. The greeting sample is kept only as a fixture of the Mac's own tests, and tests that used it use the fixture copy. Existing projects (such as test-frontend and m52-ts) are not changed. Known risk from reconnaissance: some runners exit non-zero when they find no tests (pytest exits 5, bun test reports no tests found), so the kit's commands may need adjusting so an empty project passes; that is kit config, inside FR114. Existing tests (AC116): an existing test may be updated only where it pins the behaviour this batch replaces (the greeting sample in new projects; owner OK 2026-10-28, recorded in AC116), and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Focused tests only in this milestone (owner 2026-10-18); server and mobile typecheck and the full suites run once, at the end of the batch (AC116, M63l). Server and kits only (C4, C9, C16, as M37). Signals: none (kits/typescript, kits/python, server/src/jobs/createProject.ts possibly, fixture copy; 3 worker tasks; one outcome).

Owns: FR114. Traces to: FR114, FR64, FR63, AC115, AC116.

Detail: `.harness/archive/M63k.md`

## M63l — On the phone each job's checks show under that job on the plan and feature screens, and the batch's full server and mobile suites pass

Status: DONE

### Outcome

FR112 *Phone* (AC113 mobile part), then the end of batch (AC116). The plan screen and the feature screen show each job's checks under that job, using the job number M63h added to GET /v1/features/<id>. Then AC116: server typecheck and the full server suite, and mobile typecheck and the full mobile suite, pass with counts recorded; every existing test edited since M63h's Baseline pins the replaced behaviour (one planning call returning checks; 2-4 checks per feature; checks unchanged on re-plan; feature checks never added to the project's scenarios; the greeting sample in new projects; owner OK 2026-10-28) and is listed by file and test name in Evidence; no other existing test was edited without the owner's OK. The full server suite takes ~25 min, over the 10-minute shell limit: run it in foreground groups of about 20 files, never in the background. New tests are added freely. Phone C1, C2 for the screens. Signals: none (about 2-3 production files: the plan screen, the feature screen and their helper; 3 worker tasks; one outcome plus its batch-closing check, as M63c and M63g).

Owns: none (traces only). Traces to: FR112, FR103, FR108, AC113, AC116.

Detail: `.harness/archive/M63l.md`

## M63m — A feature's questions come in rounds of 1-5 asked back to back, up to 3 rounds, before planning starts

Status: DONE

### Outcome

FR115 on the server (AC117 server part). After reading the code as FR102 says, each feature-model question call returns either a round of 1-5 questions (each multiple-choice with 2-4 options, one marked suggested) or "enough"; code refuses a round with no question or more than 5, or a question failing that form, and asks again (FR101's attempts; what happens after the last attempt is FR116, built in M63o - until then the existing pause stands). The answers to a round arrive together through the answers route; the next call sees every earlier question and answer and returns another round or "enough". At most 3 rounds; after the third round's answers planning starts. "That's enough, write the plan" (POST /v1/features/<id>/enough) while a round is waiting ends the questions at once. The feature record (FR108) keeps every round, its answers and its call. A feature waiting on a single question stored before this change is served as a round of one. GET /v1/features/<id> carries the waiting round so the phone (M63s) can show it. Existing tests (AC121): an existing test may be updated only where it pins the behaviour this batch replaces (one feature question per call; owner OK 2026-10-28, recorded in AC121), and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Every source-changing task in this batch is itself built red, green, refactor (the harness's own practice). Focused tests only in this milestone (owner 2026-10-18); server and mobile typecheck and the full suites run once, at the end of the batch (AC121, M63t). Server only (C4, C7, C16); no phone change in this slice. Signals: none (about 3-4 production files: server/src/jobs/featureQuestions.ts, featureStore.ts, server/src/http/featureRoutes.ts answers/enough routes; 3-4 worker tasks; one outcome).

Owns: FR115. Traces to: FR115, FR101, FR102, FR108, AC117, AC121.

Detail: `.harness/archive/M63m.md`

## M63n — When the checks call cannot fill every job, a fix-up call asks only for the missing jobs, and if that fails the owner can try again, carry on without those checks, or stop

Status: DONE

### Outcome

FR116 *Checks fix-up* and its pause on the server (AC118 fix-up part). When the checks call (FR112) has used its 3 attempts, code keeps, from the last answer that was in the right overall form, the checks of every job that has 1-2 valid checks, and runs one fix-up call asking for checks for the remaining jobs only, given the job list and the kept checks, with FR101's 3 attempts. Kept and fix-up checks together must meet FR112's rules; a success reaches plan approval as today. If no answer was in the right overall form, the fix-up call asks for every job. A failed fix-up pauses the feature saying in plain words which step failed and why, and offers try again (suggested; the fix-up runs again with 3 fresh attempts), carry on without it (the jobs still without checks go ahead with none, shown as "no check" - GET /v1/features/<id> marks them so the phone (M63s) can show it - and FR113 does not apply to those jobs) and stop the feature. The feature record keeps each fix-up call and each choice made. This is the exact failure that stuck feature 4327e359 (job 3 had no check). Existing tests (AC121): an existing test may be updated only where it pins the behaviour this batch replaces (a feature pause offering only stop; owner OK 2026-10-28, recorded in AC121), and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Every source-changing task in this batch is itself built red, green, refactor (the harness's own practice). Focused tests only in this milestone (owner 2026-10-18); server and mobile typecheck and the full suites run once, at the end of the batch (AC121, M63t). Server only (C4, C7, C16). Signals: none (about 3-4 production files: server/src/jobs/featurePlan.ts checks path, featureJobs.ts pauseChoices, featureStore.ts, featureRoutes.ts choice route; the FR113 exemption in the feature job's scenario-proposal check; 4 worker tasks; one outcome).

Owns: FR116. Traces to: FR116, FR112, FR113, FR101, FR108, AC118, AC121.

Detail: `.harness/archive/M63n.md`

## M63o — Every feature pause names the step that failed and offers a way on - try again, carry on without it where something can be left out, or stop - including features paused before this change

Status: DONE

### Outcome

FR116 *Every pause offers a way on* and *Already paused* on the server (AC118 rest of server part). A feature paused because a feature-model question call failed its attempts (M63m's rounds), the plan call failed, a fast-forward failed (FR104), or a re-plan was rejected 3 times (FR106) says in plain words which step failed and why, and offers try again (suggested; that step runs again with 3 fresh attempts; for a fast-forward, the fast-forward is tried again) and stop the feature; after a failed question call it also offers carry on without it (the questions end and planning starts with the answers so far). A pause for a feature job that did not finish keeps FR106's choices; a job-request rewrite failure keeps FR105's fallback and does not pause. A feature paused before this change (pause reason only, no choices) offers the same choices for the step named in its pause reason (feature 4327e359 in test-frontend-3, paused on the checks form, shows try again, carry on without it, stop - tested with a fixture of that shape; the live feature is not touched by tests). No paused feature offers only stop. The record keeps each choice made. Builds on M63n's choices and fix-up. Existing tests (AC121): an existing test may be updated only where it pins the behaviour this batch replaces (a feature pause offering only stop; owner OK 2026-10-28, recorded in AC121), and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Every source-changing task in this batch is itself built red, green, refactor (the harness's own practice). Focused tests only in this milestone (owner 2026-10-18); server and mobile typecheck and the full suites run once, at the end of the batch (AC121, M63t). Server only (C4, C7, C16). Signals: none (about 3-4 production files: featurePlan.ts pause(), featureJobs.ts pauseChoices, featureRoutes.ts try-again/carry-on routes, featureStore.ts; 3-4 worker tasks; one outcome).

Owns: none (traces only). Traces to: FR116, FR115, FR104, FR105, FR106, FR108, AC118, AC121.

Detail: `.harness/archive/M63o.md`

## M63p — Every job task that changes source code first writes a failing unit test (red), then makes it pass and is committed (green); config-only tasks skip this

Status: DONE

### Outcome

FR118 *Red* and *Green* on the server (AC120 red/green part). The planning call (FR68) names each task's unit test file, and that file does not count toward FR68's 2 files. A task changing only config, settings, style or documentation files (decided by code from the task's file list) skips the stages. Red: the worker writes or extends only the task's unit test file; the server runs the task's unit test command with nothing else changed and the test must fail; a test that passes, or no test change, goes back to the worker with the reason and uses one of the task's FR71 attempts; lint of the test file must pass; typecheck errors caused only by code the task has not yet written are allowed; once it has failed, the test file is protected (FR67) for the rest of the job. Green: the worker changes the task's files to make it pass; FR69's checks run as today and must include the new test passing; the task is then committed. FR71's job time budget is unchanged; if jobs run out of time under this rule, that is brought to the owner, not tuned silently. Jobs already started when this ships finish under the old rule. Applies to single and feature jobs. Riskiest slice of the batch: it changes the job task pipeline, so routing should treat the stage change as at least Mid. Existing tests (AC121): an existing test may be updated only where it pins the behaviour this batch replaces (unit tests optional in a task; the 2-file cap counting test files; owner OK 2026-10-28, recorded in AC121), and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Every source-changing task in this batch is itself built red, green, refactor (the harness's own practice). Focused tests only in this milestone (owner 2026-10-18); server and mobile typecheck and the full suites run once, at the end of the batch (AC121, M63t). Server only (C4, C7, C16). Signals: CONCURRENCY_LIFECYCLE (the task lifecycle gains ordered stages) - one signal; seam check done: the refactor stage, stage records and commentary are cut out to M63q, leaving red then green as one reviewable outcome (about 4-5 production files: server/src/jobs/taskPlan.ts, jobs.ts task loop, taskFailFirst.ts, taskGuards.ts, jobStore.ts; 4-5 worker tasks).

Owns: FR118. Traces to: FR118, FR67, FR68, FR69, FR71, AC120, AC121.

Detail: `.harness/archive/M63p.md`

## M63q — After green each task gets one short tidy-up that is kept only if every check still passes, and the job record and commentary name each stage

Status: DONE

### Outcome

FR118 *Refactor* and stage records (AC120 rest). After a task's green commit (M63p) the worker gets one short tidy-up of the task's non-test files (a few turns, capped by code), then FR69's checks run again; if they all pass the tidy-up is committed, otherwise it is thrown away and the green commit stands. Refactor never fails or retries a task. The job record (FR76) keeps each stage's result (red, green, refactor), and FR93's commentary names the stage ("Task 2: red, the new test fails as expected") - on the server in the record and on the phone in the job commentary built from it. Existing tests (AC121): an existing test may be updated only where it pins the behaviour this batch replaces (unit tests optional in a task; owner OK 2026-10-28, recorded in AC121), and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Every source-changing task in this batch is itself built red, green, refactor (the harness's own practice). Focused tests only in this milestone (owner 2026-10-18); server and mobile typecheck and the full suites run once, at the end of the batch (AC121, M63t). Server C4, C7, C16 and the phone's job commentary (C1). Signals: none (about 3 production files: jobs.ts task loop, jobStore.ts stage results, mobile/src/ui/jobProgress.ts jobCommentary; 3 worker tasks; one outcome).

Owns: none (traces only). Traces to: FR118, FR69, FR76, FR93, AC120, AC121.

Detail: `.harness/archive/M63q.md`

## M63r — While a feature is asking, planning or running, the Mac serves what its model is writing live and a plain-words account of everything the feature has done

Status: DONE

### Outcome

FR117 on the server (AC119 server part). Feature-model calls are received from Ollama as a stream, returning exactly what they return today (same request, content, caps, timeouts and failure handling). While a feature-model call runs, a live route for the feature serves the words it is writing, thinking and answer both, as they arrive; while a feature job is running it serves that job's FR94 live words; between calls it says in plain words what is happening, including "Waiting for you" or "Waiting for the Mac". A running commentary in plain sentences, newest first, is built by code (no model call) from the feature record (FR108): questions asked and answered, each feature-model call and its outcome, plans and checks proposed, owner decisions, each job made and how it ended, feature-check runs, pauses and choices; it is served over HTTP for the phone (M63t). Live words are not written to disk; only the record's existing entries are kept. Existing tests (AC121): an existing test may be updated only where it pins the behaviour this batch replaces (none expected; feature-model calls returning unchanged content; owner OK 2026-10-28, recorded in AC121), and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Every source-changing task in this batch is itself built red, green, refactor (the harness's own practice). Focused tests only in this milestone (owner 2026-10-18); server and mobile typecheck and the full suites run once, at the end of the batch (AC121, M63t). Server only (C4, C7, C16). Signals: CONCURRENCY_LIFECYCLE (an in-memory live-words buffer per feature call, alongside FR94's job buffer) - one signal; seam check done: the commentary is a pure function of the record on its own route and stays in this slice because the phone pop-up needs both; the phone is cut out to M63t (about 4 production files: jobs.ts featureModelChat, liveWords.ts, a feature commentary builder, featureRoutes.ts; 4 worker tasks).

Owns: FR117. Traces to: FR117, FR94, FR108, AC119, AC121.

Detail: `.harness/archive/M63r.md`

## M63s — On the phone a feature's question round is answered one question at a time and sent once, a paused feature shows its way-on choices, and jobs without checks say "no check"

Status: DONE

### Outcome

FR115 and FR116 on the phone (AC117 and AC118 mobile parts). The feature screen shows a waiting round as FR92 shows a job's questions: "Question n of N", tap an option or type an answer, Back, a check page listing every answer with Send; nothing is sent before Send and unsent answers are not kept; "That's enough, write the plan" is shown while a round is waiting; a legacy single question shows as a round of one. A paused feature shows in plain words which step failed and why, with try again (suggested), carry on without it where the server offers it, and stop, each calling its route. Jobs going ahead without checks show "no check" under them on the plan and feature screens. Existing tests (AC121): an existing test may be updated only where it pins the behaviour this batch replaces (one feature question per call; a feature pause offering only stop; owner OK 2026-10-28, recorded in AC121), and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Every source-changing task in this batch is itself built red, green, refactor (the harness's own practice). Focused tests only in this milestone (owner 2026-10-18); server and mobile typecheck and the full suites run once, at the end of the batch (AC121, M63t). Phone C1, C2. Signals: none (about 3 production files: mobile/src/ui/featureScreen.ts, its feature questions flow reusing jobQuestionFlow.ts's pattern, the plan screen; 3 worker tasks; one outcome).

Owns: none (traces only). Traces to: FR115, FR116, FR92, AC117, AC118, AC121.

Detail: `.harness/archive/M63s.md`

## M63t — On the phone tapping a feature's state opens a pop-up of what it has done and what its model is writing now, and the batch's full server and mobile suites pass

Status: DONE

### Outcome

FR117 on the phone (AC119 mobile part), then the end of batch (AC121). On the feature screen the state line is a button in every state, and on a Features tab card its state words are too (the rest of the card still opens and closes it). Tapping opens a closable pop-up like FR93's: the top part is M63r's commentary, newest first; the lower part shows the words a feature-model call is writing live (thinking and answer), a running feature job's live words, or the waiting words; while open it updates within about 2 seconds of a change on the Mac. Then AC121: server typecheck and the full server suite, and mobile typecheck and the full mobile suite, pass with counts recorded; every existing test edited since M63m's Baseline pins the replaced behaviour (one feature question per call; a feature pause offering only stop; unit tests optional in a task; the 2-file cap counting test files; owner OK 2026-10-28) and is listed by file and test name in Evidence; no other existing test was edited without the owner's OK. The full server suite takes ~16 min, over the 10-minute shell limit: run it in foreground groups of files, never in the background. New tests are added freely. Phone C1, C2. Signals: none (about 3 production files: featureScreen.ts, featureCards.ts, a feature pop-up beside jobProgressPopup.ts; 3 worker tasks plus the batch suites; one outcome plus its batch-closing check, as M63l).

Owns: none (traces only). Traces to: FR117, FR93, FR109, AC119, AC121.

Detail: `.harness/archive/M63t.md`

## M63u — A feature's job list is saved before its checks are written, and one fresh checks writer with room for 2 checks per job fills a 4-job or 6-job plan

Status: DONE

### Outcome

FR119 *Job list saved first* and *One fresh writer for all jobs* on the server (AC122 saved-list and fresh-writer part). As soon as a plan call's job list is accepted (FR103, FR112) it is saved in the feature record before any checks call runs; a re-plan (FR106) saves its new jobs the same way before their checks call. The checks call, FR116's fix-up and FR106's re-plan checks call each start a new conversation given only the owner's description and answers, the code map, the step library phrases and scenario names, the saved job list and the checks already saved - never the planning conversation. Their answer form (today FR66's single-job proposal schema, capped at 3 by server/src/jobs/scenarios.ts MAX_SCENARIOS - the cause of the live failure in feature a32f6a77) gets room for up to 2 checks per job asked about (up to 12 for 6 jobs); fix-up and re-plan forms are sized to the jobs they ask about. FR112's rules for a good answer are unchanged (1-2 per job, each naming its job, no duplicate names, FR66's form), and a single job's own scenario proposal (FR66, FR113) keeps its limit of 3. Existing tests (AC123): an existing test may be updated only where it pins the behaviour this batch replaces (feature checks capped at 3; a checks retry carrying its turned-down answer; the job list stored only with its checks; owner OK 2026-10-29, recorded in AC123), and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Every source-changing task in this batch is itself built red, green, refactor (the harness's own practice). Focused tests only in this milestone (owner 2026-10-18); server and mobile typecheck and the full suites run once, at the end of the batch (AC123, M63w). Server only (C4, C7, C16). Signals: none (about 3-4 production files: server/src/jobs/featurePlan.ts featureChecksSchema / runChecksCall / runFeatureChecksFixUp / re-plan path, featureStore.ts saved job list field, scenarios.ts proposal schema/validator taking a limit; 3-4 worker tasks; one outcome).

Owns: FR119. Traces to: FR119, FR112, FR116, FR106, FR103, FR66, FR113, AC122, AC123.

Detail: `.harness/archive/M63u.md`

## M63v — Feature checks found good are saved after every attempt, retries start clean with a one-line note, and try again or a Mac restart carries on from the saved jobs and checks

Status: DONE

### Outcome

FR119 *Progress saved*, *Retries start clean*, *When it keeps failing* and *Mac restart* on the server (AC122 progress, retry, try-again and restart part), building on M63u's saved job list. After every attempt of the checks call, the fix-up or the re-plan checks call, each job that got 1-2 valid checks has them saved in the feature record at once and keeps them; the next attempt asks only for the jobs still without checks, in a new conversation as M63u says plus one short line saying what was wrong with the last answer (for example "job 3 had no check"), and is not shown its whole turned-down answer. Question and plan calls retry as today. When it keeps failing, FR116 is unchanged: after 3 attempts the fix-up (3 attempts, for the jobs still missing checks only), then the pause with try again, carry on without it and stop. Try again after that pause, and a Mac restart while a feature was writing checks, both carry on from the saved job list and saved checks without a new plan call; only a rejection with a note (FR103) makes the plan again. Existing tests (AC123): an existing test may be updated only where it pins the behaviour this batch replaces (feature checks capped at 3; a checks retry carrying its turned-down answer; the job list stored only with its checks; owner OK 2026-10-29, recorded in AC123), and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Every source-changing task in this batch is itself built red, green, refactor (the harness's own practice). Focused tests only in this milestone (owner 2026-10-18); server and mobile typecheck and the full suites run once, at the end of the batch (AC123, M63w). Server only (C4, C7, C16). Signals: CONCURRENCY_LIFECYCLE (resume after a Mac restart) - one signal; seam check done: the restart/resume path already exists (M56 repeats a feature-model call cut off by a restart) and this slice only changes what it resumes from, with no live proof here (that is M64), so not split further. About 3 production files (featurePlan.ts checks loop, featureStore.ts saved checks, the restart resume in featurePlan.ts / featureRoutes.ts try again); 3-4 worker tasks; one outcome.

Owns: none (traces only). Traces to: FR119, FR116, FR112, FR103, AC122, AC123.

Detail: `.harness/archive/M63v.md`

## M63w — Every turned-down feature-model answer keeps its text, thinking and reason in the feature record, and the batch's full server and mobile suites pass

Status: DONE

### Outcome

FR120 on the server (AC122 turned-down-answer part), then the end of batch (AC123). Whenever a feature-model answer is turned down - question round, plan, checks, fix-up or re-plan - the feature record (FR108) keeps its full answer text, the model's thinking and the reason it was turned down, so a failure can be looked at afterwards without watching it live; accepted answers are recorded as today. Then AC123: server typecheck and the full server suite, and mobile typecheck and the full mobile suite, pass with counts recorded; every existing test edited since M63u's Baseline pins the replaced behaviour (feature checks capped at 3; a checks retry carrying its turned-down answer; the job list stored only with its checks; owner OK 2026-10-29) and is listed by file and test name in Evidence; no other existing test was edited without the owner's OK. The full server suite takes ~16 min, over the 10-minute shell limit: run it in foreground groups of files (about 19-file groups around sorted files 77-152), never in the background. New tests are added freely. Every source-changing task is itself built red, green, refactor. Server C4, C7, C16 (the feature chat dependency must hand back the thinking with the answer). Signals: none (about 3 production files: featureQuestions.ts, featurePlan.ts, featureStore.ts, plus the chat dependency's return; 2-3 worker tasks plus the batch suites; one outcome plus its batch-closing check, as M63t).

Owns: FR120. Traces to: FR120, FR108, AC122, AC123.

Detail: `.harness/archive/M63w.md`

## M63x — A feature job's scenario proposal always holds its approved checks, put in by code, and model steps with / ( ) { } \ are quoted instead of refused

Status: DONE

### Outcome

FR125 and FR126 on the server (AC124 copied-checks, quoting and refusal-note part). Before a feature job's scenario proposal call (FR66), code puts that job's saved feature checks (FR112) into the proposal exactly as approved, labelled *new*; the model is shown them as already included and asked only for other scenarios of its own (it may add none); a model scenario with an approved check's name is dropped and the approved one kept; the total stays within FR66's limit of 3; FR113's leave-out/change refusal no longer arises; a job with no feature checks proposes as FR66 says. When a model-written step (job proposal, feature checks call, its fix-up, a re-plan's checks call) holds any of ( ) { } / \ outside double quotes, code wraps each such whitespace-separated word in double quotes instead of refusing; a word already holding a double quote is still refused. Any other proposal or checks refusal gives the next attempt a note naming the scenario and the step and quoting the fixed text it had to match. Cause of the live failure: job 1 (86c0f29e) of feature a32f6a77 refused 3 times (.harness/evidence/M64/owner-session-2026-10-30/improvements.md). Existing tests (AC126): an existing test may be updated only where it pins the behaviour this batch replaces (owner OK 2026-10-30 "Yes, update them (Recommended)", recorded in AC126) - here: the model copying feature checks and FR113's leave-out/change refusal; refusing / ( ) { } \ in model-written steps - and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Every source-changing task is itself built red, green, refactor. Focused tests only in this milestone (owner 2026-10-18); server and mobile typecheck and the full suites run once, at the end of the batch (AC126, M63zb). Server only (C4, C7, C16). Signals: MULTIPLE_OUTCOMES (copied checks and quoting are separable) - one signal, seam check done: kept together because both are needed to get the one live proposal through (try 1 failed on '/', tries 2-3 on the copied check) and both live in the same proposal/validation path (server/src/jobs/scenarios.ts, jobs.ts proposal call, the feature checks validation); about 3-4 production files, 3-4 worker tasks.

Owns: FR125, FR126. Traces to: FR125, FR126, FR66, FR112, FR113, FR116, FR106, AC124, AC126.

Detail: `.harness/archive/M63x.md`

## M63y — A job screen offers only actions the Mac would accept, a failed action shows the Mac's reason, and a feature job stuck before its work started offers Delete job and a link to its feature

Status: DONE

### Outcome

FR127 on the server and the phone (AC124 stuck-job part, AC125 job-screen part). A job screen shows an action (send back, throw away, delete and the rest) only when the Mac would accept it for that job as it stands now (its state, whether its work space exists, whether its checks are locked). If an action still fails, the phone shows the Mac's reason in plain words, not "That job has moved on, so this can't be done now." (mobile/src/api/errorMessages.ts). The Mac refuses send back and throw away for a job stuck before its work space exists with a reason saying why, and delete works. A feature job stuck before its work started (for example job 86c0f29e at its scenario proposal: worktree null, frozen_checks null) shows **Delete job** and a line saying it belongs to its feature, with a link that opens the feature screen, where try again is offered. Existing tests (AC126): an existing test may be updated only where it pins the behaviour this batch replaces (owner OK 2026-10-30 "Yes, update them (Recommended)", recorded in AC126) - here: send back and throw away offered for every stuck job and the "moved on" message - and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Every source-changing task is itself built red, green, refactor. Focused tests only in this milestone (owner 2026-10-18); server and mobile typecheck and the full suites run once, at the end of the batch (AC126, M63zb). Server C4, C16; phone C1, C2. Signals: none (about 4-5 production files: server/src/jobs/jobs.ts and jobRoutes.ts refusal reasons, mobile/src/app/job/[id].tsx, mobile/src/ui/jobsScreen.ts or its action helper, mobile/src/api/errorMessages.ts; 3 worker tasks; one outcome).

Owns: FR127. Traces to: FR127, FR65, FR116, AC124, AC125, AC126.

Detail: `.harness/archive/M63y.md`

## M63z — Try again on a paused feature takes an optional note that only the retried step's model calls are given, and the feature record keeps it

Status: DONE

### Outcome

FR128 on the server and the phone (AC124 note part, AC125 note part). Where a paused feature offers **try again** (FR116), the feature screen also shows an optional "What should change?" box. A note typed there is sent with try again and given to every model call of the step that is tried again, for that try only (for a feature job, the remade job's calls), and is not shown to later steps or jobs. The feature record (FR108) keeps the note with the choice. Try again with no note behaves as today. Existing tests (AC126): an existing test may be updated only where it pins the behaviour this batch replaces (owner OK 2026-10-30 "Yes, update them (Recommended)", recorded in AC126) - here: none expected (try again's request body and record entry gain an optional field; tests pinning try again with no note must keep passing unchanged) - and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Every source-changing task is itself built red, green, refactor. Focused tests only in this milestone (owner 2026-10-18); server and mobile typecheck and the full suites run once, at the end of the batch (AC126, M63zb). Server C4, C16; phone C1, C2. Signals: none (about 4 production files: server/src/http/featureRoutes.ts try-again route and the retried step's call sites, the feature record store, mobile/src/app/feature/[id].tsx with mobile/src/ui/featureFinish.ts, mobile/src/api/client.ts; 2-3 worker tasks; one outcome).

Owns: FR128. Traces to: FR128, FR116, FR108, FR113, AC124, AC125, AC126.

Detail: `.harness/archive/M63z.md`

## M63za — On the phone Given, When, Then and And show in theme colours, the feature pop-up shows only its live part, and one tap on a feature card opens the feature

Status: DONE

### Outcome

FR121, FR122 and FR123 on the phone (AC125 colours, pop-up and card part). Everywhere the phone shows a check's steps (plan approval, feature screen, a job's checks, its scenario approval), the step words Given, When, Then and And are each drawn in their own colour from the app's existing theme colours; the rest of each line and the check's name are unchanged. FR117's feature pop-up shows only its lower part - the words a feature-model call is writing live, a running feature job's FR94 live words, and between calls the plain-words line - with no commentary list and no divider; the feature record on the Mac still keeps every entry; a job's own pop-up (FR93, FR118) is unchanged. On the Features tab a tap anywhere on a feature card opens its feature screen; the **Open feature ›** button and the "Tap to hide its jobs" / "Tap to show its jobs" line go; the card's state words are plain text, not a button; the feature screen's state line stays a button that opens the pop-up; a small arrow in the card's corner, drawn inside a visible box so it reads as a button, shows and hides the card's job list, which otherwise behaves as FR109 says. Existing tests (AC126): an existing test may be updated only where it pins the behaviour this batch replaces (owner OK 2026-10-30 "Yes, update them (Recommended)", recorded in AC126) - here: the feature pop-up's commentary list; a card tap opening and closing the card, the Open feature button and tappable card state - and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Every source-changing task is itself built red, green, refactor. Focused tests only in this milestone (owner 2026-10-18); server and mobile typecheck and the full suites run once, at the end of the batch (AC126, M63zb). Phone only (C1). Signals: MULTIPLE_OUTCOMES (colours, pop-up and card are separately visible) - one signal, seam check done: kept together because each is a small look-only change on the same feature screens (about 5-6 production files: mobile/src/ui/featureCards.ts, mobile/src/app/jobs.tsx, mobile/src/ui/FeatureProgressPopupView.tsx, mobile/src/app/feature/[id].tsx, a shared step-colour helper used by the plan, feature and job screens), 3 worker tasks; FR122 and FR123 share the state-line pop-up entry point.

Owns: FR121, FR122, FR123. Traces to: FR121, FR122, FR123, FR117, FR109, FR93, FR118, AC125, AC126.

Detail: `.harness/archive/M63za.md`

## M63zb — On every phone screen with a text box the box stays above the keyboard, and the batch's full server and mobile suites pass

Status: DONE

### Outcome

FR124 on the phone (AC125 keyboard part), then the end of batch (AC126). On every phone screen with a box to type in (today mobile/src/app/chat.tsx, setup.tsx, settings.tsx, projects.tsx, jobs.tsx, job/[id].tsx, feature/[id].tsx - re-check the list from source), when the keyboard opens the screen moves so the box being typed into, and what is typed, stay in view above the keyboard (seen failing on a job screen: .harness/evidence/M64/owner-session-2026-10-30/job-keyboard-0715-test-frontend-4.png). Then AC126: server typecheck and the full server suite, and mobile typecheck and the full mobile suite, pass with counts recorded; every existing test edited since M63x's Baseline pins the replaced behaviour listed in AC126 (owner OK 2026-10-30 "Yes, update them (Recommended)") and is listed by file and test name in Evidence; no other existing test was edited without the owner's OK. The full server suite takes ~16 min, over the 10-minute shell limit: run it in foreground groups of files (about 19-file groups), never in the background. New tests are added freely. Every source-changing task is itself built red, green, refactor. Phone C1 (keyboard), plus the batch's server and mobile suites. Signals: none (a repetitive change across up to 7 screens, possibly through one shared keyboard-safe wrapper; 2-3 worker tasks plus the batch suites; one outcome plus its batch-closing check, as M63t and M63w).

Owns: FR124. Traces to: FR124, AC125, AC126.

Detail: `.harness/archive/M63zb.md`

## M63zc — On plan approval and the feature screen each check sits in its own box with its step words in a coloured column and And in a new purple

Status: DONE

### Outcome

FR129 on the phone, first slice (AC127 plan-approval and feature-screen part, and the contrast test). Split from FR129's four screens before any work: signals MULTIPLE_OUTCOMES (four screens, each separately visible) and WORKER_TASKS_GT_6 (about 6-7 tasks for all of FR129 with the batch suites) - two signals, so split; the seam is the shared check layout on the feature screens (here) versus its reuse on the job screens plus the batch end (M63zd). A purple is added to the app's theme as the And step word's own colour (dark look #C4B5FD; a light-look purple of at least 4.5:1 contrast on the surface colour); Given, When and Then keep FR121's colours. On plan approval (FR107) and the feature screen (FR109, FR117) each step's word (Given, When, Then, And) sits in its own narrow fixed column in its colour and the step's text beside it, so a wrapped line lines up under the text; each check sits in its own slightly lighter rounded box (the theme's surface colour), its name in bold above its steps, step text a little dimmer than the name; a small capital label "CHECKS · n" sits above a job's checks; a job's number and title are bold and a little larger, its description and "Builds on" line dimmer than the checks; the feature screen's "Feature checks" use the same boxes. Likely files (re-check from source): mobile/src/ui/CheckStepsText.tsx, mobile/src/ui/stepKeywords.ts, the theme colours module, mobile/src/app/feature/[id].tsx, mobile/src/ui/featureJobChecks.ts. Existing tests (AC128): an existing test may be updated only where it pins the layout FR129 replaces (And in the secondary grey; a check's text as one text block; "new" as a trailing word), covered by the owner's "Approved" of the Option A mockups 2026-10-30, and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Every source-changing task is itself built red, green, refactor. Focused tests only in this milestone (owner 2026-10-18); mobile typecheck and the full mobile suite run once, at the end of the batch (AC128, M63zd). Mockups: canvas https://claude.ai/artifact/SWMqKt4kqQKqUeWhrUvA94, artboards "A · Keyword column" and "A on 1"-"A on 4". Unchanged (FR129): the words shown, buttons and what they do, the screens' order and data, light and chat-mode looks other than the new purple, and the floating settings button. Phone only (C1); no server change, so no server restart.

Owns: none (traces only; FR129 is owned by M63zd, which completes it). Traces to: FR129, FR121, FR107, FR109, FR117, AC127, AC128.

Detail: `.harness/archive/M63zc.md`

## M63zd — A job's check approval and sign-off use the same check layout, with new as a badge and a tick or cross on each line, and the batch's full mobile suite passes

Status: DONE

### Outcome

FR129 on the phone, second slice (AC127 job check-approval and sign-off part), then the end of batch (AC128). Split from FR129 with M63zc (see M63zc's outcome). Building on M63zc's shared layout (step word column, And purple, surface-colour check box): on a job's check approval ("Check these scenarios", FR66, FR125) the steps are grouped in one box per scenario, with the scenario's name in bold above its steps where the Mac sends one, and *new* shown as a small badge instead of a word at the end of the line; on job sign-off (FR69) the passed and failed scenarios and project checks sit in lighter boxes under small labels with counts, each line with a tick or a cross as well as its green or red. Then AC128: mobile typecheck and the full mobile suite pass with counts recorded. Likely files (re-check from source): mobile/src/app/job/[id].tsx, mobile/src/ui/jobsScreen.ts or its scenario/sign-off helpers, the shared check-box component from M63zc. Existing tests (AC128): an existing test may be updated only where it pins the layout FR129 replaces (And in the secondary grey; a check's text as one text block; "new" as a trailing word), covered by the owner's "Approved" of the Option A mockups 2026-10-30, and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Every source-changing task is itself built red, green, refactor. Focused tests only in this milestone (owner 2026-10-18); mobile typecheck and the full mobile suite run once, here, at the end of the batch (AC128). Mockups: canvas https://claude.ai/artifact/SWMqKt4kqQKqUeWhrUvA94, artboards "A · Keyword column" and "A on 1"-"A on 4". Unchanged (FR129): the words shown, buttons and what they do, the screens' order and data, light and chat-mode looks other than the new purple, and the floating settings button. Phone only (C1); no server change, so no server restart.

Owns: FR129. Traces to: FR129, FR66, FR69, FR125, AC127, AC128.

Detail: `.harness/archive/M63zd.md`

## M63ze — A feature job whose 4 step-definition attempts all fail has its checks sent back once for a rewrite the owner approves, then gets a fresh 4 attempts

Status: DONE

### Outcome

FR131 (AC129 send-back part), first slice of the 2026-11-04 batch (FR130-FR133). Signals: CONCURRENCY_LIFECYCLE (a job's lifecycle gains a way back from step-definition exhaustion to its scenario proposal and owner approval, instead of *stuck*) - one signal, seam checked: the send-back is one mechanism with one trigger (FR67's 4th failed attempt, server/src/jobs/jobs.ts around the MAX_STEP_DEFINITION_ATTEMPTS loop and the stuck call) and one reuse of the existing proposal/review/approval path; the provable-check rule (FR130) and the retry carry-over (FR132) are cut out to M63zf and M63zg; not split further. When a job has used FR67's 4 step-definition attempts it is not made *stuck* the first time: its checks go back to FR66's proposer with the reason of each of the 4 attempts; approved feature checks put in by code (FR125) are given to the proposer as rewritable for this send-back only; the rewrite passes FR78(A) as usual and is shown to the owner with a short plain-words note that the checks were sent back because tests could not be written for them, and why; the owner approves or rejects as usual (not one of the owner's 3 rejections); approved checks get a fresh 4 attempts; at most one such send-back per job, a second exhaustion makes the job *stuck* as today; separate from FR67's mislabel and locked-check send-backs and their cap of 2. An approved rewrite that changes or replaces a feature check put in by code replaces the feature's saved check for that job (FR112), and the feature screen and later steps (FR107, FR113) use it. Nothing is committed to the project before the red gate passes. The job record keeps the send-back, its reasons and both versions. The phone's job check approval shows the note. Likely files (re-check from source): server/src/jobs/jobs.ts, server/src/jobs/featureJobs.ts, server/src/jobs/featureStore.ts, server/src/jobs/featureJobChecks.ts, mobile/src/app/job/[id].tsx or its helper. Existing tests (AC131): an existing test may be updated only where it pins the behaviour FR130-FR133 replace (a job made *stuck* at its first step-definition exhaustion; a retry proposing its checks again and waiting for approval; one feature-screen or card row per try; counts over every try), covered by the owner's OK 2026-11-04 "Yes, update them (Recommended)", and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Every source-changing task is itself built red, green, refactor. Focused tests only in this milestone (owner 2026-10-18); the full server and mobile suites run once, at the end of the batch (AC131, M63zh). Nothing on the live Mac is touched (no restart, no POST/PUT/DELETE); the paused feature a32f6a77 stays as it is until M64.

Owns: FR131. Traces to: FR131, FR67, FR66, FR78, FR125, FR112, FR107, FR113, AC129, AC131.

Detail: `.harness/archive/M63ze.md`

## M63zf — Every call that writes checks is told they must be provable by a test inside the project, and the scenario review turns down checks that need a server, a browser, the network or a person

Status: DONE

### Outcome

FR130 (AC129 rule and review part), second slice of the 2026-11-04 batch; builds on M63ze's send-back. Signals: none (prompt text in about 5 request builders, one review instruction and one routing rule; about 3 production files, 2-3 worker tasks). Every model call that writes checks - a job's scenario proposal (FR66, including M63ze's send-back), the feature checks call (FR112/FR119), its fix-up (FR116) and a re-plan's checks call (FR106) - is told that each scenario must be provable by a test run on its own inside the project: by reading the project's files, by running the project's own commands (for example its build or typecheck script) or by calling its code; never by starting a server and leaving it running, opening or driving a browser, using the network, or a person looking at something. FR78(A)'s scenario review fails a scenario that breaks this rule, naming the scenario and the step, as one of its reasons, and the proposal goes back to the proposer as FR78(A) says. A feature check put into the proposal by code (FR125) that the review fails for this rule is not rewritten by the proposer in that loop: it goes straight to FR131's send-back (M63ze) before any step definition is written, and counts as that job's one send-back. Feature checks themselves get no model review; FR112's code refusals are unchanged. Likely files (re-check from source): server/src/jobs/jobs.ts (proposalRequest, scenarioReviewRequest, review reasons handling), server/src/jobs/featurePlan.ts (FEATURE_CHECKS_INSTRUCTION, FEATURE_CHECKS_FIXUP_INSTRUCTION, FEATURE_REPLAN_CHECKS_INSTRUCTION), server/src/jobs/featureJobChecks.ts. Existing tests (AC131): an existing test may be updated only where it pins the behaviour FR130-FR133 replace (a job made *stuck* at its first step-definition exhaustion; a retry proposing its checks again and waiting for approval; one feature-screen or card row per try; counts over every try), covered by the owner's OK 2026-11-04 "Yes, update them (Recommended)", and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Every source-changing task is itself built red, green, refactor. Focused tests only in this milestone (owner 2026-10-18); the full server and mobile suites run once, at the end of the batch (AC131, M63zh). Nothing on the live Mac is touched (no restart, no POST/PUT/DELETE); the paused feature a32f6a77 stays as it is until M64.

Owns: FR130. Traces to: FR130, FR131, FR66, FR78, FR106, FR112, FR116, FR119, FR125, AC129, AC131.

Detail: `.harness/archive/M63zf.md`

## M63zg — Try again on a feature job keeps the checks the owner already approved on an earlier try, without asking again

Status: DONE

### Outcome

FR132 (AC130 server part), third slice of the 2026-11-04 batch; builds on M63ze (a fresh send-back per try). Signals: none (one carry-over path in the try-again job start; about 2-3 production files, 2-3 worker tasks; the job still enters its existing step-definition stage). When try again remakes a feature job (FR106, POST /v1/features/{id}/try-again) and an earlier try of the same planned job had checks approved by the owner (FR66, or FR131's rewrite), the new try takes the most recently approved set by code, exactly as approved with their labels: it makes no scenario proposal, does not ask the owner to approve them, and goes on to its step definitions with a fresh 4 attempts (FR67) and a fresh FR131 send-back. Its request is still rewritten (FR105) and it may still ask its questions (FR66). A try-again note (FR128) is given to the new try's calls as today and does not reopen the checks. Where no earlier try had approved checks, the new try proposes as FR66 and FR125 say. Re-plan the rest (FR106) is unchanged: it rewrites the checks of the jobs it replans. Likely files (re-check from source): server/src/jobs/featureJobs.ts (retryFeatureJob, startFeatureJob, latestEntriesByIndex), server/src/jobs/featureRewrite.ts, server/src/jobs/jobs.ts (where a job enters its proposal). Existing tests (AC131): an existing test may be updated only where it pins the behaviour FR130-FR133 replace (a job made *stuck* at its first step-definition exhaustion; a retry proposing its checks again and waiting for approval; one feature-screen or card row per try; counts over every try), covered by the owner's OK 2026-11-04 "Yes, update them (Recommended)", and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Every source-changing task is itself built red, green, refactor. Focused tests only in this milestone (owner 2026-10-18); the full server and mobile suites run once, at the end of the batch (AC131, M63zh). Nothing on the live Mac is touched (no restart, no POST/PUT/DELETE); the paused feature a32f6a77 stays as it is until M64.

Owns: FR132. Traces to: FR132, FR105, FR106, FR116, FR128, FR66, FR67, FR125, FR131, AC130, AC131.

Detail: `.harness/archive/M63zg.md`

## M63zh — On the phone each planned job shows once as its latest try, with earlier tries tucked under a small line, and the batch's full server and mobile suites pass

Status: DONE

### Outcome

FR133 (AC130 screen part), then the end of batch (AC131). Signals: none (mostly mobile/src/ui/featureCards.ts, mobile/src/app/feature/[id].tsx and mobile/src/app/job/[id].tsx, plus a server field only if the latest-try link cannot be derived on the phone from the feature's job entries and their index; 3-4 worker tasks plus the batch suites; one outcome plus its batch-closing check, as M63zb and M63zd). On the feature screen and the feature card, each planned job is shown once, as its latest try, with that try's live state; earlier tries are not shown as job rows, so a running retry is never listed under a *Stuck* row of an older try. When a job has earlier tries, a small line "n earlier tries" (or "1 earlier try") under its row opens a list of them, each with its state, when it ran and, in plain words, why it stopped; tapping one opens its job screen. A job screen that is not its planned job's latest try says so at the top ("An earlier try of job n"), shows the latest try's state and links to it; tapping a feature job's row always opens its latest try. The job bar, "n of m" and "n of m checks pass" count each planned job once, from its latest try. The feature record (FR108) keeps every try unchanged. Then AC131: server typecheck and the full server suite, and mobile typecheck and the full mobile suite, pass with counts recorded. The full server suite takes ~16 min, over the 10-minute shell limit: run it in foreground groups of files, never in the background. Existing tests (AC131): an existing test may be updated only where it pins the behaviour FR130-FR133 replace (a job made *stuck* at its first step-definition exhaustion; a retry proposing its checks again and waiting for approval; one feature-screen or card row per try; counts over every try), covered by the owner's OK 2026-11-04 "Yes, update them (Recommended)", and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Every source-changing task is itself built red, green, refactor. Focused tests only in this milestone (owner 2026-10-18); the full server and mobile suites run once, here, at the end of the batch (AC131). Nothing on the live Mac is touched (no restart, no POST/PUT/DELETE); the paused feature a32f6a77 stays as it is until M64.

Owns: FR133. Traces to: FR133, FR107, FR108, FR109, FR117, FR127, AC130, AC131.

Detail: `.harness/archive/M63zh.md`

## M63zi — A second, test-only copy of the server starts on the Mac from the current code, listening on the Mac only, with its own token and empty jobs, features and projects, and nothing it does reaches the owner's server

Status: DONE

### Outcome

FR134 (AC132), first slice of the 2026-11-06 automatic end-to-end loop batch (FR134-FR138). Signals: IMPLEMENTATION_PLUS_LIVE_PROOF - one signal, seam checked: the live part is a short check on the Mac of the launcher this milestone builds, touching only the test server and read-only GETs to the real server (no owner session, no real-server restart), so it is not split. About 2-3 production files, 3-4 worker tasks. Start, stop and restart commands run a second copy of the server from the current branch's code on its own port (not 7789), bound to 127.0.0.1 only (never served on the tailnet, so not reachable from the phone), with its own token file, jobs, features and worktrees folders, projects list and projects folder (e.g. under a test-only home such as ~/.phone-models-test/), while using the same Ollama, job model and coding/feature/review model settings as the real server (read, never written). The loop may start, stop and restart it without the owner's OK; the real server is never restarted. Reconnaissance: server/src/index.ts main() already reads PHONE_MODELS_PORT, PHONE_MODELS_TOKEN_FILE, PHONE_MODELS_PROJECTS_FILE (with its projects_root field), PHONE_MODELS_JOBS_DIR, PHONE_MODELS_FEATURES_DIR, PHONE_MODELS_WORKTREES_DIR, PHONE_MODELS_JOB_MODEL_FILE and PHONE_MODELS_CODING_MODELS_FILE and refuses to run unless bound to 127.0.0.1, so the launcher is likely a script beside ops/scripts/ or server/scripts/ that sets these; re-check from source every path the server writes (logs included) so none is shared with the real server. Focused tests only in this milestone (owner 2026-10-18); the full server suite runs once, at the end of the batch (M63zl-AC4). No existing test is edited without the owner's OK - stop and ask; new tests are added freely. Every source-changing task is itself built red, green, refactor. The owner's real server (com.harness.server, 127.0.0.1:7789) is never restarted and is sent GET requests only; the paused feature a32f6a77 is left to the owner (M64).

Owns: FR134. Traces to: FR134, FR13, FR14, FR63, AC132.

Detail: `.harness/archive/M63zi.md`

## M63zj — A runner that plays the owner takes one test feature through the test server by HTTP to a pass with a stubbed model, and leaves the run's report, records, log and git log

Status: DONE

### Outcome

FR135 (AC133 pass part). Signals: none (about 2-3 production files - the runner script and its HTTP/report helpers; 3-5 worker tasks). The split from M63zk was made at generation on two signals for the whole runner (WORKER_TASKS_GT_6 and MULTIPLE_OUTCOMES: the pass walk and the failure stops plus busy check are separately demonstrable). A script drives one test feature end to end against the test server (M63zi) by HTTP only, using the same routes the phone uses, with no screens: it makes a new empty project of the feature's language from the kit, asks for the feature with its fixed request, answers each question round with the suggested answer (the first offered option; for an open question the feature's fixed short answer, else "No preference"), ends question rounds when the feature allows, approves the plan only if every planned job has at least one check of its own, approves each job's proposed checks (including an FR131 rewrite) and signs off each job that reaches sign-off. A pass is the feature at *done* with every planned job approved and none skipped. Each run writes `.harness/evidence/e2e/<run id>/` (folder overridable in tests): a short plain-words report (which feature, the code commit, pass or fail, where it stopped and the server's reason, how long each stage took), the feature record and every job record as the server returns them, the runner's log of every request and answer, and the test project's git log. Main risk: scripting a stubbed model through a whole feature (questions, plan, checks, step definitions, reviews, sign-off); reuse the existing fakes (server/scripts/fake-ollama.ts, the replay in server/scripts/m51s-check-proof.ts, the stubbed-model helpers in the server feature tests) rather than writing a new one. The test feature definition here may be a test fixture; the owner-editable features file is M63zl. Focused tests only in this milestone (owner 2026-10-18); the full server suite runs once, at the end of the batch (M63zl-AC4). No existing test is edited without the owner's OK - stop and ask; new tests are added freely. Every source-changing task is itself built red, green, refactor. The owner's real server (com.harness.server, 127.0.0.1:7789) is never restarted and is sent GET requests only; the paused feature a32f6a77 is left to the owner (M64).

Owns: FR135. Traces to: FR135, FR136, FR134, FR64, FR66, FR72, FR102, FR103, FR104, FR131, AC133.

Detail: `.harness/archive/M63zj.md`

## M63zk — The runner stops a run as failed with the server's reason at every failure the loop names, never retries, and waits while the owner's real server is busy

Status: DONE

### Outcome

FR136 (AC133 rest), deepening M63zj's runner. Signals: none (the runner script plus a small read-only real-server probe; about 1-3 production files, 3-4 worker tasks). The run is a fail, and stops, when the feature or a job becomes *paused*, *stuck* or *stopped*, when a route the runner needs refuses, when the plan has a job with no checks ("plan has a job with no checks", plan not approved), or when nothing in the feature's or current job's record changes for 45 minutes; the runner never taps try again, re-plan, skip or stop and never edits the project by hand; every failing run still writes its full run folder. Before a run starts the runner checks, read-only, whether the owner's real server has a job or feature step running; if so it waits and says so in its log, and a run during which the real server became busy says so in its report. Reading the real server needs its token: read it, never write it, and send GETs only. Note (2026-11-06 07:18Z) the real server's a32f6a77 was in *planning* after the owner's re-plan the rest, so the busy check matters from the first live round. Focused tests only in this milestone (owner 2026-10-18); the full server suite runs once, at the end of the batch (M63zl-AC4). No existing test is edited without the owner's OK - stop and ask; new tests are added freely. Every source-changing task is itself built red, green, refactor. The owner's real server (com.harness.server, 127.0.0.1:7789) is never restarted and is sent GET requests only; the paused feature a32f6a77 is left to the owner (M64).

Owns: FR136. Traces to: FR136, FR135, FR106, FR75, AC133.

Detail: `.harness/archive/M63zk.md`

## M63zl — The loop's written routine and the owner-editable file of three test features exist, a stubbed dry run records one pass and one fail in the round log with a diagnosis, and the batch's full server suite passes

Status: DONE

### Outcome

FR137 and FR138 (AC134), then the end-of-batch server checks (AC135 part). Signals: none (one routine document, one features file, a small round-log helper if the runner needs one; 3-5 worker tasks plus the batch suite, as M63zh closes its batch). The test features file (one file the owner can edit) holds three features, each with its language, fixed request and fixed answers: (a) TypeScript, "Front end screen with a header a text input field and a submit button" (the M64 feature); (b) TypeScript, a small word-count tool with no screen (counts words in a text given to it, with tests); (c) TypeScript, a list screen where items can be added and removed; the runner takes a feature from it by name. The written routine, followed by a Claude session, runs the loop: (1) run one test feature, features taken in turn so each round runs one; (2) on a pass run the next; on a fail a fresh agent that did not build or run the code reads only that run's evidence and the relevant code and writes a diagnosis (where, why, proposed fix); (3) the session brings the owner the failure and the proposed fix in plain words (per the owner's way of being asked: yes, a different fix, or stop) and builds nothing until the owner says yes; (4) on yes the fix is written into .harness/requirements.md as an amendment with the owner's words as its agreement, planned as a milestone, built and reviewed through the harness; (5) the test server is restarted on the new code and the loop returns to (1). A round is one approved fix built, reviewed and re-run; after 5 rounds without the end condition the loop stops for the owner; the end condition is all three features passing one after another on the same code commit, then the owner's one final phone run (AC105) with the owner's OK for the real server's restart. One round log records each round (run ids, diagnosis path, the owner's answer, the fix's milestone). Location to settle from the repository's conventions (likely beside the harness state, e.g. .harness/e2e/, with the round log under .harness/evidence/e2e/). The dry run's fail is a planted one with the stubbed model; its diagnosing agent is a fresh agent dispatched by the coordinating session (a worker cannot dispatch agents), and "stopping for the owner" is shown by the recorded plain-words question and nothing built. Then the end of batch: server typecheck and the full server suite (~16 min, over the 10-minute shell limit: run it in foreground groups of files, never in the background). Focused tests only in this milestone (owner 2026-10-18); the full server suite runs once, at the end of the batch (M63zl-AC4). No existing test is edited without the owner's OK - stop and ask; new tests are added freely. Every source-changing task is itself built red, green, refactor. The owner's real server (com.harness.server, 127.0.0.1:7789) is never restarted and is sent GET requests only; the paused feature a32f6a77 is left to the owner (M64).

Owns: FR138 (FR137 as worded 2026-11-06 was delivered here; ownership moved to M63zp when FR137 was amended 2026-11-06, requirements 2826551b). Traces to: FR137, FR138, FR134, FR135, FR136, AC134, AC135, AC105.

Detail: `.harness/archive/M63zl.md`

## M63zm — One live round of the loop runs test feature (a) on the test server with the real model, its evidence is filed, and it either passes or brings the owner a diagnosis and a proposed fix in plain words

Status: DONE

### Outcome

AC135 (live start). Proof only. Signals: IMPLEMENTATION_PLUS_LIVE_PROOF - one signal, proof only (no implementation), not split, as M52 and M64. Following the routine (M63zl), the test server is (re)started on HEAD and one round runs feature (a) with the real model through the runner; its run folder under .harness/evidence/e2e/<run id>/ is filed and the round log records it. A pass is recorded; a fail goes to a fresh diagnosing agent and the owner is brought the failure and the proposed fix in plain words, and nothing is built before the owner answers; the owner's answer is recorded. The owner's real server is not restarted and gets read-only requests only. A real-model run takes about an hour or more, over the 10-minute shell limit: the runner runs as a detached process writing its own log and the session waits on it with a Monitor until-loop, never a sleep-and-poll; the owner's chat is slow while it runs (shared Ollama). Rounds after this one, and the fix milestones the owner approves in them, follow the routine and are planned as their own milestones before M64.

Owns: none (traces only). Traces to: AC135, FR134, FR135, FR136, FR137, FR138.

Detail: `.harness/archive/M63zm.md`

## M63zn — A job-written check the scenario review calls impossible to test is removed at once, the rest is sent back or offered with a plain-words note, and a check-less job stops with a plain reason

Status: DONE

### Outcome

FR139 (AC136 test part). Fix loop round 1's approved fix (FR137 step 4; owner's answer to Run 1 "Drop impossible checks (Recommended)", then "Remove it straight away (Recommended)" and "Yes, record it (Recommended)"; requirements e68ae584). Split from AC136 at planning on two signals (IMPLEMENTATION_PLUS_LIVE_PROOF and MULTIPLE_OUTCOMES): this part builds and tests the rule, M63zo re-runs feature (a) live. Signals for this part: none (server jobs module C16 - proposeScenarios and the scenario review around server/src/jobs/jobs.ts:3560-3610 named in the diagnosis - plus its job record shape, routes unchanged C4, stubbed model C7; about 2-3 production files; 3-5 worker tasks; one outcome). Whenever FR78(A)'s scenario review fails a proposal and a reason marked untestable (FR130) names one of the job's own scenarios (not a feature check put in by code, FR125), code removes it from the proposal at once, in that review and every later one: other reasons go back to the proposer with those reasons only, the removed list and a do-not-write-again line (3 rewrites unchanged); a rewrite bringing a removed scenario back by the same name has it removed again; when every reason named a removed scenario the rest is offered at once without the objection; every proposal offered after a removal carries a short plain-words note listing each removed scenario and the reviewer's reason; feature checks are never removed this way (FR131's send-back, or offered with the objection when it is used); removal of every scenario makes the job stuck with a plain reason naming them; the job record keeps each removal (scenario, reason, review number). Applies to every scenario proposal: a job's first, after an owner rejection, an FR131 rewrite and a re-plan's job. Where the plain-words note is carried (an existing proposal field the phone already shows, or a new one) is settled from the code at task planning; a new phone display would add the C1/C2 seam and is a follow-up, not silent scope. Existing tests: one that pins the behaviour FR139 replaces (a job-written untestable scenario offered with the objection after rewrites run out) may be updated only with the owner's OK - stop and ask, offering one class-level OK with assertions otherwise unchanged; any other existing-test edit needs its own OK; new tests are added freely. Focused tests and server typecheck only (owner 2026-10-18); the full server suite runs in review in foreground groups of about 8 files, never in the background. Every source-changing task is built red, green, refactor. The owner's real server (127.0.0.1:7789) is not touched.

Owns: FR139. Traces to: FR139, AC136, FR66, FR78, FR125, FR130, FR131, FR137.

Detail: `.harness/archive/M63zn.md`

## M63zo — Fix loop Round 1: the test server runs M63zn's code and test feature (a) is re-run live with the real model, its evidence is filed, and it either passes or brings the owner a diagnosis and a proposed fix in plain words

Status: DEFERRED

### Outcome

AC136 (re-run part; FR137 step 5). Proof only. Signals: IMPLEMENTATION_PLUS_LIVE_PROOF - one signal, proof only (no implementation), not split, as M63zm. Starts only after M63zn is DONE. Following the routine (M63zl), the test server is restarted on HEAD (M63zn's code) and Round 1 runs e2e-front-end-screen with the real model through the runner; its run folder under .harness/evidence/e2e/<run id>/ is filed and the round log records it as Run 2 (Round 1, fix milestone M63zn). A pass is recorded and the loop goes on to the next feature per FR138 (planned as its own milestone); a fail goes to a fresh diagnosing agent and the owner is brought the failure and the proposed fix in plain words, nothing is built before the owner answers, and the answer is recorded. The owner's real server is not restarted and gets read-only requests only. A real-model run takes about an hour, over the 10-minute shell limit: the runner runs detached through the exit-status wrapper and the session waits with a Monitor until-loop, with the owner's OK for the detached run as in M63zm; the owner's chat is slow while it runs (shared Ollama).

Owns: none (traces only). Traces to: AC136, FR137, FR138, FR139, FR134, FR135, FR136.

Detail: `.harness/archive/M63zo.md`

## M63zp — A failed test feature's re-run starts clean and the loop runs on its own: the routine takes the diagnosis's fix without asking and tells the owner afterwards, moves the failed run's leftovers aside with the test server stopped, and a stubbed dry run makes the same feature's project twice without a 409

Status: DONE

### Outcome

FR137 as amended 2026-11-06 (AC137 build part). Fix loop round 2's fix (FR137 step 4; owner's answer to Run 2 "Yes, do this fix (Recommended)", then "Fully on its own (Recommended)"; requirements 2826551b). A setup-only fix (routine, test tooling and test data; no app code), counted as a round. Split from AC137 at planning on two signals (IMPLEMENTATION_PLUS_LIVE_PROOF and MULTIPLE_OUTCOMES): this part changes the routine and the test tooling and proves them with the stubbed dry run; M63zq clears Run 1's leftovers with the new step and re-runs feature (a) live. Signals for this part: none (one subsystem, the Mac ops / e2e tooling C9: .harness/e2e/routine.md, a move-aside command in or beside server/scripts/test-server.ts, server/scripts/e2e-dry-run.ts; about 2-3 production files; 3-4 worker tasks; one outcome). The routine's step (3) no longer asks the owner before a fix or a live run: it takes the diagnosis's proposed fix as agreed, writes it into the requirements as an amendment quoting FR137's standing OK as its agreement, and afterwards tells the owner in a short plain-words note (failure, fix, milestone, next run); each live run, including the hour-long detached runner, starts without asking. It keeps every stop FR137 still lists: the 5-round limit; the final phone run and any restart of the owner's real server; a diagnosis that proposes no fix or says the real server was busy; a fix milestone that becomes BLOCKED in the harness; a fix that needs an existing test's assertions changed. Before step (5)'s re-run of a failed feature, with the test server stopped, one command the routine names moves that feature's leftovers in the test server's data folder (its projects.json entry and project folder, its features and jobs) to a dated folder, not deleted. Existing tests' assertions are not changed (FR137 as amended stops for that): the dry run's existing one-pass-one-fail result and its test stay as they are, and the clean re-run case is added beside them (a new option or a new test). Where the move-aside command lives, the dated folder's name and how a feature's features and jobs are found in the test home are settled from the code at task planning.

Owns: FR137. Traces to: FR137, AC137, AC134, FR134, FR135, FR136, FR138.

Detail: `.harness/archive/M63zp.md`

## M63zq — Fix loop Round 2: Run 1's leftovers are moved aside, the test server runs M63zp's code, and test feature (a) is re-run live with the real model without asking first, its evidence is filed, and it either passes or the loop takes the diagnosis's next step and tells the owner in plain words

Status: DONE

### Outcome

AC137 (live part; FR137 step 5 as amended). Proof only. Signals: IMPLEMENTATION_PLUS_LIVE_PROOF - one signal, proof only (no implementation), not split, as M63zo. Starts only after M63zp is DONE. Following the routine as M63zp leaves it: no runner running; the test server (pid 62976 on a9ba35fd, if still up) is stopped; M63zp's move-aside command moves Run 1's leftovers of e2e-front-end-screen in ~/.phone-models-test (projects.json entry and project folder, feature db893b7a, job 291c76df) to a dated folder, kept; the test server is restarted on HEAD (M63zp's code); Round 2 runs e2e-front-end-screen with the real model through the runner, detached, as Run 3 (fix milestone M63zp). No owner OK is asked for the run: FR137 as amended ("Fully on its own (Recommended)") starts each live run without asking; the owner's answer to Run 2 also OK'd one new hour-long run. A pass is recorded and the loop goes on to the next feature per FR138 (its own milestone); a fail goes to a fresh diagnosing agent, and the routine's next step is taken as FR137 as amended says (the proposed fix taken as agreed and the owner told afterwards in plain words, or, at a listed stop, the owner asked); writing and planning that next fix is the routine session's work after this milestone. The owner's real server is not restarted and gets read-only requests only. A real-model run takes about an hour: the runner runs detached through the exit-status wrapper and the session waits with a Monitor until-loop; the owner's chat is slow while it runs (shared Ollama).

Detail: `.harness/archive/M63zq.md`

## M63zs — One command starts a background driver on the Mac that runs the fix loop's steps itself, each judgement step in a fresh Claude session, stops at every agreed stop or a step failing twice, alerts the owner's phone, and is proven by a practice run with fake steps

Status: DONE

### Outcome

FR141 (AC139 build and practice part). Owner 2026-11-07: a completely automated loop of test, fix, test, fix ("Background on the Mac (Recommended)", "Phone notification (Recommended)", "Automate first (Recommended)", write-up "Yes, save it and build (Recommended)"). Split from AC139 at planning on IMPLEMENTATION_PLUS_LIVE_PROOF: this part builds and proves the driver with fake steps; M63zt starts it for real. Signals for this part: none beyond that (one subsystem, the Mac ops / e2e tooling C9: a driver program under server/scripts/, its stop command, the alert sender, .harness/e2e/routine.md rewritten for the driver; about 3-4 production files; 3-5 worker tasks). The driver runs FR137's steps in order with no one at the keyboard: run a feature through the runner and wait for it; on a fail, a fresh diagnosing session; then a session that writes the amendment and plans the fix milestone (no requirements round, standing OK quoted); harness implement and review of that milestone; test-server stop, move-aside, start; the re-run. Each judgement step is a fresh headless Claude session (claude CLI 2.1.319 at ~/.local/bin/claude) allowed to edit, run commands and commit in this repository without prompts; it never pushes, never commits on or merges into main, never restarts the real server (com.harness.server, 127.0.0.1:7789) and sends it GET only. Steps with no judgement (runner launch and wait, test-server control) may be done by the driver itself. The driver survives the starting terminal closing and keeps the Mac awake (caffeinate). It stops at every FR137 stop and when one step fails to finish twice in a row (crash, no result or its time limit); at any stop or FR138's end condition it sends a short plain-words alert to the owner's phone; other notes go to the round log only. One command stops it cleanly, keeping commits and the round log. How the alert reaches the phone is settled from what works at task planning (first choice: Claude's own phone notification); if no channel can send from the background, the milestone is BLOCKED and the owner told. The project's hook forbids shell while/until polling: the driver is a program, not a shell loop. Built red, green, refactor; focused tests and server typecheck only (owner 2026-10-18).

Detail: `.harness/archive/M63zs.md`

## M63zu — Each Claude session the driver starts uses the owner's existing sign-in with no secret saved, start checks the sign-in first, and a signed-out or out-of-usage step stops the loop at once with a plain phone alert

Status: DONE

### Outcome

FR142 (1)-(3) (AC140, sign-in part). Split at planning from FR142/AC140 on MULTIPLE_OUTCOMES (signed-in sessions; problem/fix updates) plus IMPLEMENTATION_PLUS_LIVE_PROOF; this part is the sign-in fix, M63zv the updates. Cause from M63zt's first start (evidence .harness/evidence/M63zt/start.md): both build sessions returned 'Not logged in' in 2 s; the session environment built in server/scripts/e2e-driver-sessions.ts (~lines 262-265) passes only GIT_TERMINAL_PROMPT, PATH, HOME. Which extra settings the sign-in needs is found by testing at task planning (FR142, made by Claude). Owner 2026-11-07: option 1, existing sign-in only, nothing secret written to any file, log, round log or commit. If the sign-in cannot be reached without saving a secret, this milestone is BLOCKED and the owner asked; it does not fall back to a saved token. Signals: IMPLEMENTATION_PLUS_LIVE_PROOF (one very short real signed-in session only; seam checked: not split further). One subsystem C9 (server/scripts/e2e-driver-sessions.ts, e2e-driver-core.ts, e2e-driver.ts and their tests; about 2-3 production files; 3-4 worker tasks). Built red, green, refactor; focused tests and server typecheck only (owner 2026-10-18). After M63zv, M63zt starts the driver for real again (FR142 (6)).

Owns: FR142. Traces to: FR142, AC140, FR141, FR137.

Detail: `.harness/archive/M63zu.md`

## M63zv — When a test feature fails the owner's phone gets a short plain update on the problem, and another on the fix once it is planned, and the loop carries on without waiting

Status: DONE

### Outcome

FR142 (4)-(5) (AC140, updates part); amends FR141 (4)'s phone-only-at-stops rule. Second part of the FR142/AC140 split (see M63zu). After a test feature fails and its diagnosis is written, the driver sends an information-only phone update (a few plain sentences: what went wrong, likely cause); after the fix is planned, a second (what will change, what it should solve). Neither pauses the loop or asks a question; full detail stays in the round log; an update that fails to send is noted in the round log and does not stop the loop. Uses M63zs's existing alert channel (ntfy). Where the plain sentences come from (the diagnosis and the planned milestone written by the judgement sessions) is settled at task planning. Signals: none for this part (one subsystem C9: the driver core, alert sender and their tests; about 2-3 production files; 2-3 worker tasks; one outcome). Proven by the driver's practice run with fake steps; no live run. Built red, green, refactor; focused tests and server typecheck only (owner 2026-10-18). Starts after M63zu is DONE.

Owns: none (FR142 owned by M63zu; this part delivers FR142 (4)-(5)). Traces to: FR142, AC140, FR141, FR137.

Detail: `.harness/archive/M63zv.md`

## M63zt — The driver is started for real on the Mac, and its first job, building the waiting slash fix (M63zr), is under way with no one at the keyboard

Status: DONE

### Outcome

AC139 (live start part; FR141 (7)). Proof only. Signals: IMPLEMENTATION_PLUS_LIVE_PROOF - proof only, not split. Starts only after M63zs is DONE. A read-only pre-check (no runner running; test server status; real server pid and start time, GET only), then the driver started once with the documented command, with no owner OK asked (FR137 as amended, FR141). Its first job is M63zr (FR140) through harness implement and review, then the routine's move-aside of Run 3's leftovers, the test-server restart and Run 4 (Round 3) of test feature (a). This milestone is DONE once the driver is running and its first step has started and been recorded; the loop's own rounds after that are the driver's work and its round log, not this milestone's. Re-run (FR142 (6), AC140's last sentence): attempt 1 on 2026-11-07 was BLOCKED (sessions not signed in; history kept below under Evidence); the re-run follows M63zu and M63zv, opens a fresh baseline and branch, and redoes the pre-check before the start.

Owns: none (traces only). Traces to: AC139, AC140, FR141, FR142, FR137, FR134.

Detail: `.harness/archive/M63zt.md`

## M63zr — A TypeScript step expression that copies a slash from the feature line is caught by the early step-matching check, which tells the model a slash means "or" and how to write it instead

Status: DONE

### Outcome

FR140 (AC138 test part). Fix loop round 3's fix (FR137 step 4; taken under FR137's standing OK, owner 2026-11-06: "Fully on its own (Recommended)"; no question asked; diagnosis `.harness/evidence/e2e/2026-11-06T21-31-36-405Z-lk68ew/diagnosis.md`, its recommended fix). App code. Signals: none (one subsystem, the server jobs module C16: unmatchedNewSteps in server/src/jobs/stepDefinitions.ts around lines 415-447 and the "Unmatched feature steps" message in server/src/jobs/jobs.ts around lines 1949-1955; patternUnmodelled in server/src/jobs/scenarios.ts:110 is read, not loosened for other callers; about 2 production files and one test file; 1-2 worker tasks; one outcome). For a TypeScript expression patternUnmodelled skips only because of `/` (no `\`, `(`, `)`, braces balanced), the check reads `/` literally: if that reading fits a new feature line exactly, the line is reported unmatched unless another definition matches it; otherwise the expression is treated as today (matches everything, red gate decides). When a line is reported for this reason the message adds FR140 (2)'s sentence. Python, expressions with `\` or `( )`, the red gate and its message, the 4 attempts and FR131's send-back are unchanged. No existing test's assertions may change (FR137 as amended stops for that): existing M51za tests in server/src/jobs/stepDefinitions.test.ts and any jobs test pinning the unmatched message text are checked at task planning; new tests are added beside them. Built red, green, refactor. Focused tests and server typecheck only (owner 2026-10-18); no full suite per milestone. The owner's real server (127.0.0.1:7789) is not touched. The live re-run of feature (a) as Run 4 (Round 3) follows per routine (5), after Run 3's leftovers are moved aside and the test server is restarted on this code.

Owns: FR140. Traces to: FR140, AC138, FR130, FR131, FR137, M51za.

Detail: `.harness/archive/M63zr.md`

## M63zw — The step-definitions request shows the model how a step runs a project command with a typed import and never `require`, and says Given steps must not write the project's source files

Status: DONE

### Outcome

FR143 (AC141 test part). Fix loop round 4's fix (FR137 step 4; taken under FR137's standing OK, owner 2026-11-06: "Fully on its own (Recommended)"; no question asked; diagnosis `.harness/evidence/e2e/2026-11-07T14-14-05-354Z-25uzzn/diagnosis.md`, its proposed fix). App code, prompt only. Signals: none (one subsystem, the server jobs module C16: notWrittenYet() and the TYPESCRIPT_EXAMPLE / PYTHON_EXAMPLE constants in server/src/jobs/stepDefinitions.ts around lines 466-552, plus server/src/jobs/stepDefinitions.test.ts; 1 production file and one test file; 1 worker task; one outcome). The TypeScript branch of notWrittenYet() adds a second rule with a short example for a When step that runs a project command: `import { spawnSync } from "node:child_process";` at the top, the command run once with `spawnSync("bun", ["run", "build"], { cwd: process.cwd(), encoding: "utf8" })`, `{ exitCode: r.status ?? -1, stdout: r.stdout, stderr: r.stderr }` kept in a variable reset in the Before hook, and the Then step asserting on what was kept; it says never use `require(...)` (strict tsc treats it as untyped) and give every callback parameter a type. The Python branch adds the matching rule and example (`subprocess.run([...], capture_output=True, text=True)`, return code and output kept on context; the example must itself pass strict pyright). Both branches add one sentence: Given steps must not create or write the project's source files (for example `src/...` or `index.html`); the code is written later, and a Given that writes it stops the scenario from failing on a Then. The first rule and its dynamic-import example, the file checks, the step-matching check, the red gate, the 4 attempts and FR131's send-back are unchanged. No existing test's assertions may change (FR137 as amended stops for that): existing tests in server/src/jobs/stepDefinitions.test.ts and any jobs test checking the request text use toContain, checked at task planning; new tests are added beside them. Built red, green, refactor. Focused tests and server typecheck only (owner 2026-10-18); no full suite per milestone. The owner's real server (127.0.0.1:7789) is not touched. The live re-run of feature (a) as Run 5 (Round 4) follows per routine (5), after this run's leftovers (feature 6ed38d9e, job a90c3bc7) are moved aside and the test server is restarted on this code.

Owns: FR143. Traces to: FR143, AC141, FR137, M51c.

Detail: `.harness/archive/M63zw.md`

## M63zy — The loop's background sessions run with the harness loaded; the loop checks for it at start and before each build or review, and stops and tells the owner if it is missing

Status: DONE

### Outcome

FR145 (AC143). Owner 2026-11-07: "I want this fixed", "Stop it now, fix first (Recommended)", "Stop and message me (Recommended)", "Yes, write it and build it (Recommended)". Not a fix-loop round; built by a normal harness:implement session (the owner's, with the plugin), NOT by the driver. Driver tooling only, no app code. Signals: none (one subsystem, Mac ops / e2e tooling C9: sessionCommand and the build/review prompts in server/scripts/e2e-driver-sessions.ts (~lines 207-275), signInCheck and the start path in server/scripts/e2e-driver.ts (~lines 406-430, 590-640), the loop's step runner in server/scripts/e2e-driver-core.ts, routine.md's start-options paragraph, and new tests beside e2e-driver-sessions.test.ts / e2e-driver.test.ts / e2e-driver-core.test.ts; about 3 production files; 2-3 worker tasks; one outcome). Every headless session gets `--plugin-dir <folder>` (default /Users/ryankenny/Tools/AgenticCodingHarness, a start option overrides). At start the driver checks <folder>/skills/implement/SKILL.md exists and the one-turn check session (same folder) says it sees `harness:implement`; else no step runs, the loop ends with a new harness-missing stop kind and one plain-words ntfy alert. Before each build/review step the folder is re-checked; missing -> same stop before the session starts. Build/review prompts add: if /harness:implement is not available, do not follow its steps by hand; set the milestone BLOCKED saying the harness was not loaded. No secret written (FR142); no existing test's assertions change. Built red, green, refactor; focused tests and server typecheck only (owner 2026-10-18). Live proof: one real `check` run on the Mac (one-turn session only) reporting the skill visible; the real server (127.0.0.1:7789) is not touched. Afterwards the driver is restarted: `cd server && bun run scripts/e2e-driver.ts start --round 5 --start-at build --milestone M63zx --feature e2e-front-end-screen` (owner OK given: "restarts the loop").

Owns: FR145. Traces to: FR145, AC143, FR141, FR142, AC139, AC140.

Detail: `.harness/archive/M63zy.md`

## M63zx — The test runner answers a job's package request: yes for the project language's own registry, no for any other, once each, and the run carries on

Status: DONE

### Outcome

FR144 (AC142 test part). Fix loop round 5's fix (FR137 step 4). Diagnosis `.harness/evidence/e2e/2026-11-07T14-58-24-832Z-h0kv01/diagnosis.md`, its proposed fix with the safer registry-only variant. Agreement: owner 2026-11-07 in chat after the loop's 15:29 test-change stop, "Yes, normal source only (Recommended)", then on the full write-up "Yes, write it and plan it (Recommended)". Test tooling only, no app code. Signals: none (one subsystem, the Mac ops / e2e tooling C9: tendJob in server/scripts/e2e-runner.ts around lines 360-375, its report and log writers, the route lists in server/scripts/e2e-runner-failures.test.ts (~line 160-175) and server/scripts/e2e-dry-run.test.ts (~line 46), and new tests beside e2e-runner-failures.test.ts / e2e-runner.test.ts; 1 production file, 2-3 test files; 1-2 worker tasks; one outcome). When a job is waiting_for_you with waiting_for = package, the runner takes the newest package request with no decision and answers it once: POST /v1/jobs/{id}/package/allow when its registry is the project language's own (npm for TypeScript, pypi for Python; the body the route expects is checked in server/src/http/jobRoutes.ts), else POST .../package/refuse; keyed so each request is answered at most once; after a refusal the run carries on. The runner log and report name each package (registry, name, version, reason) and the answer. Any other unhandled wait (library_step, task_question) still fails at once with today's reason. The ONLY changed existing-test assertions are the two route lists moving package/(allow|refuse) from NEVER_ROUTES to the allowed list (owner OK, FR144); any other existing expect line changing is a FR137 stop. Built red, green, refactor. Focused tests and server typecheck only (owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched (GET only). The live re-run of feature (a) as Run 6 (Round 5, the last under FR137's 5-round limit) follows per routine (5), after this run's leftovers (feature 95d502f3, job e2738316) are moved aside and the test server is restarted on this code.

Owns: FR144. Traces to: FR144, AC142, FR135, FR137, AC133.

Detail: `.harness/archive/M63zx.md`

## M63zz — The early step-matching check stops counting a step written with a slash as a match for every line, so missing or slash-copied lines are sent back with the reason, and a red-gate dry run's undefined steps are explained the same way

Status: DONE

### Outcome

FR146 (AC144 test part). Fix loop round 4's fix (FR137 step 4). Diagnosis `.harness/evidence/e2e/2026-11-07T19-36-53-905Z-0yexq1/diagnosis.md`, its proposed fix (both parts). Agreement: FR137 standing OK (owner 2026-11-06: "Fully on its own (Recommended)"); plus, for the one existing-test assertion change, owner in chat 2026-11-07 after the loop's 20:09 test-change stop: "Yes, let it change that one line" (question in round-log.md under Run 7). App code. Signals: none (one subsystem, the server jobs module C16: unmatchedNewSteps in server/src/jobs/stepDefinitions.ts around lines 415-458 and slashOnlyUnmodelled; the red-gate failure feedback in server/src/jobs/jobs.ts around lines 2003-2030, beside the step-matching feedback at ~1950; tests beside the existing unmatchedNewSteps tests in server/src/jobs/stepDefinitions.test.ts and the red-gate feedback tests; 2 production files, 1-2 test files; 1-2 worker tasks; one outcome). Part 1: a TypeScript slash-only expression (FR140) whose literal reading fits the line stays slashCopied/no match; otherwise it is matched as Cucumber alternation (each / splits the two words beside it), and if that reading cannot be built it does NOT match; it is never a wildcard. Part 2: when the red gate's dry run reports undefined steps on an attempt, the next attempt's feedback also holds the "Unmatched feature steps" list and, when a written definition holds a slash-only expression, LITERAL_SLASH_HINT. The ONLY changed existing-test assertion is stepDefinitions.test.ts ~line 228 `expect(run(step, "typescript", [ts("a/b")])).toEqual([]);` flipping to expect `["Then something odd"]` (owner OK, FR146 (3)); any other existing expect line changing (including any red-gate message assertion) is a FR137 stop. Built red, green, refactor. Focused tests and server typecheck only (owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched. The live re-run of feature (a) follows per routine (5), after this run's leftovers (feature d6385b59, job 0785f607) are moved aside and the test server is restarted on this code.

Owns: FR146. Traces to: FR146, AC144, FR140, AC138, FR131, FR137.

Detail: `.harness/archive/M63zz.md`

## M63zza — In the red stage a failing unit-test run is called a success and the worker is told to send finish, and the repeat guard ignores run timings, so a worker no longer re-runs the same failing test until its turns run out

Status: DONE

### Outcome

FR147 (AC145 test part). Fix loop round 1's fix (FR137 step 4; round labels restarted at 1 per FR137 as amended 2026-11-07). Run 2026-11-07T20-44-47-033Z-1ouptl, diagnosis `.harness/evidence/e2e/2026-11-07T20-44-47-033Z-1ouptl/diagnosis.md`, its proposed fix parts 1 and 2 (part 3 optional, not included). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). App code. Signals: none (one subsystem, the server jobs module C16: the task attempt loop in server/src/jobs/jobs.ts around lines 2847-3016 (red-stage opening message ~2848, check action ~2935-2950, isError/outcome ~2985) and detectLoop/samePair in server/src/jobs/loopGuards.ts; tests beside server/src/jobs/loopGuards.test.ts and the red/green job tests in server/src/http/jobsRedGreen.test.ts; 2 production files, 2 test files; 1-2 worker tasks; one outcome). Part 1: while stage === "red", a check action that runs the unit tests (check "unit", or a command matching the task's unit_test_command) and exits non-zero keeps its output and gains the sentence "This is the red stage: the test failing now is what is wanted. Send {"action":"finish","summary"} to have the red stage checked and move on to the green stage, where you write the code."; that turn is not an error turn for the loop guards; the red-stage opening message gains "When your test fails because the code is missing, send finish."; red is still checked only on finish. Part 2: detectLoop compares results with run timings removed (bracketed ms/s figures like [0.41ms], [25.00ms], [1.20s], and 0m 0.010s style figures), in samePair and the same-error check; feedback text sent to the model is unchanged; thresholds unchanged. Existing tests' assertions unchanged; any existing expect line changing is a FR137 stop. Built red, green, refactor. Focused tests and server typecheck only (owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched. The live re-run of test feature e2e-front-end-screen follows per routine (5), after this run's leftovers (feature 9c1d0154, job ccb172d3) are moved aside and the test server is restarted on this code.

Owns: FR147. Traces to: FR147, AC145, FR68, FR137.

Detail: `.harness/archive/M63zza.md`

## M63zzb — Step-definition checks on page markup accept every ordinary way of writing it, and the step-definition review fails checks that reject a correct result, so a correct page is no longer turned down by a too-strict frozen check

Status: DONE

### Outcome

FR148 (AC146 test part). Fix loop round 2's fix (FR137 step 4; round labels restarted at 1 per FR137 as amended 2026-11-07). Run 2026-11-07T21-17-04-272Z-vjzpxi, diagnosis `.harness/evidence/e2e/2026-11-07T21-17-04-272Z-vjzpxi/diagnosis.md`, its proposed fix. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). App code (prompt text). Signals: none (one subsystem, the server jobs module C16: the step-definition writer system prompt in server/src/jobs/stepDefinitions.ts around line 684, the step-definition review system prompt in server/src/jobs/jobs.ts around lines 3943-3955, STEP_DEFINITION_REVIEW_EXAMPLES in server/src/jobs/reviewExamples.ts; tests in server/src/http/jobsStepDefinitionReview.test.ts; 3 production files, 1 test file; 1 worker task; one outcome). Part 1: the writer prompt gains a rule that a Then step checking file text or markup must accept every ordinary way of writing what the step's words say (any attribute order; for a label associated with an input, both a label wrapping the input and a label whose for matches the input's id) and must not demand a layout the step's words do not name; prefer tag and attribute lookups over one long regex for markup. Part 2: the review prompt gains fail reason (5) "a Then step rejects a correct result its words allow (for example it depends on attribute order or accepts only one of several ordinary forms)"; STEP_DEFINITION_REVIEW_EXAMPLES gains one short example from this case marked "expected verdict: fail" (the existing test counts exactly 2 "expected verdict: pass", so the new example must not use that phrase). Reasons (1)-(4), reply format and schema unchanged. Existing tests' assertions unchanged; any existing expect line changing is a FR137 stop. Built red, green, refactor. Focused tests and server typecheck only (owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched. The live re-run of test feature e2e-front-end-screen follows per routine (5), after this run's leftovers (feature a50e90aa, job 72660f04) are moved aside and the test server is restarted on this code.

Owns: FR148. Traces to: FR148, AC146, FR130, FR137.

Detail: `.harness/archive/M63zzb.md`

## M63zzc — Quoted values in a step are written as {string}: the step-definition request states the rule with an example, and the lint and step-matching feedback point back to it, so a quoted step is no longer pasted in broken or stripped of its quotes

Status: DONE

### Outcome

FR149 (AC147 test part). Fix loop round 3's fix (FR137 step 4; round labels restarted at 1 per FR137 as amended 2026-11-07). Run 2026-11-07T21-49-11-479Z-fi9mfd, diagnosis `.harness/evidence/e2e/2026-11-07T21-49-11-479Z-fi9mfd/diagnosis.md`, its proposed fix (all three parts). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). App code (prompt and feedback text). Signals: none (one subsystem, the server jobs module C16: stepDefinitionsRequest in server/src/jobs/stepDefinitions.ts around lines 650-700 and a new exported hint beside LITERAL_SLASH_HINT (~line 504); the tidy lint/typecheck failure feedback in server/src/jobs/jobs.ts around line 1906 and the "Unmatched feature steps" feedback around lines 1949-1956; tests beside the existing ones in server/src/jobs/stepDefinitions.test.ts and server/src/http/jobsRedGate.test.ts; 2 production files, 1-2 test files; 1-2 worker tasks; one outcome). Part 1: whenever an approved step holds a double-quoted value, the step-definitions request (TypeScript and Python) states: "Each double-quoted value in a feature step, such as \"@vitejs/plugin-react\" or \"/src/main.tsx\", must be written as {string} in the expression, with one string parameter per {string}. Never copy the quotes or the quoted text into the expression, and never remove them." plus a one-line example (`Then("index.html references {string}", (src: string) => ...)` for `Then index.html references "/src/main.tsx"`; the behave form for Python); it is placed so the user message is identical on every attempt (jobsRedGate.test.ts ~line 268 compares attempt 1 and 2 user messages and must stay unchanged). Part 2: when the step files fail lint or typecheck and a line the output names is a step-definition call whose sentence holds a quoted value from an approved step, the same {string} hint goes into the retry feedback before the raw output. Part 3: in the step-matching failure, an unmatched line that some written expression matches once the line's double quotes are removed adds "Your expression dropped the quotes; write {string} for each quoted value." Every check, the attempt count, LITERAL_SLASH_HINT and when it fires, and the scenario stage's quoting are unchanged. Existing tests' assertions unchanged; any existing expect line changing is a FR137 stop. Built red, green, refactor. Focused tests and server typecheck only (owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched. The live re-run of test feature e2e-front-end-screen follows per routine (5), after this run's leftovers (feature 18bc7a46, job f356819d) are moved aside and the test server is restarted on this code.

Owns: FR149. Traces to: FR149, AC147, FR140, FR146, FR137.

Detail: `.harness/archive/M63zzc.md`

## M63zzd — The fix loop prefers a code fix over new instructions: the diagnosis must say which kind of fix it proposes and why a prompt-only fix has no code alternative, and the driver checks it

Status: DONE

### Outcome

FR150 (AC148). Owner direction 2026-11-07 in chat, not a fix loop round; agreement: owner, 2026-11-07 in chat: "Every fix should be deterministic or mechanical where possible I'm also open to fine tuning model weights if this will improve performance, constantly turning the prompts is helpful but can cause regression"; fine-tuning then withdrawn: "Leave the model fine tuning for now as I'd like to easily upgrade models in the future when newer better ones become available" (no fine-tuning is planned); on timing, asked "The loop is building its third fix of the night... I'd like to make two code changes. First, the loop picks a code fix over new instructions whenever one exists. Second, the app writes the outline of each test step itself, so the model only fills in the middle. When should I do this?", answered "After this fix (Recommended)". Mac ops / e2e tooling (C9). Signals: none (one subsystem; production files server/scripts/e2e-driver-sessions.ts (diagnosePrompt ~line 166-171, planFixPrompt ~line 177-200), server/scripts/e2e-driver.ts (diagnose ~line 344-358) and .harness/e2e/routine.md (2) steps 4-5 and (3); tests beside the existing ones in server/scripts/e2e-driver-sessions.test.ts and server/scripts/e2e-driver.test.ts; 1-2 worker tasks; one outcome). Part 1: the diagnose prompt drops "the proposed fix may then be a prompt or rule change" and says to prefer a deterministic code fix (generate, validate, auto-correct, remove the failure class) over prompt or instruction wording, a prompt-only fix only when no mechanical fix exists with the reason under Proposed fix; diagnosis.json gains, on its own line (the phone_update line and its tests stay as they are), "fix_kind" ("code" | "prompt" | "both" | "none"; "none" exactly when fix_proposed is false) and "why_not_code" (non-empty, required for "prompt"). Part 2: the driver's diagnose step treats a diagnosis.json whose fix_kind is missing, unknown or disagrees with fix_proposed, or a "prompt" without a non-empty trimmed why_not_code, as "no result: diagnosis.json is not valid" (not finished, retried by today's rule); a finished result carries fixKind. Part 3: the plan-fix prompt says a "code" or "both" diagnosis is planned as the code change (wording may only accompany it) and a "prompt" one quotes why_not_code in the amendment. Part 4: routine.md says the same and shows the new shape. Unchanged: fix_proposed, real_server_busy, phone_update, the retry rule, limits, other steps, fix-plan.json, the plan-fix stop rule, the round log format. STOP FOR THE OWNER before the driver change is built: the existing tests in server/scripts/e2e-driver.test.ts that fake a diagnosis.json without fix_kind (the diagOk helpers and inline echo lines, about six, near lines 189, 203, 212, 350, 469 and 484) would stop finishing; adding "fix_kind":"code" to those fixture lines changes no expect line, and is done only with the owner's one class-level OK (assertions unchanged), recorded here; without it the milestone is BLOCKED. No existing expect line may change. Built red, green, refactor. Focused tests and server typecheck only (`cd server && bun run typecheck`; owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run is the proof (after M63zzd-M63zzf the driver is restarted with --round 3 --feature e2e-front-end-screen, 2 tries left). OWNER OK RECORDED 2026-11-07 (FR150): class-level OK for adding "fix_kind":"code" to the existing faked diagnosis.json fixtures in server/scripts/e2e-driver.test.ts, no expect line changed: "Yes, add it (Recommended)".

Owns: FR150. Traces to: FR150, AC148, FR137, FR141.

Detail: `.harness/archive/M63zzd.md`

## M63zze — The app writes each new TypeScript step definition's outline itself (Given/When/Then, {string} for quoted values, special characters escaped, typed parameters) and the step-definitions request asks the model to fill in only the bodies

Status: DONE

### Outcome

FR151 (AC149). Owner direction 2026-11-07 in chat; agreement: owner, 2026-11-07 in chat: "Every fix should be deterministic or mechanical where possible I'm also open to fine tuning model weights if this will improve performance, constantly turning the prompts is helpful but can cause regression"; fine-tuning then withdrawn: "Leave the model fine tuning for now as I'd like to easily upgrade models in the future when newer better ones become available" (no fine-tuning is planned); on timing, asked "The loop is building its third fix of the night... I'd like to make two code changes. First, the loop picks a code fix over new instructions whenever one exists. Second, the app writes the outline of each test step itself, so the model only fills in the middle. When should I do this?", answered "After this fix (Recommended)"; on And/But steps, the owner suggested swapping And/But for the previous Given/When/Then and agreed it goes inside the outline change: "Perfect". Cause: runs 2026-11-07T18-03-48-040Z-ye4s3b, 2026-11-07T19-36-53-905Z-0yexq1 and 2026-11-07T21-49-11-479Z-fi9mfd (their diagnosis.md under `.harness/evidence/e2e/`) — the step-definition writer got the skeleton wrong (And(...) calls, quoted values copied in or stripped instead of {string}, a literal / in a Cucumber expression, steps left out); FR146-FR149 added detection and hints, the owner wants the classes removed mechanically. Split at planning from the owner's outline change (with M63zzf) by the sizing rule (nine criteria together; criterion count 8+). Server jobs module (C16). Signals: none (one subsystem; production file server/src/jobs/stepDefinitions.ts — markedSteps ~line 383-404, stepDefinitionsRequest ~line 745, unmatchedNewSteps / unmatchedStepsReason ~line 418-546 — optionally a new server/src/jobs/stepOutlines.ts; tests beside the existing ones in server/src/jobs/stepDefinitions.test.ts and server/src/http/jobsRedGate.test.ts; 1-2 worker tasks; one outcome). Part 1: a pure, exported outline builder for the new TypeScript steps: keyword Given/When/Then, an And/But step taking the previous step's effective keyword (the step's recorded kind when present, else the step before it, else Given); the expression is the step text with each double-quoted value as {string}, then \, /, ( and { (outside an inserted {string}) escaped with a backslash; numbers stay literal; one typed parameter per {string} (value1: string, ...); the expression as a double-quoted TS string literal (e.g. for `And index.html references "/src/main.tsx"` after a Then: `Then("index.html references {string}", (value1: string) => {` ... `});`); one outline per distinct outline; none for a defined step or a <placeholder> step. Part 2: the TypeScript step-definitions request adds the outlines in a block that says to copy each line unchanged and write only the body; it depends only on the approved steps so the user message is the same on every attempt (jobsRedGate.test.ts ~line 268 compares attempt 1 and 2 and stays unchanged); Python requests unchanged. Part 3: markedSteps shows a new TypeScript step with its effective keyword, as for Python. Part 4: the step-matching failure adds the outline line of each unmatched new TypeScript step. Unchanged: every check, the attempt count, LITERAL_SLASH_HINT / QUOTED_VALUE_HINT / DROPPED_QUOTES_HINT and when they fire, the reply format, Python, the runner. Recon found no existing expect line naming a TypeScript "[new] And" line or an exact request body; if one is found when building, that is a stop for the owner. No existing expect line may change. Built red, green, refactor. Focused tests and server typecheck only (`cd server && bun run typecheck`; owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run is the proof (after M63zzd-M63zzf the driver is restarted with --round 3 --feature e2e-front-end-screen, 2 tries left).

Owns: FR151. Traces to: FR151, AC149, FR149, FR146, FR140.

Detail: `.harness/archive/M63zze.md`

## M63zzf — The server corrects the step-definition skeleton against the outlines before the checks: And/But calls get the effective keyword, and (with the owner's OK) copied or dropped quotes and unescaped characters get the outline's expression

Status: DONE

### Outcome

FR152 (AC150). Owner direction 2026-11-07 in chat; agreement: owner, 2026-11-07 in chat: "Every fix should be deterministic or mechanical where possible I'm also open to fine tuning model weights if this will improve performance, constantly turning the prompts is helpful but can cause regression"; fine-tuning then withdrawn: "Leave the model fine tuning for now as I'd like to easily upgrade models in the future when newer better ones become available" (no fine-tuning is planned); on timing, asked "The loop is building its third fix of the night... I'd like to make two code changes. First, the loop picks a code fix over new instructions whenever one exists. Second, the app writes the outline of each test step itself, so the model only fills in the middle. When should I do this?", answered "After this fix (Recommended)"; on And/But steps, the owner suggested swapping And/But for the previous Given/When/Then and agreed it goes inside the outline change: "Perfect". The mechanical half of the outline change, split at planning from M63zze by the sizing rule. Needs M63zze's outlines. Server jobs module (C16). Signals: none (one subsystem; production files server/src/jobs/stepDefinitions.ts (or the outline module M63zze adds) and server/src/jobs/jobs.ts step-definitions stage, between validateStepFiles (~line 1855) and the file writes before tidyAndCheckStepFiles (~line 1890-1902); tests in server/src/jobs/stepDefinitions.test.ts and server/src/http/jobsRedGate.test.ts; 2 worker tasks; one outcome). Part 1: before the files are written and checked, for TypeScript, an And(/But( call is rewritten to the effective keyword of the new step its expression matches, else the nearest earlier Given/When/Then call's keyword in the file, else Given, and the @cucumber/cucumber import gains it and drops And/But. Part 2: a call whose first argument is a new step's text with its quotes copied in (escaped or not), the text with its double quotes removed, or the outline expression without its escapes, gets the outline expression; an empty parameter list gets the outline's typed parameters; a non-fitting one is left and today's checks decide. Part 3: each correction is a job event step_definitions_outline_repairs (file, step, kind); the stored and resent reply is unchanged; a file needing no correction is byte-identical; the existing step-matching check (M51za, FR146) runs unchanged as the presence check. Unchanged: every check, the attempt count, the hints and when they fire, Python, the reply format, the runner. STOP FOR THE OWNER before part 2 is built: server/src/http/jobsRedGate.test.ts "M63zr-AC3" (~line 313, fixture slashCopied: a When with copied escaped quotes and a slash, empty parameters) and "M63zz-AC2" (~line 326, twoSlashCopied), and any other existing test found that feeds such a reply, check that the step-matching feedback fires on attempt 1 (checks.length 1, LITERAL_SLASH_HINT); with part 2 attempt 1 passes, so those expect lines would have to change. Ask the owner: allow those test changes, or leave part 2 out and build part 1 and 3 only (AC2 then recorded as dropped by the owner's decision). Part 1 alone changes no existing expect line (no existing test feeds And( or But(). Built red, green, refactor. Focused tests and server typecheck only (`cd server && bun run typecheck`; owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run is the proof (after M63zzd-M63zzf the driver is restarted with --round 3 --feature e2e-front-end-screen, 2 tries left). OWNER OK RECORDED 2026-11-07 (FR152): part (2) is IN scope; the expect lines of jobsRedGate.test.ts "M63zr-AC3" and "M63zz-AC2" may change to expect the correction instead of the attempt-1 feedback: "Yes, auto-correct (Recommended)". Any other changed existing expect line is still a stop.

Owns: FR152. Traces to: FR152, AC150, FR151, FR149, FR146.

Detail: `.harness/archive/M63zzf.md`

## M63zzg — A script turns the saved fix-loop test runs into one table, a row per run showing the fix it was testing, how far it got and why it failed, and the driver refreshes it after every run and diagnosis

Status: DONE

### Outcome

FR153 (AC151). Owner direction 2026-11-07 in chat; agreement: owner, 2026-11-07 in chat: asked "Instead of a monitoring tool like Langfuse, I suggested a small script that turns the saved test runs into a table: one row per run, showing which fix it had, how far it got and why it failed. It needs no new software. Should I add it after these changes?", answered "Yes, add it"; later: "Let's add the logging too before we kick the loop back off". FR150's standing rule (mechanical, deterministic code first) applies. Mac ops / e2e tooling (C9). Signals: none (one subsystem; production files: new server/scripts/e2e-run-table.ts; server/scripts/e2e-driver.ts createSteps run (~line 300-341, after the run id is known) and diagnose (~line 344-366) for the refresh; .harness/e2e/routine.md one line; tests in a new server/scripts/e2e-run-table.test.ts over small fixture run folders under a temp dir, and beside the existing driver tests in server/scripts/e2e-driver.test.ts; 2 worker tasks; one outcome). Part 1: a pure builder and a CLI (`cd server && bun run scripts/e2e-run-table.ts [--evidence-dir] [--round-log] [--out]`, defaults .harness/evidence/e2e, its round-log.md, its run-table.md) read every run-id-named folder (report.md, feature.json, git-log.txt, diagnosis.json/diagnosis.md when present, jobs/*.json, runner.log) and the round log, and write run-table.md: heading, summary (runs, passes, fails, most common stop stage with count, ties by name), then one Markdown row per run oldest first: run id/start time, feature, Round, short code commit, fix tested (milestone ids at the start of the previous round-log entry's "Fix milestone" field, before the first "(" or ","), fix planned (same rule on the run's own entry), result, stage reached (last stage under "How long each stage took" other than total), where it stopped (report.md, short), failure reason (report.md "The server's reason", fixed-length clip), per-job tries in job file name order (step_definitions model calls; step_file_checks, step_match_check and red_gate events), diagnosis fix_kind. Missing or malformed file: empty cell, never a crash; `|` and line breaks escaped; same input gives byte-identical output (no clock, stable order); only named fields copied, so no request bodies, prompts, headers, tokens or secrets. Part 2: the driver regenerates the table (evidenceDir, roundLogPath from StepsConfig) after every run step and every diagnose step, finished or not, after the run folder is chosen; a failure is one driver.log line and never changes the step result or stops the loop. If wiring it in would change any existing test's assertions (recon: e2e-driver.test.ts ~line 147, 391, 592-593, 627-628, 731-743 assert on calls, driver.log and steps/ contents; none seen to be affected), leave the driver wiring out, have routine.md run the script after each run and diagnosis instead, and record that here and in Evidence. Part 3: routine.md gains one line naming .harness/evidence/e2e/run-table.md and how it is made. Unchanged: the runner, run folders, round log and its format, every driver step and stop rule, phone alerts. No existing expect line may change. Built red, green, refactor. Focused tests and server typecheck only (`cd server && bun run typecheck`; owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started.

Owns: FR153. Traces to: FR153, AC151, FR150, FR141, FR137.

Detail: `.harness/archive/M63zzg.md`

## M63zzh — The server corrects two mechanical import mistakes in TypeScript step files before the checks: a named assert import from node:assert becomes the default import, and a Given/When/Then/Before/After call missing from the Cucumber import is added to it

Status: DONE

### Outcome

FR154 (AC152). Fix loop round 1's fix (FR137 step 4). Run 2026-11-08T00-02-22-848Z-yqctm8, diagnosis `.harness/evidence/e2e/2026-11-08T00-02-22-848Z-yqctm8/diagnosis.md`, its proposed fix parts 1-3 (fix_kind "code"). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). App code. Cause: job 67170a4c used all 4 step-definition attempts; attempts 2 and 3 failed typecheck on `import { assert } from "node:assert/strict"` (TS2724) and a `Given(` call missing from the @cucumber/cucumber import (TS2304), so the step-definition review's feedback on attempt 4 had no attempt left to act on. Signals: none (one subsystem, the server jobs module C16: a new pure correction beside repairStepFileSkeletons in server/src/jobs/outlineRepairs.ts (fixImports ~line 113 already edits the @cucumber/cucumber import line) or in server/src/jobs/stepDefinitions.ts beside dropUnusedImports (~line 213); called from the step-definitions stage of server/src/jobs/jobs.ts after validateStepFiles and with repairNewStepSkeletons (~line 1857-1865), its events pushed beside step_definitions_unused_imports_removed and step_definitions_outline_repairs (~line 1888-1897); tests beside the existing ones in server/src/jobs/stepDefinitions.test.ts (or an outlineRepairs test file) and server/src/http/jobsRedGate.test.ts; 2 production files, 1-2 test files; 1-2 worker tasks; one outcome). Part 1: for TypeScript, `import { assert[, others] } from "node:assert/strict"` (or "node:assert", either quotes, assert anywhere in the list) becomes `import assert from "node:assert/strict";` plus `import { <others> } from "node:assert/strict";` when others were listed; an aliased `assert as x` or an existing default assert import is left. Part 2: for TypeScript, each of Given/When/Then/Before/After called (not as a property like x.Given() and not imported is added to the first `import { ... } from "@cucumber/cucumber"` line, or a new import line is put at the top when there is none. Part 3: each correction is a job event naming file and correction; an unaffected file is byte for byte unchanged; the stored reply is unchanged; the corrections run whether or not the job has new steps (repairNewStepSkeletons returns early only for non-TypeScript). Unchanged: every check, the attempt count, hints, the step-definition review, Python, reply format, runner; no fix for a raw line break inside a regex or for over-narrow regexes. Existing tests' assertions unchanged; any existing expect line changing is a FR137 stop. Built red, green, refactor. Focused tests and server typecheck only (owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched. The live re-run of test feature e2e-front-end-screen follows per routine (5), after this run's leftovers (feature f5e285bc, job 67170a4c) are moved aside and the test server is restarted on this code.

Owns: FR154. Traces to: FR154, AC152, FR152, FR67, FR137.

Detail: `.harness/archive/M63zzh.md`

## M63zzi — A rewrite cannot bring back a starting step that already failed before the work, the same starting-step failure twice in a row ends the step-definition attempts early, and a step file reading a world value nothing sets is corrected or caught before the red gate

Status: DONE

### Outcome

FR155 (AC153). Fix loop round 2's fix (FR137 step 4). Run 2026-11-08T00-54-34-640Z-2n0rkt, diagnosis `.harness/evidence/e2e/2026-11-08T00-54-34-640Z-2n0rkt/diagnosis.md`, its proposed fix parts 1-3 (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). App code. Cause: job f7c84f44 ("Add Vite + React toolchain") went stuck at the red gate: its scenario's Given `the file vite.config.ts exists at the project root` asserts a file the job creates, so it fails before the work every time (given_when_error "vite.config.ts does not exist"); the FR131 untestable send-back fired, but the rewrite returned the same Given word for word and nothing compared it with the failed step; round 2's attempts 1-2 were lost to `this.projectRoot`, a world value nothing sets (ERR_INVALID_ARG_TYPE in path.join), and attempts 3-4 repeated the same given_when_error. Signals: none (one subsystem, the server jobs module C16: server/src/jobs/jobs.ts proposal check beside the M51zq / M51zzp same / earlier repeat detection (~line 3520-3600) and the step-definition attempt loop beside the mislabel repeat (~line 2040-2120) and sendBackUntestable (~line 2201); the red-gate failure read from server/src/jobs/redGate.ts results; a new trap beside trap (3) in server/src/jobs/stepTraps.ts (~line 262-428); the world-value correction beside correctStepFileImports in server/src/jobs/importCorrections.ts; tests beside the existing ones in server/src/jobs/stepTraps.test.ts, server/src/jobs/importCorrections.test.ts, server/src/http/jobsUntestableSendBack.test.ts and server/src/http/jobsRedGate.test.ts (or a new jobs API test file); 3-4 production files; 2-3 worker tasks; one outcome: an impossible starting step no longer burns a whole round). Part 1: each red-gate given_when_error whose error is not a code crash (not TypeError, ReferenceError, SyntaxError or a Node argument-type error such as ERR_INVALID_ARG_TYPE) is recorded on the job (step sentence, error first line); a proposal in the untestable send-back or any later round holding such a sentence (arguments filled in) as a Given or When is invalid and goes back through the existing rejected-attempt path with the reason `The step "<sentence>" failed before the work in the red gate (<error>). What the job creates cannot be a Given; check it in a Then step instead.` Part 2: two red-gate runs in a row of the same proposal ending in given_when_error on the same sentence with the same error first line stop the attempts: sendBackUntestable when unused, else stuck (failing_check red_gate, reason naming the step and that it failed the same way twice before the work); attempts that did not reach the red gate in between do not break the run. Part 3: for TypeScript, `this.projectRoot`, `this.parameters?.paths?.[0]` and `this.parameters.paths[0]` that nothing sets become `process.cwd()` before the checks (one job event per correction, unaffected file byte for byte, stored reply unchanged), and a new trap flags any other `this.<name>` read that no step, hook or world constructor in the project's step files or the new files sets, reason `this.<name> is read but never set; use process.cwd() for the project folder`. Unchanged: every other check, the attempt count, the hints, the reply formats, the runner, the FR131 single send-back limit. Recon (planning): the existing untestable send-back tests (jobsUntestableSendBack.test.ts) fail with unusable replies that never reach the red gate, and the existing red-gate tests (jobsRedGate.test.ts, jobsRedGatePython.test.ts) have no two given_when_error runs in a row on the same step, so parts 1 and 2 change no existing expect line; if building finds one, that is a FR137 stop. If part 3's trap would change an existing expect line, the trap is left out and recorded and the correction alone is kept. No existing expect line may change. Built red, green, refactor. Focused tests and server typecheck only (`cd server && bun run typecheck`; owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run of e2e-front-end-screen is the proof.

Owns: FR155. Traces to: FR155, AC153, FR154, FR131, FR88, FR67, FR137.

Detail: `.harness/archive/M63zzi.md`

## M63zzj — A "new" scenario that passes before the work on the last step-definition attempt is relabelled "keeps working" through the mislabel send-back instead of the job going stuck, and an approved "new" scenario that only expects the project's own typecheck, build or lint command to succeed is relabelled before any step code is written when that command already passes

Status: DONE

### Outcome

FR156 (AC154). Fix loop round 3's fix (FR137 step 4). Run 2026-11-08T02-16-06-446Z-xf39d4, diagnosis `.harness/evidence/e2e/2026-11-08T02-16-06-446Z-xf39d4/diagnosis.md`, its proposed fix parts 1-2 (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). App code. Cause: job 450a6b80 ("Create React app with header, input, and submit button") went stuck at the red gate on the attempt limit: its scenario "Project typechecks successfully with static layout" was labelled new, but the untouched starter already passes `tsc --noEmit`, so it can never fail before the work; attempts 1-3 never reached the red gate (two typecheck failures, one step-definition review fail) and attempt 4, the last, was the only red-gate run (the other new scenario failed properly, this one passed); the FR67 mislabel path needs the same sign on two red-gate runs in a row (`lastSigns`), which could not form. Signals: none (one subsystem, the server jobs module C16: server/src/jobs/jobs.ts step-definition attempt loop beside the `lastSigns` mislabel streak and the M63zzi repeated-Given stop (~line 1747-2185), sendBackMislabelled (~line 2186), settledKeepsWorking / applySettledLabels / SETTLED_LABEL_WHY (~line 224-246), the start of the step-definition stage after approval; the project commands from server/src/jobs/projects.ts; tests beside server/src/http/jobsMislabelSendBack.test.ts and server/src/http/jobsSettledLabels.test.ts (or a new jobs API test file); 1-2 production files; 2 worker tasks; one outcome: a "new" check that already passes no longer wastes the job). Part 1: when the final attempt's red-gate run (attempt === MAX_STEP_DEFINITION_ATTEMPTS, not a rewrite) has mislabel signs that are all new_passed, no keeps_working_failed sign, no non-crash given_when_error and no no-assertion finding, and every other new scenario failed properly, the job takes sendBackMislabelled for those scenarios (before the FR131 untestable send-back and the stuck branch), with a reason saying the scenario passed before the work on the last red-gate run; it counts toward MAX_MISLABEL_SEND_BACKS (at the cap, stuck as today); earlier attempts keep the two-in-a-row rule. Part 2: before the step definitions are first requested for approved checks (not a rewrite), a new scenario whose When names typecheck / type check, build or lint and whose Thens only expect success (succeeds, passes, exits with a success code, no errors) has that project command (commands.typecheck / build / lint) run once on the untouched job worktree; if it passes, the scenario is set to keeps_working in the approved checks in code with a job event naming it and SETTLED_LABEL_WHY in the owner's note; if that would leave no new scenario, the mislabel send-back is taken instead (within the cap); a failing, unrunnable or missing command leaves the label. Unchanged: the two-in-a-row rule for earlier attempts, the attempt count, every check and hint, the reply formats, the runner, the FR131 single send-back limit, the mislabel cap. Recon (planning): no existing test ends its last attempt with only a new_passed sign (jobsMislabelSendBack.test.ts 'a mislabel sign followed by a different result' ends on a keeps_working_failed sign; jobsStepFileChecks.test.ts gate failures are unmatched steps), so part 1 changes no existing expect line; if building finds one, that is a FR137 stop. No existing expect line may change. Built red, green, refactor. Focused tests and server typecheck only (`cd server && bun run typecheck`; owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run of e2e-front-end-screen is the proof.

Owns: FR156. Traces to: FR156, AC154, FR155, FR131, FR67, FR137.

Detail: `.harness/archive/M63zzj.md`

## M63zzk — A feature job's proposal is never rejected for a starting step the server put in itself from a saved feature check, and a "new" typecheck or lint scenario whose Givens name a project file that does not yet exist is not settled "keeps working" by running the command

Status: DONE

### Outcome

FR157 (AC155). Fix loop round 4's fix (FR137 step 4). Run 2026-11-08T03-38-33-579Z-9omrmd, diagnosis `.harness/evidence/e2e/2026-11-08T03-38-33-579Z-9omrmd/diagnosis.md`, its proposed fix parts 1-2 (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). App code. Cause: job ec20072c ("Create React entry point and static screen layout") went stuck with "The model gave no usable scenario proposal in 3 attempts.": the untestable send-back was used, so putInFeatureChecks put the saved feature checks into each reply word for word, one holding the When `the contents of "src/main.tsx" are read` recorded in red_gate_given_errors; impossibleGiven checked the whole merged proposal, so every reply was rejected for a step the model could not change. Before that, settleScenariosByCommand set "Project compiles with the static layout in place" keeps_working because typecheck passed on the empty starter, though its Given names src/main.tsx and src/App.tsx, which the job creates; two keeps_working send-backs followed. Signals: none (one subsystem, the server jobs module C16: server/src/jobs/jobs.ts proposal loop ~line 3686-3710 (putInFeatureChecks, impossibleGiven ~line 479, openUntestableSendBack ~line 321, usedUntestableSendBack ~line 334), settleScenariosByCommand ~line 2206; server/src/jobs/settledCommandScenarios.ts commandSettledCandidates; tests beside server/src/http/jobsImpossibleGiven.test.ts and server/src/http/jobsSettledByCommand.test.ts (or a new jobs API test file); 1-2 production files; 2 worker tasks; one outcome: the job is no longer stuck on a check it cannot fix). Part 1: when feature checks were put in by code (send-back not open), impossibleGiven runs only on the model-written scenarios (those after the first job.feature_checks.length); when a put-in feature check holds a recorded impossible Given/When, the proposal attempts are not spent: untestable send-back unused -> it is opened with a reason naming the check and step; used -> stuck at once with a reason naming the feature check and its step. The rejection message says "Given" or "When" by keyword. Part 2: in the up-front settling, a candidate whose Givens name a quoted project file path (a quoted word with "/" or a file extension) missing from the untouched worktree is skipped (keeps new, no command run). Unchanged: FR155 for model-written scenarios and for rewrites while the send-back is open, the FR131 single send-back limit, attempt counts, the mislabel cap, every other check and hint, reply formats, the runner. Recon (planning): red_gate_given_errors is set in tests only by jobsImpossibleGiven.test.ts, whose jobs are not feature jobs with put-in checks; jobsSettledByCommand.test.ts Givens ("the project is set up") name no file; so no existing expect line should change; if building finds one, that is a FR137 stop. No existing expect line may change. Built red, green, refactor. Focused tests and server typecheck only (`cd server && bun run typecheck`; owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run of e2e-front-end-screen is the proof.

Owns: FR157. Traces to: FR157, AC155, FR156, FR155, FR131, FR125, FR137.

Detail: `.harness/archive/M63zzk.md`

## M63zzl — The server doubles regex escapes that a string passed to new RegExp would lose, corrects never-set folder-like world values such as this.featuresDir to process.cwd(), and a step-definition retry after a failed lint or typecheck keeps a file that already passed instead of letting the rewrite break it

Status: DONE

### Outcome

FR158 (AC156). Fix loop round 5's fix (FR137 step 4). Run 2026-11-08T04-42-14-864Z-yflmjz, diagnosis `.harness/evidence/e2e/2026-11-08T04-42-14-864Z-yflmjz/diagnosis.md`, its proposed fix parts 1-3 (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). App code. Cause: job 21735ef0 ("Add Vite, React, and Tailwind dependencies and config") went stuck with "step definitions failed their checks 4 times; the last failure was the typecheck". Round 1: `Then the file imports from {string}` built new RegExp(`import\s+.*?\s+from ...`), where the template literal drops the backslash, so the pattern never matched; the step-definition review named it 4 times, the model repeated it, the untestable send-back was spent. Round 2: attempt 1 read the never-set this.featuresDir (trap (6), not corrected); attempts 2-3 were ordinary lint/typecheck slips; attempt 4 rewrote vite_config.ts, which had passed the typecheck on attempt 3, and broke it (TS2304 project.cwd). Signals: none (one subsystem, the server jobs module C16: server/src/jobs/importCorrections.ts (correctStepFileImports, correctStepFileWorldValues ~line 137, worldValuesSet, PROJECT_ROOT/PARAM_PATH); server/src/jobs/jobs.ts correction call site ~line 1901-1910 and the step_file_checks failure block ~line 1962-1980 (tidyAndCheckStepFiles, previous, lastFailure); server/src/jobs/stepTraps.ts trap (6) ~line 432 unchanged; tests beside server/src/jobs/importCorrections.test.ts and server/src/http/jobsStepFileChecks.test.ts (or a new jobs API test file); 2 production files; 3 worker tasks; one outcome: mechanical step-file slips no longer use up the step-definition attempts). Part 1: a TypeScript step file's new RegExp( whose first argument is a string or template literal gets each single-backslash regex escape the language would lose (\s \S \d \D \w \W \b \B \. \/ \( \) \[ \] \{ \} \+ \* \? \| \^ \-) doubled; string escapes with meaning (\n \t \r \0 \\ \' \" \` \$, line continuations, \u/\x), already-doubled escapes, /regex/ literals, non-literal arguments and other text are unchanged; same object when nothing changes; one record per file and literal (kind regex_escape_doubled), recorded with the import corrections. Part 2: correctStepFileWorldValues also rewrites an unset this.<name> ending in Dir, Root, Path, Cwd, Folder or Directory (case-insensitive) to process.cwd(), one record each; set names, other names and Python files unchanged; trap (6) the fallback. Part 3: when an attempt follows a step_file_checks failure and the same check fails again, each file that passed the previous check (path not in its output), was changed by this answer and is now named in the output is put back to its previous version, the checks run once more and the attempt is judged on that run; a step_file_kept_previous event names each file put back; files named in the previous errors, new files and unchanged files take the answer as today. Unchanged: attempt counts, the FR131 single send-back limit, the step-definition review, trap (6) and every other trap and check, reply formats, outline and import corrections, the runner. Recon (planning): importCorrections.test.ts world-value tests use only this.projectRoot / this.parameters; stepTraps.test.ts trap (6) tests call the trap directly with this.workDir, so the correction does not reach them; no jobs API test reads a folder-like never-set name; jobsStepFileChecks.test.ts retries fix the file named in the errors, so keeping clean files should not change their outcome; so no existing expect line should change; if building finds one, that is a FR137 stop. No existing expect line may change. Built red, green, refactor. Focused tests and server typecheck only (`cd server && bun run typecheck`; owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run of e2e-front-end-screen is the proof.

Owns: FR158. Traces to: FR158, AC156, FR155, FR154, FR152, FR131, FR79, FR137.

Detail: `.harness/archive/M63zzl.md`

## M63zzm — A job that only adds packages or setup files gets fixed checks and step definitions written by the server against the real project folder, so the model only does the work and the checks cannot pass before it

Status: DEFERRED

### Outcome

FR159 (AC157). Owner direction 2026-11-08 in chat, not a fix loop round. Agreement: owner, 2026-11-08 in chat: asked "Overnight the loop made 5 code fixes, but the test still never got past its first job ("add the React packages"). Each run found a new small way to get stuck while setting up the checks for that job. I think more of the same won't get there. What next?", answered "Fixed checks for setup (Recommended)" (option text: "Jobs that only set things up (add packages, create the project) get the same built-in checks every time instead of model-invented ones. I plan it, it gets built and reviewed (about an hour), then the loop runs again with 5 tries."). FR150 standing rule: deterministic, mechanical fixes over prompt wording. Evidence: `.harness/evidence/e2e/run-table.md` (16 runs, 0 passes, all stuck on job 1 "Add React dependencies" while its checks were set up); last diagnosis `.harness/evidence/e2e/2026-11-08T05-45-48-220Z-rnnozp/diagnosis.md` (feature checks ran bun add in a scratch temp folder, passed before the work, were settled keeps_working and locked in by putInFeatureChecks / applySettledLabels; name-only matching dropped the model's scenario). FR146-FR158 (M63zz..M63zzl) patched single cases; this replaces the model-invented checks for setup jobs. App code, server jobs module C16. Recognition rule (FR159 (1)): a job item of the feature plan may carry setup_packages (npm names, packageInstall.ts npm pattern, at most 12, no repeats) and setup_files (project-relative, no leading /, no .., no backslash, not under features/, at most 6, no repeats); a setup job is one with at least one non-empty list; a bad list refuses the plan (FR103 3 tries); absent/empty lists leave the validated job object as today; one added sentence in FEATURE_PLAN_INSTRUCTION (must still not contain "feature checks", featurePlan.test.ts). Checks (FR159 (2)): new server/src/jobs/setupChecks.ts builds up to 4 scenarios from the lists and the job's working copy, each only with something missing: (a) packages listed in package.json (new), (b) packages installed, node_modules/<name>/package.json (new), (c) setup files exist (new), (d) project typecheck still passes (keeps_working, only when it exits 0 now); fixed step file features/steps/ken-setup.steps.ts (constant content; paths from process.cwd(); no temp folder, no install, no network; command step without a shell; 120 s step limit); reused when already present with identical content; no proposal (with reason) when nothing is missing, no package.json, or the step file differs. Job flow (FR159 (3)): featureJobs.startFeatureJob carries the lists onto the job; jobs.ts proposeScenarios (after the FR132 carried_checks branch ~line 3665) takes the server proposal as approved_scenarios and queues the job like carried checks, event setup_checks_used, drops job.feature_checks, replaces the plan's checks for that job via onFeatureChecksRewritten / replaceFeatureChecksOfJob; writeAndProveChecks (~line 1684) writes the fixed file instead of the step_definitions call, runs step-file checks and runRedGate, freezes/commits and goes to planning on a pass; any failure is stuck at once (no retry, no mislabel/untestable send-back, no settled label). Feature-check interaction: a setup job holds no model feature checks once server checks are used, so putInFeatureChecks (featureJobChecks.ts) and applySettledLabels (jobs.ts ~line 235) never run for it, and every new setup check comes from something missing in the real folder, so it cannot be locked into checks that pass before the work. Unchanged (FR159 (4)): non-setup jobs on every path; a setup job with no proposal takes today's path (event setup_checks_not_used); Python (lists kept, today's path; follow-up); FR112 checks call; work stage, FR70 package requests, file guard, locked-check rewrite, runner. Signals: none (one subsystem C16; expected production files featurePlan.ts, featureStore.ts, packageInstall.ts (export the npm pattern), setupChecks.ts (new), featureJobs.ts, jobs.ts, maybe jobStore.ts for the Job type: about 6-7; about 5 worker tasks incl. T0 archive; one outcome; no concurrency or lifecycle change; no live proof inside). Recon (planning): featurePlan.test.ts asserts only schema.properties.too_big defined, schema.properties.checks undefined and the instruction containing "more than 6" / "too big" and not "feature checks"; plan jobs compare without setup keys when absent; non-setup job API tests do not set the lists; so no existing expect line should change; if building finds one, that is a stop for the owner. No existing expect line may change. Built red, green, refactor. Focused tests and server typecheck only (`cd server && bun run typecheck`; owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run of e2e-front-end-screen (driver restarted afterwards with --round 0 --feature e2e-front-end-screen, 5 tries) is the proof. DEFERRED 2026-11-08 by the owner before any of it landed on this line of work: "Can we revert m63zzm for now and come back to it if we need to go down the library route". Its partial build (T0-T2 committed, T3 packet and red test as WIP 1b319886) is kept on branch m63zzm-fixed-setup-checks; resume from there if the job-model trial (FR161) fails and the check-library route is taken.

Owns: FR159. Traces to: FR159, AC157, FR125, FR157, FR156, FR132, FR131, FR112, FR103, FR79, FR70, FR150.

Detail: `.harness/archive/M63zzm.md`

## M63zzn — The fix-loop run table's "Stage reached" comes from where each run actually stopped, so a run stuck on a job shows jobs, not plan

Status: DONE

### Outcome

FR160 (AC158). Owner direction 2026-11-08 in chat (same request as FR159; agreement: owner, 2026-11-08 in chat: asked "Overnight the loop made 5 code fixes, but the test still never got past its first job ("add the React packages"). Each run found a new small way to get stuck while setting up the checks for that job. I think more of the same won't get there. What next?", answered "Fixed checks for setup (Recommended)" (option text: "Jobs that only set things up (add packages, create the project) get the same built-in checks every time instead of model-invented ones. I plan it, it gets built and reviewed (about an hour), then the loop runs again with 5 tries.")). Small reporting fix to the FR153 run table: lastStage in server/scripts/e2e-run-table.ts (~line 71) reads the last entry of the report's "How long each stage took" list, which holds only finished stages, so every row says "plan". The stage now comes from the report's "Where it stopped" line as server/scripts/e2e-runner.ts (~line 450) writes it: "it did not stop early" -> done, "while the jobs were running" -> jobs, "in the <name> stage" -> <name>; any other text or no line -> today's value; "Most common stop stage" counts the same value. Kept separate from M63zzm (seam check: an independently demonstrable outcome in a different part of the code, the e2e scripts). Signals: none (1 production file, 1-2 worker tasks, one outcome). Recon (planning): e2e-run-table.test.ts fixtures write "Where it stopped: at job j1" with a stage list ending in jobs and expect "jobs" and "Most common stop stage: jobs (1)"; that text does not match the new patterns, so the fallback keeps them; no existing expect line should change; if building finds one, that is a stop for the owner. No existing expect line may change. Built red, green, refactor. Focused test (server/scripts/e2e-run-table.test.ts) and server typecheck only (owner 2026-10-18). The owner's real server is not touched, the fix-loop driver is not started, and .harness/evidence/e2e/driver/* is not touched; the driver's next refresh rewrites run-table.md.

Owns: FR160. Traces to: FR160, AC158, FR153, FR150.

Detail: `.harness/archive/M63zzn.md`

## M63zzo — The test runner answers a job's own clarifying questions with the option the job marked as suggested, instead of failing the run, and lists the answers it picked in the report

Status: DONE

### Outcome

FR161 (AC159). Fix loop round 4's fix (FR137 step 4), during the job-model trial. Run 2026-11-08T07-38-26-452Z-z6mkfx, diagnosis `.harness/evidence/e2e/2026-11-08T07-38-26-452Z-z6mkfx/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Test-runner code only. Cause: job 1 (990063cb, "Build the App component and CSS") asked three clarifying questions on qwen3.6:35b-a3b (package manager, Vite config format, React render call; each with a suggested option) and went to waiting_for_you / waiting_for "answers"; tendJob in server/scripts/e2e-runner.ts (~line 369-392) handles only "package" and "approval" and failed the run with "is waiting for answers, which the runner does not answer". The server behaved as built. Fix: tendJob handles waiting_for "answers": once per job round (a set keyed by job id and question count, beside answeredPackages ~line 290), POST /v1/jobs/<id>/answers with { answers: [{ question: n, option: k }] } for every question, k = first option with suggested: true, else 0; a runner log line per answer (say) and a "Job questions" section in report.md (~line 460, beside "Package requests"), "- none" when empty. Unchanged: other waiting_for values (library_step and task_question still fail with today's reason), chooseAnswers and the feature question rounds, the server, the app and every prompt. Signals: none (1 production file, server/scripts/e2e-runner.ts; 1-2 worker tasks; one outcome). Recon (planning): e2e-runner-package-answers.test.ts and e2e-runner-package.test.ts expect library_step and task_question to fail with "... which the runner does not answer" (kept); no test expects "answers" to fail; no existing test matches report.md section lists exactly; so no existing expect line should change; if building finds one, that is a FR137 stop. No existing expect line may change. New test beside e2e-runner-package-answers.test.ts (e.g. server/scripts/e2e-runner-job-questions.test.ts). Built red, green, refactor. Focused tests (the new test plus e2e-runner.test.ts, e2e-runner-package-answers.test.ts, e2e-runner-package.test.ts, e2e-runner-failures.test.ts in one foreground group) and server typecheck only (owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run of e2e-front-end-screen is the proof.

Owns: FR161. Traces to: FR161, AC159, FR144, FR137, FR150.

Detail: `.harness/archive/M63zzo.md`

## M63zzp — A split task starts from the last commit so its first piece is not blamed for the failed try's leftovers, and allowing react-dom in a TypeScript project also sets the project's config for React so its type check can pass

Status: DONE

### Outcome

FR162 (AC160). Fix loop round 5's fix (FR137 step 4), during the job-model trial. Run 2026-11-08T08-00-05-876Z-w2iwb1, diagnosis `.harness/evidence/e2e/2026-11-08T08-00-05-876Z-w2iwb1/diagnosis.md`, its proposed fix parts 1 and 3 (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Server job code only. Cause: job 92eec110 task 2 (create src/App.tsx and src/main.tsx) failed the typecheck twice with TS17004/TS6142/TS7026/TS2584 because the project's tsconfig.json has no jsx and no dom lib (task 1 owned it but left it unchanged; task 2 may not edit it); the task was then split, and the first sub-task's red stage failed at once naming kit-placeholder.test.ts, src/App.tsx and src/main.tsx left uncommitted by attempt 3, because the ladder in server/src/jobs/jobs.ts (~line 2637-2660) calls resetJobWorktree only at n === 2; the job then asked a task question, which the runner does not answer. Fix: (1) after a usable split (job.plan tasks replaced, before continue, ~line 2657) await resetJobWorktree(worktree); (2) after installPackage (~line 3504) succeeds for npm react-dom in a TypeScript project whose worktree root tsconfig.json parses as plain JSON: set compilerOptions.jsx "react-jsx" when missing, add "DOM" to compilerOptions.lib when lib is set without dom (case-insensitive), keep everything else; when changed, push "tsconfig.json" onto that task's manifestFiles (~line 3174, as MANIFEST_FILES are) and record a tsconfig_set_for_react event; missing/unparsable file left alone with a tsconfig_not_set event. Same in both worker loops that handle add_package (~line 3156 and ~line 3370). Not in this milestone (each changes an existing test's assertions, owner's word needed): diagnosis part 2 (read with no line range; src/http/jobsWorkerActions.test.ts:168 expects "missing a field") and part 4 (runner answers task_question; scripts/e2e-runner-package*.test.ts:200-204 expect it to fail the run, kept by FR161 (3)). Signals: none (1 production file, server/src/jobs/jobs.ts, perhaps a small helper beside packageInstall.ts; 2 worker tasks; one outcome: the job gets past task 2). Recon (planning): src/http/jobsSplitNewTest.test.ts (M51zzn) leaves an uncommitted new test before the split and checks only the split call, its reason and task_split, so the reset should change no expect line; no existing test installs react-dom against a tsconfig.json. No existing expect line may change; if building finds one, that is a FR137 stop. New tests beside jobsSplitNewTest.test.ts and jobsPackages.test.ts. Built red, green, refactor. Focused tests (the new tests plus src/http/jobsSplitNewTest.test.ts, src/http/jobsSplitReplay04.test.ts, src/http/jobsLadder.test.ts, src/http/jobsPackages.test.ts, in foreground groups of about 8 files) and server typecheck only (owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run of e2e-front-end-screen is the proof.

Owns: FR162. Traces to: FR162, AC160, FR70, FR71, FR137, FR150.

Detail: `.harness/archive/M63zzp.md`

## M63zzq — A TypeScript job's checks are picked from the server's fixed menu of tested steps with the blanks checked by code, and the job reaches planning with no model-written step code, no step-file lint and no step-definition review

Status: DONE

### Outcome

FR163 (AC161). Owner decision 2026-11-08 in chat: "Fixed menu of checks (Recommended)", then "Plan the fixed menu". FR150 standing rule: deterministic, mechanical fixes over prompt wording; no fine-tuning. Evidence: `.harness/evidence/e2e/run-table.md` (19 runs of e2e-front-end-screen, 0 passes, nearly all stuck in the model-written check pipeline on job 1), round-log Runs 1-19, last diagnosis `.harness/evidence/e2e/2026-11-08T09-05-02-457Z-0rzj0n/diagnosis.md`; the job-model trial (qwen3.6:35b-a3b) stalled the same way. Walking skeleton of the menu, first because the job pipeline seam (proposal -> feature file -> red gate -> freeze) is the integration most likely to be wrong. App code, server jobs module C16. Recon (planning): the proposal format is already pick-and-fill (`proposalSchema` in server/src/jobs/scenarios.ts ~line 131: library steps are `{phrase (enum), args}`, new steps `{new_step}`; `stepText` ~line 458 renders `{string}` args quoted and escaped; `checkProposal` ~line 365); the library is the project's own step files (`readStepLibrary`) plus the server store (server/src/jobs/stepLibrary.ts); `proposeScenarios` (server/src/jobs/jobs.ts ~line 3669) and `writeAndProveChecks` (~line 1685-2237: step_definitions call ~1817, tidyAndCheckStepFiles ~1971, reviewStepDefinitions ~2066, runRedGate ~2084, hashChecks/commit ~2165-2190); the locked-check rung `sendBackLockedChecks` at n === 3 in `climbLadder` (~line 2644); `JobModelOptions.scenarioReview` / `stepDefinitionReview` (~line 518) and `JobsOptions` (server/src/http/jobRoutes.ts line 18, `featureChecks` precedent line 52, passed at ~line 86) show the switch pattern; red-gate tests build a real kit project with `createProject` (server/src/jobs/redGate.test.ts). The M63zzm partial build (branch m63zzm-fixed-setup-checks, cb6abeab `server/src/jobs/setupChecks.ts` SETUP_STEP_FILE_CONTENT) has package, file and command steps to start from. Scope: checkMenu.ts catalogue (phrases, meanings, examples, blank types) and the fixed step file (first menu: 1 Given, 3 When, 10 Then, FR163 (1)); the menu proposal schema, request listing and blank checks (FR163 (2), (3)); `checkMenu` on `JobsOptions` -> `JobService` (default off; FR164 turns it on in main()); the menu path in writeAndProveChecks (FR163 (4)); the red-gate decisions by code and the skipped locked-check rung (FR163 (5)); each step's own tests (FR163 (6)); Python and checkMenu-off unchanged (FR163 (7)). Signals: none at the split threshold (one subsystem C16; about 5 production files: server/src/jobs/checkMenu.ts (new), the fixed step file (new, e.g. server/check-menu/typescript/ken-menu.steps.ts), server/src/jobs/scenarios.ts, server/src/jobs/jobs.ts, server/src/http/jobRoutes.ts; about 5 worker tasks; one outcome). Seam check: the feature-level calls and the switch-on are M63zzr, the page/JSON/function steps M63zzs.

Owns: FR163. Traces to: FR163, AC161, FR66, FR67, FR71, FR78, FR79, FR84, FR131, FR132, FR150, FR156, FR159, FR162.

Detail: `.harness/archive/M63zzq.md`

## M63zzr — A feature's own planned checks are picked from the same menu, the real and test servers run with the menu switched on, and the stubbed dry run still gives one pass and the planted fail

Status: DONE

### Outcome

FR164 (AC162). Same owner decision as M63zzq. App code, server jobs module C16, plus the dry-run stub. With the menu on, the feature plan call's checks (FR103; featurePlan.ts `proposalSchema(library, 2 * jobsAsked)` ~line 52 and its instructions ~lines 269/278/328 that allow new_step), the feature checks call (FR112) and its fix-up/rewrite calls, the re-plan call (FR106), and the put-in checks (FR125/FR157 `putInFeatureChecks`) use the menu as FR163 (2)-(3); a saved off-menu feature check is dropped from a menu job with `feature_check_not_on_menu`. `main()` (server/src/index.ts ~line 141 jobs options, beside `featureChecks: true`) sets `checkMenu: true`; the test server runs the same entry point (server/scripts/test-server.ts). The dry run's stub (server/scripts/e2e-stub-model.ts, whose checks use `new_step` and whose step-definition replies become unused) answers with menu picks so `bun run scripts/e2e-dry-run.ts` still gives pass then the planted fail ("The model gave no usable scenario proposal in 3 attempts."). Signals: none (one subsystem plus the stub; about 5 production files: featurePlan.ts, the feature checks call module, jobs.ts put-in, index.ts, e2e-stub-model.ts; 3-4 worker tasks; one outcome).

Owns: FR164. Traces to: FR164, AC162, FR163, FR103, FR106, FR107, FR112, FR125, FR134, FR137, FR157, FR150.

Detail: `.harness/archive/M63zzr.md`

## M63zzs — The menu gains page, JSON and function checks, so a React screen is checked by its rendered header, text input and submit button, and a small tool by what its function returns

Status: DONE

### Outcome

FR165 (AC163). Same owner decision as M63zzq. App code: the fixed step file and its catalogue (server/src/jobs/checkMenu.ts), plus test fixtures. Evidence base (2026-11-08 survey of the 19 runs' job JSON, `proposals[].feature` and step_definitions replies): about 295 distinct phrasings, rewritten every run; categories: source text/imports about 75, package.json about 63, "rendered" header/input/button/root about 56 (all but one a regex over source text; reviewers objected repeatedly, e.g. runs h0kv01, w2iwb1, 0yexq1, 0rzj0n), command exit about 52, file existence about 18, dist output about 13, server/HTTP about 9 (always removed as untestable); one react-test-renderer attempt (run xf39d4). Steps (FR165 (1)): render default / named export via the project's react and react-dom/server renderToStaticMarkup (non-literal import, no React types needed), read an HTML page, page element / element text / element attribute / page text Thens, JSON key / value / array-including Thens, call a function with one text argument or none and result / result contains / call failed Thens. Risks: bun importing a component that imports a .css file during the scenario run (proven by a fixture; if bun cannot, the render step must register a no-op loader for style files and that is part of this milestone); fixture React copies (pin react and react-dom as server devDependencies at the mobile app's version, 19.2.3, installed from the npm registry when not in the local bun cache (owner 2026-11-08: "We should allow downloads of new software that is needed"), and link them into the fixture project). Signals: none (one subsystem; about 3 production files: the step file, checkMenu.ts, server/package.json; 3-4 worker tasks; one outcome).

Owns: FR165. Traces to: FR165, AC163, FR163, FR162, FR150.

Detail: `.harness/archive/M63zzs.md`

## M63zzu — The menu gains browser-like checks in a simulated page: a job's checks can open a React screen, type into its text box, click its button and see the message it shows

Status: DONE

### Outcome

FR166 (AC165). Owner's answer 2026-11-08, via question in chat (whether running-app and browser checks could stay "not checked"): "Add browser checks". App code, server jobs module C16. Approach (FR166 (1)): happy-dom with @happy-dom/global-registrator, the project's react and react-dom/client, and React's act, inside the project's scenario run; no browser download, no port. A real browser is not needed: React's click, input, change and submit handling runs on document events happy-dom dispatches; layout, CSS visibility, navigation and a dev server stay outside the menu. Dependency (FR166 (2)): pinned exact version (20.12.0 is in the local bun cache, ~/.bun/install/cache/happy-dom@20.12.0) as server devDependencies for this repo's tests and, in a job project, added by the server with `bun add --dev --exact` (served from the local cache) before the red gate the first time a menu job's approved checks use an open, type or click step; package.json and bun.lock go into the "ken-code: checks frozen" commit; `interaction_deps_added` event; a failed install makes the job stuck at once. Steps (FR166 (3)): open component (default or named export), type into a CSS selector, click a selector, click the button with a text, the field has a value; FR165's page Thens read the live markup. Risks to prove in tests: React 19 needs `globalThis.IS_REACT_ACT_ENVIRONMENT = true` and act around mount and events; typing must use the native value setter so React sees the change; a submit button click must submit its form in happy-dom; the global registrator must be unregistered after each scenario so it does not leak into other steps. Signals: none at the split threshold (one subsystem; about 4-5 production files: the fixed step file, server/src/jobs/checkMenu.ts, jobs.ts (or a small new module) for the dependency step, server/package.json; 4 worker tasks; one outcome).

Owns: FR166. Traces to: FR166, AC165, FR163, FR165, FR70, FR150.

Detail: `.harness/archive/M63zzu.md`

## M63zzv — Python projects get their own fixed check menu for behave with the same rules, so a Python job's checks are picked and filled in too and no Python check code is written by the model

Status: DONE

### Outcome

FR167 (AC166). Owner's answer 2026-11-08, via question in chat (when to build a Python menu; default "Later"): "Now, alongside". App code, server jobs module C16. Recon (planning): the Python check runner is behave (kit `uv run behave`, behave==1.3.3 in kits/python/pyproject.toml; red gate adapter server/src/jobs/redGatePython.ts; PYTHON_COMMANDS in server/src/jobs/createProject.ts); pyright strict and ruff (E, F, I, B, UP) cover `features/`; behave matches steps by keyword, so proposals for Python use the keyed library form (`readStepLibraryEntries`, `keyedLibrary` in proposeScenarios ~line 3698, M51e). Scope (FR167): a Python catalogue in checkMenu.ts and a fixed file copied as features/steps/ken_menu_steps.py (stdlib and behave only; quoted named fields; Given pyproject.toml; Whens read pyproject, look at files, run project command, call function with a value or none; Thens file exists / does not exist / contains / does not contain, pyproject lists package, package installed, command succeeded / failed / output contains, JSON key / value, TOML key / value, result is / contains, call failed); Python blank rules (PEP 508 name, project's own uv commands only, never behave, no double quote in a value); Python projects become menu-language projects on every M63zzq-M63zzr path; check_menu_not_available stays only for a language with no menu. Signals: none at the split threshold (one subsystem; about 4-5 production files: the Python step file, checkMenu.ts, scenarios.ts or the menu proposal check for the keyed form, jobs.ts language gate, featurePlan.ts keyed form if needed; 4 worker tasks; one outcome).

Detail: `.harness/archive/M63zzv.md`

## M63zzt — The fix loop restarts on the fixed menu with the trial job model: 5 fresh tries of the front-end screen test feature, started with no one at the keyboard

Status: DONE

### Outcome

AC164 (live proof; FR137, FR163-FR167). Proof only. Signals: none (proof only, no implementation). Starts only after M63zzq, M63zzr, M63zzs, M63zzu, M63zzv and M63zzn are DONE and on the branch the test server runs. Owner's answer 2026-11-08, via question in chat (which job model for the restart): "Keep the trial model". So the test server is restarted through the trial wrapper `bash /Users/ryankenny/.phone-models-trial/test-server.sh` (test-server.ts with `--real-home ~/.phone-models-trial`), the job model stays `qwen3.6:35b-a3b` (review model `qwen3.8:27b`) from `~/.phone-models-trial/job-model.json`, and the real server's `~/.phone-models` is untouched. A read-only pre-check (no runner or driver running; test server status; real server pid and start time, GET only; the trial job model file), then the test server restart through the wrapper, then the driver started once with `--round 0 --feature e2e-front-end-screen` (round limit 5 = 5 tries) and `--test-server-cmd "bash /Users/ryankenny/.phone-models-trial/test-server.sh"`, with no owner OK asked (FR137 standing OK). DONE once the driver is running and its first run has started and been recorded in `.harness/evidence/e2e/round-log.md`; the runs after that are the driver's own work.

Owns: none (traces only). Traces to: AC164, FR137, FR141, FR163, FR164, FR165, FR166, FR167, FR160.

Detail: `.harness/archive/M63zzt.md`

## M63zzw — Every test run starts with no project left over from an earlier run of the same feature: the loop moves a leftover aside before the run, and the report names a leftover plainly

Status: DONE

### Outcome

FR168 (AC167). Fix loop round 1's fix (FR137 step 4), during the job-model trial. Run 2026-11-08T19-58-40-104Z-bc9ly9, diagnosis `.harness/evidence/e2e/2026-11-08T19-58-40-104Z-bc9ly9/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Test-loop code only. Cause: the runner (server/scripts/e2e-runner.ts run(), ~line 301) always makes the project under the feature's fixed name; the test home's projects.json still held e2e-front-end-screen from an earlier run, so POST /v1/projects answered 409 name_taken and the run failed at 0.3 s with no job and no model call. Leftovers were only moved aside by steps.restart(feature, true) (server/scripts/e2e-driver.ts ~line 398), which the driver core calls after a built fix or on --start-at build; steps.run (~line 315) only checks the test server is up. The server behaved as built. Fix: (1) new optional StepsConfig field testProjectsFile (main() sets testServerPaths(defaultTestHome()).projectsFile, overridable with --test-projects-file); when it lists a project named the feature, steps.run first does stop, status not running, move-aside --project <feature>, start, status running (one helper shared with restart, not a copy), any failure ending the step not finished with the reason and the runner not started; absent field, missing or unreadable file, or no matching name: today's calls (status, then start only when not running). (2) e2e-runner.ts: a 409 with error code name_taken on POST /v1/projects keeps today's reason text and adds "a project with this name was left over from an earlier run; the test server was not cleared" (FAIL line, report reason and summary). Unchanged: restart and when the core calls it, createProject, test-server.ts, the runner's other failures, the app and every prompt. Signals: none (2 production files, server/scripts/e2e-driver.ts and server/scripts/e2e-runner.ts; 2 worker tasks; one outcome). Recon (planning): e2e-driver.test.ts:147 expects run-step calls exactly ["status", "start"] with a config that sets no testProjectsFile, so it keeps passing; e2e-driver.test.ts:386-403 (restart) keep their call lists; e2e-runner-failures.test.ts:295 expects /POST \/v1\/projects was refused with 401/ (kept); no test expects 409 name_taken wording. No existing expect line may change; if building finds one, that is a FR137 stop. New tests beside them (e.g. server/scripts/e2e-driver-leftover.test.ts, server/scripts/e2e-runner-leftover.test.ts). Built red, green, refactor. Focused tests (the new tests plus e2e-driver.test.ts, e2e-driver-core.test.ts, e2e-runner.test.ts, e2e-runner-failures.test.ts in one foreground group) and server typecheck only (owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run of e2e-front-end-screen is the proof.

Owns: FR168. Traces to: FR168, AC167, FR137, FR141, FR150.

Detail: `.harness/archive/M63zzw.md`

## M63zzx — The runner's own tests pass again: the 7 runner tests that already failed before M63zzw pass, with no test's assertions loosened

Status: DONE

### Outcome

Repair milestone planned 2026-11-08 by owner decision on M63zzw ("Ship fix, repair later (Recommended)" - "Count this fix as done if it adds no new failures. Review it now, then plan a separate small job to fix the 7 old tests."; recorded verbatim in M63zzw's Owner decision and state.json M63zzw.escalation.owner_decision). Traces to FR168 (3) and AC167 (e) (existing tests' assertions unchanged; focused tests pass); owns no new FR. The 7 tests, verified failing at 86aa82ca (before M63zzw) and at M63zzw's HEAD (.harness/evidence/M63zzw-T2-baseline-verifier.log): e2e-runner.test.ts: M63zj-AC1/AC2/AC3 from the command line (feature paused: 'The checks fix-up (feature checks for job 1) did not fit the expected form 3 times'), M63zj-AC3 run folder report (Result FAIL); e2e-runner-failures.test.ts: M63zk-AC1 stuck job (feature.jobs[0] undefined), M63zk-AC1 stopped job (120 s timeout, ConnectionRefused 127.0.0.1:65000), M63zk-AC2 stall, M63zk-AC2 refused route (the 401 test at :295, 'could not reach the server'), plan guard M63zk-AC2 (ConnectionRefused). Candidate cause, unverified: the check-menu changes in M63zzu/M63zzv, which the runner tests' stub model does not answer in the expected form; the ConnectionRefused on 127.0.0.1:65000 is the tests' own stub server, not the owner's server. Approach: find each failure's actual cause first (bisect from a commit where the files passed), then fix the test-loop code or the tests' stub fixtures (stub model replies, stub server setup) so the existing assertions hold. No existing expect line may change or be removed; if a fix needs one to change, that is a stop for the owner (a class-level OK for same-kind breakages may be offered). Focused tests and server typecheck only (owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched and the fix-loop driver is not started. Signals: none expected (test-loop code and test fixtures under server/scripts/; one outcome); re-check at pick-up once the cause is known.

Owns: none. Traces to: FR168 (3), AC167 (e), owner decision 2026-11-08 on M63zzw.

Detail: `.harness/archive/M63zzx.md`

## M63zzy — A task the plan leaves with no unit test command runs the project's own unit tests, so a correct config-only task is no longer failed every try

Status: DONE

### Outcome

FR169 (AC168). Fix loop round 2's fix (FR137 step 4), during the job-model trial. Run 2026-11-08T22-23-29-893Z-eejxrr, diagnosis `.harness/evidence/e2e/2026-11-08T22-23-29-893Z-eejxrr/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Cause: job 20ac251e ("Add Tailwind CSS") task 3 (files ["src/index.css"]) was accepted with unit_test_command ""; validatePlan (server/src/jobs/taskPlan.ts ~line 150-195) only checks it is a string, isConfigOnlyTask skips the red/green rules and the allow-list check runs only when argv is non-empty. planChecks (server/src/jobs/taskChecks.ts ~line 60) always adds a unit check from unitTestArgv(task.unit_test_command, commands), which is [] for a blank command, and runTaskChecks (~line 223) records that as exit 127 "The unit command is empty."; the model's CSS was correct after its lint fix, but every try failed the unit check (10 times), the loop guard tripped, the split gave nothing usable and the job raised a stalled-task question the runner does not answer. Fix: in planChecks, when task.unit_test_command.trim() is empty, the unit check's argv is unitTestArgv(commands.unit, commands) (the project's own unit command, with uv run for a bare Python tool as today); otherwise unchanged. Callers (runTaskChecks' callers, workerActions.ts ~line 182) need no change. Unchanged: unitTestArgv (taskChecks.test.ts:139 expects unitTestArgv("  ", ...) to be []), validatePlan and the plan it returns (taskPlan.test.ts:75 expects a blank command's plan back as given, so the diagnosis's part 2 backstop is not taken), taskRedGreen.ts and taskFailFirst.ts, final checks, the allow-list, runTaskChecks' empty-argv branch, every prompt. Signals: none (1 production file, server/src/jobs/taskChecks.ts; 1 worker task; one outcome). Recon (planning): no existing test calls planChecks with a blank unit_test_command and no test expects "command is empty" text. No existing expect line may change; if building finds one, that is a FR137 stop. New tests beside them (e.g. server/src/jobs/taskChecksBlankUnit.test.ts). Built red, green, refactor. Focused tests (the new test plus src/jobs/taskChecks.test.ts, src/jobs/taskPlan.test.ts, src/http/featureRetryKeepsChecks.test.ts, src/http/impossibleChecksRemovedRoutes.test.ts in one foreground group) and server typecheck only (owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run of e2e-front-end-screen is the proof.

Owns: FR169. Traces to: FR169, AC168, FR137, FR141, FR150.

Detail: `.harness/archive/M63zzy.md`

## M63zzz — A scenario the plan puts on two tasks with no file in common runs only on the later one, so an earlier task is no longer gated on files it may not touch

Status: DONE

### Outcome

FR170 (AC169). Fix loop round 3's fix (FR137 step 4), during the job-model trial. Run 2026-11-08T22-53-22-143Z-webw58, diagnosis `.harness/evidence/e2e/2026-11-08T22-53-22-143Z-webw58/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change), narrowed to tasks with no file in common. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Cause: job 38c43666's plan put the scenario "Scaffold files exist and Tailwind is wired in" on task 2 (files ["index.html"]) and task 3 (src/main.tsx, src/App.tsx); validatePlan (server/src/jobs/taskPlan.ts ~line 222-228) only checks each named scenario is approved and every approved one is covered, so it allows one scenario on several tasks; planChecks (server/src/jobs/taskChecks.ts ~line 70) runs every scenario a task lists as its pass/fail gate, so task 2 failed on "the file \"src/main.tsx\" exists" every try (retry, fresh retry, split with no usable answer) and the job raised a task question the runner does not answer. Fix: a pure function in server/src/jobs/taskPlan.ts (e.g. gateSharedScenariosLate(tasks) -> { tasks, moved }) removes a scenario name from task i when a later task j also lists it and tasks i and j share no file; the last task naming a scenario always keeps it, so coverage is unchanged. server/src/jobs/jobs.ts applies it to the accepted plan before job.plan is saved (~line 2789) and to an accepted split plan before it is returned (~line 3115-3120), and records one job event "plan_normalised" naming each moved scenario and the task it now runs on, only when something moved. Unchanged: validatePlan and the plan it returns, planChecks, the final full scenarios run, plans already saved on existing jobs, every prompt. Two tasks sharing a file keep a shared scenario on both: scripts/m51-live-jobs.test.ts ~line 233 has two tasks on src/greet.ts naming "Shout at Ann" and relies on task 1 being gated by it (the diagnosis's "last task only" would break it). Recon (planning): src/http/jobsStop.test.ts:51-52 and src/http/jobsRestart.test.ts:53-54 plan shoutTask (src/greet.ts) and farewellTask (src/bye.ts) both naming "Shout at Ann" - disjoint files, so task 1 loses the scenario; their scripted task 1 makes the scenario pass anyway and they assert no scenarios check or plan event, so they are expected to stay green; run them. No existing expect line may change; if building finds one, that is a FR137 stop. Signals: none (2 production files, taskPlan.ts and jobs.ts; 2 worker tasks; one outcome). New tests beside the existing ones (e.g. server/src/jobs/taskPlanSharedScenario.test.ts, server/src/http/jobsPlanSharedScenario.test.ts). Built red, green, refactor. Focused tests (the new tests plus src/jobs/taskPlan.test.ts, src/jobs/taskChecks.test.ts, src/http/jobsStop.test.ts, src/http/jobsRestart.test.ts, src/http/jobsPlanThirdAttempt.test.ts in one foreground group; scripts/m51-live-jobs.test.ts in its own foreground call) and server typecheck only (owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run of e2e-front-end-screen is the proof.

Owns: FR170. Traces to: FR170, AC169, FR137, FR141, FR150.

Detail: `.harness/archive/M63zzz.md`

## M63zzza — A test file named in the React component style (name.test.tsx, and the other JavaScript and TypeScript test names) is accepted as a test file, so a correct plan for a screen component is no longer refused

Status: DONE

### Outcome

FR171 (AC170). Fix loop round 4's fix (FR137 step 4), during the job-model trial. Run 2026-11-08T23-43-21-112Z-g6w57k, diagnosis `.harness/evidence/e2e/2026-11-08T23-43-21-112Z-g6w57k/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Cause: job 224121eb ("Create the TextInputForm React component") planned task 1 with test_file src/components/TextInputForm.test.tsx and unit_test_command "bun test src/components/TextInputForm.test.tsx"; isTestFile (server/src/jobs/taskGuards.ts ~line 47-50) only accepts /\.(test|spec)\.ts$/, test_*.py and *_test.py, so validatePlan (server/src/jobs/taskPlan.ts ~line 180) refused the correct plan three times with "is not a test file", the job went stuck and the feature paused; SOURCE_EXT (taskPlan.ts ~line 102) already accepts ts|tsx|js|jsx|mjs|cjs, so the two rules disagree. Fix: isTestFile accepts name.test.<ext> and name.spec.<ext> for ts, tsx, js, jsx, mjs, cjs (Python patterns kept); the extension list is shared with SOURCE_EXT so they cannot drift; the rejection hint (taskPlan.ts ~line 181) also names "name.test.tsx" and still says "not a test file". Other isTestFile users (skipped-test guard taskGuards.ts ~line 103, taskFailFirst.ts ~line 22, test-only-task check taskPlan.ts ~line 204-210) get the wider rule with no change of their own. Unchanged: every prompt, SOURCE_EXT's members, the rest of validatePlan. Recon (planning): taskGuards.test.ts:112-113 (a.test.ts/a.spec.ts/test_a.py/a_test.py true, a.ts false) and taskPlan.test.ts:371 (src/greet.ts -> "not a test file") stay true; no existing test uses a .test.js/.tsx/.jsx/.mjs/.cjs name. No existing expect line may change; if building finds one, that is a FR137 stop. Signals: none (2 production files, taskGuards.ts and taskPlan.ts; 1 worker task; one outcome). New tests beside the existing ones (e.g. server/src/jobs/taskGuardsTestFileExt.test.ts). Built red, green, refactor. Focused tests (the new test plus src/jobs/taskGuards.test.ts, src/jobs/taskPlan.test.ts, src/jobs/taskFailFirst.test.ts, src/jobs/allowList.test.ts in one foreground group) and server typecheck only (owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run of e2e-front-end-screen is the proof.

Owns: FR171. Traces to: FR171, AC170, FR137, FR141, FR150.

Detail: `.harness/archive/M63zzza.md`

## M63zzzb — A check can open a plain web page and type, click and check it, an empty field and an element by selector can be checked, and a menu step under the wrong heading is moved, so a plain TypeScript page's behaviour can be checked

Status: DONE

### Outcome

FR172 (AC171). Fix loop round 5's fix (FR137 step 4), during the job-model trial. Run 2026-11-09T00-10-08-343Z-z3fndd, diagnosis `.harness/evidence/e2e/2026-11-09T00-10-08-343Z-z3fndd/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Cause: job 6a08a167 ("Add the submit handler in TypeScript") of e2e-front-end-screen went stuck at scenario_proposal ("The model gave no usable scenario proposal in 3 attempts"). The only menu steps that type and click start with "I open the component" (server/src/jobs/checkMenu.ts ~line 232-245), which open a React component, not src/index.html and its module script, so the model could only check source words (reviews 1-3 refused them, rules 3 and 5). Attempts were also lost to: a When step under Given (checkMenuProposal ~line 697 refuses instead of moving; MenuEntry.keyword is fixed), "p#result"/"#result" in the tag blank of "the page has an element {string} with the text {string}", and `the field "input" has the value ""` refused by the text blank (checkBlank ~line 495-497). Review 2 also refused type/click as "needs a browser" (rule (7)), though menu steps run in the simulated page. Fix (FR172 (1)-(5)): (1) TYPESCRIPT_MENU gains When "I open the page {string}" (path); server/check-menu/typescript/ken-menu.steps.ts defines it: closes any simulated page, registers the project's happy-dom like openComponent, refuses a missing file or directory, loads the HTML head and body without running scripts, imports each <script type="module" src> in order ("/" = project folder, else the HTML file's folder; outside the project or missing = plain error) with a fresh query per scenario, fires DOMContentLoaded and load, records the markup; usesInteractionSteps (server/src/jobs/interactionDeps.ts) counts it. (2) the field-value step's second blank becomes a new blank kind: one line, at most 200 characters, may be empty; `text` unchanged. (3) TYPESCRIPT_MENU gains Then "the element {string} has the text {string}" (selector, text) on the opened page; the tag step unchanged. (4) checkMenuProposal moves a menu step listed under another group to the end of its own group, in order, when every group that had steps still has one; otherwise today's refusal; library phrases unchanged; the accepted value reports moves only when something moved and the job (server/src/jobs/jobs.ts) and feature-plan (server/src/jobs/featurePlan.ts) callers record one event. (5) In the job scenario review (jobs.ts ~line 4148), a fail reason marked untestable or citing rule (7) and no other numbered rule, naming one of the job's own scenarios that holds a menu interaction step and only menu steps, is set aside before FR139's removal and the decision, with one event; no reason left = pass. Unchanged: every prompt and rule text, the text and tag blanks, every existing menu entry's phrase and keyword, library phrase rules. Recon (planning): checkMenuProposal.test.ts:59-62 (lone misplaced Given step: moving would empty Given, still refused naming the step), checkMenuPythonProposal.test.ts:69-73 (lone misplaced When step, still "belongs in the Then group"), checkMenuProposal.test.ts:131 (blank text refused) stay true; src/http/jobsInteractionDeps.test.ts scripts no failing review. No existing expect line may change; if building finds one, that is a FR137 stop. Signals: 5 production files (checkMenu.ts, ken-menu.steps.ts, interactionDeps.ts, jobs.ts, featurePlan.ts); about 3 worker tasks (menu entries + blanks + moving; the page step definition + interaction detection; the review set-aside); one outcome (a plain page's behaviour can be checked). New tests beside the existing ones (e.g. server/src/jobs/checkMenuPlainPage.test.ts, server/src/jobs/checkMenuMoveGroup.test.ts, server/src/http/scenarioReviewMenuInteraction.test.ts). Built red, green, refactor. Focused tests (the new tests plus src/jobs/checkMenu.test.ts, src/jobs/checkMenuProposal.test.ts, src/jobs/checkMenuPythonProposal.test.ts, src/jobs/checkMenuBlanks.test.ts, src/jobs/checkMenuSelectorBlank.test.ts, src/jobs/checkMenuInteraction.test.ts, src/http/jobsInteractionDeps.test.ts, src/http/scenarioReviewProvableRule.test.ts, src/http/jobsUntestableSendBack.test.ts, in foreground groups of about 8 files) and server typecheck only (owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run of e2e-front-end-screen is the proof.

Owns: FR172. Traces to: FR172, AC171, FR137, FR141, FR150, FR163, FR166.

Detail: `.harness/archive/M63zzzb.md`

## M63zzzc — A task is never told to put its test in the starter kit's placeholder file, and a task that adds a .tsx file may change the TypeScript settings, so a React entry point can be built and tested

Status: DONE

### Outcome

FR173 (AC172). Fix loop round 2's fix (FR137 step 4), during the job-model trial. Run 2026-11-09T01-27-32-233Z-1oypql, diagnosis `.harness/evidence/e2e/2026-11-09T01-27-32-233Z-1oypql/diagnosis.md`, its proposed fixes 1 and 2 (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Cause: job 80e9e0f0 ("Add Vite entry point") of e2e-front-end-screen planned one task (index.html, src/main.tsx) with test_file kit-placeholder.test.ts; the green stage failed the typecheck with TS17004 (no --jsx) and TS2584 (no dom lib) because the kit tsconfig.json (kits/typescript/tsconfig.json: lib ["ES2022"], no jsx) was not one of the task's files, so package installs could not help and attempt 3 ran out of turns; the split kept test_file kit-placeholder.test.ts on both halves, resetJobWorktree emptied it, and the first sub-task's red stage wrote no test (it followed the placeholder's "not a test ... holds no tests" comment), so checkRedStage (server/src/jobs/taskRedGreen.ts:58-59) failed it and climbLadder (inherited attempts, split: true) asked a task question, which the runner does not answer. Fix (FR173 (1)-(3)), after acceptance beside gateSharedScenariosLate (server/src/jobs/jobs.ts ~line 2793 for the plan, ~line 3134 for the split), as pure helpers in server/src/jobs/taskPlan.ts (or a small file beside it): (1) a source task (not isConfigOnlyTask) whose test_file is kit-placeholder.test.ts (after stripping "./") gets a test file beside its first non-test file (.ts/.tsx/.js/.jsx/.mjs/.cjs: name.test.<ext>, e.g. src/main.tsx -> src/main.test.tsx; any other: name without extension + .test.ts, e.g. index.html -> index.test.ts) and unit_test_command "bun test <new file>"; one plan_test_file_set event names each changed task, old and new file. (2) when the worktree root tsconfig.json exists, parses as plain JSON and has no compilerOptions.jsx or has a compilerOptions.lib list without dom (any case), every accepted task with a .tsx file not already listing tsconfig.json gets tsconfig.json added to its files (config file, after the file limit was checked); one plan_tsconfig_added event; missing/unparsable/already-set adds nothing. (3) own event kinds, not plan_normalised; validatePlan, prompts, the file limit, kit files and the ladder unchanged (diagnosis fix 3, optional, not taken). Recon (planning): no existing test names kit-placeholder.test.ts as a test file (only src/http/projectsCreateEmpty.test.ts:62 lists it as a kit file); src/http/jobsPlanSharedScenario.test.ts:128,140,151 count plan_normalised events on a kit project with a src/main.tsx task and check only scenarios, so new event kinds keep them true; src/http/jobsPlanRedGreen.test.ts:110 is a Python plan. No existing expect line may change; if building finds one, that is a FR137 stop. Signals: none (1-2 production files, server/src/jobs/taskPlan.ts (or a helper beside it) and server/src/jobs/jobs.ts; about 2 worker tasks (pure helpers with unit tests; wiring in the plan and split paths with job API tests); one outcome: the React entry point job gets past its first task). New tests beside the existing ones (e.g. server/src/jobs/taskPlanPlaceholder.test.ts, server/src/http/jobsPlanPlaceholderTsconfig.test.ts). Built red, green, refactor. Focused tests (the new tests plus src/jobs/taskPlan.test.ts, src/jobs/taskPlanSharedScenario.test.ts, src/http/jobsPlanSharedScenario.test.ts, src/http/jobsPlanRedGreen.test.ts, src/http/jobsSplitNewTest.test.ts, src/http/jobsReactTsconfig.test.ts, in foreground groups of about 8 files) and server typecheck only (owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run of e2e-front-end-screen is the proof.

Owns: FR173. Traces to: FR173, AC172, FR137, FR141, FR150, FR162, FR170.

Detail: `.harness/archive/M63zzzc.md`

## M63zzzd — A red-stage test file that crashes while loading is sent back instead of locked, and a TypeScript test missing a bun:test import gets it added, so a broken test cannot stall a job

Status: DONE

### Outcome

FR174 (AC173). Fix loop round 3's fix (FR137 step 4), during the job-model trial. Run 2026-11-09T02-15-53-178Z-3xz2oe, diagnosis `.harness/evidence/e2e/2026-11-09T02-15-53-178Z-3xz2oe/diagnosis.md`, its proposed fix parts 1 and 2 (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Cause: job 4f8ed6f5 of e2e-front-end-screen (task 1: index.html, test_file index.test.ts, rule red_green): the red attempt 3 test imported only test and expect from bun:test and called describe; bun test crashed while loading (# Unhandled error between tests / ReferenceError: describe is not defined / 0 pass 1 fail 1 error); checkRedStage (server/src/jobs/taskRedGreen.ts, final `return { ok: true ... }`) accepts any non-zero unit exit, so the crash counted as a good red and jobs.ts (~line 3480) protected the file; green could never pass, the split kept the same test, the worker tried a fake package (bunfig.toml@0.0.0, 404), loop_guard same_error, then a task_question the runner does not answer. Fix (FR174 (1)-(3)) as pure helpers in a small new file beside taskRedGreen.ts (e.g. server/src/jobs/redCrash.ts), wired into checkRedStage, plus one event push in checkRed (server/src/jobs/jobs.ts ~line 3795): (1) after a non-zero unit exit, reject when the bun output has a `# Unhandled error between tests` block whose error line is ReferenceError, TypeError or SyntaxError (not `Export named '...' not found in module`) and ` 0 pass`, or pytest `ERROR collecting`/`error during collection` with NameError, SyntaxError or IndentationError (not ModuleNotFoundError/ImportError); bun `Cannot find module` and a `(fail)` line stay valid red; the reason names the file and error line ("Red stage: <file> crashed before any test ran (<error>). Fix the test file so its tests run and fail on the missing code."), output set, the existing reject path resets and records check_failed so nothing is protected. (2) before the lint, a JS/TS test file with exactly one named bun:test import that calls describe/it/test/expect/beforeEach/afterEach/beforeAll/afterAll/mock/spyOn (not after `.` or a word character) without importing or declaring them gets the names added to that import and is rewritten; RedResult carries the added names and checkRed pushes one red_test_imports_added event (task, file, names); otherwise the file is unchanged byte-for-byte. (3) prompts, green stage, ladder, split, protection after a good red, lint and typecheck rules unchanged. Recon (planning, bun 1.4.0 probed in /tmp): a missing module and a missing export also print `# Unhandled error between tests` with 0 pass, hence the error-kind rule; a TypeError inside a test prints `(fail)`. Every red/green fixture in src/http/jobsRedGreen.test.ts, jobsRefactor.test.ts, jobsStages.test.ts, jobsFailFirst.test.ts, jobsSplitReset.test.ts, jobsRedGreenOldJob.test.ts imports every bun:test name it uses and fails on an assertion or a missing module (MISSING_IMPORT_TEST), so their assertions stay true. No existing expect line may change; if building finds one, that is a FR137 stop. Signals: none (2 production files plus one new helper file: server/src/jobs/taskRedGreen.ts, server/src/jobs/jobs.ts, a helper beside them; about 2 worker tasks (pure helpers with unit tests including the run's exact bun output; wiring in checkRedStage/checkRed with checkRedStage and job API tests); one outcome: a broken red test is sent back, not locked). New tests beside the existing ones (e.g. server/src/jobs/redCrash.test.ts, additions in server/src/jobs/taskRedGreen.test.ts as new cases, server/src/http/jobsRedCrash.test.ts). Built red, green, refactor. Focused tests (the new tests plus src/jobs/taskRedGreen.test.ts, src/http/jobsRedGreen.test.ts, src/http/jobsRefactor.test.ts, src/http/jobsStages.test.ts, src/http/jobsFailFirst.test.ts, src/http/jobsSplitReset.test.ts, src/http/jobsRedGreenOldJob.test.ts, in foreground groups of about 8 files) and server typecheck only (owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run of e2e-front-end-screen is the proof.

Owns: FR174. Traces to: FR174, AC173, FR118, FR137, FR141, FR150, FR173.

Detail: `.harness/archive/M63zzzd.md`

## M63zzze — A worker read without line numbers reads the file from line 1 under the same 400-line cap, and only the first sub-task of a split inherits the parent's used-up retries, so a later sub-task's slip does not go straight to the owner

Status: DONE

### Outcome

FR175 (AC174). Fix loop round 3's fix (FR137 step 4), during the job-model trial. Run 2026-11-09T03-04-11-833Z-6elirq, diagnosis `.harness/evidence/e2e/2026-11-09T03-04-11-833Z-6elirq/diagnosis.md`, its proposed fix parts 1 and 2 (fix_kind "code"; no prompt change). The loop's plan-fix step stopped because part 1 changes an existing test assertion. Owner's OK 2026-11-09, via the fix loop's question (Run 28): "Given that the 400-line cap stays exactly as it is, so the model can't get more text than it already can, should the loop rewrite that one check and build both parts of the fix?" Owner's answer, word for word: "Yes, both parts (Recommended)". Agreement: that OK plus FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Cause: job ca89142f of e2e-front-end-screen: the only task failed three red attempts and was split into three; sub-task 1 was committed (02d9211); sub-task 2 (test_file "", single flow) inherited the parent's ladder via `for (const sub of into) ctx.ladders.set(sub, { ...ladder })` in climbLadder's split branch (server/src/jobs/jobs.ts ~line 2900), so its first prompt carried the parent's stale red-stage failure (workTask's ladderNotes, ~line 3254) and its first failure counted as attempt 4; the model sent `{"action":"read","path":"src/App.test.tsx"}` three times, parseWorkerAction (server/src/jobs/workerTurn.ts case "read", ~line 73) rejected each as missing a field, the no_action loop guard (LOOP_NO_ACTION = 3) ended the attempt, and with split true and asked false the ladder went straight to a task_question the runner does not answer. Fix (FR175 (1)-(3)): (1) case "read" accepts a string path with start_line and/or end_line undefined: start_line defaults to 1, end_line to start_line + MAX_READ_LINES - 1 (MAX_READ_LINES = 400, imported from ./workerActions, which workerTurn.ts already imports from); a present non-integer field is still rejected; USAGE, WORKER_ACTION_SCHEMA, the clamp and the 400-line cap unchanged; readRange gains one change (owner 2026-11-09, "Add the note to every read"): whenever the shown range ends before the file (end < total) the reply ends with `(Stopped at line ${end} of ${total}; ask for the next range to read more.)`, replacing the capped-only note, for every read; existing read-reply assertions that differ only by this note may be updated, each listed in Evidence. (2) in the split branch only into[0] gets `{ ...ladder }`; into[1..] get `{ attempts: 0, split: true, asked: false, failure: null, checked: null, checkedAttempt: null, chosen: null }`; the Ladder interface comment is updated to match; the cap (MAX_TASK_ATTEMPTS = 5), budget, same-scenario rule, FR162 reset and protected-test filter unchanged. (3) prompts unchanged. Test changes allowed: (a) owner-approved: remove the `rejected` entry "a read without line numbers" (server/src/http/jobsWorkerActions.test.ts ~line 168, "missing a field") and add a test that a read with only path is not invalid and the next request carries the file's lines from `1: `; (b) 2026-11-08 standing rule (checks exactly the replaced behaviour): move `'{"action":"read","path":"a"}'` out of the `bad` list in server/src/jobs/workerActions.test.ts ~line 30 (the wrong-type read entry stays), recorded in follow_ups; (c) owner's standing class-level OK: made-up model answers only, assertions unchanged, each listed in Evidence. Any other existing expect line changing is a FR137 stop. Signals: none (2 production files: server/src/jobs/workerTurn.ts, server/src/jobs/jobs.ts; about 2 worker tasks (read defaults with parse/readRange unit tests and the job-API read test; split fresh ladder with a job-API test); one outcome: a later sub-task's harmless slip is retried, not escalated). New tests beside the existing ones (new cases in server/src/jobs/workerActions.test.ts; the replacement in server/src/http/jobsWorkerActions.test.ts; e.g. server/src/http/jobsSplitFreshLadder.test.ts following jobsLadder.test.ts's fake-model pattern). Built red, green, refactor. Focused tests only (owner 2026-10-18), each group run in the foreground, never backgrounded: group 1 `bun test src/jobs/workerActions.test.ts src/http/jobsWorkerActions.test.ts`; group 2 `bun test src/http/jobsSplitFreshLadder.test.ts src/http/jobsLadder.test.ts src/http/jobsSplitReset.test.ts src/http/jobsSplitNewTest.test.ts`; group 3 `bun test src/http/jobsLockedCheckSendBack.test.ts src/http/jobsSplitReplay04.test.ts src/http/jobsLockedCheckReplay02.test.ts src/http/jobsLockedCheckReplay05.test.ts`; group 4 `bun test src/http/jobsChangedFiles.test.ts src/http/jobsChangedFilesApproved.test.ts src/http/jobsCheckMenuGate.test.ts src/http/jobsPlanPlaceholderTsconfig.test.ts src/http/jobsProgressFields.test.ts`; then `bun run typecheck`; no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run of e2e-front-end-screen is the proof.

Owns: FR175. Traces to: FR175, AC174, FR68, FR71, FR137, FR141, FR150, FR162.

Detail: `.harness/archive/M63zzze.md`

## M63zzzf — A task that changes the project's package list without its lockfile has the lockfile brought up to date and committed with it, and a job whose branch still has a stale lockfile goes stuck itself, so a hand-edited package list cannot stall the next job

Status: DONE

### Outcome

FR176 (AC175). Fix loop round 5's fix (FR137 steps 3 and 4), during the job-model trial. Run 2026-11-09T09-27-37-643Z-5qru72, diagnosis `.harness/evidence/e2e/2026-11-09T09-27-37-643Z-5qru72/diagnosis.md`, its proposed fix parts 1 and 2 (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Cause: job 8a3eaaa7 of e2e-front-end-screen had package.json as a task file; the worker hand-edited it to add react, react-dom, vite and @vitejs/plugin-react (task 1 commit ef1a843; no package request; bun.lock untouched); guardAndCommit (server/src/jobs/jobs.ts ~line 3855) only checks which files changed and the task checks only read package.json, so the job reached ready_for_sign_off; job 7f64b023 then went stuck 0.1 s after approval because createJobWorktree (server/src/jobs/worktree.ts ~line 41) runs `bun install --frozen-lockfile` on the feature branch ("lockfile had changes, but lockfile is frozen"). Fix (FR176 (1)-(3)): (1) in guardAndCommit, after the guard and fail-first pass and before commitUnlessStopped: when result.changed includes the manifest (package.json / pyproject.toml), manifestFiles is empty, the lockfile (bun.lock / uv.lock) is not in result.changed, and the manifest's dependency sections (TS: dependencies, devDependencies, optionalDependencies, peerDependencies; Python: [project].dependencies, [project].optional-dependencies, [dependency-groups]) differ from the worktree HEAD's copy, run the frozen check (`bun install --frozen-lockfile`; Python `uv lock --check`) through `this.limits.installRunner ?? runInstall` with `this.limits.installTimeoutMs ?? INSTALL_TIMEOUT_MS`; on failure run the sync (`bun install`; Python `uv lock` then `uv sync`) and, on success, add the lockfile to the committed paths; a failed or timed-out sync rejects the task like a failed check (nothing committed, check_failed event with the first output line, output returned to the worker). Each run is pushed to job.checks as check "lockfile_sync". A small pure helper (e.g. server/src/jobs/lockfileSync.ts: dependencySectionsChanged(language, before, after), frozenCheckArgv, syncArgvs) keeps the decision unit-testable. (2) just before captureSignOff / ready_for_sign_off (server/src/jobs/jobs.ts ~line 2699): when the diff base_commit..HEAD of the job worktree changes the dependency sections and not the lockfile, run the frozen check; a failure goes through the existing stuck() with its output. (3) prompts, the package-request path (FR70), the file guard rules, createJobWorktree, the FR166 interaction-deps install and task checks unchanged; existing tests' assertions unchanged (the fakes in jobsPackages.test.ts and jobsInteractionDeps.test.ts write bun.lock with package.json, so they trigger nothing); made-up model answer edits only under the owner's standing class-level OK, each listed in Evidence. Any other existing expect line changing is a FR137 stop. Signals: none (1-2 production files: server/src/jobs/jobs.ts plus the new helper; about 2 worker tasks (pure helper with unit tests; the commit-time sync and sign-off backstop wired into jobs.ts with job-API tests using a fake install runner); one outcome: a dependency change cannot leave a stale lockfile on the feature branch). New tests beside the existing ones (e.g. server/src/jobs/lockfileSync.test.ts; server/src/http/jobsLockfileSync.test.ts following jobsPackages.test.ts's fake-runner pattern). Built red, green, refactor. Focused tests only (owner 2026-10-18), each group run in the foreground, never backgrounded: group 1 `bun test src/jobs/lockfileSync.test.ts src/http/jobsLockfileSync.test.ts`; group 2 `bun test src/http/jobsPackages.test.ts src/http/jobsInteractionDeps.test.ts src/http/jobsAllowList.test.ts src/jobs/packageInstall.test.ts`; group 3 `bun test src/http/jobsFailFirst.test.ts src/http/jobsChangedFiles.test.ts src/http/jobsChangedFilesApproved.test.ts src/http/jobsCheckMenuGate.test.ts src/http/jobsProgressFields.test.ts`; then `bun run typecheck`; no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run of e2e-front-end-screen is the proof.

Owns: FR176. Traces to: FR176, AC175, FR69, FR70, FR104, FR137, FR141, FR150, FR166.

Detail: `.harness/archive/M63zzzf.md`

## M63zzzg — A scenario placed on a task that cannot reach a file it names is moved to the later task that lists that file, or the file is added to the task, so no task is gated on a file it may not write

Status: DONE

### Outcome

FR177 (AC176). Fix loop round 1's fix (FR137 steps 3 and 4), during the job-model trial. Run 2026-11-09T10-53-16-590Z-el70k7, diagnosis `.harness/evidence/e2e/2026-11-09T10-53-16-590Z-el70k7/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Cause: job 24ce62b3 of e2e-front-end-screen had an accepted plan whose task 1 (files index.html, src/main.tsx, tsconfig.json) carried the scenarios "App renders a page header with a title" and "Entry point and App component files exist", both naming src/App.tsx, which only task 2 listed; the worker's src/App.tsx write was refused by the file guard (worker invalid), the scenarios check failed three times ("found no such file in the project folder"), both split attempts were invalid (task_split_skipped) and the job stopped on a task_question. The post-accept plan checks (validatePlan; gateSharedScenariosLate in server/src/jobs/taskPlan.ts ~line 239, which only moves a scenario named on two tasks; fixPlaceholderAndTsconfig in server/src/jobs/jobs.ts ~line 73) never compare a scenario's quoted file paths with the files its task or an earlier task may write. Fix (FR177 (1)-(6)): (1) a pure helper (e.g. scenarioFilePaths beside givenFilePaths in server/src/jobs/settledCommandScenarios.ts) collects quoted project file paths from every Given, When and Then step with givenFilePaths' detection (quoted word, no spaces, no ://, holding / or a file extension; library-phrase args count); givenFilePaths unchanged. (2)-(4) a pure plan helper (e.g. placeScenariosWhereTheirFilesAre(tasks, scenarios, worktree) in a new server/src/jobs/taskPlanScenarioFiles.ts, following taskPlanPlaceholder.ts) treats a path as reachable for task N when it is in task N's files, an earlier task's files, or exists in the worktree (leading ./ stripped); a scenario with an unreachable path that a later task lists moves to the last such later task (moves returned for one plan_normalised event, clause e.g. `Scenario "..." moved from task 1 to task 2 (it needs src/App.tsx)`); an unreachable path no task lists is added to task N's files (returned for one plan_files_added event, like plan_tsconfig_added); never mutates the input. (5) wired into both accept paths of server/src/jobs/jobs.ts (plan ~line 2836 and split ~line 3180) after gateSharedScenariosLate and before fixPlaceholderAndTsconfig, scenarios from job.approved_scenarios.proposal.scenarios matched by name; an all-reachable plan is unchanged with no event. (6) prompts, validatePlan, gateSharedScenariosLate, the file guard, givenFilePaths and the scenarios check unchanged; existing tests' assertions unchanged; made-up model answer edits only under the owner's standing class-level OK, each listed in Evidence. Any other existing expect line changing is a FR137 stop. Signals: none (2 production files plus one new helper: server/src/jobs/settledCommandScenarios.ts, server/src/jobs/jobs.ts, new server/src/jobs/taskPlanScenarioFiles.ts; about 2 worker tasks (pure path and placement helpers with unit tests; wiring into both accept paths with job-API tests); one outcome: no task is gated on a scenario needing a file it cannot write). New tests beside the existing ones (e.g. server/src/jobs/taskPlanScenarioFiles.test.ts; server/src/http/jobsPlanScenarioFiles.test.ts following jobsPlanSharedScenario.test.ts). Built red, green, refactor. Focused tests only (owner 2026-10-18), each group run in the foreground, never backgrounded: group 1 `bun test src/jobs/taskPlanScenarioFiles.test.ts src/jobs/settledCommandScenarios.test.ts src/jobs/taskPlan.test.ts src/jobs/taskPlanSharedScenario.test.ts src/jobs/taskPlanPlaceholder.test.ts`; group 2 `bun test src/http/jobsPlanScenarioFiles.test.ts src/http/jobsPlanSharedScenario.test.ts src/http/jobsPlanPlaceholderTsconfig.test.ts src/http/jobsSplitReset.test.ts src/http/jobsSplitNewTest.test.ts`; group 3 `bun test src/http/jobsSplitFreshLadder.test.ts src/http/jobsSplitReplay04.test.ts src/http/jobsChangedFiles.test.ts src/http/jobsProgressFields.test.ts`; then `bun run typecheck`; no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run of e2e-front-end-screen is the proof.

Owns: FR177. Traces to: FR177, AC176, FR104, FR137, FR141, FR150, FR157, FR170, FR173.

Detail: `.harness/archive/M63zzzg.md`

## M63zzzh — A source task whose plan leaves out its test file, names a file that is not a test, or gives a test command that names no test file gets the test file and command filled in by the server, so the plan is accepted instead of being sent back

Status: DONE

### Outcome

FR178 (AC177). Fix loop round 1's fix (FR137 steps 3 and 4), during the job-model trial. Run 2026-11-09T11-43-15-317Z-eufiln, diagnosis `.harness/evidence/e2e/2026-11-09T11-43-15-317Z-eufiln/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). The loop's plan-fix step stopped because the fix changes an existing test assertion (server/src/http/jobsPlanRedGreen.test.ts, 'a source task without test_file is re-planned with the reason'). Owner's OK 2026-11-09, via the fix loop's question (Run 32), word for word (line breaks joined): "The loop stopped and is asking for your OK. The model keeps leaving one small task without a test file, so the plan gets turned down three times and the job stops. The proposed fix has the server fill in the missing test name itself and write down that it did. One existing test checks the old behaviour ("turn it down and ask again"), so that test would need updating to check the new behaviour instead. Changing what a test checks needs your OK. Your options: A. Yes, and then pause (my recommendation). The fix gets built. Then I stop the loop and plan points 1–3 before more hour-long runs. That's roughly a day of building, with no new runs during it. B. Yes, and keep the loop going. Same fix, and the runs carry on overnight finding one hole each, as now. C. Yes, and give a standing OK for this kind of test change from now on (point 4), so the loop stops less often. This can be combined with A or B. D. No. The loop stays stopped until a different fix is found." Owner's answer, word for word: "A". Agreement: that OK plus FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Option A also means: once this milestone is built and reviewed, the fix loop pauses (no new run of the test feature), and the owner's points 1-3 are planned before any more runs; neither is done by this milestone. Cause: job 8325a1f9 of e2e-front-end-screen: the red/green plan was rejected three times by validatePlan (server/src/jobs/taskPlan.ts ~lines 173-186) and the job went stuck: attempts 1 and 3 gave task 2 (src/main.tsx) test_file "" and unit_test_command "", and task 1 (package.json, src/App.tsx, test_file kit-placeholder.test.ts) the bare command `bun test`; attempt 2 gave features/steps/ken-menu.steps.ts (not a test file) as test_file. Nothing fills a missing test_file or command before validatePlan, though both follow from the task's files. Fix (FR178 (1)-(5)): (1)-(2) a pure helper (e.g. fillRedGreenTestFiles(tasks, { worktreePath, runner }) in a new server/src/jobs/taskPlanFillTestFile.ts, reusing testNameFor from server/src/jobs/taskPlanPlaceholder.ts, exported) for each well-formed non-config-only task: a test_file that is absent, empty, outside the project or not isTestFile becomes the task's first non-test file with .test before its JS/TS extension (src/main.tsx -> src/main.test.tsx), or tests/test_<base>.py for Python; left unchanged when there is no non-test file or the derived name is in the task's files; then a command that does not run test_file (unitTestFilesInCommand): the old replaced test file word is swapped for the new one, a command naming no test file gets the test file appended, an empty command becomes allowedUnitTestCommands(...)[0] plus the test file; a command naming a different test file is left unchanged; returns the changes, never mutates the input. (3) one plan_test_file_added event per accepted plan, one clause per task (e.g. `task 2: test_file src/main.test.tsx, command bun test src/main.test.tsx`); no change, no event. (4) wired into both paths of server/src/jobs/jobs.ts only when job.task_rule === "red_green": the job plan (validatePlan ~line 2819) and the split re-plan (~line 3166), on the parsed reply before validatePlan (a non-JSON reply is left to validatePlan); the post-accept steps unchanged. (5) prompts, validatePlan and its reasons, schema, allow-list, MAX_PLAN_ATTEMPTS unchanged. Test changes allowed: (a) owner-approved (2026-11-09, answer "A"): server/src/http/jobsPlanRedGreen.test.ts 'a source task without test_file is re-planned with the reason' (~line 115) is changed from expecting the first plan call invalid and a re-plan to expecting the plan accepted on the first plan call (outcome ok, one plan request, no plan_rejected), the task's test_file tests/test_farewell.py and command uv run pytest tests/test_farewell.py, and one plan_test_file_added event naming task 1 and tests/test_farewell.py; its name, its now-unused second scripted reply plan(good) and the file's doc comment updated to match; (b) owner's standing class-level OK: made-up model answers only, assertions unchanged, each listed in Evidence. The direct validatePlan tests in server/src/jobs/taskPlan.test.ts and server/src/jobs/taskGuardsTestFileExt.test.ts keep their assertions. Any other existing expect line changing is a FR137 stop. Signals: none (1 production file plus one new helper and one export: server/src/jobs/jobs.ts, new server/src/jobs/taskPlanFillTestFile.ts, server/src/jobs/taskPlanPlaceholder.ts (export testNameFor); about 2 worker tasks (pure fill helper with unit tests; wiring into both paths with job-API tests and the owner-approved test change); one outcome: a plan whose only defect is a fillable test file or command is accepted on the first try). New tests beside the existing ones (e.g. server/src/jobs/taskPlanFillTestFile.test.ts; server/src/http/jobsPlanFillTestFile.test.ts following jobsPlanPlaceholderTsconfig.test.ts). Built red, green, refactor. Focused tests only (owner 2026-10-18), each group run in the foreground, never backgrounded: group 1 `bun test src/jobs/taskPlanFillTestFile.test.ts src/jobs/taskPlan.test.ts src/jobs/taskPlanPlaceholder.test.ts src/jobs/taskGuardsTestFileExt.test.ts src/jobs/taskChecksBlankUnit.test.ts`; group 2 `bun test src/http/jobsPlanFillTestFile.test.ts src/http/jobsPlanRedGreen.test.ts src/http/jobsPlanPlaceholderTsconfig.test.ts src/http/jobsPlanScenarioFiles.test.ts src/http/jobsRedGreenOldJob.test.ts`; group 3 `bun test src/http/jobsSplitReset.test.ts src/http/jobsSplitFreshLadder.test.ts src/http/jobsSplitNewTest.test.ts src/http/jobsRedGreen.test.ts src/http/jobsStages.test.ts`; then `bun run typecheck`; no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone; per the owner's answer A the loop stays paused after it.

Owns: FR178. Traces to: FR178, AC177, FR118, FR137, FR141, FR150, FR171, FR173, FR177.

Detail: `.harness/archive/M63zzzh.md`

## M63zzzi — Every plan the job model has really written is kept as a replay set, and a seconds-long test replays them all through the server's plan checks, prints a score and fails when a reply that passed before is now turned down

Status: DONE

### Outcome

FR179 (AC178). Owner's requirements round 2026-11-09 after the fix loop paused under FR178 option A. Agreement: Owner's answers 2026-11-09 in chat, word for word (recorded in requirements.md Decisions / Clarifications 2026-11-09 "Replay set of saved plan replies with a no-worse gate"): Q3 "Change 3 keeps every plan the model ever really wrote and replays them through the server's checks in a few seconds, producing a score like '30 of 51 accepted'. Should that score be allowed to block a build?" Answer: "Block if it gets worse (Recommended)". Confirmation of the summary (replay first; smaller form second; no backup plan; afterwards restart the loop on the trial model with 5 tries and report the score before and after): "Yes". Built before M63zzzj (FR180) so FR180's effect is measured. Saved replies (investigated at planning, 2026-11-09): 32 run folders `.harness/evidence/e2e/2026-*/`, 37 job records `jobs/<job>.json`, 20 of them with a plan-type call; 51 `model_calls` with step `plan` or `split`: 36 plan (18 ok, 18 invalid) and 15 split (7 ok, 8 invalid); all task_rule red_green, project e2e-front-end-screen (TypeScript), no reply clipped, no send_back decision in any job, every call saves its full `request` (system and user messages, format). Where each piece of context comes from: (i) task rule: the job record's `task_rule` (also visible as the red/green sentences in the saved system prompt); (ii) approved scenarios: the job record's `approved_scenarios.proposal.scenarios` (name, label, given, when, then; used by placement); for a plan call the approvedScenarioNames are their names, cross-checked against the saved user message's "Every approved scenario, with its label:" list; for a split they are the parent task's scenarios; (iii) allowed unit commands: the saved system prompt sentence "... allowed commands (a test file or flags may follow): bun test, bun run test." (identical in all 51); language typescript from the listing (package.json, tsconfig.json); the replay builds checkUnitCommand from TYPESCRIPT_COMMANDS (PYTHON_COMMANDS for python) only when allowedUnitTestCommands of them equals the saved list, else the reply is context incomplete ("project commands"); (iv) which project files existed: for a plan call, the saved user message's "The files in the project:" block (jobs.ts planTasks `git ls-files`, capped at MAX_PLAN_FILES_LISTED = 200; the saved listings have 12-18 lines, none capped or "(the file list is not available)"); for a split, the parent task is the saved user message's "The task that keeps failing:" JSON (also `task_splits[].original` when accepted), and the files that existed are splitTask's trackedFiles (`git ls-tree -r --name-only HEAD` at split time), which is not saved: it equals the same job's plan-call listing only when no task_committed event precedes the split (9 of the 15 splits: runs 1ouptl, vjzpxi, 1oypql, 3xz2oe (2), 6elirq job ca89142f, gyltly, el70k7 (2)); (v) tsconfig.json content (read by addTsconfigForTsx after acceptance) is saved in no run. Missing context, as each fixture names it: the 6 splits made after an earlier task's commit (run w2iwb1 job 92eec110 (2), eejxrr job 20ac251e (2), webw58 job 38c43666 (2)) lack "files committed by earlier tasks" (task_committed events name no files; git-log.txt holds only the main branch's starter-kit commit) and are reported context incomplete (expected baseline M = 51, K = 6); every fixture lists "tsconfig.json content" as a verdict-neutral missing part (it can only add tsconfig.json to an accepted plan, never turn a reply down), so it does not make a reply context incomplete, and the replay reports the settings-file step as not judged. Fix (FR179 (1)-(5)): (a) shared accept step: a pure function (e.g. acceptPlanReply(reply, ctx) in new server/src/jobs/planAccept.ts) taken out of jobs.ts, so both plan-accept paths and the replay run the same code: the job plan (planTasks, server/src/jobs/jobs.ts ~lines 2819-2858) and the split re-plan (splitTask ~lines 3176-3211) both call it. In today's order it parses, runs fillRedGreenReply (red/green only), validatePlan (approvedScenarioNames, worktreePath, checkUnitCommand, trackedFiles, redGreen), in split mode the split-only checks (2 or more tasks; every file among the parent task's files), and on accept gateSharedScenariosLate, placeScenariosWhereTheirFilesAre, setPlaceholderTestFiles and addTsconfigForTsx; it returns { ok, tasks, reasons, events: {kind, detail}[] } and the jobs.ts callers push plan_accepted (plan path) and the returned events with their timestamps in today's order (plan: plan_accepted, plan_test_file_added, plan_normalised (gate), plan_normalised / plan_files_added (placement), plan_test_file_set, plan_tsconfig_added; split: the same without plan_accepted), so job records, model_calls and events are unchanged. Project files reach it through an injected view ctx.files = { root, exists(path), readText(path) }: jobs.ts passes the worktree on disk (existsSync / readFileSync; the plan path still passes no trackedFiles, the split path its ls-tree set); the replay passes the saved listing (exists = in the set, readText = undefined) with a fixed fake root such as /plan-replay/project (pathInsideWorktree is string-only) and trackedFiles = the saved set, so validatePlan's existsSync is never reached and no real worktree is needed. checkUnitCommand is injected too (jobs.ts: unitCommandRules(job, worktree).check, i.e. the symlink-aware checkCommandInWorktree; replay: checkCommand(argv, commands, language), as a saved listing has no symlinks). placeScenariosWhereTheirFilesAre and addTsconfigForTsx get an optional exists / read argument defaulting to today's disk read, so their direct tests are unchanged. (b) fixtures: a pure collector (e.g. collectPlanReplies(runFolder) in new server/scripts/plan-replay-collect.ts, with a CLI `bun run scripts/plan-replay-collect.ts --evidence <dir> --out <dir>`) writes one JSON file per reply at server/fixtures/plan-replies/replies/<runId>__<job8>__<step>-<n>.json (n = 1-based order of that step's calls within the job), holding id, run_id, job_id, step, at, the saved outcome and detail, reply, context { task_rule, language, allowed_unit_commands, approved_scenarios, approved_scenario_names, files, parent_task (split) } and missing: [named parts]; the first set of 51 is committed. (c) gate list: server/fixtures/plan-replies/accepted.json, a sorted list of the reply ids the replay accepts at build time (the baseline); later milestones only add to it. (d) replay test: server/src/jobs/planReplay.test.ts over a pure server/src/jobs/planReplay.ts (replayAll(fixtures, accept = acceptPlanReply) gives per reply accepted / rejected (first reason) / context incomplete (missing parts); gateLost(results, acceptedIds) gives the listed ids now rejected): no model, network or real worktree, a few seconds; prints "accepted N of M, K context incomplete" and one line per rejected reply with its first reason; fails when gateLost is not empty; a test-only broken accept function (e.g. one that drops every task's scenarios) makes a listed reply fail the gate, and a newly accepted reply outside the list does not. (e) driver hook: after each fix-loop run the e2e driver adds that run's new plan / split replies (server/scripts/e2e-driver.ts createSteps: in the steps.run wrapper beside refreshRunTable(), ~line 449, once the runner left a run folder; a failure is one log line and never changes the step result; idempotent by reply id; new replies are not added to accepted.json); the plan-fix session prompt's commit step (server/scripts/e2e-driver-sessions.ts planFixPrompt step 5) also names server/fixtures/plan-replies/, and the build / review session prompt (implementPrompt's "Tests:" line) names `cd server && bun test src/jobs/planReplay.test.ts` as a focused test to run. (f) prompts, validatePlan and its reasons, schemas, allow-list, MAX_PLAN_ATTEMPTS and every fill / normaliser's behaviour unchanged; existing tests' assertions unchanged (made-up model answer edits only under the owner's standing class-level OK, each listed in Evidence). Any other existing expect line changing is a stop for the owner. Planned tasks: T0 archive M63zzzg and M63zzzh detail to .harness/archive/ (milestones.md is ~3729 lines; Cheap); T1 shared accept step planAccept.ts with the injected files view and its unit tests, jobs.ts both paths call it, groups 2 and 3 pass unchanged (Mid); T2 fixture collector and CLI with a fake-run-folder test, the 51 fixtures committed (Cheap); T3 planReplay.ts and planReplay.test.ts, the baseline score recorded, accepted.json written from it (Mid); T4 driver hook and the two session prompt lines, with new tests in scripts/e2e-driver.test.ts and scripts/e2e-driver-sessions.test.ts (Cheap). Signals: none (production files server/src/jobs/jobs.ts, server/src/jobs/taskPlanScenarioFiles.ts and server/src/jobs/taskPlanPlaceholder.ts (optional argument), server/scripts/e2e-driver.ts and server/scripts/e2e-driver-sessions.ts (one line each), new server/src/jobs/planAccept.ts, server/src/jobs/planReplay.ts, server/scripts/plan-replay-collect.ts; one outcome: a seconds-long, no-worse score of every saved plan reply). Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group run in the foreground, never backgrounded: group 1 `bun test src/jobs/planAccept.test.ts src/jobs/planReplay.test.ts src/jobs/taskPlan.test.ts src/jobs/taskPlanFillTestFile.test.ts src/jobs/taskPlanPlaceholder.test.ts src/jobs/taskPlanScenarioFiles.test.ts`; group 2 `bun test src/http/jobsPlanFillTestFile.test.ts src/http/jobsPlanRedGreen.test.ts src/http/jobsPlanPlaceholderTsconfig.test.ts src/http/jobsPlanScenarioFiles.test.ts src/http/jobsPlan.test.ts src/http/jobsPlanThirdAttempt.test.ts`; group 3 `bun test src/http/jobsSplitReset.test.ts src/http/jobsSplitFreshLadder.test.ts src/http/jobsSplitNewTest.test.ts src/http/jobsLadder.test.ts src/http/jobsPlanAllowList.test.ts src/http/jobsPlanTestFile.test.ts src/http/jobsPlanTestOnlyTask.test.ts`; group 4 `bun test scripts/plan-replay-collect.test.ts scripts/e2e-driver.test.ts scripts/e2e-driver-sessions.test.ts scripts/e2e-driver-core.test.ts`; then `bun run typecheck`; no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone.

Owns: FR179. Traces to: FR179, AC178, FR118, FR137, FR141, FR150, FR153, FR170, FR173, FR177, FR178.

Detail: `.harness/archive/M63zzzi.md`

## M63zzzj — The job model's plan asks only for each task's goal, files and checks, and the server works out the test file, the test command, the settings file and where each check sits, writing down each thing it fills in

Status: DONE

### Outcome

FR180 (AC179). Same owner's requirements round 2026-11-09 as FR179. Agreement: Owner's answers 2026-11-09 in chat, word for word (recorded in requirements.md Decisions / Clarifications 2026-11-09): Q1 "Change 1 takes the fields the server can work out off the model's plan form, so the model can no longer get them wrong. A few existing tests send a plan with one of those fields wrong and check that it gets turned down. After this change, those plans get fixed and accepted instead, so each of those tests would need to check 'fixed and written down' rather than 'turned down'. I'd expect a handful of tests, and I'd list every one in the plan. Can I treat them as one group under a single OK, on the condition that each updated test checks the fix happened and was recorded?" Answer: "One OK for the group (Recommended)". Q2b "With that in mind: after three bad plans, what should the server do?" Answer: "Stop as today". Confirmation of the summary: "Yes". Depends on M63zzzi (its replay score is recorded before and after; no id in server/fixtures/plan-replies/accepted.json may be lost). Fix (FR180 (1)-(7)): (1) smaller form: a new PLAN_FORM_SCHEMA in server/src/jobs/taskPlan.ts (per task goal, files (1 to MAX_TASK_FILES), scenarios; additionalProperties false) is the format of every plan and split request (server/src/jobs/jobs.ts ~lines 2809 and 3164) for both job kinds; PLAN_SCHEMA and RED_GREEN_PLAN_SCHEMA stay exported and unchanged (they describe the full task shape validatePlan checks). The plan and split system prompts drop "the command that runs its unit tests", unitRules.sentence (the allowed-commands sentence), UNIT_TEST_FILE_RULE and redGreenSentences(job) (RED_GREEN_TEST_FILE_RULE, RED_GREEN_TEST_COMMAND_RULE, RED_GREEN_TEST_NOT_COUNTED_RULE, RED_GREEN_CONFIG_ONLY_RULE); they keep the 1-2 files wording, the coverage sentence, NEW_TEST_SAME_TASK_RULE and "Reply with JSON only."; the constants stay exported; no model-specific wording. (2) derived by the server: a pure helper (e.g. derivePlanFields(tasks, { redGreen, runner, files, checkUnitCommand }) in new server/src/jobs/taskPlanDerive.ts, building on fillRedGreenTestFiles) runs first inside M63zzzi's shared accept step, so on both paths before validatePlan, on every task whose goal, files and scenarios are well-formed: a missing unit_test_command becomes "" first. Red/green source task: a supplied test_file usable as-is (inside the project, isTestFile, not in the task's files) is kept, else the FR178 name (the first non-test file's .test name; Python tests/test_<base>.py); the supplied command is kept only when usable as-is (it runs the test_file per unitTestFilesInCommand, checkUnitCommand accepts it, and every test file it names is the task's own or exists), else it becomes the first allowed unit runner plus the test file, which now also covers a command naming a different test file (left out of FR178). Red/green config-only task: test_file "", command kept if usable as-is, else "". Job without the red/green rule: no test_file is added; a missing or unusable command becomes "", which FR169's planChecks runs as the project's own unit command. Then, in the same step and in today's order with today's behaviour: the FR173 placeholder replacement and settings file (setPlaceholderTestFiles, addTsconfigForTsx) and check placement (gateSharedScenariosLate, placeScenariosWhereTheirFilesAre); FR176 lockfile handling stays in guardAndCommit, unchanged. Interpretation (recorded; keeps behaviour): the files the server adds (tsconfig.json, a placement-added file) stay outside the 2-file cap as today, because adding them before validatePlan's cap check would turn down plans accepted today (FR180 (2) "behaviour they already give is kept", (4) "as strict as now"); so inside the one shared step the test file and command are derived before validatePlan and the settings file and placement are applied after its check, as today. (3) recorded: each accepted plan or split records one plan_test_file_added event in today's detail format, one clause per task (e.g. `task 2: test_file src/main.test.tsx, command bun test src/main.test.tsx`; a job without the red/green rule: `task 1: command (the project's own unit tests)`), plus the existing plan_normalised, plan_files_added, plan_test_file_set and plan_tsconfig_added events; a turned-down attempt records no fill event (its plan is thrown away). (4) still strict: validatePlan, its reasons, the split checks, MAX_PLAN_ATTEMPTS and the stuck path unchanged; no server-written backup plan (owner: "Stop as today"). (5) tests: the lists below, made before building as FR180 (5) requires. (6) measured: the M63zzzi replay is run and its score recorded in Evidence before T1 and after T3; no id in accepted.json may be rejected; newly accepted ids are added to accepted.json. (7) not by this milestone: once M63zzzi and M63zzzj are DONE, the fix loop restarts on the same trial job model wrapper with round 0 (5 tries) and the owner is told the replay score before and after. Planned tasks: T1 pure derivePlanFields and PLAN_FORM_SCHEMA with unit tests (Cheap); T2 wiring into the shared accept step, the smaller format and prompt text in jobs.ts, and new job-API tests (e.g. server/src/http/jobsPlanDerive.test.ts) for AC179 (b)-(e) (Mid); T3 the existing-test changes in the group list (and the Needs owner OK list only once the owner's OK is recorded), the replay before/after and accepted.json growth (Mid). If the owner's OK for the Needs owner OK list is not recorded when T2 lands, the milestone goes BLOCKED (Human Escalation Contract) instead of changing those assertions. Signals: none (production files server/src/jobs/jobs.ts, server/src/jobs/taskPlan.ts (one new export), server/src/jobs/planAccept.ts, new server/src/jobs/taskPlanDerive.ts; one outcome: the model is asked only for goal, files and checks). Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group run in the foreground, never backgrounded: group 1 `bun test src/jobs/taskPlanDerive.test.ts src/jobs/planAccept.test.ts src/jobs/planReplay.test.ts src/jobs/taskPlan.test.ts src/jobs/taskPlanFillTestFile.test.ts src/jobs/taskPlanPlaceholder.test.ts src/jobs/taskPlanScenarioFiles.test.ts src/jobs/taskChecksBlankUnit.test.ts`; group 2 `bun test src/http/jobsPlanDerive.test.ts src/http/jobsPlanFillTestFile.test.ts src/http/jobsPlanRedGreen.test.ts src/http/jobsRedGreenOldJob.test.ts src/http/jobsPlanPlaceholderTsconfig.test.ts src/http/jobsPlanScenarioFiles.test.ts src/http/jobsPlan.test.ts`; group 3 `bun test src/http/jobsPlanThirdAttempt.test.ts src/http/jobsPlanAllowList.test.ts src/http/jobsPlanTestFile.test.ts src/http/jobsPlanTestOnlyTask.test.ts src/http/jobsAllowList.test.ts src/http/jobsPlanReplay01.test.ts src/http/jobsLockedCheckReplay02.test.ts`; group 4 `bun test src/http/jobsSplitNewTest.test.ts src/http/jobsLadder.test.ts src/http/jobsSplitReplay04.test.ts src/http/jobsSplitReset.test.ts src/http/jobsSplitFreshLadder.test.ts src/http/jobsModelCallRequest.test.ts`; then `bun run typecheck`; no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone.

**Existing tests whose assertions change, under the owner's group OK** (2026-11-09, "One OK for the group (Recommended)": a plan with a derivable field missing or wrong was turned down / re-planned and now has the field filled in and the fill recorded):

- server/src/http/jobsAllowList.test.ts, 'M44a-AC1 (M51l): a planner unit test command that is not on the allow-list is refused at planning with the reason and never run' (~190-219): old: 3 plan calls invalid with detail `unit_test_command "touch <marker>" is not allowed` / "not on the allow-list"; plans[1] carries "Your previous plan was rejected" and the reason; 3 plan_rejected; last event stuck naming the command; job.plan null; no worker request; no unit check. New: the first plan call ok (one plan request, no plan_rejected); job.plan.tasks[0].unit_test_command "" (the project's own unit command, FR169); one plan_test_file_added event naming task 1 and the replaced command; the marker file never exists and no recorded command or unit check contains `touch` (name updated to "... is replaced at planning and never run"; made-up replies: the 2 extra copies of the bad plan dropped, fix and finish added).
- server/src/http/jobsPlanAllowList.test.ts, 'M51l-AC1: a Python plan with 'python -m pytest' is rejected naming it, the retry carries the reason, and 'uv run pytest' is accepted' (~121-135): old: calls[0].outcome invalid, detail `"python -m pytest tests/test_greet.py -q" is not allowed`; plan_rejected; plans[1] carries the rejection; job.plan.tasks[0].unit_test_command "uv run pytest tests/test_greet.py -q". New: calls[0].outcome ok, one plan request, no plan_rejected; job.plan.tasks[0].unit_test_command ""; one plan_test_file_added naming task 1 and the replaced command (name updated; the now-unused second reply planOf(good) dropped).
- server/src/http/jobsLadder.test.ts, 'M51l-AC1: a split whose unit_test_command the allow-list refuses is rejected naming the command, and the retry carries the reason' (~270-290 (lines 281-288)): old: plans.length 3; plans[1] no "rejected"; plans[2] carries "Your previous split was rejected" and `unit_test_command "npx jest src/greet.test.ts" is not allowed`; splitCalls[0] invalid with that detail; task_splits []. New: plans.length 2; splitCalls[0] ok; task_splits has one entry whose into[0] and into[1] unit_test_command are ""; one plan_test_file_added naming tasks 1 and 2 and the replaced command (name updated; made-up replies after the split adjusted so the job settles; lines 279-280 are under Needs owner OK).
- server/src/http/jobsSplitNewTest.test.ts, 'M51zzn-AC1: a split that runs an uncommitted new test without giving it to the sub-task is refused with a fix-it reason, and the planner is asked again' (~144-158): old: splitCalls[0] invalid, detail contains `runs the test file "${NEW_TEST}"` and `Add "${NEW_TEST}" to task 1's files`; plans.length 3; plans[2] carries "Your previous split was rejected" and the fix-it text; splitCalls[1] ok; task_split. New: splitCalls[0] ok; plans.length 2; task_splits[0].into[0].unit_test_command ""; one plan_test_file_added naming task 1; task_split recorded (name updated; the now-unused second reply codeAndTestSplit dropped).

**Needs owner OK** (not of that kind: prompt-text or schema-shape assertions, or a turned-down test whose fill cannot be recorded; FR180 (5): any other assertion change is a stop for the owner):

**Owner's OK recorded 2026-11-09 for all seven Needs owner OK items (1)-(7), in chat after M63zzzi DONE. Question, word for word: "The replay test is being built now; that piece needed nothing from you. The second piece (the smaller plan form) has a snag. Your group OK covers tests that change from 'turned down' to 'filled in and recorded'. The planner found 4 of those, and they're fine. It found 7 more that your OK doesn't quite cover: • 6 tests check the wording of what we ask the model, for example that the request still mentions 'test file' or the test command. Removing those from the form is the whole point of the change, so these checks would be updated to match the shorter request. • 1 test sends a plan with two problems: one the server can now fix, and one it can't. The plan is still turned down, but for one reason instead of two, so the test would expect just the remaining reason. None of these lets a bad plan through; they follow from the change you already agreed to. Can the build update these 7 as well?" Answer, word for word: "Yes, update all 7 (Recommended)". T3 may change those assertions exactly as listed; any other assertion change is still a stop.**

- server/src/http/jobsPlanRedGreen.test.ts, 'the plan request carries test_file in its format and the new sentences; a plan with 2 files plus a test file is accepted without a re-plan' (~99-113 (lines 103, 104, 107)): old: p.format.properties.tasks.items.properties.test_file equals {type: string}; ...items.required contains "test_file"; the system prompt contains RED_GREEN_TEST_FILE_RULE, RED_GREEN_TEST_COMMAND_RULE, RED_GREEN_TEST_NOT_COUNTED_RULE, RED_GREEN_CONFIG_ONLY_RULE. New: the format has no test_file / unit_test_command property and required equals [goal, files, scenarios]; the system prompt contains none of the four sentences (schema shape and prompt text: not the group's kind).
- server/src/http/jobsRedGreenOldJob.test.ts, 'M63p-AC4 (ii): a job created through the routes with the option on gets task_rule red_green and its source task records a red check' (~196-215 (line 214)): old: JSON.stringify(last plan request format) contains "test_file". New: the red/green job's plan request format does not contain "test_file" (job.plan.tasks[0].test_file still set by the server) (schema shape).
- server/src/http/jobsPlanAllowList.test.ts, 'M51l-AC2: the plan request names the allowed unit test commands of a Python project / ... of a TypeScript project' (~137-153 (lines 141, 142, 151)): old: the plan system prompt contains "uv run pytest" and "pytest" (Python); contains "bun test" (TypeScript). New: the plan system prompt names no unit test command (lines 143 and 152, not.toContain, still pass) (prompt text).
- server/src/http/jobsPlanTestFile.test.ts, 'M51ze-AC3: the plan request says a task's unit test file must already exist or be one of that task's files' (~122-131 (lines 127-129)): old: system contains UNIT_TEST_FILE_RULE, "must already exist", "one of that task's". New: system does not contain UNIT_TEST_FILE_RULE (prompt text).
- server/src/http/jobsPlanTestOnlyTask.test.ts, 'M51zi-AC3: the planning request says a new test goes in the same task as the code it tests' (~130-139 (line 137 only)): old: system contains UNIT_TEST_FILE_RULE. New: system does not contain UNIT_TEST_FILE_RULE; NEW_TEST_SAME_TASK_RULE lines 135-136 unchanged (prompt text).
- server/src/http/jobsLadder.test.ts, 'M51l-AC1: a split whose unit_test_command the allow-list refuses ... (the same test as in the group list)' (lines 279-280): old: plans[0] and plans[1] system prompts contain "bun test". New: neither names a unit test command (prompt text).
- server/src/http/jobsPlanTestFile.test.ts, 'M51ze-AC1: a plan whose task 1 runs task 2's absent test file is sent back with the reason; the corrected re-plan is accepted and the job goes on to its tasks' (~102-120 (lines 107-113)): old: calls[0] invalid with detail containing "Task 1" and "tests/test_farewell.py"; plans[1] contains 'Task 1's unit_test_command "pytest tests/test_farewell.py" runs the test file "tests/test_farewell.py"'. New: calls[0] still invalid, but only for task 2's test-only reason (not derivable): the detail contains "Task 2 only adds the new test file(s)" and not task 1's command reason; the re-plan accepted as before. A turned-down-for-a-derivable-field test, but its plan is still turned down for another reason, so no fill is recorded (fills are recorded only on an accepted plan): it cannot check "filled and recorded", the group OK's condition.

**Made-up model answers only** (standing class-level OK, assertions unchanged): none known beyond the reply-list edits named above; any found while building is listed in Evidence.

Checked at planning and expected unchanged (the build confirms by running them): server/src/jobs/taskPlan.test.ts and server/src/jobs/taskGuardsTestFileExt.test.ts (validatePlan, its reasons and the exported PLAN_SCHEMA / RED_GREEN_PLAN_SCHEMA unchanged, incl. taskPlan.test.ts:342-348); jobsPlan.test.ts M40a-AC1 bad plans (uncovered scenario, outside file, absolute path, 3 files, not JSON) and 'a bad plan followed by a good one' (scenario name); jobsPlanThirdAttempt.test.ts M51zz-AC1 both (coverage; `job.plan.tasks toEqual [bothTask]` holds because a usable `bun test` is kept); jobsPlanTestOnlyTask.test.ts M51zi-AC1 (test-only task) and M51zi-AC2 (invented scenario); jobsPlanReplay01.test.ts (the recorded plans stay rejected for test-only and coverage); jobsSplitReplay04.test.ts (the recorded split stays rejected for task 2's test-only reason, which names tests/test_farewell.py); jobsLockedCheckReplay02.test.ts (invented scenario); jobsLadder.test.ts 'an invalid split twice ...' (one task); jobsSplitNewTest.test.ts M51zzn-AC2 (NEW_TEST_SAME_TASK_RULE kept) and the both / tracked splits (usable commands kept); jobsPlanRedGreen.test.ts 'a source task without test_file has it filled in ...' (same event and values); jobsPlanFillTestFile.test.ts (all three); jobsPlanScenarioFiles.test.ts and jobsPlanPlaceholderTsconfig.test.ts (same post-accept events, same order); jobsRedGreenOldJob.test.ts line 188 (old job's format has no test_file); jobsModelCallRequest.test.ts (saved format equals sent format). Every other made-up plan reply in the server tests carries usable fields (113 use `bun test`), which are kept.

Owns: FR180. Traces to: FR180, AC179, FR118, FR137, FR150, FR169, FR170, FR173, FR176, FR177, FR178, FR179. Depends on: M63zzzi.

Detail: `.harness/archive/M63zzzj.md`

## M63zzzk — A red-stage test that never uses the task's code or can never pass is turned down before it is locked, bun:test names imported from the wrong package are moved to the bun:test import, and a red test failing only on a broken bun:test name counts as a crash

Status: DONE

### Outcome

FR181 (AC180). Fix loop round 1's fix (FR137 steps 3 and 4), during the job-model trial. Run 2026-11-09T17-29-38-313Z-faso38, diagnosis `.harness/evidence/e2e/2026-11-09T17-29-38-313Z-faso38/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: job 3fd82fa7 task 1 (files src/routes/+page.svelte, test file src/routes/+page.test.ts) passed red on attempt 4 with `import { expect } from 'expect'` and `expect(false).toBe(true)`; bun test failed with `TypeError: expect is not a function` and checkRedStage (server/src/jobs/taskRedGreen.ts) accepted it, so the test was locked; green failed three times on the same error, the loop guard fired, the model asked a task_question the unattended runner does not answer. Fix (FR181 (1)-(5)): (1) checkRedStage takes an optional `taskFiles` input; jobs.ts checkRed (~line 3820) passes task.files. When given and the test file is JS/TS, before the lint and unit run a pure helper (e.g. testUsesTaskFiles(testFile, source, files) in new server/src/jobs/redTestShape.ts) requires an import / require / dynamic import specifier resolving (from the test file's folder, with or without extension, ./ stripped) to one of the task's non-config, non-test files, or a string literal equal to or resolving to its path; else red is turned down: `Red stage: <test file> does not use <files>, so it cannot fail because that code is missing. Import the code under test in the test file.` (2) In the same place, a pure check (e.g. onlyFixedValueChecks(source)): at least one `expect(` and every expect argument a literal (true, false, null, undefined, number, quoted string) turns red down: `Red stage: every check in <test file> compares fixed values, so it can never pass. Check what the task's code does.` Steps (1) and (2) run after the existing changed-file checks and the import fix, and no unit command runs when they turn red down. (3) addMissingBunTestImports (server/src/jobs/redCrash.ts) also moves BUN_TEST_NAMES imported by name from 'expect', 'vitest' or '@jest/globals' into the bun:test named import (a new bun:test import line in the removed import's place when the file has none; the old import line removed when it is left empty, other names kept); moved names are in `added`, so the existing red_test_imports_added event records them; default / namespace imports and today's cases unchanged. (4) A new pure check beside crashBeforeTests (e.g. brokenRunnerNameOnly(output)) returns the error line when bun's output has failures and every failing test's error is `TypeError: <name> is not a function` or `ReferenceError: <name> is not defined` with <name> in BUN_TEST_NAMES; checkRedStage then turns red down with crashReason. Any other failing name is still a valid red. (5) The faso38 attempt-4 test is a fixture in the unit tests (repaired by (3), still turned down by (2)), with an attempt-2/3 style test importing ./+page.svelte passing (1) and (2). Not taken: the diagnosis's fix 5 (send a task back to red when the green loop guard fires on an error inside the locked test), because it changes loop-guard behaviour that existing tests check; recorded as a follow-up. Unchanged: prompts, plan checks, the green stage, the loop guard, the Python red path, crashBeforeTests. Existing tests' assertions unchanged; job-API tests whose made-up red test file does not import the task's file or checks only fixed values may have that made-up answer edited with assertions unchanged (owner's standing class-level OK), each edit listed in Evidence. Any other existing expect line changing is a stop for the owner. Planned tasks: T0 archive M63zzzi detail to .harness/archive/ (Cheap); T1 pure helpers redTestShape.ts and the redCrash.ts import move and runner-name check, with unit tests incl. the faso38 fixture (Cheap); T2 wiring in checkRedStage and jobs.ts checkRed, direct tests in src/jobs/taskRedGreen.test.ts and a new job-API test (e.g. server/src/http/jobsRedTestShape.test.ts) for AC180 (e), plus any listed made-up answer edits (Mid). Signals: none (production files server/src/jobs/taskRedGreen.ts, server/src/jobs/redCrash.ts, server/src/jobs/jobs.ts (one argument), new server/src/jobs/redTestShape.ts; one outcome: a red test that cannot work is turned down or repaired before it is locked). Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group run in the foreground, never backgrounded: group 1 `bun test src/jobs/redTestShape.test.ts src/jobs/redCrash.test.ts src/jobs/taskRedGreen.test.ts`; group 2 `bun test src/http/jobsRedTestShape.test.ts src/http/jobsRedCrash.test.ts src/http/jobsRedGreen.test.ts src/http/jobsRedGreenOldJob.test.ts src/http/jobsRedGate.test.ts`; group 3 `bun test src/http/jobsRedGateLabels.test.ts src/http/jobsRedGatePython.test.ts src/http/jobsPlanRedGreen.test.ts src/jobs/planReplay.test.ts`; then `bun run typecheck`; no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone; once DONE the same test feature runs again (fix loop).

Owns: FR181. Traces to: FR181, AC180, FR118, FR137, FR150, FR174, FR178, FR180. Depends on: M63zzzj.

Detail: `.harness/archive/M63zzzk.md`

## M63zzzl — A red-stage test that reads a file this task may not create, and that does not exist yet, is turned down before it is locked, and a planned task's goal no longer names files given to another task

Status: DONE

### Outcome

FR182 (AC181). Fix loop round 2's fix (FR137 steps 3 and 4), during the job-model trial. Run 2026-11-09T18-33-53-308Z-tbjuyo, diagnosis `.harness/evidence/e2e/2026-11-09T18-33-53-308Z-tbjuyo/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: job ab1b6ec1 task 1 (files package.json, index.html) wrote red test package.test.ts whose checks included readFileSync("vite.config.ts") and readFileSync("src/main.tsx"), files the plan gave to tasks 2 and 3; FR181's red gate accepted it, so it was locked; green passed 4 of 6, every edit to the other two files was refused as outside the task, retry, fresh retry and the loop guard followed, the split got no usable answer, and the job asked a task_question the unattended runner does not answer. Task 1's goal also named vite.config.ts and src/main.tsx. Fix (FR182 (1)-(4)): (1) a pure helper in server/src/jobs/redTestShape.ts (e.g. outOfTaskPaths(testFile, source, taskFiles, exists)) collects string literals that look like project files (contain / or end in a file extension; not bare package specifiers, node:/bun: names or URLs), resolving relative import specifiers from the test file's folder as testUsesTaskFiles does and other literals (readFileSync / existsSync arguments and the like) from the project root, and returns, in order without repeats, those that are not a task file, not the test file, and not existing in the worktree (exists injected; extensionless import specifiers count as existing when a usual JS/TS extension or index file exists). (2) checkRedStage (server/src/jobs/taskRedGreen.ts), when given taskFiles and a JS/TS test file, after FR181's (1) and (2) checks and before the lint and unit run, turns red down on a non-empty list with `Red stage: <test file> reads <paths>, which this task may not create<owners>. Test only this task's files: <task files>.`; <owners> is ` (they belong to task N[, task M])` when an optional owner map is passed (jobs.ts checkRed passes one built from the job plan's other tasks' files), else empty; no unit command runs. Without taskFiles nothing changes. (3) In plan derivation (server/src/jobs/taskPlanDerive.ts, FR180), a goal naming a file path that is in another task's files and not its own has that path removed (leftover empty bracket / dangling comma tidied) and the change recorded with the other derived-field changes; no file is moved between tasks. (4) Run tbjuyo's package.test.ts is a fixture: turned down naming vite.config.ts and src/main.tsx with task files package.json, index.html; with those two checks removed it passes the step. Unchanged: prompts, the green stage, the loop guard, the Python red path, FR181's checks. Existing tests' assertions unchanged; job-API tests whose made-up red test reads a non-existent file outside the task, or whose made-up plan goal names another task's file, may have that made-up answer edited with assertions unchanged (owner's standing class-level OK), each edit listed in Evidence. Any other existing expect line changing is a stop for the owner. Planned tasks: T0 archive M63zzzj detail to .harness/archive/ (Cheap); T1 pure helper outOfTaskPaths and its reason in redTestShape.ts and the goal-path strip helper in taskPlanDerive.ts, with unit tests incl. the tbjuyo fixture (Cheap); T2 wiring in checkRedStage, jobs.ts checkRed (task files, exists, owner map) and the derivation step, direct tests in src/jobs/taskRedGreen.test.ts and a job-API test (e.g. in server/src/http/jobsRedTestShape.test.ts) for AC181 (c), plus any listed made-up answer edits (Mid). Signals: none (production files server/src/jobs/redTestShape.ts, server/src/jobs/taskRedGreen.ts, server/src/jobs/taskPlanDerive.ts, server/src/jobs/jobs.ts (checkRed arguments); one outcome: a red test that cannot pass within its task is turned down before it is locked). Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group run in the foreground, never backgrounded: group 1 `bun test src/jobs/redTestShape.test.ts src/jobs/taskPlanDerive.test.ts src/jobs/taskRedGreen.test.ts`; group 2 `bun test src/http/jobsRedTestShape.test.ts src/http/jobsRedCrash.test.ts src/http/jobsRedGreen.test.ts`; group 3 `bun test src/http/jobsRedGreenOldJob.test.ts src/http/jobsRedGate.test.ts`; group 4 `bun test src/http/jobsRedGateLabels.test.ts src/http/jobsRedGatePython.test.ts src/http/jobsPlanRedGreen.test.ts src/jobs/planReplay.test.ts`; then `bun run typecheck`; no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone; once DONE the same test feature runs again (fix loop).

Owns: FR182. Traces to: FR182, AC181, FR181, FR180, FR137, FR150, FR174, FR178. Depends on: M63zzzk.

Detail: `.harness/archive/M63zzzl.md`

## M63zzzm — A red-stage test that has no checks at all, or whose test body always throws, is turned down before it is locked

Status: DONE

### Outcome

FR183 (AC182). Fix loop round 3's fix (FR137 steps 3 and 4), during the job-model trial. Run 2026-11-09T19-44-39-431Z-rbu9pd, diagnosis `.harness/evidence/e2e/2026-11-09T19-44-39-431Z-rbu9pd/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: job 30a7f91b task 3 (create src/main.tsx) wrote red test src/main.test.tsx whose only body was `const mod = await import("./main");` then an unconditional `throw new Error("src/main.tsx should not exist yet in the red stage");`, with no expect(...) anywhere; FR181's checks passed it (it imports ./main; onlyFixedValueChecks needs at least one expect( call), FR182's check found nothing outside the task, the unit run failed with "Cannot find module './main'" which counted as red, so it was locked; every green attempt hit the throw, the loop guard fired, a fresh retry failed, and the job asked a task_question the unattended runner does not answer. Fix (FR183 (1)-(4)): (1) a pure helper in server/src/jobs/redTestShape.ts (e.g. hasNoChecks(source)) is true when the source has no expect( / expect. call (as EXPECT_CALL finds them, not obj.expect), no assert call (assert(, assert.<name>(, expectTypeOf(), no matcher call (.toBe, .toEqual, .toThrow, .toContain, .rejects, .resolves, any .to<Upper> call), and no throw inside an if/else block or a catch; comments and string literals do not count; onlyFixedValueChecks is not changed. (2) a pure helper (e.g. alwaysThrowingTests(source)) returns, in order, the names of it( / test( (and .only) calls whose callback body has a throw statement at the callback's own top level (not inside a nested block, loop, try/catch, switch, or nested function/arrow); comments and strings do not count. (3) checkRedStage (server/src/jobs/taskRedGreen.ts), when given taskFiles and a JS/TS test file, after FR181's (2) check and before FR182's check and the lint and unit run, turns red down with `Red stage: <test file> has no checks, so it can never pass. Check what the task's code does with expect(...).` for (1) and `Red stage: <test file> always throws in "<test name>"[, "<name>"], so it can never pass. Check what the task's code does with expect(...).` for (2); no unit command runs. Without taskFiles nothing changes. (4) Run rbu9pd's src/main.test.tsx (verbatim from the run's jobs/30a7f91b-f92d-4cd4-bfc0-c473957d5e48.json) is a fixture: turned down with task file src/main.tsx and no unit command; with its body replaced by expect(await import("./main")).toBeDefined(); it passes the step as a valid red. Unchanged: prompts, the green stage, the loop guard, the Python red path, FR181's and FR182's checks. Existing tests' assertions unchanged; job-API tests whose made-up red test has no checks or always throws may have that made-up answer edited with assertions unchanged (owner's standing class-level OK), each edit listed in Evidence. Any other existing expect line changing is a stop for the owner. Planned tasks: T0 archive M63zzzk detail to .harness/archive/ (Cheap); T1 pure helpers hasNoChecks and alwaysThrowingTests and their reasons in redTestShape.ts, unit tests appended to redTestShape.test.ts incl. the rbu9pd fixture (Cheap); T2 wiring in checkRedStage, direct tests appended to src/jobs/taskRedGreen.test.ts and a job-API test (e.g. in server/src/http/jobsRedTestShape.test.ts) for AC182 (d), plus any listed made-up answer edits (Mid). Signals: none (production files server/src/jobs/redTestShape.ts, server/src/jobs/taskRedGreen.ts; one outcome: a red test that can never pass because it checks nothing or always throws is turned down before it is locked). Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group run in the foreground, never backgrounded: group 1 `bun test src/jobs/redTestShape.test.ts src/jobs/taskRedGreen.test.ts src/jobs/taskPlanDerive.test.ts`; group 2 `bun test src/http/jobsRedTestShape.test.ts src/http/jobsRedCrash.test.ts src/http/jobsRedGreen.test.ts`; group 3 `bun test src/http/jobsRedGreenOldJob.test.ts src/http/jobsRedGate.test.ts`; group 4 `bun test src/http/jobsRedGateLabels.test.ts src/http/jobsRedGatePython.test.ts src/http/jobsPlanRedGreen.test.ts src/jobs/planReplay.test.ts`; then `bun run typecheck`; no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone; once DONE the same test feature runs again (fix loop).

Owns: FR183. Traces to: FR183, AC182, FR182, FR181, FR180, FR137, FR150, FR174, FR178. Depends on: M63zzzl.

Detail: `.harness/archive/M63zzzm.md`

## M63zzzn — A TypeScript job whose unit test draws a screen gets a simulated page for bun test, set up by the server, so a React component test can pass

Status: DONE

### Outcome

FR184 (AC183). Fix loop round 4's fix (FR137 steps 3 and 4), during the job-model trial. Run 2026-11-09T20-40-12-856Z-44zbdm, diagnosis `.harness/evidence/e2e/2026-11-09T20-40-12-856Z-44zbdm/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: job eaf552a4 task 1 (add src/App.tsx) wrote red test src/App.test.tsx using @testing-library/react render and @testing-library/user-event; red passed on "Cannot find module './App'" and the test was locked; green failed with `ReferenceError: document is not defined` and `undefined is not an object (evaluating 'document[isPrepared]')` because bun test had no page (no DOM preload); the server adds happy-dom only for the check menu's open/type/click steps (M63zzu, server/src/jobs/interactionDeps.ts, jobs.ts ~line 2352-2380); the worker installed jsdom/happy-dom/jest-dom (one 404), which cannot help without a preload; the split failed twice and the job asked a task_question the unattended runner does not answer. Fix (FR184 (1)-(4)): (1) a helper beside reactTsconfig.ts (e.g. server/src/jobs/domTestPreload.ts setDomTestPreload(worktree)) writes, when missing, a preload file (e.g. test/happydom.ts: import { GlobalRegistrator } from "@happy-dom/global-registrator"; GlobalRegistrator.register();) and adds or merges `[test] preload = ["./test/happydom.ts"]` into the root bunfig.toml keeping every other setting and existing preload entries; returns set (files written) / unchanged / not_set with a reason, like ReactTsconfigResult; idempotent. (2) a pure helper (e.g. needsDomTestPreload(source)) is true when the test imports (import from, import(), require()) react-dom, react-dom/<sub> or @testing-library/<name>; comments and non-specifier strings do not count. (3) in jobs.ts, TypeScript projects only: (a) in checkRed before checkRedStage and in checkTask before the checks, when the task's test file meets (2); (b) after an allowed npm @testing-library/<name> install (beside the FR162 tsconfig step, ~line 3454); each time, when listsInteractionDeps(package.json) is false, install happy-dom and @happy-dom/global-registrator pinned to HAPPY_DOM_VERSION (interactionDepsArgv, through the install runner), then run (1); bunfig.toml, the preload file and the manifest files are added to the task's manifestFiles; event dom_test_preload_set (task and files) and one plain feedback line; a failed install or not_set records dom_test_preload_not_set with the reason and the checks run as today (no stuck). (a) re-runs after each worktree reset; with everything in place it changes nothing and records no event. (4) a fixture Bun TypeScript project with a red test calling @testing-library/react render (as run 44zbdm's src/App.test.tsx): after (1), bun test no longer fails with document is not defined (happy-dom resolvable, e.g. the server's own node_modules linked); job-API test with a fake install runner. Unchanged: prompts, the red gate's checks (FR181-FR183), the check menu's happy-dom step (M63zzu), the FR162 tsconfig step, the Python path, jobs whose test does not meet (2). A lone react-dom install does not set the preload, so jobsReactTsconfig.test.ts's committed-file list stays. Existing tests' assertions unchanged; made-up model answers may be edited with assertions unchanged (owner's standing class-level OK), each edit listed in Evidence. Any other existing expect line changing is a stop for the owner. Not taken: the diagnosis's optional red-gate guard on "document is not defined" output (its own plan). Planned tasks: T0 archive M63zzzl detail to .harness/archive/ (Cheap); T1 helpers setDomTestPreload and needsDomTestPreload with unit tests incl. the fixture bun test run (Cheap); T2 wiring in jobs.ts (checkRed, checkTask, the @testing-library install branch) with a job-API test (e.g. server/src/http/jobsDomTestPreload.test.ts) for AC183 (d), plus any listed made-up answer edits (Mid). Signals: none (production files server/src/jobs/domTestPreload.ts, server/src/jobs/jobs.ts; one outcome: a unit test that draws a screen can run because the server gives bun test a simulated page). Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group run in the foreground, never backgrounded: group 1 `bun test src/jobs/domTestPreload.test.ts src/jobs/reactTsconfig.test.ts src/jobs/interactionDeps.test.ts`; group 2 `bun test src/http/jobsDomTestPreload.test.ts src/http/jobsReactTsconfig.test.ts src/http/jobsInteractionDeps.test.ts`; group 3 `bun test src/http/jobsPackages.test.ts src/http/jobsRedTestShape.test.ts src/http/jobsRedGreen.test.ts`; group 4 `bun test src/http/jobsRedGate.test.ts src/http/jobsPlanRedGreen.test.ts src/jobs/planReplay.test.ts`; then `bun run typecheck`; no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone; once DONE the same test feature runs again (fix loop).

Owns: FR184. Traces to: FR184, AC183, FR183, FR166, FR162, FR137, FR150, FR70. Depends on: M63zzzm.

### Architecture

C16

### As-Built

`.harness/as-built/M63zzzn.md` — RECORDED — 19 of 25 files attributed; components C16, NEW-e2e-loop-runner; 2 edges; 2 claim mismatches: NEW-e2e-loop-runner observed and not claimed (others' uncommitted e2e evidence in the tree); C16 has no ### C16 entry under ## Components (defined only in decision records)

### Acceptance Criteria

- [x] **M63zzzn-AC1**: Preload helper: writes the preload file and [test] preload into a missing bunfig.toml; merges into an existing bunfig.toml keeping its other settings and preload entries; a second run changes nothing; a shape it cannot merge is reported not set with a reason. needsDomTestPreload is true for imports of @testing-library/react and react-dom/client (import, dynamic import, require) and false for the same words in a comment or plain string; inputs are not mutated (AC183 (a), (b), FR184 (1), (2)).
- [x] **M63zzzn-AC2**: In a fixture Bun TypeScript project whose red test calls @testing-library/react render (as run 44zbdm's src/App.test.tsx), after the helper runs bun test no longer fails with document is not defined (AC183 (c), FR184 (4)).
- [x] **M63zzzn-AC3**: Through the job API, a red/green job whose red test imports @testing-library/react gets the pinned happy-dom install (fake install runner) and the preload, records dom_test_preload_set, and its task commit includes bunfig.toml and the preload file; a job whose test does not import them, and a lone react-dom install, leave bunfig.toml alone; a failed install records dom_test_preload_not_set and the checks run as today (AC183 (d), FR184 (3)).
- [x] **M63zzzn-AC4**: git diff of existing test files from Baseline shows no changed or removed expect line; any made-up model answer edits are listed in Evidence; prompts, the red gate's checks, the check menu's happy-dom step and the FR162 tsconfig step unchanged; the plan replay keeps every accepted id; server typecheck (`cd server && bun run typecheck`) and the focused test groups (each in the foreground) pass with counts recorded (AC183 (e), FR184 (5)).

### Baseline

2802fc5170a04b257c6cc5a874c642fcf5e6f11b on m63zzzn-dom-test-preload

### Evidence

- T0 — archive M63zzzl detail (milestones.md 3866 -> 3815; archive 63 lines): Cheap attempt 1, PASS — orchestrator cmp of HEAD lines 3285-3347 vs archive identical; one diff hunk inside the section (1+/52-); 3866-51=3815 (.harness/evidence/M63zzzn-T0-worker.log); commit a172c24b
- T1 — setDomTestPreload and needsDomTestPreload in new server/src/jobs/domTestPreload.ts: Cheap attempt 1, BLOCKED — not verified: worker reported 51/52, the AppPlain variant as the packet specified could not pass (packet error: second test sets input.value then expects "") (.harness/evidence/M63zzzn-T1-worker.log); commit d714d0fa
- T1 — setDomTestPreload and needsDomTestPreload in new server/src/jobs/domTestPreload.ts: Cheap attempt 2, PASS — 52/0 across 3 files, typecheck 0; only allowed files; embedded red test matches 44zbdm fixture; before-helper output has 'document is not defined', after does not, AppPlain exits 0. Verifier FAIL on one packet line (no test that the worktree path string argument is unchanged); orchestrator judged it immaterial (a JS string cannot be mutated) and accepted (.harness/evidence/M63zzzn-T1-verifier.log); commit d714d0fa
- T2 — jobs.ts wiring: setUpDomTestPreload before checkRed and checkTask when the test imports react-dom/@testing-library, and after an allowed npm @testing-library/<name> install: Mid attempt 3, PASS — groups 74/0, 15/0, 25/0, 31/0 (incl. planReplay), typecheck 0; only allowed files; 0 removed lines in test files; no prompt, check-menu or FR162 hunk; no made-up answer edits (.harness/evidence/M63zzzn-T2-verifier.log); commit 80fad321
- M63zzzn-AC1: server/src/jobs/domTestPreload.test.ts AC1 tests (bunfig shapes, not_set writes nothing, idempotent, needsDomTestPreload true/false cases, input unchanged); T1 verifier 52/0 (.harness/evidence/M63zzzn-T1-verifier.log)
- M63zzzn-AC2: server/src/jobs/domTestPreload.test.ts AC2: real bun test of run 44zbdm's src/App.test.tsx in a fixture project, 'document is not defined' before the helper, absent after; AppPlain variant exits 0 (.harness/evidence/M63zzzn-T1-verifier.log)
- M63zzzn-AC3: server/src/http/jobsDomTestPreload.test.ts cases a-f (pinned install via installRunner, dom_test_preload_set, task commit has bunfig.toml and test/happydom.ts; no-import job, lone react-dom install untouched; failed install -> dom_test_preload_not_set and job reaches ready_for_sign_off; @testing-library install trigger; already in place -> no event) 15/0 in group 2 (.harness/evidence/M63zzzn-T2-verifier.log)
- M63zzzn-AC4: T2 verifier: git diff -U0 d714d0fa of server test files has 0 removed lines; no made-up answer edits; no hunk in prompts, the check menu happy-dom step or the FR162 tsconfig step; checkRedStage change is the optional serverFiles exclusion only (FR181-FR183 checks untouched); planReplay in group 4 31/0; typecheck 0 (.harness/evidence/M63zzzn-T2-verifier.log)
- AC4 (orchestrator continuation check, 2026-11-09): `git diff 2802fc51 HEAD -- '*.test.ts' '*.test.tsx'` has no removed line; server changes since Baseline are only bun.lock, package.json, domTestPreload.ts(+test), jobsDomTestPreload.test.ts, jobs.ts, taskRedGreen.ts(+test); no prompt, interactionDeps.ts or reactTsconfig.ts change; planReplay.test.ts asserts gateLost(...) == [] and passed (31/0 group 4).

### Validation

- `cd server && bun test src/jobs/domTestPreload.test.ts src/jobs/reactTsconfig.test.ts src/jobs/interactionDeps.test.ts src/jobs/taskRedGreen.test.ts && bun test src/http/jobsDomTestPreload.test.ts src/http/jobsReactTsconfig.test.ts src/http/jobsInteractionDeps.test.ts && bun test src/http/jobsPackages.test.ts src/http/jobsRedTestShape.test.ts src/http/jobsRedGreen.test.ts && bun test src/http/jobsRedGate.test.ts src/http/jobsPlanRedGreen.test.ts src/jobs/planReplay.test.ts && bun run typecheck` — PASS: 74/0; 15/0; 25/0; 31/0; typecheck 0 (verifier run on d714d0fa + T2 tree, committed as 80fad321) (.harness/evidence/M63zzzn-T2-verifier.log)

### Review

Cycle 1: PASS (tier Mid, reviewer sonnet, reason MID_ROUTED_TASK_IN_DIFF; diff 2802fc51..58ac3d44, full milestone; AC1-AC4 PASS; findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; log `.harness/evidence/M63zzzn-review.log`).

### Review Cycles

0

### Follow-ups

- Planned 2026-11-09 from fix loop round 4 (FR137 steps 3 and 4, job-model trial), run 2026-11-09T20-40-12-856Z-44zbdm, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 4 criteria; signals none; one outcome.
- A lone react-dom install does not trigger the preload (narrowed from the diagnosis), because jobsReactTsconfig.test.ts checks the exact committed files after a react-dom install; the test-file import trigger covers React tests.
- The set-up also runs before a finished task's checks (checkTask), because a red turn-down or fresh retry resets the worktree and would drop uncommitted preload files.
- Not taken: the diagnosis's optional red-gate guard (turn red down when its output says document is not defined / window is not defined); its own plan.
- Seen in the run, not the cause: the split planner named a scenario that was not approved ("App clears the input on submit") and left out test_file, twice; left for its own plan.
- Still open from M63zzzk: sending a task back to red when the green loop guard fires on an error inside the locked test (its own plan).
- Implementation note: the red stage's changed-file check (checkRedStage, FR118) gained an optional serverFiles input so the server's own set-up files (bunfig.toml, test/happydom.ts, package.json/bun.lock from the pinned install) are not counted as other changes; without it the set-up before checkRedStage that FR184 (3)(a) asks for would turn every such red down. FR181-FR183 checks unchanged.
- jobsDomTestPreload.test.ts setup runs a real `bun add` (happy-dom, @happy-dom/global-registrator, @testing-library/dom@10.4.0) in a temp project for case f; needs the registry or bun cache. Could be replaced by a hand-written fixture.
- setUpDomTestPreload returns no feedback line when the pinned install succeeded but the preload helper returned not_set (dom_test_preload_not_set is recorded); feedback line wording is not asserted by any test; no test covers the Python early return.
- Seen while building, not changed: a worker add_package during the red stage still makes red fail (package.json/tsconfig.json count as other changes), for any package (existing FR118 behaviour).
- T1 attempt 1 failed on a packet error (AppPlain variant kept a test that sets input.value then expects ""); packet corrected, attempt 2 passed.

## M63zzzo — The red stage's checks no longer turn down a good test because of the server's own package install or a test's title

Status: DONE

### Outcome

FR185 (AC184). Fix loop round 5's fix (FR137 steps 3 and 4), during the job-model trial. Run 2026-11-09T21-48-31-247Z-c0sinu, diagnosis `.harness/evidence/e2e/2026-11-09T21-48-31-247Z-c0sinu/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: job 93fdfa37 task 1 (create src/routes/+page.svelte) wrote a good red test src/routes/+page.test.ts (imports ./+page.svelte, renders with owner-allowed @testing-library/svelte); red was turned down twice wrongly: (A) checkRedStage counted package.json and bun.lock from the server's own allowed install as the worker's changes, because jobs.ts (~line 3505) passes only redSetup.files as serverFiles, not manifestFiles, and the reset threw the install away; (B) redTestShape.ts literalCandidate read the title describe('+page.svelte', ...) as the root path +page.svelte and outOfTaskReason forbade it while naming src/routes/+page.svelte as the task's file; the worker then broke its test, the split replies were invalid and the job asked a task_question the unattended runner does not answer. Fix (FR185 (1)-(4)): (1) in jobs.ts the red stage passes the deduplicated whole manifestFiles list as serverFiles to checkRed (after manifestFiles.push(...redSetup.files)); any green-stage file check using only greenSetup.files gets the same list; a worker-changed non-server file is still turned down; (2) in literalCandidate, a literal that is the first argument of describe(/it(/test( is never a candidate, and a literal with no / is not flagged when its base name equals a task file's base name or resolving it next to the test file (resolveSpecifier(testFile, './' + literal)) gives a task file or an existing file; (3) paths that are task files are dropped before outOfTaskReason is built; an all-task list records out_of_task_checker_fault and does not turn red down; (4) unit test on run c0sinu's shape (no out-of-task paths; missing non-task src/lib/other.ts still flagged) and a job-API test (allowed install with a fake install runner, then a red finish changing only the test file passes and keeps package.json/bun.lock changed). Unchanged (FR185 (5)): prompts, FR181/FR183 checks, FR182's specifier and slash-literal rules, FR184's set-up, green checks, loop guard, Python path; existing tests' assertions unchanged.

Owns: FR185. Traces to: FR185, AC184, FR184, FR182, FR118, FR137, FR150, FR70. Depends on: M63zzzn.

### Architecture

C16

### As-Built

`.harness/as-built/M63zzzo.md` — RECORDED — 8 of 24 files attributed; components C16, C9 (uncommitted, not claimed), C4 (context only); 1 edge; 2 claim mismatches: C9 test file observed but not claimed; C16 has no entry in architecture.md ## Components (defined only by decision records D-M36-1 onward)

### Acceptance Criteria

- [x] **M63zzzo-AC1**: outOfTaskPaths: a string literal that is the first argument of describe/it/test naming a file, and a literal with no / whose base name equals a task file's base name or that resolves next to the test file to a task file or existing file, is not flagged; run c0sinu's shape (import Page from './+page.svelte' and describe('+page.svelte', ...) in src/routes/+page.test.ts, task file src/routes/+page.svelte) gives []; a read of missing non-task src/lib/other.ts in the same file, and a bare missing non-task vite.config.ts beside a root test, are still flagged; inputs are not mutated (AC184 (a), FR185 (2), (4)).
- [x] **M63zzzo-AC2**: A path that is one of the task's files is never named in the out-of-task rejection; when every flagged path is a task file, red is not turned down for out-of-task paths and an out_of_task_checker_fault event records the dropped paths, not sent to the worker (AC184 (b), FR185 (3)).
- [x] **M63zzzo-AC3**: Through the job API, a red/green job whose task 1 makes an owner-allowed npm install (fake install runner changing package.json and bun.lock) and then finishes red with only the test file changed passes the only-the-test-file check, and package.json/bun.lock are still changed in the worktree after red; a red finish where the worker changed another non-server file is still turned down and reset (AC184 (c), FR185 (1), (4)).
- [x] **M63zzzo-AC4**: git diff of existing test files from Baseline shows no changed or removed expect line; any made-up model answer edits are listed in Evidence; prompts, FR181/FR183 checks, FR182's specifier and slash-literal rules and FR184's set-up unchanged; the plan replay keeps every accepted id; server typecheck (`cd server && bun run typecheck`) and the focused test groups (each in the foreground) pass with counts recorded (AC184 (d), FR185 (5)).

### Baseline

edd161dba1ae45ffb11de6fc4eeb7bd462fc470e on m63zzzo-red-check-server-install-title

### Evidence

- T0 — archive M63zzzm detail (milestones.md 3884 -> 3837; archive 59 lines): Cheap attempt 1, PASS — orchestrator cmp IDENTICAL (.harness/evidence/M63zzzo-T0-worker.log); commit 458b0e29
- T1 — titles and bare names next to the test are not out-of-task paths (FR185 (2)): Cheap attempt 1, PASS — 114/0, planReplay 5/0, typecheck 0 (.harness/evidence/M63zzzo-T1-verifier.log); commit 85abdc63
- T2 — red check gets the whole manifestFiles list; task files dropped before the out-of-task reason; checker fault event; jobsRedInstall.test.ts (FR185 (1), (3), (4)): Mid attempt 3 FAIL (no test of the all-task fault branch) -> Top attempt 4 PASS — 131/0, 22/0, 43/0, 17/0, typecheck 0; accepted over a strict verifier FAIL limited to two unreachable wiring lines (see Follow-ups) (.harness/evidence/M63zzzo-T2-verifier-a4.log); commit 1e7c152a
- M63zzzo-AC1: server/src/jobs/redTestShape.test.ts describe 'outOfTaskPaths (FR185 (2), AC184(a))' (9 tests: titles incl. .only/.skip/.todo/.each, base-name rule, existing-file-next-to-test rule, c0sinu shape -> [], src/lib/other.ts and root vite.config.ts still flagged, frozen taskFiles, slash literal with task base name still flagged); T1 verifier 114/0 (.harness/evidence/M63zzzo-T1-verifier.log); group 1 131/0 (.harness/evidence/M63zzzo-T2-verifier-a4.log)
- M63zzzo-AC2: server/src/jobs/redTestShape.ts outOfTaskDecision + splitOutOfTaskPaths used by checkRedStage (taskRedGreen.ts:103-106); redTestShape.test.ts 'outOfTaskDecision' (mixed list names only the non-task path, with/without './'; all-task -> reason null + dropped; empty; no mutation) and 'splitOutOfTaskPaths' tests; jobs.ts:3932-3934 pushes out_of_task_checker_fault (job.events only, not worker feedback; code read by verifier); branch unreachable from real inputs (verifier-confirmed) (.harness/evidence/M63zzzo-T2-verifier-a4.log)
- M63zzzo-AC2 (fix cycle 1, Finding 1): server/src/http/jobsOutOfTaskFault.test.ts — checkRedStage carries on with outOfTaskCheckerFault [src/greet.ts] (ok true); job API records out_of_task_checker_fault naming it, no check_failed, nothing sent to the fake model names it; 3/0, with group 1 134/0 (.harness/evidence/M63zzzo-C1-verifier.log); commit 1001f70e
- M63zzzo-AC3: server/src/http/jobsRedInstall.test.ts: allowed npm install via fake installRunner then red finish with only the test file -> red passes, package.json/bun.lock still changed; after the install another changed non-server file src/side.ts -> 'only the test file' rejection and file reset; jobs.ts:3505 passes [...new Set(manifestFiles)]; taskRedGreen.test.ts FR185 (1); group 2 22/0 (.harness/evidence/M63zzzo-T2-verifier-a4.log)
- M63zzzo-AC4: git diff edd161db 1e7c152a -U0 -- '*.test.ts' '*.test.tsx': the only removed line is the redTestShape.test.ts import line widened to add names; no expect line changed or removed; no made-up model answer edits; no hunk in prompts, FR181/FR183 checks, FR182 specifier/slash-literal rules, FR184 set-up (domTestPreload*), green checks; planReplay in group 4 17/0; typecheck 0 (.harness/evidence/M63zzzo-T2-verifier-a4.log)

### Validation

- `cd server && bun test src/http/jobsOutOfTaskFault.test.ts src/jobs/redTestShape.test.ts src/jobs/taskRedGreen.test.ts src/jobs/packageInstall.test.ts && bun test src/http/jobsRedInstall.test.ts src/http/jobsDomTestPreload.test.ts src/http/jobsPackages.test.ts src/http/jobsReactTsconfig.test.ts && bun test src/http/jobsRedTestShape.test.ts src/http/jobsRedGreen.test.ts src/http/jobsRedGate.test.ts src/http/jobsPlanRedGreen.test.ts && bun test src/http/jobsLockfileSync.test.ts src/http/jobsInteractionDeps.test.ts src/jobs/planReplay.test.ts && bun run typecheck` — PASS: 131/0; 22/0; 43/0; 17/0; typecheck 0 (verifier run on T2 attempt 4 tree, committed as 1e7c152a) (.harness/evidence/M63zzzo-T2-verifier-a4.log); fix cycle 1 adds src/http/jobsOutOfTaskFault.test.ts to group 1: 134/0 (.harness/evidence/M63zzzo-C1-verifier.log)

### Review

Cycle 1: CHANGES REQUIRED (SUBSTANTIVE), tier Top (opus), reason TOP_ROUTED_TASK_IN_DIFF (T2 Top in the diff; tier derived from the rule, not stated in the report) — .harness/reviews/M63zzzo-cycle1.md (Finding 1 IMPORTANT: AC2's checker-fault wiring, taskRedGreen.ts:103-106 and jobs.ts:3932-3934, has no test; Finding 2 OPTIONAL: test labels name the wrong criteria); AC1 PASS, AC2 FAIL, AC3 PASS, AC4 PASS; reviewer validation 131/0, 22/0, 43/0, 17/0, typecheck 0 — .harness/evidence/M63zzzo-review.log
Pre-correction: 144e1bc321c9cd146a9c013292f0009aca735918 (taken before any correction was routed)
Corrections (verifier-confirmed, committed):
- M63zzzo-C1 Finding 1: new server/src/http/jobsOutOfTaskFault.test.ts (3 tests): mock.module wraps the real redTestShape and adds the task file src/greet.ts to outOfTaskPaths only for the sentinel test file src/oottfault.sentinel.test.ts; checkRedStage gives ok true with outOfTaskCheckerFault [src/greet.ts] and no out-of-task reason; through the job API the job reaches red_passed, events hold out_of_task_checker_fault naming src/greet.ts, no check_failed, and no message sent to the fake model contains the out-of-task wording or the event. Worker showed the tests fail when the taskRedGreen.ts spread or the jobs.ts event push is disabled (restored; production diff empty, verifier-confirmed). Mid sonnet attempt 3, PASS; commit 1001f70e (.harness/evidence/M63zzzo-C1-verifier.log)
- M63zzzo-C2 Finding 2: titles/comment only — jobsRedInstall.test.ts header AC184 (b) -> (c), both it() titles M63zzzo-AC1 -> M63zzzo-AC3; redTestShape.test.ts describe 'outOfTaskDecision (FR185 (3), AC184 (b))'; no expect line touched. Cheap haiku attempt 1, PASS; commit 96755621 (.harness/evidence/M63zzzo-C2-verifier.log)
Cycle-1 validation (verifier, foreground, one process at a time): `bun test src/http/jobsOutOfTaskFault.test.ts` 3/0; `bun test src/http/jobsOutOfTaskFault.test.ts src/jobs/redTestShape.test.ts src/jobs/taskRedGreen.test.ts src/jobs/packageInstall.test.ts` 134/0; `bun test src/http/jobsRedInstall.test.ts src/jobs/redTestShape.test.ts` 98/0; planReplay 5/0; typecheck exit 0. Groups 2-4 not otherwise re-run (only jobsRedInstall.test.ts titles changed there); the reviewer re-runs.
Correction diff: git diff 144e1bc321c9cd146a9c013292f0009aca735918 HEAD
Files changed by corrections: server/src/http/jobsOutOfTaskFault.test.ts (new), server/src/http/jobsRedInstall.test.ts, server/src/jobs/redTestShape.test.ts (plus .harness/ records). No file outside the findings' scope: Finding 1 asked for a new test file, Finding 2 names the other two. No production file changed.
Cycle 2: PASS (tier Mid, reviewer sonnet, reason MID_ROUTED_TASK_IN_DIFF — corrections C1 Mid, C2 Cheap; diff 144e1bc3..c43dd97e, correction diff only; AC1-AC4 PASS; findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; reviewer groups 134/0 and 51/0 incl. planReplay, typecheck 0; full suite not run).

### Review Cycles

1

### Follow-ups

- Planned 2026-11-09 from fix loop round 5 (FR137 steps 3 and 4, job-model trial), run 2026-11-09T21-48-31-247Z-c0sinu, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 4 criteria; signals none; one outcome.
- Fix (3) chosen as: drop task-file paths before the reason; an all-task list is a recorded checker fault (out_of_task_checker_fault), not a turn-down (the diagnosis said log it, not send it to the worker).
- Not taken: a worker's own add_package during red still counts as other changes (existing FR118 behaviour, noted in M63zzzn); its own plan.
- Not taken: the diagnosis's later note - bun test cannot import a .svelte file without a Svelte compile plugin in the preload; FR184's set-up could add a Svelte loader when the test imports @testing-library/svelte or a .svelte file; its own plan. The same e2e test may stop on that once this lands.
- Seen in the run, not the cause: after the wrong rejections the task-split replies were invalid and the job asked a task_question; left for its own plan.
- Still open from M63zzzk: sending a task back to red when the green loop guard fires on an error inside the locked test (its own plan).
- (Resolved in fix cycle 1 by C1, jobsOutOfTaskFault.test.ts, which tests both lines below.) T2 accepted over a strict verifier FAIL: taskRedGreen.ts:105 (setting outOfTaskCheckerFault) and jobs.ts:3932-3934 (the out_of_task_checker_fault event push) have no test, because outOfTaskPaths can never return a task file (verifier-confirmed) and a test-only hook was not wanted; the decision itself is the tested pure outOfTaskDecision.
- outOfTaskDecision also reports dropped task-file paths when the list is mixed and red is turned down, so the out_of_task_checker_fault event is recorded in that case too (beyond AC2's all-task case); the worker is still not told.
- jobsRedInstall.test.ts's 'other non-server file' case has the fake install runner write src/side.ts (the red worker cannot edit non-test files); the worktree diff the red check reads is the same.

## M63zzzp — Every red-stage test the job model has really written is kept as a replay set, and a seconds-long test replays each one through the red stage's content checks, prints a good / fake score and fails when a good test is turned down or a fake one accepted

Status: TODO

### Outcome

FR186 (AC185). Owner's answer 2026-11-09 ~22:20Z in chat. Agreement: owner's answer, word for word (recorded in requirements.md Decisions / Clarifications 2026-11-09 "Every real red-stage test is kept as a replay set"): question "Do you want me to plan that now, so it's built after Run 38, the last try? Or wait and see how Run 38 goes first?" ("that" being "I'd extend the replay idea to tests: save every test the model has really written in the first, deliberately failing stage, and replay each one through the server's checks. Good tests must stay accepted; known fake tests must stay turned down. Fixes like tonight's would then be checked against dozens of real examples in seconds, instead of being found an hour later in a live run."); answer "Yes plan so we can build then add 5 more loops after it I'm going to bed now"; plus FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Modelled on M63zzzi (FR179). Built before the fix loop's next round ("add 5 more loops after it": the driver restarts with 5 tries once this is DONE; not part of this milestone). Saved red tests (investigated at planning, 2026-11-09, by a throwaway script; the build recounts exactly and records any difference): 38 run folders `.harness/evidence/e2e/2026-*/`, 45 job records, all task_rule red_green, project e2e-front-end-screen (TypeScript, runner bun test); 23 jobs in 19 runs have red-stage worker conversations (first user message starts "This is the red stage."; it holds the goal, the "Unit tests:" command, the test file's text before the attempt (or "(new file, does not exist yet)") and each task file's text or "(new file, does not exist yet)"); 21 jobs in 17 runs have `task_stages` red entries (46: 27 passed, 19 failed; each with at, task (0-based), attempt, result, detail). A worker `finish` followed first by a red verdict (a `red_passed` event or a `check_failed` with "Red stage:") is a red finish: about 49 (30 accepted, 19 turned down at the time; about 46 distinct texts); finishes followed by a green verdict are green finishes, not fixtures. The test text at a finish is the prompt's before-text with the conversation's assistant edit actions on the test file applied in order (whole-content edits replace; search/replace edits apply once; an edit that cannot be applied makes the text "not recoverable" and the fixture context incomplete); all 49 were recoverable at planning. No `red_test_*` events exist in the saved runs yet (the collector reads them if present). Where context comes from: (i) task files, test_file and the plan's file owners: the job's plan in effect at the finish (`plan` / `earlier_plans`, matched by the task's test_file and the red prompt's task-file blocks; splits renumber tasks); (ii) language and runner: the plan-call prompt's "Language:" line and the red prompt's "Unit tests:" line; (iii) files existing at the finish: the job's plan-call "The files in the project:" listing, plus task files the red prompt shows with text, plus files the server set up as named in earlier events (dom_test_preload_set, plan_tsconfig_added and the like); complete only when no task_committed event of the job precedes the finish (about 13 finishes follow an earlier commit: "files committed by earlier tasks" missing). An incomplete view answers exists() true for listed files and records any other path it is asked about; the fixture is reported context incomplete only when the verdict would depend on such an answer (the out-of-task read step), so a verdict reached earlier (for example always-throws) is still judged. Labels (FR186 (2)): good = red accepted at the time and that task later committed (`task_committed` "task <n>" after it; about 15 candidates at planning); fake, hand-labelled from the diagnoses in a committed labels file with the diagnosis path: faso38 job 3fd82fa7 task 1 attempt-4 test (`expect(false).toBe(true)` with `expect` from 'expect', finish ~17:49:33Z), tbjuyo job ab1b6ec1 task 1 package.test.ts (reads files later tasks create), rbu9pd job 30a7f91b task 3 src/main.test.tsx (always throws), c0sinu job 93fdfa37 task 1 attempt-3 test (`expect(false).toBe(true)`, never imports the page); 44zbdm names no fake (its diagnosis calls the test fine; the failure was the missing page), recorded; good by hand: the c0sinu job 93fdfa37 task 1 test of attempts 1-2 (imports ./+page.svelte, `describe('+page.svelte', ...)`), wrongly turned down. Everything else unlabelled. Fix (FR186 (1)-(5)): (a) shared content check: a pure function (e.g. redContentCheck({ testFile, source, taskFiles, fileOwners, exists }) in new server/src/jobs/redContent.ts) taken out of checkRedStage (server/src/jobs/taskRedGreen.ts ~lines 79-107): the addMissingBunTestImports repair, then for JS/TS test files with taskFiles given, testUsesTaskFiles, onlyFixedValueChecks, alwaysThrowingTests, hasNoChecks, outOfTaskPaths + outOfTaskDecision, in today's order with today's reasons; it returns { reason | null, source (repaired), importsAdded, outOfTaskCheckerFault }; checkRedStage reads the file, calls it with exists = existsSync under the worktree, writes the repaired source back when imports were added, and returns the same RedResult as today; lint, unit run, timeout, crash and broken-runner checks and the changed-files checks stay in checkRedStage unchanged. jobsOutOfTaskFault.test.ts mocks redTestShape's module; the extraction keeps outOfTaskPaths imported from ./redTestShape so that mock still applies. (b) fixtures: a pure collector (e.g. collectRedTests(runFolder) in new server/scripts/red-test-collect.ts, CLI `bun run scripts/red-test-collect.ts --evidence <dir> --out <dir>`) writes one JSON per red finish at server/fixtures/red-tests/tests/<runId>__<job8>__t<task>-a<attempt>.json (a second finish in the same attempt adds -<n>), holding id, run_id, job_id, task, attempt, at, saved verdict and reason, test_file, text, task_files, task_rule, language, runner, file_owners, files, auto_label (good when the rule in FR186 (2) holds, else none) and missing: [named parts]; the first set is committed. (c) labels: server/fixtures/red-tests/labels.json { fake: [{ id, diagnosis, why }], good: [{ id, diagnosis, why }] } hand-made from the five diagnoses as above; a fixture's label is labels.json first, then auto_label, else unlabelled. (d) replay test: server/src/jobs/redReplay.test.ts over a pure server/src/jobs/redReplay.ts (replayRedTests(fixtures, labels, check = redContentCheck) gives per fixture accepted / turned down (first reason) / context incomplete; gateWrong(results, knownWrong) gives good tests turned down and fake tests accepted outside the list): no model, network, real worktree or run of the replayed test, a few seconds; prints "red tests: good accepted G of Gt, fake turned down F of Ft, unlabelled accepted U of Ut, K context incomplete", one line per wrong verdict (id and first reason), and one line naming the out-of-scope checks (lint, unit exit code, timeout, crash before tests, broken runner name; only-the-test-file, no test change, server-installed files); fails when gateWrong is not empty; a test-only broken check (e.g. one that accepts everything, and one that turns everything down) fails the gate on a fake and on a good fixture, and an unlabelled change does not. (e) known-wrong list: server/fixtures/red-tests/known-wrong.json, the sorted ids wrong at baseline (expected empty or small; each listed in Evidence with its reason); later milestones only remove ids; the baseline score is recorded in Evidence. (f) driver hook: server/scripts/e2e-driver.ts createSteps adds the run's new red tests (unlabelled; idempotent by id; never added to labels.json or known-wrong.json) beside addPlanReplies (~line 321 / 470) with StepsConfig redTestsDir (paths() default server/fixtures/red-tests, flag --red-tests-dir; unset writes nothing); a failure is one log line `red tests not added: <msg>` and never changes the step result; server/scripts/e2e-driver-sessions.ts planFixPrompt step 5 also names server/fixtures/red-tests/, and implementPrompt's "Tests:" line names `cd server && bun test src/jobs/redReplay.test.ts` with the plan replay test. (g) unchanged: every red check's behaviour and reasons, prompts, the plan replay and accepted.json, the green stage; existing tests' assertions unchanged (new tests only; made-up model answer edits only under the owner's standing class-level OK, each listed in Evidence). Any other existing expect line changing is a stop for the owner. Planned tasks: T0 archive M63zzzn detail to .harness/archive/ (milestones.md is ~3930 lines with this entry; Cheap); T1 shared content check redContent.ts with unit tests on the faso38 / rbu9pd / c0sinu shapes and an injected exists view, checkRedStage calls it, groups 2 and 3 pass unchanged (Mid); T2 collector and CLI with a fake-run-folder test (red and green finishes told apart, search/replace edits applied, an unappliable edit marked, missing context named), the fixtures and labels.json committed (Mid); T3 redReplay.ts and redReplay.test.ts, the baseline score recorded, known-wrong.json written from it (Mid); T4 driver hook and the two session prompt lines, with new tests in scripts/e2e-driver.test.ts and scripts/e2e-driver-sessions.test.ts (Cheap). Signals: none (production files server/src/jobs/taskRedGreen.ts, server/scripts/e2e-driver.ts and server/scripts/e2e-driver-sessions.ts (one line each), new server/src/jobs/redContent.ts, server/src/jobs/redReplay.ts, server/scripts/red-test-collect.ts; one outcome: a seconds-long, labelled score of every saved red test with a gate). Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group run in the foreground, never backgrounded: group 1 `bun test src/jobs/redContent.test.ts src/jobs/redReplay.test.ts src/jobs/redTestShape.test.ts src/jobs/redCrash.test.ts src/jobs/taskRedGreen.test.ts src/jobs/planReplay.test.ts`; group 2 `bun test src/http/jobsRedTestShape.test.ts src/http/jobsRedCrash.test.ts src/http/jobsRedGreen.test.ts src/http/jobsRedGreenOldJob.test.ts src/http/jobsRedGate.test.ts src/http/jobsRedGateLabels.test.ts src/http/jobsRedGatePython.test.ts src/http/jobsOutOfTaskFault.test.ts`; group 3 `bun test src/http/jobsRedInstall.test.ts src/http/jobsDomTestPreload.test.ts src/http/jobsPlanRedGreen.test.ts`; group 4 `bun test scripts/red-test-collect.test.ts scripts/plan-replay-collect.test.ts scripts/e2e-driver.test.ts scripts/e2e-driver-sessions.test.ts scripts/e2e-driver-core.test.ts`; then `bun run typecheck`; no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone.

Owns: FR186. Traces to: FR186, AC185, FR179, FR181, FR182, FR183, FR185, FR118, FR137, FR141, FR150. Depends on: M63zzzo.

### Architecture

C16, C9

### As-Built

### Acceptance Criteria

- [ ] **M63zzzp-AC1**: The collector, on a fake run folder and on the saved run folders, writes one fixture per red-stage finish (about 49 at planning, count recorded; green finishes not included), each with run id, job id, task, attempt, saved verdict and reason, the test text at the finish, task files, test_file, task rule, language and runner, file owners, and the files that existed or the named missing part ("files committed by earlier tasks" after an earlier commit); labels.json names the faso38, tbjuyo, rbu9pd and c0sinu fake tests and the c0sinu good test, each with its diagnosis (AC185 (a), FR186 (1), (2)).
- [ ] **M63zzzp-AC2**: checkRedStage and the replay call the one shared content check (bun:test import repair, uses-the-task's-code, fixed values, always throws, no checks, out-of-task reads with the checker-fault rule) with an injected exists view; its unit tests cover the faso38, rbu9pd and c0sinu shapes on disk and on a listed view; the existing red-stage tests (groups 2 and 3) pass with assertions unchanged and the same reasons and events (AC185 (b), FR186 (3)).
- [ ] **M63zzzp-AC3**: The replay test runs with no model, network, real worktree or run of the replayed test in seconds, prints "red tests: good accepted G of Gt, fake turned down F of Ft, unlabelled accepted U of Ut, K context incomplete", the first reason per wrong verdict and the out-of-scope checks; it fails when a good test outside known-wrong.json is turned down or such a fake test accepted (test-only accept-all and reject-all checks), not on an unlabelled change; the baseline score and known-wrong.json are recorded in Evidence (AC185 (c), (d), FR186 (3), (4)).
- [ ] **M63zzzp-AC4**: The driver adds a run's new red tests, unlabelled, beside the plan replies after each run (tested with a fake run folder; idempotent; never added to labels.json or known-wrong.json; a failure is one log line), the plan-fix commit step names server/fixtures/red-tests/, and the build / review session prompt's Tests line names the red replay test with the plan replay test (AC185 (e), FR186 (5)).
- [ ] **M63zzzp-AC5**: Existing tests' assertions unchanged (git diff of existing test files from Baseline shows no changed or removed expect line; any made-up model answer edits listed in Evidence); the plan replay keeps every accepted id; server typecheck (`cd server && bun run typecheck`) and the focused test groups (each in the foreground) pass with counts recorded (AC185 (f), FR186 (6)).

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Planned 2026-11-09 from the owner's answer in chat ~22:20Z (FR186); agreement: owner's answer, word for word: "Yes plan so we can build then add 5 more loops after it I'm going to bed now", to the question "Do you want me to plan that now, so it's built after Run 38, the last try? Or wait and see how Run 38 goes first?"; plus FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 5 criteria; signals none; one outcome. Planned by hand while the owner was asleep; no question asked.
- Interpretation (recorded): "fake" read from the five diagnoses as a test that could never pass; 44zbdm gives no fake (its diagnosis calls the test fine). Counts at planning come from a throwaway survey; the collector's exact counts are what the build records.
- Context gap: files committed by earlier tasks are named by no event (as in M63zzzi); a fixture after an earlier commit is context incomplete only when its verdict depends on an exists() answer for an unlisted path. To close the gap later, the red check could save its file view in the job record; not in this milestone's scope.
- Out of scope by FR186 (3): lint, unit exit code, timeout, crash before tests, broken runner name, and the changed-files checks (only the test file, no test change, server-installed files); replaying them needs a real run or git.
- Not by this milestone: the fix loop's next round (owner: "add 5 more loops after it") restarts once this is DONE, from the driver, with 5 tries.

## M64 — A small feature of 2-3 jobs is asked for and finished live on the owner's iPhone in Expo Go

Status: BLOCKED

### Outcome

AC105. Proof only. A read-only readiness check first (server and bundle host serve the M53-M63zh code, the server including FR130-FR132 and the bundle host the FR129 layout and FR131/FR133 phone changes, iPhone online; test-frontend-4 has no sample code, a32f6a77 still paused); the server restart this needs, and any bundle-host restart, is asked for and done only with the owner's OK. Then the owner on their iPhone in Expo Go (redo per AC105 amended 2026-11-04: re-plan the rest on the paused feature a32f6a77 in test-frontend-4, then its new plan and checks approved) asks for a small feature of 2-3 jobs in a TypeScript project from the kit, answers its questions, approves the list and checks, approves each job's checks and signs each off, and the feature reaches *done* (pause choices may be used). Screenshots of each stage and the feature record are filed under `.harness/evidence/M64/`; a read-only check confirms the feature branch exists with every approved job and was not merged or pushed. If the feature cannot reach *done*, the run stops and the owner decides what next — a failed step is recorded and brought to the owner, not repeated until it passes. Signals: IMPLEMENTATION_PLUS_LIVE_PROOF — one signal, proof only (no implementation), not split, as M52. Amended 2026-11-06 (requirements bd728997, AC105): M64 now waits for the automatic end-to-end loop (M63zi-M63zm and any fix milestones its rounds add) to meet its end condition, then the phone run is done once, from a fresh feature or the paused a32f6a77 as the owner chooses then, with the owner's OK for the server restart this needs.

Owns: none (traces only). Traces to: AC105, FR100-FR109, FR111, FR112-FR114, FR115-FR118, FR119-FR120, FR121-FR128, FR129, FR130-FR133, FR134-FR138.

### Architecture

C1, C2, C4, C5, C7, C8, C9, C16

### As-Built

### Acceptance Criteria

- [ ] **M64-AC1**: A read-only readiness check, before the phone run, records that the server and the bundle host serve the M53-M63zh code (the server including M63ze-M63zg's FR130-FR132 changes, the bundle host including the FR129 check layout and M63ze/M63zh's phone changes), the iPhone is reachable, test-frontend-4 has no sample code and feature a32f6a77 is still paused; the server restart this needs, and any bundle-host restart, is asked for first and done only with the owner's OK (AC105, amended 2026-10-30 for FR121-FR128 and FR129, and 2026-11-04 for FR130-FR133). Amended 2026-11-06 (AC105, FR134-FR138): the check is made only after the automatic loop's end condition is met (M63zi-M63zm and any fix milestones its rounds add), and covers the code at that commit.
- [ ] **M64-AC2**: On the owner's iPhone in Expo Go, the redo (AC105 amended 2026-11-04; the test-frontend-3 step is not repeated - 4327e359 was stopped 2026-11-04) has the owner open test-frontend-4 and tap re-plan the rest on the paused feature a32f6a77 (owner chose "Re-plan the rest (Recommended)"), approve the new plan and its checks - every job has its own checks and each check is about what its job builds (if not, the run stops there and the owner decides what next) - and take it to *done*: each job's checks approved and each job signed off, and the feature reaches *done* (pause choices may be used); unless already recorded as done, the feature's closed and open card are checked against the D-Tabs mockup with the boxed arrow and one-tap open (if they do not match, the run stops there and the owner decides what next); during the run the owner uses the pop-up while the feature runs, and sees red, green and refactor named for each job's tasks; screenshots of each stage and the feature record are filed under `.harness/evidence/M64/` (AC105). Amended 2026-11-06 (AC105, FR134-FR138): this run waits until the automatic loop's end condition is met (all three test features passing one after another on the same code commit) and is then done once, either as above on the paused a32f6a77 or from a fresh feature, as the owner chooses then; the step list is rewritten for that choice when M64 resumes.
- [ ] **M64-AC3**: A read-only check confirms the feature branch `ken-code/feature-<id>` exists holding every approved job's commit and was neither merged into the project's branch nor pushed (AC105).

### Baseline

c6d472b6d8c04838a601ee3f6ad6f782abbcbc68 on m64-feature-live-phone

### Evidence

- M64-AC1 (readiness half, NOT READY): .harness/evidence/M64/readiness.md (Verdict: NOT READY), readiness-server.log/.exit (m51-readiness.sh exit 1 on started-after-head only), bundle-check.log, jobs-before.json, projects-before.json; verifier .harness/evidence/M64/T1-verifier.log. com.harness.server pid 58886 started 2026-10-25T19:53:43Z, before 27 server/shared commits (M53-M60, last c7e51923 2026-10-27T15:11Z); authenticated GET /v1/features -> 404 like /v1/nosuchroute, /v1/jobs and /v1/projects -> 200. Bundle host pid 39863 serves mobile/ from disk and the served bundle holds the M61-M63 markers (feature-description-input, Ask for feature, feature-plan-approve, Try again (suggested), Stop this feature?, Nothing was merged or pushed.). iphone-15-pro online in Tailscale. Mac idle: nothing running or holding the queue; restart leaves waiting-for-approval jobs alone (server/src/jobs/jobs.ts:630-668). m52-ts ready, clean main, no ken-code/feature-* branch yet.
- M64-AC1 (READY after the one owner-OK'd restart): owner OK 2026-10-27 "Yes, restart it (Recommended)"; .harness/evidence/M64/readiness-T2.md (Verdict: READY), readiness-T2-server.log (m51-readiness.sh exit 0, 0 failures), bundle-check-T2.log, jobs-after-restart.json; verifier .harness/evidence/M64-T2-verifier.log. `launchctl kickstart -k` exit 0 at 2026-10-27T17:59:58Z, com.harness.server pid 58886 -> 27960 (runs 26 -> 27), started after the last server/shared commit c7e51923 (15:11Z); GET /v1/features -> 200 {"features":[]}, /v1/features/nonexistent -> 404 feature_not_found; bundle host pid 39863 unchanged, serves M61-M63 markers; iphone-15-pro online; m52-ts clean on main, no ken-code/feature-*; job 94f7e227 still waiting for approval, job state counts unchanged.
- M64-AC1 (re-check after M63a-M63c, NOT READY): .harness/evidence/M64/readiness-T4.md (Verdict: NOT READY - com.harness.server pid 27960, started 2026-10-27T17:59:58Z, predates c815700c M63a T1, which changes running code: server/src/jobs/jobs.ts:1333 delete-dead filter `&& !j.feature`, FR110; 0ccba4b9 is test-only; no shared/ commit after c7e51923), readiness-T4-server.log/.exit (m51-readiness.sh exit 1, started-after-head only), bundle-check-T4.log (bundle host pid 39863 runs 2 unchanged, builds from disk, serves M63b/M63c markers jobs-tab-features, jobs-tab-jobs, feature-card-toggle-, feature-card-open-, Open feature, Pick a project to start a feature), jobs-T4.json (60 jobs: 57 ready_for_sign_off, 2 approved, 1 waiting_for_you = 94f7e227 waiting_for approval; nothing running/queued/interrupted), features-T4.json ({"features":[]}); iphone-15-pro online; m52-ts clean on main, no ken-code/feature-*; Ollama has aratan/qwen3.7-abliterated-35b-q4 loaded (recorded only). Verifier .harness/evidence/M64-T4-verifier.log (bundle grep counts recorded by worker, not re-fetched).
- M64-AC1 (READY after the second owner-OK'd restart): owner OK 2026-10-28 "Restart it (Recommended)"; .harness/evidence/M64/readiness-T5.md (Verdict: READY), readiness-T5-server.log (m51-readiness.sh exit 0, 0 failures), bundle-check-T5.log, jobs-after-restart-T5.json; verifier .harness/evidence/M64-T5-verifier.log. `launchctl kickstart -k gui/$(id -u)/com.harness.server` exit 0 at 2026-10-28T06:34:51Z, pid 27960 -> 19459 (runs 27 -> 28), started after c815700c (M63a, 2026-10-27T21:23:19Z) and the last server/shared commit 0ccba4b9 (test-only, 05:16:26Z); GET /v1/features 200 {"features":[]}, /v1/jobs and /v1/projects 200; 60 jobs, counts unchanged vs jobs-T4.json, job 94f7e227 still waiting for approval, none interrupted; bundle host pid 39863 runs 2 unchanged, serves M63b/M63c markers (jobs-tab-features, jobs-tab-jobs, feature-card-toggle-, feature-card-open-, Open feature, Pick a project to start a feature: 1 each), no mobile commit after aea7f04e; iphone-15-pro online; m52-ts clean on main, no ken-code/feature-*.
- Tasks: T0 archive M62 detail (Cheap/haiku, BOUNDED_LOW_RISK), attempt 1 PASS, dee82f3c. T1 readiness (Mid/sonnet, ORDINARY_IMPLEMENTATION: read-only live-environment readiness, not settled by one command), attempt 3 PASS, verdict NOT READY; verifier strict FAIL only on the readiness script's exit 1, which is the staleness itself. T2 one restart + readiness re-check (Mid/sonnet, ORDINARY_IMPLEMENTATION), attempt 3 PASS, verdict READY, verifier PASS, 20e886ac. T3 archive M63b detail (Cheap/haiku, BOUNDED_LOW_RISK), attempt 1 PASS (orchestrator diff check IDENTICAL), 92e8c6b4. T4 readiness re-check after M63a-M63c (Mid/sonnet, ORDINARY_IMPLEMENTATION), attempt 3 PASS, verdict NOT READY, verifier PASS, faddb586. T5 one restart (M63a) + readiness re-check (Mid/sonnet, ORDINARY_IMPLEMENTATION), attempt 3 PASS, verdict READY, verifier PASS.
- M64-AC1 (re-check after M63d/M63e, READY, no restart): .harness/evidence/M64/readiness-T7.md (Verdict: READY), readiness-T7-server.log/.exit (m51-readiness.sh exit 1 on started-after-head only: HEAD d0755b08 is a mobile commit; judged by server/shared commit times), bundle-check-T7.log, jobs-T7.json, features-T7.json; verifier .harness/evidence/M64-T7-verifier.log (PASS). com.harness.server pid 19459 runs 28 started 2026-10-28T06:34:51Z, after the last server/shared commit 0ccba4b9 (05:16:26Z), none since; GET /v1/features, /v1/jobs, /v1/projects 200; 60 jobs, counts unchanged vs T5, nothing running/queued/interrupted, 94f7e227 waiting_for approval; token 0 in saved JSON; bundle host pid 39863 runs 2 unchanged, last mobile commit c930db8d, served bundle holds new M63d/M63e markers (jobs-tab-bar, feature-card-arrow-, feature-card-hint-, feature-card-request-, feature-card-status-row-, "Tap to hide its jobs" 1 each, "Tap to show its" 2) and the six T5 markers; iphone-15-pro online; m52-ts clean on main, no ken-code/feature-*; Phone labels with file:line re-read from source.
- Tasks (2026-10-28, sixth phase): T6 archive M63d detail (Cheap/haiku, BOUNDED_LOW_RISK), attempt 1 PASS (orchestrator cmp IDENTICAL; Owns line kept in place to match M63c shape), 3c59e478. T7 read-only readiness re-check after M63d/M63e, no restart (Mid/sonnet, ORDINARY_IMPLEMENTATION: live-environment readiness not settled by one command), attempt 3 PASS, verdict READY, verifier PASS.
- M64-AC1 (re-check after M63f/M63g, READY, no restart): .harness/evidence/M64/readiness-T8.md (Verdict: READY), readiness-T8-server.log/.exit (m51-readiness.sh exit 1 on started-after-head only: HEAD is a later mobile/.harness commit; judged by server/shared commit times), bundle-check-T8.log, jobs-T8.json, features-T8.json; verifier .harness/evidence/M64-T8-verifier.log (PASS). com.harness.server pid 19459 runs 28 started 2026-10-28T06:34:51Z, after the last server/shared commit 0ccba4b9 (05:16:26Z), none since (M63f/M63g mobile only); GET /v1/features, /v1/jobs, /v1/projects 200; 60 jobs, jobs-T8.json byte-identical to jobs-T7.json, nothing running/queued/interrupted, 94f7e227 waiting_for approval; token 0 in saved JSON; bundle host pid 39863 runs 2 unchanged, last mobile commit d38f0755, served bundle holds new M63f/M63g markers (projectFromJobsParam 4, `Delete all dead jobs in ${project}` 1, `Jobs is only ever opened for one project` 1, `maxWidth: 220` 1, `FR111 (M63f)` 1) and none of the removed ones (filterRow, NEW_JOB_PICK_PROJECT_MESSAGE, NEW_FEATURE_PICK_PROJECT_MESSAGE, "Pick a project to start a feature", "Pick a project to start a job", JOBS_ITEM, jobs-entry, feature-card-project-, projectLabel, "No features yet.", "No single jobs yet.": 0 each), plus the seven T7 markers; iphone-15-pro online; m52-ts clean on main, no ken-code/feature-*; Phone labels with file:line re-read from source (heading "m52-ts" from app/jobs.tsx:236-245 headerTitle; menu Projects/Models/Settings).
- Tasks (2026-10-28, seventh phase): T8 read-only readiness re-check after M63f/M63g, no restart (Mid/sonnet, ORDINARY_IMPLEMENTATION: live-environment readiness not settled by one command), attempt 3 PASS, verdict READY, verifier PASS. T9 archive M63f detail (Cheap/haiku, BOUNDED_LOW_RISK), attempt 1 PASS (orchestrator cmp IDENTICAL, 2510 -> 2460 lines), 4a98674f.
- M64-AC1 (owner OK for the third restart): 2026-10-28 "Yes, restart it (Recommended)", one restart of com.harness.server only (pid 19459 predates FR112-FR114).
- M64-AC1 (READY after the third owner-OK'd restart): owner OK 2026-10-28 "Yes, restart it (Recommended)"; .harness/evidence/M64/readiness-T11.md (Verdict: READY), readiness-T11-server.log/.exit (m51-readiness.sh exit 0, failures 0), bundle-check-T11.log, jobs-T11-before.json, jobs-T11-after.json, features-T11-before.json, features-T11-after.json; verifier .harness/evidence/M64-T11-verifier.log (PASS). Pre-check: com.harness.server pid 19459 runs 28 started 06:34:51Z, before the newest server/shared commit 21b10765 (17:13:32Z) - stale; nothing running/queued/interrupted. `launchctl kickstart -k gui/$(id -u)/com.harness.server` exit 0 at 2026-10-28T19:32:58Z, run once, pid 19459 -> 40011 (runs 28 -> 29), started after 21b10765; GET /v1/features, /v1/jobs, /v1/projects 200; jobs and features before/after byte-identical (60 jobs, 94f7e227 waiting_for approval; features 45b340bf test-frontend and afee12a6 test-frontend-2 both waiting_for_plan_approval, untouched); token 0 in saved JSON; FR114 at runtime: no KEN_CODE_KITS_DIR in the server's launchd environment or plist, kits/typescript at HEAD holds only tools/config/placeholders (no greet sample); bundle host pid 39863 runs 2 unchanged, last mobile commit abe31553, served bundle holds the M63l markers (featureJobChecks 3, planJobChecks 3, feature-plan-job-${j.number}-check- 1, feature-job-${r.number}-check- 1, check_jobs 8) and nine T8 markers >=1; iphone-15-pro online; Phone labels with file:line incl. project creation and per-job checks (verifier: line drift only).
- Tasks (2026-10-28, eighth phase): T10 archive M63k detail (Cheap/haiku, BOUNDED_LOW_RISK), attempt 1 PASS (orchestrator cmp IDENTICAL, 2592 -> 2548 lines), dc468444. T11 readiness pre-check + ONE owner-OK'd restart + readiness re-check + phone labels (Mid/sonnet, ORDINARY_IMPLEMENTATION: live restart and readiness not settled by one command), attempt 3 PASS, verdict READY, verifier PASS.
- M64-AC1 (re-check after M63m-M63t, NOT READY, no restart - owner 2026-10-29 "Check first, don't restart"): .harness/evidence/M64/readiness-T13.md (Verdict: NOT READY — server stale: pid 40011 started 2026-10-28T19:32:58Z, before 19 server/shared commits, newest 7356682b 2026-10-29T10:18:36Z; not restarted), readiness-T13-server.log/.exit (m51-readiness.sh exit 1, failures 1 = started-after-head only), bundle-check-T13.log, jobs-T13.json, features-T13.json, feature-4327e359-T13.json; verifier .harness/evidence/M64-T13-verifier.log (PASS). com.harness.server pid 40011 runs 29, first newer server/shared commit 9c6a401a (2026-10-28T21:23:05Z); GET /v1/features, /v1/jobs, /v1/projects 200 but the M63r routes GET /v1/features/4327e359.../live and /commentary 404 (defined featureRoutes.ts:289, :306). Running work: NOTHING running, queued, asking, planning or interrupted - 60 jobs (approved 2, ready_for_sign_off 57, waiting_for_you 1 = 94f7e227 waiting approval), jq-identical to jobs-T11-after.json; features 4327e359 paused, 45b340bf and afee12a6 waiting_for_plan_approval. Feature 4327e359 (test-frontend-3): paused, pause_reason checks form 3 times, no pause_choices on the running server or on disk; choices are written once at server start-up (featureRoutes.ts:222-228 -> featureLegacyPause.ts:44-51), step checks_fixup -> try again (suggested), carry on, stop. Bundle host pid 39863 runs 2 unchanged, last mobile commit b037878b; served bundle holds new M63s/M63t markers (feature-progress-popup, feature-progress-close, feature-state-button, feature-card-state-button-, feature-plan-no-check-, feature-job-no-check-, feature-question-position, "Writing the missing checks failed", "the tidy-up passed every check": 1 each) and T11 markers; iphone-15-pro online; kits/typescript no greet files; no KEN_CODE_KITS_DIR; Ollama qwen3.8:27b loaded (record only). Token 0 in saved JSON.
- Tasks (2026-10-29, ninth phase): T12 archive M63s detail (Cheap/haiku, BOUNDED_LOW_RISK), attempt 1 PASS (orchestrator cmp IDENTICAL, 2731 -> 2687 lines), 61d5c863. T13 read-only readiness re-check after M63m-M63t, no restart (Mid/sonnet, ORDINARY_IMPLEMENTATION: live-environment readiness not settled by one command), attempt 3 PASS, verdict NOT READY (server stale), verifier PASS.
- M64-AC1 (READY after the fourth owner-OK'd restart): owner OK 2026-10-29 "Yes, restart it (Recommended)"; .harness/evidence/M64/readiness-T14.md (Verdict: READY), readiness-T14-server.log/.exit (m51-readiness.sh exit 0, failures 0), bundle-check-T14.log, jobs-T14-before.json, jobs-T14-after.json, features-T14-before.json, features-T14-after.json, feature-4327e359-T14.json; verifier .harness/evidence/M64-T14-verifier.log (PASS). Pre-check: pid 40011 runs 29 stale (started 2026-10-28T19:32:58Z, before 7356682b 2026-10-29T10:18:36Z); nothing running, queued, asking, planning or interrupted. `launchctl kickstart -k gui/$(id -u)/com.harness.server` exit 0 at 2026-10-29T13:55:38Z, run once, pid 40011 -> 45186 (runs 29 -> 30), started after 7356682b (ps lstart 13:55:38). GET /v1/features, /v1/jobs, /v1/projects 200; GET /v1/features/4327e359-279f-42b4-a746-cb91ac6dedb1/live 200 (kind waiting, "Waiting for you") and /commentary 200. Jobs before/after jq-identical (60: approved 2, ready_for_sign_off 57, waiting_for_you 1 = 94f7e227 waiting approval); features jq diff only 4327e359 gaining pause_choices ["try_again","carry_on","stop"], pause_step checks_fixup, pause_suggested try_again, updated_at; 45b340bf and afee12a6 unchanged. Bundle host pid 39863 runs 2 unchanged (not restarted), last mobile commit b037878b, manifest and bundle 200, M63s/M63t markers >=1; iphone-15-pro online; no KEN_CODE_KITS_DIR, kits/typescript no greet files; Ollama qwen3.8:27b loaded (record only); token 0 in saved files. Step list check: every label in the 2026-10-29 step list MATCHES source at HEAD (verifier spot-checked step 0: featureFinish.ts:48-49, :68, feature/[id].tsx:175/:519, featureScreen.ts:84); step list unchanged. Method note: foreground `sleep 5` refused by a hook; first GET /v1/state already 200.
- Tasks (2026-10-29, tenth phase): T14 pre-check + ONE owner-OK'd restart + readiness re-check + step list check (Mid/sonnet, ORDINARY_IMPLEMENTATION: live restart and readiness not settled by one command), attempt 3 PASS, verdict READY, verifier PASS.
- M64-AC1 (READY after the fifth owner-OK'd restart): owner OK 2026-10-30 "Restart it once (Recommended)"; .harness/evidence/M64/readiness-T16.md (Verdict: READY; Sample code: NONE), readiness-T16-server.log/.exit (m51-readiness.sh exit 0, failures 0), bundle-check-T16.log, jobs-T16-before.json, jobs-T16-after.json, features-T16-before.json, features-T16-after.json, feature-a32f6a77-T16.json, feature-4327e359-T16.json; verifier .harness/evidence/M64-T16-verifier.log (PASS). Pre-check: pid 45186 runs 30 stale (started 2026-10-29T13:55:38Z, before newest server/shared commit 21f59c1f 2026-10-29T23:01:15Z); nothing running, queued, asking, planning or checking (60 jobs: approved 2, ready_for_sign_off 57, waiting_for_you 1 = 94f7e227; the 2 approved jobs d87a1ed7/763cdd49 are the same two counted at T4-T14 and did not start after this or earlier restarts). `launchctl kickstart -k gui/$(id -u)/com.harness.server` exit 0 at 2026-10-30T06:42:44Z, run once, pid 45186 -> 76503 (runs 30 -> 31), started after 21f59c1f. GET /v1/features, /v1/jobs, /v1/projects, /v1/features/a32f6a77-652d-43e8-be72-eec27b24617f and its /live and /commentary 200. Jobs and features before/after cmp IDENTICAL. a32f6a77 (test-frontend-4): state paused, pause_step checks_fixup, pause_choices ["try_again","carry_on","stop"], pause_suggested try_again, pause_reason "The checks fix-up (feature checks for jobs 1, 2, 3 and 4) did not fit the expected form 3 times: job 3 has no feature check."; no job_list, but checks_fixup holds the 4 jobs with missing [1,2,3,4], so Try again runs runFeatureChecksFixUp (featureRoutes.ts:535-556 -> featurePlan.ts:572, :478-545) with the M63u fresh writer over checks_fixup.jobs (verifier-confirmed from code, not run). 4327e359 (test-frontend-3) still paused (step 0 not done). 45b340bf, afee12a6 waiting_for_plan_approval. test-frontend-4 (/Users/ryankenny/Projects/ken-code/test-frontend-4): one commit be1982d "Initial commit from the TypeScript starter kit", only main, clean, kit placeholders only - Sample code: NONE, no ken-code/feature-* branch. Bundle host pid 39863 runs 2 unchanged, last mobile commit b037878b, manifest/bundle 200, markers >=1; iphone-15-pro online; no KEN_CODE_KITS_DIR, kits/typescript no greet files; Ollama qwen3.8:27b loaded (record only); token 0.
- Tasks (2026-10-30, eleventh phase): T15 archive M63v detail (Cheap/haiku, BOUNDED_LOW_RISK), attempt 1 PASS (orchestrator cmp IDENTICAL, 2857 -> 2780 lines), efa88005. T16 pre-check + ONE owner-OK'd restart + readiness re-check + test-frontend-4 sample-code check + step list check (Mid/sonnet, ORDINARY_IMPLEMENTATION: live restart and readiness not settled by one command), attempt 3 PASS, verdict READY, verifier PASS.
- M64-AC1 (re-check after M63x-M63zb, NOT READY, no restart): .harness/evidence/M64/readiness-T18.md (Verdict: NOT READY — server stale, restart needed (pid 76503 started 2026-10-30T06:42:44Z, before server/shared commits up to 340c28b6 12:45:10Z); nothing running or queued would block a restart), readiness-T18-server.log/.exit (m51-readiness.sh exit 1, started-after-head only), bundle-check-T18.log, jobs-T18.json, features-T18.json, feature-a32f6a77-T18.json, job-86c0f29e-T18.json; verifier .harness/evidence/M64-T18-verifier.log (PASS). Six server/shared commits after the process start (17484931, 6fbf87ca, c382c927, c4de3a4d, dfd3791d, 340c28b6); running server lacks M63y job fields actions/work_started (server/src/http/jobRoutes.ts:55-56). 61 jobs: approved 2, ready_for_sign_off 57, waiting_for_you 1 (94f7e227), stuck 1 (86c0f29e: worktree null, stuck.reason "The model gave no usable scenario proposal in 3 attempts."); nothing running/queued/asking/planning/checking/interrupted. a32f6a77: paused, pause_step job, pause_reason "Job 1 (Scaffold the Vite + Tailwind entry point) is stuck: The model gave no usable scenario proposal in 3 attempts.", pause_choices [try_again, replan, stop], pause_suggested try_again; /live and /commentary 200. Try again at pause_step job (featureRoutes.ts:543, :558-562 -> featureJobs.ts:302-310 retryFeatureJob -> makeJobOf :308) makes a NEW job 1, old 86c0f29e stays stuck; the note goes only to the new job (featureJobs.ts:94, jobs.ts:765). 4327e359 still paused (checks_fixup); afee12a6 stopped 06:55:49Z; 45b340bf waiting_for_plan_approval. Bundle host 39863 runs 2 unchanged, last mobile commit 3567f15b, serves M63y-M63zb markers (feature-try-again-note, feature-card-arrow-, Hide jobs/Show jobs, job-feature-link, "got stuck before its work started", automaticallyAdjustKeyboardInsets 7, feature-progress-live) and 0 of the removed ones ("Open feature ›", feature-card-open-, feature-card-toggle-, feature-progress-commentary, "Tap to show its"). iphone-15-pro in Tailscale (no offline marker). test-frontend-4: one commit be1982d, clean, src/.gitkeep only - Sample code: NONE; branch ken-code/feature-a32f6a77-652d-43e8-be72-eec27b24617f exists with 0 commits beyond main. Ollama qwen3-coder-next:latest loaded (record only).
- Tasks (2026-10-30, twelfth phase): T17 archive M63z and M63za detail (Cheap/haiku, BOUNDED_LOW_RISK), attempt 1 PASS (orchestrator cmp IDENTICAL, 2971 -> 2859 lines), 35f7a7d1. T18 read-only readiness re-check, no restart (Mid/sonnet, ORDINARY_IMPLEMENTATION), attempt 3 INTERRUPTED (turn limit, captures persisted) -> continuation with .harness/tasks/M64-T18-handoff-1.md (step list moved to T19) PASS, verdict NOT READY (server stale), verifier PASS, fe1d57a0. T19 phone step list (Mid/sonnet, ORDINARY_IMPLEMENTATION), attempt 3 INTERRUPTED (turn limit; .harness/evidence/M64/step-list-T19.md persisted, 151 lines); verifier FAIL on label sources only (2 rows cite render lines, 5 quoted labels missing; everything else holds) - OPEN, continue at Mid with .harness/tasks/M64-T19-handoff-1.md.
- M64-AC1 (READY after the sixth owner-OK'd restart): owner OK 2026-10-30 "Restart it once (Recommended)"; .harness/evidence/M64/readiness-T20.md (Verdict: READY; Sample code: NONE), readiness-T20-server.log/.exit (m51-readiness.sh exit 0, failures 0), bundle-check-T20.log, jobs-T20-before.json, jobs-T20-after.json, features-T20-before.json, features-T20-after.json, feature-a32f6a77-T20.json, job-86c0f29e-T20.json; verifier .harness/evidence/M64-T20-verifier.log (PASS). Pre-check: pid 76503 runs 31 started 06:42:44Z, stale vs 340c28b6 (12:45:10Z); 61 jobs (approved 2, ready_for_sign_off 57, stuck 1 = 86c0f29e, waiting_for_you 1 = 94f7e227), nothing running/queued/asking/planning/checking/interrupted. `launchctl kickstart -k gui/$(id -u)/com.harness.server` once, exit 0, 2026-10-30T14:33:23Z, pid 76503 -> 95088 (runs 31 -> 32), started after 340c28b6. Routes 200 incl. a32f6a77 /live, /commentary and job 86c0f29e (now with actions {delete:true, others false} and work_started false). Features before/after byte-identical; jobs identical except every job gained actions/work_started. a32f6a77: paused, pause_step job, pause_choices [try_again, replan, stop], pause_suggested try_again; 4327e359: paused, pause_step checks_fixup. Bundle host pid 39863 runs 2 unchanged, manifest and bundle 200 (4204271 bytes), M63x-M63zb markers >=1, removed markers 0; iphone-15-pro listed in Tailscale (no offline marker); Ollama qwen3-coder-next:latest loaded (record only).
- Tasks (2026-10-30, thirteenth phase): T19 phone step list (Mid/sonnet, ORDINARY_IMPLEMENTATION): attempt 3 INTERRUPTED -> continuation 1 (.harness/tasks/M64-T19-handoff-1.md) FAIL (verifier-2: 'job 1 of 4' row mis-cited) -> Top/opus attempt 4 (Escalated: tier; .harness/tasks/M64-T19-attempt-4.md) PASS, verifier .harness/evidence/M64-T19-verifier-3.log PASS, 362e1c6e. T20 pre-check + ONE owner-OK'd restart + readiness re-check (Mid/sonnet, ORDINARY_IMPLEMENTATION: live restart and readiness not settled by one command), attempt 3 PASS, verdict READY, verifier PASS, 64c54493.
- M64-AC1 (re-check after M63zc-M63zd, no restart): .harness/evidence/M64/readiness-T22.md (Verdict: NOT READY - iPhone offline in Tailscale at check time, and 4327e359 is running; server and bundle host fresh, no restart needed; Sample code: NONE), readiness-T22-server.log/.exit (m51-readiness.sh exit 1, only FAIL started-after-head, which compares with HEAD; newest server/shared commit 340c28b6 12:45:10Z is older than the pid 95088 start 2026-10-30T14:33:23Z, so FRESH), bundle-check-T22.log (bundle host pid 39863 runs 2 not restarted; bundle 200, FR129 markers #6D28D9 1, #C4B5FD 1, "CHECKS · " 3, PASSED 2, job-signoff 1, signoff-approve 1, checks-label 2; removed "Checks:" 0), jobs-T22.json, features-T22.json, feature-a32f6a77-T22.json (these three are the verifier's GET snapshots of the same endpoints at 08:42:02Z, which overwrote the worker's by mistake); verifier .harness/evidence/M64-T22-verifier.log. 62 jobs: approved 2, ready_for_sign_off 57, stuck 1, waiting_for_you 2 (94f7e227, new c987393d-e855-4717-9ac3-35ed700f8f95 of 4327e359); nothing running/queued. Since T20: 4327e359 paused -> running (pause_decisions try_again on checks_fixup 2026-10-30T16:10:56Z, plan_approved_at 16:14:41Z, progress "job 1 of 4"); a32f6a77 unchanged (paused, pause_step job, pause_choices [try_again, replan, stop], pause_suggested try_again). iPhone: "100.107.223.61 iphone-15-pro ryandkenny1@ iOS offline, last seen 1m ago".
- Tasks (2026-11-03, fourteenth phase): T21 archive M63zc detail (Cheap/haiku, BOUNDED_LOW_RISK), attempt 1 PASS (orchestrator cmp IDENTICAL, 3015 -> 2951 lines), fd148751. T22 read-only readiness re-check, no restart (Mid/sonnet, ORDINARY_IMPLEMENTATION), attempt 3 PASS, verdict NOT READY (phone offline, 4327e359 running; Mac needs no restart), verifier confirmed every claim (its FAIL is its own overwrite of three snapshot files), 87183b9b. T23 step list re-check for FR129 (Mid/sonnet, ORDINARY_IMPLEMENTATION), attempt 3 FAIL (verifier: step text correct, 7 Label sources rows cite render sites, 1 off by one); edit saved unaccepted as .harness/evidence/M64-T23-attempt3.patch - OPEN, next Top/opus attempt 4 (.harness/tasks/M64-T23-attempt-4.md), which also rewrites step 0 per the owner's answer.
- M64-AC2 (stuck-feature part, 4327e359): owner decision 2026-11-03 "Stop it (Recommended)" - paused-choices/pop-up check NOT observed live (try again already used 2026-10-30T16:10:56Z, readiness-T22), counted as done on the owner's word; the stop itself with a screenshot remains for the phone session (step 0).
- Tasks (2026-11-03, fifteenth phase): owner decision recorded 04d37d8f. T23 phone step list for FR129 + step 0 rewrite (stop 4327e359) + Tailscale line: Top/opus attempt 4 (Escalated: tier; .harness/tasks/M64-T23-attempt-4.md) FAIL - worker PASS (.harness/evidence/M64-T23-attempt4-worker.log), verifier FAIL on 2 Label sources rows (.harness/evidence/M64-T23-verifier-2.log); step text and step 0 confirmed against source; edit saved unaccepted as .harness/evidence/M64-T23-attempt4.patch. Ladder exhausted -> BLOCKED.
- Tasks (2026-11-03, sixteenth phase): owner decision "Fix the two notes first (Recommended)" recorded. T24 apply T23 attempt-4 step list + correct Label sources references (Cheap/haiku, BOUNDED_LOW_RISK, .harness/tasks/M64-T24.md): attempt 1 PASS, verifier PASS (.harness/evidence/M64-T24-verifier.log; patched-base diff = 4 reference hunks at lines 77, 154, 155, 158, no step line changed; stepKeywords.ts :27-28/:29-30/:31-32/:33-34 and :34, jobsScreen.ts:236, featureFinish.ts:96 confirmed at HEAD; "Feature branch:" rows already cited featureFinish.ts:96, unchanged), 9f0693b2. M64-AC2 preparation: .harness/evidence/M64/step-list-T19.md is final for the session (step 0 stops 4327e359; Tailscale line; FR129 check layout).
- M64-AC2 (owner phone session 2026-11-04, phone clock 15:34-15:36, IN PROGRESS): 7 owner screenshots copied (sha256 identical to the uploads) to .harness/evidence/M64/owner-session-2026-11-04/ (01-1534-tf3-feature-running-job1of4-stop-button-checks2.png, 02-1534-tf3-feature-running-before-stop.png, 03-1534-tf3-feature-stopped-job1-thrown-away.png, 04-1535-tf4-features-tab-paused-job1-stuck.png, 05-1535-tf4-feature-after-try-again-running-but-job1-row-stuck.png, 06-1536-tf4-job1-screen-stuck-scenario-proposal-error.png, 07-1536-tf4-live-popup-rewriting-job1-request.png). Step 0 DONE by the owner: feature 4327e359 in test-frontend-3 stopped with 'Stop the feature'; screen shows 'Stopped', job 1 'Thrown away' (03); owner verbatim: "Test job 3 looks okay." (the owner calls the projects 'test job 3/4'). Step 1 in progress: owner tapped Try again on a32f6a77 in test-frontend-4 ("Test job 4 I've pressed rerun"); pause_decisions newest try_again at 2026-11-04T15:35:19.260Z. Read-only snapshot M64-T25 (.harness/evidence/M64/owner-session-2026-11-04/snapshot-a32f6a77.md, verifier PASS .harness/evidence/M64-T25-verifier.log): at 15:45:49Z feature state running, progress 'job 1 of 4', pause fields null; job_requests[1] rewritten 15:36:32Z into NEW job 7803dada-bd6d-4dfe-9c56-15fdcb1ba878 (scenario proposed 15:37:11Z, approved 15:42:52Z, worktree created, step-file checks passed attempt 1 15:45:02Z), state running, stage checking, not stuck; at 15:47:18Z (verifier) still running/checking. Old job 86c0f29e still 'stuck' (scenario_proposal), unchanged - it is what the phone's job row and job screen still show (05, 06).
- Tasks (2026-11-04, seventeenth phase, recording only): T25 read-only snapshot of a32f6a77 (Cheap/haiku, BOUNDED_LOW_RISK, .harness/tasks/M64-T25.md), attempt 1 PASS, verifier PASS (.harness/evidence/M64-T25-verifier.log; Differences-vs-T22 before-values not independently re-read by the verifier).
- M64-AC2 (owner phone session 2026-11-04 continued, phone clock 16:06, IN PROGRESS): owner screenshot copied (sha256 3b35803f... identical to the upload) to .harness/evidence/M64/owner-session-2026-11-04/08-1606-tf4-new-job1-stuck-step-definition-review.png: new job 1 (7803dada) in test-frontend-4 'Stuck', 'Checking the project', 15m 42s, 'Stuck: step_definition_review is failing' - reviewer: the step definition for 'the development server is started and the browser navigates to the local address' imports startDevServer from ../../src/dev-server.ts, which does not exist and is not part of the approved change; 'What was tried: attempt 1: step-definition review failed - ...'. Owner verbatim: "This step is now stuck and failing". Per AC105 (a failed step is recorded and brought to the owner, not repeated until it passes) the harness brought it to the owner with options "Try again, with a note (Recommended)" (suggested note: "Don't use any helper file that isn't in the plan. Start the dev server directly in the test."), "Stop the test here", "Try again, no note"; owner chose verbatim: "Try again, no note". Read-only snapshot M64-T26 (.harness/evidence/M64/owner-session-2026-11-04/snapshot-a32f6a77-T26.md, verifier PASS .harness/evidence/M64-T26-verifier.log): at 16:11:41Z feature state running, progress 'job 1 of 4', pause_step/pause_reason/pause_choices/pause_suggested all null (no try again offered); pause_decisions 5, newest {"at": "2026-11-04T16:09:24.997Z", "step": "job", "choice": "try_again", "reason": "Job 1 (Scaffold the Vite + Tailwind entry point) is stuck: The step definitions failed their checks 4 times; the last failure was the step-definition review."}; job 7803dada state stuck since 15:52:14.548Z (failing_check step_definition_review, 4 steps tried); NEW job 0bbe98be-c7b8-40e0-a3d3-965b3aecba90 created 16:11:37.735Z, state clarifying; old 86c0f29e unchanged. Verifier fresh GET 16:13:16Z agrees. Not attributed by the server data: the 16:09:24Z try_again carries no note marker in the quoted fields and was not made by the harness (GET only); it is consistent with the owner having already tapped 'Try again' with no note - to be confirmed with the owner.
- M64-AC2 (owner phone session 2026-11-04 continued, phone clock 16:15, IN PROGRESS): owner screenshot copied (sha256 956a742a... identical to the upload) to .harness/evidence/M64/owner-session-2026-11-04/09-1615-tf4-feature-screen-job1-listed-per-try.png: the test-frontend-4 feature screen lists 'Job 1: Scaffold the Vite + Tailwind entry point — Stuck' and below it another 'Job 1: Scaffold the Vite + Tailwind entry point — In progress', each with its own CHECKS · 1 box. Owner confirmed the 16:09 try again was theirs, verbatim: "Trying again now if this fails we'll need to make this more robust" (attributes the 16:09:24Z try_again recorded in M64-T26). Recording only: nothing on the live Mac changed, no restart, no POST/PUT/DELETE, no lookups.
- M64-AC2 (owner phone session 2026-11-04 continued, phone clock 16:19, IN PROGRESS): owner screenshot copied (sha256 53126fa8... identical to the upload) to .harness/evidence/M64/owner-session-2026-11-04/10-1619-tf4-job1-try3-check-these-scenarios.png: the current try of job 1 (expected to be job 0bbe98be; not confirmed by lookup) shows 'Waiting for you', 7m 41s, 'Check these scenarios' with 'Scenario: Scaffolded project boots and renders a blank page — new' and its Given/When/Then each badged 'new' - the same check text as the job 1 check shown at 15:35 (screenshot 05-1535-tf4-feature-after-try-again-running-but-job1-row-stuck.png) - plus Approve / Reject / Delete job. Owner approved the checks at about 16:19-16:20 phone time ("Okay and approve tapped"). Recording only: nothing on the live Mac changed, no restart, no POST/PUT/DELETE, no lookups.
- M64-AC2 (owner phone session 2026-11-04 continued, phone clock 16:42, STOPPED at job 1): owner verbatim: "Failed again on retry". Owner screenshot copied (sha256 97d9438b... identical to the upload) to .harness/evidence/M64/owner-session-2026-11-04/11-1642-tf4-job1-failed-again-attempts.png: a test-frontend-4 job-1 screen listing attempt 1 step-definition review failed (Given step reads vite.config.ts via this.context.fs and swallows ENOENT); attempt 2 step-definition review failed (Given step is a no-op setting a placeholder true); attempt 3 typecheck failed (bun run typecheck, exit 2); attempt 4 step-definition review failed (imports startDevServer from ../../src/dev-server.ts, which does not exist and is not in the approved change). Read-only snapshot M64-T27 (.harness/evidence/M64/owner-session-2026-11-04/snapshot-a32f6a77-T27.md, verifier PASS .harness/evidence/M64-T27-verifier.log, fresh verifier GET 16:45:13Z agrees): at 16:43:47Z the CURRENT try of job 1, job 0bbe98be, is stuck (state stuck, stage checking, failing_check step_file_checks, reason "The step definitions failed their checks 4 times; the last failure was the typecheck.", updated 16:26:58.694Z); its attempts: 1 typecheck failed (bun run typecheck, exit 2); 2 step-definition review failed (When step imports a non-existent module './dev-server-wrapper.ts', stub); 3 lint failed (bun run lint, exit 1); 4 typecheck failed (bun run typecheck, exit 2). The four attempts on the 16:42 screen match the OLD try 7803dada (stuck since 15:52:14.548Z at step_definition_review), not 0bbe98be: the owner was looking at the old try's screen, and the current try had also failed, about 16 minutes earlier. Feature a32f6a77: state paused since 16:26:58.720Z, progress 'job 1 of 4', pause_step job, pause_reason "Job 1 (Scaffold the Vite + Tailwind entry point) is stuck: The step definitions failed their checks 4 times; the last failure was the typecheck.", pause_choices ["try_again", "replan", "stop"], pause_suggested try_again; pause_decisions count 5 (newest still the 16:09:24.997Z try_again; this pause is unanswered); /live 'Waiting for you'. No job newer than 0bbe98be; 86c0f29e unchanged. Per the owner's recorded intent at 16:09 ("Trying again now if this fails we'll need to make this more robust"), the live test stops here; the feature is left paused on the Mac as it is (nothing stopped, skipped or retried by the harness; not root-caused). Recording plus GET only: nothing on the live Mac changed, no restart, no POST/PUT/DELETE.
- Tasks (2026-11-04, eighteenth phase, recording only): T26 read-only snapshot of a32f6a77 after job 7803dada stuck (Cheap/haiku, BOUNDED_LOW_RISK, .harness/tasks/M64-T26.md), attempt 1 PASS, verifier PASS (.harness/evidence/M64-T26-verifier.log; snapshot md's own token count not written into it, verifier grep 0).
- Tasks (2026-11-04, twenty-first phase, recording plus one read-only lookup): T27 read-only snapshot of a32f6a77 after the owner's 'Failed again on retry' (Cheap/haiku, BOUNDED_LOW_RISK, .harness/tasks/M64-T27.md), attempt 1 PASS, verifier PASS (.harness/evidence/M64-T27-verifier.log; minor: some attempt texts in the snapshot md's side-by-side table are abbreviated with '...', full text in the saved job JSON).
- M64-AC1 (READY after the seventh owner-OK'd restart, 2026-11-05): owner OK "Restart it once (Recommended)"; .harness/evidence/M64/readiness-T28.md (Verdict: READY; Phone: ONLINE; Sample code: NONE), readiness-T28-server.log/.exit (m51-readiness.sh exit 0, failures 0), bundle-check-T28.log, jobs/features-T28-before/after.json, feature-a32f6a77-T28.json, job-0bbe98be-T28.json; verifier .harness/evidence/M64-T28-verifier.log; orchestrator re-check .harness/evidence/M64/T28-orchestrator-bundle-recheck.log. `launchctl kickstart -k gui/$(id -u)/com.harness.server` exit 0 at 2026-11-05T22:13:12Z, pid 95088 (runs 32) -> 54255 (runs 33), started after newest server/shared commit d8a49db3 20:30:37Z. Nothing was running or holding the queue before the restart (45b340bf waiting_for_plan_approval since 2026-10-28 counted as an owner wait). a32f6a77 still paused, pause_choices [try_again, replan, stop]. Bundle host pid 39863 not restarted; served FR129/M63ze/M63zh markers at 22:13Z; OPEN: full-bundle GETs from ~22:17Z time out (curl exit 28) while the manifest answers - re-probe before the phone session.
- Tasks (2026-11-05, twenty-fourth phase): T28 pre-check + ONE owner-OK'd restart + readiness re-check (Mid/sonnet, ORDINARY_IMPLEMENTATION), attempt 3 PASS; verifier BLOCKED on bundle GET timeouts only; orchestrator re-check of the worker's on-disk download confirmed the markers; accepted.
- M64-AC2 (preparation, 2026-11-05): owner phone step list rewritten for the redo by re-plan the rest on a32f6a77 - .harness/evidence/M64/step-list-T19.md (T29): step 0 not repeated (4327e359 stopped 2026-11-04), step 1 re-plan the rest (no typed note; plan screen 'The plan', 'Approve', 'Send back with this note'), step 2 plan check with stop rule, step 3 job checks with FR130-FR133 behaviours, D-Tabs card step kept (not recorded done); every label cited to exact source text at HEAD; verifier .harness/evidence/M64-T29-verifier-attempt4.log PASS (184/184 citations).
- Tasks (2026-11-05, twenty-fourth phase, cont.): T29 step list (Mid/sonnet, ORDINARY_IMPLEMENTATION) attempt 3 FAIL (verifier: wrong "never approved" fact, composed label rows, two wording points) -> Top/opus attempt 4 (Escalated: tier; .harness/tasks/M64-T29-attempt-4.md) PASS, verifier PASS.

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Dependency amended 2026-11-06 (requirements bd728997, FR134-FR138, AC105 amended): M64 stays BLOCKED and resumes only after M63zi-M63zm are DONE and the loop's end condition is met (all three test features passing one after another on the same code commit); fix milestones the loop's rounds add go before M64. M64-AC1 and M64-AC2 carry the amendment; the readiness check and step list are redone then.
- Size/shape: 3 criteria (run it); shape OK (live phone run). Signal IMPLEMENTATION_PLUS_LIVE_PROOF only, proof-only milestone as M52: not split.
- BLOCKED 2026-10-27 (Human Escalation Contract, RESOLVED by the owner's restart OK and M64-T2 READY):
  Problem: the Mac's server program was last started on 2026-10-25 and is running the code from before the whole feature work (M53-M60). The phone app already has the feature screens, but the server answers "not found" for features (GET /v1/features 404). The phone run cannot start until com.harness.server is restarted once, and a restart needs the owner's OK.
  Requirement/milestone affected: M64-AC1, AC105 ("with the owner's OK for any server restart and a read-only readiness check first"); M64-AC2 and M64-AC3 wait behind it.
  Attempts made: 1. M64-T1 read-only readiness check (.harness/evidence/M64/readiness.md): server stale (27 server/shared commits after its start, feature route 404), bundle host current, iPhone online, Mac idle. 2. Independent verifier re-probe confirmed the same (.harness/evidence/M64/T1-verifier.log). Nothing was restarted.
  Remaining issue: one restart of com.harness.server (launchctl kickstart -k gui/$(id -u)/com.harness.server), then a readiness re-check (M64-T2, expect GET /v1/features 200 {"features":[]}), then the owner's phone session.
  Recommended decision: OK the restart now. The Mac is idle: no job is running or holding the queue; the one job waiting for scenario approval (94f7e227 in m52-ts) is left as it is by the restart (recover() only interrupts running jobs and jobs waiting on a package, library step or task question). The bundle host needs no restart.
- BLOCKED 2026-10-27, second time (Human Escalation Contract):
  Problem: the Mac is ready (M64-T2 READY after the one authorised restart). The rest of M64 is a live run that only the owner can do, on their iPhone in Expo Go.
  Requirement/milestone affected: M64-AC2 (live feature run with screenshots), M64-AC3 (read-only branch check after it), AC105.
  Attempts made: 1. M64-T1 readiness NOT READY (server stale). 2. Owner OK for one restart; M64-T2 restarted com.harness.server once and re-checked: READY (.harness/evidence/M64/readiness-T2.md, verifier PASS).
  Remaining issue: the owner's phone session, steps 0-7 below.
  Recommended decision: run the phone session when convenient; the Mac is idle and needs nothing else. Screenshots go to .harness/evidence/M64/owner-session-2026-10-27/ (or the session's date).
- Phone steps for the owner, REWRITTEN 2026-10-28 for the Features|Jobs tabs (M63b-M63c; labels verbatim from .harness/evidence/M64/readiness-T4.md "Phone labels"), redo from step 0 (M64-AC2; Expo Go, app from ryans-mac-studio.tailc3648a.ts.net:8081; project m52-ts; screenshot each numbered step into .harness/evidence/M64/owner-session-<date>/). The earlier step list (2026-10-27, New feature under the Jobs filter) is superseded:
  0. Open Ken Code > Jobs. It opens on the "Features" tab (left; "Jobs" tab on the right). Pick m52-ts in the project chips (with "All" picked the form says "Pick a project to start a feature").
  1. Under "New feature", type a small 2-3 job feature in "What feature do you want?" (e.g. a small text-utilities module with two or three functions that build on each other) and tap "Ask for feature".
  2. Answer each feature question (tap an option, or type and "Send answer"; "That's enough, write the plan" ends questions early).
  3. On "The plan": check the job list and "Feature checks", then "Approve" (or send back with a note in "What should change?").
  4. Back on the Features tab the feature shows as a closed card (title, progress bar, state, "<n> of <m> checks pass"). Tap the card to open it: it shows "Job <n>: <title>" rows and an "Open feature ›" button. Screenshot the closed and the open card.
  5. For each job in turn (tap its "Job <n>" row on the open card, or on the feature screen via "Open feature ›"): answer its questions, approve its scenarios ("Check these scenarios" > Approve), allow or refuse any package request, and at "Ready for sign-off" tap Approve (the "Branch:" line shows). On the feature screen note "n of m feature checks pass".
  6. If the feature pauses: choose "Try again (suggested)", "Skip this job" or "Re-plan the rest" (screenshot the choice). Do not stop the feature unless you mean to end the run.
  7. When the feature screen shows "Feature done": screenshot the final checks, "Feature branch: ken-code/feature-<id>" and "Nothing was merged or pushed."
  8. Optional: tap the "Jobs" tab and screenshot that the feature's jobs are not listed there (single jobs only).
  9. If the feature cannot reach done, stop there and tell the harness; a failed step is recorded and brought back to you, not repeated. (Updated 2026-10-28 after M64-T5: the server now runs M63a, so "Delete all dead jobs" on the Jobs tab leaves feature jobs alone; there is no need to use it during this run.)
  After the session the next phase files the feature record (GET /v1/features/<id>) and runs the read-only branch check (M64-AC3).
- Owner OK 2026-10-27 for ONE restart of com.harness.server, answer verbatim: "Yes, restart it (Recommended)". BLOCKED lifted to IN_PROGRESS; restart + readiness re-check as M64-T2. Bundle host not to be restarted.
- [FIXED in M64-T2] readiness.md:15 wording "d6b449aa-equivalent" is inexact (last server/shared commit before the start is a5e39f27); "no Ollama call in flight" is inferred from no running job. Verdict unaffected.
- Ordering: Planned 2026-10-26 after requirements commit 21076d0b (FR100-FR108, AC100-AC105), plan closed on the owner's word 94ff665a. Order M53 (ask + hold, walking skeleton) -> M54 (questions) -> M55 (plan + approval + branch) -> M56 (shared slot + restart, before any feature job runs) -> M57 (jobs from the feature branch, done) -> M58 (handoff note + rewrite) -> M59 (feature checks + record) -> M60 (pauses and stop) -> M61-M63 (phone; M63 closes the batch with AC104) -> M64 (live, AC105). Server slices first, each demonstrable over HTTP, so the phone builds on settled routes; the riskiest server integration (jobs running from a feature branch, M57) comes before the deepening slices.
- 2026-10-27 owner phone session paused at step 0 (screenshot `.harness/evidence/M64/owner-session-2026-10-27/step0-jobs-screen-m52-ts.png`): the Jobs screen shows the New job and New feature forms stacked together, squeezing the list. Four layouts mocked up (https://claude.ai/artifact/VNVWA31yN9PrKU6yFnncSU); owner chose D, tabs, with these words: "I really like the feature tab, each individual job within it should be clickable for more info. Let's only have single jobs on the jobs tab. Features should be on the left and jobs on right". So: a Features tab (left) listing features as cards with job progress, checks passed and each of the feature's jobs tappable for its detail; a Jobs tab (right) listing only single (non-feature) jobs; each tab shows only its own new-item form (feature request on Features, job request on Jobs). Owner chose "Build first, then test (Recommended)": needs a roast-requirements round (amends FR89/FR90/FR98/FR99 Jobs-screen layout and FR104-area phone feature listing) in a fresh session, then implement, then this phone session redone from step 0. M64 stays BLOCKED until then; no feature was started, server state unchanged.
- 2026-10-27 owner refinement to the layout above: "The jobs under the feature should be hidden by default but when the feature is clicked these become visible". So on the Features tab each feature card starts collapsed (name, progress bar, status, checks passed); tapping the card expands it to show its jobs, each tappable for that job's detail; tapping again collapses it. Mockup updated (same link) with an "Open feature ›" button in the expanded card to reach the existing feature screen - that button is my proposal, not yet confirmed by the owner; settle it in the roast-requirements round.
- 2026-10-27: the second BLOCKED (owner paused at step 0, chose Features|Jobs tabs, build first then test) is resolved by requirements commit 28b3e9c7 (FR109-FR110, AC106-AC108, AC105 amended: redone from step 0 after AC106-AC108 pass). M63a -> M63b -> M63c planned before M64; M64 lifted to IN_PROGRESS but waits until M63a-M63c are DONE. Then: readiness re-check redone (the 2026-10-27 READY in readiness-T2.md predates M63a-M63c; M63a changes the server, so a server restart is needed and needs the owner's OK first; the bundle host must serve M63b-M63c), the phone steps rewritten for the tabs (New feature now on the Features tab), and the owner's phone redo from step 0. M64-AC1 wording amended from 'M53-M63 code' to 'M53-M63c code' to match.
- BLOCKED 2026-10-28, third time (Human Escalation Contract):
  Problem: since the last restart, M63a changed one server rule: "Delete all dead jobs" must leave a feature's jobs alone (FR110, c815700c, server/src/jobs/jobs.ts:1333). The running server (com.harness.server pid 27960, started 2026-10-27T17:59:58Z) predates it, so it still has the old rule. Everything else is ready: the bundle host (pid 39863, unchanged) already serves the Features|Jobs tabs and feature cards; iPhone online; m52-ts clean; nothing running or queued. A restart needs the owner's OK.
  Requirement/milestone affected: M64-AC1 (AC105: "the server and the bundle host serve the M53-M63c code"; restart only with the owner's OK); M64-AC2 and M64-AC3 wait behind it.
  Attempts made: 1. M64-T4 read-only readiness re-check (.harness/evidence/M64/readiness-T4.md): NOT READY only because the server lacks c815700c; 0ccba4b9 is test-only. 2. Independent verifier re-probe confirmed process start vs commits, route 200s, job states, token absence, Tailscale, m52-ts and three phone labels against source (.harness/evidence/M64-T4-verifier.log). Nothing was restarted.
  Remaining issue: one restart of com.harness.server only (launchctl kickstart -k gui/$(id -u)/com.harness.server), then a readiness re-check (expect process start after c815700c), then the owner's phone session from step 0 (rewritten step list above).
  Recommended decision: OK the one restart. The Mac is idle; the only waiting job (94f7e227, waiting for scenario approval) is left alone by recover() (server/src/jobs/jobs.ts:637-668); there are no features yet, and feature records are plain files a restart does not touch. Alternative: skip the restart and run the phone session now, simply not using "Delete all dead jobs" - but then M64-AC1 as written ("serve the M53-M63c code") is not met, so this would need the owner to accept that gap on their word.
- Owner OK 2026-10-28 for ONE restart of com.harness.server (so it runs M63a c815700c, FR110), answer verbatim: "Restart it (Recommended)". Third BLOCKED lifted to IN_PROGRESS; restart + readiness re-check as M64-T5. Bundle host not to be restarted.
- BLOCKED 2026-10-28, fourth time (Human Escalation Contract):
  Problem: the Mac is ready again (M64-T5 READY after the one restart the owner OK'd on 2026-10-28; the server now runs every M53-M63c change, including M63a's delete-all rule). The rest of M64 is a live run that only the owner can do, on their iPhone in Expo Go.
  Requirement/milestone affected: M64-AC2 (live feature run with screenshots and feature record), M64-AC3 (read-only branch check after it), AC105.
  Attempts made: 1. M64-T4 readiness NOT READY (server lacked c815700c). 2. Owner OK "Restart it (Recommended)"; M64-T5 restarted com.harness.server once (pid 27960 -> 19459) and re-checked: READY (.harness/evidence/M64/readiness-T5.md, verifier PASS .harness/evidence/M64-T5-verifier.log). Bundle host not restarted.
  Remaining issue: the owner's phone session from step 0, using steps 0-9 above (Features|Jobs tabs; step 9 updated, the delete-all warning dropped).
  Recommended decision: run the phone session when convenient; the Mac is idle and needs nothing else. Screenshots go to .harness/evidence/M64/owner-session-<date>/. Afterwards the next phase files the feature record and runs the branch check (M64-AC3), then REVIEW.
- 2026-10-28 07:34 owner phone session paused at step 0 (screenshot `.harness/evidence/M64/owner-session-2026-10-28/step0-features-tab-test-frontend.png`): "The features and jobs implementation doesn't match the mock up that we did" (mockup https://claude.ai/artifact/VNVWA31yN9PrKU6yFnncSU, artboard D-Tabs). FR109 fixed the tabs' order and content but never pinned their look, so M63b/M63c met the words and not the picture. Differences seen on the step-0 screen: (1) the mockup's tabs are a full-width two-column bar under the filter row with a 2px #5ee6d0 underline and bold teal label on the chosen tab, grey label on the other, 44px tall; the app shows two small bordered pill buttons styled like the project chips; (2) the mockup heading follows the tab ("Features"/"Jobs"), the app always says "Jobs"; (3) the floating blue settings button overlaps the New feature text box (not in the mockup). Cards not yet checkable (no feature exists). Owner chose, verbatim options: "Tabs like the mockup" and "Also match the cards" (cards match D-Tabs: name + project, chevron ▸/▾, one bar segment per job done/running/not started, state left and "n of m checks pass" right, "Tap to show its n jobs"/"Tap to hide its jobs" hint, open card lists "n  name  status ›" rows in a bordered box then "Open feature ›"); NOT chosen: heading following the tab, moving the settings button. Needs a roast-requirements round (amend FR109 to pin the tab bar and card look to the mockup) in a fresh session, then implement, then the phone run redone from step 0. No feature was started; server unchanged. Note: the screenshot shows project test-frontend picked, not m52-ts.
- 2026-10-28: the step-0 pause above is resolved by requirements commit 53f0b6b9 (FR109 *Look*, AC109-AC110, AC105 amended: redone from step 0 after AC109-AC110 pass; step 0 starts with the owner checking the Features tab and, once a feature exists, its closed and open card against the mockup; if they do not match, the run stops there and the owner decides what next). Planned M63d (tab bar look) -> M63e (card look + the batch's mobile typecheck and full mobile suite, AC110) before M64. M64-AC1 wording amended 'M53-M63c code' -> 'M53-M63e code'; M64-AC2 amended to open with the step-0 look-check (AC105 amendment). Phone step list amendments for the next readiness phase to fold in: step 0 adds "check the tab bar against the mockup (full-width bar, two equal halves, bold teal label with a teal underline on the chosen tab, grey label on the other, no pill buttons; heading still 'Jobs'); if it does not match, stop and tell the harness"; step 4 adds "check the closed card (title, project only under All, ▸, request in grey up to two lines, three-shade job bar, state left and 'n of m checks pass' right, 'Tap to show its n jobs') and the open card (▾, 'Tap to hide its jobs', job rows in one rounded box, 'Open feature ›' under it) against the mockup; if they do not match, stop there". Labels to be re-read from source by the readiness re-check.
- BLOCKED 2026-10-28, fifth time (Human Escalation Contract):
  Problem: the owner's step-0 check found the built tabs and cards do not look like the agreed D-Tabs mockup. The look is now pinned in FR109 *Look* (53f0b6b9) and must be built before the phone run can be redone.
  Requirement/milestone affected: M64-AC1, M64-AC2, M64-AC3 (AC105, amended 2026-10-28: redone from step 0 after AC109-AC110 pass).
  Attempts made: 1. Phone session 2026-10-28 07:34 paused at step 0 by the owner (screenshot .harness/evidence/M64/owner-session-2026-10-28/step0-features-tab-test-frontend.png). 2. Requirements amended and AGREED 53f0b6b9 (dfd1d108 formatting only); M63d and M63e planned before M64.
  Remaining issue: M63d and M63e must reach DONE; then a read-only Mac readiness re-check (the bundle host must serve M63d/M63e; no server restart is expected because the batch changes phone code only and AC110 forbids server changes - any restart is asked for first and done only with the owner's OK); then the owner's phone session from step 0 with the look-check, using the step list amended as above.
  Recommended decision: none needed now; the harness builds M63d then M63e, re-checks the Mac, and then brings the phone session back to the owner.
- 2026-10-28: the fifth BLOCKED is resolved - its precondition is met: M63d DONE (3cc808b3) and M63e DONE (d0755b08). M64 lifted to IN_PROGRESS; branch m64-feature-live-phone fast-forwarded de9e6cd4 -> d0755b08. Next: read-only Mac readiness re-check (M64-T7, no restart), then the owner's phone session from step 0 with the look-check.
- Phone steps for the owner, REWRITTEN 2026-10-28 after M63d/M63e (supersedes the earlier 2026-10-28 list above; folds in the step-0 look-check and step-4 card-check amendments; labels verbatim from .harness/evidence/M64/readiness-T7.md "Phone labels", re-read from source at d0755b08). Redo from step 0 (M64-AC2; Expo Go, app from ryans-mac-studio.tailc3648a.ts.net:8081; project m52-ts; screenshot each numbered step into .harness/evidence/M64/owner-session-<date>/; mockup https://claude.ai/artifact/VNVWA31yN9PrKU6yFnncSU artboard D-Tabs):
  0. Open Ken Code > Jobs. The screen heading still says "Jobs". It opens on the "Features" tab (left; "Jobs" on the right). LOOK-CHECK: compare the tab bar with the mockup - one full-width bar of two equal halves, the chosen tab's label bold teal with a teal underline, the other label grey, no pill buttons. If it does not match, stop here and tell the harness. Then pick m52-ts in the project chips (with "All" picked the form says "Pick a project to start a feature").
  1. Under "New feature", type a small 2-3 job feature in "What feature do you want?" (e.g. a small text-utilities module with two or three functions that build on each other) and tap "Ask for feature".
  2. Answer each feature question (tap an option, or type and "Send answer"; "That's enough, write the plan" ends questions early).
  3. On "The plan": check the job list and "Feature checks", then "Approve" (or send back with a note in "What should change?").
  4. CARD-CHECK: back on the Features tab the feature shows as a closed card. Compare it with the mockup: title (the project name shows only when "All" is picked), "▸", the request in grey up to two lines, a job bar with one part per job in three shades (done / running / not started), the state on the left and "<n> of <m> checks pass" on the right (once a check has run), and "Tap to show its <n> jobs". Tap it to open: "▾", "Tap to hide its jobs", the job rows ("<n>.  <title>  <state>  ›") in one rounded box, and "Open feature ›" under it. Screenshot the closed and the open card. If either does not match the mockup, stop here and tell the harness.
  5. For each job in turn (tap its row on the open card, or on the feature screen via "Open feature ›"): answer its questions, approve its scenarios ("Check these scenarios" > Approve), allow or refuse any package request, and at "Ready for sign-off" tap Approve (the "Branch:" line shows). On the feature screen note "n of m feature checks pass".
  6. If the feature pauses: choose "Try again (suggested)", "Skip this job" or "Re-plan the rest" (screenshot the choice). Do not stop the feature unless you mean to end the run.
  7. When the feature screen shows "Feature done": screenshot the final checks, "Feature branch: ken-code/feature-<id>" and "Nothing was merged or pushed."
  8. Optional: tap the "Jobs" tab and screenshot that the feature's jobs are not listed there (single jobs only).
  9. If the feature cannot reach done, stop there and tell the harness; a failed step is recorded and brought back to you, not repeated. ("Delete all dead jobs" on the Jobs tab leaves feature jobs alone; no need to use it during this run.)
  After the session the next phase files the feature record (GET /v1/features/<id>) and runs the read-only branch check (M64-AC3), then REVIEW.
- BLOCKED 2026-10-28, sixth time (Human Escalation Contract):
  Problem: the Mac is ready for the phone test again. The new tab bar and feature card look (M63d, M63e) are being served to the phone, and nothing on the Mac needed a restart. What is left is the live test on the owner's iPhone, which only the owner can do.
  Requirement/milestone affected: M64-AC2 (live feature run with look-check, screenshots and feature record), M64-AC3 (read-only branch check after it), AC105.
  Attempts made: 1. M63d (3cc808b3) and M63e (d0755b08) DONE, which lifted the fifth BLOCKED. 2. M64-T7 read-only readiness re-check, no restart (.harness/evidence/M64/readiness-T7.md, Verdict: READY; verifier PASS .harness/evidence/M64-T7-verifier.log): server pid 19459 started after the last server/shared commit 0ccba4b9 (no server change since), routes 200; bundle host pid 39863 unchanged serving the new tab-bar and card markers; iphone-15-pro online; m52-ts clean on main, no feature branch; nothing running; job 94f7e227 unchanged.
  Remaining issue: the owner's phone session from step 0, using the step list just above (step 0 starts with checking the tabs against the mockup; step 4 checks the closed and open card).
  Recommended decision: none to decide - run the phone session when convenient. In plain words: open the app, first check the tabs look like the picture we agreed, ask for a small feature in m52-ts, answer its questions, approve its plan, check the feature card looks like the picture, then see each job through until the feature says it is done. Stop and tell the harness if anything looks wrong.
- 2026-10-28 08:18 owner phone session paused at step 0 (screenshot `.harness/evidence/M64/owner-session-2026-10-28b/step0-features-tab-test-frontend-0818.png`; project test-frontend picked, Features tab, no feature started; tab bar matches the D-Tabs mockup by eye - full-width bar, teal underline + bold teal 'Features', grey 'Jobs'). Owner asked, verbatim: "On this screen I'd like to remove the ability to move between projects as we can do that on the screen before and I'd like the header to be the name of the project instead of jobs". So: (1) remove the project filter chip row (All + per-project chips) from the Jobs screen; (2) the screen heading shows the project's name instead of "Jobs". Asked how the top-menu "Jobs" entry (headerMenu.ts JOBS_ITEM, route /jobs, which opens on 'All') should behave with no project; owner chose "Drop Jobs from menu (Recommended)" = jobs are reached only by tapping a project (the 'all projects' view goes; M52 defect A, empty All list, becomes moot). Owner chose "Build first, then test (Recommended)". Needs a roast-requirements round in a fresh session (amends FR89 project tap, FR90 filter starts 'All', FR99 New job uses filter project/hidden on All, FR109 project-under-All card detail and the 'heading still Jobs' line; header menu entries; OK-to-update for old tests pinning chips/All/menu Jobs to be asked), then implement, then a readiness re-check (phone code only, no restart expected) and the phone run redone from step 0. M64 stays BLOCKED; server state unchanged.
- 2026-10-28: the 08:18 step-0 pause above is resolved by requirements commit e0cc3dfe (FR111 one project per Jobs screen, AC111-AC112, AC105 amended: redone from step 0 again after AC111-AC112 pass; the owner reaches the Jobs screen by tapping m52-ts on Projects, and step 0 also checks the heading shows the project's name and no project filter row is shown; same readiness check and restart OK rule). Owner OK 2026-10-28 "Yes, update them" for existing tests pinning the removed behaviour (filter row and "All", menu Jobs entry, "Jobs" heading, "Pick a project" messages, cards naming a project under "All"), recorded in AC112 and in M63f/M63g. Planned M63f (one way in + heading + no filter row) -> M63g (one project throughout + the batch's mobile typecheck and full mobile suite, AC112) before M64. M64-AC1 wording 'M53-M63e code' -> 'M53-M63g code'; M64-AC2 amended to open with reaching Jobs by tapping m52-ts and the heading/no-filter-row check (AC105 amendment); Traces add FR111. Phone step list amendments for the next readiness phase to fold in (labels to be re-read from source): step 0 becomes "Open Ken Code > Projects and tap m52-ts (the ☰ menu has no Jobs entry). Check the heading says 'm52-ts' and there is no row of project choices; the Features | Jobs tab bar sits right under the heading. If not, stop and tell the harness" (drops 'Pick m52-ts in the project chips' and 'heading still says Jobs'); step 4 drops 'the project name shows only when All is picked' (cards never name a project); step 9 notes 'Delete all dead jobs' names m52-ts in its confirmation. M52 defect A (empty 'All' list) becomes moot because 'All' goes.
- BLOCKED 2026-10-28, seventh time (Human Escalation Contract):
  Problem: at step 0 the owner asked for the Jobs screen to show one project only - no project choices on it, the project's name as its heading, and no Jobs entry in the menu. That is now agreed as FR111 (e0cc3dfe) and must be built before the phone run can be redone.
  Requirement/milestone affected: M64-AC1, M64-AC2, M64-AC3 (AC105, amended 2026-10-28 for FR111: redone from step 0 after AC111-AC112 pass).
  Attempts made: 1. Phone session 2026-10-28 08:18 paused at step 0 by the owner (screenshot .harness/evidence/M64/owner-session-2026-10-28b/step0-features-tab-test-frontend-0818.png), recorded 6e00bcb3. 2. Requirements amended and AGREED e0cc3dfe; M63f and M63g planned before M64.
  Remaining issue: M63f and M63g must reach DONE; then a read-only Mac readiness re-check (the bundle host must serve M63f/M63g; no server restart is expected because the batch changes phone code only and AC112 forbids server changes - any restart is asked for first and done only with the owner's OK); then the owner's phone session from step 0 (tap m52-ts on Projects), using the step list amended as above.
  Recommended decision: none needed now; the harness builds M63f then M63g, re-checks the Mac, and then brings the phone session back to the owner.
- 2026-10-28: the seventh BLOCKED is resolved - its precondition is met: M63f DONE and M63g DONE (aa2c2083), both DONE in state.json and milestones.md. M64 lifted to IN_PROGRESS; branch m64-feature-live-phone fast-forwarded 6e00bcb3 -> aa2c2083. Next: read-only Mac readiness re-check (M64-T8, no restart), then the owner's phone session from step 0 (tap m52-ts on Projects).
- [OPTIONAL, from M64-T8 worker/verifier] Dead code after FR111: ui/jobsProjectFilter.ts still exports projectFilterChoices/ALL_PROJECTS_LABEL (served, unused by jobs.tsx; testID jobs-filter-all still in bundle); "Pick a project first." still defined at ui/jobsScreen.ts:104 (NEW_JOB_NO_PROJECT_MESSAGE) and ui/featuresList.ts:12 (NEW_FEATURE_NO_PROJECT_MESSAGE), unreachable because app/jobs.tsx:217 redirects to /projects when no project. Nothing renders them; candidate tidy-up outside M64 (proof only).
- Phone steps for the owner, REWRITTEN 2026-10-28 after M63f/M63g (supersedes the earlier 2026-10-28 lists above; folds in the FR111 amendments recorded in the 2026-10-28 e0cc3dfe entry: step 0 = tap m52-ts on Projects, heading 'm52-ts', no project-choice row; step 4 drops project-under-All; step 9 delete-all names m52-ts; labels verbatim from .harness/evidence/M64/readiness-T8.md "Phone labels", re-read from source at aa2c2083). Redo from step 0 (M64-AC2; Expo Go, app from ryans-mac-studio.tailc3648a.ts.net:8081; project m52-ts; screenshot each numbered step into .harness/evidence/M64/owner-session-<date>/; mockup https://claude.ai/artifact/VNVWA31yN9PrKU6yFnncSU artboard D-Tabs):
  0. Open Ken Code > Projects (the ☰ menu now lists "Projects", "Models", "Settings" - no Jobs entry) and tap m52-ts. CHECK: the heading says "m52-ts"; there is no row of project choices (no "All" chip); the "Features" | "Jobs" tab bar sits right under the heading, opened on "Features" (left). LOOK-CHECK the tab bar against the mockup: one full-width bar of two equal halves, the chosen tab's label bold teal with a teal underline, the other label grey, no pill buttons. If any of this does not match, stop here and tell the harness.
  1. Under "New feature", type a small 2-3 job feature in "What feature do you want?" (e.g. a small text-utilities module with two or three functions that build on each other) and tap "Ask for feature". (Before any feature exists the list says "No features for m52-ts yet.")
  2. Answer each feature question (tap an option, or type and "Send answer"; "That's enough, write the plan" ends questions early).
  3. On "The plan": check the job list and "Feature checks", then "Approve" (or send back with a note in "What should change?").
  4. CARD-CHECK: back on the Features tab the feature shows as a closed card. Compare it with the mockup: title (no project name on the card), "▸", the request in grey up to two lines, a job bar with one part per job in three shades (done / running / not started), the state on the left and "<n> of <m> checks pass" on the right (once a check has run), and "Tap to show its <n> jobs". Tap it to open: "▾", "Tap to hide its jobs", the job rows ("<n>.  <title>  <state>  ›") in one rounded box, and "Open feature ›" under it. Screenshot the closed and the open card. If either does not match the mockup, stop here and tell the harness.
  5. For each job in turn (tap its row on the open card, or on the feature screen via "Open feature ›"): answer its questions, approve its scenarios ("Check these scenarios" > Approve), allow or refuse any package request, and at "Ready for sign-off" tap Approve (the "Branch:" line shows). On the feature screen note "n of m feature checks pass".
  6. If the feature pauses: choose "Try again (suggested)", "Skip this job" or "Re-plan the rest" (screenshot the choice). Do not stop the feature unless you mean to end the run.
  7. When the feature screen shows "Feature done": screenshot the final checks, "Feature branch: ken-code/feature-<id>" and "Nothing was merged or pushed."
  8. Optional: tap the "Jobs" tab and screenshot that the feature's jobs are not listed there (single jobs only).
  9. If the feature cannot reach done, stop there and tell the harness; a failed step is recorded and brought back to you, not repeated. ("Delete all dead jobs" at the bottom of the Jobs tab now asks "Delete all dead jobs in m52-ts? They will disappear from the phone. The Mac keeps their records." with "Cancel" / "Delete", and leaves feature jobs alone; no need to use it during this run.)
  After the session the next phase files the feature record (GET /v1/features/<id>) and runs the read-only branch check (M64-AC3), then REVIEW.
- BLOCKED 2026-10-28, eighth time (Human Escalation Contract):
  Problem: the Mac is ready for the phone test again. The one-project Jobs screen (M63f, M63g) is being served to the phone: Jobs is reached by tapping a project, the heading is the project's name, and there are no project choices on it. Nothing on the Mac needed a restart. What is left is the live test on the owner's iPhone, which only the owner can do.
  Requirement/milestone affected: M64-AC2 (live feature run with the step-0 heading/no-choices/tab-bar check, the card check, screenshots and feature record), M64-AC3 (read-only branch check after it), AC105.
  Attempts made: 1. M63f and M63g DONE (aa2c2083), which lifted the seventh BLOCKED (89d03569). 2. M64-T8 read-only readiness re-check, no restart (.harness/evidence/M64/readiness-T8.md, Verdict: READY; verifier .harness/evidence/M64-T8-verifier.log): server pid 19459 runs 28 started after the last server/shared commit 0ccba4b9 (none since; M63f/M63g phone only), routes 200; bundle host pid 39863 runs 2 unchanged, served bundle holds the new M63f/M63g markers and none of the removed ones (filter row, "Pick a project" messages, menu Jobs entry, card project label); iphone-15-pro online; m52-ts clean on main, no feature branch; 60 jobs unchanged, nothing running; job 94f7e227 unchanged.
  Remaining issue: the owner's phone session from step 0, using the step list just above (step 0 starts by tapping m52-ts on Projects and checking the heading, the missing project choices and the tab bar; step 4 checks the closed and open card).
  Recommended decision: none to decide - run the phone session when convenient. In plain words: open the app, go to Projects and tap m52-ts; check the top says "m52-ts", there is no row of project buttons, and the two tabs look like the picture we agreed; then ask for a small feature, answer its questions, approve its plan, check the feature card looks like the picture, and see each job through until the feature says it is done. Stop and tell the harness if anything looks wrong.
- 2026-10-28 owner phone session paused at plan approval (screenshots `.harness/evidence/M64/owner-session-2026-10-28c/plan-0958-test-frontend.png`, `feature-checks-1158-test-frontend.png`; project test-frontend, not m52-ts). Feature 45b340bf (~/.phone-models/features/45b340bf-72ef-42cb-b8ed-6846283d4507.json, state waiting_for_plan_approval) asked for "a front end screen with a header a text input box and a submit button". Its 4-job plan builds a React screen (entry point, header, input, Greet button), but its 3 feature checks only exercise the project's existing greet() via the three existing library steps (Given the name {string} / When I greet them / Then the greeting is {string}, test-frontend features/steps/greet.steps.ts); scenario names ("Screen layout shows all elements") claim things the steps do not check. Read-only lookup (navigator): checks and jobs come from one planning call (server/src/jobs/featurePlan.ts:165-174 FEATURE_PLAN_INSTRUCTION, "using library phrases where they fit"); a re-plan keeps the checks (featurePlan.ts:192-198), so "Send back" cannot fix them; feature checks add no step definitions (featureChecks.ts:5-6). Also seen: the plan added greeting behaviour the request did not ask for (code map shows greet). Owner's decision, verbatim: "The checks should be the checks for the plans that have been generated for that feature". Needs a roast-requirements round in a fresh session (amend FR100-FR108 feature checks: checks must test what the plan's jobs build; how new check steps get written; what a send-back does to checks), then implement, then the phone run redone. M64 stays BLOCKED; feature 45b340bf left waiting, not approved or stopped; server unchanged.
- 2026-10-28: the plan-approval pause above is resolved by requirements commit 4624df1e (FR112 feature checks written from the job list, 1-2 per job naming their job; FR113 each feature job proves its own checks; FR114 new projects start empty; AC113-AC116; AC105 amended: redone from step 0 again after AC113-AC116 pass, with the owner's OK for the server restart this needs; step 0 now creates a new, empty TypeScript project on the phone, checks it has no sample code, and taps it; the feature asked for is a front-end screen with a header, a text input box and a submit button; at plan approval the owner checks every job has its own checks about what its job builds, and if not the run stops there). Owner OK 2026-10-28 for updating existing tests that pin the replaced behaviour (one planning call returning checks; 2-4 checks per feature; checks unchanged on re-plan; feature checks never added to the project's scenarios; the greeting sample in new projects), recorded in AC116 and in M63h-M63l. Planned M63h (two calls, owns FR112) -> M63i (re-plan keeps checks) -> M63j (jobs prove their checks, owns FR113) -> M63k (empty kits, owns FR114) -> M63l (phone checks under each job + batch server and mobile suites, AC116) before M64. M64-AC1 wording 'M53-M63g code' -> 'M53-M63l code' and notes a restart is needed (owner OK first); M64-AC2 amended to the new step 0 (new empty TypeScript project instead of m52-ts), the front-end-screen feature and the plan-approval check (AC105 amendment); Traces add FR112-FR114. The phone step list above (steps 0-9, m52-ts) is superseded and must be rewritten by the next readiness phase with labels re-read from source. Feature 45b340bf in test-frontend is left waiting for plan approval, not approved or stopped; the redo uses a new project so it does not block it (FR100 holds one feature per project).
- BLOCKED 2026-10-28, ninth time (Human Escalation Contract):
  Problem: at plan approval the owner found the feature checks did not test anything the plan's jobs build, and that a new project should start with no old sample code. That is now agreed as FR112-FR114 (4624df1e) and must be built before the phone run can be redone.
  Requirement/milestone affected: M64-AC1, M64-AC2, M64-AC3 (AC105, amended 2026-10-28 for FR112-FR114: redone from step 0 after AC113-AC116 pass).
  Attempts made: 1. Phone session 2026-10-28 paused at plan approval by the owner (screenshots .harness/evidence/M64/owner-session-2026-10-28c/), recorded 059752f0. 2. Requirements amended and AGREED 4624df1e; M63h-M63l planned before M64.
  Remaining issue: M63h, M63i, M63j, M63k and M63l must reach DONE; then a read-only Mac readiness re-check, which will find the server stale (M63h-M63k change server code) - one server restart is asked for and done only with the owner's OK; then the owner's phone session from step 0 in a new, empty TypeScript project, using a step list rewritten for it.
  Recommended decision: none needed now; the harness builds M63h to M63l, re-checks the Mac, asks for the restart, and then brings the phone session back to the owner.
- Open point for the readiness phase to raise with the owner (plain words, do not decide it): AC105 asks for 'a small feature of 2-3 jobs' and also names the front-end screen feature; the last plan for that same request had 4 jobs. If the new plan again has more than 3 jobs, the owner decides at plan approval whether to approve it or send it back.
- 2026-10-28: the ninth BLOCKED is resolved - its precondition is met: M63h, M63i, M63j, M63k and M63l DONE (M63l 079263b3), all DONE in state.json and milestones.md. M64 lifted to IN_PROGRESS; branch m64-feature-live-phone fast-forwarded 059752f0 -> 079263b3. Next: read-only Mac readiness re-check, the one owner-OK'd server restart (M63h-M63k change server code), READY re-check (M64-T11), then the owner's phone session from step 0 in a new, empty TypeScript project with a rewritten step list.
- Owner OK 2026-10-28 for ONE restart of com.harness.server (stale pid 19459, predates FR112-FR114), answer verbatim: "Yes, restart it (Recommended)". Restart + readiness re-check as M64-T11. Bundle host not to be restarted.
- Phone steps for the owner, REWRITTEN 2026-10-28 after M63h-M63l and the T11 restart (supersedes every earlier list above; follows amended AC105/M64-AC2: new empty TypeScript project, front-end screen feature, plan-approval check that every job has its own checks; labels verbatim from .harness/evidence/M64/readiness-T11.md "Phone labels", re-read from source at 079263b3). Redo from step 0 (Expo Go, app from ryans-mac-studio.tailc3648a.ts.net:8081; screenshot each numbered step into .harness/evidence/M64/owner-session-<date>/; mockup https://claude.ai/artifact/VNVWA31yN9PrKU6yFnncSU artboard D-Tabs). The two features left waiting in test-frontend and test-frontend-2 are not used and not touched:
  0. NEW EMPTY PROJECT. Open Ken Code > ☰ > "Projects". At the bottom of Projects type a new name in the "project-name" box (letters, numbers and dashes only, e.g. m64-screen), leave "TypeScript" chosen, and tap "Create". There is no "creating" message: the button greys out while the Mac makes it, then the box clears and the new row shows with "TypeScript" and "ready". Screenshot it. NO SAMPLE CODE: the phone cannot show a project's files, so tell the harness the name; it looks at the new project's folder on the Mac (read-only) and confirms there is no greeting sample (no greet.ts, greet.feature or greet.steps.ts - only tools, settings and empty folders). If there is sample code, stop there. Then tap the new project's row. CHECK: the heading is the new project's name; there is no row of project choices; the "Features" | "Jobs" tab bar sits right under the heading, opened on "Features" (left), and looks like the mockup (one full-width bar of two equal halves, chosen label bold teal with a teal underline, the other grey, no pill buttons). If any of this does not match, stop here and tell the harness.
  1. The Features tab says "No features for <name> yet." Under "New feature", type in "What feature do you want?": a front end screen with a header, a text input box and a submit button. Tap "Ask for feature".
  2. Answer each feature question (tap an option - the suggested one says "(suggested)" - or type in "Or type your own answer" and tap "Send answer"; "That's enough, write the plan" ends questions early).
  3. PLAN-CHECK on "The plan": each job shows as "<n>. <title>" with its request, then "Checks:" and that job's checks under it (each check's name, then lines starting Given / When / Then / And). Check that EVERY job has a "Checks:" list of its own, and that each check is about what that job builds (not about something already in the project). If a job has no checks, a check is about something else, or only one shared "Feature checks" block shows instead of checks under each job, stop here, do not approve, and tell the harness. JOB COUNT (open point, the owner decides here): this feature is meant to be small, 2-3 jobs. The last plan for this same request had 4 jobs. If this plan has more than 3, you choose: approve it anyway (the run goes on with the bigger plan) or send it back with a note in "What should change?" asking for 3 jobs or fewer and tap "Send back with this note" (a fresh plan comes back; then redo this check). Either way, screenshot the plan, then "Approve" when happy.
  4. CARD-CHECK: back on the Features tab the feature shows as a closed card: title (no project name), "▸", the request in grey up to two lines, a job bar with one part per job in three shades (done / running / not started), the state on the left and "<n> of <m> checks pass" on the right (once a check has run), and "Tap to show its <n> jobs". Tap it to open: "▾", "Tap to hide its jobs", the job rows ("<n>.  <title>  <state>  ›") in one rounded box, and "Open feature ›" under it. Screenshot both. If either does not match the mockup, stop here and tell the harness.
  5. For each job in turn (tap its row on the open card, or "Open feature ›" then its row): answer its questions, approve its scenarios ("Check these scenarios" > "Approve"), "Allow" or "Refuse" any package or library step request, and at "Ready for sign-off" tap "Approve" (the "Branch: ..." line shows). On the feature screen each job row ("Job <n>: <title> — <state>") has its "Checks:" under it; once checks have run each reads "<check name>: Passes", "Fails" or "Not yet runnable". Screenshot after each job.
  6. If the feature pauses: choose "Try again (suggested)", "Skip this job" or "Re-plan the rest" (screenshot the choice). Do not tap "Stop the feature" unless you mean to end the run.
  7. When the feature screen shows "Feature done": screenshot the job rows with their checks, "Feature branch: ken-code/feature-<id>" and "Nothing was merged or pushed."
  8. Optional: tap the "Jobs" tab and screenshot that the feature's jobs are not listed there (single jobs only).
  9. If the feature cannot reach done, stop there and tell the harness; a failed step is recorded and brought back to you, not repeated. No need to use "Delete all dead jobs" during this run.
  After the session the next phase files the feature record (GET /v1/features/<id>) and runs the read-only branch check (M64-AC3), then REVIEW.
- BLOCKED 2026-10-28, tenth time (Human Escalation Contract):
  Problem: the Mac is ready for the phone test again. The one approved restart is done (M64-T11), so the job-running program now has the new feature-checks rules and empty new projects (FR112-FR114), and the phone app shows each job's checks under that job (M63l). What is left is the live test on the owner's iPhone, which only the owner can do.
  Requirement/milestone affected: M64-AC2 (live run: new empty TypeScript project, front-end screen feature, plan-approval check, card check, screenshots, feature record), M64-AC3 (read-only branch check after it), AC105.
  Attempts made: 1. M63h-M63l DONE (079263b3), which lifted the ninth BLOCKED (238a9e2f). 2. Owner OK 2026-10-28 "Yes, restart it (Recommended)"; M64-T11 found the server stale (pid 19459 predates 21b10765), restarted it once (pid 40011, runs 29) and re-checked: READY (.harness/evidence/M64/readiness-T11.md; verifier PASS .harness/evidence/M64-T11-verifier.log). Bundle host not restarted.
  Remaining issue: the owner's phone session from step 0, using the step list just above. Open point carried into step 3 for the owner to decide at plan approval: if the plan has more than 3 jobs, approve it anyway or send it back asking for 3 or fewer.
  Recommended decision: none needed now - run the phone session when convenient. In plain words: make a new empty TypeScript project on the phone and tell the harness its name so it can confirm there is no old sample code in it; open it and check the screen looks right; ask for a screen with a header, a text box and a submit button; at the plan, check every job has its own checks about what that job builds, and if there are more than 3 jobs decide whether that is fine or send it back; then see each job through until the feature says it is done.
- 2026-10-28 20:58 owner phone session paused before plan approval (screenshot `.harness/evidence/M64/owner-session-2026-10-28d/feature-paused-checks-form-2058-test-frontend-3.png`; project test-frontend-3, feature 4327e359-279f-42b4-a746-cb91ac6dedb1, state paused, pause_reason "The feature model's checks did not fit the expected form 3 times: job 3 has no feature check."). The feature screen shows only 'Paused', that reason and 'Stop the feature' - no way to retry or move on. Owner, verbatim: "I'd like all questions to be asked one after another so I don't need to wait for each one and then another round of questions if needed. When any status has anything eg asking questions I need to be able to click on to see what the model is doing. Also on the screenshot I am stuck and this is blocking the whole feature, this should never happen". Three new asks for a roast-requirements round: (1) a feature's clarifying questions come as a round asked back to back, the way Claude asks a set of questions (owner answers them one after another without waiting on the model between each); if the answers raise more questions, a further round is fine - owner clarified 2026-10-28: "No for number one I'd like a round of questions back to back in the same way Claude does but then if this provokes more questions we can have another round"; (2) any in-progress status (e.g. asking questions) can be tapped to see what the model is doing; (3) a feature must never get stuck with no way forward - the checks-form failure (FR112 check writing) left only Stop. Not diagnosed or retried here (no root-causing from the implement session; a failed step is brought to the owner, not repeated). Feature 4327e359 left untouched.
- BLOCKED 2026-10-28, eleventh time (Human Escalation Contract):
  Problem: the live phone run stopped before plan approval - the feature paused itself because the model's checks did not fit the expected form 3 times (job 3 had no check), and the phone offered only 'Stop the feature'. The owner also asked for each round of questions to be asked back to back (more rounds allowed if answers raise more) and for tappable statuses showing what the model is doing.
  Requirement/milestone affected: M64-AC2, M64-AC3, AC105; likely FR112 (check writing) and the feature question/status requirements.
  Attempts made: 1. Phone session 2026-10-28 20:58 in new project test-frontend-3 (screenshot .harness/evidence/M64/owner-session-2026-10-28d/).
  Remaining issue: needs a roast-requirements round in a fresh session for the three asks, then implement, then the phone session redone from step 0 (a further server restart will need the owner's OK).
  Recommended decision: run roast-requirements next.
- 2026-10-28: the eleventh BLOCKED's requirements step is done - requirements commit 8f1c89cd AGREED FR115 (feature questions in rounds of 1-5, at most 3 rounds), FR116 (a feature is never stuck: checks fix-up; every pause offers try again / carry on without it where something can be left out / stop; features already paused get the choices), FR117 (tappable feature state opens a pop-up with a plain-words commentary and live model words, feature-model calls streamed), FR118 (red, green, refactor in every source-changing job task), AC117-AC121, and AC105 amended (redone from step 0 again after AC117-AC121 pass, with the owner's OK for the server restart this needs; step 0 first opens stuck feature 4327e359 in test-frontend-3, checks its choices and pop-up, then stops it; during the run questions come in rounds, the pop-up is used, and red/green/refactor are named per task). Owner OK 2026-10-28 for updating existing tests that pin the replaced behaviour (one feature question per call; a feature pause offering only stop; unit tests optional in a task; the 2-file cap counting test files), recorded in AC121 and in M63m-M63t. Planned M63m (question rounds, owns FR115) -> M63n (checks fix-up and its choices, owns FR116) -> M63o (every pause offers a way on, old pauses too) -> M63p (red then green per task, owns FR118) -> M63q (refactor stage, stage records and commentary) -> M63r (streamed feature calls, live words and commentary, owns FR117) -> M63s (phone: rounds, pause choices, no check) -> M63t (phone pop-up + batch server and mobile suites, AC121) before M64; these must all reach DONE first. M64-AC1 wording 'M53-M63l code' -> 'M53-M63t code', restart needed because M63m-M63r change server code (owner OK first); M64-AC2 amended for the new step 0 (stuck feature 4327e359 checked and stopped first), questions in rounds, the pop-up and the stage names (AC105 amendment); Traces add FR115-FR118. The phone step list above (rewritten after M63l) is superseded and must be rewritten by the next readiness phase with labels re-read from source. Feature 4327e359 stays untouched until the owner stops it at step 0.
- BLOCKED 2026-10-28, eleventh time, update (Human Escalation Contract):
  Problem: unchanged - the phone run cannot be redone until FR115-FR118 are built.
  Requirement/milestone affected: M64-AC1, M64-AC2, M64-AC3 (AC105, amended 2026-10-28 for FR115-FR118: redone from step 0 after AC117-AC121 pass).
  Attempts made: 1. Phone session 2026-10-28 20:58 paused (test-frontend-3, .harness/evidence/M64/owner-session-2026-10-28d/). 2. Requirements amended and AGREED 8f1c89cd; M63m-M63t planned before M64.
  Remaining issue: M63m, M63n, M63o, M63p, M63q, M63r, M63s and M63t must reach DONE; then a read-only Mac readiness re-check, which will find the server stale (M63m-M63r change server code) - one server restart is asked for and done only with the owner's OK; then the owner's phone session from step 0 with a step list rewritten for it.
  Recommended decision: none needed now; the harness builds M63m to M63t, re-checks the Mac, asks for the restart, and then brings the phone session back to the owner. M64 stays BLOCKED until then.
- 2026-10-29: the eleventh BLOCKED (update) is resolved - its precondition is met: M63m, M63n, M63o, M63p, M63q, M63r, M63s and M63t are all DONE in state.json and milestones.md (M63t DONE 557b178e). M64 lifted to IN_PROGRESS; branch m64-feature-live-phone fast-forwarded 0c514a35 -> 557b178e (--ff-only). Next: read-only Mac readiness re-check (M64-T13, no restart), phone step list rewritten for the amended AC105/M64-AC2.
- OWNER DECISION 2026-10-29, answer verbatim to "May I restart it once...?": "Check first, don't restart". So M64-T13 is read-only: com.harness.server and the bundle host are NOT restarted and nothing outside the repo is changed; if the server is stale the check records NOT READY with the exact facts and whether any job or feature is running.
- Phone steps for the owner, REWRITTEN 2026-10-29 after M63m-M63t (SUPERSEDES every earlier list above; follows amended AC105/M64-AC2; labels verbatim from .harness/evidence/M64/readiness-T13.md "Phone labels", re-read from source at 557b178e, verifier-checked). Only for AFTER the one owner-OK'd server restart (until then the stuck feature shows no way-on choices and the pop-up is empty). Expo Go, app from ryans-mac-studio.tailc3648a.ts.net:8081; screenshot each numbered step into .harness/evidence/M64/owner-session-<date>/; mockup https://claude.ai/artifact/VNVWA31yN9PrKU6yFnncSU artboard D-Tabs. Features 45b340bf (test-frontend) and afee12a6 (test-frontend-2) are not used and not touched:
  0. STUCK FEATURE FIRST. ☰ > "Projects" > tap "test-frontend-3". On the "Features" tab its card shows "Paused". Tap the word "Paused" on the card: a full-screen pop-up slides up with a "Close" button at the top, the feature's commentary (newest first) above, and below it what the model is writing now (or a waiting sentence); it refreshes every 2 s. Screenshot, tap "Close". Open the card ("Tap to show its <n> jobs") and tap "Open feature ›". CHECK the feature screen shows "Paused", the line "Paused: The feature model's checks did not fit the expected form 3 times: job 3 has no feature check.", a red line starting "Writing the missing checks failed:", and the buttons "Try again (suggested)", "Carry on without it" and "Stop the feature". Tap the "Paused" state line: the same pop-up opens. Screenshot both, "Close". Then tap "Stop the feature" > in "Stop this feature?" tap "Stop the feature": the state line reads "Stopped" and the buttons go. Screenshot. If the choices or the pop-up are missing, stop here and tell the harness.
  1. NEW EMPTY PROJECT. ☰ > "Projects". At the bottom type a new name in the "project-name" box (letters, numbers and dashes only, e.g. m64-screen), leave "TypeScript" chosen, tap "Create". No message: the button greys out, then the box clears and the new row shows with "TypeScript" and "ready". Screenshot. Tell the harness the name; it checks the folder on the Mac (read-only) has no greeting sample. If there is sample code, stop here. Tap the new row. CHECK: the heading is the project's name; no row of project choices; the "Features" | "Jobs" tab bar right under the heading, opened on "Features", looking like the mockup (one full-width bar of two equal halves, chosen label bold teal with a teal underline). If not, stop here and tell the harness.
  2. The Features tab says "No features for <name> yet." Under "New feature", type in "What feature do you want?": a front end screen with a header, a text input box and a submit button. Tap "Ask for feature".
  3. QUESTION ROUNDS. Questions come as a round, one at a time: "Question 1 of N" then the question. Tap an option (the suggested one ends "(suggested)") or type in "Or type your own answer", then "Next"; "Back" goes to the previous one. After the last, "Check your answers" lists every answer ("Tap to change" on each); tap "Send" once for the whole round. A further round may follow (at most 3 rounds). "That's enough, write the plan" ends questions early. While it asks, tap the state line to use the pop-up and screenshot it once.
  4. PLAN-CHECK on "The plan": each job "<n>. <title>", its request, then "Checks:" with that job's checks (name, then Given / When / Then / And lines); a job with no checks shows "no check" instead. Check EVERY job has its own "Checks:" and each check is about what that job builds. If a job shows "no check", a check is about something else, or only one shared "Feature checks" block shows, stop here, do not approve, tell the harness. JOB COUNT (owner decides): meant to be 2-3 jobs; the last plan for this request had 4. If more than 3, approve anyway or write in "What should change?" asking for 3 or fewer and tap "Send back with this note" (a fresh plan comes back; redo this check). Screenshot, then "Approve". While it plans, use the pop-up once and screenshot it.
  5. CARD-CHECK: back on Features the closed card shows title, "▸", the request in grey up to two lines, a job bar, the state words on the left (tappable for the pop-up) and "<n> of <m> checks pass" on the right once a check has run, and "Tap to show its <n> jobs". Tap to open: "▾", "Tap to hide its jobs", the job rows ("<n>. <title> <state> ›") and "Open feature ›". Screenshot both. If either does not match the mockup, stop here and tell the harness.
  6. For each job in turn (its row on the open card, or "Open feature ›" then its row): answer its questions, approve its scenarios ("Check these scenarios" > "Approve"), "Allow" or "Refuse" any "Package request" or library step, and at "Ready for sign-off" tap "Approve" (the "Branch: ..." line shows). RED / GREEN / REFACTOR: while the job is running, tap the job screen's state line - its pop-up lists lines like "Task 1: red, the new test fails as expected", "Task 1: green, the checks pass and the task is committed" and "Task 1: refactor, ..." (the tidy-up kept, thrown away, or nothing to tidy). Screenshot it for each job while it runs (the job's state line is only tappable while the job is asking or running). Also use the feature pop-up once while a job runs. On the feature screen each row "Job <n>: <title> — <state>" has its "Checks:" (or "no check") under it; once checks run each reads "<check name>: Passes", "Fails" or "Not yet runnable". Screenshot after each job.
  7. If the feature pauses: the red line names the step that failed; choose "Try again (suggested)", "Carry on without it", "Skip this job" or "Re-plan the rest" (whichever show; screenshot the choice). Do not tap "Stop the feature" unless you mean to end the run.
  8. When the feature screen shows "Feature done": screenshot the job rows with their checks, "Feature branch: ken-code/feature-<id>" and "Nothing was merged or pushed."
  9. Optional: tap the "Jobs" tab and screenshot that the feature's jobs are not listed there.
  10. If the feature cannot reach done, stop and tell the harness; a failed step is recorded and brought back to you, not repeated.
  After the session the next phase files the feature record (GET /v1/features/<id>) and runs the read-only branch check (M64-AC3), then REVIEW.
- [OPEN POINT for the owner, recorded not decided] Red/green/refactor show on the phone only in a JOB's progress pop-up, and that pop-up opens only while the job is asking or running (mobile/src/ui/jobProgress.ts:11-13, sentences :57-70); the feature pop-up and feature screen never name them (verifier-confirmed). So "sees red, green and refactor named for each job's tasks" (AC105) has to be caught while each job runs; once a job finishes they cannot be reopened on the phone. If that is not good enough, it is a new requirement, not part of this run.
- [Verifier note, T13] The server's pause choices include stop, but on the phone stop is never a choice button: it is always the separate "Stop the feature" button (featureFinish.ts:47-52 has no stop entry; feature/[id].tsx:519). The step list above says so.
- BLOCKED 2026-10-29, twelfth time (Human Escalation Contract):
  Problem: the Mac's job-running program (com.harness.server, pid 40011) was started on 2026-10-28 at 19:32 UTC, before the 19 server changes that build question rounds, the way-on choices, red/green/refactor and the live pop-up (M63m-M63r; newest 7356682b, 2026-10-29 10:18 UTC). It still answers 404 for the pop-up's two routes, and the stuck feature 4327e359 has no way-on choices yet (they are written when the program starts). The phone app itself is up to date. The owner said "Check first, don't restart", so nothing was restarted.
  Requirement/milestone affected: M64-AC1 (readiness, restart only with the owner's OK), M64-AC2 and M64-AC3 wait behind it; AC105.
  Attempts made: 1. M63m-M63t DONE (557b178e), which lifted the eleventh BLOCKED. 2. M64-T13 read-only readiness re-check, no restart (.harness/evidence/M64/readiness-T13.md, Verdict: NOT READY - server stale; verifier PASS .harness/evidence/M64-T13-verifier.log). Bundle host current (M63s/M63t markers served), iPhone online, nothing running.
  Remaining issue: the owner's OK for ONE restart of com.harness.server (launchctl kickstart -k gui/$(id -u)/com.harness.server; bundle host not restarted), then a READY re-check, then the owner's phone session from step 0 using the step list just above. In plain words: the program on the Mac that runs the jobs is a day old and does not have the new features yet; the phone app does. Nothing is running right now - no job or feature is working or queued (one job waits for your approval and three features are parked: two waiting for plan approval, the stuck one paused), and a restart leaves all of them where they are.
  Recommended decision: OK one restart. It takes under a minute, cuts nothing off because nothing is running, and is the only way the stuck feature gets its try-again / carry-on buttons and the pop-up starts working.
- OWNER DECISION 2026-10-29, answer verbatim to "The check confirmed the Mac program needs one restart before the phone test can work... Restart it now?": "Yes, restart it (Recommended)". Covers ONE restart of com.harness.server only, not the bundle host. The twelfth BLOCKED is lifted to IN_PROGRESS; before restarting the next task re-confirms nothing is running or queued (if something is, no restart and BLOCKED again).
- BLOCKED 2026-10-29, thirteenth time (Human Escalation Contract):
  Problem: the Mac is ready for the phone test again. The one approved restart is done (M64-T14): the job-running program now has the new question rounds, way-on choices, red/green/refactor and live pop-up, and the stuck feature 4327e359 now offers try again / carry on. What is left can only be done by the owner on the iPhone.
  Requirement/milestone affected: M64-AC2 (live run from step 0: stuck feature first, new empty TypeScript project, front-end screen feature, question rounds, plan-approval check, card check, red/green/refactor, pop-up, screenshots), M64-AC3 (read-only branch check after it); AC105.
  Attempts made: 1. M63m-M63t DONE (557b178e). 2. M64-T13 read-only check, NOT READY (server stale). 3. Owner OK 2026-10-29 "Yes, restart it (Recommended)"; M64-T14 one restart (pid 40011 -> 45186) and re-check, Verdict READY, verifier PASS (.harness/evidence/M64/readiness-T14.md, .harness/evidence/M64-T14-verifier.log); step list re-checked, unchanged.
  Remaining issue: the owner's phone session from step 0, using the 2026-10-29 step list above. In plain words: the Mac is ready. Open Ken Code on the phone, first look at the stuck test-frontend-3 feature (check it now offers "Try again" and "Carry on without it", tap its "Paused" word to see the pop-up, then stop it), then make a new empty TypeScript project, ask it for a small screen with a header, a text box and a submit button, and walk it through to done, taking screenshots as the list says. Red/green/refactor only show in a job's pop-up while that job is running, so catch them then. If anything looks wrong, stop and tell the harness.
  Recommended decision: none needed now - run the phone session when convenient.
- 2026-10-29 18:05 owner phone session paused before plan approval in new project test-frontend-4 (feature a32f6a77-652d-43e8-be72-eec27b24617f, 4-job plan: 1 Scaffold the Vite + Tailwind entry point, 2 Add the Welcome form page, 3 Add the Message Received page, 4 Wire React Router between the two pages). Whether step 0 (stuck feature 4327e359 in test-frontend-3) was done first was asked but not yet answered. First checks call x3 then checks fix-up x3 refused (job 3 / job 4 has no feature check); the feature paused at pause_step checks_fixup with Try again (suggested) / Carry on without it / Stop the feature offered (FR116 way-on choices seen working; screenshot feature-paused-1805-test-frontend-4.png). Owner pressed Try again at 18:08 (failed the same way, 3 attempts, job 3) and again at ~18:21 under an owner-approved one-off live watcher (owner: "Let me watch it live (Recommended)"; read-only GETs of /v1/features/<id>/live every 1 s; script and captures in .harness/evidence/M64/owner-session-2026-10-29/). Captured (verbatim in call02-04.json): in its thinking the model planned 6 scenarios covering all 4 jobs (job 1: 1, job 2: 2, job 3: 1, job 4: 2), then 'Let me write the JSON now.'; the answer in all three attempts is near-identical and ends after the THIRD scenario (job 2) at ~1371 characters, scenarios for jobs 3 and 4 never appear. Server log: every call outcome ok, eval_count 463-548, no num_predict set (jobs.ts:4022 options num_ctx only). NOT root-caused here (implement session may not); unverified lead for the fix: the structured-output format/schema passed to the feature_checks call may cap scenarios at 3 (left from the old 2-4-checks-per-feature rule) while FR112 needs 1-2 per job. Owner, verbatim: "On retry it looks like it was doing a good job then cut off part way and failed again in the same way we need to run a test on this with you monitoring so you can see the issue"; decision on next step, verbatim: "Record it, fix it next (Recommended)". Feature a32f6a77 left paused, not stopped.
- BLOCKED 2026-10-29, fourteenth time (Human Escalation Contract):
  Problem: the live phone run stopped before plan approval again. Writing the feature checks always comes back with only 3 checks, so on a 4-job plan jobs 3 and 4 get none; the checks fix-up and Try again hit the same wall every time (9 tries tonight, 3 last night).
  Requirement/milestone affected: M64-AC2, M64-AC3, AC105; FR112 (1-2 checks per job) and FR116 (checks fix-up).
  Attempts made: 1. Phone session 2026-10-29 in test-frontend-4 (feature a32f6a77): 3 checks tries + 3 fix-up tries refused. 2. Owner Try again 18:08: 3 more refused. 3. Owner Try again ~18:21 watched live: model planned 6 checks for 4 jobs, every answer stops after the 3rd (.harness/evidence/M64/owner-session-2026-10-29/).
  Remaining issue: fix check writing so every job of any plan size gets its checks (confirm first whether the answer format caps checks at 3), then a server restart with the owner's OK, then the phone run redone from step 0.
  Recommended decision: owner chose "Record it, fix it next (Recommended)": run roast-requirements (or a bug-fix milestone before M64) in a fresh session.
- 2026-10-29: the fourteenth BLOCKED's requirements step is done - requirements commit ac88e091 AGREED FR119 (the job list saved before the checks call; one fresh checks writer, never the planning conversation, with room for 2 checks per job; valid checks saved after every attempt; clean retries with a one-line note; try again and a Mac restart carry on from the saved jobs and checks; FR116's fix-up and pause unchanged), FR120 (every turned-down feature-model answer kept with its text, thinking and reason), AC122-AC123, and AC105 amended (redone after AC122-AC123 pass, with the owner's OK for the server restart this needs and a read-only check that test-frontend-4 has no sample code; first the stuck feature 4327e359 in test-frontend-3 unless already done, then try again on paused feature a32f6a77 in test-frontend-4, taken from the plan check to done; a plan of more than 3 jobs is the owner's call). Owner OK 2026-10-29 for updating existing tests that pin the replaced behaviour (feature checks capped at 3; a checks retry carrying its turned-down answer; the job list stored only with its checks), recorded in AC123 and in M63u-M63w. Planned M63u (saved job list, fresh right-sized checks writer, owns FR119) -> M63v (progress saved per attempt, clean retries, try again and restart resume) -> M63w (turned-down answers kept, owns FR120; batch suites AC123) -> M64. M64-AC1 and M64-AC2 re-worded to the amended AC105 (M53-M63w code; restart needed because M63u-M63w change server code, asked first; redo starts with try again on a32f6a77). M64 stays BLOCKED until M63w is DONE.
- BLOCKED 2026-10-29, fourteenth time, updated after planning (Human Escalation Contract):
  Problem: the live phone run cannot go on until the checks writer is fixed: today its answer form holds only 3 checks, so on a 4-job plan jobs 3 and 4 never get checks.
  Requirement/milestone affected: M64-AC1, M64-AC2, M64-AC3 (AC105, amended 2026-10-29 for FR119-FR120: redone after AC122-AC123 pass).
  Attempts made: 1. Phone session 2026-10-29 in test-frontend-4 (feature a32f6a77) paused at the checks fix-up three times (.harness/evidence/M64/owner-session-2026-10-29/). 2. Requirements amended and AGREED ac88e091; M63u-M63w planned before M64.
  Remaining issue: build and review M63u, M63v and M63w; then a read-only Mac re-check, the owner's OK for one server restart (ask first), and the owner's phone session starting with try again on a32f6a77 in test-frontend-4.
  Recommended decision: none needed now; the harness builds M63u to M63w, re-checks the Mac, asks for the restart, and then brings the phone session back to the owner. M64 stays BLOCKED until then.
- 2026-10-30: the fourteenth BLOCKED is RESOLVED - its precondition is met: M63u, M63v and M63w are all DONE (M63w DONE ab51a986). Branch m64-feature-live-phone fast-forwarded (--ff-only) a4bda3cc -> ab51a986. BLOCKED lifted to IN_PROGRESS.
- OWNER DECISION 2026-10-30, answer verbatim to "...The program on the Mac that runs the jobs is still the old version from yesterday, so it does not have the fix yet. It needs one restart... Before restarting, I will check that nothing is running and stop if something is...": "Restart it once (Recommended)". Covers ONE restart of com.harness.server only, not the bundle host. Before restarting the next task confirms nothing is running or queued; if something is, no restart and BLOCKED again with the facts.
- Phone steps for the owner, REWRITTEN 2026-10-30 after M63u-M63w and the T16 restart (SUPERSEDES every earlier list above; follows amended AC105/M64-AC2; labels re-read from source at efa88005 in .harness/evidence/M64/readiness-T16.md "Step list check", verifier-checked; "Features" tab label mobile/src/ui/jobsTabs.ts:20). Expo Go, app from ryans-mac-studio.tailc3648a.ts.net:8081; screenshot each numbered step into .harness/evidence/M64/owner-session-2026-10-30/; mockup https://claude.ai/artifact/VNVWA31yN9PrKU6yFnncSU artboard D-Tabs. Features 45b340bf (test-frontend) and afee12a6 (test-frontend-2) are not used and not touched:
  0. STUCK FEATURE (SKIP if you already did this; at T16 it was still paused, so it looks not yet done). ☰ > "Projects" > tap "test-frontend-3". On the "Features" tab its card shows "Paused". Tap the word "Paused" on the card: a full-screen pop-up with a "Close" button, the feature's commentary and what the model is writing now (or a waiting sentence). Screenshot, "Close". Open the card ("Tap to show its <n> jobs") and tap "Open feature ›". CHECK the feature screen shows "Paused", the line "Paused: The feature model's checks did not fit the expected form 3 times: job 3 has no feature check.", a red line starting "Writing the missing checks failed:", and the buttons "Try again (suggested)", "Carry on without it" and "Stop the feature". Tap the "Paused" state line: the same pop-up opens. Screenshot both, "Close". Then tap "Stop the feature" > in "Stop this feature?" tap "Stop the feature": the state line reads "Stopped" and the buttons go. Screenshot. If the choices or the pop-up are missing, stop here and tell the harness.
  1. TRY AGAIN ON THE PAUSED FEATURE. ☰ > "Projects" > tap "test-frontend-4" (opens on the "Features" tab). Its card shows "Paused" and "Tap to show its 0 jobs" (0 is expected: its plan was never approved). Open the card, tap "Open feature ›". CHECK: state "Paused"; the line "Paused: The checks fix-up (feature checks for jobs 1, 2, 3 and 4) did not fit the expected form 3 times: job 3 has no feature check."; a red line starting "Writing the missing checks failed:"; buttons "Try again (suggested)" and "Carry on without it", and "Stop the feature". Screenshot. Tap "Try again (suggested)". The state line changes to "Planning" and the Paused line, red line and the two choice buttons go ("Stop the feature" stays). Its questions are already answered, so there are no question rounds. While it says "Planning", tap the state line to use the pop-up and screenshot it once. Wait for "Waiting for plan approval" and "The plan".
  2. PLAN-CHECK on "The plan" (4 jobs: 1 Scaffold the Vite + Tailwind entry point, 2 Add the Welcome form page, 3 Add the Message Received page, 4 Wire React Router between the two pages): each job "<n>. <title>", its request, then "Checks:" with that job's checks (name, then Given / When / Then / And lines); a job with no checks shows "no check". Check EVERY job has its own "Checks:" and each check is about what that job builds. If a job shows "no check", a check is about something else, or only one shared "Feature checks" block shows, stop here, do not approve, tell the harness. JOB COUNT (your call): the request was meant for 2-3 jobs and this plan has 4. Approve it anyway, or write in "What should change?" asking for 3 or fewer and tap "Send back with this note" (a fresh plan comes back; redo this check). If it pauses again instead of showing the plan, screenshot and tell the harness; do not keep pressing Try again. Screenshot, then "Approve".
  3. CARD-CHECK: back on Features the closed card shows title, "▸", the request in grey up to two lines, a job bar, the state words on the left (tappable for the pop-up) and "<n> of <m> checks pass" on the right once a check has run, and "Tap to show its <n> jobs". Tap to open: "▾", "Tap to hide its jobs", the job rows ("<n>. <title> <state> ›") and "Open feature ›". Screenshot both. If either does not match the mockup, stop here and tell the harness.
  4. For each job in turn (its row on the open card, or "Open feature ›" then its row): answer its questions, approve its scenarios ("Check these scenarios" > "Approve"), "Allow" or "Refuse" any "Package request" or library step, and at "Ready for sign-off" tap "Approve" (the "Branch: ..." line shows). RED / GREEN / REFACTOR: while the job is running, tap the job screen's state line - its pop-up lists lines like "Task 1: red, the new test fails as expected", "Task 1: green, the checks pass and the task is committed" and "Task 1: refactor, ..." . Screenshot it for each job while it runs (the job's state line is only tappable while the job is asking or running). Also use the feature pop-up once while a job runs. On the feature screen each row "Job <n>: <title> — <state>" has its "Checks:" (or "no check") under it; once checks run each reads "<check name>: Passes", "Fails" or "Not yet runnable". Screenshot after each job.
  5. If the feature pauses: the red line names the step that failed; choose "Try again (suggested)", "Carry on without it", "Skip this job" or "Re-plan the rest" (whichever show; screenshot the choice). Do not tap "Stop the feature" unless you mean to end the run.
  6. When the feature screen shows "Feature done": screenshot the job rows with their checks, "Feature branch: ken-code/feature-<id>" and "Nothing was merged or pushed."
  7. Optional: tap the "Jobs" tab and screenshot that the feature's jobs are not listed there.
  8. If the feature cannot reach done, stop and tell the harness; a failed step is recorded and brought back to you, not repeated.
  After the session the next phase files the feature record (GET /v1/features/a32f6a77-652d-43e8-be72-eec27b24617f) and runs the read-only branch check in test-frontend-4 (M64-AC3), then REVIEW.
- [Verifier notes, T16] (a) Two jobs in state approved (d87a1ed7, 763cdd49, from 2026-10-25/26) are read as "waiting to start" by featureRoutes.ts:66 but as a sign-off state by jobs.ts:876; they did not start after this or the four earlier restarts (jobs before/after identical), recorded not resolved. (b) The readiness script's started-after-head line compares against f1f67565; judged instead by server/shared commit 21f59c1f, same result. (c) The served bundle was re-exported at 06:48:35Z (bytes 4191623 -> 4191648), markers all present.
- BLOCKED 2026-10-30, fifteenth time (Human Escalation Contract):
  Problem: the Mac is ready for the phone test again. The one approved restart is done (M64-T16): the job-running program now has the checks-writer fix (FR119-FR120), feature a32f6a77 in test-frontend-4 is still paused and offers Try again, and test-frontend-4 has no sample code. What is left can only be done by the owner on the iPhone.
  Requirement/milestone affected: M64-AC2 (redo per amended AC105: optional step 0 on 4327e359, then Try again on a32f6a77 taken from the plan check to done, with screenshots), M64-AC3 (read-only branch check after it); AC105.
  Attempts made: 1. M63u-M63w DONE (ab51a986). 2. Owner OK 2026-10-30 "Restart it once (Recommended)"; M64-T16 pre-check (nothing running), one restart (pid 45186 -> 76503), re-check Verdict READY, Sample code NONE, verifier PASS (.harness/evidence/M64/readiness-T16.md, .harness/evidence/M64-T16-verifier.log). 3. Step list rewritten 2026-10-30 (just above) to start with Try again on a32f6a77.
  Remaining issue: the owner's phone session, using the 2026-10-30 step list above. In plain words: the Mac is ready and has the fix. If you have not already done it, first look at the old stuck feature in test-frontend-3 and stop it. Then open test-frontend-4, open the paused feature and tap "Try again". This time it should write checks for all four jobs. When the plan shows, check every job has its own checks, decide whether four jobs is OK or ask for fewer, and then take it through to done, with screenshots along the way. If it pauses again or anything looks wrong, stop and tell the harness rather than pressing Try again over and over.
  Recommended decision: none needed now - run the phone session when convenient.
- 2026-10-30 owner phone session (after the T16 restart): try again on a32f6a77 reached the plan with checks for every job; the owner approved the 4-job plan; job 1 (86c0f29e) was refused 3 times at its scenario proposal and stuck (try 1 a "/" in an invented Given step; tries 2-3 left out or changed the approved check); send back and throw away were offered but refused (no work space) and the phone showed "That job has moved on". Feature a32f6a77 left paused (Try again / Re-plan the rest / Stop offered), job 86c0f29e left stuck, untouched. Evidence and improvements list: .harness/evidence/M64/owner-session-2026-10-30/ (99104cf4). Requirements amended and AGREED 0db8b0ef (FR121-FR128, AC124-AC126, AC105 amended).
- BLOCKED 2026-10-30, sixteenth time, updated after planning (Human Escalation Contract):
  Problem: the live phone run cannot go on until a feature job's proposal keeps its approved checks (put in by code) and model steps with / ( ) { } \ are quoted rather than refused; the run also showed stuck-job buttons that do not work, no note with try again, and phone screen fixes the owner asked for.
  Requirement/milestone affected: M64-AC1, M64-AC2, M64-AC3 (AC105, amended 2026-10-30 for FR121-FR128: redone after AC124-AC126 pass).
  Attempts made: 1. Owner phone session 2026-10-30 in test-frontend-4 (feature a32f6a77): plan approved, job 1 stuck at its scenario proposal after 3 refusals (.harness/evidence/M64/owner-session-2026-10-30/). 2. Requirements amended and AGREED 0db8b0ef; M63x, M63y, M63z, M63za, M63zb planned before M64.
  Remaining issue: build and review M63x to M63zb; then a read-only Mac re-check, the owner's OK for one server restart (ask first - M63x-M63z change server code), and the owner's phone session starting with try again (optional note) on a32f6a77 in test-frontend-4. The phone step list above (2026-10-30) must be rewritten for the new card (one tap opens, boxed arrow, no Open feature button), the live-only pop-up and the note box before the session.
  Recommended decision: none needed now; the harness builds M63x to M63zb, re-checks the Mac, asks for the restart, and then brings the phone session back to the owner. M64 stays BLOCKED until then.
- 2026-10-30: the sixteenth BLOCKED is RESOLVED - its precondition is met: M63x, M63y, M63z, M63za and M63zb are all DONE (M63zb DONE 8f97e38c). Branch m64-feature-live-phone fast-forwarded (--ff-only) 99104cf4 -> 8f97e38c. BLOCKED lifted to IN_PROGRESS. Next: read-only Mac re-check, the owner's OK for one server restart (asked first - M63x-M63z change server code), and the phone step list rewritten for the new card, live-only pop-up and note box before the owner's session.
- BLOCKED 2026-10-30, seventeenth time (Human Escalation Contract):
  Problem: the Mac server (com.harness.server pid 76503) started before the M63x-M63zb server commits, so the scenario-proposal fix, the try-again note and the job-screen actions are not live; one restart needs the owner's OK.
  Requirement/milestone affected: M64-AC1 (then M64-AC2, M64-AC3; AC105 amended 2026-10-30).
  Attempts made: 1. M64-T18 read-only re-check, NOT READY - server stale, nothing running or queued (.harness/evidence/M64/readiness-T18.md, verifier PASS). 2. M64-T19 step list drafted (.harness/evidence/M64/step-list-T19.md); label-table fixes pending (.harness/tasks/M64-T19-handoff-1.md).
  Remaining issue: the owner's OK for ONE restart of com.harness.server (launchctl kickstart -k gui/$(id -u)/com.harness.server; bundle host not restarted), then a READY re-check, finishing M64-T19, and the owner's phone session from the new step list. In plain words: the program on the Mac that runs the jobs is still running yesterday's version, from before today's fixes, so the stuck-job fix and the new note box would not work yet. Nothing is running right now, so restarting it interrupts nothing.
  Recommended decision: restart it once.
- OWNER DECISION 2026-10-30, answer verbatim to "...The program on the Mac that runs your jobs is still the version from this morning... Nothing is running or waiting right now, so a restart interrupts nothing, and your paused feature stays exactly as it is. Restart it?": "Restart it once (Recommended)". Covers ONE restart of com.harness.server only, not the bundle host. Before restarting the next task confirms nothing is running or queued; if something is, no restart and BLOCKED again with the facts. The seventeenth BLOCKED is RESOLVED by this answer; BLOCKED lifted to IN_PROGRESS.
- Phone steps for the owner, REWRITTEN 2026-10-30 after M63x-M63zb and the T20 restart (SUPERSEDES every earlier list above; follows amended AC105/M64-AC2; full list with its Label sources table and try-again code facts in .harness/evidence/M64/step-list-T19.md, every label re-read from source at HEAD, verifier .harness/evidence/M64-T19-verifier-3.log PASS). Screen states were read from the T18 captures and are unchanged in the T20 captures:
  Expo Go, app from ryans-mac-studio.tailc3648a.ts.net:8081. Screenshot each numbered step into .harness/evidence/M64/owner-session-NEXT/ (replace NEXT with the session date). Mockup: https://claude.ai/artifact/VNVWA31yN9PrKU6yFnncSU artboard D-Tabs. Features 45b340bf (test-frontend) and afee12a6 (test-frontend-2) are not used and not touched.
  How the phone works now (so the steps make sense):
  - On the "Features" tab, ONE TAP anywhere on a feature card opens that feature's screen. There is no "Open feature ›" button on the card and no "Tap to show/hide its jobs" line.
  - Each card has a small boxed arrow in its top-right corner ("▸" closed, "▾" open, in a rounded box with a teal border). Tapping ONLY the arrow shows or hides the card's job rows and does NOT open the feature. The job rows are "<n>. <title> <state> ›"; tap a row to open that job. A job that is not started yet shows "Not started"; tapping its row shows its request and a "Builds on: ..." line instead of opening a job.
  - The card's state words are plain text now. They are NOT a button. The progress pop-up opens from the feature screen: tap the state line (for example "Paused", "Planning", "Running, job 1 of 4").
  - The feature pop-up shows ONLY its live part, no commentary list: while the model is writing a reply, "Thinking: ..." and "Answer: ..." lines; while a job runs, that job's live words; otherwise one plain-words line (for example "Getting the next step ready", "Job 1 is starting", "Job 1 is running", "Waiting for you", "Waiting for the Mac"). Its only button is "Close".
  - On every screen with a text box, the box and what you type must stay above the keyboard.
  0. STUCK FEATURE test-frontend-3 (OPTIONAL; features-T18.json shows feature 4327e359 is still "paused" at its checks fix-up, so this is NOT done yet; skip it if you did it already). Tap the menu icon > "Projects" > "test-frontend-3". The "Features" tab opens first. The card for 4327e359 shows "Paused". Do NOT look for a pop-up on the card. ONE TAP the card: the feature screen opens. CHECK the screen shows: state line "Paused"; the grey line "Paused: The feature model's checks did not fit the expected form 3 times: job 3 has no feature check."; a red line "Writing the missing checks failed: The feature model's checks did not fit the expected form 3 times: job 3 has no feature check."; under it a text box with the grey hint "What should change?"; then buttons "Try again (suggested)" and "Carry on without it"; then "Stop the feature". There is no "Skip this job" or "Re-plan the rest" here (the record offers only try again, carry on, stop). Tap the state line "Paused": the pop-up opens full-screen with a "Close" button and ONE live part only (no list of past events; probably the line "Waiting for you"). Screenshot, tap "Close". CHECK on first typing: tap the "What should change?" box and type a few words (optional); the box and the text stay above the keyboard (see step 5). Then tap "Stop the feature" > in the "Stop this feature?" box tap "Stop the feature": the state line reads "Stopped" and the buttons go. Screenshot. If the choices, the note box or the pop-up are missing, stop here and tell the harness.
  1. TRY AGAIN ON THE PAUSED FEATURE a32f6a77 (test-frontend-4). Menu > "Projects" > "test-frontend-4" (opens on "Features"). Its card shows the title "Two-page form screen with React, Tailwind, and React Router", the request in grey, a job bar, the state word "Paused" on the left; no red "waiting for you" line is expected. Tap the card ONCE (anywhere except the arrow): the feature screen opens. Screenshot.
     CHECK the feature screen shows, from the captured record:
     - state line "Paused";
     - grey line "Paused: Job 1 (Scaffold the Vite + Tailwind entry point) is stuck: The model gave no usable scenario proposal in 3 attempts.";
     - red line "A job did not finish: Job 1 (Scaffold the Vite + Tailwind entry point) is stuck: The model gave no usable scenario proposal in 3 attempts.";
     - below it a text box with the grey hint "What should change?" (this is the optional try-again note box) and, under the box, the buttons "Try again (suggested)" and "Re-plan the rest", then "Stop the feature". NOT shown for this pause: "Carry on without it" and "Skip this job" (job 2 builds on job 1, so skip is not offered; carry on is only for the checks fix-up). If either appears, stop and tell the harness.
     - a "Jobs" section with "job 1 of 4" and one row "Job 1: Scaffold the Vite + Tailwind entry point — Stuck". (The card's arrow: "▸"; tapping only the arrow opens "1. Scaffold the Vite + Tailwind entry point Stuck ›", "2. Add the Welcome form page Not started ›", "3. Add the Message Received page Not started ›", "4. Wire React Router between the two pages Not started ›". Screenshot the card with the arrow open once, then close it with the arrow.)
     Typing a note is OPTIONAL. If you want, tap the "What should change?" box and type a short note. The note goes with try again to the retried step only (the new job 1 and its rewrite). Then tap "Try again (suggested)".
     WHAT TRY AGAIN DOES (server code at HEAD): POST /v1/features/{id}/try-again (server/src/http/featureRoutes.ts:543). This feature is paused at pause_step "job" with a paused job, so the route takes the job branch (featureRoutes.ts:558-562) and calls retryFeatureJob (server/src/jobs/featureJobs.ts:302). That sets the feature to state "running", current job 1, progress "job 1 of 4", clears the pause (featureJobs.ts:307), and calls makeJobOf (featureJobs.ts:257): with the server's start-up options at HEAD (server/src/index.ts:147-150 sets featureQuestions, featurePlanning, featureJobs and featureRewrite all true, so featureModel and jobService exist and rewriteJobs at server/src/http/featureRoutes.ts:101 is on) the feature model rewrites job 1's request (with your note, if any) and then a NEW job is created for plan job 1 (startFeatureJob, featureJobs.ts:70; the new job is appended as a second entry for index 1, featureJobs.ts:99). The old stuck job 86c0f29e is NOT remade, reused or deleted: it stays as "Job 1: ... — Stuck". The 4-job plan is already approved (plan_approved_at 2026-10-30T07:11:09Z), so there is no plan-approval step and no question rounds.
     WHAT YOU SHOULD SEE NEXT: the state line changes to "Running, job 1 of 4"; the "Paused: ..." line, the red line, the note box and the choice buttons go ("Stop the feature" stays). Possibly the grey line "Waiting for the Mac: a job is running." for a while. The "Jobs" section shows two rows: "Job 1: Scaffold the Vite + Tailwind entry point — Stuck" (old) and "Job 1: Scaffold the Vite + Tailwind entry point — In progress" (new). Tap the state line "Running, job 1 of 4" and screenshot the pop-up once (live part only; "Close" to leave). If it pauses again straight away, screenshot and tell the harness; do not keep pressing "Try again (suggested)".
  2. JOB CHECK (do this for EACH job in turn; the new job 1 first). Reach a job by tapping its "Job <n>: <title> — <state>" row on the feature screen, or by opening the card's arrow and tapping its row ("<n>. <title> <state> ›"). Answer any questions. When the job reaches "Waiting for you" with "Check these scenarios":
     - CHECK its scenario proposal already holds that job's approved checks, each marked "new": a heading "Scenario: <check name> — new" and every step line ending in "  new". Job 1's check is "Scaffolded project boots and renders a blank page"; job 2's are "Welcome form shows header, placeholder, and disabled submit" and "Submit button enables after typing"; job 3's is "Message page displays header, submitted text, and Back button"; job 4's is "Submit navigates to message page and URL updates" (plan.checks in feature-a32f6a77-T18.json; the check_jobs list is 1,2,2,3,4). If a job's approved check is missing or reworded, screenshot and tell the harness before tapping "Approve". Steps with / ( ) { } \ in them should now be quoted and kept, not refused.
     - CHECK the words Given / When / Then / And show in colour (theme colours, not plain black/white).
     - Then tap "Approve" (box above it: "What should change?" with "Reject" below, only if you want to send it back).
     - CHECK the job screen shows only the buttons the Mac would accept (for a running job: "Stop"; for a stuck or ready job: "Send back", "Throw away", "Files changed" where offered). If you tap something and an action fails, the red line shows the Mac's own reason; screenshot it.
     - STUCK FEATURE JOB: if a NEW job shows "Stuck", with the line "This job belongs to its feature and got stuck before its work started. Open the feature to try again.", the button "Open feature" and the red "Delete job" button, STOP and tell the harness. Do NOT tap "Delete job". The OLD stuck job 86c0f29e DOES show this same line, the "Open feature" button and the red "Delete job" button when you open it from the feature screen's old "Job 1: Scaffold the Vite + Tailwind entry point — Stuck" row: since the restart the Mac reports it with work_started false and actions {"send_back":false,"throw_away":false,"delete":true,"stop":false,"resume":false} (job-86c0f29e-T20.json), so stuckFeatureJobLink (jobsScreen.ts:463-467) returns the line and canDelete (jobDelete.ts:18-19) is true; it shows no "Send back", "Throw away", "Stop" or "Resume". That is expected for the old job: screenshot it once, do not delete, and do not stop the session for it.
     - RED / GREEN / REFACTOR: while the job is running or clarifying, its state line is a button (tap "Running" or "Clarifying"; it is plain text in other states). The job pop-up has "Close" and a list of lines like "Task 1: red, the new test fails as expected", "Task 1: green, the checks pass and the task is committed", "Task 1: refactor, the tidy-up passed every check and was kept" (other refactor outcomes: "Task 1: refactor, nothing to tidy"; "Task 1: refactor, the tidy-up failed a check and was thrown away; the green commit stands"). A failed red or green reads "Task 1: red, sent back - <detail>" (or "green"). Screenshot the pop-up for each job while it runs, then "Close". The job pop-up still shows its commentary list; only the FEATURE pop-up lost it.
     - A "Package request" shows "Allow" and "Refuse" buttons; a "Library step replacement" shows "Allow" and "Refuse" too. Choose and screenshot.
     - At "Ready for sign-off" tap "Approve" (the "Branch: ..." line shows afterwards).
     Back on the feature screen each row "Job <n>: <title> — <state>" has its "Checks:" (or "no check") under it; once checks run each reads "<check name>: Passes", "Fails" or "Not yet runnable". Screenshot after each job. Use the feature pop-up (tap the feature screen's state line) once while a job runs: it shows that job's live words, or a plain line such as "Job 1 is running" - no commentary list.
  3. FIRST TYPING CHECK (once, the first time you type in any box this session, for example the "What should change?" box in step 0 or 1, or a question answer): the box and the text you type stay above the keyboard; a growing multi-line box scrolls up with each new line. If the box or the text is hidden by the keyboard, screenshot and stop here and tell the harness.
  4. CARD CHECK against the D-Tabs mockup. On "Features" the closed card shows: title, the boxed arrow "▸" in the top-right corner, the request in grey up to two lines, a job bar, the state words on the left (plain text) and "<n> of <m> checks pass" on the right once a check has run; if a job is waiting for you, the red line "Job <n> of 4: waiting for you". Tap ONLY the arrow: the box shows "▾" and the job rows "<n>. <title> <state> ›" appear in a box, and the feature screen does NOT open. Tap the arrow again to hide them. Then tap the card body once: the feature screen opens. Screenshot closed and open. There must be no "Open feature ›" line and no "Tap to show its <n> jobs"/"Tap to hide its jobs" line. If the card, the arrow or the one-tap open does not match the mockup, stop here and tell the harness.
  5. If the feature pauses again: the grey "Paused: ..." line and the red line (for example "A job did not finish: ...", "Making a job failed: ...", "Bringing the branch up to date failed: ...") name the step that failed; the buttons shown are only those the Mac offers, from "Try again (suggested)", "Carry on without it", "Skip this job", "Re-plan the rest", with the optional "What should change?" box above them when "Try again (suggested)" is offered. Screenshot the choice. Type a note only if you want the retried step to change; it goes to that retried step only. Do not tap "Stop the feature" unless you mean to end the run.
  6. DONE: when the feature screen shows "Feature done", screenshot the job rows with their checks, the line "Feature branch: ken-code/feature-a32f6a77-652d-43e8-be72-eec27b24617f" (the branch recorded on the feature; the line reads "Feature branch: unknown" only if none is recorded) and "Nothing was merged or pushed." If no feature checks ran it reads "No feature checks were run".
  7. Optional: tap the "Jobs" tab and screenshot that the feature's jobs are not listed there (only jobs not made by a feature).
  8. If the feature cannot reach done, stop and tell the harness; a failed step is recorded and brought back to you, not repeated.
  After the session the next phase files the feature record (GET /v1/features/a32f6a77-652d-43e8-be72-eec27b24617f) and runs the read-only branch check in test-frontend-4 (M64-AC3), then REVIEW.
- [OPTIONAL, from M64-T19 verifier 3] Step 2 quotes the job state "Waiting for you" but its Label sources row cites the feature-state word at mobile/src/ui/featureScreen.ts:17; the job-state word is at mobile/src/ui/jobsScreen.ts:24. The text exists at HEAD; not corrected.
- [Verifier note, T20] After the restart every job carries actions and work_started (M63y). Job 86c0f29e: stuck, actions {send_back:false, throw_away:false, delete:true, stop:false, resume:false}, work_started false, so its job screen shows the stuck line, "Open feature" and "Delete job" - the step list tells the owner to screenshot it and not to delete it.
- BLOCKED 2026-10-30, eighteenth time (Human Escalation Contract):
  Problem: the Mac is ready for the phone test again; only the owner's phone session remains.
  Requirement/milestone affected: M64-AC2, then M64-AC3 (AC105 amended 2026-10-30).
  Attempts made: 1. Owner OK 2026-10-30 "Restart it once (Recommended)"; M64-T20 pre-check (nothing running), one restart (pid 76503 -> 95088), re-check Verdict READY, Sample code NONE, verifier PASS (.harness/evidence/M64/readiness-T20.md). 2. M64-T19 step list finished and verifier-checked (.harness/evidence/M64/step-list-T19.md; steps just above).
  Remaining issue: the owner's phone session from the step list just above. In plain words: the Mac now runs today's fixes and nothing was lost. Optionally stop the old stuck feature in test-frontend-3 first. Then open test-frontend-4, tap the paused feature once, and tap "Try again" (you can type a note in the box first). Take each job through: check its proposal holds its approved checks marked new, approve, watch it run, sign it off. Screenshots go into .harness/evidence/M64/owner-session-2026-10-30b/ (or any folder, and say where). If something looks wrong, stop and tell the harness rather than retrying.
  Recommended decision: none needed - run the phone session when convenient, then tell the harness it is done or where it stopped.
- BLOCKED 2026-10-30, nineteenth time, updated after planning (Human Escalation Contract):
  Problem: requirements commit 12540a84 (FR129, AC127-AC128, AC105 amended) makes the phone run wait until the new check layout is built and passes AC127-AC128, so the owner sees it during the run.
  Requirement/milestone affected: M64-AC1 (readiness now includes the bundle host serving the FR129 code), M64-AC2, M64-AC3; AC105 amended 2026-10-30 for FR129.
  Attempts made: 1. Eighteenth BLOCKED (above): Mac READY after the T20 restart (.harness/evidence/M64/readiness-T20.md), step list T19 finished; the owner's phone session had not started. 2. On the plan screen the owner asked for a clearer check layout, chose Option A and "Before the phone test"; requirements AGREED 12540a84; M63zc and M63zd planned before M64.
  Remaining issue: build and review M63zc (check layout on plan approval and the feature screen, And purple, contrast test) and M63zd (the layout on a job's check approval and sign-off; then mobile typecheck and the full mobile suite, AC128). Then a read-only readiness re-check that also confirms the bundle host serves the FR129 code; FR129 is phone-only, so no server restart is expected, and any server or bundle-host restart is asked for first and done only with the owner's OK. Before the session, re-check the phone step list .harness/evidence/M64/step-list-T19.md (and the copy above) against the new layout: step word in its own coloured column, And in purple, each check in its own box with its name in bold, "CHECKS · n" labels, *new* as a badge instead of a trailing "new" (step 2 currently tells the owner to look for "— new" and lines ending in "  new"), and tick/cross lines on sign-off. Then the owner's phone session. In plain words: you asked for the checks to be easier to read before the phone test, so the phone test waits until that is built and checked; nothing else changes and nothing on the Mac needs restarting for it.
  Recommended decision: none needed now; the harness builds M63zc and M63zd, re-checks the Mac and the step list, and brings the phone session back to the owner. M64 stays BLOCKED until then.
- OWNER DECISION 2026-11-03, answer verbatim to the question whether to lift the hold now that M63zc and M63zd are done and run the read-only Mac readiness re-check and the step-list re-check: "Yes, carry on (Recommended)".
- 2026-11-03: the nineteenth BLOCKED is RESOLVED - its precondition is met: M63zc DONE (11185547) and M63zd DONE (96369215), both DONE in state.json and milestones.md. M64 lifted to IN_PROGRESS; branch m64-feature-live-phone fast-forwarded (--ff-only) fe96e0c1 -> 96369215. Next: archive M63zc detail (M64-T21), read-only Mac readiness re-check with no restart incl. the bundle host serving the FR129 check layout (M64-T22), phone step list re-check against the FR129 layout (M64-T23).
- BLOCKED 2026-11-03, twentieth time (Human Escalation Contract):
  Problem: the old stuck feature 4327e359 in test-frontend-3 is no longer stuck. On 2026-10-30 at 16:10Z its "Try again" was tapped and at 16:14Z its plan approved; it is now running ("job 1 of 4") and its job 1 c987393d waits for approval. M64-AC2 and step 0 of the step list expect it paused (check its three choices and the pop-up, then stop it), which can no longer be done as written. Also the iPhone was offline in Tailscale at the check (last seen 1m ago).
  Requirement/milestone affected: M64-AC2 (step 0), then M64-AC3; M64-AC1 Mac half is READY (server fresh, bundle host serves FR129, no restart needed).
  Attempts made: 1. M64-T22 read-only re-check (.harness/evidence/M64/readiness-T22.md, verifier confirmed): server and bundle host fresh, FR129 layout served, Sample code NONE; NOT READY only for the phone offline and 4327e359 running. 2. M64-T23 step list update for the new check layout: step text correct but source citations failed verification; saved as .harness/evidence/M64-T23-attempt3.patch, to be finished (Top, attempt 4) together with the step-0 rewrite once the owner answers.
  Remaining issue: the owner's decision on 4327e359, then T23 attempt 4 (step list finished), then the owner's phone session. In plain words: the Mac is ready and nothing needs restarting. But the old stuck feature in your other test project is no longer stuck - on 30 October someone tapped "Try again" on it and approved its plan, so it has started again and its first job is waiting for you. The plan was to look at it while stuck and then stop it; that can't be done now. Your phone also looked asleep when checked - open Tailscale on it before the session.
  Recommended decision: stop that old feature at the start of your phone session (one tap on "Stop the feature" on its screen), and count the stuck-screen check as already done because its "Try again" button was used. Other options: let it carry on and finish it too (a longer session, and it shares the Mac with the main test one job at a time), or leave it untouched (it sits waiting for you forever).
- OWNER DECISION 2026-11-03, answer verbatim to the twentieth BLOCKED question on feature 4327e359 (options offered: "Stop it (Recommended)" - one tap on 'Stop the feature' at the start of the phone session, and the stuck-screen check counts as done because its 'Try again' has already been used; "Let it finish too"; "Leave it alone"): "Stop it (Recommended)".
- 2026-11-03: the twentieth BLOCKED is RESOLVED by that answer; M64 back to IN_PROGRESS. How M64-AC2's stuck-feature part is satisfied under it: AC2 (and AC105, amended 2026-10-29: 'checks the stuck feature 4327e359 ... as above (unless already done)') asks that 4327e359 offers try again, carry on without it and stop, that tapping its state shows the pop-up, and that it is then stopped. NOT observed live: its three paused choices and the pop-up on its paused screen - its 'Try again' was already tapped 2026-10-30T16:10:56Z and its plan approved 16:14:41Z (readiness-T22), so it is no longer paused and that screen cannot be shown. The owner accepted on 2026-11-03 that this check counts as done because its 'Try again' has been used; this is recorded as an owner decision, not as observed evidence. STILL REQUIRED live: the owner stops 4327e359 with 'Stop the feature' at the start of the phone session, with a screenshot (step 0 of .harness/evidence/M64/step-list-T19.md). No requirement text changes: the 'unless already done' clause plus the owner's decision covers it, so no requirements round is needed.
- BLOCKED 2026-11-03, twenty-first time (Human Escalation Contract):
  Problem: the phone step list update (M64-T23) is finished in content but has not passed its independent check, and its retry ladder is used up (Mid attempt 3 FAIL, Top attempt 4 FAIL). The steps the owner reads are confirmed right, including the new step 0 (stop feature 4327e359 with 'Stop the feature', per the owner's 'Stop it (Recommended)') and the Tailscale line. What fails is the list's own source-reference table: two rows point at the wrong line.
  Requirement/milestone affected: M64-AC2 (step list preparing the owner's phone session); M64-AC3 follows.
  Attempts made: 1. T23 attempt 3 (Mid): step text right, 7 reference rows pointed at render sites (.harness/evidence/M64-T23-verifier.log). 2. T23 attempt 4 (Top): those fixed, step 0 rewritten, Tailscale line added; verifier FAIL on 2 rows - Given/When/Then/And colour lines in mobile/src/ui/stepKeywords.ts cited one line too low (:26-27.. should be :27-28, :29-30, :31-32, :33-34; confirmed by the orchestrator reading the file), and the 'Scenario: <name> — new' row missing mobile/src/ui/jobsScreen.ts:236. Saved unaccepted as .harness/evidence/M64-T23-attempt4.patch; step-list-T19.md at HEAD is the T19 version (old step 0).
  Remaining issue: the 2 line references (plus the optional 'Feature branch:' row, worktree.ts:52 -> featureFinish.ts:96), then the owner's phone session. In plain words: the new phone instructions are written and checked - what you would read and tap is right. Only two of the 'where this text comes from in the code' notes at the back point at the wrong line, one line off. The rules say after two failed tries at this, a person decides.
  Recommended decision: let the harness apply the saved version and fix those two line numbers as one small, separately checked job (minutes, no cost to you, nothing you read changes); then it hands you the phone session. Other option: skip the fix and use the saved version as it is - the instructions are correct, only two code references at the back are a line off.
- OWNER DECISION 2026-11-03, answer verbatim to the twenty-first BLOCKED question on the M64-T23 step list (options offered: "Fix the two notes first (Recommended)" - apply the saved attempt-4 version and fix those line numbers as one small, separately checked job; "Use it as is"): "Fix the two notes first (Recommended)".
- 2026-11-03: the twenty-first BLOCKED is RESOLVED by that answer; M64 back to IN_PROGRESS. Next: M64-T24 (Cheap, BOUNDED_LOW_RISK, packet .harness/tasks/M64-T24.md) applies .harness/evidence/M64-T23-attempt4.patch to .harness/evidence/M64/step-list-T19.md and corrects only the mis-cited Label sources references (stepKeywords.ts Given/When/Then/And lines -> :27-28, :29-30, :31-32, :33-34 and stepAnd use :34; "Scenario: <name> — new" row adds jobsScreen.ts:236; "Feature branch:" rows checked against featureFinish.ts:96). No step text change, no restart, nothing on the live Mac changed.
- BLOCKED 2026-11-03, twenty-second time (Human Escalation Contract):
  Problem: everything the harness can do for M64 is done; what remains is the owner's live phone session, which only the owner can run.
  Requirement/milestone affected: M64-AC2 (live run on the iPhone: stop 4327e359, then a32f6a77 to done) and M64-AC3 (feature branch read-only check after done); AC105.
  Attempts made: 1. M64-T22 readiness (.harness/evidence/M64/readiness-T22.md): Mac server and bundle host fresh, FR129 layout served, no restart needed, test-frontend-4 Sample code NONE; iPhone was offline in Tailscale at check time. 2. M64-T23 attempt 4 + M64-T24 (owner "Fix the two notes first (Recommended)"): step list .harness/evidence/M64/step-list-T19.md finished and verifier PASS (.harness/evidence/M64-T24-verifier.log), 9f0693b2. No server or bundle-host restart; nothing on the live Mac changed.
  Remaining issue: the owner's phone session from .harness/evidence/M64/step-list-T19.md: open Tailscale (connected) then Expo Go; step 0 stop feature 4327e359 in test-frontend-3 with "Stop the feature" and confirm "Stopped"; then steps 1-6 take feature a32f6a77 in test-frontend-4 to "Feature done" (Try again (suggested) on its paused job 1, approve each job's checks and sign each off, screenshot each stage into .harness/evidence/M64/). Then the harness does the read-only branch check (M64-AC3).
  Recommended decision: run the phone session when you have about an hour, following the step list, and tell the harness when it is done or where it stopped. If anything on the phone looks different from the list, take a screenshot, stop, and tell the harness - do not retry it.
- OWNER SESSION 2026-11-04 (phone clock 15:34-15:36), recorded in a recording-only phase (nothing on the live Mac changed, no restart, no POST/PUT/DELETE): step 0 DONE (4327e359 'Stopped', job 1 'Thrown away'; owner: "Test job 3 looks okay."); step 1 in progress (owner: "Test job 4 I've pressed rerun"). Owner observation verbatim: "I can see the progress when I press running 1 of 4 but when I pressed the bigger text job 1… it still says stuck, this would be confusing for a user". Owner asked how to proceed; options offered "Keep testing, fix later (Recommended)" and "Pause, fix it first"; owner chose verbatim: "Keep testing, fix later (Recommended)". Screenshots and snapshot: .harness/evidence/M64/owner-session-2026-11-04/
- FOLLOW-UP (not implemented; needs a requirements round later; not root-caused): while a paused feature's try again is running, the feature screen says Running ('Running, job 1 of 4') but the current job row and the job screen still say 'Stuck' with the old error (job 1 row 'Job 1: Scaffold the Vite + Tailwind entry point — Stuck'; job screen 'Stuck: scenario_proposal is failing' with JSON). The owner finds this confusing. Evidence: .harness/evidence/M64/owner-session-2026-11-04/05-..., 06-..., snapshot-a32f6a77.md (the retry runs as a new job 7803dada while the old stuck job 86c0f29e stays listed). Also seen, recorded only: /live 'waiting' text says 'Job 1 is starting' while job 7803dada is in stage checking.
- OWNER DECISION 2026-11-04 (phone clock ~16:06), answer verbatim to the question on job 7803dada stuck at step_definition_review (owner: "This step is now stuck and failing"; options offered: "Try again, with a note (Recommended)" with suggested note "Don't use any helper file that isn't in the plan. Start the dev server directly in the test.", "Stop the test here", "Try again, no note"): "Try again, no note".
- FOLLOW-UP (not implemented; needs a requirements round later; not root-caused): in feature a32f6a77 a feature job's step definitions (job 7803dada) imported a helper file outside the approved change (startDevServer from ../../src/dev-server.ts, which does not exist) and the step-definition review exhausted its attempts (stuck: "The step definitions failed their checks 4 times; the last failure was the step-definition review."). Evidence: .harness/evidence/M64/owner-session-2026-11-04/08-1606-tf4-new-job1-stuck-step-definition-review.png, job-7803dada-T26.json, snapshot-a32f6a77-T26.md.
- The earlier FOLLOW-UP 'Stuck label while try again runs' (above) is kept unchanged.
- OWNER CONFIRMATION 2026-11-04 (phone clock ~16:15): the 16:09 try again (try_again at 16:09:24Z, M64-T26) was the owner's, verbatim: "Trying again now if this fails we'll need to make this more robust". Owner's intent, recorded: if this try fails, stop the test and make job 1 (the feature job's step-definition stage) more robust before retesting.
- OWNER OBSERVATION 2026-11-04 (phone clock 16:15, screenshot 09-1615-tf4-feature-screen-job1-listed-per-try.png), verbatim: "I don't like how we have a job for each try that fails, this doesn't look right and is unclear. I think we should just have the latest on here".
- OWNER DECISION 2026-11-04 (~16:15), question: how to treat failed tries once only the latest shows; options offered "Tuck them away (Recommended)" (only the latest try shows, with a small tappable line like '2 earlier tries' to see what went wrong) and "Hide them completely"; owner chose verbatim: "Tuck them away (Recommended)".
- OWNER DECISION 2026-11-04 (~16:15), question: keep testing or stop; options offered "Keep testing, fix later (Recommended)" and "Stop and fix first"; owner chose verbatim: "Keep testing, fix later (Recommended)".
- FOLLOW-UP (not implemented; needs a requirements round first, not built): the feature screen and the feature card list each try of a job as a separate job (e.g. 'Job 1: Scaffold the Vite + Tailwind entry point — Stuck' and another 'Job 1: ... — In progress', each with its own CHECKS · 1 box). Show only the latest try per job, with failed earlier tries tucked behind a tappable 'n earlier tries' line (owner choice "Tuck them away (Recommended)"). Relates to the existing FOLLOW-UP 'Stuck label while try again runs' (same root: a try again runs as a new job while the old stuck job stays listed). Evidence: .harness/evidence/M64/owner-session-2026-11-04/09-1615-tf4-feature-screen-job1-listed-per-try.png.
- OWNER QUESTION 2026-11-04 (phone clock ~16:19, screenshot 10-1619-tf4-job1-try3-check-these-scenarios.png), verbatim: "Why is this asking me to reapprove a test plan I've already approved for a previous try of this job".
- HARNESS ANSWER given to the owner 2026-11-04 (~16:19), recorded as the explanation given, not a root cause: a try again starts a fresh copy of the job, which re-proposes its checks and asks for approval again; the earlier approval belonged to the old copy; the check text shown is identical to the earlier one. Owner was told to approve.
- OWNER ACTION 2026-11-04 (phone clock ~16:19-16:20), verbatim: "Okay and approve tapped" (owner approved the checks on the current try of job 1).
- FOLLOW-UP (not implemented; needs a requirements round first, not built, not root-caused; linked to the FOLLOW-UP 'show only the latest try per job' above, same root: a try again runs as a new copy of the job): a retried job should not ask the owner to re-approve checks already approved on an earlier try of the same job (here the check text was identical to the one approved before). Evidence: .harness/evidence/M64/owner-session-2026-11-04/10-1619-tf4-job1-try3-check-these-scenarios.png.
- OWNER REPORT 2026-11-04 (phone clock 16:42, screenshot 11-1642-tf4-job1-failed-again-attempts.png), verbatim: "Failed again on retry". M64-T27 lookup: the current try of job 1 (0bbe98be) went stuck at 16:26:58Z (failing_check step_file_checks; last failure the typecheck) and feature a32f6a77 paused (choices try_again / replan / stop, unanswered); the attempt list on the screenshot is the old try 7803dada's. Per the owner's 16:09 intent, the live test stops here and job 1's step-definition stage is made more robust before retesting. Feature a32f6a77 left paused on the Mac as it is.
- FOLLOW-UP (not implemented; needs a requirements round first; not root-caused): make a feature job's step-definition stage robust. Two tries of job 1 in a32f6a77 each failed 4 attempts: 7803dada (step-definition review x3: Given reads vite.config.ts via this.context.fs and swallows ENOENT; no-op Given setting a placeholder true; imports non-existent startDevServer from ../../src/dev-server.ts; plus typecheck exit 2) and 0bbe98be (typecheck exit 2 x2; lint exit 1; step-definition review: imports non-existent './dev-server-wrapper.ts'). Evidence: job-7803dada-T27.json, job-0bbe98be-T27.json, snapshot-a32f6a77-T27.md, screenshots 08-1606 and 11-1642.
- FOLLOW-UP (not implemented; recorded only): the job-1 screen the owner had open at 16:42 showed the old try's attempt list, so the owner could not tell from it that the current try had failed separately (relates to 'show only the latest try per job').
- BLOCKED 2026-11-04, twenty-second time, updated after the owner's retry failed (Human Escalation Contract):
  Problem: the live run stopped at job 1 of feature a32f6a77 after the owner's retry failed at the step-definition stage (current try 0bbe98be stuck 16:26:58Z, failing_check step_file_checks, 4 attempts: typecheck, step-definition review, lint, typecheck; the earlier try 7803dada failed the same stage). Per the owner's 16:09 intent the test stops here.
  Requirement/milestone affected: M64-AC2 (live run: a32f6a77 to done) and M64-AC3 (branch read-only check after done); AC105.
  Attempts made: 1. M64-T22 readiness and M64-T24 step list (see above). 2. Owner session 2026-11-04 15:34-15:36: step 0 done (4327e359 Stopped); step 1 Try again tapped on a32f6a77; M64-T25 snapshot: retry ran as new job 7803dada. 3. 16:06: job 7803dada stuck at step_definition_review (imports a non-existent helper outside the approved change); brought to the owner per AC105; owner chose "Try again, no note". M64-T26 snapshot (verifier PASS): try_again recorded 16:09:24Z, new job 0bbe98be clarifying. 4. ~16:15: owner confirmed the 16:09 try again ("Trying again now if this fails we'll need to make this more robust"); chose "Tuck them away (Recommended)" and "Keep testing, fix later (Recommended)". 5. ~16:19-16:20: owner re-approved the identical checks on 0bbe98be. 6. 16:42: owner "Failed again on retry" (screenshot 11-1642, showing the old try's attempts); M64-T27 snapshot (verifier PASS, fresh GET 16:45:13Z): 0bbe98be stuck since 16:26:58Z, feature paused (try_again / replan / stop, unanswered). Nothing on the Mac was stopped, skipped or retried by the harness.
  Remaining issue: a requirements round (fresh session, roast-requirements) covering (a) making the feature job's step definitions robust (FOLLOW-UP above, both tries' attempt reasons recorded) plus the four recorded follow-ups: (b) 'Stuck' label while a try again runs; (c) one row per try -> show only the latest with 'n earlier tries' tucked away; (d) no re-approval of already-approved checks on a retry; (e) step definitions using a helper file outside the approved change. Then implement, then redo the phone run. Feature a32f6a77 is left paused on the Mac as it is.
  Recommended decision: leave the feature paused as it is and start the requirements round in a fresh session; redo the phone run after the fixes are built.
- OWNER DECISION 2026-11-04, answer verbatim to the question whether to lift the hold and start building the agreed fixes (options offered: "Yes, build the fixes (Recommended)" - the harness splits today's agreed fixes into small pieces and builds and checks them one at a time, then brings the phone test back; paused feature a32f6a77 stays on the Mac untouched until then; and "Not yet, keep it on hold"): "Yes, build the fixes (Recommended)".
- 2026-11-04: the twenty-second BLOCKED's remaining issue (a requirements round) is done - requirements commit 3680f863 (FR130-FR133, AC129-AC131, AC105 amended), AGREED by the owner 2026-11-04 - and on the decision above M63ze, M63zf, M63zg and M63zh were planned before M64 (planning only; nothing built, nothing on the live Mac touched, a32f6a77 left paused). M64-AC1 and M64-AC2 and the outcome were updated only as AC105's 2026-11-04 amendment requires (redo by re-plan the rest; test-frontend-3 step not repeated; readiness includes the FR130-FR133 code and the server restart it needs, asked for with the owner's OK). Recorded follow-ups now covered: (a) step definitions robust -> FR130/FR131 (M63zf, M63ze); (b) 'Stuck' label while a try again runs and (c) one row per try -> FR133 (M63zh); (d) no re-approval on a retry -> FR132 (M63zg). Not covered by FR130-FR133 and left as recorded follow-ups: (e) step definitions importing a helper file outside the approved change; the old try's attempt list on the job screen beyond FR133's earlier-try banner; the pop-up's 'Job 1 is starting' wording (left out of this round by the owner).
- BLOCKED 2026-11-04, twenty-third time, updated after planning (Human Escalation Contract):
  Problem: requirements commit 3680f863 (FR130-FR133, AC129-AC131, AC105 amended) makes the phone run wait until the agreed fixes are built and pass AC129-AC131; the redo is then re-plan the rest on the paused feature a32f6a77.
  Requirement/milestone affected: M64-AC1 (readiness now includes the FR130-FR133 code and the server restart it needs), M64-AC2 (redo by re-plan the rest), M64-AC3; AC105 amended 2026-11-04.
  Attempts made: 1. Twenty-second BLOCKED (above): the live run stopped at job 1 of a32f6a77 after two tries failed their step definitions; requirements round done and AGREED 2026-11-04 (3680f863). 2. Owner decision 2026-11-04 "Yes, build the fixes (Recommended)"; planning phase added M63ze (FR131 send-back), M63zf (FR130 provable-check rule), M63zg (FR132 retry keeps checks) and M63zh (FR133 latest try only, then AC131 full suites) before M64.
  Remaining issue: build and review M63ze, M63zf, M63zg and M63zh; then a read-only readiness re-check, the server restart asked for with the owner's OK, the step list rewritten for re-plan the rest, and the owner's phone session. In plain words: the fixes the owner agreed today are being built in four small pieces, each checked on its own; the paused feature stays on the Mac untouched until the phone test comes back.
  Recommended decision: none needed now; the harness builds M63ze-M63zh and brings the phone session back to the owner. M64 stays BLOCKED until then.
- Owner decision 2026-11-05 (recorded by the M64 implementation phase): question asked, verbatim: "All four fixes you agreed yesterday are built and checked (the last one finished this morning). The live phone test is next. Your Mac's server is still running the old code, so it has to be restarted once to pick up the fixes. Nothing is running on it right now; the paused feature stays where it is and is picked up after the restart. The restart takes about a minute, and the Mac's chat is unavailable for that minute. After that I check everything is ready and give you the steps for your phone. OK to restart it once?" Owner answer, verbatim: "Restart it once (Recommended)" - "I check the Mac first (looking only, no changes), restart the server once, check again, then hand you the phone steps. About a minute of downtime." Scope: exactly ONE restart of com.harness.server; not a bundle-host restart, no POST/PUT/DELETE to the live server, paused feature a32f6a77 not touched. The question's "nothing is running right now" was not verified when asked; the read-only pre-check must verify it, and if a job or feature step is running or holding the queue there is no restart. M63ze-M63zh DONE (M63zh at 4c699b4d); m64-feature-live-phone fast-forwarded to 4c699b4d (no merge commit, nothing pushed, main untouched). Status BLOCKED -> IN_PROGRESS.
- Open readiness item 2026-11-05 (T28): after the 22:13Z bundle download, three full-bundle GETs (verifier x2, orchestrator x1, ~22:17-22:28Z) timed out with 0 bytes while the manifest answered 200 and the bundler log showed fast builds; re-probe before handing the owner the phone steps. A bundle-host restart is not covered by the 2026-11-05 OK.
- Follow-ups from T29 verification (non-blocking): step list line 48 cites the tab-bar record as milestones.md:2832 (it is 2834); line 62 'five feature checks' would be exact as 'five scenario checks'; the re-plan keeps checks by plan position (isKept), so the checks the owner approved on job 1's two tries on 2026-11-04 are not reused - the new plan's checks are approved again (step 2).
- BLOCKED 2026-11-05, twenty-fourth time, waiting for the owner's phone session (Human Escalation Contract):
  Problem: the live run on the owner's iPhone (M64-AC2) needs the owner; the Mac side is ready.
  Requirement/milestone affected: M64-AC2 (redo by re-plan the rest on a32f6a77, test-frontend-4), then M64-AC3; AC105 amended 2026-11-04.
  Attempts made: 1. Owner OK 2026-11-05 "Restart it once (Recommended)" recorded; T28 pre-check found nothing running or holding the queue, one restart of com.harness.server at 2026-11-05T22:13:12Z (pid 95088 -> 54255), readiness re-check Verdict READY (.harness/evidence/M64/readiness-T28.md; phone online in Tailscale; test-frontend-4 Sample code NONE; a32f6a77 still paused offering replan). 2. T29 rewrote the step list for re-plan the rest (.harness/evidence/M64/step-list-T19.md), every label checked against current app source (verifier 184/184). 3. Bundle host not restarted; it serves the FR129/FR131/FR133 phone code (4221314-byte bundle, markers counted); Mac-side GETs on the Tailscale hostname URL timed out 22:17-22:28Z while the local URL answered in 1.6 s (.harness/evidence/M64/T28-orchestrator-bundle-recheck.log) - the phone's own path is proven only by the phone opening the app.
  Remaining issue: the owner's phone session. In plain words: the Mac has been restarted once and is ready. The paused feature is waiting for you to tap "Re-plan the rest". The step list walks you through it. If the app will not open on your phone, stop and say so (the Mac's app-sending part has not been restarted and would need a separate OK).
  Recommended decision: run the phone session from .harness/evidence/M64/step-list-T19.md: open Tailscale, open Expo Go, then test-frontend-4, the paused feature, "Re-plan the rest"; check the new plan gives every job its own checks about what that job builds before approving; send screenshots of each stage.
- Owner request 2026-11-06 07:2xZ, mid phone run (verbatim): "Okay, we need a way of speeding up the process of running the tests for this app. So what I'd like to do is to have an automated way where you can try and do the end-to-end test that I'm running at the moment. You can actively monitor the steps where it's going wrong, and then you can suggest fixes back to me that will be implemented through the harness, reviewed, and then the test rerun till we're at a point where we're at a working version of this application." New scope, not part of M64: needs a roast-requirements round (fresh session) before anything is built. Not implemented here.
- Observed 2026-11-06 07:18Z (owner screenshot + read-only GET /v1/features/a32f6a77): after "Re-plan the rest" the feature state is planning (replan.from_index 1, updated 07:17:56Z) but the feature screen still lists the old plan's job 1 as "Stuck" until the new plan arrives. Confusing to the owner; candidate fix for the next requirements round. Not a failed step.
