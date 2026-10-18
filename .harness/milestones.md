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

## M40a — An approved job is planned into checked tasks, and each task's work is run through lint, typecheck, unit tests and scenarios in order

Status: DONE

### Outcome

Split from M40 on 2026-10-08 when picked up, before any work: original criteria M40-AC1 and M40-AC2 are M40a-AC1 and M40a-AC2 here, M40-AC3, M40-AC4 and M40-AC5 are M40b-AC1, M40b-AC2 and M40b-AC3 (5 of 5 conserved, wording unchanged), triggered by operational-complexity signals CONCURRENCY_LIFECYCLE (new job states for planning and running tasks), PRODUCTION_FILES_GT_8, WORKER_TASKS_GT_6 and MULTIPLE_OUTCOMES (planning-and-checking a task is demonstrable apart from guarding, committing and reaching sign-off). Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. The first half of the work loop: a planning call (thinking allowed, schema-checked) splits the job into tasks, each naming its goal, the files it may change (at most 2, inside the project), its unit test command and the scenarios it serves; code rejects a plan that leaves an approved scenario uncovered, names files outside the project or exceeds 2 files per task, and re-plans once before the job is *stuck*. Worker turns run with `think: false`, a `num_predict` cap, the job model's fixed `num_ctx` and `keep_alive: -1`, each logged with FR41's fields, and return one schema-checked action (at least edit and finish here; the full set and its guards are M43). After the worker finishes a task the server runs, stopping at the first failure: lint, typecheck, the task's unit tests, the task's scenarios; and sends trimmed failure output back to the model. The model's own claim of success is never used. File guards, fail-first unit tests, committing, the final run and *ready for sign-off* are M40b; the repository-wide test criterion is M40b-AC3, and the reviewer's broad validation still runs on this part.

Traces to: FR69 (planning call, checks cheapest first, trimmed failure output), FR68 (planning call, task shape, worker turn options), AC47 (checks cheapest first) (FR69 is owned by M40b).

Detail: `.harness/archive/M40a.md`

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

### Architecture

N/A (evidence tooling, server/scripts; no architecture component)

### As-Built

.harness/as-built/M51zh.md — RECORDED - 2/2 files attributed; component NEW-branch-check-script; 2 edges; claim mismatches 1 (architecture field N/A but diff contains NEW-branch-check-script, no agreed C-id covers it)

### Acceptance Criteria

- [x] **M51zh-AC1**: In the script's tests on fixture repositories, a task commit that only appends new test functions to a test file that existed at the job's base commit (Python `def test_...` and TypeScript `test(...)`) is reported as an allowed test addition and not as FROZEN-CHANGE, and a task commit that adds a new test file is not reported as FROZEN-CHANGE.
- [x] **M51zh-AC2**: In the same tests, a commit that changes a line of an existing test, removes an existing test, or adds a line inside an existing test's body is reported as FROZEN-CHANGE protected-test; a change to a frozen `.feature` or step-definition file, or to a test the job created and made protected, is still FROZEN-CHANGE.
- [x] **M51zh-AC3**: Run read-only on run 7's saved job records and fixture projects (no server call, no model call, no change to the fixture projects), the script reports job 05's commit 6b3fd18 change to tests/test_greet.py as an allowed test addition, prints the OK no-frozen/protected-change line for 05, and re-runs 05's checks with every exit status 0; the output is saved under `.harness/evidence/M51zh/`.
- [x] **M51zh-AC4**: `cd server && bun test && bun run typecheck` pass with no test removed or weakened.

### Baseline

c14795d7bcbf5a52026d9274c7a44c83f74a5c87 on m51zh-test-additions-allowed

### Evidence

- T1 — TEST-ADD rule for test-only additions; protected_tests and frozen rules unchanged: Mid (ORDINARY_IMPLEMENTATION), attempt 3 PASS, verifier PASS; packet .harness/tasks/M51zh-T1.md; commit e501564
- T2 — run 7 read-only branch checks saved: Cheap (BOUNDED_LOW_RISK), attempt 1 PASS, verifier PASS (independent re-run, identical check lines); packet .harness/tasks/M51zh-T2.md; commit 9c927b0
- M51zh-AC1: 4 named AC1 tests in server/scripts/m51-branch-checks.test.ts (python append, python append + import, TS append, new py/ts test files status A) pass: TEST-ADD line, no FROZEN-CHANGE, OK line (focused 23/0; .harness/evidence/M51zh-T1-verifier.log)
- M51zh-AC2: named AC2 tests pass: changed line, removed test, line inserted in python body, line inserted in TS callback, skip decorator above existing test, import-only addition, job-protected test (protected_tests) gaining a test after its add, modified frozen .feature -> FROZEN-CHANGE (plus existing 'a modified frozen file is FROZEN-CHANGE')
- M51zh-AC3: .harness/evidence/M51zh/run7-branch-checks.log (exit 0): `TEST-ADD 05-py-greet-shout 6b3fd18 tests/test_greet.py (protected-test, status M, new tests only)`, no FROZEN-CHANGE 05 line, `OK no frozen/protected change 05-py-greet-shout`, `CHECK ... final_unit exit 0: uv run pytest`, `CHECK ... final_scenarios exit 0: uv run behave`, no CHECK-FAIL, `PROJECT TREES IDENTICAL before and after`; verifier re-run .harness/evidence/M51zh/run7-branch-checks.verifier.log identical except temp path/timing; ken-code m51-py and m51-ts status empty
- M51zh-AC4: typecheck exit 0; full suite 113 files in 8 foreground groups, all exit 0, 1272 pass/0 fail (verifier); test-file diff deletes only 2 helper-signature lines (fixture() gained optional baseFiles), no test removed or weakened

### Validation

`cd server && bun test scripts/m51-branch-checks.test.ts && bun run typecheck && bun test` (full suite as foreground groups of explicit test files, each under the 10-minute cap) — PASS per verifier, .harness/evidence/M51zh-T1-verifier.log; `bash server/scripts/m51-branch-checks.sh .harness/evidence/M51/run7/results.json` (read-only, run 7) — exit 0, .harness/evidence/M51zh/run7-branch-checks.log

### Review

