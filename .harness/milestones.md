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

## M29 — While a reply is being written the phone shows its tokens rising, then the Mac's exact count, kept with the reply

Status: DONE

### Outcome

In both modes (Ken-GPT and Ken Code; ordinary, web and deep research replies), while a reply is being generated a line under it shows the tokens produced so far - thinking included - and the seconds elapsed, rising as output arrives (e.g. "↓ 312 tokens · 14s"); while streaming the count is the phone's estimate from the stream, and when the reply finishes it is replaced by the Mac's exact count, which the server puts on the reply's finish (done) event: Ollama's eval_count summed over every model call that produced the reply (every tool round of a web reply, every call of a deep research run). The final count and time are saved with the reply and shown whenever the conversation is opened; a stopped reply keeps its count up to the stop; a reply resumed after a drop (FR11) continues counting rather than restarting; a reply that fails with an error saves no exact count; replies saved before this change show no count. Planned 2026-10-07 from FR57-FR61 / AC41-AC43 (Ken-GPT / Ken Code branding and token counts). FR57-FR61 with AC41-AC43 split at generation into M29 (FR60, live reply counter), M30 (FR61, context window used / size), M31 (FR57, FR58, names and logos), M32 (FR59, Direction D colours) and M33 (live iPhone proof, AC43): as one milestone it carries IMPLEMENTATION_PLUS_LIVE_PROOF (AC43 on the owner's iPhone in Expo Go), MULTIPLE_OUTCOMES (reply counter, context figure, names and logos, and colours are each independently demonstrable), SUBSYSTEMS_GT_3 (C1, C2, C3, C6, C7, C8), PRODUCTION_FILES_GT_8 and WORKER_TASKS_GT_6. This part keeps one signal, SUBSYSTEMS_GT_3 (C1, C2, C3, C6, C7); seam check: the server's summed exact count and the phone's counter are one outcome - the exact count has no user-visible use without the counter, and the counter's finish value has no source without it - as M25 kept its server flag with the phone list; not split further.

Owns: FR60. Traces to: AC42 (FR60 part: the live counter rises with streamed output and is replaced by the exact count at finish; a web reply's exact count is the sum over its tool rounds and a deep research run's over all its calls; the count and time survive closing and reopening; a stopped reply keeps its partial count and a resumed reply continues it; old replies show no count; all existing tests pass), FR11 (resume after a drop), FR10 (Stop), FR36/FR38 (deep research run and its stop/resume).

### Architecture

C1, C2, C3, C6, C7

### As-Built

.harness/as-built/M29.md — RECORDED - 12 of 12 files attributed; components C1, C3, C6, C7; 4 edges; no claim mismatches

### Acceptance Criteria

- [x] **M29-AC1**: Server tests through POST /v1/chat and the generation's events stream (GET /v1/generations/{id}/events) with a faked Ollama: the finish (done) event of an ordinary reply carries Ollama's eval_count for that call; of a web reply, the sum of eval_count over every model call of every tool round; of a deep research run, the sum over every model call in the run; thinking tokens are included because they are part of Ollama's eval_count. Existing done-event fields are unchanged.
- [x] **M29-AC2**: App tests over faked streamed events, in both modes and for ordinary, web and deep research replies: while the reply streams, a line under it shows an estimated token count, thinking included, and the seconds elapsed (e.g. "↓ 312 tokens · 14s"), and the count rises as content and thinking events arrive; when the done event arrives the estimate is replaced by the done event's exact count.
- [x] **M29-AC3**: App tests: the final count and elapsed time are saved with the reply and shown under it after the conversation store is reloaded (close and reopen); a stopped reply keeps the count it had at the stop; a reply resumed after a drop (Last-Event-ID resume, FR11) continues counting from where it was, not from zero; a reply that ends in an error saves no exact count; a reply saved before this change (no stored count) shows no count line.
- [x] **M29-AC4**: All existing tests pass: `cd server && bun test && bun run typecheck` and `cd mobile && bun test && bun run typecheck` exit 0.

### Baseline

d3b741ae4b14283cacaa790851f0c3e053780c25 on m29-reply-token-counter

### Evidence

Pickup check 2026-10-07: 4 criteria (run it); shape OK (POST /v1/chat + events stream; chat screen reply line); one signal SUBSYSTEMS_GT_3 with seam check already recorded in Outcome - run unsplit. State file 939 lines: every settled milestone except M5a (most recently settled, not archivable) is already archived; the remainder is M5a plus the five new M29-M33 entries, so no archiving is possible.

Tasks: M29-T1 server summed eval_count (Mid, ORDINARY_IMPLEMENTATION); M29-T2 phone live counter (Mid, ORDINARY_IMPLEMENTATION); M29-T3 phone persistence, stop/resume/error/old replies (Mid, ORDINARY_IMPLEMENTATION, after T2).

Task record:
- M29-T1 — server summed eval_count      Mid attempt 3 PASS (verifier PASS) - commit 5d658ad. Web rounds now sum final-chunk eval_count/eval_duration in GenerationManager.run (red: 11 vs expected 23); research.ts unchanged (sendAttempt already sums every call, retries included). Evidence .harness/evidence/M29-T1-verifier.log.
- M29-T2 — phone live counter            Mid attempt 3 PASS (verifier PASS) - commit 3ce111a. Evidence .harness/evidence/M29-T2-verifier.log.
- M29-C1 — stop keeps shown count (rev F1,F2) Mid attempt 3 PASS (verifier PASS) - commit ccc965c. Evidence .harness/evidence/M29-C1-verifier.log.
- M29-T3 — saved count, stop/resume/error Mid attempt 3 BLOCKED (packet gap: existing saved-reply key allow-lists in conversationSession.test.ts not in Files Allowed To Change; 689 pass / 2 fail) → Top attempt 4 PASS (verifier PASS; packet amended to allow only adding "eval_count" and "reply_seconds" to those two lists) - commit b581c4a. Evidence .harness/evidence/M29-T3-verifier.log.

Per criterion:
- M29-AC1: server/src/http/replyTokenCount.test.ts - ordinary 13; web 5+7+11=23 (+ fallback); deep research sum over every call incl. a retry; via POST /v1/chat and GET /v1/generations/{id}/events replay; done keys asserted unchanged.
- M29-AC2: mobile/src/chat/replyTokenCounterSession.test.ts (ordinary chat, web, deep research, coding: 2/4/6 tokens at 1/2/3s then "↓ 99 tokens · 4s"), mobile/src/ui/replyTokenCounter.test.ts.
- M29-AC3: mobile/src/chat/replyTokenCountSaved.test.ts - saved and shown after reload; stopped keeps the estimate shown at the stop, thinking included, not the cancelled done count (cycle-1 C1); resume continues (4 not 2, 3s kept); error saves none; old message shows no line.
- M29-AC4: server 494 pass + typecheck 0 (T1 verifier); mobile 691 pass + typecheck 0 (T3 verifier).

### Validation

cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test && bun run typecheck && cd ../mobile && bun test && bun run typecheck (reviewer runs once). Diff: git diff d3b741ae4b14283cacaa790851f0c3e053780c25 HEAD.

### Review

Cycle 1: report `.harness/reviews/M29-cycle1.md` (CHANGES REQUIRED, SUBSTANTIVE: 0 BLOCKER, 1 IMPORTANT, 1 OPTIONAL; M29-AC3 FAIL on the stop clause; reviewer evidence `.harness/evidence/M29-review.log`). Pre-correction: 638fcc8b32617b6ab0ff62949bc82ae837a9f2f7
Corrections:
- M29-C1 (F1 IMPORTANT, F2 OPTIONAL) commit ccc965c - Mid/sonnet ORDINARY_IMPLEMENTATION, attempt 3 PASS, verifier PASS (`.harness/evidence/M29-C1-verifier.log`). Phone only (review option (a)): one shared rule `replyTokenCount(state)` in replyTokenCounter.ts used by both `replyTokenLineFor` and `finalReplyCount` - the done event's eval_count replaces the estimate only when the done status is "complete" and eval_count > 0, otherwise the estimate at the stop stands and is saved; streamReducer's done case records `doneStatus`. Red 12 pass / 4 fail; green: focused 16 pass, mobile 695 pass, typecheck exit 0. The existing test "a stopped reply keeps the done event's count" changed in place to assert the estimate is kept (2, not 5); new tests: stop with thinking (line before/after done and after reload equal, saved), eval_count 0 line equals saved, normal finish unchanged.
Correction diff `638fcc8..HEAD` files (outside .harness/): mobile/src/chat/replyTokenCountSaved.test.ts, mobile/src/ui/replyTokenCounter.test.ts, mobile/src/ui/replyTokenCounter.ts, mobile/src/ui/streamReducer.ts. Files not named by a cycle-1 finding: mobile/src/ui/replyTokenCounter.test.ts (unit tests of the shared rule the findings' suggested corrections ask for); the other three are named in F1/F2 evidence. Server unchanged.

Cycle 2: PASS — tier Mid (sonnet, MID_ROUTED_TASK_IN_DIFF), diff d3b741a..23fefe7, full milestone (widened: the correction changed mobile/src/ui/replyTokenCounter.test.ts, which no cycle-1 finding named; correction range 638fcc8..23fefe7); per-criterion M29-AC1/AC2/AC3/AC4 PASS; F1 and F2 resolved; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; reviewer re-ran server 494 pass / mobile 695 pass, both typechecks exit 0 — .harness/evidence/M29-review2.log. No report (PASS). Cycle 1 ran at opus (Top), as the state record infers.

### Review Cycles

1

### Follow-ups

- Appended after M5a (2026-10-07, extension for FR57-FR61): all 56 earlier milestones are DONE and current_milestone was null, so the new milestones run in order M29, M30, M31, M32, M33. Ordered by integration risk: the token counts (M29, M30) cross the server/phone boundary and depend on Ollama's own figures, so they go first; the branding (M31, M32) is phone-only; the live iPhone proof (M33) is last because it needs all four.
- Planning note: Shape/size check 2026-10-07 (generation): 4 criteria; real entry points POST /v1/chat with its events stream (server tests) and the chat screen's reply line (app tests, as M18/M19f). One signal SUBSYSTEMS_GT_3, seam check recorded in the outcome. Reconnaissance: the done event (DoneEvent in @shared/api) already carries eval_count and tokens_per_second; server/src/generations/manager.ts builds it from the final chunk's eval_count (line ~427), which for a web reply covers only the last tool round; server/src/generations/research.ts already sums eval_count per model call (line ~627) for its logs; cancelled and failed research paths send eval_count 0. Whether the phone's estimate counts streamed chunks or characters is a plan choice; FR60 only requires it rises with output and is replaced at finish.
- Phone estimate while streaming is ceil((thinking chars + content chars)/4) (M29-T2 choice).
- mobile/src/app/chat.tsx wiring (startedAt at send, line render, ticker) is checked by typecheck only (bun cannot import .tsx); M33's live proof exercises it.
- Existing behaviour unchanged: a local abort with no done event persists status "complete" (not "stopped") and saves the estimate.
- A deep research call cut off before its final chunk adds nothing to the sum (existing research.ts behaviour).
- State file 939 lines at pickup; nothing archivable (all settled milestones but M5a, the most recently settled, already archived).

## M30 — Each conversation's chat screen shows how much of the model's context window it has used, as used / size

Status: TODO

### Outcome

The chat screen of each conversation, in both modes, shows "<used> / <size>" with thousands separators (e.g. "2,000 / 144,000"): used is the tokens the model processed for the latest finished reply - its whole prompt (system text, conversation history and any web material) plus its output, from the last model call of that reply - and size is the context length of the model as loaded by Ollama when it produced that reply (`GET /api/ps` `context_length`). The server sends both on the reply's finish (done) event, reporting the whole prompt even when Ollama's prompt count leaves out tokens it reused from cache. The figure updates as each reply finishes, is saved with the conversation and shown on reopening, and is in the look's warning colour at 80 % of size or more. A deep research reply and a reply that fails with an error do not change it; a conversation with no reply since this change shows no figure; after a model change mid-conversation the size is that of the model that produced the latest reply. Second part of the FR57-FR61 split (see M29). One signal, SUBSYSTEMS_GT_3 (C1, C2, C3, C6, C7); seam check: the server's used/size and the phone's figure are one outcome, as in M29; not split further.

Owns: FR61. Traces to: AC42 (FR61 part: the server's finish event carries used and size, used equals the last call's prompt plus output tokens (including any cache-reused prompt), size equals Ollama's context_length for the loaded model; the figure updates per reply, survives reopening, turns warning-coloured at 80 %, and is unchanged by a deep research reply; all existing tests pass), FR11 (resume), FR10 (Stop: a reply stopped before any output updates the figure only if the Mac reports the call's prompt count).

### Architecture

C1, C2, C3, C6, C7

### As-Built

Pending.

### Acceptance Criteria

- [ ] **M30-AC1**: Server tests through POST /v1/chat and the generation's events stream with a faked Ollama: the done event of an ordinary reply and of a web reply carries used = the last model call's prompt tokens plus its output tokens, and size = the `context_length` that `GET /api/ps` reports for the model that produced the reply; when the faked Ollama's prompt_eval_count leaves out prompt tokens reused from cache, used still counts the whole prompt (system text, history and any web material); a deep research reply's done event and an error carry no used/size; a reply stopped before any output carries used/size only when Ollama reported that call's prompt count.
- [ ] **M30-AC2**: App tests over faked events, in both modes: the chat screen shows "<used> / <size>" with thousands separators (e.g. "2,000 / 144,000") from the latest finished reply; it updates when each reply finishes; it is saved with the conversation and shown after the conversation store is reloaded; a deep research reply and a reply that ends in an error leave it unchanged; a conversation with no reply since this change shows no figure; after a model change mid-conversation the size shown is that of the model that produced the latest reply.
- [ ] **M30-AC3**: App tests: at 80 % of size or more (including at and above size) the figure is drawn in the current look's warning colour, in each mode; below 80 % it is drawn in the look's ordinary secondary text colour; nothing else changes when the window fills (no trimming).
- [ ] **M30-AC4**: All existing tests pass: `cd server && bun test && bun run typecheck` and `cd mobile && bun test && bun run typecheck` exit 0.

### Baseline

### Evidence

### Validation

### Review

Pending.

### Review Cycles

0

### Follow-ups

- Appended after M5a (2026-10-07, extension for FR57-FR61): all 56 earlier milestones are DONE and current_milestone was null, so the new milestones run in order M29, M30, M31, M32, M33. Ordered by integration risk: the token counts (M29, M30) cross the server/phone boundary and depend on Ollama's own figures, so they go first; the branding (M31, M32) is phone-only; the live iPhone proof (M33) is last because it needs all four.
- Planning note: Shape/size check 2026-10-07 (generation): 4 criteria; real entry points POST /v1/chat with its events stream (server tests) and the chat screen (app tests). One signal SUBSYSTEMS_GT_3, seam check recorded in the outcome. Material risk for the plan: whether Ollama 0.32.14's prompt_eval_count leaves out cache-reused prompt tokens must be settled against the live Ollama on the Mac (a read-only /api/chat call twice with the same history) before the server's used figure is designed; if it does, the server must derive the whole prompt another way (e.g. Ollama's tokenizer or the previous call's prompt plus output plus new text) and the fake in M30-AC1 must model that. `GET /api/ps` context_length is already reachable through the C7 Ollama client (server/src/ollama/client.ts); C5 reports resident models from it.

## M31 — The app is called Ken-GPT and Ken Code, with each mode's logo on its screens and its side of the switch

Status: TODO

### Outcome

Chat mode is named Ken-GPT and coding mode Ken Code wherever the app names a mode: the FR54 switch reads "Ken-GPT | Ken Code" (replacing "Chat | Coding"), each side carrying its mode's small logo; screen titles; and FR56's banner, which reads "KEN CODE · <resident model>" (or that no coding model is loaded). Each mode's logo, drawn as in Direction D (`.harness/design/ken-brand-direction-d.dc.html`) - Ken-GPT a white joined chevron K on a #0F766E rounded square, Ken Code the same K split into "|<" in #5EEAD4 on a #12201F rounded square with a #1F3533 edge - is shown at the top of that mode's screens; logos are bundled with the app (vector via react-native-svg, which Expo Go includes, or images) and nothing is fetched to draw them; app text keeps the system font (Ken-GPT) and the phone's built-in monospace (Ken Code). `mobile/app.json` names the app "Ken-GPT" with the Ken-GPT logo as its icon and splash image. Behaviour is unchanged: only names and logos change here. Third part of the FR57-FR61 split (see M29). One signal, PRODUCTION_FILES_GT_8 (roughly eight to ten: two logo drawings, icon and splash images, app.json, the switch, the models, conversations and chat screens, the banner); seam check: names and logos land on the same switch sides and screen tops and are demonstrated by the same screen tests, so they are one outcome; colours (FR59) are a separate, independently testable outcome and are M32; not split further.

Owns: FR57, FR58. Traces to: AC41 (FR57, FR58 parts: the switch reads "Ken-GPT | Ken Code" and shows the current mode under FR54's rules; each mode's screens show that mode's logo; the coding banner reads "KEN CODE · <model>"; app.json names the app "Ken-GPT" with the Ken-GPT logo as icon and splash; all existing tests pass), FR54 (switch rules unchanged), FR56 (banner, font and code tag kept).

### Architecture

C1, C8

### As-Built

Pending.

### Acceptance Criteria

- [ ] **M31-AC1**: App tests: the mode switch reads "Ken-GPT | Ken Code" (no "Chat | Coding" remains in the app) and shows the current mode under FR54's rules, each side carrying its mode's logo; screen titles name the mode as Ken-GPT or Ken Code; the coding conversation list's banner reads "KEN CODE · <resident model>", or says no coding model is loaded.
- [ ] **M31-AC2**: App tests: the models, conversations and chat screens show the current mode's logo at the top, the Ken-GPT logo in chat mode and the Ken Code logo in coding mode; each logo is drawn from bundled artwork matching Direction D (Ken-GPT: white joined chevron K on #0F766E rounded square; Ken Code: "|<" in #5EEAD4 on #12201F rounded square with #1F3533 edge) with no network request; app text keeps the system font in chat mode and the built-in monospace in coding mode (no custom font bundled).
- [ ] **M31-AC3**: Test of `mobile/app.json`: `expo.name` is "Ken-GPT"; `expo.icon` and the splash image point at the bundled Ken-GPT logo image, and those files exist in the repository.
- [ ] **M31-AC4**: Behaviour is unchanged and all existing tests pass: `cd server && bun test && bun run typecheck` and `cd mobile && bun test && bun run typecheck` exit 0; existing tests that assert "Chat | Coding" or "CODING MODE" are changed in place to the new names, not deleted.

### Baseline

### Evidence

### Validation

### Review

Pending.

### Review Cycles

0

### Follow-ups

- Appended after M5a (2026-10-07, extension for FR57-FR61): all 56 earlier milestones are DONE and current_milestone was null, so the new milestones run in order M29, M30, M31, M32, M33. Ordered by integration risk: the token counts (M29, M30) cross the server/phone boundary and depend on Ollama's own figures, so they go first; the branding (M31, M32) is phone-only; the live iPhone proof (M33) is last because it needs all four.
- Planning note: Shape/size check 2026-10-07 (generation): 4 criteria; real entry points the app's screens and mode switch (app tests, as M27b/M27c) and mobile/app.json as read by Expo Go. One signal PRODUCTION_FILES_GT_8, seam check recorded in the outcome. Reconnaissance: "Chat | Coding"/"CODING MODE" strings live in mobile/src/ui/useAppMode.tsx, modeSwitchTap.ts, codingListMarks.ts and mobile/src/app/conversations.tsx; react-native-svg is not yet in mobile/package.json (if used it must be added at the version Expo Go SDK 57 bundles, e.g. `npx expo install react-native-svg`); mobile/app.json has no icon or splash today and its web favicon path ./assets/favicon.png does not exist. Screens are .tsx and not bun-importable, so pure modules plus structural tests are the expected oracle, as M27c.

## M32 — Both looks take Direction D's teal colours, with readable text in each

Status: TODO

### Outcome

Every colour role of both looks (`mobile/src/ui/look.ts`) takes a Direction D value. Ken-GPT (light): accent, buttons, switch and user bubble Teal #0F766E with white text; main text Deep #10201E; secondary text Sea grey #4F6461; reply bubble #E6F2F0; input and subtle backgrounds Foam #F1F7F6; background Paper #FFFFFF. Ken Code (dark): background Abyss #0A1214; bubbles, inputs, cards and code Panel #12201F; edges #1F3533 / #1A2B2A; highlights, prompt text and spinner Aqua #5EEAD4 (selected switch side Aqua with Abyss text); notices Amber #F5C26B; text #E2F1EE; dim text #7A9592. Danger/error colours are a red chosen to suit each palette. Every text role meets 4.5:1 contrast against its background. This amends FR56: chat mode's look now changes, and coding mode's GitHub-dark colours are replaced; FR56's monospace font, banner and "code" tag stay. Fourth part of the FR57-FR61 split (see M29). No operational-complexity signal: phone only (C1), the look module, its tests and any screen that still hard-codes a colour.

Owns: FR59. Traces to: AC41 (FR59 part: every colour role of both looks equals its FR59 value; text roles meet 4.5:1 against their backgrounds; all existing tests pass), FR56 (font, banner and code tag kept; its unchanged-chat-look rule and GitHub-dark colours superseded), FR61 (the warning colour M30 uses).

### Architecture

C1

### As-Built

Pending.

### Acceptance Criteria

- [ ] **M32-AC1**: App tests: every colour role of the Ken-GPT look equals its FR59 value - accent, primary buttons, selected switch side and user bubble #0F766E with #FFFFFF text on them; main text #10201E; secondary text #4F6461; reply bubble #E6F2F0; input and subtle backgrounds #F1F7F6; background #FFFFFF - and each remaining role (e.g. dividers, borders, success, deep research button, warning, danger) takes a value from the Direction D board (`.harness/design/ken-brand-direction-d.dc.html`) or, for danger/error, a red chosen for this palette; the full role-to-value table is recorded in Evidence.
- [ ] **M32-AC2**: App tests: every colour role of the Ken Code look equals its FR59 value - background #0A1214; bubbles, inputs, cards and code #12201F; edges #1F3533 / #1A2B2A; highlights, prompt text and spinner #5EEAD4; selected switch side #5EEAD4 with #0A1214 text; notices #F5C26B; text #E2F1EE; dim text #7A9592 - and danger/error is a red chosen for this palette; no GitHub-dark value remains; the full role-to-value table is recorded in Evidence.
- [ ] **M32-AC3**: App tests compute WCAG contrast for every text role against the background it is drawn on in its look (including white on Teal, Abyss on Aqua, Amber notices, the warning colour M30's figure uses, and danger text) and each is at least 4.5:1; the models, conversations and chat screens take these colours in each mode.
- [ ] **M32-AC4**: FR56's monospace font, banner and "code" tag are unchanged; all existing tests pass: `cd server && bun test && bun run typecheck` and `cd mobile && bun test && bun run typecheck` exit 0; existing tests that assert the old chat look or the GitHub-dark values are changed in place to the FR59 values, not deleted.

### Baseline

### Evidence

### Validation

### Review

Pending.

### Review Cycles

0

### Follow-ups

- Appended after M5a (2026-10-07, extension for FR57-FR61): all 56 earlier milestones are DONE and current_milestone was null, so the new milestones run in order M29, M30, M31, M32, M33. Ordered by integration risk: the token counts (M29, M30) cross the server/phone boundary and depend on Ollama's own figures, so they go first; the branding (M31, M32) is phone-only; the live iPhone proof (M33) is last because it needs all four.
- Planning note: Shape/size check 2026-10-07 (generation): 4 criteria; real entry point the app's screens through their look (app tests, as M27c's screenLook tests). No operational-complexity signal. Reconnaissance: mobile/src/ui/look.ts defines 37 colour roles per look (chatLook, codingLook) as pure data; FR59 names about a dozen values by function, so the plan maps every remaining role to a Direction D value (from the board) and records the table - that mapping is a design fill-in under FR59's 'every colour role takes a Direction D value', not an open question. Ken-GPT has no named warning colour in FR59; the plan picks one from the board that meets 4.5:1 (M30-AC3 uses the look's warning colour).

## M33 — Ken-GPT and Ken Code branding and token counts proven live on the owner's iPhone in Expo Go

Status: TODO

### Outcome

After M29-M32 are DONE, and after the owner is asked and agrees to com.harness.server being restarted onto that code (asked first: no standing permission; earlier agreements do not carry over), the owner on their iPhone in Expo Go against the Mac shows: both modes' models, conversations and chat screens with the FR57 names, FR58 logos and FR59 colours; in one Ken-GPT chat and one Ken Code chat, a reply with the counter rising mid-reply and, after it finishes, the exact count and the "used / size" figure, whose size matches `GET /api/ps` `context_length` at that time; and, after force-quitting and reopening Expo Go, both still shown. Screenshots and the `/api/ps` output are kept as evidence. A step that fails is recorded and brought to the owner, not repeated until it passes. Fifth part of the FR57-FR61 split (see M29). Operational-complexity signal: IMPLEMENTATION_PLUS_LIVE_PROOF (one signal; proof only, no production change expected) - not split.

Owns: none owned. Traces to: AC43.

### Architecture

C1, C2, C3, C4, C6, C7, C8, C10, C11

### As-Built

Pending.

### Acceptance Criteria

- [ ] **M33-AC1**: Before any restart, the owner is asked and agrees to com.harness.server being restarted onto the code at or after M32's last commit (their answer recorded verbatim in Evidence; earlier agreements do not carry over); a read-only readiness check then shows the server running committed code at or after M32's last commit and the bundle host serving that same checkout to Expo Go.
- [ ] **M33-AC2**: Screenshots from the owner's iPhone in Expo Go of the models, conversations and chat screens in both modes show the switch reading "Ken-GPT | Ken Code", each mode's FR58 logo, the "KEN CODE · <model>" banner in coding mode, and the FR59 colours of each look.
- [ ] **M33-AC3**: In one Ken-GPT chat and one Ken Code chat: a screenshot mid-reply shows the counter rising, and one after the reply shows the exact count and the "used / size" figure; `GET /api/ps` output taken at that time shows the loaded model's `context_length` equal to the size shown.
- [ ] **M33-AC4**: After force-quitting and reopening Expo Go, screenshots of both chats still show the reply's count and the "used / size" figure. All screenshots and the `/api/ps` output are saved under `.harness/evidence/`.

### Baseline

### Evidence

### Validation

### Review

Pending.

### Review Cycles

0

### Follow-ups

- Appended after M5a (2026-10-07, extension for FR57-FR61): all 56 earlier milestones are DONE and current_milestone was null, so the new milestones run in order M29, M30, M31, M32, M33. Ordered by integration risk: the token counts (M29, M30) cross the server/phone boundary and depend on Ollama's own figures, so they go first; the branding (M31, M32) is phone-only; the live iPhone proof (M33) is last because it needs all four.
- Planning note: Shape/size check 2026-10-07 (generation): 4 criteria; real entry point the app in Expo Go on the owner's iPhone against the live Mac (as M28). Proof only. The owner must be asked before any com.harness.server restart (no standing permission), as M28. Size check needs a coding model and a chat model both installed; the Ken Code chat needs a coding-list model resident.
