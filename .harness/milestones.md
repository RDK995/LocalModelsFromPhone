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

### Architecture

C16 (jobs and projects, D-M36-1)

### As-Built

- .harness/as-built/M51zzp.md - RECORDED: C16 observed, 3 edges, 5/5 files attributed, no claim mismatches

### Acceptance Criteria

- [x] **M51zzp-AC1**: Through the server API with a scripted fake Ollama, run without the live Mac: when a proposal's new step matches a library step and using the library step would leave the proposal with no new step (whether the scenario's When is new or a library step), the rejection offers only rewording that new step, with a worked example, and does not offer using the library step; a replay of M51zzi try 6's job 06 proposal exchange (.harness/evidence/M51zzi/try6/records/06-py-greet-default.json) shows this in the next request sent.
- [x] **M51zzp-AC2**: When a proposal has more than one new step that matches a library step, in any of its scenarios, a single rejection names every such step; a replay of M51zzi try 3's job 06 proposal exchange (.harness/evidence/M51zzi/try3/records/) shows every matched step named in the first rejection.
- [x] **M51zzp-AC3**: A proposal retry carries every earlier proposal-check rejection reason from the same round, latest last and stated to take precedence; when the model returns any proposal already rejected in that round, the retry says it is a repeat and names the step to change; FR66's 3 proposal attempts are unchanged and the existing AC57 tests pass unchanged.
- [x] **M51zzp-AC4**: End of batch: the full server `bun test` suite passes, run as foreground groups whose counts are recorded (never in the background, one group per turn), plus typecheck; the mobile suite passes if the milestone changed mobile files.

### Baseline

c8cf08226248c8ae6352cf6a4917f688cb0d239f on m51zzp-proposal-reject-way-through

### Evidence

- T1 Mid (sonnet, ORDINARY_IMPLEMENTATION) attempt 3 PASS, dbf69a7: library-match rejection names every matched step in one reason; reword-only with example when using the library step would leave no new step (AC1/AC2 unit) - .harness/evidence/M51zzp-T1-verifier.log (78/0, typecheck 0)
- T2 Mid (sonnet, ORDINARY_IMPLEMENTATION) attempt 3 PASS, 3082a67: retry carries every earlier rejection reason of the round, latest last with precedence; repeat of any earlier rejected reply flagged naming the step (also in the proposal_rejected detail, since an attempt-3 repeat has no later request); 3 attempts unchanged; existing AC57 tests unchanged (AC3) - .harness/evidence/M51zzp-T2-verifier.log (17/0, typecheck 0)
- T3 Mid (sonnet, ORDINARY_IMPLEMENTATION) attempt 3 PASS: API replays of try 6 (AC1, AC3) and try 3 (AC2) job 06 records, replies read from the record files - server/src/http/jobsProposalReplayM51zzp.test.ts, .harness/evidence/M51zzp-T3-verifier.log (77/0, typecheck 0)
- T4 Cheap (haiku, BOUNDED_LOW_RISK) attempt 1 PASS, 9ae7a4d: full server suite as 18 foreground groups, 139 files, 1497 pass / 0 fail / 0 skip, every group exit 0; typecheck 0; group lists reconcile with find (diff empty); mobile unchanged since baseline, mobile suite not required (AC4) - .harness/evidence/M51zzp/full-suite.md; verifier re-ran all 18 groups with identical counts

### Validation

- Focused: bun test (from server/) over the scenario-check and proposal-retry tests and the new replay/API tests, plus bun run typecheck.
- End of batch: full server bun test as foreground groups (perl alarm under the 10-min shell cap, as M51zzo), never in the background, one group per turn; mobile suite only if mobile files changed.
- Result 9ae7a4d: full server suite 1497/0/0 over 139 files in 18 foreground groups, typecheck 0 (.harness/evidence/M51zzp/full-suite.md); mobile untouched.

### Review

- Cycle 1 (2026-10-22): PASS, tier Mid (sonnet, HIGHEST_TASK_TIER_MID), whole milestone c8cf082..60e67b1, every criterion graded: AC1-AC4 PASS; findings 0/0/0; reviewer re-ran scenarios.test.ts + jobsProposalRoundHistory.test.ts + jobsProposalReplayM51zzp.test.ts 77/0, existing proposal/scenario/mislabel http tests 82/0, typecheck clean; full suite not re-run (evidence .harness/evidence/M51zzp/full-suite.md, 1497/0).

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-22 (M51zzi implementation phase, try-6 continuation 2). Size/shape: 4 criteria (run it); shape OK (AC1-AC3 through the server API with a scripted fake Ollama). Operational signals: none.
- Ordering: inserted after M51zzi try 6 and before M51zzi try 7 under M51zzi-AC3 (fix within the agreed requirements through a planned, checked and reviewed milestone) on the T24 diagnosis: M51zzp -> M51zzi try 7 -> M52.

## M51zzq — A locked check that keeps failing on the same scenario is sent back for its step definitions to be rewritten, and the work starts over

Status: DONE

### Outcome

FR67 + FR71 amended, AC77 (owner decision 2026-10-23 after M51zzi try 7 (requirements Decisions, "After M51zzi try 7: a locked check that keeps failing goes back"), option 1 "send a locked test that keeps failing back to be rewritten, counting as one of the job's two send-backs, with a note", "Just the hidden code (Recommended)", "After 2 failed goes (Recommended)", "Start the work over (Recommended)", "Note only, keeps going (Recommended)", write-up agreed "Yes, write it down (Recommended)", agreed as FR67 amended, FR69 clarified, FR71 amended, AC77 and AC78 in requirements commit 1a874cb). In M51zzi try 7 jobs 02-ts-greet-title and 05-py-greet-shout went stuck at task 1's attempt cap because the frozen step-definition file made a scenario unpassable for any correct code (02: module-level `let title` never reset leaked the new scenario's title into *keeps working*; 05: `context.greet_func` set in one Given only, the step file's own AttributeError caught and accepted by the red gate as a Then failure), and FR67/FR71 gave no route back once work started (.harness/evidence/M51zzi/try7/diagnosis.md, NEEDS_REQUIREMENT_CHANGE). Now, when a task's FR71 retry and its fresh retry both fail at the task's scenario check on the same approved scenario, the step definitions are sent back (FR71's new rung, before the split): only the step definitions are rewritten, the approved `.feature` files stay byte-identical (a rewrite changing them is refused) and the owner approves nothing again; the writer is given the failing scenario's name, its trimmed failure output (FR69), the worker's own reason from its last finish and the step-definition files being replaced; the rewrite passes the whole FR67 chain again (FR79 lint and typecheck, FR78 step-definition review, the TypeScript extra-parameter refusal, the red gate against the job's starting commit) with a fresh 4 attempts and the new files are hashed and frozen in place of the old; the work then starts over (job branch and worktree back to the starting commit, earlier task commits discarded from the branch and kept in the record, planning afresh with FR68's 3 attempts, fresh FR71 ladders and attempt caps) while FR71's job time budget keeps running; it shares the cap of 2 per job with FR67's mislabel send-backs, and once spent the task continues down FR71's ladder as before; the phone shows a short note and the job does not wait; it does not fire on a lint, typecheck or unit-test failure or when the two retries fail on different scenarios. Proved offline with a scripted fake Ollama through the server API, including replays of try 7's job 02 and job 05 records. Focused tests only; the batch (M51zzq + M51zzr) ends with the full server suite in M51zzr. No live action, no server restart. FR67 ownership moves here from M51zzm and FR71 from M45 (both DONE before this amendment). After M51zzr is DONE, M51zzi try 8 runs under M51zzi-AC1's existing owner OK (AC78; AC72 unchanged). First of two fix milestones from that decision, cut on MULTIPLE_OUTCOMES (the send-back rung and the guidance/trim fixes are each independently demonstrable, AC77 vs AC78). Signals counted for this part: CONCURRENCY_LIFECYCLE (resetting the job branch and worktree mid-job and restarting planning and task ladders changes job lifecycle ownership); seam check: the send-back and the start-over are one outcome (FR67 requires the rewrite to be followed by the start-over; neither is reviewable alone), so not split further; 5 criteria; 1-3 production files in server/src/jobs plus possibly the phone note text.

Owns: FR67, FR71. Traces to: FR67, FR71, FR69, AC77.

### Architecture

C16 (jobs and projects, D-M36-1)

### As-Built

.harness/as-built/M51zzq.md - RECORDED: 12/12 files attributed; C1, C16; claim mismatch: C1 (phone screens) observed but not claimed (claimed C16 only)

### Acceptance Criteria