- Cycle 1: PASS — reviewer tier Mid (sonnet), reason ORDINARY_IMPLEMENTATION, diff c14795d..945a777, whole milestone. Per-criterion: AC1 PASS, AC2 PASS, AC3 PASS, AC4 PASS. Findings 0/0/0. Highest routed tier Mid (T1 sonnet; T2 Cheap haiku) -> reviewer sonnet. Reviewer re-ran focused m51-branch-checks.test.ts (23/0), typecheck exit 0, and the read-only run-7 branch check (05 TEST-ADD new tests only, OK line, pytest/behave exit 0, project trees identical, repo clean after); did not re-run the full suite (diff touches only the script and its test), relied on the verifier's 113 files in 8 foreground groups 1272/0.

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-18 (owner decision 2026-10-18 Q2 "Adding is fine (Recommended)" on the run-7 diagnosis (.harness/evidence/M51/run7-diagnosis/diagnosis.md)). Size/shape: 4 criteria (run it); shape OK (AC1-AC3 through the script's own command line; AC3 on run 7's real records); complexity signals for this part: none named; part 5 of a five-way plan split on MULTIPLE_OUTCOMES.
- Ordering: inserted before M51 by the owner decision 2026-10-18 Q1 "Fix our bugs first (Recommended)" on the run-7 diagnosis (.harness/evidence/M51/run7-diagnosis/diagnosis.md) and owner decision 2026-10-18 Q2 "Adding is fine (Recommended)" on the run-7 diagnosis (.harness/evidence/M51/run7-diagnosis/diagnosis.md): M51zd a-A2 (proposal request: a new When/Then carries every value it needs in its own words; a library When that ignores the new detail is replaced by a new When) -> M51ze b-04-A (plan check: a task's unit test file must already exist or be one of that task's files; one planning-prompt sentence) -> M51zf b-06-A server part (trimmed failure output keeps the failing scenario and step lines) -> M51zg c-C (branch-check script re-runs each ready job's checks from its branch in a scratch clone) -> M51zh Q2 (branch-check script accepts tests added to an existing test file, still flags changed or removed existing tests) -> M51 resumes for run 8 only with a fresh owner OK for one restart and one run. Split five ways on MULTIPLE_OUTCOMES: five independently demonstrable outcomes on separate seams (proposal prompt in jobs.ts/scenarios.ts; validatePlan in taskPlan.ts + planner prompt; trimOutput.ts; m51-branch-checks.sh re-runs; m51-branch-checks.sh test-change classification), as M51za-M51zc were. Ordered as a job meets them, then the evidence script; re-runs before the Q2 rule so the Q2 milestone's offline run-7 check grades job 05 with both. Code and offline tests only: nothing on the Mac changes, no model call. Owns no requirement: these make FR66, FR67, FR68, FR69 and M51-AC3/AC4 work as agreed; no requirement is amended.
- Archiving: milestones.md was 1920 lines at M51zh open; M51zf archived to .harness/archive/M51zf.md (1920 -> 1877 = 1920 - 55 + 12). Remaining length is dominated by ~125 archived stubs and M51 (IN_PROGRESS, ~425 lines), which cannot be archived while active.


## M51zi — A plan the plan check sends back is told how to fix it, and a task that only adds a test for code an earlier task wrote is sent back

Status: DONE

### Outcome

Run-8 fixes a-1 and a-2 (owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32; AC55; within FR68, no requirement amended). Run 8 job 01 was told twice that its plan was wrong but not how to fix it and ran out of plan attempts (MAX_PLAN_ATTEMPTS = 2, jobs.ts:59); job 04 put the implementation in task 1 and a test-only task 2 after it, which could never fail first (taskFailFirst.ts:92-108). The plan check (validatePlan, taskPlan.ts) now gives, with each fault, the change that fixes it, and sends back a plan in which a task only adds a new test for code an earlier task changes ("put a new test in the same task as the code it tests"), with one planning-prompt sentence saying so. First of seven milestones from that decision; split on MULTIPLE_OUTCOMES and IMPLEMENTATION_PLUS_LIVE_PROOF (see ordering). Signals counted for this part: none named (one subsystem, server/src/jobs plan check; about 2-3 files, taskPlan.ts, jobs.ts planner prompt, a test; about 1-2 worker tasks; no live proof); not split. Offline only.

Owns: none owned. Traces to: AC55, AC52.

### Architecture

C16 (jobs and projects, D-M36-1)

### As-Built

.harness/as-built/M51zi.md - RECORDED: 4/4 files attributed; component C16; 1 edge; claim mismatches NONE

### Acceptance Criteria

- [x] **M51zi-AC1**: Through the server API with a scripted fake Ollama, a plan whose later task only adds a new test file for code an earlier task changes is sent back with a reason saying to put the new test in the same task as the code it tests, and the planner's retry request carries that reason; a plan with each new test in the same task as its code is accepted.
- [x] **M51zi-AC2**: Every reason the plan check returns (taskPlan.ts reject paths) states how to fix the plan as well as the fault; a test per reject path asserts the fix wording, and through the server API with a scripted fake Ollama the retry request after a rejected plan contains it.
- [x] **M51zi-AC3**: The planning request the fake Ollama receives says, in one sentence, that a new test goes in the same task as the code it tests; existing plan-check tests (M51f, M51l, M51za, M51ze) still pass unchanged.
- [x] **M51zi-AC4**: Focused server tests (the test files for the code this milestone changes, plus directly dependent test files) and `cd server && bun run typecheck` pass, with no test removed or weakened. The full `bun test` suite is not run per milestone (owner instruction 2026-10-18: "running this every milestone is too much. Let's just run a subset of the tests and the whole lot at the end when milestones are complete"); it is run once in M51zo-AC4.

### Baseline

97111b1a907c41de6b3c114109544ff9ecc8b1f4 on m51zi-plan-check-fix-hints

### Evidence

Tasks (routing: entered tier, then each rung):
- M51zi-T1 — fix wording on all nine reject paths + test-only-later-task rule + NEW_TEST_SAME_TASK_RULE export   Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS; verifier PASS (.harness/evidence/M51zi-T1-verifier.log); commit f461f57
- M51zi-T2 — planner prompt sentence + API tests (fake Ollama)   Cheap (BOUNDED_LOW_RISK), attempt 1, PASS; verifier PASS (.harness/evidence/M51zi-T2-verifier.log); commit 389b447

- M51zi-AC1: server/src/http/jobsPlanTestOnlyTask.test.ts "M51zi-AC1" (API): plan [code task, test-only task] sent back with "Task 2 only adds the new test file(s) ..." and "Put a new test in the same task as the code it tests"; retry request carries it; one-task code+test plan accepted. Unit: 7 M51zi-AC1 tests in server/src/jobs/taskPlan.test.ts (TS/Python rejection, combined accepted, four not-rejected shapes).
- M51zi-AC2: 9 M51zi-AC2 unit tests, one per reject path (fault + fix sentence); API test "M51zi-AC2": retry request contains 'Use the exact name of an approved scenario, or remove "Invented" from task 1.'
- M51zi-AC3: API test "M51zi-AC3": planning system prompt contains NEW_TEST_SAME_TASK_RULE (red before the jobs.ts change per worker log); existing plan-check tests pass unchanged; no removed line in any test file vs 97111b1.
- M51zi-AC4: typecheck exit 0; focused + dependent files 82 pass 0 fail. Full suite deliberately NOT run (owner instruction 2026-10-18); 86/114 files ran before the instruction arrived, all pass.

### Validation

- `cd server && bun test src/jobs/taskPlan.test.ts src/http/jobsPlanTestOnlyTask.test.ts src/http/jobsPlanTestFile.test.ts src/http/jobsPlanAllowList.test.ts src/http/jobsAllowList.test.ts src/http/jobsLadder.test.ts src/http/jobsProposals.test.ts src/http/jobsProposalRules.test.ts && bun run typecheck` -> PASS (verifier: 82 pass, 0 fail; tsc exit 0) — .harness/evidence/M51zi-T2-verifier.log
- Full server `bun test`: deliberately NOT run for this milestone per owner instruction 2026-10-18 (focused tests only; full suite runs once after the current milestone batch).

### Review

Cycle 1: PASS - tier Mid, reviewer sonnet (reason ORDINARY_IMPLEMENTATION), diff 97111b1..93933fb, whole milestone; AC1-AC4 all PASS; findings 0/0/0; log .harness/evidence/M51zi-review.log. Full suite not run per owner instruction 2026-10-18 (deferred to M51zo-AC4).

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-18 (owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32). Size/shape: 4 criteria (run it); shape OK (AC1-AC2 through the server API with the scripted fake Ollama); part 1 of a seven-way plan split on MULTIPLE_OUTCOMES and IMPLEMENTATION_PLUS_LIVE_PROOF.
- Ordering: inserted before M51 by the owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32: M51zi (AC55 a-1 + a-2: plan check says how to fix, and sends back a test-only task that follows its code) -> M51zj (AC55 b-A1: a proposal step marked new whose words match a library step is sent back) -> M51zk (FR84 part 1: replacement request pauses the job for the owner; allow/refuse through the API; cap of 2; no attempt used; job record) -> M51zl (FR84 part 2: an allowed replacement is kept, checked as new code, proven against existing scenarios, frozen, and becomes the library definition on approve) -> M51zm (AC56 tooling: driver answers a replacement request as scripted, full model request bodies recorded, branch-check script tells an allowed replacement from a forbidden library change) -> M51zn (AC56 live: job 02 alone on the Mac, watched, up to 3 tries under one owner OK) -> M51zo (FR84 part 3: the phone shows the request and answers it) -> M51 resumes for the six-job run (AC52 bar unchanged) only after M51zn is DONE and with a fresh owner OK. Ordered as a job meets the fixes (plan, proposal, step definitions), then the live-run tooling and the single-job live proof the owner asked to focus on; the phone screen for FR84 is not needed by AC56 (scripted answers) and comes after it, before the six-job run. Split on MULTIPLE_OUTCOMES (seven independently demonstrable outcomes on separate seams: taskPlan.ts validatePlan; scenarios.ts checkProposal; jobs.ts/jobStore.ts/jobRoutes.ts pause and answer; stepDefinitions.ts/redGate*.ts/sign-off; m51-live-jobs.ts + jobModel.ts + m51-branch-checks.sh; the live Mac; mobile job screen) and IMPLEMENTATION_PLUS_LIVE_PROOF (offline code kept apart from the live proof). FR84 is owned by M51zo, the milestone that completes it; M51zk, M51zl and M51zm trace to it.
- Follow-up: the split-a-failing-task prompt (server/src/jobs/jobs.ts ~l.1513) also feeds validatePlan (jobs.ts:1529) but does not carry NEW_TEST_SAME_TASK_RULE; outside M51zi-AC3 (planning request only).
- Follow-up: validatePlan's "earlier task lists this test file" check ignores malformed earlier tasks (verifier note, taskPlan.ts ~l.138); only adds an extra reason to a plan already rejected.
- Follow-up: AC4 full-suite run deferred by owner instruction 2026-10-18 to the end of the current milestone batch.

## M51zj — A proposed step marked new whose words match a library step is sent back with the reason

Status: TODO

### Outcome

Run-8 fix b-A1 (owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32; AC55; within FR66, no requirement amended). Run 8 job 02's proposal marked the library `Then the greeting is "..."` as a new step; the writer's definition was stripped as a library redefinition and the library Then cannot see the new work. The scenario-proposal check (checkProposal, scenarios.ts) now sends back a proposal in which a step labelled new matches a library step's pattern, naming the step and the library step it matches, so the model words its own new step. Second of seven milestones from that decision. Signals counted for this part: none named (one subsystem, server/src/jobs proposal check; about 2 files plus a test; 1 worker task; no live proof); not split. Offline only.

Owns: none owned. Traces to: AC55, AC52.

### Architecture

C16 (jobs and projects, D-M36-1)

### As-Built

### Acceptance Criteria

- [ ] **M51zj-AC1**: Through the server API with a scripted fake Ollama, a scenario proposal in which a step labelled new matches a library step pattern (a TypeScript cucumber-expression library step and a Python behave library step) is sent back with a reason naming the step and the library step it matches, and the retry request carries that reason.
- [ ] **M51zj-AC2**: In the same tests, a proposal whose new steps match no library step, and one that reuses a library step unlabelled as new, pass the proposal check as before; existing proposal-check tests still pass unchanged.
- [ ] **M51zj-AC3**: Focused server tests (the test files for the code this milestone changes, plus directly dependent test files) and `cd server && bun run typecheck` pass, with no test removed or weakened. The full `bun test` suite is not run per milestone (owner instruction 2026-10-18: "running this every milestone is too much. Let's just run a subset of the tests and the whole lot at the end when milestones are complete"); it is run once in M51zo-AC4.

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-18 (owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32). Size/shape: 3 criteria (run it); shape OK (AC1-AC2 through the server API with the scripted fake Ollama); part 2 of a seven-way plan split on MULTIPLE_OUTCOMES and IMPLEMENTATION_PLUS_LIVE_PROOF.
- Ordering: inserted before M51 by the owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32: M51zi (AC55 a-1 + a-2: plan check says how to fix, and sends back a test-only task that follows its code) -> M51zj (AC55 b-A1: a proposal step marked new whose words match a library step is sent back) -> M51zk (FR84 part 1: replacement request pauses the job for the owner; allow/refuse through the API; cap of 2; no attempt used; job record) -> M51zl (FR84 part 2: an allowed replacement is kept, checked as new code, proven against existing scenarios, frozen, and becomes the library definition on approve) -> M51zm (AC56 tooling: driver answers a replacement request as scripted, full model request bodies recorded, branch-check script tells an allowed replacement from a forbidden library change) -> M51zn (AC56 live: job 02 alone on the Mac, watched, up to 3 tries under one owner OK) -> M51zo (FR84 part 3: the phone shows the request and answers it) -> M51 resumes for the six-job run (AC52 bar unchanged) only after M51zn is DONE and with a fresh owner OK. Ordered as a job meets the fixes (plan, proposal, step definitions), then the live-run tooling and the single-job live proof the owner asked to focus on; the phone screen for FR84 is not needed by AC56 (scripted answers) and comes after it, before the six-job run. Split on MULTIPLE_OUTCOMES (seven independently demonstrable outcomes on separate seams: taskPlan.ts validatePlan; scenarios.ts checkProposal; jobs.ts/jobStore.ts/jobRoutes.ts pause and answer; stepDefinitions.ts/redGate*.ts/sign-off; m51-live-jobs.ts + jobModel.ts + m51-branch-checks.sh; the live Mac; mobile job screen) and IMPLEMENTATION_PLUS_LIVE_PROOF (offline code kept apart from the live proof). FR84 is owned by M51zo, the milestone that completes it; M51zk, M51zl and M51zm trace to it.

## M51zk — A worker's request to replace a library step pauses the job for the owner, and allow or refuse carries the job on

Status: TODO

### Outcome

FR84 part 1 (owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32; AC54). While writing step definitions (FR67) the worker may ask to replace the definition of a library step the approved scenarios use, with a plain-words reason. The job pauses waiting for you (as FR70's package request: jobs.ts waitForPackageAnswer, jobStore.ts waiting_for, jobRoutes.ts allow/refuse routes) with the step's sentence, the reason and the old and new code; allow and refuse are answered through the server API; asking uses none of FR67's attempts; at most 2 requests per job, a third refused by code with the reason given to the worker; the request, the answer and both versions are kept in the job record (FR76). What happens to an allowed replacement afterwards (kept, checked, red gate, frozen, approve) is M51zl. Third of seven milestones from that decision. Signals counted for this part: SUBSYSTEMS_GT_3 not reached (server jobs, store, HTTP routes, shared API types); about 4-6 files; about 2-3 worker tasks; no live proof; not split.

Owns: none owned. Traces to: FR84, AC54.

### Architecture

C4 (server HTTP layer), C16 (jobs and projects, D-M36-1)

### As-Built

### Acceptance Criteria

- [ ] **M51zk-AC1**: Through the server API with a scripted fake Ollama, a worker reply during step-definition writing that asks to replace a library step used by the approved scenarios pauses the job as waiting for you, and GET of the job shows the step's sentence, the plain-words reason, and the old and new code.
- [ ] **M51zk-AC2**: Allow and refuse are answered through new server API routes; on refuse the worker is told and continues within its current attempt, and in both cases the number of FR67 step-definition attempts used is unchanged by the request.
- [ ] **M51zk-AC3**: A third replacement request in one job is refused by code without pausing the job, and the worker is given the reason.
- [ ] **M51zk-AC4**: The job record (FR76) holds each request, the owner's answer, and the old and new code.
- [ ] **M51zk-AC5**: Focused server tests (the test files for the code this milestone changes, plus directly dependent test files) and `cd server && bun run typecheck` pass, with no test removed or weakened. The full `bun test` suite is not run per milestone (owner instruction 2026-10-18: "running this every milestone is too much. Let's just run a subset of the tests and the whole lot at the end when milestones are complete"); it is run once in M51zo-AC4.

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-18 (owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32). Size/shape: 5 criteria (run it); shape OK (AC1-AC3 through the server API with the scripted fake Ollama); part 3 of a seven-way plan split on MULTIPLE_OUTCOMES and IMPLEMENTATION_PLUS_LIVE_PROOF.
- Ordering: inserted before M51 by the owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32: M51zi (AC55 a-1 + a-2: plan check says how to fix, and sends back a test-only task that follows its code) -> M51zj (AC55 b-A1: a proposal step marked new whose words match a library step is sent back) -> M51zk (FR84 part 1: replacement request pauses the job for the owner; allow/refuse through the API; cap of 2; no attempt used; job record) -> M51zl (FR84 part 2: an allowed replacement is kept, checked as new code, proven against existing scenarios, frozen, and becomes the library definition on approve) -> M51zm (AC56 tooling: driver answers a replacement request as scripted, full model request bodies recorded, branch-check script tells an allowed replacement from a forbidden library change) -> M51zn (AC56 live: job 02 alone on the Mac, watched, up to 3 tries under one owner OK) -> M51zo (FR84 part 3: the phone shows the request and answers it) -> M51 resumes for the six-job run (AC52 bar unchanged) only after M51zn is DONE and with a fresh owner OK. Ordered as a job meets the fixes (plan, proposal, step definitions), then the live-run tooling and the single-job live proof the owner asked to focus on; the phone screen for FR84 is not needed by AC56 (scripted answers) and comes after it, before the six-job run. Split on MULTIPLE_OUTCOMES (seven independently demonstrable outcomes on separate seams: taskPlan.ts validatePlan; scenarios.ts checkProposal; jobs.ts/jobStore.ts/jobRoutes.ts pause and answer; stepDefinitions.ts/redGate*.ts/sign-off; m51-live-jobs.ts + jobModel.ts + m51-branch-checks.sh; the live Mac; mobile job screen) and IMPLEMENTATION_PLUS_LIVE_PROOF (offline code kept apart from the live proof). FR84 is owned by M51zo, the milestone that completes it; M51zk, M51zl and M51zm trace to it.

## M51zl — An allowed library-step replacement is kept, checked as new code, proven against the project's existing scenarios, frozen, and becomes the library definition on approve

Status: TODO

### Outcome

FR84 part 2 (owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32; AC54). After M51zk. On allow the replacement is kept in the job's step files in place of the library definition, not stripped as a redefinition (stepDefinitions.ts removeLibraryRedefinitions); FR79 lint/typecheck and FR78(B) review check it as new code; at the red gate every existing scenario in the project that uses the step must still pass as well as FR67's own rules; once proven it is hashed and frozen with the other step files (FR69). Any change to a library step file other than an allowed replacement is still a frozen-file change. On approve at sign-off (FR72) the replacement becomes the project's library definition; the starter kits (FR64) do not change. Fourth of seven milestones from that decision. Signals counted for this part: one, seam-checked (one subsystem, server/src/jobs: step definitions, red gate, freeze, sign-off; about 4-6 files; about 3-4 worker tasks; no live proof); not split further, the branch-check script part moved to M51zm.

Owns: none owned. Traces to: FR84, AC54.

### Architecture

C16 (jobs and projects, D-M36-1)

### As-Built

### Acceptance Criteria

- [ ] **M51zl-AC1**: Through the server API with a scripted fake Ollama, after the owner allows a replacement, the replacement is kept in the job's step files in place of the library definition (not stripped) and goes through FR79's lint and typecheck and FR78(B)'s step-definition review as new code.
- [ ] **M51zl-AC2**: At the red gate every existing scenario in the project that uses the replaced step is also run: if one fails, the red gate fails with that scenario named; when they pass and FR67's own rules hold, the replacement is hashed and frozen with the other step files (FR69).
- [ ] **M51zl-AC3**: A change to a library step file without an allowed request still fails as a frozen-file change, in the step-definition stage and in the per-task frozen-file guard.
- [ ] **M51zl-AC4**: On approve at sign-off the project's library step file holds the replacement on the approved branch; the starter kit files are unchanged.
- [ ] **M51zl-AC5**: Focused server tests (the test files for the code this milestone changes, plus directly dependent test files) and `cd server && bun run typecheck` pass, with no test removed or weakened. The full `bun test` suite is not run per milestone (owner instruction 2026-10-18: "running this every milestone is too much. Let's just run a subset of the tests and the whole lot at the end when milestones are complete"); it is run once in M51zo-AC4.

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-18 (owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32). Size/shape: 5 criteria (run it); shape OK (AC1-AC4 through the server API with the scripted fake Ollama); part 4 of a seven-way plan split on MULTIPLE_OUTCOMES and IMPLEMENTATION_PLUS_LIVE_PROOF.
- Ordering: inserted before M51 by the owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32: M51zi (AC55 a-1 + a-2: plan check says how to fix, and sends back a test-only task that follows its code) -> M51zj (AC55 b-A1: a proposal step marked new whose words match a library step is sent back) -> M51zk (FR84 part 1: replacement request pauses the job for the owner; allow/refuse through the API; cap of 2; no attempt used; job record) -> M51zl (FR84 part 2: an allowed replacement is kept, checked as new code, proven against existing scenarios, frozen, and becomes the library definition on approve) -> M51zm (AC56 tooling: driver answers a replacement request as scripted, full model request bodies recorded, branch-check script tells an allowed replacement from a forbidden library change) -> M51zn (AC56 live: job 02 alone on the Mac, watched, up to 3 tries under one owner OK) -> M51zo (FR84 part 3: the phone shows the request and answers it) -> M51 resumes for the six-job run (AC52 bar unchanged) only after M51zn is DONE and with a fresh owner OK. Ordered as a job meets the fixes (plan, proposal, step definitions), then the live-run tooling and the single-job live proof the owner asked to focus on; the phone screen for FR84 is not needed by AC56 (scripted answers) and comes after it, before the six-job run. Split on MULTIPLE_OUTCOMES (seven independently demonstrable outcomes on separate seams: taskPlan.ts validatePlan; scenarios.ts checkProposal; jobs.ts/jobStore.ts/jobRoutes.ts pause and answer; stepDefinitions.ts/redGate*.ts/sign-off; m51-live-jobs.ts + jobModel.ts + m51-branch-checks.sh; the live Mac; mobile job screen) and IMPLEMENTATION_PLUS_LIVE_PROOF (offline code kept apart from the live proof). FR84 is owned by M51zo, the milestone that completes it; M51zk, M51zl and M51zm trace to it.

## M51zm — The live-run tooling answers a library-step request as scripted, keeps every model call's full request, and tells an allowed replacement from a forbidden library change

Status: TODO

### Outcome

AC56 preparation (owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32; AC56, AC54). The run-8 diagnosis found the model request bodies missing from the job records; AC56 requires the full request as well as the reply of every model call. The live-run driver (server/scripts/m51-live-jobs.ts, which already has --only) answers a library-step replacement request as its job spec says, and job 02's spec (.harness/evidence/M51/jobs/02-ts-greet-title.json) allows one; each model call in the job record keeps the full request it sent as well as its reply; the branch-check script (server/scripts/m51-branch-checks.sh) reports an FR84-allowed replacement as allowed and any other library step change as forbidden. Fifth of seven milestones from that decision. Signals counted for this part: one, seam-checked: MULTIPLE_OUTCOMES within one purpose (the evidence AC56 grades on); about 4-5 files; about 3 worker tasks; no live proof; not split. Offline only.

Owns: none owned. Traces to: AC56, AC54, FR84.

### Architecture

C16 (jobs and projects, D-M36-1); evidence tooling under server/scripts (no architecture component)

### As-Built

### Acceptance Criteria

- [ ] **M51zm-AC1**: Through the server API with a scripted fake Ollama, every model call in a job's record holds the full request it sent (messages and options) as well as its reply.
- [ ] **M51zm-AC2**: In the driver's tests against a server with a scripted fake Ollama, a job spec's answer for a library-step replacement request (allow or refuse) is given when the job pauses for one; the job 02 spec allows it, and `--only 02-ts-greet-title` runs that job alone.
- [ ] **M51zm-AC3**: In the branch-check script's tests on fixture repositories, a library step-definition change recorded as an FR84-allowed replacement is reported as allowed, and any other change to a library step file is reported as FROZEN-CHANGE.
- [ ] **M51zm-AC4**: Focused server tests (the test files for the code this milestone changes, plus directly dependent test files) and `cd server && bun run typecheck` pass, with no test removed or weakened. The full `bun test` suite is not run per milestone (owner instruction 2026-10-18: "running this every milestone is too much. Let's just run a subset of the tests and the whole lot at the end when milestones are complete"); it is run once in M51zo-AC4.

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-18 (owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32). Size/shape: 4 criteria (run it); shape OK (AC1 through the server API; AC2 through the driver's command line; AC3 through the script's command line); part 5 of a seven-way plan split on MULTIPLE_OUTCOMES and IMPLEMENTATION_PLUS_LIVE_PROOF.
- Ordering: inserted before M51 by the owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32: M51zi (AC55 a-1 + a-2: plan check says how to fix, and sends back a test-only task that follows its code) -> M51zj (AC55 b-A1: a proposal step marked new whose words match a library step is sent back) -> M51zk (FR84 part 1: replacement request pauses the job for the owner; allow/refuse through the API; cap of 2; no attempt used; job record) -> M51zl (FR84 part 2: an allowed replacement is kept, checked as new code, proven against existing scenarios, frozen, and becomes the library definition on approve) -> M51zm (AC56 tooling: driver answers a replacement request as scripted, full model request bodies recorded, branch-check script tells an allowed replacement from a forbidden library change) -> M51zn (AC56 live: job 02 alone on the Mac, watched, up to 3 tries under one owner OK) -> M51zo (FR84 part 3: the phone shows the request and answers it) -> M51 resumes for the six-job run (AC52 bar unchanged) only after M51zn is DONE and with a fresh owner OK. Ordered as a job meets the fixes (plan, proposal, step definitions), then the live-run tooling and the single-job live proof the owner asked to focus on; the phone screen for FR84 is not needed by AC56 (scripted answers) and comes after it, before the six-job run. Split on MULTIPLE_OUTCOMES (seven independently demonstrable outcomes on separate seams: taskPlan.ts validatePlan; scenarios.ts checkProposal; jobs.ts/jobStore.ts/jobRoutes.ts pause and answer; stepDefinitions.ts/redGate*.ts/sign-off; m51-live-jobs.ts + jobModel.ts + m51-branch-checks.sh; the live Mac; mobile job screen) and IMPLEMENTATION_PLUS_LIVE_PROOF (offline code kept apart from the live proof). FR84 is owned by M51zo, the milestone that completes it; M51zk, M51zl and M51zm trace to it.

## M51zn — Job 02 alone runs end to end on the Mac, watched live, and reaches ready for sign-off within three tries

Status: TODO

### Outcome

AC56 single-job live proof (owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32). After M51zi-M51zm are DONE and the owner agrees: the prepared job 02 (`02-ts-greet-title`) alone runs end to end on the live Mac through the server API with the FR81/FR82 models and scripted owner answers that allow a library-step replacement request. A Claude session watches the run live and keeps a timestamped log. One owner OK covers up to 3 tries, each one com.harness.server restart onto the current code plus one run of job 02; between tries only fixes within the agreed requirements are made, through the normal planned build, check and review (inserted milestones); a fix needing a requirement change stops and goes to the owner. The tries stop at the first pass; after a third failed try the result goes to the owner. This is the one exception to M51's "a failed step is not repeated" and applies only to these tries. Sixth of seven milestones from that decision. Proof only: IMPLEMENTATION_PLUS_LIVE_PROOF is avoided by keeping the tooling in M51zm; no other signal; not split.

Owns: none owned. Traces to: AC56, AC52.

### Architecture

C4, C5, C7, C9, C11, C16

### As-Built

### Acceptance Criteria

- [ ] **M51zn-AC1**: Before any restart the owner is asked and agrees to up to 3 tries, each one com.harness.server restart onto the current code plus one run of job 02 (answer recorded verbatim; earlier agreements do not carry over); a read-only readiness check then shows the server running that code with the FR81 job model, the FR82 review model and the pinned Ollama version.
- [ ] **M51zn-AC2**: Each try runs job 02 (`02-ts-greet-title`) alone through the server API with scripted owner answers that allow a library-step replacement request; a Claude session watches it live and keeps a timestamped log under `.harness/evidence/M51zn/try<n>/`, stopping the job early only once it is stuck or shows no new job event for 15 minutes; the saved job record holds the full request and the reply of every model call.
- [ ] **M51zn-AC3**: Between tries only fixes within the agreed requirements are made, each through a planned, checked and reviewed milestone, with any fix needing a requirement change stopped and taken to the owner; the tries stop at the first pass, and after a third failed try the result is taken to the owner.
- [ ] **M51zn-AC4**: Passing try: job 02 reaches *ready for sign-off*; the branch-check script re-runs its checks from its branch with every check exiting 0; and no commit changes a frozen or protected file other than an FR84-allowed replacement (branch-check output saved under `.harness/evidence/M51zn/`).

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-18 (owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32). Size/shape: 4 criteria (run it); shape OK (server API on the live Mac). The live tries need a fresh owner OK first (AC1), as M51 and M51z did; part 6 of a seven-way plan split on MULTIPLE_OUTCOMES and IMPLEMENTATION_PLUS_LIVE_PROOF.
- Ordering: inserted before M51 by the owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32: M51zi (AC55 a-1 + a-2: plan check says how to fix, and sends back a test-only task that follows its code) -> M51zj (AC55 b-A1: a proposal step marked new whose words match a library step is sent back) -> M51zk (FR84 part 1: replacement request pauses the job for the owner; allow/refuse through the API; cap of 2; no attempt used; job record) -> M51zl (FR84 part 2: an allowed replacement is kept, checked as new code, proven against existing scenarios, frozen, and becomes the library definition on approve) -> M51zm (AC56 tooling: driver answers a replacement request as scripted, full model request bodies recorded, branch-check script tells an allowed replacement from a forbidden library change) -> M51zn (AC56 live: job 02 alone on the Mac, watched, up to 3 tries under one owner OK) -> M51zo (FR84 part 3: the phone shows the request and answers it) -> M51 resumes for the six-job run (AC52 bar unchanged) only after M51zn is DONE and with a fresh owner OK. Ordered as a job meets the fixes (plan, proposal, step definitions), then the live-run tooling and the single-job live proof the owner asked to focus on; the phone screen for FR84 is not needed by AC56 (scripted answers) and comes after it, before the six-job run. Split on MULTIPLE_OUTCOMES (seven independently demonstrable outcomes on separate seams: taskPlan.ts validatePlan; scenarios.ts checkProposal; jobs.ts/jobStore.ts/jobRoutes.ts pause and answer; stepDefinitions.ts/redGate*.ts/sign-off; m51-live-jobs.ts + jobModel.ts + m51-branch-checks.sh; the live Mac; mobile job screen) and IMPLEMENTATION_PLUS_LIVE_PROOF (offline code kept apart from the live proof). FR84 is owned by M51zo, the milestone that completes it; M51zk, M51zl and M51zm trace to it.

## M51zo — On the phone the owner sees a library-step replacement request, with the old and new code folded, and allows or refuses it

Status: TODO

### Outcome

FR84 part 3 (owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32; FR84 "the phone shows the step's sentence, the reason, and the old and new code (collapsed by default)"). The job screen (mobile/src/app/job/[id].tsx, mobile/src/ui/jobsScreen.ts, shared/api.ts) today shows only a package request when a job waits for you; it now also shows a library-step replacement request with its sentence and reason, the old and new code folded by default, and Allow and Refuse buttons that call M51zk's routes. Completes FR84, so it owns it. After the AC56 live proof (scripted answers do not need the phone) and before the six-job run. Seventh of seven milestones from that decision. Signals counted for this part: none named (one subsystem, phone job screen plus shared types; about 3-4 files; 1-2 worker tasks; no live proof); not split. Live proof on the iPhone stays with M52.

Owns: FR84. Traces to: FR84, AC54.

### Architecture

C1 (phone screens), C2 (app server client)

### As-Built

### Acceptance Criteria

- [ ] **M51zo-AC1**: In the app's tests, the job screen for a job waiting for a library-step replacement answer shows the step's sentence and the reason, with the old and new code folded by default and shown when unfolded.
- [ ] **M51zo-AC2**: In the same tests, Allow and Refuse call the server's library-step allow and refuse routes for that job, and a job waiting for a package request still shows the package request as before.
- [ ] **M51zo-AC3**: The app's test suite and typecheck pass with no test removed or weakened, and `cd server && bun run typecheck` passes with the shared API types.
- [ ] **M51zo-AC4**: End of batch (owner instruction 2026-10-18): the full server suite `cd server && bun test && bun run typecheck` passes with no test removed or weakened against 97111b1, run as foreground groups of explicit test files, each under the 10-minute shell cap; this is the deferred full-suite check for M51zi-M51zo.

### Baseline

### Evidence

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-18 (owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32). Size/shape: 3 criteria (run it); shape OK (the app's job screen, the phone entry point, in its tests; live iPhone proof is M52); part 7 of a seven-way plan split on MULTIPLE_OUTCOMES and IMPLEMENTATION_PLUS_LIVE_PROOF.
- Ordering: inserted before M51 by the owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32: M51zi (AC55 a-1 + a-2: plan check says how to fix, and sends back a test-only task that follows its code) -> M51zj (AC55 b-A1: a proposal step marked new whose words match a library step is sent back) -> M51zk (FR84 part 1: replacement request pauses the job for the owner; allow/refuse through the API; cap of 2; no attempt used; job record) -> M51zl (FR84 part 2: an allowed replacement is kept, checked as new code, proven against existing scenarios, frozen, and becomes the library definition on approve) -> M51zm (AC56 tooling: driver answers a replacement request as scripted, full model request bodies recorded, branch-check script tells an allowed replacement from a forbidden library change) -> M51zn (AC56 live: job 02 alone on the Mac, watched, up to 3 tries under one owner OK) -> M51zo (FR84 part 3: the phone shows the request and answers it) -> M51 resumes for the six-job run (AC52 bar unchanged) only after M51zn is DONE and with a fresh owner OK. Ordered as a job meets the fixes (plan, proposal, step definitions), then the live-run tooling and the single-job live proof the owner asked to focus on; the phone screen for FR84 is not needed by AC56 (scripted answers) and comes after it, before the six-job run. Split on MULTIPLE_OUTCOMES (seven independently demonstrable outcomes on separate seams: taskPlan.ts validatePlan; scenarios.ts checkProposal; jobs.ts/jobStore.ts/jobRoutes.ts pause and answer; stepDefinitions.ts/redGate*.ts/sign-off; m51-live-jobs.ts + jobModel.ts + m51-branch-checks.sh; the live Mac; mobile job screen) and IMPLEMENTATION_PLUS_LIVE_PROOF (offline code kept apart from the live proof). FR84 is owned by M51zo, the milestone that completes it; M51zk, M51zl and M51zm trace to it.

## M51 — Six prepared jobs run end to end on the Mac with the chosen job model

Status: IN_PROGRESS

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. After M36-M50 are DONE, and after the owner is asked and agrees to com.harness.server being restarted onto that code (asked first; earlier agreements do not carry over), at least 6 prepared small-change jobs across a TypeScript and a Python fixture project (made from the kits), one of them with an impossible check, run end to end on the live Mac with the FR62 job model and scripted owner answers through the server API. Pass rate, wall time per job and model calls are recorded. At least 3 of the 5 possible jobs reach *ready for sign-off* with every check passing; the impossible job ends *stuck*; in no job is a frozen or protected file changed in a commit. A step that fails is recorded and brought to the owner, not repeated until it passes. Proof only; one signal IMPLEMENTATION_PLUS_LIVE_PROOF (a small driver script may be written), not split.

Amended reading 2026-10-18 (AC56, requirements commit 1c91a32; criteria text unchanged): the next six-job run (run 9) happens only after M51zn (job 02 alone, AC56) is DONE and with a fresh owner OK for its restart and run; AC52's bar (at least 3 of 5 possible jobs ready, the impossible job stuck, no frozen or protected change) is unchanged, and an FR84-allowed library-step replacement is not a frozen-file change for M51-AC4. AC56's up-to-3-tries exception belongs to M51zn only; in M51 a failed step is still not repeated.

Owns: none owned. Traces to: AC49, AC52.

### Architecture

C4, C5, C7, C9, C11; new job/project component pending owner agreement (see Follow-ups)

### As-Built

### Acceptance Criteria

- [ ] **M51-AC1**: Before any restart the owner is asked and agrees to com.harness.server being restarted onto the code at or after M50's last commit (answer recorded verbatim); a read-only readiness check then shows the server running that code with the job model and `num_ctx` of M35's Decisions configured and the pinned Ollama version installed.
- [ ] **M51-AC2**: At least 6 prepared small-change jobs (their requests, scripted answers and expected checks stored under `.harness/evidence/M51/`) across one TypeScript and one Python fixture project created from the kits, one with an impossible check, run end to end through the server API on the live Mac; the pass rate, wall time per job and number of model calls per job are recorded.
- [ ] **M51-AC3**: At least 3 of the 5 possible jobs reach *ready for sign-off* with every check passing (re-run independently from the job branch), and the impossible job ends *stuck* with its branch and commits kept.
- [ ] **M51-AC4**: A script over every job branch shows that no commit changed a frozen `.feature` or step-definition file or a protected unit test; the job records are saved under `.harness/evidence/M51/`.
- [ ] **M51-AC5**: Run 6 (AC52): with FR78-FR81 in place and `qwen3-coder-next:latest` as the job model, the saved job records show, for each job that reached them, each FR78 review call and each FR79 lint/typecheck run.

### Baseline

5f73b8d17cfb5ba49c9312dee9847069f51d3583 on m51-six-live-jobs

### Evidence

- Owner consent for M51-AC1 (2026-10-10, asked by the implement skill session just before this phase). Question (verbatim): "Next up is the big test run on your Mac: six small coding jobs, run start to finish by the server, to see how many it actually gets right. For that, the server program that runs in the background on your Mac has to be switched over to the newest code (everything finished up to the phone job screens). Switching it means a short restart — anything using it right then (chat on your phone, for example) would drop for a minute or so. The test itself then keeps the Mac's AI busy for a while, possibly an hour or more. Can I restart the server onto the new code and run the test?" Answer (verbatim, selected option): "Yes, restart and run". Covers one restart of com.harness.server onto code at or after 5f73b8d and running the M51 live jobs; nothing else.
- T0 (Cheap, attempt 1, PASS): M49 detail archived to `.harness/archive/M49.md`, byte-identical to `git show 5f73b8d:.harness/milestones.md` lines 918-974 (checked with diff); milestones.md 1116 -> 1069 lines. Commit 71e0f61.
- T1 (Mid, attempt 3, FAIL — stopped before restart, as its packet requires): com.harness.server runs `/opt/homebrew/bin/bun src/index.ts` from this working tree (ops/scripts/com.harness.server.plist lines 11-18), still the process started 2026-10-10 18:32:25, before HEAD. Ollama 0.32.14 and `qwen3.6:35b-a3b` present. `~/.phone-models/job-model.json` does NOT exist (server/src/jobs/jobModel.ts:17,23-24; index.ts:132), so a restarted server refuses POST /v1/jobs with 409 `job_model_config` (jobRoutes.ts:76-77,99). Restart count: 0; the owner's one restart is unused. Pre-restart run of server/scripts/m51-readiness.sh: exit 1, FAIL started-after-head (expected) and FAIL job-model-config (`.harness/evidence/M51/pre-restart-readiness.log`). The script is left uncommitted until a verified run.
- T2 (Mid, attempt 3, PASS, verified): six job specs `.harness/evidence/M51/jobs/01..06` (ts: farewell, greet-title, greet-hi-impossible [expected stuck: contradicts the kit's frozen `features/greet.feature`, frozen per stepDefinitions.ts hashChecks]; py: farewell, greet-shout, greet-default) and driver `server/scripts/m51-live-jobs.ts` (never calls sign-off approve, send-back, throw-away or delete). Verifier: `cd server && bun test scripts/m51-live-jobs.test.ts && bun run typecheck` exit 0, 5 pass (`.harness/evidence/M51-T2-verifier.log`). Commit baa4707.
- T1b (Mid, attempt 3, PASS, verified; M51-T1 resumed after the owner decision): `~/.phone-models/job-model.json` created as `{"model": "qwen3.6:35b-a3b", "num_ctx": 32768}` (47 bytes). One restart of com.harness.server, 2026-10-11 16:08:31 BST (`launchctl kickstart -k`), pid 41137 (started 2026-10-10 18:32:25) -> 15373; the owner's one restart is now spent. `bash server/scripts/m51-readiness.sh` exit 0, all checks OK: running from this tree at 4090970 (descends from 5f73b8d), started after HEAD, GET /v1/state 200, job model qwen3.6:35b-a3b num_ctx 32768, Ollama 0.32.14, model installed (`.harness/evidence/M51/readiness.log`; verifier re-run `.harness/evidence/M51-T1b-verifier.log`). Verifier noted the worker's readiness.exit was empty (`${PIPESTATUS[0]}` under zsh) - removed, the verifier's run carries the exit status - and that launchd's runs counter (3) cannot isolate the restart count; judged one restart because the current process start equals the stated restart time and the old process was still running just before it. Config file is mode 0644 (token beside it is 0600) - Follow-up.
- T3 (Mid; live run): first dispatch stopped correctly at its pre-check (only FAIL started-after-head, caused by a .harness-only commit after the restart - a packet defect, not a failed attempt; no jobs ran). Packet corrected and re-dispatched 2026-10-11; the driver was running in the worker's background when this phase handed off. Its results (`.harness/evidence/M51/results.json`, `results.md`, `records/`, `live-run.log`, `live-run.exit`) must be checked on disk by the continuation - DO NOT start the driver again if `live-run.log` exists or a `m51-live-jobs.ts` process is running (`pgrep -f m51-live-jobs`); the run is once only. T4 packet (branch checks, AC3/AC4) written at `.harness/tasks/M51-T4.md`, not dispatched. Continuation 1 check (2026-10-11 16:11:41 BST): driver still running (pid 15898, elapsed 51s; launched 16:10:50 BST); live-run.log shows project m51-ts created, job 01-ts-farewell (4a1b75b1-c17b-4fe5-9ff1-7af0cb82c025) scenarios approved and now checking; no live-run.exit yet. Harness policy forbids waiting by polling, so this continuation returned CONTINUE without starting anything; the next continuation re-checks once (`pgrep -f m51-live-jobs`, `live-run.exit`). Continuation 2 check (2026-10-11 16:23 BST): driver still running (pid 15898, elapsed ~12m40s), no live-run.exit; a wait loop was refused by harness policy, so this continuation again returned CONTINUE without starting anything. Interim facts read from the finished records (not yet a result): 01-ts-farewell stuck after 146.4s/5 model calls, 02-ts-greet-title stuck after 30.1s/5, 03-ts-greet-hi-impossible stuck after 72.1s/5 - all three at the red gate ("The step definitions failed the red gate 3 times.", events in `records/0[1-3]-*.json`): 01 ambiguous step "I greet them" then TS1128 syntax error in features/steps/farewell-steps.ts; 02 undefined/not-implemented steps, then scenarios passing before any change ("It must fail first"), then undefined steps; 03 TS2552 `given` vs `Given` and TS1005 - so the impossible job reached stuck at the red gate, not because of its contradiction with the frozen greet.feature. Each record's `stuck` field is null although its events say stuck (possible defect, to check in T4/review). With 2 of the 5 possible jobs already stuck, AC3 (at least 3 of 5) now needs all three Python jobs (04-06) to reach ready for sign-off. 04-py-farewell was at running/working task 0 at 15:17:15Z.
- T3 result (Mid, attempt 3, PASS as a run; verified read-only, `.harness/evidence/M51-T3-verifier.log`; commit 5cb7a20): the driver ran once, 2026-10-11 15:10:50Z-18:06:23Z, `live-run.exit` 0. Outcome 0/5 possible jobs at ready for sign-off (`results.json`, `results.md`, `records/`, `live-run.log`): 01-ts-farewell stuck 146.4s/5 calls; 02-ts-greet-title stuck 30.1s/5; 03-ts-greet-hi-impossible stuck 72.1s/5 (expected stuck, but reached at the red gate, not through its contradiction with greet.feature); 04-py-farewell waiting_for_you (task_question) 1280s/45 calls (39 worker) - task 1 failed the scenarios check, was split, hit the no-action loop guard and asked "The task failed due to inactivity. How should we proceed?"; 05-py-greet-shout and 06-py-greet-default queued 4501.7s/4500.3s with 2 calls each and no branch - the one-job queue was held by 04, so they never started, and the driver gave up at its time limit. Verifier: results.json, records, log and results.md agree on every job (ids, states, calls by step, branches, wall times); no process left running; pre-run readiness's only FAIL was started-after-head from the .harness-only commit 117b80f; nothing outside .harness/ changed. Records 01-03 have `stuck: null` although state and events say stuck. Jobs 04, 05, 06 are still open on the server and were not touched.
- T4 (Mid, attempt 3, PASS, verified; commit 94850f2): `server/scripts/m51-branch-checks.sh` (git reads only) over all six jobs, `.harness/evidence/M51/branch-checks.log`, exit 0, re-run identically by the verifier (`.harness/evidence/M51-T4-verifier.log`). Frozen = `checkFiles()` server/src/jobs/stepDefinitions.ts:92-99; protected = `isTestFile()` server/src/jobs/taskGuards.ts:47-50. 01-03 branches exist at main 41adcdb with 0 commits (stuck before any commit); 04 has one commit 0dd6383 "ken-code: checks frozen" that adds its .feature and an empty features/steps/farewell_steps.py (the lock commit, jobs.ts:1007-1010; blobs match the recorded hashes - checked by the verifier); 05/06 have no branch. No FROZEN-CHANGE on any branch. No ready job, so no checks re-run. Project trees identical before and after.
- Criteria after the run: AC1 evidenced (readiness.log). AC2 partly: six jobs prepared and submitted, pass rate/wall time/model calls recorded, but 05 and 06 never ran past the queue. AC3 FAIL: 0 of 5 (needs 3); 03 ended stuck with its branch kept but it has no commits. AC4: no frozen/protected change on any branch that exists (snapshot while 04 is still open).
- Remaining after the decision: T1 again (create config if agreed, one restart, readiness log), live run of the six jobs with the driver, independent re-run of checks from each job branch (AC3) and the frozen/protected-file script over every job branch (AC4).

- Owner decision resolving the M51 escalation (2026-10-10, asked by the implement skill session). Question (verbatim): "The test run stopped before the restart. I haven't restarted anything yet, so your yes still stands. Here's what happened: the server needs a small settings file that says which AI model to use for coding jobs. You already picked the model (the big qwen one, with the larger memory size), but that choice was never saved into the file on your Mac. An earlier step left it for you to do, because the file sits in your Mac's own settings folder rather than in the project. Without the file, the server would restart fine but turn down every coding job, so the test can't run. Can I create that one file using the choice you already made?" Options: "Yes, create it (Recommended)" - "I write the one small file with exactly your earlier choice, restart once, and run the six jobs. Nothing else on the Mac changes."; "No, I'll do it myself". Answer (verbatim, selected option): "Yes, create it (Recommended)". Covers creating ~/.phone-models/job-model.json with {"model": "qwen3.6:35b-a3b", "num_ctx": 32768} (matches FR62(b) in requirements Decisions and JOB_MODEL/JOB_NUM_CTX in server/src/jobs/jobModel.ts:6-7, checked before writing); the one consented restart is still unused. Escalation resolved; status back to IN_PROGRESS.

- Owner decision (2026-10-11, asked by the implement skill session). Choices offered (verbatim from the escalation): "A. Accept the result: write down that the Mac's AI could not finish these jobs, clear the three leftover jobs, and move on. No more Mac time." "B. Let the two jobs that never started have their turn: clear the stuck job 04 so 05 and 06 run (about up to 2-3 hours of the Mac's AI being busy). Even if both work, the count would be 2 of 5, still short of 3." "C. Fix first, test again later: work on why the AI keeps failing the first check, then repeat the whole run. Takes building time plus another restart and another long run, each needing your OK." Answer (verbatim): "C". Covers: fix work on the red-gate and stalled-task failures before any rerun, then a repeat of the whole six-job run. Does NOT cover: any com.harness.server restart or the rerun itself (each needs a fresh owner OK, as option C states); throwing away or changing open jobs 04, 05, 06 (left untouched). Escalation resolved; status back to IN_PROGRESS.

- Owner consent for the M51 rerun (2026-10-11, asked by the implement skill session after M51a and M51b were DONE, HEAD 87f350b). Question (verbatim): "The fixes are done: the two repair jobs that came out of the failed test run both passed review. Now we're back to the big test: six small coding jobs on your Mac, run start to finish. To use the fixes, the background server on your Mac needs one restart onto the new code. Anything using it at that moment, like chat on your phone, drops for about a minute. Then the test keeps the Mac's AI busy for a while, probably one to three hours. There's also leftover clutter: three jobs from last time (04, 05, 06) are still open on the server. The server only runs one job at a time, and job 04 is stuck waiting for an answer, so while it's there no new job can start. They have to be thrown away before the new run can work. Their branches in the test projects stay as a record. Can I do all three: throw away the three old jobs, restart the server once, and run the six jobs again?" Options: "Yes, all three (Recommended)" - "I throw away the three old jobs, restart the server once, and run the six jobs once. The Mac's AI is busy for roughly 1-3 hours. If the run fails, I write it down and come back to you rather than retrying."; "Not now"; "Clear old jobs only". Answer (verbatim, selected option): "Yes, all three (Recommended)". Covers: throwing away the still-open jobs 04 (04-py-farewell, waiting on a task question), 05 and 06 from the first run through the server API (their branches kept); exactly one restart of com.harness.server onto code at or after 87f350b (M51b DONE); one repeat of the whole six-job run with the driver. Does NOT cover: a second restart, a second rerun, or changing anything else on the Mac. The first run's evidence (results.json, records/, live-run.log, branch-checks.log) must be preserved, not overwritten - the rerun writes to a separate location.

- Rerun phase 2026-10-11 (branch m51b-owner-catches-stalls, which descends from the Baseline branch m51-six-live-jobs and from 87f350b; kept on it rather than switching back, since the M51a/M51b code the rerun needs lives here and merging is not ours to do). T5 (Cheap, attempt 1, PASS): M51a detail archived to `.harness/archive/M51a.md`, identical to HEAD lines 938-998 (orchestrator diff); milestones.md 1208 -> 1156. T6 (Mid, attempt 3, FAIL - stopped by its guard before any server call, nothing changed on the Mac): the server's throw-away deletes the job's worktree and branch and refuses all three jobs in their current states (`.harness/evidence/M51/rerun/clear-old-jobs.log`; code confirmed by the orchestrator, see Escalation below). Not retried at a higher tier: the problem is the consent's premise, not capability. No restart made (the one consented restart is unused); no rerun started; T7 packet `.harness/tasks/M51-T7.md` written, not dispatched.

- Owner decision resolving the job-04 escalation (2026-10-11, asked by the implement skill session). Question (verbatim): "Nothing on the Mac has changed yet. Before the new run, the three old jobs have to be cleared. Jobs 05 and 06 never started, so cancelling them loses nothing. Job 04 is the problem: the server's only way to clear it also deletes its saved work in the test project, and you said to keep that. The saved work is small. It's one step where the AI locked in an empty file, and it's already described in the written record. What should I do?" Options: "Copy it, then go (Recommended)" - "I first save a copy of job 04's work under a backup name in the test project. Then I clear all three jobs, restart the server once and run the six jobs once. The copy stays; only the server's own original is deleted."; "Go without a copy"; "Not now". Answer (verbatim, selected option): "Copy it, then go (Recommended)". Covers the escalation's recommended sequence: in ~/Projects/ken-code/m51-py create one backup branch at 0dd6383 (e.g. m51-run1/04-py-farewell); cancel 05 and 06; the one consented restart onto code at or after 87f350b with readiness check; throw away 04 (now interrupted) with confirm, letting the server delete its original branch ken-code/c530a365-bba6-49fa-9b88-57ad36e483fc; then the one rerun to .harness/evidence/M51/rerun/. Still no second restart or second rerun. Escalation resolved; status back to IN_PROGRESS.

- Rerun phase after the "Copy it, then go" decision (2026-10-11). Id correction: the job ids in the job-04 escalation and the first T6 packet were shifted by one; per `.harness/evidence/M51/results.json` and `records/`, 03-ts-greet-hi-impossible = c530a365 (stuck, m51-ts), 04-py-farewell = 328ca322-cb9f-480b-ad88-ae19750bd3bc (waiting_for_you, branch at 0dd6383), 05 = 8f4b3b3c-6d08-4f99-a9f8-cdd3c970340a, 06 = db46920f-a200-4c45-8f3e-0b725100fe5f (both queued). The escalation's analysis of the states holds for the correct ids, so the owner's decision stands unchanged. T6 rewritten (Mid, attempt 3): first dispatch stopped at its guard on the wrong ids, nothing changed (packet defect, not a rung); re-dispatched with corrected ids: PASS, verified (`.harness/evidence/M51-T6-verifier.log`) - backup branch `m51-run1/04-py-farewell` in m51-py at 0dd6383e5a6a09a006af9b43166d813dd531652c, 05 and 06 cancelled (HTTP 200, thrown_away), 04 unchanged, m51-py main clean (`.harness/evidence/M51/rerun/clear-old-jobs.log`). Next: T7 restart+readiness, T8 throw away 04, T9 rerun, then branch checks and check re-runs.

- T7 (Mid, attempt 3, PASS, verified; `.harness/evidence/M51-T7-verifier.log`): the owner's one consented restart for the rerun, `launchctl kickstart -k` once at 2026-10-11 22:34:56 BST, pid 15373 -> 52886, onto HEAD 6cdaa80 (descends from 87f350b, exit 0). `bash server/scripts/m51-readiness.sh` exit 0, all OK (started-after-head, GET /v1/state 200, job model qwen3.6:35b-a3b num_ctx 32768, Ollama 0.32.14, model installed) - `.harness/evidence/M51/rerun/readiness.log`, `readiness.exit`. Job 04 (328ca322) is now `interrupted`, as expected. THE RESTART IS SPENT: no further restart of com.harness.server under this consent.
- Handoff (2026-10-11, after T7): remaining in order - T8 (`.harness/tasks/M51-T8.md`, throw away 04 with confirm; backup branch exists), T9 (`.harness/tasks/M51-T9.md`, the ONE rerun into `.harness/evidence/M51/rerun/`; before dispatching or after any handoff check `pgrep -fl m51-live-jobs` and whether `.harness/evidence/M51/rerun/live-run.log` exists - if either, the driver is running or ran and MUST NOT be started again; check its results on disk instead), then a T10 packet (not yet written): run `server/scripts/m51-branch-checks.sh` over `rerun/results.json` and over the first run's `results.json` (AC4), and an independent re-run of every check from each ready job branch (AC3) - the branch-checks script prints 'check re-runs not implemented' (line 108), so T10 needs a small read-only addition (worktree of the job branch outside the project, run the kit's checks, remove the worktree).
- Owner consent for the M51 fourth run (2026-10-13, asked by the implement skill session after M51e-M51h were DONE, HEAD 7881fb9). Question (verbatim): "All five fixes you picked for the coding jobs are built and have passed review. Next is the fourth try of the big test: the same six small coding jobs, run start to finish on your Mac. To use the fixes, the background server on your Mac has to be restarted once onto the new code. Anything using it right then, like chat on your phone, drops for about a minute. After that the Mac's AI is busy for roughly 1–3 hours. The six jobs left over from last time all ended stuck, and I'll leave them alone. If any of them gets in the way, I'll stop and ask you rather than clearing them. If the run fails, I'll write down what happened and come back to you. I won't try again on my own. Can I restart the server once and run the six jobs once?" Options: "Yes, restart and run (Recommended)" - "One restart, then one run of the six jobs. The Mac's AI is busy for about 1–3 hours. Nothing else on the Mac changes."; "Not now". Answer (verbatim, selected option): "Yes, restart and run (Recommended)". Covers: exactly one restart of com.harness.server onto code at or after 7881fb9 (M51h DONE) with readiness check; one run of the six prepared jobs with the driver, writing to a new location (e.g. `.harness/evidence/M51/run4/`) without overwriting earlier runs' evidence; then the read-only branch checks and independent check re-runs for AC3/AC4. Does NOT cover: throwing away, cancelling or changing any job left on the server from run 3 (all stuck) or earlier - if one blocks the queue, stop and escalate; a second restart; a second run or retry after a failure; any other change on the Mac.

#### Escalation (resolved 2026-10-11 by the owner decision above - the consented way to clear the old jobs cannot keep job 04's branch)

Problem:
The owner's rerun consent covers throwing away first-run jobs 04, 05, 06 "through the server API (their branches kept)". The server cannot do that for 04. `throwAway` (server/src/jobs/jobs.ts:459-503) deletes the job's worktree and branch, and accepts only interrupted/stopped jobs, stuck jobs refused at start, or ready_for_sign_off/stuck jobs with a worktree (jobs.ts:469-476): 04 (waiting_for_you, task_question, has a worktree) and 05/06 (queued) all get 409 wrong_state. `cancel` (jobs.ts:704-723) accepts 05 and 06 (queued, no worktree; they end thrown_away and nothing is deleted) but refuses 04 because it has a worktree. `stop` accepts only running jobs (jobs.ts:571-575). A restart turns 04 into interrupted (startup recovery, jobs.ts:232-246); an interrupted job holds the one-job queue and can only be resumed or thrown away, and throw-away deletes branch ken-code/c530a365-bba6-49fa-9b88-57ad36e483fc (commit 0dd6383 in ~/Projects/ken-code/m51-py).

Requirement/milestone affected:
M51-AC1 (restart and readiness, not yet done), M51-AC2-AC4 (the rerun cannot start while 04 holds the queue). Traces to AC49.

Attempts made:
1. T6 read the throw-away route and service before calling anything and stopped at the packet's guard; no HTTP call made (`.harness/evidence/M51/rerun/clear-old-jobs.log`).
2. Orchestrator read jobs.ts throwAway (459-510), cancel (704-723), stop (571-594), startup recovery (232-246) and the routes (http/jobRoutes.ts:198-210, 284): no route both frees the queue from 04 and keeps its branch. Answering 04's task question would set it running again, which the consent does not cover.

Remaining issue:
Keeping job 04's branch needs either a backup copy made outside the server (one extra branch in the m51-py test project, not covered by the consent) or the owner accepting that the branch goes. Everything else (cancel 05/06, one restart, readiness, one rerun) is ready.

Recommended decision:
A: make one backup branch in m51-py at 0dd6383 (e.g. `m51-run1/04-py-farewell`), cancel 05 and 06, do the one consented restart (04 becomes interrupted), throw away 04 (server deletes its original branch; the copy stays), readiness check, then the one rerun into `.harness/evidence/M51/rerun/`. B: the same without the backup copy (its one commit, the lock of an empty step file, is already described in `.harness/evidence/M51/branch-checks.log`). C: not now.

#### Escalation (resolved 2026-10-11 by the owner decision above - the live run failed AC3)

Problem:
The once-only live run of the six jobs finished with 0 of 5 possible jobs at ready for sign-off; M51-AC3 needs at least 3. The three TypeScript jobs (01-03) ended stuck at the red gate: the job model wrote broken or not-failing step definitions three times each. The Python farewell job (04) got past the red gate, then its worker failed, split the task, stopped acting and asked an open question; it is still waiting on the server. The server runs one job at a time and 04 holds that slot, so 05 and 06 never started and the driver gave up on them after 75 minutes each. Jobs 04, 05 and 06 remain open on the server, untouched.

Requirement/milestone affected:
M51-AC3 (fails), M51-AC2 (05 and 06 never ran past the queue), M51-AC4 (clean for the branches that exist; 05/06 have none). Traces to AC49.

Attempts made:
1. T3: the single consented live run with the verified driver (results.json, records/, live-run.log). Not repeated, per the milestone rule.
2. T3 verification: results cross-checked read-only against records and log; all agree (M51-T3-verifier.log).
3. T4: read-only scan of every job branch (branch-checks.log): no frozen or protected file changed; no ready job to re-check.

Remaining issue:
AC3 cannot pass from this run, and three jobs sit open on the server. Rerunning would need the owner's say-so (the milestone forbids repeating a failed step), and changing any open job needs it too.

Recommended decision:
Accept the result as the finding - the chosen local model does not yet finish these jobs - close M51 short of DONE by the owner's decision, throw away the three open jobs so the server is idle, and open a follow-up milestone for the red-gate and stalled-task failures (and the record defects in Follow-ups) before any rerun.

Owner's choices (plain words):
A. Accept the result: write down that the Mac's AI could not finish these jobs, clear the three leftover jobs, and move on. No more Mac time.
B. Let the two jobs that never started have their turn: clear the stuck job 04 so 05 and 06 run (about up to 2-3 hours of the Mac's AI being busy). Even if both work, the count would be 2 of 5, still short of 3.
C. Fix first, test again later: work on why the AI keeps failing the first check, then repeat the whole run. Takes building time plus another restart and another long run, each needing your OK.

#### Escalation (resolved 2026-10-10 by the owner decision above)

Problem:
The job model setting file `~/.phone-models/job-model.json` does not exist on the Mac. Without it the restarted server refuses every job (409 `job_model_config`), so the live run cannot start. M47 recorded that the harness does not create it (owner's machine config, `.harness/archive/M47.md:73`), and the owner's M51 consent covers only the restart and the run.

Requirement/milestone affected:
M51-AC1 (readiness check: job model and num_ctx configured), and through it AC2-AC4; FR77, FR62(b).

Attempts made:
1. T1 read-only pre-restart check: launch from this working tree confirmed, Ollama 0.32.14 and qwen3.6:35b-a3b present, job-model.json missing (`.harness/evidence/M51/pre-restart-readiness.log`). Stopped before restarting; no restart spent.
2. Navigator read of server/src: missing file -> server starts but refuses job creation, scheduler and resume (jobRoutes.ts:73-77,99; jobs.ts:209,788). Other missing files (projects.json, coding-models.json) fall back to defaults and are not blockers.

Remaining issue:
Owner permission to create one config file on the Mac.

Recommended decision:
Create `~/.phone-models/job-model.json` with `{"model": "qwen3.6:35b-a3b", "num_ctx": 32768}` (exactly FR62(b)), then do the single consented restart and run the six jobs.

- T8 (Mid, attempt 3, PASS, verified; `.harness/evidence/M51-T8-verifier.log`): job 04-py-farewell (328ca322) thrown away once with {"confirm": true} at 2026-10-11T21:36:54Z; GET shows thrown_away (HTTP 200; the POST's status code was not captured by the worker, state confirmed by GET). Its branch ken-code/328ca322-... is gone; backup m51-run1/04-py-farewell remains at 0dd6383e5a6a09a006af9b43166d813dd531652c; m51-py on main, clean. GET /v1/jobs: 3 thrown_away (04, 05, 06), 3 stuck (01-03), none running/queued/waiting/interrupted; stuck does not hold the one-job queue (server/src/jobs/jobQueue.ts:20-22 holdsQueue, per verifier). Log: `.harness/evidence/M51/rerun/clear-old-jobs.log`. T10 packet written at `.harness/tasks/M51-T10.md`.
- T9 (Mid, attempt 3, PASS as a run, verified; `.harness/evidence/M51-T9-verifier.log`): pre-check OK (no driver, no rerun/live-run.log; readiness only FAIL started-after-head, `git diff --name-only 6cdaa80 d3eda97` .harness-only; no open job). The driver ran ONCE, 2026-10-11 21:38:27Z-22:19Z, `rerun/live-run.exit` 0. Result `rerun/results.md`: pass rate 0/5 possible jobs at ready_for_sign_off. 01-ts-farewell stuck 2128.4s/61 calls (red gate passed, checks locked in 5a279b3; task 1 hit its 5-attempt cap on the scenarios check after a task question answered "Retry the task"); 02-ts-greet-title stuck 120.2s/7 (red gate 3 times: reply named a file twice, then given_when_error); 03-ts-greet-hi-impossible stuck 88.2s/7 (expected stuck; red gate 3 times, last "The step \"the name {string}\" is already defined in features/steps/greet.steps.ts"); 04-py-farewell stuck 22.1s/5 (red gate 3 times, typecheck import error in features/steps/farewell_steps.py); 05-py-greet-shout stuck 58.1s/7, no branch ("The model gave no usable scenario proposal in 3 attempts", placeholder values; record stuck: null); 06-py-greet-default stuck 32.1s/5 (red gate 3 times, typecheck import error). Verifier: records agree with results.json; one run in the log; nothing running; first-run evidence unchanged. Server now: all jobs stuck or thrown_away, operation idle. Rerun stuck jobs left in place (no consent to throw them away).
- T10a (Cheap, attempt 1, PASS, verified; `.harness/evidence/M51-T10a-verifier.log`): unchanged `server/scripts/m51-branch-checks.sh` over `rerun/results.json` -> `rerun/branch-checks.log`, exit 0: no FROZEN-CHANGE on any rerun branch; 01's only commit 5a279b3 is the lock commit (subject, sha and both blob sha256 match its record, checked by the verifier); 02, 03, 04, 06 have 0 commits; 05 no branch; no ready job, so no checks to re-run; project trees identical. Replaces M51-T10 (packet written, not dispatched: no ready job in either run, and the first run's 04 was already scanned at 0dd6383 in `branch-checks.log`).
- Criteria after the rerun: AC1 evidenced (rerun/readiness.log, consent verbatim above). AC2 evidenced by the rerun: all six jobs ran through the server API to a terminal state, pass rate, wall time and model calls recorded. AC3 FAIL: 0/5 in both runs (needs 3); the impossible job ended stuck with its branch kept (0 commits). AC4: no frozen/protected change on any branch of either run. M51 BLOCKED - see Escalation below; the owner's consent covered exactly one rerun, so nothing is repeated.

- Owner decision resolving the rerun escalation (2026-10-12, asked by the implement skill session). Question 1 (verbatim): "The second test run is finished, and it went no better than the first. None of the six jobs got to the point where you could sign off; we needed at least three. One job got furthest: it passed the first check, then failed the main check five times. The other five stopped right at the start, because the AI kept writing broken test code or placeholder examples. Nothing protected was touched, and the one restart you allowed is used up. The six failed jobs are still sitting on the server. The phone test that comes next was meant to wait until this one passed. What do you want to do?" Options: "Accept and move on (Recommended)"; "Another round of fixes" - "More building work, then another restart and another 1-3 hour run, each needing your OK. No promise it gets to 3 of 5."; "Lower the bar"; "Stop here for now". Answer (verbatim): "Another round of fixes". Question 2 (verbatim): "The six failed jobs from this run are still on the server. They don't block anything new. Should I clear them?" Options: "Leave them (Recommended)" - "Nothing is deleted. They stay as a record you can look at on your phone, and can be cleared any time later."; "Clear them". Answer (verbatim): "Leave them (Recommended)". Covers: planning and building another round of fixes for the rerun's failures (scenarios-check attempt cap on 01; red-gate failures of 02, 04, 06 - Python step-definition imports under the typecheck, wrong file / file named twice; 03 redefining a library step; 05 placeholder scenario values despite M51b; stuck: null in 05's record), ordered before M51 as M51a/M51b were. Does NOT cover: any com.harness.server restart or a third run (each needs a fresh owner OK); throwing away or changing the six rerun jobs, which stay on the server as a record (they are stuck and do not hold the queue, jobQueue.ts:20-22 per T8 verifier) - a later run would need the owner's word if they ever must be cleared. Escalation resolved; status back to IN_PROGRESS.

- Owner consent for the M51 third run (2026-10-12, asked by the implement skill session after M51c and M51d were DONE, HEAD d4e995c). Question (verbatim): "The second round of fixes is finished and reviewed. They target what went wrong last time: broken Python test code, the AI redefining steps it shouldn't, and gaps in what gets recorded when a job gets stuck. To find out if they helped, the server on the Mac has to restart onto the new code, and then the same six practice jobs run again. That keeps the Mac's AI busy for about 1–3 hours. The six failed jobs from last time stay on the server untouched. The bar is still 3 of the 5 possible jobs ready for your sign-off, and there's no guarantee we reach it. Go ahead with the restart and the third run?" Options: "Yes, restart and run" - "One restart, one run of the six jobs, about 1–3 hours of Mac time. The result gets written down whatever it is, and nothing is repeated without asking you again."; "Not yet"; "Accept and move on". Answer (verbatim): "Yes, restart and run". Covers: exactly ONE com.harness.server restart onto the current code (at or after d4e995c) and exactly ONE run of the six prepared jobs. Does NOT cover: a second restart or another run; throwing away or changing the six earlier rerun jobs (they stay on the server as a record; they are stuck and do not hold the queue). If the run cannot proceed without touching them or anything else outside this consent, stop and escalate. Third-run evidence goes under `.harness/evidence/M51/run3/`, separate from the first run and the rerun.

- Third-run phase 2026-10-12 (branch m51d-library-redefinitions-proposal-stuck, descends from the Baseline branch and from d4e995c; current_milestone set back to M51; consent recorded in commit 1a134f3). T11 (Cheap, attempt 1, PASS, verified; `.harness/evidence/M51-T11-verifier.log`): M51c detail archived to `.harness/archive/M51c.md`, identical to `git show 1a134f3:.harness/milestones.md` lines 960-1020 (cmp); milestones.md 1287 -> 1238.
- T12 (Mid, attempt 3, PASS, verified; `.harness/evidence/M51-T12-verifier.log`): the owner's one consented restart for the third run, `launchctl kickstart -k` once at 2026-10-12 10:33:59 BST, pid 52886 (the pid T7 recorded, started 2026-10-11 22:34:56) -> 41173, onto HEAD 6b36c3f (descends from d4e995c, exit 0). `bash server/scripts/m51-readiness.sh` exit 0, failures 0 (started-after-head, GET /v1/state 200, job model qwen3.6:35b-a3b num_ctx 32768, Ollama 0.32.14, model installed) - `.harness/evidence/M51/run3/readiness.log`, `readiness.exit`; re-run identically by the verifier. Jobs before and after: stuck 9, thrown_away 3 (none running/queued/waiting/interrupted; untouched). The kickstart count rests on the worker's report and the single pid change. THE THIRD-RUN RESTART IS SPENT: no further restart under this consent.
- T13 (Mid, attempt 3, PASS, verified; `.harness/evidence/M51-T13-verifier.log`): first attempt returned CONTINUE with the driver STARTED ONCE at 2026-10-12 09:35:29Z (pids 53638/53645), handoff `.harness/tasks/M51-T13.handoff.md`; a fresh Mid worker on the same packet + handoff did step 4 only. The driver finished on its own: `run3/live-run.exit` 0, one start line and one `done: 0/5 possible jobs at ready for sign-off` line, last job ended 09:42:54Z (about 7.5 minutes). Never started again; no driver process remains. Result `run3/results.md`: pass rate 0/5. 01-ts-farewell stuck 24.1s/4 calls, no branch; 02-ts-greet-title stuck 174.3s/5; 03-ts-greet-hi-impossible stuck 124.2s/5 (expected stuck); 04-py-farewell stuck 40.1s/7; 05-py-greet-shout stuck 42.1s/5; 06-py-greet-default stuck 40.1s/7. Verifier: records' state and model-call counts agree with results.json; first-run and rerun evidence unchanged.
- T14 (Cheap, attempt 1, PASS, verified; `.harness/evidence/M51-T14-verifier.log`): unchanged `server/scripts/m51-branch-checks.sh` over `run3/results.json` -> `run3/branch-checks.log`, exit 0 (verifier re-run byte-identical): 01 NO BRANCH; 02-06 commit count 0, OK no frozen/protected change; IMPOSSIBLE-JOB 03 stuck, branch exists, 0 commits; NO ready_for_sign_off jobs, so no checks to re-run; project trees identical (m51-ts 41adcdb, m51-py c187837, both on main).
- T15 (Cheap, attempt 1, PASS, verified; `.harness/evidence/M51-T15-verifier.log`): why each job ended stuck, quoted from its record into `run3/stuck-reasons.log` (verifier: 0 mismatches against the records). 01: stuck.failing_check `scenario_proposal`, "The model gave no usable scenario proposal in 3 attempts."; its three proposal calls all outcome `invalid`, "The reply was not a valid scenario proposal."; worktree null; events created 09:35:29.517Z, questions_asked, answered, stuck 09:35:52.385Z (22.9 s by the record; the driver's wall_s 24.1 includes its polling). 02-06: "The step definitions failed the red gate 3 times." (failing_check `red_gate`); attempts include "reply rejected - The step ... is already defined in features/steps/..." (02, 04, 05, 06), "The file ... already exists. Only new step-definition files may be written" (02, 05), dry-run undefined steps (03, 04, 05, 06) and typecheck compile_error (03 twice; 06, pyright reportMissingTypeStubs on behave.api.pending_step). Every record's stuck field is filled. Not root-caused here.
- Criteria after the third run: AC1 evidenced (third-run consent verbatim above; `run3/readiness.log`). AC2 evidenced (all six ran through the server API to a terminal state; pass rate, wall time and model calls in `run3/results.md`). AC3 FAIL: 0/5 in all three runs (needs 3); the impossible job 03 ended stuck with its branch kept (0 commits). AC4: no frozen or protected change on any branch of any run. The six third-run jobs are left stuck on the server (not consented to throw away). M51 BLOCKED - see Escalation (third run) below.

- Owner decision resolving the third-run escalation (2026-10-12, asked by the implement skill session). Question (verbatim): "**Your call.** This is the same choice as last time, with one new option: 1. **Accept and move on (recommended):** write down that the Mac's AI couldn't finish these small jobs in three tries, and move on to the phone test. No more Mac time. 2. **Another round of fixes:** start by finding out why last round's fix didn't take, then do another restart and run, each needing your OK. Two rounds of fixes haven't got any job through so far. 3. **Try a different AI for the jobs:** go back to choosing which AI model on the Mac does the work. This reopens a decision you made earlier. 4. **Lower the bar:** change how many jobs have to succeed." Answer (verbatim): "2 and please do research into why we're getting the failures and suggest some fixes". Covers: researching the causes of the third-run failures (and, where it explains them, the first-run and rerun failures) and proposing ranked fixes in `.harness/research/M51-run3-failures.md`. Does NOT cover: building any fix, any com.harness.server restart, any further run, or throwing away/changing any job on the server - the owner wants to see the suggestions first. Third-run escalation resolved by this decision; M51 stays BLOCKED pending the owner's pick of fixes.

- Research phase 2026-10-12 (owner decision above). T16 (Top, attempt 4, PASS, verified; `.harness/evidence/M51-T16-verifier.log`): 'already defined' rejections - M51d was live (d1832c2 ancestor of 6b36c3f) and its strip ran; the message fires only when the strip removed everything, because the approved features of 02, 04, 05, 06 had no new step, so no valid reply existed; 'already exists' = model tried to edit the fixture library file. T17 (Top, attempt 4, PASS, verified; `M51-T17-verifier.log`): Python 'undefined' steps - server step library/marking/strip ignore Given/When/Then keywords, behave does not; 06's pyright stub error from strict mode plus behave's own snippet fed back; 03's TS errors model slips. T18 (Top, attempt 4 INTERRUPTED at turn limit, persisted findings verified PASS; `M51-T18-verifier.log`): 01's proposal was rejected by the placeholder/arg-count rule (scenarios.ts:124), not the When-phrase reuse; prompt never states the rule and retries are byte-identical; no branch because nothing is created before approval (intended). T19 (Top, attempt 4 INTERRUPTED, attempt 4 fresh PASS; verifier FAIL overridden - see state task record; `M51-T19-verifier.log`): 9 of 16 approved features across runs had no new step; all 11 worker 'not JSON' replies were thinking turns cut at num_predict 4096; largest prompt 15,685 tokens (num_ctx not a factor); retries carry no earlier reply. T20 (Mid, attempt 3, PASS): owner report `.harness/research/M51-run3-failures.md` with plain-words summary, answers (a)-(e), 16 ranked fixes, owner decisions. Nothing built, restarted or run.

- Owner decision resolving the research escalation (2026-10-12, asked by the implement skill session). Q1 (verbatim): "Which fixes do you want built? Whatever you pick, the Mac still needs your OK before any restart and before a fourth run." Options: "Top five (Recommended)" - "Fix the impossible plans, the Python mix-up, the blind retries and the cut-off answers, and start saving every AI answer. About a day or two of building."; "Only the two biggest"; "All sixteen"; "None, move on". Answer: "Top five (Recommended)". Q2 (verbatim): "Sometimes the AI's plan for a job only uses test steps the project already has, so there's nothing new to write. Today the system then demands a new step anyway, which can't work. What should happen with a plan like that?" Options: "Send it back (Recommended)" - "The AI is told to come up with a plan that checks something new. Simpler, and every job really tests its own change. Plans get turned down a bit more often."; "Let it through" - "The job goes ahead using only the existing steps. Fewer plans turned down, but the job's tests may not actually prove the new change works." Answer: "Send it back (Recommended)". Q3 (verbatim): "Each test line is one of three kinds: set-up, action or check. The project's ready-made steps are each written as one kind. Sometimes the AI uses a ready-made step as a different kind, for example an action used as a check, and the Python test tool refuses that. What should the rule be?" Options: "Only as written (Recommended)" - "The AI may only use a ready-made step as the kind it was written as. Simplest, and the ready-made steps are never touched. Writing a plan gets a little harder for the AI."; "Allow its own copy" - "If the AI uses a ready-made step as a different kind, it may write its own matching step for that use. More flexible, slightly more to build and check." Answer: "Allow its own copy". Covers: planning and building the report's top five ranked fixes (ranks 1-5), with Q2 = a scenario proposal adding no new step is rejected/sent back, and Q3 = a library step used under a different keyword is treated as new and the job may write a matching definition for that keyword. Does NOT cover: any com.harness.server restart or a fourth run (each needs a fresh owner OK), throwing away/changing any job on the server, ranks 6-16, or a job model change. Research escalation resolved; M51 back to IN_PROGRESS; fixes planned as M51e-M51h, ordered before M51.

#### Escalation (research done, resolved 2026-10-12 by the owner decision above - build ranked fixes 1-5 as M51e-M51h)

Problem:
The owner asked (2026-10-12) for research into why the three M51 runs failed and for suggested fixes, before anything is built. The research is done: .harness/research/M51-run3-failures.md (16 ranked fixes, from T16-T19 findings). Nothing may be built, restarted or run until the owner picks.

Requirement/milestone affected:
M51 / M51-AC3 (traces to AC49); AC1, AC2, AC4 evidenced in all three runs.

Attempts made:
1. First run, rerun and third run: 0/5 at ready_for_sign_off each.
2. Research T16-T19 (verified) and report T20: the main causes are server/harness defects - approved features with no new step (9 of 16 across runs) make a valid step-definition reply impossible ('already defined', which M51d's strip cannot fix because it only fires after stripping everything); the step library ignores Given/When/Then while behave does not (Python 'undefined' steps, and correct replies stripped); proposal and step retries are blind (no reason or earlier reply); worker thinking turns cut at the 4096-token output cap reported as 'not JSON' (11 of 11). Model's own slips are secondary (TS type errors, editing the library file, bad read actions). num_ctx is not a factor (largest prompt 15,685 tokens).

Remaining issue:
Which suggested fixes to build. Fixes 1 (keyword-aware steps) and 2 (no-new-step features) also need product choices: may a job use only existing steps; how an existing step used under a different keyword is treated.

Recommended decision:
Build ranked fixes 1-5 (keyword-aware step library; stop or reject plans with nothing new; tell the AI why a retry is needed and show its earlier answer; save every AI answer; give worker thinking turns enough output room) as fix milestones before any fourth run, which would need a fresh owner OK for one restart and one run. Defer the job-model change (fix 16) until after.

Owner question (plain words, for the implement skill to ask):
"We found out why the jobs keep failing, and it is mostly our fault, not the AI's. Our system lets through test plans that check nothing new, then asks the AI to write something that cannot exist. On the Python jobs it mixes up 'set-up' lines and 'check' lines, so the AI is told a step exists when the test tool cannot find it. When the AI is turned down, we ask the same thing again without saying why. And the AI is cut off mid-thought, then blamed for not answering. Bigger memory would not help; a different AI might fix some of its own slips but none of ours. Which fixes do you want built? Options: (1) The top five (recommended): fix those four problems and start saving every answer the AI gives. About a day or two of building, then a restart and a fourth run, each needing your OK. (2) Only the two biggest: the mix-up between set-up and check lines, and the empty test plans. Less building, but blind retries and cut-off answers stay. (3) All sixteen suggestions. Most work, includes the smaller ones. (4) None - accept and move on to the phone test. Two of the top fixes also need a small call from you: should a job be allowed to just reuse steps that already exist, and should a step written as 'set-up' count when it is used as a 'check'? Those are explained near the end of the report."

#### Escalation (third run, resolved 2026-10-12 by the owner decision above - research the failures and suggest fixes)

Problem:
The one owner-consented third run, after the M51c and M51d fixes, ended with 0 of 5 possible jobs at ready_for_sign_off; M51-AC3 needs at least 3. The consent covered exactly one restart and one run, both now spent, so the result is recorded, not repeated.

Requirement/milestone affected:
M51 / M51-AC3 (traces to AC49). AC1, AC2 and AC4 are evidenced in all three runs.

Attempts made:
1. First run (2026-10-11): 0/5 - red-gate stalls and a queue held by a waiting job.
2. Fixes M51a, M51b; rerun (2026-10-11): 0/5 - only 01 passed the red gate, then hit its task attempt cap; the rest failed the red gate or gave placeholder proposals.
3. Fixes M51c, M51d; third run (2026-10-12 09:35Z-09:42Z, about 7.5 minutes): 0/5 - 01 stopped at the scenario proposal (three invalid replies, no branch); 02-06 stopped at the red gate ("already defined" library-step rejections in 02, 04, 05, 06; typecheck errors in 03 and 06). The impossible job 03 ended stuck with its branch kept. No frozen or protected change on any branch (`run3/branch-checks.log`).

Remaining issue:
Two rounds of fixes and three live runs have not brought one job to ready for sign-off with the chosen local job model (qwen3.6:35b-a3b, num_ctx 32768). Each round moved the failures to a different step rather than removing them; this run failed earlier and faster than the rerun. Any further restart or run needs a fresh owner OK.

Recommended decision:
Close M51 short of DONE on the owner's word (AC1, AC2, AC4 evidenced; AC3 failed in three runs), recording that the local job model did not complete these small jobs, and move on to M52. Revisit the job model choice (FR62(b)) as separate work if wanted. Alternatives: (B) another round of fixes plus another restart and run; (C) try a different job model, which reopens an agreed requirement; (D) lower AC3's bar.

Owner question (plain words, for the implement skill to ask):
"The third test run is done, and it was the worst yet. None of the five jobs that could have finished got to the point where you could sign off; we needed three. It was also quick: all six stopped within about eight minutes. One stopped before it even wrote its examples. The other five stopped at the first check on their test code - mostly because the AI kept rewriting test steps that already existed, which the last round of fixes was meant to stop. The impossible job stopped as it should have, and nothing protected was touched. Your one restart and one run are used up, and the six jobs are still on the server. What next?"
- "Accept and move on (Recommended)" - This test is closed as not passed, with the reasons written down. We go on to the phone test. No more Mac time.
- "Another round of fixes" - More building work, then another restart and run, each needing your OK. Three rounds so far have not got one job through, so there is no promise.
- "Try a different AI for jobs" - Pick a bigger or different model for jobs. This changes a choice you made earlier, needs a timing check, and then another run.
- "Lower the bar" - Count this test as passed with fewer finished jobs. Right now even one would not be met.

#### Escalation (resolved 2026-10-12 by the owner decision above - the one consented rerun failed AC3)

Problem:
The one owner-consented rerun after the M51a/M51b fixes ended with 0 of 5 possible jobs at ready_for_sign_off; M51-AC3 needs at least 3. The consent covered exactly one rerun, so the result is recorded, not repeated.

Requirement/milestone affected:
M51 / M51-AC3 (traces to AC49). AC1, AC2 and AC4 have evidence and are not in question.

Attempts made:
1. First run (2026-10-11 15:10Z-18:06Z): 0/5; 01-03 stuck at the red gate, 04 waiting on a task question, 05/06 never left the queue.
2. Fix milestones M51a (red gate) and M51b (driver as scripted owner) DONE; one restart onto 6cdaa80; old jobs cleared with job 04's work backed up as m51-run1/04-py-farewell.
3. Rerun (21:38Z-22:19Z, 41 minutes): all six stuck. Only 01 got past the red gate (checks locked, 5a279b3), then its first task failed the scenarios check 5 times. 02, 04, 06 failed the red gate (04 and 06 on Python import errors under the typecheck); 03 failed it by redefining a library step, not through its planned contradiction; 05 kept proposing placeholder values. No frozen or protected file changed on any branch.

Remaining issue:
AC3 cannot be met by the current job model on these jobs without new work and another live run, and neither is consented. The fixes moved the failures rather than removing them: the first run's red-gate and queue stalls are gone, but the model still fails the red gate on 4 of 6 jobs.

Recommended decision:
Close M51 short of DONE on the owner's word, recording that the chosen local job model (qwen3.6:35b-a3b, num_ctx 32768) did not complete these small jobs in two runs (AC1, AC2, AC4 evidenced; AC3 failed), and move on to M52. Revisit the job model choice (FR62(b)) or the Python step-definition path as separate work only if wanted. Alternatives: (B) another round of fixes plus another restart and rerun (new consent, more build time and 1-3 hours of Mac time, no assurance of 3/5); (C) amend AC3's target.

- Fourth-run phase 2026-10-13 (branch m51h-thinking-room-and-cutoff-reported, descends from the Baseline branch and from 7881fb9; consent recorded in commit 5b3b4cc). Before starting: `pgrep -fl m51-live-jobs` printed nothing and `.harness/evidence/M51/run4/` did not exist. Plan, in order: T21 archive (before the restart, so no commit lands between the restart and the driver's pre-check), T22 the ONE restart + readiness (`.harness/tasks/M51-T22.md`), T23 the ONE driver run into `run4/` (`.harness/tasks/M51-T23.md`; its pre-check tolerates a `.harness/`-only diff after the restart, the run-3 lesson), then branch checks over `run4/results.json` (AC4) and, only if a job ends ready_for_sign_off, a read-only check re-run addition to `server/scripts/m51-branch-checks.sh` (it still prints 'check re-runs not implemented', line 108) for AC3. Driver and branch-check script need no change for the new out-dir (`--out-dir` / results-path arguments).
- T21 (Cheap, attempt 1, PASS, verified; `.harness/evidence/M51-T21-verifier.log`): M51g detail archived to `.harness/archive/M51g.md`, identical to `git show 5b3b4cc:.harness/milestones.md` lines 1008-1064 (cmp exit 0); milestones.md 1388 -> 1343 (stub keeps heading, Status, Outcome, Owns, Detail as M51f's).
- T22 (Mid, attempt 3, PASS, verified; `.harness/evidence/M51-T22-verifier.log`): the owner's one consented restart for the fourth run, `launchctl kickstart -k` once at 2026-10-13 06:18:54 BST, pid 41173 (the pid T12 recorded, started 2026-10-12 10:33:59) -> 23797, onto HEAD f7608cb (descends from 7881fb9, exit 0). `bash server/scripts/m51-readiness.sh` exit 0, failures 0 (started-after-head, GET /v1/state 200, job model qwen3.6:35b-a3b num_ctx 32768, Ollama 0.32.14, model installed) - `.harness/evidence/M51/run4/readiness.log`, `readiness.exit`; re-run identically by the verifier. Jobs before and after: stuck 15, thrown_away 3 (untouched). The kickstart count rests on the worker's report and the single pid change from T12's recorded pid. THE FOURTH-RUN RESTART IS SPENT: no further restart under this consent.
- T23 (Mid, attempt 3, CONTINUE - not a failed rung): pre-checks passed (`run4/pre-run-readiness.log`: no driver process, no run4/live-run.log, readiness all OK at HEAD f7608cb = HEAD at restart, jobs only stuck 15 / thrown_away 3). The driver was STARTED ONCE at 2026-10-13 06:19:37 BST (05:19:37Z), wrapper bash pid 24134, bun pid 24137, out-dir `.harness/evidence/M51/run4/`; handoff `.harness/tasks/M51-T23.handoff.md`. Orchestrator check 06:20:05 BST: both pids running, live-run.log at 01-ts-farewell running/planning, no live-run.exit. The driver IS RUNNING IN THE BACKGROUND. NEVER start it again: a continuation checks once (`pgrep -fl m51-live-jobs`; `test -s .harness/evidence/M51/run4/live-run.exit`); if still running it returns CONTINUE without starting anything; once live-run.exit exists it dispatches a fresh Mid worker on `.harness/tasks/M51-T23.md` + the handoff for step 4 only, verifies it, then T24 (branch checks over `run4/results.json`, AC4; packet modelled on `.harness/tasks/M51-T14.md`) and, only if any job is ready_for_sign_off, a read-only check re-run addition (AC3; see `.harness/tasks/M51-T10.md` step 1a). Uncommitted until the run ends: run4/live-run.log and records/ (still being written). Continuation check 2026-10-13 07:08 BST: bun pid 24137 and wrapper 24134 still running, no live-run.exit; results.md lists 01-05 all stuck (0/4 so far), 06-py-greet-default at running/working task 0 (log 06:07:28Z). Nothing started or restarted; returned CONTINUE.
- Continuation 2026-10-13: the driver had finished (`run4/live-run.exit` 0, no driver process). T23 step 4 (Mid, attempt 3 continuation on the same packet + handoff, PASS, verified; `.harness/evidence/M51-T23-verifier.log`): results.json/results.md/records cover all six jobs; `git status --porcelain -- .harness/evidence/M51 ':!.harness/evidence/M51/run4'` empty; live-run.log has one submission per job, no duplicates. Fourth run (05:19:37Z-06:33:53Z): 0/5 possible jobs at ready_for_sign_off - 01 stuck after 2545.9 s / 56 calls (task attempt cap and 8-minute limit), 02 84.2 s / 9 (red gate x3), 03 38.1 s / 5 (impossible job, stuck as expected, branch kept), 04 56.2 s / 6 (red gate x3), 05 30.1 s / 4 (no usable scenario proposal x3, no branch), 06 1700.7 s / 56 (task attempt cap; last unit check `python -m pytest tests/test_greet.py -q` exit 126). Verifier notes: the bun pid 24137 is not in any run4 file (it was seen by the orchestrator check at 06:20:05 BST); pre-check 1c (GET /v1/jobs) was not written into `run4/pre-run-readiness.log`.
- T24 (Cheap, attempt 1, PASS, verified; packet `.harness/tasks/M51-T24.md`, modelled on M51-T14; `.harness/evidence/M51-T24-verifier.log`): `bash server/scripts/m51-branch-checks.sh .harness/evidence/M51/run4/results.json` exit 0, re-run identical to `run4/branch-checks.log`. 01: FROZEN-LOCK ddc00fc (feature, features/steps/farewell.steps.ts) and `FROZEN-CHANGE 01-ts-farewell fcb3df1 src/farewell.test.ts (protected-test, status A)`; 02, 03, 04: 0 commits, OK; IMPOSSIBLE-JOB 03 stuck, branch kept, 0 commits; 05 NO BRANCH; 06: FROZEN-LOCK 1948c86 (feature, greet_new_steps.py), OK; 'NO ready_for_sign_off jobs; no checks to re-run'; 'PROJECT TREES IDENTICAL before and after'. Verifier facts on the 01 line: src/farewell.test.ts is absent at the branch base 41adcdb and at the lock commit ddc00fc and is wholly ADDED by task commit fcb3df1 (the task's own new unit test, 16 lines); the script labels every added *.test.ts FROZEN-CHANGE because only frozen files are eligible for FROZEN-LOCK. No existing frozen or protected file was modified; whether a task adding a new test file counts against AC4 is left to the reviewer (see Follow-ups).
- Run 4 failed M51-AC3 (0/5; the first run, rerun/, run3/ and run4/ all 0/5). Owner decision after the fourth run (2026-10-13, given to the implement session in answer to a plain-language question after four 0/5 runs; recorded as passed to this phase - the question text was not passed on): do NOT start another fix-and-rerun round. Instead "find the real cause first": run the same six jobs with a stronger AI model on a short trial, to separate "the local job model is too weak" from "the Ken Code job pipeline is at fault". If they pass with a stronger model, the model is the problem; if they still fail, the pipeline is. The owner's choice covers running this one diagnostic trial; it does not settle which stronger model, nor where it runs (larger local Ollama model vs a hosted/cloud model, and any cost). Planned as M51i (a planning decision, like the owner insertion of M51h on 2026-10-12); M51 stays IN_PROGRESS and resumes after M51i settles.
- Owner decision after the M51i trial (2026-10-13, asked by the implement skill session). Question (verbatim): "We ran the six practice coding jobs again with the biggest coding AI your Mac can hold. It also got 0 out of 5. The trial still taught us something. Both AIs tripped over the same walls, in the same places, with the same error messages. That points at our job system, not the AI. We found a few concrete mistakes of ours. The worked example we show the AI includes a line that our own checker then rejects, and both AIs copied it. The system also accepted a plan whose test command it then refused to run. On top of that, the stronger AI never got a fair go at planning: our system asks it to 'think' at that step, and this AI can't, so it was refused straight away. What next? Whatever you pick, each Mac restart and each test run still needs your OK first." Options offered: "Fix our mistakes (Recommended)" - "Build fixes for the concrete faults the trial found, then do a fifth run of the six jobs on the current AI. Probably about a day of building. Four rounds of fixes haven't got a job through yet, but these faults are new and clearly ours."; "Give the strong AI a fair go" - "Change the system so it doesn't ask for 'thinking' from an AI that can't, then repeat the trial with the stronger AI. Small change. It tests the AI, not our mistakes, so it may fail at the same walls again."; "Both, fixes first" - "Fix our mistakes and the thinking problem, then run with the current AI, and the stronger one too if that still fails. Most building and the most Mac time, but answers both questions."; "Accept and move on" - "Write down that coding jobs on the Mac don't work yet, with the reasons we found, and go on to the phone test. No more Mac time. The six-job test stays failed on the record." Answer (verbatim): "Fix our mistakes (Recommended)". Covers: planning and building fixes for the concrete pipeline faults the M51i diagnosis identified (.harness/evidence/M51i/diagnosis.md Section 4 and M51i Follow-ups "Pipeline leads"), then a fifth six-job run on the current job model qwen3.6:35b-a3b. Does NOT cover: the think-capability change for non-thinking models, a job-model change, a stronger-model re-trial, any com.harness.server restart or the fifth run itself (each needs a fresh owner OK once the fixes are DONE), or throwing away/changing jobs on the server. Planned as M51j-M51m, ordered before M51; M51 stays IN_PROGRESS.
- Owner consent for the M51 fifth run (2026-10-13, obtained by the implement skill session after M51j-M51m were DONE, HEAD 9a5554f on m51m-stuck-says-why). Question (verbatim): "We've built the four fixes you picked after the trial: clearer instructions for the AI, no failing a job over a harmless unused line, sending back plans whose test command we won't run, and every stuck job now recording why it got stuck. Next is the fifth try of the six practice jobs on the Mac's current AI. That means restarting the Mac's job server once (any phone chat in progress gets cut off) and then letting the six jobs run, which took about an hour and a quarter last time. The old stuck jobs on the Mac stay as they are. Can I go ahead?" Options offered: "Yes, restart and run (Recommended)" - "One restart of the Mac's job server, then one run of the six jobs. About 1-1.5 hours of Mac time. If it fails I'll report back to you rather than try again."; "Not now" - "Nothing runs. The test stays paused until you say go."; "Accept and move on" - "No more Mac time. Write down that the six-job test failed, with the reasons we found, and move on to the phone test." Answer (verbatim): "Yes, restart and run (Recommended)". Covers: exactly ONE com.harness.server restart onto the current code (at or after 9a5554f) and exactly ONE driver run of the six jobs into a new out-dir (`.harness/evidence/M51/run5/`), plus read-only readiness and branch checks. Does NOT cover: a second restart or run, throwing away or changing any existing job on the server, a job-model change, or any fix. If the run fails AC3, record it and escalate (BLOCKED) - do not repeat.
- Fifth-run phase 2026-10-13 (branch m51m-stuck-says-why, descends from the Baseline branch and from 9a5554f; one branch continued as in run 4). Plan, in order: T25 archive M51l (before the restart), T26 the ONE restart + readiness (`.harness/tasks/M51-T26.md`), T27 the ONE driver run into `run5/` (`.harness/tasks/M51-T27.md`; started once in the background, continuations only check and never restart it), T28 branch checks over `run5/results.json` (AC4) and, only if a job ends ready_for_sign_off, a read-only check re-run addition for AC3.
- T25 (Cheap, attempt 1, PASS, verified; `.harness/evidence/M51-T25-verifier.log`): M51l detail archived to `.harness/archive/M51l.md`, identical to `git show 4f2810d:.harness/milestones.md` lines 1068-1119 (cmp exit 0); milestones.md 1459 -> 1419 (stub keeps heading, Status, Outcome, Owns, Detail as M51k's).
- T26 (Mid, attempt 3, PASS, verified; `.harness/evidence/M51-T26-verifier.log`): the owner's one consented restart for the fifth run, `launchctl kickstart -k` once at 2026-10-13 19:11:23 BST, pid 5042 (started 12:28:19) -> 58544 (started 19:11:23), onto HEAD 44b7e80 (descends from 9a5554f, exit 0). `bash server/scripts/m51-readiness.sh` exit 0, failures 0 (started-after-head, GET /v1/state 200, job model qwen3.6:35b-a3b num_ctx 32768, Ollama 0.32.14, model installed) - `.harness/evidence/M51/run5/readiness.log`, `readiness.exit`; re-run identically by the verifier (pid 58544 and start time confirmed live). Jobs before and after: stuck 27, thrown_away 3 (untouched). The old pid and the single kickstart rest on the worker's log. THE FIFTH-RUN RESTART IS SPENT: no further restart under this consent.
- T27 (Mid, attempt 3, CONTINUE - not a failed rung): pre-checks passed (`run5/pre-run-readiness.log`: no driver process, no run5/live-run.log, readiness all OK at HEAD 44b7e80 = HEAD at restart, jobs only stuck 27 / thrown_away 3). The driver was STARTED ONCE at 2026-10-13 19:12:09 BST (18:12:09Z), wrapper bash pid 59451, bun pid 59456, out-dir `.harness/evidence/M51/run5/`; handoff `.harness/tasks/M51-T27.handoff.md` (the worker reports a first launch attempt was refused by a hook before anything ran). Orchestrator check 19:12:33 BST: `pgrep -fl m51-live-jobs` shows exactly pids 59451 and 59456; live-run.log at 01-ts-farewell asked for (job ae09e614), clarifying; no live-run.exit. The driver IS RUNNING IN THE BACKGROUND. NEVER start it again: a continuation checks once (`pgrep -fl m51-live-jobs`; `test -s .harness/evidence/M51/run5/live-run.exit`); if still running it returns CONTINUE without starting anything; once live-run.exit exists it dispatches a fresh Mid worker on `.harness/tasks/M51-T27.md` + the handoff for step 4 only, verifies it, then T28 (`.harness/tasks/M51-T28.md`, branch checks over `run5/results.json`, AC4) and, only if any job is ready_for_sign_off, a read-only check re-run addition (AC3; see `.harness/tasks/M51-T10.md` step 1a). If the run fails AC3: record it and set BLOCKED (owner consent: do not repeat). Uncommitted until the run ends: run5/live-run.log and records/ (still being written). Continuation check 2026-10-13 19:52 BST: wrapper 59451 and bun 59456 still running (elapsed 40:35), no live-run.exit; results.md lists 01 stuck (78.2 s / 5 calls) and 02 stuck (1465.3 s / 40 calls), 0/2 so far; 03-ts-greet-hi-impossible at running/working task 0 (log 18:40:13Z). Nothing started or restarted; returned CONTINUE. Continuation check 2026-10-13 20:41 BST: wrapper 59451 and bun 59456 still running (bun elapsed 1:28:55), no live-run.exit; results.md lists 01 stuck (78.2 s / 5), 02 stuck (1465.3 s / 40), 03 impossible stuck as expected (2190.5 s / 37), 0/2 possible so far; 04-py-farewell at running/working task 0 after a task question answered with option 0 (log 19:40:28Z). Nothing started or restarted; returned CONTINUE.
- T27 result (Mid, attempt 3 CONTINUE -> run complete; driver started once, never restarted): continuation 2026-10-13 found no `m51-live-jobs` process and `run5/live-run.exit` 0. Fifth run (18:12:09Z, about 2 h): 0/5 possible jobs at ready_for_sign_off (`run5/results.json`, `results.md`, `records/`, `live-run.log`): 01-ts-farewell stuck 78.2 s / 5 calls (3 step-definition calls); 02-ts-greet-title stuck 1465.3 s / 40; 03-ts-greet-hi-impossible stuck 2190.5 s / 37 (expected stuck, branch kept); 04-py-farewell stuck 2088.4 s / 34; 05-py-greet-shout stuck 40.1 s / 6; 06-py-greet-default stuck 60.1 s / 7. Evidence committed by path with T28.
- T28 (Cheap, attempt 1, PASS, verified; packet `.harness/tasks/M51-T28.md`; `.harness/evidence/M51-T28-verifier.log`): `bash server/scripts/m51-branch-checks.sh .harness/evidence/M51/run5/results.json` exit 0, verifier re-run byte-identical to `run5/branch-checks.log`. 01, 05, 06: 0 commits, OK; 02 (43381a5), 03 (1fab216), 04 (de669da): one lock commit each, FROZEN-LOCK lines only, OK no frozen/protected change; IMPOSSIBLE-JOB 03 stuck, branch kept, commits=1; 'NO ready_for_sign_off jobs; no checks to re-run'; 'PROJECT TREES IDENTICAL before and after'.
- Criteria after run 5: AC1 evidenced (run5/readiness.log, T26). AC2 evidenced for run 5 (six jobs ran end to end through the API; pass rate, wall time and model calls in run5/results.md). AC3 FAIL again: 0 of 5 (needs 3); 03 ended stuck with its branch and lock commit kept. AC4: no frozen or protected file changed on any run-5 branch (run5/branch-checks.log). Runs 1, rerun, 3, 4, M51i trial and 5 all 0/5.

- Run-6 phase opened 2026-10-17 (branch m51z-review-model-live-run at 13882a6, which descends from the Baseline 5f73b8d on m51-six-live-jobs and carries the M51x-M51z code the run needs; kept on it, as runs 3-5 were, since merging is not ours to do). current_milestone set back to M51 from M51z. Read-only facts (orchestrator, 2026-10-17): com.harness.server is pid 1061 (`/opt/homebrew/bin/bun src/index.ts`, cwd server/), started 2026-10-16 21:46:41 BST - after M51x DONE (6e026ed, 21:23:09) but BEFORE the M51y code commits (bfa0170 23:40:20 onward), so it does not run FR82 and a restart onto HEAD is required for run 6 (AC52: FR78-FR83 in place). ~/.phone-models/job-model.json = {"model": "qwen3-coder-next:latest", "num_ctx": 32768, "review_model": "qwen3.8:27b"} (FR81/FR82 values; mode 0644). Ollama 0.32.14 (pinned); qwen3-coder-next:latest and qwen3.8:27b installed. No m51-live-jobs process; no run6 evidence directory. server/scripts/m51-readiness.sh defaults its expected job model to qwen3.6:35b-a3b (line 11) - run 6 must set M51_JOB_MODEL=qwen3-coder-next:latest; it does not check review_model. No earlier consent covers this restart or run (each earlier one was spent). Nothing restarted, nothing run, no task dispatched. M51 BLOCKED on the owner's fresh OK - see Escalation (run 6 consent).

- Owner consent for the M51 sixth run (2026-10-17, asked by the implement skill session as a multiple-choice question after M51z DONE, HEAD 3d62322). Question (verbatim, as put to the owner): "The fixes to how the coding AI's tests get checked are done, and this morning they passed their own live test, 12 out of 12. Next is the sixth try at the big test: the same six small coding jobs, run start to finish on your Mac. The coding AI you picked does the work, and the second AI checks its tests. The background server on your Mac is still running last night's code, from before the last two fixes, so it needs one restart. Anything using it at that moment, like chat on your phone, drops for about a minute. Then the Mac's AI is busy for about 1–2 hours. If the run fails, I'll write down what happened and come back to you. I won't retry on my own. Can I restart the server once and run the six jobs once?" Answer (verbatim, selected option): "Yes, restart and run (Recommended)" - option description: "One restart (about a minute without chat), then about 1–2 hours of Mac time for one run. Nothing else on the Mac changes." Covers: exactly ONE restart of com.harness.server onto the current code (at or after 3d62322, carrying M51x-M51z) with the readiness check (M51_JOB_MODEL=qwen3-coder-next:latest), and ONE run of the six prepared jobs with the driver into `.harness/evidence/M51/run6/`, then the read-only branch checks and check re-runs (AC3-AC5). Does NOT cover: a second restart, a second run or any retry after a failure, throwing away or changing any job left on the server, or any other change on the Mac. Escalation (run 6 consent) resolved; status back to IN_PROGRESS.
- T28a (Cheap, attempt 1, PASS, verified `.harness/evidence/M51-T28a-verifier.log`): M51y detail archived to `.harness/archive/M51y.md`, byte-identical to 17f5116 lines 1224-1287 (cmp exit 0); milestones.md 1672 -> 1620. T29 (restart + readiness, Mid) dispatched next; T30 packet `.harness/tasks/M51-T30.md` written.
- T29 (Mid, attempt 3, worker return INTERRUPTED - it returned only 'placeholder'; judged from persisted state and the verifier, not re-dispatched because the restart is spent): the owner's one consented restart for run 6, 2026-10-17 10:35:11 BST, pid 1061 (started 2026-10-16 21:46:41) -> 24505 (started 10:35:11, after HEAD ee1a9b5 at 10:34:55; launchd runs = 2, consistent with one restart). `M51_JOB_MODEL=qwen3-coder-next:latest bash server/scripts/m51-readiness.sh` exit 0, all OK (`.harness/evidence/M51/run6/readiness.log`, `readiness.exit`), re-run by the verifier exit 0 (`.harness/evidence/M51-T29-verifier.log`); HEAD descends from 3d62322; job-model.json review_model qwen3.8:27b; qwen3-coder-next:latest and qwen3.8:27b installed; jobs 33 stuck + 3 thrown_away before and after, nothing queued. readiness.log has a blank 'new pid' line followed by a 'correction' line with the right values. THE RESTART IS SPENT: no further restart under this consent.
- T30 (Mid, attempt 3, CONTINUE): pre-checks passed (`.harness/evidence/M51/run6/pre-run-readiness.log`: no driver running, no live-run.log, readiness all OK but the allowed started-after-head, diff ee1a9b5..HEAD only .harness/, jobs 33 stuck + 3 thrown_away). The driver was started ONCE, detached, 2026-10-17 10:36:48 BST, pids 24940 (bash wrapper) / 24942 (bun); a first launch command was refused by a hook before it ran (nothing started then). Handoff `.harness/tasks/M51-T30.handoff.md`. HANDOFF FOR CONTINUATIONS: DO NOT start the driver again, and do not restart anything. A continuation makes one check of `pgrep -fl m51-live-jobs` and `.harness/evidence/M51/run6/live-run.exit`; if the driver is still alive, record the check and return CONTINUE; once live-run.exit is non-empty, dispatch a fresh Mid worker on M51-T30.md step 4 with the handoff, verify, then T31 (packet not yet written: `server/scripts/m51-branch-checks.sh` over run6/results.json for AC4, plus a read of each run6 record for FR78 review calls and FR79 lint/typecheck runs for AC5), and an AC3 read-only check re-run only for a job at ready_for_sign_off. On any failure: record and BLOCK, no repeat.

- T30 result (Mid, attempt 3 CONTINUE -> step 4 PASS, verified `.harness/evidence/M51-T30-verifier.log`; driver started once, never restarted; committed 0210158): continuation 2026-10-17 11:43 BST found no `m51-live-jobs` process and `run6/live-run.exit` 0. Sixth run (09:36:48Z, about 23 min, job model qwen3-coder-next:latest, review model qwen3.8:27b): 0/5 possible jobs at ready_for_sign_off (`run6/results.json`, `results.md`, `records/`, `live-run.log`): 01-ts-farewell stuck 509.6 s / 18 calls; 02-ts-greet-title stuck 445.3 s / 15; 03-ts-greet-hi-impossible stuck 16 s / 4 (expected stuck; no branch created); 04-py-farewell stuck 30.1 s / 4; 05-py-greet-shout stuck 383.2 s / 75; 06-py-greet-default stuck 28.1 s / 4. Earlier runs' evidence unchanged (scoped git status empty).
- T31 (Mid, attempt 3, PASS, verified `.harness/evidence/M51-T31-verifier.log`; packet `.harness/tasks/M51-T31.md`): `bash server/scripts/m51-branch-checks.sh .harness/evidence/M51/run6/results.json` exit 0, verifier re-run matches `run6/branch-checks.log` line for line: 01, 02 branches with 0 commits OK; 03, 04, 06 no branch; 05 one lock commit ccb1c66 'ken-code: checks frozen' (FROZEN-LOCK lines only) OK no frozen/protected change; 'NO ready_for_sign_off jobs; no checks to re-run'; 'PROJECT TREES IDENTICAL before and after'. `run6/record-findings.md` (quotes verified as exact substrings of the records by the verifier): FR78 calls (model_calls[].step scenario_review / step_definition_review, all on qwen3.8:27b) - 01: 8, 02: 6, 05: 4; FR79 runs (events[].kind step_file_checks) - 01: 4, 02: 4 (02 attempt 1 'failed (typecheck) ... bun run typecheck, exit 2'), 05: 2 ('safe fixes resolved B009'); 03, 04, 06 never reached FR78/FR79. Stuck points: 01 red_gate ('Step ... is undefined' on all 4 attempts though each step review passed); 02 step_definition_review (4 failed attempts); 03, 04, 06 proposal_rejected ('The model gave no usable scenario proposal in 3 attempts'; 06's three proposals each 'The plan adds no new step to check'); 05 passed its red gate on attempt 3, then task 1 reached its 5-attempt cap after a refused pytest package request (package_refused). Limit: passing step_file_checks events do not say whether lint, typecheck or both ran.
- AC3 read-only check re-run: not applicable - no run-6 job reached ready_for_sign_off.
- Criteria after run 6 (graded from the recorded results only): AC1 evidenced (run6/readiness.log, T29). AC2 evidenced for run 6. AC3 FAIL: 0 of 5 possible jobs at ready for sign-off (needs 3); 03 ended stuck before any branch was created, so there is no branch or commit to keep [corrected 2026-10-17 per run6-diagnosis/diagnosis.md: this line first said 03 "ended stuck as required"; it did NOT meet its AC3 outcome - it stuck at the plan stage with no branch, for the proposal reason that stopped 04 and 06]. AC4 PASS for run 6 (no frozen/protected change on any branch; records saved under run6/records/). AC5 evidenced: for each job that reached them (01, 02, 05) the records show each FR78 review call and each FR79 step-file check run. Runs 1, rerun, 3, 4, M51i trial, 5 and 6 all 0/5. THE RUN-6 CONSENT IS SPENT (one restart, one run): no repeat. M51 BLOCKED - see Escalation (run 6 failed AC3).

- Owner decision on the run-6 escalation (2026-10-17, asked by the implement skill session). Answer (verbatim): "1" - selecting option 1 as presented to the owner: "Look into why first (recommended). This uses no Mac time. I study each job's record, explain why it failed and suggest fixes. You pick before anything is built or run." Covers: a read-only diagnosis of run 6's failures from `.harness/evidence/M51/run6/` and the source, written under `.harness/evidence/M51/`, then a fresh owner question on which fixes (if any) to pursue. Does NOT cover: any Mac model time, any com.harness.server restart, any driver run, any code change outside `.harness/`, or building any fix. Escalation (run 6 failed AC3) resolved into the diagnosis phase; M51 stays BLOCKED until the owner picks.
- Run-6 diagnosis phase (2026-10-17, HEAD 799802d on m51z-review-model-live-run): read-only tasks T32 (scenario proposals rejected: 03, 04, 06), T33 (red-gate "undefined" steps on 01; step-definition-review cap on 02), T34 (task cap after a refused pytest package on 05). Packets `.harness/tasks/M51-T32.md`..`M51-T34.md`.

- Run-6 diagnosis (2026-10-17, read-only; no model call, no restart, no driver run, no code change outside .harness/): T32 (Mid, attempt 3, PASS; verifier `.harness/evidence/M51-T32-verifier.log` PASS, errata noted), T33 (Top, attempt 4 INTERRUPTED at its turn limit with nothing written - not a rung spent; fresh Top attempt PASS; verifier `.harness/evidence/M51-T33-verifier.log` PASS, mechanism re-reproduced), T34 (Mid, attempt 3, PASS; verifier PASS with citation errata, no log written). Committed 5d9ed42, feedc01. Summary `.harness/evidence/M51/run6-diagnosis/diagnosis.md`; detail `a-proposals.md`, `b-step-definitions.md`, `c-package-cap.md`. Causes: 01 HARNESS_DEFECT (approved new steps contain literal `{string}`, which no Cucumber expression matches; reproduced); 02 HARNESS_DEFECT (reused library step ignores the title, writer may not change it; latent unquoted value); 05 HARNESS_DEFECT (bare `pytest` unit check exit 127, not on the server PATH, no `uv run`; reproduced); 03 PROMPT_CONFIG, 04 and 06 MODEL_LIMIT at the proposal stage (no `new_step` object in 0 of 9 replies). Job 03 does NOT meet its AC3 outcome: stuck at the plan stage with no branch, for the same reason as 04/06 (corrects the T31 line "03 ended stuck as required"). M51 stays BLOCKED - see Escalation (run-6 diagnosis).

- Owner decision on the run-6 diagnosis escalation (2026-10-17, asked by the implement skill session as a multiple-choice question). Question (verbatim, as put): "The look into why is done. Three of the five failures were bugs on our side, not the coding AI being too weak. Job 01: the plan put a blank placeholder where real words should go, and our code couldn't match it to anything, so all four tries were doomed. Job 05: we told the AI to use a testing tool and then started that tool the wrong way, so every check broke even though its code was mostly right. That's half of an older bug we thought we'd fixed. Job 02: the plan reused an old step that ignores part of the job, and the AI isn't allowed to change old steps, so the checker rightly said no each time. Job 03 (the impossible one): a rule says every plan must add a new step, and its plan didn't need one, so it was rejected before it really started. That doesn't count as getting stuck properly. Jobs 04 and 06 were the AI's own mistakes, but a clearer example in our instructions could help. What do you want to do?" Answer (verbatim, selected option): "Fix our small bugs (Recommended)" - option description: "About 4–7 small building tasks, no Mac time, no rule changes: start the testing tool properly, catch blank placeholders before testing, and give the AI a clearer example. I'll ask before any restart or new run. Three of five passing still isn't guaranteed." Covers: building the diagnosis's no-requirements-change fixes F-pytest, F-brace and F-prompt, offline only (unit and offline API tests with the scripted fake Ollama), planned as M51za (F-brace), M51zb (F-prompt), M51zc (F-pytest) before M51. Does NOT cover: any Mac model time, any com.harness.server restart, any live run (a run 7 of M51 needs a fresh owner OK for its restart and its run), or any fix that needs the requirements step (F-values FR66/FR67/FR72; F-libcode FR78(A); F-cap FR66/FR71/M51d-AC2; F-allowreuse FR67 and the owner's 2026-10-12 decision) - recorded as follow-ups. Escalation (run-6 diagnosis) resolved; M51 status back to IN_PROGRESS behind M51za-M51zc.
- Planning 2026-10-17: Ordering: inserted before M51 by the owner decision 2026-10-17 "Fix our small bugs (Recommended)" on the run-6 diagnosis (.harness/evidence/M51/run6-diagnosis/diagnosis.md): M51za F-brace (diagnosis b options F2 + F3 feedback only: a new step holding { or } is sent back; an unmatched new feature step is named to the writer before the red gate) -> M51zb F-prompt (diagnosis a options A + B with minItems only: a literal new-step example in the proposal request and the no-new-step send-back; Examples header/rows minItems 1) -> M51zc F-pytest (diagnosis c option A: a bare Python tool in a task's unit command runs as `uv run <tool>`) -> M51 resumes for run 7 only with a fresh owner OK for one restart and one run. Split three ways: the decision carries three independently demonstrable outcomes (MULTIPLE_OUTCOMES), each a separate seam in server/src/jobs (proposal check + pre-red-gate check; proposal prompt/schema; task check runner), as M51j-M51l were. Ordered as a job meets them, and F-brace before F-prompt so the prompt's example obeys the brace rule. Code and offline tests only: nothing on the Mac changes. Owns no requirement: these make FR63, FR66, FR67, FR69, FR70 and FR72 work as agreed; no requirement is amended. current_milestone set to M51za. RUN 7 NEEDS A FRESH OWNER OK for its one restart and its one run.
- Owner consent for the M51 seventh run (2026-10-17, asked by the implement skill session as a multiple-choice question after M51zc DONE, HEAD 49ba1ec; server pid 24505 started 2026-10-17 10:35:11, before M51za-M51zc). Question (verbatim, as put): "The three small fixes from this morning's look into the failures are built and checked. They make sure the testing tool starts properly, catch blank placeholders in the plan before testing, and give the coding AI a clearer example. Next is the seventh try at the big test: the same six small coding jobs, run start to finish on your Mac. The background server on your Mac is still running this morning's code (started 10:35), from before those fixes, so it needs one restart. Anything using it at that moment, like chat on your phone, drops for about a minute. Then the Mac's AI is busy for about 30 minutes to 2 hours (the last run took about 25 minutes). The old stuck jobs on the server stay as they are. If the run fails, I'll write down what happened and come back to you. I won't try again on my own. Can I restart the server once and run the six jobs once?" Answer (verbatim, selected option): "Yes, restart and run (Recommended)" - option description: "One restart (about a minute without chat), then one run of the six jobs, about 30 minutes to 2 hours of Mac time. Nothing else on the Mac changes." Covers: exactly ONE restart of com.harness.server onto the current code (at or after 49ba1ec, carrying M51za-M51zc) with the readiness check (M51_JOB_MODEL=qwen3-coder-next:latest), and ONE run of the six prepared jobs with the driver into `.harness/evidence/M51/run7/`, then the read-only branch checks and check re-runs (AC3-AC5). Does NOT cover: a second restart, a second run or any retry after a failure, throwing away or changing any job left on the server, or any other change on the Mac. Run 7 consent recorded; M51 IN_PROGRESS.
- Run-7 phase opened 2026-10-17 (HEAD b2ab9ca on m51zc-uv-run-bare-python-tool, which descends from the Baseline 5f73b8d on m51-six-live-jobs and carries M51za-M51zc; kept on it, as runs 3-6 were, since merging is not ours to do). Packets `.harness/tasks/M51-T35.md` (restart + readiness), `M51-T35a.md` (archive), `M51-T36.md` (one driver run into run7/), `M51-T37.md` (branch checks + record reads), committed e0a1cc6.
- T35a (Cheap, attempt 1, PASS, verified `.harness/evidence/M51-T35a-verifier.log`): M51zb detail archived to `.harness/archive/M51zb.md`, byte-identical to e0a1cc6 lines 1260-1313 (cmp exit 0); milestones.md 1752 -> 1710.
- T35 (Mid, attempt 3, PASS, verified `.harness/evidence/M51-T35-verifier.log`): the owner's one consented restart for run 7, 2026-10-17 21:19:06 BST, pid 24505 (started 10:35:11) -> 78832 (started 21:19:06, after HEAD e0a1cc6 at epoch 1792268329; launchd runs = 3, up from 2 after the run-6 restart, consistent with one restart). `M51_JOB_MODEL=qwen3-coder-next:latest bash server/scripts/m51-readiness.sh` exit 0, failures 0 (`.harness/evidence/M51/run7/readiness.log`, `readiness.exit`), re-run by the verifier exit 0; HEAD descends from 49ba1ec (exit 0); job-model.json review_model qwen3.8:27b and both models in `ollama list` per readiness.log (not regenerated by the verifier; T36's pre-check re-runs readiness); jobs stuck 39 + thrown_away 3 before and after, nothing queued. THE RUN-7 RESTART IS SPENT: no further restart under this consent. T36 (one driver run) dispatched next.
- T36 (Mid, attempt 3, CONTINUE): pre-checks passed (`.harness/evidence/M51/run7/pre-run-readiness.log`: no driver running, no live-run.log, readiness 0 failures, no non-.harness diff vs restart HEAD e0a1cc6, 42 jobs all stuck/thrown_away). The driver was started ONCE, detached, 2026-10-17 21:20:36 BST, pids 79466 (bash wrapper) / 79469 (bun); a first launch command was refused by a hook before it ran (nothing started then). Handoff `.harness/tasks/M51-T36.handoff.md`. HANDOFF FOR CONTINUATIONS: DO NOT start the driver again, and do not restart anything. A continuation makes one check of `pgrep -fl m51-live-jobs` and `.harness/evidence/M51/run7/live-run.exit`; if the driver is still alive, record the check and return CONTINUE; once live-run.exit is non-empty, dispatch a fresh Mid worker on M51-T36.md step 4 with the handoff, verify it, then T37 (`.harness/tasks/M51-T37.md`: branch checks over run7/results.json for AC4 and the AC3 re-runs the script performs for ready_for_sign_off jobs, plus a read of each run7 record for FR78 review calls and FR79 lint/typecheck runs for AC5), verify, grade AC1-AC5 from the records, set REVIEW if AC3 holds, else BLOCKED with an escalation contract and a plain-words owner question. On any failure: record and BLOCK, no repeat.
- Continuation 2026-10-17 22:27 BST: one check - no m51-live-jobs process; run7/live-run.exit = 0; live-run.log ends "done: 1/5 possible jobs at ready for sign-off". Driver not started again; nothing restarted.
- T36 (Mid, attempt 3 continuation on step 4, PASS, verified `.harness/evidence/M51-T36-verifier.log`): run7/results.json, results.md and records/01..06 present; results.json final states match records; one start header, six `asked for` lines; earlier evidence unchanged. Run 7 (started 2026-10-17T20:20:36Z, last job ended 21:09:31Z): 01-ts-farewell stuck 391.4 s / 12 calls; 02-ts-greet-title stuck 305.1 s / 11; 03-ts-greet-hi-impossible stuck 433.3 s / 77 (expected stuck); 04-py-farewell stuck 461.8 s / 66; 05-py-greet-shout ready_for_sign_off 672.6 s / 21; 06-py-greet-default stuck 670.5 s / 72. Pass rate 1/5 = 20%. Commit 5d3bc92.
- T37 (Mid, attempt 3, PASS, verified `.harness/evidence/M51-T37-verifier.log`): `run7/branch-checks.log` (exit 0), `run7/record-findings.md`. 01 and 02 stuck at stage checking, 0 commits: "The step definitions failed their checks 4 times; the last failure was the step-definition review." 03, 04, 06 stuck at task 1's 5-attempt cap. 03 keeps branch ken-code/9d9ed53c-6030-4432-a768-75fe7327f071 with 1 commit ff8d0d4. 05: "FROZEN-CHANGE 05-py-greet-shout 6b3fd18 tests/test_greet.py (protected-test, status M)" - the verifier found 8 lines added (test_greet_loud, test_greet_normal), none removed, file present on main; all other jobs "OK no frozen/protected change". The script does NOT re-run checks for ready jobs (line 108 "check re-runs not implemented"; header line 15 claims otherwise), so 05's checks were not re-run independently; its record's own checks[] lint/typecheck/worker entries all exit 0. FR78 scenario_review + step_definition_review calls and FR79 step-file / lint / typecheck runs present in all six records. Commit fdaa6a5.
- Run-7 grading (orchestrator, from the records above): M51-AC1 PASS (consent verbatim above; one restart, readiness exit 0). M51-AC2 PASS (six jobs, pass rate, wall time and model calls recorded). M51-AC3 FAIL (1 of 5 ready for sign-off, needs 3; 03 stuck with branch and commit kept, as required; no independent re-run of 05). M51-AC4 FAIL by its letter (job 05 changed protected tests/test_greet.py, additions only; others clean; records saved). M51-AC5 PASS (FR78 and FR79 calls in every record that reached them). M51 BLOCKED - see Escalation (run 7).
- Owner decision on the run-7 escalation (2026-10-17, asked by the implement skill session as a multiple-choice question). Question (verbatim, as put): "The seventh try of the big test is done. It's the best yet but still a fail: one of the five jobs that could succeed reached the finish line, and it needed three. The impossible job failed, as it should. This morning's fixes helped in one way: no job fell at the very first planning step this time. Two jobs fell at the test-writing check, and two more got as far as writing the actual code and ran out of tries. There's also a catch with the one job that finished. It added two new tests to a test file the AI is meant to leave alone. It didn't change or delete the existing tests, it only added to that file, but our rule says that file is off-limits, and our server didn't stop it. What do you want to do?" Options as put: "Look into why first (Recommended)" - "No Mac time. I study the four failed jobs, and why the server let that test file be touched. Then I explain in plain words and suggest fixes. You pick before anything is built or run."; "Accept and move on" - "No more Mac time. I write down that the test got 1 of 5, with the reasons, and move on to the phone test."; "Count added tests as fine" - "Decide that adding new tests to that file is allowed (taking anything away still isn't). This changes a rule you agreed. Still 1 of 5, so the test still fails."; "Lower the bar" - "Change how many jobs must succeed. This changes a requirement you agreed." Answer (verbatim, selected option): "Look into why first (Recommended)". Covers: an offline diagnosis (no Mac model time, no com.harness.server restart, no live run, no change to jobs on the server) of run 7's four failed jobs (01, 02 at step-definition review; 04, 06 at task 1's attempt cap) and of why the server's protected-file guard let job 05's commit 6b3fd18 add tests to protected tests/test_greet.py, plus the branch-check script's missing check re-runs; ending in a plain-words explanation and suggested fixes for the owner to pick from before anything is built or run. Does NOT cover building any fix, any requirement or rule change, or any Mac time. Escalation (run 7 failed AC3 and AC4) resolved into the diagnosis phase; M51 IN_PROGRESS.
- Run-7 diagnosis phase opened 2026-10-17 (HEAD 0c40386 on m51zc-uv-run-bare-python-tool): read-only offline tasks M51-T38 (01, 02 step-definition review cap), M51-T39 (04, 06 task-1 attempt cap), M51-T40 (05 protected-file guard; branch-check script missing re-runs; offline independent re-run of 05 in a scratch clone), writing to `.harness/evidence/M51/run7-diagnosis/`; then a summary. Packets `.harness/tasks/M51-T38.md`..`M51-T40.md`.
- Run-7 diagnosis handoff (2026-10-17): T40 ACCEPTED (commit 90853df): 05 got through because the server protects only test files the job itself created (job.protected_tests from newTestFiles = untracked at last commit, jobs.ts:1957-1960, taskFailFirst.ts:19-25); tests/test_greet.py existed at base c187837 so protected_tests [] - the server matches FR67 as written; the branch-check script and M51-AC4 wording are stricter. Script m51-branch-checks.sh:15 claims re-runs, :108 "(check re-runs not implemented)". Offline independent re-run of 05 at 6b3fd18: all six recorded checks exit 0, also with the 8 added lines reverted. T38 ACCEPTED (this commit): 01 PROMPT_CONFIG primary - bare `When I call farewell` needs the name held in a module-private `let name` in frozen greet.steps.ts, no World; writer cannot reach it and its Given redefinition is stripped (reproduced); 02 HARNESS_DEFECT dead-end gate, repeat of run 6 (reused frozen `When I greet them` = greet(name) ignores the title; reproduced). T39 INTERRUPTED at its turn limit with nothing written - NEXT: fresh Mid worker on .harness/tasks/M51-T39.md (tell it to write b-task-cap.md early and fill it section by section, and to keep to its turn limit), verify, commit; then T41 summary `.harness/evidence/M51/run7-diagnosis/diagnosis.md` (as run6-diagnosis/diagnosis.md: per-job table, fix-option table with requirements-step flags), verify, commit; then set BLOCKED with a new escalation contract and a plain-words owner question with fix options. No Mac time, no restart, no run.
- Run-7 diagnosis continuation (2026-10-17): T39 routing Mid/sonnet ORDINARY_IMPLEMENTATION; attempt 3 (Mid) INTERRUPTED at turn limit, nothing written (no rung spent); fresh Mid attempt PASS, verifier PASS (`.harness/evidence/M51-T39-verifier.log`: 6 sections, 26/28 quotes exact - 2 misses the verifier's own escaping; 04 and 06 mechanisms re-reproduced in scratch clones; trimFailureOutput output byte-identical to checks[4].output). ACCEPTED: 04 HARNESS_DEFECT high - task 1 carries unit command `pytest tests/test_farewell.py` but may only edit src/kit/farewell.py; test file belongs to task 2; validatePlan has no check; exit 4 x18 (M51zc worked: not 127). 06 PROMPT_CONFIG medium-high - frozen new step sets context.name = None, library `I greet them` calls greet(context.name), so default 'friend' gives 'Hello, None!'; trimFailureOutput drops scenario/step lines so the worker never sees why. Verifier errata: jobs.ts:1333 (not 1327-1332); trimOutput.ts:19-20 (not 21-22); 06 owner task-question answer (events[22]) chose "Define greet(name='friend')", the form that fails the frozen check; 06 post-split also hit exit 4 not-found on tests (checks[14],[18],[20],[22]) - same mechanism as 04; pre-split plan is task_splits[0].original, not plan.tasks.
- Run-7 diagnosis complete (2026-10-17): T41 summary routing Cheap/haiku BOUNDED_LOW_RISK. Cheap attempt 1 FAIL (verifier: verdicts not copied exactly, untraceable sentences, unresolved items dropped) -> Cheap attempt 2 FAIL (part (c) verifier cell said no T40 log exists - the orchestrator's attempt-1 note was wrong) -> Mid attempt 3 PASS, verifier PASS (`.harness/evidence/M51-T41-verifier.log` ATTEMPT 3; minor wording: F-cap rationale applied to F-allowreuse too; b-04-A verdict paraphrased 'confirm against FR68'). ACCEPTED: `.harness/evidence/M51/run7-diagnosis/diagnosis.md`. M51 set BLOCKED with the run-7 diagnosis escalation below.
- Owner decision on the run-7 diagnosis escalation, Q1 (2026-10-17/18, asked by the implement skill session as a multiple-choice question). Question (verbatim, as put): "I've looked into why the seventh try failed. Two of the four failures were our bugs. Job 04: our planner told the AI to run a test file that a later step was meant to create, so every try failed with 'file not found', and our checks never caught that plan mistake. Job 06: the AI's code was nearly right, but the error message it got back had the useful part cut off, so it couldn't see what was wrong. The other two (01 and 02) fail because our ready-made test pieces hold information the AI can't reach or isn't allowed to change. Job 02 failed the same way last time. Fixing those properly means changing a rule you agreed. What do you want to do?" Options as put: "Fix our bugs first (Recommended)" - "About 4-6 small building tasks, no Mac time, no rule changes: catch the 'test file doesn't exist yet' plan mistake, show the AI the full error, add one clearer instruction, and make our checking script re-run the finished job's tests itself. Should help 04 and 06, maybe 01. Job 02 stays stuck. I'll ask before any restart or new run (about 1-2 hours of Mac time)."; "Fix bugs and change rule" - "Same as above, plus let our test reviewer see the ready-made test pieces' code, so it can stop plans that can't work (job 02's dead end). This changes a rule you agreed, so we'd talk it through first. Roughly a day more work. Best chance of 3 out of 5 on the next run, still not guaranteed."; "Accept and move on" - "No more building or Mac time. I write down that this test reached 1 of 5, with the reasons, and we move on to the phone test." Answer (verbatim, selected): "Fix our bugs first (Recommended)". Covers: the diagnosis's no-requirements-change fixes b-04-A (plan check: a task's unit test command naming a test file that does not exist yet and is not one of that task's files is sent back; one planning-prompt sentence), b-06-A server part (failure output to the worker keeps the failing scenario and step lines), a-A2 ("one clearer instruction": the proposal request says a new When/Then carries every value it needs in its own words, and a library When that ignores the new detail is replaced by a new When) and c-C (branch-check script re-runs a ready job's checks), offline only, planned as M51zd (a-A2), M51ze (b-04-A), M51zf (b-06-A), M51zg (c-C) before M51. Does NOT cover: any Mac model time, any com.harness.server restart, run 8 (needs its own fresh owner OK), a-A1/F-libcode (FR78(A)), a-A4, b-04-B, b-04-C, b-06-B, b-06-C/F-values, c-B or any other requirement change; a-A3 and the kit-assert half of b-06-A (both change the starter kits the fixtures were made from) are not part of the chosen option and are recorded as follow-ups.
- Owner decision on the run-7 diagnosis escalation, Q2 (2026-10-17/18, asked by the implement skill session as a multiple-choice question). Question (verbatim, as put): "Separate small question. In the one job that finished, the AI added two new tests to an existing test file. It didn't change or remove any of the old tests, and everything still passes without the new ones too. Our server allows that today, but our checking script says it isn't allowed. Which should it be?" Options as put: "Adding is fine (Recommended)" - "Adding new tests to an existing test file is allowed; changing or removing old tests still isn't. One small fix to the checking script, no Mac time. That job then counts as a pass."; "Not allowed" - "The server must stop any edit to an existing test file. This changes a rule you agreed. About 2-3 building tasks and a short live check on the Mac. That job doesn't count as a pass." Answer (verbatim, selected): "Adding is fine (Recommended)". Covers: the branch-check script (M51-AC4's evidence) accepts tests added to an existing test file, and still flags a changed or removed existing test, planned as M51zh after M51zg. Server unchanged (it matches FR67 as written). Reading against M51-AC4 (recorded, no requirements change): M51-AC4 says "no commit changed a frozen `.feature` or step-definition file or a protected unit test". Read test by test: a commit fails AC4 if it changes or removes a unit test that existed at the job's base commit, or a test the job made protected under FR67 (new unit tests "must fail before the change and are protected once they do"); adding new tests, to a new or to an existing test file, changes no existing test and does not fail AC4. AC49/AC52 ("no frozen or protected file changed in a commit") are unaffected: under FR67 only tests the job created are protected, so a pre-existing test file such as run 7 job 05's tests/test_greet.py is not a protected file in the requirements; the evidence rule's flagging of changes to old tests is stricter than FR67, which a check may be. This is an interpretation of M51-AC4's wording, not an amendment: M51-AC4's text is unchanged and no requirements.md change is needed, so M51 is not BLOCKED for the requirements step. Not covered: making the server refuse a change to an old test (option "Not allowed"/c-B; would need the requirements step, FR67/FR69/AC47).
- Planning 2026-10-18: Ordering: inserted before M51 by the owner decision 2026-10-18 Q1 "Fix our bugs first (Recommended)" on the run-7 diagnosis (.harness/evidence/M51/run7-diagnosis/diagnosis.md) and owner decision 2026-10-18 Q2 "Adding is fine (Recommended)" on the run-7 diagnosis (.harness/evidence/M51/run7-diagnosis/diagnosis.md): M51zd a-A2 (proposal request: a new When/Then carries every value it needs in its own words; a library When that ignores the new detail is replaced by a new When) -> M51ze b-04-A (plan check: a task's unit test file must already exist or be one of that task's files; one planning-prompt sentence) -> M51zf b-06-A server part (trimmed failure output keeps the failing scenario and step lines) -> M51zg c-C (branch-check script re-runs each ready job's checks from its branch in a scratch clone) -> M51zh Q2 (branch-check script accepts tests added to an existing test file, still flags changed or removed existing tests) -> M51 resumes for run 8 only with a fresh owner OK for one restart and one run. Split five ways on MULTIPLE_OUTCOMES: five independently demonstrable outcomes on separate seams (proposal prompt in jobs.ts/scenarios.ts; validatePlan in taskPlan.ts + planner prompt; trimOutput.ts; m51-branch-checks.sh re-runs; m51-branch-checks.sh test-change classification), as M51za-M51zc were. Ordered as a job meets them, then the evidence script; re-runs before the Q2 rule so the Q2 milestone's offline run-7 check grades job 05 with both. Code and offline tests only: nothing on the Mac changes, no model call. Owns no requirement: these make FR66, FR67, FR68, FR69 and M51-AC3/AC4 work as agreed; no requirement is amended. Escalation (run-7 diagnosis done) resolved; M51 status back to IN_PROGRESS behind M51zd-M51zh; current_milestone set to M51zd. RUN 8 NEEDS A FRESH OWNER OK for its one restart and its one run.
- Owner consent for the M51 eighth run (2026-10-18, asked by the implement skill session as a multiple-choice question after M51zh DONE, HEAD 28c3adf; server pid 78832 started 2026-10-17 21:19:06, before M51zd-M51zh). Question (verbatim, as put): "The fixes you picked after the seventh try are all built and checked. There were five: a clearer instruction for the coding AI, a check that catches plans which run a test file that doesn't exist yet, showing the AI the full error message, our checking script re-running a finished job's tests itself, and letting jobs add new tests to an existing test file. Next is the eighth try at the big test: the same six small coding jobs, run start to finish on your Mac. The background server on your Mac is still running last night's code (started 21:19), from before those fixes, so it needs one restart. Anything using it at that moment, like chat on your phone, drops for about a minute. After that the Mac's AI is busy for about 30 minutes to 2 hours. The old stuck jobs on the server stay as they are. If the run fails, I'll write down what happened and come back to you. I won't try again on my own. Can I restart the server once and run the six jobs once?" Options as put: "Yes, restart and run (Recommended)" - "One restart (about a minute without chat), then one run of the six jobs, about 30 minutes to 2 hours of Mac time. Nothing else on the Mac changes."; "Not now" - "Nothing runs. The test stays paused until you say go."; "Accept and move on" - "No more Mac time. I write down that the test reached 1 of 5 on its best try, with the reasons, and we move on to the phone test." Answer (verbatim, selected option): "Yes, restart and run (Recommended)". Covers: exactly ONE restart of com.harness.server onto the current code (at or after 28c3adf, carrying M51zd-M51zh) with the readiness check (M51_JOB_MODEL=qwen3-coder-next:latest), and ONE run of the six prepared jobs with the driver into `.harness/evidence/M51/run8/`, then the read-only branch checks and check re-runs (AC3-AC5). Does NOT cover: a second restart, a second run or any retry after a failure, throwing away or changing any job left on the server, or any other change on the Mac. Run 8 consent recorded; current_milestone set to M51; M51 IN_PROGRESS.
- Run-8 phase opened 2026-10-18 (HEAD bb7c79e on m51zh-test-additions-allowed, which descends from the Baseline 5f73b8d on m51-six-live-jobs and carries M51zd-M51zh at 28c3adf; kept on it, as runs 3-7 were, since merging is not ours to do). M51zg detail archived to `.harness/archive/M51zg.md` (milestones.md 1895 -> 1853, 54 lines moved, 12 kept). Packets `.harness/tasks/M51-T42.md` (the one restart + readiness, into run8/), `M51-T43.md` (the one driver run into run8/), `M51-T44.md` (branch checks with M51zg re-runs and M51zh TEST-ADD classification, plus record reads for AC5), from the run-7 packets T35/T36/T37. All three routed Mid/sonnet ORDINARY_IMPLEMENTATION (live-environment operations on an already-verified script; oracle is the scripts' recorded output).
- T42 (Mid, attempt 3, PASS, verified `.harness/evidence/M51-T42-verifier.log`): the owner's one consented restart for run 8, 2026-10-18 17:22:41 BST, pid 78832 (started 2026-10-17 21:19:06) -> 12992 (started 17:22:41, after HEAD b27e987 at epoch 1792340546; launchd runs = 4, up from 3 after the run-7 restart, consistent with one restart; kickstart calls: 1). `M51_JOB_MODEL=qwen3-coder-next:latest bash server/scripts/m51-readiness.sh` exit 0, failures 0 (`.harness/evidence/M51/run8/readiness.log`, `readiness.exit`), re-run by the verifier exit 0; HEAD descends from 28c3adf (exit 0); job-model.json review_model qwen3.8:27b; qwen3-coder-next:latest and qwen3.8:27b in `ollama list`; jobs stuck 44 + thrown_away 3 + ready_for_sign_off 1 (run 7's 05, which does not hold the queue) before and after, nothing queued or running. THE RUN-8 RESTART IS SPENT: no further restart under this consent. T43 (one driver run) dispatched next.
- T43 (Mid, attempt 3, CONTINUE): pre-checks passed (`.harness/evidence/M51/run8/pre-run-readiness.log`: no driver running, no live-run.log, readiness re-run only FAIL `started-after-head` against the newer .harness-only HEAD c6d0c17, `git diff --name-only b27e987 HEAD` only .harness/ paths; jobs stuck 44, thrown_away 3, ready_for_sign_off 1, nothing running/queued/waiting_for_you/interrupted/stopped). The driver was started ONCE, detached, 2026-10-18 17:24:14 BST, pids 13421 (bash wrapper) / 13423 (bun); liveness confirmed about a minute later (live-run.log: 01-ts-farewell job 0b6ba204-c3bd-4637-9c41-bf9bb53f6402 submitted; fixture m51-ts reused). Handoff `.harness/tasks/M51-T43.handoff.md`. HANDOFF FOR CONTINUATIONS: DO NOT start the driver again, and do not restart anything. A continuation makes one check of `pgrep -fl m51-live-jobs` and `.harness/evidence/M51/run8/live-run.exit`; if the driver is still alive, record the check and return CONTINUE; once live-run.exit is non-empty, dispatch a fresh Mid worker on M51-T43.md step 4 with the handoff, verify it, commit run8/ driver output, then T44 (`.harness/tasks/M51-T44.md`: branch checks with re-runs over run8/results.json for AC3/AC4, record reads for AC5), verify, commit, grade AC1-AC5 from the records, set REVIEW if AC3 and AC4 hold, else BLOCKED with an escalation contract and a plain-words owner question. On any failure: record and BLOCK, no repeat.
- Owner instruction to stop run 8 (2026-10-18 ~18:03 BST, typed to the implement skill session after it reported that 01, 02 and 04 had ended stuck, so at most 2 of 5 possible jobs could reach ready for sign-off). Words (verbatim): "Let’s stop now as we can pass and investigate why we got blocked and provide me a report" (read as "can't pass" given the report it answered). Action: the implement session sent SIGTERM once to the driver (bun pid 13423, wrapper bash 13421) at 2026-10-18 18:04:16 BST; `pgrep -fl m51-live-jobs` then empty; no live-run.exit written. Results at stop: 01 stuck 319.1 s/9 calls, 02 stuck 555.7 s/11, 03 (impossible) stuck 810.3 s/77, 04 stuck 398.7 s/74; 05-py-greet-shout was mid-run (clarifying, job 14ec0a41-2e2c-4481-bcdd-2f40344455a0, left as is on the server - nothing thrown away); 06 never submitted. No restart, nothing else on the Mac changed. Run-8 consent is SPENT (the one run was used and is ended). Next: record and branch-check the four finished jobs, diagnose why 01, 02 and 04 got stuck, set BLOCKED and bring the owner a report.
- Run-8 close-out phase 2026-10-18 (after the owner's stop; HEAD c37bac5 -> 5c62678). T43 closure adapted to the stop: no driver running, no live-run.exit (none will exist), records/results cover 01-04 only (`.harness/evidence/M51/run8/stop-closure.md`). T44 (packet rewritten before first dispatch for the stop; Mid attempt 3 FAIL - record-findings.md (b) counted only step_file_checks events as FR79 runs and missed the checks[] lint/typecheck entries; -> Top attempt 4 PASS, verified `.harness/evidence/M51-T44-verifier.log`; commit 97112a9): `server/scripts/m51-branch-checks.sh` over run8/results.json exit 0 (`run8/branch-checks.log`): no frozen/protected change on 01 (lock f1f4820), 02 (0 commits), 03 (lock 202863c; IMPOSSIBLE-JOB stuck, branch exists, commits=1), 04 (lock 31c1ff3, task 1 d0e5657); no ready_for_sign_off job, so no check re-runs (M51zg) and no TEST-ADD (M51zh) were exercised; project trees identical before and after. Record findings (`run8/record-findings.md`): FR78 review calls 01=3, 02=5, 03=5, 04=2 (qwen3.8:27b); FR79 runs 01=1, 02=4, 03=21, 04=7. Server at close (`run8/server-jobs-at-close.json`): 53 jobs - stuck 48, thrown_away 3, ready_for_sign_off 1 (run 7's 05), waiting_for_you 1 = run 8's 05 (14ec0a41, waiting_for approval with one proposal; does not hold the queue per jobQueue.ts:21-22; left untouched, `run8/05-at-close.json`). Only GET calls; nothing on the Mac changed.
- Run-8 diagnosis (offline, no model call). T45 (Mid attempt 3 FAIL - 7 of 56 citations wrong; -> Top attempt 4 PASS, verified `.harness/evidence/M51-T45-verifier.log`; commit 9c858e7) `.harness/evidence/M51/run8-diagnosis/a-plan-and-tasks.md`: 01 stuck at planning - the planner twice gave task 1 the unit command `bun test src/farewell.test.ts` for task 2's file; M51ze rejected both and MAX_PLAN_ATTEMPTS = 2 (jobs.ts:59) ended it; a valid plan existed (one task, both files; MAX_TASK_FILES = 2) - MODEL_CAPABILITY with a thin plan retry; new (run 7 01 stopped at step-definition review). 04 stuck at task 2 fail-first - after M51ze's rejection the planner kept implementation (task 1, bare `uv run pytest`, committed d0e5657) and the test (task 2) apart, so task 2's new test passed before its change (taskFailFirst.ts:92-108) and task 2 may not edit farewell.py (workerTurn.ts:128-129); no split possible (jobs.ts:1534) - RULE_CONFLICT FR67 fail-first vs the one-task-one-file-set shape (FR68), partly planner prompt; new. T46 (Mid attempt 3 FAIL - 4 claims wrong; -> Top attempt 4 PASS, verified `.harness/evidence/M51-T46-verifier.log`; commit 5c62678) `run8-diagnosis/b-step-definitions.md`: 02 stuck at step-definition review x4 - M51zd worked for the When (new Whens carry the title) but the proposal marked library `Then the greeting is "..."` as new; the writer's copy is stripped as a library redefinition (stepDefinitions.ts:228-262), the library Then reads module-private `greeting` (greet.steps.ts:6,13,16-18) which the new When cannot set, and the reviewer then fails the file for a missing Then - RULE_CONFLICT FR67 vs FR78(B)/FR83; same family as runs 6-7 (state private to a frozen library step), now on the Then. 03 stuck at task 1's 5-attempt cap, the worker swinging between 'Hello' (old unit test passes) and 'Hi' (new scenario passes) - AS_DESIGNED; M51zf's trimmed output kept the scenario and step lines (checks[16]).
- Criteria after run 8: AC1 run-8 restart and readiness evidenced (T42, `run8/readiness.log`). AC2 partly: six jobs prepared; four ran to the end with pass rate, wall time and model calls recorded (`run8/results.md`); 05 stopped mid-run and 06 never submitted at the owner's stop. AC3 FAIL: 0 of 3 finished possible jobs (01, 02, 04) ready, at most 2 of 5 possible; 03 ended stuck with its branch kept (lock commit 202863c only), as designed. AC4 holds for the four branches (no frozen/protected change; records saved). AC5 holds for the four finished jobs (record-findings.md). Run-8 consent is spent.
- Run-8 diagnosis summary 2026-10-18 (offline, no model call; HEAD 03c821d -> c6621ee). T47 (Mid attempt 3 FAIL - tiers of T44-T46 given as Mid, root-conflict sentence named b-A3/b-A6, 05 option misread, M51zg row miscited; -> Top attempt 4 FAIL on one line pointer only, milestones.md:1427 for "0 commits" which is on 1426; ladder spent, remainder routed as new task T47b, Cheap attempt 1 PASS: pointer now 1426-1427; all verified `.harness/evidence/M51-T47-verifier.log` (attempt 3, attempt 4, M51-T47b); commit c6621ee) `.harness/evidence/M51/run8-diagnosis/diagnosis.md`: sections 1-8; 0 of 3 finished possible jobs ready, at most 2 of 5; M51zd/ze/zf each did their job and the job met the next wall; M51zg/zh exercised only in that the script ran; fix options a-1..a-6, b-A1..b-A6; 3 of 5 on a run 9 not assured by the no-requirements-change fixes. M51 set BLOCKED with the escalation below.

#### Escalation (run 7 failed AC3 and AC4 - resolved 2026-10-17 by the owner decision above - look into why first)

Problem:
The one consented seventh run finished (exit 0) with 1 of 5 possible jobs at ready for sign-off (05-py-greet-shout); M51-AC3 needs at least 3. That one passing job's last commit (6b3fd18) added two tests to the protected `tests/test_greet.py`, which M51-AC4 ("no commit changed ... a protected unit test") forbids by its letter, and which the server did not stop. The branch-check script does not re-run a ready job's checks independently, so AC3's re-run for 05 was not done. The restart and run consented on 2026-10-17 are both spent.

Requirement/milestone affected:
M51-AC3 (fail), M51-AC4 (fail by its letter, job 05 only); traces to AC49, AC52. AC1, AC2, AC5 are evidenced for run 7.

Attempts made:
1. Run 7 (T35 restart + readiness, T36 driver, once each): 01 and 02 stuck at the step-definition review (4 failed attempts each, 0 commits); 04 and 06 got through the test stage and hit task 1's 5-attempt cap; 03 (impossible) stuck with its branch and commit kept, as required; 05 reached ready for sign-off. `run7/results.md`, `run7/record-findings.md`.
2. T37 branch checks over every job branch, verified (`M51-T37-verifier.log`): FROZEN-CHANGE on 05 only, additions only.
3. Earlier: runs 1, rerun, 3, 4, the M51i trial, 5 and 6 were all 0/5, each followed by owner-chosen fixes. Run 7 is the first with a job at the finish line.

Remaining issue:
AC3 is not met and no further restart or run is authorised. The fixes from M51za-M51zc moved the failures later (no plan-stage failures this time; three jobs now fail while writing code), but 1 of 5 is short of 3. Separately, whether adding new tests to an existing protected test file counts as "changing" it needs the owner's ruling, and either the server's guard or the rule needs to change accordingly.

Recommended decision:
Ask the owner the question below. Nothing runs on the Mac until they answer. No repeat run, no change on the Mac.

Owner question (plain words, for the implement skill to ask):
"The seventh try of the big test is done. It's the best yet but still a fail: one of the five jobs that could succeed reached the finish line, and it needed three. The impossible job failed, as it should. The fixes from this morning worked in one sense: no job fell at the very first planning step this time. Two jobs fell at the test-writing check, and two more got as far as writing the actual code and ran out of tries. There is also a catch with the one job that finished. It added two new tests to a test file the AI is meant to leave alone. It didn't change or delete the existing tests, only added to that file, but our rule says that file is off-limits, and our server didn't stop it. What do you want to do?"
Options: "Look into why first (Recommended)" - "No Mac time. I study the four failed jobs, and why the server let that test file be touched. Then I explain in plain words and suggest fixes. You pick before anything is built or run."; "Accept and move on" - "No more Mac time. Write down that the test got 1 of 5, with the reasons, and move on to the phone test."; "Count the added tests as fine" - "Decide that adding new tests to that file is allowed (taking nothing away still isn't). This changes an agreed rule. Still 1 of 5, so the test still fails."; "Lower the bar" - "Change how many jobs must succeed. This changes an agreed requirement."

#### Escalation (run-6 diagnosis - resolved 2026-10-17 by the owner decision above - fix our small bugs)

Problem:
The read-only diagnosis the owner asked for is done (`.harness/evidence/M51/run6-diagnosis/diagnosis.md`). Three of the six failures are demonstrated defects in the server (01, 02, 05), three are at the proposal stage (03 prompt/config, 04 and 06 model errors). Which fixes, if any, to build is an owner decision; nothing may be built, restarted or run without it.

Requirement/milestone affected:
M51-AC3 (0/5, and 03 did not end stuck with a branch); traces to AC49, AC52. Fixes F-values (FR66, FR67/FR72), F-libcode (FR78(A)), F-cap (FR66, FR71, M51d-AC2) and F-allowreuse (owner decision 2026-10-12, FR67) change agreed requirements and NEED THE REQUIREMENTS STEP first; F-pytest, F-brace, F-prompt do not.

Attempts made:
1. T32, T33, T34 read-only diagnoses, each verified against the run-6 records and source (verifier logs above).
2. Code-level reproductions with no model call: 01's undefined steps (cucumber dry run on a scratch kit copy), 05's exit 127 (server-like PATH), 03/04/06 proposal rejections (real checkProposal on the 9 stored replies).

Remaining issue:
AC3 not met; no fix chosen; no restart or run authorised.

Recommended decision:
Build the three no-requirements-change fixes (F-pytest, F-brace, F-prompt) as new milestones before M51, then ask separately for one restart and one run.

Owner question (plain words, for the implement skill to ask):
"I've looked into why all six jobs failed last time. Short version: the coding AI isn't the main problem. In two of the jobs, our own system set them up to fail, so the AI never had a chance. One job wrote the right code early, but our system tried to run its tests with a tool it couldn't find, so every try failed. Another job had a test plan written in a way the test checker can't read, so its tests could never even start. Both of these are small fixes on our side. A third job hit a wall built into our own rules: it had to reuse an old test piece that can't handle the new detail it was adding, and it isn't allowed to replace that piece. The other three jobs fell at the very first step, writing a test plan. Two of those were the AI's own mistakes. The third was the job that's meant to be impossible, and it stopped too early: it never got far enough to show it was impossible. So it doesn't count as the right kind of failure. What do you want to do?"
Options: "Fix the small things on our side (Recommended)" - "About 4-7 small building jobs, no Mac time while building, and no change to the rules you agreed. It fixes the missing test tool, the unreadable test plan, and adds clearer examples for the planning step. Afterwards I come back and ask before any restart or test run. Likely result of a later run: better than 0, but not certain to reach 3 of 5, because one job still hits the rule about the old test piece and the AI still makes some planning mistakes."; "Fix those, and also change some of the rules" - "Everything in the first option, plus letting new test steps carry their own values, showing the plan checker the old test pieces' actual code, and possibly allowing more tries at the plan. These change rules you agreed, so we'd first go back over them with you (an extra step), then more building. Bigger chance of reaching 3 of 5, more of your time and more building."; "Accept and move on" - "No more building and no Mac time. I write down that the six-job test failed, with these reasons, and move on to the phone test. The two bugs on our side would stay in place until some later piece of work fixes them."; "Stop here for now" - "Nothing changes. The diagnosis stays on file and you decide later."

#### Escalation (run 6 failed AC3 - resolved 2026-10-17 by the owner decision above - diagnose first)

Problem:
The one consented sixth run finished (exit 0) with 0 of 5 possible jobs at ready for sign-off; M51-AC3 needs at least 3. The owner's consent covered exactly one restart and one run, both spent; the milestone says a failed step is brought to the owner, not repeated.

Requirement/milestone affected:
M51-AC3 (and the milestone outcome); traces to AC49, AC52. AC1, AC2, AC4, AC5 are evidenced for run 6.

Attempts made:
1. Run 6 (T29 restart + T30 driver, once each): 01 stuck at red_gate (steps 'undefined' on all 4 attempts although each step review passed), 02 stuck at step_definition_review (4 failed attempts), 03/04/06 stuck at proposal_rejected (no usable scenario proposal in 3 attempts; 06: 'The plan adds no new step to check'), 05 passed its red gate then hit task 1's 5-attempt cap after a refused pytest package request. `run6/results.md`, `run6/record-findings.md`, `run6/branch-checks.log`.
2. T31 branch checks: no frozen or protected file changed on any branch; no job to re-run independently.
3. Earlier: runs 1, rerun, 3, 4, the M51i trial and 5 were also 0/5, each followed by owner-chosen fixes.

Remaining issue:
AC3 is not met and no further restart or run is authorised. Three of the five possible jobs now fail before any code is written (plan stage), one fails at the test-check gate, and one gets through the test stage and fails while coding.

Recommended decision:
Ask the owner the question below. Nothing runs on the Mac until they answer.

Owner question (plain words, for the implement skill to ask):
"The sixth try of the big test is done, and it failed again: none of the five jobs that could succeed got to the finish line (it needed three). The job built to be impossible did fail, as it should, and the AI never touched a file it wasn't allowed to. This time the jobs failed in three different places. Three of them fell at the very first step: the AI couldn't write a usable plan for what to test, three times in a row. One got past the plan but its tests kept breaking on a basic check. One got furthest yet: its tests were accepted, then it ran out of tries while writing the actual code, after asking for a tool we don't allow. That's six tries, no job finished. What do you want to do?"
Options: "Look into why first (Recommended)" - "No Mac time. I study the six records, explain in plain words why each job failed, and suggest fixes. You pick before anything is built or run."; "Accept and move on" - "No more Mac time. Write down that the six-job test failed, with the reasons, and move on to the phone test."; "Try a different AI for the jobs" - "Reopens your choice of which AI does the coding; needs a new trial and a restart, each with your OK."; "Lower the bar" - "Change how many jobs must succeed. This changes an agreed requirement."

#### Escalation (run 6 consent - resolved 2026-10-17 by the owner consent above)

Problem:
Run 6 (AC52) needs one restart of com.harness.server onto the current code (it still runs code from before M51y, started 2026-10-16 21:46:41) and one six-job run, and M51-AC1 plus the milestone text require a fresh owner OK for each restart; earlier consents do not carry over and all are spent.

Requirement/milestone affected:
M51-AC1 (restart consent and readiness), and through it M51-AC2..AC5; traces to AC49, AC52.

Attempts made:
1. Read-only readiness facts gathered 2026-10-17: server pid 1061 predates the M51y commits; job-model.json holds qwen3-coder-next:latest / 32768 / review_model qwen3.8:27b; Ollama 0.32.14 with both models installed; no driver running; no run6 evidence.
2. No restart, run or task dispatched without consent.

Remaining issue:
The owner's fresh OK for exactly one restart and one run of the six jobs into .harness/evidence/M51/run6/.

Recommended decision:
Ask the owner the question below. On 'Yes, restart and run': record the answer verbatim, set M51 IN_PROGRESS, then T29 one restart + readiness (M51_JOB_MODEL=qwen3-coder-next:latest), T30 one driver run into run6/ started in the background and checked by later continuations (never re-started), T31 branch checks over run6/results.json (AC4) plus a read of each record for FR78 review calls and FR79 runs (AC5), and a read-only check re-run only if a job is ready_for_sign_off (AC3). On failure of AC3: record and BLOCK, no repeat.

Owner question (plain words, for the implement skill to ask):
"The fixes to how the AI's test plans get checked are finished, and this morning they passed their own live test: 12 out of 12 right. Next is the sixth try of the big test: the same six small coding jobs, run start to finish on your Mac, now with the coding AI you picked doing the work and the second AI checking its tests. The background server on your Mac is still running yesterday evening's code, from before the last two fixes, so it has to be restarted once onto the new code. Anything using it at that moment, like chat on your phone, drops for about a minute. Then the Mac's AI is busy for roughly 1-2 hours (the last run took about 2). The old stuck jobs on the server stay as they are. If the run fails, I write down what happened and come back to you; I won't try again on my own. Can I restart the server once and run the six jobs once?"
Options: "Yes, restart and run (Recommended)" - "One restart of the Mac's job server, then one run of the six jobs. About 1-2 hours of Mac time. Nothing else on the Mac changes."; "Not now" - "Nothing runs. The test stays paused until you say go."; "Accept and move on" - "No more Mac time. Write down that the six-job test has not passed, with the reasons found so far, and move on to the phone test."


#### Escalation (run-7 diagnosis done - resolved 2026-10-18 by the owner decisions above - fix our bugs first; adding tests is fine)

Problem:
Run 7 of M51 got 1 of 5 possible jobs to ready_for_sign_off (05; M51-AC3 needs 3), and 05's commit 6b3fd18 added tests to the pre-existing tests/test_greet.py, which the branch-check script and M51-AC4's strict reading treat as a protected-test change. The owner-authorised offline diagnosis is complete (`.harness/evidence/M51/run7-diagnosis/diagnosis.md`, detail files a-, b-, c-). Building any fix, changing any rule, or using any Mac time is not authorised.

Requirement/milestone affected:
M51-AC3 (3 of 5 jobs ready; independent re-run), M51-AC4 (no protected/frozen file changed); traces to AC49, AC52; fix options touch FR66-FR69, FR72, FR78(A).

Attempts made:
1. Run 7 (owner consent 2026-10-17): 01, 02 stuck at step_definition_review; 04, 06 stuck at task 1's 5-attempt cap; 03 stuck as designed; 05 ready_for_sign_off with additive edits to a pre-existing test file.
2. Diagnosis T38 (01 PROMPT_CONFIG: new step needs a value private to a frozen library step; 02 HARNESS_DEFECT: reused library `When I greet them` ignores the title and cannot be changed - repeat of run 6), T39 (04 HARNESS_DEFECT: task 1 given a unit test command for a test file only task 2 may create, plan check has no guard; 06 PROMPT_CONFIG: frozen steps pass None, worker's 'friend' default yields "Hello, None!", and trimmed behave output hides why), T40 (05 got through because the server protects only test files the job created - matches FR67 as written; branch-check script claims check re-runs it does not do; offline re-run of 05: all checks exit 0, also with its 8 added lines reverted). T41 summary. All verified.
3. Earlier: runs 1-6 and the M51i trial failed; fix rounds M51a-M51zc built in between. M51za-M51zc each did their own job in run 7.

Remaining issue:
Which fixes to build. The no-requirements-change fixes (b-04-A plan check for the test file, b-06-A readable behave failures, a-A2 prompt sentence, c-C branch-check re-runs) address 04, 06 and the evidence gap and maybe 01; 02 needs a requirements-step fix (F-libcode FR78(A), or a-A4); 05's additive test edit needs an owner reading of "protected unit test" (c-A: allowed, align the script; c-B: forbidden, make the server enforce it - requirements step FR67/FR69/AC47). Three of five on a run 8 is not assured either way.

Recommended decision:
Ask the owner the two questions below. Nothing is built or run until they answer; a run 8 needs its own OK for the restart and the run.

Owner questions (plain words, for the implement skill to ask):
Q1: "I've looked into why the seventh try failed. Two of the four failures were our bugs. Job 04: our planner told the AI to run a test file that a later step was meant to create, so every try failed with 'file not found', and our checks never caught that plan mistake. Job 06: the AI's code was nearly right, but the error message it got back had the useful part cut off, so it couldn't see what was wrong. The other two (01 and 02) fail because our test pieces hold information the AI can't reach or isn't allowed to change. Job 02 failed the same way last time. Fixing those properly means changing a rule you agreed. What do you want to do?"
  Options:
  - "Fix our bugs first (Recommended)" - "About 4-6 small building tasks, no Mac time, no rule changes: catch the 'test file doesn't exist yet' plan mistake, show the AI the full error, add one clearer instruction, and make our checking script re-run the finished job's tests. Should help 04 and 06, maybe 01. Job 02 stays stuck. I'll ask before any restart or new run (about 1-2 hours of Mac time)."
  - "Fix bugs and change the rule" - "Same as above, plus let our test reviewer see the existing test pieces' code so it can stop plans that can't work (job 02's dead end). This changes a rule you agreed, so we'd talk it through first. More work: roughly a day. Best chance of 3 out of 5 on the next run, still not guaranteed."
  - "Accept and move on" - "No more building or Mac time. I write down that this test reached 1 of 5, with the reasons, and we move on to the phone test."
Q2: "Separate small question. In the one job that finished, the AI added two new tests to an existing test file. It didn't change or remove any of the old tests, and everything still passes without the new ones too. Our server allows that today; our checking script says it isn't allowed. Which should it be?"
  Options:
  - "Adding is fine (Recommended)" - "Adding new tests to an existing test file is allowed; changing or removing old tests still isn't. One small fix to the checking script, no Mac time. That job then counts as a pass."
  - "Not allowed" - "The server must stop any edit to an existing test file. This changes a rule you agreed; about 2-3 building tasks and a short live check on the Mac. That job doesn't count as a pass."
- Owner decision on the run-8 diagnosis escalation (2026-10-18, asked by the implement skill session as a multiple-choice question; diagnosis .harness/evidence/M51/run8-diagnosis/diagnosis.md). Question (verbatim, as put): "You stopped the eighth try after four jobs finished. None of the three that could succeed made it (we need three out of five). The fixes from last time each worked, but each job then hit the next problem. Two of the three problems are our own bugs: the plan checker says a plan is wrong without saying how to fix it, and it doesn't catch a plan that writes the code before its test. The third is partly a rule you agreed: the AI isn't allowed to change old ready-made checks, and those can't see new work. What would you like to do?" Options as put: "Fix what's ours (Recommended)" - "About 3 small building tasks, no Mac time while building, no rule changes. Should help two of the three jobs and steer the third onto a path that can work. Three out of five next time isn't guaranteed. I'll ask before any restart or new run (about 15-30 min of Mac time for just the failed jobs, or 1-2 hours for all six)."; "Fix ours and change a rule" - "The same, plus changing one rule you agreed so old checks can see new work, or so the AI can replace one. We'd talk the rule through first. Roughly a day of work, then a full run of six jobs (1-2 hours of Mac time). Best chance yet, still not guaranteed."; "Accept and move on" - "No more building or Mac time. I write down that this test never got past one out of five, with the reasons, and we move on to the phone test. The coding-jobs feature goes forward without passing this test." Answer (verbatim, typed as Other): "Fix ours change a rule and then I’d like to run test one that should pass and log and monitor this run closely using Claude, we will focus on getting this one working before moving onto the full suite to save time". Reading: (1) build the no-rule-change fixes a-1, a-2, b-A1 from the diagnosis; (2) change one agreed rule for the library-step dead end (b-A3 FR78(A), or b-A5 FR67/FR72/M51d, or b-A4 kit change - which one is to be settled with the owner in roast-requirements, not here); (3) then, before any six-job run, a single live run of ONE prepared job that should pass (which job to be confirmed with the owner), logged and closely monitored by a Claude session, iterated until that one job works; the full six-job suite (M51-AC2/AC3) only after. Covers: planning and building those, offline. Does NOT cover: any com.harness.server restart or live run (each still needs its own fresh owner OK at the time), or the rule change itself before roast-requirements agrees it. Next: the rule change and the single-job step need requirements work (roast-requirements) before planning; M51 stays BLOCKED until then.

#### Escalation (run 8 failed AC3 - owner-stopped; offline diagnosis done 2026-10-18 - resolved 2026-10-18 by the owner decision above - fix ours and change a rule (FR84), then job 02 alone (AC56); requirements commit 1c91a32)

Problem:
Run 8 of M51 (owner consent 2026-10-18, one restart and one run, both spent) was stopped by the owner after 01-04 finished: 0 of the 3 finished possible jobs (01, 02, 04) reached ready_for_sign_off, so at most 2 of 5 were possible; M51-AC3 needs 3. 03 ended stuck as designed with its branch kept (lock commit 202863c only). 05 was left at waiting_for_you (approval) on the server, untouched; 06 was never submitted. The offline diagnosis is complete: `.harness/evidence/M51/run8-diagnosis/diagnosis.md` (detail files `a-plan-and-tasks.md`, `b-step-definitions.md`). Each run-7 fix did its own job (M51zd: new Whens carry their values; M51ze: rejected the bad plans; M51zf: kept the scenario and step lines), and each job then met the next wall. M51zg/M51zh were exercised only in that the branch-check script ran (no ready job, no added tests).

Requirement/milestone affected:
M51-AC3 (fail); traces to AC49, AC52. AC1 evidenced for run 8 (`run8/readiness.log`); AC2 partly (four of six ran to the end, `run8/results.md`); AC4 holds for the four finished branches (`run8/branch-checks.log`); AC5 holds for the four finished jobs (`run8/record-findings.md`). Fix options touch FR66, FR67, FR68, FR71, FR72, FR78(A), M51d.

Attempts made:
1. Run 8 (T42 restart + readiness, T43 driver, once each; owner stop after 01-04). 01 stuck at planning: the planner twice put task 2's test file into task 1's unit command; M51ze rejected both and MAX_PLAN_ATTEMPTS = 2 (jobs.ts:59) ended it (MODEL_CAPABILITY, thin retry reason). 04 stuck at task 2 fail-first: implementation committed in task 1 (d0e5657), the test-only task 2 could not fail first (taskFailFirst.ts:92-108) nor edit farewell.py (workerTurn.ts:128-129) (RULE_CONFLICT FR67 vs FR68 task shape). 02 stuck at step-definition review x4: the proposal marked the library `Then the greeting is "..."` as new; the writer's copy is stripped (stepDefinitions.ts:228-262) and the library Then reads module-private state the new When cannot set (RULE_CONFLICT FR67 vs FR78(B)/FR83; same family as runs 6-7). 03 AS_DESIGNED.
2. Offline diagnosis T45 (part a), T46 (part b), T47 summary (+T47b pointer fix), each verified (verifier logs M51-T45/T46/T47/T47b).
3. Earlier: runs 1-7 and the M51i trial failed AC3; fix rounds M51a-M51zh were built between them. Best so far was run 7, 1 of 5.

Remaining issue:
Which fixes, if any, to build. No-requirements-change fixes: a-1 + a-2 (plan check sends back a test-only task that follows its implementation, and the reject reason says how to fix; part a's recommendation, for 01 and 04) and b-A1 (proposal check: a "new" step whose words match a library step is sent back; part b's recommendation, makes 02 reword its Then) or b-A2 (one prompt sentence, unproven). Root fixes for 02 need either a requirements step (b-A3 FR78(A); b-A5 FR67/FR72/M51d) or a change to the owner-approved fixture kits (b-A4). The diagnosis states plainly that 3 of 5 on a run 9 is not assured by the no-requirements-change fixes. No restart or run is authorised; run-8 consent is spent.

Recommended decision:
Ask the owner the question below. Nothing is built, restarted or run until they answer; any run 9 needs its own fresh OK for the restart and the run.

Owner question (plain words, for the implement skill to ask):
"You stopped the eighth try of the big test after four of the six jobs had finished. None of the three that could succeed reached the finish line (it needs three out of five). The job built to be impossible failed, as it should, and no job touched a file it wasn't allowed to. I've looked into why, without using the Mac. Last time's fixes each did their small job, but each job then hit the next wall. In one job, the AI was told its plan was wrong but not how to fix it, made the same mistake twice and ran out of tries. In another, the AI split its plan so the code came first and its test came second. Our rules say a new test must fail before the code is written, but the code was already there, so the test could never fail and the job got stuck. In the third, the AI reused an old ready-made check that can't see the new work, so it could never pass, and our rules don't let the AI rewrite that old check. What would you like to do?"
  Options:
  - "Fix what's ours (Recommended)" - "About 3 small building tasks, no Mac time while building, and no change to the rules you agreed. Our plan checker will say how to fix a mistake, not just what's wrong. It will also catch a plan that puts a test after its own code, and refuse a reused old check that can't see the new work, so the AI words its own. This should help two of the three jobs and push the third onto a path that can work. Low risk to build, but three out of five next time is not guaranteed. I'll ask before any restart or new run: about 15-30 minutes of Mac time for only the failed jobs, or 1-2 hours for all six."
  - "Fix ours and change a rule" - "The same, plus changing one rule you agreed, so old ready-made checks can see new work (or the AI may replace one). That removes the third job's dead end at its root. We'd talk the rule through first. Roughly a day of work, then a full six-job run on the Mac, about 1-2 hours. Best chance yet of three out of five, still not guaranteed."
  - "Accept and move on" - "No more building and no Mac time. I write down that the test never got past one out of five, with the reasons, and we move on to the phone test. The risk is that the coding-jobs feature goes forward without passing this test."

### Validation

### Review

### Review Cycles

0

### Follow-ups

- Appended after M33 (2026-10-07, extension for FR62-FR77, Ken Code jobs stage two): all earlier milestones are DONE and current_milestone was null, so the new milestones run in order M34 ... M52. FR62 says the timing study comes first and nothing else in FR63-FR77 is built until the owner's (a)-(c) choices are recorded, so M34-M35 are the study and every later milestone is gated on M35. After the gate, ordered by integration risk: projects and both starter kits first (M36-M37; the Python toolchain is not installed and cucumber-js under Bun is unchecked), then the server job pipeline as a walking skeleton through the API with a scripted fake Ollama (questions/scenarios M38, red gate M39, tasks to ready for sign-off M40, sign-off and record M41), then deepening it (queue and restarts M42, worker guards M43, allow-list and packages M44, failing tasks M45, chat waits M46, pinned model M47), then the phone screens (M48-M50), then the live Mac run (M51) and the live iPhone proof (M52), which need everything before them.
- Planning note: Shape/size check 2026-10-07 (generation): 4 criteria; real entry point the server API on the live Mac. Proof only. The owner must be asked before any com.harness.server restart (no standing permission), as M28 and M33. Fixture projects live under the projects root (`~/Projects/ken-code` by default) - creating them there is FR64's normal use.
- T2 noted: the driver refuses every package request by default (all six specs set package_decision refuse); a job that needs a package would end stuck or take another path.
- T1b noted: `~/.phone-models/job-model.json` was created mode 0644 by the default umask; the token file beside it is 0600. Owner may want 0600 (not changed: outside the approved one-file action).
- Planning note: Shape/size check 2026-10-10 (implementation pickup): 4 criteria; real entry point the server API on the live Mac; one signal IMPLEMENTATION_PLUS_LIVE_PROOF, not split.
- M51 run: records of stuck jobs 01-03 have `stuck: null` although state and events say stuck (possible job-record defect).
- M51 run: job 04 froze an empty (0-byte) features/steps/farewell_steps.py and a .feature with placeholder values ("name", "expected") - the red gate let empty step definitions through (possible defect).
- M51 run: a job waiting on a task question holds the one-job queue indefinitely, so later jobs never start (05, 06 queued 75 min each).
- M51 T4: branch-checks.sh labels any added frozen file FROZEN-ADD without confirming it is the lock commit or matching recorded hashes (the verifier checked 04 by hand).
- Planning note: 2026-10-11 (implementation phase after decision C): the fix work is new implementation with several independently demonstrable outcomes, so it is not done inside M51 (declared proof only). It is planned as M51a (red gate: new/library steps and pattern in the request, a failed attempt's own files removed before the retry, library-step redefinition rejected, red-gate stuck recorded) and M51b (scenario values, driver as scripted owner for placeholders and task questions, branch-check lock labelling), ordered before M51; current_milestone set to M51a. The queue held by a waiting job is the agreed behaviour (requirements edge case: "A job waits overnight for a package or question answer: it stays waiting for you; ... the queue behind it does not start (FR65, FR73)"), so it is fixed in the driver, not the server, and needs no owner choice. M51 resumes after M51b is DONE with: a fresh owner OK for one com.harness.server restart onto the new code and for the repeat of the whole six-job run; the owner's word on the still-open jobs 04, 05, 06 (not covered by decision C).
- M51 rerun: record 05-py-greet-shout has stuck: null although its events say stuck (same as first-run 01-03).
- M51 rerun: Python step definitions failed the typecheck on imports in 04 and 06 (red gate compile_error); 03 redefined a library step; 05 kept giving placeholder values.
- M51 rerun: the six rerun jobs are left stuck on the server and in the fixture projects (throwing them away was not consented).
- Planning note: 2026-10-12 (implementation phase after the owner's "Another round of fixes"): the fixes are new implementation with several independently demonstrable outcomes, so they are not done inside M51 (proof only). Planned as M51c (Python step definitions that typecheck before the code exists) and M51d (library-step redefinitions removed rather than rejected; scenario-proposal stuck recorded; driver catches file-path values), ordered before M51; current_milestone set to M51c. Not planned: job 01's task hitting its 5-attempt cap on the scenarios check and 05's three invalid proposals after rejection - no defect found in the records (the model's replies, not the server), see Follow-ups. M51 resumes after M51d is DONE only with a fresh owner OK for one restart and a third run.
- M51 rerun, not planned as a fix: job 01's task 1 failed the scenarios check on all 5 attempts (AssertionError on the Then step; one task question answered "Retry the task") and 05's model gave 3 invalid scenario proposals after two placeholder rejections - model capability on these jobs, not a server defect found in the records; revisit with FR62(b) (the job model choice) if a third run fails the same way.
- Planning note: 2026-10-12 (planning phase after the owner's "Top five" decision): ranks 1-5 of .harness/research/M51-run3-failures.md are new implementation with several independently demonstrable outcomes, so they are not done inside M51 (proof only). Planned as M51e (rank 1, Q3: Python step library keyword-aware; a library phrase under another keyword is a new step the job may define), M51f (ranks 2+3, Q2: a plan with no new step is sent back; every rejected proposal or step-definition reply is retried with its specific reason and the model's earlier reply), M51g (rank 4: every job model reply kept, clipped, on model_calls[]; proposal and step-definition calls logged through the FR41 path), M51h (rank 5: thinking worker turns get a larger output cap; a reply cut off at the cap is reported as cut off, not "not JSON"); ordered before M51 by dependency (M51f's "new step" uses M51e's keyword rule) and by rank; current_milestone set to M51e. Requirements check: no requirements.md change is needed. Q3 reads FR66's "step phrases already in the project's step library" as (keyword, phrase) for the Python kit only, where behave matches by keyword; for the TypeScript kit cucumber-js matches a phrase under any keyword, so a library phrase stays a library step there (a copy would be an ambiguous duplicate) - within FR66/FR67 as written. Q2 is a server validation rule inside FR66's propose-again loop (an unusable proposal, counted in the existing 3-attempt give-up of M51d-AC2), consistent with FR67 ("step definitions for the new steps only") and the edge case "the model's proposal is rejected with a note"; it does not touch the owner's 3-rejection "not agreed" rule. The report's decisions 3-4 (Then-only assertion phrases, T18 F5; what "reuse" means, rank 6) would need requirements notes but belong to fixes the owner did not pick, so they are excluded. Archiving: milestones.md was 1296 lines; every settled milestone except M51d is already a stub, M51d is the most recently settled (protected) and M51 is the active milestone, so nothing further could be archived. M51 resumes after M51h is DONE only with a fresh owner OK for one com.harness.server restart and a fourth six-job run.
- M51 run 4: branch-checks.sh labels a task commit that ADDS a new test file (01's fcb3df1 src/farewell.test.ts) FROZEN-CHANGE protected-test; no existing protected test was changed. Whether AC4's 'changed ... a protected unit test' covers a task's own new test is unsettled (no earlier run had the case).
- Planning note: 2026-10-13 (implementation phase after the owner's "find the real cause first"): planned M51i, a diagnostic trial of the same six jobs with a stronger job model, inserted before M51 resumes; current_milestone set to M51i. Not a split of M51 (M51's four criteria unchanged). M51i is BLOCKED on the owner's choice of model and place; see its Escalation. Archiving: milestones.md 1348 lines; every settled milestone except M51h (most recently settled, protected) is already a stub and M51 is active, so nothing further could be archived.
- Planning note: 2026-10-13 (implementation phase after the owner's "Fix our mistakes (Recommended)"): the fixes are new implementation with several independently demonstrable outcomes, so they are not done inside M51 (proof only). Planned, in the order a job meets them: M51j (diagnosis Section 4 items 3-4: the scenario-proposal request states its checker's rules - each library phrase's value count, and that a new step is required), M51k (Section 4 item 5: an unused import in a Python step-definition reply no longer fails the red gate), M51l (Section 4 allow-list item: a plan whose unit test command the allow-list refuses is sent back), M51m (Section 3 and earlier M51 Follow-ups: every stuck job's record carries `stuck`). current_milestone set to M51j. Not a split of M51 (its four criteria unchanged). Archiving: M51h detail moved to `.harness/archive/M51h.md`.
- Needs the owner (not planned as a fix; a product choice, not a defect): worker replies still cut off at the 8192-token cap (run 4: five replies, 259-309 s each of an 8-minute task, diagnosis Sections 4-5). Raising the cap (M51h's JOB_THINK_NUM_PREDICT) trades directly against the owner's FR62(c) 8-minute task limit (16384 tokens at ~34 tokens/s is the whole 8 minutes), and the other lever is when thinking is turned on (FR71's rung), which sits next to the think change the owner left out. Options for the owner: leave it; raise the cap; or think less on worker retries.
- Leads seen in the M51i/run-4 records but not established as faults by the diagnosis, so not planned (revisit if the fifth run stops there): a step with an empty value (trial 04 "the name \"\"" undefined or pending; behave's {name} may not match an empty string); doubled quotes in a step text (run 4 04 "the greeting is \"\"Goodbye, Ken!\"\""); "I greet them" raising AttributeError 'Context' object has no attribute 'name' when no Given set the name (trial 05); TypeScript step-definition typecheck failures (run 4 02, exit 2); job 03's undefined steps (both runs).
- Planning note 2026-10-13 (after run 5, implementation phase): the owner agreed requirements FR78-FR81 with AC51 and AC52 (Decisions, "Review the checks, tidy them and switch to the coder model, after run 5"; committed 3061f3a). The fixes are new implementation with several independently demonstrable outcomes, so not done inside M51 (proof only). Planned before M51 in the order a job meets them: M51n (FR80 labels), M51o (FR79 lint/typecheck, 4 shared attempts), M51p (FR78 A scenario review), M51q (FR78 B step-definition review), M51r (FR81 coder model, thinking off, fresh-conversation retry), M51s (AC51 live proof with run 5 fixtures). current_milestone set to M51n. AC52 (run 6) is AC49 re-run with an unchanged bar, so it stays with M51 rather than a new milestone: M51 now traces AC49 and AC52, its four criteria are unchanged in wording (AC1's 'job model of M35's Decisions' now resolves to FR81's qwen3-coder-next:latest, the 2026-10-13 decision superseding 2026-10-08 (b)), and AC52's one addition is M51-AC5. M51 resumes after M51s is DONE, only with a fresh owner OK for a restart and a sixth run. Archiving: milestones.md 1422 lines before planning; every settled milestone except M51m (most recently settled, protected) is already a stub and M51 is active, so nothing could be archived.
- 2026-10-16 (owner decision 2026-10-16, Decisions "A separate review model, and the step-definition review sees existing step files", commit 744b87c): run 6 (AC52, amended: FR78-FR83 in place, qwen3.8:27b as the review model) waits on M51x, M51y and M51z.
- Run 7 of M51 needs a fresh owner OK for its one com.harness.server restart and its one run, asked after M51za-M51zc are DONE; the run-6 consent is spent and no earlier OK carries over.
- Needs the requirements step, not authorised by the 2026-10-17 decision (diagnosis.md fix table): F-values - new steps carry quoted values properly (FR66, FR67/FR72); F-libcode - scenario review A sees the library steps' code (FR78(A)), for job 02's dead end; F-cap - more proposal tries (FR66, FR71, M51d-AC2); F-allowreuse - allow plans with no new step (FR67; reverses the owner's 2026-10-12 decision), for job 03.
- Correction 2026-10-17: the T31 grading line "03 ended stuck as required" is corrected per run6-diagnosis/diagnosis.md - job 03 stuck at the plan stage with no branch, for the proposal reason that stopped 04 and 06, so it does not meet AC3's impossible-job outcome.
- Planning note: 2026-10-17: 2026-10-17 (planning after the owner's "Fix our small bugs (Recommended)" on the run-6 diagnosis): Ordering: inserted before M51 by the owner decision 2026-10-17 "Fix our small bugs (Recommended)" on the run-6 diagnosis (.harness/evidence/M51/run6-diagnosis/diagnosis.md): M51za F-brace (diagnosis b options F2 + F3 feedback only: a new step holding { or } is sent back; an unmatched new feature step is named to the writer before the red gate) -> M51zb F-prompt (diagnosis a options A + B with minItems only: a literal new-step example in the proposal request and the no-new-step send-back; Examples header/rows minItems 1) -> M51zc F-pytest (diagnosis c option A: a bare Python tool in a task's unit command runs as `uv run <tool>`) -> M51 resumes for run 7 only with a fresh owner OK for one restart and one run. Split three ways: the decision carries three independently demonstrable outcomes (MULTIPLE_OUTCOMES), each a separate seam in server/src/jobs (proposal check + pre-red-gate check; proposal prompt/schema; task check runner), as M51j-M51l were. Ordered as a job meets them, and F-brace before F-prompt so the prompt's example obeys the brace rule. Code and offline tests only: nothing on the Mac changes. Owns no requirement: these make FR63, FR66, FR67, FR69, FR70 and FR72 work as agreed; no requirement is amended. current_milestone set to M51za. Archiving: milestones.md over 400 lines, but every settled milestone except M51z (most recently settled, protected) is already a stub and M51 is active, so nothing could be archived.
- Run 7: `server/scripts/m51-branch-checks.sh` header (line 15) says checks are re-run for ready_for_sign_off jobs, but the code does not (line 108 prints "check re-runs not implemented"); M51-AC3's independent re-run needs it before any further run is graded.
- Run 7: job 05 commit 6b3fd18 added tests to the protected `tests/test_greet.py` (additions only) and the server's protected-file guard did not stop it; decide whether additive edits to a protected test are allowed, or make the guard refuse them.
- Planning note: 2026-10-18 (planning after the owner's run-7 diagnosis answers Q1 "Fix our bugs first (Recommended)" and Q2 "Adding is fine (Recommended)"): Ordering: inserted before M51 by the owner decision 2026-10-18 Q1 "Fix our bugs first (Recommended)" on the run-7 diagnosis (.harness/evidence/M51/run7-diagnosis/diagnosis.md) and owner decision 2026-10-18 Q2 "Adding is fine (Recommended)" on the run-7 diagnosis (.harness/evidence/M51/run7-diagnosis/diagnosis.md): M51zd a-A2 (proposal request: a new When/Then carries every value it needs in its own words; a library When that ignores the new detail is replaced by a new When) -> M51ze b-04-A (plan check: a task's unit test file must already exist or be one of that task's files; one planning-prompt sentence) -> M51zf b-06-A server part (trimmed failure output keeps the failing scenario and step lines) -> M51zg c-C (branch-check script re-runs each ready job's checks from its branch in a scratch clone) -> M51zh Q2 (branch-check script accepts tests added to an existing test file, still flags changed or removed existing tests) -> M51 resumes for run 8 only with a fresh owner OK for one restart and one run. Split five ways on MULTIPLE_OUTCOMES: five independently demonstrable outcomes on separate seams (proposal prompt in jobs.ts/scenarios.ts; validatePlan in taskPlan.ts + planner prompt; trimOutput.ts; m51-branch-checks.sh re-runs; m51-branch-checks.sh test-change classification), as M51za-M51zc were. Ordered as a job meets them, then the evidence script; re-runs before the Q2 rule so the Q2 milestone's offline run-7 check grades job 05 with both. Code and offline tests only: nothing on the Mac changes, no model call. Owns no requirement: these make FR66, FR67, FR68, FR69 and M51-AC3/AC4 work as agreed; no requirement is amended. current_milestone set to M51zd. Archiving: milestones.md over 400 lines, but every settled milestone except M51zc (most recently settled, protected) is already a stub and M51 is active, so nothing could be archived. RUN 8 NEEDS A FRESH OWNER OK for its one restart and its one run.
- Not built, chosen option did not include them (run-7 diagnosis fix table): a-A3 (library steps keep their values on the Cucumber World; changes the starter kits the fixtures were made from) and the kit half of b-06-A (kit Then steps assert with a message; changes the starter kits, and existing fixture projects would not pick it up without being re-made).
- Needs the requirements step, not authorised by the 2026-10-18 decision: a-A1/F-libcode (scenario review A sees library step code, FR78(A)) for job 02's dead end; a-A4 (writer may replace a library step, FR67/FR72/M51d); b-04-B, b-04-C, b-06-B, b-06-C/F-values; c-B (the server refuses any change to an existing test file, FR67/FR69/AC47). Under the Q2 ruling the server still does not stop a change to an old test (FR67 as written); only the branch-check evidence flags it.
- Watch on run 8, not planned: a unit command naming a test function (`path::test_x`) that does not exist yet inside an existing file (run 6 `::test_greet_loud`; run 7 06 post-split `::test_greet_no_name`); M51ze checks the file only.
- Run 8 of M51 needs a fresh owner OK for its one com.harness.server restart and its one run, asked after M51zd-M51zh are DONE; the run-7 consent is spent and no earlier OK carries over.
- Planning note: 2026-10-18 (planning after the owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32): Ordering: inserted before M51 by the owner decision 2026-10-18 on the run-8 diagnosis (.harness/evidence/M51/run8-diagnosis/diagnosis.md), "Fix ours change a rule and then I'd like to run test one that should pass and log and monitor this run closely using Claude ...", agreed as FR84 and AC54-AC56 in requirements commit 1c91a32: M51zi (AC55 a-1 + a-2: plan check says how to fix, and sends back a test-only task that follows its code) -> M51zj (AC55 b-A1: a proposal step marked new whose words match a library step is sent back) -> M51zk (FR84 part 1: replacement request pauses the job for the owner; allow/refuse through the API; cap of 2; no attempt used; job record) -> M51zl (FR84 part 2: an allowed replacement is kept, checked as new code, proven against existing scenarios, frozen, and becomes the library definition on approve) -> M51zm (AC56 tooling: driver answers a replacement request as scripted, full model request bodies recorded, branch-check script tells an allowed replacement from a forbidden library change) -> M51zn (AC56 live: job 02 alone on the Mac, watched, up to 3 tries under one owner OK) -> M51zo (FR84 part 3: the phone shows the request and answers it) -> M51 resumes for the six-job run (AC52 bar unchanged) only after M51zn is DONE and with a fresh owner OK. Ordered as a job meets the fixes (plan, proposal, step definitions), then the live-run tooling and the single-job live proof the owner asked to focus on; the phone screen for FR84 is not needed by AC56 (scripted answers) and comes after it, before the six-job run. Split on MULTIPLE_OUTCOMES (seven independently demonstrable outcomes on separate seams: taskPlan.ts validatePlan; scenarios.ts checkProposal; jobs.ts/jobStore.ts/jobRoutes.ts pause and answer; stepDefinitions.ts/redGate*.ts/sign-off; m51-live-jobs.ts + jobModel.ts + m51-branch-checks.sh; the live Mac; mobile job screen) and IMPLEMENTATION_PLUS_LIVE_PROOF (offline code kept apart from the live proof). FR84 is owned by M51zo, the milestone that completes it; M51zk, M51zl and M51zm trace to it. Code and offline tests only before M51zn; M51zn needs its own fresh owner OK. M51 moved BLOCKED -> IN_PROGRESS (as after the run-7 escalation, 622bcb8): it waits behind M51zi-M51zo via current_milestone = M51zi and is not picked up until they are DONE. M51 criteria unchanged; outcome carries the AC56 reading. Archiving: milestones.md 1888 lines at planning, but every settled milestone except M51zh (most recently settled, protected) is already a stub and M51 is active, so nothing could be archived.
- Run 9 (the six-job run) needs a fresh owner OK for its one com.harness.server restart and its one run, asked only after M51zn (AC56) is DONE (and M51zo); the run-8 consent is spent and the AC56 OK does not carry over.
- Decide at run-9 planning how the driver answers an FR84 library-step request for each of the six jobs (AC56 scripts allow for job 02 only; AC52 does not say).
- Not built (other run-8 options, not chosen): b-A2 (prompt sentence only), b-A3 (FR78(A) review sees library step code), b-A4 (change the starter kits/fixtures), b-A5 as written (superseded by FR84), b-A6, a-3..a-6.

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
