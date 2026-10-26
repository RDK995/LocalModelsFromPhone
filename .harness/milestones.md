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

### Architecture

C1, C2, C3, C4, C5, C7, C8, C10, C11; new job/project component pending owner agreement (see Follow-ups)

### As-Built

not run: proof-only milestone closed on owner sign-off; no code of its own

### Acceptance Criteria

- [x] **M52-AC1**: If the server is not already running code at or after the last server/ commit before the phone run (FR98 and FR99 are phone-only, so after the 2026-10-25 T6 restart no restart is expected), the owner is asked and agrees before it is restarted (answer recorded verbatim); a read-only readiness check then shows the server serving that code and the bundle host serving the phone code through M51zzzn, including the FR93-FR99 code.
- [x] **M52-AC2**: Screenshots from the owner's iPhone in Expo Go, from a phone run after AC97-AC99 pass, redone from step 0 and reusing m52-ts, show: the FR85 menu open; the Projects create form with the keyboard open (FR86); tapping m52-ts on Projects to open its jobs (FR89) and the Jobs project filter in use (FR90); New job without its own project row (FR99); if the job asks questions, one question on screen, Back used once and the check page (FR92); the progress pop-up with live AI words on a clarifying job and on a running job (FR93, FR94); the "What should change?" box above Approve and Reject (FR95); deleting a job and the small "Delete all dead jobs" link at the bottom of the list (FR96, FR98); the Files changed list and a whole-file view (FR97); the job screen during the run before and after closing and reopening the app; and a package request answered (or none appearing, reported).
- [x] **M52-AC3**: A screenshot shows chat refused with "A coding job is running — wait for it or stop it" while the job runs, and one shows the sign-off screen and the job *approved* with its branch named.
- [x] **M52-AC4**: Afterwards a read-only check on the Mac shows the branch `ken-code/<job id>` exists, is not merged into the project's checked-out branch and was not pushed; the screenshots and the job record are saved under `.harness/evidence/M52/`.

### Baseline

6897e53 on m52-iphone-proof

### Evidence

