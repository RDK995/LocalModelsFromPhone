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

### Architecture

C1

### As-Built

.harness/as-built/M27e.md — RECORDED - 4 of 4 files attributed; components C1; 0 edges; no claim mismatches

### Acceptance Criteria

- [x] **M27e-AC1**: App tests drive a native-style back from the models screen - the header back button and the edge swipe, where the screen is already removed natively before any JS listener can act - after a completed flip in either direction, and show it lands on the conversation list of the mode just entered, also when a conversation of the other mode was open beneath the models screen; that conversation is never shown. A native-style back when no flip happened behaves as it does today.
- [x] **M27e-AC2**: The models screen never cancels a removal the phone has already carried out natively: no beforeRemove listener calling preventDefault (or any other prevention of a native back) remains on it, so navigation state and the native stack always agree. A test that fails against M27d's mobile/src/app/models.tsx (commit cecc4a4) and passes after the fix guards this; its failing run against the old code is recorded in Evidence.
- [x] **M27e-AC3**: All existing tests pass: `cd server && bun test && bun run typecheck` and `cd mobile && bun test && bun run typecheck` exit 0. The M27d tests behind M27d-AC1 and M27d-AC2 still pass, or are changed in place to assert the same FR55 behaviour through the new mechanism, not deleted.

### Baseline

dbc631ba317f5c536a1c295cad8b09cafeb8f142 on m27e-native-back-after-flip

### Evidence

- T1 — Mid (sonnet), attempt 3, PASS; routed Mid: ORDINARY_IMPLEMENTATION (replace the models screen's Back-after-flip mechanism; on-device navigation not exercisable in bun). Commit 51d44fb. Verifier: .harness/evidence/M27e-T1-verifier.log (its FAIL named only the pre-existing untracked reports/ and research_notes/, present before the branch opened - misattribution, not the task's change).
- Mechanism: stack rewritten beneath models at flip time (stackAfterFlip in mobile/src/ui/modelsBack.ts, dispatched as a stack RESET from models.tsx handleFlipped only when flipCompleted); beforeRemove listener removed. usePreventRemove rejected: AC2 forbids any prevention of a native back.
- M27e-AC1: mobile/src/ui/modelsBack.test.ts - header back and edge swipe (nativeBack) after every completed flip outcome, both directions, other-mode chat beneath -> lands on conversations, chat never in the stack; no conversations beneath -> fresh one inserted; models key kept; no flip / cancelled flip-back -> stack untouched, back as today.
- M27e-AC2: mobile/src/ui/modelsScreenBack.test.ts structural test; RED against dbc631b models.tsx (identical to cecc4a4): exit 1, 3 fail - .harness/evidence/M27e-AC2-red.log; green at 51d44fb.
- M27e-AC3: mobile 675 pass 0 fail, tsc 0; server 490 pass 0 fail, tsc 0; modeSwitchTap.test.ts unchanged; M27d-AC2 tests changed in place.

### Validation

`cd server && bun test && bun run typecheck` (490 pass, tsc 0) and `cd mobile && bun test && bun run typecheck` (675 pass, tsc 0 at 51d44fb) — reviewer runs once.

### Review

Cycle 1: PASS — tier Mid (sonnet, MID_ROUTED_TASK_IN_DIFF), diff dbc631b..177381f, full milestone; per-criterion M27e-AC1/AC2/AC3 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; reviewer re-ran mobile 675 pass / server 490 pass, both typechecks clean — .harness/evidence/M27e-review.log. No report (PASS).

### Review Cycles

0

### Follow-ups

- Placed ahead of M28 and M5a (2026-10-06, human decision after M28 attempt 3 BLOCKED, owner: "Yes add fix"): M28's attempt-3 phone proof failed at step 4 when Back from Models after a flip showed a red error screen (M27d's beforeRemove + preventDefault in native-stack). M28's proof restarts from the start after this fix. Order: M27e, M28, M5a.
- Planning note: Generation 2026-10-06: 3 criteria (run it); shape: entry point is the app's back navigation from the models screen exercised by bun app tests (a native-style back: the screen is removed before any JS listener runs), as M27d was; the test must be one that would have failed against cecc4a4's models.tsx. Screens are .tsx and not bun-importable, so a structural test of models.tsx or a pure module the screen only wires is the expected oracle. No operational-complexity signal: phone only (C1), about two or three production files. The error text named usePreventRemove with headerBackButtonMenuEnabled: false as one route; replacing the screen beneath at flip time is another; planning picks one.
- M27d's Back-after-flip code is what changes: the beforeRemove listener in mobile/src/app/models.tsx:73-83 (GO_BACK/POP -> preventDefault + router.dismissTo) and, if the mechanism changes, the pure decision in mobile/src/ui/modelsBack.ts and its tests (mobile/src/ui/modelsBack.test.ts, resolveModelsBack). M27d stays DONE; its record is history for that mechanism.
- On-device behaviour remains M28's live proof; bun tests reach pure modules and a stack model, not the real native-stack navigator.
- On-device: the RESET dispatch (plain { type: 'RESET', payload }, since expo-router does not export CommonActions and @react-navigation is not a direct dependency), including the key-less fresh conversations route when none is beneath, is proven only in bun; M28's phone proof covers it.
- State-file archiving: 983 lines; nothing archivable now (M27d is the most recently settled, M28/M5a not settled, earlier milestones already stubs). M27d becomes archivable once M27e settles.

## M28 — Coding mode proven live on the owner's iPhone in Expo Go

Status: DONE

### Outcome

After M27e is DONE, and after the owner is asked and agrees to com.harness.server being restarted onto that code (asked first: no standing permission; the 2026-10-05 agreement and both 2026-10-06 agreements (attempts 2 and 3) do not carry over), starting with a chat model loaded, the owner on their iPhone in Expo Go against the Mac redoes the AC39 proof from the start: flips to coding mode on the models screen and stays there, with Coding selected, in the terminal look, listing only `qwen3-coder:30b` (suggested, first) and `devstral:24b`; loads `qwen3-coder:30b` (confirmed via `GET /api/ps`); going back lands on the coding conversation list with the FR56 banner; holds a two-message coding chat whose second reply uses the first message, shown with the 'code' tag; and flips back on the models screen, staying there with Chat selected in today's look, and going back lands on the chat conversation list; `GET /api/ps` then shows the earlier chat model again and the chat-mode conversation list is unchanged and holds no coding chat. Screenshots and the `/api/ps` output are kept as evidence. A step that fails is recorded and brought to the owner, not repeated until it passes. Fourth part of the FR49-FR53 split (see M25); replanned 2026-10-05 after attempt 1 and 2026-10-06 after attempt 2 were BLOCKED at step 2, and 2026-10-06 after attempt 3 was BLOCKED at step 4 (see attempt_history). Operational-complexity signal: IMPLEMENTATION_PLUS_LIVE_PROOF (one signal; proof only, no production change expected) - not split.

Owns: none owned. Traces to: AC39 (as amended 2026-10-05 for FR54-FR56 and 2026-10-06 for FR55).

### Architecture

C1, C2, C3, C4, C5, C7, C8, C10, C11

### As-Built

NOTHING TO RECORD — no production files in 5e86404..b7f1d08 (live-proof milestone).

### Acceptance Criteria