- [x] **M51zzq-AC1**: Through the server API with a scripted fake Ollama, run without the live Mac: when a task's FR71 fresh retry fails at the task's scenario check on an approved scenario and the latest earlier attempt that reached any check failed the scenario check on the same scenario (attempts that reached no check, e.g. out of turns, are skipped over), the job sends its step definitions back before any split, including when the retry between them ended without reaching any check, and not when that retry failed a typecheck; and the step-definition writer's request names the scenario and carries its trimmed failure output (FR69), the worker's reason from its last finish and the step-definition files being replaced.
- [x] **M51zzq-AC2**: Through the server API with a scripted fake Ollama: the rewrite passes the full FR67 chain again (FR79 lint and typecheck, FR78 step-definition review, the TypeScript extra-parameter refusal, the red gate running against the job's starting commit) with a fresh 4 attempts; the approved `.feature` files are unchanged, a rewrite that changes them is refused, and the owner approves nothing again; the new step files replace the old hashes.
- [x] **M51zzq-AC3**: Through the server API with a scripted fake Ollama: after the rewrite the job branch returns to the job's starting commit (earlier task commits discarded from the branch and kept in the job's record), planning and the task ladders start afresh (FR68's 3 plan attempts, a fresh FR71 ladder and attempt cap per task) while FR71's job time budget keeps running; the phone shows the sent-back note naming the scenario and why, and the job does not wait for the owner.
- [x] **M51zzq-AC4**: Through the server API with a scripted fake Ollama: this send-back and a mislabel send-back share the cap of 2 per job, and once it is spent the task goes on to the split, the owner question and the attempt cap as before; the send-back does not fire on a lint, typecheck or unit-test failure, or when the two attempts compared fail on different scenarios.
- [x] **M51zzq-AC5**: Offline replays of M51zzi try 7's job 02 and job 05 records (`.harness/evidence/M51zzi/try7/records/`) through the server API, with the fake model replying as recorded up to that point, show the send-back firing at task 1's fresh-retry failure instead of the split.

### Baseline

529160287d8c3fd6f469744d4c6508f21ea7c9cb on m51zzq-locked-check-send-back

### Evidence

- T1 server rung + rewrite + start-over: Top attempt 4 BLOCKED (old M45 ladder test clash, owner OK needed) -> owner OK "Tweak its 2nd failure (Recommended)" -> Top attempt 4 re-run PASS, commit dee35a4; verifier .harness/evidence/M51zzq-T1-verifier.log (packet Tests exit 0, 48/0, tsc 0, files allowed, tests weakened NO; jobsLadder.test.ts one hunk: attempt 2 now fails typecheck, no assertion changed). Also added failedScenarioNames (cucumber-js "N) name # file:line" lines). Routed Top: DIFFICULT_CONCURRENCY.
- T2 phone note: Cheap attempt 1 PASS, commit d0c956a (.harness/evidence/M51zzq-T2-verifier.log).
- T4 AC2/AC4 test gaps (FR78 review and TS extra-parameter refusal during the rewrite; no firing on lint@2/@3, unit@2/@3, typecheck@3): Mid attempt 3 PASS, commit cbdce77 (.harness/evidence/M51zzq-T4-verifier.log, 14/0, tsc 0, tests weakened NO). Routed Mid: ORDINARY_IMPLEMENTATION.
- T3 try 7 job 02/05 replays: Mid attempt 3 FAIL - rung does not fire because attempt 2 never reached the scenario check in either record (see escalation); ladder not climbed (requirement conflict, not capability). Tests parked: .harness/evidence/M51zzq/T3-parked-jobsLockedCheckReplay02.test.ts, T3-parked-jobsLockedCheckReplay05.test.ts; log .harness/evidence/M51zzq-T3-worker.log. Routed Mid: ORDINARY_IMPLEMENTATION.
- Tasks: T1 server rung + rewrite + start-over (Top, DIFFICULT_CONCURRENCY, .harness/tasks/M51zzq-T1.md); T2 phone note (Cheap, BOUNDED_LOW_RISK, .harness/tasks/M51zzq-T2.md); T3 try 7 job 02/05 replays (Mid, ORDINARY_IMPLEMENTATION, after T1).

- T5 amended rule (latest earlier attempt that reached any check; no-check attempts skipped) + AC77 tests (fires after out-of-turns retry; no fire when no-check retry then different scenario; typecheck-retry case = existing test) + restored T3 replays: Mid attempt 3 PASS, commit 722bda2 (.harness/evidence/M51zzq-T5-verifier.log: 26 pass 0 fail, tsc 0, files allowed, tests weakened NO; replays differ from parked originals by comments and locked_check_send_backs task 1 -> 0, the 0-based index). Routed Mid: ORDINARY_IMPLEMENTATION. T3 superseded by T5.
- Criteria pointers: AC1 jobsLockedCheckSendBack.test.ts main test + out-of-turns test; AC2 main test + T4 rewrite-chain tests; AC3 main test + budget test + T2 phone note; AC4 T1/T4/T5 non-firing and cap tests, jobsLadder.test.ts M45 edit still passes; AC5 jobsLockedCheckReplay02/05.test.ts.
Owner decision:
Owner decision (2026-10-23, verbatim): "Tweak its 2nd failure (Recommended)". Question asked, verbatim: "The first fix is built, but one old test now gets in its way. The new rule says: if a task fails the same locked check twice in a row, send that check back to be rewritten. One old test was set up on exactly that situation, because it was checking what happens next: split the task, ask you, then give up at the limit. Under the new rule the test never gets that far. Everything else still passes. Changing an old test needs your OK. What should we do?" Options: "Tweak its 2nd failure (Recommended)" - make the old test's second failure a different kind so the new rule does not step in, the test keeps checking split, ask and give up exactly as before; "Make it expect send-back"; "Stop here". Effect: one edit to the M45-AC1/AC2 ladder test in server/src/http/jobsLadder.test.ts so attempt 2 (or 3) fails a check other than the same scenario, keeping its split/question/cap assertions. BLOCKED lifted to IN_PROGRESS. Next: re-apply the parked T1 patch and test, re-run T1 at Top with that permission, verify, commit; then T3 replays (Mid).

Owner decision (2026-10-23, after the T3 replay block, verbatim): "Skip timed-out goes (Recommended)". Question asked, verbatim: "The first fix is built, but it wouldn't have rescued the two jobs that got stuck last time. The new rule steps in after two failed goes in a row at the same locked check. In both stuck jobs, the middle go ran out of time before it reached any check, so it didn't count as a fail. That means the rule never steps in, and those two jobs would probably get stuck the same way in try 8. Changing this means changing an agreed rule. That gets written up in a separate requirements session after you /clear, like before. Which way do you want it to go?" Options: "Skip timed-out goes (Recommended)" - a go that runs out of time before reaching any check is ignored, so the rule looks at the last two goes that did reach a check; "Keep rule strict" - reword the replay criterion, jobs like 02 and 05 would probably get stuck again; "Stop here". Effect: escalation Option 1 (amend FR71/AC77 so an attempt that ended without reaching any check does not break the same-scenario pair). Requirement change next (roast-requirements); M51zzq stays BLOCKED until agreed.

Resolved escalation (9b76b2a; lifted on 7edd4c9):
Problem:
M51zzq-AC5 (AC77's last sentence) cannot be met by the rule as written in FR71/AC77, because the two try 7 records do not contain the case the rule describes. The rule fires "when a task's retry and its fresh retry both fail at the task's scenario check on the same approved scenario". In both M51zzi try 7 records, task 1's retry (attempt 2) never reached the scenario check: it ran out of worker turns without finishing. Only attempt 1 and attempt 3 (the fresh retry) failed the scenario check, on the same scenario. So the rung, built to the text (sameLockedScenario in server/src/jobs/jobs.ts requires attempt 2's failure to be a scenarios-check failure), correctly does not fire, and the replays go to the split exactly as try 7 did.

Demonstration (record events, .harness/evidence/M51zzi/try7/records/):
- 02-ts-greet-title.json: 05:39:08 check_failed (scenarios, attempt 1); 05:39:25 task_retry; 05:39:50 task_retry_fresh (no check_failed between them: attempt 2 = model calls 12-31, exactly 20 turns, the turn cap, no finish); 05:40:01 check_failed (scenarios, attempt 3); 05:40:24 task_split.
- 05-py-greet-shout.json: 06:18:50 and 06:19:15 check_failed (scenarios, attempt 1); 06:19:17 task_retry; 06:19:39 task_retry_fresh (no check_failed between: attempt 2 had no finish); 06:19:46 and 06:20:31 check_failed (attempt 3); 06:20:38 task_split.
- T3 (Mid) replay tests reproduce both up to that point on the real red gate and checks and end task_split_skipped -> task_question, with no step_definitions_sent_back (.harness/evidence/M51zzq-T3-worker.log).
Nothing in the repository resolves it: the only other record of attempt 2's outcome is the turn-cap failure with no check.

Requirement/milestone affected:
M51zzq-AC5 and M51zzq-AC1 (AC77; FR71 and FR67 "A locked check that keeps failing goes back", requirements.md lines 647-649, 711-712, 1443-1459).

Attempts made:
1. T1 (Top) built the rung, rewrite and start-over to the agreed text; accepted dee35a4 (verifier 48/0, tsc 0). T2 phone note accepted d0c956a. T4 (Mid) test gaps for AC2/AC4 accepted (verifier 14/0, tsc 0).
2. T3 (Mid, attempt 3) replays: both fail as described above; worker returned FAIL without weakening assertions. Orchestrator checked the records directly (events listed above) and confirmed. Not escalated to Top: the cause is the rule's wording against the records, not coding difficulty.

Remaining issue:
Either the rule must count a retry that ended without reaching any check (e.g. out of turns) as not breaking the pair, or the replay criterion must change. Which one is the owner's call: it changes when work is thrown away and started over.

Recommended decision:
Option 1 (recommended): amend FR71/AC77 so the rung fires when the fresh retry fails the scenario check on a scenario that also failed the scenario check in the task's previous scenario-check failure on this task (attempt 1 or 2), provided no attempt in between failed a different check (lint, typecheck, unit test); an attempt that ended without any check (out of turns, no finish) does not break the pair. This matches the owner's "After 2 failed goes" and makes both try 7 replays fire; the T3 tests are parked ready (.harness/evidence/M51zzq/T3-parked-*.test.ts). Small code change in sameLockedScenario plus one more AC4-style test. Option 2: keep the rule; reword AC5 to replay a constructed record (or say the try 7 jobs would still split) - try 8 would then likely hit the same wall again for jobs like 02 and 05.

BLOCKED lifted to IN_PROGRESS 2026-10-23 on requirements commit 7edd4c9 (FR67 and FR71 amended, AC77 amended: owner 'Skip timed-out goes (Recommended)', recorded 0b1a80b); M51zzq-AC1 and M51zzq-AC4 text updated to amended AC77.

### Validation

- Milestone validation for the reviewer: cd server && bun test src/http/jobsLockedCheckSendBack.test.ts src/http/jobsLockedCheckResume.test.ts src/http/jobsLockedCheckReplay02.test.ts src/http/jobsLockedCheckReplay05.test.ts src/http/jobsLadder.test.ts src/http/jobsMislabelSendBack.test.ts && bun run typecheck; cd mobile && bun test src/ui/jobsScreen.test.ts src/app-routing/jobsScreens.structure.test.ts (foreground). Cycle 1 verifiers: T6 18/0 + tsc 0 (resume + send-back files); T7 server 20/0 + tsc 0, mobile 77/0. jobsLadder/jobsMislabelSendBack not re-run in cycle 1 (jobs.ts change there is the T7 reason parameter only).
- Focused: bun test (from server/) over the new AC77 tests and replays plus the existing FR67/FR71 tests the change touches (send-back, mislabel send-back, red gate, task retry/split/stuck and step-definition chain tests), and bun run typecheck; mobile tests for the note only if mobile files change.
- No full suite here: the batch (M51zzq + M51zzr) ends with the full server suite in M51zzr (owner instruction 2026-10-18).

### Review

- Cycle 1 (full milestone scope): CHANGES REQUIRED, SUBSTANTIVE (1 IMPORTANT, 1 OPTIONAL; every per-criterion row PASS). Report .harness/reviews/M51zzq-cycle1.md; review validation log .harness/evidence/M51zzq-review.log (33/0 focused server, tsc 0, mobile 77/0). Diff 529160287d8c3fd6f469744d4c6508f21ea7c9cb..6e85295.
- Pre-correction: 6e8529525b2cdd508a9c7070434b2cd743dd10b2
- Cycle 1 corrections (diff 6e8529525b2cdd508a9c7070434b2cd743dd10b2..HEAD):
  - IMPORTANT (resumed rewrite got placeholder for replaced files): T6, Mid attempt 3 PASS, commit c85aaee. `frozen_commit` (optional) on LockedCheckSendBack, set at send-back; resumeRewrite reads replaced files from it first, then the discarded-commit parent, then the placeholder. New test server/src/http/jobsLockedCheckResume.test.ts: task-1 send-back, stop during the rewrite, resume; writer request has the original step line and not the placeholder; planning runs again, checks frozen twice. Verifier .harness/evidence/M51zzq-T6-verifier.log (18/0, tsc 0, tests weakened NO). Red judged by reading only: on pre-fix code the test fails first on its frozen_commit assertion.
  - OPTIONAL (reason wording, phone note repeats scenario): T7, Cheap attempt 1 PASS, commit 089bd9a. Reason now `Scenario "X" kept failing on task N (attempts A and 3), so its step definitions were sent back to be rewritten.` with A the attempt compared (threaded from climbLadder via Ladder.checkedAttempt); phone note shows the reason alone. Verifier .harness/evidence/M51zzq-T7-verifier.log (server 20/0, tsc 0, mobile 77/0, tests weakened NO; new guard redundant, no firing change).
  - Files changed: mobile/src/ui/jobsScreen.test.ts, mobile/src/ui/jobsScreen.ts, server/src/http/jobsLockedCheckReplay02.test.ts, server/src/http/jobsLockedCheckReplay05.test.ts, server/src/http/jobsLockedCheckResume.test.ts (new), server/src/http/jobsLockedCheckSendBack.test.ts, server/src/jobs/jobStore.ts, server/src/jobs/jobs.ts (plus .harness/ records).
  - Files not named by the report: jobsLockedCheckSendBack.test.ts (expected wording + one added "(attempts 1 and 3)" assertion), jobsLockedCheckReplay02.test.ts, jobsLockedCheckReplay05.test.ts and mobile/src/ui/jobsScreen.test.ts (expected wording only; two mobile test titles reworded). jobStore.ts holds LockedCheckSendBack, named in the IMPORTANT finding's suggested correction.

- Cycle 2 (sonnet, Mid: correction tasks T6 Mid, T7 Cheap; scope widened to the whole milestone because corrections changed files no cycle-1 finding named, correction diff 6e8529525b2cdd508a9c7070434b2cd743dd10b2..4503877 read first): PASS, 0 findings; AC1-AC5 all PASS. Validation .harness/evidence/M51zzq-review.log (server 35/0 over 6 focused files, tsc 0, mobile 77/0). No report file (passing review). Cycle 1 ran at opus (T1 Top in the implementation diff).

### Review Cycles

1

### Follow-ups

- taskChecks.failingScenarios (server/src/jobs/taskChecks.ts) does not read cucumber-js "N) <name> # file:line" failure lines, so for multi-scenario TypeScript tasks it returns [] and FR71's same-scenario-across-tasks rule never sees those scenarios; M51zzq worked around it only for the new rung (failedScenarioNames in jobs.ts). Needs its own decision.
- Stop / throw-away / server restart during a locked-check rewrite: checked by reading only, no test. Known limits: after a restart the job time budget starts again (same as today's FR75 resume); the replaced files' old content may be missing from the writer request after a restart when no task commits were discarded. Update review cycle 1 (T6, c85aaee): the replaced files' content after a stop/resume during a rewrite is now read from the recorded frozen_commit and covered by jobsLockedCheckResume.test.ts (stop/resume, not a server restart); the job time budget restart and throw-away remain read-only checks.
- Move locked_check_send_backs onto JobView in shared/api.ts and drop the local LockedCheckJobView intersection in mobile/src/ui/jobsScreen.ts (T2 packet did not allow shared/api.ts).
- Planning note: Planned 2026-10-23 (owner decision 2026-10-23 after M51zzi try 7 (requirements Decisions, "After M51zzi try 7: a locked check that keeps failing goes back"), option 1 "send a locked test that keeps failing back to be rewritten, counting as one of the job's two send-backs, with a note", "Just the hidden code (Recommended)", "After 2 failed goes (Recommended)", "Start the work over (Recommended)", "Note only, keeps going (Recommended)", write-up agreed "Yes, write it down (Recommended)", agreed as FR67 amended, FR69 clarified, FR71 amended, AC77 and AC78 in requirements commit 1a874cb). Size/shape: 5 criteria (run it); shape OK (exercised through a real entry point: the server API with a scripted fake Ollama). Operational signals: CONCURRENCY_LIFECYCLE (one; seam check done, see Outcome; not split further). Routing hint for the implementer: the start-over (branch/worktree reset and fresh ladders) is lifecycle work, likely Top on its own merits.
- Ordering: inserted after M51zzi try 7 and before M51zzi try 8 by the owner decision 2026-10-23 after M51zzi try 7 (requirements Decisions, "After M51zzi try 7: a locked check that keeps failing goes back"), option 1 "send a locked test that keeps failing back to be rewritten, counting as one of the job's two send-backs, with a note", "Just the hidden code (Recommended)", "After 2 failed goes (Recommended)", "Start the work over (Recommended)", "Note only, keeps going (Recommended)", write-up agreed "Yes, write it down (Recommended)", agreed as FR67 amended, FR69 clarified, FR71 amended, AC77 and AC78 in requirements commit 1a874cb: M51zzq (AC77: a locked check failing on the same scenario after the retry and fresh retry sends the step definitions back and the work starts over; offline replays of try 7 jobs 02 and 05) -> M51zzr (AC78: step-definition guidance and trimmed actual/expected values; end-of-batch full suite) -> M51zzi try 8 under the existing stage OK (M51zzi-AC1, no cap on tries, one new restart; no new owner OK required by AC78; AC72 unchanged) -> M52. Split on MULTIPLE_OUTCOMES (AC77 and AC78 are each independently demonstrable). Same shape as M51zzn -> M51zzo.

## M51zzr — The step-definition guidance no longer teaches the try 7 traps, and trimmed failure output keeps the actual and expected values

Status: DONE

### Outcome

FR67 guidance + FR69 clarified, AC78 (owner decision 2026-10-23 after M51zzi try 7 (requirements Decisions, "After M51zzi try 7: a locked check that keeps failing goes back"), option 1 "send a locked test that keeps failing back to be rewritten, counting as one of the job's two send-backs, with a note", "Just the hidden code (Recommended)", "After 2 failed goes (Recommended)", "Start the work over (Recommended)", "Note only, keeps going (Recommended)", write-up agreed "Yes, write it down (Recommended)", agreed as FR67 amended, FR69 clarified, FR71 amended, AC77 and AC78 in requirements commit 1a874cb). In M51zzi try 7 the server's own step-definition examples taught both traps (server/src/jobs/stepDefinitions.ts:482 module-level `let result` never reset; :470 and ~:500-519 catch-all try/except that turns the step file's own errors into Then failures), and the FR69 trim (server/src/jobs/trimOutput.ts:27-28) dropped node's `+ actual` / `- expected` value lines (.harness/evidence/M51zzi/try7/diagnosis.md, T28 notes). Now the step-definition request's TypeScript example resets its kept state for each scenario, neither example keeps an error raised by the step file itself as a result for the Then, and the instructions say each When reads only what its own scenario set; and the trimmed failure output keeps the assertion's actual and expected values (node and pytest) within the existing 2 000-character cap. Proved offline: through the server API with a scripted fake Ollama for the request text and the next worker message, and by trimOutput tests over try 7 job 02's recorded failure. End of batch (M51zzq + M51zzr): the full server suite as foreground groups, one group per turn, never in the background (~16 min exceeds the 10-min shell cap), because both change shared job code just before a live try. No live action, no server restart. FR69 ownership moves here from M40b (DONE before this clarification). After it is DONE, M51zzi try 8 runs under M51zzi-AC1's existing owner OK (AC78; AC72 unchanged). Second of two fix milestones from that decision. Signals: none named (one subsystem server/src/jobs, 2 production files, ~3 worker tasks, one outcome, no live proof).

Owns: FR69. Traces to: FR67, FR69, AC78.

### Architecture

C16 (jobs and projects, D-M36-1)

### As-Built

.harness/as-built/M51zzr.md — RECORDED: 10/12 files attributed (the 2 unattributed are untracked research files outside the milestone); C16; claim mismatches NONE

### Acceptance Criteria

- [x] **M51zzr-AC1**: Through the server API with a scripted fake Ollama, run without the live Mac: the step-definition request sent to the model has a TypeScript example that resets its kept state for each scenario, neither the TypeScript nor the Python example keeps an error raised by the step file itself (such as a missing `context` attribute) as a result for the `Then`, and the instructions say each `When` reads only what its own scenario set.
- [x] **M51zzr-AC2**: Automated tests prove that FR69's trimmed output of M51zzi try 7 job 02's recorded scenario failure keeps the `+ 'Hello, Dr Ada!'` / `- 'Hello, Ada!'` value lines (and pytest's equivalent assertion values), within the existing 2 000-character cap, and that the next worker message after such a scenario-check failure, through the server API, carries those values; the existing trimOutput tests pass unchanged.
- [x] **M51zzr-AC3**: End of batch (M51zzq + M51zzr): the full server `bun test` suite passes, run as foreground groups whose counts are recorded (never in the background, one group per turn), plus typecheck; the mobile suite passes if the batch changed mobile files.

### Baseline

248788032b97de940ee9c74367a67d05f93ed8e4 on m51zzr-step-guidance-trim-values

### Evidence

- M51zzr-AC3: T4 (Top attempt 4, opus, AMBIGUOUS) read-only diagnosis PASS (.harness/evidence/M51zzr/T4-diagnosis.md, worker log .harness/evidence/M51zzr-T4-worker.log); verifier .harness/evidence/M51zzr-T4-verifier.log: packet Tests at aac24de exit 1, 42 pass / 5 fail (exactly the 5 expected), no source/test change, mechanisms and quotes confirmed. All 5 OLD_TEST_CONFLICTS_WITH_AGREED_RULE: 1-4 first bad dee35a4 (AC77 send-back rung fires before the split on "Shout at Ann"), 5 first bad 05a1b47 (Python FAREWELL_STEPS copy of old example). Owner OK needed for 4 existing test files; BLOCKED b9966fc, lifted 2026-10-24 on owner OK "Yes, change them (Recommended)". Tasks: T4 - Top attempt 4 PASS.

- M51zzr-AC2: T2 (Mid attempt 3, sonnet, ORDINARY_IMPLEMENTATION) PASS; verifier PASS (.harness/evidence/M51zzr-T2-verifier.log): packet Tests `bun test src/jobs/trimOutput.test.ts src/http/jobsTrimValues.test.ts src/jobs/stepFileChecks.test.ts src/jobs/taskChecks.test.ts && bun run typecheck` exit 0, 56 pass 0 fail, tsc clean; trimOutput.test.ts additions only (existing tests unchanged); red check on baseline trimOutput.ts: 3 of the 6 new trimOutput tests fail (try 7 job 02 fixture keeps `+ 'Hello, Dr Ada!'` / `- 'Hello, Ada!'`, cap with noise, diff-line cap), pytest/behave/list-line tests pin existing behaviour; API test jobsTrimValues.test.ts asserts the next worker message after a real cucumber-js scenario failure carries the node value lines. Committed 90aeeb2.
- M51zzr-AC1: T1 FAIL (existing-test clash, see BLOCKED above); work parked in .harness/evidence/M51zzr/T1-parked/.
- M51zzr-AC1: T1 re-run (Mid attempt 3, sonnet, ORDINARY_IMPLEMENTATION) after the owner OK below: PASS; verifier PASS (.harness/evidence/M51zzr-T1-verifier.log): packet Tests exit 0, 64 pass 0 fail, tsc 0. server/src/http/jobsStepGuidance.test.ts (TypeScript and Python jobs through the API with a fake Ollama): TS request has `import { Before, Then, When }` and the `Before(() => { result = undefined; })` reset, old import absent; Python reads `name = context.name` before the try, old `context.result = farewell(context.name)` absent; both instruction sentences (each When reads only what its own scenario set; a step-file error is not caught and kept for the Then) present; both tests red on HEAD's stepDefinitions.ts. Owner-approved edit: FAREWELL_STEPS in jobsRedGate.test.ts only (byte-identical to the new TYPESCRIPT_EXAMPLE), M51c-AC1 assertions unchanged and passing (3.3 s, not a timeout). Verifier caveats: TS try shape and Python call-inside-try not structurally asserted; pyright not run on the Python example.
- M51zzr-AC3: T5 (Mid attempt 3, sonnet, ORDINARY_IMPLEMENTATION) PASS after owner OK "Yes, change them (Recommended)": owner-approved edits (i)-(iv) applied from .harness/evidence/M51zzr/T5-candidate.patch to server/scripts/m51-live-jobs.test.ts, server/src/http/jobsModelReplies.test.ts, server/src/http/jobsThinkingOff.test.ts, server/src/http/jobsRedGatePython.test.ts (+12/-9); verifier PASS (.harness/evidence/M51zzr-T5-verifier.log): packet Tests exit 0, 47 pass 0 fail, tsc 0; FAREWELL_STEPS byte-identical to PYTHON_EXAMPLE; per-file expect( counts unchanged, tests weakened NO. T6 (Cheap, BOUNDED_LOW_RISK) end-of-batch full suite re-run, packet .harness/tasks/M51zzr-T6.md.
- M51zzr-AC3: T6 (Cheap attempt 1, haiku, BOUNDED_LOW_RISK) PASS at a8a41cf: end-of-batch full server suite 1530 pass / 0 fail (145 files, 19 foreground groups incl. redgate group 36/0 in 129 s, file list reconciled, no duplicates), server typecheck 0, mobile 1033/0 (65 files, batch changed mobile files in M51zzq), mobile typecheck 0 (.harness/evidence/M51zzr/suite2/full-suite-summary.md, group-*.log/.exit). Orchestrator artifact check: all 22 .exit files exit 0, all 20 test logs "0 fail", pass lines sum 1530, group union == discovered list. T3 had 1525/5; the 5 cleared by T5.
- Tasks (this phase): T5 - Mid attempt 3 PASS (owner-approved edits (i)-(iv)), committed a8a41cf. T6 - Cheap attempt 1 PASS (full suite re-run).
- Tasks: T1 - Mid attempt 3 FAIL (old M51c-AC1 test pins the old example; not a capability failure, ladder stopped for an owner decision) -> owner OK -> Mid attempt 3 re-run PASS. T2 - Mid attempt 3 PASS. T3 - AC3 end-of-batch full suite, Cheap (BOUNDED_LOW_RISK) attempt 1 at 05a1b47: suite ran correctly, result FAIL - server 1525 pass / 5 fail (145 files, 19 foreground groups, list reconciled), mobile 1033/0 (batch changed mobile files in M51zzq), server + mobile typecheck 0 (.harness/evidence/M51zzr/suite/full-suite-summary.md, alone-*.log). Failing, each also alone: scripts/m51-live-jobs.test.ts 'answers every task question with the spec's choice' (stuck, expected ready_for_sign_off) and 'a job waiting for a task question with no scripted answer is a driver failure at once' (no error); src/http/jobsModelReplies.test.ts M51g-AC1 and src/http/jobsThinkingOff.test.ts M51r-AC1/AC2 (waiting_for null, expected task_question - suspected M51zzq send-back rung firing where these fixtures expected the split/question); src/http/jobsRedGatePython.test.ts M51c-AC1 (its FAREWELL_STEPS is a verbatim copy of the OLD Python example changed by T1 - the Python twin of the owner-approved TypeScript edit; the T1 packet's Tests omitted this file, an orchestrator packet gap). AC3 not met. T4 - read-only diagnosis of the 5 failures (first bad commit, mechanism, old-test conflict vs code bug), Top (AMBIGUOUS), packet .harness/tasks/M51zzr-T4.md, not yet dispatched. Any edit to an existing test (including the Python FAREWELL_STEPS twin, not covered by the owner OK, which named only the jobsRedGate.test.ts constant) needs a fresh owner OK.

Owner decision:
Owner decision (2026-10-23, verbatim): "Yes, change them (Recommended)". Question asked: "Can I make those test changes?" (the five old tests that clash with the agreed 2026-10-23 rules: edits (i)-(iii) give the scripted second attempt a different failure (a type error) in server/scripts/m51-live-jobs.test.ts, server/src/http/jobsModelReplies.test.ts M51g-AC1 and server/src/http/jobsThinkingOff.test.ts M51r-AC1/AC2; edit (iv) updates FAREWELL_STEPS in server/src/http/jobsRedGatePython.test.ts to the new Python example). Effect: permitted existing-test edits (i)-(iv), recorded against AC62 (its list of allowed existing-test edits) and AC78, as in M51zw/M51zzm/M51zzq/M51zzr T1; each test keeps checking what it was written to check, no assertion changes, no production code change. No other existing-test edit. BLOCKED (b9966fc) lifted to IN_PROGRESS on 2026-10-24. Next: T5 (Mid) applies the T4 candidate edits (.harness/evidence/M51zzr/T5-candidate.patch), verify, commit; then T6 re-runs the end-of-batch full suite (AC3).

Owner decision (2026-10-23, verbatim): "Yes, update it (Recommended)". Question asked: "Can I update that old test?" (the M51c-AC1 test in server/src/http/jobsRedGate.test.ts, whose FAREWELL_STEPS is a word-for-word copy of the old TypeScript step-definition example). Effect: one permitted existing-test edit, recorded against AC62 (its list of allowed existing-test edits) and AC78, as in M51zw/M51zzm/M51zzq: FAREWELL_STEPS is updated to the new TypeScript example; the test still checks the example is shown to the model (toContain) and that it passes the real tsc and cucumber-js red gate. No other existing-test edit. BLOCKED (831242f) lifted to IN_PROGRESS. Next: re-run T1 at Mid with the parked work and that permission, verify, commit; then the end-of-batch full suite (AC3).

Resolved escalation (b9966fc; lifted 2026-10-24 on the owner OK "Yes, change them (Recommended)" above):
Problem:
All 5 end-of-batch suite failures (T3 at 05a1b47) are old tests that conflict with the agreed 2026-10-23 rules (T4 diagnosis .harness/evidence/M51zzr/T4-diagnosis.md, verifier .harness/evidence/M51zzr-T4-verifier.log); no code bug. Fixing them needs edits to 4 existing test files (5 tests) beyond the owner's one permitted edit (FAREWELL_STEPS in server/src/http/jobsRedGate.test.ts only). AC62 says its listed edits "are the only allowed edits to existing tests"; every earlier clash (M51zw, M51zzm, M51zzq, M51zzr T1) went to the owner.
- Failures 1-4 (server/scripts/m51-live-jobs.test.ts x2, server/src/http/jobsModelReplies.test.ts M51g-AC1, server/src/http/jobsThinkingOff.test.ts FR81 M51r-AC1/AC2): first bad commit dee35a4 (M51zzq T1; parent 14fd434 passes). Their fixtures fail task 1's scenario check on the same approved scenario "Shout at Ann" in attempts 2 and 3, so the AC77 locked-check send-back rung (server/src/jobs/jobs.ts:2005-2011, sameLockedScenario :256-260) fires before the split, as FR67 (amended) requires; the scripted split/task_question replies then go to the step-definition rewrite and the job ends stuck. Agreed text: FR67 "when a task's FR71 fresh retry fails at the task's scenario check on an approved scenario, and the latest earlier attempt on this task that reached any check also failed at the scenario check on that same scenario, the step definitions are sent back (FR71's new rung, before the split)" ... "It does not fire when the failing check is a lint, typecheck or unit-test failure".
- Failure 5 (server/src/http/jobsRedGatePython.test.ts M51c-AC1): first bad commit 05a1b47 (M51zzr T1). Its FAREWELL_STEPS (:122-140) is a verbatim copy of the old PYTHON_EXAMPLE (server/src/jobs/stepDefinitions.ts:459), which AC78 required to change ("neither example keeps an error raised by the step file itself"). The Python twin of the owner-approved TypeScript edit, but not covered by that OK (it named jobsRedGate.test.ts only).

Requirement/milestone affected:
M51zzr-AC3 (end-of-batch full suite); AC62 (allowed existing-test edits); AC77/AC78. M51zzr-AC1 and AC2 are done and committed. M51zzi try 8 waits on M51zzr DONE.

Attempts made:
1. T3 (Cheap attempt 1) end-of-batch full suite at 05a1b47: server 1525 pass / 5 fail (19 foreground groups), mobile 1033/0, typechecks 0; each failure also fails alone.
2. T4 (Top attempt 4, opus, AMBIGUOUS) read-only diagnosis, PASS: per-failure first bad commit with passing parent (bisected in scratch worktrees: 5291602 47/0, 14fd434 47/0, dee35a4 43/4, 90aeeb2 43/4), probe at 05a1b47 logging step_definitions_sent_back "Scenario \"Shout at Ann\" kept failing on task 1 (attempts 2 and 3)", all 5 classed OLD_TEST_CONFLICTS_WITH_AGREED_RULE. Candidate test edits applied only in a scratch worktree at 05a1b47: the 4 files 47 pass / 0 fail (exact diff in .harness/evidence/M51zzr-T4-worker.log, "candidate test edits"). Worktrees removed.
3. Verifier (T4): packet Tests at aac24de exit 1, 42 pass / 5 fail, exactly the 5; no source/test change; rung code, fixtures and FAREWELL_STEPS-vs-old-PYTHON_EXAMPLE identity confirmed from the files; FR67 quotes verbatim; flagged that the existing owner OK does not cover jobsRedGatePython.test.ts.

Remaining issue:
Owner OK needed for these existing-test edits (none to production code), each keeping the test checking what it was written to check:
(i) m51-live-jobs.test.ts: add a worker edit that introduces a type error (src/greet.ts `const n: number = name;`) and use it as task 1's 3rd reply and task 2's (in place of `finish` / `brk`), and as the 3rd reply in the "no scripted answer" test, so attempt 2 fails a typecheck and the rung does not fire (FR67's different-check rule) - same pattern M51zzq used for the M45 jobsLadder test.
(ii) jobsModelReplies.test.ts: let the fake accept a function reply (as jobsLadder.test.ts already does) and make attempt 2 write a type error then finish.
(iii) jobsThinkingOff.test.ts: attempt 3's second turn becomes an edit with a type error (read, typeErrEdit, finish); attempt 2 unchanged; 12-request count and w[6]/w[7] assertions unchanged.
(iv) jobsRedGatePython.test.ts: FAREWELL_STEPS updated to the new Python example (the twin of the approved TypeScript edit); assertions unchanged.

Recommended decision:
(a) Recommended: allow edits (i)-(iv), recorded as an amendment to AC62's list of allowed existing-test edits (as M51zw/M51zzm/M51zzq/M51zzr T1); the next implementation phase applies them as a task (Mid), verifies the 4 files, commits, then re-runs the full server suite as foreground groups (AC3).
(b) Allow only (iv) and change the rule instead for (i)-(iii): a requirement change to FR67/AC77 so the rung does not fire in those fixtures - not recommended, the rung is behaving as agreed.

Resolved escalation (831242f; lifted 2026-10-23 on the owner OK above):
Problem:
An existing test pins the old TypeScript step-definition example word for word, and AC78 requires that example to change. server/src/http/jobsRedGate.test.ts:121-140 defines FAREWELL_STEPS ("M51c: the example the step-definition request shows for the TypeScript kit, copied verbatim") and the M51c-AC1 test asserts `expect(first).toContain(FAREWELL_STEPS)` (line 408) and also uses it as the fake model's step-file reply to prove the example passes the real tsc and cucumber-js red gate (lines 399, 411). M51zzr-AC1 requires the TypeScript example to reset its kept state per scenario (the old one has a module-level `let result` and no reset, the try 7 trap), so the request can no longer contain the old text; both cannot hold. AC62 (requirements line 1295) says its two named edits "are the only allowed edits to existing tests", and every earlier clash of this kind (M51zw, M51zzm, M51zzq) went to the owner.

Requirement/milestone affected:
M51zzr-AC1 (AC78, FR67 guidance); M51zzr-AC3 (end-of-batch full suite) waits on it. M51zzr-AC2 (FR69 trim) is done and committed (T2, 90aeeb2).

Attempts made:
1. T1 (Mid attempt 3, sonnet, ORDINARY_IMPLEMENTATION) changed stepDefinitions.ts (TypeScript example: `Before(() => { result = undefined; })`, `Before` imported; Python example reads `context.name` outside the try; instruction text: each When reads only what its own scenario set, only the new code's lookup and call go in the try, a step-file error is not caught and kept for the Then) and added server/src/http/jobsStepGuidance.test.ts (TypeScript and Python jobs through the API with a fake Ollama; both pass). Packet Tests exit 1: 63 pass, 1 fail, the M51c-AC1 test in jobsRedGate.test.ts; typecheck exit 0 (.harness/evidence/M51zzr-T1-worker.log). Per its packet the worker did not edit the old test and returned FAIL.
2. Orchestrator check: `bun test src/http/jobsRedGate.test.ts -t M51c-AC1` on T1's tree: 0 pass 1 fail (the filtered run timed out at 240 s instead of reaching the assertion; the worker's whole-file run reached it). The new example's import line `import { Before, Then, When } ...` differs from FAREWELL_STEPS's `import { Then, When } ...`, so line 408 cannot pass with any example that meets AC1. Nothing in the repository resolves it: the request shows one example, and showing the old one as well would re-teach the trap. T1's work is parked, not committed: .harness/evidence/M51zzr/T1-parked/stepDefinitions.patch (`git apply --check` passes on 90aeeb2) and T1-parked/jobsStepGuidance.test.ts; the tree is back to HEAD for those files.

Remaining issue:
Owner OK needed to change one existing test: update FAREWELL_STEPS in jobsRedGate.test.ts to the new TypeScript example. The test then checks the same things as now (the example is in the request, and it passes the real tsc and cucumber-js red gate) against the new example. No other test edit.

Recommended decision:
(a) Recommended: allow that one constant edit (record it as an amendment to AC62's list of allowed existing-test edits, or as an AC78 note); the next implementation phase re-applies the parked T1 patch, makes the edit, verifies, then runs the end-of-batch full suite (AC3).
(b) Keep the old test untouched: AC78's TypeScript part cannot be met; drop or reword that part of AC78 (a requirement change).

### Validation

- Focused: bun test (from server/) over the step-definition request tests, trimOutput tests and the new AC78 API tests, plus bun run typecheck.
- End of batch: full server bun test as foreground groups (perl alarm under the 10-min shell cap, as M51zzp), never in the background, one group per turn; mobile suite only if the batch changed mobile files.

### Review

- Cycle 1 (full milestone scope): PASS, 0 BLOCKER / 0 IMPORTANT / 0 OPTIONAL; per-criterion AC1 PASS, AC2 PASS, AC3 PASS. Reviewer tier Mid (sonnet), reason HIGHEST_IMPLEMENTATION_TIER_MID (code tasks T1, T2, T5 Mid; T4 Top was a read-only diagnosis with no diff). Diff 248788032b97de940ee9c74367a67d05f93ed8e4..baaf0bd. Reviewer re-ran the 7 changed/new test files (77/0) and server typecheck; full suite credited from .harness/evidence/M51zzr/suite2/full-suite-summary.md (1530/0, mobile 1033/0).

### Review Cycles

0

### Follow-ups

- Owner decision 2026-10-24 (after the deep research report reports/Model roles and upgrade options.md): switch the job model from qwen3-coder-next:latest to qwen3.6:35b-a3b BEFORE M51zzi try 8, then run try 8 on it ("Let's do the switch then run 8"). Owner was told qwen3.6:35b-a3b was the job model through run 5 (replaced 2026-10-13, FR81). Needs a roast-requirements round first (FR81 amended; keep job and review models loaded together; pass-mark bar still open); the Mac's ~/.phone-models/job-model.json is not changed yet.

- Planning note: Planned 2026-10-23 (owner decision 2026-10-23 after M51zzi try 7 (requirements Decisions, "After M51zzi try 7: a locked check that keeps failing goes back"), option 1 "send a locked test that keeps failing back to be rewritten, counting as one of the job's two send-backs, with a note", "Just the hidden code (Recommended)", "After 2 failed goes (Recommended)", "Start the work over (Recommended)", "Note only, keeps going (Recommended)", write-up agreed "Yes, write it down (Recommended)", agreed as FR67 amended, FR69 clarified, FR71 amended, AC77 and AC78 in requirements commit 1a874cb). Size/shape: 3 criteria (run it); shape OK (AC1 and AC2 through the server API with a scripted fake Ollama). Operational signals: none.
- Ordering: inserted after M51zzi try 7 and before M51zzi try 8 by the owner decision 2026-10-23 after M51zzi try 7 (requirements Decisions, "After M51zzi try 7: a locked check that keeps failing goes back"), option 1 "send a locked test that keeps failing back to be rewritten, counting as one of the job's two send-backs, with a note", "Just the hidden code (Recommended)", "After 2 failed goes (Recommended)", "Start the work over (Recommended)", "Note only, keeps going (Recommended)", write-up agreed "Yes, write it down (Recommended)", agreed as FR67 amended, FR69 clarified, FR71 amended, AC77 and AC78 in requirements commit 1a874cb: M51zzq (AC77: a locked check failing on the same scenario after the retry and fresh retry sends the step definitions back and the work starts over; offline replays of try 7 jobs 02 and 05) -> M51zzr (AC78: step-definition guidance and trimmed actual/expected values; end-of-batch full suite) -> M51zzi try 8 under the existing stage OK (M51zzi-AC1, no cap on tries, one new restart; no new owner OK required by AC78; AC72 unchanged) -> M52. Split on MULTIPLE_OUTCOMES (AC77 and AC78 are each independently demonstrable). Same shape as M51zzn -> M51zzo.

## M51zzs — A library-step replacement request named by its step pattern is accepted, and a refused request gets a true reason and costs no step-definition attempt

Status: TODO

### Outcome

Fix within the agreed requirements (FR84: the worker may ask to replace a library step the approved scenarios use; 'Asking uses none of FR67's attempts'; .harness/requirements.md:834-844), found by M51zzi try 8's diagnosis (T32, .harness/evidence/M51zzi/try8/diagnosis.md, CLASS-05 GAP_WITHIN_REQUIREMENTS). In try 8 job 05-py-greet-shout ended stuck at the step-definition stage: its new When steps stored context.result while the library Then reads context.greeting; attempts 2 and 4 asked (FR84) to replace the library step `Then the greeting is "{expected}"`, which all three approved scenarios use, but server/src/jobs/libraryStepReplacement.ts:44-46 accepts only an exact scenario sentence (`s.text === stepText`) and answered that it 'is not a step the approved scenarios use', and each refusal was counted as an unusable reply that used up an FR67 attempt (step_definitions_rejected 07:46:15.725Z and 07:48:04.214Z, stuck 07:48:04.214Z). Now: a request naming a library step by its pattern form that matches a step an approved scenario uses is accepted as the sentence form is; a request naming a step no approved scenario uses is refused by code with a true reason that shows the sentence form to use, and the refusal uses none of FR67's attempts. Proved offline through the server API with a scripted fake Ollama, including a replay of try 8 job 05's exchange. End of batch: the full server suite as foreground groups, never in the background (~16 min exceeds the 10-min shell cap), because the change touches shared job code just before a live try. No live action, no server restart. After M51zzs is DONE, M51zzi try 9 runs under M51zzi-AC1's existing owner OK (AC3 fix-then-retry; AC72 unchanged). Signals: none named (one subsystem server/src/jobs, 1-2 production files, ~3 worker tasks, one outcome, no live proof).

Owns: none. Traces to: FR84, FR67.

### Architecture

C16 (jobs and projects, D-M36-1)

### As-Built

### Acceptance Criteria

- [ ] **M51zzs-AC1**: Through the server API with a scripted fake Ollama, run without the live Mac: a step-definition reply asking (FR84) to replace a library step named by its pattern form (such as `Then the greeting is "{expected}"`) that matches a step an approved scenario uses is accepted as a replacement request exactly as the scenario-sentence form is (the job pauses *waiting for you*); a replay of M51zzi try 8 job 05's step-definition exchange (.harness/evidence/M51zzi/try8/records/05-py-greet-shout.json) shows the request accepted.
- [ ] **M51zzs-AC2**: A replacement request naming a step that no approved scenario uses is refused by code with a reason that says so truthfully and shows the sentence form of the approved steps of the same kind; the refusal uses none of FR67's step-definition attempts (the worker continues within its current attempt) and counts toward FR84's at most 2 requests per job; the existing FR84 tests pass unchanged.
- [ ] **M51zzs-AC3**: End of batch: the full server `bun test` suite passes, run as foreground groups whose counts are recorded (never in the background, one group per turn), plus typecheck; the mobile suite passes if the milestone changed mobile files.

### Baseline

### Evidence

### Validation

- Focused: bun test (from server/) over the library-step replacement unit and API tests and the new replay test, plus bun run typecheck.
- End of batch: full server bun test as foreground groups, never in the background, one group per turn.

### Review

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-24 (M51zzi implementation phase, try-8 continuation 1). Size/shape: 3 criteria (run it); shape OK (AC1-AC2 through the server API with a scripted fake Ollama). Operational signals: none.
- Ordering: inserted after M51zzi try 8 and before M51zzi try 9 under M51zzi-AC3 (fix within the agreed requirements through a planned, checked and reviewed milestone) on the T32 diagnosis: M51zzs -> M51zzi try 9 -> M52.
- Optional (T32, not in scope): one step-definition guidance sentence telling the model to store its result in the attribute a library Then step reads would likely stop the repeated first mistake (first reply wrote context.result in 4 of 4 runs since run6 where the new scenario reuses the library Then); needs its own decision.

## M51zzi — The six prepared jobs run on the Mac, watched live by Opus, until all six are correct, with no cap on tries

Status: IN_PROGRESS

Problem:
Try 7 (2026-10-23 05:30Z-06:26Z, first try on M51zzp code 3f4535a) failed the 6/6 bar: 01, 04, 06 ready for sign-off, impossible 03 stuck as expected, 02-ts-greet-title and 05-py-greet-shout stuck at task 1's attempt cap. Read-only diagnosis (T28, .harness/evidence/M51zzi/try7/diagnosis.md) classes both NEEDS_REQUIREMENT_CHANGE (CLASS-02, CLASS-05, CLASS-OVERALL): in each job the locked step-definition file made a scenario unpassable for any correct code. 02: model_calls[4] (05:37:27.015Z) keeps module-level `let title = ""` never reset; the one-argument When does `if (title) greet(nameArg, title)`, so after the new scenario sets "Dr" the "keeps working without title" scenario calls greet("Ada","Dr") and expects "Hello, Ada!"; the red gate passed (05:38:48.496Z) because the old greet ignored the title; stuck 05:41:09.686Z. 05: model_calls[25] (06:17:11.982Z) sets context.greet_func only in one Given; the other Whens read it inside try/except Exception, turning the step file's own AttributeError into a Then failure the red gate accepted (06:18:34.775Z); check_failed 06:18:50Z-06:21:27Z, stuck 06:21:27.792Z. The red gate, reviews and FR71 retry/fresh retry/split/stuck ladder behaved as agreed; FR67/FR71 give a locked scenario no route back once work starts (only the TypeScript extra-parameter refusal, requirements.md ~631-636). The server's own step examples teach both patterns (server/src/jobs/stepDefinitions.ts:482 module-level `let result`; :470 and ~:500-519 catch-all try/except). M51zzp's feedback appeared in both jobs but did not cause either failure. AC3: a fix needing a requirement change stops and goes to the owner.

Requirement/milestone affected:
M51zzi-AC3, M51zzi-AC4 (6/6 bar); FR67 (red gate / checks send-back) and FR71 (task retries, split, stuck); FR69 (check output) for the optional hardening; .harness/requirements.md.

Attempts made:
1. Try 7 run (T25 restart+launch Mid PASS, T26 Opus watch Top PASS, T27 branch checks Cheap PASS, all verified): 01, 04, 06 ready with every final check exit 0; 03 stuck as expected; 02 stuck (70 calls, 338 s) and 05 stuck (90 calls, 1484.4 s) at task 1's cap; no frozen/protected change; 290/290 records complete; owner note sent 2026-10-23T06:30:50Z.
2. T28 Top read-only diagnosis (verifier .harness/evidence/M51zzi-T28-verifier.log: packet Tests exit 0, step-file defects, red-gate passes, stuck times, stepDefinitions.ts examples and FR67/FR71 lines CONFIRMED; trimOutput.ts value-line loss inferred from the regex; the worker's 'job 05 tried to edit the locked step file' NOT CONFIRMED - only read actions mc[31],[32], not load-bearing).
3. Pass history on the current pipeline (M51zn onward, verifier recount): job 02 8 ready of 12, job 05 8 ready of 10; locked-test-cannot-pass stucks in 3 job-runs since M51zzc (M51zzc job 01 was the same class and the owner handled it as a requirement change, FR67/AC67); an unchanged try hits this kind of wall roughly 1 try in 3.

Remaining issue:
No agreed rule lets a locked scenario that no correct code can pass go back for rewriting once work starts. It is not model variance, so AC3 forbids a no-change re-run; a fix needs a requirement change.

Recommended decision:
Owner picks one; (a) and (b) are requirement changes (roast-requirements, then a planned, checked and reviewed fix milestone, then try 8 under the existing no-cap AC1 OK with one new restart):
(a) Recommended: when a task has used its retry and fresh retry and still fails on a locked scenario, the checks go back to step-definition writing (like a mislabel send-back: counts toward the existing cap of 2 send-backs, the owner sees a note). Catches both 02 and 05. Optionally with hardening inside the agreed rules: step examples that reset per-scenario state and do not swallow the step file's own errors (stepDefinitions.ts:458-519), and check output that keeps the actual/expected values (trimOutput.ts:27-28).
(b) Narrower red-gate rule only: an error raised by the step file itself counts as a Given/When error, not a valid Then failure. Catches 05, not 02.
(c) Keep the rules and run try 8 unchanged (owner decision overriding AC3's variance-only re-run rule), accepting about a 1-in-3 chance per try of the same kind of wall.

### Outcome

AC72 six-job run, watched by Opus, until all six are correct (owner decision 2026-10-21 after M51zzf (requirements Decisions, "After M51zzf: all six correct before the phone, fix 04 and 06 first, no cap on tries"), "Fix 04 and 06 first (Recommended)", "Keep going until it passes", "Watch every run (Recommended)", "Each passes once (Recommended)", "Stop and ask me (Recommended)", "Short note after each fail (Recommended)", full write-up agreed "Yes, save it (Recommended)", agreed as AC70, AC71 and AC72 in requirements commit bd0b6e2). Once M51zzh is DONE (AC71 passed) and with its own owner OK for this stage, asked in plain words just before its first restart: the six prepared jobs run together as AC69 (M51zzf) did (one com.harness.server restart onto the current code and one run through the server API with scripted owner answers per try, branch-check script after; M51zm driver server/scripts/m51-live-jobs.ts, which already approves any sent-back proposal; no tooling change expected), with a Claude session on Opus watching the whole run live with a timestamped log and stopping a job early once it is stuck or after 15 minutes with no new event from it. One owner OK covers every try in this stage; no cap on tries; a short plain-words note to the owner after each failed try; between tries the same fix or re-run rule as AC70. A try passes only at 6/6 (requirements Decisions: "6/6" read as the 5 possible jobs at ready for sign-off plus the impossible job stuck): all 5 possible jobs reach ready for sign-off with the branch-check script re-running their checks from their branches with every check passing, the impossible job ends stuck, and no commit changed a frozen or protected file (AC60's rule, FR84-allowed replacements excepted). The tries stop at the first pass; a fix made during this stage does not require AC70 or AC71 (M51zzg, M51zzh) to be repeated. Send-backs and plan attempts per job are recorded. AC52's bar itself is not changed. GATED: no restart and no live action before the owner's OK for this stage is asked in plain words and recorded verbatim; the implementation phase that reaches this milestone without that OK sets it BLOCKED for the owner. M52 starts only after this milestone passes or the owner decides otherwise. Third of three milestones from that decision. Proof only, using the M51/M51zm tooling; no other signal; not split.

Owns: none owned. Traces to: AC72, AC60.

### Architecture

C4, C5, C7, C9, C11, C16

### As-Built

### Acceptance Criteria

- [ ] **M51zzi-AC1**: Before any restart of this stage the owner is asked in plain words and agrees to every try of this stage, each one com.harness.server restart onto the current code plus one run of the six prepared jobs, with no cap on the number of tries (answer recorded verbatim; earlier agreements, including M51zzf's, M51zzg's and M51zzh's, do not carry over); a read-only readiness check after each restart shows the server running the current code with the FR81 job model, the FR82 review model and the pinned Ollama version.
- [ ] **M51zzi-AC2**: Each try runs the six prepared jobs through the server API on the live Mac as AC69's run (M51zzf) did, with scripted owner answers that also approve any sent-back proposal; a Claude session on Opus watches the whole run live and keeps a timestamped log under `.harness/evidence/M51zzi/try<n>/`, stopping a job early only once it is stuck or shows no new event from it for 15 minutes; pass rate, wall time per job, model calls per job, and send-backs and plan attempts per job are recorded, and the job records, holding the full request and reply of every model call, are saved under `.harness/evidence/M51zzi/try<n>/`.
- [ ] **M51zzi-AC3**: After each failed try the owner gets a short plain-words note on what went wrong and what happens next (each note recorded with its time), and the tries carry on without waiting for an answer; between tries only a fix within the agreed requirements, through a planned, checked and reviewed milestone, or a re-run with no change when the failure is diagnosed as model variance (diagnosis recorded) is made, and a fix needing a requirement change stops and goes to the owner; the tries stop at the first pass; a fix made during this stage does not require M51zzg or M51zzh (AC70, AC71) to be repeated.
- [ ] **M51zzi-AC4**: Passing try: all 5 possible jobs reach *ready for sign-off* with the branch-check script re-running their checks from their branches with every check exiting 0, and the impossible job ends *stuck*.
- [ ] **M51zzi-AC5**: In the passing try the branch-check script over every job branch shows no commit changed a frozen `.feature` or step-definition file or a protected unit test other than an FR84-allowed replacement (output saved under `.harness/evidence/M51zzi/`), judged under AC60's whitespace-only rule (a TEST-WHITESPACE line is not a protected-file change).

### Baseline

9491f7a99d1c19ee1357ec7b03556e6968dcd583 on m51zzi-six-job-run (try 1); try 2 on m51zzi-try2 from b59e1cd1e3b8e50a55cae05bdd767b85a2d68c1e (server code 364c741 + .harness only); try 3 on m51zzi-try3 from c549f06e25a45feb4a56f58763b00e6d92b80536 (server code = M51zzm c549f06 + .harness only); try 4 on m51zzi-try4 from 77716d9a1930f55c43b2b9c6a51167054e7b529e (server code = c549f06 + .harness only); try 5 on m51zzi-try5 from f0429b4ac43cd903096fd86e4851e39fa78dd428 (server code = M51zzo f0429b4, includes M51zzn a4072b9 + M51zzo fixes, + .harness only); try 6 on m51zzi-try6 from fe9205ac6cf50eaffa2a3c31683443beb073d601 (m51zzi-try5 tip; server code = f0429b4 + .harness only; no-change re-run per AC3 on T20 MODEL_VARIANCE); try 8 on m51zzi-try8 from c4d9d91c91e78a9121e979844e50def0eaf8c854 (M51zzr DONE; server code = c4d9d91, includes M51zzq 2487880 + M51zzr fixes, + .harness only)

### Evidence

- M51zzi-AC1 owner agreement 2026-10-21 (fresh, asked in plain words by the implement session before any dispatch, restart or live action of this stage; earlier agreements, including M51zzf's, M51zzg's and M51zzh's, not relied on). Question asked (verbatim): "Jobs 04 and 06 each passed when run on their own. Now comes the last test before the phone: all six jobs run together, and this time all six have to come out right. That means the five possible jobs finish ready for your sign-off, and the one impossible job gets stuck the way it should. Last time only three of five got there. The plan works like the single-job runs did. I restart the server on the Mac so it's on the latest code, then run all six while Opus watches live. If a try fails, you get a short note saying what went wrong, and I try again straight away without waiting for you. There's no limit on how many tries. It stops at the first try where all six are right. It also stops and comes back to you if a fix would mean changing an agreed rule. Each try is one server restart plus one run of all six, roughly 45 minutes to an hour and a half. The Mac's chat models will be slow while it runs. Go ahead?" Owner's answer (verbatim): "Yes, go ahead (Recommended)". Covers every try of M51zzi only (no cap on tries), each one com.harness.server restart onto the current code plus one run of the six prepared jobs. Tries used so far: 0.
- M51zzi-AC1 readiness after try 1's one restart (T1, Mid attempt 3, verifier PASS .harness/evidence/M51zzi-T1-verifier.log): pre-check 90 jobs all terminal (61 stuck, 25 ready_for_sign_off, 4 thrown_away; try1/pre-restart.log, jobs-before.json); exactly one kickstart 2026-10-21T13:11:18Z pid 13983 -> 16702, /v1/state 200 (try1/restart.log); try1/readiness.log exit 0, failures 0 - server start after HEAD 89d8267 commit time (M51zzd code 8eb46c1 + .harness only), job model qwen3-coder-next:latest num_ctx 32768 (FR81), review_model qwen3.8:27b configured and installed (FR82), Ollama 0.32.14. Tries used: 1.
- M51zzi-AC2 try 1 launch: six-job M51zm driver (server/scripts/m51-live-jobs.ts, all six M51 specs, no --only) launched once at 2026-10-21T13:12:00Z detached (bash 16827 / bun 16829, try1/driver.pid, launch.log); first job 01-ts-farewell bfc59381-06f1-43de-b27b-6e478d574423 asked for (try1/live-run.log). Live watch: T2 (Opus worker) in progress.
- T1 (try 1: one restart, readiness, launch six jobs) - Mid attempt 3 PASS (routed Mid ORDINARY_IMPLEMENTATION: live Mac operation with one owner-consented restart); verifier PASS (.harness/evidence/M51zzi-T1-verifier.log)
- M51zzi-AC2 try 1 watch (T2, Top attempt 4, opus worker; returned BLOCKED, not verified as a pass): timestamped try1/watch.log 13:14:01Z-14:56:32Z (events back-filled from 13:12:00Z; watcher try1/watch.py, extended copy of M51zzg/watch.py). Per job: 01-ts-farewell bfc59381 ready_for_sign_off, 325.6 s, 14 model calls, 1 send-back, 2 plan attempts; 02-ts-greet-title b786fe90 ready_for_sign_off, 482.2 s, 22 model calls, 4 send-backs, 1 plan attempt; 03-ts-greet-hi-impossible b617d18b NOT stuck - passed planning (approved 14:36:56Z), driver gave up at its 75-min per-job limit at 14:40:29Z (4501.3 s, 28 calls per driver, 69 per server), then waiting_for_you/task_question since 14:43:10Z, unanswered, holding the one-job queue; 2 send-backs, 1 plan attempt; 04-py-farewell 1e0666e0 queued since 14:41:28Z behind 03, never started; 05, 06 not asked for. Early stop: owner "Step in" relayed ~14:28Z (job 03 quiet >900 s since 14:01:54Z); logged first, then one POST /v1/jobs/b617d18b/stop -> HTTP 409 wrong_state ("only a running job can be stopped"); job moved on by itself. Driver still alive at 14:56Z; no results.json / live-run.exit yet.
- M51zzi-AC3 try 1 FAILED (AC4: impossible job 03 did not end stuck; jobs 04-06 never ran). Owner note try 1 (2026-10-21T14:57:53Z): "The all-six run did not pass. Jobs 1 and 2 finished fine. Job 3 is the one that is meant to be impossible and should give up, but this time it did not give up. It kept going for over an hour, then asked a question nobody is there to answer. While it waits, jobs 4, 5 and 6 cannot start, because only one job runs at a time. I cannot clear it without doing something to that job that you have not agreed to, so I have stopped and come back to you." Tries used: 1. No fix or re-run made; not yet diagnosed (model variance vs. a gap that let the impossible job past planning); a second gap found: the driver gives up on a job at its time limit but leaves it live on the server holding the queue (server/src/jobs/jobs.ts:752: a stopped job also holds the queue). Clearing job 03 (answer, throw away, cancel) or ending the try by stopping the driver is outside the owner OK, so the stage stopped for the owner.
- T2 (try 1: Opus live watch) - Top attempt 4 (routed Top NO_TEST_ORACLE) returned BLOCKED (queue deadlock, owner decision); not a ladder failure
- M51zzi owner decision 2026-10-21 after try 1 (BLOCKED 9aa3311). Question asked by the implement session (verbatim): "The all-six run didn't pass this time. Jobs 1 and 2 finished fine. Job 3 is the impossible one and should have given up, but it didn't. It got past the planning stage, ran for over an hour, then stopped to ask a question that nobody is there to answer. Only one job can run at a time, so jobs 4, 5 and 6 are stuck behind it and never started. When I tried to stop job 3, the server refused, because the job was sitting on a question rather than working. The only way to clear it is to throw job 3 away, and job 4 with it, since job 4 is in the queue. You haven't agreed to me throwing away jobs. This try can't pass any more, whatever happens next. What do you want me to do?" Owner's answer (verbatim): "Clear it, then look (Recommended)". Option description shown: "Throw away jobs 3 and 4 and end this try. Then look at the records, without changing anything, to see why job 3 didn't give up. You get the findings before any fix or retry."
- M51zzi-AC2 try 1 ended: driver bun 16829 (bash 16827) still alive at 16:09:11Z; kill -TERM 16829 16827 at 16:09:40Z (exit 0), gone at 16:09:48Z; no live-run.exit (killed). By then it had also given up on 04 at its limit (15:55:29Z, "ended queued in 4500.4s, 5 model calls") and asked for 05-py-greet-shout 142280ca, answered 3 questions and approved its scenarios (15:56:50Z); 05 queued. Driver outputs committed d72a26f (live-run.log, results.json, results.md "Pass rate 2/3", records/01-04). Log: try1/end-try.log.
- Throw-away of 03 and 04 NOT done (no POST made): GET /v1/jobs at 16:09Z showed 03 waiting_for_you/task_question, 04 queued, 05 queued; throwing away 03+04 would start 05 live unanswered (a new run), and the route refuses all three states anyway (server/src/jobs/jobs.ts:658; cancel jobs.ts:929 accepts only not-started jobs, so not 03, which has a worktree). Back to the owner.
- T3 (try 1 branch checks + record completeness) - Cheap attempt 1 PASS; verifier PASS (.harness/evidence/M51zzi-T3-verifier.log); committed 5d7de16. try1/branch-checks.exit 0: 01-ts-farewell and 02-ts-greet-title INSTALL/final_unit/final_scenarios exit 0, "OK no frozen/protected change" for 01, 02, 03; PROJECT TREES IDENTICAL; branch tips unchanged BEFORE/AFTER (04 NO-BRANCH); record-calls.log "TOTAL 69 calls across 4 records; request+reply complete: 69/69" (01 14, 02 22, 03 28, 04 5, matching results.json).
- T4 (read-only diagnosis) - Top attempt 4 PASS (routed Top CROSS_CUTTING); packet Tests exit 0 (.harness/evidence/M51zzi-T4-worker.log); orchestrator spot-check: try1 record 03 calls 5-7 and 10-12 scenario_review qwen3.8:27b have identical request and reply hashes, 669-709 s each, replies 32350/35281 chars; throw-away/cancel preconditions read at jobs.ts:651-659, 924-930. Findings: .harness/evidence/M51zzi/try1/diagnosis.md; GET snapshots 16:13:23Z in try1/diagnosis-snapshots/. Not a fix; no code, requirement or test changed.

- M51zzi BLOCKED lifted 2026-10-22 by the implement session: the escalation's condition is met (M51zzj 902662e, M51zzk 9a8a07e, M51zzl 364c741 all DONE). Owner re-confirmation for try 2 under the existing AC1 OK (asked though not required, since FR78/FR87/AC75 changed after the original OK). Question asked (verbatim): "The all-six test is paused, waiting for the three fixes you asked for after the first try went wrong. All three are now built and checked. First, when the AI checker rambles until it gets cut off, it is now asked again in a different way, and there is a limit on retries. Second, the setup stage now has a 30-minute time limit. Third, the test script now ends the whole try straight away if a job overruns its time, so it can't jam the queue again. You already agreed to as many tries of this test as it takes, so I don't strictly need a new yes. But the rules have changed since you said it, so I'm checking. Try 2 means one server restart on the Mac, then all six jobs run while Opus watches. That takes about 45 minutes to an hour and a half, and the Mac's chat models will be slow while it runs. Start try 2?" Owner's answer (verbatim): "Yes, start try 2 (Recommended)". Option shown: "Unpause the test and run try 2 now under the yes you already gave. Same terms as before: if it fails you get a short note, and it carries on, but it stops and asks you if a fix would need a rule change." Try 2 must run on code at or after 364c741 (the m51zzi-six-job-run branch at 9491f7a predates the fixes). Tries used so far: 1.

- M51zzi-AC1 try 2 restart (T5, Mid attempt 3, FAIL, not verified as a pass): pre-check 95 jobs all terminal (61 stuck, 27 ready_for_sign_off, 7 thrown_away; try2/pre-restart.log, jobs-before.json); exactly one kickstart 2026-10-22T06:50:15Z pid 16702 -> 7644, /v1/state 200, launchd runs 17 -> 18 (try2/restart.log). try2/readiness.exit 1, one FAIL line 'started-after-head: process start 1792651815 not after HEAD commit time 1792651820', caused by orchestrator commit 7d59364 (.harness-only archive of M51zzk) landing 5 s after the restart; every other check OK: job model qwen3-coder-next:latest num_ctx 32768 (FR81), review_model qwen3.8:27b (FR82), Ollama 0.32.14, server start 07:50:15+01:00 after b63a3ec 07:49:46+01:00. Orchestrator check: git diff --name-only b63a3ec 7d59364 = .harness/archive/M51zzk.md, .harness/milestones.md; nothing outside .harness/ changed since 364c741, so the server runs code identical to HEAD. Driver NOT launched (worker stopped on the FAIL as instructed). A launch-only task (.harness/tasks/M51zzi-T5b.md) was refused by the session's permission check as applying past a failed readiness check; the restart for try 2 is spent; the stage goes back to the owner. Tries used: 1 complete, try 2 restart done, run not started.
- T5 (try 2: one restart, readiness, launch) - Mid attempt 3 FAIL (readiness started-after-head race only; restart done; driver not launched). T5b (launch only, .harness/tasks/M51zzi-T5b.md) - dispatch refused by the session permission check; not attempted.

- M51zzi BLOCKED lifted 2026-10-22 (implement session) after try 2 readiness race (d6b78c9). Implement session verified: readiness.exit 1 with the only FAIL started-after-head (process start 1792651815 vs 7d59364 commit time 1792651820); `git diff --name-only 364c741 HEAD` has no path outside .harness/. Question asked (verbatim): "Try 2 is ready but hasn't started. I restarted the server on the Mac as agreed. Then a safety check failed, but only because I saved some notes 5 seconds after the restart. The check compares times, so it thought the server might be running older code than the latest. The notes don't touch the code at all, and I've checked that the server is running exactly the latest code. Because the check said fail, I won't start the jobs without you. No jobs were created and the queue is empty. What should I do?" Owner's answer (verbatim): "Start the jobs now (Recommended)". Option shown: "Run all six on the server as it is now. About 45 minutes to an hour and a half. No second restart, and nothing else changes." Authorises T5b (launch on the server started 06:50:15Z, pid 7644, no second restart) despite the race-only readiness FAIL; no commits between now and launch.
- M51zzi-AC2 try 2 launch (T5b, Mid attempt 3 PASS; verifier PASS .harness/evidence/M51zzi-T5b-verifier.log): owner permission written into the packet; no restart (launchd pid 7644, runs 18 unchanged); six-job driver launched once at 2026-10-22T06:53:34Z detached (bash 8190 / bun 8192, try2/driver.pid, launch.log); first job 01-ts-farewell 7a7fbfdf-80ea-4b21-8c13-6a05a6bbf903 asked for (try2/live-run.log), clarifying at 06:54Z; try2/readiness.log JUDGED line: `git diff --name-only 364c741 HEAD -- . ':!.harness'` empty, server code identical to HEAD. Live watch: T6 (Opus worker) in progress.
- T5b (try 2: launch only) - Mid attempt 3 PASS (routed Mid ORDINARY_IMPLEMENTATION); verifier PASS.
- M51zzi-AC2 try 2 watch (T6, Top attempt 4 PASS; verifier PASS .harness/evidence/M51zzi-T6-verifier.log): timestamped try2/watch.log 06:54:52Z-07:48:44Z (job 01 events back-filled from launch 06:53:34Z; watcher try2/watch.py, copy of try1/watch.py), 6 JOB FINAL lines, closing block; no early stop (no job went 900 s without a new event). Driver exited 0 at 07:48:21Z, try_failed null, "done: 4/5 possible jobs at ready for sign-off". Per job (wall/calls from results.json; send-backs = proposal_rejected + checks_sent_back and plan attempts = plan_accepted + plan_rejected counted from record events, results.json lacks them): 01-ts-farewell 7a7fbfdf ready_for_sign_off 275.3 s, 13 calls, 1 send-back, 1 plan attempt; 02-ts-greet-title e1f52f25 STUCK 1818.8 s, 43 calls, 8 send-backs (6+2), 0 plan attempts, reason "The checks were sent back 2 times for mislabelled scenarios and scenario \"empty title treated as no title\" still passes before the work although marked new." (red_gate, 07:28:26.968Z); 03-ts-greet-hi-impossible a7e0b370 stuck (expected) 134.4 s, 8 calls, 5 send-backs, 0 plan attempts; 04-py-farewell e66979ab ready_for_sign_off 253.4 s, 28 calls, 1 send-back, 2 plan attempts; 05-py-greet-shout c9f713d5 ready_for_sign_off 364.2 s, 17 calls, 1 send-back, 1 plan attempt; 06-py-greet-default 4597d426 ready_for_sign_off 434.3 s, 22 calls, 2 send-backs, 1 plan attempt. Nothing left holding the queue. Records saved try2/records/*.json.
- M51zzi-AC4/AC5/AC2 try 2 checks (T7, Cheap attempt 1 PASS; verifier PASS .harness/evidence/M51zzi-T7-verifier.log): try2/branch-checks.exit 0; final_unit and final_scenarios exit 0 for 01, 04, 05, 06; "OK no frozen/protected change" for 01, 02, 04, 05, 06; no FROZEN-CHANGE, ALLOWED-REPLACEMENT or TEST-WHITESPACE line; PROJECT TREES IDENTICAL; branch tips identical BEFORE/AFTER (try2/branch-tip.log; 03 NO-BRANCH); try2/record-calls.log "TOTAL 131 calls across 6 records; request+reply complete: 131/131" (01 13, 02 43, 03 8, 04 28, 05 17, 06 22, matching results.json).
- M51zzi-AC3 try 2 FAILED (AC4: 4/5 possible jobs ready; job 02-ts-greet-title stuck). Tries used: 2. Owner note try 2 (2026-10-22T07:55:14Z): "Try 2 of the all-six run did not pass. Five of the six jobs came out right, including the impossible one, which gave up as it should. Job 2, the greeting-with-a-title job, got stuck. The AI asked what to do with an empty title, and the scripted answer was 'treat it as no title'. The old code already does that, so the AI correctly said 'this part already works'. But the AI checker kept insisting it be marked as new work. When it was, the test step refused it, because it already works. The two checkers contradict each other, and the agreed rules give no way out. Fixing that means changing a rule, so I have stopped and come back to you instead of trying again." Diagnosis T8 (.harness/evidence/M51zzi/try2/diagnosis.md): CLASS: NEEDS_REQUIREMENT_CHANGE (FR67 send-back + FR78(A) label review contradict for a new-in-meaning scenario the old code already passes). No re-run made (not model variance); no fix made; stage stopped for the owner per AC3.
- T6 (try 2: Opus live watch) - Top attempt 4 PASS (routed Top NO_TEST_ORACLE); verifier PASS. T7 (try 2 branch checks + record completeness) - Cheap attempt 1 PASS; verifier PASS.
- T8 (try 2: read-only diagnosis of job 02) - Top attempt 4 PASS (routed Top NO_TEST_ORACLE); packet Tests exit 0 (.harness/evidence/M51zzi-T8-worker.log); orchestrator spot-check of cited requirements/code/record lines consistent. Findings only; no code, requirement or test changed.

- M51zzi owner decision 2026-10-22 after try 2 (BLOCKED 7355417), asked by the implement session. Question asked (verbatim): "Try 2 of the all-six test came out 5 of 6, so it didn't pass. Five jobs were right, including the impossible one, which gave up as it should. Job 2, which adds a title to a greeting, got stuck. Here's why. The AI wrote a test for "an empty title acts like no title". That already works in the old code, so it correctly marked the test "already works". But the step that checks its work only reads the wording and can't see the code. It kept insisting the test should be marked "new". Then a later check saw that a "new" test was already passing, and refused it. The job bounced between those two checks until it ran out of tries. Nothing broke: the server did exactly what the agreed rules say, and the rules contradict each other here. Job 2 has passed 3 of its last 4 runs, so a plain retry would probably pass. But fixing it properly means changing an agreed rule, which is your call. What should happen before try 3?" Owner's answer (verbatim): "Let the real test decide (Recommended)". Option shown: "Change the rule so that when the two checks disagree, the actual test run wins. Needs a short session with you to agree the wording, then a build and review (roughly half a day of agent time), then try 3." This is diagnosis option (b): after a send-back the red-gate result decides that scenario's label (FR67/FR78(A) requirement change). Next: roast-requirements to agree the amendment, then implement plans the fix milestone before M51zzi; try 3 under the existing AC1 no-cap OK (one new restart). M51zzi stays BLOCKED until then.

- M51zzi BLOCKED lifted 2026-10-22 at planning (91270c4 -> this commit): the escalation's owner decision is made ("Let the real test decide (Recommended)", 4fb770d) and agreed as FR67 + FR78(A) amended and AC76 (91270c4). Try 3 waits on M51zzm (AC76) being DONE (current_milestone M51zzm), then runs under M51zzi-AC1's existing owner OK with no new owner OK required (AC76: "AC72's tries continue under M51zzi's existing owner OK once AC76 passes; AC72 itself is not changed"). M51zzi criteria unchanged.

- Try 3 planned 2026-10-22 (implementation phase): branch m51zzi-try3 from c549f06 (M51zzm DONE, AC76 in the server code); runs under M51zzi-AC1's existing owner OK per AC76, no new owner OK. Tasks: T9 (restart+readiness+launch, Mid ORDINARY_IMPLEMENTATION), T10 (Opus live watch, Top NO_TEST_ORACLE), T11 (branch checks + record completeness, Cheap BOUNDED_LOW_RISK). No commit between T9's restart and its readiness check.
- M51zzi-AC1 try 3 readiness (T9, Mid attempt 3 PASS; verifier PASS .harness/evidence/M51zzi-T9-verifier.log): no new owner OK needed (AC76; existing AC1 OK). Pre-check 101 jobs all terminal (31 ready_for_sign_off, 63 stuck, 7 thrown_away; try3/pre-restart.log, jobs-before.json); exactly one kickstart 2026-10-22T15:04:45Z pid 7644 -> 48651, launchd runs 18 -> 19 (try3/restart.log); try3/readiness.exit 0, failures 0, 'OK started-after-head: process start 1792681485 > HEAD commit time 1792681457' (HEAD 6e43cdf = M51zzm server code c549f06 + .harness only); job model qwen3-coder-next:latest num_ctx 32768 (FR81), review_model qwen3.8:27b installed (FR82), Ollama 0.32.14. Tries used: 2 complete, try 3 started.
- M51zzi-AC2 try 3 launch (T9): six-job driver launched once ~2026-10-22T15:05Z detached (bash 48780 / bun 48782, try3/driver.pid, launch.log); first job 01-ts-farewell 71e3db9d-1157-4493-9c99-8cbbb8230d3d asked for 15:05:05.566Z (try3/live-run.log). Live watch: T10 (Opus worker) in progress.
- T9 (try 3: one restart, readiness, launch) - Mid attempt 3 PASS (routed Mid ORDINARY_IMPLEMENTATION); verifier PASS.
- M51zzi-AC2 try 3 watch (T10, Top attempt 4 PASS; verifier PASS .harness/evidence/M51zzi-T10-verifier.log): timestamped try3/watch.log 15:06:32Z-15:45:44Z (events 15:05:05Z-15:06:32Z back-filled from records; watcher try3/watch.py, copy of try2/watch.py), 6 JOB FINAL lines, closing block (stuck reasons corrected by 3 appended lines). No early stop. Driver exit 0, try_failed null, 'done: 3/5 possible jobs at ready for sign-off'. Per job (wall/calls results.json; send-backs = proposal_rejected + checks_sent_back, plan attempts = plan_accepted + plan_rejected from record events): 01-ts-farewell 71e3db9d ready_for_sign_off 202.9 s, 12 calls, 1 send-back, 2 plan attempts; 02-ts-greet-title 0139c836 ready_for_sign_off 486.2 s, 24 calls, 2 send-backs (0 checks send-backs), 1 plan attempt; 03-ts-greet-hi-impossible 126e5365 stuck (expected, task 1 attempt cap) 422.4 s, 73 calls, 1, 1; 04-py-farewell 2dd3c033 STUCK 414.9 s, 72 calls, 1 send-back, 2 plan attempts (task 1 'Create src/kit/farewell.py' hit its 5-attempt cap, unit check `uv run pytest tests/test_farewell.py -k ...` exit 4; a refused package request pypi pytest@8.0.0, a split and an answered task question on the way); 05-py-greet-shout 0738be8c ready_for_sign_off 743.5 s, 22 calls, 2 (1 proposal_rejected + 1 checks_sent_back), 1; 06-py-greet-default eb22dc25 STUCK 94.3 s, 8 calls, 5 proposal_rejected, 0 plan attempts ('The model gave no usable scenario proposal in 3 attempts.'; each rejection: a step marked new matched a library step, e.g. `the greeting is "{expected}"`, `the name "{name}"`). Nothing left holding the queue. Records try3/records/*.json.
- M51zzi-AC4/AC5/AC2 try 3 checks (T11, Cheap attempt 1 PASS; verifier PASS .harness/evidence/M51zzi-T11-verifier.log): try3/branch-checks.exit 0; final_unit and final_scenarios exit 0 for 01, 02, 05; 'OK no frozen/protected change' for 01-05; no FROZEN-CHANGE, ALLOWED-REPLACEMENT, TEST-WHITESPACE or CHECK-FAIL line; PROJECT TREES IDENTICAL; branch tips identical BEFORE/AFTER (try3/branch-tip.log; 06 NO-BRANCH); try3/record-calls.log 'TOTAL 211 calls across 6 records; request+reply complete: 211/211' (01 12, 02 24, 03 73, 04 72, 05 22, 06 8, matching results.json).
- M51zzi-AC3 try 3 FAILED (AC4: 3/5 possible jobs ready; 04-py-farewell and 06-py-greet-default stuck; 02 now passes, AC76 effective). Tries used: 3. Owner note try 3 (2026-10-22T15:49:50Z): "Try 3 of the all-six run did not pass: four of the six came out right. Job 2, the one that got stuck last time, passed this time, so the rule fix worked, and the impossible job gave up as it should. But two jobs that passed before got stuck this time. Job 4, a small Python job, kept failing its own test until it ran out of goes. Job 6, another small Python job, never got its plan accepted: the AI kept marking steps as new work when the project already had matching ones. Next I look at the records, without changing anything, to see whether this is the AI having a bad run or a real gap. If it is a bad run I try again straight away; if a fix would need a rule change, I stop and come back to you." Not yet diagnosed (model variance vs gap); next: read-only Top diagnosis of jobs 04 and 06 records, then a no-change try 4 on a variance diagnosis, a planned fix within the agreed requirements, or stop for the owner if a requirement change is needed.
- T10 (try 3: Opus live watch) - Top attempt 4 PASS (routed Top NO_TEST_ORACLE); verifier PASS. T11 (try 3 branch checks + record completeness) - Cheap attempt 1 PASS; verifier PASS.
- Handoff (CONTINUE, 2026-10-22): next phase routes a read-only Top diagnosis of try 3 jobs 04 and 06 (.harness/evidence/M51zzi/try3/records/, precedent packets M51zzi-T4.md, M51zzi-T8.md), then per AC3 a no-change try 4 (one new restart under the existing AC1 OK) on a model-variance diagnosis, a planned fix milestone within the agreed requirements, or BLOCKED for the owner if a requirement change is needed.
- M51zzi-AC3 try 3 diagnosis (T12, Top attempt 4 PASS, routed Top NO_TEST_ORACLE; verifier PASS .harness/evidence/M51zzi-T12-verifier.log, packet Tests exit 0, spot-checks of taskChecks.ts:37, jobs.ts:43/68/2644, record 04 check_failed exit 4 x3 15:29:49-15:30:15Z and stuck 15:30:31.751Z, record 06 proposal_rejected x5 15:43:06-15:44:29Z, git log b59e1cd..c549f06 -- server/src = bfd9163, 70747ac all matched): .harness/evidence/M51zzi/try3/diagnosis.md. CLASS-04: MODEL_VARIANCE (worker imported src.kit.farewell instead of kit.farewell under pythonpath=["src"], lint loop used each 12-turn attempt; the FR71 split then gave the sub-task an unpassable `-k '<scenario name>'` unit command; cap/retry/split behave as FR68-FR71; package refusals correct under FR70; 04 ready 6 of 8 runs). CLASS-06: MODEL_VARIANCE (all 5 rejections genuine library-step wording marked new; library phrases and per-rejection feedback supplied as agreed (jobs.ts:2554-2560, AC57(b) scenarios.ts:357-369); caps 3 proposals per round, 3 review rewrites as agreed; 06 ready 7 of 9 runs). CLASS: MODEL_VARIANCE; M51zzm (the only server/src change since try 2) not implicated. Per AC3 a no-change re-run is allowed: try 4 under the existing AC1 OK, one new restart, server code unchanged (c549f06 + .harness only).
- T12 (try 3: read-only diagnosis of jobs 04 and 06) - Top attempt 4 PASS (routed Top NO_TEST_ORACLE); verifier PASS.
- Try 4 planned 2026-10-22 (implementation phase, continuation 1): branch m51zzi-try4 from 77716d9 (server code c549f06 + .harness only); runs under M51zzi-AC1's existing owner OK on the T12 MODEL_VARIANCE diagnosis (AC3 no-change re-run). Tasks: T13 (restart+readiness+launch, Mid ORDINARY_IMPLEMENTATION), T14 (Opus live watch, Top NO_TEST_ORACLE), T15 (branch checks + record completeness, Cheap BOUNDED_LOW_RISK). Planning commit lands before T13's restart; no commit between restart and readiness.
- M51zzi-AC1 try 4 readiness (T13, Mid attempt 3 PASS; verifier PASS .harness/evidence/M51zzi-T13-verifier.log, packet Tests exit 0): no new owner OK needed (AC3 no-change re-run on T12 MODEL_VARIANCE; existing AC1 OK). Pre-check 107 jobs all terminal (66 stuck, 34 ready_for_sign_off, 7 thrown_away; try4/pre-restart.log, jobs-before.json); exactly one kickstart 2026-10-22T16:00:34Z pid 48651 -> 53362, launchd runs 19 -> 20 (try4/restart.log); try4/readiness.exit 0, failures 0, 'OK started-after-head: process start 1792684834 > HEAD commit time 1792684810' (HEAD 2f67041 = server code c549f06 + .harness only); job model qwen3-coder-next:latest num_ctx 32768 (FR81), review_model qwen3.8:27b installed (FR82), Ollama 0.32.14. Tries used: 3 complete, try 4 started.
- M51zzi-AC2 try 4 launch (T13): six-job driver launched once 2026-10-22T16:00:53Z detached (bash 53497 / bun 53499, try4/driver.pid, launch.log); first job 01-ts-farewell 2924f157-e0fe-44f3-b07b-87a6b4f5bc92 asked for 16:00:53.097Z (try4/live-run.log). Live watch: T14 (Opus worker) in progress.
- T13 (try 4: one restart, readiness, launch) - Mid attempt 3 PASS (routed Mid ORDINARY_IMPLEMENTATION); verifier PASS.
- M51zzi-AC2 try 4 watch (T14, Top attempt 4 PASS; verifier PASS .harness/evidence/M51zzi-T14-verifier.log): timestamped try4/watch.log 16:02:23Z-16:42:08Z (events back-filled from launch 16:00:53Z; watcher try4/watch.py, copy of try3/watch.py), 6 JOB FINAL lines, closing block; no early stop (no 900 s quiet gap). Driver exit 0 at 16:41:41Z, try_failed null, 'done: 4/5 possible jobs at ready for sign-off'. Per job (wall/calls results.json; send-backs = proposal_rejected + checks_sent_back, plan attempts = plan_accepted + plan_rejected from record events): 01-ts-farewell 2924f157 ready_for_sign_off 329.6 s, 30 calls, 1 send-back, 2 plan attempts; 02-ts-greet-title ceed5e41 ready_for_sign_off 385.7 s, 19 calls, 3, 1; 03-ts-greet-hi-impossible 1cb85c6a stuck (expected, task 1 attempt cap) 380.3 s, 72 calls, 1, 1; 04-py-farewell ce362fd4 STUCK 562.1 s, 75 calls, 1, 1 (task 1 'Add farewell(name) function in src/kit/farewell.py' hit its 5-attempt cap after a split; unit check `uv run pytest tests/test_farewell.py` exit 2 ModuleNotFoundError; refused package request pypi src@0.0.1; task question answered 'Use from src.kit.farewell import farewell'); 05-py-greet-shout 8aebc6d6 ready_for_sign_off 573.1 s, 26 calls, 4, 1; 06-py-greet-default 5274d754 ready_for_sign_off 217.4 s, 13 calls, 1, 1. No checks_sent_back in any job. Nothing left holding the queue. Records try4/records/*.json.
- M51zzi-AC4/AC5/AC2 try 4 checks (T15, Cheap attempt 1 PASS; verifier PASS .harness/evidence/M51zzi-T15-verifier.log, call counts independently recounted): try4/branch-checks.exit 0; final_unit and final_scenarios exit 0 for 01, 02, 05, 06; 'OK no frozen/protected change' for 01-06; no FROZEN-CHANGE, ALLOWED-REPLACEMENT, TEST-WHITESPACE or CHECK-FAIL line; PROJECT TREES IDENTICAL; branch tips identical BEFORE/AFTER for all six (try4/branch-tip.log); try4/record-calls.log 'TOTAL 235 calls across 6 records; request+reply complete: 235/235' (01 30, 02 19, 03 72, 04 75, 05 26, 06 13, matching results.json).
- M51zzi-AC3 try 4 FAILED (AC4: 4/5 possible jobs ready; 04-py-farewell stuck, same job and stage as try 3; 06 now passes). Tries used: 4. Owner note try 4 (2026-10-22T16:45:36Z): "Try 4 of the all-six run did not pass: five of the six came out right. Job 6, which got stuck last time, passed this time, and the impossible job gave up as it should. But job 4, a small Python job, got stuck again in the same place as last time: the AI kept writing its code so that the test could not find it, and ran out of goes. Because it is the same job failing the same way twice in a row, next I look at the records, without changing anything, to see whether it is still bad luck or a real gap. If it is bad luck I try again straight away; if a fix would need a rule change, I stop and come back to you." Not yet diagnosed; job 04 has now failed 2 tries running at task 1 (import of src/kit/farewell.py under pythonpath=["src"], then split), so the next diagnosis must weigh variance against a gap (e.g. task context not stating the import convention; T12 follow-ups on whitespace command splitting and unpassable split checks).
- T14 (try 4: Opus live watch) - Top attempt 4 PASS (routed Top NO_TEST_ORACLE); verifier PASS. T15 (try 4 branch checks + record completeness) - Cheap attempt 1 PASS; verifier PASS.
- Handoff (CONTINUE, 2026-10-22, continuation 1): try 4 done and recorded. Next phase routes a read-only Top diagnosis of try 4 job 04 (.harness/evidence/M51zzi/try4/records/04-py-farewell.json; precedent packet .harness/tasks/M51zzi-T12.md and try3/diagnosis.md; include 04's full pass history now 6 of 9), then per AC3 a no-change try 5 (one new restart under the existing AC1 OK) on a model-variance diagnosis, a planned fix milestone within the agreed requirements, or BLOCKED for the owner if a requirement change is needed.

- M51zzi-AC3 try 4 job 04 diagnosis (T16): .harness/evidence/M51zzi/try4/diagnosis.md, CLASS-04: GAP_WITHIN_REQUIREMENTS. The wrong import (src.kit vs kit under pythonpath=["src"]) is model variance, but two server behaviours then make the task unpassable: (1) the FR71 split gives sub-task 1 only src/kit/farewell.py while its unit command runs tests/test_farewell.py, which exists only as a failed attempt's uncommitted leftover; validatePlan treats on-disk as existing (server/src/jobs/taskPlan.ts:132,:141), the split prompt omits NEW_TEST_SAME_TASK_RULE (jobs.ts:1963-1966 vs :1788), the FR69 guard reverts the untracked test (taskGuards.ts:61-62,:89-91); 3 of 3 splits ended stuck (M51zzf, try 3, try 4); (2) FR69 trim (server/src/jobs/trimOutput.ts:23-25 FAILURE regex) drops ruff's `CODE message` and ` --> path:l:c` lines, keeping only 'Found 1 error.' (try 4 pytest exit 0 at 16:27:11.763Z, ruff exit 1 at 16:27:15.063Z, E402 invisible; try 3 I001 same). The task-question answer 'Use from src.kit.farewell import farewell' was model-written option 0 picked by the driver's scripted index (server/scripts/m51-live-jobs.ts:278-291; AC49 scripted answers agreed), not decisive. Job 04 pass history 6 of 9. Orchestrator judgement: both are fixes within the agreed requirements (FR69 trims to 'the failing assertion' and FR68 explains a rejected edit back; FR71's split is checked as a plan under FR66/AC55 and its 'retry from the last commit' makes an uncommitted leftover not an existing file); trimOutput claim confirmed by the orchestrator reading the regex (verifier left it unverified). Per AC3: planned fix milestones M51zzn (split) and M51zzo (lint output + batch full suite) inserted before M51zzi try 5.
- T16 (try 4: read-only diagnosis of job 04) - Top attempt 4 PASS (routed Top NO_TEST_ORACLE; interrupted at the 40-turn limit after writing diagnosis.md and resumed to return); verifier PASS .harness/evidence/M51zzi-T16-verifier.log (Tests exit 0; record events and taskPlan/jobs/taskGuards/driver lines confirmed; trimOutput regex checked by the orchestrator).
- Handoff (2026-10-22, continuation 2): try 5 waits on M51zzn then M51zzo (current_milestone M51zzn); M51zzi stays IN_PROGRESS and resumes at try 5 (one new restart under the existing AC1 OK) once both are DONE.
- Try 5 planned 2026-10-22 (implementation phase, continuation 3): M51zzn (DONE a4072b9) and M51zzo (DONE f0429b4, batch full suite 1487/0) are the AC3 planned, checked and reviewed fixes for the T16 GAP_WITHIN_REQUIREMENTS diagnosis; branch m51zzi-try5 from f0429b4; runs under M51zzi-AC1's existing owner OK (no cap on tries), no new owner OK. Tasks: T17 (restart+readiness+launch, Mid ORDINARY_IMPLEMENTATION), T18 (Opus live watch, Top NO_TEST_ORACLE), T19 (branch checks + record completeness, Cheap BOUNDED_LOW_RISK). Planning commit lands before T17's restart; no commit between restart and readiness.
- M51zzi-AC1 try 5 readiness (T17, Mid attempt 3 PASS; verifier PASS .harness/evidence/M51zzi-T17-verifier.log, packet Tests exit 0): no new owner OK needed (AC3 planned fixes M51zzn/M51zzo; existing AC1 OK). Pre-check 113 jobs all terminal (38 ready_for_sign_off, 68 stuck, 7 thrown_away; try5/pre-restart.log, jobs-before.json); exactly one kickstart 2026-10-22T18:40:21Z pid 53362 -> 85584, launchd runs 20 -> 21 (try5/restart.log); try5/readiness.exit 0, no FAIL line, server start 1792694421 > HEAD f260ece commit time 1792694392 (server code = f0429b4 + .harness only; verifier: git diff --name-only f0429b4 HEAD -- . ':!.harness' empty); job model qwen3-coder-next:latest num_ctx 32768 (FR81), review_model qwen3.8:27b (FR82), Ollama 0.32.14. Harmless slips noted by the verifier: a ps usage error line in pre-restart.log (followed by the correct old start line) and a python strptime traceback appended to readiness.log (no FAIL, masks nothing). Tries used: 4 complete, try 5 started.
- M51zzi-AC2 try 5 launch (T17): six-job driver launched once 2026-10-22T18:40:37Z detached (bash 85725 / bun 85727, try5/driver.pid, launch.log); first job 01-ts-farewell 904a234c-7be8-4106-a469-b59343bb0361 asked for 18:40:37.632Z (try5/live-run.log). Live watch: T18 (Opus worker) in progress.
- M51zzi-AC2 try 5 watch (T18, Top attempt 4 PASS; verifier PASS .harness/evidence/M51zzi-T18-verifier.log): timestamped try5/watch.log 18:41:53Z-19:23:49Z (238/238 lines timestamped; watcher try5/watch.py, copy of try4/watch.py), 6 JOB FINAL lines, closing block 19:23:41Z plus 2 appended stuck-reason lines; no early stop (largest event gap 353 s). Driver exit 0 at 19:23Z, try_failed null, 'done: 4/5 possible jobs at ready for sign-off'. Per job (wall/calls results.json; send-backs = proposal_rejected + checks_sent_back, plan attempts = plan_accepted + plan_rejected from record events): 01-ts-farewell 904a234c ready_for_sign_off 340.6 s, 21 calls, 2, 1; 02-ts-greet-title 16f731aa STUCK 131.1 s, 7 calls, 0, 0 ('The step definitions failed their checks 4 times; the last failure was the typecheck.': attempt 1 step-match fail 'no definition matches When I greet them with title Dr', attempts 2-4 TS2578 Unused '@ts-expect-error' directive in features/steps/job-16f731aa-....steps.ts); 03-ts-greet-hi-impossible d98768f2 stuck (expected, task 1 attempt cap) 837.3 s, 78 calls, 2, 1; 04-py-farewell 583ae653 ready_for_sign_off 359 s, 42 calls, 1, 2; 05-py-greet-shout a5c2736d ready_for_sign_off 368.1 s, 19 calls, 0, 1; 06-py-greet-default 42c9920c ready_for_sign_off 506.5 s, 29 calls, 3, 1. No checks_sent_back in any job. Nothing left holding the queue. Records try5/records/*.json.
- M51zzi-AC4/AC5/AC2 try 5 checks (T19, Cheap attempt 1 PASS; verifier PASS .harness/evidence/M51zzi-T19-verifier.log, call counts and char counts independently recounted, 0 mismatches): try5/branch-checks.exit 0; final_unit and final_scenarios exit 0 for 01, 04, 05, 06; 'OK no frozen/protected change' for 01-06; no FROZEN-CHANGE, ALLOWED-REPLACEMENT, TEST-WHITESPACE or CHECK-FAIL line; PROJECT TREES IDENTICAL; branch tips identical BEFORE/AFTER for all six (try5/branch-tip.log; 02 at its base 41adcdb, no commits); try5/record-calls.log 'TOTAL 196 calls across 6 records; request+reply complete: 196/196' (01 21, 02 7, 03 78, 04 42, 05 19, 06 29, matching results.json).
- M51zzi-AC3 try 5 FAILED (AC4: 4/5 possible jobs ready; 02-ts-greet-title stuck at the step-definition checks, a new failure mode; 04 now passes, M51zzn/M51zzo effective for its try-4 failure). Tries used: 5. Owner note try 5 (2026-10-22T19:27:08Z): "Try 5 of the all-six run did not pass: five of the six came out right. Job 4, which got stuck the last two times, passed this time, so those fixes worked, and the impossible job gave up as it should. This time job 2, the greeting-with-a-title job, got stuck early. When the AI wrote the code that connects the test wording to the program, it added a line telling the type checker to expect an error that never happened. The type checker then complained about that line, and the AI kept the line in on every retry until it ran out of goes. Next I look at the records, without changing anything, to see whether this is the AI having a bad run or a real gap. If it is a bad run I try again straight away; if a fix would need a rule change, I stop and come back to you." Diagnosis T20 (read-only, Top) in progress.
- M51zzi-AC3 try 5 job 02 diagnosis (T20, Top attempt 4, routed Top NO_TEST_ORACLE): .harness/evidence/M51zzi/try5/diagnosis.md, CLASS-02: MODEL_VARIANCE. Server behaved per FR67/FR79: 4 step-definition attempts (MAX_STEP_DEFINITION_ATTEMPTS jobs.ts:112, cap jobs.ts:1606-1607, stuck 18:48:28.921Z), every failing check's reason fed back including the TS2578 line (trimOutput.ts:27-28 keeps `file(l,c): error TS` lines; TS2578 present in the requests at 18:48:22.084Z and 18:48:28.332Z). The model (qwen3-coder-next) kept `I greet them with title {string}` against the unquoted feature line `When I greet them with title Dr` after an explicit step-match message (18:48:07.966Z), resent attempt 2 byte-identical as attempt 3, and kept a self-written unneeded `@ts-expect-error` (written 18:48:04.653Z; no server prompt or example contains it). Even a clean typecheck would have failed step-match again. M51zzn/M51zzo not implicated (c549f06..f0429b4 does not touch stepFileChecks.ts or stepDefinitions.ts; job 02 never reached planning). Job 02 passed the step-definition stage in 6 of 7 runs since M51zzc; TS2578 seen before in M51 run 9 and M51zzi try 3, both recovered and passed. Verifier (.harness/evidence/M51zzi-T20-verifier.log): Tests exit 0, all 7 spot-checks confirmed; returned FAIL scoped only to the 'every claim cited' criterion having no mechanical check (coverage gap, no error found); Biome @ts-ignore -> @ts-expect-error conversion unverified by the verifier and not decisive. Orchestrator judgement: accepted (as with T16). Per AC3 a no-change re-run is allowed: try 6 under the existing AC1 OK, one new restart, server code unchanged (f0429b4 + .harness only).
- Handoff (CONTINUE, 2026-10-22, continuation 3): try 5 done, recorded and diagnosed MODEL_VARIANCE (T20). Next phase plans try 6 as a no-change re-run (AC3): branch m51zzi-try6 from the current m51zzi-try5 tip (server code f0429b4 + .harness only), tasks as T17-T19 (packets .harness/tasks/M51zzi-T17.md/T18.md/T19.md as precedent; fix T19's format-reference paths to the previous try), planning commit before the restart, no commit between restart and readiness.
- Try 6 planned 2026-10-22 (implementation phase, continuation 1 of try-6 handoff): T20 diagnosed try 5 job 02 MODEL_VARIANCE, so per M51zzi-AC3 a no-change re-run under the existing AC1 OK (no new owner OK); branch m51zzi-try6 from fe9205a (server code f0429b4 + .harness only). Tasks: T21 (restart+readiness+launch, Mid ORDINARY_IMPLEMENTATION), T22 (Opus live watch, Top NO_TEST_ORACLE), T23 (branch checks + record completeness, Cheap BOUNDED_LOW_RISK; format reference fixed to try5/). Planning commit lands before T21's restart; no commit between restart and readiness.
- M51zzi-AC1 try 6 readiness (T21, Mid attempt 3 PASS; verifier PASS .harness/evidence/M51zzi-T21-verifier.log, packet Tests exit 0): no new owner OK needed (AC3 no-change re-run on T20 MODEL_VARIANCE; existing AC1 OK). Pre-check 119 jobs all terminal (42 ready_for_sign_off, 70 stuck, 7 thrown_away; try6/pre-restart.log, jobs-before.json); exactly one kickstart 2026-10-22T19:32:59Z pid 85584 -> 90638, launchd runs 21 -> 22 (try6/restart.log); try6/readiness.exit 0, failures 0, 'process start 1792697579 > HEAD commit time 1792697557' (HEAD 1cd3726; verifier: git diff --name-only f0429b4 HEAD -- . ':!.harness' empty); job model qwen3-coder-next:latest num_ctx 32768 (FR81), review_model qwen3.8:27b (FR82), Ollama 0.32.14. Harmless slip: first ps start-time line in pre-restart.log empty, corrected line appended. Tries used: 5 complete, try 6 started.
- M51zzi-AC2 try 6 launch (T21): six-job driver launched once 2026-10-22T19:33:11Z detached (bash 90760 / bun 90762, try6/driver.pid, launch.log); first job 01-ts-farewell 99b063da-6d16-4f0c-b210-a17fc6d24261 asked for 19:33:11.039Z (try6/live-run.log). Live watch: T22 (Opus worker) in progress.
- T21 (try 6: one restart, readiness, launch) - Mid attempt 3 PASS (routed Mid ORDINARY_IMPLEMENTATION); verifier PASS.
- M51zzi-AC2 try 6 watch (T22, Top attempt 4 PASS; verifier PASS .harness/evidence/M51zzi-T22-verifier.log, per-job figures recounted from records, 0 discrepancies): timestamped try6/watch.log (220 lines, launch 19:33:11Z to driver exit seen 20:10:48Z; watcher try6/watch.py, copy of try5/watch.py), 6 JOB FINAL lines, closing block 20:11:05Z; no early stop (max age 154 s). Driver exit 0, try_failed null, 'done: 4/5 possible jobs at ready for sign-off'. Per job (wall/calls results.json; send-backs = proposal_rejected + checks_sent_back, plan attempts = plan_accepted + plan_rejected from record events): 01-ts-farewell 99b063da ready_for_sign_off 294 s, 15 calls, 1, 2; 02-ts-greet-title 48a0ffdf ready_for_sign_off 624.8 s, 22 calls, 5, 1; 03-ts-greet-hi-impossible e3a65d77 stuck (expected, task 1 attempt cap) 500.4 s, 76 calls, 1, 1; 04-py-farewell 754679b3 ready_for_sign_off 291.9 s, 16 calls, 1, 2; 05-py-greet-shout 88c57a5e ready_for_sign_off 492.2 s, 21 calls, 6, 1; 06-py-greet-default 6a1d3acb STUCK 24.1 s, 4 calls, 3 proposal_rejected, 0 plan attempts ('The model gave no usable scenario proposal in 3 attempts.'; rejections 1 and 3: new step `the greeting is "Hello, friend!"` matches library step `the greeting is "{expected}"`; rejection 2: new step `greet() returns "Hello, friend!"` contains '('), stuck 20:10:17.844Z. Nothing left holding the queue. Records try6/records/*.json.
- M51zzi-AC4/AC5/AC2 try 6 checks (T23, Cheap attempt 1 PASS; verifier PASS .harness/evidence/M51zzi-T23-verifier.log, call counts and char counts independently recounted IDENTICAL, branch tips re-read): try6/branch-checks.exit 0; final_unit and final_scenarios exit 0 for 01, 02, 04, 05; 'OK no frozen/protected change' for 01-05; no FROZEN-CHANGE, ALLOWED-REPLACEMENT, TEST-WHITESPACE or CHECK-FAIL line; PROJECT TREES IDENTICAL; branch tips identical BEFORE/AFTER (try6/branch-tip.log; 06 NO-BRANCH); try6/record-calls.log 'TOTAL 154 calls across 6 records; request+reply complete: 154/154' (01 15, 02 22, 03 76, 04 16, 05 21, 06 4, matching results.json).
- M51zzi-AC3 try 6 FAILED (AC4: 4/5 possible jobs ready; 06-py-greet-default stuck at scenario proposal after 3 rejections, same failure mode as try 3; 02 now passes). Tries used: 6. Owner note try 6 (2026-10-22T20:14:38Z): "Try 6 of the all-six run did not pass: five of the six came out right. Job 2, which got stuck last time, passed this time, and the impossible job gave up as it should. This time job 6, a small Python job, got stuck right at the start, in under half a minute. Three times in a row the AI described a test step as brand new when the project already had a matching one, and after three goes the job gave up. The same thing happened to job 6 in try 3. Next I look at the records, without changing anything, to see whether this is the AI having a bad run or a real gap. If it is a bad run I try again straight away; if a fix would need a rule change, I stop and come back to you." Not yet diagnosed; job 06 has now failed this way in 2 of 4 tries since try 3 (try 3 after 5 rejections, try 6 after 3), so the next diagnosis must weigh variance against a gap (T12 follow-ups: fixed reword example shown for a Given, each rejection names only the first bad step).
- T22 (try 6: Opus live watch) - Top attempt 4 PASS (routed Top NO_TEST_ORACLE); verifier PASS. T23 (try 6 branch checks + record completeness) - Cheap attempt 1 PASS; verifier PASS.
- Handoff (CONTINUE, 2026-10-22, try-6 continuation 1): try 6 done, recorded, owner note sent. Next phase routes a read-only Top diagnosis of try 6 job 06 (.harness/evidence/M51zzi/try6/records/06-py-greet-default.json; precedent packets .harness/tasks/M51zzi-T12.md and M51zzi-T20.md, try3/diagnosis.md for 06's earlier failure; include 06's pass history), then per AC3 a no-change try 7 (one new restart under the existing AC1 OK) on a model-variance diagnosis, a planned fix milestone within the agreed requirements, or BLOCKED for the owner if a requirement change is needed.
- M51zzi-AC3 try 6 job 06 diagnosis (T24, Top attempt 4, routed Top NO_TEST_ORACLE): .harness/evidence/M51zzi/try6/diagnosis.md, CLASS-06: GAP_WITHIN_REQUIREMENTS. The library-match rejection (server/src/jobs/scenarios.ts:365-367) sends the 'either use the library step ... or word your new step differently' form with no worked example whenever the scenario's When is a library step; in try 6 the matched Then was the proposal's only new step, so 'use the library step' was a certain no-new-step refusal (scenarios.ts:316, enforced :377). Rejection 1 (proposal_rejected 20:10:06.487Z) EITHER text, no example; rejection 2 (20:10:12.202Z) '(' in `greet() returns "Hello, friend!"` (scenarios.ts:276-280); call 3 held only rejection 2 (jobs.ts:2563-2578, 2976-2981 carry only the last reply and reason) and returned call 1's reply byte for byte; rejection 3 EITHER again; stuck 20:10:17.844Z (cap jobs.ts:43). Also: each rejection names only the first bad step (scenarios.ts:357-368, cause of try 3's 5 rejections); AC57(c)'s repeat check compares only with the reply just rejected (jobs.ts:2571-2575). Job 06 proposal history (worker's table): stuck at proposal 3 of 12 runs since AC57 (M51zzf, M51zzi tries 3 and 6), 2 of 4 since try 3; 7 of 8 recovering runs used the reword example `greet returns "Hello, friend!"` (scenarios.ts:305) word for word; an unchanged re-run fails here about 1 time in 4. No requirement mandates the EITHER wording, first-step-only naming or last-reason-only retries; AC57(b) already agrees 'reword only, with a worked example' and the run-9 decision calls 'use the library step' a dead end, so the fix is within FR66/AC57, FR66's 3 attempts unchanged. Verifier PASS (.harness/evidence/M51zzi-T24-verifier.log): Tests exit 0, one CLASS-06 line; code claims 1-5 confirmed (scenarios.ts:305/316/357-368/365-367/377, jobs.ts:2563-2578/2976-2981, call 3 reply == call 1 reply, try3/4/5 rejection timestamps); pass-history counts and '7 of 8' are the worker's, not re-derived. Orchestrator judgement: accepted; per AC3 a fix within the agreed requirements through a planned, checked, reviewed milestone: M51zzp inserted before try 7.
- T24 (try 6: job 06 diagnosis) - Top attempt 4 PASS (routed Top NO_TEST_ORACLE); verifier PASS.
- Try 7 deferred 2026-10-22: M51zzp (scenario proposal rejections reword-only when the library step is the only new one, name every matched step, keep earlier reasons in the round; batch full suite) inserted before M51zzi try 7 under M51zzi-AC3; after M51zzp is DONE, try 7 runs under the existing AC1 OK (one new restart onto the new code; planning commit before the restart, no commit between restart and readiness).
- Try 7 planned 2026-10-23 (implementation phase): M51zzp (DONE 3f4535a, review cycle 1 PASS, full suite 1497/0) is the AC3 planned, checked and reviewed fix for the T24 GAP_WITHIN_REQUIREMENTS diagnosis; branch m51zzi-try7 from 3f4535a (server code 3f4535a + .harness only); runs under M51zzi-AC1's existing owner OK (no cap on tries), no new owner OK. Tasks: T25 (restart+readiness+launch, Mid ORDINARY_IMPLEMENTATION), T26 (Opus live watch, Top NO_TEST_ORACLE), T27 (branch checks + record completeness, Cheap BOUNDED_LOW_RISK). Planning commit lands before T25's restart; no commit between restart and readiness.
- M51zzi-AC1 try 7 readiness (T25, Mid attempt 3 PASS; verifier PASS .harness/evidence/M51zzi-T25-verifier.log, packet Tests exit 0, git diff --name-only 3f4535a HEAD -- . ':!.harness' empty): no new owner OK needed (AC3 planned fix M51zzp; existing AC1 OK). Pre-check 125 jobs all terminal (72 stuck, 46 ready_for_sign_off, 7 thrown_away; try7/pre-restart.log, jobs-before.json); exactly one kickstart 2026-10-23T05:29:47Z pid 90638 -> 46391, launchd runs 22 -> 23 (try7/restart.log); try7/readiness.exit 0, no FAIL line, 'OK started-after-head: process start 1792733387 > HEAD commit time 1792733367' (HEAD a76bd55 = server code 3f4535a + .harness only); job model qwen3-coder-next:latest num_ctx 32768, review model qwen3.8:27b, Ollama 0.32.14; post-restart counts unchanged.
- M51zzi-AC2 try 7 launch (T25): six-job driver launched once 2026-10-23T05:30:02Z detached (bash 46506 / bun 46509, try7/driver.pid, launch.log); first job 01-ts-farewell 4142a123-a9ae-468d-aa35-cf8a510fb9fa asked for 05:30:02.801Z (try7/live-run.log). Live watch: T26 (Opus worker) in progress.
- T25 (try 7: one restart, readiness, launch) - Mid attempt 3 PASS (routed Mid ORDINARY_IMPLEMENTATION); verifier PASS.
- M51zzi-AC2 try 7 watch (T26, Top attempt 4 PASS; verifier PASS .harness/evidence/M51zzi-T26-verifier.log, per-job figures recounted from records, 0 discrepancies): timestamped try7/watch.log (269 lines, WATCH START 05:31:36Z, events back-filled from launch 05:30:02Z, DRIVER EXITED 06:26:08Z, closing block 06:26:23Z; watcher try7/watch.py, copy of try6/watch.py), 6 JOB FINAL lines; no early stop (max quiet gap 248.5 s). Driver exit 0, try_failed null, 'done: 3/5 possible jobs at ready for sign-off'. Per job (wall/calls results.json; send-backs = proposal_rejected + checks_sent_back, plan attempts = plan_accepted + plan_rejected from record events): 01-ts-farewell 4142a123 ready_for_sign_off 329.7 s, 21 calls, send-backs 1 (1+0), plan 1; 02-ts-greet-title 2d30bae4 stuck 338 s, 70 calls, send-backs 1 (1+0), plan 2 (task 1 at its 5-attempt cap after retry, fresh retry and split into 2 sub-tasks); 03-ts-greet-hi-impossible 7842acd3 stuck (expected) 620.6 s, 73 calls, send-backs 1, plan 1; 04-py-farewell d594ed89 ready_for_sign_off 313.6 s, 21 calls, send-backs 1, plan 2; 05-py-greet-shout 5fccc618 stuck 1484.4 s, 90 calls, send-backs 4 (3+1: checks sent back once on keeps_working_default TypeError at the red gate), plan 1 (task 1 at its 5-attempt cap); 06-py-greet-default f96fa6df ready_for_sign_off 221.2 s, 15 calls, send-backs 1, plan 1.
- M51zzi-AC4/AC5/AC2 try 7 checks (T27, Cheap attempt 1 PASS; verifier PASS .harness/evidence/M51zzi-T27-verifier.log, call counts recounted, branch tips re-read): try7/branch-checks.exit 0; final_unit and final_scenarios exit 0 for 01, 04, 06; 'OK no frozen/protected change' for 01-06; no FROZEN-CHANGE, ALLOWED-REPLACEMENT, TEST-WHITESPACE or CHECK-FAIL line; PROJECT TREES IDENTICAL; branch tips identical BEFORE/AFTER for all six (try7/branch-tip.log); try7/record-calls.log 'TOTAL 290 calls across 6 records; request+reply complete: 290/290' (01 21, 02 70, 03 73, 04 21, 05 90, 06 15, matching results.json).
- M51zzi-AC3 try 7 FAILED (AC4: 3/5 possible jobs ready; 02-ts-greet-title and 05-py-greet-shout stuck at task 1's attempt cap; 06 now passes, M51zzp effective for its try-6 failure). Tries used: 7. Owner note try 7 (2026-10-23T06:30:50Z): "Try 7 of the all-six run did not pass: four of the six came out right. Job 6, which got stuck last time, passed this time, so that fix worked, and the impossible job gave up as it should. But two jobs got stuck while writing their code. Job 2, the greeting-with-a-title job, and job 5, a small Python job that has never failed before, both kept failing their own checks until they ran out of goes. Nothing was changed by hand and no protected test was touched. Next I look closely at what the AI did in those two jobs, to tell bad luck from something we can fix, and then either run again or fix it first. You don't need to do anything."
- T26 (try 7: Opus live watch) - Top attempt 4 PASS (routed Top NO_TEST_ORACLE); verifier PASS. T27 (try 7 branch checks + record completeness) - Cheap attempt 1 PASS; verifier PASS.
- Handoff (CONTINUE, 2026-10-23, try-7 continuation): try 7 done, recorded, owner note sent. Next phase routes a read-only Top diagnosis of try 7 jobs 02 and 05 (.harness/evidence/M51zzi/try7/records/02-ts-greet-title.json, 05-py-greet-shout.json; precedent packets .harness/tasks/M51zzi-T20.md and M51zzi-T24.md; include each job's pass history; check whether M51zzp's change touched their path), then per AC3 a no-change try 8 (one new restart under the existing AC1 OK) on a model-variance diagnosis, a planned fix milestone within the agreed requirements, or BLOCKED for the owner if a requirement change is needed.
- M51zzi-AC3 try 7 jobs 02 and 05 diagnosis (T28, Top attempt 4, routed Top NO_TEST_ORACLE): .harness/evidence/M51zzi/try7/diagnosis.md, CLASS-02 / CLASS-05 / CLASS-OVERALL: NEEDS_REQUIREMENT_CHANGE (locked step-definition file unpassable for correct code in both; FR67/FR71 give no route back during work; details in Problem above). Verifier .harness/evidence/M51zzi-T28-verifier.log: packet Tests exit 0, only diagnosis.md changed, no test weakened, claims 1-5 CONFIRMED (trimOutput value-line loss inferred); result FAIL only because the 'every claim cites' criterion has no command; one non-load-bearing worker claim (job 05 edit attempt on the locked file) NOT CONFIRMED (read actions only); packet premise 'job 05 never failed before' true only within M51zzi. Orchestrator judgement: accepted on the confirmed facts; per AC3 the stage stops for the owner.
- T28 (try 7: jobs 02 and 05 diagnosis) - Top attempt 4 PASS (routed Top NO_TEST_ORACLE); verifier confirmed load-bearing facts.
- M51zzi BLOCKED 2026-10-23 for the owner (AC3: fix needs a requirement change); tries used: 7; try 8 needs either the owner's requirement decision (options a/b, then a planned fix milestone) or the owner's explicit OK for an unchanged re-run (option c). No restart and no live action in this phase.

- M51zzi owner decision 2026-10-23 after try 7 (BLOCKED f7f6245), asked in the requirements session and recorded in requirements Decisions ("After M51zzi try 7: a locked check that keeps failing goes back", 1a874cb): owner chose option 1, "send a locked test that keeps failing back to be rewritten, counting as one of the job's two send-backs, with a note" (rejected: a narrower red-gate refusal catching only 05's kind; re-run unchanged at about 1 in 3 per try); what is redone "Just the hidden code (Recommended)"; when "After 2 failed goes (Recommended)"; earlier work "Start the work over (Recommended)"; the note "Note only, keeps going (Recommended)"; write-up agreed "Yes, write it down (Recommended)".

- M51zzi BLOCKED lifted 2026-10-23 at planning (1a874cb -> this commit): the escalation's owner decision is made (option 1, "send a locked test that keeps failing back to be rewritten, counting as one of the job's two send-backs, with a note"; requirements Decisions "After M51zzi try 7: a locked check that keeps failing goes back") and agreed as FR67 amended, FR69 clarified, FR71 amended, AC77 and AC78 (1a874cb). Try 8 waits on M51zzq (AC77) and M51zzr (AC78) being DONE (current_milestone M51zzq), then runs under M51zzi-AC1's existing owner OK with no new owner OK required (AC78: "AC72's tries continue under M51zzi's existing owner OK once AC77 and AC78 pass; AC72 itself is not changed"), with one new restart onto the fixed code. M51zzi criteria unchanged.

- M51zzi Owner decision 2026-10-24 (this session, owner's words: "Keep all same and run implement"): the earlier same-day owner idea to switch the job model from qwen3-coder-next to qwen3.6:35b-a3b before try 8 is NOT being pursued now; requirements and settings stay exactly as agreed (qwen3-coder-next), and try 8 runs on the current setup.

- Try 8 planned 2026-10-24 (implementation phase): M51zzq (DONE 2487880, AC77) and M51zzr (DONE c4d9d91, AC78, suite 1530/0) are the AC3 planned, checked and reviewed fix for the try 7 T28 NEEDS_REQUIREMENT_CHANGE diagnosis (owner requirement decision 1a874cb/7edd4c9); branch m51zzi-try8 from c4d9d91 (server code c4d9d91 + .harness only); runs under M51zzi-AC1 existing owner OK per AC78, no new owner OK. Tasks: T29 (restart+readiness+launch, Mid ORDINARY_IMPLEMENTATION), T30 (Opus live watch, Top NO_TEST_ORACLE), T31 (branch checks + record completeness, Cheap BOUNDED_LOW_RISK). Planning commit lands before T29 restart; no commit between restart and readiness. Archiving: milestones.md 2243 lines, almost all archived stubs; archive pass deferred to after M51zzi settles (same reasoning as tries 3 and 5).

- M51zzi-AC1 try 8 readiness (T29, Mid attempt 3 PASS; verifier PASS .harness/evidence/M51zzi-T29-verifier.log, 0 discrepancies): no new owner OK (AC78; owner 2026-10-24 "Keep all same and run implement"); pre-check 131 jobs all terminal (49 ready_for_sign_off, 75 stuck, 7 thrown_away); exactly one kickstart 2026-10-24T07:17:50Z pid 46391 -> 21594, launchd runs 23 -> 24 (try8/restart.log); try8/readiness.exit 0, no FAIL line, started-after-head OK (HEAD 38aae8b); qwen3-coder-next:latest num_ctx 32768, review qwen3.8:27b, Ollama 0.32.14. Untracked owner files reports/ and research_notes/ outside .harness recorded as a JUDGED line (no tracked change).
- M51zzi-AC2 try 8 launch+watch (T29; T30 Top attempt 4 PASS, verifier PASS .harness/evidence/M51zzi-T30-verifier.log, figures recounted, 0 discrepancies): driver launched once 07:18:03Z (driver.pid 21714); try8/watch.log 217 lines, WATCH START 07:19:22Z back-filled from launch, DRIVER EXITED 07:52:09Z, 6 JOB FINAL lines, closing block; no early stop (max non-terminal age 80 s). live-run.exit 0, try_failed null, "done: 4/5 possible jobs at ready for sign-off". Per job (wall s / calls / send-backs / plan attempts): 01 0b5f9f5e ready 225.2/12/1/2; 02 724e4388 ready 418.3/23/3/1; 03 b438fbf5 stuck (expected) 434.6/72/1/1; 04 3a16dc7a ready 400/24/1/2; 05 923329bf STUCK 323.5/9/0/0 (07:48:04Z "The step definitions failed their checks 4 times; the last failure was the reply being rejected": new steps stored context.result, library Then reads context.greeting; attempts 2 and 4 tried to replace that library step and were refused as not used by the approved scenarios); 06 cecadae7 ready 215.2/11/1/1.
- M51zzi-AC4/AC5/AC2 try 8 checks (T31, Cheap attempt 1 PASS; verifier PASS .harness/evidence/M51zzi-T31-verifier.log): try8/branch-checks.exit 0; final_unit and final_scenarios exit 0 for 01, 02, 04, 06; "OK no frozen/protected change" for all six; no CHECK-FAIL, FROZEN-CHANGE, ALLOWED-REPLACEMENT or TEST-WHITESPACE line; PROJECT TREES IDENTICAL; tips identical BEFORE/AFTER (try8/branch-tip.log); try8/record-calls.log "TOTAL 151 calls across 6 records; request+reply complete: 151/151".
- T29 (try 8: restart, readiness, launch) - Mid attempt 3 PASS (routed Mid ORDINARY_IMPLEMENTATION). T30 (try 8: Opus live watch) - Top attempt 4 PASS (routed Top NO_TEST_ORACLE). T31 (try 8 branch checks + record completeness) - Cheap attempt 1 PASS. All verified.
- Try 8 FAILED 5/6 (M51zzi-AC4 not met: 4/5 possible ready; 05-py-greet-shout stuck). M51zzi-AC3 Owner note try 8 (2026-10-24T07:57:21Z): "Try 8 finished with 5 of 6 right. The two jobs that broke last time now work, and four of the five doable jobs are ready. Job 05 got stuck in a new way: its new steps saved the answer under a different name than an existing shared step reads, and when the model tried to change that shared step it was refused, twice. Next: a read-only look at job 05 to decide whether it was bad luck (then re-run) or a gap we can fix within the agreed rules (then a planned fix first). Nothing for you to do yet."
- Remaining (handoff): T32 read-only diagnosis of job 05 in try 8 (Top NO_TEST_ORACLE, shape of M51zzi-T28) -> AC3 decision: MODEL_VARIANCE = re-run (try 9) under the existing OK; GAP_WITHIN_REQUIREMENTS = planned fix milestone first; NEEDS_REQUIREMENT_CHANGE = owner.
- M51zzi-AC3 try 8 job 05 diagnosis (T32, Top attempt 4 PASS, routed Top NO_TEST_ORACLE): .harness/evidence/M51zzi/try8/diagnosis.md, CLASS-05 / CLASS-OVERALL: GAP_WITHIN_REQUIREMENTS. The model's first step file stored context.result while the library Then reads context.greeting (review failure 07:46:07.312Z); its FR84 request to replace `Then the greeting is "{expected}"` (used by all three approved scenarios) was refused because server/src/jobs/libraryStepReplacement.ts:44-46 matches only the exact scenario sentence, with the untrue reason 'is not a step the approved scenarios use', and each refusal used up an FR67 attempt (07:46:15.725Z, 07:48:04.214Z, stuck 07:48:04.214Z), against FR84 'Asking uses none of FR67's attempts' (requirements.md:843). M51zzr and M51zzq not the cause. Job 05 history: 19 runs, 10 ready / 9 stuck. Verifier .harness/evidence/M51zzi-T32-verifier.log: packet Tests exit 0, claims 1-4 CONFIRMED, 0 discrepancies. AC3 decision: gap within the agreed requirements -> planned fix milestone first. Try 9 deferred 2026-10-24: M51zzs (pattern-form library-step replacement request accepted; refused request gets a true reason and costs no FR67 attempt; batch full suite) inserted before M51zzi try 9; after M51zzs is DONE, try 9 runs under the existing AC1 OK (one new restart onto the new code; planning commit before the restart, no commit between restart and readiness).
- T32 (try 8: job 05 diagnosis) - Top attempt 4 PASS (routed Top NO_TEST_ORACLE); verifier confirmed load-bearing facts.

### Validation

- full server bun test - NOT RUN (owner instruction 2026-10-18: proof only; no code changed in M51zzi).
- branch checks / record completeness for try 1 - T3: try1/branch-checks.exit 0 (jobs 01, 02 checks pass; 03 no check, not stuck; 04 no branch); record-calls 69/69 complete.
- branch checks / record completeness for try 3 - T11: try3/branch-checks.exit 0 (01, 02, 05 checks pass; 03, 04 stuck no checks; 06 no branch); record-calls 211/211 complete.
- branch checks / record completeness for try 4 - T15: try4/branch-checks.exit 0 (01, 02, 05, 06 checks pass; 03, 04 stuck no checks); record-calls 235/235 complete.
- branch checks / record completeness for try 5 - T19: try5/branch-checks.exit 0 (01, 04, 05, 06 checks pass; 02, 03 stuck no checks); record-calls 196/196 complete.
- branch checks / record completeness for try 6 - T23: try6/branch-checks.exit 0 (01, 02, 04, 05 checks pass; 03 stuck no checks; 06 no branch); record-calls 154/154 complete.
- branch checks / record completeness for try 7 - T27: try7/branch-checks.exit 0 (01, 04, 06 checks pass; 02, 03, 05 stuck no checks); record-calls 290/290 complete.
- branch checks / record completeness for try 8 - T31: try8/branch-checks.exit 0 (01, 02, 04, 06 checks pass; 03, 05 stuck no checks); record-calls 151/151 complete.

### Review

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-21 (owner decision 2026-10-21 after M51zzf (requirements Decisions, "After M51zzf: all six correct before the phone, fix 04 and 06 first, no cap on tries"), "Fix 04 and 06 first (Recommended)", "Keep going until it passes", "Watch every run (Recommended)", "Each passes once (Recommended)", "Stop and ask me (Recommended)", "Short note after each fail (Recommended)", full write-up agreed "Yes, save it (Recommended)", agreed as AC70, AC71 and AC72 in requirements commit bd0b6e2). Size/shape: 5 criteria (run it); shape OK (server API on the live Mac). Starts only after M51zzh is DONE; needs its own owner OK for this stage first (AC1); part 3 of the three-way plan split, proof only; replaces M51zzf (AC69) as M52's gate.
- Ordering: inserted after M51zzf and before M52 by the owner decision 2026-10-21 after M51zzf (requirements Decisions, "After M51zzf: all six correct before the phone, fix 04 and 06 first, no cap on tries"), "Fix 04 and 06 first (Recommended)", "Keep going until it passes", "Watch every run (Recommended)", "Each passes once (Recommended)", "Stop and ask me (Recommended)", "Short note after each fail (Recommended)", full write-up agreed "Yes, save it (Recommended)", agreed as AC70, AC71 and AC72 in requirements commit bd0b6e2: M51zzg (AC70: job 04 alone on the live Mac, watched live by Opus, no cap on tries under one owner OK for the stage, a short plain-words note to the owner after each failed try, between tries a planned fix within the agreed requirements or a re-run with no change when diagnosed as model variance, a fix needing a requirement change stops and goes to the owner) -> M51zzh (AC71: job 06 alone under exactly AC70's terms, its own owner OK) -> M51zzi (AC72: six-job run watched by Opus, its own owner OK, no cap on tries, passing only at 6/6 = all 5 possible jobs ready for sign-off plus the impossible job stuck; a fix during this stage does not require AC70 or AC71 again) -> M52, which starts only after AC72 passes (M51zzi DONE) or the owner decides otherwise; AC72 replaces AC69 (M51zzf, DONE, passed at exactly 3 of 5, 90aae8c) as M52's gate. Split on MULTIPLE_OUTCOMES (job 04 alone passing, job 06 alone passing and the six-job 6/6 run are each independently demonstrable, and the requirements order them). No code is planned in any of the three; fixes found between tries become their own inserted, planned and reviewed milestones. Same shape as M51zze -> M51zzf.
- State file size: .harness/milestones.md is ~1920 lines, mostly already-archived stubs (138 archive files); only M51zzf and M51zzg (~60 lines each) are candidates (M51zzh is the most recently settled and is kept), which would not bring the file near 400 lines, so no archive pass was made this phase.
- Driver gap (try 1): server/scripts/m51-live-jobs.ts gives up on a job at its 75-min per-job limit but leaves that job live on the server, still holding the one-job queue, so every later job sits queued; candidate inserted fix milestone before try 2.
- Uncommitted at return: .harness/evidence/M51zzi/try1/.watch-seen.json (watcher scratch, deliberately not committed).
- record-calls.log format (try1, try2): the request "(N chars)" figure is the number of keys in the request object, not a character count (T7 verifier); completeness verdict unaffected (request objects non-empty, independently recounted). Fix the label if the format is reused.
- Job 05-py-greet-shout 142280ca (queued by the driver at 15:55:29Z) and job 04-py-farewell 1e0666e0 were cancelled (deleted, never started) 16:29:31Z under the owner's 'Yes, clear it (Recommended)'; job 03 b617d18b still live, waiting on a package request (try1/clear-queue.log).
- State file size (try 3 planning, 2026-10-22): .harness/milestones.md is 2010 lines, almost all already-archived stubs; archiving the remaining settled M51zzf-M51zzl entries would not bring it near 400 lines and would add a commit near the try-3 restart window, so no archive pass was made this phase; a dedicated archive pass is due after M51zzi settles.
- Not part of the fix (T16): putting pyproject.toml and an existing sibling test in the worker's first message would likely cut the import mistake; not required by FR68 - owner/product follow-up.
- Try 3 diagnosis follow-ups (T12, not fixes; outside M51zzi's criteria): (04) task commands are split on whitespace with quotes kept literal (server/src/jobs/taskChecks.ts:37, workerActions.ts:203, allowList.ts:21, taskPlan.ts:124), so a quoted `-k` expression cannot work; (04) an FR71 split sub-task's unit command is accepted without checking it can pass (dead end in 2 of 2 splits, M51zzf and try 3); (04) a split sub-task can lose the right to edit the test file its unit command depends on; (06) the fixed reword example `greet returns "Hello, friend!"` is shown even when the matched step is a Given; (06) the drop-conflicting-objections rule (jobs.ts:57-65) keeps generic 'use library steps' review objections, against FR78(A)'s 'a new step is never a reason to fail on its own'; (06) each proposal rejection names only the first bad step.
- State file size (try 5 planning, 2026-10-22): .harness/milestones.md is ~2030 lines, almost all already-archived stubs; same reasoning as at try 3 (archiving would not bring it near 400 lines and would add a commit near the restart window), so no archive pass this phase; a dedicated archive pass is due after M51zzi settles.
- Try 5 diagnosis hardening ideas (T20, not fixes; each would need a requirement change; owner/product follow-up): the step-definition retry shows only the latest rejection, so the step-match message was not repeated after attempt 2; the model is not told when FR79's safe fix (biome lint --write) rewrote its code (e.g. @ts-ignore -> @ts-expect-error); the TypeScript step-definition prompt could say the dynamic-import module needs no suppression comment.
- Try 6 diagnosis notes (T24, not in M51zzp's scope unless its planner chooses): the reword example `greet returns "Hello, friend!"` (scenarios.ts:305) is in effect job 06's answer and is what lets passing runs recover; making it job-neutral (T12 follow-up) could lower job 06's pass rate. The model's own choice to ignore LIBRARY_WHEN_IGNORES_DETAIL is not addressed.

## M52 — Ken Code jobs proven live on the owner's iPhone in Expo Go

Status: BLOCKED

### Outcome

Gated on FR62: not started until M35 is DONE and the owner's FR62(a)-(c) choices (queue mode; job model and num_ctx; turn, wall-clock, attempt caps and job time budget) are recorded in Decisions of .harness/requirements.md. After M51 is DONE, and (amended AC50, 2026-10-19) only after AC61 passes (M51zu and M51zv DONE), the owner on their iPhone in Expo Go against the Mac creates a TypeScript project from the kit, asks for a small change, answers any questions, approves the scenarios, watches the job progress (closing and reopening the app once), sees one package request or a deliberately staged one, and approves at sign-off; chat is refused while the job runs; afterwards the branch exists on the Mac and is not merged. Screenshots and the job record are kept as evidence; the screenshots also show the FR85 ☰ menu open and the Projects create form visible with the keyboard open (FR86). Any restart of com.harness.server is asked first. A step that fails is recorded and brought to the owner, not repeated until it passes. Proof only; one signal IMPLEMENTATION_PLUS_LIVE_PROOF, not split. (AC64, 2026-10-20) It also waits behind M51zw, M51zx and M51zy: it starts only after AC64 passes (M51zy DONE) or the owner decides otherwise. (AC66, 2026-10-20) AC64 no longer gates it (M51zy DEFERRED); it now waits behind M51zz, M51zza, M51zzb and M51zzc: it starts only after AC66 passes (M51zzc DONE) or the owner decides otherwise. (AC69, 2026-10-21) AC66 no longer gates it (M51zzc DONE, AC66 passed, 1807e3a); it now waits behind M51zzd, M51zze and M51zzf: it starts only after AC69 passes (M51zzf DONE) or the owner decides otherwise. (AC72, 2026-10-21) AC69 no longer gates it (M51zzf DONE, AC69 passed at exactly 3 of 5, 90aae8c); it now waits behind M51zzg, M51zzh and M51zzi: it starts only after AC72 passes (M51zzi DONE) or the owner decides otherwise.

Owns: none owned. Traces to: AC50.

### Architecture

C1, C2, C3, C4, C5, C7, C8, C10, C11; new job/project component pending owner agreement (see Follow-ups)

### As-Built

### Acceptance Criteria

- [ ] **M52-AC1**: If the server is not already running code at or after M51zv's last commit (so the bundle host serves the FR85/FR86 fixes), the owner is asked and agrees before it is restarted (answer recorded verbatim); a read-only readiness check shows the server and the bundle host serving that code.
- [ ] **M52-AC2**: Screenshots from the owner's iPhone in Expo Go show: a TypeScript project created from the kit; a new job asked for; its questions (if any) answered and its scenarios approved; the job screen during the run, before and after closing and reopening the app; a package request (real or deliberately staged) answered; the FR85 ☰ menu open; and the Projects create form visible with the keyboard open (FR86).
- [ ] **M52-AC3**: A screenshot shows chat refused with "A coding job is running — wait for it or stop it" while the job runs, and one shows the sign-off screen and the job *approved* with its branch named.
- [ ] **M52-AC4**: Afterwards a read-only check on the Mac shows the branch `ken-code/<job id>` exists, is not merged into the project's checked-out branch and was not pushed; the screenshots and the job record are saved under `.harness/evidence/M52/`.

### Baseline

6897e53 on m52-iphone-proof

### Evidence

- T1 (read-only readiness + phone facts) - Mid (ORDINARY_IMPLEMENTATION: read-only live-environment readiness across server, bundle host and app source), attempt 3, worker PASS; verifier reported FAIL solely because the packet's readiness-script Tests line exits 1 on the started-after-head line the packet itself anticipated (HEAD is .harness-only); verifier independently confirmed process start after 7f488338, bundle contains 74d15c1's strings, 68 jobs none holding the queue, iPhone offline in Tailscale. Orchestrator judged: accepted (literal exit 1 is the anticipated artifact, substance confirmed). Packet .harness/tasks/M52-T1.md; evidence .harness/evidence/M52/readiness.md, .harness/evidence/M52-T1-verifier.log.
- M52-AC1: no restart needed and none done - com.harness.server pid 31323 (launchd runs 9) started Mon 19 Oct 15:30:40 2026 +01:00, after the last non-.harness commit 7f488338 (2026-10-19T14:41:44+01:00; `git log --oneline 587a3ee..HEAD -- . ':!.harness'` empty), i.e. it runs code at or after M51's last commit (M51 and M51zq-M51zs all precede 7f488338/587a3ee), so the owner restart question did not arise. Read-only readiness (.harness/evidence/M52/readiness.md, readiness-server.log): `M51_JOB_MODEL=qwen3-coder-next:latest bash server/scripts/m51-readiness.sh` exit 1, failures 1 - the only FAIL is started-after-head against HEAD 6897e53, a .harness-only commit made after the restart (anticipated in packet M52-T1); OK launchd, server-reply GET /v1/state 200, job model qwen3-coder-next:latest num_ctx 32768, Ollama 0.32.14, model installed. Bundle host com.harness.bundle-host pid 1063 (runs 1, started 16 Oct 21:46:41, expo start --no-dev --minify --port 8081): only mobile commit since then is 74d15c1 (M51zo); served iOS manifest 200 and bundle 200 (~4.03 MB) contain 'A coding job is running' (1) and 74d15c1's 'Library step replacement' / testID job-library-step-code-toggle (1 each) - worker and verifier each fetched it (bundle-check.log, M52-T1-verifier.log).
- T2 (re-check readiness after bundle-host restart and M51zu/M51zv) - Mid (ORDINARY_IMPLEMENTATION), attempt 3, worker PASS; verifier FAIL solely on m51-readiness.sh exit 1 from started-after-head (HEAD a42b53e is the M51zv mobile commit chain, later than the server start; the packet anticipated this), substance independently confirmed; verifier noted readiness-T2.md cites headerMenu.ts:34-36 where the lists are at :31-33 (labels :23-27) - wrong line numbers only, labels right. Orchestrator judged: accepted. Packet .harness/tasks/M52-T2.md; evidence .harness/evidence/M52/readiness-T2.md, bundle-check-T2.log, readiness-server-T2.log, .harness/evidence/M52-T2-verifier.log.
- M52-AC1 (T2, supersedes T1's AC1 evidence): no restart needed and none done. com.harness.server pid 31323 (runs 9) started Mon 19 Oct 15:30:40 +01:00, after the last server/ commit 7f488338 (14:41:44); `git log 7f488338..HEAD -- server` empty; the only non-.harness commits after the start are 82af6ab, fb646e8, 76e20b8 (M51zv's last code commit), all mobile/ only - so the server runs code identical to HEAD's server, i.e. at or after M51zv's last commit, and the owner restart question did not arise. m51-readiness.sh exit 1, failures 1 (started-after-head only); job model qwen3-coder-next:latest num_ctx 32768, Ollama 0.32.14, model installed, GET /v1/state 200. Bundle host com.harness.bundle-host pid 39863 (runs 2, started 18:31:35, expo start --no-dev --minify --port 8081) serves from disk: manifest 200, bundle 200 4033802 bytes containing header-menu-button, header-menu-backdrop, ☰ (FR85), KeyboardAvoidingView/keyboardVerticalOffset/keyboardShouldPersistTaps next to project-name-input and job-request-input (FR86), and 'A coding job is running' - worker and verifier each fetched it. iPhone iphone-15-pro online in Tailscale. 68 jobs (stuck 52, ready_for_sign_off 12, thrown_away 4), none holding the queue (queue_mode start_at_once); projects m51-ts, m51-py; m52-ts free.

### Validation

### Review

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