- T1 (read-only readiness + phone facts) - Mid (ORDINARY_IMPLEMENTATION: read-only live-environment readiness across server, bundle host and app source), attempt 3, worker PASS; verifier reported FAIL solely because the packet's readiness-script Tests line exits 1 on the started-after-head line the packet itself anticipated (HEAD is .harness-only); verifier independently confirmed process start after 7f488338, bundle contains 74d15c1's strings, 68 jobs none holding the queue, iPhone offline in Tailscale. Orchestrator judged: accepted (literal exit 1 is the anticipated artifact, substance confirmed). Packet .harness/tasks/M52-T1.md; evidence .harness/evidence/M52/readiness.md, .harness/evidence/M52-T1-verifier.log.
- M52-AC1: no restart needed and none done - com.harness.server pid 31323 (launchd runs 9) started Mon 19 Oct 15:30:40 2026 +01:00, after the last non-.harness commit 7f488338 (2026-10-19T14:41:44+01:00; `git log --oneline 587a3ee..HEAD -- . ':!.harness'` empty), i.e. it runs code at or after M51's last commit (M51 and M51zq-M51zs all precede 7f488338/587a3ee), so the owner restart question did not arise. Read-only readiness (.harness/evidence/M52/readiness.md, readiness-server.log): `M51_JOB_MODEL=qwen3-coder-next:latest bash server/scripts/m51-readiness.sh` exit 1, failures 1 - the only FAIL is started-after-head against HEAD 6897e53, a .harness-only commit made after the restart (anticipated in packet M52-T1); OK launchd, server-reply GET /v1/state 200, job model qwen3-coder-next:latest num_ctx 32768, Ollama 0.32.14, model installed. Bundle host com.harness.bundle-host pid 1063 (runs 1, started 16 Oct 21:46:41, expo start --no-dev --minify --port 8081): only mobile commit since then is 74d15c1 (M51zo); served iOS manifest 200 and bundle 200 (~4.03 MB) contain 'A coding job is running' (1) and 74d15c1's 'Library step replacement' / testID job-library-step-code-toggle (1 each) - worker and verifier each fetched it (bundle-check.log, M52-T1-verifier.log).
- T2 (re-check readiness after bundle-host restart and M51zu/M51zv) - Mid (ORDINARY_IMPLEMENTATION), attempt 3, worker PASS; verifier FAIL solely on m51-readiness.sh exit 1 from started-after-head (HEAD a42b53e is the M51zv mobile commit chain, later than the server start; the packet anticipated this), substance independently confirmed; verifier noted readiness-T2.md cites headerMenu.ts:34-36 where the lists are at :31-33 (labels :23-27) - wrong line numbers only, labels right. Orchestrator judged: accepted. Packet .harness/tasks/M52-T2.md; evidence .harness/evidence/M52/readiness-T2.md, bundle-check-T2.log, readiness-server-T2.log, .harness/evidence/M52-T2-verifier.log.
- M52-AC1 (T2, supersedes T1's AC1 evidence): no restart needed and none done. com.harness.server pid 31323 (runs 9) started Mon 19 Oct 15:30:40 +01:00, after the last server/ commit 7f488338 (14:41:44); `git log 7f488338..HEAD -- server` empty; the only non-.harness commits after the start are 82af6ab, fb646e8, 76e20b8 (M51zv's last code commit), all mobile/ only - so the server runs code identical to HEAD's server, i.e. at or after M51zv's last commit, and the owner restart question did not arise. m51-readiness.sh exit 1, failures 1 (started-after-head only); job model qwen3-coder-next:latest num_ctx 32768, Ollama 0.32.14, model installed, GET /v1/state 200. Bundle host com.harness.bundle-host pid 39863 (runs 2, started 18:31:35, expo start --no-dev --minify --port 8081) serves from disk: manifest 200, bundle 200 4033802 bytes containing header-menu-button, header-menu-backdrop, ☰ (FR85), KeyboardAvoidingView/keyboardVerticalOffset/keyboardShouldPersistTaps next to project-name-input and job-request-input (FR86), and 'A coding job is running' - worker and verifier each fetched it. iPhone iphone-15-pro online in Tailscale. 68 jobs (stuck 52, ready_for_sign_off 12, thrown_away 4), none holding the queue (queue_mode start_at_once); projects m51-ts, m51-py; m52-ts free.
- T3 (re-check readiness after M51zzza-M51zzzc, FR89-FR91) - Mid (ORDINARY_IMPLEMENTATION: read-only live-environment readiness across server, bundle host and app source), attempt 3, worker PASS; verifier FAIL (strict) solely on m51-readiness.sh exit 1 from started-after-head (HEAD 878acfd is a .harness-only commit later than the server start; the packet anticipated this), substance independently confirmed; verifier noted projects.tsx Create testID at :214 not :216 (line drift only) and the three untracked reports/research_notes entries, which predate this phase (session-start git status) and are not the worker's. Orchestrator judged: accepted. Packet .harness/tasks/M52-T3.md; evidence .harness/evidence/M52/readiness-T3.md, bundle-check-T3.log, readiness-server-T3.log/.exit, jobs-before-T3.json, projects-before-T3.json, .harness/evidence/M52-T3-verifier.log.
- M52-AC1 (T3, supersedes T2's AC1 evidence): no restart needed and none done, so the owner restart question did not arise. com.harness.server pid 35877 (launchd runs 25) started Sat 24 Oct 19:09:00 2026 +01:00, after the last server/ commit d699844 (2026-10-24T17:16:17+01:00); the only non-.harness commits after the start are 21aa987, 66025dc, e99d2b7, ca0afd7 (M51zzzc's last code commit), all mobile/ only (`git log --since=... -- . ':!.harness' ':!mobile'` empty) - the server runs code identical to HEAD's server, i.e. at or after M51zzzc's last commit. m51-readiness.sh exit 1, failures 1 (started-after-head only); job model qwen3-coder-next:latest num_ctx 32768, Ollama 0.32.14, model installed, GET /v1/state 200. Bundle host com.harness.bundle-host pid 39863 (runs 2, expo start --no-dev --minify --port 8081) builds from disk: manifest 200 (createdAt 2026-10-25T06:32-06:33Z, after ca0afd7 06:23:10Z), bundle 200 4044838 bytes containing jobs-filter-all, jobs-filter-empty, 'No jobs for ' (FR90, jobsProjectFilter.ts), project-row- with jobsRouteForProject (FR89, projects.tsx:138-139), createTappedEmpty (FR91, ca0afd7), header-menu-button (FR85), project-name-input and job-request-input (FR86), 'A coding job is running' - worker and verifier each fetched it. iPhone iphone-15-pro online in Tailscale. 143 jobs (stuck 79, ready_for_sign_off 57, thrown_away 7), none holding the queue (queue_mode start_at_once); projects m51-ts, m51-py, m52-ts (typescript, ready, 0 jobs) - m52-ts present and reusable.
- T5 (re-check readiness after M51zzzd and M51zzze, FR92) - Mid (ORDINARY_IMPLEMENTATION: read-only live-environment readiness across server, bundle host and app source), attempt 3, worker PASS; verifier PASS with the anticipated caveat that m51-readiness.sh itself exits 1 solely on started-after-head (HEAD 4cfa838 is a .harness-only commit later than the server start), substance independently confirmed (own bundle GET, tailscale status, holdsQueue read); verifier noted bundle size differs by 25 bytes between fetches (manifest regenerated per request; markers identical) and could not grep the chat refusal text - orchestrator located it: mobile/src/api/errorMessages.ts:65 and server/src/http/server.ts:464, written with an escaped em dash (\u2014), which is why a literal grep missed it. Orchestrator judged: accepted. Packet .harness/tasks/M52-T5.md; evidence .harness/evidence/M52/readiness-T5.md, bundle-check-T5.log, readiness-server-T5.log/.exit, jobs-before-T5.json, projects-before-T5.json, .harness/evidence/M52-T5-verifier.log.
- M52-AC1 (T5, supersedes T3's AC1 evidence): no restart needed and none done, so the owner restart question did not arise. com.harness.server pid 35877 (launchd runs 25) started Sat 24 Oct 19:09:00 2026 +01:00, after the last server/ commit d699844 (2026-10-24T17:16:17+01:00); the only non-.harness commits after the start are mobile/ only (21aa987, 66025dc, e99d2b7, ca0afd7, 36ac1fe, 55c4d7d, bebea07), no non-.harness non-mobile change after the start - the server runs code identical to HEAD's server, i.e. at or after M51zzze's last commit f9f17e8. m51-readiness.sh exit 1, failures 1 (started-after-head only); job model qwen3-coder-next:latest num_ctx 32768, Ollama 0.32.14, model installed, GET /v1/state 200. Bundle host com.harness.bundle-host pid 39863 (runs 2, expo start --no-dev --minify --port 8081) builds from disk: manifest 200 (createdAt 09:23Z/09:25Z, after 55c4d7d 08:59:15Z), bundle 200 (~4.055 MB) containing FR92 job-question, job-question-position, job-answer-next, job-question-back, job-answers-check, job-answers-change-, job-send-answers, 'Check your answers', 'Tap to change' (mobile/src/app/job/[id].tsx:289-390); M51zzzd 'loadProjectsWithToken(client, getToken)' (jobs.tsx, jobsScreen.ts:90); FR90 jobs-filter-all, 'No jobs for '; FR89 project-row-; FR91 naming message; FR85 header-menu-button; FR86 project-name-input, job-request-input; 'A coding job is running' - worker and verifier each fetched it. iPhone iphone-15-pro online in Tailscale; app host ryans-mac-studio.tailc3648a.ts.net:8081. 144 jobs (stuck 79, ready_for_sign_off 57, thrown_away 7, waiting_for_you 1), none holding the queue (holdsQueue server/src/jobs/jobQueue.ts:24-28 counts waiting_for_you only for package/library_step/task_question; queue_mode start_at_once). m52-ts (typescript, ready) present and reusable; its one job bcd5b66e-abeb-477a-ba95-a428e3fe86af (created 2026-10-25T07:19:01Z, waiting_for_you for answers, 2 questions) is the 07:19 job left waiting - not to be used, does not hold the queue.
- Lifted BLOCKED -> IN_PROGRESS (2026-10-25, implementation phase after M51zzzl DONE 33836cb9; AC91-AC96 passed). m52-iphone-proof fast-forwarded 6832d4e -> 33836cb9 (ff-only). M52-AC1 owner OK for the restart, question asked verbatim: "Five of your changes are built and checked: the chatty progress pop-up, live AI words in it, the 'What should change?' box above Approve and Reject, deleting jobs, and the changed-files view. Unlike last time, the Mac's job server has to be restarted to pick up the new code. A restart takes about a minute. Any job that's running at that moment would be cut off. After the restart I'd take a quick look to confirm the Mac is sending the new screens to your phone, then hand you the steps for one last phone run. Can I restart and check now?" Options: "Yes, restart and check (Recommended)" (description: "About a minute of downtime. I check first that no job is running, and I stop and ask you if one is. Then the Mac gets checked and you get the phone steps.") / "Not now". Answer verbatim: "Yes, restart and check (Recommended)". Condition: before restarting com.harness.server, a read-only check that no job is running or holding the queue; if one is, no restart and BLOCKED again. The OK covers com.harness.server, and the bundle host only if it is not already serving the FR93-FR97 phone code.
- T6 (owner-approved guarded restart of com.harness.server + readiness re-check after M51zzzf-M51zzzl, FR93-FR97) - Mid (ORDINARY_IMPLEMENTATION: guarded single restart plus live-environment readiness across server, bundle host and app source), attempt 3, worker PASS; verifier PASS (re-ran packet Tests exit 0, own GETs of /files /live /file 200, own bundle fetch with all FR93-FR97 markers, runs 25->26 one kickstart, iPhone online); verifier discrepancies only cosmetic (bundle bytes differ per request, 4100011 vs 4099831; dead-job definition checked by arithmetic only - orchestrator checked FR96: dead = stuck, stopped, thrown away, not agreed, so 79+7=86 holds). The worker's first wait loop was blocked by a harness hook before it ran; redone with curl --retry, kickstart still ran once. Orchestrator judged: accepted. Packet .harness/tasks/M52-T6.md.
- M52-AC1 (T6, supersedes T5's AC1 evidence): owner OK recorded verbatim ("Yes, restart and check (Recommended)", 2026-10-25). Running-job check BEFORE the restart (jobs-before-T6.json, 19:53:32): 145 jobs - stuck 79, ready_for_sign_off 57, thrown_away 7, approved 1, waiting_for_you 1 (bcd5b66e, waiting_for answers) - none holds the queue (server/src/jobs/jobQueue.ts:24-28 holdsQueue), none active, Ollama /api/ps no call in flight. Exactly one `launchctl kickstart -k gui/$(id -u)/com.harness.server` (restart-T6.log, one 'kickstart exit=0' line): pid 35877 runs 25 -> pid 58886 runs 26, started Sun 25 Oct 19:53:43 2026, after 33836cb9 (19:38:00Z), the last server/ commit a5e39f27 (18:19:15Z) and HEAD 970ad700 (19:52:20Z). m51-readiness.sh exit 0, failures 0 (OK started-after-head; job model qwen3-coder-next:latest num_ctx 32768, Ollama 0.32.14). New server code live: GET /v1/jobs/763cdd49-52c0-4279-add7-67b313b9bb38/files 200 (approved, 4 files), /live 200 (FR94), /file?path=... 200 (FR97) - worker and verifier each. Bundle host com.harness.bundle-host NOT restarted (already serving): pid 39863 runs 2, builds from disk, manifest createdAt after the last mobile commit 102acfe0; served bundle 200 (~4.10 MB) contains FR93 job-state-button, job-progress-popup, job-progress-commentary, 'Show progress'; FR94 'The AI isn't writing right now.'; FR95 'What should change?' + job-approve; FR96 job-delete, 'Delete all dead jobs', jobs-delete-dead; FR97 job-files-changed, job-file-view, 'Back to files', 'This file is not plain text'; plus FR85/FR86/FR89/FR90/FR92 markers and 'A coding job is running' - worker and verifier each fetched it. iPhone iphone-15-pro online in Tailscale. Queue free (queue_mode start_at_once). m52-ts (typescript, ready) reusable: jobs 763cdd49 approved, bcd5b66e waiting_for_you (deletable, not dead); 86 dead jobs across all projects (m51-ts 49, m51-py 37, m52-ts 0). Evidence .harness/evidence/M52/readiness-T6.md (Verdict: READY), restart-T6.log, readiness-server-T6.log/.exit, bundle-check-T6.log, jobs-before-T6.json, jobs-after-T6.json, projects-after-T6.json, .harness/evidence/M52-T6-verifier.log.
- Owner report 2026-10-26 08:42 (final phone run after T6, before step 2). Screenshot .harness/evidence/M52/owner-session-2026-10-26/01-0842-jobs-m52-ts-big-delete-all-and-double-project-row.png (Jobs filtered to m52-ts: full-width 'Delete all dead jobs' button under the filter row; list shows only job 763cdd49 Approved, the 07:19 job bcd5b66e no longer listed; New job box repeats the project row m51-ts/m51-py/m52-ts). Owner quote: "Need to remove delete all dead jobs this is a huge button that will be rarely pressed. We don't need the jobs on the bottom and the top, just top is fine." Not in M52's scope (proof only); changes FR96 (delete-all placement) and FR89/FR90 (New job project choice). Owner decisions 2026-10-26, three questions asked in plain words: (1) delete-all button - offered "Shrink it, move it down (Recommended)" (a small text link at the bottom of the job list) / "Take it away completely"; answer "Shrink it, move it down (Recommended)". (2) New job when the top filter is 'All' (New job loses its own project row and uses the top choice) - offered "Hide New job on 'All' (Recommended)" (New job shows only once a project is picked; on 'All' a short line says 'Pick a project to start a job') / "Ask when you tap Create"; answer "Hide New job on 'All' (Recommended)". (3) order - offered "Finish the phone run first (Recommended)" / "Build them first, then test" (stop the run, build, redo the run from the start); answer "Build them first, then test". Next: roast-requirements in a fresh session (amend FR96 and FR89/FR90, phone only, no restart), implement the resulting milestone(s), then lift M52 BLOCKED for a readiness re-check and the phone run redone from step 0. M52 stays BLOCKED.
- Lifted BLOCKED -> IN_PROGRESS (2026-10-26, implementation phase after M51zzzn DONE d6b449aa; AC97-AC99 passed: M51zzzm DONE 7bea88bd, M51zzzn DONE d6b449aa). m52-iphone-proof fast-forwarded 064ef737 -> d6b449aa (`git fetch . HEAD:m52-iphone-proof`, ff-only). Owner asked in session 2026-10-26, verbatim: "Both changes you asked for this morning are built and checked: 'Delete all dead jobs' is now a small link under the last job, and 'New job' now uses whichever project you've picked at the top (it hides itself on 'All'). Next is the phone test again, from the start. Before you pick up the phone, I need a quick look at the Mac to make sure the app it sends to your phone has these two changes. The look changes nothing, and I don't expect a restart — if one is needed I'll ask you first. Shall I check the Mac now?" Answer verbatim: "Yes, check the Mac now (Recommended)". The OK covers a read-only readiness check only; no restart of com.harness.server or the bundle host is covered (a needed restart sets BLOCKED and asks first). Code since T6's readiness (33836cb9): only mobile commits 8fa06bad (M51zzzm T1, FR98) and 22c1926a (M51zzzn T1, FR99); last server/ commit still a5e39f27, last shared/ commit 306e3108.
- T7 (read-only readiness re-check after M51zzzm/M51zzzn, FR98/FR99) - Mid (ORDINARY_IMPLEMENTATION: read-only live-environment readiness across server, bundle host and app source), attempt 3, worker PASS; verifier strict FAIL solely on m51-readiness.sh exit 1 whose only FAIL line is started-after-head (HEAD 55c6fcc4 is a .harness-only commit, 11:54:43Z, after the server start) - the packet anticipated this and said to judge by process start vs. the last server/ and shared/ commits; verifier confirmed every other check independently (own bundle GET with FR99 markers, launchctl, tailscale, jobs GET, token absent from JSON). Verifier discrepancies: bcd5b66e is absent from the list but who removed it is not attributable from the list (no deletion mark field exposed); manifest createdAt is request time (11:55:40Z worker, 11:57:21Z verifier). Orchestrator judged: accepted (same anticipated line as T5). Packet .harness/tasks/M52-T7.md; verifier log .harness/evidence/M52-T7-verifier.log.
- M52-AC1 (T7, supersedes T6's AC1 evidence): owner OK for the read-only check recorded verbatim ("Yes, check the Mac now (Recommended)", 2026-10-26); no restart needed and none done, so the owner restart question did not arise. com.harness.server pid 58886 (runs 26) started Sun 25 Oct 19:53:43 2026, after the last server/ commit a5e39f27 (2026-10-25T18:19:15Z) and last shared/ commit 306e3108 (18:17:27Z); the only non-.harness commits after the start are 8fa06bad and 22c1926a, both mobile/ only, so the server runs HEAD's server/ and shared/ code. m51-readiness.sh: job model qwen3-coder-next:latest num_ctx 32768, Ollama 0.32.14, failures 1 (started-after-head only, .harness-only HEAD). Bundle host pid 39863 (runs 2, started 19 Oct, builds from disk per request): manifest createdAt after 22c1926a; served bundle has FR99 "Pick a project to start a job" 1, job-new-message 1, "is not ready for jobs yet" 1, old New-job row marker job-project- 0; FR98 has no literal unique to the new layout after minification, so it is inferred from the build-from-disk time after 8fa06bad (an ancestor of 22c1926a, whose markers in the same file jobs.tsx are present); FR85, FR86, FR89, FR90, FR92, FR93-FR97 markers present. iPhone iphone-15-pro online in Tailscale; app at ryans-mac-studio.tailc3648a.ts.net:8081. Jobs: 58 (57 ready_for_sign_off, 1 approved), none holds the queue, queue_mode start_at_once, Ollama nothing in flight; m52-ts ready, its only listed job 763cdd49 (approved); the 07:19 job and T6's 86 dead jobs are gone from the list (owner's 2026-10-26 clean-up), so the phone has no dead or not-started job left to delete. Evidence .harness/evidence/M52/readiness-T7.md (Verdict: READY), readiness-server-T7.log/.exit, bundle-check-T7.log, jobs-before-T7.json, projects-before-T7.json.

### Validation

### Review

OWNER SIGN-OFF, no reviewer ran (2026-10-26). Owner, verbatim: "I did close and reopen and it worked fine mark this as done please". Before closing, the owner was told what the sign-off skips: no independent review, no close/reopen screenshot, and the two suspected problems (empty 'All' list, blank live-words pane) left open. AC1 proven (T7 READY); AC3 shown in screenshots; AC4 proven by read-only check (.harness/evidence/M52/ac4-branch-check-d87a1ed7.log: ken-code/d87a1ed7-19ae-4312-9dcd-dac33f1c4e37 exists, not merged into main, no remotes); AC2 NOT fully proven: close/reopen on owner's word only, FR94 live AI words never shown (pane blank twice). review_override recorded in state.json.

### Review Cycles

0

### Follow-ups

- Appended after M33 (2026-10-07, extension for FR62-FR77, Ken Code jobs stage two): all earlier milestones are DONE and current_milestone was null, so the new milestones run in order M34 ... M52. FR62 says the timing study comes first and nothing else in FR63-FR77 is built until the owner's (a)-(c) choices are recorded, so M34-M35 are the study and every later milestone is gated on M35. After the gate, ordered by integration risk: projects and both starter kits first (M36-M37; the Python toolchain is not installed and cucumber-js under Bun is unchecked), then the server job pipeline as a walking skeleton through the API with a scripted fake Ollama (questions/scenarios M38, red gate M39, tasks to ready for sign-off M40, sign-off and record M41), then deepening it (queue and restarts M42, worker guards M43, allow-list and packages M44, failing tasks M45, chat waits M46, pinned model M47), then the phone screens (M48-M50), then the live Mac run (M51) and the live iPhone proof (M52), which need everything before them.
- Planning note: Shape/size check 2026-10-07 (generation): 4 criteria; real entry point the app in Expo Go on the owner's iPhone against the live Mac (as M28, M33). Proof only. Screenshots must not show private individuals (M33 precedent).
- Planning note: Size/shape check 2026-10-19 (implementation open): 4 criteria (run it); shape OK - real entry point is the app in Expo Go on the owner's iPhone against the live Mac; one signal IMPLEMENTATION_PLUS_LIVE_PROOF but proof only (no implementation), seam check: nothing to separate; not split.
- Archived M51zr detail to `.harness/archive/M51zr.md` at M52 open (milestones.md 1672 -> 1590 lines; 94 section lines moved unchanged, 93-line archive file without the trailing blank line, heading/Status/Outcome/Owns kept with Detail pointer).
- BLOCKED for the owner (2026-10-19, implementation phase after T1). Human Escalation Contract:
  Problem: M52-AC2/AC3 need the owner's own hands on the iPhone in Expo Go (create the project, ask for the change, answer, approve scenarios, close/reopen the app, answer a package request, try chat while the job runs, approve at sign-off) and screenshots taken on the phone; the orchestrator cannot do or fake any of it. AC1's readiness half is met with no restart (T1).
  Requirement/milestone affected: AC50; M52-AC2, M52-AC3, M52-AC4 (AC4 needs the finished job).
  Attempts made: 1. T1 read-only readiness (Mid, accepted): server pid 31323 started after the last code commit 7f488338; bundle host pid 1063 serves current mobile code incl. 74d15c1; 68 jobs, none holding the queue (a new job starts at once); projects m51-ts, m51-py exist. 2. Checked for a way to stage a package request: none exists (server/scripts/m51-live-jobs.ts only answers one); the job's model decides whether to emit add_package, so the request wording must invite one. 3. Tailscale shows the iPhone (iphone-15-pro) offline, last seen 8 days ago.
  Remaining issue: the phone session itself. Owner steps, in order: (0) open Tailscale on the iPhone and make sure it says connected; open Expo Go and the app from ryans-mac-studio.tailc3648a.ts.net:8081; switch to Ken Code. (1) Projects -> name m52-ts -> TypeScript -> Create; screenshot. (2) Jobs -> New job -> tap m52-ts -> request e.g. "Add a function slugify(text) in src/slugify.ts that turns a title into a URL slug, using the npm package slugify, with a test." -> Create; screenshot. (3) Answer any questions (Send) and approve the scenarios (Approve); screenshot each. (4) While Running: screenshot the job screen; fully close the app, reopen it, open the same (newest) job, screenshot. (5) While it runs, open a chat and send any message; screenshot the popup "A coding job is running - wait for it or stop it". (6) When "Package request" appears: Allow; screenshot. If none appears by sign-off, do not re-ask; tell the session (it is recorded and brought back, not repeated). (7) At "Ready for sign-off": Approve; screenshot showing Approved and the Branch: line. Screenshots must not show private people or other private content. (8) AirDrop the screenshots to the Mac and say which folder they are in. Anything that fails: stop, screenshot it, and report; it is not retried until the owner decides.
  Recommended decision: do the phone session above; the next implementation phase (CONTINUE from this record) collects the screenshots and job record into .harness/evidence/M52/ and runs the read-only branch check (exists, not merged, not pushed). If no package request appears naturally, choose between re-asking once with wording that requires the package, or a small new tool to stage one (a planned, reviewed milestone).
- Owner report 2026-10-19 18:41 (phone session, before step 1), screenshots at ~/.claude/uploads/b660796e-7f63-4a4c-b121-a284a2093cf7/8410a1e4-image.png and 25727730-image.png: (1) On Projects, tapping the project name field opens the keyboard, which covers the create form (name field, kit choice, Create) and the bottom of the screen - no keyboard avoidance. (2) The top navigation row (Ken Code, Projects, Jobs, Models, Settings) runs off the right edge of the screen; owner suggests a burger menu with the items in a drop-down. Owner quote: "When I press project name the keyboard comes up and covers the menu and the bottom. Also the menu at the top goes off the screen probably needs to be a burger menu with all of the items on a drop down menu". Also before this: bundle host com.harness.bundle-host restarted at owner's request ("Reset the app please struggling to access") 2026-10-19, new pid 39863; T1 readiness evidence predates it and must be re-checked. Not in M52's scope (proof only); a UI fix needs agreed requirements before implementation.
- Owner decision 2026-10-19: "Fix first, then test" - pause the M52 phone test; agree the two screen fixes (keyboard avoidance on the Projects create form; top navigation as a burger/drop-down menu) via roast-requirements, implement and review them, then redo the M52 phone session. M52 stays BLOCKED until then.
- Unblocked 2026-10-19 (planning for FR85/FR86/AC61): the owner decision "Fix first, then test" resolved the BLOCKED escalation; status BLOCKED -> TODO, waiting behind M51zu and M51zv. The phone session reruns from step (0) after both are DONE (amended AC50: this run starts only after AC61 passes). M52-AC1 and M52-AC2 updated to match amended AC50 (AC1: code at or after M51zv's last commit so the bundle host serves the fixes; AC2: screenshots also show the FR85 ☰ menu open and the Projects create form with the keyboard open). T1 readiness must be re-checked before the session: its evidence predates the bundle-host restart (com.harness.server pid 31323 then; com.harness.bundle-host restarted at the owner's request, new pid 39863) and the M51zu/M51zv mobile commits; AC1's recorded evidence is superseded for that reason. Branch: on resume M52 continues on a branch that contains M51zv's commits (the bundle host serves the working tree, so returning to m52-iphone-proof alone would drop the fixes); Baseline 6897e53 stays as recorded, so M52's diff then includes M51zu/M51zv code, which is reviewed under those milestones; M52 itself owns no code.
- State-file size at FR85/FR86 planning: milestones.md about 1605 lines before this change, well past 400, but every settled milestone except M51zs (most recently settled, kept) is already an archived stub, and M52 was BLOCKED (kept); nothing archivable, nothing moved.
- Branch (2026-10-19, implementation open after unblock): m52-iphone-proof (at bbd3e67, an ancestor) fast-forwarded to a42b53e (`git merge --ff-only m51zv-forms-above-keyboard`) so M52's one branch contains M51zu/M51zv; Baseline 6897e53 kept. Archived M51zu detail to `.harness/archive/M51zu.md` (milestones.md 1678 -> 1627 lines: 63 section lines out, 12-line stub in; archive 62 lines without the trailing blank).
- BLOCKED for the owner (2026-10-19, after T2). Human Escalation Contract:
  Problem: everything the Mac can check is ready (T2): server and app host already serve the fixed screens, no restart needed, phone online. The rest of M52 (AC2-AC4) is the owner's own phone session with screenshots; the orchestrator cannot do or fake it.
  Requirement/milestone affected: AC50 (amended), AC61 live check; M52-AC2, M52-AC3, M52-AC4.
  Attempts made: 1. T1 readiness (superseded by restarts/new code). 2. T2 readiness re-check (Mid, accepted): server pid 31323 runs unchanged server code; bundle host pid 39863 serves FR85 ☰ menu and FR86 keyboard code; iPhone online; queue free; m52-ts free. 3. No tool can stage a package request (unchanged from T1); the request wording must invite one.
  Remaining issue: the phone session. Owner steps: (0) Tailscale on, open Expo Go, open the app from ryans-mac-studio.tailc3648a.ts.net:8081, pull down to reload so the new screens load; switch to Ken Code. (1) Tap ☰ (top right of the conversations list); screenshot with the menu open; tap Projects. (2) Tap the name box (placeholder 'project-name'), type m52-ts; screenshot with the keyboard open and the form visible; tap TypeScript, then Create; screenshot. (3) Back, ☰ -> Jobs -> New job: tap m52-ts, request e.g. 'Add a function slugify(text) in src/slugify.ts that turns a title into a URL slug, using the npm package slugify, with a test.' -> Create; screenshot. (4) Answer any questions, approve the scenarios; screenshot each. (5) While running: screenshot the job; fully close the app, reopen, open the same job, screenshot. (6) While it runs, open a chat, send any message; screenshot 'A coding job is running - wait for it or stop it'. (7) When 'Package request' appears: Allow; screenshot. If none appears by sign-off, do not re-ask; report it. (8) At 'Ready for sign-off': Approve; screenshot showing Approved and the Branch line. No private people/content in screenshots. (9) AirDrop the screenshots to the Mac and say which folder. Anything that fails: stop, screenshot, report; not retried until the owner decides.
  Recommended decision: do the session; the next implementation phase (from this record) files screenshots and the job record under .harness/evidence/M52/ and runs the read-only branch check (exists, not merged, not pushed), then REVIEW.
- Waiting also on AC64 (2026-10-20, planning for AC62-AC64, owner decision 2026-10-20 on the M51zs job 01 diagnosis (requirements Decisions, "After M51zs: job 01's step wording, fix it, job 01 alone, then all six, before M52"), "Block it early (Recommended)", "Re-run all six first", full write-up agreed "Yes, save it (Recommended)", agreed as AC62-AC64 in requirements commit 83c6464): M51zw (AC62 fix), M51zx (AC63 job 01 alone) and M51zy (AC64 six-job re-run) inserted before M52. Human Escalation Contract addendum: the BLOCKED escalation above still stands (the owner's phone session), and in addition M52 must not start until M51zy is DONE or the owner decides otherwise (AC64). Status kept BLOCKED; current_milestone moved to M51zw. T2 readiness will need re-checking before the session, since M51zw changes server code and M51zx/M51zy restart com.harness.server.
- Waiting on AC66 instead of AC64 (2026-10-20, planning for FR67/FR68 amended, AC65 and AC66, owner decision 2026-10-20 after the M51zy diagnosis (requirements Decisions, "After M51zy: planner gets 3 tries, mislabelled checks go back, then all six once more"; .harness/evidence/M51zy/diagnosis.md, 4de7403), option "3", "AI redoes, you re-approve (Recommended)", "Same problem twice in a row (Recommended)", "One go, like before (Recommended)", full write-up agreed "Yes, save it (Recommended)", agreed as FR67 and FR68 amended, AC65 and AC66 in requirements commit c1a14fa): M51zy settled DEFERRED; M51zz, M51zza, M51zzb (AC65) and M51zzc (AC66 six-job re-run) inserted before M52. Human Escalation Contract addendum: the BLOCKED escalation above still stands (the owner's phone session), and in addition M52 must not start until M51zzc is DONE or the owner decides otherwise (AC66). Status kept BLOCKED; current_milestone moved to M51zz. T2 readiness will need re-checking before the session, since M51zz-M51zzb change server and mobile code and M51zzc restarts com.harness.server.
- Waiting on AC69 instead of AC66 (2026-10-21, planning for FR67 amended, AC67, AC68 and AC69, owner decision 2026-10-21 after M51zzc job 01 (requirements Decisions, "After M51zzc: catch checks that cannot pass, prove on job 01, then all six again"), "Fix first, then run (Recommended)", "Stop and ask me (Recommended)", "Same bar, 3 of 5 (Recommended)", full write-up agreed "Yes, save it (Recommended)", agreed as FR67 amended, AC67, AC68 and AC69 in requirements commit dfc9e84): M51zzc settled DONE (AC66 passed, 4 of 5, job 01 stuck on a frozen check that could not pass); M51zzd (AC67), M51zze (AC68 job 01 alone) and M51zzf (AC69 six-job re-run) inserted before M52. Human Escalation Contract addendum: the BLOCKED escalation above still stands (the owner's phone session), and in addition M52 must not start until M51zzf is DONE or the owner decides otherwise (AC69). Status kept BLOCKED; current_milestone moved to M51zzd. T2 readiness will need re-checking before the session, since M51zzd changes server code and M51zze/M51zzf restart com.harness.server.
- Waiting on AC72 instead of AC69 (2026-10-21, planning for AC70, AC71 and AC72, owner decision 2026-10-21 after M51zzf (requirements Decisions, "After M51zzf: all six correct before the phone, fix 04 and 06 first, no cap on tries"), "Fix 04 and 06 first (Recommended)", "Keep going until it passes", "Watch every run (Recommended)", "Each passes once (Recommended)", "Stop and ask me (Recommended)", "Short note after each fail (Recommended)", full write-up agreed "Yes, save it (Recommended)", agreed as AC70, AC71 and AC72 in requirements commit bd0b6e2): M51zzf settled DONE (AC69 passed at exactly 3 of 5, 90aae8c; jobs 04 and 06 stuck); M51zzg (AC70 job 04 alone), M51zzh (AC71 job 06 alone) and M51zzi (AC72 six-job run until 6/6), each watched by Opus with no cap on tries and its own owner OK, inserted before M52. Human Escalation Contract addendum: the BLOCKED escalation above still stands (the owner's phone session), and in addition M52 must not start until M51zzi is DONE or the owner decides otherwise (AC72). Status kept BLOCKED; current_milestone moved to M51zzg. Readiness will need re-checking before the session, since M51zzg-M51zzi restart com.harness.server and may insert fix milestones that change server code.
- Owner report 2026-10-25 05:49-05:50 (phone session, steps 0-2 of the 2026-10-19 escalation contract, run before the Mac readiness re-check). Screenshots filed at .harness/evidence/M52/owner-session-2026-10-25/: 01-menu-open.png (FR85 ☰ menu open: Projects, Jobs, Models, Settings), 02-create-form-keyboard-open.png (FR86: name box, kit choice and Create visible above the keyboard; the empty-name hint "Use only letters, numbers and dashes in the name (up to 64)." showing before typing), 03-m52-ts-created.png (m52-ts, TypeScript, ready). Steps 0-2 worked. Owner then asked for a new feature, quote: "ATM when you create a project you can't click on it. You should be able to click on a project and see the jobs under it on the job screen. Also if you just got to the job screen you should be able to filter by project because atm it's just loads of jobs for all different projects". Not in M52's scope (proof only) and not covered by agreed requirements.
- Owner decision 2026-10-25: "Build it first, then test" (offered: "Finish test, then build (Recommended)" / "Build it first, then test") - pause the M52 phone session at step 2; agree the feature (tap a project to open the Jobs screen showing that project's jobs; filter the Jobs screen by project) via roast-requirements, implement and review it, then redo the phone session from step (0). m52-ts already exists on the Mac; whether the rerun reuses it or uses a new name is for planning. M52 stays BLOCKED until then; the Mac readiness re-check is still owed before the rerun.
- Waiting on AC86-AC88 (2026-10-25, planning for FR89, FR90, FR91, AC86-AC88 and AC50 amended, owner decision 2026-10-25 during the M52 phone session (requirements Decisions, "During the M52 phone session: project to jobs, a project filter, and the name warning"), "Build it first, then test", "Jobs screen, filtered (Recommended)", "Starts on 'All' (Recommended)", "Yes, fix it too (Recommended)", write-up agreed "Yes, save it (Recommended)", agreed as FR89, FR90, FR91, AC86-AC88 with AC50 amended in requirements commit 8a3978b): M51zzza (FR90 Jobs project filter), M51zzzb (FR89 tap a project to open its jobs) and M51zzzc (FR91 name warning, AC88 end-of-batch mobile suite) inserted before M52. Human Escalation Contract addendum: the BLOCKED escalation above still stands (the owner's phone session), and in addition M52 must not start until M51zzzc is DONE or the owner decides otherwise. The phone session is redone from step (0), reusing m52-ts (already on the Mac); the 2026-10-25 screenshots for steps 0-2 stay filed as evidence of that run but AC2 needs the redone session. M52-AC1 and M52-AC2 updated to match amended AC50 (AC1: code at or after M51zzzc's last commit, bundle host serving FR89-FR91; AC2: m52-ts reused, project tap and filter screenshots). Status kept BLOCKED; current_milestone moved to M51zzza. The Mac readiness re-check is still owed before the rerun (the bundle host must serve the new mobile code).
- Blocked lifted (2026-10-25, after M51zzzc DONE b73685d): the AC86-AC88 gate is cleared. Owner asked in session 2026-10-25: "...Before you pick up the phone, the Mac needs a quick check that it's serving the new screens, and it may need a restart, which I'd ask you about first. Do you want to start that now?" - answered verbatim: "Yes, check the Mac now". Status BLOCKED -> IN_PROGRESS for the read-only Mac readiness re-check (M52-AC1); no restart without a separate owner OK. Branch m52-iphone-proof fast-forwarded ab8e84e -> b73685d (ff-only, contains M51zzza-M51zzzc); Baseline kept as recorded (6897e53 on m52-iphone-proof). current_milestone M51zzzc -> M52. Archiving at phase open: milestones.md 2081 lines; M51zzzb (DONE, not the most recently settled) moved unchanged to .harness/archive/M51zzzb.md (53 lines; 2081 - 54 section lines + 12 stub lines = 2039, reconciled); every other settled milestone was already archived, M51zzzc is protected as most recently settled and M52 is active, so the file stays over 400 lines from 160 archived stubs.
- BLOCKED for the owner (2026-10-25, after T3). Human Escalation Contract:
  Problem: everything the Mac can check is ready (T3): the server and the app host already serve the new screens (tap a project to see its jobs, the Jobs project filter, the quieter name warning), no restart needed, phone online, nothing holding the job queue, m52-ts ready to reuse. The rest of M52 (AC2-AC4) is the owner's own phone session with screenshots; the orchestrator cannot do or fake it.
  Requirement/milestone affected: AC50 (amended 2026-10-25), FR89, FR90 live check; M52-AC2, M52-AC3, M52-AC4.
  Attempts made: 1. T1, T2 readiness (superseded by later code and restarts). 2. 2026-10-25 phone steps 0-2 passed (filed under owner-session-2026-10-25/), paused for FR89-FR91. 3. T3 readiness re-check (Mid, accepted): server pid 35877 runs HEAD's server code; bundle host pid 39863 serves FR85, FR86, FR89, FR90, FR91 code; iPhone online; queue free; m52-ts typescript ready with 0 jobs. 4. No tool can stage a package request (unchanged); the request wording must invite one.
  Remaining issue: the phone session, redone from step (0). Owner steps: (0) Tailscale on; open Expo Go; open the app from ryans-mac-studio.tailc3648a.ts.net:8081; pull down (or shake -> Reload) so the new screens load; switch to Ken Code on Models if needed. (1) On the conversations list tap the menu button (top right, three lines); screenshot with the menu open (Projects, Jobs, Models, Settings); tap Projects. (2) Tap the name box (placeholder 'project-name'); screenshot with the keyboard open and the form visible (the name warning should NOT show yet for an empty box). Do NOT create a project - m52-ts already exists; tap away to close the keyboard. (3) In the project list tap the row m52-ts; the Jobs screen opens with the filter row set to m52-ts and the sentence 'No jobs for m52-ts yet.', and m52-ts preselected in New job; screenshot. (4) In New job (m52-ts selected; tap it if not), request e.g. 'Add a function slugify(text) in src/slugify.ts that turns a title into a URL slug, using the npm package slugify, with a test.' -> Create; screenshot. (5) Go back to Jobs (back arrow, then menu -> Jobs, which starts on 'All'); tap m52-ts in the filter row so only the new job shows; screenshot the filter in use. (6) Open the job; answer any questions, approve the scenarios ('Check these scenarios' -> Approve); screenshot each. (7) While it runs: screenshot the job screen; fully close the app, reopen, open the same job, screenshot. (8) While it runs, open a chat and send any message; screenshot the 'A coding job is running - wait for it or stop it' message. (9) When 'Package request' appears: Allow (confirm 'Go ahead'); screenshot. If none appears by sign-off, do not re-ask; report it. (10) At 'Ready for sign-off': Approve; screenshot showing it approved and the 'Branch:' line. (11) AirDrop the screenshots to the Mac and say which folder. No private people or content in screenshots. Anything that fails: stop, screenshot, report; it is not retried until the owner decides.
  Screenshot list (AC2/AC3): menu open; create form with keyboard open; m52-ts tapped -> its Jobs screen; Jobs project filter in use; new job asked for; questions (if any) and scenarios approved; job during the run before and after close/reopen; package request answered; chat refused; sign-off approved with Branch line.
  Recommended decision: do the session; the next implementation phase (from this record) files the screenshots and the job record under .harness/evidence/M52/ and runs the read-only branch check (ken-code/<job id> exists, not merged, not pushed), then REVIEW.
- Owner report 2026-10-25 ~06:40-06:42 (redo of the phone session from step 0, app from the bundle host serving FR89-FR91 per M52-T3). Owner quote: "All worked out until I've tried to add a job. Then it was select a project first, even thought I got to the job by clicking on the project". Screenshots .harness/evidence/M52/owner-session-2026-10-25-redo/: 01-0640-menu-open-FR85-ok.png (menu Projects, Jobs, Models, Settings: FR85 OK); 02-0640-projects-list-no-name-warning-FR91-ok.png (m51-ts, m51-py, m52-ts ready, empty create form, no name warning: FR91 OK); 03-0641-name-box-keyboard-open-FR86-FR91-ok.png (keyboard open, form + Create visible, no warning: FR86/FR91 OK); 04-0642-jobs-from-m52-ts-tap-no-project-chips-pick-a-project-first-FR89-FAIL.png (after tapping m52-ts: Jobs with back button 'Projects', filter row only 'All' chip, 'No jobs for m52-ts yet.', New job has no project picker, Create gives 'Pick a project first.': FR89 FAILED (not preselected, no way to pick), FR90 project chips missing). Owner decision (asked: fix first and redo the phone test from the start, or try a workaround via the menu now): "Fix it first, then retest". M52 stays BLOCKED; the phone session is redone from step 0 after the fix, reusing m52-ts. Read-only diagnosis routed as M52-T4 (.harness/tasks/M52-T4.md -> .harness/evidence/M52/redo-diagnosis.md).
- M52-T4 (read-only diagnosis) - Top (NO_TEST_ORACLE: unclear live-only bug that passing tests missed), attempt 4, worker PASS; orchestrator re-ran the packet's Tests (exit 0) and confirmed the root cause in mobile/src/app/jobs.tsx:70-102 (listProjects called right after poller.start(), before the poller's await getToken()/setToken; .catch swallows the 401) and api/client.ts:317-319. CLASS: GAP_WITHIN_REQUIREMENTS. Evidence .harness/evidence/M52/redo-diagnosis.md, redo-bundle-check.log, redo-projects-now.json (no token), .harness/evidence/M52-T4-worker.log. Fix planned as M51zzzd before M52 (current_milestone M51zzzd); M52 stays BLOCKED and is redone from step 0 after it, reusing m52-ts.
- Waiting on AC89-AC90 (2026-10-25, planning for FR92, AC89-AC90 and AC50 amended, owner decision 2026-10-25 during the M52 phone redo at 07:19 (requirements Decisions, "During the M52 phone redo: job questions one at a time"), "Build it first, then test", settings button "No, leave it", after the last answer "Check page, then Send (Recommended)", write-up agreed "Yes, save it (Recommended)" including the OK to update existing mobile tests that assert only the old all-on-one-screen layout, agreed as FR92, AC89-AC90 with AC50 amended in requirements commit 9f112cf): M51zzze (FR92 job questions one at a time with Back and a check page, AC90 end-of-batch mobile suite) inserted after M51zzzd and before M52. Owner report 2026-10-25 07:19 (redo #2 from step 0, after M51zzzd DONE d8b471e): steps 0-5 worked; at step 6 the job's questions were all on one screen (.harness/evidence/M52/owner-session-2026-10-25-redo2/01-0719-job-questions-all-on-one-screen.png) and the owner asked for them one at a time. Human Escalation Contract addendum: the BLOCKED escalation above still stands (the owner's phone session), and in addition M52 must not start until M51zzze is DONE or the owner decides otherwise. The phone session is redone from step (0), reusing m52-ts; step (4) asks for a new job (the job left waiting for answers at 07:19 is not used, so step (5)'s filter may show it beside the new one); step (6) answers the questions one at a time, using Back once, and screenshots one question on screen, the Back step and the check page before Send. M52-AC1 and M52-AC2 updated to match amended AC50 (AC1: code at or after M51zzze's last commit, bundle host serving FR92 too; AC2: after AC89-AC90, FR92 screenshots). Status kept BLOCKED; current_milestone moved to M51zzze. The Mac readiness re-check is owed again before the rerun (the bundle host must serve the FR92 code).
- Archived M51zzzc detail to `.harness/archive/M51zzzc.md` at the FR92 planning (milestones.md 2111 -> 2067 lines: 56 section lines out, 12-line stub in; archive 55 lines without the trailing blank).
- Blocked lifted (2026-10-25, after M51zzze DONE f9f17e8): the AC89-AC90 gate is cleared. Owner asked in session 2026-10-25: "The change you asked for last time is finished: the job's questions now come up one at a time, with a Back button and a check page before Send. The next step is to try everything on your phone again, from the start. Before you pick up the phone, I need a quick look at the Mac to make sure the app it sends to your phone includes the new question screens. That look changes nothing. If it turns out the Mac needs a restart, I'll ask you first. Do you want me to check the Mac now?" - answered verbatim: "Yes, check the Mac now". Status BLOCKED -> IN_PROGRESS for the read-only Mac readiness re-check (M52-AC1, now code at or after f9f17e8 and the bundle host serving FR92 as well as FR85/FR86/FR89-FR91 and the M51zzzd fix); no restart of com.harness.server or the bundle host without a separate owner OK. Branch m52-iphone-proof fast-forwarded 0594f48 -> f9f17e8 (`git fetch . HEAD:m52-iphone-proof`, fast-forward only, contains M51zzzd and M51zzze); Baseline kept as recorded (6897e53 on m52-iphone-proof). current_milestone M51zzze -> M52. Archiving at phase open: milestones.md 2135 lines; M51zzzd (DONE, not the most recently settled) moved unchanged to .harness/archive/M51zzzd.md (59 lines; 2135 - 60 section lines + 12 stub lines = 2087, reconciled); every other settled milestone was already archived, M51zzze is protected as most recently settled and M52 is active, so the file stays over 400 lines from archived stubs.
- BLOCKED for the owner (2026-10-25, after T5). Human Escalation Contract:
  Problem: everything the Mac can check is ready (T5): the server and the app host already serve the newest screens (job questions one at a time with Back and a check page before Send, the Jobs token fix, tap a project to see its jobs, the Jobs project filter, the quieter name warning), no restart needed, phone online, nothing holding the job queue, m52-ts ready to reuse. The rest of M52 (AC2-AC4) is the owner's own phone session with screenshots; the orchestrator cannot do or fake it.
  Requirement/milestone affected: AC50 (amended 2026-10-25, third amendment: FR92), FR89, FR90, FR92 live check; M52-AC2, M52-AC3, M52-AC4.
  Attempts made: 1. T1, T2, T3 readiness (superseded by later code). 2. Phone session 05:49 steps 0-2 passed, paused for FR89-FR91. 3. Redo 06:40 failed at step 3 (project choices missing) -> M52-T4 diagnosis -> M51zzzd fix. 4. Redo #2 07:19 reached step 6 (steps 0-5 worked), paused for FR92 -> M51zzze. 5. T5 readiness re-check (Mid, accepted): server pid 35877 runs HEAD's server code; bundle host pid 39863 serves FR85, FR86, FR89-FR92 and the M51zzzd fix; iPhone online; queue free; m52-ts ready; the 07:19 job bcd5b66e (waiting for answers) does not hold the queue and is not to be used. 6. No tool can stage a package request (unchanged); the request wording must invite one.
  Remaining issue: the phone session, redone from step (0). Owner steps: (0) Tailscale on; open Expo Go; open the app from ryans-mac-studio.tailc3648a.ts.net:8081; pull down (or shake -> Reload) so the new screens load; switch to Ken Code on Models if needed. (1) On the conversations list tap the menu button (top right, three lines); screenshot with the menu open (Projects, Jobs, Models, Settings); tap Projects. (2) Tap the name box (placeholder 'project-name'); screenshot with the keyboard open and the form visible (no name warning for an empty box). Do NOT create a project - m52-ts already exists; tap away to close the keyboard. (3) In the project list tap the row m52-ts; the Jobs screen opens filtered to m52-ts (it will show the old 07:19 job 'Waiting for you' - leave it alone) with m52-ts preselected in New job; screenshot. (4) Ask for a NEW job: in New job (m52-ts selected; tap it if not), request e.g. 'Add a function slugify(text) in src/slugify.ts that turns a title into a URL slug, using the npm package slugify, with a test.' -> Create; screenshot. (5) Go back to Jobs (back arrow, then menu -> Jobs, which starts on 'All'); tap m52-ts in the filter row so only m52-ts jobs show (the new job and the old 07:19 one); screenshot the filter in use. (6) Open the NEW job (newest, with the slugify request). If it asks questions they come one at a time ('Question 1 of N'): answer by tapping a choice or typing in 'Or type your own answer' then Next; screenshot one question on screen; on question 2 (or later) tap Back once and screenshot the Back step (the earlier question again), then go forward; after the last answer the 'Check your answers' page appears (tap a row to change it); screenshot it, then tap Send. Then approve the scenarios ('Check these scenarios' -> Approve); screenshot. If it asks no questions, say so and go straight to the scenarios. (7) While it runs: screenshot the job screen; fully close the app, reopen, open the same job, screenshot. (8) While it runs, open a chat and send any message; screenshot the 'A coding job is running - wait for it or stop it' message. (9) When 'Package request' appears: Allow (confirm 'Go ahead'); screenshot. If none appears by sign-off, do not re-ask; report it. (10) At 'Ready for sign-off': Approve; screenshot showing it approved and the 'Branch:' line. (11) AirDrop the screenshots to the Mac and say which folder. No private people or content in screenshots. Anything that fails: stop, screenshot, report; it is not retried until the owner decides.
  Screenshot list (AC2/AC3): menu open; create form with keyboard open; m52-ts tapped -> its Jobs screen; new job asked for; Jobs project filter in use; one question on screen; the Back step; the check page before Send; scenarios approved; job during the run before and after close/reopen; package request answered; chat refused; sign-off approved with Branch line.
  Recommended decision: do the session; the next implementation phase (from this record) files the screenshots and the job record under .harness/evidence/M52/ and runs the read-only branch check (ken-code/<job id> exists, not merged, not pushed), then REVIEW.
- Owner report 2026-10-25 10:24-11:50 (redo #3 from step 0, after M52-T5 READY). Steps 0-6 worked and the run reached ready for sign-off (job 763cdd49-52c0-4279-add7-67b313b9bb38, about 1h 22m). Screenshots copied (not moved) from the owner's uploads to .harness/evidence/M52/owner-session-2026-10-25-redo3/: 01-1024-menu-open-FR85-ok.png (menu Projects, Jobs, Models, Settings: FR85 OK); 02-1025-create-form-keyboard-open-no-name-warning-FR86-FR91-ok.png (Projects create form with keyboard open, form + Create visible, no name warning: FR86/FR91 OK); 03-1026-new-job-question-2-of-3-next-back-FR92-ok.png (new m52-ts slugify job, 'Question 2 of 3', one question on screen with Next and Back: FR92 OK); 04-1026-check-your-answers-back-send-FR92-ok.png ('Check your answers' page, 3 answers, Tap to change, Back, Send: FR92 OK); 05-1027-jobs-from-project-tap-filter-m52-ts-new-job-preselected-FR89-FR90-ok.png (Jobs with back button 'Projects', filter m52-ts selected, new job 'Clarifying' + old 07:19 job 'Waiting for you', New job m52-ts preselected: FR89/FR90 OK); 06-1027-jobs-filter-m51-py-FR90-ok.png (Jobs filter m51-py in use: FR90 OK); 07-1028-jobs-filter-m52-ts-again.png (Jobs filter m52-ts again); 08-1029-check-these-scenarios-approve-reject.png ('Check these scenarios', 3 scenarios, Approve, 'What should change?' box between Approve and Reject, 3m 20s); 09-1144-running-checking-the-project-1h18m.png (Running, 'Checking the project', 1h 18m, Stop); 10-1148-running-task-1-of-1-worker-command-failed-1h22m.png (Running, Working task 1 of 1, 'worker_command failed' in red, 1h 22m); 11-1150-sign-off-view-checks-and-files-not-yet-approved.png (sign-off view: check list with red failed lines - bun test src/slugify.test.ts failed exit 1, file guard failed exit 1 - mixed with passed lines, final file guard / bun test / bun run scenarios passed; files features/job-763cdd49-52c0-4279-add7-67b313b9bb38.feature +16, features/steps/slugify.steps.ts +28, src/slugify.test.ts +20, src/slugify.ts +13; Approve not yet tapped). The Back step was not separately screenshotted (Back is visible on question 2). NOT yet covered: step 7 close/reopen pair; step 8 chat refused; step 9 no package request appeared (the changed files include no package file - observation from the screenshot, unverified); step 10 sign-off approve + Branch line (the owner was told they may tap Approve now; a later screenshot may follow). Owner feedback, verbatim: "Feedback:
While in clarifying I'd like it be a clickable button that you opens a pop up that is very chatty giving you the latest progress 
What should I change should be above approve and reject.
I need an option to delete pending jobs 
When running this should also be clickable with the chatty pop up 
On a finished job you should have a button that shows the files changed and clicking on them shows you the full code in that file with new code highlighted" - not in M52's scope (proof only) and not covered by agreed requirements. Owner decision 2026-10-25, question asked verbatim: "I've got your five changes: 1. Tap a job while it's asking questions to open a chatty progress pop-up. 2. The same pop-up while it's running. 3. The 'What should change?' box sits above Approve and Reject. 4. A way to delete jobs that are still waiting. 5. On a finished job, a list of changed files, where tapping a file shows all its code with the new lines highlighted. The phone test is nearly done. Three things are left: approving this job, seeing the 'a job is running' message in chat, and closing and reopening the app while a job runs. The last two need a job that's still running, and yours has finished, so they need another job, which takes about an hour. Any change we build will also need checking on the phone anyway. Which order do you want?" Options: "Build first, one test after (Recommended)" / "Finish the test first" / "Build first, skip the leftovers". Answer verbatim: "Build first, one test after (Recommended)" - meaning: the owner approves job 763cdd49 now; the five changes are agreed via roast-requirements in a fresh session, implemented and reviewed; then one more phone run covers the new screens plus the leftover steps 7-10 (close/reopen, chat refused, package request, sign-off with Branch line).
- BLOCKED for the owner (2026-10-25, after redo #3; supersedes the after-T5 escalation above). Human Escalation Contract:
  Problem: the phone proof is nearly complete (redo #3 covered steps 0-6 and job 763cdd49 reached ready for sign-off), but the owner asked for five new screen changes outside M52's scope and outside the agreed requirements, and chose to build them before the last phone run.
  Requirement/milestone affected: AC50 (and the requirements the five changes will add); M52-AC2, M52-AC3, M52-AC4.
  Attempts made: 1. T1, T2, T3, T5 readiness checks (T5 READY). 2. Session 05:49 steps 0-2, paused for FR89-FR91. 3. Redo 06:40 failed at step 3 -> M51zzzd. 4. Redo #2 07:19 reached step 6, paused for FR92 -> M51zzze. 5. Redo #3 10:24-11:50: steps 0-6 OK, job 763cdd49 ready for sign-off (screenshots .harness/evidence/M52/owner-session-2026-10-25-redo3/); owner decision "Build first, one test after (Recommended)".
  Remaining issue: M52 now waits on (a) a roast-requirements round in a fresh session agreeing the five changes (chatty progress pop-up from a clarifying job; the same pop-up while running; 'What should change?' box above Approve and Reject; delete waiting jobs; changed-files list on a finished job with full file code and new lines highlighted), (b) the milestones that round produces, implemented and reviewed (DONE), then (c) one more phone run, after a read-only Mac readiness re-check, covering the new screens plus the leftover steps: step 7 close/reopen while a job runs, step 8 chat refused while a job runs, step 9 package request (none appeared in job 763cdd49), step 10 sign-off approved with the Branch line (job 763cdd49 may be approved by the owner now; if a screenshot of that arrives it is filed under .harness/evidence/M52/owner-session-2026-10-25-redo3/). M52-AC4's branch check runs after that run.
  Recommended decision: run roast-requirements in a fresh session for the five changes; then implement the resulting milestones; then lift this BLOCKED for the readiness re-check and the final phone run.
- Waiting on AC91-AC96 (2026-10-25, planning for FR93-FR97, AC91-AC96 and AC50 amended, owner decision 2026-10-25 after the M52 redo #3 (requirements Decisions, "After the M52 redo #3: progress pop-up with live AI words, delete jobs, whole changed file"), "Build first, one test after (Recommended)", "Both, sentences + live AI (Recommended)", "Not-started and dead jobs (Recommended)", "Hide it, keep a copy (Recommended)", "Show removed lines in red (Recommended)", "Add 'Delete all dead jobs' (Recommended)", "Tests + the phone job (Recommended)", write-up agreed "Yes, save it (Recommended)", agreed as FR93-FR97 and AC91-AC96 with AC50 amended in requirements commit 2428c7f): M51zzzf (FR94 server: live words served, calls unchanged), M51zzzg (FR93 progress pop-up + FR94 phone window), M51zzzh (FR95 change box), M51zzzi (FR96 server delete), M51zzzj (FR96 phone delete), M51zzzk (FR97 server files view) and M51zzzl (FR97 phone view + AC96 end of batch) inserted after M51zzze and before M52. Human Escalation Contract addendum: the BLOCKED escalation above still stands (the owner's phone session), and in addition M52 must not start until M51zzzl is DONE or the owner decides otherwise. After that: (1) a restart of com.harness.server for the new server code, asked first (owner OK required, answer recorded verbatim); (2) a read-only Mac readiness re-check (server and bundle host serve the FR93-FR97 code, iPhone online, queue free, m52-ts reusable); (3) the phone run per AC50 as amended. M52-AC1 and M52-AC2 updated to match amended AC50 (AC1: code at or after M51zzzl's last commit, restart expected with owner OK; AC2: FR93-FR97 screenshots plus the leftover steps; earlier passed steps need not be redone). Status kept BLOCKED; current_milestone moved to M51zzzf.
- BLOCKED for the owner (2026-10-25, after T6; supersedes the after-redo-#3 escalation above). Human Escalation Contract:
  Problem: everything the Mac can check is ready (T6): with the owner's OK the job server was restarted once (nothing was running) and now runs the newest code; the app host already serves the new phone screens (progress pop-up with live AI words, the change box above Approve and Reject, deleting jobs, Files changed); the phone is online; nothing holds the job queue; m52-ts is ready to reuse. The rest of M52 (AC2-AC4) is the owner's own phone session with screenshots; the orchestrator cannot do or fake it.
  Requirement/milestone affected: AC50 (amended 2026-10-25, fourth amendment: FR93-FR97), FR93, FR94, FR95, FR96, FR97 live check; M52-AC2, M52-AC3, M52-AC4.
  Attempts made: 1. T1, T2, T3, T5 readiness (superseded). 2. Session 05:49 steps 0-2; redo 06:40 failed at step 3 -> M51zzzd; redo #2 07:19 reached step 6 -> M51zzze; redo #3 10:24-11:50 steps 0-6 OK, job 763cdd49 reached sign-off and is now approved -> owner asked for FR93-FR97 -> M51zzzf-M51zzzl DONE. 3. T6 (Mid, accepted): running-job check clear, one restart (pid 35877 -> 58886), readiness exit 0, bundle host not restarted (already serving FR93-FR97). 4. No tool can stage a package request; the request wording below invites one.
  Remaining issue: one more phone run, in plain words. Earlier passed steps (menu, create form, project tap, filter, one-at-a-time questions) need not be redone. Owner steps: (0) Tailscale on; open Expo Go; open the app from ryans-mac-studio.tailc3648a.ts.net:8081; pull down (or shake -> Reload) so the new screens load; Ken Code mode on if needed. (1) Menu (three lines, top right) -> Projects -> tap m52-ts; the Jobs screen opens showing only m52-ts jobs: the approved slugify job from this morning and the old 07:19 one marked 'Waiting for you'. (2) Delete one job: open the old 07:19 job ('Waiting for you', created 07:19); scroll to the bottom; tap the red 'Delete job'; screenshot the 'Delete this job?' question; tap Delete; screenshot 'This job was deleted.'. (3) Back on Jobs, with m52-ts still picked in the filter row, tap 'Delete all dead jobs', confirm Delete; m52-ts has none, so it should say 'There are no dead jobs to delete.' - screenshot. Do NOT do this with 'All' or another project picked unless you want those old test jobs gone from the phone (the Mac keeps their records but clears their leftover work folders): 'All' would remove 86. (4) Open the approved slugify job; tap 'Files changed'; screenshot the list; tap src/slugify.ts; screenshot the whole file with the new lines in green; back. (5) New job: in New job (m52-ts selected), ask: 'Add a function formatDate(date) in src/formatDate.ts that returns the date as YYYY-MM-DD, using the npm package date-fns, with a test.' -> Create. (6) While it shows 'Clarifying', tap the state line under the request: the progress pop-up opens with plain-sentence updates on top and the AI's live words below; screenshot; tap Close. Answer its questions (one at a time) and tap Send. (7) At 'Check these scenarios': screenshot showing the 'What should change?' box above Approve and Reject; tap Approve. (8) While it is 'Running': tap the state line again; screenshot the pop-up with live AI words (or its 'The AI isn't writing right now' note between calls); Close. (9) Still running: screenshot the job screen; fully close the app (swipe it away), reopen it, open the same job, screenshot. (10) Still running: open a chat and send any message; screenshot the 'A coding job is running - wait for it or stop it' message. (11) If 'Package request' appears: Allow (and confirm); screenshot. If none appears by sign-off, do not re-ask - just say so. (12) At 'Ready for sign-off': optionally tap 'Files changed' again; tap Approve; screenshot showing it approved and the 'Branch:' line. (13) AirDrop the screenshots to the Mac and say which folder. No private people or content in screenshots. Anything that fails: stop, screenshot, report; it is not retried until the owner decides. The job runs about an hour or more (redo #3 took 1h22m).
  Screenshot list (AC2/AC3): delete question + 'This job was deleted.'; 'Delete all dead jobs' result; Files changed list + whole-file view; progress pop-up while clarifying; change box above Approve/Reject; progress pop-up with live words while running; job screen before and after close/reopen; chat refused; package request answered (or none, reported); sign-off approved with Branch line.
  Recommended decision: do the session; the next implementation phase (from this record) files the screenshots and the job record under .harness/evidence/M52/ and runs the read-only branch check (ken-code/<job id> exists, not merged, not pushed), then REVIEW.
- Waiting on AC97-AC99 (2026-10-26, planning for FR98, FR99, AC97-AC99 and AC50 amended, owner decision 2026-10-26 during the M52 final phone run at 08:42 (requirements Decisions, "During the M52 final run: smaller delete-all, one project choice"), "Shrink it, move it down (Recommended)", "Hide New job on 'All' (Recommended)", "Build them first, then test", write-up agreed "Yes, save it (Recommended)", agreed as FR98, FR99 and AC97-AC99 with FR89/FR90/FR96 amended by them and AC50 amended in requirements commit 9f5a2043): M51zzzm (FR98 link) -> M51zzzn (FR99 + AC99 end of batch) inserted before M52; M52 stays BLOCKED; M52-AC1 (no restart expected, bundle host must serve FR98/FR99) and M52-AC2 (redone from step 0, screenshot list incl. FR98/FR99) updated to match amended AC50. State-file size at this planning: milestones.md 2203 lines before this change, well past 400, but every settled milestone except M51zzzl (most recently settled, kept) is already an archived stub and M52 is BLOCKED (kept); nothing archivable, nothing moved.
- Archived M51zzzl and M51zzzm detail to `.harness/archive/M51zzzl.md` and `.harness/archive/M51zzzm.md` at the 2026-10-26 M52 lift (milestones.md 2318 -> 2224 lines: 64 + 54 section lines out, two 12-line stubs in; archive files 63 + 53 lines = sections less one trailing blank each). M51zzzn kept (most recently settled); M52 active.
- BLOCKED for the owner (2026-10-26, after T7; supersedes the after-T6 escalation above). Human Escalation Contract:
  Problem: everything the Mac can check is ready (T7): the job server already runs the newest server code (no restart needed, none done) and the app host sends the phone the newest screens, including the small 'Delete all dead jobs' link (FR98) and New job using the project picked at the top (FR99). What is left of M52 (AC2-AC4) needs the owner's own hands on the iPhone: the phone run, redone from step 0, reusing m52-ts.
  Requirement/milestone affected: AC50 (amended 2026-10-26, fifth amendment: FR98/FR99), FR98, FR99, FR93-FR97 live check; M52-AC2, M52-AC3, M52-AC4.
  Attempts made: 1. T1, T2, T3, T5, T6 readiness (superseded). 2. Session 05:49 steps 0-2; redo 06:40 failed at step 3 -> M51zzzd; redo #2 07:19 reached step 6 -> FR92; redo #3 10:24-11:50 steps 0-6, job 763cdd49 to sign-off -> FR93-FR97; final run 2026-10-26 08:42 paused before step 2 -> FR98/FR99 (M51zzzm, M51zzzn DONE). 3. T7 read-only readiness (Mid, accepted): Verdict READY. 4. The owner's clean-up left no dead or waiting job, so step 3 below makes a throw-away job to show Delete on; no tool can stage a package request, so the request wording invites one.
  Remaining issue: the phone run, from step 0, in plain words. (0) Tailscale on; open Expo Go; open the app from ryans-mac-studio.tailc3648a.ts.net:8081; pull down (or shake -> Reload) so the newest screens load; Ken Code mode on if needed. (1) Menu (three lines, top right) open - screenshot; Projects - tap into the 'new project' name box so the keyboard opens and the form stays visible - screenshot; do not create anything; then tap m52-ts - the Jobs screen opens with m52-ts picked at the top - screenshot. (2) Tap 'All' in the row at the top: New job hides and says 'Pick a project to start a job' - screenshot; tap m52-ts again. (3) Show Delete on a throw-away job: New job (no project row now - it uses m52-ts from the top) - screenshot; ask 'Add a comment at the top of README saying hello' -> Create; as soon as it shows 'Clarifying', open it, scroll down, tap 'Delete job' - screenshot the 'Delete this job?' question - tap Delete - screenshot 'This job was deleted.'. (4) Back on Jobs with m52-ts picked: scroll to the bottom, tap the small 'Delete all dead jobs' link - screenshot it - confirm Delete; it should say 'There are no dead jobs to delete.' - screenshot. Only do this with m52-ts picked. (5) Open the approved slugify job; tap 'Files changed' - screenshot the list; tap src/slugify.ts - screenshot the whole file with new lines in green; back. (6) New job (m52-ts picked) ask: 'Add a function formatDate(date) in src/formatDate.ts that returns the date as YYYY-MM-DD, using the npm package date-fns, with a test.' -> Create. (7) While it shows 'Clarifying', tap the state line ('Show progress'): the pop-up shows plain-sentence updates and the AI's live words - screenshot; Close. If it asks questions: one is shown at a time - screenshot one, use Back once, finish, screenshot the check page, tap Send. (8) At 'Check these scenarios': screenshot showing the 'What should change?' box above Approve and Reject; tap Approve. (9) While 'Running': tap the state line again - screenshot the pop-up with live words (or 'The AI isn't writing right now.'); Close. (10) Still running: screenshot the job screen; swipe the app fully closed, reopen it, open the same job - screenshot. (11) Still running: open a chat and send any message - screenshot the 'A coding job is running - wait for it or stop it' message. (12) If 'Package request' appears: Allow (and confirm) - screenshot; if none appears by sign-off, just say so. (13) At 'Ready for sign-off': optionally 'Files changed' again; tap Approve - screenshot showing approved and the 'Branch:' line. (14) AirDrop the screenshots to the Mac and say which folder. No private people or content in screenshots. Anything that fails: stop, screenshot, report; not retried until the owner decides. The job takes about an hour or more (redo #3 took 1h22m).
  Screenshot list (AC2/AC3): menu open; create form with keyboard open; m52-ts tapped -> its Jobs screen; 'All' picked with New job hidden; New job with no project row; delete question + 'This job was deleted.'; small delete-all link + its result; Files changed list + whole-file view; progress pop-up while clarifying; one question + check page (if asked); change box above Approve/Reject; progress pop-up while running; job screen before and after close/reopen; chat refused; package request answered (or none, reported); sign-off approved with Branch line.
  Recommended decision: do the run; the next implementation phase (from this record) files the screenshots and the job record under .harness/evidence/M52/ and runs the read-only branch check (ken-code/<job id> exists, not merged, not pushed), then REVIEW.
- Owner report 2026-10-26 18:02-21:26 (final phone run after M52-T7 READY). 26 screenshots copied (not moved) from the owner's uploads to .harness/evidence/M52/owner-session-2026-10-26-final/ with an observation index NOTES.md (observations from the screenshots only, unverified). Shown working: FR85 menu, FR86/FR91 create form with keyboard, FR89 project tap, FR98 small delete-all link + 'There are no dead jobs to delete.', FR96 delete of a Clarifying throwaway job, FR99 New job without project row and hidden on 'All', FR92 questions one at a time + check page, FR95 change box above Approve/Reject (owner rejected once with a note; revised scenarios came back), package request date-fns 2.30.0 (npm) allowed, FR97 files list + whole file, job d87a1ed7-19ae-4312-9dcd-dac33f1c4e37 Approved (25m 57s) with Branch: ken-code/d87a1ed7-19ae-4312-9dcd-dac33f1c4e37 (M52-AC4 branch check owed), 'A coding job is running - wait for it or stop it' on the Models screen and in a Ken-GPT chat. Two suspected defects seen on the phone: (A) Jobs with 'All' picked showed an EMPTY job list at 21:24 (24-51b82bd4.png) although m52-ts has at least two approved jobs; (B) the FR93 progress pop-up's lower half (FR94 live AI words / 'The AI isn't writing right now.' note) was BLANK both times it was opened (11-36defde9.png at 18:05 after answers sent, 25-25a0024f.png at 21:25 after a no-question job was created); never seen while Running. Not covered: step 10 close/reopen pair while a job runs; pop-up with live words while Running. Owner decision 2026-10-26, question asked (summary of the plain-words question: two things look wrong - empty 'All' list and blank pop-up bottom half - and the close/reopen shot is missing; how to go on), options "Look into the two problems (Recommended)" / "Try 'All' again first" / "Take the last shot now"; answer verbatim: "Look into the two problems (Recommended)" - meaning: next implement phase routes a READ-ONLY diagnosis of (A) and (B) (classify each, e.g. GAP_WITHIN_REQUIREMENTS vs NEEDS_REQUIREMENT_CHANGE vs not-a-bug), records it, then asks the owner whether to fix before finishing; the close/reopen shot and a Running pop-up shot are taken on the final run after any fix. M52 stays BLOCKED until that phase lifts it for the diagnosis.
- Open after owner-signed DONE 2026-10-26: suspected defect (A) Jobs with 'All' picked showed an empty job list (24-51b82bd4.png) while m52-ts has approved jobs - possible load/token race like M51zzzd; suspected defect (B) FR93 progress pop-up lower pane (FR94 live AI words / 'The AI isn't writing right now.') blank both times opened (11-36defde9.png, 25-25a0024f.png). Neither diagnosed; needs an owner decision whether to diagnose/fix as a new milestone (roast-requirements or a fix milestone in a fresh session).
- Plan closed by the owner 2026-10-26 ("Let's mark all this as complete time to move on to the next piece of functionality"): every milestone is DONE except M51s, M51u, M51w, M51zy and M51zzi, which stay DEFERRED as already closed short of DONE by the owner's earlier decisions (each superseded by later milestones; their criteria are not re-graded). check-state.py --all-done therefore still reports them as unfinished by design. Suspected defects (A) empty 'All' Jobs list and (B) blank FR93/FR94 live-words pane stay open as known issues, not diagnosed, not fixed; next work is new functionality via roast-requirements.

## M53 — Through the server, a feature can be asked for on a ready project, is kept on the Mac across restarts, and holds its project until it ends

Status: DONE

### Outcome

FR100 (server). Walking skeleton of whole features: over HTTP the owner asks for a feature in their own words on a project ready for jobs (FR65; the same rule as FR99's New job); the feature is kept on the Mac (a feature store beside the job store), survives the server restarting, and shows one state from FR100's list (*asking* at first). From the moment it is asked for until it is *done*, *stopped* or *not agreed* the project is held: a new single job (FR65) or another feature on that project is refused with "This project has a feature underway: <feature title>"; other projects are unaffected. Before planning (FR103) gives the feature its title, the server needs a stand-in title for that message (a technical choice the milestone records; for example the description shortened). No model call yet (questions are M54). Architecture: features are realised inside C16 (jobs and projects, D-M36-1), with routes exposed by C4 from a separate route file as projectRoutes.ts/jobRoutes.ts are, and wire shapes declared in shared/api.ts (D-M49-1); the first implementing milestone records this under ## Deviations as Material: no (as D-M15-1 did for deep research). If implementation finds features need a new component or move a responsibility, that is material: stop and get the owner's agreement. Batch: Ken Code whole features, stage three (FR100-FR108, AC100-AC105, requirements commit 21076d0b, research reports/Whole features with local models.md). Owner choices that bind every milestone of the batch: one shared feature copy (feature branch); approve or send back the list (no editing or reordering); every job keeps today's owner stops; a failed job pauses and asks; the planner is FR82's review model with thinking on; up to 8 questions plus "That's enough"; up to 6 jobs; one feature per project at once; feature checks show progress only, never block. Existing tests (AC104): no existing test is edited without the owner's OK — stop and ask before any such edit, and list each OK'd edit by commit in requirements Decisions; the M51-audit standing OK (AC84) and the FR98/FR99 OK (AC99) do not cover FR100-FR108; new tests are added freely. Focused tests only in this milestone (owner 2026-10-18); server typecheck, the full server suite, mobile typecheck and the full mobile suite run once, at the end of the batch (AC104, M63). Single jobs outside a feature must behave exactly as before. Signals: none (C4/C16, about 3-4 production files, 2-3 worker tasks, one outcome).

Owns: FR100. Traces to: FR100, FR65, FR99, AC100.

### Architecture

C4, C16

### As-Built

.harness/as-built/M53.md — RECORDED: 10 of 13 files attributed, C4 + C16, 5 edges; claim mismatches NONE

### Acceptance Criteria

- [x] **M53-AC1**: Server tests over HTTP show asking for a feature on a project that is not ready for jobs (FR65) or is unknown is refused with words, and on a ready project creates a feature in state *asking* holding the owner's description, served by the feature list route and the feature's own route (AC100).
- [x] **M53-AC2**: Server tests show a feature is kept on the Mac: after the server is rebuilt over the same store (a restart), the feature is listed with the same id, project, description and state (FR100).
- [x] **M53-AC3**: Server tests show that while a feature is underway on a project, a new single job and a second feature on that project are each refused with exactly "This project has a feature underway: <feature title>", while a single job and a feature on another project are accepted (AC100).
- [x] **M53-AC4**: Server tests show a feature in *done*, *stopped* or *not agreed* no longer holds its project (a single job and a new feature there are accepted again), and a feature in every other FR100 state holds it (FR100).

### Baseline

a30b5526a5b885748774e884a2296b8fa843921e on m53-feature-asked-holds-project

### Evidence

- M53-T1 — Mid (sonnet, ORDINARY_IMPLEMENTATION), attempt 3, PASS; commit aa2c585f. Verifier FAIL on coverage only (exit 0, 20/0, tsc clean, files allowed, no test weakened; three packet wiring clauses untested); code accepted and the missing tests routed as M53-T1b. Packet .harness/tasks/M53-T1.md; logs .harness/evidence/M53-T1-worker.log, .harness/evidence/M53-T1-verifier.log. New server/src/jobs/featureStore.ts (FeatureStore, FeatureState, FEATURE_ENDING_STATES, standInFeatureTitle), server/src/http/featureRoutes.ts (POST/GET /v1/features, GET /v1/features/{id}), shared/api.ts feature shapes, JobsOptions.featuresDir, PHONE_MODELS_FEATURES_DIR.
- M53-T1b — Cheap (haiku, BOUNDED_LOW_RISK), attempt 1, PASS; verifier PASS (5/0); commit 99f924d2. Packet .harness/tasks/M53-T1b.md; log .harness/evidence/M53-T1b-verifier.log.
- M53-T2 — Mid (sonnet, ORDINARY_IMPLEMENTATION), attempt 3, PASS; verifier PASS (27/0 across featureHold, features, jobs, jobsRestart; tsc clean); commit 920b8b7b. Packet .harness/tasks/M53-T2.md; log .harness/evidence/M53-T2-verifier.log. Shared check featureHoldingProject used by POST /v1/jobs (after unknown/not-ready refusals, before create) and POST /v1/features; 409 project_held_by_feature.
- M53-AC1: features.test.ts "refuses a bad body, an unknown project and a not-ready project with words", "creates a feature in asking, listed and fetched"; featuresWiring.test.ts (exact not-ready message, no-projects 404, default folder, routes only with jobs).
- M53-AC2: features.test.ts "survives a server restart" (stop + new createServer on the same dirs).
- M53-AC3: featureHold.test.ts "refuses a job and a feature..." (exact "This project has a feature underway: <title>", other project 201), "uses the feature's current title".
- M53-AC4: featureHold.test.ts "frees the project for done, stopped and not_agreed", "holds the project in each of the six other states".
- Decisions: architecture deviation D-M53-1 (Material: no) in .harness/architecture.md. Stand-in title until FR103: the description's first non-empty line, whitespace collapsed, cut to at most 60 characters at a word boundary where possible with "…" when shortened (standInFeatureTitle). No existing test file edited.

### Validation

- Focused, for the reviewer to run once: `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/features.test.ts src/jobs/featureStore.test.ts src/http/featuresWiring.test.ts src/http/featureHold.test.ts src/http/jobs.test.ts src/http/jobsRestart.test.ts && bunx tsc --noEmit -p .` (per-task runs: T1 20/0, T1b 5/0, T2 27/0, tsc clean). Full server suite deferred to the batch end (M63, AC104).

### Review

Cycle 1: PASS (tier Mid, model sonnet, reason REVIEW_FLOOR: T1/T2 sonnet, T1b haiku); diff a30b5526..46c9dac7; per-criterion AC1/AC2/AC3/AC4 PASS; findings 0/0/0; reviewer reran focused set 37/0 over 6 files, server tsc clean, no existing test edited.

### Review Cycles

0

### Follow-ups

- featureHoldingProject reads every feature file on each POST /v1/jobs and POST /v1/features; a corrupt feature JSON file is not tested and could affect single-job creation (verifier observation, T2).
- Feature creation does not apply the job-model config refusal (configRefusal) that POST /v1/jobs applies; features make no model call until M54, which should decide whether to add it.
- Size/shape: 4 criteria (run it); shape OK (HTTP routes). Operational signals: none.
- Ordering: Planned 2026-10-26 after requirements commit 21076d0b (FR100-FR108, AC100-AC105), plan closed on the owner's word 94ff665a. Order M53 (ask + hold, walking skeleton) -> M54 (questions) -> M55 (plan + approval + branch) -> M56 (shared slot + restart, before any feature job runs) -> M57 (jobs from the feature branch, done) -> M58 (handoff note + rewrite) -> M59 (feature checks + record) -> M60 (pauses and stop) -> M61-M63 (phone; M63 closes the batch with AC104) -> M64 (live, AC105). Server slices first, each demonstrable over HTTP, so the phone builds on settled routes; the riskiest server integration (jobs running from a feature branch, M57) comes before the deepening slices.

## M54 — A feature reads the project's code and asks up to 8 questions one at a time, then moves to planning

Status: TODO

### Outcome

FR102, with FR101's call rules (model, thinking, context, schema attempts, log). Before asking, the feature model is given the owner's description, a code map made by server code (the project's file list and the names of the functions, classes and exported items in each file, capped in size), the project's step library phrases and scenario names, and is told to ask only what these cannot answer. It asks up to 8 questions, one call each, one at a time as FR92 shows job questions: multiple-choice with 2-4 options and one suggested; the owner taps an option or types an answer; each call sees all earlier answers; the model may say it has enough; "That's enough, write the plan" ends the questions; after the 8th answer planning starts (the feature is *planning*; the plan itself is M55). Each call goes to FR82's review model with thinking on at num_ctx 32 768, schema-checked, logged with FR41's fields, loading it unloads the job model; a schema failure is repeated up to twice and a third pauses the feature with the reason. Sharing the one-at-a-time slot with jobs is M56. Existing tests (AC104): no existing test is edited without the owner's OK — stop and ask before any such edit, and list each OK'd edit by commit in requirements Decisions; the M51-audit standing OK (AC84) and the FR98/FR99 OK (AC99) do not cover FR100-FR108; new tests are added freely. Focused tests only in this milestone (owner 2026-10-18); server typecheck, the full server suite, mobile typecheck and the full mobile suite run once, at the end of the batch (AC104, M63). Single jobs outside a feature must behave exactly as before. Signals: SUBSYSTEMS_GT_3 (C4, C5, C7, C16) — one signal, seam checked: the model swap and the FR41 log reuse FR82's existing review-model path unchanged, and the outcome is one demonstrable flow; not split.

Owns: FR102. Traces to: FR102, FR101, FR92, FR82, FR41, AC100.

### Architecture

C4, C5, C7, C16

### As-Built

### Acceptance Criteria

- [ ] **M54-AC1**: Server tests with a scripted fake Ollama show each question call carries the owner's description, a server-made code map (the project's file list and the function, class and exported names in each file, capped in size), the project's step library phrases and scenario names, and the instruction to ask only what these cannot answer, and each later call carries every earlier question and answer (AC100).
- [ ] **M54-AC2**: Server tests show questions are served over HTTP one at a time, each with 2-4 options and exactly one marked suggested, that an option or typed answer is accepted over HTTP, and that after the 8th answer no further question is asked and the feature is *planning* (AC100).
- [ ] **M54-AC3**: Server tests show "That's enough, write the plan" sent while a question is waiting, and the model answering that it has enough, each move the feature to *planning* with no further question (AC100).
- [ ] **M54-AC4**: Server tests show each feature-model call uses FR82's review model with thinking on and num_ctx 32768, that loading it unloads the job model, and that each call writes one log line with FR41's fields (AC100).
- [ ] **M54-AC5**: Server tests show a question answer that fails its schema (including fewer than 2 or more than 4 options, or not exactly one suggested) is asked again up to twice, and a third failure leaves the feature *paused* with the reason in words (FR101).

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Size/shape: 5 criteria (run it); shape OK (HTTP routes with a scripted fake Ollama). Signal SUBSYSTEMS_GT_3 only: seam check done, not split.
- Ordering: Planned 2026-10-26 after requirements commit 21076d0b (FR100-FR108, AC100-AC105), plan closed on the owner's word 94ff665a. Order M53 (ask + hold, walking skeleton) -> M54 (questions) -> M55 (plan + approval + branch) -> M56 (shared slot + restart, before any feature job runs) -> M57 (jobs from the feature branch, done) -> M58 (handoff note + rewrite) -> M59 (feature checks + record) -> M60 (pauses and stop) -> M61-M63 (phone; M63 closes the batch with AC104) -> M64 (live, AC105). Server slices first, each demonstrable over HTTP, so the phone builds on settled routes; the riskiest server integration (jobs running from a feature branch, M57) comes before the deepening slices.

## M55 — A feature proposes a job list with feature checks, and the owner approves it into a feature branch or sends it back with a note

Status: TODO

### Outcome

FR103, and FR104's branch creation on approval. The feature model returns, as one schema-checked answer, a feature title, an ordered list of 1-6 jobs (short title, plain-words request, the earlier jobs it builds on) and 2-4 feature checks in FR66's schema form, rendered by server code into well-formed `.feature` text; it is told each job is one small visible change touching one or two files, 3-4 jobs is the aim, and more than 6 must be answered "too big" with a suggested split. Code refuses more than 6 jobs, a job building on a later or unknown job, or fewer than 2 or more than 4 checks, and asks again (FR101's three attempts). The feature waits for plan approval; the owner approves, or rejects with a note and the model plans again with it; 3 rejections end the feature *not agreed*. "Too big" can only be rejected with a note or the feature stopped (stop is M60). On approval the server creates `ken-code/feature-<feature id>` from the project's current commit (the owner's uncommitted changes not included); nothing in the project changes before approval. Running the jobs is M57. Existing tests (AC104): no existing test is edited without the owner's OK — stop and ask before any such edit, and list each OK'd edit by commit in requirements Decisions; the M51-audit standing OK (AC84) and the FR98/FR99 OK (AC99) do not cover FR100-FR108; new tests are added freely. Focused tests only in this milestone (owner 2026-10-18); server typecheck, the full server suite, mobile typecheck and the full mobile suite run once, at the end of the batch (AC104, M63). Single jobs outside a feature must behave exactly as before. Signals: none (C4/C16 plus the existing C7 call path, about 3-4 production files, 3-4 worker tasks, one outcome).

Owns: FR103. Traces to: FR103, FR104, FR101, FR66, AC100.

### Architecture

C4, C7, C16

### As-Built

### Acceptance Criteria

- [ ] **M55-AC1**: Server tests with a scripted fake Ollama show the planning call carries the small-job guidance and returns one schema-checked answer (feature title; 1-6 jobs each with a short title, a plain-words request and the earlier jobs it builds on; 2-4 feature checks in FR66's form), and the feature becomes *waiting for plan approval* with the list and each check rendered by server code into well-formed `.feature` text, served over HTTP (AC100).
- [ ] **M55-AC2**: Server tests show a list of more than 6 jobs, a job building on a later or unknown job, and fewer than 2 or more than 4 feature checks are each refused by code and asked again, and a third bad answer pauses the feature with its reason in words (AC100).
- [ ] **M55-AC3**: Server tests show a "too big" answer is served with its suggested split, approving it is refused, and rejecting it with a note plans again (AC100).
- [ ] **M55-AC4**: Server tests show rejecting a list with a note plans again with the note in the call, and a third rejection ends the feature *not agreed*, which releases the project (AC100).
- [ ] **M55-AC5**: Server tests over a starter-kit git project show approval creates `ken-code/feature-<feature id>` from the project's current commit, leaving uncommitted changes in the owner's folder out of it and untouched, and that nothing in the project changes before approval (AC100).

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Size/shape: 5 criteria (run it); shape OK (HTTP routes). Operational signals: none.
- Ordering: Planned 2026-10-26 after requirements commit 21076d0b (FR100-FR108, AC100-AC105), plan closed on the owner's word 94ff665a. Order M53 (ask + hold, walking skeleton) -> M54 (questions) -> M55 (plan + approval + branch) -> M56 (shared slot + restart, before any feature job runs) -> M57 (jobs from the feature branch, done) -> M58 (handoff note + rewrite) -> M59 (feature checks + record) -> M60 (pauses and stop) -> M61-M63 (phone; M63 closes the batch with AC104) -> M64 (live, AC105). Server slices first, each demonstrable over HTTP, so the phone builds on settled routes; the riskiest server integration (jobs running from a feature branch, M57) comes before the deepening slices.

## M56 — Feature-model calls share the Mac's one-at-a-time slot with jobs, and a call cut off by a restart is repeated

Status: TODO

### Outcome

FR101's slot rule, and FR108's restart rule for feature-model calls. Feature-model calls take the same one-at-a-time slot as a *running* job: while one runs, FR73's refusals apply to chat, web, deep research and model loading; a feature call waits for a running job to finish and the feature says it is waiting for the Mac. A feature whose model call was cut off by a server or Mac restart repeats that call on startup (its jobs follow FR75, unchanged). Placed before any feature job runs (M57) so a feature call and a job can never use the Mac at once. Existing tests (AC104): no existing test is edited without the owner's OK — stop and ask before any such edit, and list each OK'd edit by commit in requirements Decisions; the M51-audit standing OK (AC84) and the FR98/FR99 OK (AC99) do not cover FR100-FR108; new tests are added freely. Focused tests only in this milestone (owner 2026-10-18); server typecheck, the full server suite, mobile typecheck and the full mobile suite run once, at the end of the batch (AC104, M63). Single jobs outside a feature must behave exactly as before. Signals: CONCURRENCY_LIFECYCLE — one signal, seam checked: the slot is the existing FR73 one-at-a-time slot, reused, and the outcome is one rule demonstrable over HTTP; not split.

Owns: FR101. Traces to: FR101, FR73, FR108, FR75, AC100, AC102.

### Architecture

C4, C5, C16

### As-Built

### Acceptance Criteria

- [ ] **M56-AC1**: Server tests show that while a feature-model call runs, chat, web, deep research and model loading are refused as FR73 refuses them during a running job (AC100).
- [ ] **M56-AC2**: Server tests show a feature-model call waits while a job is *running* and starts only after it finishes, with the feature's data saying it is waiting for the Mac meanwhile, and that a job does not start running while a feature-model call holds the slot (FR101).
- [ ] **M56-AC3**: Server tests show a feature whose model call was cut off by a restart (the server rebuilt over the same store mid-call) repeats that call on startup and reaches the state the call leads to (AC102).

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Size/shape: 3 criteria (run it); shape OK (HTTP refusals and restart over the store). Signal CONCURRENCY_LIFECYCLE only: seam check done, not split; no live proof in this milestone.
- Ordering: Planned 2026-10-26 after requirements commit 21076d0b (FR100-FR108, AC100-AC105), plan closed on the owner's word 94ff665a. Order M53 (ask + hold, walking skeleton) -> M54 (questions) -> M55 (plan + approval + branch) -> M56 (shared slot + restart, before any feature job runs) -> M57 (jobs from the feature branch, done) -> M58 (handoff note + rewrite) -> M59 (feature checks + record) -> M60 (pauses and stop) -> M61-M63 (phone; M63 closes the batch with AC104) -> M64 (live, AC105). Server slices first, each demonstrable over HTTP, so the phone builds on settled routes; the riskiest server integration (jobs running from a feature branch, M57) comes before the deepening slices.

## M57 — An approved feature runs its jobs one at a time from the feature branch, each approval moving the branch on, until the feature is done

Status: TODO

### Outcome

FR104 (and FR108's *done*). After plan approval the feature's jobs run one at a time in list order. Each is an ordinary job (FR65-FR99) except: its worktree and branch `ken-code/<job id>` are made from the feature branch's latest commit (amends FR68 for feature jobs); its request is the planned request here (FR105's rewrite and handoff note fill the same seam in M58). When the owner approves a job (FR72) the server fast-forwards the feature branch to the job's final commit (job branch kept) and makes and queues the next job at once; feature jobs wait in FR65's queue; a fast-forward that is not possible pauses the feature with the reason. FR69's full run therefore covers every earlier job's checks. The last approval makes the feature *done*, naming the branch; nothing is merged or pushed. Existing tests (AC104): no existing test is edited without the owner's OK — stop and ask before any such edit, and list each OK'd edit by commit in requirements Decisions; the M51-audit standing OK (AC84) and the FR98/FR99 OK (AC99) do not cover FR100-FR108; new tests are added freely. Focused tests only in this milestone (owner 2026-10-18); server typecheck, the full server suite, mobile typecheck and the full mobile suite run once, at the end of the batch (AC104, M63). Single jobs outside a feature must behave exactly as before. Signals: CONCURRENCY_LIFECYCLE (a hook on job approval moving the feature on) — one signal, seam checked: jobs stay ordinary and the feature reacts to FR72's approval; not split.

Owns: FR104. Traces to: FR104, FR68, FR72, FR65, FR69, FR108, AC101.

### Architecture

C4, C16

### As-Built

### Acceptance Criteria

- [ ] **M57-AC1**: Server tests with a fake Ollama and a starter-kit project show approving the plan makes the first job, whose worktree and branch `ken-code/<job id>` start from the feature branch's latest commit, the feature is *running* with "job 1 of m", and the job waits in FR65's queue like any approved job (AC101).
- [ ] **M57-AC2**: Server tests show approving a feature job fast-forwards the feature branch to the job's final commit, keeps the job branch, and makes and queues the next job at once, whose worktree holds the earlier approved job's code (AC101).
- [ ] **M57-AC3**: Server tests show a later feature job that breaks an earlier job's scenario fails FR69's full run before *ready for sign-off* like any other check (AC101).
- [ ] **M57-AC4**: Server tests show a fast-forward that is not possible leaves the feature *paused* with the reason in words (FR104).
- [ ] **M57-AC5**: Server tests show approving the last job makes the feature *done* with its data naming the feature branch, nothing merged into the project's branch and nothing pushed, and that a single job outside a feature still starts its worktree from the project's current commit (AC101).

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Size/shape: 5 criteria (run it); shape OK (HTTP over a starter-kit project). Signal CONCURRENCY_LIFECYCLE only: seam check done, not split.
- Ordering: Planned 2026-10-26 after requirements commit 21076d0b (FR100-FR108, AC100-AC105), plan closed on the owner's word 94ff665a. Order M53 (ask + hold, walking skeleton) -> M54 (questions) -> M55 (plan + approval + branch) -> M56 (shared slot + restart, before any feature job runs) -> M57 (jobs from the feature branch, done) -> M58 (handoff note + rewrite) -> M59 (feature checks + record) -> M60 (pauses and stop) -> M61-M63 (phone; M63 closes the batch with AC104) -> M64 (live, AC105). Server slices first, each demonstrable over HTTP, so the phone builds on settled routes; the riskiest server integration (jobs running from a feature branch, M57) comes before the deepening slices.

## M58 — Each feature job's request is rewritten against the code as it now is, using a code-derived handoff note

Status: TODO

### Outcome

FR105, and FR104's handoff to the job's question and scenario calls. Just before each feature job is made, server code builds a handoff note from the feature branch: the description and answers, the approved list with each job's state, and for each approved job its files changed (lines added and removed), the function, class and exported names it added and its approved scenario names, plus how the last job ended; never a failed or thrown-away attempt's model conversation; capped in size, earliest jobs shortened first. The feature model gets the note, the code map (M54) and the planned request and returns the request rewritten to fit the code, keeping the planned goal; the job runs with it and its data carries the rewritten and planned requests; a rewrite that fails FR101's attempts falls back to the planned request and the job record says so. The job's question and scenario calls get the note and are told not to ask again what the feature's answers settle; everything else in the job is unchanged. Existing tests (AC104): no existing test is edited without the owner's OK — stop and ask before any such edit, and list each OK'd edit by commit in requirements Decisions; the M51-audit standing OK (AC84) and the FR98/FR99 OK (AC99) do not cover FR100-FR108; new tests are added freely. Focused tests only in this milestone (owner 2026-10-18); server typecheck, the full server suite, mobile typecheck and the full mobile suite run once, at the end of the batch (AC104, M63). Single jobs outside a feature must behave exactly as before. Signals: none (C16 with the existing C7 call path and C4 job data, about 3-4 production files, 3-4 worker tasks).

Owns: FR105. Traces to: FR105, FR104, FR101, FR102, AC101.

### Architecture

C4, C7, C16

### As-Built

### Acceptance Criteria

- [ ] **M58-AC1**: Server tests show the handoff note built from the feature branch holds the description and answers, the approved list with each job's state, and for each approved job its files changed with lines added and removed, the function, class and exported names it added and its approved scenario names, plus how the last job ended, and never contains a failed or thrown-away attempt's model conversation (AC101).
- [ ] **M58-AC2**: Server tests show the handoff note stays within its size cap by shortening the earliest jobs first (AC101).
- [ ] **M58-AC3**: Server tests with a scripted fake Ollama show that just before each feature job is made the feature model is given the note, the code map and the planned request, the job runs with the rewritten request, and the job's data over HTTP carries the rewritten request and the planned one (AC101).
- [ ] **M58-AC4**: Server tests show a rewrite that fails FR101's three attempts falls back to the planned request and the job record says so (AC101).
- [ ] **M58-AC5**: Server tests show a feature job's question and scenario calls are given the handoff note and told not to ask again what the feature's answers settle, and that the job's own questions, check approval, red gate, work, checks and sign-off are otherwise unchanged (FR104).

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Size/shape: 5 criteria (run it); shape OK (HTTP job data with a scripted fake Ollama). Operational signals: none.
- Ordering: Planned 2026-10-26 after requirements commit 21076d0b (FR100-FR108, AC100-AC105), plan closed on the owner's word 94ff665a. Order M53 (ask + hold, walking skeleton) -> M54 (questions) -> M55 (plan + approval + branch) -> M56 (shared slot + restart, before any feature job runs) -> M57 (jobs from the feature branch, done) -> M58 (handoff note + rewrite) -> M59 (feature checks + record) -> M60 (pauses and stop) -> M61-M63 (phone; M63 closes the batch with AC104) -> M64 (live, AC105). Server slices first, each demonstrable over HTTP, so the phone builds on settled routes; the riskiest server integration (jobs running from a feature branch, M57) comes before the deepening slices.

## M59 — After each feature job is approved the feature checks run on the feature branch and show progress without ever blocking, and the feature keeps a full record

Status: TODO

### Outcome

FR107, and FR108's feature record. After each feature job approval, and once more at the last, the server runs the feature checks against the feature branch's latest commit in a temporary worktree with the project's scenario command and the step library as it stands; each check passes, fails or is *not yet runnable* (a step with no definition yet). The feature's data shows "n of m feature checks pass" and each result. The checks never stop, pause or fail a feature and are never added to the project's own scenarios. Each feature job's scenario proposal (FR66) is offered the feature checks' step phrases as allowed new steps. The feature's record on the Mac holds every part FR108 lists. Placed after M57 and M58 so the record can hold handoff notes, rewrites and check runs. Existing tests (AC104): no existing test is edited without the owner's OK — stop and ask before any such edit, and list each OK'd edit by commit in requirements Decisions; the M51-audit standing OK (AC84) and the FR98/FR99 OK (AC99) do not cover FR100-FR108; new tests are added freely. Focused tests only in this milestone (owner 2026-10-18); server typecheck, the full server suite, mobile typecheck and the full mobile suite run once, at the end of the batch (AC104, M63). Single jobs outside a feature must behave exactly as before. Signals: none (C16 and C4, about 3 production files, 3 worker tasks; the record criterion closes FR108's server record).

Owns: FR107. Traces to: FR107, FR108, FR66, AC101, AC102.

### Architecture

C4, C16

### As-Built

### Acceptance Criteria

- [ ] **M59-AC1**: Server tests over a starter-kit project show that after each feature job approval, and once more after the last, the feature checks run against the feature branch's latest commit in a temporary worktree with the project's scenario command and the step library as it stands, each reporting pass, fail or *not yet runnable*, and the feature's data shows "n of m feature checks pass" with each check's result (AC101).
- [ ] **M59-AC2**: Server tests show a failing or not-yet-runnable feature check never stops, pauses or fails the feature, and the checks are never added to the project's own scenarios (no feature-check file in the project or on the feature branch afterwards) (AC101).
- [ ] **M59-AC3**: Server tests show each feature job's scenario proposal call (FR66) is offered the feature checks' step phrases as allowed new steps (FR107).
- [ ] **M59-AC4**: Server tests show the feature's record on the Mac holds the description, questions and answers, every proposed list with the owner's decisions and notes, the approved list, every handoff note and rewritten request, each job's id and outcome, every feature-check run with its results, every feature-model call's log line, and timestamps (AC102).

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Size/shape: 4 criteria (run it); shape OK (HTTP feature data over a starter-kit project). Operational signals: none.
- Ordering: Planned 2026-10-26 after requirements commit 21076d0b (FR100-FR108, AC100-AC105), plan closed on the owner's word 94ff665a. Order M53 (ask + hold, walking skeleton) -> M54 (questions) -> M55 (plan + approval + branch) -> M56 (shared slot + restart, before any feature job runs) -> M57 (jobs from the feature branch, done) -> M58 (handoff note + rewrite) -> M59 (feature checks + record) -> M60 (pauses and stop) -> M61-M63 (phone; M63 closes the batch with AC104) -> M64 (live, AC105). Server slices first, each demonstrable over HTTP, so the phone builds on settled routes; the riskiest server integration (jobs running from a feature branch, M57) comes before the deepening slices.

## M60 — When a feature job does not finish, the feature pauses and the owner can try again, skip, re-plan the rest or stop the feature

Status: TODO

### Outcome

FR106. If a feature job becomes *stuck*, *not agreed* or *thrown away*, or is stopped and thrown away, the feature is *paused* and offers: try again (suggested; a new job for the same planned job, rewritten afresh from the feature branch's latest commit); skip it (only when no later job builds on it; the feature goes on); re-plan the rest (a new list for the jobs not yet approved, given the handoff note and reason, approved as in FR103, feature checks unchanged, 3 rejections return to *paused*); stop the feature (*stopped*, branch kept with every approved job). The owner can stop a feature at any time, including a "too big" plan; a running job is stopped as FR73's Stop does and thrown away. A feature never deletes its branch. Existing tests (AC104): no existing test is edited without the owner's OK — stop and ask before any such edit, and list each OK'd edit by commit in requirements Decisions; the M51-audit standing OK (AC84) and the FR98/FR99 OK (AC99) do not cover FR100-FR108; new tests are added freely. Focused tests only in this milestone (owner 2026-10-18); server typecheck, the full server suite, mobile typecheck and the full mobile suite run once, at the end of the batch (AC104, M63). Single jobs outside a feature must behave exactly as before. Signals: CONCURRENCY_LIFECYCLE (stopping a running job from the feature) — one signal, seam checked: it reuses FR73's Stop and FR65's throw-away unchanged; not split.

Owns: FR106. Traces to: FR106, FR103, FR105, FR73, AC102.

### Architecture

C4, C16

### As-Built

### Acceptance Criteria

- [ ] **M60-AC1**: Server tests show a feature job that becomes *stuck*, *not agreed* or *thrown away* (including stopped and thrown away) leaves the feature *paused* with the choices it offers served over HTTP (AC102).
- [ ] **M60-AC2**: Server tests show try again makes a new job for the same planned job, rewritten afresh, whose worktree starts from the feature branch's latest commit (AC102).
- [ ] **M60-AC3**: Server tests show skip is offered only when no later job in the list builds on the paused job, and taking it goes on to the next job (AC102).
- [ ] **M60-AC4**: Server tests show re-plan the rest asks the feature model for a new list of the jobs not yet approved, given the handoff note and the reason, approved as in FR103 with the feature checks unchanged, and 3 rejections return the feature to *paused* (AC102).
- [ ] **M60-AC5**: Server tests show stopping a feature — from a pause, from a "too big" plan, or while one of its jobs is running (that job stopped as FR73's Stop does and thrown away) — makes it *stopped*, keeps its branch with every approved job, releases the project, and never deletes the branch (AC102).

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Size/shape: 5 criteria (run it); shape OK (HTTP choices). Signal CONCURRENCY_LIFECYCLE only: seam check done, not split.
- Ordering: Planned 2026-10-26 after requirements commit 21076d0b (FR100-FR108, AC100-AC105), plan closed on the owner's word 94ff665a. Order M53 (ask + hold, walking skeleton) -> M54 (questions) -> M55 (plan + approval + branch) -> M56 (shared slot + restart, before any feature job runs) -> M57 (jobs from the feature branch, done) -> M58 (handoff note + rewrite) -> M59 (feature checks + record) -> M60 (pauses and stop) -> M61-M63 (phone; M63 closes the batch with AC104) -> M64 (live, AC105). Server slices first, each demonstrable over HTTP, so the phone builds on settled routes; the riskiest server integration (jobs running from a feature branch, M57) comes before the deepening slices.

## M61 — On the phone, New feature asks for a feature in the chosen project, features list above single jobs, and a feature's questions are answered one at a time

Status: TODO

### Outcome

FR100 and FR102 on the phone, and FR108's feature list and live updates. On the Jobs screen, "New feature" appears with a ready project chosen in FR90's filter and is hidden as FR99 hides New job; it asks for the feature in the owner's words. Features are listed above single jobs, follow the filter and show their one state ("job n of m" when running). The feature screen shows the waiting question alone (2-4 options, suggested marked, or typed words) with "That's enough, write the plan", says when it is waiting for the Mac or paused (with the reason), and re-reads the server while open as FR74 does (D-M49-1 polling). Phone only (C1, C2) over the M53-M56 routes. Existing tests (AC104): no existing test is edited without the owner's OK — stop and ask before any such edit, and list each OK'd edit by commit in requirements Decisions; the M51-audit standing OK (AC84) and the FR98/FR99 OK (AC99) do not cover FR100-FR108; new tests are added freely. Focused tests only in this milestone (owner 2026-10-18); server typecheck, the full server suite, mobile typecheck and the full mobile suite run once, at the end of the batch (AC104, M63). Single jobs outside a feature must behave exactly as before. Signals: none (C1/C2, about 3-4 production files, 2-3 worker tasks).

Owns: none (traces only). Traces to: FR100, FR102, FR108, FR90, FR99, FR92, FR74, AC103.

### Architecture

C1, C2

### As-Built

### Acceptance Criteria

- [ ] **M61-AC1**: Mobile tests show New feature appears on the Jobs screen with a ready project chosen in the filter, is hidden as FR99 hides New job (on "All" or a not-ready project), and sends one request asking for the feature in that project (AC103).
- [ ] **M61-AC2**: Mobile tests show features are listed above single jobs, follow the Jobs filter, and each shows its one state in words, with "job n of m" when running (AC103).
- [ ] **M61-AC3**: Mobile tests show the feature screen shows the waiting question alone with its 2-4 options and the suggested one marked, accepts a typed answer, offers "That's enough, write the plan", and sends the answer or the enough request (AC103).
- [ ] **M61-AC4**: Mobile tests show the feature screen reads from the server on open and re-reads while open as FR74 does, and shows in words when the feature is waiting for the Mac or paused with its reason (FR108).

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Size/shape: 4 criteria (run it); shape OK (mobile tests over the Jobs and feature screens calling the real client). Operational signals: none.
- Ordering: Planned 2026-10-26 after requirements commit 21076d0b (FR100-FR108, AC100-AC105), plan closed on the owner's word 94ff665a. Order M53 (ask + hold, walking skeleton) -> M54 (questions) -> M55 (plan + approval + branch) -> M56 (shared slot + restart, before any feature job runs) -> M57 (jobs from the feature branch, done) -> M58 (handoff note + rewrite) -> M59 (feature checks + record) -> M60 (pauses and stop) -> M61-M63 (phone; M63 closes the batch with AC104) -> M64 (live, AC105). Server slices first, each demonstrable over HTTP, so the phone builds on settled routes; the riskiest server integration (jobs running from a feature branch, M57) comes before the deepening slices.

## M62 — On the phone, the proposed job list and feature checks can be approved or sent back with a note, and a feature job opens its job screen with the rewritten request

Status: TODO

### Outcome

FR103 and FR105 on the phone, and FR108's job list on the feature screen. The feature screen shows the proposed list (titles, requests, "builds on") and the feature checks in plain text with Approve and Reject with a note, or the "too big" answer with its suggested split (Reject with a note or Stop, never Approve). A running feature shows its job list with each job's state and "job n of m"; tapping a job opens its existing job screen, which shows the rewritten request with the planned one beneath it when the job's questions or scenarios reach the owner. Phone only (C1, C2). Existing tests (AC104): no existing test is edited without the owner's OK — stop and ask before any such edit, and list each OK'd edit by commit in requirements Decisions; the M51-audit standing OK (AC84) and the FR98/FR99 OK (AC99) do not cover FR100-FR108; new tests are added freely. Focused tests only in this milestone (owner 2026-10-18); server typecheck, the full server suite, mobile typecheck and the full mobile suite run once, at the end of the batch (AC104, M63). Single jobs outside a feature must behave exactly as before. Signals: none (C1/C2, about 3 production files, 2-3 worker tasks).

Owns: none (traces only). Traces to: FR103, FR105, FR108, AC103.

### Architecture

C1, C2

### As-Built

### Acceptance Criteria

- [ ] **M62-AC1**: Mobile tests show the feature screen shows the proposed list (titles, requests, "builds on") and the feature checks in plain text with Approve and Reject with a note, and sends each (AC103).
- [ ] **M62-AC2**: Mobile tests show a "too big" answer is shown with its suggested split and offers Reject with a note and Stop, never Approve (AC103).
- [ ] **M62-AC3**: Mobile tests show a running feature's job list with each job's state and "job n of m", and that tapping a feature job opens its existing job screen (AC103).
- [ ] **M62-AC4**: Mobile tests show a feature job's job screen shows the rewritten request with the planned one beneath it when its questions or scenarios reach the owner (AC103).

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Size/shape: 4 criteria (run it); shape OK (mobile tests over the feature and job screens). Operational signals: none.
- Ordering: Planned 2026-10-26 after requirements commit 21076d0b (FR100-FR108, AC100-AC105), plan closed on the owner's word 94ff665a. Order M53 (ask + hold, walking skeleton) -> M54 (questions) -> M55 (plan + approval + branch) -> M56 (shared slot + restart, before any feature job runs) -> M57 (jobs from the feature branch, done) -> M58 (handoff note + rewrite) -> M59 (feature checks + record) -> M60 (pauses and stop) -> M61-M63 (phone; M63 closes the batch with AC104) -> M64 (live, AC105). Server slices first, each demonstrable over HTTP, so the phone builds on settled routes; the riskiest server integration (jobs running from a feature branch, M57) comes before the deepening slices.

## M63 — On the phone, a feature shows its check progress, pause choices, stop and finish, and the batch's full server and mobile suites pass

Status: TODO

### Outcome

FR108 on the phone (and FR106/FR107 there), then the end of batch (AC104). The feature screen shows "n of m feature checks pass" with each check's result; a paused feature offers try again (suggested), skip only when the server says it is allowed, re-plan the rest and stop; Stop is offered at any time with a confirmation; a *done* feature shows the final feature-check result and names the feature branch, nothing merged or pushed. Then AC104: server typecheck and the full server suite (about 25 minutes; run in foreground groups of about 20 files, never in the background), mobile typecheck and the full mobile suite, all pass with counts recorded; single jobs outside a feature behave exactly as before; no existing test was edited without the owner's OK. Existing tests (AC104): no existing test is edited without the owner's OK — stop and ask before any such edit, and list each OK'd edit by commit in requirements Decisions; the M51-audit standing OK (AC84) and the FR98/FR99 OK (AC99) do not cover FR100-FR108; new tests are added freely. Focused tests only in this milestone (owner 2026-10-18); server typecheck, the full server suite, mobile typecheck and the full mobile suite run once, at the end of the batch (AC104, M63). Single jobs outside a feature must behave exactly as before. Signals: none (C1/C2, about 2-3 production files, 3 worker tasks; one outcome plus its batch-closing check, as M51zzzl and M51zzzn).

Owns: FR108. Traces to: FR108, FR106, FR107, AC103, AC104.

### Architecture

C1, C2

### As-Built

### Acceptance Criteria

- [ ] **M63-AC1**: Mobile tests show the feature screen shows "n of m feature checks pass" with each check's result (AC103).
- [ ] **M63-AC2**: Mobile tests show a paused feature offers try again (marked suggested), skip only when the server says it is allowed, re-plan the rest and stop, that Stop is offered at any time with a confirmation, and that each sends its request (AC103).
- [ ] **M63-AC3**: Mobile tests show a *done* feature shows the final feature-check result and names the feature branch, saying nothing was merged or pushed (FR108).
- [ ] **M63-AC4**: End of batch (AC104): `cd server && bun run typecheck` and the full server `bun test` suite run in foreground groups of about 20 files (never in the background), and `cd mobile && bun run typecheck` and the full mobile `bun test` suite, all pass with counts recorded; single jobs outside a feature behave exactly as before (the existing job tests pass unedited); every existing test edited since M53's Baseline had the owner's OK and is listed by commit in requirements Decisions.

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Size/shape: 4 criteria (run it); shape OK (mobile tests over the feature screen, plus the batch's full suites). Operational signals: none.
- Ordering: Planned 2026-10-26 after requirements commit 21076d0b (FR100-FR108, AC100-AC105), plan closed on the owner's word 94ff665a. Order M53 (ask + hold, walking skeleton) -> M54 (questions) -> M55 (plan + approval + branch) -> M56 (shared slot + restart, before any feature job runs) -> M57 (jobs from the feature branch, done) -> M58 (handoff note + rewrite) -> M59 (feature checks + record) -> M60 (pauses and stop) -> M61-M63 (phone; M63 closes the batch with AC104) -> M64 (live, AC105). Server slices first, each demonstrable over HTTP, so the phone builds on settled routes; the riskiest server integration (jobs running from a feature branch, M57) comes before the deepening slices.

## M64 — A small feature of 2-3 jobs is asked for and finished live on the owner's iPhone in Expo Go

Status: TODO

### Outcome

AC105. Proof only. A read-only readiness check first (server and bundle host serve the M53-M63 code, iPhone online); any server restart is asked for and done only with the owner's OK. Then the owner on their iPhone in Expo Go asks for a small feature of 2-3 jobs in a TypeScript project from the kit, answers its questions, approves the list and checks, approves each job's checks and signs each off, and the feature reaches *done* (pause choices may be used). Screenshots of each stage and the feature record are filed under `.harness/evidence/M64/`; a read-only check confirms the feature branch exists with every approved job and was not merged or pushed. If the feature cannot reach *done*, the run stops and the owner decides what next — a failed step is recorded and brought to the owner, not repeated until it passes. Signals: IMPLEMENTATION_PLUS_LIVE_PROOF — one signal, proof only (no implementation), not split, as M52.

Owns: none (traces only). Traces to: AC105, FR100-FR108.

### Architecture

C1, C2, C4, C5, C7, C8, C9, C16

### As-Built

### Acceptance Criteria

- [ ] **M64-AC1**: A read-only readiness check, before the phone run, records that the server and the bundle host serve the M53-M63 code and the iPhone is reachable; any server restart is asked for first and done only with the owner's OK (AC105).
- [ ] **M64-AC2**: On the owner's iPhone in Expo Go a small feature of 2-3 jobs is asked for in a TypeScript project from the kit, its questions answered, its list and checks approved, each job's checks approved and each job signed off, and the feature reaches *done* (pause choices may be used); screenshots of each stage and the feature record are filed under `.harness/evidence/M64/` (AC105).
- [ ] **M64-AC3**: A read-only check confirms the feature branch `ken-code/feature-<id>` exists holding every approved job's commit and was neither merged into the project's branch nor pushed (AC105).

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Size/shape: 3 criteria (run it); shape OK (live phone run). Signal IMPLEMENTATION_PLUS_LIVE_PROOF only, proof-only milestone as M52: not split.
- Ordering: Planned 2026-10-26 after requirements commit 21076d0b (FR100-FR108, AC100-AC105), plan closed on the owner's word 94ff665a. Order M53 (ask + hold, walking skeleton) -> M54 (questions) -> M55 (plan + approval + branch) -> M56 (shared slot + restart, before any feature job runs) -> M57 (jobs from the feature branch, done) -> M58 (handoff note + rewrite) -> M59 (feature checks + record) -> M60 (pauses and stop) -> M61-M63 (phone; M63 closes the batch with AC104) -> M64 (live, AC105). Server slices first, each demonstrable over HTTP, so the phone builds on settled routes; the riskiest server integration (jobs running from a feature branch, M57) comes before the deepening slices.