- [x] **M28-AC1**: Before any restart, the owner is asked and agrees to com.harness.server being restarted onto the code at or after M27e's last commit (their answer recorded verbatim in Evidence; the 2026-10-05 agreement and both 2026-10-06 agreements (attempts 2 and 3) do not carry over); a read-only readiness check then shows the server running committed code at or after M27e's last commit, the bundle host serving that same checkout to Expo Go, `qwen3-coder:30b` and `devstral:24b` installed, and a chat model that is not on the coding list resident (`GET /api/ps`).
- [x] (HUMAN OVERRIDE — reviewer FAIL) **M28-AC2**: Live on the owner's iPhone in Expo Go against the Mac, starting from that chat model: flipping to coding mode lists only `qwen3-coder:30b` (labelled suggested, first) and `devstral:24b`; loading `qwen3-coder:30b` is confirmed by `GET /api/ps`; a two-message coding chat is held whose second reply uses the first message. Screenshots and the `/api/ps` output are kept as evidence.
- [x] (HUMAN OVERRIDE — reviewer FAIL) **M28-AC3**: Flipping back to chat mode: `GET /api/ps` shows the earlier chat model resident again, and the chat-mode conversation list is unchanged from before the run and contains no coding chat. Screenshots and the `/api/ps` output are kept as evidence; a step that fails is recorded and brought to the owner, not repeated until it passes.
- [x] (HUMAN OVERRIDE — reviewer FAIL) **M28-AC4**: Live on the iPhone (amended AC39, FR54-FR56; FR55 as amended 2026-10-06): after flipping to coding mode the app stays on the models screen with Coding selected, in the terminal look, listing the coding models; going back lands on the coding conversation list with the FR56 banner; each coding conversation shows the 'code' tag. Screenshots kept as evidence.
- [x] **M28-AC5**: Live on the iPhone (amended AC39, FR55-FR56; FR55 as amended 2026-10-06): after flipping back the app stays on the models screen with Chat selected in today's look, and going back lands on the chat conversation list. Screenshots kept as evidence.

### Baseline

5e86404cdad92d2f3b6bb35304f1fe33ef5475f4 on m28-coding-mode-live-proof-4 (attempt 4; tree clean apart from the owner's untracked reports/ and research_notes/, not committed). Attempt 3 baseline, history only: 811088f97075d65e029d368c2c4a23e7d6a37073 on m28-coding-mode-live-proof-3 (tree clean apart from the owner's untracked reports/ and research_notes/, not committed). Attempt 2 baseline, history only: a6fa1645b4aaf000bb76ea3b83e6b31bcee4a5f5 on m28-coding-mode-live-proof-2. Attempt 1 baseline, history only: 2636554f014a9bd70453ba0c35dbdbeaefe6707d on m28-coding-mode-live-proof

### Evidence

Attempt 4 (restarted proof after M27e):

- Pickup check 2026-10-06 (attempt 4): 5 criteria (run it); shape OK (real entry point: the app in Expo Go on the owner's iPhone against the live Mac, and `GET /api/ps`); one signal IMPLEMENTATION_PLUS_LIVE_PROOF, proof only - not split. M27d detail archived to `.harness/archive/M27d.md` (989 -> 945 lines). Attempt-4 tasks are numbered from M28-T8; attempt-4 evidence files carry `a4` in their names.
- State at planning (read-only, 2026-10-06): `/api/ps` resident qwen3-coder:30b; com.harness.server pid 38785 (the attempt-3 restart, before M27e's commits); 8081 listener pid 64430. The phone was left on the attempt-3 error screen.
- Plan (attempt 4): owner first reloads the app and flips back to Chat on the Models screen so the earlier chat model is resident again (not evidence; re-establishes the starting point), and is asked afresh to agree to the restart -> M28-T8 (Cheap, BOUNDED_LOW_RISK) restart + read-only readiness, bundle check and starting `/api/ps` -> M28-AC1, packet `.harness/tasks/M28-T8.md` (Authorisation section PENDING until the owner's answer is inserted verbatim) -> M28-T9 (owner, on the iPhone; packet `.harness/tasks/M28-T9.md`) phone steps with two agent-side `/api/ps` checkpoints -> M28-AC2..AC5.
- Starting point re-established 2026-10-06 (not evidence for AC2-AC5). Question put to the owner, verbatim: "Before we start, your phone needs a quick reset. It's still stuck on the red error screen from the last test, and the Mac still has the coding model loaded. Please: 1. Close Expo Go fully (swipe it away). 2. Open the project again. 3. Go to Models and tap Chat. 4. If it asks you to confirm swapping the model, say yes. This isn't the test itself — it just puts things back where the test starts. Tell me when it's done, or what you see if something looks wrong." Owner's answer, verbatim: "This is done". Orchestrator read-only check before dispatch: `/api/ps` resident qwen3.5:35b-a3b (a chat model, not on the coding list).
- M28-AC1 owner authorisation 2026-10-06 (attempt 4). Question put to the owner, verbatim: "Thanks. Next is the actual phone test of coding mode, starting over now that the Back-button fix is in. The program on your Mac that your phone talks to is still running from before that fix, so it needs a restart. That takes a few seconds, and anything the phone is doing at that moment gets cut off. After that I'll give you a short list of steps to do on the phone, with screenshots to send back. Can I restart it and set up the test now?" Owner's answer, verbatim: "Do it". Inserted verbatim into the Authorisation section of `.harness/tasks/M28-T8.md`; covers one restart of com.harness.server only.
- M28-T8 (Cheap, haiku, BOUNDED_LOW_RISK) attempt 1 PASS; verifier PASS (no discrepancies) - .harness/evidence/M28-T8-readiness.log, verifier re-run .harness/evidence/M28-T8-verifier.log. One `launchctl kickstart -k gui/501/com.harness.server` (grep count 1): pid 38785 -> 44589, new start 2026-10-06 09:07:50 BST, after M27e's last commit (5e86404, 08:07:38+01:00) and the last non-scripts server/ commit; HEAD 7d0ec30 (5e86404 + .harness only); `git status --porcelain -- server mobile shared` empty; 8081 listener cwd /Users/ryankenny/Projects/CodingHarnessv2/mobile; manifest-pointed iOS bundle 200, 'CODING MODE' x4, 'no coding model loaded' x1; `ollama list` has qwen3-coder:30b and devstral:24b; `/api/ps` resident qwen3.5:35b-a3b (not on the coding list) - .harness/evidence/M28-a4-apips-0-start.json; `/v1/state` flags exactly qwen3-coder:30b (coding, suggested) and devstral:24b (coding); `bash ops/scripts/boot-readiness-check.sh` exit 0 (worker and verifier). -> M28-AC1 evidence (the reviewer confirms).
- M28-T9 (owner phone steps): handed to the implement session 2026-10-06 to relay. Run 1 INCOMPLETE: the owner ran steps 1-8 at 12:24-12:27 BST (phone clock) without pausing at either checkpoint and sent 9 screenshots with no text. Checkpoints 1 and 2 were NOT captured. Read-only `curl -s --max-time 10 http://127.0.0.1:11434/api/ps` taken AFTER the run, at 2026-10-06T11:48:12Z (12:48:12 BST), exit 0: qwen3.8:27b resident - .harness/evidence/M28-a4-apips-3-after-run-1248.json (not a checkpoint capture). Ollama's own log, read-only - .harness/evidence/M28-a4-ollama-log-excerpt.txt: qwen3.5:35b-a3b loaded 09:05:44; qwen3.8:27b loaded 11:07:33 then /api/chat 11:07:52 (via the app; the chat list's "Test 2026-10-06 10:07" matches); qwen3-coder:30b loaded 12:25:22; /api/chat 12:25:41, 12:26:13, 12:26:26; qwen3.8:27b loaded 12:26:54; no load after that up to the 12:48:12 /api/ps. So the run started from qwen3.8:27b, not M28-T8's qwen3.5:35b-a3b. com.harness.server pid still 44589 (no restart since M28-T8).
- M28-T10 (Cheap, haiku, BOUNDED_LOW_RISK) attempt 1: the 9 screenshots saved by what each shows (phone clock): AC3-1-chat-list-before [12:24]; AC4-2-models-after-flip [12:24, Coding, terminal look, only qwen3-coder:30b suggested first + devstral:24b, Loaded qwen3.8:27b]; AC4-2b-coding-list-before-load [12:24, banner "CODING MODE · no coding model loaded", older coding chat "Test" with 'code' tag]; AC4-2c-models-coding-before-load [12:24]; AC2-3-qwen-loaded [12:25, Loaded qwen3-coder:30b]; AC2-5-coding-chat [12:25, first exchange]; AC2-5b-coding-chat [12:26, all three exchanges: "Remember this number 4417 respond okay" / "What number did I ask you to remember" -> "You asked me to remember the number 4417..." / "Add 1 to the number return both numbers only" -> "4417 4418", replies tagged qwen3-coder:30b]; AC5-7-models-after-flip-back [12:26, Chat, today's look, Loaded qwen3.8:27b]; AC5-8-chat-list-after-flip-back [12:27] (all .harness/evidence/M28-a4-*.png). Worker PASS (sha256 pairs equal), log .harness/evidence/M28-T10-worker.log; verifier PASS, no discrepancies (10 sha256 pairs equal, only new .harness/evidence files) - .harness/evidence/M28-T10-verifier.log. Accepted. No screenshot exists for step 4 (coding list after the load, banner naming qwen3-coder:30b) or step 6 (coding list showing the new chat with its 'code' tag).
- Assessment of run 1 against the criteria (orchestrator, from the files above; not a review verdict):
  - M28-AC2 NOT MET as written. Met: flip lists only qwen3-coder:30b (suggested, first) and devstral:24b; a coding chat whose second reply uses the first message (three messages, not the scripted two; a superset). Not met: "loading qwen3-coder:30b is confirmed by GET /api/ps" - checkpoint 1 missed; the app's 'Loaded' label and Ollama's log show the load but no /api/ps response at that moment exists. "Starting from that chat model" - the run started from qwen3.8:27b, loaded at 11:07 after M28-T8's readiness (qwen3.5:35b-a3b).
  - M28-AC3 PARTIAL. Met: chat list before (12:24) and after (12:27) show the same 12 visible rows in the same order, no coding chat among them (both lists scroll; only the top was captured, where the newest chat would appear). Not met at the moment named: /api/ps shows qwen3.8:27b 21 minutes after the flip back; Ollama's log shows qwen3.8:27b reloaded at 12:26:54 and nothing loaded before 12:48:12, and the 12:26 screenshot shows Loaded qwen3.8:27b. "The earlier chat model" holds for this run's start (qwen3.8:27b), not for M28-T8's capture.
  - M28-AC4 PARTIAL. Met: after the flip the app stays on Models, Coding selected, terminal look, coding models listed; going back lands on the coding list with the FR56 banner (before the load); the older coding chat shows 'code'. Not shown: the new coding chat's 'code' tag (step 6 screenshot missing).
  - M28-AC5 supported: after flipping back the app stays on Models with Chat selected in today's look; going back lands on the chat conversation list.
  - Nothing on screen failed; nothing was retried.
- M28-T11 (owner, agent side Cheap/haiku, BOUNDED_LOW_RISK): re-run packet `.harness/tasks/M28-T11.md` (names carry `a4r2`), with a checkpoint 0 /api/ps and pid/tree recheck before the steps are relayed and checkpoints 1 and 2 held. Awaiting the owner's choice, relayed via the implement session: re-run with pauses, or accept run 1 as it stands (the reviewer is then likely to fail AC2 and part of AC3/AC4).
- M28-T11 re-run question put to the owner 2026-10-06 (relayed via the implement session), verbatim: "Almost everything on the phone looked right — nothing broke, and switching to coding and back did what it should. But this run can't count as complete yet, for three reasons: - The two pauses got skipped. The test needs me to check, on the Mac, which model is actually running at two exact moments — right after the coding model loads, and right after you switch back to Chat. You went straight through, so I missed both. - Two screenshots are missing: the dark chat list right after the coding model finished loading, and that list again showing your new chat with its small "code" tag. - The starting point had shifted. Before the test began, the Mac's chat model had been swapped to a different one (at about 11:07), so it wasn't the starting point I'd checked. Two choices: 1. Run the test once more from the start (recommended). About 5 minutes. This time you'd stop and wait for me at two points — after the coding model loads, and after you switch back to Chat — until I say "go on". That gives a complete, clean result. 2. Keep this run as it is. No more phone work now, but the final check will most likely mark it incomplete, and we'd probably end up running it again anyway. Which would you like?" Owner's answer, verbatim: "I'm happy this is working, let's move on". Taken as option 2: keep run 1 as it stands, no re-run. M28-T11 NOT RUN (owner declined); its packet `.harness/tasks/M28-T11.md` is kept unexecuted, no a4r2 files exist. The owner was not asked anything further.
- Set REVIEW 2026-10-06 with run 1's gaps recorded exactly as assessed above; no criterion is credited beyond that assessment: AC1 evidence from M28-T8 (reviewer confirms); AC2 NOT MET as written (no /api/ps at the load; start model qwen3.8:27b, not M28-T8's qwen3.5:35b-a3b); AC3 PARTIAL (lists match, no coding chat; /api/ps 21 minutes after the flip back, not at it); AC4 PARTIAL (new coding chat's 'code' tag not shown); AC5 supported by screenshots. All criterion boxes stay unchecked; the reviewer decides each from the saved files.

#### History — attempt 3 (BLOCKED 2026-10-06; superseded, not evidence for the restarted proof)

Criteria as they stood at the block:

- attempt 3, met: **M28-AC1**: Before any restart, the owner is asked and agrees to com.harness.server being restarted onto the code at or after M27d's last commit (their answer recorded verbatim in Evidence; the 2026-10-05 and 2026-10-06 agreements do not carry over); a read-only readiness check then shows the server running committed code at or after M27d's last commit, the bundle host serving that same checkout to Expo Go, `qwen3-coder:30b` and `devstral:24b` installed, and a chat model that is not on the coding list resident (`GET /api/ps`).
- attempt 3, not met (partial: qwen3-coder:30b load confirmed, coding chat not reached): **M28-AC2**: Live on the owner's iPhone in Expo Go against the Mac, starting from that chat model: flipping to coding mode lists only `qwen3-coder:30b` (labelled suggested, first) and `devstral:24b`; loading `qwen3-coder:30b` is confirmed by `GET /api/ps`; a two-message coding chat is held whose second reply uses the first message. Screenshots and the `/api/ps` output are kept as evidence.
- attempt 3, not reached: **M28-AC3**: Flipping back to chat mode: `GET /api/ps` shows the earlier chat model resident again, and the chat-mode conversation list is unchanged from before the run and contains no coding chat. Screenshots and the `/api/ps` output are kept as evidence; a step that fails is recorded and brought to the owner, not repeated until it passes.
- attempt 3, not met (FAIL at step 4): **M28-AC4**: Live on the iPhone (amended AC39, FR54-FR56; FR55 as amended 2026-10-06): after flipping to coding mode the app stays on the models screen with Coding selected, in the terminal look, listing the coding models; going back lands on the coding conversation list with the FR56 banner; each coding conversation shows the 'code' tag. Screenshots kept as evidence.
- attempt 3, not reached: **M28-AC5**: Live on the iPhone (amended AC39, FR55-FR56; FR55 as amended 2026-10-06): after flipping back the app stays on the models screen with Chat selected in today's look, and going back lands on the chat conversation list. Screenshots kept as evidence.

Evidence at attempt 3:

- M28-AC1 owner authorisation (2026-10-06), obtained by the implement session via a question. Question, verbatim: "Next is the phone test of coding mode, starting over now that the 'stay on the Models page' change is done. The program on your Mac that the phone talks to is still running older code, so it needs a restart to pick up that change. The restart takes a few seconds, and anything the phone is doing right then gets cut off. After that I'll give you a short list of steps to do on the phone, with screenshots to send back. Can I restart it and set up the test now?" Owner's answer, verbatim: "Yes, go ahead now". Scope: one restart of com.harness.server onto code at or after M27d's last commit (811088f), for this M28 attempt-3 live proof only. Attempt-1/2 authorisations and evidence do not count.
- Pickup check 2026-10-06 (attempt 3): 5 criteria (run it); shape OK (real entry point: the app in Expo Go on the owner's iPhone against the live Mac, and `GET /api/ps`); one signal IMPLEMENTATION_PLUS_LIVE_PROOF, proof only - not split. M27c detail archived to `.harness/archive/M27c.md` (937 -> 884 lines). Attempt-3 tasks are numbered from M28-T6; attempt-3 evidence files carry `a3` in their names.
- Plan (attempt 3): M28-T6 (Cheap, BOUNDED_LOW_RISK) restart com.harness.server + read-only readiness, bundle check (full manifest query incl. `transform.routerRoot=src%2Fapp`) and starting `/api/ps` -> M28-AC1, packet `.harness/tasks/M28-T6.md`; M28-T7 (owner, on the iPhone; packet `.harness/tasks/M28-T7.md`) phone steps with two agent-side `/api/ps` checkpoints -> M28-AC2..AC5.
- M28-T6 restart + readiness (Cheap, BOUNDED_LOW_RISK) attempt 1 PASS; verifier PASS. The one authorised `launchctl kickstart -k gui/$(id -u)/com.harness.server` ran once: pid 33158 -> 38785, start Tue Oct 6 07:41:27 2026 BST, after 811088f (2026-10-06T07:01:37+01:00) and the last non-scripts server/ commit (2026-10-05T16:28:40+01:00); HEAD 811088f; `git status --porcelain -- server mobile shared` empty; 8081 listener pid 64430 cwd /Users/ryankenny/Projects/CodingHarnessv2/mobile; the manifest's bundle (full query incl. `transform.routerRoot=src%2Fapp`) returns 200 and holds "CODING MODE" 4x; `ollama list` has qwen3-coder:30b and devstral:24b; `GET /api/ps` resident qwen3.5:35b-a3b, not on the coding list (`.harness/evidence/M28-a3-apips-0-start.json`, byte-matched by the verifier); `/v1/state` coding only on qwen3-coder:30b (suggested) and devstral:24b; boot-readiness-check.sh exit 0 "PASS: ALL CHECKS PASSED" — `.harness/evidence/M28-T6-readiness.log`, `.harness/evidence/M28-T6-verifier.log`. M28-AC1 met (agent-side evidence; reviewer to confirm).
- M28-T7 owner phone steps HANDED OVER 2026-10-06 (packet `.harness/tasks/M28-T7.md`, steps 1-8 with two `/api/ps` checkpoints after steps 3 and 7): awaiting the owner's screenshots and checkpoint messages. Starting chat model: qwen3.5:35b-a3b. Chat-mode conversation list baseline is the owner's step-1 screenshot `.harness/evidence/M28-a3-AC3-1-chat-list-before.png` (conversations live on the phone).
- M28-T7 owner attempt 1 reported 2026-10-06 ~07:48. Owner message, verbatim: "This has come up when I went to coding picked a model and pressed back. I expected it to go to the coding chat list". Screenshot: `.harness/evidence/M28-a3-AC4-4-FAIL-error-on-back.png` — Expo red error screen: "console.error: The screen 'models' was removed natively but didn't get removed from JS state. This can happen if the action was prevented in a 'beforeRemove' listener, which is not fully supported in native-stack. Consider using a 'usePreventRemove' hook with 'headerBackButtonMenuEnabled: false' to prevent users from natively going back multiple screens." (stack: SyntheticError / reactConsoleErrorHandler / commitHookEffectListMount ..., expo-router bundle, hermes-stable). Steps 1-3 were done but the owner sent no screenshots for them and no "loaded" message, so checkpoint 1 was not taken at step 3. Owner follow-up, verbatim, to "did qwen3-coder:30b show as loaded before you pressed Back?": "Yes it showed as loaded". The owner has been asked to leave the phone on the error screen (no Dismiss/Reload) for now. Not retried.
- Read-only `GET /api/ps` after the failure (07:50:25 BST): qwen3-coder:30b resident — `.harness/evidence/M28-a3-apips-1-after-step4-failure.json`. Agent side only; no restart, no model load/unload.
- M28-AC4: FAIL at step 4 ("going back lands on the coding conversation list with the FR56 banner"). Step 2 (stays on Models, Coding selected, terminal look, two coding models) is unevidenced: no screenshot. Cause, from the error text and the code: M27d's `mobile/src/app/models.tsx:73-83` (commit cecc4a4) adds a `beforeRemove` listener that calls `event.preventDefault()` then `router.dismissTo(target)` after a flip. On a native-stack screen the header back button and the edge swipe pop the screen natively before JS runs, so preventing the removal leaves JS state and the native stack disagreeing — exactly what the error names. A production defect in M27d's FR55 Back behaviour; M28 is proof-only and may not change production code. No separate diagnosis task: the error message names the mechanism and the cited lines match it (unlike attempt 1's M28-T3, where the cause was unknown). M27d's unit tests did not catch it because they exercise the listener in JS, not a native pop.
- M28-AC2: not met. Partial: qwen3-coder:30b load confirmed by the owner ("Yes it showed as loaded") and by `/api/ps` after the failure; no screenshots of the flip or the coding model list; the two-message coding chat (step 5) not reached.
- M28-AC3, M28-AC5: not reached (steps 5-8 not run).

Human Escalation (BLOCKED 2026-10-06, attempt 3):

Problem:
Live proof step 4: after flipping to coding on the Models screen and loading qwen3-coder:30b, pressing Back showed a red error screen instead of the coding conversation list. The cause is M27d's new Back handling on the Models screen (`mobile/src/app/models.tsx:73-83`): it cancels a Back the phone has already carried out natively (`beforeRemove` + `preventDefault` in native-stack), so the app's idea of which screens are open no longer matches the phone's. This is a production defect; M28 is a proof-only milestone and may not change production code.

Requirement/milestone affected:
M28 / M28-AC4 (FAIL at step 4); M28-AC2 (partial: load confirmed, chat not reached); M28-AC3, M28-AC5 not reached; FR55 (as amended 2026-10-06), AC39, AC40; M27d (DONE, defect found live).

Attempts made:
1. M28-T6 restart + readiness: PASS (owner-authorised restart 2026-10-06; M28-AC1 met).
2. M28-T7 owner phone steps, attempt 1: FAIL at step 4 (owner report, screenshot and follow-up verbatim under Evidence). Not retried.
3. Read-only `/api/ps` after the failure: qwen3-coder:30b resident. Cause read from the error text and models.tsx:73-83; no diagnosis task needed.

Remaining issue:
Fix the Back-after-flip behaviour so it works with native back (header button and edge swipe), proven by a test that would have caught this, then re-run the phone proof from the start. The Mac is now in coding (qwen3-coder:30b resident) and the phone is on the error screen; the next attempt must re-establish the chat-model starting point, and any server restart needs the owner's fresh agreement.

Recommended decision:
Add a small fix milestone M27e ahead of M28 (phone only): make Back after a flip land on the entered mode's conversation list without cancelling a native back — e.g. `usePreventRemove` with `headerBackButtonMenuEnabled: false`, or replacing the screen underneath at flip time so a plain Back already lands right (the fix's planning picks one); add a test that drives a native-style back. FR55 is unchanged. Then M28 restarts from the start: owner reloads the app, flips back to Chat so the chat model is resident again, and a fresh owner authorisation is asked before any server restart.

Resolution (2026-10-06):
Resolved 2026-10-06 by the human (owner's answer, verbatim: "Yes add fix", to the implement session's question whether to add the fix step before the phone test, with the phone test then restarting from the beginning and the owner asked again before any Mac server restart). Fix milestone M27e runs ahead of M28: Back from the models screen after a flip lands on the entered mode's conversation list without cancelling a native back (the defect: mobile/src/app/models.tsx:73-83, beforeRemove + preventDefault in native-stack, from M27d cecc4a4), proven by an app test that drives a native-style back (header back button and edge swipe) and would have caught the red-screen defect. FR55 is unchanged; its ownership moves from M27d to M27e (M27d's Back mechanism failed live). M28 returns to TODO and its phone proof restarts from the start after M27e, with M28-AC1 reset to code at or after M27e's last commit: the owner reloads the app and flips back to Chat so a chat model is resident again, and the owner is asked afresh before any com.harness.server restart (the 2026-10-06 attempt-3 authorisation covered attempt 3 only; no standing permission). Attempt-3 tasks M28-T6, M28-T7 and their evidence stay as history; nothing from attempt 3 counts as evidence for the restarted proof.

#### History — attempt 2 (BLOCKED 2026-10-06; superseded, not evidence for the restarted proof)

Criteria as they stood at the block:

- attempt 2, met: **M28-AC1**: Before any restart, the owner is asked and agrees to com.harness.server being restarted onto the code at or after M27c's last commit (their answer recorded verbatim in Evidence; the attempt-1 agreement does not carry over); a read-only readiness check then shows the server running committed code at or after M27c's last commit, the bundle host serving that same checkout to Expo Go, `qwen3-coder:30b` and `devstral:24b` installed, and a chat model that is not on the coding list resident (`GET /api/ps`).
- attempt 2, not reached: **M28-AC2**: Live on the owner's iPhone in Expo Go against the Mac, starting from that chat model: flipping to coding mode lists only `qwen3-coder:30b` (labelled suggested, first) and `devstral:24b`; loading `qwen3-coder:30b` is confirmed by `GET /api/ps`; a two-message coding chat is held whose second reply uses the first message. Screenshots and the `/api/ps` output are kept as evidence.
- attempt 2, not reached: **M28-AC3**: Flipping back to chat mode: `GET /api/ps` shows the earlier chat model resident again, and the chat-mode conversation list is unchanged from before the run and contains no coding chat. Screenshots and the `/api/ps` output are kept as evidence; a step that fails is recorded and brought to the owner, not repeated until it passes.
- attempt 2, not met (FAIL by owner decision): **M28-AC4**: Live on the iPhone (amended AC39, FR54-FR56): after flipping to coding mode the app is on the coding conversation list in the terminal look with the FR56 banner; returning to the models screen shows Coding selected; each coding conversation shows the 'code' tag. Screenshots kept as evidence.
- attempt 2, not reached: **M28-AC5**: Live on the iPhone (amended AC39, FR55-FR56): after flipping back, the app is on the chat conversation list in today's look. Screenshot kept as evidence.

Evidence at attempt 2:

- M28-AC1 owner authorisation (2026-10-06), obtained by the implement session via a question. Question, verbatim: "Next up is the live test of coding mode on your iPhone. The program on your Mac that the phone talks to is still running older code, so it has to be restarted to pick up the new coding-mode work (the terminal look, the fixed mode switch). A restart takes a few seconds; anything the phone is doing at that moment gets cut off. After that you'll be asked to do a few steps on the phone and send screenshots. Can I restart it and set up the test now?" Owner's answer, verbatim: "Yes, go ahead now". Scope: one restart of com.harness.server onto code at or after M27c's last commit, for this M28 live proof only.
- Pickup check 2026-10-06: 5 criteria (run it); shape OK (real entry point: the app in Expo Go on the owner's iPhone against the live Mac, and `GET /api/ps`); one signal IMPLEMENTATION_PLUS_LIVE_PROOF, proof only - not split. M27b detail archived to `.harness/archive/M27b.md` (886 -> 837 lines). Tasks for the restarted proof are numbered from M28-T4; attempt-1 T1-T3 stay as history.
- Plan (restarted proof): M28-T4 (Cheap, BOUNDED_LOW_RISK) restart com.harness.server + read-only readiness, bundle check and starting `/api/ps` -> M28-AC1, packet `.harness/tasks/M28-T4.md`; M28-T5 (owner, on the iPhone; packet `.harness/tasks/M28-T5.md`) phone steps with two agent-side `/api/ps` checkpoints -> M28-AC2..AC5.
- M28-T4 restart + readiness (Cheap, BOUNDED_LOW_RISK) attempt 1 FAIL (bundle check only: the packet's bundle URL lacked `transform.routerRoot=src%2Fapp`, a false negative; the one authorised kickstart ran: com.harness.server pid 10529 -> 33158, start Tue Oct 6 06:31:38 2026) -> Cheap attempt 2 (no restart, corrected URL) PASS; verifier PASS. Server start is after a6fa164 (2026-10-06T02:05:47+01:00) and the last non-scripts server/ commit (2026-10-05T16:28:40+01:00); `git status --porcelain -- server mobile shared` empty; 8081 listener pid 64430 cwd /Users/ryankenny/Projects/CodingHarnessv2/mobile; the manifest's bundle (dev=false, hermes, routerRoot=src/app) returns 200 and holds "CODING MODE" 4x and "no coding model loaded" 1x (M27c strings, so this checkout's current code is served); `ollama list` has qwen3-coder:30b and devstral:24b; `GET /api/ps` resident qwen3.5:35b-a3b, not on the coding list (`.harness/evidence/M28-apips-0-start.json`); `/v1/state` coding only on qwen3-coder:30b (suggested) and devstral:24b; boot-readiness-check.sh exit 0 — `.harness/evidence/M28-T4-readiness.log`, `.harness/evidence/M28-T4-readiness-a2.log`, `.harness/evidence/M28-T4-verifier.log`. M28-AC1 met.
- Chat-mode conversation list baseline: conversations live on the phone (AsyncStorage), so the baseline is the owner's step-1 screenshot `.harness/evidence/M28-AC3-1-chat-list-before.png`, taken before the flip.
- M28-T5 owner phone steps HANDED OVER 2026-10-06 (packet `.harness/tasks/M28-T5.md`, steps 1-7 with two `/api/ps` checkpoints): awaiting the owner's screenshots and checkpoint messages. Starting chat model: qwen3.5:35b-a3b.
- M28-AC4: FAIL by owner decision (owner-reported, live, 2026-10-06; M28-T5 owner attempt 1, step 2: flip to coding mode on the Models screen). Owner report, verbatim: "User interface seems wrong going to models clicking coding and the it jumping to conversations I’ve decided I want to stay on the models page". Observed: tapping Coding on Models navigates to the coding conversation list, as FR55 / amended AC39 / this criterion require; the owner now wants to stay on Models. A requirements change to FR55, not a defect. Implement session question, verbatim: "Got it: when you tap Coding on the Models page, you want to stay on the Models page and not be sent to Conversations. Right now the app jumps on purpose, because we agreed that rule last week. Changing it means updating the agreed plan, making a small fix, and then running this phone test again from the start. So this run of the test can't pass as it stands. Do you want to keep going with the other steps anyway? The Mac is already set up, and it would catch any other problems now so they can go into the same fix. Or should we stop here?" Owner answer, verbatim: "Stop here". Not retried. No screenshots received; no `/api/ps` checkpoints captured beyond `.harness/evidence/M28-apips-0-start.json`.
- M28-AC2, M28-AC3, M28-AC5: not reached (owner stopped the run at step 2).

Human Escalation (BLOCKED 2026-10-06, restarted proof):

Problem:
Live proof step 2: the owner tapped Coding on the Models screen and the app went to the coding conversation list, exactly as the agreed rule FR55 says. The owner now wants to stay on the Models screen after the tap, and chose to stop the run. The proof cannot pass against a criterion the owner no longer wants (M28-AC4 "after flipping to coding mode the app is on the coding conversation list"). This is a requirements change, not a defect; M28 is proof-only and may not change production code or requirements.

Requirement/milestone affected:
M28 / M28-AC4 (FAIL by owner decision); M28-AC5 (flip back lands on the chat list; the owner did not say whether that should change); M28-AC2, M28-AC3 not reached; FR55; AC39 (as amended 2026-10-05); AC40 (FR55 part).

Attempts made:
1. M28-T4 restart + readiness: PASS (owner-authorised restart 2026-10-06; M28-AC1 met).
2. M28-T5 owner phone steps, attempt 1: stopped at step 2 by the owner (report and "Stop here" verbatim under Evidence). Not retried.

Remaining issue:
FR55 must be amended: after tapping Coding on Models, stay on Models. Undecided: whether flipping back to Chat should also stay on Models (the owner spoke only about tapping Coding), and what happens to an open chat of the other mode underneath (`app/chat.tsx:219-223` replaces it with /conversations, FR51). Then a small fix, then the phone proof from the start.

Recommended decision:
/clear, then /harness:roast-requirements to amend FR55 (stay on Models after a flip to coding; decide flip-back too) and the matching AC39/AC40 wording and M28-AC4/AC5; then a small fix milestone ahead of M28 (phone only: the mode switch no longer navigates, with a test); then M28's phone proof restarts from the start, with a fresh owner authorisation before any com.harness.server restart (the 2026-10-06 authorisation covered this run only).

Resolution (2026-10-06):
Resolved 2026-10-06 by the human (commit 8937ff0: FR55 amended - a completed flip in either direction stays on the models screen, which shows the entered mode; Back from the models screen after a flip lands on the entered mode's conversation list, never on a conversation of the other mode; a flip-back cancelled at FR6's warning stays in coding mode on the models screen; AC39, AC40 and the FR55 edge case amended to match; Decision 'Stay on the models screen after a flip, both directions', superseding 'Land on the conversation list after a flip'). Fix milestone M27d (amended FR55) runs ahead of M28; M28 returns to TODO and its phone proof restarts from the start after M27d, with M28-AC4 and M28-AC5 amended to the new AC39 wording and M28-AC1 reset to code at or after M27d's last commit. The 2026-10-06 restart authorisation covered attempt 2 only: restarting com.harness.server again must be asked of the owner first (no standing permission). Attempt-2 tasks M28-T4, M28-T5 and their evidence stay as history; nothing from attempt 2 counts as evidence for the restarted proof.

#### History — attempt 1 (BLOCKED 2026-10-05; superseded, not evidence for the restarted proof)

Criteria as they stood at the block:

- attempt 1, met: **M28-AC1**: Before any restart, the owner is asked and agrees to com.harness.server being restarted onto the M25-M27 code (their answer recorded verbatim in Evidence); a read-only readiness check then shows the server running committed code at or after M27's last commit, the bundle host serving that same checkout to Expo Go, `qwen3-coder:30b` and `devstral:24b` installed, and a chat model that is not on the coding list resident (`GET /api/ps`).
- attempt 1, not met: **M28-AC2**: Live on the owner's iPhone in Expo Go against the Mac, starting from that chat model: flipping to coding mode lists only `qwen3-coder:30b` (labelled suggested, first) and `devstral:24b`; loading `qwen3-coder:30b` is confirmed by `GET /api/ps`; a two-message coding chat is held whose second reply uses the first message. Screenshots and the `/api/ps` output are kept as evidence.
- attempt 1, not met: **M28-AC3**: Flipping back to chat mode: `GET /api/ps` shows the earlier chat model resident again, and the chat-mode conversation list is unchanged from before the run and contains no coding chat. Screenshots and the `/api/ps` output are kept as evidence; a step that fails is recorded and brought to the owner, not repeated until it passes.

Plan at attempt 1:

- M28-T1 (Cheap, BOUNDED_LOW_RISK): restart com.harness.server onto M25-M27 code (owner-authorised), then read-only readiness check -> M28-AC1. Packet .harness/tasks/M28-T1.md.
- M28-T2 (owner, on the iPhone): the AC2/AC3 phone steps, with screenshots; agent-side `GET /api/ps` captured before and after each model change -> M28-AC2, M28-AC3.
- M28-T3 (Top, AMBIGUOUS: unclear bug reported live, cause unknown): read-only diagnosis of the coding-mode flip not persisting -> M28-AC2 failure. Packet .harness/tasks/M28-T3.md.

Evidence at attempt 1:

- M28-AC1 owner authorisation (2026-10-05), verbatim answer to "Can I restart [com.harness.server on the Mac] and run the test now?": "Yes, go ahead now". Scope: restarting com.harness.server onto the M25-M27 code for this M28 live proof only.

- M28-T1 restart + readiness (Cheap, BOUNDED_LOW_RISK) attempt 1 PASS; verifier PASS: `launchctl kickstart -k gui/$(id -u)/com.harness.server` pid 76646 -> 10529, start 2026-10-05 21:31:37 BST, after last non-scripts server/ commit (16:28:40 BST) and M27 last commit 2636554 (19:05:38 BST); `git status --porcelain -- server mobile shared` empty; bundle host 8081 listener pid 64430 cwd /Users/ryankenny/Projects/CodingHarnessv2/mobile (this checkout); `ollama list` has qwen3-coder:30b and devstral:24b; `GET /api/ps` resident qwen3.5:35b-a3b (not on the coding list); authenticated `GET /v1/state` flags coding only on qwen3-coder:30b (suggested) and devstral:24b; `bash ops/scripts/boot-readiness-check.sh` exit 0 "PASS: ALL CHECKS PASSED" — .harness/evidence/M28-T1-readiness.log, .harness/evidence/M28-T1-verifier.log. M28-AC1 met.
- M28-AC2: FAIL (owner-reported, live, 2026-10-05; M28-T2 owner attempt 1). At step 2 (flip to coding mode) on the iPhone in Expo Go against the Mac, the owner reported, verbatim: "When I flip to coding this state isn't persisted, it stays on chat whenever I go back to models." Observed: the Coding mode flip does not persist; on returning to the models screen the app shows Chat mode. No screenshots received yet; no `/api/ps` captures taken (no model change reached). Not retried, per this milestone's rule. Owner follow-up detail, verbatim (no screenshot possible): "It's impossible to show clicking coding goes straight back to conversations but when you go back into models it's still set to chat". Observed: tapping Coding navigates immediately to the conversations screen; on navigating back to the models screen the switch shows Chat.
- M28-AC3: not reached (steps after step 2 not run).
- M28-T3 diagnosis (Top, opus) attempt 4 PASS; cause CONFIRMED by a throwaway reproduction ("return to Models: controller=coding displayed=chat stored=coding"); orchestrator re-read the cited code; `git status` clean for mobile/server/shared — .harness/evidence/M28-T3-diagnosis.md. Root cause: `mobile/src/ui/useAppMode.tsx:49,56-57` caches the first `appModeController.init()` promise in module-level `initPromise` and runs `initPromise.then(setMode)` on every mount; it resolves to the mode read at app start (chat), so every screen mounted after a flip (Models is pushed and remounts on each visit; `ModeSwitch` at `useAppMode.tsx:69`) shows Chat while the controller and stored `app_mode` say coding. Hazard: tapping Coding on the stale switch runs `leaveCoding()` (`modeFlipRestore.ts:136` branches on the controller's mode). Jump to Conversations (PROBABLE, from reading): the Chat screen under Models sees its conversation now belongs to the other mode (`app/chat.tsx:219-220`) and calls `router.replace("/conversations")` (`app/chat.tsx:221-223`). Proposed fix (not applied; planning decision): `initPromise.then(() => setMode(appModeController.getMode()))` or rely on `init()` notifying subscribers, with an init -> flip -> remount -> coding test in `mobile/src/ui/appMode.test.ts`. FR49/AC38 require the mode to survive an app restart; moving between screens is not stated explicitly.

Human Escalation (BLOCKED):

Problem:
Live proof step 2 failed on the owner's iPhone: tapping Coding jumps to the Conversations list, and going back to Models shows the switch on Chat. M28-T3 found the cause: `mobile/src/ui/useAppMode.tsx:56-57` resets every newly opened screen to the mode the app started in, while the app itself is really in coding mode. That is a production defect, and M28 is a proof-only milestone that may not change production code without a planning decision.

Requirement/milestone affected:
M28 / M28-AC2 (M28-AC3 not reached); FR49, FR51, FR52; AC39.

Attempts made:
1. M28-T2 owner phone steps, attempt 1: FAIL at step 2 (owner report, verbatim under Evidence). Not retried, per this milestone's rule.
2. M28-T3 read-only diagnosis (Top, opus): PASS, cause confirmed by reproduction — .harness/evidence/M28-T3-diagnosis.md.

Remaining issue:
Fix the stale-mode bug (one hook plus a remount test), then re-run the phone steps from the start. Separately: should flipping the mode on Models send you to Conversations at all? Fixing the bug alone will not stop that jump (`app/chat.tsx:219-223`, FR51).

Recommended decision:
Add a small fix milestone (e.g. M27b) ahead of M28: after moving between screens, every screen shows the mode the app is really in, proven by a test. Then resume M28 with the phone steps from the start (server restart only with the owner's agreement). Keep the jump to Conversations unless the owner wants it changed. The coding-mode reskin request goes through roast-requirements separately (Follow-ups).

Resolution (2026-10-05):
Resolved 2026-10-05 by the human (requirements amended: FR54, FR55, FR56, AC39 amended, AC40; Decisions 'Fix the switch before the phone proof', 'Land on the conversation list after a flip', 'Separate lists, marked', 'Modern terminal look'). Fix milestones M27b (FR54, FR55) and M27c (FR56) run ahead of M28; M28 returns to TODO and its phone proof restarts from the start after them, with the amended AC39 checks added as M28-AC4 and M28-AC5. The earlier restart authorisation covered attempt 1 only: restarting com.harness.server again must be asked of the owner first (no standing permission). Attempt-1 tasks M28-T1..T3 and their evidence stay as history; nothing from attempt 1 counts as evidence for the restarted proof.

### Validation

`cd /Users/ryankenny/Projects/CodingHarnessv2 && bash ops/scripts/boot-readiness-check.sh && curl -s --max-time 10 http://127.0.0.1:11434/api/ps` — reviewer runs once (read-only); M28-AC2/AC3 are judged from the saved screenshots and /api/ps captures under .harness/evidence/M28-*. M28-AC4/AC5 are judged from the saved screenshots under .harness/evidence/M28-*.

### Review

Cycle 1 (sonnet, review floor: all attempt-4 tasks Cheap; diff 5e86404..b7f1d08, full milestone): CHANGES REQUIRED, SUBSTANTIVE — AC1 PASS, AC2 FAIL, AC3 FAIL, AC4 FAIL, AC5 PASS; findings 2 BLOCKER / 1 IMPORTANT / 0 OPTIONAL (evidence gaps, no code defect). Report: .harness/reviews/M28-cycle1.md; validation log .harness/evidence/M28-review.log.

HUMAN OVERRIDE (2026-10-06). Question put to the owner: "The final check agrees the app works, and it found nothing wrong with the code. But it won't sign the test off as passed. Three pieces of proof are missing: the two readings from the Mac at the pause points, and the screenshot of your new chat with its 'code' tag. The rules don't let me just pass it anyway. What do you want to do? Options: Re-run, with pauses (Recommended) / Lower the bar (amend criteria via a planning session) / Park it." Owner's answer, verbatim: "I’m happy this is working mark as human overwritten pass". Effect: AC2-AC4 recorded PASS by owner direction (not by reviewer); findings M28-cycle1-F1..F3 waived, not fixed; no fix cycle routed and no further review. M28-T11 re-run packet remains unrun.

### Review Cycles

0

### Follow-ups

- Owner declined the attempt-4 re-run (2026-10-06, "I'm happy this is working, let's move on"): AC2's /api/ps at the load, AC3's /api/ps at the flip back from the M28-T8 starting model, and AC4's new-chat 'code' tag screenshot remain unevidenced. If the review fails those criteria, the decision whether to re-run (packet `.harness/tasks/M28-T11.md`) or close M28 short of DONE is the owner's.
- Attempt-3 defect resolved by M27e (2026-10-06, owner 'Yes add fix'): Back after a flip must not cancel a native back (models.tsx:73-83 beforeRemove + preventDefault, M27d).
- Resolved 2026-10-06 by the FR55 amendment (8937ff0, M27d): a flip in either direction stays on the models screen; Back lands on the entered mode's conversation list.
- Placed ahead of M5a (2026-10-05): see M25 Follow-ups. Now runs after M27e.
- milestones.md is 945 lines after archiving M27d (2026-10-06, attempt 4) but nothing else is archivable: M27e is the most recently settled (protected), M28 is active, M5a is BLOCKED; earlier settled milestones are already pointers.
- Resolved 2026-10-05 by FR56 (M27c): the owner's coding-mode reskin request (earlier cut-off message) became the 'modern terminal' look chosen from mockups.
- Resolved 2026-10-05 by FR55 (M27b): a completed flip lands on the entered mode's conversation list; a cancelled flip-back stays put. Superseded 2026-10-06 by the FR55 amendment (M27d).
- Attempt-2 follow-ups, history: Owner request 2026-10-06 (M28-T5 step 2): stay on the Models screen after tapping Coding (changes FR55). Resolved by 8937ff0.
- Status bar carried from M27c: in coding mode the phone's status-bar text may stay dark on the near-black background; check on the phone during the proof.
- Attempt 3 left the Mac with qwen3-coder:30b resident and the phone in coding mode on an error screen; the restarted proof must re-establish the chat starting point (owner reloads the app and flips back to Chat so a chat model is resident) before step 1, and ask the owner afresh before any com.harness.server restart.
- Attempt-1 follow-ups, history:
  - Owner phone steps handed over 2026-10-05 after M28-T1: phone screenshots saved as .harness/evidence/M28-AC2-*.png / M28-AC3-*.png; agent captures `GET /api/ps` to .harness/evidence/M28-T2-apips-*.json after the coding load and after the flip back.
  - Placed ahead of M5a (2026-10-05): see M25 Follow-ups.
  - New owner request 2026-10-05, outside current requirements (needs roast-requirements before any milestone; not implemented). Verbatim, cut off mid-sentence: "I'd like the phone app to reskin into a high tech look and feel so you know you're in coding mode and" - a distinct high-tech visual theme while in coding mode. The rest of the sentence was not received; ask the owner to finish it.
  - Product question from M28-T3 (for the owner, with the fix decision): should flipping the mode on the Models screen send you to the Conversations list at all? Today it happens because an open chat underneath is closed when it belongs to the other mode (`app/chat.tsx:219-223`, FR51); fixing the persistence bug alone will not stop that jump.

## M5a — Always-on server and bundle host

Status: DONE

### Outcome

The server and the app bundle host run under per-user LaunchAgents that restart them after a crash or a Mac reboot, so opening the project in Expo Go on the phone needs no manual step on the Mac. Split from M5 at pickup (4 criteria, within size) because of operational-complexity signals CONCURRENCY_LIFECYCLE + IMPLEMENTATION_PLUS_LIVE_PROOF (a required split), plus MULTIPLE_OUTCOMES; parts: M5a always-on LaunchAgents for server and bundle host (M5-AC1, M5-AC2), M5b plain-language error messages (M5-AC3), M5c PWA retirement (M5-AC4).

### Architecture

C8, C9

### As-Built

.harness/as-built/M5a.md — RECORDED (296b9e5..9150b5d; 3/3 files attributed; 1 claim mismatch: C8 claimed but no C8 files changed).

### Acceptance Criteria

- [x] (HUMAN OVERRIDE — not proven, no review) **M5-AC1**: After a Mac reboot, opening the project in Expo Go on the phone works with no manual step on the Mac.
- [x] **M5-AC2**: Killing either the server process or the bundle host process causes it to restart automatically.

### Baseline

296b9e5b87b04a92fcac5ad92df442366f636454 on m5a-always-on

### Evidence

- M5a-T1 live restart proof ops/scripts/restart-proof.sh — Mid (ORDINARY_IMPLEMENTATION: live launchd lifecycle proof), attempt 3 PASS; verifier PASS — .harness/evidence/M5a-T1-verifier.log. Commit 6322847.
- M5a-T2 read-only post-reboot readiness check ops/scripts/boot-readiness-check.sh (+1 entry in verify-ops-install.sh) — Mid (ORDINARY_IMPLEMENTATION: must be right on the single human reboot), attempt 3 PASS; verifier PASS — .harness/evidence/M5a-T2-verifier.log. Commit 3fe0ae2.
- M5-AC2: SIGKILL of launchd's tracked pid — server 88260->89022 healthy in 1 s (unauth 401, auth /v1/state 200); bundle host 88461->89068 healthy in 3 s (/status running, iOS manifest 200 naming ryans-mac-studio.tailc3648a.ts.net); SIGKILL of the TCP 8081 listener (lsof) 89068->89216 healthy in 10 s; exactly one 8081 listener after each; exit 0. No plist change needed: `bun x expo` execs into node, so launchd's pid is the listener.
- M5-AC1: NOT YET PROVEN. Mac-side check passes pre-reboot (current boot 2026-08-22). Needs the human reboot below.

### Validation

`cd /Users/ryankenny/Projects/CodingHarnessv2 && bash ops/scripts/verify-ops-install.sh && bash ops/scripts/restart-proof.sh && bash ops/scripts/boot-readiness-check.sh && (cd ops && bun test src/token)` — reviewer runs once; restart-proof kills and restarts the live services (no sudo); boot-readiness-check is read-only. M5-AC1 also needs .harness/evidence/M5a-AC1-reboot.log and the phone observation.

### Review

No reviewer ran. HUMAN OVERRIDE (2026-10-06): M5a was BLOCKED on M5-AC1 (reboot attempt 1 FAIL, attempt 2 INCONCLUSIVE — Tailscale came back stopped; attempt 3 never run). Question put to the owner: "Only the always-on milestone is left, and it is waiting on you. Restarting the Mac has to be proven to bring the app back on your phone with no help. Two tries so far: the first failed (local model software did not start, since fixed); the second could not decide (the Tailscale link came back switched off). Options: 1. Try the restart again (~10 min) / 2. Leave it parked / 3. Pass it on your say-so, like coding mode (M28)." Owner's answer, verbatim: "Pass it on my say so". Effect: M5a BLOCKED -> DONE by owner direction; M5-AC1 recorded PASS without proof; M5-AC2 rests on the M5a-T1 verifier PASS; escalation contract below kept as history.

Human Escalation (BLOCKED — superseded by owner override 2026-10-06):

Problem:
M5-AC1 needs a real Mac reboot and an Expo Go check on the phone; agents may not reboot. Also, FileVault is On and auto-login is off (`fdesetup status`; loginwindow autoLoginUser unset), so after a reboot the per-user LaunchAgents, Tailscale and Ollama start only once the user types the Mac password at the unlock screen.

Requirement/milestone affected:
M5a / M5-AC1 (FR15, AC11).

Attempts made:
1. M5a-T1: live kill/restart proof for both services — PASS (M5-AC2 proven).
2. M5a-T2: read-only post-reboot readiness check — PASS pre-reboot.
3. Checked boot behaviour: FileVault On, no auto-login.

Remaining issue:
The reboot itself, the phone check, and the post-reboot readiness log; plus a decision on whether the unlock-screen login counts as a "manual step on the Mac".

Recommended decision:
Treat logging in at the unlock screen as part of the reboot (no change), then do: (1) reboot the Mac; (2) log in at the password screen and do nothing else on the Mac — no Terminal, no starting anything; (3) wait about two minutes; (4) on the iPhone with Tailscale connected, force-quit Expo Go, reopen it, open the project (exp://ryans-mac-studio.tailc3648a.ts.net:8081), confirm the app loads, the Models screen lists models, and a short message gets a reply — take a screenshot; (5) only then, on the Mac: `cd ~/Projects/CodingHarnessv2 && bash ops/scripts/boot-readiness-check.sh 2>&1 | tee .harness/evidence/M5a-AC1-reboot.log` and confirm it ends "PASS: ALL CHECKS PASSED" with a boot time from today. Then set M5a to REVIEW. Not recommended: disabling FileVault for auto-login (security cost), or moving to system-level daemons (a material architecture change to C9).

### Review Cycles

0

### Follow-ups

- FileVault login after reboot: resolved 2026-09-26 by the human — typing the Mac password at the unlock screen counts as part of rebooting, not a manual step. No change to FileVault or architecture. Reboot itself still pending.
- Reordered 2026-09-26 by the human: M5b runs before M5a while M5a waits on the human-performed reboot for M5-AC1 (human not at the Mac). M5a stays BLOCKED until the reboot evidence exists; M5c still runs last.
- R3 still applies: the bundle host serves the working tree, so a mid-edit checkout reaches the phone after any restart.
- Reboot attempt 1 (2026-09-28, boot 18:35:40 BST): FAIL. Human reported the app opened in Expo Go after the reboot, but boot-readiness-check.sh failed one check -- authenticated GET /v1/state over the tailnet -> 503 (not 200) because Ollama (C11) was not running: it had no login LaunchAgent and had only ever been started by hand. Evidence: .harness/evidence/M5a-AC1-reboot-attempt1-FAIL.log.
- Fix approved by the human 2026-09-28: Ollama starts at login. `brew services start ollama` was blocked (Xcode license not accepted, needs sudo), so Homebrew's own plist was installed the same way brew services would: cp /opt/homebrew/opt/ollama/homebrew.mxcl.ollama.plist ~/Library/LaunchAgents/ && launchctl bootstrap gui/$UID (label homebrew.mxcl.ollama, RunAtLoad + KeepAlive, env OLLAMA_FLASH_ATTENTION=1, OLLAMA_KV_CACHE_TYPE=q8_0). Undo: launchctl bootout gui/$UID/homebrew.mxcl.ollama && rm the plist. Pre-reboot re-run of boot-readiness-check.sh: PASS: ALL CHECKS PASSED. M5-AC1 still needs reboot attempt 2 (same steps as above, including a model reply on the phone) with its log at .harness/evidence/M5a-AC1-reboot.log.
- Reboot attempt 2 (2026-09-29, boot 20:43:59 BST): INCONCLUSIVE, M5-AC1 not proven. Both LaunchAgents started by launchd after boot (ppid 1), and Ollama came up at login, but Tailscale was disconnected ('Tailscale is stopped'; app and network extension running), so boot-readiness-check.sh run 1 failed 7 tailnet-dependent checks. With the human's approval an agent ran `tailscale up`; run 2 then passed all checks, retire-pwa-proof.sh exit 0 (11 PASS), and the human reported 'Expo Go works on my phone'. It is unknown whether Tailscale was already disconnected before the reboot (restartState = maintainCurrentState, TailscaleStartOnLogin = 1; no Tailscale unified-log entries). Procedure deviation: the Mac-side check ran before the phone check, and a model reply on the phone was not separately confirmed. Evidence: .harness/evidence/M5a-AC1-reboot-attempt2-INCONCLUSIVE.log, .harness/evidence/M5a-AC1-reboot-attempt2-retire-pwa-proof.log. Next: before reboot attempt 3, confirm Tailscale shows Connected; if it is disconnected after that reboot, Tailscale does not reconnect at login on its own and needs a fix before M5-AC1 can pass.
- Parked 2026-09-29 by the human (verbatim: "Park the restart for now we're moving on"): M5a stays BLOCKED with criteria, evidence and status unchanged; reboot attempt 3 for M5-AC1 is deferred; M5a is reordered to run after the web search milestones (M6-M13). Its escalation stands and is picked up again after M13.
- Owner override 2026-10-06 ("Pass it on my say so"): M5-AC1 never proven. Open risk: whether Tailscale reconnects by itself after a Mac reboot is unknown (attempt 2 found it stopped).
