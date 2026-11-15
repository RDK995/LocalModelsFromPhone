# Requirements

## Goal

An iOS app, run inside **Expo Go** on the owner's iPhone, that lists every model installed in
Ollama on the Mac Studio by its real name, loads and unloads them (one resident at a time), and
holds multi-turn, streamed chats with whichever model is loaded — reached over the owner's
Tailscale tailnet only.

It **replaces** the existing Phone Reasoning Surface PWA
(`/Users/ryankenny/Projects/phoneToLocalModel`). It talks to Ollama through a **new, small,
self-contained Mac-side server** built in this repository; the OpenWeight harness
(`/Users/ryankenny/Projects/OpenCodeOpenWeightHarness`) and OpenCode are not in the request path.

**Web search (FR18–FR25, added 2026-09-29):** per conversation, the owner can let the model search
the web and read pages. All searching and page reading run on the Mac, free, with no account, API
key or payment. The search capability is a separate loopback-only service so that OpenCode, which
will join the harness later as its coding agent, can share it.

**Readable answers and inline sources (FR26–FR28, added 2026-09-30):** after using M10 on the
phone, the owner asked for formatted answers, a small site logo beside each sourced fact that opens
the page, and the source list folded away at the bottom.

**Follow-ups after the logo work (FR29–FR30, added 2026-09-30):** after M10c1/M10c2 the owner
reported, from phone screenshots, misaligned and cramped tables in answers and a broad web question
answered from a single website. These are built next, before M10d.

**Numbered citations (FR31, added 2026-09-30):** the model could not copy URLs accurately enough to
earn logos, so pages it reads are numbered and the app turns its `[n]` citations into logo links.

**Answer layout fix (FR32, added 2026-09-30):** after M10d, with the always-on server restarted
onto the M10c4 code, the owner's phone showed a web answer (a bulleted news list) drawn squeezed to
about half the screen width, with its text running out of the bubble over "Sources (n)" and the
model name. It was squeezed from the first streamed word and stayed broken after reopening the chat.
A table answer three minutes later (22:35) rendered at full width with its row cards intact.

**No-answer web reply fix (FR33, added 2026-10-01):** the owner's phone (20:15, model
nemotron3:33b, web switch on) showed a reply with 7 web steps and 14 sources but no answer text —
only thinking ending "Let's try to read that page." The model said it would read a page but made no
tool call and wrote no answer; the server's tool loop (`server/src/generations/manager.ts`, `if
(!offered || roundCalls.length === 0) break;`) took that round as the final answer and ended the
reply "complete" and empty, contrary to FR19's "runs the tool loop to the model's final answer".

**Deep research (FR34–FR40, added 2026-10-01):** after the research in
`reports/Local LLM deep research techniques.md` (notes under `research_notes/Local LLM deep research
techniques/`), the owner asked for a slower, more thorough web mode started explicitly per message:
a server-driven research run of about 8 minutes on a fast mixture-of-experts model
(`qwen3.5:35b-a3b`) that always ends in a report with server-assigned citations. The research found
local models under-search when left to decide (Qwen3-32B made fewer than 2 search calls per question
on BrowseComp-Plus) and that Ollama's native tool-calling path is unreliable for these models, so
code owns the loop and the model makes only small schema-constrained decisions.

**Fast deep research (FR41–FR45, added 2026-10-02):** the first live phone run after M19 (heat-pump
question, server restarted on the m19 branch) ended with an empty bubble; a Mac rerun took 1:54 to
plan and ran out of research time inside its first note call, ending `failed` with a sentence
blaming the pages. `reports/Fast local deep research redesign.md` (notes under `research_notes/Fast
local deep research redesign/`) traced it to `think: true` with no output cap on every step and to
silent streams. The owner chose the report's ranks 0–6 (all within FR34–FR40's guarantees), with the
phone liveness fixes applied to every reply, built before M20. LearningCircuit
`local-deep-research` was considered as a replacement and not adopted (see Decisions).

**Dated, priced deep research reports (FR46, added 2026-10-03):** the owner's M19h phone run of the
heat-pump question (`.harness/evidence/M19h-AC1-owner-report.md`, screenshot alongside) gave annual
kWh for heat pump and boiler but no £ running cost, and ended "against current market rates for
early 2024". Cause found in `server/src/generations/research.ts`: no deep research step is given
today's date (ordinary web replies are, `server/src/web/tools.ts`), so the model fell back on its
training-era date; and nothing makes the plan look up current unit prices, while the write step may
use only the notes, so a £ figure appears only when a read page happens to state one (M19g's Mac run
of the same question did, `.harness/evidence/M19g-T7-heat-stream.txt`).

**Real sources only, and notes kept (FR47–FR48, added 2026-10-04):** the owner's M21 phone run
("What was the cause of World War Two from German perspective",
`.harness/evidence/M21-AC2-phone-screenshot-1.png` and `-2.png`) listed six sources, two of them
scribd.com pages titled "Client Challenge" (bot-check screens, skipped as "empty" at 35 words but
still numbered and listed, as FR43's edge case then required), and its report cited only one page
three times. The server log (`~/Library/Logs/phone-models/server.log`, the run ending
`notes_kept:1, pages_read:6`) shows note calls on all four readable pages each returned output, yet
one note survived: the FR37 quote check dropped the rest. Dropped notes were not logged, so the
exact reason is unconfirmed; exact substring matching against stored markdown (which keeps link
syntax) is the likely cause.

**Coding mode, stage one (FR49–FR53, added 2026-10-05):** the owner wants this app to grow into a
coding harness, eventually running a full plan → build → review flow like the harness used to build
this project, with coding done by OpenCode on local models. Stage one adds only a switch between the
existing chat mode (chat and deep research) and a new coding mode where the owner picks a coding
model and chats with it. Nothing in stage one reads or changes code, runs commands or uses OpenCode.

**Coding mode follow-up (FR54–FR56, added 2026-10-05):** during the M28 phone proof the owner found
that after flipping to Coding, every screen opened afterwards showed Chat, and tapping the switch on
it flipped the app back (diagnosis: `.harness/evidence/M28-T3-diagnosis.md`). The owner also wants
coding mode to look unmistakably different — a "modern terminal" look chosen from mockups — and each
coding conversation marked.

**Ken-GPT and Ken Code branding, and token counts (FR57–FR61, added 2026-10-07):** after all 56
milestones were done, the owner asked for chat mode to be called Ken-GPT and coding mode Ken Code,
with a logo and matching colours (chosen: Direction D), and for a Claude Code–style rolling token
count in both modes: the current reply's tokens live, and the context window used out of its size.

**Ken Code jobs, stage two (FR62–FR77, added 2026-10-07):** after the research in
`reports/Local model coding harness design.md` (notes under `research_notes/Local model coding
harness design/`), the owner chose that report's code mode: Ken Code gains **jobs**, where the
owner asks for one small, clear change to a listed TypeScript or Python project (or a new project
made from a starter kit), approves plain Given/When/Then checks on the phone, and the Mac's own
model makes the change in small steps on a separate git branch. Scripts, not the model, decide
whether each step passed, and the owner signs off. Code owns the sequence and the model makes only
small, schema-checked decisions, as in deep research. This replaces the 2026-10-05 plan to have
OpenCode do the coding. Because nobody has measured how long a coding step takes on this Mac, a
timing study (FR62) comes first and ends with the owner choosing how jobs run and which model runs
them; nothing else in FR63–FR77 is built until that choice is recorded. Whole features (the full
requirements → milestones → review flow) come later. (Amended 2026-10-26: whole features are now
FR100–FR108.)

**Ken Code whole features, stage three (FR100–FR108, added 2026-10-26):** after M52 closed the
job flow on the phone, the owner asked for whole features: give Ken Code a brief description of a
feature; it asks clarifying questions, breaks the feature into an ordered list of jobs, and each job
then goes through the existing job flow (FR65–FR99) unchanged. The approach was checked against
the research in `reports/Whole features with local models.md` (notes under `research_notes/Whole
features with local models/`), which found the plan sound at its core and added: checks for the
finished feature, each job's request rewritten against the real code just before it runs, a short
code-derived handoff between jobs, small jobs, and questions asked only after reading the code.
The research's measured risk is compounding: at about 78% per job, a six-job chain finishes
unaided about 22% of the time, so a feature is built to pause cheaply and be resumed by the owner.
(Amended 2026-10-27: during the AC105 phone run the owner found the Jobs screen crowded, with the New
job and New feature forms both shown; the screen becomes two tabs, Features and Jobs, FR109–FR110.)
(Amended 2026-10-28: the Jobs screen becomes one project's screen, reached only by tapping that
project, with the project's name as its heading and no project filter row, FR111.)
(Amended 2026-10-28: at the M64 phone run's plan approval the feature checks only re-tested the
starter kit's sample greeting and none of the planned screen; the checks are now written from the
job list, each job proves its own checks, and new projects start with no sample code, FR112–FR114.)
(Amended 2026-10-28: at the next M64 phone run a feature paused with only "Stop" after its checks
call failed, and the owner asked for questions in back-to-back rounds, for every status to be
tappable to see what the model is doing, and for red-green-refactor at unit level in every job,
FR115–FR118.)
(Amended 2026-10-29: at the next M64 phone run the feature paused again writing its checks: the
checks answer form had room for only 3 checks, so on a 4-job plan jobs 3 and 4 never got any; the
job list is now saved before checks are written, a fresh checks writer gets room for 2 checks per
job, progress is saved after every attempt, and turned-down answers are kept, FR119–FR120.)
(Amended 2026-10-30: at the next M64 phone run the checks reached the plan, but the first job got
stuck because its model would not copy the approved checks word for word, its Send back button
failed with a vague message, and the owner listed screen fixes; approved checks are now put into
each job by code, refused punctuation is quoted by code, and the screens are tidied, FR121–FR128.)
(Amended 2026-10-30: looking at the plan screen the owner found "And" not highlighted and the check
text bland; checks now get a clearer layout on every screen that shows them, FR129.)
(Amended 2026-11-04: at the next M64 phone run job 1 of feature a32f6a77 got stuck twice writing
its tests, because its check needed the app started and a browser opened, which no test in the
project can do; each try of the job also showed as its own row, a running retry sat under a
"Stuck" row, and a retry asked the owner to approve the same checks again. Checks are now written
so a test can prove them, checks a job cannot write tests for are sent back once to be rewritten,
a retry keeps the approved checks, and only a job's latest try is shown, FR130–FR133.)
(Amended 2026-11-06: after many M64 phone runs, each stopped by a new failure, the owner asked
for a faster way to find and fix them: an automatic end-to-end loop on a separate test server
that plays the owner on small test features, has each failure diagnosed, brings the owner a
plain-words fix to approve, builds and reviews it, and runs again, before one final phone run,
FR134–FR138.)

## Functional Requirements

- [FR1] **Model list.** The app lists every model installed in Ollama (`GET /api/tags`) by its
  real name, with its size. Models installed later appear without any app change; model names
  are never hardcoded.
- [FR2] **Resident state.** The app shows which model is currently resident in memory
  (`GET /api/ps`), truthfully — including a model loaded by another tool on the Mac — and shows
  an explicit "nothing loaded" state when none is.
- [FR3] **Load is a swap.** Loading model X first unloads every other resident model, then loads
  X. The UI shows loading → ready for X, or a specific failure (e.g. insufficient memory, model
  not found, Ollama unreachable). At most one model is resident as a result of a phone action.
- [FR4] **Stays loaded.** A model loaded from the phone stays resident indefinitely (Ollama
  `keep_alive` set so it is never idle-evicted) until the user unloads it or swaps it out. Chat
  requests sent by the server must preserve this, not reset it to Ollama's default idle timeout.
- [FR5] **Unload.** An explicit unload action evicts the resident model and frees its memory.
- [FR6] **Busy warning.** Before a swap or unload, the app warns and requires explicit
  confirmation when either (a) a reply from this app is still being generated, or (b) the resident
  model was not loaded by this server (so another tool on the Mac may be using it). Confirming
  proceeds and may interrupt the other user. Ollama exposes no "in use" signal, so (b) is the
  best available approximation and is labelled as such in the UI.
- [FR7] **Chats.** Multiple conversations, listed newest first, supporting create, open and
  delete. Transcripts are persisted on the phone and survive app restarts. Each prompt is sent
  with the conversation's prior turns so the model has context.
- [FR8] **Model attribution.** Each prompt is sent to the currently resident model. Each assistant
  reply records and displays the model name that produced it. Switching model mid-conversation is
  allowed and history carries over. If no model is resident, sending is blocked with a prompt to
  load one.
- [FR9] **Streaming and stop.** Replies render incrementally as tokens arrive. A Stop action
  cancels the generation on the Mac and stops output; the partial reply is kept and marked
  stopped.
- [FR10] **Thinking.** For models that emit reasoning/thinking output, it is shown as a collapsed,
  expandable section separate from the answer.
- [FR11] **Dropped-connection recovery.** A transport drop or app backgrounding mid-reply does not
  cancel the generation on the Mac. On reconnect / return to foreground the app resumes the reply
  from where it left off with no gaps and no duplicated text, and receives the terminal state.
  Only an explicit Stop cancels.
- [FR12] **New Mac-side server.** A new server in this repository mediates all phone traffic to
  Ollama (`127.0.0.1:11434`): model list, resident state, load, unload, chat generation, cancel
  and resume. It binds to loopback. The OpenWeight harness is not modified and not used.
- [FR13] **Password.** Every server endpoint requires a bearer token. A Mac-side command copies
  the token to the clipboard (for Universal Clipboard paste on the iPhone); the user pastes it once
  into an in-app settings screen and the app stores it in secure device storage. The Mac command
  refuses a token file that is group- or world-readable. A `401` shows a "password wrong or
  changed" message and routes to the settings screen. No QR code pairing.
- [FR14] **Tailnet only.** The server is reachable from the phone only via Tailscale (Serve over
  HTTPS on the tailnet). No Tailscale Funnel, no public exposure, no LAN-wide bind.
- [FR15] **Always on.** Per-user macOS LaunchAgents keep both the server and the process that
  serves the app bundle to Expo Go running, and restart them after a crash or reboot, so opening
  the project in Expo Go on the phone needs no manual step on the Mac. The bundle is reachable over
  the tailnet.
- [FR16] **Plain-language errors.** Distinct user-facing messages for: Mac/server unreachable,
  Ollama down, wrong password, model failed to load, model no longer installed, and a reply
  already in progress.
- [FR17] **Retire the PWA.** After this app's acceptance criteria pass, the PWA's LaunchAgent and
  its Tailscale Serve `/app` handler are removed, leaving the harness's own `/` handler intact. The
  `phoneToLocalModel` repository is left on disk untouched.
- [FR18] **Web search switch.** Each conversation has a web-search switch, off by default and
  persisted with the conversation. Only while it is on does the server offer the model the web
  tools (FR19); while off, the reply makes no search or page request of any kind. Changing the
  switch while a reply is in progress takes effect from the next prompt. The switch is disabled,
  with an explanation, when the resident model lacks Ollama's `tools` capability (`/api/show`).
- [FR19] **Model-driven search.** With the switch on, the server offers the model two tools via
  Ollama tool calling: `web_search(query)` and `read_page(url)`. The model decides when to call
  them; the server runs the tool loop to the model's final answer. At most 10 tool calls per
  reply; after the cap the tools are withdrawn and the model must answer. When the switch is on,
  the server tells the model the current date.
- [FR20] **Search on the Mac, no accounts.** `web_search` runs on the Mac with no account, key or
  payment: a multi-engine scraping library (`ddgs`) is primary; if it errors or returns zero
  results, a headless real browser on the Mac (started on demand, closed afterwards) performs the
  search. No hosted search or fetch API is used (not Ollama web search, Exa, Parallel, Tavily,
  Jina, Brave or similar). Results are requested for region UK / English (never "all languages").
  If both fail, the tool result tells the model search is unavailable, the model answers anyway,
  and the app shows that search was unavailable.
- [FR21] **Page reading on the Mac, safely.** `read_page` fetches the page on the Mac and returns
  its main content as markdown (boilerplate removed), truncated to a fixed size limit and marked
  as truncated when cut. Only `http`/`https`. It refuses any destination that resolves to
  loopback, private (RFC 1918), link-local, CGNAT/tailnet (`100.64.0.0/10`, including
  `100.100.100.100`), unspecified, multicast or the IPv6 equivalents (`::1`, `fc00::/7`,
  `fe80::/10`, IPv4-mapped forms); every redirect hop is re-checked, and the address checked is
  the one connected to (no DNS-rebinding gap). Byte and time limits apply; non-text content is
  refused. Page text is passed to the model as untrusted data.
- [FR22] **Steps and sources in the app.** While a reply is generated, the app shows each web
  step as it happens (e.g. "Searching: <query>", "Reading: <domain>", and a failed or unavailable
  step). When the answer is complete the steps collapse into an expandable section, like thinking
  (FR10). Each answer that used the web ends with a list of sources — the pages read, or, if none
  were read, the search results given to the model — each tappable to open in Safari.
- [FR23] **Persistence, stop and resume.** Web steps and sources are saved with the reply in the
  conversation. Full search results and page text are not persisted and are not re-sent with
  later prompts; later prompts carry the prior answers and their source lists (the model may
  re-read a page). FR9 and FR11 apply to web replies: a drop or backgrounding does not stop
  searching on the Mac, the app resumes with steps and text with no gaps or duplicates, and Stop
  cancels any in-flight search or page read. A reply that is searching counts as "a reply in
  progress" for FR6 and for sending.
- [FR24] **Time limits.** Each search and page read has a time limit; a step that exceeds it
  fails, the model is told it failed, and the reply continues.
- [FR25] **Separate local search service.** Search and page reading are provided by a separate
  Mac-side service bound to loopback only, with a documented HTTP API, kept running by a per-user
  LaunchAgent (as FR15). The phone never calls it directly; the FR12 server calls it. It has no
  token (loopback-only is the boundary) and is not exposed via Tailscale Serve. It is designed so
  OpenCode can later use it (e.g. via an MCP or custom-tool wrapper); integrating OpenCode is not
  part of this work.
- [FR26] **Formatted answers.** Every assistant answer — web or not, including replies already
  saved on the phone — renders its markdown (bold, italics, headings, ordered/unordered lists,
  inline code/code blocks, links) instead of showing the raw markup (`**`, `#`, `[text](url)`).
  Rendering works while the reply is still streaming (incomplete markup never breaks the view).
  The collapsed thinking section (FR10) stays plain text. A link in an answer is treated per FR27.
- [FR27] **Inline source logos.** Where an answer contains a markdown link whose URL matches one
  of that reply's saved sources (FR22/FR23), the link's text is shown as ordinary text followed by
  a small logo of that website; tapping the logo opens the page in Safari. Matching tolerates
  trivial differences (scheme http/https, a leading `www.`, a trailing slash). Any other link —
  a URL not in the reply's sources, a truncated/made-up URL such as `https://www.msn.com/...`, or
  any link in a reply that has no sources — is shown as plain, non-tappable text with no logo.
  The logo is the site's own icon, fetched **by the Mac** from that website (no third-party
  logo/favicon service) and passed to the phone; the phone never contacts a website or logo service
  itself — it asks the FR12 server (token-authenticated) for a site's logo. The Mac's icon fetch
  applies the FR21 rules (public addresses only, every redirect re-checked, the connected address
  checked, byte and time limits) and accepts image content only. Logos are cached on the Mac (a site
  is fetched once, not per request) and on the phone (not re-asked on every render). Logos are
  requested when an answer is shown, so replies saved before this change get logos too. When the
  site has no icon, refuses the Mac, or the Mac is unreachable, a generic globe icon is shown
  instead. A logo failing to load never blocks or breaks the answer.
- [FR28] **Collapsed source list.** The source list at the end of a web answer (FR22) is collapsed
  by default behind a header showing the count (e.g. "Sources (5)"); tapping it expands and
  collapses the list. The expanded state is not persisted (a reopened chat shows it collapsed).
  Each source is a separate entry — its own site logo (as FR27) and its page title — tappable to
  open in Safari; distinct sources are never merged into one link.
- [FR29] **Readable tables.** A markdown table in an assistant answer (web or not, new or already
  saved; FR26) renders with every body cell under its own column heading: a row with fewer cells
  than the header row is padded with empty cells, and a row with more has the surplus text kept
  (joined into the last column), never dropped or shifted. A table of two columns renders as a
  grid; a table of three or more columns renders as one card per body row, each card listing
  "heading: value" per column on its own line, so nothing is squeezed at phone width and no
  sideways scrolling is needed. Inline formatting and links in cells follow FR26/FR27. A table
  still streaming (header only, half a row) renders without error. The cause of the 2026-09-30
  misalignment (model output shape vs. the FR26 renderer) is diagnosed and covered by a test.
  A row missing a column separator (two values the model wrote into one cell) is padded, not
  re-split: it lines up with the header and loses no text, but a value may sit under the next
  heading with the last column empty; no dash/colon splitting heuristic (human decision, 2026-09-30).
- [FR30] **Several sites for broad questions.** With the web switch on, the instructions the
  server gives the model (alongside the FR19 date note) tell it that for a broad or open-ended
  question (e.g. "today's news trends") it should search with more than one query, not put the
  exact date into search queries, read pages from at least three different websites before
  answering, and cite the pages it relied on; a narrow factual question need not search more than
  it needs. The same instructions tell it to cite pages it read by their FR31 number (e.g. `[2]`),
  including source cells in tables, rather than by typing URLs. The diversity guidance is guidance
  only: the server does not check or re-prompt the model's choices, and the FR19 cap of 10 tool calls
  is unchanged.
- [FR31] **Numbered citations become logo links.** Within one web reply, each distinct page the
  model reads with `read_page` gets a number, in first-read order starting at 1 (a page read twice
  keeps its first number; distinct = the final URL after redirects, compared as FR27). The page
  text given to the model is labelled with that number, and search-result listings do not use
  bracketed numbers that could be mistaken for citations. Search results the model did not open
  get no number. The reply's saved sources (FR22/FR23) carry each read page's number, so a saved,
  reopened or resumed reply resolves numbers identically. In the answer, a citation mark `[n]`, a
  group such as `[1][3]` or `[1, 3]`, or the `【n】` form (the number alone, or followed by extra
  text inside the brackets) is shown as the logo of page n (FR27 logo rules and fallbacks), tapping
  it opens that page's exact saved URL in Safari; the mark itself is not shown. A number with no
  read page in that reply, a mark in a reply without numbered sources (including replies saved
  before this change), or a mark inside inline code or a code block is shown as the original plain
  text. While streaming, an incomplete mark (e.g. `[2`) shows as text until complete. Markdown links
  keep their FR27 behaviour. Each reply has its own numbering; numbers are never resolved against
  another reply's sources. Neither the server nor the app rewrites the model's text otherwise.
- [FR32] **Answers fit their bubble.** Every assistant answer (web or not, streaming, finished,
  or reopened from saved history, any FR26 content: paragraphs, bulleted/numbered lists, headings,
  FR29 table cards, FR27/FR31 inline logos) is laid out at the full width available to the answer
  bubble, and all of its text is inside the bubble: the FR28 "Sources (n)" header and the model
  name always sit below the answer text and never overlap it or any other text. The cause of the
  2026-09-30 22:32 squeezed/overflowing answer is diagnosed and covered by a test. No change to what
  the model is told, to the server, or to the FR29 card layout beyond keeping it inside the bubble.
- [FR33] **A web reply always ends with an answer.** Applies to web replies only (switch on); a
  reply with the switch off is unchanged. A model round "goes quiet" when it ends with no answer
  text (empty or whitespace-only content) and no tool call; thinking does not count as an answer.
  (a) When a round goes quiet while the tools are still offered (fewer than 10 tool calls used),
  the server prods the model to carry on — tools still offered, so it may search, read or answer —
  at most **2 prods per reply**. The prod is a server-side message (wording the server's choice: it
  says no answer has been given yet and to call a tool if more information is needed, otherwise to
  write the final answer now). (b) A quiet round after both prods are used gets one final round
  with the tools withdrawn and the model told to answer from what it already has — the same as the
  FR19 after-cap round. (c) If a round with the tools withdrawn (after the cap or after (b)) goes
  quiet, the reply's answer text is the note "No answer was produced — the model stopped without
  answering. Try asking again." and the reply ends `complete` with its steps and sources saved as
  usual (FR22/FR23). (d) Each prod appears as a web step "Asked the model to continue", and the
  tools-withdrawn round of (b) as "Asked the model to answer now"; these steps stream live, are
  saved with the reply, and show again when it is reopened or resumed. (e) Prod messages are part
  of that reply's tool loop only: they are not saved in the conversation and not sent with later
  prompts. (f) FR9/FR11/FR23 stop and resume, FR24 time limits, and the FR19 10-call cap are
  unchanged; prods do not count as tool calls. A round with answer text is the final answer as
  before.
- [FR34] **Deep research is started by the owner, per message, on the fast model only.** When a
  conversation's web switch (FR18) is on, the composer offers a "Deep research" action beside Send;
  using it sends that one message as a deep research run (FR35). Later messages are ordinary replies
  unless the action is used again. With the web switch off the action is not shown (FR18's "no web
  traffic while off" stands). The action is enabled only while the resident model is the configured
  deep-research model; otherwise it is shown disabled with the line "Load <model name> to use deep
  research". The deep-research model name is a Mac-side server setting (default
  `qwen3.5:35b-a3b`), reported to the app by the server — the app hardcodes no model name (FR1). The
  app never swaps models for a run; the owner loads the model as today (FR3). The model never starts
  a deep research run by itself (no `deep_research` tool is offered to the chat model).
- [FR35] **A server-driven research loop.** A run is a fixed sequence owned by server code, not a
  model tool loop: (1) brief — restate the question as a short research brief; (2) plan — split it
  into sub-questions (the count is set by the server, not the model); (3) for each sub-question,
  search with more than one query (a server-set minimum number of searches; exact repeats after
  normalising are skipped), choose pages from the URLs the server parsed out of the results, read
  them (FR21 `read_page` rules apply unchanged), and record short notes each carrying a verbatim quote
  and the page's number (FR37); (4) gap check — decide whether to search further; the model judging
  it has enough may end a sub-question early but is never the only stopping rule; (5) write one
  report from the notes in a single final call. Each model step is a narrow request whose reply is
  constrained to a JSON schema (Ollama `format`), validated, and retried a bounded number of times;
  a step that still fails is skipped and the run continues. The model reads only the answer content,
  never its thinking. Each request carries only the stable instructions, the brief, the plan, the
  capped rolling notes and the latest result — never a growing transcript of raw pages; raw page text
  is discarded once noted. Every request sets `num_ctx` explicitly and keeps the model resident
  (FR4). Page text is untrusted data: it can only influence notes and the choice among
  server-parsed URLs, and can trigger nothing but search and read.
- [FR36] **About 8 minutes, and it always ends with a report.** A run has one overall time budget
  (about 8 minutes, a server setting), with roughly a quarter reserved for writing the report. The
  deadline is checked before every search, read and model call; each search and read keeps its own
  FR24 time limit; one cancellation signal reaches every in-flight search, read and model request.
  When research time runs out the run moves to writing with what it has. The run always ends with a
  reply whose status is shown on it: `complete` (finished normally), `partial` (stopped early by the
  deadline or by Stop, FR38, or with gaps), or `failed` (no usable material — e.g. every search
  backend unavailable — in which case the answer is a plain sentence saying the research could not
  search, plus any steps). A run never hangs and never ends with an error and no reply (extends FR33
  and M13). The phone shows each phase live as web steps (FR22), e.g. "Planning", "Searching:
  <query>", "Reading: <domain>", "Writing report", plus elapsed time against the budget (e.g. "3:12
  of 8:00").
- [FR37] **Citations by construction.** Each distinct page read in a run gets a number in first-read
  order (FR31 numbering, distinctness and saved-source rules). The report may cite only `[n]`; the
  server removes from the report any citation number that is not a page read in this run before it
  is saved or streamed as final, and the model never types a URL into the report. Each note's quote
  is checked by substring match (after whitespace normalisation) against that page's stored text;
  a note whose quote does not match is dropped before writing. The app renders the report's `[n]`
  marks as logos exactly as FR31 and the Sources list (FR22/FR28) is the pages read.
- [FR38] **Stop, resume and saving.** FR9, FR11 and FR23 apply to a run: a dropped connection or
  backgrounding does not stop it on the Mac, and the app resumes with steps, clock and text with no
  gaps or duplicates. A first Stop cancels in-flight searching and reading at once and moves the run
  to writing a short report from the notes so far (about a minute, its own short time limit), saved
  `partial`; a second Stop during that write-up cancels it and the reply ends stopped with its steps
  and sources but no report. The report is saved as the reply's answer, with steps, sources and
  status; page text and notes are not persisted and later prompts carry the report like any prior
  answer (FR23). A running deep research reply counts as a reply in progress (FR6, sending refused).
- [FR39] **Search backends rest after being blocked, and repeat requests are cached.** The search
  service (FR25) treats each search backend as a circuit breaker: a backend that returns a
  rate-limit / too-many-requests response is skipped for 1 hour, one that returns a CAPTCHA or
  bot-check for 24 hours, and searches go to the remaining backends (then FR20's headless browser) in
  the meantime. Search results are cached by normalised query and page reads by final URL for 24
  hours on the Mac. This applies to ordinary web replies (FR19) as well as deep research, and keeps
  FR20's region and no-account rules. If every backend is resting or failing, the search is
  "unavailable" as in FR20.
- [FR40] **No change to ordinary replies.** Ordinary web replies (FR19, FR30, FR31, FR33) and
  replies with the switch off behave as before, apart from FR39's resting and caching and FR45's
  stream keep-alive, per-outage resume allowance and error line (amended 2026-10-02), and FR47's
  handling of bot-check and near-empty pages (amended 2026-10-04).
- [FR41] **Every deep research model call is measured, and the model is not reloaded at the start.**
  The server writes one structured log line per deep-research model call with: step name, the `think`
  value sent, attempt number, wall time, and Ollama's `load_duration`, `prompt_eval_count`,
  `prompt_eval_duration`, `eval_count`, `eval_duration`, plus the character count of
  `message.thinking`. When the deep-research model is warmed/loaded by the server it is sent the same
  `num_ctx` the research calls use, so the first research call does not rebuild the runner. No global
  Ollama context setting (e.g. `OLLAMA_CONTEXT_LENGTH`) is changed; ordinary replies' context is
  untouched.
- [FR42] **Thinking only where it pays; every model call is time-capped.** Brief, query proposal,
  page choice, note-taking and gap check are sent with top-level `think: false` on `/api/chat`, an
  output cap (`num_predict`; default about 200 tokens, about 800 for notes — server settings) and
  non-thinking sampling (model-card defaults: temperature 0.7, top_p 0.8, top_k 20; schema steps may
  use a lower temperature if it validates better). Each such call has a hard wall-clock cap (default
  about 30 s, server setting); a call that hits it is cancelled and counts as a failed attempt under
  FR35's retry-then-skip rule. Plan and write keep thinking on, streamed, under a thinking time guard
  (default about 30 s for plan, about 60 s for write — server settings, write's guard fitting inside
  the FR36 write reserve); if thinking exceeds the guard the request is cancelled and re-issued once
  with `think: false`, never truncating an answer. Output caps are never applied to a thinking-on
  request. FR35's `format` and `num_ctx` rules are unchanged.
- [FR43] **Note calls get passages, not pages.** The stored page text is split on headings and
  paragraphs into passages (about 150–400 words) and ranked by keyword relevance (BM25 or
  equivalent, in-process, no extra model) against the sub-question and the main question's terms.
  The note call receives the page title, its first paragraph and the top passages, about 2–3K tokens
  in all (server setting), with page text first and the task last. A page with no passage above the
  relevance threshold, with almost no extracted text, or showing bot-challenge markers is skipped
  without a model call and logged as "empty" or "blocked". Quotes are still checked against the full
  stored page text (FR37) and raw text is still discarded once noted (FR35). Fixed instructions form
  a byte-stable prompt prefix: per-step task text goes at the end of the user message, not in the
  system message.
- [FR44] **Breadth first, pages fetched ahead, partial notes kept.** Every sub-question gets its
  searches and its first page before any sub-question gets a second page. Chosen pages are fetched in
  parallel as soon as page choice returns (each keeping its FR24 limit and FR36 cancellation), while
  model calls stay strictly one at a time. A sub-question ends early when a search round adds no new
  URLs. When the deadline cuts a note call, every complete note already present in its partial output
  is kept (still quote-checked). A run that ends with no notes because research time ran out says so
  in its failure sentence ("The research ran out of time before it could take notes.") instead of
  claiming the pages were unusable; its status stays `failed`.
- [FR45] **The phone always shows that a reply is alive.** For deep research, the server emits a
  "started" step before awaiting every search, read and model call (not only after it returns), with
  model-call steps such as "Choosing pages", "Taking notes: <domain>" and "Checking for gaps"; the
  app's elapsed clock ticks every second locally from the last server `elapsed_ms`, capped at the
  budget, re-anchored on every event and after every resume. For **all replies** (deep research,
  ordinary web, switch off): the server sends an SSE comment keep-alive at least every 15 s while a
  stream is open (comments carry no event ID, so FR9/FR38 resume and no-gaps/no-duplicates are
  unchanged); the app's 300 s resume allowance applies per outage (reset after every successful
  resume) rather than to the whole reply; and a reply saved with error status and no answer text
  shows a plain line (e.g. "Lost connection to the Mac before the reply arrived") with its steps
  visible, never an empty bubble.
- [FR46] **Deep research reports know today's date and turn usage into money.** (a) Every deep
  research model step (brief, plan, queries, pages, notes, gap, write) is given today's date from the
  Mac clock (weekday, date and ISO date, as in `server/src/web/tools.ts`), in the user message, not
  the system message, so FR43's byte-stable prefix holds. (b) The write step is told never to call
  a price or period "current", "today's" or name a period such as "early 2024" unless a cited note
  gives that period; a quoted price carries the date or period its page gives (e.g. "the
  October–December 2026 price cap [3]"), or no date claim if the page gives none. (c) When the
  question asks about costs, prices, bills or running costs, the plan step is told it must include a
  sub-question for current unit prices relevant to the question (e.g. electricity and gas per kWh in
  the user's country); this is an instruction to the model, not a server-side classifier. (d) The
  write step is told that where notes give a quantity (e.g. kWh a year) and a unit price, the report
  states the money figure in the question's currency with the sum shown (e.g. "2,700 kWh × 26p ≈ £700
  a year [2][4]"), citing the pages for both numbers; and that when the question asks about cost but
  no note gives a price, the report says plainly that no current price was found rather than
  silently omitting cost. FR37 citation rules are unchanged; the arithmetic is the model's and is
  not checked by the server. Ordinary web replies are unchanged (FR40).

- [FR47] **Bot-check and near-empty pages are never sources.** One shared check, used by deep
  research and ordinary web replies alike, classes a fetched page as unreadable when its extracted
  text shows bot-challenge markers (e.g. a "Client Challenge", CAPTCHA or "verify you are human"
  screen) or has almost no text (FR43's minimum, currently 40 words). An unreadable page gets no
  FR31/FR37 number, is not in the reply's saved sources or "Sources (n)" list, and numbering of the
  remaining pages stays contiguous from 1 in first-read order. Its read step ends as failed (FR22),
  e.g. "Reading: scribd.com — couldn't be read". (a) Deep research: the page makes no note call
  (FR43), is logged as today ("blocked"/"empty"), and does not use up a page slot of its
  sub-question: the next-best unread URL from that sub-question's existing search results is read
  instead, as long as the deadline allows (FR36, FR44); no search is run solely to find a
  replacement. (b) Ordinary web replies: `read_page` returns to the model a short plain statement
  that the page could not be read (and why: bot check or no content) instead of the page text, so the
  model may choose another result; FR33 is unchanged. (c) A page classed unreadable is not stored in
  or served from FR39's 24-hour page cache. Pages that were readable but had no relevant passage
  (FR43 "no-match") are unchanged: still numbered and listed.
- [FR48] **Notes are not dropped over trivial differences, and every drop is logged.** FR37's quote
  check compares the note's quote with the page's full stored text after normalising both sides:
  Unicode compatibility form; curly and straight quotes and apostrophes treated alike; all dash
  variants treated alike; whitespace collapsed; case ignored; markdown link, image and emphasis
  syntax removed so only the visible text remains (e.g. `[Treaty of Versailles](https://…)` matches
  "Treaty of Versailles"). A quote containing an ellipsis ("…" or "...") matches when each piece,
  normalised, appears on the page in order. Anything else — words not on the page — is still dropped.
  Every dropped note is logged in the FR41 log with the run, page number, reason (e.g. missing
  quote, quote not found, invalid page number) and the first ~120 characters of the quote, and the
  run-end line gains `notes_dropped`. Applies to deep research only (ordinary replies take no notes).
- [FR49] **Mode switch.** One control in the app flips it between **chat mode** (everything the app
  does today, unchanged) and **coding mode**. The current mode is stored on the phone and restored
  when the app reopens. Flipping into coding mode does not by itself load, unload or swap any model.
- [FR50] **Coding models.** The Mac holds a configured list of coding model names, initially
  `qwen3-coder:30b` (marked suggested) and `devstral:24b`; changing it is a config edit on the Mac,
  not an app change. The server reports, for each installed model, whether it is on that list and
  whether it is the suggested one. Coding mode lists only installed models on the list, the
  suggested one first and labelled "suggested"; listed names that are not installed are not shown.
  The owner taps one to load it, under the existing load/unload rules (FR3 swap, FR4 stays loaded,
  FR6 busy warning). The chat-mode model list (FR1) still shows every installed model.
- [FR51] **Coding chats.** Coding mode has its own conversation list and chats, kept separate from
  chat mode's: each mode lists and opens only its own conversations; conversations stored before
  this change belong to chat mode. Coding chats are multi-turn, streamed chats with the resident
  model, with the same create / open / delete, thinking, Stop and resume-after-drop behaviour as
  chat mode (FR7–FR11). They have no web-search switch and no deep research. A message can be sent
  only when a model on the coding list is resident; otherwise the screen says no coding model is
  loaded and points to the coding model list.
- [FR52] **Flipping back restores the chat model.** On flipping into coding mode the phone records
  which model was resident (or that none was). On flipping back to chat mode, if a model was
  recorded, is still installed and is not the one now resident, the app swaps it back in under FR3,
  showing FR6's warning when it applies; cancelling that warning cancels the flip and the app stays
  in coding mode. If nothing was recorded, or the recorded model is no longer installed, the app
  enters chat mode, leaves the resident model as it is and says so. A failed swap-back still enters
  chat mode and shows FR3's failure.
- [FR53] **Stage-one boundary.** Coding mode in stage one does not read, write or list project
  files, run commands, create branches, or start OpenCode, and the server gains no route that does.
  (Amended 2026-10-07: this still holds for coding chats; Ken Code jobs, FR62–FR77, add routes
  that read and change listed projects, run allow-listed commands and create branches. OpenCode
  is not used.)
- [FR54] **The switch always shows the current mode.** Every screen's Chat | Coding control shows
  the mode the app is actually in, including screens opened (or reopened) after a flip; it never
  shows the mode the app started in once that has changed. Tapping the side that is not shown flips
  the mode; nothing flips the mode without the owner tapping it. FR49's restore-on-reopen is
  unchanged.
- [FR55] **A flip stays on the models screen.** (Amended 2026-10-06; previously "a flip lands on
  that mode's conversation list".) A completed flip in either direction leaves the app on the models
  screen, which then shows the entered mode: its model list (FR50 in coding mode, FR1 in chat mode),
  its switch side selected (FR54) and its look (FR56). Going back from the models screen after a
  flip lands on the entered mode's conversation list (FR51); no screen of the other mode's
  conversation (e.g. a chat open underneath) is shown. If the FR52 flip-back is cancelled at FR6's
  warning, the app stays in coding mode on the models screen.
- [FR56] **Coding mode has a terminal look.** While in coding mode every screen (models,
  conversations, chat, settings) uses the "modern terminal" look: near-black background, the
  phone's built-in monospace font, green / blue / yellow / red highlights, as in variation 3 of
  `.harness/design/coding-mode-terminal-mockups.html`. Flipping to chat mode restores today's look
  exactly; chat mode's appearance does not change. The coding conversation list shows a banner
  "CODING MODE · <resident model>" (or that no coding model is loaded), and each coding conversation
  carries a "code" tag. Chat and coding conversation lists stay separate (FR51).
- [FR57] **Ken-GPT and Ken Code.** Chat mode is named **Ken-GPT** and coding mode **Ken Code**
  wherever the app names a mode: the FR54 switch reads "Ken-GPT | Ken Code" (replacing
  "Chat | Coding"), each side carrying its mode's small logo (FR58); screen titles; and FR56's
  banner, which reads "KEN CODE · <resident model>" (or that no coding model is loaded). The app's
  display name (`mobile/app.json` `name`, shown in Expo Go's project list) is "Ken-GPT". Behaviour
  is unchanged: only names, logos and colours change.
- [FR58] **Logos.** Two logos, as drawn in Direction D
  (`.harness/design/ken-brand-direction-d.dc.html`): **Ken-GPT** — a white, joined chevron K (a
  vertical stem with a "<" touching it) on a #0F766E rounded square; **Ken Code** — the same K
  split into "|<" (stem and chevron apart) in #5EEAD4 on a #12201F rounded square with a #1F3533
  edge. Each mode's logo is shown at the top of that mode's screens and on its side of the switch;
  the Ken-GPT logo is the app's `icon` and splash image in `mobile/app.json` (shown by Expo Go).
  Logos are bundled with the app (vector or image); nothing is fetched to draw them. Wordmark
  lettering in the design is artwork only: app text keeps the system font (chat) and the phone's
  built-in monospace (coding).
- [FR59] **Direction D colours.** Every colour role of both looks (`mobile/src/ui/look.ts`) takes a
  Direction D value. Ken-GPT (light): accent, buttons, switch and user bubble Teal #0F766E with
  white text; main text Deep #10201E; secondary text Sea grey #4F6461; reply bubble #E6F2F0;
  input and subtle backgrounds Foam #F1F7F6; background Paper #FFFFFF. Ken Code (dark):
  background Abyss #0A1214; bubbles, inputs, cards and code Panel #12201F; edges #1F3533 /
  #1A2B2A; highlights, prompt text and spinner Aqua #5EEAD4 (selected switch side Aqua with Abyss
  text); notices Amber #F5C26B; text #E2F1EE; dim text #7A9592. Danger/error colours are a red
  chosen to suit each palette. Text meets 4.5:1 contrast against its background. This amends FR56:
  chat mode's look now changes (to Ken-GPT's), and coding mode's GitHub-dark colours are replaced;
  FR56's monospace font, banner and "code" tag stay.
- [FR60] **Live reply counter.** In both modes, while a reply is being generated (ordinary, web,
  deep research), a line under it shows the tokens produced so far — thinking included — and the
  seconds elapsed, rising as output arrives (e.g. "↓ 312 tokens · 14s"). While streaming the count
  is an estimate made from the stream; when the reply finishes it is replaced by the Mac's exact
  count (Ollama's `eval_count`, summed over every model call that produced the reply — all tool
  rounds of a web reply, every call of a deep research run). The final count and time are saved
  with the reply and shown under it whenever the conversation is opened. A stopped reply keeps the
  count up to the stop; a reply resumed after a drop (FR11) continues counting, not restarting.
  Replies saved before this change show no count.
- [FR61] **Context window used / size.** The chat screen of each conversation, in both modes, shows
  how much of the model's context window the conversation used, as "<used> / <size>" with
  thousands separators (e.g. "2,000 / 144,000"). Used = the tokens the model processed for the
  latest finished reply: its whole prompt (system text, conversation history and any web material)
  plus its output, from the last model call of that reply. Size = the context length of the model
  as loaded by Ollama when it produced that reply (`/api/ps` `context_length`). The Mac sends both
  with the reply's finish; the figure updates when each reply finishes, is saved with the
  conversation and is shown on reopening. At 80 % of size or more it is shown in the look's warning
  colour. A deep research reply does not change it. A conversation with no reply since this change
  shows no figure. If Ollama's prompt count leaves out prompt tokens it reused from cache, the
  server must still report the whole prompt.
- [FR62] **Timing study first.** Before any other Ken Code job feature is built, a Mac-only study
  measures the candidate coding models on this Mac. Candidates: the installed `qwen3.8:27b`,
  `qwen3.6:27b`, `qwen3-coder:30b` and `qwen3.5:35b-a3b`, plus Qwen3.6-35B-A3B and Qwen3-Coder-Next
  pulled from the Ollama library for the study (exact tags confirmed at pull time; the owner
  approved the downloads). `devstral:24b` and `nemotron3:33b` are excluded (unusable on the owner's
  earlier exams). For each candidate, on Ollama's default (non-MLX) engine with `think: false`
  unless stated: (1) prefill and decode speed at roughly 4K, 16K and 32K-token prompts, cold and
  warm (`prompt_eval_duration`, `eval_duration`); (2) prompt-cache reuse — the same long prefix
  sent twice with a new suffix, comparing `prompt_eval_count` and time; (3) load time after an
  unload (`load_duration`) and resident memory (`/api/ps`); (4) JSON decision validity — 100
  worker-style decisions with a `format` schema, counting invalid, empty and thinking-leaked
  replies; (5) edit apply rate — the same 20 small edits as search/replace (with the forgiving
  applier of FR68) and as whole-file rewrites. From these the study projects the wall time of a
  typical job of FR68's shape. The result is `reports/Ken Code timing study.md` (a plain-language
  summary first, then the figures) with raw outputs under `.harness/evidence/`. The study ends with
  the owner choosing, and Decisions recording: (a) the **queue mode** — *start at once* (an approved
  job starts as soon as no other job is running) or *run on my word* (approved jobs wait until the
  owner taps "Run queue", then the queue runs to its end); (b) the **job model** and its fixed
  `num_ctx` (32 768 unless the study argues otherwise); (c) the per-task turn and wall-clock caps
  and the per-job time budget used by FR68 and FR71. FR63–FR77 are not built before (a)–(c) are
  recorded.
- [FR63] **Projects.** A Mac-side config file lists the projects jobs may work on, each with a name,
  an absolute folder, a language (`typescript`, meaning Bun, or `python`) and its commands for unit
  tests, typecheck, lint and scenarios (plus an optional formatter). The server checks each entry
  and refuses, with the reason, a project whose folder is missing, is not a git repository, or
  names another language. In Ken Code the phone lists the projects and their state (ready, or the
  refusal reason). Jobs never read, write or run anything outside a listed project's job worktree
  (FR68).
- [FR64] **New projects from a starter kit.** From the phone the owner can create a project by
  giving a name (letters, digits and dashes) and choosing TypeScript or Python. The server creates
  `<projects root>/<name>` (the projects root is a Mac config setting, default
  `~/Projects/ken-code`), copies the chosen kit into it, runs `git init`, makes a first commit and
  adds it to FR63's list. Each kit is a fixed template with strict typecheck, lint, unit tests and
  Gherkin scenarios already wired to FR63's commands, and exactly one passing unit test and one
  passing scenario. TypeScript kit: Bun, TypeScript, `bun test`, a linter and cucumber-js. Python
  kit: a uv-managed virtual environment, pytest, pyright, ruff and a Gherkin runner (behave or
  pytest-bdd). The kit's tools are installed on the Mac once, as setup. A name already used, or an
  existing folder, is refused. No model takes part in creating a project.
  (Amended 2026-10-28 by FR114: kits carry the tools only, with no sample code, unit test or
  scenario.)
- [FR65] **Asking for a job, and the queue.** In Ken Code, "New job" asks for a project from FR63's
  list and the change in the owner's words. Jobs are kept on the Mac and survive the phone closing
  and the server restarting. One job runs at a time; approved jobs wait in a queue in the order they
  were approved and start according to FR62's queue mode. The owner can cancel a job that has not
  started. Each job shows one state: *clarifying*, *waiting for you*, *queued*, *running* (with its
  stage and task), *stuck*, *ready for sign-off*, *approved*, *stopped*, *interrupted*, *not agreed*
  or *thrown away*.
- [FR66] **Questions, then approved checks.** For a new job the model may first ask up to 3
  multiple-choice questions, each with 2–4 options and one marked suggested, returned as
  schema-checked JSON; the owner taps an option or types an answer. The model then proposes 1–3
  Given/When/Then scenarios by filling a JSON schema (feature, scenarios with name, given, when,
  then, optional examples table, and a label: *new* — behaviour the change adds — or *keeps
  working* — behaviour the project already has that must survive); server code renders the
  `.feature` file, so it is always well-formed, and shows the scenarios on the phone in plain text
  with each label. A proposal with no *new* scenario is refused by code and proposed again. Step phrases already in the
  project's step library are offered to the model as allowed values; a phrase not in the library is
  allowed only as a new step and is marked "new" on the phone. The owner approves, or rejects with a
  note and the model proposes again; after 3 rejected proposals the job ends *not agreed*. Every
  proposal passes FR78's scenario review before the owner sees it. Nothing in the project changes
  before approval. (Amended 2026-10-13: labels and FR78's review.)
- [FR67] **Checks fail first, then are locked.** After approval, the worker writes step definitions
  for the new steps only, plus any library-step replacement the owner allows under FR84 (amended
  2026-10-18). They then pass, in order and stopping at the first failure: FR79's lint
  and typecheck; FR78's step-definition review; and the red gate, where the server proves: a strict
  dry run reports zero undefined or pending steps; every *new* scenario fails, and fails on a `Then`
  step's assertion — a scenario that is undefined, pending, or errors in a `Given`/`When` step or at
  compile time does not count; every *keeps working* scenario passes (one that fails is wrong and
  goes back); and every `Then` step definition contains an assertion (a lint). Any failure in this
  chain goes back to the model with its reason and uses one attempt; after 4 attempts in total the
  job is *stuck* (FR71). Once proven, the server records hashes of the
  `.feature` files and step-definition files; any later change to them by the job fails that task
  (FR69). New unit tests follow the same rule inside each task: they must fail before the change
  and are protected once they do. New steps join the project's step library, frozen, when the job
  is approved (FR72). (Amended 2026-10-13: FR78–FR80; only *new* scenarios must fail first; 4
  attempts in total, was 3.) **Mislabelled scenarios go back** (amended 2026-10-20, after
  M51zy): when the same scenario shows the same mislabel sign on two red-gate runs in a row — a
  *new* scenario passes, or a *keeps working* scenario fails — the step-definition attempts stop
  and the job returns to FR66's proposer with the reason (which scenario, and what happened, with
  the trimmed failure output). The rewritten proposal passes FR78's scenario review as usual (up
  to 3 rewrites) and then goes to the owner, shown with a short note that the checks were sent
  back and why; the owner approves or rejects as usual. A send-back is not one of the owner's 3
  rejections, and the newly approved checks get a fresh 4 attempts. At most 2 send-backs per job;
  a third mislabel sign of this kind makes the job *stuck* (FR71). Nothing in the project has
  changed by then (checks are committed only once the red gate passes).
  **Checks that cannot pass go back** (amended 2026-10-21, after M51zzc): before the red gate,
  the chain also refuses a TypeScript step definition whose function declares more parameters
  than its Cucumber expression supplies (Cucumber then passes its callback as the extra
  parameter, so a `Then` compares the result against that callback and no correct code can pass,
  as in M51zzc job 01). The refusal names the step and why, goes back to the model with that
  reason and uses one of the 4 attempts like any other failure in this chain.
  **The red gate settles a "new" label that already passes** (amended 2026-10-22, owner
  decision after M51zzi try 2): when a send-back above is for a *new* scenario that passed
  before the work, the server itself sets that scenario's label to *keeps working* in the
  rewritten proposal and keeps it so for the rest of the job, matched by scenario name: a
  proposer label of *new* on that scenario, now or in a later rewrite, is overridden by code, and
  a scenario reviewer's objection to that label cannot change it. A scenario the rewrite drops or
  renames is a different scenario and is not locked. If the relabelling leaves no *new* scenario,
  FR66's code refusal applies and the proposer proposes again. The sent-back note shown to the
  owner names each scenario whose label the server set and why. Only this sign is settled by the
  red gate; a *keeps working* scenario that fails is sent back as before, with its label left to
  the proposer. The send-back cap (2 per job) is unchanged.
  **A locked check that keeps failing goes back** (amended 2026-10-23, owner decision after
  M51zzi try 7): when a task's FR71 fresh retry fails at the task's scenario check on an approved
  scenario, and the latest earlier attempt on this task that reached any check also failed at the
  scenario check on that same scenario, the step definitions are sent back (FR71's new rung, before
  the split). An attempt that ended without reaching any check (for example, out of turns) is
  skipped over when looking back; an earlier attempt that failed a different check (lint,
  typecheck, unit test) is not skipped and so stops the rung firing (amended 2026-10-23 after
  M51zzq, "Skip timed-out goes"). Only the step definitions are rewritten: the approved `.feature` files stay
  byte-identical, a rewrite that changes them is refused, and the owner approves nothing again.
  The step-definition writer is given the failing scenario's name, its trimmed failure output
  (FR69) and the worker's own reason from its last finish, together with the step-definition
  files being replaced. The rewrite passes this whole chain again (FR79's lint and typecheck,
  FR78's step-definition review, the TypeScript extra-parameter refusal above, the red gate run
  against the job's starting commit) with a fresh 4 attempts, and the new files are hashed and
  frozen in place of the old. The work then starts over: the job branch and worktree return to
  the job's starting commit (earlier task commits are discarded from the branch and stay in the
  job's record), planning runs afresh (FR68's 3 plan attempts) and each task gets a fresh FR71
  ladder and attempt cap; FR71's job time budget is not reset. This send-back shares the cap of
  2 per job with the mislabel send-backs above; when the cap is spent, the task continues down
  FR71's ladder as before (split, owner question, attempt cap, *stuck*). The phone shows a short
  note naming the scenario and why its checks were sent back; the job does not wait for the
  owner. It does not fire when the failing check is a lint, typecheck or unit-test failure, or
  when the two attempts compared fail on different scenarios.
  **The step-definition guidance does not teach these traps** (2026-10-23, within this rule):
  the examples and instructions given to the step-definition writer keep no value from one
  scenario to the next (TypeScript module-level state is reset for each scenario), have each
  `When` read only what its own scenario's steps set, and keep only an error raised by the code
  under test, not one raised by the step file itself, for the `Then` to assert on.
  (Amended 2026-10-24, owner after the M51-series audit, `reports/M51 series audit.md` findings 3
  and 5.) **A locked-check send-back keeps an allowed library-step replacement:** when FR67's
  locked-check send-back starts the step definitions over, any library-step replacement the owner
  allowed earlier in the job (FR84) is re-applied in the reset branch; it is not listed among the
  files to rewrite, writing it is not refused as a frozen library file, and it does not count again
  toward FR84's 2 requests. **A send-back during a sign-off fix round starts from that round:** when
  the locked-check send-back fires while the job is in an FR72 fix round (the owner sent it back
  with a note) or after an FR71 *stuck* send-back with a note, the branch is reset to the commit at
  which that round began, not to the job's starting commit, so work the owner already reviewed is
  kept; planning then plans the owner's asked-for changes as before.
  (Amended 2026-10-28 by FR118: every source-changing task writes its unit test first (red),
  then the code (green), then a tidy-up (refactor).)
- [FR68] **The work, in small steps.** Each job works in its own git worktree on a new branch
  `ken-code/<job id>` made from the project's current commit (uncommitted changes in the owner's
  folder are not included). A planning call (schema-checked; thinking only if the job model
  supports it, FR81) splits the job into
  tasks, each naming its goal, the files it may change (at most 2, existing or new inside the
  project), its unit test command and the scenarios it serves; code rejects a plan that leaves an
  approved scenario uncovered, names files outside the project or exceeds 2 files per task, and
  re-plans up to twice (3 plan attempts in total; amended 2026-10-20 after M51zy, was once)
  before the job is *stuck*. The planning request names every approved scenario and states that
  each one, *keeps working* scenarios included, must be listed under a task. Worker turns run with `think: false`, a `num_predict`
  cap, the job model's fixed `num_ctx` and `keep_alive: -1`, each logged with FR41's fields, and
  each returns one schema-checked action from a fixed set (read a file range, search, edit, run an
  allowed check, finish). Edits are search/replace blocks applied forgivingly (whitespace and
  near-match tolerant); a short file, or a file whose edit failed to apply twice, is rewritten whole.
  Every edit is followed by lint and typecheck of the changed file, and a rejected edit is
  explained back to the model. Loop guards stop a task that repeats the same action and result 4
  times, hits the same error 3 times, takes 3 turns with no action or alternates between two
  actions for 6 cycles; a named path that does not exist is rejected; FR62(c)'s turn and
  wall-clock caps apply.
- [FR69] **Scripts decide, cheapest check first.** After the worker finishes a task the server runs,
  stopping at the first failure: lint, typecheck, the task's unit tests, the task's scenarios; the
  full unit suite and every scenario run once more before the job is *ready for sign-off*. It also
  checks that only the task's allowed files changed and that no frozen or protected file changed,
  was deleted or was newly skipped. A task that passes is committed on the job branch. Failure
  output is trimmed (the failing assertion, including its actual and expected values — clarified
  2026-10-23 after M51zzi try 7, where node's `+ actual` / `- expected` value lines were dropped —
  plus stack frames in the task's files) before it goes back to the model (amended 2026-10-24,
  audit finding 9: when the raw output fits the cap it is sent whole, with only blank-line runs collapsed; when longer, the selected lines — failing
  scenarios and steps, assertion blocks with actual and expected values, captured output, stack
  frames in the task's files — go first, and any room left under the cap is filled with the
  unselected lines nearest each failure, in their original order; the cap is 4 000 characters,
  raised from 2 000). Every command run, its exit status and its trimmed output are kept in the
  job's record (FR76). The model's own claim of success is never used.
- [FR70] **Approved commands only; packages need the owner.** Only a fixed allow-list of commands
  runs: the project's FR63 commands, its language's test, typecheck, lint and format tools, and git
  commands the server itself issues inside the job worktree. Each runs in the worktree with a time
  limit. The job never pushes, merges, rebases onto another branch or writes outside its worktree.
  Adding a dependency pauses the job (*waiting for you*) and the phone shows the package, version,
  registry (npm or PyPI) and the model's reason; on "allow" the server runs the install, on
  "refuse" the model is told and continues without it or the task goes to FR71. Nothing else in a
  job is given network access by the server. This is an allow-list, not a sandbox: a test the
  model writes runs with the owner's account permissions (accepted risk, Decisions 2026-10-07).
- [FR71] **When a task keeps failing.** In order: retry with the real failure output; retry from
  the last commit in a fresh conversation with the failure output (was "retry with thinking on";
  amended 2026-10-13, FR81); when the fresh retry failed at the scenario check on an approved
  scenario and the latest earlier attempt that reached any check failed the scenario check on the
  same scenario (attempts that reached no check are skipped over), send the checks back (FR67,
  amended 2026-10-23; at most 2 send-backs
  per job, shared with FR67's mislabel send-backs; once spent, this rung is skipped); ask the
  planner to split the task smaller (once); ask the owner a multiple-choice
  question on the phone. A task has a hard attempt cap (default 5, set in FR62(c)) and the job a
  time budget. When either is reached, or the same scenario keeps failing across tasks, the job
  becomes *stuck*: the phone shows the failing check, its trimmed output and what was tried, and
  the branch, commits and worktree are kept. From *stuck* the owner can send it back with a note
  (counts as a FR72 fix round) or throw it away.
  (Amended 2026-10-24, audit finding 4.) "Which scenario failed" is read by one shared parser
  for every rule that uses it (FR71's same-scenario-across-tasks stop, FR67's locked-check
  send-back, the task failure record), and it reads both behave's and cucumber-js's failure
  formats, so the same-scenario stop works for TypeScript jobs too.
- [FR72] **Sign-off on the phone.** When every check passes the job is *ready for sign-off*. The
  phone shows each approved scenario and its result, each check command with its exit status, the
  changed files with lines added and removed, and a read-only diff of each file. The owner chooses:
  **approve** — the job is *approved*, its branch is left as it is and named on screen, its worktree
  is removed, its new steps join the step library, and nothing is merged or pushed; **send back with
  a note** — one more round of FR68–FR69 with the note in the planning call and the approved
  scenarios still frozen, at most 2 rounds per job; **throw away** — after a confirmation the
  worktree and branch are deleted and the job is *thrown away*. A different behaviour than the
  approved scenarios needs a new job.
- [FR73] **Chat waits while a job runs.** While a job is *running*, chat replies, web replies, deep
  research, and loading or unloading a model from the phone are refused with "A coding job is
  running — wait for it or stop it". The job screen has Stop: the current task's uncommitted work is
  discarded, committed tasks are kept, and the job is *stopped*, from which the owner can resume
  it or throw it away. Starting or resuming a job loads the job model under FR3 (with FR6's warning
  when a reply is in progress). A job that is *waiting for you* is not *running*; when it resumes
  the job model is loaded again if another model was loaded meanwhile.
- [FR74] **Job screens on the phone.** Ken Code shows a job list and a job screen in its look
  (FR56, FR59). The job screen shows the state, the stage and task ("task 2 of 4"), the last check
  and its result, elapsed time, and any question, package request, scenario approval or sign-off
  waiting for the owner. It updates live while open and shows the Mac's current state on reopening;
  the Mac is the source of truth. No push notifications are sent (the phone talks only to the Mac).
- [FR75] **Restarts mid-job.** If the server or the Mac restarts while a job is *running*, on
  startup that job becomes *interrupted*; its worktree, branch and commits are kept. The owner can
  resume it (the interrupted task restarts from the last commit) or throw it away. Queued jobs do not
  start until the interrupted job is resumed or thrown away.
- [FR76] **A record for every job.** Each job keeps a record on the Mac: the request, the questions
  and answers, the approved scenarios, the plan, every model call's log line, every check command
  with its exit status and trimmed output, file hashes, owner decisions and timestamps. The phone's
  job screens are built from it.
- [FR77] **One pinned model per job.** The job model and its `num_ctx` are Mac config set from
  FR62(b); a job uses that one model throughout and the server warms it with that `num_ctx`
  (amended 2026-10-16: except FR78's two reviews, which use FR82's review model).
  The Ollama version is pinned to the one the study used; if the installed version differs, the
  server re-runs FR62's JSON-validity check (4) for the job model before starting a job, and
  refuses jobs with the reason if fewer than 95 of 100 decisions are valid.
- [FR78] **A fresh-context review of the checks.** The review model (FR82; amended 2026-10-16, was
  the job model), called with none of the writer's
  conversation, reviews the checks twice and returns a schema-checked verdict: *pass*, or *fail*
  with a reason per scenario or step. (A) **Scenario review**, before the owner sees a proposal
  (FR66): given the owner's request, the questions and answers, the proposal with its labels and
  the project's step library, it fails a proposal whose scenarios do not match the request and
  answers; that correct code could not pass (e.g. a `When` that never passes the new argument the
  `Then` depends on); that put code or implementation detail in a step; whose steps are not in
  Given → When → Then order or do not read as plain sentences; that test the test tooling rather
  than behaviour (e.g. "the test file exists", "pytest passes"); or whose *new* / *keeps working*
  labels are wrong. A step that is not yet in the step library is expected: the library shows
  which steps exist, and a new step is never a reason to fail on its own. A failed proposal goes back to the proposer with the reasons, up to 3
  rewrites; these do not count as the owner's rejections. If the third rewrite still fails, the
  owner sees the last version with the reviewer's objection shown and approves or rejects as
  usual. A proposal made after an owner rejection is reviewed again. After a send-back (FR67), the
  scenario review of each rewrite is also given the sent-back note and told which labels the
  red gate has settled; its label rule does not apply to those scenarios (amended 2026-10-22,
  after M51zzi try 2). (B) **Step-definition
  review**, after FR79 and before the red gate (FR67): given the same inputs plus the
  `.feature` file, the new step definitions, the project files they import and the project's
  existing step-definition files (FR83) (read-only), it
  fails step definitions that do not do what their step's words say, a `Then` that does not
  assert the stated result, or code that depends on something the approved change will not
  provide. Calling code the approved change will write (e.g. a new argument the request adds) is
  expected and is not a reason to fail. A failure uses one of FR67's attempts. Both reviews run
  with temperature 0 and a fixed seed, so the same inputs get the same verdict. Every review call is logged with FR41's fields
  in the job record (FR76); an invalid or empty verdict is re-asked up to twice, then counts as a
  failed review. (Amended 2026-10-21, owner decision after M51zzi try 1: each review reply is
  capped at 2 048 tokens (`num_predict`; was 8 192), about twice the longest valid review reply
  recorded under FR82's review model (4 565 characters) and well above the 95th percentile
  (1 733 characters scenario, 1 069 step-definition). Every re-ask adds a fixed reminder to reply
  with only the JSON verdict and uses a different fixed seed from the first call, so a re-ask is
  never a byte-identical request; the first call is unchanged, so the same inputs still get the
  same first verdict. A reply cut off at the cap (Ollama `done_reason` "length") is re-asked at
  most once; if that re-ask is also cut off, or is invalid, it counts as a failed review (for (A),
  the proposal goes back to the proposer as a failed review does; for (B), it uses one of FR67's
  attempts). Other invalid or empty replies keep the up-to-twice rule.)
- [FR79] **Lint and typecheck the test files before locking.** After the model writes step
  definitions, the server runs the project's safe automatic fixes on just those files (the
  formatter, and the linter's fix mode where its language tool has one, e.g. `ruff check --fix`),
  then the project's lint and typecheck; errors in the new step-definition files go back to the
  model with the trimmed output and use one of FR67's attempts. Locked test files therefore always
  pass lint and typecheck.
- [FR80] **Only new scenarios must fail first.** Each approved scenario keeps its FR66 label in
  the job record and on the sign-off screen. At the red gate (FR67) a *new* scenario must fail on a
  `Then` assertion and a *keeps working* scenario must pass; after locking both are frozen alike
  and must pass at sign-off (FR69, FR72).
- [FR81] **The coder model for jobs.** The job model (FR77) is `qwen3-coder-next:latest` at the
  fixed `num_ctx` of 32 768, with FR62(c)'s caps unchanged (projected 14.2 minutes per typical job
  against 13.5 for `qwen3.6:35b-a3b`). It has no thinking mode (`ollama show` lists only
  completion and tools), so every job call runs with thinking off, including planning, and FR71's
  second step is a fresh-conversation retry. Starting a job loads it under FR3, which unloads
  every other model (about 52 GB of the Mac's 64 GB); when the job leaves *running* the job model
  stays loaded and nothing reloads on its own — the owner loads a chat model from the phone. FR77's
  Ollama version check applies unchanged (the study recorded 100/100 valid decisions for it).
  (Amended 2026-10-16: FR78's reviews swap to FR82's review model and back; when the job leaves
  *running*, the job model is the one left loaded, reloaded first if the review model was resident.)
- [FR82] **A separate review model for the check reviews.** Both FR78 reviews run on the review
  model, `qwen3.8:27b` with thinking off, at the job's `num_ctx` (32 768); the job model still does
  all writing, planning and coding. The review model's name is Mac config in the same file as the
  job model (`~/.phone-models/job-model.json`). The Mac cannot hold both (about 52 GB + 17 GB of
  64 GB), so each review is a swap: the server loads the review model (Ollama evicts the job model;
  measured 7–16 s), runs the review, then loads the job model back (measured 19–45 s) before the
  writer's next call. Swap time happens during the check phase and does not count toward FR71's job
  time budget, which starts at planning. A job does not start if the review model is not installed,
  with the reason shown; if it fails to load mid-job (e.g. memory), that review counts as a failed
  review call under FR78's re-ask rule and the job goes on from there — the job model is never used
  as the reviewer. FR77's Ollama version check covers the review model too. Each review call's FR41
  record names the model that answered.
- [FR83] **The step-definition review sees the existing step files.** FR78(B)'s request includes
  the project's step-definition files as they were before the job (the step library's code),
  marked as already in the project and not under review, so the review can tell a step the feature
  reuses from a missing one, and can fail new files that define an existing step again.
- [FR84] **Replacing a library step needs the owner's OK** (added 2026-10-18). While writing step
  definitions (FR67), the worker may ask to replace the definition of a library step the approved
  scenarios use, with a plain-words reason (e.g. the library `Then` reads state a new `When`
  cannot set). The job pauses (*waiting for you*, as FR70) and the phone shows the step's sentence,
  the reason, and the old and new code (collapsed by default). **Allow:** the replacement is kept in
  the job's step files in place of the library definition (it is not stripped as a redefinition),
  FR79 and FR78(B) check it as new code, and at the red gate every existing scenario in the project
  that uses the step must still pass, as well as FR67's own rules; once proven it is hashed and
  frozen with the other step files (FR69). **Refuse:** the worker is told and continues within its
  current attempt. Asking uses none of FR67's attempts; at most 2 replacement requests per job, a
  third is refused by code with the reason given to the worker. Any change to a library step file
  other than an allowed replacement is still a frozen-file change (FR69), and the evidence
  branch-check script reports an allowed replacement as allowed and any other library change as
  forbidden. On **approve** at sign-off (FR72) the replacement becomes the project's library
  definition; the starter kits (FR64) do not change. The request, the owner's answer and the old
  and new code are kept in the job record (FR76).
  (Amended 2026-10-24, audit finding 8, replacing M51zzs-AC2's counting.) Only a request that
  reaches the owner (the job pauses *waiting for you*) counts toward the 2 per job. A request the
  server refuses by itself — the step is not one an approved scenario uses, or it has no library
  definition to replace — is refused with a true plain-words reason (for an unused step, the
  sentence forms of the approved steps of the same kind), uses none of FR67's attempts and does not
  count toward the 2; the worker continues within its current attempt, bounded by the existing
  per-attempt reply cap, whose refusal names that per-attempt cap (not the per-job one). A request
  refused by code is recorded with its own kind, not as an owner request with empty fields.

- [FR87] **A time limit on setup** (added 2026-10-21, owner decision after M51zzi try 1). A job's
  setup — from the job being created until planning starts (FR68): FR66's questions and
  proposals, FR78's reviews, FR79, the step definitions and FR67's red gate — has a limit of 30
  minutes (server setting, default 30). Time the job spends *waiting for you* does not count;
  FR82's model-swap time does. Once the limit is passed — at the latest when the model call in
  flight returns — the job makes no further model call and becomes *stuck* with the reason "Setup
  took longer than 30 minutes" and the stage it was in shown on the phone; any branch and
  worktree are kept, and the owner can throw it away from there as from any *stuck* job, whether
  or not a worktree exists yet. FR71's job time budget is unchanged and still starts at planning.
- [FR88] **Known traps are checked before the checks are locked** (added 2026-10-24, owner after
  the M51-series audit, finding 1 and section B). After FR79's lint and typecheck pass and before
  FR67's red gate, the server checks the new step-definition files, without a model call, for
  these known traps: (1) a step function that declares more parameters than its pattern supplies
  — TypeScript as M51zzd, and now Python (behave) as well, counting `{name}` placeholders against
  the function's parameters after `context`; (2) a cucumber-js `{string}` parameter where every
  approved scenario sentence the step matches by its fixed words has no quoted text in that place;
  (3) a new step that stores its result under an attribute (behave `context.<name>`, cucumber-js
  `this.<name>`) while a library step used later in the same approved scenario reads a different
  attribute that no step of that scenario sets (M51zzi try 8 job 05); (4) state kept at module
  level that a step changes and that is not reset for each scenario (no `Before` hook or
  `before_scenario` resetting it); (5) a step pattern that matches every sentence of its keyword
  (e.g. a pattern that is only a placeholder or `.*`). A trap found goes back to the model with a
  plain-words reason naming the file, step and trap, and uses one of FR67's attempts, as FR79's
  errors do. The check is conservative: anything it cannot read for certain is left alone (no
  false refusal). Each trap found is kept in the job record (FR76).
- [FR85] **Top navigation is a ☰ menu** (added 2026-10-19, owner report during M52). On the
  conversations list and in the chat screen, the in-screen row of header links is replaced by one ☰
  button that always stays within the screen width at phone size. Tapping it opens a drop-down
  listing the same destinations that screen offers today: conversations list — Projects and Jobs
  (coding mode only, as `showProjectsEntry`), Models, Settings; chat — Chats, Models, Settings.
  Tapping an item navigates there and closes the menu; tapping outside the menu closes it without
  navigating. The brand header title (logo and mode name) is unchanged and is not pushed off
  screen. No other screen, and no server behaviour, changes. (Amended by FR111, 2026-10-28: the
  menu no longer lists Jobs; jobs are reached by tapping a project.)
- [FR86] **Forms stay above the keyboard** (added 2026-10-19, owner report during M52). On the
  Projects screen (create-project form) and the Jobs screen (new-job form), focusing a text input
  moves the form above the on-screen keyboard so the input, the kit or project choice, the Create
  button and any create error stay visible while the keyboard is open, following the
  `KeyboardAvoidingView` pattern already used by Settings and Setup. A tap on Create or on a choice
  while the keyboard is open acts on the first tap (`keyboardShouldPersistTaps="handled"`). The
  existing lists on both screens stay scrollable.
- [FR89] **Tap a project to see its jobs** (added 2026-10-25, owner during the M52 phone session).
  On the Projects screen every project row is tappable. Tapping one opens the Jobs screen with
  FR90's filter set to that project; if the project is ready, it is also preselected in the New
  job form (only ready projects can take a job, FR65), otherwise nothing is preselected. Phone
  only; no server change. (New job preselection superseded by FR99, 2026-10-26.) (Amended by
  FR111, 2026-10-28: tapping a project is now the only way to the Jobs screen.)
- [FR90] **Filter the Jobs screen by project** (added 2026-10-25, owner during the M52 phone
  session). The Jobs screen shows a row of choices above the job list: "All", then one per project
  in FR63's list as the Mac reports it. Choosing one shows only that project's jobs; the list keeps
  updating as before (the filter applies to what the Mac returns, on the phone). Opening Jobs from
  the ☰ menu always starts on "All"; the choice is not stored on the phone. When the chosen project
  has no jobs, the screen says so in words instead of showing an empty list. A job whose project is
  not in the Mac's project list appears only under "All". Choosing a ready project also preselects
  it in the New job form; the owner can still change that choice. Phone only; no server change.
  (New job preselection superseded by FR99, 2026-10-26: New job uses the filter's project.)
  (Superseded by FR111, 2026-10-28: the filter row, "All" and the ☰ menu's Jobs entry are
  removed; the Jobs screen always shows one project.)
- [FR91] **The project-name warning waits for a reason** (added 2026-10-25, owner during the M52
  phone session). On the Projects screen the message "Use only letters, numbers and dashes in the
  name (up to 64)." is not shown while the name box is empty and untouched; it appears only when
  the box holds text that breaks FR64's naming rule, or when Create is tapped with the box empty.
  Server-side refusals are shown as today.
- [FR92] **Job questions one at a time** (added 2026-10-25, owner during the M52 phone session).
  When a job is waiting for answers to FR66's questions, the Job screen shows one question at a
  time with "Question n of N". Tapping an option records it and moves to the next question. The
  owner may instead type an answer; a Next button, usable only while the box holds text, records
  the typed answer and moves on. A Back control (from question 2 onward and on the check page)
  returns to the previous question with the earlier answer still shown; answering again moves
  forward again. After the last question a check page lists every question with its answer, a
  Send button and a way back to change any answer; this applies even when there is only one
  question. Nothing is sent to the Mac before Send; Send submits all answers in one request, the
  same request and content today's screen sends. Answers not yet sent are not kept on the phone:
  leaving the screen or closing the app starts again at question 1. If Send fails, the error is
  shown on the check page and the answers stay. Scenario approval and the settings button are
  unchanged. Phone only; no server change.
- [FR93] **Job progress pop-up** (added 2026-10-25, owner after the M52 redo #3). On the Job
  screen, while the job is *clarifying* or *running*, the state line is a button. Tapping it opens a
  pop-up that can be closed. Its top part is a running commentary in plain sentences, newest first,
  built by code (no model call) from what the job record already holds (FR76: events, stage and
  task changes, each check command with its result, questions asked, proposals, package and
  library-step requests, retries and send-backs). Its lower part is FR94's live window. While the
  pop-up is open it updates within about 2 seconds of a change on the Mac. Other states keep
  today's state line. The commentary is read-only.
- [FR94] **Live AI words while a job works** (added 2026-10-25, owner after the M52 redo #3). Every
  job model call (and FR82's review calls) is received from Ollama as a stream, so the words the
  model is writing can be shown live in FR93's lower window as they arrive. What each call returns
  to the job is exactly what it returns today: same request, same content once complete, same
  caps (FR81), timeouts and failure handling; thinking stays off. Between model calls the window
  keeps the last call's words and says in plain words what the job is doing instead (for example
  running checks). The live words are not written to the job record or anywhere else on disk; only
  the record's existing log lines are kept (FR76). Live proof is the AC50 phone job; no six-job
  run is required for this change (owner, 2026-10-25).
- [FR95] **Change box above Approve and Reject** (added 2026-10-25, owner after the M52 redo #3).
  On the "Check these scenarios" step of the Job screen, the "What should change?" box is placed
  above the Approve and Reject buttons. Behaviour is unchanged; FR86's keyboard rule applies.
- [FR96] **Delete jobs from the phone** (added 2026-10-25, owner after the M52 redo #3). A job that
  has not started (*clarifying*, *waiting for you*, *queued*) or is dead (*stuck*, *stopped*,
  *thrown away*, *not agreed*) can be deleted; *running*, *ready for sign-off*, *approved* and
  *interrupted* jobs cannot (refused with a reason). The Job screen has a Delete button with a
  confirmation; for a not-started job it replaces today's Cancel. Deleting a not-started job
  cancels it first (FR65: it never runs); deleting a *stuck* or *stopped* job that still has a
  worktree or branch first removes them as throw-away does (FR72). The deleted job then no longer
  appears in any phone list or filter (FR90) and cannot be opened from the phone; the Mac keeps
  its record unchanged apart from a deletion mark with its time (records stay where they are,
  because existing tools read them there). The Jobs screen has "Delete all dead jobs": after one
  confirmation it deletes every dead job shown under the current filter, and reports how many.
  Nothing is erased from the Mac's job records. FR73's chat-waits rule does not apply (no model).
  (Placement of "Delete all dead jobs" amended by FR98, 2026-10-26.)
- [FR97] **See the whole changed file** (added 2026-10-25, owner after the M52 redo #3). On a job
  that is *ready for sign-off* or *approved*, a "Files changed" button lists the files the job
  changed with lines added and removed (FR72). Tapping one opens a read-only view of the whole file
  as on the job's branch, with added lines highlighted green and removed lines shown in red at the
  place they were removed. A deleted file is shown whole in red. A file the Mac reads as not plain
  text, or longer than 5 000 lines, is not shown; the screen says why in words. For an *approved*
  job the file is read from its kept branch (the worktree is gone). Today's in-line diff at
  sign-off may be replaced by this view.

- [FR98] **"Delete all dead jobs" is a small link at the bottom** (added 2026-10-26, owner during
  the M52 final phone run; amends FR96's placement only). On the Jobs screen the "Delete all dead
  jobs" action is no longer a full-width button above the job list; it is a small text link after
  the last job, reached by scrolling to the end of the list (and shown in the same place when the
  filter has no jobs). Its behaviour is FR96's unchanged: one confirmation naming the current
  filter, deletes every dead job shown under that filter (all projects under "All"), then reports
  how many, or that there were none. Phone only; no server change. (Scope amended by FR110,
  2026-10-27: the link and the server's "delete all dead jobs" no longer touch feature jobs.)
  (Amended by FR111, 2026-10-28: there is no "All"; the link acts on the screen's one project.)
- [FR99] **One project choice on the Jobs screen** (added 2026-10-26, owner during the M52 final
  phone run; amends FR89 and FR90's New job preselection). The New job form no longer has its own
  row of projects: a new job is asked for in the project chosen in FR90's filter row. When the
  filter is "All", the New job form is hidden and the screen says "Pick a project to start a job"
  in its place. When the chosen project is not ready for jobs (FR65), the form is hidden and the
  screen says in words that the project is not ready yet. Tapping a project on Projects (FR89)
  still opens Jobs with that project chosen, so New job is ready at once when the project is
  ready. Phone only; no server change. (Amended by FR111, 2026-10-28: there is no filter row;
  New job and New feature always use the screen's one project.)

- [FR100] **Asking for a feature** (added 2026-10-26). In Ken Code, on the Jobs screen with a ready
  project chosen in FR90's filter (the same rule as FR99's New job), "New feature" asks for the
  feature in the owner's words. A feature is kept on the Mac and survives the phone closing and the
  server restarting. Each feature shows one state: *asking*, *waiting for you*, *planning*,
  *waiting for plan approval*, *running* (with "job n of m"), *paused*, *done*, *stopped* or *not
  agreed*. From the moment a feature is asked for until it is *done*, *stopped* or *not agreed*,
  the project is held by it: a new single job (FR65) or another feature on that project is refused
  with "This project has a feature underway: <feature title>". Other projects are unaffected.
- [FR101] **The feature model.** The feature's questions (FR102), job list and feature checks
  (FR103), job-request rewrites (FR105) and re-plans (FR106) are made by FR82's review model with
  thinking on, at the job `num_ctx` (32 768), each call schema-checked and logged with FR41's
  fields. Loading it unloads the job model, as FR82's swaps do. These calls take the same one-at-a-
  time slot as a *running* job: while one runs, FR73's refusals apply to chat, web, deep research
  and model loading, and a feature call waits for a running job to finish (the feature screen says
  it is waiting for the Mac). A call whose output fails its schema is repeated up to twice (3
  attempts); after that the feature is *paused* with the reason in words.
  (Amended 2026-10-28 by FR116: every such pause offers try again, and carry on without it where
  something can be left out, as well as stop.)
- [FR102] **Feature questions, after reading the code.** Before asking, the feature model is given
  the owner's description, a code map of the project (its file list and the names of the functions,
  classes and exported items in each file, made by server code and capped in size), the project's
  step library phrases and its scenario names, and is told to ask only what the code and these
  cannot answer. It then asks up to 8 questions, one at a time as FR92 shows job questions: each
  multiple-choice with 2–4 options and one marked suggested, and the owner taps an option or types
  an answer. Each question is a separate call that sees all earlier answers; the model may say it
  has enough at any point. The screen shows "That's enough, write the plan" while a question is
  waiting, which ends the questions and moves to planning. After the 8th answer, planning starts.
  (Replaced 2026-10-28 by FR115: questions come in rounds of 1–5, at most 3 rounds.)
- [FR103] **The job list and the feature checks.** The feature model then returns, as one
  schema-checked answer: a feature title; an ordered list of 1–6 jobs, each with a short title, the
  job request in plain words (as an owner would type it into New job) and the earlier jobs in the
  list it builds on; and 2–4 feature checks, each a Given/When/Then scenario in FR66's schema form
  describing the finished feature, rendered by server code into a well-formed `.feature` text. The
  model is told each job must be one small, visible change touching one or two files, that 3–4
  jobs is the aim, and that a feature needing more than 6 jobs must be answered "too big" with a
  suggested split into smaller features instead of a list. Code refuses a list with more than 6
  jobs, a job building on a later or unknown job, or fewer than 2 or more than 4 feature checks,
  and asks again (FR101's attempts). The phone shows the list (titles, requests, "builds on") and
  the feature checks in plain text, or the "too big" answer with its suggested split. The owner
  approves, or rejects with a note and the model plans again with the note; after 3 rejections the
  feature is *not agreed*. A "too big" answer can only be rejected with a note or the feature
  stopped. Nothing in the project changes before approval.
  (Amended 2026-10-28 by FR112: the job list and the feature checks come from two calls, the
  checks written from the list, 1–2 per job instead of 2–4 per feature; a rejection with a note
  rewrites both.)
- [FR104] **The feature copy, and jobs built from it.** On approval the server creates the
  feature branch `ken-code/feature-<feature id>` in the project from its current commit
  (uncommitted changes in the owner's folder are not included). The feature's jobs then run one
  at a time in list order. Each is an ordinary job (FR65–FR99) with these differences only: its
  worktree and branch `ken-code/<job id>` are made from the feature branch's latest commit instead
  of the project's current commit (amends FR68 for feature jobs); its request is FR105's rewritten
  request; and its question and scenario calls are given FR105's handoff note and told not to ask
  again what the feature's answers settle. The job's own questions, check approval, red gate,
  work, checks, package requests and sign-off are unchanged. FR69's full unit suite and every
  scenario run before *ready for sign-off* therefore include every earlier job's checks. When the
  owner approves a job (FR72), the server moves the feature branch to the job's final commit (a
  fast-forward; the job branch is kept as FR72 says), and the next job is made and queued at
  once. If the fast-forward is not possible the feature is *paused* with the reason. Feature jobs
  wait in FR65's queue like any other approved job.
- [FR105] **Each job's request rewritten, and a handoff note.** Just before each feature job is
  made, server code builds a handoff note from the feature branch: the feature's description and
  answers, the approved job list with each job's state, and for each approved job its files
  changed (with lines added and removed), the names of functions, classes and exported items it
  added, and its approved scenario names; plus how the last job ended. It never contains a failed
  or thrown-away attempt's model conversation. The note is capped in size, earliest jobs shortened
  first. The feature model is then given the note, the code map (FR102) and the planned job
  request, and returns the job's request rewritten to fit the code as it now is, keeping the
  planned job's goal. The job screen shows the rewritten request (and the planned one beneath it)
  when the job's questions or scenarios reach the owner. If the rewrite fails FR101's attempts, the
  planned request is used and the job record says so.
- [FR106] **When a feature job does not finish.** If a feature job becomes *stuck*, *not agreed*
  or *thrown away*, or is stopped and thrown away, the feature is *paused* and the phone offers:
  **try again** (suggested): a new job for the same planned job, rewritten afresh (FR105) from the
  feature branch's latest commit; **skip it**: offered only when no later job in the list builds on
  it, and the feature goes on to the next job; **re-plan the rest**: the feature model writes a new
  list for the jobs not yet approved, given the handoff note and the reason, shown and approved as
  in FR103 (feature checks unchanged; 3 rejections return the feature to *paused*); **stop the
  feature**: the feature is *stopped* and its branch kept with every approved job. The owner can
  also stop a feature at any time from its screen; a job running at that moment is stopped as
  FR73's Stop does and then thrown away. A feature never deletes its branch.
  (Amended 2026-10-28 by FR112: re-plan the rest keeps the approved jobs' checks and writes new
  checks for the new jobs only; "feature checks unchanged" no longer holds.)
- [FR107] **Feature checks show progress, never block.** After each feature job is approved, and
  once more when the last one is, the server runs the feature checks against the feature branch's
  latest commit in a temporary worktree, with the project's scenario command and the step library
  as it stands. A check passes, fails, or is *not yet runnable* (a step with no definition yet).
  The feature screen shows "n of m feature checks pass" and each check's result. The checks never
  stop, pause or fail a feature, and are never added to the project's own scenarios. Each feature
  job's scenario proposal (FR66) is offered the feature checks' step phrases as allowed new steps,
  so jobs can make them runnable.
  (Amended 2026-10-28 by FR113: each feature job must include its own feature checks in its
  scenario proposal and make them pass, so they do become project scenarios; the progress run
  above is unchanged.)
- [FR108] **Finishing, the record, and the phone.** When the last job is approved, the feature is
  *done*: its screen shows the final feature-check result and names the feature branch; nothing is
  merged or pushed. Each feature keeps a record on the Mac: the description, questions and
  answers, every proposed list and the owner's decisions and notes, the approved list, every
  handoff note and rewritten request, each job's id and outcome, every feature-check run with its
  results, every feature-model call's log line, and timestamps. Restarts: a feature whose model
  call was cut off by a server or Mac restart repeats that call on startup; its jobs follow FR75.
  On the phone, features are listed on the Jobs screen above single jobs and follow FR90's
  filter. A feature's screen shows its state, questions (one at a time), the job list with each
  job's state, the feature-check progress, any approval or choice waiting for the owner, and opens
  each job's existing job screen on tap. It updates while open as FR74 does. (Listing of features on the Jobs
  screen amended by FR109, 2026-10-27: features move to their own tab as cards.)
- [FR109] **Features and Jobs tabs** (added 2026-10-27, owner during the AC105 phone run; amends
  FR90's list, FR99's form placement and FR108's listing of features). The Jobs screen has two
  tabs under FR90's filter row: **Features** on the left and **Jobs** on the right. The screen
  always opens on Features, whether from the ☰ menu or by tapping a project (FR89); the chosen tab
  is not stored on the phone. The filter row applies to both tabs.
  * *Features tab:* one card per feature that follows the filter, newest first; under "All" each
    card also names its project. A card starts closed every time the screen is opened. Closed, it
    shows the feature's title, a bar with one part per planned job (done / running / not started),
    the feature's state in words (FR100's states, with "job n of m" while running) and "n of m
    checks pass" (FR107). When the feature's current job is waiting for the owner (questions,
    checks to approve, package request or sign-off), the closed card says so, e.g. "Job 2 of 3:
    waiting for you". Tapping the card opens it and tapping again closes it. Open, it also lists the
    feature's planned jobs in order, each with its state: tapping a job that has started opens its
    existing job screen (for a planned job tried more than once, its latest attempt); tapping a job
    not yet started shows its planned request and what it builds on. Under the list an **Open
    feature ›** button opens the existing feature screen (FR108). When the filter has no features
    the tab says so in words. (Amended 2026-10-30 by FR123: a tap on the card opens the feature
    screen; a boxed arrow shows and hides the jobs; the Open feature button goes.)
  * *Jobs tab:* only single jobs (jobs not made by a feature), otherwise as today (FR90, FR96,
    FR98); when the filter has no single jobs the tab says so in words.
  * *One form per tab:* the Features tab shows only the New feature form ("What feature do you
    want?", **Ask for feature**, FR100) and the Jobs tab only the New job form ("What do you want
    changed?", **Create**, FR65). Each follows FR99's rules: hidden under "All" with words asking
    for a project, hidden with words when the project is not ready, and a project held by a feature
    still refuses a new job or feature as FR100 says.
  * *Look, amended 2026-10-28 (owner, M64 phone run step 0: the built tabs and cards did not match
    the agreed mockup https://claude.ai/artifact/VNVWA31yN9PrKU6yFnncSU, artboard "D-Tabs"):* the
    tabs and cards follow that mockup.
    + *Tab bar:* one full-width bar directly under the filter row, split into two equal halves
      (Features left, Jobs right), each at least 44 points tall, with a thin divider line under the
      whole bar. The chosen tab's label is bold and teal with a teal line (about 2 points) under its
      half; the other tab's label is plain grey with no line. The tabs must not be styled like the
      project filter chips (no bordered pill buttons).
    + *Closed card:* first row: the feature title, then its project (only under "All", as above),
      then a ▸ arrow at the right end (▾ when open). Under it, the feature's request in grey, at
      most two lines, cut off with "…". Then the per-job bar (one part per planned job: done /
      running / not started, in three clearly different shades). Then one row with the state in
      words on the left (including "Job n of m: waiting for you" as above) and "n of m checks
      pass" on the right. Then a small grey hint: "Tap to show its n jobs" when closed, "Tap to
      hide its jobs" when open. The whole card is one tappable button that opens and closes it.
    + *Open card:* below the hint, the planned jobs inside one box with a rounded border, one row
      per job, each at least 44 points tall, showing its number, its name, its state and a ›;
      under the box the **Open feature ›** button (bordered, teal text).
    + *Unchanged:* the screen heading stays "Jobs" on both tabs; the floating settings button stays
      where it is; the Jobs tab's list rows are as today.
  Phone only, apart from FR110. (Amended by FR111, 2026-10-28: no filter row, so the tab bar sits
  directly under the header and cards never name a project; the heading is the project's name,
  not "Jobs"; the screen opens on Features from a project tap, the only way in.)
- [FR110] **"Delete all dead jobs" leaves feature jobs alone** (added 2026-10-27, owner; amends
  FR96 and FR98's scope). The server's delete-all-dead action and the Jobs tab's small link delete
  only dead single jobs; a dead job made by a feature (for example a stuck attempt that was tried
  again) is never deleted by it and stays in its feature's record and card. Deleting one job by
  itself (FR96) is unchanged.
- [FR111] **One project per Jobs screen** (added 2026-10-28, owner during the M64 phone run step 0:
  "On this screen I'd like to remove the ability to move between projects as we can do that on the
  screen before and I'd like the header to be the name of the project instead of jobs"; amends
  FR85, FR89, FR90, FR98, FR99, FR100's entry point and FR109).
  * *One way in:* the Jobs screen is opened only by tapping a project on the Projects screen
    (FR89) and always shows that one project. The ☰ menu no longer lists Jobs (conversations
    list in coding mode: Projects, Models, Settings). If the Jobs screen is ever opened without a
    project (for example an old link), it goes to the Projects screen instead.
  * *No filter row:* the row of project choices ("All" and one per project) is removed; the
    Features | Jobs tab bar (FR109 *Look*) sits directly under the header. There is no "all
    projects" view on the phone.
  * *Heading:* the screen heading shows the project's name instead of "Jobs", on both tabs, on
    one line, cut off with "…" when too long. The back control to Projects stays as today.
  * *One project throughout:* both tabs list only that project's features and single jobs, with
    the empty states in words naming the project; New feature and New job always ask in that
    project and follow FR99's other rules (hidden with words when the project is not ready; a
    project held by a feature still refuses as FR100 says); the "Pick a project to start a job"
    and "Pick a project to start a feature" messages go; "Delete all dead jobs" (FR98, FR110) acts
    on that project's dead single jobs only, and its confirmation names the project. Feature cards
    never name a project.
  * *Accepted side effect:* a job whose project is not in the Mac's project list (formerly shown
    only under "All") is no longer visible on the phone; it stays on the Mac unchanged.
  Phone only; no server change.
- [FR112] **Feature checks are written from the job list** (added 2026-10-28, owner during the
  M64 phone run at plan approval: "The checks should be the checks for the plans that have been
  generated for that feature"; amends FR101, FR103 and FR106).
  * *Two calls:* planning (FR103) becomes two feature-model calls, each with FR101's schema check,
    attempts and log line. The plan call returns the title and the job list, or "too big", as
    today, and no checks. Only when it returns a list does the checks call run: it is given the
    owner's description and answers, the code map, the step library phrases and scenario names
    (FR102), and the job list, and returns for each job 1–2 feature checks in FR66's
    Given/When/Then form, each naming the one job (by its number) whose visible result it checks.
    It is told to check only what the jobs build, that it may use new step phrases, and not to use
    a library phrase that checks something else.
  * *Refused and asked again* (FR101's attempts, then *paused* with the reason): a job with no
    check or more than 2; a check naming no job or an unknown job; two checks with the same name;
    a check failing FR66's form. The 2–4 per feature rule of FR103 is replaced by 1–2 per job.
  * *Rejected with a note* (FR103): both calls run again; the checks call is given the new list.
  * *Re-plan the rest* (FR106): the approved jobs' checks are kept unchanged; after the re-plan
    call, the checks call writes checks for the new jobs only (given the kept checks as well as
    the whole list); checks of jobs dropped by the re-plan are removed. The new list and its new
    checks are shown and approved together as FR106 says.
  * *Phone:* the plan screen and the feature screen show each job's checks under that job.
  The feature record (FR108) keeps every checks call and every set of checks proposed.
  (Amended 2026-10-29 by FR119: the job list is saved before the checks call, which starts fresh
  with room for 2 checks per job, saves valid jobs' checks after every attempt and retries clean.)
- [FR113] **Each feature job proves its own checks** (added 2026-10-28; amends FR104 and FR107).
  A feature job's scenario proposal (FR66) must contain that job's feature checks (FR112) word
  for word, labelled *new*; the model may add other scenarios as FR66 allows. A proposal that
  leaves one out or changes it is refused and asked again as FR66 does with other bad proposals.
  They then go through the job's check approval, red gate, work and FR69's checks like any other
  new scenario, so the job reaches *ready for sign-off* only when they pass, and on approval they
  are part of the project's scenarios. A job that needs a tool to test something (for example a
  screen) asks for the package through the existing package request. FR107's progress run after
  each approval is unchanged (a later job's checks show as failing or *not yet runnable* until
  that job is done).
  (Amended 2026-10-30 by FR125: the job's feature checks are put into its proposal by code; the
  model no longer copies them.)
- [FR114] **New projects start empty** (added 2026-10-28, owner: "This is a new project it
  shouldn't have visibility of any old code it should essentially be an empty repo"; amends
  FR64). Both starter kits keep their tools, config and FR63 commands (typecheck, lint, unit
  tests, scenarios) but carry no source code, unit test, scenario or step definition. On a new,
  empty project each of the project's commands succeeds (no tests or scenarios counts as
  passing), so creation still runs the kit's checks as today. The greeting sample is kept only
  as a fixture of the Mac's own tests. Existing projects (such as test-frontend and m52-ts) are
  not changed.
- [FR115] **Feature questions in rounds** (added 2026-10-28, owner during the M64 phone run: "I'd
  like a round of questions back to back in the same way Claude does but then if this provokes
  more questions we can have another round"; replaces FR102's one question per call and FR108's
  "questions (one at a time)"). After reading the code as FR102 says, each feature-model question
  call returns either a round of 1–5 questions (each multiple-choice with 2–4 options, one marked
  suggested) or "enough"; code refuses a round with no question or more than 5, or a question
  failing that form, and asks again (FR101's attempts, then FR116). The phone shows the round as
  FR92 shows a job's questions: "Question n of N", tap an option or type an answer, Back, a check
  page listing every answer with Send, nothing sent before Send and unsent answers not kept.
  After Send the next call sees every earlier question and answer and returns another round or
  "enough". At most 3 rounds; after the third round's answers, planning starts. "That's enough,
  write the plan" is shown while a round is waiting and ends the questions at once. The feature
  record (FR108) keeps every round, its answers and its call. A feature waiting on a question
  from before this change shows it as a round of one.
- [FR116] **A feature is never stuck** (added 2026-10-28, owner: "I am stuck and this is
  blocking the whole feature, this should never happen"; amends FR101's pause, FR103, FR112).
  * *Checks fix-up:* when the checks call (FR112) has used its 3 attempts, code keeps, from the
    last answer that was in the right overall form, the checks of every job that has 1–2 valid
    checks, and runs one fix-up call asking for checks for the remaining jobs only, given the job
    list and the kept checks, with FR101's 3 attempts. Kept and fix-up checks together must meet
    FR112's rules. If no answer was in the right overall form, the fix-up call asks for every job.
  * *Every pause offers a way on:* a feature *paused* because a feature-model call failed its
    attempts, a fast-forward failed (FR104), or a re-plan was rejected 3 times (FR106) shows, in
    plain words, which step failed and why, and offers: **try again** (suggested) – that step runs
    again with 3 fresh attempts (for a fast-forward, the fast-forward is tried again); **carry on
    without it** – offered only where something can be left out: after a failed question call,
    the questions end and planning starts with the answers so far; after a failed checks fix-up,
    the jobs still without checks go ahead with none, shown as "no check" under them on the plan
    and feature screens, and FR113 does not apply to those jobs; and **stop the feature**. A failed
    plan, re-plan or fast-forward cannot be left out, so it offers try again and stop. A pause for
    a feature job that did not finish keeps FR106's choices. A job-request rewrite failure keeps
    FR105's fallback and does not pause.
  * *Already paused:* a feature paused before this change offers the same choices for the step
    named in its pause reason (feature 4327e359 in test-frontend-3 shows try again, carry on
    without it, stop).
  The feature record keeps each fix-up call and each choice made.
  (Amended 2026-10-29 by FR119: try again carries on from the saved job list and saved checks.)
  (Amended 2026-10-30 by FR128: try again takes an optional note for the next attempt.)
- [FR117] **See what a feature is doing** (added 2026-10-28, owner: "When any status has anything
  eg asking questions I need to be able to click on to see what the model is doing"). On the
  feature screen the state line is a button in every state, and on a Features tab card (FR109) so
  are its state words (the rest of the card still opens and closes it). Tapping opens a pop-up
  that can be closed, like FR93's. Its top part is a running commentary in plain sentences,
  newest first, built by code (no model call) from the feature record (FR108): questions asked
  and answered, each feature-model call and its outcome, plans and checks proposed, owner
  decisions, each job made and how it ended, feature-check runs, pauses and choices. Its lower
  part shows the words a feature-model call is writing live, thinking and answer both, as they
  arrive; feature-model calls are therefore received from Ollama as a stream, returning exactly
  what they return today (same request, content, caps, timeouts and failure handling). While a
  feature job is running, the lower part shows that job's FR94 live words. Between calls it says
  in plain words what is happening, including "Waiting for you" or "Waiting for the Mac". While
  open it updates within about 2 seconds of a change on the Mac. Live words are not written to
  disk; only the record's existing entries are kept.
  (Amended 2026-10-30 by FR122 and FR123: the pop-up shows only the live part, and a Features tab
  card's state words are no longer a button.)
- [FR118] **Red, green, refactor in every task** (added 2026-10-28, owner: "add red green
  refactor to each job at unit test level as well"; amends FR67's unit-test rule, FR68 and FR69;
  applies to single and feature jobs). Every task (FR68) that changes a source file goes through
  three stages in order; a task changing only config, settings, style or documentation files
  (decided by code from the task's file list) skips them.
  * *Red:* the worker writes or extends only the task's unit test file. The server runs the
    task's unit test command with nothing else changed; the test must fail. A test that passes,
    or no test change, goes back to the worker with the reason and uses one of the task's FR71
    attempts. Lint of the test file must pass; typecheck errors caused only by code the task has
    not yet written are allowed. Once it has failed, the test file is protected (FR67) for the
    rest of the job.
  * *Green:* the worker changes the task's files to make it pass; FR69's checks run as today and
    must include the new test passing; the task is then committed.
  * *Refactor:* the worker gets one short tidy-up of the task's non-test files (a few turns,
    capped by code), then FR69's checks run again. If they all pass the tidy-up is committed;
    otherwise it is thrown away and the green commit stands. Refactor never fails or retries a
    task.
  The task's test file does not count toward FR68's 2 files. The planning call names each task's
  test file. The job record (FR76) keeps each stage's result, and FR93's commentary names the
  stage ("Task 2: red, the new test fails as expected"). FR71's job time budget is unchanged; if
  jobs run out of time under this rule, it is brought to the owner. Jobs already started when
  this ships finish under the old rule.
- [FR119] **Checks fit every job, from a saved job list, with a fresh writer** (added 2026-10-29,
  owner during the M64 phone run, after watching the checks call fail live: "Can we update the
  jobs to store once done and then clear the context for the check writers. Then we store
  progress and also have a fresh agent to write the checks based on the jobs"; amends FR112 and
  FR116).
  * *Job list saved first:* as soon as a plan call's job list is accepted (FR103, FR112), it is
    saved in the feature record before any checks call runs. A failed checks call, a pause, try
    again (FR116) or a Mac restart never makes the plan again; only a rejection with a note
    (FR103) does. A re-plan (FR106) saves its new jobs the same way before their checks are
    written.
  * *One fresh writer for all jobs:* the checks call (and FR116's fix-up and FR106's re-plan
    checks call) starts a new conversation given only the owner's description and answers, the
    code map, the step library phrases and scenario names, the saved job list, and the checks
    already saved; never the planning conversation. Its answer form has room for up to 2 checks
    per job it is asked about (up to 12 for 6 jobs). FR112's rules for a good answer are
    unchanged (1–2 per job, each naming its job, no duplicate names, FR66's form). A single job's
    own scenario proposal (FR66, FR113) keeps its limit of 3.
  * *Progress saved:* after every attempt, each job that got 1–2 valid checks has them saved in
    the record at once and keeps them; the next attempt asks only for the jobs still without
    checks.
  * *Retries start clean:* each new attempt of a checks writer is a new conversation as above,
    plus one short line saying what was wrong with the last answer (for example "job 3 had no
    check"); it is not shown its whole turned-down answer. Question and plan calls retry as today.
  * *When it keeps failing:* unchanged from FR116 – after 3 attempts the fix-up (3 attempts, for
    the jobs still missing checks only), then the pause with try again, carry on without it and
    stop. Try again carries on from the saved job list and saved checks.
  * *Mac restart:* a feature that was writing checks when the Mac restarted carries on from the
    saved job list and saved checks.
- [FR120] **Turned-down answers are kept** (added 2026-10-29; adds to FR108). Whenever a
  feature-model answer is turned down (questions, plan, checks, fix-up or re-plan), the feature
  record keeps its full answer text, the model's thinking and the reason it was turned down, so a
  failure can be looked at afterwards without watching it live. Accepted answers are recorded as
  today.

- [FR121] **Given, When, Then in colour** (added 2026-10-30, owner during the M64 phone run:
  "Given when and then should be colour coded but in keeping with the theme to make them clear").
  Everywhere the phone shows a check's steps (plan approval, feature screen, a job's checks and
  its scenario approval), the step words Given, When, Then and And are each drawn in their own
  colour taken from the app's existing theme colours; the rest of each line and the check's name
  are unchanged.
- [FR122] **The feature pop-up shows only the live part** (added 2026-10-30, owner: "This split
  screen needs to go, the bottom part is useful the top isn't, let's remove the top"; confirmed
  "Keep below remove above"; amends FR117). FR117's pop-up shows only its lower part: the words a
  feature-model call is writing live, a running feature job's FR94 live words, and between calls
  the plain-words line ("Waiting for you", "Waiting for the Mac"). The commentary list and the
  divider are not shown. The feature record (FR108, FR120) still keeps every entry on the Mac. A
  job's own pop-up (FR93, with FR118's red, green and refactor) is unchanged.
- [FR123] **One tap opens a feature** (added 2026-10-30, owner: "This double click to get into a
  feature is clunky. I want to click the feature to open it, remove the click on the 'waiting plan
  for approval' on this screen as it can be clicked by accident and only have it clickable from
  the feature screen"; amends FR109 and FR117). On the Features tab, a tap anywhere on a feature
  card opens its feature screen; the **Open feature ›** button and the "Tap to hide its jobs" /
  "Tap to show its jobs" line go. The card's state words are plain text (not a button); the state
  line stays a button that opens FR122's pop-up on the feature screen only. A small arrow in the
  card's corner, drawn inside a visible box so it reads as a button (owner: "Keep it as a small
  arrow with a box around it so it's clear it is a button"), shows and hides the card's job list,
  which otherwise behaves as FR109 says.
- [FR124] **The keyboard never hides the text box** (added 2026-10-30, owner: "The text box blocks
  the input field on this screen", on a job screen). On every phone screen with a box to type in,
  when the keyboard opens the screen moves so the box being typed into, and what is typed, stay in
  view above the keyboard.
- [FR125] **Approved checks are put into the job by code** (added 2026-10-30, owner, after a job
  of feature a32f6a77 got stuck because its model replaced the approved check's Given step in all
  3 attempts: "Can we just make this step deterministic so it calls the copy programmatically
  first before the model does anything"; amends FR113). Before a feature job's scenario proposal
  call (FR66), code puts that job's feature checks (FR112, as saved) into the proposal exactly as
  approved, labelled *new*. The model is shown them as already included and is asked only for any
  other scenarios of its own; it may add none, and the proposal's total stays within FR66's limit
  of 3. A scenario from the model with the same name as an approved check is dropped and the
  approved one kept; the model cannot leave out or change an approved check, so FR113's "leaves
  one out or changes it" refusal no longer arises. The rest of FR66 and FR113 (FR78's review, the
  owner's approval, the red gate, the work, FR69's checks) is unchanged. A job with no feature
  checks (FR116's "carry on without it") proposes as FR66 says.
- [FR126] **Refused punctuation is quoted by code; precise refusal notes** (added 2026-10-30,
  owner chose "Mac adds the quotes (Recommended)"; amends FR66's plain-words rule for model-written
  steps). When a new step written by a model (a job's scenario proposal, the feature checks call,
  its fix-up or a re-plan's checks call) contains any of ( ) { } / \ outside double quotes, code
  puts double quotes round each whitespace-separated word that holds one (for example
  @vitejs/plugin-react becomes "@vitejs/plugin-react") instead of refusing the answer; the step
  then counts as plain words. A word that already contains a double quote is not changed, and the
  answer is refused as today. When a proposal or checks answer is refused for any other reason,
  the note given to the next attempt names the scenario and the step that was wrong and, where
  the answer had to match fixed text, quotes that text.
- [FR127] **A job only offers buttons that work** (added 2026-10-30, owner: "I can't add something
  to change and send back as it just errors like this screenshot"; amends FR65's job screen and
  FR116). A job screen shows an action (send back, throw away, delete, and the rest) only when the
  Mac would accept it for that job as it stands now (its state, whether its work space exists,
  whether its checks are locked). If an action still fails, the phone shows the Mac's reason in
  plain words, not "That job has moved on, so this can't be done now." A feature job that got
  stuck before its work started (for example at its scenario proposal) shows **Delete job** and a
  line saying it belongs to its feature, with a link that opens the feature screen, where try
  again (FR116, FR128) is offered.
- [FR128] **A note with try again** (added 2026-10-30, owner chose "Next try only (Recommended)";
  amends FR116). Where a paused feature offers **try again**, the phone also shows an optional
  "What should change?" box. A note typed there is given to every model call of the step that is
  tried again, for that try only (for a feature job, the remade job's calls), and is not shown to
  later steps or jobs. The feature record (FR108) keeps the note with the choice. Try again with
  no note behaves as today.
- [FR129] **Checks laid out clearly (Option A)** (added 2026-10-30, owner on the plan screen:
  "And is missing from highlighted key. A lot of the test now looks bland as it's all the same";
  chose Option A of four mockups and, after seeing it drawn on all four screens, "Approved";
  amends FR121). Mockups: canvas https://claude.ai/artifact/SWMqKt4kqQKqUeWhrUvA94, artboards
  "A · Keyword column" and "A on 1"–"A on 4". On every phone screen that shows checks:
  + *Steps:* each step's word (Given, When, Then, And) sits in its own narrow column in its
    colour, and the step's text sits beside it, so a wrapped line lines up under the text, not
    under the step word. **And** gets its own colour, a purple added to the app's theme (dark
    look #C4B5FD; a light-look purple of at least 4.5:1 contrast), instead of the plain-text grey;
    Given, When and Then keep FR121's colours.
  + *Each check* sits in its own slightly lighter rounded box (the theme's surface colour), its
    name in bold above its steps; step text is a little dimmer than the name.
  + *Labels:* a small capital label "CHECKS · n" sits above a job's checks.
  + *Plan approval and the feature screen* (FR107, FR109, FR117): a job's number and title are
    bold and a little larger; its description and "Builds on" line are dimmer than the checks;
    the feature screen's "Feature checks" use the same boxes.
  + *A job's check approval* ("Check these scenarios", FR66, FR125): steps are grouped in one box
    per scenario, with the scenario's name above its steps where the Mac sends one, and *new*
    shown as a small badge instead of a word at the end of the line.
  + *Job sign-off* (FR69): the passed and failed scenarios and project checks sit in lighter boxes
    under small labels with counts, each line with a tick or a cross as well as its green or red.
  + *Unchanged:* the words shown, buttons and what they do, the screens' order and data, light
    and chat-mode looks other than the new purple, and the floating settings button (the owner
    chose to leave it where it is, even where it covers text).
- [FR130] **Checks a test can prove** (added 2026-11-04, owner during the M64 phone run, after
  job 1 of feature a32f6a77 got stuck twice at its step definitions because its approved check,
  "the development server is started and the browser navigates to the local address", could not
  be proven by any test in the project; owner chose "Better checks + send back (Recommended)";
  amends FR66, FR78(A), FR106, FR112, FR116). Every model call that writes checks (a job's
  scenario proposal FR66, the feature checks call FR112/FR119, its fix-up FR116 and a re-plan's
  checks call FR106) is told that each scenario must be provable by a test run on its own inside
  the project: by reading the project's files, by running the project's own commands (for example
  its build or typecheck script) or by calling its code; never by starting a server and leaving it
  running, opening or driving a browser, using the network, or a person looking at something.
  FR78(A)'s scenario review fails a scenario that breaks this rule, naming the scenario and the
  step, as one of its reasons, and the proposal goes back to the proposer as FR78(A) says. A
  feature check put into the proposal by code (FR125) that the review fails for this rule cannot
  be rewritten by the proposer: it goes straight to FR131's send-back before any step definition
  is written (it counts as that job's one send-back). Feature checks themselves are not given a
  model review; FR112's code refusals are unchanged.
- [FR131] **Checks a job cannot write tests for go back once** (added 2026-11-04, same owner
  choice; amends FR67 and FR71). When a job has used FR67's 4 step-definition attempts (lint,
  typecheck, FR78(B)'s step-definition review, the extra-parameter refusal and the red gate), it
  is not made *stuck* the first time: its checks go back to FR66's proposer with the reason of
  each of the 4 attempts and FR130's rule. Approved feature checks put in by code (FR125) are
  given to the proposer as rewritable for this send-back only. The rewritten proposal passes
  FR78(A) as usual and is shown to the owner with a short plain-words note that the checks were
  sent back because tests could not be written for them, and why; the owner approves or rejects
  as usual (this send-back is not one of the owner's 3 rejections). Approved checks then get a
  fresh 4 attempts. At most one such send-back per job; if the rewritten checks also use up their
  4 attempts, the job is *stuck* as today. It is separate from FR67's mislabel and locked-check
  send-backs and does not use their cap of 2. When an approved rewrite changes or replaces a
  feature check put in by code, the feature's saved check for that job (FR112) is replaced by the
  approved rewrite, and the feature screen and later steps (FR107, FR113) use the new one. Nothing
  in the project has changed by then (checks are committed only once the red gate passes). The
  job record keeps the send-back, its reasons and both versions.
- [FR132] **A retry keeps the approved checks** (added 2026-11-04, owner: "Why is this asking me
  to reapprove a test plan I've already approved for a previous try of this job"; chose "Keep
  them, don't ask (Recommended)"; amends FR106, FR116 and FR128). When try again remakes a feature
  job (FR106), and an earlier try of the same planned job had checks approved by the owner (FR66,
  or FR131's rewrite), the new try takes the most recently approved set by code, exactly as
  approved with their labels: it makes no scenario proposal and does not ask the owner to approve
  them, and goes on to its step definitions with a fresh 4 attempts (FR67) and a fresh FR131
  send-back. Its request is still rewritten (FR105) and it may still ask its questions (FR66). A
  try-again note (FR128) is given to the new try's calls as today and does not reopen the checks.
  Where no earlier try had approved checks, the new try proposes as FR66 and FR125 say. Re-plan
  the rest (FR106) is unchanged: it rewrites the checks of the jobs it replans.
- [FR133] **One row per job, the latest try** (added 2026-11-04, owner: "I don't like how we have
  a job for each try that fails, this doesn't look right and is unclear. I think we should just
  have the latest on here"; chose "Tuck them away (Recommended)"; amends FR107, FR109, FR117 and
  FR127). On the feature screen and the feature card, each planned job is shown once, as its
  latest try, with that try's live state; earlier tries of it are not shown as job rows, so a
  running retry is never listed under a *Stuck* row of an older try. When a job has earlier tries,
  a small line "n earlier tries" (or "1 earlier try") under its row opens a list of them, each
  with its state, when it ran and, in plain words, why it stopped; tapping one opens its job
  screen. A job screen that is not its planned job's latest try says so at the top ("An earlier
  try of job n"), shows the latest try's state and links to it; tapping a feature job's row always
  opens its latest try. The job bar, "n of m" and "n of m checks pass" count each planned job
  once, from its latest try. The feature record (FR108) keeps every try unchanged.
- [FR134] **A separate test server** (added 2026-11-06, owner during the M64 phone run: "we need
  a way of speeding up the process of running the tests for this app"; chose "A separate test
  server (Recommended)"). A second copy of the server can be started on the same Mac from the
  current branch's code, on its own port, listening on the Mac only (not reachable from the phone
  or the tailnet), with its own token, jobs, features, worktrees, projects list and projects
  folder, so nothing it does appears in the owner's app and nothing of the owner's is read or
  changed by it. It uses the same Ollama, job model and feature/review model settings as the real
  server. It can be started, stopped and restarted by the loop (FR137) without the owner's OK.
  The owner's real server is never restarted by the loop and is sent no requests other than
  read-only ones (FR136's busy check).
- [FR135] **A test runner that plays the owner** (added 2026-11-06, owner chose "Talk to the Mac
  directly"). A script drives one test feature end to end against the test server by HTTP only,
  using the same routes the phone uses, with no screens: it makes a new empty project of the
  feature's language from the kit, asks for the feature with its fixed request, answers each
  question round by choosing the suggested answer (the first offered option; for an open
  question, the fixed short answer written with the feature, else "No preference"), and ends
  question rounds when the feature allows; at plan approval it approves only if every planned job
  has at least one check of its own, and otherwise ends the run as failed at "plan has a job with
  no checks"; it approves each job's proposed checks (including a FR131 rewrite) and signs off
  each job that reaches sign-off. The run is a pass when the feature reaches *done* with every
  planned job approved and none skipped. It is a fail, and stops, when the feature or a job
  becomes *paused*, *stuck* or *stopped*, when a route the runner needs refuses, or when nothing
  in the feature's or current job's record changes for 45 minutes. The runner never taps try
  again, re-plan, skip or stop; it never edits the project by hand.
- [FR136] **What each run leaves behind** (added 2026-11-06). Each run writes, under
  `.harness/evidence/e2e/<run id>/`: a short plain-words report (which feature, the code commit,
  pass or fail, where it stopped and the reason the server gave, how long each stage took), the
  feature record and every job record as the server returns them, the runner's own log of every
  request and answer, and the test project's git log. Before a run starts the runner checks,
  read-only, whether the owner's real server has a job or feature step running; if so it waits
  and says so in its log, and a run during which the real server became busy says so in its
  report.
- [FR137] **The fix loop** (added 2026-11-06, owner chose "OK each fix first (Recommended)" and
  "5 rounds (Recommended)"). A written routine, followed by a Claude session, runs the loop:
  (1) run one test feature (FR138); (2) on a pass, run the next; on a fail, a fresh agent that
  did not build or run the code reads only that run's evidence (FR136) and the relevant code and
  writes a diagnosis: where it went wrong, why, and a proposed fix; (3) the session brings the
  owner the failure and the proposed fix in plain words (per the owner's way of being asked) and
  builds nothing until the owner says yes; the owner may also choose a different fix or stop the
  loop; (4) on yes, the agreed fix is written into this requirements document as an amendment
  with the owner's words as its agreement (no separate requirements round), planned as a
  milestone, built and reviewed through the harness as usual; (5) the test server is restarted
  on the new code and the loop goes back to (1). A round is one approved fix built, reviewed and
  re-run. After 5 rounds without the end condition (FR138) the loop stops and the owner decides
  what next. The routine records each round (run ids, diagnosis path, the owner's answer, the
  fix's milestone) in one round log.
  Amended 2026-11-06 (owner, after Run 2 of M63zo: "I don't want to requirments roast every time
  we have an issue I need this loop to be autonomous", then chose "Fully on its own
  (Recommended)"; rejected: ask only for app changes; keep asking per fix): the loop runs without
  the owner's OK. Step (3) no longer asks: the session takes the diagnosis's proposed fix as
  agreed, writes it into this document as an amendment quoting this standing OK as its agreement,
  and tells the owner afterwards in a short plain-words note (failure, fix, milestone, next run).
  Step (4) is unchanged otherwise (planned as a milestone, built and independently reviewed through
  the harness). Each live run, including the hour-long detached runner, starts without asking; the
  owner's chat may be slow for many hours. Still stopping for the owner: the 5-round limit; the
  final phone run and any restart of the owner's real server (FR138); a diagnosis that proposes no
  fix or says the real server was busy; a fix milestone that becomes BLOCKED in the harness; a fix
  that needs an existing test's assertions changed (made by Claude while writing, not shown to
  the owner: changing what a test asserts lets a fix pass by weakening the check; test edits that
  keep the assertions unchanged go ahead, as the owner's class-level OK for test edits). A
  setup-only fix (routine or test data, no app code) counts as a round like any other fix (made
  by Claude while writing). Re-run of a failed feature: before step (5)'s re-run, the loop moves
  the failed run's leftovers in the test server's data folder (that feature's project entry and
  folder, its features and jobs) aside to a dated folder, not deleted, with the test server
  stopped, so the re-run can create its project again (owner, 2026-11-06: "Yes, do this fix
  (Recommended)", after Run 2 was refused with 409 "A project named \"e2e-front-end-screen\"
  already exists"; diagnosis `.harness/evidence/e2e/2026-11-06T19-20-38-600Z-2soc4u/diagnosis.md`).
  Amended 2026-11-07 (FR141): the loop is run by FR141's driver, not by a session the owner
  drives. The driver starts every step itself, and no step waits for the owner to type a command.
  "Tells the owner afterwards" means the round log, plus FR141's phone alert at a stop or the end.
  Amended 2026-11-07 (owner, after the round-limit stop at 18:44 following Run 6 / Round 5, run
  `2026-11-07T18-03-48-040Z-ye4s3b`, diagnosis in that folder: "Let it keep going", then "2 more
  (Recommended)"): the loop gets 2 more rounds beyond the 5. The driver is restarted with
  `--round 3 --feature e2e-front-end-screen`, so it re-runs feature (a) first, then takes at most
  2 more fixes (labelled rounds 4 and 5 again in the round log) before the round-limit stop.
  Amended again 2026-11-07 (owner, 20:3x, after M63zz was planned: "lets accept atleast 5 more
  loops"): after M63zz was built and reviewed (DONE 19976b78), the driver was stopped at the start
  of its re-run (20:44, nothing lost: the project was only just created and was moved aside) and
  restarted with `--round 0 --feature e2e-front-end-screen`, so it re-runs feature (a) on the
  M63zz code and may take up to 5 more fixes (round log labels restart at 1) before the
  round-limit stop.
  Amended again 2026-11-07 (owner, ~23:00, after M63zza-M63zzc used 3 of those 5 and the driver was
  paused for M63zzd-M63zzf: "Let's up it to 5 so we can run overnight, remember prioritise mechanical,
  deterministic fixes or tool calls where possible"): once M63zzd, M63zze and M63zzf are DONE, the
  driver restarts with `--round 0 --feature e2e-front-end-screen`, so it may take up to 5 more fixes
  overnight; FR150's code-first rule applies to every one of them (mechanical, deterministic fixes
  or tool calls before prompt wording).
  Amended again 2026-11-08 (job-model trial before the check-library route) (
  owner in chat after the overnight loop made 5 code fixes and no run passed job 1's check-writing stage, and
  after being offered a fixed check library: "Okay before we do the check library let's use the quen model you suggested
  for writing the test checks to see if it gets any further if you run into the same models then lets go baxk to the
  library of check approach", then "Can we revert m63zzm for now and come back to it if we need to go down the library
  route"). The job model config is one model for every job step, so the trial runs the whole job (questions, proposals,
  step definitions, work) on `qwen3.6:35b-a3b` with `qwen3.8:27b` still the review model, on the TEST server only: its
  config is `~/.phone-models-trial/job-model.json`, reached through `~/.phone-models-trial/test-server.sh` (test-server.ts
  with `--real-home ~/.phone-models-trial`), given to the driver as `--test-server-cmd`. The real server's
  `~/.phone-models/job-model.json` is unchanged. M63zzm (FR159) is DEFERRED; its partial build stays on branch
  m63zzm-fixed-setup-checks. The trial is up to 3 runs of feature (a) with at most 2 loop fixes (driver `--round 3`). It
  succeeds if a run gets past check-writing into the work stage more often than under qwen3-coder-next (3 of 15 runs did,
  0 of the last 6); otherwise the check-library route is taken.
  Trial result 2026-11-08: the trial runs (Runs 17-19 of `.harness/evidence/e2e/run-table.md`) stalled in the same
  check pipeline, so the check-library route is taken as FR163-FR167 (the fixed check menu). The trial model continues with the menu:
  owner, 2026-11-08, via question in chat, answered "Keep the trial model", so the loop's restart (AC164) uses the trial
  wrapper and `qwen3.6:35b-a3b`, and the real server's `~/.phone-models` stays untouched.
  Amended again 2026-11-08 (owner, ~22:30Z, after M63zzx was DONE and the driver was restarted at 22:23Z with
  `--round 1 --feature e2e-front-end-screen --test-server-cmd "bash /Users/ryankenny/.phone-models-trial/test-server.sh"`:
  "Give it 10 runs I'm going to bed now so keep it as anonymous as possible till the morning"): the loop gets 10 runs
  overnight. The first driver gives 5 (rounds 1-5); if it ends on the round-limit stop, a watcher restarts the test
  server through the trial wrapper and the driver once more with the same arguments (`--round 1`), for 5 more. Any
  other stop is left as it is until the owner is back. FR150's code-first rule still applies to every fix.
  Amended again 2026-11-09 (owner, after the round-limit stop at 10:50Z following Run 30 / Round 5, run
  `2026-11-09T10-26-08-252Z-gyltly`, diagnosis in that folder (CSS import type declaration missing; split placed the
  App.tsx scenario on the CSS-only sub-task), answered via question in chat: "5 more tries (Recommended)"): the driver is
  restarted with `--round 0 --feature e2e-front-end-screen --test-server-cmd "bash
  /Users/ryankenny/.phone-models-trial/test-server.sh"`, so it re-runs feature (a) on the M63zzzf code and may take up to
  5 more fixes (round log labels restart at 1) before the round-limit stop. Trial model and FR150's code-first rule unchanged.
  Amended again 2026-11-10 (owner, after the round-limit stop at 04:05Z following Run 43 / Round 5, run
  `2026-11-10T03-49-27-072Z-vzcoje`, diagnosis in that folder (red-stage 'uses task file' check misses bare file names
  next to the test; no fix built), in chat: "Let's do another 5 loop"): the driver is restarted with `--round 0 --feature
  e2e-front-end-screen --test-server-cmd "bash /Users/ryankenny/.phone-models-trial/test-server.sh"`, so it re-runs
  feature (a) on the M63zzzt code and may take up to 5 more fixes (round log labels restart at 1) before the round-limit
  stop. Trial model and FR150's code-first rule unchanged.
  Amended again 2026-11-12 (owner, after the round-limit stop at 13:26Z following Run 67 / Round 10, run
  `2026-11-12T12-36-19-678Z-572c8x`, diagnosis in that folder (feature plan's tests-only job 2 can never get a failing-first
  check; proposed: turn down tests-only jobs in the feature plan, and end a job whose planned checks already pass as done), asked
  in chat, answer word for word: "Fix it, then 10 more runs"): that run's fix is planned and built, then the driver is restarted
  with `--round 0 --max-rounds 10 --start-at build --milestone <fix id> --feature e2e-word-count --test-server-cmd "bash
  /Users/ryankenny/.phone-models-trial/test-server.sh"`, so it may take up to 10 more runs (and their fixes) before the round-limit stop.
  Amended again 2026-11-14 (owner, after the round-limit stop at 17:47Z following Run 78 / Round 5, run
  `2026-11-14T16-55-37-230Z-1kpuy1`, diagnosis in that folder (FR200 scenarios-clash guard never fires because it ignores the
  worker's own check runs and drops its memory on re-lock after a split; upstream, job 1's React render check was swapped for a
  file-text check), asked in chat after both fixes were explained, answer word for word: "Fix, then 5 more runs (Recommended)"):
  that run's fix is planned with BOTH proposed fixes (the clash guard reads worker_command runs, acts within the attempt and keeps
  its memory across a same-shape re-lock; and the first screen-building job of a feature whose answers name a UI framework keeps at
  least one render-step scenario), built, then the driver is restarted with `--round 0 --max-rounds 5 --start-at build --milestone
  <fix id> --resume-run 2026-11-14T16-55-37-230Z-1kpuy1 --feature e2e-front-end-screen --test-server-cmd "bash
  /Users/ryankenny/.phone-models-trial/test-server.sh"`, so it may take up to 5 more runs (and their fixes) before the round-limit stop.
- [FR138] **Test features and the end condition** (added 2026-11-06, owner chose "Two or three
  different features" and "Auto passes, then 1 phone run (Recommended)"). There are three test
  features, each with its language, fixed request and fixed answers written in one file the
  owner can edit: (a) TypeScript, "Front end screen with a header a text input field and a submit
  button" (the M64 feature); (b) TypeScript, a small word-count tool with no screen (counts words
  in a text given to it, with tests); (c) TypeScript, a list screen where items can be added and
  removed. Rounds take the features in turn so each round runs one feature. The loop's end
  condition is all three features passing one after another on the same code commit. Then the
  owner does one final run on the phone (AC105), which still needs the owner's OK for the real
  server's restart.
- [FR139] **Impossible checks are removed at once** (added 2026-11-06, fix loop round 1, after
  run 2026-11-06T15-22-31-796Z-a5dmro on test feature (a) ran out of the 30-minute setup limit:
  the scenario review flagged a job-written dev-server check as untestable in all 4 reviews, the
  proposal was offered anyway with the objection, the step definitions failed on it 4 times and
  FR131's send-back started a second round; diagnosis at
  `.harness/evidence/e2e/2026-11-06T15-22-31-796Z-a5dmro/diagnosis.md`. Owner chose "Drop impossible
  checks (Recommended)", then "Remove it straight away (Recommended)", and agreed the write-up
  ("Yes, record it (Recommended)"); this is the agreement under FR137 step 4; amends FR66,
  FR78(A) and FR130). Whenever FR78(A)'s scenario review fails a proposal and a reason marked
  untestable (FR130's rule) names one of the job's own scenarios (not a feature check put in by
  code, FR125), code removes that scenario from the proposal at once, in that review and every
  later one. (1) If the review gave other reasons, the proposal goes back to the proposer as
  FR78(A) says with those reasons only, plus the list of removed scenarios and a line saying they
  must not be written again; FR78(A)'s 3 rewrites are unchanged. A rewrite that brings a removed
  scenario back (same name) has it removed again by code. (2) If every reason named a removed
  scenario, the rest of the proposal is treated as passing that review: it is offered to the owner
  without further rewrites and without FR78(A)'s objection. (3) Every proposal offered after a
  removal carries a short plain-words note listing each removed scenario and the reviewer's reason;
  the owner approves or rejects as usual (FR66), and a rejection's next proposal is reviewed as
  usual with the same rule. (4) Feature checks put in by code are never removed this way: a
  review failing one for FR130's rule goes to FR131's send-back as FR130 says, and if that
  send-back is already used they stay in the proposal and are offered with the objection as
  today. (5) If removal would leave the proposal with no scenarios, the job is *stuck* with a
  plain reason saying every check it proposed was judged impossible to test, naming them. The job
  record keeps each removal (scenario, reason, review number). Applies to every scenario
  proposal: a job's first, after an owner rejection, a FR131 rewrite and a re-plan's job.
- [FR140] **A slash written as a real slash in a step expression is caught early, with the reason**
  (added 2026-11-07, fix loop round 3, after run 2026-11-06T21-31-36-405Z-lk68ew on test feature
  (a) left job f80c1dc1 *stuck*: in the rewritten checks' round, 3 step-definition attempts passed
  the file checks and the review, then failed the red gate's dry run with 4 steps undefined - the
  4 feature lines holding `"src/main.tsx"`, whose definitions copied the path as literal text,
  where a Cucumber expression reads `/` as "or"; diagnosis at
  `.harness/evidence/e2e/2026-11-06T21-31-36-405Z-lk68ew/diagnosis.md`, its recommended fix.
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"); amends the
  M51za step-matching check). In plain words: the app's early check that every new feature line
  has a matching step definition no longer stands aside when a TypeScript step expression holds a
  slash used as if it were a real slash, and it tells the model why. (1) For a TypeScript
  expression that the check today skips only because it holds `/` (no `\`, `(` or `)`, braces
  balanced), the check reads each `/` as a literal slash. If that literal reading fits a new
  feature line exactly, that definition does not match the line (neither side of Cucumber's "or"
  can hold a slash), so the line is reported unmatched when no other definition matches it. If
  the literal reading fits no new line, the expression is treated as today (counted as matching
  every line; the red gate decides), so a real "or" such as `I have a cucumber/cuke` keeps working.
  (2) When at least one line is reported unmatched for this reason, the "Unmatched feature steps"
  message adds: "In a step expression / means 'or' and ( ) mark optional text. For quoted text
  such as "src/main.tsx", write {string} and take it as a string parameter, or write the slash as
  \/." (3) Unchanged: Python step definitions; expressions holding `\`, `(` or `)` (still left to
  the red gate); the red gate and its message; the 4 attempts and FR131's send-back.
- [FR141] **The loop drives itself** (added 2026-11-07; owner, after being handed a prompt to
  start FR137 step 4 by hand: "No ask me questions this is not a closed loop I wanted", then: "No,
  I asked for a close loop to improve the tool, this is a loop with me involved that just doesn't
  ask me questions at requirements roast I'm here doing the commands so you might as well ask me
  the questions if this isn't going to be a completely automated loop of test fix test fix".
  Choices: "Background on the Mac (Recommended)" (rejected: keep this window open); "Phone
  notification (Recommended)" (rejected: just leave a message here); "Automate first
  (Recommended)" (rejected: fix by hand now, automate after); write-up agreed "Yes, save it and
  build (Recommended)". Amends FR137.) (1) One command on the Mac starts the loop. A driver
  program then runs FR137's steps one after another with no one at the keyboard: run a test
  feature, diagnose a fail, write the fix as an amendment, plan it, build it, review it, restart
  the test server, run the next test. It keeps running with the owner's terminal window closed,
  and keeps the Mac awake while it runs. (2) Each step that needs judgement runs in its own fresh
  Claude session started by the driver, following the routine. That session may edit files, run
  commands and commit in this repository without asking. It never pushes, never merges into or
  commits on main, never restarts the owner's real server and sends it read-only requests only
  (FR134, FR136). (3) The driver stops at every stop FR137 lists, and also when one step fails to
  finish twice in a row (crash, no result or its time limit), so it never retries forever. (4)
  When it stops for any reason, or meets FR138's end condition, a short plain-words alert goes to
  the owner's phone: what happened, and what the owner is asked to decide, if anything. All other
  notes, including FR137's tell-the-owner-afterwards notes, go only to the round log. The final
  phone run and any restart of the real server still need the owner's OK, asked after the alert.
  (5) One command stops the loop at any time. The current step ends cleanly, and committed work
  and the round log are kept. (6) Each round uses several Claude sessions. FR137's 5-round limit
  is the cost cap. (7) It is built before any further loop round. Its first real job is FR140's
  waiting fix and the re-run of test feature (a). Made by Claude while writing (not shown to the
  owner): how the alert reaches the phone, settled at planning; if no alert can be sent from the
  background, the build stops and the owner is told; the driver's name, where it lives, and each
  step's time limit, settled at planning; a step with no judgement (starting a runner and waiting
  for it, restarting the test server) may be run by the driver itself.
  Amended 2026-11-07 (FR142): besides alerts at a stop or the end, the owner's phone also gets
  FR142's two information-only updates (a problem found, a fix planned). They never pause the loop.
- [FR142] **The driver's sessions are signed in, and the owner hears about each problem and its
  fix** (added 2026-11-07; owner, after M63zt's first real start stopped in 2 seconds because both
  build sessions returned "Not logged in · Please run /login": chose "plan a small fix so the
  helpers can find your existing login, tested, with no password or key written to any file,
  then start the loop again", then on the write-up: "I'd also like an update every time we find
  an issue with an overview of the issue and a notification and overview of the fix once it's
  planned", then "Yes, save it (Recommended)". Amends FR141 (4).) (1) Each Claude session the
  driver starts uses the owner's existing Claude sign-in on the Mac. The driver passes it only the
  extra settings of its own environment that the sign-in needs, not the whole environment. No
  password, key or token is written to any file, log, round log or commit. If the sign-in cannot
  be reached without saving a secret, the build stops and the owner is asked; it does not fall
  back to a saved token. (2) Before its first step, `start` runs one very short signed-in check
  session. If it is not signed in, the loop does not start: the terminal and the owner's phone
  say in plain words to sign in to Claude again. (3) If a step's session reports it is not signed
  in, or that the Claude plan's usage limit is reached, the loop stops at once, without the
  second try, and the phone alert says so plainly ("sign in to Claude again" or "out of usage",
  with the reset time if the session gave one). (4) When a test feature fails and its diagnosis
  is written, the phone gets an information-only update: a few plain sentences on what went wrong
  and the likely cause. (5) When the fix for it has been planned, the phone gets a second update:
  a few plain sentences on what will change and what it should solve. Neither update pauses the
  loop or asks a question; full detail stays in the round log. (6) After this is built, the
  driver is started for real again (FR141 (7)). Made by Claude while writing (not shown to the
  owner): which settings the sign-in needs is found at planning or build by testing; an update
  that fails to send is noted in the round log and does not stop the loop; a usage-limit stop
  does not resume by itself at the reset time.
- [FR143] **The step-definitions request shows how to run a project command from a step, typed**
  (added 2026-11-07, fix loop round 4, after run 2026-11-07T14-14-05-354Z-25uzzn on test feature (a) left job a90c3bc7
  *stuck*: its 4 step-definition attempts failed the file checks, 2 on lint and the last 2 on the
  strict typecheck, because a When step that runs `bun run build` loaded `child_process` with an
  untyped `require(...)` and its callback parameters had no types (TS7006); no step file existed
  in the project, so no pattern was sent; diagnosis at
  `.harness/evidence/e2e/2026-11-07T14-14-05-354Z-25uzzn/diagnosis.md`, its proposed fix. Agreement: FR137 standing OK
  (owner, 2026-11-06: "Fully on its own (Recommended)"); amends the M51c step-definitions
  request.) In plain words: when the model writes step definitions, the request now also shows
  it how a step runs one of the project's own commands in a way the strict typecheck accepts,
  and tells it not to build the feature inside a Given step. (1) The TypeScript part of the
  not-written-yet guidance adds a second rule with a short example for a When step that runs a
  project command: a typed, static `import { spawnSync } from "node:child_process";`, the command
  run once with `spawnSync("bun", ["run", "build"], { cwd: process.cwd(), encoding: "utf8" })`,
  and its exit code, stdout and stderr kept in a variable reset before each scenario, with the
  Then step asserting on what was kept. It says plainly: never use `require(...)` (the strict
  typecheck treats it as untyped), and give every callback parameter a type. (2) The Python part
  gets the matching rule and example (`subprocess.run([...], capture_output=True, text=True)`,
  return code and output kept on context). (3) Both languages add one sentence: Given steps must
  not create or write the project's source files (for example `src/...` or `index.html`); the
  code is written later, and a Given that writes it stops the scenario from failing on a Then.
  (4) Unchanged: the first rule and its example (dynamic import of new code), the file checks,
  the step-matching check, the red gate, the 4 attempts and FR131's send-back.

- [FR144] **The test runner answers package requests the way the owner would** (added 2026-11-07,
  fix loop round 5, after run 2026-11-07T14-58-24-832Z-h0kv01 on test feature (a) failed: job e2738316 waited for
  package (`npm react`), which the runner does not answer; diagnosis at `.harness/evidence/e2e/2026-11-07T14-58-24-832Z-h0kv01/diagnosis.md`, its
  proposed fix with the safer registry variant. Agreement: owner, 2026-11-07, in chat after the loop's 15:29 test-change stop: "Yes, normal source only (Recommended)" (the stand-in approves packages only from the usual public library store for that language, says no to anything else, and the two tests are updated to match), then on the full write-up "Yes, write it and plan it (Recommended)". This changes what existing tests
  check, so it went to the owner under FR137's stop for test-assertion changes; amends FR135 and
  AC133.) In plain words: the runner that plays the owner now answers a job's request to add a
  package, saying yes to the project language's normal registry and no to any other. App code is
  unchanged. (1) When a job is *waiting for you* for a package (`waiting_for` = `package`), the
  runner takes the newest entry in the job's package requests with no decision yet and answers it
  once through the phone's own route: `POST /v1/jobs/{id}/package/allow` when its registry is the
  project language's own (`npm` for a TypeScript project, `pypi` for a Python project), otherwise
  `POST /v1/jobs/{id}/package/refuse`. (2) Each request is answered at most once (a later request
  on the same job, for example `react-dom` after `react`, gets its own answer). (3) After a refusal
  the run carries on: the app tells the job to continue without the package, and the run passes or
  fails as FR135 says. (4) The runner's log and the run's report name each package asked for (registry,
  name, version, reason) and the answer given. (5) Any other wait the runner does not handle
  (for example `library_step`, `task_question`) still fails the run at once with today's reason.
  (6) The runner's allowed routes gain `package/allow` and `package/refuse`, which leave its
  never-used list; this is the only change to existing tests' assertions (the route lists in
  `server/scripts/e2e-runner-failures.test.ts` and `server/scripts/e2e-dry-run.test.ts`). The runner
  still never taps try again, re-plan, skip or stop, and never edits the project by hand.

- [FR145] **The driver's sessions run with the harness loaded, or the loop stops** (added 2026-11-07,
  after M63zw's build session recorded that `/harness:implement` was not installed in it and it
  followed the milestone steps from the record by hand (M63zr's pattern too). Cause found while
  writing: the owner starts Claude with `--plugin-dir /Users/ryankenny/Tools/AgenticCodingHarness`;
  the driver's headless sessions (server/scripts/e2e-driver-sessions.ts `sessionCommand`) pass no
  plugin folder. Agreement: owner, 2026-11-07, in chat: "I want this fixed"; on timing "Stop it now, fix first (Recommended)"; on a missing harness "Stop and message me (Recommended)"; on the full write-up "Yes, write it and build it (Recommended)". Amends FR141 and FR142; not a fix-loop round.) In plain words:
  every session the loop starts has the harness's own commands, the loop checks that before it
  starts and before every build or review, and if they are missing it stops and tells the owner
  instead of building by hand. (1) Every headless session the driver starts (diagnose, plan-fix,
  build, review, check) is given the harness plugin folder (`--plugin-dir <folder>`). The folder
  defaults to `/Users/ryankenny/Tools/AgenticCodingHarness`; a driver start option names another.
  (2) At start, before any step, the driver checks the folder holds the implement skill
  (`skills/implement/SKILL.md`) and its one-turn sign-in check session, run with the same folder,
  must also say it can see the `harness:implement` skill. If either fails the driver does not
  start the loop: it ends with its own stop kind and sends the owner a short plain-words phone
  alert saying the harness could not be found. (3) Before each build or review step the driver
  checks the folder again; if the skill file is gone it stops the same way. (4) The build and
  review session prompts say: if the `/harness:implement` skill is not available, do not follow
  its steps by hand; stop with the milestone BLOCKED and say the harness was not loaded. (5) No
  secret is written anywhere (FR142 unchanged); existing tests' assertions are unchanged.
  (6) Afterwards the loop is restarted at M63zx's build step as Round 5 (FR144).

- [FR146] **The early step-matching check no longer counts a step written with a slash as matching
  every line** (added 2026-11-07, fix loop round 4, after run 2026-11-07T19-36-53-905Z-0yexq1 on
  test feature (a) left job 0785f607 *stuck*: its 4th step-definition attempt left 5 new feature
  lines with no definition and wrote the 2 lines holding `"src/routes/+page.svelte"` as expressions
  with the slash copied in, yet the step-matching check returned nothing unmatched, because each
  slash expression still counted as matching every line it did not literally fit; the red gate's
  dry run then failed with 8 undefined steps on the last attempt; diagnosis at
  `.harness/evidence/e2e/2026-11-07T19-36-53-905Z-0yexq1/diagnosis.md`, its proposed fix (both
  parts). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"); plus,
  for the one existing-test assertion change, the owner in chat 2026-11-07 after the loop's 20:09
  test-change stop, word for word: "Yes, let it change that one line" (question recorded in
  `.harness/evidence/e2e/round-log.md` under Run 7). Amends FR140 (1) and (3).) In plain words: the
  app's early check that every new feature line has a matching step definition stops treating a
  step expression that holds a slash as a match for everything, so a reply that leaves lines out
  or copies a slash in is sent back with the list of missing lines and the reason while tries are
  left; and when the red gate itself finds undefined steps, the model is told the same way.
  (1) For a TypeScript expression the check skips only because it holds `/` (FR140's slash-only
  case): if its literal reading fits the line, it does not match that line (FR140 (1), unchanged).
  Otherwise the check reads it as Cucumber's "or" (each `/` splits the two words beside it into
  alternatives) and matches the line against that reading; if that reading cannot be built, the
  expression does not match the line. It is never counted as matching every line. Expressions
  holding `\`, `(` or `)`, regex literals, computed patterns and Python definitions are unchanged.
  (2) When the red gate's dry run reports undefined steps on an attempt, the feedback for the next
  attempt also holds the "Unmatched feature steps" list (the lines the dry run reports undefined)
  and, when a written definition holds a slash-only expression, FR140 (2)'s slash hint. (3) The
  only changed existing-test assertion is one line in `server/src/jobs/stepDefinitions.test.ts`
  (about line 228, in the test "falls back to silence for a regex literal, optional text,
  alternation or a computed pattern"): `expect(run(step, "typescript", [ts("a/b")])).toEqual([]);`
  now expects the line `Then something odd` reported unmatched, because "a/b" no longer matches it
  (owner OK above). Any other existing expect line changing is a FR137 stop. A real "or" such as
  `I have a cucumber/cuke` still matches `I have a cuke` (M63zr-AC2's test unchanged).
  (4) Unchanged: the 4 attempts, FR131's send-back, the review, the red gate's pass/fail rule.

- [FR147] **In the red stage a failing test is called a success and the worker is told to finish;
  the repeat guard ignores run timings** (added 2026-11-07, fix loop round 1 (FR137 as amended,
  labels restarted at 1), after run 2026-11-07T20-44-47-033Z-1ouptl on test feature
  e2e-front-end-screen stopped with job ccb172d3 waiting for a task_question the runner does not
  answer: in the red stage the worker wrote a correct failing test, but its unit-check run came
  back as a plain error turn with no red-stage note and it never sent `finish`, so it re-ran the
  same `bun test` eleven times and ran out of turns twice; the loop guards did not stop it because
  each result held a different timing figure; diagnosis at
  `.harness/evidence/e2e/2026-11-07T20-44-47-033Z-1ouptl/diagnosis.md`, its proposed fix parts 1
  and 2 (part 3, a test-path prompt note, is optional and is not part of this item). Agreement:
  FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)").) In plain words: when
  the worker is writing the first, failing test and runs it, the app now tells it that the failure
  is what is wanted and that it should send "finish" to move on to writing the code; and the app's
  repeat detector no longer treats two runs as different just because their timings differ, so a
  worker stuck repeating the same command is stopped after a few turns instead of using up all of
  them.
  (1) While a task attempt is in the red stage, when the worker's check action runs the unit tests
  (`check: "unit"`, or a `command` that runs the task's unit test command) and they exit non-zero,
  the feedback keeps the run's output and adds: "This is the red stage: the test failing now is
  what is wanted. Send {"action":"finish","summary"} to have the red stage checked and move on to
  the green stage, where you write the code." Such a turn is not counted as an error turn for the
  loop guards. The red-stage opening message gains one sentence: "When your test fails because the
  code is missing, send finish." The red check still runs only on `finish` (no automatic finish).
  (2) Before the loop guards compare turn results (the repeat pair and the same-error check), run
  timings are removed from the result text: bracketed millisecond or second figures such as
  `[0.41ms]`, `[25.00ms]`, `[1.20s]`, and `real/user/sys`-style figures such as `0m 0.010s`. The
  stored feedback sent to the model is unchanged; only the comparison ignores timings. Thresholds
  (4 repeats, 3 same errors, 3 no-action, 6 alternation) are unchanged.
  (3) Unchanged: the red check and its pass/fail rule, which files the red stage may edit, the
  green stage, turn caps, task splitting, task_question. Existing tests' assertions are unchanged;
  any existing expect line changing is a FR137 stop.

- [FR148] **Step definitions that check page markup accept every ordinary way of writing it, and the
  step-definition review fails checks that do not** (added 2026-11-07, fix loop round 2 (FR137 as
  amended, labels restarted at 1), after run 2026-11-07T21-17-04-272Z-vjzpxi on test feature
  e2e-front-end-screen stopped with job 72660f04 waiting for a task_question the runner does not
  answer: the worker wrote a correct `index.html`, but the frozen step definitions checked the HTML
  with regexes that accepted one exact layout only (the input's `id` before its `type`, and the
  text input nested inside its label), so a label linked by `for`/`id` to a sibling input with
  `type` before `id` failed; the step-definition reviewer passed those checks three times; diagnosis
  at `.harness/evidence/e2e/2026-11-07T21-17-04-272Z-vjzpxi/diagnosis.md`, its proposed fix.
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)").) In plain
  words: the model that writes the automatic checks is told that a check on a file's text or page
  markup must accept every normal way of writing what the step says (any order of settings on a
  tag, and for "a label tied to a text box" both a label wrapped around the box and a label pointing
  at the box by its id), and must not demand a layout the step's words do not name; and the model
  that reviews those checks is told to turn down a check that rejects a correct result its words
  allow, with a short example from this run.
  (1) The step-definition writer's system prompt (`server/src/jobs/stepDefinitions.ts`, "You write
  step definitions ...") gains a rule: a Then step that checks file text or markup must accept every
  ordinary way of writing what the step's words say - for example any attribute order, and for a
  label associated with an input both a label wrapping the input and a label whose `for` matches the
  input's `id` - and must not demand a layout the step's words do not name; for markup, prefer
  looking up tags and attributes over one long regex.
  (2) The step-definition review's system prompt (`server/src/jobs/jobs.ts`, "You review the step
  definitions ...") gains fail reason (5): "a Then step rejects a correct result its words allow
  (for example it depends on attribute order or accepts only one of several ordinary forms)".
  `STEP_DEFINITION_REVIEW_EXAMPLES` gains one short example built from this case, marked
  "expected verdict: fail" (the two existing pass examples and their wording are unchanged).
  (3) Unchanged: reasons (1)-(4) and their wording, the review's reply format and schema, the
  attempt count, the red gate, task splitting, task_question and the runner. Existing tests'
  assertions are unchanged; any existing expect line changing is a FR137 stop.
- [FR149] **Quoted values in a step are written as {string}, and the retry feedback says so**
  (added 2026-11-07, fix loop round 3 (FR137 step 4, labels restarted at 1 per FR137 as amended
  2026-11-07), after run 2026-11-07T21-49-11-479Z-fi9mfd on test feature e2e-front-end-screen
  stopped with job f356819d stuck: two approved Then steps held double-quoted values with a slash
  (`"@vitejs/plugin-react"`, `"/src/main.tsx"`, quoted on purpose by quoteSpecialWords in
  `server/src/jobs/scenarios.ts`); the step-definition writer pasted the quoted sentences into
  double-quoted strings (lint parse errors on three attempts), then dropped the quotes (the step
  matching check failed on the fourth and last attempt); it never wrote `{string}`; diagnosis at
  `.harness/evidence/e2e/2026-11-07T21-49-11-479Z-fi9mfd/diagnosis.md`, its proposed fix.
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)").) In plain
  words: the model that writes the automatic checks is told plainly that a value in quotes in a step
  must be written as a fill-in slot for text, never copied in with its quotes and never stripped of
  them, with a one-line example; and when its answer is turned down because a quoted sentence broke
  the code, or because it dropped the quotes, the reason it gets back says the same thing. The
  checks themselves are unchanged.
  (1) `stepDefinitionsRequest` (`server/src/jobs/stepDefinitions.ts`), for TypeScript and Python
  alike, whenever an approved step holds a double-quoted value, gains the rule: "Each double-quoted
  value in a feature step, such as \"@vitejs/plugin-react\" or \"/src/main.tsx\", must be written
  as {string} in the expression, with one string parameter per {string}. Never copy the quotes or
  the quoted text into the expression, and never remove them." plus a one-line example built from a
  quoted value holding a slash (for `Then index.html references "/src/main.tsx"`:
  `Then("index.html references {string}", (src: string) => ...)`, and the behave form for Python).
  It is placed so the user message stays the same on every attempt (the existing test that compares
  attempt 1 and attempt 2 user messages is unchanged).
  (2) When the step files fail the project's lint or typecheck (the `tidy` failure in
  `server/src/jobs/jobs.ts`, "failed the project's ...") and a step-definition call line
  (`Given(` / `When(` / `Then(` / `defineStep(`, or `@given` / `@when` / `@then` / `@step`) whose
  sentence holds a double-quoted value from an approved step sits on a line the output names, the
  same {string} hint is added to the retry feedback before the raw lint output.
  (3) In the step-matching failure ("Unmatched feature steps", `server/src/jobs/jobs.ts` near line
  1952), each unmatched line is also compared with the quotes taken out of the feature line against
  each written expression; when that matches, the message adds: "Your expression dropped the
  quotes; write {string} for each quoted value."
  (4) Unchanged: every check (lint, typecheck, step matching, parameter, trap, review, red gate),
  the attempt count, LITERAL_SLASH_HINT and when it fires, the scenario stage's quoting, task
  splitting and the runner. Existing tests' assertions are unchanged; any existing expect line
  changing is a FR137 stop.

- [FR150] **The fix loop prefers a code fix over new instructions, and the diagnosis says which kind it proposes**
  (added 2026-11-07, owner direction in chat after tonight's fix loop rounds 1-3 (FR146-FR149, M63zz, M63zza-M63zzc),
  which answered step-definition failures mostly with prompt hints and detection. Agreement: owner, 2026-11-07 in chat: "Every fix should be deterministic or mechanical where possible I'm also open to fine tuning model weights if this will improve performance, constantly turning the prompts is helpful but can cause regression"; fine-tuning then withdrawn: "Leave the model fine tuning for now as I'd like to easily upgrade models in the future when newer better ones become available" (no fine-tuning is planned); on timing, asked "The loop is building its third fix of the night... I'd like to make two code changes. First, the loop picks a code fix over new instructions whenever one exists. Second, the app writes the outline of each test step itself, so the model only fills in the middle. When should I do this?", answered "After this fix (Recommended)".) In plain words: when
  the loop works out why a test run failed, it must look first for a fix in the code that makes that kind of failure
  impossible or corrects it automatically, and only fall back to changing the wording given to a model when no such fix
  exists, saying why. The driver checks that the diagnosis says which kind of fix it proposes.
  (1) The diagnose session prompt (`diagnosePrompt` in `server/scripts/e2e-driver-sessions.ts`): the sentence "the proposed
  fix may then be a prompt or rule change" goes. In its place: prefer a deterministic code fix (the code generates,
  validates, auto-corrects or removes that kind of failure) over changing prompt or instruction wording; propose a
  prompt-only fix only when no mechanical fix exists, and then say under Proposed fix why a code fix is not possible.
  diagnosis.json gains two fields, asked for on their own line: `"fix_kind"`, one of "code", "prompt", "both", "none"
  ("none" exactly when fix_proposed is false), and `"why_not_code"`, a non-empty plain reason required when fix_kind is
  "prompt".
  (2) The driver's diagnose step (`diagnose` in `server/scripts/e2e-driver.ts`): diagnosis.json is valid only when
  fix_proposed is a boolean, fix_kind is one of the four values and agrees with fix_proposed (false with "none", true with
  "code", "prompt" or "both"), and, for "prompt", why_not_code is a string that is not empty once trimmed. Otherwise the step
  did not finish ("no result: diagnosis.json is not valid") and is retried by today's rule. A finished diagnose result
  carries the fix kind.
  (3) The plan-fix session prompt (`planFixPrompt`, same file): for fix_kind "code" or "both" the planned milestone makes the
  code change, and prompt or instruction wording may only accompany it; for "prompt" the requirements amendment quotes the
  diagnosis's reason why no code fix exists.
  (4) `.harness/e2e/routine.md` (2) steps 4-5 and (3) state the same rule and the new diagnosis.json shape.
  (5) Unchanged: fix_proposed, real_server_busy and phone_update and what they do, the retry rule, session limits, the other
  steps, fix-plan.json, the plan-fix stop rule and the round log format. Existing tests' assertions are unchanged. Existing
  driver tests that fake a diagnosis.json without fix_kind (`server/scripts/e2e-driver.test.ts`, about six fixture lines)
  need `"fix_kind":"code"` added to keep finishing: a fixture change with no expect line changed, made only with the owner's
  one class-level OK.
  Owner's class-level OK given 2026-11-07 in chat: "Yes, add it (Recommended)" (asked: about six existing tests feed the
  loop a pretend write-up with no fix-kind entry; add that one entry, no test's expected result changes).

- [FR151] **The app writes each new TypeScript step definition's outline itself; the model fills in only the body**
  (added 2026-11-07, owner direction in chat, after runs 2026-11-07T18-03-48-040Z-ye4s3b, 2026-11-07T19-36-53-905Z-0yexq1 and 2026-11-07T21-49-11-479Z-fi9mfd (their diagnosis.md under `.harness/evidence/e2e/`): the step-definition writer got the skeleton of the definitions
  wrong — `And(...)` calls (cucumber-js exports only Given, When and Then), quoted values copied in or stripped instead of
  `{string}`, a literal `/` in a Cucumber expression, steps left out. Agreement: owner, 2026-11-07 in chat: "Every fix should be deterministic or mechanical where possible I'm also open to fine tuning model weights if this will improve performance, constantly turning the prompts is helpful but can cause regression"; fine-tuning then withdrawn: "Leave the model fine tuning for now as I'd like to easily upgrade models in the future when newer better ones become available" (no fine-tuning is planned); on timing, asked "The loop is building its third fix of the night... I'd like to make two code changes. First, the loop picks a code fix over new instructions whenever one exists. Second, the app writes the outline of each test step itself, so the model only fills in the middle. When should I do this?", answered "After this fix (Recommended)"; on And/But steps, the owner suggested swapping And/But for the previous Given/When/Then and agreed it goes inside the outline change: "Perfect".) In plain words: for every new step a
  job has to define, the server works out the exact first line of its definition (which word it starts with, the sentence
  with a fill-in slot for each quoted value, special characters made safe) and gives those lines to the model, which only
  writes what goes inside.
  (1) A deterministic outline for each new TypeScript step the step-definitions request marks [new], built from the approved
  steps only: the call keyword is Given, When or Then — an And or But step takes the previous step's effective keyword (the
  step's recorded effective kind when it has one; otherwise the keyword of the step before it in the scenario, and Given if
  there is none); the expression is the step text with each double-quoted value replaced by `{string}`, and then `\`, `/`,
  `(` and `{` (other than in an inserted `{string}`) escaped with a backslash so the Cucumber expression matches its own line;
  numbers stay as literal text (no `{int}`/`{float}`); the callback has one typed parameter per `{string}` (`value1: string`,
  `value2: string`, ...); the expression is written as a double-quoted TypeScript string literal. Steps with the same
  outline get one outline; a step holding a `<placeholder>` gets none.
  (2) `stepDefinitionsRequest` (`server/src/jobs/stepDefinitions.ts`), for TypeScript, adds the outlines as a block saying
  to copy each line unchanged and write only the body. It depends only on the approved steps, so the user message is the
  same on every attempt (the existing attempt 1/2 comparison is unchanged). Python requests are unchanged.
  (3) `markedSteps` shows a new TypeScript step with its effective keyword, as it already does for Python (an And step after
  a Then is listed as "[new] Then ..."); a step already defined keeps its written keyword.
  (4) The step-matching failure ("Unmatched feature steps") adds, for each unmatched new TypeScript step, its outline line.
  (5) Unchanged: every check, the attempt count, LITERAL_SLASH_HINT, QUOTED_VALUE_HINT, DROPPED_QUOTES_HINT and when they
  fire, the reply format, Python, task splitting and the runner. Existing tests' assertions are unchanged; any existing
  expect line changing is a stop for the owner.

- [FR152] **The server corrects the step-definition skeleton before the checks, against the outlines**
  (added 2026-11-07, owner direction in chat, the mechanical half of the outline change; same runs as FR151. Agreement:
  owner, 2026-11-07 in chat: "Every fix should be deterministic or mechanical where possible I'm also open to fine tuning model weights if this will improve performance, constantly turning the prompts is helpful but can cause regression"; fine-tuning then withdrawn: "Leave the model fine tuning for now as I'd like to easily upgrade models in the future when newer better ones become available" (no fine-tuning is planned); on timing, asked "The loop is building its third fix of the night... I'd like to make two code changes. First, the loop picks a code fix over new instructions whenever one exists. Second, the app writes the outline of each test step itself, so the model only fills in the middle. When should I do this?", answered "After this fix (Recommended)"; on And/But steps, the owner suggested swapping And/But for the previous Given/When/Then and agreed it goes inside the outline change: "Perfect".) In plain words: when the model's step file still gets the first line of a definition wrong in one of tonight's
  known ways, the server puts the right line back itself instead of sending the work back, so those mistakes cannot use up
  the attempts.
  (1) Before the step files are written and checked (after `validateStepFiles`, in the step-definitions stage of
  `server/src/jobs/jobs.ts`), for TypeScript: a written `And(` or `But(` call is rewritten to the effective keyword of the
  new step it defines (its expression matches that step), else to the keyword of the nearest earlier Given/When/Then call in
  the file, else Given; the `@cucumber/cucumber` import line gains that name and drops And and But.
  (2) Also before the checks, for TypeScript: a written call whose first argument is, for a new step with an outline, (a) the
  step's text with its quotes copied in (escaped or not), (b) the step's text with its double quotes removed, or (c) the
  outline's expression without its escapes, gets the outline's expression instead; when the callback's parameter list is
  empty the outline's typed parameters are put in; a callback whose parameters do not fit is left as written and today's
  checks decide.
  (3) Every correction is recorded as a job event (`step_definitions_outline_repairs`, naming file, step and which kind),
  like the existing removed-redefinition events; the model's reply as stored and sent back is unchanged. A file that needs
  no correction is left byte for byte as written. The existing step-matching check (M51za, FR146) then runs unchanged as the
  check that every new step has a definition.
  (4) Unchanged: every check, the attempt count, the hints and when they fire, Python, the reply format and the runner.
  Existing tests' assertions are unchanged, except that part (2) makes the existing tests that feed a copied-quote or copied-
  slash reply and check that the step-matching feedback fires on attempt 1 (`server/src/http/jobsRedGate.test.ts`
  "M63zr-AC3" and "M63zz-AC2", and any other found when building) no longer see that feedback: changing their expect lines
  needs the owner's OK first, or part (2) is left out and only part (1) is built.
  Owner's OK given 2026-11-07 in chat: "Yes, auto-correct (Recommended)" (asked: the app corrects quote, "/" and And
  mistakes itself; the two existing tests that expect the first-try "/" warning are updated to expect the correction
  instead, each correction logged). It covers "M63zr-AC3" and "M63zz-AC2" only; any other existing expect line that
  part (2) would change is still a stop for the owner.


- [FR153] **A deterministic run table for the fix loop: one row per saved test run**
  (added 2026-11-07, owner direction in chat, in place of a monitoring tool such as Langfuse; no new software. Agreement: owner, 2026-11-07 in chat: asked "Instead of a monitoring tool like Langfuse, I suggested a small script that turns the saved test runs into a table: one row per run, showing which fix it had, how far it got and why it failed. It needs no new software. Should I add it after these changes?", answered "Yes, add it"; later: "Let's add the logging too before we kick the loop back off". FR150's standing rule (mechanical, deterministic code first) applies.)
  In plain words: a small script reads every saved test run and the round log and writes one table, one row per run,
  showing which fix the run was testing, how far it got and why it failed, so the owner can see the loop's history at a
  glance. The driver refreshes it after every run and every diagnosis.
  (1) A new script `server/scripts/e2e-run-table.ts` (Mac ops / e2e tooling, C9), runnable as
  `cd server && bun run scripts/e2e-run-table.ts` with `--evidence-dir` (default `.harness/evidence/e2e`), `--round-log`
  (default `.harness/evidence/e2e/round-log.md`) and `--out` (default `<evidence dir>/run-table.md`), exporting a pure
  builder (inputs: the evidence folder and round-log path; output: the table text) and a writer. It reads every run folder
  `<evidence dir>/<run id>/` whose name is a run id (`YYYY-MM-DDTHH-MM-SS-mmmZ-<suffix>`; `driver`, `dry-run`, `practice`,
  `stdout` and other names are skipped): report.md, feature.json, git-log.txt, diagnosis.json and diagnosis.md when present,
  jobs/*.json and runner.log; and the round log.
  (2) It writes `.harness/evidence/e2e/run-table.md`: a heading, a short summary (number of runs, passes, fails, and the
  most common stop stage with its count, ties broken by name), then one Markdown table row per run, oldest first (by run id),
  with: run id and start time; feature; Round (from the round log); code commit (short, from report.md, else the round
  log); the fix milestone(s) the run was testing (the milestone ids at the start of the "Fix milestone" field of the
  round-log entry just before this run's entry, before its first "(" or ","; empty for the first run or when none); the fix
  planned from this run (same rule on the run's own entry); result (PASS/FAIL from report.md); the stage it reached (the
  last stage under "How long each stage took" other than total) and where it stopped (report.md "Where it stopped", short);
  the failure reason (report.md "The server's reason", shortened to a fixed length); per job, in job file name order, the
  tries each step-definition/check stage used (count of step_definitions model calls and of step_file_checks,
  step_match_check and red_gate events); and the diagnosis's fix_kind when diagnosis.json has one.
  (3) A missing or malformed file gives an empty cell, never a crash; `|` and line breaks inside a cell are escaped so the
  table stays one line per run. The same inputs give byte-identical output (no clock, no machine-dependent text, stable
  order). Only the named fields are copied: no request bodies, model prompts, headers, tokens or secrets reach the table.
  (4) The driver (`server/scripts/e2e-driver.ts`) regenerates the table after every run step and after every diagnose step,
  finished or not; a table failure is written to driver.log as one line and never changes the step's result or stops the
  loop. If wiring it in would change any existing test's assertions, the wiring is left out, the routine runs the script
  instead, and the milestone says so.
  (5) `.harness/e2e/routine.md` gains one line naming the table and how it is made.
  (6) Unchanged: the runner, the run folders, the round log and its format, every driver step and stop rule, the phone
  alerts. Existing tests' assertions are unchanged. The owner's real server (127.0.0.1:7789) is not touched.

- [FR154] **The server corrects two mechanical import mistakes in TypeScript step files before the checks**
  (added 2026-11-08, fix loop round 1 (FR137 step 4), after run 2026-11-08T00-02-22-848Z-yqctm8 on test feature
  e2e-front-end-screen paused with job 67170a4c stuck: all four step-definition attempts were used up; attempt 1 lost to a
  raw line break inside a regex, attempts 2 and 3 to typecheck errors from `import { assert } from "node:assert/strict"`
  (TS2724, the module's assert is its default export) and a `Given(` call missing from the `@cucumber/cucumber` import
  (TS2304), so the step-definition review's fair feedback on attempt 4 came with no attempt left; diagnosis at
  `.harness/evidence/e2e/2026-11-08T00-02-22-848Z-yqctm8/diagnosis.md`, its proposed fix (fix_kind "code"). Agreement:
  FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)").) In plain words: when the model's step file imports the assert helper the wrong way, or calls a
  Given/When/Then/Before/After keyword it forgot to import, the server puts the import right itself before the checks run,
  so those small mistakes no longer use up the attempts and the model keeps its tries for the reviewer's feedback.
  (1) For TypeScript, before the step files are written and checked (in the step-definitions stage of
  `server/src/jobs/jobs.ts`, beside M63zzf's skeleton repair after `validateStepFiles`), an import line
  `import { assert[, <others>] } from "node:assert/strict"` (or from `"node:assert"`, either quote style, `assert` in any
  position of the list) is rewritten to `import assert from "node:assert/strict";` and, when other names were listed, a
  second line `import { <others> } from "node:assert/strict";`. An `import { assert as <alias> }` or a file that already
  has a default assert import is left as written.
  (2) For TypeScript, also before the checks: for each of Given, When, Then, Before, After called in the file (a call, not
  a property such as `x.Given(`) and not imported, the name is added to the file's first
  `import { ... } from "@cucumber/cucumber"` line; when the file has no such line, one is inserted at the top listing the
  missing names. Names already listed, And/But handling (FR152 (1)) and namespace imports are unchanged.
  (3) Every correction is recorded as a job event (as the removed-unused-import and outline-repair events are), naming the
  file and the correction; a file that needs neither correction is left byte for byte as written; the model's reply as
  stored and sent back is unchanged. The corrections apply whether or not the job has new steps.
  (4) Unchanged: every check, the attempt count, the hints and when they fire, the step-definition review, Python, the reply
  format and the runner. No automatic change is made for a raw line break inside a regex, nor for over-narrow regexes (the
  review already catches those). Existing tests' assertions are unchanged; any existing expect line changing is a FR137
  stop.

- [FR155] **A rewrite cannot bring back a starting step that already failed before the work, the same starting-step failure twice in a row ends the step-definition attempts early, and a step file reading a world value nothing sets is caught before the red gate**
  (added 2026-11-08, fix loop round 2 (FR137 step 4), after run 2026-11-08T00-54-34-640Z-2n0rkt on test feature
  e2e-front-end-screen paused with job f7c84f44 ("Add Vite + React toolchain") stuck at the red gate: its scenario's Given
  `the file vite.config.ts exists at the project root` asserts a file the job itself creates, so it fails before the work
  every time (`given_when_error`, "vite.config.ts does not exist"); the FR131 untestable send-back fired once, but the
  rewrite returned the same Given word for word and nothing compared it with the step that had failed; two more attempts
  were lost to a step file reading `this.projectRoot`, a world value nothing sets (`The "paths[0]" property must be of type
  string, got undefined`); diagnosis at `.harness/evidence/e2e/2026-11-08T00-54-34-640Z-2n0rkt/diagnosis.md`, its proposed
  fix parts 1-3 (fix_kind "code"). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)").)
  In plain words: when a check's starting step needs something the job is supposed to make, and that step has already
  failed before the work, the server no longer accepts a rewrite that brings the same step back; it sends it back with the
  reason. When the same starting step fails the same way twice in a row, the server stops spending attempts on the step
  file and goes straight to the send-back (or to stuck if that was already used). And a step file that reads a made-up
  world value is caught before the red gate with a plain reason, and the two common made-up project-folder forms are
  replaced by the real project folder.
  (1) Each red-gate `given_when_error` (a Given or When failing before any Then) whose error is not a code crash (not a
  TypeError, ReferenceError, SyntaxError or a Node argument-type error such as `ERR_INVALID_ARG_TYPE`; for example "does not
  exist" or an assertion failure) is recorded on the job: the step sentence and the error's first line. When the proposer
  replies during an untestable send-back (FR131) or in any later proposal round of the job, the proposal check in
  `server/src/jobs/jobs.ts` (beside the M51zq / M51zzp `same` / `earlier` repeat detection, ~line 3520-3600) treats a
  proposal as invalid when a scenario holds, as a Given or When, a step whose sentence (with its arguments filled in)
  equals a recorded one. It goes back to the proposer through the existing rejected-attempt path with the reason: `The
  step "<sentence>" failed before the work in the red gate (<error>). What the job creates cannot be a Given; check it in a
  Then step instead.` The attempt count and the rejected-attempt path are unchanged.
  (2) In the step-definition attempt loop of `server/src/jobs/jobs.ts`: when two red-gate runs in a row of the same
  proposal both end in `given_when_error` on the same step sentence with the same error first line, the remaining
  attempts are not spent: the job goes to the untestable send-back (`sendBackUntestable`) when it has not been used, else
  stuck with failing_check `red_gate` and a reason naming the step and saying it failed the same way twice before the
  work. Attempts that did not reach the red gate in between do not break "in a row". Python and TypeScript alike.
  (3) For TypeScript, a new step-trap check beside trap (3) in `server/src/jobs/stepTraps.ts`: a `this.<name>` read in a
  step that no step, hook or world constructor in the project's step files or the new files ever sets is a trap, with
  the reason `this.<name> is read but never set; use process.cwd() for the project folder`, sent back as other traps are.
  Before that check, in `server/src/jobs/importCorrections.ts` (beside the M63zzh corrections), the forms
  `this.projectRoot` and `this.parameters?.paths?.[0]` (and `this.parameters.paths[0]`), when nothing sets them, are
  rewritten to `process.cwd()`, each as one job event naming file and correction, the same way the M63zzh import
  corrections are; a file needing none is byte for byte unchanged; the stored reply is unchanged.
  (4) Unchanged: every other check, the attempt count, the hints, the reply formats, the runner, the FR131 single
  send-back limit. Existing tests' assertions are unchanged; any existing expect line changing is a FR137 stop (if
  building part (3)'s trap would change one, that trap is left out and recorded, and the auto-correction alone is kept).

- [FR156] **A "new" scenario that passes before the work on the last step-definition attempt is relabelled "keeps working" through the mislabel send-back instead of the job going stuck, and an approved "new" scenario that only expects the project's own typecheck, build or lint command to succeed is relabelled before any step code is written when that command already passes**
  (added 2026-11-08, fix loop round 3 (FR137 step 4), after run 2026-11-08T02-16-06-446Z-xf39d4 on test feature
  e2e-front-end-screen paused with job 450a6b80 ("Create React app with header, input, and submit button") stuck at the
  red gate (failing_check `red_gate`): its scenario "Project typechecks successfully with static layout" was labelled
  "new" but the untouched starter project already passes `tsc --noEmit`, so it can never fail before the work; attempts 1-3
  never reached the red gate (two typecheck failures, one step-definition review fail), and attempt 4, the last allowed,
  was the only red-gate run: the other new scenario failed properly and this one passed. The FR67 mislabel path needs the
  same sign on two red-gate runs in a row, which could not form, so the job went stuck on the attempt limit; diagnosis at
  `.harness/evidence/e2e/2026-11-08T02-16-06-446Z-xf39d4/diagnosis.md`, its proposed fix parts 1-2 (fix_kind "code"; no
  prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)").)
  In plain words: when a check that is supposed to describe new work already passes on the untouched project, the server
  now corrects its label itself instead of wasting the job. It does this on the last try, where it could not before, and,
  for the plain "the project's type check / build / lint passes" kind of check, already before any step code is written.
  (1) In the step-definition attempt loop of `server/src/jobs/jobs.ts` (beside the `lastSigns` mislabel streak, ~line
  1747-2160): when the red-gate run of the final attempt (`attempt === MAX_STEP_DEFINITION_ATTEMPTS`, not a rewrite) has
  mislabel signs that are all `new_passed`, has no `keeps_working_failed` sign, no non-crash `given_when_error` and no
  no-assertion finding, and every other "new" scenario failed properly, the job is not marked stuck and does not take the
  FR131 untestable send-back: it takes the existing FR67 mislabel send-back (`sendBackMislabelled`) for those scenarios,
  so they are settled as "keeps working" (`settledKeepsWorking` / `applySettledLabels`, with `SETTLED_LABEL_WHY` in the
  owner's note) and the job goes on. The send-back's reason says the scenario passed before the work on the last
  red-gate run (not "on 2 red-gate runs in a row"). It counts toward MAX_MISLABEL_SEND_BACKS; at the cap the job is stuck
  as today. A sign on an earlier attempt keeps today's two-in-a-row rule.
  (2) Before the step definitions are first requested for approved checks (not a rewrite), each "new" scenario whose When
  step runs the project's own typecheck, build or lint command (its sentence names typecheck / type check, build or lint)
  and whose Then steps only expect that command to succeed (succeeds, passes, exits with a success code, no errors) is
  checked by running that command (the project's `commands.typecheck`, `commands.build` or `commands.lint`) once on the
  untouched job worktree. When it already passes, the scenario's label is set to "keeps working" in the approved checks
  in code, with a job event naming the scenario and `SETTLED_LABEL_WHY` in the owner's note, and the job goes on. When
  relabelling would leave no "new" scenario, the job instead takes the mislabel send-back for it (within the cap). A
  command that fails, cannot run, or a project without that command leaves the label as approved. Python and TypeScript alike.
  (3) Unchanged: the two-in-a-row rule for earlier attempts, the attempt count, every check and hint, the reply formats,
  the runner, the FR131 single send-back limit and the mislabel send-back cap. Existing tests' assertions are unchanged;
  any existing expect line changing is a FR137 stop.

- [FR157] **A feature job's proposal is never rejected for a starting step the server put in itself from a saved feature check, and a "new" typecheck or lint scenario whose Givens name a project file that does not yet exist is not settled "keeps working" by running the command**
  (added 2026-11-08, fix loop round 4 (FR137 step 4), after run 2026-11-08T03-38-33-579Z-9omrmd on test feature
  e2e-front-end-screen paused with job ec20072c ("Create React entry point and static screen layout") stuck with "The model
  gave no usable scenario proposal in 3 attempts." Cause, two code paths working against each other: (a) the job had
  already used its FR131 untestable send-back, so the server put the saved feature checks into each reply word for word
  (FR125, `putInFeatureChecks`), and one of them held the When step `the contents of "src/main.tsx" are read`, which the
  red gate had recorded as failing before the work (`red_gate_given_errors`, FR155 (1)); the FR155 impossible-step check
  (`impossibleGiven`) looked at the whole merged proposal, so every reply was rejected for a step the model could not
  remove or edit, and all 3 proposal attempts were spent on the same rejection (the message also called the When a Given);
  (b) before that, the FR156 (2) up-front settling (`commandSettledCandidates` / `settleScenariosByCommand`) set
  "Project compiles with the static layout in place" to "keeps working" because `bun run typecheck` passed on the empty
  starter, though its Given "the project contains src/main.tsx and src/App.tsx" names files the job creates, so it could
  only fail before the work; that gave two keeps-working send-backs in a row and led into (a). Diagnosis at
  `.harness/evidence/e2e/2026-11-08T03-38-33-579Z-9omrmd/diagnosis.md`, its proposed fix parts 1-2 (fix_kind "code"; no prompt change). Agreement:
  FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)").)
  In plain words: the server stops blaming the model for a step the server itself put back in, and stops calling a
  "the project still compiles" check already passing when that check starts from files the job has not made yet.
  (1) In the scenario proposal loop of `server/src/jobs/jobs.ts` (~line 3686-3710), when the saved feature checks were put
  in by code (`putInFeatureChecks`, the untestable send-back not open), the FR155 impossible-step check runs only on the
  scenarios the model wrote (not on the put-in feature checks, which come first in the merged proposal). When a put-in
  feature check itself holds a recorded impossible Given or When step, the proposal attempts are not spent on it: if the
  job has not used its FR131 untestable send-back, that send-back is opened so the check can be rewritten (its reasons
  name the check and the step); otherwise the job is made stuck at once with a reason naming the feature check and its
  impossible step, instead of "no usable scenario proposal in 3 attempts". The rejection message for a model-written
  step says "Given" or "When" by the step's keyword.
  (2) In the FR156 (2) up-front settling, a candidate scenario is skipped (keeps its "new" label, no command run for it)
  when any of its Given steps names a quoted project file path (a quoted word holding a "/" or a file extension, for
  example "src/main.tsx") that does not exist in the untouched job worktree. Givens naming no file, or only files that
  exist, are settled as today.
  (3) Unchanged: the FR155 rule for model-written scenarios and for rewrites while the untestable send-back is open, the
  FR131 single send-back limit, the attempt counts, the mislabel cap, every other check and hint, the reply formats and
  the runner. Existing tests' assertions are unchanged; any existing expect line changing is a FR137 stop.

- [FR158] **The server doubles regex escapes that a string passed to `new RegExp(` would lose, widens the never-set world-value correction to folder-like names, and a step-definition retry after a failed lint or typecheck keeps a file that already passed instead of letting the rewrite break it**
  (added 2026-11-08, fix loop round 5 (FR137 step 4), after run 2026-11-08T04-42-14-864Z-yflmjz on test feature e2e-front-end-screen paused with
  job 21735ef0 ("Add Vite, React, and Tailwind dependencies and config") stuck with "step definitions failed their checks
  4 times; the last failure was the typecheck". Cause, three mechanical slips the server neither corrects nor guards:
  (a) round 1: the step `Then the file imports from {string}` built ``new RegExp(`import\s+.*?\s+from ...`)``; inside a
  template literal `\s` is just `s`, so the pattern could never match; the step-definition review named it four times and
  the model sent the same pattern back each time, so all 4 attempts and then the untestable send-back were spent;
  (b) round 2 attempt 1: both files read `this.featuresDir`, which nothing sets; FR155 (3)'s correction only rewrites
  `this.projectRoot` and `this.parameters?.paths?.[0]`, so trap (6) caught it but it cost an attempt;
  (c) round 2 attempt 4: the retry after a typecheck failure replaced every file, and `vite_config.ts`, which had passed the
  typecheck on attempt 3 and was not named in its errors, came back with an undeclared name (TS2304), so the job went stuck.
  Diagnosis at `.harness/evidence/e2e/2026-11-08T04-42-14-864Z-yflmjz/diagnosis.md`, its proposed fix parts 1-3 (fix_kind "code"; no prompt change). Agreement:
  FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)").)
  In plain words: the server itself fixes a pattern-writing slip that silently drops a character, treats any never-set
  folder value like the project folder, and on a retry keeps a file that was already fine instead of letting the model
  break it again.
  (1) A new correction in `server/src/jobs/importCorrections.ts`, run in the same place in `server/src/jobs/jobs.ts`
  (~line 1901-1910, after `correctStepFileImports` and `correctStepFileWorldValues`) for TypeScript step files only: where
  `new RegExp(` has a string or template literal as its first argument, each single-backslash escape in that literal that
  the language drops or turns into another character for a regex (`\s \S \d \D \w \W \b \B` and `\. \/ \( \) \[ \] \{ \} \+ \* \? \| \^ \-`)
  becomes a doubled backslash. Escapes that already mean something in a string are left as written (`\n \t \r \0 \\ \' \" \``,
  `\$`, line continuations, `\u`/`\x` escapes); an already-doubled escape, a `/regex/` literal, a non-literal first argument
  and any text outside that first argument are unchanged; a file with nothing to correct is the same object. One correction
  record per corrected file and literal, recorded with the other import corrections (kind `regex_escape_doubled`).
  (2) `correctStepFileWorldValues` also rewrites a read of `this.<name>` to `process.cwd()` when nothing among the step files
  and the project's existing step files sets `<name>` and the name looks like a folder: it ends in `Dir`, `Root`, `Path`,
  `Cwd`, `Folder` or `Directory` (case-insensitive; for example `featuresDir`, `projectDir`, `rootPath`), one record each as
  today. A name that is set anywhere, any other name, and Python files are unchanged; trap (6) stays the fallback for names
  this does not cover.
  (3) In the step-definitions attempt loop, when an attempt follows one whose lint or typecheck failed (`step_file_checks`),
  and this attempt's same check fails too, each file that passed the previous attempt's check (its path did not appear in
  that check's output), was changed by this answer, and is now named in the output is put back to the previous attempt's
  version; the checks are then run once more on the result and the attempt is judged on that run. A `step_file_kept_previous`
  event names each file put back. Files named in the previous errors, new files and unchanged files take the model's answer
  as today.
  (4) Unchanged: the attempt counts, the FR131 single send-back limit, the step-definition review, trap (6) and every other
  trap and check, the reply formats, the outline and import corrections, and the runner. Existing tests' assertions are
  unchanged; any existing expect line changing is a FR137 stop.
- [FR159] **A setup job (one the feature plan marks as only adding packages or setup files) gets fixed checks and fixed step definitions written by the server, always against the real project folder, so the model only does the work**
  Superseded 2026-11-08 by FR163-FR167 (the fixed check menu): not built; M63zzm stays DEFERRED and its partial build on
  branch m63zzm-fixed-setup-checks is a source for the menu's package, file and command steps.
  (added 2026-11-08, owner direction in chat after the overnight fix loop (FR137 rounds 1-5, FR154-FR158): 16 runs of test feature
  e2e-front-end-screen, 0 passes, every one stuck on job 1 ("Add React dependencies") while its checks were being set up
  (`.harness/evidence/e2e/run-table.md`). The last run, 2026-11-08T05-45-48-220Z-rnnozp (diagnosis
  `.harness/evidence/e2e/2026-11-08T05-45-48-220Z-rnnozp/diagnosis.md`): the job's feature checks ran `bun add` / `bun install`
  inside a scratch temp folder made in `Before`, so they passed before the work; the red gate settled them `keeps_working`;
  `putInFeatureChecks` (FR125/FR157) then put them into every later proposal and its name-only match silently dropped the
  model's better scenario, `applySettledLabels` forced the labels, and the job went stuck at `scenario_proposal`. Agreement:
  owner, 2026-11-08 in chat: asked "Overnight the loop made 5 code fixes, but the test still never got past its first job ("add the React packages"). Each run found a new small way to get stuck while setting up the checks for that job. I think more of the same won't get there. What next?", answered "Fixed checks for setup (Recommended)" (option text: "Jobs that only set things up (add packages, create the project) get the same built-in checks every time instead of model-invented ones. I plan it, it gets built and reviewed (about an hour), then the loop runs again with 5 tries."). FR150's standing rule (deterministic, mechanical fixes over prompt wording) applies.)
  In plain words: a job that only adds packages or creates setup files no longer asks the model to invent its checks. The
  server writes the same checks every time (each package is listed and installed, each file exists, the typecheck still
  passes), runs them against the real project, and the model only does the work.
  (1) Recognition rule. Each job item of the feature plan call (`featurePlanSchema` and `validateFeaturePlan` in
  `server/src/jobs/featurePlan.ts`; the plan job type in `server/src/jobs/featureStore.ts`) may carry two optional lists:
  `setup_packages` (npm package names, each matching the npm name pattern of `server/src/jobs/packageInstall.ts`, at most 12,
  no repeats) and `setup_files` (project-relative paths of files the job creates: no leading `/`, no `..` segment, no
  backslash, not under `features/`, at most 6, no repeats). A job is a setup job exactly when at least one of the two lists is
  non-empty. A list that breaks a rule refuses the plan with a reason naming the job number and the entry, and the plan is
  asked again as any refused plan is (FR103, 3 tries). An absent or empty list leaves the job as today, and the validated job
  then has no such key (so a plan without the lists validates to the same object as today). The plan instruction gains one
  sentence telling the model to put the packages and files of a job that only adds packages or setup/config files in these
  two lists (the instruction still does not contain the words "feature checks"). The re-plan call (FR106) is unchanged.
  (2) The checks. A new module `server/src/jobs/setupChecks.ts` builds, for a TypeScript project, from a job's setup lists and
  its working copy (the folder the red gate runs in), a proposal of up to four scenarios. Each scenario is included only when
  it has at least one Then step:
  (a) "The setup packages are listed in package.json" (label new): `Given the project folder has a package.json`, `When I
  read the project's package.json`, and one `Then package.json lists the package "<name>"` (under dependencies or
  devDependencies) per setup package not listed there yet;
  (b) "The setup packages are installed" (label new): the same Given, `When I look in the project's node_modules folder`, and
  one `Then the package "<name>" is installed` (`node_modules/<name>/package.json` exists) per setup package not installed yet;
  (c) "The setup files exist" (label new): the same Given, `When I look for the setup files`, and one `Then the file "<path>"
  exists` per setup file not present yet;
  (d) "The project's typecheck still passes" (label keeps_working): the same Given, `When I run the project command "<the
  project's typecheck command>"`, `Then the command succeeded`; included only when the project has a typecheck command and it
  exits 0 in the working copy when the checks are built (one run, with the step-file checks' time limit).
  The step definitions for these phrases are one fixed file, `features/steps/ken-setup.steps.ts`, whose content is a constant
  in `setupChecks.ts`: every path is resolved from `process.cwd()` (the working copy; no temp folder, no `mkdtemp`), the
  command step runs the given command there without a shell, each step has a 120 s time limit, and nothing installs or
  reaches the network. When that file already exists with exactly this content (an earlier setup job) it is used as it is;
  with any other content, when the working copy has no `package.json`, or when no scenario has a Then step (nothing is
  missing), the builder gives no proposal and says why.
  (3) The job flow. `startFeatureJob` (`server/src/jobs/featureJobs.ts`) carries the planned job's setup lists onto the job's
  feature record. In `server/src/jobs/jobs.ts`, when a setup job's checks are first chosen (`proposeScenarios`, after the FR132
  carried-checks branch) and (2) gives a proposal, the job takes it as its approved scenarios with no proposal call, no
  scenario review and no owner wait (queued the way the FR132 carried-checks path queues it), records a `setup_checks_used`
  event naming the scenarios, drops its model-written feature checks (`job.feature_checks`), and has the feature's saved
  checks for that plan job replaced by the server's through the existing feature-checks store update (`onFeatureChecksRewritten`
  / `replaceFeatureChecksOfJob`). In `writeAndProveChecks` the server writes the fixed step file instead of asking for step
  definitions (no `step_definitions` or `step_definition_review` call), runs the same step-file checks (lint, typecheck) and
  the red gate on it, and on a pass freezes and commits the checks as today and goes on to planning. Any failure there
  (the step-file checks, or the red gate, including a "new" check that passes before the work) makes the job stuck at once
  with that failure named as a failure of the server's setup checks: no model retry, no mislabel or untestable send-back, and
  no settled `keeps_working` label for a setup job. How this meets the feature checks (FR125/FR157): a setup job holds no
  model-written feature checks once its server checks are used, so `putInFeatureChecks` and `applySettledLabels` never run for
  it, and it can never be locked into checks that pass before the work, because every "new" setup check is built from
  something missing in the real project folder at the moment the checks are built.
  (4) Unchanged: non-setup jobs on every path (including `putInFeatureChecks`, `applySettledLabels`, the mislabel and
  untestable send-backs, FR125, FR131, FR157); a setup job for which (2) gives no proposal takes today's path, with a
  `setup_checks_not_used` event giving the reason; Python projects (the lists are accepted and kept, the job takes today's path;
  Python setup checks are a follow-up); the feature checks call (FR112), which may still write checks for a setup job that are
  then replaced as in (3); the work stage (tasks, package requests FR70, the file guard), the locked-check rewrite after the
  work, and the runner. Existing tests' assertions are unchanged; any existing expect line changing is a stop for the owner.
- [FR160] **The run table's "Stage reached" comes from where the run actually stopped, not from the last stage that finished**
  (added 2026-11-08, in the same owner chat as FR159, as a small reporting fix to the FR153 run table: every row of
  `.harness/evidence/e2e/run-table.md` shows "plan" in "Stage reached", even for runs that stopped while the jobs were
  running, because `lastStage` in `server/scripts/e2e-run-table.ts` takes the last entry of the report's "How long each stage
  took" list, which holds only stages that ended. Agreement: owner, 2026-11-08 in chat: asked "Overnight the loop made 5 code fixes, but the test still never got past its first job ("add the React packages"). Each run found a new small way to get stuck while setting up the checks for that job. I think more of the same won't get there. What next?", answered "Fixed checks for setup (Recommended)" (option text: "Jobs that only set things up (add packages, create the project) get the same built-in checks every time instead of model-invented ones. I plan it, it gets built and reviewed (about an hour), then the loop runs again with 5 tries."); this fix was raised with it in the same planning request.
  FR150's standing rule applies.)
  In plain words: the table says where each run got stuck, so a row stuck on a job says "jobs", not "plan".
  (1) `server/scripts/e2e-run-table.ts` takes the stage from the report's "Where it stopped" line as the runner writes it
  (`server/scripts/e2e-runner.ts`): "it did not stop early..." gives `done`, "while the jobs were running..." gives `jobs`,
  and "in the <name> stage..." gives `<name>`. Any other text, or no such line, gives today's value (the last stage in "How
  long each stage took"). The "Most common stop stage" summary line counts the same value.
  (2) Unchanged: every other column, the summary's other lines, the table layout, the command line, and the driver's refresh.
  Existing tests' assertions are unchanged; any existing expect line changing is a stop for the owner.
- [FR161] **The test runner answers a job's own questions with the suggested option** (added 2026-11-08, fix loop round 4
  (FR137 step 4) during the job-model trial: run 2026-11-08T07-38-26-452Z-z6mkfx, diagnosis
  `.harness/evidence/e2e/2026-11-08T07-38-26-452Z-z6mkfx/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change).
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies.)
  In plain words: when a job in a test run stops to ask the owner a few questions, the test runner picks the answer the job
  itself suggested, the way the owner most likely would, instead of failing the run; it says which answers it picked.
  (1) `tendJob` in `server/scripts/e2e-runner.ts` handles a job in `waiting_for_you` with `waiting_for` "answers": it posts
  `POST /v1/jobs/<id>/answers` once with `{ answers: [{ question: n, option: k }] }` for every question shown, where `k` is
  the first option marked `suggested: true`, or option 0 when none is. A set of answered rounds keyed by job id and question
  count makes sure a stale read never answers the same round twice.
  (2) Each answer is written to the runner log, and report.md gets a "Job questions" section listing per job each question and
  the option picked (or "- none"), the same way FR144's "Package requests" section is written.
  (3) Unchanged: every other `waiting_for` value (approval, package, and the ones the runner does not answer, such as
  library_step and task_question, which still fail the run with today's reason), the feature's question rounds
  (`chooseAnswers`), the server and the app (a feature job may still ask its own questions; skipping that step is a separate
  owner decision, not part of this item), and every prompt. Existing tests' assertions are unchanged; any existing expect
  line changing is a stop for the owner.
- [FR162] **A split task starts from the last commit, and allowing the React page packages also sets the TypeScript config for them** (added 2026-11-08, fix loop round 5
  (FR137 step 4) during the job-model trial: run 2026-11-08T08-00-05-876Z-w2iwb1, diagnosis
  `.harness/evidence/e2e/2026-11-08T08-00-05-876Z-w2iwb1/diagnosis.md`, its proposed fix parts 1 and 3 (fix_kind "code"; no
  prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies.)
  In plain words: when a coding step is split into smaller steps, the leftovers of the failed try are cleared first, so the
  first smaller step is not blamed for files it never touched; and when a job's request for the React page package is allowed
  in a TypeScript project, the server also switches on the project settings React pages need, so the type check can pass.
  (1) In the task ladder in `server/src/jobs/jobs.ts`, right after a usable split (`splitTask` returns sub-tasks and the plan is
  replaced, before `continue`), `resetJobWorktree(worktree)` runs, so every sub-task starts from the last commit; a skipped
  split is unchanged.
  (2) After an install the owner allowed (`installPackage`) succeeds for npm package `react-dom` in a TypeScript project whose
  worktree has a root `tsconfig.json` that parses as plain JSON, the server sets
  `compilerOptions.jsx` to `"react-jsx"` when it is missing, and adds `"DOM"` to `compilerOptions.lib` when `lib` is set and
  has no `dom` entry (case-insensitive); nothing else in the file changes and a value already set is kept. When the file
  changed, `tsconfig.json` joins that task's allowed manifest files for the file guard (as FR70's manifest files do), and a
  `tsconfig_set_for_react` event names what was set. A file that is missing or does not parse is left alone with a
  `tsconfig_not_set` event giving the reason.
  (3) Not in this item (each would change an existing test's assertions, so it needs the owner's word): the diagnosis's part 2
  (a `read` with no line range read as the whole file; `server/src/http/jobsWorkerActions.test.ts` expects "missing a field")
  and part 4 (the test runner answering a task question; `server/scripts/e2e-runner-package*.test.ts` expect task_question to
  fail the run with today's reason, kept by FR161 (3)).
  (4) Unchanged: the rest of the ladder (retry, fresh retry, locked-check send-back, task question), the split request and its
  checks, other packages and Python projects, the red and green checks, the runner, the app and every prompt. Existing
  tests' assertions are unchanged; any existing expect line changing is a stop for the owner.
- [FR163] **The fixed check menu: a TypeScript job's checks are picked from a server-owned menu of ready-made, tested steps, and the model only fills in their blanks** (added 2026-11-08, owner decision in chat after 19 runs of test feature e2e-front-end-screen with 0 passes, none reaching the work stage on job 1, nearly every one stuck in the model-written check pipeline (scenario proposal, step-definition writing, step-file lint/typecheck, step-definition review, red gate), a new edge case each time (`.harness/evidence/e2e/run-table.md`, `.harness/evidence/e2e/round-log.md` Runs 1-19, last diagnosis `.harness/evidence/e2e/2026-11-08T09-05-02-457Z-0rzj0n/diagnosis.md`: style-only lint rules in model-written step files), and after the job-model trial (FR137 amended 2026-11-08, `qwen3.6:35b-a3b`, branch trial-qwen36-job-model) hit the same wall, which by the owner's own rule meant "go back to the library approach". Agreement: owner, 2026-11-08 in chat: chose "Fixed menu of checks (Recommended)" (the server owns a library of ready-made, tested check steps; for each job the model only picks steps from that menu and fills in blanks in a strict format; the model never writes step-definition code again), then "Plan the fixed menu". FR150's standing rule (deterministic, mechanical fixes over prompt wording) applies; no fine-tuning.)
  In plain words: the app keeps its own box of ready-made checks, each one tested here. A job no longer asks the model to write
  check code. The model only picks checks from the box and fills in the blanks (which file, which text, which package), and the
  server checks every pick and blank by code before anything runs.
  (1) The menu. A new module `server/src/jobs/checkMenu.ts` holds the TypeScript menu as data: one entry per step with its
  keyword (Given, When or Then), its exact Cucumber expression (the phrase), one plain-words meaning, one filled-in example, and
  a type for each `{string}` blank. The step definitions for every entry are one fixed file kept in this repo outside the
  server's own typecheck (for example `server/check-menu/typescript/ken-menu.steps.ts`), copied into a job's working copy as
  `features/steps/ken-menu.steps.ts`. Rules for that file: it imports only `node:` modules and `@cucumber/cucumber` (the kit's
  own dev dependency), every path is resolved from `process.cwd()` (the job's working copy; no temp folder, no `mkdtemp`),
  nothing installs packages or reaches the network, each step has a 120 s limit, a When step never throws (it records what
  happened on the world and a later Then reports it), and a Then step fails only through `node:assert` with a message naming
  the step, its values and what was found. The menu is append-only: a phrase once shipped is never removed or changed in
  meaning, only new phrases are added, so checks frozen by earlier jobs keep matching. The first menu (this item) holds:
  Given `the project folder has a package.json`; When `I read the project's package.json`, `I look at the project files`,
  `I run the project command {string}`; Then `the file {string} exists`, `the file {string} does not exist`,
  `the file {string} contains {string}`, `the file {string} does not contain {string}`, `package.json lists the package {string}`
  (under dependencies or devDependencies), `the package {string} is installed` (`node_modules/<name>/package.json` exists),
  `package.json has the script {string}`, `the command succeeded` (exit 0), `the command failed` (exit not 0),
  `the command output contains {string}` (stdout and stderr). FR165 adds the page, JSON and function steps.
  (2) The blanks and their mechanical checks. Blank types: path (project-relative, no leading `/`, no `..` segment, no
  backslash, not under `features/` or `node_modules/` or `.git/`, at most 200 characters); package (the npm name pattern of
  `server/src/jobs/packageInstall.ts`); script (`/^[A-Za-z0-9:_-]{1,64}$/`); text (non-empty after trimming, at most 200
  characters, no line break); command (exactly one of the project's own unit, typecheck or lint commands, or `bun run <script>`
  with a script blank; never the scenarios command; run split on spaces without a shell). A blank that breaks its rule refuses
  the proposal with a reason naming the scenario, the step, the blank and the rule (for example: `Scenario "Packages added",
  step "Then the package {string} is installed": "../react" is not a package name; use the npm name, such as "react"`), and the
  proposal is asked again within today's attempt count (FR66/FR71).
  (3) Menu mode. `JobsOptions` gains `checkMenu?: boolean` (default off, as `featureChecks` and the other switched-on parts are),
  passed to `JobService` beside `scenarioReview`; FR164 turns it on in `main()`. With it on, a job in a project whose language
  has a menu (TypeScript here; Python from FR167) is a menu job. A menu job's proposal request lists every menu entry (phrase, meaning, example) and its schema (`proposalSchema`
  or a sibling) allows only `{"phrase", "args"}` steps whose phrase is a menu phrase or one of the project's existing library
  phrases (FR66), and no `new_step`; a project library phrase that matches a menu entry's example (or whose example the menu
  matches) is left out of the offered list, so no step can be ambiguous. A reply holding `new_step` or a phrase outside the
  list (a model that ignores the schema) is refused with the reason and the list's place in the request. The model writes no
  Gherkin text: the server renders the feature file from the picks (`renderFeature`). The proposal may carry an optional
  `not_checked` list (at most 5 short texts, at most 200 characters each): what the model wanted to check but no menu step
  fits; it is recorded as a `check_menu_gaps` event and changes nothing else. The scenario review (FR78 (A)) stays; its request
  says the checks can use only the menu steps listed, so it judges whether they check what the job builds, not how they are
  written. The FR156 command settling, FR131, FR132 and the owner's approval are unchanged.
  (4) No model-written step code. For a menu job `writeAndProveChecks` writes the feature file and, when
  `features/steps/ken-menu.steps.ts` is missing or differs from the server's copy, writes the server's copy; it makes no
  `step_definitions` call and no `step_definition_review` call, offers no library-step replacement (FR84), and runs none of the
  step-file tidy, lint and typecheck (FR79), outline repairs (FR152), import, world-value and escape corrections (FR154, FR158),
  step matching, parameter or trap checks for it: the menu file is proven by this repo's own tests (6). It then runs the red
  gate (`runRedGate`, with the menu file as the new step file when it was written by this job), and on a pass freezes and
  commits the checks as today (`hashChecks`, "ken-code: checks frozen") and goes on to planning.
  (5) The red gate on a menu job, decided by code. A "new" scenario that passes before the work is relabelled keeps_working by
  the server when at least one other "new" scenario failed properly at a Then (a `checks_relabelled` event naming it); a
  keeps_working scenario that failed at a Then with an assertion is relabelled "new" the same way; after a relabel the gate runs
  once more on the relabelled feature. Any other scenario-choice failure (every "new" scenario passes, or a keeps_working
  scenario fails at a Given or When) sends the checks back to the proposer through the existing mislabel send-back with the
  gate's reason, within `MAX_MISLABEL_SEND_BACKS`; at the cap the job is stuck naming the scenario and the reason. A failure that
  no pick can fix (a compile error, the project's typecheck failing before the work, a Given failing, an undefined, pending or
  ambiguous step, or a Then failing with an error that is not an assertion, which would be a menu defect) makes the job stuck at
  once naming it, with no model call. The locked-check rung of the task ladder (FR67/FR71 `sendBackLockedChecks`) is skipped for
  a menu job (there is no step code to rewrite); the ladder goes on to its next rung.
  (6) Every menu step has its own tests here: over a project made from the TypeScript kit, each Then fails at the Then with an
  assertion before what it checks is there and passes after, each When records rather than throws, the fixed file passes the
  kit's `bun run lint` and `bun run typecheck` with and without FR162's React settings, every menu phrase is defined exactly once
  in the file and every definition is a menu entry, and no two menu examples match each other's phrases.
  (7) Unchanged: Python projects until FR167 is built (a Python job then becomes a menu job); a project in a language with no
  menu, which takes today's path with a `check_menu_not_available` event; any job with `checkMenu` off; the work stage (tasks, red/green, package requests FR70, the file guard, FR162); the runner. Existing
  tests' assertions are unchanged; any existing expect line changing is a stop for the owner.
  FR159 (fixed checks for setup jobs, M63zzm, DEFERRED) is superseded by FR163-FR165: the menu's package, file and command steps
  cover a setup job's checks without the plan's `setup_packages` / `setup_files` lists, so FR159 is not built.
- [FR164] **The feature's own checks use the menu too, the menu is switched on in the real and test servers, and the dry run passes with it** (added 2026-11-08 with FR163, same owner decision and agreement; FR150's standing rule applies.)
  In plain words: the checks a feature plans for all its jobs are picked from the same box, so no job is handed a check that
  needs new check code; and the app is switched over to the box for real.
  (1) With `checkMenu` on and a project whose language has a menu, the feature plan call's `checks` (FR103), the feature checks call (FR112),
  its fix-up and rewrite calls, the re-plan call (FR106) and the per-job feature checks put into a job (FR125, FR157) use the
  menu exactly as FR163 (2)-(3) does: menu and non-clashing project library phrases only, no `new_step`, blanks checked by
  code, refusals asked again within today's tries. A saved feature check that holds a step outside the menu (saved before the
  switch) is not put into a menu job: it is dropped with a `feature_check_not_on_menu` event naming it.
  (2) `main()` in `server/src/index.ts` sets `checkMenu: true` in the jobs options, so the real server and the test server
  (FR134, which runs the same entry point) both use the menu.
  (3) The dry run's stubbed model (`server/scripts/e2e-stub-model.ts`) answers proposals, plan checks and feature checks with
  menu picks, so `bun run scripts/e2e-dry-run.ts` still gives one pass then the planted fail, with its tests' assertions
  unchanged.
  (4) Unchanged: FR107's feature check runs (the menu file is on the branch from the first job's frozen checks; before that a
  menu step is "not_yet_runnable" as today), the runner and every other part. Existing tests' assertions are
  unchanged; any existing expect line changing is a stop for the owner.
- [FR165] **The menu gains page, JSON and function checks, so a front-end screen and a small tool can be checked by what they show and return** (added 2026-11-08 with FR163, same owner decision and agreement; the step list is drawn from what the 19 runs' job checks actually asked for: about 56 of about 295 phrasings were "rendered" header, input, button or root checks, all but one written as a regex over source text, which reviewers kept calling implementation detail. FR150's standing rule applies.)
  In plain words: the box gets checks that draw a screen the way a browser would get it and look for its header, text box and
  button, checks that read settings files, and checks that call a function and look at its answer.
  (1) New menu entries (append-only, FR163 (1) rules): When `I render the component in {string}` (the file's default export)
  and `I render the component {string} in {string}` (a named export): the file is imported from the working copy and drawn
  with the project's own `react` and `react-dom/server` (`renderToStaticMarkup`), loaded by a non-literal import so the file
  needs no React types; When `I read the page {string}` (an HTML file such as `index.html`); Then `the page has an element
  {string}` (a tag name), `the page has an element {string} with the text {string}` (its text, tags removed and spaces
  collapsed, contains the value), `the page has an element {string} with the attribute {string} set to {string}` (attributes in
  any order and either quote), `the page contains the text {string}`; Then `the JSON file {string} has the key {string}` (a
  dotted path), `the JSON file {string} has {string} set to {string}` (the value as text), `the JSON file {string} has {string}
  including {string}` (an array holding the value); When `I call the function {string} in {string} with {string}` (one text
  argument) and `I call the function {string} in {string} with no arguments` (awaited when it returns a promise); Then `the result
  is {string}` (text form, JSON for objects), `the result contains {string}`, `the call failed with a message containing
  {string}`. A page or result Then with nothing rendered, read or called, or whose When recorded an error (a missing file, a
  missing export, React not installed, a parse error), fails at the Then by assertion naming that error. New blank types: tag
  (`/^[a-z][a-z0-9-]{0,31}$/`), attribute (`/^[A-Za-z_:][A-Za-z0-9_.:-]{0,63}$/`), key path (dot-separated names, at most 8),
  function name (an identifier).
  (2) Each new step has its own tests as FR163 (6), the render steps over a fixture React project (React and React DOM taken
  pinned at the mobile app's version, installed from the npm registry when not in the local cache: owner 2026-11-08, "We should allow downloads of new software that is needed"), including a component that imports a CSS file; JSON steps over plain-JSON files (a
  file that is not plain JSON fails by assertion saying so).
  (3) Not in this item: typing, clicking and submitting are FR166; starting the dev server and HTTP requests stay off the menu
  (FR166 (5)).
  (4) Unchanged: everything outside the menu file and its catalogue. Existing tests' assertions are unchanged; any existing
  expect line changing is a stop for the owner.
- [FR166] **The menu gains browser-like checks: open a screen, type into a field, click a button, then look at what the screen shows** (added 2026-11-08 with FR163; owner's answer in chat to whether running-app and browser checks could be left "not checked": "Add browser checks". FR150's standing rule applies.)
  In plain words: the box gets checks that open the screen in a pretend browser inside the project, type into the text box,
  press the button, and then look at what the screen shows, such as a message after submit.
  (1) The approach: a simulated browser, not a real one. The steps use happy-dom (`@happy-dom/global-registrator`, which gives
  the scenario a `window` and `document`) with the project's own `react`, `react-dom/client` and React's `act`, inside the
  project's scenario run. No browser is downloaded and nothing is started on a port. A real browser (Playwright/Chromium) is
  not needed for what the jobs check: React handles click, input, change and submit through events on the document, which
  happy-dom dispatches, and the checks look at the document afterwards; what a real browser adds (layout, CSS visibility,
  real navigation, a running dev server) is not checked (5).
  (2) Where it lives and how it is installed. happy-dom and its global registrator are pinned to one exact version (the one in
  the local bun cache when this is built; 20.12.0 is cached on 2026-11-08) in two places: as server devDependencies (for this
  repo's own tests; installing the server's packages also keeps that version in the local bun cache), and in the job project,
  where the server adds them as dev dependencies (`bun add --dev --exact`) the first time a menu job's approved checks use an
  open, type or click step and the project does not list them yet. That install runs before the red gate with the same rules
  as FR70's install (no shell, the step-file checks' time limit), is served from the local bun cache when the version is there,
  and its `package.json` and `bun.lock` changes go into the "ken-code: checks frozen" commit (they are not frozen checks; later
  tasks may still change those files as today). A failed install makes the job stuck at once naming it, with no model call.
  An `interaction_deps_added` event names what was added.
  (3) New menu entries (append-only, FR163 (1) rules): When `I open the component in {string}` (default export) and `I open the
  component {string} in {string}` (named export): the component is mounted with `createRoot` inside `act` in a fresh simulated
  page; When `I type {string} into {string}` (a CSS selector; the value is set with the element's native value setter and
  `input` and `change` events are dispatched, inside `act`); When `I click {string}` (a CSS selector) and `I click the button
  with the text {string}` (the first `button` or `input[type=submit]` whose text or value contains it): a click event inside
  `act`, so a submit button submits its form; Then `the field {string} has the value {string}`. After an open, type or click,
  the page Thens of FR165 (`the page has an element ...`, `... with the text ...`, `... with the attribute ...`, `the page
  contains the text ...`) read the simulated page's current markup. A When whose target is missing or whose code throws records
  the error and a later Then fails by assertion naming it. The simulated page is removed after each scenario. New blank type:
  selector (at most 200 characters, no line break, accepted by `document.querySelector`; a selector that does not parse is
  recorded as an error at the When).
  (4) Each new step has its own tests (FR163 (6) rules) over a fixture React project with a form: a header, a text input and a
  submit button that shows a message with the typed text on submit; before the component exists, and with the button doing
  nothing, each Then fails by assertion; after, typing and clicking pass `the page contains the text` with the message.
  (5) Still outside the menu (listed by a job in `not_checked`, FR163 (3), and covered by its tasks' unit tests): starting the
  dev server, HTTP requests and real network calls, layout and CSS visibility, page-to-page navigation, and a page's own
  `<script>` code (`I read the page` stays a static read).
  (6) Unchanged: everything outside the menu file, its catalogue and the dependency step in (2). Existing tests' assertions are
  unchanged; any existing expect line changing is a stop for the owner.
- [FR167] **Python projects get their own check menu with the same rules** (added 2026-11-08 with FR163; owner's answer in chat to when to build a Python menu: "Now, alongside". FR150's standing rule applies.)
  In plain words: Python projects get the same kind of box of ready-made checks, so no Python job asks the model to write check
  code either.
  (1) The app's Python check runner is behave (the kit's `uv run behave`, behave 1.3.3 in `kits/python/pyproject.toml`; the red
  gate's Python adapter `server/src/jobs/redGatePython.ts`); its step files are checked by pyright (strict) and ruff over
  `features/`. The Python menu is a second catalogue in `server/src/jobs/checkMenu.ts` and a fixed file copied as
  `features/steps/ken_menu_steps.py`, with FR163 (1)'s rules in Python form: only the standard library and `behave`
  imported, paths from the working directory, no temp folder, no installs, no network, 120 s per command, When steps never
  raise, Then steps fail only through `assert` with a message naming the step and its values, append-only.
  (2) Phrases are behave patterns with quoted named fields (for example `the file "{path}" exists`), registered under their own
  keyword (behave matches by keyword, M51e), so the proposal check uses the keyed library form. Entries: Given `the project
  folder has a pyproject.toml`; When `I read the project's pyproject.toml`, `I look at the project files`, `I run the project
  command "{command}"`, `I call the function "{name}" in "{path}" with "{value}"`, `I call the function "{name}" in "{path}" with
  no arguments` (the module loaded from its file; a coroutine is awaited); Then `the file "{path}" exists`, `... does not
  exist`, `... contains "{text}"`, `... does not contain "{text}"`, `pyproject.toml lists the package "{name}"` (under
  `project.dependencies` or a `dependency-groups` list, compared by normalised name before any version), `the package "{name}"
  is installed` (`importlib.metadata` in the project's environment), `the command succeeded`, `the command failed`, `the
  command output contains "{text}"`, `the JSON file "{path}" has the key "{key}"`, `the JSON file "{path}" has "{key}" set to
  "{value}"`, `the TOML file "{path}" has the key "{key}"`, `the TOML file "{path}" has "{key}" set to "{value}"` (`tomllib`),
  `the result is "{value}"`, `the result contains "{text}"`, `the call failed with a message containing "{text}"`. No page or
  browser steps (Python projects here have no front end).
  (3) Blanks are checked by code as FR163 (2), with Python rules: a package is a PEP 508 name; the command is exactly one of the
  project's own unit, typecheck or lint commands (`uv run pytest`, `uv run pyright`, `uv run ruff check`), never behave; a value
  may not hold a double quote (the field sits inside quotes in the step text).
  (4) With FR167 built, a job in a Python project is a menu job on every FR163-FR164 path (proposal, feature checks, the red-gate
  decisions by code, no step-definition call or review, no step-file checks); `check_menu_not_available` remains only for a
  language with no menu.
  (5) Each Python step has its own tests (FR163 (6) rules) over a project made from the Python kit: fails by assertion before,
  passes after, Whens record rather than raise, the file passes the kit's pyright and ruff, one definition per catalogue entry
  under its keyword, no example matching another entry.
  (6) Unchanged: the TypeScript menu, the runner, and the work stage for Python jobs. Existing tests' assertions are unchanged;
  any existing expect line changing is a stop for the owner.
- [FR168] **Every test run starts with no project left over from an earlier run of the same feature** (added 2026-11-08, fix
  loop round 1 (FR137 step 4) during the job-model trial: run 2026-11-08T19-58-40-104Z-bc9ly9, diagnosis
  `.harness/evidence/e2e/2026-11-08T19-58-40-104Z-bc9ly9/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change).
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies.)
  In plain words: the test loop makes a project with the test feature's own fixed name every time it runs it. The test server
  still held the project from an earlier run of the same feature, so it refused to make a new one and the run failed in its
  first 0.3 seconds, before any job or model call. Leftovers were only cleared after a fix had been built, not before every
  run. From now on the loop clears a leftover project (moving it aside, nothing deleted) before it starts the run, and if one
  ever still gets through, the report says plainly that it was a leftover and not an app failure.
  (1) The driver's run step (`steps.run` in `server/scripts/e2e-driver.ts`) reads the test home's `projects.json` (a new optional
  `StepsConfig` field, `testProjectsFile`; `main()` sets it to `testServerPaths(defaultTestHome()).projectsFile`, overridable with
  `--test-projects-file`). When that file lists a project whose name is the feature's name, the run step does what
  `restart(feature, true)` does before calling the runner: test server stop, status shows not running, `move-aside --project
  <feature>`, start, status shows running (one shared helper, not a copy). Any of those failing ends the step not finished with
  the reason, and the runner is not started. When the field is absent, the file is missing or unreadable, or no entry has the
  feature's name, the run step is exactly today's (status, then start only when not running), so the existing run-step tests'
  call lists stay as they are.
  (2) Back-stop in `server/scripts/e2e-runner.ts`: when `POST /v1/projects` answers 409 with error code `name_taken`, the
  failure reason keeps today's text ("POST /v1/projects was refused with 409: ...") and adds "a project with this name was left
  over from an earlier run; the test server was not cleared", in the runner's FAIL line, report.md's reason and summary.
  (3) Unchanged: `restart` and when the driver core calls it (the restart after a built fix still moves aside), the server's
  `createProject` (refusing a taken name is right), `test-server.ts`, the runner's other failures, the app and every prompt.
  Existing tests' assertions are unchanged; any existing expect line changing is a stop for the owner.
- [FR169] **A task the plan leaves with no unit test command runs the project's own unit tests instead of failing every try** (added
  2026-11-08, fix loop round 2 (FR137 step 4) during the job-model trial: run 2026-11-08T22-23-29-893Z-eejxrr, diagnosis
  `.harness/evidence/e2e/2026-11-08T22-23-29-893Z-eejxrr/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change).
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies.)
  In plain words: the plan for the second job gave its third task (making the style sheet) a blank unit test command. The
  plan check let that through, because the task only touched a style file. The task's checks then turned the blank command into
  a check that fails every time ("The unit command is empty.", exit 127). The model's style sheet was correct after its own lint
  fix, but no edit it could make would ever pass that check, so the job retried ten times, split, and stopped on a stalled-task
  question. From now on a blank unit test command in a task means "run the project's own unit tests", the same as the other
  tasks in that job ran.
  (1) `planChecks` in `server/src/jobs/taskChecks.ts`: when the task's `unit_test_command` is empty or only spaces, the `unit`
  check's argv is the project's own unit command (`unitTestArgv(commands.unit, commands)`, so a Python project's bare tool still
  gets `uv run`); otherwise it is today's `unitTestArgv(task.unit_test_command, commands)`. Every caller of `planChecks`
  (`runTaskChecks`' callers and the worker's run-a-check action in `workerActions.ts`) gets this with no change of its own.
  (2) Unchanged: `unitTestArgv` itself (an empty command still gives `[]`, as `taskChecks.test.ts:139` expects), plan
  validation in `taskPlan.ts` and the plan it returns (the diagnosis's backstop of filling the blank in at plan acceptance is
  not taken, because `taskPlan.test.ts:75` expects a blank command's plan to be returned exactly as given), the red and
  fail-first stages, the final checks, the allow-list, `runTaskChecks`' handling of an empty argv, and every prompt.
  Existing tests' assertions are unchanged; any existing expect line changing is a stop for the owner.
- [FR170] **A scenario the plan puts on two tasks with no file in common is checked only on the later one, so an earlier task is never gated on files it may not touch** (added
  2026-11-08, fix loop round 3 (FR137 step 4) during the job-model trial: run 2026-11-08T22-53-22-143Z-webw58, diagnosis
  `.harness/evidence/e2e/2026-11-08T22-53-22-143Z-webw58/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change), narrowed as below.
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies.)
  In plain words: the first job's plan put the scenario "Scaffold files exist and Tailwind is wired in" on both task 2 (which
  only makes `index.html`) and task 3 (which makes `src/main.tsx` and `src/App.tsx`). Plan validation allows one scenario on
  several tasks, and each task's checks run every scenario it lists as a pass/fail gate. So task 2 was checked for files only
  task 3 may write; its `index.html` was correct, but no try could ever pass, the split gave nothing usable and the job stopped
  on a task question the runner does not answer. From now on, when the plan names one scenario on more than one task, an earlier
  task that shares no file with a later task naming it does not run it; the later task does.
  (1) A pure function in `server/src/jobs/taskPlan.ts` (e.g. `gateSharedScenariosLate(tasks)`) returns the tasks with, for each
  scenario name, that name removed from task i's `scenarios` when some later task j (j > i) also lists it and tasks i and j have
  no file in common; it also returns the names it moved (task number, scenario). A task left with `scenarios: []` is fine
  (validation already allows it). Every approved scenario stays covered, because the last task that names it always keeps it.
  (2) `server/src/jobs/jobs.ts` applies it to the accepted plan before `job.plan` is saved (around line 2789) and to an accepted
  split plan before it is used (around line 3107-3120); when anything moved, it records one job event `plan_normalised` whose
  detail names each moved scenario and the task it now runs on. No event when nothing moved.
  (3) Unchanged: `validatePlan` and the plan it returns (its existing tests expect plans back exactly as given), `planChecks`, the
  final full scenarios run (still checks every scenario), plans already saved on existing jobs, and every prompt. Two tasks that
  share a file keep a shared scenario on both (this narrows the diagnosis's "last task only": `scripts/m51-live-jobs.test.ts`
  ~line 233 has two tasks on `src/greet.ts` both naming "Shout at Ann" and depends on task 1 being gated by it).
  Existing tests' assertions are unchanged; any existing expect line changing is a stop for the owner.
- [FR171] **A test file named name.test.<ext> or name.spec.<ext> for any JavaScript or TypeScript extension the server already treats as source (ts, tsx, js, jsx, mjs, cjs) counts as a test file** (added
  2026-11-09, fix loop round 4 (FR137 step 4) during the job-model trial: run 2026-11-08T23-43-21-112Z-g6w57k, diagnosis
  `.harness/evidence/e2e/2026-11-08T23-43-21-112Z-g6w57k/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change).
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies.)
  In plain words: the first job ("Create the TextInputForm React component") never got past planning. Its plan named task 1's
  test file `src/components/TextInputForm.test.tsx`, run by `bun test src/components/TextInputForm.test.tsx` - the normal name
  for a React component's test, which bun runs. But the server's test-file rule only knew `.test.ts`/`.spec.ts` and the Python
  names, so plan validation refused the correct plan three times, the job went stuck and the feature paused. From now on a
  `.test.tsx` (and `.js`, `.jsx`, `.mjs`, `.cjs`, and the `.spec.` forms) test file is a test file.
  (1) `isTestFile` in `server/src/jobs/taskGuards.ts` accepts a file name matching `\.(test|spec)\.(ts|tsx|js|jsx|mjs|cjs)$`, and
  keeps `test_*.py` and `*_test.py`; a name without `.test.`/`.spec.` (e.g. `X.tsx`, `a.ts`) is still not a test file. The
  JavaScript/TypeScript extension list is shared with `SOURCE_EXT` in `server/src/jobs/taskPlan.ts` (one exported list, or one
  derived from the other) so the two rules cannot drift apart.
  (2) The rejection text in `taskPlan.ts` (~line 181) names ".test.tsx" as an example as well, e.g. `Name a test file, such as
  "name.test.ts", "name.test.tsx" or "test_name.py".`; it still contains "not a test file".
  (3) Every other user of `isTestFile` (the skipped-test guard in `taskGuards.ts`, the fail-first check in `taskFailFirst.ts`,
  the test-only-task check in `taskPlan.ts`) gets the wider rule with no change of its own. Unchanged: every prompt, `SOURCE_EXT`'s
  members, and the rest of plan validation. Existing tests' assertions are unchanged (recon: `taskGuards.test.ts:112-113` and
  `taskPlan.test.ts:371` stay true under the wider rule); any existing expect line changing is a stop for the owner.
- [FR172] **A check can open a plain web page (an HTML file and the module scripts it loads) in the simulated page and then type, click and check it; a field can be checked for an empty value; an element can be checked by selector; and a menu step put under the wrong heading is moved, not refused** (added
  2026-11-09, fix loop round 5 (FR137 step 4) during the job-model trial: run 2026-11-09T00-10-08-343Z-z3fndd, diagnosis
  `.harness/evidence/e2e/2026-11-09T00-10-08-343Z-z3fndd/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change).
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies.)
  In plain words: job 3 ("Add the submit handler in TypeScript") of e2e-front-end-screen never got past writing its checks. The
  owner asked for behaviour of a plain TypeScript script with no framework (type into the box, press submit, the text appears,
  the box is cleared), but the only check-menu steps that can type and click start by opening a React component, so the model
  could only check words in the source, which the reviewer rightly refused. Small gaps also used up its tries: an empty field
  value is refused, "the element with this text" takes only a tag name (the model twice gave `#result`), and a When step listed
  under Given is refused although its group is fixed. From now on the menu covers a plain page, those gaps are closed, and the
  reviewer's "needs a browser" objection is set aside for scenarios made only of menu interaction steps.
  (1) **Open a plain page.** The TypeScript menu (`TYPESCRIPT_MENU`, `server/src/jobs/checkMenu.ts`) gains `When I open the page
  {string}` with a `path` blank, and `server/check-menu/typescript/ken-menu.steps.ts` gains its definition: it closes any
  simulated page, registers the project's happy-dom (the same way `openComponent` does, with the same plain errors when happy-dom
  is missing), refuses a missing file or a directory, puts the HTML file's head and body into the simulated document without
  running its scripts, then imports, in document order, each `<script type="module" src="...">` it names (a `src` starting with
  "/" is from the project folder, otherwise from the HTML file's folder; a `src` outside the project, or a missing file, is a
  plain error), each with a fresh query so a script runs again in every scenario; then it fires `DOMContentLoaded` on the document
  and `load` on the window, and records the page markup. Inline scripts and non-module scripts are not run (its meaning says so).
  After it, "I type", "I click", "I click the button with the text", "the field ... has the value" and the element checks work on
  it as they do after "I open the component". `usesInteractionSteps` (`server/src/jobs/interactionDeps.ts`) counts "I open the
  page" as an interaction step, so the happy-dom packages are added before the red gate.
  (2) **Empty field values.** "the field {string} has the value {string}" takes a new blank kind for its second blank that holds
  one line of at most 200 characters with no line break and may be empty (like the Python menu's `pyvalue`); the `text` blank
  itself is unchanged (still refuses empty and blank text).
  (3) **Element by selector.** The TypeScript menu gains `Then the element {string} has the text {string}` with blanks
  `selector`, `text`: on the opened simulated page, the first element the selector matches has the given text inside it (spaces
  collapsed); nothing opened, an unparsable selector or no match is a plain failure. "the page has an element {string} with the
  text {string}" keeps its `tag` blank unchanged.
  (4) **Misplaced menu steps are moved.** In `checkMenuProposal`, a menu step (an entry of the menu with a fixed keyword) listed
  under another group is moved to the end of its own group, keeping the order, when after all moves the scenario's given, when and
  then groups that had steps before still each have at least one; otherwise the proposal is refused with today's reason ("this is
  a X step, so it belongs in the X group, not Y"). Library phrases keep today's rule. An accepted proposal reports what was moved
  (only when something moved), and the job and feature-plan callers record one event naming each moved step.
  (5) **"Needs a browser" set aside for menu interaction scenarios.** In the job scenario review (FR78 (A)), a fail reason that is
  marked untestable, or whose text cites rule (7) and no other numbered rule, and names one of the job's own scenarios that holds
  at least one menu interaction step (open the page or component, type, click) and only menu steps, is set aside before FR139's
  removal and the pass/fail decision, with one event naming it; if no reason is left, the review passes.
  Unchanged: every prompt and rule text, the `text` and `tag` blanks, every existing menu entry's phrase and keyword, library
  phrase rules. Existing tests' assertions are unchanged (recon: `checkMenuProposal.test.ts:59-62` puts a Then step as the only
  Given step, so moving would empty Given and it is still refused naming the step; `checkMenuPythonProposal.test.ts:69-73` puts a
  Then step as the only When step, still refused with "belongs in the Then group"; `checkMenuProposal.test.ts:131` still refuses
  blank `text`); any existing expect line changing is a stop for the owner.
- [FR173] **A task is never told to put its test in the starter kit's placeholder file, and a task that adds a `.tsx` file while the project's TypeScript settings cannot compile one may change those settings** (added
  2026-11-09, fix loop round 2 (FR137 step 4) during the job-model trial: run 2026-11-09T01-27-32-233Z-1oypql, diagnosis
  `.harness/evidence/e2e/2026-11-09T01-27-32-233Z-1oypql/diagnosis.md`, its proposed fixes 1 and 2 (fix_kind "code"; no prompt
  change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies.)
  In plain words: job 1 ("Add Vite entry point") of e2e-front-end-screen stopped on an owner question the runner does not
  answer. Its one task wrote `index.html` and `src/main.tsx`, but the TypeScript kit's `tsconfig.json` has no `jsx` setting and
  no `DOM` lib, and the task could not change `tsconfig.json`, so the typecheck failed (TS17004, TS2584) whatever packages it
  added. The task was split, and both halves were given the kit's `kit-placeholder.test.ts` as their test file; the reset after
  the split emptied it again, the worker read its "not a test ... holds no tests" comment, wrote no test, and the red stage
  failed, which (with the ladder's inherited attempts) brought the question. From now on an accepted plan or split never points
  a task at the placeholder, and a task with a `.tsx` file may edit `tsconfig.json` when the settings cannot compile it.
  (1) **Own test file instead of the placeholder.** After a job plan or a split is accepted (where `gateSharedScenariosLate` runs
  today, `server/src/jobs/jobs.ts` ~line 2793 and ~line 3134), a source task whose `test_file` is `kit-placeholder.test.ts`
  (after stripping "./"; root of the project) gets a new test file beside its first file that is not a test file: for a
  `.ts`, `.tsx`, `.js`, `.jsx`, `.mjs` or `.cjs` file, the same name with `.test.` before the extension (`src/main.tsx` ->
  `src/main.test.tsx`); for any other file, the name without its extension plus `.test.ts` (`index.html` -> `index.test.ts`).
  The task's `unit_test_command` becomes `bun test <new file>`. One event `plan_test_file_set` names each changed task, the old
  and the new test file. A config-only task (`isConfigOnlyTask`) and a task with any other test file are unchanged.
  (2) **Settings file for the first `.tsx`.** In the same place, when the worktree's root `tsconfig.json` exists, parses as plain
  JSON and has no `compilerOptions.jsx`, or has a `compilerOptions.lib` list without "dom" (any case), every accepted task with a
  `.tsx` file among its files that does not already list `tsconfig.json` gets `tsconfig.json` added to its files (a config file,
  outside the file limit, which was already checked). One event `plan_tsconfig_added` names those tasks. A missing or
  unparsable `tsconfig.json`, or one that already has `jsx` and a lib with dom (or no lib), adds nothing.
  (3) Both are done after acceptance, not inside `validatePlan`, and use their own event kinds, not `plan_normalised`, so the
  tests that count `plan_normalised` events (`src/http/jobsPlanSharedScenario.test.ts:128,140,151`, whose kit project and
  `src/main.tsx` task would otherwise get a second event) are unchanged. Unchanged: every prompt, `validatePlan` and its rules,
  the file limit, the kit files, the ladder (diagnosis fix 3, optional, is not taken). Existing tests' assertions are unchanged
  (recon: no existing test names `kit-placeholder.test.ts` as a test file; `jobsPlanSharedScenario.test.ts` checks only
  scenarios and `plan_normalised` counts; `jobsPlanRedGreen.test.ts:110` is a Python plan); any existing expect line changing
  is a stop for the owner.
- [FR174] **A red stage whose test file crashed while loading, before any test ran, is sent back instead of accepted and locked, and a TypeScript test that uses `describe`, `it` or another bun:test name without importing it gets the missing name added to its import** (added
  2026-11-09, fix loop round 3 (FR137 step 4) during the job-model trial: run 2026-11-09T02-15-53-178Z-3xz2oe, diagnosis
  `.harness/evidence/e2e/2026-11-09T02-15-53-178Z-3xz2oe/diagnosis.md`, its proposed fix parts 1 and 2 (fix_kind "code"; no
  prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies.)
  In plain words: job 4f8ed6f5 of e2e-front-end-screen (task 1: `index.html`, test file `index.test.ts`, rule `red_green`)
  stopped on a task question the runner does not answer. In the red stage the worker wrote a test that imports only `test` and
  `expect` from `bun:test` and then calls `describe`; `bun test index.test.ts` crashed while loading the file
  (`# Unhandled error between tests` / `ReferenceError: describe is not defined` / `0 pass 1 fail 1 error`). `checkRedStage`
  (`server/src/jobs/taskRedGreen.ts`) counts any non-zero unit exit as a good red, so it accepted the crash and the job locked the
  test file (`job.protected_tests`, `server/src/jobs/jobs.ts` ~line 3480). No test could ever run, the green stage could not
  pass, the worker could not fix the locked file, the split kept the same test, and the ladder asked the question. From now on a
  test file that crashes on its own is sent back in the red stage (so it is not locked), and the common missing-import case is
  fixed by the server without a model turn.
  (1) **A crash on load is not a good red.** In `checkRedStage`, after the unit run exits non-zero and before `ok: true`, a pure
  helper reads the output and rejects the red stage when the test file broke on its own. For bun: the output has a
  `# Unhandled error between tests` block whose error line is a `ReferenceError`, `TypeError` or `SyntaxError`, and the summary
  shows ` 0 pass`. For pytest: `ERROR collecting` (or `error during collection`) with a `NameError` or `SyntaxError` (or
  `IndentationError`). Still a valid red (the code the task is meant to write does not exist yet): bun's
  `Cannot find module ...` and `SyntaxError: Export named '...' not found in module ...`, and pytest's `ModuleNotFoundError`
  and `ImportError`; a `TypeError` or `ReferenceError` raised inside a test (a `(fail)` line, not the between-tests block) is an
  ordinary failing test and stays a valid red. On rejection the result is `ok: false` with the unit run recorded, `output` set to
  the trimmed run output, and a plain reason naming the file and the error line, e.g. "Red stage: index.test.ts crashed before any
  test ran (ReferenceError: describe is not defined). Fix the test file so its tests run and fail on the missing code."; the
  existing rejection path then resets the worktree and records `check_failed`, so the file is not protected and the next attempt
  may fix it.
  (2) **The missing bun:test names are added.** In `checkRedStage`, after the changed-file checks and before the lint, when the
  test file is TypeScript or JavaScript (`.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, `.cjs`), has exactly one named import from
  `"bun:test"` (single or double quotes), and calls any of `describe`, `it`, `test`, `expect`, `beforeEach`, `afterEach`,
  `beforeAll`, `afterAll`, `mock`, `spyOn` (a call not preceded by `.` or a word character) that is neither in that import nor
  imported or declared elsewhere in the file, a pure helper adds those names to that import and the file is rewritten before
  the lint and the unit run. The result carries the added names, and `checkRed` in `jobs.ts` records one event
  `red_test_imports_added` naming the task, the file and the names. A file without a named `bun:test` import, or with nothing
  missing, is left byte-for-byte unchanged.
  (3) Unchanged: every prompt, the green stage, the ladder, the split, the protection of a test file after a good red, and the
  lint and typecheck rules. Existing tests' assertions are unchanged (recon 2026-11-09: every red/green test file fixture in
  `src/http/jobsRedGreen.test.ts`, `jobsRefactor.test.ts`, `jobsStages.test.ts`, `jobsFailFirst.test.ts`,
  `jobsSplitReset.test.ts`, `jobsRedGreenOldJob.test.ts` imports every bun:test name it uses and fails on an assertion or on a
  missing module (`MISSING_IMPORT_TEST`, `./shout.ts`), which stays a valid red); any existing expect line changing is a stop
  for the owner.
- [FR175] **A worker read that leaves out its line numbers reads the file from line 1 (still capped at 400 lines), and only the first sub-task of a split carries on the parent task's used-up retries, so every later sub-task starts with its own retries and no stale failure note** (added
  2026-11-09, fix loop round 3 (FR137 step 4) during the job-model trial: run 2026-11-09T03-04-11-833Z-6elirq, diagnosis
  `.harness/evidence/e2e/2026-11-09T03-04-11-833Z-6elirq/diagnosis.md`, its proposed fix parts 1 and 2 (fix_kind "code"; no
  prompt change). The loop's plan-fix step stopped because part 1 changes an existing test assertion. Owner's OK 2026-11-09, via the fix loop's question (Run 28): "Given that the 400-line cap stays exactly as it is, so the model can't get more text than it already can, should the loop rewrite that one check and build both parts of the fix?" Owner's answer, word for word: "Yes, both parts (Recommended)".
  Agreement: that OK plus FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies.)
  In plain words: job ca89142f of e2e-front-end-screen ("add a plain CSS file and style the screen") stopped on a task question
  the runner does not answer. Its only task failed three red attempts and was split into three sub-tasks. Sub-task 1 passed and
  was committed. Sub-task 2 (no test file, single flow) opened with the parent's stale red-stage failure in its prompt, and the
  model answered three times `{"action":"read","path":"src/App.test.tsx"}` with no line numbers; `parseWorkerAction` rejected
  each as "missing a field", the `no_action` loop guard (`LOOP_NO_ACTION = 3`, `server/src/jobs/loopGuards.ts`) ended the
  attempt, and because sub-task 2 had inherited the parent's ladder (`attempts: 3`, `split: true`) its first failure counted as
  attempt 4 and went straight to the owner question.
  (1) **A read with missing line numbers is accepted.** In `parseWorkerAction` (`server/src/jobs/workerTurn.ts`, case `"read"`),
  a read with a string `path` and `start_line` and/or `end_line` absent (`undefined`) is accepted: a missing `start_line` is 1;
  a missing `end_line` is `start_line + MAX_READ_LINES - 1` (`MAX_READ_LINES = 400`, `server/src/jobs/workerActions.ts`). A
  field that is present but not an integer (e.g. `"start_line":"1"`, `null`) is still rejected as before. `readRange` (`server/src/jobs/workerActions.ts`) changes in one way only (owner OK 2026-11-09, after the M63zzze build blocked on the note clause, asked "The fix stopped over a mistake in its own write-up ... What should happen?" (option "Add the note to every read": show the note whenever a file goes past the lines shown, for every read; some existing checks may need updating), answer word for word "Add the note to every read"): whenever the shown range ends before the file does (`end < total`, after the existing clamp and 400-line cap), the reply ends with the note `(Stopped at line ${end} of ${total}; ask for the next range to read more.)`, for every read, explicit or defaulted; a read that reaches the last line has no note. The old capped-only note text is replaced by this one (it still contains "Stopped at"). The clamp and the 400-line cap are unchanged. An existing test assertion whose expected read reply differs only by this added note may be updated (same OK), each listed in Evidence. The
  400-line cap does not change, so the model cannot get more text in one read than it already can. The usage text (`USAGE`) and
  the action schema are unchanged.
  (2) **Only the first sub-task inherits the ladder.** In the split branch of `climbLadder` (`server/src/jobs/jobs.ts`,
  `for (const sub of into) ctx.ladders.set(sub, { ...ladder })`), `into[0]` gets the copy `{ ...ladder }` as now (its first run
  is the parent's next attempt), and every later sub-task gets a fresh ladder `{ attempts: 0, split: true, asked: false,
  failure: null, checked: null, checkedAttempt: null, chosen: null }` (`split: true` so a sub-task is never split again). A
  later sub-task therefore starts with no "The previous attempt failed" note and climbs its own retry, fresh-retry and question
  rungs, under the same per-task attempt cap (`MAX_TASK_ATTEMPTS`), job time budget and same-scenario rule as any task.
  (3) Unchanged: every prompt, the 400-line cap, `readRange` apart from the note in (1), the loop guards, the ladder's rungs and cap, the split itself, the
  first sub-task's inherited ladder, the FR162 reset and protected-test filter after a split. Existing tests' assertions are
  unchanged except: (a) the owner-approved one: the `rejected` table entry "a read without line numbers" in
  `server/src/http/jobsWorkerActions.test.ts` (~line 168, expecting "missing a field") is removed and replaced by a test that a
  read with only `path` succeeds and returns the file's lines starting at line 1; (b) owner OK 2026-11-09, asked "Is the second one OK too?" (a second, lower-level check of the same
  old behaviour), answer word for word "Yes, both (Recommended)": the entry
  `'{"action":"read","path":"a"}'` in the `bad` list of `server/src/jobs/workerActions.test.ts` (~line 30, "parseWorkerAction"
  rejects) checks the same old behaviour and is moved out of that list (the wrong-type read
  `'{"action":"read","path":"a","start_line":"1","end_line":2}'` stays in it). Tests may also change only their made-up model
  answers with assertions unchanged (owner's standing class-level OK), each edit listed in Evidence. Any other existing expect
  line changing is a stop for the owner.
- [FR176] **A task that changes the project's package list without updating the lockfile has the lockfile brought up to date and committed with it (or is sent back if that fails), and a job whose finished branch still has a stale lockfile goes stuck itself, so a hand-edited package list can never stall the next job** (added
  2026-11-09, fix loop round 5 (FR137 steps 3 and 4) during the job-model trial: run 2026-11-09T09-27-37-643Z-5qru72, diagnosis
  `.harness/evidence/e2e/2026-11-09T09-27-37-643Z-5qru72/diagnosis.md`, its proposed fix parts 1 and 2 (fix_kind "code"; no prompt change).
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies.)
  In plain words: in run 2026-11-09T09-27-37-643Z-5qru72 of e2e-front-end-screen, job 1 (8a3eaaa7) had `package.json` as a task file, and the
  worker added react, react-dom, vite and @vitejs/plugin-react by editing the manifest by hand (task 1 commit ef1a843, no package
  request, `bun.lock` untouched). The file guard (`guardAndCommit`, `server/src/jobs/jobs.ts`) only checks which files changed,
  and the task's checks only read `package.json`, so the job reached `ready_for_sign_off`. Job 2 (7f64b023) went `stuck` 0.1 s
  after approval: `createJobWorktree` (`server/src/jobs/worktree.ts`) runs `bun install --frozen-lockfile` on the feature branch,
  and bun stopped with "lockfile had changes, but lockfile is frozen".
  (1) **Lockfile brought up to date at commit time.** In `guardAndCommit`, after the guard and fail-first pass and before the
  commit: when the changed files include the manifest (`package.json` for TypeScript, `pyproject.toml` for Python), the task made
  no allowed install (`manifestFiles` empty), the lockfile (`bun.lock` / `uv.lock`) is not among the changed files, and the
  manifest's dependency sections differ from the worktree's HEAD (TypeScript: `dependencies`, `devDependencies`,
  `optionalDependencies`, `peerDependencies`; Python: `[project].dependencies`, `[project].optional-dependencies`,
  `[dependency-groups]`), the server runs the frozen check in the job worktree (`bun install --frozen-lockfile`; Python
  `uv lock --check`) through the job's install runner (`limits.installRunner ?? runInstall`, time limit
  `limits.installTimeoutMs ?? INSTALL_TIMEOUT_MS`). If it passes, the commit goes on as now. If it fails, the server runs the sync
  (`bun install`; Python `uv lock` then `uv sync`); when that succeeds the lockfile is added to the paths committed with the task.
  When the sync fails or times out, the task is rejected like any failed check: nothing is committed, a `check_failed` event
  carries the first output line, and the worker's next attempt sees the install output. Each run is recorded in `job.checks` as
  check `lockfile_sync` with its command, exit status and output. Downloads from the normal registry are allowed (owner
  2026-11-08).
  (2) **Backstop before hand-off.** Just before a job is marked `ready_for_sign_off`, when the job branch's diff from its
  `base_commit` changes the manifest's dependency sections (as in (1)) and does not change the lockfile, the server runs the
  same frozen check on the job worktree's tip. If it fails, *this* job goes `stuck` with that output (the existing `stuck`
  path), so a stale lockfile never reaches the feature branch.
  (3) Unchanged: every prompt, the package request path (`installCommand`/`runInstall`, FR70), the file guard's rules,
  `createJobWorktree`'s frozen install, interaction-deps install (FR166), the task's checks. A task or job whose dependency
  sections did not change, or whose lockfile changed alongside, runs no extra command. Existing tests' assertions are unchanged
  (the fake install runners in `server/src/http/jobsPackages.test.ts` and `server/src/http/jobsInteractionDeps.test.ts` write
  `bun.lock` with the manifest, so their recorded install lists stay the same); tests may change only their made-up model
  answers with assertions unchanged (owner's standing class-level OK), each edit listed in Evidence. Any other existing expect
  line changing is a stop for the owner.
- [FR177] **A scenario placed on a task that cannot reach a file it names is moved to the later task that lists that file, or, when no task lists it, the file is added to the task, so no task is gated on a file it may not write** (added
  2026-11-09, fix loop round 1 (FR137 steps 3 and 4) during the job-model trial: run 2026-11-09T10-53-16-590Z-el70k7, diagnosis
  `.harness/evidence/e2e/2026-11-09T10-53-16-590Z-el70k7/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change).
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies.)
  In plain words: in run 2026-11-09T10-53-16-590Z-el70k7 of e2e-front-end-screen, job 24ce62b3's accepted plan gave task 1
  (`files: [index.html, src/main.tsx, tsconfig.json]`) the scenarios "App renders a page header with a title" and "Entry point and
  App component files exist", both of which name `src/App.tsx`; only task 2 listed `src/App.tsx`. The worker's write of
  `src/App.tsx` was refused by the file guard, the scenarios check failed three times ("found no such file"), both split attempts
  were invalid, and the job stopped on a `task_question`. The plan checks after acceptance (`validatePlan`,
  `gateSharedScenariosLate`, `fixPlaceholderAndTsconfig`) never compare a scenario's file paths with the files its task, or an
  earlier one, may write.
  (1) **File paths a scenario names.** A pure helper collects the quoted project file paths in *every* step of a scenario
  (Given, When and Then), with the same detection as `givenFilePaths` (`server/src/jobs/settledCommandScenarios.ts`): a quoted
  word with no spaces and no `://` holding a `/` or a file extension, and for a library-phrase step its arguments.
  `givenFilePaths` itself is unchanged.
  (2) **Reachable.** A path is reachable for task N when it is in task N's `files`, in the `files` of an earlier task, or already
  exists in the job worktree (paths compared with a leading `./` stripped).
  (3) **Moved to the later task.** When a scenario on task N names a path that is not reachable and a later task lists it, the
  scenario is removed from task N and added to the last later task listing such a path (if not already there); one
  `plan_normalised` event records the moves, one clause each, e.g. `Scenario "..." moved from task 1 to task 2 (it needs
  src/App.tsx)`.
  (4) **Added to the task.** When no task lists an unreachable path, the path is added to task N's `files` instead, and one
  `plan_files_added` event records it (like `plan_tsconfig_added`).
  (5) **Where it runs.** On both plan-accept paths of `server/src/jobs/jobs.ts` (the job plan and the split sub-tasks), after
  `gateSharedScenariosLate` and before `fixPlaceholderAndTsconfig`, using the approved scenarios' steps
  (`job.approved_scenarios.proposal.scenarios`, matched by name). A plan where every path is reachable is unchanged and records
  no event.
  (6) Unchanged: every prompt, `validatePlan`, `gateSharedScenariosLate`, the file guard, `givenFilePaths` and the scenarios
  check. Existing tests' assertions are unchanged; tests may change only their made-up model answers with assertions unchanged
  (owner's standing class-level OK), each edit listed in Evidence. Any other existing expect line changing is a stop for the owner.
- [FR178] **A source task whose plan leaves out its test file, names a file that is not a test, or gives a test command that names no test file gets the test file and command filled in by the server, so the plan is accepted instead of being sent back** (added
  2026-11-09, fix loop round 1 (FR137 steps 3 and 4) during the job-model trial: run 2026-11-09T11-43-15-317Z-eufiln, diagnosis
  `.harness/evidence/e2e/2026-11-09T11-43-15-317Z-eufiln/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). The loop's plan-fix step stopped because the fix
  changes what an existing test checks (server/src/http/jobsPlanRedGreen.test.ts, 'a source task without test_file is re-planned with the reason'). Owner's OK 2026-11-09, via the fix loop's question (Run 32), word for word (line breaks joined): "The loop stopped and is asking for your OK. The model keeps leaving one small task without a test file, so the plan gets turned down three times and the job stops. The proposed fix has the server fill in the missing test name itself and write down that it did. One existing test checks the old behaviour ("turn it down and ask again"), so that test would need updating to check the new behaviour instead. Changing what a test checks needs your OK. Your options: A. Yes, and then pause (my recommendation). The fix gets built. Then I stop the loop and plan points 1–3 before more hour-long runs. That's roughly a day of building, with no new runs during it. B. Yes, and keep the loop going. Same fix, and the runs carry on overnight finding one hole each, as now. C. Yes, and give a standing OK for this kind of test change from now on (point 4), so the loop stops less often. This can be combined with A or B. D. No. The loop stays stopped until a different fix is found." Owner's answer, word for word: "A".
  Agreement: that OK plus FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. Option A also means: once this milestone is built and reviewed, the fix loop pauses (no new run of the test feature), and the owner's points 1-3 are planned before any more runs; neither is done by this milestone.)
  In plain words: in run 2026-11-09T11-43-15-317Z-eufiln of e2e-front-end-screen, job 8325a1f9 ("Set up React app entry point") never got past
  planning. Its red/green plan was rejected three times (`plan_rejected` attempts 1-3) and the job went `stuck` ("The plan was
  rejected 3 times: Task 2 has no test_file ..."): attempts 1 and 3 gave task 2 (`src/main.tsx`) `test_file: ""` and
  `unit_test_command: ""`, and task 1 the bare command `bun test` naming no test file; attempt 2 gave the frozen check's step file
  `features/steps/ken-menu.steps.ts` as `test_file`, which is not a test file. Every one of these is fully determined by the task's
  files, but the server sends it back to the model instead of filling it in before `validatePlan` runs.
  (1) **Test file filled in.** Only for a job with `task_rule: "red_green"`, on the parsed plan reply and before `validatePlan`
  (`server/src/jobs/taskPlan.ts`), for each well-formed task that is not config-only (`isConfigOnlyTask`): when its `test_file`
  is absent, empty, outside the project (`pathInsideWorktree` false) or not a test file (`isTestFile` false), it is replaced by a
  test file named after the task's first non-test file: for a JavaScript/TypeScript file the same folder and base name with
  `.test` before the extension (`src/main.tsx` -> `src/main.test.tsx`, the naming `setPlaceholderTestFiles` already uses in
  `server/src/jobs/taskPlanPlaceholder.ts`); for a Python file `tests/test_<base>.py` (`src/kit/farewell.py` ->
  `tests/test_farewell.py`). When the task has no non-test file, or the derived name is one of the task's own `files`, the task
  is left unchanged.
  (2) **Test command filled in.** Then, for each such task whose `unit_test_command` (split into words) does not run its
  `test_file` (`unitTestFilesInCommand`): when (1) replaced the test file and the command names the old one, that word is swapped
  for the new test file; when the command names no test file at all, the test file is appended (`bun test` ->
  `bun test src/main.test.tsx`), and an empty command becomes the project's first allowed unit test command
  (`allowedUnitTestCommands`, as `unitCommandRules` lists it) followed by the test file. A command that names a different test
  file is left unchanged. The allow-list check (`checkUnitCommand`) still runs on the filled command inside `validatePlan`.
  (3) **Recorded.** When the filled plan is accepted, one `plan_test_file_added` event records the changes, one clause per task,
  e.g. `task 2: test_file src/main.test.tsx, command bun test src/main.test.tsx` (like `plan_files_added`). A plan needing no
  change records no event; a reply that is not JSON, or a task that is not well formed, is left to `validatePlan` as today.
  (4) **Where it runs.** On both plan-accept paths of `server/src/jobs/jobs.ts`: the job plan (`validatePlan` ~line 2819) and the
  split re-plan (~line 3166), before `validatePlan`; the steps after acceptance (`gateSharedScenariosLate`,
  `placeScenariosByFiles`, `fixPlaceholderAndTsconfig`) are unchanged and run on the filled plan. A job without
  `task_rule: "red_green"` is unchanged.
  (5) Unchanged: every prompt, `validatePlan` itself and its reasons (a plan the fill could not repair is rejected exactly as
  today), the plan schema, the allow-list, `MAX_PLAN_ATTEMPTS`, config-only tasks, a task whose command names a different test
  file, a `test_file` also listed in the task's files. Existing tests' assertions are unchanged except the owner-approved one:
  in `server/src/http/jobsPlanRedGreen.test.ts`, the test 'a source task without test_file is re-planned with the reason' (~line 115), which today expects the first plan call to be `invalid` with "Task 1" and
  "test_file" in its detail and a second plan request carrying "Your previous plan was rejected", is changed to check the new
  behaviour: the same plan (a Python source task `src/kit/farewell.py` with no `test_file` and `uv run pytest
  tests/test_farewell.py`) is accepted on the first plan call (outcome `ok`, one plan request, no `plan_rejected`), the accepted
  task's `test_file` is `tests/test_farewell.py` and its command `uv run pytest tests/test_farewell.py`, and one
  `plan_test_file_added` event names task 1 and `tests/test_farewell.py`; its name, its second scripted reply and the file's
  doc comment are updated to match. The direct `validatePlan` tests (`server/src/jobs/taskPlan.test.ts`,
  `server/src/jobs/taskGuardsTestFileExt.test.ts`) keep their assertions, since `validatePlan` does not change. Tests may also
  change only their made-up model answers with assertions unchanged (owner's standing class-level OK), each edit listed in
  Evidence. Any other existing expect line changing is a stop for the owner.

- [FR179] **Every plan and split reply the job model has really written is kept as a replay set; a fast test replays them all through the server's plan checks, reports how many are accepted, and fails when a reply accepted before is now rejected** (added
  2026-11-09, owner's requirements round after the fix loop paused under FR178 option A. Agreement: owner's answers 2026-11-09, word for word, recorded in Decisions / Clarifications under this date (question "Should that score be allowed to block a build?", answer "Block if it gets worse (Recommended)"; confirmation of the whole round, answer "Yes"). Built before FR180 so FR180's effect is measured.)
  In plain words: the fix loop has found one plan-form hole per hour-long run. The 32 runs to 2026-11-09 saved 51 real
  plan-type replies (36 `plan`, 15 `split`; 26 rejected at the time) in `.harness/evidence/e2e/<run>/jobs/<job>.json` `model_calls`.
  Replaying them takes seconds and shows many holes at once, and stops a fix from silently breaking a reply that used to pass.
  (1) **Replay set.** A committed fixture set under `server/` holds, per saved `plan` / `split` model call: the run id, job id,
  step, the reply text, and the context the server's plan path needs to judge it (task rule, approved scenarios, the allowed
  unit commands, which project files existed, and for a split the parent task), taken from the job record and its run folder.
  Where a saved run lacks part of that context, the fixture says which part, and the replay reports that reply as "context
  incomplete" (counted separately, never as accepted or rejected) instead of guessing.
  (2) **Replay test.** A fast test (seconds, no model, no network, no real worktree) feeds each reply through the same code the
  plan-accept paths in `server/src/jobs/jobs.ts` use: parse, every server fill/normalise step, then `validatePlan`. It prints a
  score ("accepted N of M, K context incomplete") and, for each rejected reply, the first rejection reason.
  (3) **Gate: no reply gets worse.** A committed list names the replies accepted today. The test fails when a listed reply is
  now rejected. A reply newly accepted is added to the list by the milestone that made it pass (the list only grows). Plan-code
  milestones and the fix loop's build and review sessions run the replay test as one of their focused tests.
  (4) **Growing set.** After each fix-loop run, the e2e driver adds that run's new `plan` / `split` replies to the fixture set,
  committed with the run's other loop files; new replies start outside the accepted list.
  (5) **Scope.** Plan-form checks only: it does not judge whether the work after a plan goes well (real runs still do that), and
  it does not replay worker, proposal or step-definition replies. The baseline score is recorded before FR180 is built.

- [FR180] **The job model's plan says only each task's goal, files and checks; the server works out each task's test file, test command, the settings and lock files a task needs, and which task each check sits on, recording each thing it fills in** (added
  2026-11-09, same requirements round as FR179. Agreement: owner's answers 2026-11-09, word for word, recorded in Decisions / Clarifications under this date (group test OK: "One OK for the group (Recommended)"; backup plan: "Stop as today"; confirmation: "Yes").)
  In plain words: M63zzz-M63zzzh each taught the server to repair one more plan field after the model got it wrong
  (`gateSharedScenariosLate`, `placeScenariosByFiles`, `fixPlaceholderAndTsconfig`, the FR176 lockfile sync,
  `fillRedGreenTestFiles`). This removes the derivable fields from what the model is asked for, so the server owns them every
  time instead of patching them case by case.
  (1) **Smaller form.** The plan and split schemas sent to the job model, and their prompt text, ask per task only for `goal`,
  `files` and `scenarios`. `unit_test_command` and `test_file` are no longer asked for. A reply that still carries them (older
  replies, the FR179 set) is accepted; a supplied value the server can use as-is (a valid, in-project test file for the task) may
  be kept, anything else is replaced by the derived value.
  (2) **Derived by the server, before `validatePlan`, on both plan-accept paths (job plan and split re-plan):** each source
  task's test file (FR178 naming), its unit test command (the project's allowed unit runner plus that test file; for a job
  without the red/green rule, the project's own unit command as FR169), the settings file a task needs (FR173), lockfile
  handling (FR176, unchanged), and the placement of each check on the task that can reach its files (FR170, FR177). One shared
  step does all of this, replacing the separate after-acceptance fix-ups where they overlap; behaviour they already give is kept.
  (3) **Recorded.** Each fill is recorded as a job event naming the task and what was filled, as `plan_test_file_added` and
  `plan_files_added` do today.
  (4) **Still strict.** `validatePlan` runs after the derivation, as strict as now. A plan it still rejects goes back to the
  model as today; after `MAX_PLAN_ATTEMPTS` bad plans the job goes `stuck` as today (no server-written backup plan: owner chose
  "Stop as today").
  (5) **Tests.** Under the owner's group OK: an existing test whose assertions check that a plan with a derivable field missing
  or wrong is turned down / re-planned may be changed to check that the field is filled in and the fill recorded. Every such test
  is listed in the milestone (file, test name, old and new expect) before building. Any other assertion change is a stop for the
  owner. Tests may change made-up model answers with assertions unchanged (standing class-level OK).
  (6) **Measured.** The FR179 replay score is recorded before and after; no reply in the accepted list may be rejected, and the
  score is expected to rise. Model-agnostic: no model-specific prompt wording.
  (7) **Afterwards.** Once FR179 and FR180 are built and reviewed, the fix loop restarts on the same trial job model wrapper
  with round 0 (5 tries), and the owner is told the replay score before and after.

- [FR181] **A red-stage test that never uses the task's code, or whose every check compares fixed values, is turned down before it is locked; bun:test names imported from the wrong package are moved to the bun:test import; and a red test that fails only because a bun:test name is broken counts as a crash, not as red** (added
  2026-11-09, fix loop round 1 (FR137 steps 3 and 4) during the job-model trial: run 2026-11-09T17-29-38-313Z-faso38, diagnosis
  `.harness/evidence/e2e/2026-11-09T17-29-38-313Z-faso38/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change).
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies.)
  In plain words: in run 2026-11-09T17-29-38-313Z-faso38 of e2e-front-end-screen, job 3fd82fa7's task 1 (files `src/routes/+page.svelte`, test file
  `src/routes/+page.test.ts`) passed the red stage on attempt 4 with a placeholder test that never touches the page:
  `import { expect } from 'expect'` and `expect(false).toBe(true)`. `bun test` failed with `TypeError: expect is not a function`
  and `checkRedStage` (server/src/jobs/taskRedGreen.ts) accepted that as red, so the test was locked. No page code could make it
  pass; green failed three times on the same error, the loop guard fired, the model asked a `task_question` that the unattended
  runner does not answer, and the run stopped.
  (1) **Uses the task's code.** On the job path, `checkRedStage` is given the task's `files`. Before the lint and the unit run, the
  test file must refer to at least one of those files other than itself: an import or `require` / dynamic `import()` specifier
  that, resolved from the test file's folder (with or without its extension, `./` stripped), is that file, or a string literal
  equal to its project path or to a path that resolves to it. Config-only files (as `isConfigOnlyTask` judges) do not count.
  If none does, red is turned down with the reason `Red stage: <test file> does not use <files>, so it cannot fail because that
  code is missing. Import the code under test in the test file.` When no files are passed (direct callers), this step is skipped.
  (2) **Can pass at all.** On the same path, if the test file has at least one `expect(` call and every `expect(...)` argument is
  a literal (`true`, `false`, `null`, `undefined`, a number or a quoted string), red is turned down with `Red stage: every check in
  <test file> compares fixed values, so it can never pass. Check what the task's code does.`
  (3) **Wrong-package imports moved.** `addMissingBunTestImports` (server/src/jobs/redCrash.ts) also handles, in a JS/TS test
  file, a named import from `'expect'`, `'vitest'` or `'@jest/globals'` of names in `BUN_TEST_NAMES`: those names are removed from
  that import (the whole import line is removed when nothing else is left) and added to the file's `bun:test` named import, or a
  new `import { ... } from "bun:test";` line is put where the removed import was when the file has none. The names moved are
  reported in `added` and so recorded by the existing `red_test_imports_added` event. A default or namespace import from those
  packages, and every case handled today, are unchanged.
  (4) **Broken test runner name is a crash.** `crashBeforeTests` stays as it is; a new pure check beside it returns the error
  line when bun's output shows failures and every failing test's error is `TypeError: <name> is not a function` or
  `ReferenceError: <name> is not defined` with `<name>` in `BUN_TEST_NAMES`; `checkRedStage` then turns red down with
  `crashReason` as for a crash. A failure naming any other name (the missing code under test) is still a valid red.
  (5) **Measured on the real reply.** The red test of run 2026-11-09T17-29-38-313Z-faso38 (attempt 4) is a fixture: with (3) its import is repaired and
  with (2) it is still turned down, and the attempt-2/3 style real render test that imports `./+page.svelte` is not turned
  down by (1) or (2).
  (6) Unchanged: every prompt, the plan checks, the green stage, the loop guard and its `task_question`, the Python red path
  (steps (1) and (2) apply to JS/TS test files only). Not taken: the diagnosis's fix 5 (sending a task back to red when the green
  loop guard fires on an error inside the locked test), because it changes the loop guard's behaviour that existing tests check;
  fixes (1)-(3) alone would have stopped this run's test before it was locked. Existing tests' assertions are unchanged; tests may
  change only their made-up model answers with assertions unchanged (owner's standing class-level OK), each edit listed in
  Evidence. Any other existing expect line changing is a stop for the owner.

- [FR182] **A red-stage test that reads a file this task may not create, and that does not exist yet, is turned down before it is locked; and a planned task's goal no longer names files given to another task** (added
  2026-11-09, fix loop round 2 (FR137 steps 3 and 4) during the job-model trial: run 2026-11-09T18-33-53-308Z-tbjuyo, diagnosis
  `.harness/evidence/e2e/2026-11-09T18-33-53-308Z-tbjuyo/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change).
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies.)
  In plain words: in run 2026-11-09T18-33-53-308Z-tbjuyo of e2e-front-end-screen, job ab1b6ec1's task 1 (files `package.json`, `index.html`) wrote a red
  test `package.test.ts` whose six checks included `readFileSync("vite.config.ts")` and `readFileSync("src/main.tsx")`, files the
  plan gave to tasks 2 and 3. FR181's red gate accepted it (it does use the task's files and its checks are not all fixed values),
  so it was locked; green made 4 of 6 pass, every edit to the other two files was refused as outside the task, retries and the
  loop guard followed, the split got no usable answer, and the job asked a `task_question` the unattended runner does not answer.
  Task 1's goal text also said "create the entry point files (index.html, vite.config.ts, src/main.tsx)".
  (1) **Only this task's files or files that exist.** A pure helper beside `testUsesTaskFiles` in server/src/jobs/redTestShape.ts
  (e.g. `outOfTaskPaths(testFile, source, taskFiles, exists)`) collects the test's string literals that look like project files
  (contain `/` or end in a file extension, are not bare package specifiers, `node:`/`bun:` names or URLs), resolving relative
  import specifiers from the test file's folder as `testUsesTaskFiles` does and other literals (such as `readFileSync` /
  `existsSync` arguments) from the project root, and returns, in order and without repeats, those that are neither one of the
  task's `files`, the test file itself, nor an existing file in the worktree (`exists` is given by the caller, so the helper stays
  pure). Import specifiers without an extension count as existing when any usual JS/TS extension or `index` file exists.
  (2) **Turned down before it is locked.** On the job path (when `checkRedStage` is given `taskFiles`, JS/TS test files only),
  after FR181's (1) and (2) checks and before the lint and unit run, a non-empty list turns red down with
  `Red stage: <test file> reads <paths>, which this task may not create<owners>. Test only this task's files: <task files>.`,
  where `<owners>` is ` (they belong to task N[, task M])` when the caller passes which planned task owns each path, and empty
  otherwise. No unit command runs for it; the worker rewrites the test inside its attempt, as for FR181's turn-downs. Without
  `taskFiles` nothing changes.
  (3) **Plan goal wording.** In the server's plan derivation step (FR180, server/src/jobs/taskPlanDerive.ts), a task whose `goal`
  names a file path that is in another task's `files` and not in its own has that path removed from the goal text (with a
  leftover empty bracket or dangling comma tidied), and the change is recorded with the other derived-field changes. Files are
  never moved between tasks (the 2-file cap stays as it is).
  (4) **Measured on the real reply.** Run 2026-11-09T18-33-53-308Z-tbjuyo's `package.test.ts` is a fixture: with task files `package.json`, `index.html`
  it is turned down naming `vite.config.ts` and `src/main.tsx`; the same test with those two checks removed passes the step. The
  FR179 plan replay keeps every accepted id.
  (5) Unchanged: every prompt, the green stage, the loop guard, the Python red path. Existing tests' assertions are unchanged;
  tests may change only their made-up model answers with assertions unchanged (owner's standing class-level OK), each edit listed
  in Evidence. Any other existing expect line changing is a stop for the owner.
- [FR183] **A red-stage test that has no checks at all, or whose test body always throws, is turned down before it is locked** (added
  2026-11-09, fix loop round 3 (FR137 steps 3 and 4) during the job-model trial: run 2026-11-09T19-44-39-431Z-rbu9pd, diagnosis
  `.harness/evidence/e2e/2026-11-09T19-44-39-431Z-rbu9pd/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change).
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies.)
  In plain words: in run 2026-11-09T19-44-39-431Z-rbu9pd of e2e-front-end-screen, job 30a7f91b's task 3 (create `src/main.tsx`) wrote
  a red test `src/main.test.tsx` whose only test body was `const mod = await import("./main");` followed by an unconditional
  `throw new Error("src/main.tsx should not exist yet in the red stage");`, with no `expect(...)` anywhere. FR181's red gate let
  it through: it imports `./main` (FR181 (1)), and `onlyFixedValueChecks` is true only when there is at least one `expect(` call,
  so a file with none passed (FR181 (2)); FR182's check found nothing outside the task. The unit run failed with "Cannot find
  module './main'", which counted as red, so the test was locked; every green attempt then hit the unconditional throw, the loop
  guard fired, a fresh retry failed, and the job asked a `task_question` the unattended runner does not answer.
  (1) **No checks at all.** A pure helper beside `onlyFixedValueChecks` in server/src/jobs/redTestShape.ts (e.g.
  `hasNoChecks(source)`) is true when the source has no check anywhere: no `expect(` / `expect.` call (as `EXPECT_CALL` finds
  them, not `obj.expect`), no `assert` call (`assert(`, `assert.<name>(`, `expectTypeOf(`), no matcher call (`.toBe`, `.toEqual`,
  `.toThrow`, `.toContain`, `.rejects`, `.resolves`, or any `.to<Upper>` call), and no `throw` inside an `if` / `else` block or a
  `catch` (a conditional throw is a hand-written check). Text inside comments and string literals does not count either way.
  `onlyFixedValueChecks` is left as it is (its "false when there is no expect call" case stays true).
  (2) **Always throws.** A pure helper (e.g. `alwaysThrowingTests(source)`) returns, in order, the names of `it(` / `test(`
  (and `.only` variants) calls whose callback body has a `throw` statement at the callback's own top level: not inside a nested
  block (`if`, `else`, loop, `try`/`catch`, `switch`), nor a nested function or arrow function. Comments and strings do not count.
  (3) **Turned down before it is locked.** On the job path (when `checkRedStage` is given `taskFiles`, JS/TS test files only),
  after FR181's (2) check and before FR182's check and the lint and unit run, (1) turns red down with
  `Red stage: <test file> has no checks, so it can never pass. Check what the task's code does with expect(...).` and (2) with
  `Red stage: <test file> always throws in "<test name>"[, "<name>"], so it can never pass. Check what the task's code does with expect(...).`
  No unit command runs for it; the worker rewrites the test inside its attempt, as for FR181's turn-downs. Without `taskFiles`
  nothing changes.
  (4) **Measured on the real reply.** Run 2026-11-09T19-44-39-431Z-rbu9pd's `src/main.test.tsx` (copied verbatim from the run's job
  record `jobs/30a7f91b-f92d-4cd4-bfc0-c473957d5e48.json`) is a fixture: with task file `src/main.tsx` it is turned down by (2) (and is also caught by (1)), and no unit command
  runs; the same file with its body replaced by `expect(await import("./main")).toBeDefined();` passes the step as a valid red.
  The FR179 plan replay keeps every accepted id.
  (5) Unchanged: every prompt, the green stage, the loop guard, the Python red path, FR181's and FR182's checks. Existing tests'
  assertions are unchanged; tests may change only their made-up model answers with assertions unchanged (owner's standing
  class-level OK), each edit listed in Evidence. Any other existing expect line changing is a stop for the owner. The diagnosis's
  optional second change (sending a job back to red when the green loop guard sees an always-throwing locked test) is not part
  of FR183; it stays open as its own plan.
- [FR184] **A TypeScript job whose unit test draws a screen gets a simulated page for `bun test`, set up by the server** (added
  2026-11-09, fix loop round 4 (FR137 steps 3 and 4) during the job-model trial: run 2026-11-09T20-40-12-856Z-44zbdm, diagnosis
  `.harness/evidence/e2e/2026-11-09T20-40-12-856Z-44zbdm/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change).
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies.)
  In plain words: in run 2026-11-09T20-40-12-856Z-44zbdm of e2e-front-end-screen, job eaf552a4's task 1 (add `src/App.tsx`) wrote a
  red test `src/App.test.tsx` that renders with `@testing-library/react` and `@testing-library/user-event`. Red passed on
  "Cannot find module './App'" and the test was locked. Green then failed with `ReferenceError: document is not defined` (in
  `render`) and `undefined is not an object (evaluating 'document[isPrepared]')` (in `user-event` `setup`): the component was
  fine, but `bun test` had no page. The server adds happy-dom only for the check menu's open/type/click steps (M63zzu,
  `server/src/jobs/interactionDeps.ts`, jobs.ts ~line 2352-2380), and nothing registers it for a task's unit test. The worker
  installed jsdom, happy-dom and jest-dom (one name did not exist), which cannot help without a preload; the split failed twice
  and the job asked a `task_question` the unattended runner does not answer.
  (1) **Preload helper.** A helper beside `reactTsconfig.ts` (e.g. `server/src/jobs/domTestPreload.ts`,
  `setDomTestPreload(worktree)`) writes, when missing, a preload file (e.g. `test/happydom.ts`:
  `import { GlobalRegistrator } from "@happy-dom/global-registrator"; GlobalRegistrator.register();`) and adds or merges
  `[test] preload = ["./test/happydom.ts"]` into the worktree's root `bunfig.toml`, keeping every other setting (an existing
  preload list keeps its entries and gains this one once). It returns set (with the files it wrote) / unchanged / not set with a
  plain reason (e.g. a `bunfig.toml` whose `[test] preload` is not a plain one-line list), like `ReactTsconfigResult`. Running it
  twice changes nothing.
  (2) **Which tests need it.** A pure helper (e.g. `needsDomTestPreload(source)`) is true when the test source imports
  (`import ... from`, `import(...)`, `require(...)`) `react-dom`, `react-dom/<sub>` or `@testing-library/<name>`. The same words in
  comments, or in strings that are not import specifiers, do not count.
  (3) **When the server sets it up.** In a TypeScript project, in jobs.ts: (a) before the red stage's checks (`checkRed`, before
  `checkRedStage`) and before a finished task's checks (`checkTask`) when the task's test file meets (2); and (b) after an allowed
  npm install of an `@testing-library/<name>` package (beside the FR162 tsconfig step). Each time, when package.json does not list
  both `happy-dom` and `@happy-dom/global-registrator` (`listsInteractionDeps`), the server installs them pinned to
  `HAPPY_DOM_VERSION` (`interactionDepsArgv`, through the install runner), then runs (1). `bunfig.toml`, the preload file and the
  manifest files are added to the task's committable files (`manifestFiles`), so the guard lets the task commit them; a
  `dom_test_preload_set` event names the task and the files, and one plain line is added to the worker's feedback. A failed
  install or a not-set result records `dom_test_preload_not_set` with the reason and the checks run as today (no stuck).
  Because a red turn-down or a fresh retry resets the worktree, (a) runs again each time; with everything in place it changes
  nothing and records no event.
  (4) **Measured on the real failure.** A fixture with a Bun TypeScript project and a red test that uses `@testing-library/react`
  `render` (as in run 44zbdm's `src/App.test.tsx`): after (1), `bun test` no longer fails with `document is not defined`.
  Through the job API, a red/green job whose red test imports `@testing-library/react` gets the install (fake install runner)
  and the preload, records the event, and its task commit includes `bunfig.toml` and the preload file.
  (5) Unchanged: every prompt, the red gate's checks (FR181-FR183), the check menu's own happy-dom step (M63zzu), the FR162 tsconfig
  step, the Python path, and a job whose test does not meet (2). An allowed `react-dom` install alone does not set the preload (its
  test, if it draws a screen, triggers (3)(a)), so the FR162 test's committed-file list stays as it is. Existing tests'
  assertions are unchanged; tests may change only their made-up model answers with assertions unchanged (owner's standing
  class-level OK), each edit listed in Evidence. Any other existing expect line changing is a stop for the owner. The
  diagnosis's optional red-gate guard (turn red down when its output says `document is not defined`) is not part of FR184; it
  stays open as its own plan.
- [FR185] **The red stage's checks no longer turn down a good test because of the server's own package install or a test's title** (added
  2026-11-09, fix loop round 5 (FR137 steps 3 and 4) during the job-model trial: run 2026-11-09T21-48-31-247Z-c0sinu, diagnosis
  `.harness/evidence/e2e/2026-11-09T21-48-31-247Z-c0sinu/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change).
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies.)
  In plain words: in run 2026-11-09T21-48-31-247Z-c0sinu of e2e-front-end-screen, job 93fdfa37's task 1 (create
  `src/routes/+page.svelte`) wrote a good red test `src/routes/+page.test.ts` that imports `./+page.svelte` and renders it with
  `@testing-library/svelte` (owner-allowed, installed by the server, exit 0). The server turned it down twice wrongly: (A) "only the
  test file may change, but bun.lock, package.json also changed" - those were changed by the server's own allowed install, and the
  reset that followed threw the install away; (B) "reads +page.svelte, which this task may not create. Test only this task's files:
  src/routes/+page.svelte" - the test's title `describe('+page.svelte', ...)` was read as the project-root path `+page.svelte`. The
  worker then broke its own test, the split replies were invalid and the job asked a `task_question` the unattended runner does not
  answer.
  (1) **The red check counts every file the server changed in this task as the server's.** In `server/src/jobs/jobs.ts`, the red
  stage passes the task's whole `manifestFiles` list (deduplicated; it already holds `package.json` and `bun.lock` from an allowed
  install, any FR162 `tsconfig.json`, and FR184's preload files) as `serverFiles` to `checkRed` / `checkRedStage`, not only the
  latest preload set-up's files. So a red finish that changed only the test file plus files of an owner-allowed install passes the
  "only the test file may change" check, and the worktree is not reset (the install stays). A file the worker changed that the
  server did not is still turned down as today. Any green-stage file check that uses only the latest set-up's files is given the
  same whole list.
  (2) **A test's title and a bare file name of a task file are not file reads.** In `server/src/jobs/redTestShape.ts` (FR182 (1)
  (B), `literalCandidate` used by `outOfTaskPaths`): (a) a string literal that is the first argument of `describe(`, `it(` or
  `test(` (including `.each`/`.only`/`.skip` forms where simple) is never a candidate; (b) a literal with no `/` is not flagged
  when its base name equals the base name of one of the task's files, or when resolving it next to the test file gives a task file
  or an existing file. A real read of a missing, non-task path (for example `readFileSync("src/lib/other.ts")`, or a bare
  `vite.config.ts` next to a root test when it is neither a task file nor present) is still flagged as today.
  (3) **The rejection never forbids the task's own files.** `outOfTaskPaths` / the red gate drop any path that is one of the task's
  files before the reason is built; when nothing is left, red is not turned down for out-of-task paths and an
  `out_of_task_checker_fault` event records the dropped paths (not sent to the worker).
  (4) **Measured on the real failure.** Unit: run c0sinu's test shape - `import Page from './+page.svelte'` and
  `describe('+page.svelte', ...)` in `src/routes/+page.test.ts` with task file `src/routes/+page.svelte` - gives no out-of-task
  paths, while a read of missing non-task `src/lib/other.ts` in the same file is still flagged. Job API: a red/green job whose task 1
  makes an allowed npm install (fake install runner changing `package.json` and `bun.lock`) and then finishes red with only the test
  file changed passes the changed-files check, and `package.json`/`bun.lock` are still changed in the worktree after red.
  (5) Unchanged: every prompt, FR181's and FR183's checks, FR182's rule for import specifiers and for literals with a `/`, FR184's
  set-up, the green stage's checks, the loop guard and the Python path. A worker's own `add_package` during red is not covered
  (existing FR118 behaviour, its own plan). Existing tests' assertions are unchanged; tests may change only their made-up model
  answers with assertions unchanged (owner's standing class-level OK), each edit listed in Evidence. Any other existing expect line
  changing is a stop for the owner. The diagnosis's later note (a Svelte loader in the `bun test` preload so a `.svelte` file can
  be imported) is not part of FR185; it stays open as its own plan.

- [FR186] **Every red-stage test the job model has really written is kept as a replay set; a fast test replays each one through the red stage's content checks, reports how many good tests are accepted and fake tests turned down, and fails when a good test is turned down or a fake test accepted** (added
  2026-11-09, owner's answer in chat ~22:20Z. Agreement: owner's answer 2026-11-09, word for word, recorded in Decisions / Clarifications under this date (answer "Yes plan so we can build then add 5 more loops after it I'm going to bed now"), plus FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Modelled on FR179.)
  In plain words: FR179 gave plan replies a replay set with a no-worse gate; the red stage has none. FR181 (M63zzzk), FR182
  (M63zzzl) and FR183 (M63zzzm) each added a red-stage content check tested only against the one bad test that prompted it, and in
  run 2026-11-09T21-48-31-247Z-c0sinu the FR182 check wrongly turned down a good test ("reads +page.svelte, which this task may
  not create" for the task's own file; fixed by FR185). Replaying every real red test takes seconds and catches such a fix
  turning down good tests, or letting fake ones through, before an hour-long live run does.
  (1) **Replay set.** Committed fixtures under `server/fixtures/` (next to `plan-replies/`), one per red-stage test file the job
  model really wrote and finished in the saved runs (`.harness/evidence/e2e/2026-*/jobs/*.json`: the worker `model_calls` whose
  first user message is the red-stage prompt, their edit actions on the task's test file up to each `finish`, and the job's
  `task_stages` red entries, `red_passed` events and `check_failed` events with a "Red stage:" reason, plus any `red_test_*`
  events). Each fixture holds: run id, job id, task number, attempt, the saved verdict and reason, the test file text at the
  finish, the task's files and `test_file`, the task rule, the project's language and unit runner (the red prompt's "Unit tests:"
  line), the planned file owners, and the files existing at that time where recoverable (the job's plan-call "The files in the
  project:" listing, the red prompt's task-file blocks, and files the server set up as named in its events); where that is not
  recoverable (for example after an earlier task's commit, whose files no event names) the fixture names the missing part.
  Nothing is guessed.
  (2) **Labels.** "good": a red test the server accepted and with which the task later passed its green stage (the task was
  committed). "fake": a red test the diagnoses of runs 2026-11-09 faso38, tbjuyo, rbu9pd, 44zbdm and c0sinu name as one that
  could never pass (a placeholder, constant checks, never touches the task's code, always throws, or reads files the task may not
  create). The good test run c0sinu wrongly turned down is labelled "good". Everything else is "unlabelled": scored, not gated.
  The hand-made labels sit in a committed file next to the fixtures, each with the diagnosis it comes from.
  (3) **Replay test.** A fast test (seconds; no model, no network, no real worktree, and the replayed test itself is never run)
  feeds each fixture through the red stage's content checks: the same code `checkRedStage` and the red helpers in
  `server/src/jobs/` use (the bun:test import repair, uses-the-task's-code, fixed-value checks, always-throws, no checks, and the
  out-of-task read check with its checker-fault rule), taken out into one shared pure function if needed, with an injected file
  view as FR179 did. Out of scope, and named as such in the test's output: the checks that need the test actually run (lint,
  unit exit code, timeout, crash before tests, broken runner name), and the changed-files checks (only the test file changed,
  no test change, the server-installed files). A fixture whose verdict would depend on a file-exists answer its missing context
  cannot give is counted "context incomplete" instead. It prints
  "red tests: good accepted G of Gt, fake turned down F of Ft, unlabelled accepted U of Ut, K context incomplete" and, for each
  wrong verdict, the fixture id and the first reason.
  (4) **Gate.** The test fails when a good test is turned down or a fake test is accepted, except fixtures named in a committed
  known-wrong list made at baseline; that list only shrinks (a fix that makes one right removes it). The baseline score and the
  known-wrong list are recorded in the milestone's Evidence.
  (5) **Growing set.** After each fix-loop run, the e2e driver adds that run's new red tests (unlabelled) to the fixture set, next
  to where it adds plan replies (FR179 (4)); the plan-fix session's commit step names the new folder, and the build / review
  session prompt's "Tests:" line names the red replay test together with the plan replay test.
  (6) Unchanged: every red-stage check's behaviour and reasons, prompts, the plan replay, and the green stage. Existing tests'
  assertions are unchanged (new tests only); tests may change only their made-up model answers with assertions unchanged
  (owner's standing class-level OK), each edit listed in Evidence. Any other existing expect line changing is a stop for the
  owner.
- [FR187] **A check that a yes-or-no page setting (such as a greyed-out button) is on or off means what it says, so a frozen check can pass when the page is right** (added
  2026-11-10, fix loop round 2 (FR137 steps 3 and 4) during the job-model trial: run 2026-11-10T00-35-31-021Z-82swzo, diagnosis
  `.harness/evidence/e2e/2026-11-10T00-35-31-021Z-82swzo/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies.)
  In plain words: in run 2026-11-10T00-35-31-021Z-82swzo of e2e-front-end-screen, job b554f8ee (create `src/App.tsx` and `src/main.tsx`)
  had a correct app: its button really was disabled. But its frozen scenario "Submit button is disabled while input is empty" held
  the step `the page has an element "button" with the attribute "disabled" set to "true"`, and the check menu's step compares the
  value exactly. React renders `disabled={true}` as `disabled=""`, so the check found `[""]` and could never pass; the worker
  could not write `disabled="true"` under the strict typecheck. After three identical failures the loop guard fired, the split was
  unusable and the job asked a `task_question` the unattended runner does not answer.
  (1) **The attribute step understands boolean attributes.** In the TypeScript check-menu step file
  (`server/check-menu/typescript/ken-menu.steps.ts`, the step `the page has an element {string} with the attribute {string} set to
  {string}`), for a fixed list of HTML boolean attributes (at least allowfullscreen, async, autofocus, autoplay, checked, controls,
  default, defer, disabled, formnovalidate, hidden, inert, ismap, itemscope, loop, multiple, muted, nomodule, novalidate, open,
  playsinline, readonly, required, reversed, selected; matched case-insensitively): the value "true", "" or the attribute's own name
  (case-insensitive) passes when some element with the tag has the attribute at all (any value); "false" passes when no element
  with the tag has the attribute. Each failure message keeps the current form (tag, attribute, value and the found values). Every
  other attribute keeps the exact match as today.
  (2) **The scenario check writes a boolean attribute's value in one standard form.** In `server/src/jobs/checkMenu.ts`'s
  `checkMenuProposal`, for that step, when the attribute blank is one of the same boolean attributes (one shared list, also used
  by (1) or kept identical to it and tested so), the value "true", "" or the attribute's own name is rewritten to "true" and
  "false" stays "false" (case-insensitive) in the returned proposal, so the frozen check is stored in that form; any other value
  is turned down with a reason naming the step and saying that a yes-or-no attribute takes "true" (it is there) or "false" (it is
  not). The menu entry's "meaning" text says the same in the same edit. The phrase and its blanks are unchanged (the menu stays
  append-only; a check frozen earlier keeps its phrase, and a value of "", "true" or the attribute's name still means "present").
  (3) **Measured on the real failure.** Tests: a page with `<button disabled="">` passes "disabled" set to "true" (and set to
  "disabled" and to "") and fails "disabled" set to "false"; a page whose button has no disabled attribute does the opposite;
  `type` set to "submit" still matches exactly; checkMenuProposal turns run 82swzo's step into "true", rewrites "disabled" and ""
  to "true", keeps "false", and turns down "yes" with the reason.
  (4) **Side fix to the runner's log.** `server/scripts/e2e-runner.ts` (~line 428) logs a job question's wording from `q.text`,
  falling back to `q.question`, so the run log and report show the real question instead of "undefined".
  (5) Unchanged: every prompt, the menu's phrases and other entries, the Python check menu, the scenario review, the red and green
  stages, the loop guard. Existing tests' assertions are unchanged (new tests only); tests may change only their made-up model
  answers with assertions unchanged (owner's standing class-level OK), each edit listed in Evidence. Any other existing expect
  line changing is a stop for the owner.
- [FR188] **A TypeScript job whose unit test uses Testing Library's jest-dom checks (such as `toBeInTheDocument`) passes the typecheck, because the server adds the missing type info for `bun:test`** (added
  2026-11-10, fix loop round 3 (FR137 steps 3 and 4) during the job-model trial: run 2026-11-10T01-21-09-928Z-6n0h3r, diagnosis
  `.harness/evidence/e2e/2026-11-10T01-21-09-928Z-6n0h3r/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies.)
  In plain words: in run 2026-11-10T01-21-09-928Z-6n0h3r of e2e-front-end-screen, job 920d06e4's task 1 (build `src/App.tsx`) had a locked red test
  `src/App.test.tsx` that does `import '@testing-library/jest-dom';` and calls `expect(...).toBeInTheDocument()`. In green the test
  itself passed (2 pass, 0 fail) and lint passed, but `bun run typecheck` failed three times with
  `TS2339: Property 'toBeInTheDocument' does not exist on type 'Matchers<HTMLElement>'`: jest-dom's shipped types extend Jest's and
  Vitest's matcher types, not `bun:test`'s `Matchers<T>`. The worker could not change the locked test, no npm package adds the bun
  types (it asked for `@types/jest-dom`, which does not exist, then reinstalled jest-dom), and the job asked a `task_question` the
  unattended runner does not answer. FR184's DOM test set-up (`server/src/jobs/domTestPreload.ts`, jobs.ts `domPreloadForTest` /
  `setUpDomTestPreload`) covers the run-time page only, not these types.
  (1) **Type helper.** Beside `setDomTestPreload` in `server/src/jobs/domTestPreload.ts`, a helper (e.g. `setJestDomTypes(worktree)`)
  writes, when missing, a declaration file inside a folder the project's tsconfig already includes (e.g. `src/jest-dom.d.ts`):
  `import type { TestingLibraryMatchers } from "@testing-library/jest-dom/matchers";` and
  `declare module "bun:test" { interface Matchers<T = unknown> extends TestingLibraryMatchers<unknown, T> {} }`. When the
  tsconfig's `include` does not cover the file, the file's path is added to `include` (keeping every other setting), or the helper
  reports not set with a plain reason when it cannot (e.g. tsconfig not plain JSON). It returns set (with the files it wrote) /
  unchanged / not set with a reason, like `DomTestPreloadResult`. An existing file with the same content is unchanged; running it
  twice changes nothing.
  (2) **Which tests need it.** A pure helper (e.g. `needsJestDomTypes(source)`) is true when the test source imports
  (`import ... from`, bare `import "..."`, `import(...)`, `require(...)`) `@testing-library/jest-dom` or
  `@testing-library/jest-dom/<sub>`, using the same tokenizer as `needsDomTestPreload`. The same words in comments, or in strings
  that are not import specifiers, do not count.
  (3) **When the server sets it up.** In a TypeScript project, in jobs.ts, wherever FR184 (3) runs for a task's test file (before
  `checkRed` / `checkRedStage` and before `checkTask`), when the test file meets (2) the server also runs (1) after the DOM
  preload. The declaration file (and `tsconfig.json` when (1) changed it) is added to the task's committable files and to the red
  stage's server files, so the guard lets the task commit them; the `dom_test_preload_set` event names it, and one plain sentence
  is added to the worker's feedback saying the jest-dom matcher types for `bun:test` are set up. A not-set result records
  `dom_test_preload_not_set` with the reason and the checks run as today (no stuck). With everything in place it changes nothing
  and records no event.
  (4) **Measured on the real failure.** A fixture Bun TypeScript project whose test imports `@testing-library/jest-dom` and calls
  `toBeInTheDocument()` (as in run 6n0h3r's `src/App.test.tsx`): after (1), `tsc --noEmit` reports no TS2339 for the matcher (the
  test may skip with a stated reason when jest-dom and TypeScript cannot be resolved offline from the server's own packages, and
  then the content of the written file and the tsconfig coverage are checked instead). A second call leaves the file unchanged; a
  test without the import gets no file. Through the job API, a red/green job whose red test imports `@testing-library/jest-dom`
  gets the declaration file, records the event, and its task commit includes it.
  (5) Unchanged: every prompt, the red gate's checks (FR181-FR183, FR185), FR184's preload file and `bunfig.toml` handling, the check
  menu, the Python path, and a job whose test does not meet (2). The diagnosis's optional run-time registration of the matchers in
  the preload file is not part of FR188 (the test's own import already registers them). Existing tests' assertions are unchanged
  (new tests only); tests may change only their made-up model answers with assertions unchanged (owner's standing class-level OK),
  each edit listed in Evidence. Any other existing expect line changing is a stop for the owner.
- [FR189] **A red-stage test whose file path climbs above the project (for example `resolve(import.meta.dir, '..', 'vite.config.ts')` in a test at the project root) is corrected by the server, or turned down with a plain reason, before it is locked; a red run that fails only because files outside the worktree are missing is not a valid red** (added
  2026-11-10, fix loop round 4 (FR137 steps 3 and 4) during the job-model trial: run 2026-11-10T02-21-40-896Z-i35hy6, diagnosis
  `.harness/evidence/e2e/2026-11-10T02-21-40-896Z-i35hy6/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies.)
  In plain words: in run 2026-11-10T02-21-40-896Z-i35hy6, job 16812996's task 1 (add `vite.config.ts` and `index.html`) had a red
  test `vite.config.test.ts` at the project root that read `resolve(import.meta.dir, '..', 'vite.config.ts')` and
  `resolve(import.meta.dir, '..', 'index.html')`. `'..'` points one folder above the project, so every run failed with
  `ENOENT ... /Users/ryankenny/.phone-models-test/worktrees/vite.config.ts` (the worktrees folder, not the job's worktree). The red
  content checks (`redContentCheck` in `server/src/jobs/redContent.ts`, helpers in `redTestShape.ts`) saw the task file names as
  plain literals and passed the test; `checkRedStage` (`server/src/jobs/taskRedGreen.ts`) took the failure as a valid red and the
  test was locked. It could never pass: about 15 green runs failed the same way, the split was unusable and the job asked a
  `task_question` the unattended runner does not answer.
  (1) **Correct a climbing path.** In `redContentCheck` (shared by the red stage and the red replay), a pure helper finds path-building
  calls `resolve(...)`, `join(...)`, `path.resolve(...)`, `path.join(...)` (and `posix.` forms) whose first argument is
  `import.meta.dir`, `import.meta.dirname` or `__dirname` and whose other arguments are all string literals (the same tokenizer as
  the other red checks; the same words in comments or plain strings do not count). It works out the target relative to the project
  root from the test file's own folder (`posix.dirname(testFile)`). When the leading `'..'` segments climb above the project root
  and the path left after dropping the extra `'..'` (for example `vite.config.ts`) is a task file or exists (`exists`), the extra
  `'..'` arguments are removed so the path resolves inside the project; the rewritten source comes back in `result.source` like
  the missing-import repair, and the result lists each correction (before and after). A path that stays inside the project (e.g.
  the same test in `src/` with one `'..'`) is left unchanged.
  (2) **Turn down otherwise.** A climbing path that matches no task file and no existing file is turned down with a plain reason
  naming the test file, the path as written, that it is outside the project, and the form to use (e.g. "`vite.config.test.ts`
  looks for `../vite.config.ts`, which is outside the project; the test file is at the project root, so use
  `resolve(import.meta.dir, 'vite.config.ts')`"), so the worker rewrites the test before it is locked.
  (3) **The red stage uses it.** `checkRedStage` writes the corrected source back to the test file when (1) changed it (as it does
  for added imports), and jobs.ts records an event `red_test_paths_corrected` with the task number, the test file and each
  before/after path; the worker's feedback gets one plain sentence saying the paths were corrected.
  (4) **Safety net on the red run.** In `checkRedStage`, when the failing unit-test output's only failures are `ENOENT` (no such file)
  on absolute paths outside the worktree, the run is not a valid red: it is sent back with a plain reason like (2) naming the
  missing path. A failure that also has other causes, or an `ENOENT` inside the worktree, is a valid red as today.
  (5) **Tests.** A root-level test with `resolve(import.meta.dir, '..', 'vite.config.ts')` and `vite.config.ts` as a task file is
  corrected to `resolve(import.meta.dir, 'vite.config.ts')` (run i35hy6's test as the fixture); the same test in `src/` is left
  unchanged; a climbing path to an unknown file is turned down with the plain reason; a red run whose only failures are
  out-of-worktree `ENOENT` is not accepted as red, while one with an in-worktree `ENOENT` still is; through the job API a red/green
  job whose red test climbs is corrected, records the event, and its locked test has the corrected path.
  (6) Unchanged: every prompt, the other red gate checks (FR181-FR183, FR185), FR184 and FR188's set-up, the check menu, the Python
  path, and tests whose paths stay inside the project. The red replay keeps its score (no good test turned down, no fake one
  newly accepted) and the plan replay every accepted id. The diagnosis's side issue (the job ending on a task question) is not part
  of FR189. Existing tests' assertions are unchanged (new tests only); tests may change only their made-up model answers with
  assertions unchanged (owner's standing class-level OK), each edit listed in Evidence. Any other existing expect line changing is
  a stop for the owner.
- [FR190] **A scenario that runs a whole-project command (for example `bun run build`) is checked on the last task of the plan, and a scoped package name such as `@vitejs/plugin-react` is never taken for a file path** (added
  2026-11-10, fix loop round 5 (FR137 steps 3 and 4) during the job-model trial: run 2026-11-10T03-08-17-369Z-nclx53, diagnosis
  `.harness/evidence/e2e/2026-11-10T03-08-17-369Z-nclx53/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies.)
  In plain words: in run 2026-11-10T03-08-17-369Z-nclx53, job 11d616ef (set up an empty project as a Vite + React app) finished
  task 1 and stuck on task 2 ("Create the Vite configuration, index.html, and main.tsx entry point files"), whose files were only
  `vite.config.ts` and `@vitejs/plugin-react` (a package name, not a file). Task 2 carried the scenario "Entry point files exist and
  the project builds successfully", whose check is `I run the project command "bun run build"`; the build needs `index.html` and
  `src/main.tsx`, which the plan creates only in tasks 3 and 4. Every scenario run failed with `Could not resolve entry module
  "index.html"`, the worker's write to `index.html` was rejected as not one of the task's files, and after the retry and the split
  the job asked a `task_question` the unattended runner does not answer. Two planning faults made the task impossible: the build
  scenario names no file, so `placeScenariosWhereTheirFilesAre` (`server/src/jobs/taskPlanScenarioFiles.ts`) and
  `gateSharedScenariosLate` (`server/src/jobs/taskPlan.ts`) left it on the early task; and `collectFilePaths`
  (`server/src/jobs/settledCommandScenarios.ts`) counted `@vitejs/plugin-react` (the argument of `package.json lists the package
  {string}`) as a path, so it was added to the task's files (`plan_files_added`), moved a scenario (`plan_normalised`), and pinned
  the split (split tasks may use only the failing task's files).
  (1) **Whole-project scenarios go to the last task.** In `acceptPlanReply` (`server/src/jobs/planAccept.ts`), next to
  `gateSharedScenariosLate`, a pure rule finds each approved scenario any of whose steps runs a project command (the check menu's
  `I run the project command {string}` and the Python menu's `I run the project command "{command}"`, matched on the step's phrase,
  not on free text) and moves it from every earlier task to the plan's last task (kept once). One `plan_normalised` event is
  recorded per move: `Scenario "<name>" moved from task N to task M (it runs a whole-project command)`. A scenario already on the
  last task, and a plan of one task, are unchanged. The input is not mutated. In split mode the same rule moves it to the last task
  of the split.
  (2) **Package names are not file paths.** `collectFilePaths` skips the argument of the step `package.json lists the package
  {string}`, and skips any word that is a scoped npm package name (`^@[a-z0-9-~][a-z0-9-._~]*/[a-z0-9-~][a-z0-9-._~]*$`) with no
  file extension, so `scenarioFilePaths` and `givenFilePaths` never return it and `placeScenariosWhereTheirFilesAre` never adds it
  to a task's files nor moves a scenario because of it. Real paths (`src/main.tsx`, `package.json`, `./index.html`) are found as
  today.
  (3) **Tests.** A plan whose task 1 carries a `bun run build` scenario while `index.html` sits in a later task ends with the
  scenario on the last task and the event recorded (run nclx53's plan reply,
  `server/fixtures/plan-replies/replies/2026-11-10T03-08-17-369Z-nclx53__11d616ef__plan-1.json`, as the fixture); a scenario
  without a project command is not moved by the rule; split mode puts it on the split's last task; `scenarioFilePaths` of a
  scenario listing `@vitejs/plugin-react` returns no path while `src/main.tsx` is still returned; `placeScenariosWhereTheirFilesAre`
  adds no package name to a task's files; through the job API, accepting nclx53's plan records the move and no `plan_files_added`
  for the package name.
  (4) Unchanged: every prompt, `gateSharedScenariosLate`'s own rule, the check menu, the Python path apart from (1)'s phrase, the
  red gate, the split's own-files rule, and scenarios without a project command. The plan replay keeps every accepted id and the red
  replay its score. The diagnosis's side issue (the runner not answering task questions) and the model's repeated package requests
  are not part of FR190. Existing tests' assertions are unchanged (new tests only); tests may change only their made-up model
  answers with assertions unchanged (owner's standing class-level OK), each edit listed in Evidence. Any other existing expect line
  changing is a stop for the owner.
- [FR191] **A red-stage test that names a task file by its bare file name, as a test sitting next to it does (`path.join(__dirname, 'index.html')` in `src/index.test.ts`), counts as using that task file** (added
  2026-11-10, fix loop round 1 (FR137 steps 3 and 4) during the job-model trial: run 2026-11-10T03-49-27-072Z-vzcoje, diagnosis
  `.harness/evidence/e2e/2026-11-10T03-49-27-072Z-vzcoje/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies.)
  In plain words: in run 2026-11-10T03-49-27-072Z-vzcoje of e2e-front-end-screen, job 85a2fabe (create `src/index.html`) had one task, files
  `src/index.html`, test file `src/index.test.ts`. The worker wrote a sound red test three times; each read the page with
  `path.join(__dirname, 'index.html')` or `path.resolve(__dirname, "index.html")` and failed for the right reason (`ENOENT ...
  src/index.html`). Each time the red content check turned it down with "Red stage: src/index.test.ts does not use src/index.html,
  so it cannot fail because that code is missing. Import the code under test in the test file." After the retries the split gave
  no valid plan and the job asked a `task_question` the unattended runner does not answer. The fault is in `testUsesTaskFiles`
  (`server/src/jobs/redTestShape.ts`, called from `server/src/jobs/redContent.ts:44`): a literal without `./` or `../` is resolved
  from the project root, so `'index.html'` became `index.html`, not `src/index.html`; its sibling `literalCandidate` (FR185 (2))
  already reads a bare name as sitting next to the test file. An HTML page cannot be imported, so the advice gave the worker nothing
  it could do.
  (1) **Bare names resolve next to the test file too.** In `testUsesTaskFiles`, a string literal with no `/` is also resolved
  next to the test file (`resolveSpecifier(testFile, "./" + literal)`) and counts as using a task file when that matches a
  candidate (`matchesCandidate`); the existing root-relative match is kept. describe, it and test titles are left out for this new
  match, as `outOfTaskPaths` does (FR185 (2)). Inputs are not mutated.
  (2) **Advice the worker can follow.** When every candidate in the turn-down is a file that cannot be imported (`.html`, `.htm`,
  `.css`, `.scss`, `.sass`, `.less`, `.json`, `.md`, `.txt`, `.svg`), `usesNoTaskFileReason` ends with "Read <files> in the test
  file." instead of "Import the code under test in the test file."; any other candidate list keeps today's text word for word.
  (3) **Tests.** `testUsesTaskFiles("src/index.test.ts", <source with path.join(__dirname, 'index.html')>, ["src/index.html"])` is
  true, and the same for `path.resolve(__dirname, "index.html")`; a bare `'other.html'` with task file `src/index.html` is still
  false; a describe/it/test title `'index.html'` alone does not count; the red content check accepts run vzcoje's attempt-1 test
  (text from the run's saved job, `.harness/evidence/e2e/2026-11-10T03-49-27-072Z-vzcoje/jobs/85a2fabe-8324-4009-bc12-ce8f227cd54e.json`)
  for task file `src/index.html`; the turn-down for only `src/index.html` uses the "Read ..." text while a `.svelte`/`.ts` list keeps
  the old one; through the job API a red/green job whose red test reads `path.join(__dirname, 'index.html')` gets past the red
  content check (no "does not use" reason).
  (4) Unchanged: every prompt, the other red-stage checks (fixed values, no checks, always throws, out-of-task paths, climbing
  paths), `literalCandidate`, the split, and the Python path. The red replay keeps its score and the plan replay every accepted id.
  The side issues (the split giving no valid plan; the runner not answering task questions) are not part of FR191. Existing tests'
  assertions are unchanged (new tests only); tests may change only their made-up model answers with assertions unchanged (owner's
  standing class-level OK), each edit listed in Evidence. Any other existing expect line changing is a stop for the owner.
- [FR192] **A scenario that checks a file is carried by a task that may edit that file: a check about package.json counts as naming package.json, and a scenario moved to a later task takes with it the file it checks** (added
  2026-11-10, fix loop round 2 (FR137 steps 3 and 4) during the job-model trial: run 2026-11-10T07-02-53-766Z-j39xin, diagnosis
  `.harness/evidence/e2e/2026-11-10T07-02-53-766Z-j39xin/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies.)
  In plain words: in run 2026-11-10T07-02-53-766Z-j39xin of e2e-front-end-screen, job e090e5e9's plan listed the scenario "Vite and
  React dependencies are declared with a dev script" on task 1 (files `package.json`) and task 2 (files `tsconfig.json`).
  `gateSharedScenariosLate` (`server/src/jobs/taskPlan.ts`) moved it to task 2 because the two tasks share no file, without asking
  whether task 2 may edit the file the scenario checks. `placeScenariosWhereTheirFilesAre` (`server/src/jobs/taskPlanScenarioFiles.ts`)
  did not repair it: `scenarioFilePaths` (`server/src/jobs/settledCommandScenarios.ts`) sees only quoted file paths, so the check-menu
  step `package.json has the script {string}` named no file, and an existing file counts as reachable anyway. Task 2's step
  `package.json has the script "dev"` failed on every attempt; the worker's write to `package.json` was refused ("not one of this
  task's files (tsconfig.json)"); retries, send-back and split could not change that, and the job ended on a task question the
  unattended runner does not answer.
  (1) **Checks about package.json name package.json.** A new sibling of `scenarioFilePaths` (for example `checkedFilePaths`) returns
  everything `scenarioFilePaths` returns plus `package.json` for each check-menu step whose phrase is about package.json (`the project
  folder has a package.json`, `I read the project's package.json`, `package.json lists the package {string}`, `package.json has the
  script {string}`) and any other bare file name (a word with a file extension) in a menu phrase's own text. `scenarioFilePaths` and
  `givenFilePaths` are unchanged; a package name argument is still never a file path (FR190 (2)).
  (2) **A moved scenario keeps the file it checks.** In the plan-accept step (`acceptPlanReply`, `server/src/jobs/planAccept.ts`),
  after `gateSharedScenariosLate` and the whole-project step: for each scenario `gateSharedScenariosLate` moved off a task, every path
  from (1) that the task it was moved from lists and the task now carrying it does not list is added to the carrying task's files,
  recorded as a `plan_files_added` event (`package.json added to task 2`). Scenarios the step did not move, and paths the earlier
  task did not list, are left to today's rules. Inputs are not mutated.
  (3) **Tests.** The new path helper returns `package.json` for each of the four package.json menu phrases and a bare file name in a
  menu phrase, and still not a scoped package argument; the new rule adds `package.json` to the later task for a two-task plan
  shaped like run j39xin's and adds nothing when the later task already lists it or the scenario was not moved; a replay of this
  run's plan reply (`server/fixtures/plan-replies/replies/2026-11-10T07-02-53-766Z-j39xin__e090e5e9__plan-1.json`) and approved
  scenarios through `acceptPlanReply` gives a task carrying "Vite and React dependencies are declared with a dev script" that lists
  `package.json`, with a `plan_files_added` event; through the job API the same plan reply leaves that scenario on a task listing
  `package.json`.
  (4) Unchanged: every prompt, `gateSharedScenariosLate`'s own result, `placeScenariosWhereTheirFilesAre`'s moves, the whole-project
  step, the file guard, the split and the Python path. The plan replay keeps every accepted id and the red replay its score. The
  side issues (the split coming back unusable; the runner not answering task questions) are not part of FR192. Existing tests'
  assertions are unchanged (new tests only); tests may change only their made-up model answers with assertions unchanged (owner's
  standing class-level OK), each edit listed in Evidence. Any other existing expect line changing is a stop for the owner.
- [FR193] **A hand edit to the package lists re-installs the packages before the next check, react and react-dom are installed at the same version, and a split whose sub-task goal names a file the sub-task may not edit is turned down** (added
  2026-11-10, fix loop round 3 (FR137 steps 3 and 4) during the job-model trial: run 2026-11-10T07-48-47-032Z-7j7v7s, diagnosis
  `.harness/evidence/e2e/2026-11-10T07-48-47-032Z-7j7v7s/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies.)
  In plain words: in run 2026-11-10T07-48-47-032Z-7j7v7s of the test feature, job 346442f3's first task ("Initialize the Vite React
  project ... main entry point", files package.json, src/main.tsx, tsconfig.json) hand-wrote version ranges into package.json, then
  an allowed install of `react@19.0.0` (`bun add --exact`) also resolved the hand-written `react-dom` range to 19.3.1. Every
  `bun test package.test.ts` after that died in react-dom's own version check. The worker's later edits setting matching versions in
  package.json never took effect, because the server brings node_modules and the lockfile in line with package.json only at commit
  time (`syncLockfile`, `server/src/jobs/jobs.ts`), and a commit needs the checks to pass first. The split then came back with
  sub-task goals naming files the sub-tasks did not own (FR182 (3) cut `src/main.tsx` out of sub-task 1's goal, leaving "Create to
  mount a React app into the DOM."), and the job ended on a task question the unattended runner does not answer.
  (1) **Re-install after a dependency edit.** In the worker turn loops (`server/src/jobs/jobs.ts`), after an applied `edit` of the
  manifest (`package.json`, or `pyproject.toml` for Python), the manifest before the edit is compared with the one after using the
  existing `dependencySectionsChanged` (`server/src/jobs/lockfileSync.ts`); when the dependency sections changed, the existing
  `syncLockfile` path runs at once (frozen check, then `bun install`, or `uv lock` + `uv sync`), each run recorded as a
  `lockfile_sync` check as today. A failure is given to the worker as that turn's result (marked an error); success is reported in
  the turn result and lets the task commit its lock file with it, as after an allowed install. Edits that do not change dependency
  sections, and edits to other files, run nothing new. The commit-time sync (FR176 (1)) is unchanged.
  (2) **react and react-dom stay at the same version.** When an allowed npm install names `react` or `react-dom` (likewise
  `@types/react` / `@types/react-dom`) and the partner package is already listed in package.json, the same install command also
  installs the partner at the same exact version (`bun add --exact react@X react-dom@X`), recorded as a `react_pair_installed`
  event (`task 1: react-dom@19.0.0 installed with react@19.0.0`), the way `tsconfig_set_for_react` is recorded. `installCommand`'s
  own result for a single package is unchanged; installs of any other package are unchanged.
  (3) **A split goal must name only files its sub-task may edit.** In split mode only, the plan-accept step turns a split down,
  with a reason naming the sub-task and the file, when a sub-task's goal names a file that is not in that sub-task's files but is in
  another sub-task's files or the failing task's files, so the existing split retry asks again. The FR182 (3) goal-path removal is
  unchanged for plans (non-split mode).
  (4) **Tests.** (1) with the injected install runner: a worker edit changing package.json's dependencies runs the sync before the
  next unit check (the `lockfile_sync` check is recorded before that unit check), a failing sync reaches the worker as its turn
  result, and an edit changing only `scripts` runs no sync; (2) an allowed `react@19.0.0` with `react-dom` listed gives the command
  `bun add --exact react@19.0.0 react-dom@19.0.0` and the event, and nothing extra when the partner is not listed; (3) replaying this
  run's second split reply (`server/fixtures/plan-replies/replies/2026-11-10T07-48-47-032Z-7j7v7s__346442f3__split-2.json`) through
  `acceptPlanReply` in split mode with the failing task's files is turned down with a reason naming `src/main.tsx`, and a split whose
  goals name only their own files is still accepted.
  (5) Unchanged: every prompt, the commit-time lockfile sync, `installCommand` for one package, the file guard, the FR182 (3)
  removal for plans, the split prompt and retry count, the Python path apart from (1). The plan replay keeps every accepted id and
  the red replay its score. The side issue (the runner not answering task questions) is not part of FR193. Existing tests'
  assertions are unchanged (new tests only); tests may change only their made-up model answers with assertions unchanged (owner's
  standing class-level OK), each edit listed in Evidence. Any other existing expect line changing is a stop for the owner.
- [FR194] **In a red/green job, a plan task that only edits test files is not turned down for having no separate test file** (added
  2026-11-10, fix loop round 4 (FR137 steps 3 and 4) during the job-model trial: run 2026-11-10T09-15-42-004Z-3eoj75, diagnosis
  `.harness/evidence/e2e/2026-11-10T09-15-42-004Z-3eoj75/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies.)
  In plain words: in run 2026-11-10T09-15-42-004Z-3eoj75 of the test feature, job 253197be ("Add text input, submit button, and
  basic stylesheet") was turned down three times at planning and became stuck, pausing the feature. Every plan had a task that only
  edits existing test files (`src/main.test.tsx`, `index.test.ts`), as the owner's request asked ("update the existing test
  assertions"). The model answers in the small plan form (`PLAN_FORM_SCHEMA`, `server/src/jobs/taskPlan.ts`), which has no
  `test_file`; the server derives it (`derivePlanFields` / `fillRedGreenTestFiles`, `server/src/jobs/taskPlanDerive.ts`,
  `server/src/jobs/taskPlanFillTestFile.ts`) from the task's first non-test file, so a task whose files are all test files gets none;
  then `validatePlan`'s red/green rule rejected it ("Task N has no test_file. Give task N a test_file ..."), a field the model cannot
  send. No answer could pass.
  (1) **The red/green test_file rule skips a task whose files are all test files.** In `validatePlan`, the red/green test_file check
  applies to a task that is neither config-only nor made only of test files (`task.files.every(isTestFile)`); such a test-only task
  needs no separate `test_file` (its own files are its tests). A test-only task that does carry a `test_file` is not newly checked
  for it either. Every other plan check is unchanged and still applies to test-only tasks, including the existing "a new test added
  after its code cannot fail first" rule (so red/green is not weakened for new test files), the unit-command checks and the "test
  file must exist or be one of the task's files" check.
  (2) **Derivation is unchanged.** A test-only task still gets no derived `test_file`, and a missing or refused command still
  becomes "" (M63zzzj-AC179b), which at check time runs the project's own unit command (M63zzy), covering the task's test files.
  Such a task has no `test_file`, so it does not take the red stage (`taskRedGreen.ts`), as for a config-only task.
  (3) **Tests.** validatePlan with `redGreen: true` accepts a test-only task on existing test files with no `test_file` (after a
  source task), still rejects a source task with no `test_file`, and still rejects a new test-only task placed after its code
  ("cannot fail first"); replaying this run's three plan replies
  (`server/fixtures/plan-replies/replies/2026-11-10T09-15-42-004Z-3eoj75__253197be__plan-{1,2,3}.json`) through derive + validate in a
  red/green context built by hand from the fixture (its context is "context incomplete" for project commands, so the TypeScript
  kit commands are used, as for the j39xin and nclx53 replays) gives no reason naming `test_file` and, where the test files exist in
  the fixture's files, accepts the plan.
  (4) Unchanged: every prompt and schema, plan derivation, the merge of a test-only task into a source task (diagnosis option 2, not
  taken), rewording of other test_file reasons (not taken), the red stage, the plan retry count. The plan replay keeps every
  accepted id and the red replay its score. Existing tests' assertions are unchanged (new tests only); tests may change only their
  made-up model answers with assertions unchanged (owner's standing class-level OK), each edit listed in Evidence. Any other
  existing expect line changing is a stop for the owner.
- [FR195] **A red-stage test that names one of its task's own files with a "./" path next to it (`"./App.css"` in `src/App.test.ts`) is not turned down as reading a file outside the task** (added
  2026-11-10, fix loop round 5 (FR137 steps 3 and 4) during the job-model trial: run 2026-11-10T09-50-36-124Z-q4z53o, diagnosis
  `.harness/evidence/e2e/2026-11-10T09-50-36-124Z-q4z53o/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies.)
  In plain words: in run 2026-11-10T09-50-36-124Z-q4z53o of the test feature, job 0005d750 ("Build the form screen layout and styles")
  stopped on its first task (files `src/App.css`, `src/App.tsx`; test file `src/App.test.ts`). The red stage turned the test down
  twice with "src/App.test.ts reads App.css, which this task may not create. Test only this task's files: src/App.css, src/App.tsx."
  The tests held `const cssPath = "./App.css";` and `vi.mock('./App.css', ...)`: string literals that are not import specifiers
  (`SPECIFIER_PREFIX`), so `literalCandidate` (`server/src/jobs/redTestShape.ts`) read them from the project root
  (`App.css`, not `src/App.css`); its next-to-the-test fallback (FR185 (2)) runs only for literals with no "/", and the FR185 (3)
  safety net (`splitOutOfTaskPaths`) compares exactly, so the task's own file was named as outside the task. The third try, a fresh
  conversation, dropped the task's code and was turned down for fixed values; the worker then asked a question nobody answers.
  (1) **A "./" or "../" literal is read from the test file's folder.** In `literalCandidate`, a literal starting with `./` or `../`
  is resolved with `resolveSpecifier(testFile, literal)`, as `importCandidate` does; it is not a candidate when that path is the
  test file, a task file or an existing file, and also not when its root-relative reading is a task file or an existing file. When
  flagged, the path named is the one resolved from the test file's folder (`./Other.css` in `src/App.test.ts` is named
  `src/Other.css`). A literal without a leading `./` or `../` (for example `src/App.css`, `vite.config.ts`) is read as before.
  (2) **Backstop.** `outOfTaskDecision` also drops (as a checker fault, recorded and never sent to the worker) a flagged path whose
  reading next to the test file (`resolveSpecifier(testFile, "./" + path)`) is one of the task's files. `splitOutOfTaskPaths`'s
  existing behaviour and signature are kept (a new optional argument or a separate step is allowed).
  (3) **Tests.** New red/green unit cases with test file `src/App.test.ts` and task files `src/App.css`, `src/App.tsx`: each of
  `const cssPath = "./App.css";`, `vi.mock('./App.css', () => ({}))` and `mock.module("./App.css", ...)` gives no out-of-task
  paths; `"./Other.css"` (not a task file, not existing) is still flagged as `src/Other.css`; the backstop drops a flagged `App.css`
  for that test file and task. Replaying this run's red tests
  (`server/fixtures/red-tests/tests/2026-11-10T09-50-36-124Z-q4z53o__0005d750__t0-a{1,2}.json`) through the out-of-task check gives no out-of-task path.
  (4) Unchanged: import-specifier handling (`importCandidate`), test-title skipping, bare-name handling (FR185 (2), FR191), every
  prompt and schema, the other red-stage checks (including "compares fixed values"), the split, and the runner's handling of task
  questions (side issues, not part of FR195). The red replay gets none wrong outside known-wrong.json and the plan replay keeps every
  accepted id. Existing tests' assertions are unchanged (new tests only); tests may change only their made-up model answers with
  assertions unchanged (owner's standing class-level OK), each edit listed in Evidence. Any other existing expect line changing is a
  stop for the owner.
- [FR196] **Every task, plan, scenario and test file path the server compares, stores or matches goes through one path tidier, so `/src/main.tsx`, `./src/main.tsx` and `src/main.tsx` are one file everywhere** (added
  2026-11-10, owner's requirements round in chat. Agreement: owner's answer 2026-11-10 in chat, word for word, recorded in Decisions / Clarifications 2026-11-10 "Path tidier, certain-only out-of-task check and resume from a saved run" (answer "Yes plan these fixes, is there a way where we can run each increment on a saved run and then update the saved run with this run to allow us to very quickly iterate through the issues rather than rerunning from scratch each time"; build order "Let's do the resume from saved run approach"), plus FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Built after FR198 (owner: "Let's do the resume from saved run approach").)
  In plain words: of the last 13 fix-loop fixes, 7 patched the red-stage "test reads a file outside its task" check
  (`server/src/jobs/redTestShape.ts`: `outOfTaskPaths`, `literalCandidate`, `outOfTaskDecision`, `splitOutOfTaskPaths`;
  M63zzzk, l, m, o, s, u, y) and 3 patched which task owns which file or scenario (M63zzzt, v, w). Most were one more spelling of the
  same path. Run 48 (2026-11-10T10-31-13-818Z-9hursh, diagnosis `.harness/evidence/e2e/2026-11-10T10-31-13-818Z-9hursh/diagnosis.md`, its
  fix diagnosed in commit a02cb854 and not built separately: this requirement covers it) added `/src/main.tsx` (a web-root URL inside
  index.html, found by `scenarioFilePaths`) to task 2's files as written; every tidy on the route strips only "./", so the task's own
  `src/main.tsx` was named outside the task three times and the job stopped.
  Ad-hoc path tidies found in `server/src` at planning (2026-11-10, `grep` over non-test files; the build re-greps and records any
  difference): `stripDotSlash` (`/^(\.\/)+/`) in `taskPlanScenarioFiles.ts:15`, `planAccept.ts:65`, `taskPlanDerive.ts:23`,
  `taskPlan.ts:141`, `taskPlanPlaceholder.ts:16`, `taskPlanFillTestFile.ts:20`; the inline copy in `taskPlan.ts:100`
  (`isConfigOnlyTask`); `withoutDotSlash` and `resolveSpecifier` (`posix.normalize` after a join from the test's folder) in
  `redTestShape.ts:30, 42`, used by `taskCodeFiles`, `testUsesTaskFiles`, `importCandidate`, `literalCandidate`, `outOfTaskPaths`,
  `splitOutOfTaskPaths`, `outOfTaskReason`, `outOfTaskDecision`; `posix.normalize` / `posix.relative` climb-out handling in
  `redPaths.ts:99-132` (FR189); the inline `replace(/^(\.\/)+/, "")` in `jobs.ts:3959, 3964` (the red stage's file-owner map) and
  `jobs.ts:4125` (the manifest-edit check); the single `replace(/^\.\//, "")` in `planReplay.ts:48-49`; `scenarioFilePaths`,
  `givenFilePaths` and the checked-files helper in `settledCommandScenarios.ts:57-96` (paths kept as written); exact
  `taskFiles.includes(...)` comparisons in `workerTurn.ts:132` (the worker edit allow-list) and `taskGuards.ts:96` (the changed-files
  guard); `pathInsideWorktree` in `taskPlan.ts:110`. Not path tidies of task/plan paths and left alone: `allowList.ts:84` (`leaves`, a
  command argument test), `checkMenu.ts:496, 542` (menu step values), `stepDefinitions.ts:81`, `stepReview.ts`, `workerActions.ts`
  (`resolveInside`, the filesystem safety check, which stays the last word on reads and writes).
  (1) **One pure function.** A new `server/src/jobs/projectPath.ts` exports `projectPath(raw, opts?)` (no file system, no
  mutation) with `opts` `{ base?: string (a project-relative folder, e.g. the test file's folder), fromBase?: "dotted" | "dotted_or_bare",
  projectRoot?: string (the absolute worktree path) }`. It returns `{ ok: true, path, tidied }` (`path` canonical: project-relative,
  posix separators, no leading "./" or "/", no "." or ".." segments, no trailing "/"; `tidied` lists what changed: `dot_slash`,
  `root_slash`, `collapsed`, `from_base`, `under_root`) or `{ ok: false, kind, raw }` with `kind` one of `climbs_out` (it leaves the
  project after collapsing), `absolute_outside` (an absolute path not under `projectRoot`, a `~` path, a drive letter, or a leading
  "/" whose first segment is a system top folder: Users, home, tmp, var, etc, usr, private, opt, System, Volumes, Library, Applications,
  bin, sbin, dev, proc, root, mnt), `empty` (blank or the project root itself) or `not_a_path` (contains a backslash, a NUL or a
  newline). Rules in order: trim; reject blanks; an absolute path under `projectRoot` loses that prefix (`under_root`); any other
  leading "/" is read web-root style as project-relative (`root_slash`, so `/src/main.tsx` is `src/main.tsx`) unless its first
  segment is a system top folder; with `base` and `fromBase: "dotted"` a `./x` or `../x` is joined to `base` (`from_base`), with
  `"dotted_or_bare"` a bare `x` (no "/") is too; then collapse (`a/../b` is `b`, `./` dropped). It never silently "fixes" a path that
  leaves the project: that is reported. Helpers in the same module: `samePath(a, b, opts?)` (both tidy and are equal),
  `canonicalFiles(list)` (tidied, order kept, repeats dropped, the not-ok entries returned separately).
  (2) **Every place that compares, stores or matches task/plan/scenario/test paths uses it**, replacing each copy listed above:
  plan acceptance and derivation (`planAccept.ts`, `taskPlanDerive.ts`, `taskPlan.ts` comparisons and `isConfigOnlyTask`,
  `taskPlanPlaceholder.ts`, `taskPlanFillTestFile.ts`), scenario-file placement (`placeScenariosWhereTheirFilesAre`,
  `carryCheckedFilesWithMovedScenarios`, which add a path in its canonical form, and do not add one that is not ok, recording a
  `plan_path_refused` event naming it and its kind), the split checks (`acceptPlanReply` split mode), the worker edit allow-list
  (`applyEdit`: an edit to `./src/a.ts` is allowed when the task lists `src/a.ts`, and is written to the canonical path) and the
  changed-files guard (`runGuard`, compared canonical), the red-stage out-of-task checks (`redTestShape.ts`, `redPaths.ts`: the
  climb-out case is `projectPath`'s `climbs_out`), the file-owner map and manifest check in `jobs.ts`, `planReplay.ts`, and the
  helpers in `settledCommandScenarios.ts` (their outputs stay as written; their callers compare canonical).
  (3) **Stored canonical.** From plan acceptance on, a task's `files` and `test_file` are stored canonical: the last step of the
  shared accept step (`acceptPlanReply`, plan and split mode) rewrites them and records one `plan_paths_tidied` event (one clause per
  change, e.g. `task 2: /src/main.tsx -> src/main.tsx`; none when nothing changed). A job stored before this change still works,
  because every comparison tidies both sides. Model-written plan files keep today's validatePlan check: a model-written absolute
  path or one with ".." is still turned down with today's reason (`taskPlan.ts:110`, `pathInsideWorktree`, unchanged), so the web-root
  reading applies to server-added paths, stored lists and test paths only.
  (4) **Run 48's case is accepted.** With task files `vite.config.ts, index.html, /src/main.tsx, tsconfig.json` and test file
  `vite.config.test.ts`, a test reading `./src/main.tsx` or the text `src/main.tsx` gives no out-of-task path and no turn-down; run
  9hursh's plan reply (`server/fixtures/plan-replies/replies/2026-11-10T10-31-13-818Z-9hursh__f88d18c6__plan-1.json`) through
  `acceptPlanReply` stores `src/main.tsx`; its red tests (`server/fixtures/red-tests/tests/2026-11-10T10-31-13-818Z-9hursh__f88d18c6__t1-a{1,2,3}.json`)
  are not turned down for reading `src/main.tsx`. These fixtures (untracked at planning) are committed by the build.
  (5) **Table-driven unit test** of `projectPath` covering every spelling seen in the 48 runs' diagnoses: `./App.css` from
  `src/App.test.ts` (q4z53o), bare `App.css` / `index.html` next to the test (vzcoje), `../vite.config.ts` from a root-level test
  (i35hy6, climbs out), the absolute worktree path `/Users/ryankenny/.phone-models-test/worktrees/<id>/vite.config.ts` (i35hy6: under
  root with `projectRoot`, absolute outside without it), `/src/main.tsx`, `./src/main.tsx` and `src/main.tsx` (9hursh), `./+page.svelte`
  and `+page.svelte` (c0sinu), `./main` (rbu9pd, extension resolution stays with the caller), `././src/a.ts`, `src/lib/../a.ts`,
  `src/`, `.`, `""`, `~/x`, `C:\x`, `/etc/passwd`, and `@vitejs/plugin-react` (nclx53; a scoped package name is returned as a path and
  telling it apart stays with its existing callers).
  (6) **Proof before running.** The plan replay (FR179) keeps every accepted id (newly accepted ids are added to `accepted.json`)
  and the red replay (FR186) gets none wrong outside `known-wrong.json` (ids may only be removed); both scores are printed before and
  after in Evidence. The milestone's last validation step is one resumed run (FR198) from the latest checkpoint (Run 48 if no
  later run exists): it records whether job f88d18c6's task 2 still gets turned down for `src/main.tsx` (expected: it does not)
  and where the resumed run stopped; a later stop is recorded and goes to the fix loop, it is not a failure of this requirement.
  (7) Unchanged: every prompt and schema, `resolveInside` (the file-system safety check), the red stage's other checks, the
  certain-only rule (FR197, its own milestone), the split prompt and retry count. Existing tests' assertions are unchanged (new tests
  only), except as listed under "Needs owner OK" in the milestone; made-up model answers may be edited with assertions unchanged
  (owner's standing class-level OK), each edit listed in Evidence. Any other existing expect line changing is a stop for the owner.
- [FR197] **The red stage turns a test down for reading a file outside its task only when that is certain; an unsure case is let through and shown as a warning in the run report** (added
  2026-11-10, owner's requirements round in chat. Agreement: owner's answer 2026-11-10 in chat, word for word, recorded in Decisions / Clarifications 2026-11-10 "Path tidier, certain-only out-of-task check and resume from a saved run" (answer "Yes plan these fixes, is there a way where we can run each increment on a saved run and then update the saved run with this run to allow us to very quickly iterate through the issues rather than rerunning from scratch each time"; build order "Let's do the resume from saved run approach"), plus FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Built after FR196.)
  In plain words: today the red stage's out-of-task check (`outOfTaskPaths` + `outOfTaskDecision`, called from `redContentCheck`)
  turns a test down whenever a string in it might name a missing file the task does not list. A wrong turn-down cannot be fixed by
  the worker and ends the job, costing a whole run; a wrongly allowed read is caught later anyway (green, the guard, the checks).
  (1) **Only clear cases turn a test down.** With the new option `outOfTask: "certain_only"` (passed by `jobs.ts`'s red check and by
  the red replay; callers that do not pass it keep today's behaviour, so the existing pure-function tests stand), a flagged path,
  after the FR196 tidier, turns the test down only when (a) it climbs out of the project (`projectPath` kind `climbs_out` or
  `absolute_outside`), or (b) it is a file owned by another task of the same plan (the existing `fileOwners` map, compared canonical)
  and is not this task's file, or (c) it is named word for word, as a whole path token, in a later job's planned request in the
  feature's plan (`feature.plan.jobs[k].request` for k after the current job; `jobs.ts` passes these as `laterJobFiles`, path to job
  number) and is not this task's file. The reason is today's `outOfTaskReason` text, with " (they belong to task N)" as today and
  " (they belong to job N)" for (c).
  (2) **Every other flagged path is allowed and recorded**: a literal that may not be a path, a name that resolves to one of the
  task's own files from any reasonable base (the root, the test's folder, bare next to the test), a file that already exists, or a
  missing file nobody owns. Each allowed one is a `red_out_of_task_warning` event (`task N: <test file> reads <paths>, which no task
  owns; let through`), never sent to the worker and never a turn-down; the FR185 checker-fault event is unchanged.
  (3) **Shown in the run report.** The e2e runner's report.md gains a "## Out-of-task warnings" section listing each such event by
  job, only when there is at least one (a run with none has today's report).
  (4) **Proof.** The FR186 red replay with `certain_only`: no good test newly turned down, no fake newly accepted (the tbjuyo fake,
  which reads files later tasks own, stays turned down); the q4z53o (0005d750 t0-a1, t0-a2) and 9hursh (f88d18c6 t1-a1..a3) red tests
  are added to `labels.json` as good, with their diagnoses; the before/after score line is printed in Evidence; ids that become
  right are removed from `known-wrong.json`. The milestone's last validation step is one resumed run (FR198) from the latest
  checkpoint, recording any `red_out_of_task_warning` events and where it stopped (a later stop goes to the fix loop).
  (5) Unchanged: `outOfTaskPaths`, `outOfTaskReason`, `splitOutOfTaskPaths` and `outOfTaskDecision` without the option; every
  other red check; prompts and schemas. Existing tests' assertions unchanged (new tests only); made-up model answers may be edited with
  assertions unchanged (owner's standing class-level OK), each edit listed in Evidence. Any other existing expect line changing is a
  stop for the owner.
- [FR198] **A test run can start again from a saved run's stuck task on the current code, and each resumed run is saved as the next starting point** (added
  2026-11-10, owner's requirements round in chat; this is the owner's question. Agreement: owner's answer 2026-11-10 in chat, word for word, recorded in Decisions / Clarifications 2026-11-10 "Path tidier, certain-only out-of-task check and resume from a saved run" (answer "Yes plan these fixes, is there a way where we can run each increment on a saved run and then update the saved run with this run to allow us to very quickly iterate through the issues rather than rerunning from scratch each time"; build order "Let's do the resume from saved run approach"), plus FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Built first (owner: "Let's do the resume from saved run approach").)
  In plain words: a fresh run spends about 9-14 of its 12-28 minutes on the feature's questions before any job starts, and every fix
  so far was in a job. Starting again from the saved state just before the stuck task, on the new code, tests a fix in a few minutes;
  the resumed run is saved too, so the next fix starts from there.
  (1) **Checkpoint.** A checkpoint is a saved run's test-server state plus its evidence folder. The state is the moved-aside
  snapshot (`~/.phone-models-test/moved-aside/<stamp>-<project>/`: projects.json-entry.json, projects/, features/, jobs/, worktrees/,
  step-library/; `server/scripts/test-server.ts` `moveAside`) or, for the latest run, the live test home. Note the offset: the
  snapshot stamped just before run R's id holds the previous run's state. The mapping run id -> snapshot is made explicit, never by
  timestamps: `moveAside` takes an optional `runId` (CLI `--run-id`, passed by the driver and by `--resume-from`: the run whose state
  is being moved) and writes `run.json` { run_id, feature_ids, job_ids, moved_at } into the snapshot; a snapshot without `run.json`
  matches a run only when exactly one snapshot holds `features/<id>.json` with the id in that run's evidence `feature.json` (an exact
  id match). No match, or more than one, is "no checkpoint".
  (2) **`e2e-runner --resume-from <run id>`** (a new module, e.g. `server/scripts/e2e-checkpoint.ts`, with the runner and driver
  calling it): (a) stops the test server; (b) moves the live state aside (an ordinary move-aside with `run.json`), so the latest run
  becomes a snapshot like the others; (c) copies (APFS clone where available, never moves, so the checkpoint stays reusable) that
  run's projects.json entry, project folder, features, jobs, worktrees and step library back into the test home at their original
  paths (git worktree links are absolute, so a different home is refused); refused when anything is already there; (d) rewinds the
  stuck job to the start of the task that got stuck: worktree `git reset --hard` to that task's starting commit (the commit of the
  previous task's `task_committed` event, resolved to exactly one commit of the job branch, or `worktree.base_commit` for task 1) and
  `git clean -fd` (not ignored files, so node_modules stays); a split of that task undone (the plan's sub-tasks replaced by the
  `task_splits` entry's `original`); that task's attempts, ladder, red/green state and stuck mark cleared (`stuck` null, a pending
  `task_question` / package / library-step request marked unanswered as the server's own restart does, `protected_tests` kept only
  where the file at the starting commit has that hash); job state `interrupted`, `waiting_for` null, `stage` `working`, `current_task`
  that task, and one `rewound_for_resume` event naming the run, task and commit; the feature back to `running` with its pause
  fields cleared when it was paused on that job; earlier finished jobs, committed tasks, feature questions and answers, approved
  scenarios, frozen checks and the plan kept; (e) starts the test server on the current code; (f) `POST /v1/jobs/{id}/resume` (the
  existing FR75 route: it accepts an interrupted job, resets to the last commit, and `runJob` restarts at `current_task` with a fresh
  ladder); (g) drives the rest of the run exactly as a fresh run does (the same answers, approvals, sign-offs and stops), skipping
  only project and feature creation, questions and plan approval. The rewind edits saved records only while the server is stopped.
  (3) **Never guesses.** If the stuck point is before any job started (feature questions, scenario or plan approval, or job 1
  before its tasks began, i.e. job 1 not in stage `working`), or the restore or rewind cannot be done safely (no checkpoint; a
  starting commit that does not resolve to one commit; a split that cannot be undone exactly; the feature not running or paused on
  that job; a job field the resume path reads that the rewind does not know how to set), it says so in one plain line and does a
  fresh run instead. A later job stuck in planning or checking (job 2 or after) is resumed at that stage (the job is set
  `interrupted` with its stage kept; FR75 restarts the stage).
  (4) **The chain.** The resumed run writes its own evidence folder; report.md says `- Resumed from: <run id> at job N task M`
  (absent on a fresh run) and its job-try counts cover events after the rewind only; its state becomes a snapshot with `run.json`
  at the next move-aside, so it is the next checkpoint.
  (5) **Driver.** After a fix is built and reviewed, the next run resumes from the last run's checkpoint instead of starting
  fresh when the fault is at or after the resume point: the diagnose session also writes `fault_stage` in diagnosis.json (one of
  `questions`, `scenarios`, `feature_plan`, `job_plan`, `task`, `final_checks`, `other`), and the driver derives `resume_ok`
  mechanically and writes it with its reason to the run's fix-plan.json: true only when a checkpoint resolves, the stuck point is
  resumable under (3), `fault_stage` is `task` or `final_checks` (or `job_plan` with the stuck job still in its planning stage, so
  the resume re-plans it on the new code), and the fix milestone's diff (baseline..HEAD) touches no earlier-stage file. The
  earlier-stage list is fixed in the driver: the feature questions, feature plan, feature checks, scenario and check-menu modules
  (e.g. `featureQuestions.ts`, `featurePlan.ts`, `featureChecks*.ts`, `featureJobChecks.ts`, `checkMenu.ts`, `scenarios.ts`,
  `settledCommandScenarios.ts`), and, when the stuck job is past planning, the plan-making modules (`planAccept.ts`, `taskPlan*.ts`),
  because the kept plan was made by the old code; otherwise a fresh run. `--resume-from` given by hand is always allowed and prints
  what was kept (a milestone's own validation resume uses it). A resumed pass is reported as "passed from checkpoint" and is confirmed by one fresh full run before the loop counts a
  pass. The run table gains a "Resumed from" value per run.
  (6) **Replay first.** Before each resumed live run the driver runs `cd server && bun test src/jobs/planReplay.test.ts
  src/jobs/redReplay.test.ts` (seconds) and stops with one plain message (an FR137 stop) when either fails.
  (7) **Tests**, with a temp test home and the fake model (`server/scripts/fake-ollama.ts` / `e2e-stub-model.ts` patterns): restore +
  rewind leaves earlier tasks' commits intact and the stuck task fresh (no attempts, no stuck mark, worktree at the starting commit);
  a split of the stuck task is undone; the resumed job runs on the current code; a run stuck before job 1's tasks falls back to a
  fresh run; a snapshot carries its run id and the mapping refuses ambiguity; the driver picks resume vs fresh from `fault_stage`,
  the checkpoint and the changed files; the replay gate stops the driver.
  (8) **Real proof.** One real resume of Run 48 (2026-11-10T10-31-13-818Z-9hursh, live in `~/.phone-models-test` at planning) on
  this milestone's code, through the test server only (the owner's real server is read-only as today): job f88d18c6 restarts at
  task 2 from task 1's commit. It is expected to stop the same way (the leading-"/" fix is FR196); that proves restore, rewind and
  resume end to end and creates the first chained checkpoint.
  (9) Unchanged: the server's job and feature code and routes (the rewind is a test-tool step on saved records, and resume uses
  the existing route), every prompt, the runner's answers and its never-retry rule, the owner's real server. Existing tests'
  assertions unchanged (new tests only), except as listed under "Needs owner OK" in the milestone. Any other existing expect line
  changing is a stop for the owner.
- [FR199] **A plan task whose scenarios are all "keeps working" is not run as a red/green task: in a plan it is folded into the task before it, and a lone one is run as a check only** (added
  2026-11-10, fix loop round 1 (FR137 steps 3 and 4): run 2026-11-10T21-57-38-393Z-3lrcym, diagnosis
  `.harness/evidence/e2e/2026-11-10T21-57-38-393Z-3lrcym/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change), parts (1) and (3); part (2) is not taken. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies.)
  In plain words: in run 2026-11-10T21-57-38-393Z-3lrcym of the test feature, job 0255bb28 ("Style the screen") was planned as two
  tasks: task 1 `src/styles.css`, and task 2 "Verify that the HTML structure in index.html contains the necessary elements" (files
  `index.html`, test file `index.test.ts`, only scenario "keeps_working: HTML structure exists", labelled keeps working). Task 2 had
  nothing to build, so no test could fail before its code was written; the red stage turned all three tries down ("no test change",
  "the new test passed before any code was written") and the worker asked a question nobody answers. The plan was legal under
  today's coverage rule (`validatePlan`, `server/src/jobs/taskPlan.ts` ~253: every approved scenario, keeps-working included, is named
  by a task), and `usesRedGreen` (`server/src/jobs/taskRedGreen.ts:21`) put it under the red/green rule anyway.
  (1) **Fold at plan acceptance.** In `acceptPlanReply` (`server/src/jobs/planAccept.ts`), plan mode only (never split mode, whose
  "2 or more tasks" check stays as it is), after `validatePlan` and before `gateSharedScenariosLate`: a task with at least one
  scenario, every one of them labelled `keeps_working` in the approved scenarios, is dropped when the plan has another task that
  names at least one `new` scenario; its scenarios are appended (no duplicates, order kept) to the nearest earlier task that names a
  `new` scenario, or the first later one when none is earlier. Its files are not carried by this step (the existing placement steps
  add a file a moved scenario checks, as today). One `plan_normalised` event per drop, detail
  `Task N only re-checks keeps-working scenarios ("a", "b"); dropped, its scenarios moved to task M`. A task that is not dropped
  (no task with a `new` scenario exists) is left in the plan as it is. `acceptedCount` stays the count `validatePlan` accepted.
  (2) **Check-only task.** `usesRedGreen` gains an optional argument, the names of the job's approved keeps-working scenarios; when
  given and every scenario the task names is one of them (and it names at least one), it returns false. jobs.ts passes it. Such a
  task in a red/green job runs as a check-only task: before any worker turn, the task's scenarios and unit test command are run once
  on the task's starting commit; if all pass, the task is done with no change and no commit, recorded as one
  `task_check_only_passed` event (`task N: its keeps-working scenarios pass already; nothing to build`); if any fail, the task runs
  today's single flow (no red stage). A task outside a red/green job is unchanged.
  (3) **Unchanged.** The coverage rule in `validatePlan` and its reason text, the planner prompt in `planTasks` (`jobs.ts` ~2764,
  "the keeps working scenarios included, must be listed under at least one task"), every prompt and schema, the split, the red
  checks, the job's final checks, and the runner's handling of task questions (a side issue). Part (2) of the diagnosis (coverage
  for `new` scenarios only, with the planner text changed to match) is not taken, because existing tests assert both the coverage
  turn-down for an uncovered keeps-working scenario (`server/src/http/jobsPlanReplay01.test.ts:95`) and the planner text (`:107`,
  `server/src/http/jobsPlanThirdAttempt.test.ts:161`).
  (4) **Tests.** New tests only: this run's plan reply (`server/fixtures/plan-replies/replies/2026-11-10T21-57-38-393Z-3lrcym__0255bb28__plan-1.json`,
  which replays as "context incomplete" because its project commands were not recorded, so through `acceptPlanReply` with a
  hand-built TypeScript red/green context from the fixture's scenarios and files) is accepted as one task carrying all three
  scenarios with one `plan_normalised` drop event; a lone keeps-working-only task is kept; split mode never drops; `usesRedGreen`
  returns false for a keeps-working-only task when the names are given and today's value without them; a job-API test with the fake
  model shows a lone keeps-working-only task in a red/green job finishing with `task_check_only_passed`, no red stage and no worker
  turn when its checks pass, and running the single flow when they fail. The plan replay keeps every accepted id and the red replay
  gets none wrong outside known-wrong.json. Existing tests' assertions are unchanged (new tests only); tests may change only their
  made-up model answers with assertions unchanged (owner's standing class-level OK), each edit listed in Evidence. Any other existing
  expect line changing is a stop for the owner.
- [FR200] **A red-stage test naming a task file with the wrong file ending is corrected to the task file, and a locked test that keeps clashing with the approved scenarios is sent back for a rewrite** (added
  2026-11-10, fix loop round 2 (FR137 steps 3 and 4): run 2026-11-10T22-54-57-027Z-xpsbb1, diagnosis
  `.harness/evidence/e2e/2026-11-10T22-54-57-027Z-xpsbb1/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change), parts (1) and (2). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies.)
  In plain words: in run 2026-11-10T22-54-57-027Z-xpsbb1 of the test feature, job 920e21e8 ("add index.html") had one task (files
  `index.html`, `src/styles.css`, `src/app.ts`; test file `index.test.ts`). The approved scenario checks that `index.html` contains
  `src/app.ts`, but the red-stage test checked `expect(html).toContain('src="./src/app.js"')`. Red passed and the test was protected
  (`server/src/jobs/jobs.ts` ~3541), so the worker swung between `app.ts` (unit check fails) and `app.js` (scenarios fail); the split
  gave no usable split and the job stopped on a task question nobody answers. No page can pass both.
  (1) **Near-miss task-file paths are corrected at red.** A new pure step in `redContentCheck` (`server/src/jobs/redContent.ts`),
  after `correctClimbingPaths` and before the other checks: in the test's code (not comments), each string or template literal, or a
  path-like part of one (with or without a leading `./`, alone or inside an attribute such as `src="..."`), that is a project path
  (through `projectPath`) which is not a task file and does not exist, and whose folder and base name match exactly one task file
  whose file ending differs, both endings in the JavaScript/TypeScript family (`.ts .tsx .js .jsx .mjs .cjs`), is rewritten to that
  task file's path, keeping its own `./` prefix and the text around it (`'src="./src/app.js"'` becomes `'src="./src/app.ts"'`). The
  corrections come back in a new optional result field `endingsCorrected` (`{ before, after }[]`; absent when none), not in
  `pathsCorrected`, so the climbing-path results and texts stay as they are. The red stage records them as one
  `red_test_paths_corrected` event with its own detail (`task N: index.test.ts: ./src/app.js -> ./src/app.ts (the file ending did not
  match the task file src/app.ts)`) and adds a worker feedback line saying the server changed the path to the task's file. When two
  or more task files could match, nothing is rewritten and the test is turned down with a plain reason naming the path and the
  candidates. A path that exists or is a task file is never touched.
  (2) **A locked test that clashes with the scenarios goes back to red.** In a red/green task, while one protected red test (same
  path and content) is in force: when a green check fails at the unit check and an earlier green check of this task passed the unit
  check but failed the scenarios, the server runs the task's scenarios check once on the current tree (recorded as a check record);
  when they pass, the test and the scenarios contradict each other. The same holds in the other order (a green check fails at the
  scenarios after the unit check passed, and an earlier green check of this task failed at the unit check while the server's
  scenarios run on that tree passed). On a clash, once per task: green stops, one `red_test_scenarios_clash` event is recorded
  (`task N: index.test.ts and the approved scenarios ask for different things; the test goes back to red`), the test leaves
  `job.protected_tests` and is removed from the worktree, and the task gets a fresh red stage whose feedback carries both failure
  outputs (first lines) and says the test must agree with the frozen scenarios. This happens before any split or task question and
  does not use up a ladder attempt. A second clash in the same task takes today's path (split, then task question).
  (3) **Unchanged.** Every prompt and schema, `correctClimbingPaths` and its texts, the out-of-task, fixed-values, always-throws and
  no-checks red checks, the split, the ladder and its counts, the frozen scenarios, the job's final checks, and the runner's handling
  of task questions (a side issue).
  (4) **Tests.** New tests only: this run's red test (`server/fixtures/red-tests/tests/2026-11-10T22-54-57-027Z-xpsbb1__920e21e8__t0-a1.json`,
  committed with this plan) through `redContentCheck` with its task files gives reason null, `src="./src/app.ts"` in the source and one
  `endingsCorrected` entry; an existing file and a task file are left alone; a path in a comment is left alone; two candidate task
  files (`src/app.ts`, `src/app.tsx`) turn the test down; a job-API test with the fake model shows the clash (unit fails with
  scenarios passing, unit passes with scenarios failing) leading to one `red_test_scenarios_clash` event, the test unprotected and a
  fresh red stage before any split or task question. The plan replay keeps every accepted id and the red replay gets none wrong
  outside known-wrong.json. Existing tests' assertions are unchanged; tests may change only their made-up model answers with
  assertions unchanged (owner's standing class-level OK), each edit listed in Evidence. Any other existing expect line changing is
  a stop for the owner.
- [FR201] **A locked red test that passes alone but fails alongside the other tests in its file, or that the worker keeps trying to change while green cannot pass it, is sent back to red once instead of ending in a task question** (added
  2026-11-11, fix loop round 3 (FR137 steps 3 and 4): run 2026-11-11T00-26-16-109Z-ipthuz, diagnosis
  `.harness/evidence/e2e/2026-11-11T00-26-16-109Z-ipthuz/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change), parts (1) to (3). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies.)
  In plain words: in run 2026-11-11T00-26-16-109Z-ipthuz of the test feature, job 962ab0f9 ("send the input to /api/message, clear the field once the reply
  is OK") stopped in task 2's green stage. The red test `src/App.test.tsx` (fixture
  `server/fixtures/red-tests/tests/2026-11-11T00-26-16-109Z-ipthuz__962ab0f9__t1-a2.json`) records fetch calls in one array set once in `beforeAll` and never
  cleared, and test 3 asserts `calls.length` is exactly 1 after test 2's click has already added one; test 2, kept from task 1, says
  the field is empty straight after the click, which this task overturns. The test was protected, so every `src/App.tsx` failed the
  unit check (`Expected 1 Received 2`); the worker's three tries to fix the test were refused ("src/App.test.tsx is not one of this
  task's files"), the loop guard fired (`same_error`), the fresh retry failed and the job stopped on a task question nobody answers.
  The FR200 (2) way back to red only covers a clash with the frozen scenarios, not a clash inside the test file.
  (1) **Isolation check.** In a red/green task's green loop, while one protected red test (same path and sha256) is in force and the
  project's unit runner is `bun test`: when a green check fails at the unit check, the server takes the failing test names from the
  output (the `(fail) <describe> > <name>` lines), and runs each one alone in the same tree (the unit command on the test file with a
  name filter that selects exactly that test; at most 3 names, each run recorded as a check record, not a failed check and no
  check_failed event). This is done at most once per protected-file hash per task, remembered next to `clashMemory`. When any test
  passes alone but failed in the full file, the test file leaks state between tests.
  (2) **Back to red on a leak.** Once per task, the same way as the FR200 (2) clash: green stops, one `red_test_isolation_clash` event
  is recorded (`task N: <test file>: "<test name>" passes alone but fails after the other tests; the test goes back to red`), the test
  leaves `job.protected_tests`, the worktree is reset to the last commit and the test file removed, and the task gets a fresh red stage
  whose feedback names the tests, carries the unit failure (first lines) and says in plain words that the tests share state (for
  example a list of calls that is never cleared) and that shared mocks and recorded calls must be reset in `beforeEach`. This happens
  before any split or task question and does not use up a ladder attempt.
  (3) **Backstop when the worker keeps trying to change the locked test.** When the green loop of a red/green task would end with the
  loop guard, or the fresh retry of that task fails at green, and during that attempt at least one of the worker's edits to the
  protected test file was refused as "not one of this task's files", the task goes back to red once per task instead (one
  `red_test_send_back` event: `task N: <test file> could not be passed and the worker asked to change it; the test goes back to
  red`), the same way as (2), with the last unit failure in the feedback and a line saying red may change an earlier task's assertion
  when this task's goal overturns it, while the frozen scenarios stay as they are. At most one of (2) and (3) per task; a second one,
  or one after an FR200 (2) clash in the same task, takes today's path (split, then task question).
  (4) **Unchanged.** Every prompt and schema, the FR200 (2) clash path and its texts, the red checks, the split, the ladder and its
  counts, the loop guard's own rules, the frozen scenarios, the job's final checks, Python projects (no isolation runs), the plan's
  file list (the diagnosis's side note about a web address added as a task file, its part (4), is not taken here), and the runner's
  handling of task questions.
  (5) **Tests.** New tests only: a pure test of the failing-name parser on bun output (describe and name, several failures, no
  failures); a test that runs this run's locked test file (the fixture above) with the green `src/App.tsx` of model call 70 in job
  962ab0f9's record (`.harness/evidence/e2e/2026-11-11T00-26-16-109Z-ipthuz/jobs/962ab0f9-056b-4737-898e-eaf0430a7320.json`, committed as a fixture by the
  build) in a temp project and finds test 3 passes alone and fails in the full file; a job-API test with the fake model showing a
  leaking protected test leading to one `red_test_isolation_clash` event, the test unprotected and a fresh red stage before any split
  or task question, and a second one taking today's path; a job-API test showing refused edits to the protected test followed by the
  loop guard leading to one `red_test_send_back` event and a fresh red stage. The plan replay keeps every accepted id and the red
  replay gets none wrong outside known-wrong.json. Existing tests' assertions are unchanged; tests may change only their made-up
  model answers with assertions unchanged (owner's standing class-level OK), each edit listed in Evidence. Any other existing expect
  line changing is a stop for the owner.
- [FR202] **Resuming a saved run reads only that run's own feature and jobs, so another project's leftover records in the test home no longer turn every resume into a fresh run** (added
  2026-11-11, owner's answer in chat after the fix loop stopped at round 3 plan-fix (run 2026-11-11T03-20-52-773Z-66jqk4). Agreement: owner's answer 2026-11-11, word for word, recorded in Decisions / Clarifications 2026-11-11 "Resume reads only the run's own feature; jest added to the bun:test names" (Q2 "I also found why none of the 4 runs picked up from a saved run: every one started from scratch. There's an old leftover from a test on 6 November in the test server's folder. The resume step counts it as a second feature and gives up to be safe. Fix: make the resume step only look at this test's own feature. Should I fix it before the loop carries on?", answer "Fix it first (Recommended)"), plus FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. Amends FR198 (2), (3), (5). Built before FR203.)
  In plain words: none of the fix loop's 4 runs of 2026-11-10/11 (3lrcym, xpsbb1, ipthuz, 66jqk4) resumed from a saved run; each run's
  fix-plan.json says `resume_ok` false, `run ... cannot be resumed (the saved state holds 2 features, not one)`. The run being resumed
  was still live in the test home, so previewResume (`server/scripts/e2e-checkpoint.ts` ~502-528) counted every `*.json` in
  `~/.phone-models-test/features`, and that folder also holds a stopped feature of another project
  (`740a3785-06a1-47d4-bb3f-3a164b876848.json`, project `m63zi-check-1793958789595`, created 2026-11-06). prepareResume
  (~382-384, "the checkpoint holds N features, not one") counts the same way in the snapshot folder. Snapshots written by
  moveAside (`server/scripts/test-server.ts` ~310, filesOfProject) already hold only the project's own records.
  (1) **The run's own feature.** previewResume and prepareResume pick the run's feature by, in order: the run's evidence feature.json
  id; else the checkpoint's run.json `feature_ids` when it names exactly one; else the feature records whose `project` is the run's
  project. Feature and job records whose `project` is another project (or whose id is not the run's feature, when the id is known) are
  ignored: not counted, not read as the stuck job, not copied. The result is "fresh" (one plain line, as today) only when the run's
  feature is missing, or when there are two or more features of this project and none can be told apart by the run's feature id; the
  line names the project (e.g. `the saved state holds 2 features of project e2e-front-end-screen, not one`).
  (2) **Other projects untouched.** prepareResume's move-aside of the live state and its restore leave every other project's feature,
  job, worktree, step-library and projects.json records byte for byte as they were; only the run's project is moved and restored.
  (3) **Unchanged.** resolveCheckpoint and liveRunId, run.json, the rewind (planRewind and RESUME_JOB_FIELDS), the driver's resume_ok
  rules (FR198 (5)) and replay gate, the runner's `--resume-from`, and every other fresh-run reason and its text.
  (4) **Tests.** New tests only: a temp test home with the run live plus a stopped feature (and a job) of another project, where
  previewResume says resumable at the stuck task and prepareResume restores and rewinds the run while the other project's records stay
  byte-identical; the same with the run in a moved-aside snapshot; two features of the run's own project with no evidence feature id
  still give "fresh". Existing tests' assertions are unchanged; any existing expect line changing is a stop for the owner.
- [FR203] **A red test that uses jest-dom matchers gets them registered when it runs, and `jest` is a bun:test name the red step adds to the import** (added
  2026-11-11, fix loop round 4 (FR137 steps 3 and 4): run 2026-11-11T03-20-52-773Z-66jqk4, diagnosis
  `.harness/evidence/e2e/2026-11-11T03-20-52-773Z-66jqk4/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change), items 1 and 2. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"), and the owner's OK for the one existing assertion it changes, recorded in Decisions / Clarifications 2026-11-11 "Resume reads only the run's own feature; jest added to the bun:test names" (Q1 "The loop stopped after 4 of its 10 runs. Its next fix would teach the server one more word that tests commonly use ('jest', as in jest.spyOn). An existing test checks that the server knows exactly 10 such words, so adding an 11th means that check would say 11. It's the same kind of change as the 12-to-13 table column. May the loop update that check and carry on?", answer "Yes, 10 to 11 (Recommended)"). FR150's standing rule applies. Built after FR202.)
  In plain words: in run 2026-11-11T03-20-52-773Z-66jqk4 of the test feature, job f85b01c3 ("Create the App component") stopped in task
  1's green stage. The protected red test `src/App.test.tsx` (fixtures
  `server/fixtures/red-tests/tests/2026-11-11T03-20-52-773Z-66jqk4__f85b01c3__t0-a1.json` and `__t0-a4.json`) calls jest-dom matchers
  (`toBeInTheDocument()`, `toHaveValue()`), and its first version also `jest.spyOn(...)`. Every green run failed with
  `TypeError: expect(...).toBeInTheDocument is not a function` (and `ReferenceError: jest is not defined`). The server's preload
  (`test/happydom.ts`, `server/src/jobs/domTestPreload.ts`) only registers happy-dom; FR188 adds only jest-dom's types, and only when
  the test imports jest-dom (attempt 4 does not); nothing calls `expect.extend` with jest-dom's matchers, so they never exist under
  `bun test` whatever is installed. `BUN_TEST_NAMES` (`server/src/jobs/redCrash.ts:27`) lacks `jest`, so the red step's import
  fixer never added it. The worker asked for package after package, the task was split, the loop guard fired and the job stopped on
  a task question the runner does not answer.
  (1) **jest-dom matchers at run time.** A TypeScript test file uses jest-dom when it imports it (needsJestDomTypes, unchanged) or
  calls a jest-dom matcher by name as a member call (`.toBeInTheDocument(`, `.toHaveValue(`, `.toHaveTextContent(`, `.toBeVisible(`,
  `.toBeDisabled(`, `.toHaveAttribute(` and the rest of jest-dom's matcher list), ignoring comments and strings with the existing
  tokenizer (a new detector; needsJestDomTypes itself is unchanged). When it does, domPreloadForTest (`server/src/jobs/jobs.ts`
  ~4031), at red and at green as today: (a) installs `@testing-library/jest-dom` pinned to the version the server itself uses
  (server/package.json) through the same install runner as happy-dom, when the project's package.json does not list it; a failed
  install is recorded as an event and never blocks the job; (b) writes a second preload `test/jest-dom.ts`
  (`import { expect } from "bun:test"; import * as matchers from "@testing-library/jest-dom/matchers"; expect.extend(matchers);`)
  when missing, and lists `"./test/jest-dom.ts"` in bunfig.toml's `[test] preload` after `"./test/happydom.ts"` when that is there,
  with the same bunfig shapes handled and refused as FR184; (c) writes the types (setJestDomTypes) in this case too, not only when the
  import is there. The set-up files join the task's server-owned files (commit and red file check), and one new
  `jest_dom_matchers_set` event (or `jest_dom_matchers_not_set` with the reason) is recorded; the existing `dom_test_preload_set`
  events, their texts and the existing feedback lines are unchanged.
  (2) **`jest` is a bun:test name.** `"jest"` is appended to BUN_TEST_NAMES, so a red test calling `jest.spyOn(...)` / `jest.fn(...)`
  without importing it gets `jest` added to its bun:test import (red_test_imports_added), a `jest` imported from `@jest/globals` is
  moved into the bun:test import, and `ReferenceError: jest is not defined` is a broken-runner-name line as for the other names.
  (3) **Not taken.** Diagnosis item 3 (a red-step load of the test with the app's imports stubbed) is not small and is left out. The
  side note (`console.log` added to task 2's files by plan_files_added) is a separate plan-file change and is left out.
  (4) **Unchanged.** Every prompt and schema, setDomTestPreload and its results, needsDomTestPreload and needsJestDomTypes, the red
  checks, the split, the ladder, the loop guard, the frozen scenarios, the final checks, Python projects (no jest-dom set-up), and the
  runner's handling of task questions.
  (5) **Tests.** New tests: the matcher detector (matcher call with and without a jest-dom import, matcher names inside comments and
  strings, none); the set-up on a temp worktree (preload file, bunfig entry after happydom, types file, already-set unchanged, refused
  bunfig shape); a red test that uses `toBeInTheDocument()` with no jest-dom import, set up and run with real `bun test` against a
  minimal App, passes; a red test calling `jest.spyOn(console, "log")` without an import comes out with `jest` in its bun:test import;
  a job-API test with the fake model that the set-up happens before red with the event and files in the task commit. Owner's OK
  (Q1 above) covers exactly one existing assertion: `server/src/jobs/redCrash.test.ts:181` `expect(BUN_TEST_NAMES).toEqual([...])`
  (lines 181-192, the 10 names "describe" ... "spyOn") becomes the same list with `"jest"` appended (11 names). Any other existing
  expect line changing is a stop for the owner; made-up model answers may be edited with assertions unchanged (owner's standing
  class-level OK), each listed in Evidence. The plan replay keeps every accepted id and the red replay gets none wrong outside
  known-wrong.json.
- [FR204] **A red test that keeps its own folder in a variable and climbs above the project is still caught, and a task carrying a "new" scenario may edit every file that scenario checks** (added
  2026-11-11, fix loop round 3 (FR137 steps 3 and 4): run 2026-11-11T08-06-04-160Z-dv17lz, diagnosis
  `.harness/evidence/e2e/2026-11-11T08-06-04-160Z-dv17lz/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change), parts 1 and 2. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. Amends FR189 (1) and FR192 (2).)
  In plain words: in run 2026-11-11T08-06-04-160Z-dv17lz of the test feature, job 7b19b353 (set up React, Vite and Tailwind) stopped on task 3 ("Create
  the HTML entry point, main TypeScript bootstrap file, and base CSS file", test file `index.test.ts`) with a task question nobody
  answers. Two code gaps let the model's mistakes through. First, the red test wrote `const root = import.meta.dir;` and then
  `join(root, "../index.html")` (fixture `server/fixtures/red-tests/tests/2026-11-11T08-06-04-160Z-dv17lz__7b19b353__t2-a1.json`); the test sits at the project
  root, so every path pointed outside the project and no green edit could pass it; the FR189 climbing-path check
  (`server/src/jobs/redPaths.ts`, `DIR_ARGUMENT`) only knows the folder when it is written in the call itself, so it missed the
  variable. Second, the scenario "Project has a dev script and core entry files" (label "new") was on task 3, whose files were
  `index.html` and `src/main.tsx`, but it also checks `package.json has the script "dev"`; the worker's two `"dev": "vite"` edits were
  refused because `package.json` was not a task 3 file. The placement step counts a file as reachable when it exists or an earlier
  task lists it, which is the wrong test for a "new" scenario that must go from failing to passing inside its own task.
  (1) **Folder aliases.** Before scanning, the climbing-path check collects the names bound at the top level of the test by
  `const|let|var NAME = import.meta.dir | import.meta.dirname | __dirname` (and `dirname(fileURLToPath(import.meta.url))`, when that
  is a simple match) and treats a call whose first argument is one of those names the same way as one written with the folder
  itself: the surplus climb is dropped when the named file is a task file or exists, otherwise today's plain reason is returned. A
  name that is assigned again anywhere in the file is not an alias. The correction text and events are today's.
  (2) **Files of a "new" scenario.** In `acceptPlanReply` (`server/src/jobs/planAccept.ts`), after the placement step and before the
  placeholder test file step, for each approved scenario labelled "new" every path from `checkedFilePaths(scenario)`, made canonical
  with `projectPath` (a refused path skipped), is added to the files of the last task carrying that scenario when that task does not
  list it already, even when the file exists or an earlier task lists it. One `plan_files_added` event lists what was added, in the
  existing `filesAddedDetail` wording. "keeps_working" scenarios are unchanged.
  (3) **Unchanged.** Every prompt and schema, the other red checks, the FR192 (2) carry step and the FR191 placement step as they are,
  validatePlan, the split, the ladder, the frozen scenarios and the runner's handling of task questions.
  (4) **Tests.** New tests only: the alias forms (`const`, `let`, `var`, `import.meta.dirname`, `__dirname`, a reassigned name left
  alone, an alias that does not climb left alone); a red replay of this run's first task 3 red test (fixture above, test file
  `index.test.ts`, task files `index.html`, `src/main.tsx`, `index.css`, `tsconfig.json`) coming back with all six paths corrected and
  no `..` left; this run's plan reply (`server/fixtures/plan-replies/replies/2026-11-11T08-06-04-160Z-dv17lz__7b19b353__plan-1.json`) with its approved
  scenarios through `acceptPlanReply` giving task 3 a files list with `package.json` and a `plan_files_added` event; a "new" scenario
  whose checked file an earlier task lists still gets the file; a "keeps_working" one does not. The plan replay keeps every accepted id
  and the red replay gets none wrong outside known-wrong.json. Existing tests' assertions are unchanged (a prototype of (2) at
  planning passed the 72 existing plan-accept and plan-replay tests unchanged); tests may change only their made-up model answers with
  assertions unchanged (owner's standing class-level OK), each edit listed in Evidence. Any other existing expect line changing is a
  stop for the owner.
- [FR205] **A step whose work an earlier step already did is counted done instead of being told its honest test is useless, a red test that reads an unrendered component's props is turned down, and a locked test that green can never pass after that kind of push goes back to red once** (added
  2026-11-11, fix loop round 4 (FR137 steps 3 and 4): run 2026-11-11T08-48-27-072Z-zuagv3, diagnosis
  `.harness/evidence/e2e/2026-11-11T08-48-27-072Z-zuagv3/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change), parts 1, 2 and 3. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. Amends FR118's red gate and FR201 (3).)
  In plain words: in run 2026-11-11T08-48-27-072Z-zuagv3 of the test feature, job 49a94db8 ("add an input and a Submit button below the
  header, plus a stylesheet") stopped on its second task with a task question nobody answers. The first task was split in two; before
  the split the worker had already put the input and the button into `src/App.tsx`, a file of split task 1, so that work went into
  task 1's commit `d4184d6`. Split task 2 ("update src/App.tsx to import the stylesheet and add the input and Submit button", test file
  `src/App.test.tsx`, files `src/App.tsx`, `package.json`) then wrote an honest test (fixture
  `server/fixtures/red-tests/tests/2026-11-11T08-48-27-072Z-zuagv3__49a94db8__t1-a1.json`) that passed at once, and the red gate
  (`checkRedStage`, `server/src/jobs/taskRedGreen.ts`, the `r.code === 0` branch) turned it down as "passed before any code was written".
  The second red reply (fixture `...__t1-a2.json`) read `app.props?.children?.[0]...` off `const app = <App />`, an element never rendered,
  so it can never pass; the gate accepted it and locked it; every green try failed and the ladder asked the owner.
  (1) **Already done.** In `server/src/jobs/jobs.ts`, when a red attempt of a red/green task comes back with the "passed before any code
  was written" outcome, the task is not the job's first task (index > 0), and an earlier task of the same job lists at least one of
  this task's files, the task's checks run once on the worktree as it is (with the new test file in place), through the same
  `checkOnlyTaskPasses` step FR199 (2) uses: lint, typecheck, the task's unit command and the task's scenarios. When they all pass, a
  `task_already_done` event is recorded ("task N: its checks already pass after an earlier task's commit; nothing to build; the new
  test is kept"), the new test file is committed alone through the existing guard and commit (`guardAndCommit` with the red test
  file, so fail-first is not repeated), no green stage runs and the task counts as passed. When any check fails, the red attempt is
  turned down exactly as today (same reason text). Single-task jobs and the first task of a job are unchanged.
  (2) **Unrendered props.** In `redContentCheck` (`server/src/jobs/redContent.ts`), a JavaScript/TypeScript red test is turned down when
  it reads `.props` from a JSX element of a capitalised component name the test imports, built inline (`(<App />).props`) or bound to
  a name (`const app = <App />` then `app.props`), or from `React.createElement(App)` / `createElement(App)`, when that name is never
  assigned again. Reason, in plain words: "the test reads .props from <App />, which is never rendered: an element only holds the props
  you passed it, so this check can never pass. Render it (for example with @testing-library/react's render) and look for what is on
  the page." Lower-case (HTML) elements and props reads on anything else are left alone.
  (3) **Back to red after a forced test.** When a red/green task's red stage was accepted after an earlier red attempt of the same task
  was turned down with the "passed before any code was written" outcome, and green then fails at the point the ladder would next
  split the task or ask the owner, with the protected red test file the only failing file in the unit run, the task goes back to red
  once through the FR201 (3) send-back path (its event, test-file removal and failure text with the last unit failure), sharing
  FR201's one go-back per task (`ctx.redGoBacks`), so it cannot loop. Every other ladder step is unchanged.
  (4) **Unchanged.** Every prompt and schema, the red gate's reason texts, FR199 (2)'s keeps-working-only step, the other red content
  checks, validatePlan, the split, the frozen scenarios and the runner's handling of task questions.
  (5) **Tests.** New tests only: a split job whose first part's commit already satisfies the second part's scenarios has the second part
  counted done with one `task_already_done` event, a commit holding only its test file, no green worker turn and no task question; the
  same job whose scenario still fails gets today's "passed before any code was written" turn-down; the unrendered-props forms
  (inline, bound name, createElement, a reassigned name left alone, a rendered component and lower-case elements left alone); a red
  replay of this run's `t1-a2` fixture coming back turned down with the unrendered-props reason and of `t1-a1` unchanged; a job whose
  forced red test green cannot pass goes back to red once and not twice. The plan replay keeps every accepted id and the red replay
  gets none wrong outside known-wrong.json. Existing tests' assertions are unchanged (the "red test that passes is rejected" job test in
  `server/src/http/jobsRedGreen.test.ts` is a single-task job, which (1) leaves alone); tests may change only their made-up model answers
  with assertions unchanged (owner's standing class-level OK), each edit listed in Evidence. Any other existing expect line changing
  is a stop for the owner.
- [FR206] **A green unit check that passes on the attempt's last allowed turn is checked and saved as a finish, and packages the owner already allowed in a job come back after a fresh retry or a split, so a working task is not thrown away for running out of turns** (added
  2026-11-11, fix loop round 5 (FR137 steps 3 and 4): run 2026-11-11T10-38-00-935Z-t3w504, diagnosis
  `.harness/evidence/e2e/2026-11-11T10-38-00-935Z-t3w504/diagnosis.md`, its proposed fix (fix_kind "code"; any wording is only the one prompt line in (2), alongside the code), parts 1 and 2. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. Amends FR67's turn cap, FR70's package requests and FR162's reset.)
  In plain words: in run 2026-11-11T10-38-00-935Z-t3w504 of the test feature, the first job (1c44f603) stopped on task 1 ("Create React
  entry point and App component…") with a task question nobody answers. After three red failures the task was split; the new task 1's
  fresh attempt had 12 turns (`MAX_TASK_TURNS`, `server/src/jobs/jobModel.ts`). It spent six of them asking again for the six packages
  (@testing-library/react, @types/bun, react, react-dom, @types/react, @types/react-dom) the owner had already allowed earlier in the
  job, because the split's reset to the last commit (FR162, `resetJobWorktree`) dropped their install and manifest change. On turn 12,
  in green, `bun test src/main.test.tsx` passed ("1 pass 0 fail"), but the loop (`server/src/jobs/jobs.ts`, the attempt loop ending in
  `did not pass its checks within N turns`) ended without running the task's checks, so working code was counted as a failure.
  (1) **Finish at the cap.** In the task attempt loop in `server/src/jobs/jobs.ts`, when the loop is about to return the turn-cap
  failure, and the stage is green (a red/green task with its red test accepted) and the worker's last action was a `check` of `unit`
  that exited 0, the server runs once the same path a `finish` action would run (DOM preload, `checkTask`, `guardAndCommit`, the green
  stage record and the refactor stage), recording one `turn_cap_finish` event ("task N: the last turn's unit check passed; running the
  task's checks as a finish"). When they pass, the task is done exactly as after a `finish`. When any fails, the turn-cap failure is
  returned as today (same reason text), with that check's output as `lastCheck`. It runs only at the cap and only once per attempt; a
  passing unit check before the last turn, a non-red/green task, the red stage, a last action other than a passing unit check, and the
  wall-clock and loop-guard endings are unchanged (the diagnosis's simpler form, a full check on every passing green unit check, is not
  taken, so today's check order is kept).
  (2) **Allowed packages come back after a reset.** When the worktree is reset for a fresh-conversation retry or for a split (FR162),
  the server re-installs, before the worker's first turn, each package of the same job whose request the owner allowed (or that was
  allowed on its own) and whose install exited 0 (`job.package_requests`), when the package is not in the project manifest at the
  reset commit; through the existing `installPackage` path, with the same set-up the first install triggered (pair partners, DOM
  preload, jest-dom types, tsconfig), recorded with one `packages_restored` event naming them. The first worker prompt of that attempt
  gains one line: "Already installed for this job: <name@version, ...>. Do not ask for them again." An `add_package` for a package
  already installed at the same version is answered at once ("<name>@<version> is already installed") and does not use a turn from the
  attempt's turn cap. A refused or failed request is never re-installed; a job with no reset, or whose allowed packages are already in
  the manifest at the reset commit, is unchanged.
  (3) **Unchanged.** Every prompt other than the one line in (2), every schema, `MAX_TASK_TURNS`, the turn-cap and wall-clock reason
  texts, the owner's package questions, the split, the ladder and the runner's handling of task questions.
  (4) **Tests.** New tests only: a scripted red/green worker whose last allowed turn is a green `check: unit` that passes ends with the
  task checked and committed (one `turn_cap_finish` event), not the turn-cap failure; the same with a scenario that fails ends with
  today's turn-cap failure; after a split (and after a fresh retry) the packages allowed and installed in the earlier attempt are in
  package.json and installed before turn 1, with one `packages_restored` event and the prompt line, and a repeat `add_package` for one
  of them does not use up a turn; a refused package is not restored. The plan replay keeps every accepted id and the red replay gets
  none wrong outside known-wrong.json. Existing tests' assertions are unchanged (the turn-cap tests in
  `server/src/http/jobsWorkerActions.test.ts`, `jobsPackages.test.ts` and `jobsSplitReset.test.ts` end on reads, refusals or edits,
  not on a passing green unit check, and none restores an allowed package); tests may change only their made-up model answers with
  assertions unchanged (owner's standing class-level OK), each edit listed in Evidence. Any other existing expect line changing is a
  stop for the owner.
- [FR207] **A React test that reads the page straight after `createRoot(...).render(...)` is wrapped in `act(...)` at red, and the test set-up (screen preload, jest-dom matchers and types) comes back at the start of every attempt whose protected test was put back after a reset, so a task is not lost to a test no code can pass or to matchers dropped by a fresh retry** (added
  2026-11-11, fix loop round 1 (FR137 steps 3 and 4): run 2026-11-11T12-22-07-557Z-r61via, diagnosis
  `.harness/evidence/e2e/2026-11-11T12-22-07-557Z-r61via/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change), parts 1 and 2. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. Amends FR118's red stage, FR188/FR202's jest-dom set-up and FR206 (2)'s restore.)
  In plain words: in run 2026-11-11T12-22-07-557Z-r61via of the test feature, the resumed first job (1c44f603) stopped on task 1
  ("Render header and text input") with a task question nobody answers. Its protected red test `src/main.test.tsx` had two tests:
  one used Testing Library's `render` and jest-dom's `toHaveTextContent`; the other called `createRoot(div)` then `root.render(<App />)`
  and read `div.innerHTML` at once, with no `act(...)`. React 18's root render is asynchronous, so the container is still empty and no
  code in the task's files can pass it (`Received: ""`). After green attempt 2 the server started a fresh retry from the last commit
  (`task_retry_fresh`); `restoreAllowedPackages` (FR206 (2)) re-installed the packages and the happy-dom preload but not the jest-dom
  matcher preload (`bunfig.toml` entry plus `test/jest-dom.ts`), which `domPreloadForTest` sets only on a `finish` and on the turn-cap
  finish (`server/src/jobs/jobs.ts`). From then on the first test failed too (`toHaveTextContent is not a function`), the worker ran
  out of turns, the split planner's answers were refused and the ladder asked a task question.
  (1) **Test set-up back at the start of an attempt.** In `workTask` (`server/src/jobs/jobs.ts`), when the attempt puts the protected
  red test back after a reset (the `redTest` restore at the attempt's start) or `ctx.restorePackages` is true, the server calls
  `domPreloadForTest` for the task's test file right after `restoreAllowedPackages` and before the first worker prompt, and adds its
  files to the attempt's manifest files, so the happy-dom preload, the jest-dom matcher preload and the jest-dom types are in place for
  the worker's first `check`. It records events exactly as `domPreloadForTest` does today (nothing when everything is already set). The
  diagnosis's extra "also before every worker unit check" is not taken: the attempt-start call covers the reset, and today's check
  path is kept.
  (2) **A synchronous React root read is wrapped in `act` at red.** A new pure detector beside `needsDomTestPreload` in
  `server/src/jobs/domTestPreload.ts` (or its own small module called from `redContentCheck` in `server/src/jobs/redContent.ts`) finds,
  in a JavaScript/TypeScript test file, a statement `<name>.render(<expr>);` where `<name>` was assigned from `createRoot(...)` (or a
  direct `createRoot(...).render(<expr>);`) and the statement is not already inside an `act(` call. The red content check rewrites each
  such statement to `act(() => { <statement> });` and, when `act` is not already imported, adds `import { act } from "react";`; the
  rewrite is recorded as a `rootRendersWrapped` (or similarly named) list on the red result with one `red_test_paths_corrected`-style
  event and a fixed feedback line ("`root.render` in React 18 is asynchronous; it was wrapped in `act(() => ...)` imported from
  `react`"), the same way `pathsCorrected` / `endingsCorrected` are recorded. A file whose `createRoot` renders are all inside `act(`,
  a file with no `createRoot`, and a non-JavaScript/TypeScript test are left alone. When a match cannot be rewritten with certainty
  (for example the render spans a form the detector does not parse), the test is turned down at red with the same fixed reason instead.
  (3) **Unchanged.** Every prompt (the feedback line in (2) is a server reply, like the existing correction lines), every schema, the
  happy-dom/jest-dom files and their texts, FR206's restore and prompt line, `MAX_TASK_TURNS`, the split, the ladder and the runner's
  handling of task questions.
  (4) **Tests.** New tests only: a job-API test where a fresh retry of a green-stage task whose protected test uses `toHaveTextContent`
  gets `test/jest-dom.ts` and the `bunfig.toml` preload back before the first worker turn, and the worker's unit check does not report
  "toHaveTextContent is not a function"; unit tests of the detector and rewrite (a bare `const root = createRoot(div); root.render(<App />);`
  followed by an `innerHTML` read is wrapped and `act` imported once; one already inside `act(` is unchanged; a file with no
  `createRoot` is unchanged; an existing `import { act } from "react"` is not duplicated); the run r61via red test (fixture
  `2026-11-11T12-22-07-557Z-r61via__1c44f603__t0-a*` with the createRoot test) gets wrapped. The plan replay keeps every accepted id and
  the red replay gets none wrong outside known-wrong.json. Existing tests' assertions are unchanged; tests may change only their made-up
  model answers with assertions unchanged (owner's standing class-level OK), each edit listed in Evidence. Any other existing expect
  line changing is a stop for the owner.
- [FR208] **A red-stage `finish` that leaves the test file unchanged (or still missing) is sent back to the worker once inside the same attempt, with no ladder attempt used, so one untrue "I wrote the test" turn does not end a task** (added
  2026-11-11, fix loop round 2 (FR137 steps 3 and 4): run 2026-11-11T16-45-52-018Z-88akbb, diagnosis
  `.harness/evidence/e2e/2026-11-11T16-45-52-018Z-88akbb/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. Amends FR118's red stage.)
  In plain words: in run 2026-11-11T16-45-52-018Z-88akbb of the test feature, the first job (2c0c29e2, "Create a basic React page component that renders a
  header") stopped on a task question nobody answers. After the split, sub-task 1 (attempt 4, the ladder's last rung before the
  question) read a few files in 5 of its 12 turns and then sent `finish` with a summary saying it had written `src/App.test.tsx`; it had
  sent no edit. `checkRedStage` (`server/src/jobs/taskRedGreen.ts`) turned it down ("there was no test change; src/App.test.tsx is the
  same as before"), and the `finished && stage === "red"` branch in `server/src/jobs/jobs.ts` ended the attempt at once
  (`return failed(red.reason)`), which went to `askTaskQuestion`. Nothing had been checked yet, and the worker had turns left.
  (1) **A flag for the case.** `RedResult` gets a `noTestChange: true` flag (like `passedAtOnce`), set only on the "no test change"
  turn-down; the reason text is unchanged. The caller tells the case apart by the flag, never by the reason text.
  (2) **Sent back inside the attempt, once.** In the red `finish` branch, when the red result has `noTestChange` and this attempt has
  not yet been sent back this way, the attempt goes on: no `failed(...)`, no ladder attempt used, no red check or stage entry recorded
  for the bounce; one `red_no_test_change` event is recorded (`task <n>: <testFile> was not written; the worker was told and goes on`);
  the reply to the worker is an error turn whose text is today's reason followed by a fixed line naming the edit form
  (`<testFile> has not been written yet. Send an edit action for <testFile> with a failing test, then send finish.` plus
  `editFormNote`). The conversation then goes on within the normal turn cap and loop guard. A second no-test-change `finish` in the same
  attempt fails the attempt exactly as today (same reason, check, stage entry and ladder step). Every other red turn-down (other files
  changed, lint, the test passes at once, the content check) keeps today's handling.
  (3) **Unchanged.** Every prompt (the line in (2) is a server reply, like the existing correction lines), every schema, the reason
  texts, `MAX_TASK_TURNS`, `detectLoop`, the split, the ladder and the runner's handling of task questions. The diagnosis's side note
  (the split throws away the red test that had already passed) is not taken.
  (4) **Tests.** New tests: (a) a red-stage `finish` with no test edit, then a real edit and `finish`, passes red in the same attempt,
  the ladder's attempts do not go up, one `red_no_test_change` event is recorded and the worker's next request carries the fixed line;
  (b) two no-test-change `finish`es in one attempt end that attempt as today; (c) a test file that does not exist yet gets the same
  send-back. Run 2026-11-11T16-45-52-018Z-88akbb's plan-reply and red-test fixtures are committed with this plan. The plan replay keeps every accepted id and the
  red replay gets none wrong outside known-wrong.json. Existing tests that spend an attempt with one bare `finish` get one more made-up
  `finish` per such attempt (owner's standing class-level OK: made-up model answers only, assertions unchanged), each edit listed in
  Evidence. Any existing expect line changing is a stop for the owner.
- [FR209] **A Playwright test file in a TypeScript job is kept out of `bun test` by the server, so the project's unit check (and `bun run test`) no longer runs a browser test it cannot run** (added
  2026-11-11, fix loop round 3 (FR137 steps 3 and 4): run 2026-11-11T19-07-04-960Z-rr9vcm, diagnosis
  `.harness/evidence/e2e/2026-11-11T19-07-04-960Z-rr9vcm/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. Amends FR184's test set-up.)
  In plain words: in run 2026-11-11T19-07-04-960Z-rr9vcm of the test feature, jobs 1 to 3 were approved and job 4 ("Add E2E test", 1db307f8) stopped on a task
  question nobody answers. Its frozen scenarios require `tests/e2e.spec.ts` to exist; task 2 wrote it with
  `import { test } from "@playwright/test"` (the allowed package `@playwright/test@1.51.0` was installed). `bun test` collects every
  `*.spec.*` file as well as `*.test.*`, so it ran the Playwright spec under bun's own runner, where Playwright's `test.describe` throws
  ("Playwright Test did not expect test.describe() to be called here"). Every unit check failed the same way through a retry, a fresh
  retry and a split, whatever the code; renaming or deleting the file would break the frozen scenario. The fault is the server's set-up,
  not the model's code.
  (1) **Find Playwright specs.** Before each unit check of a TypeScript job's task (and after an allowed package install, where the
  happy-dom set-up already runs), the server lists the worktree's test files (`*.test.*` and `*.spec.*` with a `.ts`, `.tsx`, `.js`,
  `.jsx`, `.mts`, `.cts`, `.mjs` or `.cjs` ending, outside `node_modules` and `.git`) and picks those whose source really imports
  `@playwright/test` (or a sub-path of it), using the same import matcher as `needsDomTestPreload`, so comments and strings do not count.
  (2) **Keep them out of `bun test`.** When any is found, the server adds each such path (worktree-relative, forward slashes) to
  `pathIgnorePatterns` in bunfig.toml's `[test]` table (bun's test path ignore setting; checked by hand on bun 1.4.0: both `bun test`
  and a `bun run test` script of `bun test` skip the listed file). Existing `[test]` entries (`preload` and any existing
  `pathIgnorePatterns` entries) are kept, and a path already listed is not added again. bunfig.toml is listed among the task's files as
  the happy-dom set-up does. A change records one `playwright_specs_ignored` event (`task <n>: kept <paths> out of bun test; set bunfig.toml`)
  and adds one fixed line to the worker's feedback: `The server kept <paths> out of bun test (pathIgnorePatterns in bunfig.toml), because it
  imports @playwright/test and only runs under Playwright's own runner.` A bunfig.toml shape the code does not handle (dotted `test.` keys,
  more than one `[test]` table, a `pathIgnorePatterns` that is not a plain one-line list) records `playwright_specs_not_ignored` with the
  reason, writes nothing and never blocks the job, as with the existing preloads. No Playwright spec means nothing is written and no event.
  (3) **Unchanged.** Every prompt (the feedback line is a server reply, like the existing set-up lines), every schema, the happy-dom and
  jest-dom set-up and their events and texts, the unit check command, the frozen scenarios, the ladder, the split and the runner's
  handling of task questions.
  (4) **Tests.** New tests: (a) a worktree with `tests/e2e.spec.ts` importing `@playwright/test` (stubbed so it throws when run under
  bun) plus one ordinary `src/*.test.tsx`: after set-up, `bun test` in that worktree runs only the ordinary file and exits 0, and bunfig.toml
  keeps its existing preload entries; (b) a spec that names `@playwright/test` only in a comment or string is not ignored; (c) a second
  set-up is unchanged and records no event; (d) an unhandled bunfig.toml shape is reported as not ignored and writes nothing; (e) a job-API
  test where a task's unit check would fail on the Playwright spec passes once the server has ignored it, with the event and the
  feedback line. Run 2026-11-11T19-07-04-960Z-rr9vcm's plan-reply and red-test fixtures are committed with this plan. The plan replay keeps every accepted id and
  the red replay gets none wrong outside known-wrong.json. Existing tests' assertions are unchanged; any existing expect line changing
  is a stop for the owner.
- [FR210] **A plan's file entry that is several file names run together is cut apart or sent back, files the job's request names are added to the plan, and the TypeScript starter kit's lint accepts Tailwind directives, so a task is not blocked from files its own request asks for** (added
  2026-11-11, fix loop round 4 (FR137 steps 3 and 4): run 2026-11-11T21-18-17-225Z-ac098s, diagnosis
  `.harness/evidence/e2e/2026-11-11T21-18-17-225Z-ac098s/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. Amends FR196's plan-accept step (FR179 (2)).)
  In plain words: in run 2026-11-11T21-18-17-225Z-ac098s of the test feature, the first job (27d00832, "set up Tailwind in the SvelteKit project") stopped on a
  task question nobody answers. The cause was its plan: the planner's one task listed `svelte.config.js` and one entry
  `vite.config.ts.src/app.htmlsrc/routes/+layout.svltesrc/app.csstailwind.config.jspostcss.config.jspackage.json` (seven names run
  together, one misspelt). That entry looks like a legal relative path, so the plan was accepted and stored as written, and
  `vite.config.ts`, `src/app.html` and `src/routes/+layout.svelte`, all named in the job's request, were in no task's files. Every
  write to them was refused ("is not one of this task's files") through a retry, a fresh retry and a split (whose second try copied the
  same entry), and the worker asked a question. Separately, `bun run lint` (Biome, from the TypeScript starter kit) failed on
  `src/app.css` with "unknown at-rule: tailwind", while the approved check needs `@tailwind base` in that file and `biome.json` was in
  no task's files. Both faults are in the server's code and the kit, not only the model's answer.
  (1) **Run-together entries.** In acceptPlanReply (plan and split mode, before validation stores anything), a task's file entry is
  run-together when (a) it contains two or more *known names* (the other files listed in the plan, before the fill steps add theirs,
  plus the paths named in the job's request, item (2)) at positions that do not start at a folder boundary or the start of the entry, or
  (b) a folder segment (any segment but the last) ends in a code or config file ending (`.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, `.cjs`,
  `.json`, `.html`, `.css`, `.svelte`, `.vue`, `.md`, `.toml`, `.yaml`, `.yml`, `.py`) followed by more text (`vite.config.ts.src`).
  An entry with one known name inside it (`domain.ts` holding `main.ts`) is not run-together. When the whole entry is covered, end to end,
  by known names (with at most one `.` or `/` between neighbours), it is replaced in place by those names, deduplicated through
  projectPath, and one `plan_paths_split` event is recorded (`task <n>: "<entry>" -> <name>, <name>, ...`). Otherwise the reply is sent
  back with the reason `Task <n> lists "<entry>", which looks like several file names joined together; list each file separately.` (the
  plan's normal invalid-reply path, which counts one plan try as today). In this run the entry holds the misspelt `+layout.svlte`, so it is
  sent back.
  (2) **Files the request names.** In plan mode only, the job's request text is scanned for explicit file paths: whole tokens (the FR182 (3)
  whole-token rule) of the form `name.ending` or `folder/.../name.ending` with an ending from item (1)'s list, put through projectPath
  (a refused one is dropped); folders (`src/`), dotfiles without an ending (`.gitkeep`), package names (`@scope/name`) and URLs are not
  paths. After the accept step's other fills and before the last tidy, each such path that no task lists is added to: the only task when
  there is one; else the first task whose goal names it (goalNamesPathAt); else it is not added. Added paths are recorded in one
  `plan_files_added` event (`<path> added to task <n> (named in the job's request)`), unplaced ones in that event's detail as
  `<path> not placed (no task's goal names it)`. Split mode is unchanged (a split's files stay within the failing task's files). The
  request reaches acceptPlanReply as a new optional context field; with no request (older plan-reply fixtures, the replay) the step does
  nothing. In this run that adds `vite.config.ts`, `src/app.html` and `src/routes/+layout.svelte` to task 1.
  (3) **Tailwind and the kit's lint.** The TypeScript starter kit's `kits/typescript/biome.json` turns on Biome's CSS parser option for
  Tailwind directives (`css.parser.tailwindDirectives: true`, Biome 2.5.15 as pinned by the kit), so `@tailwind base;` in a CSS file
  under `src` passes `bun run lint`. Checked by running the kit's lint on a scratch copy holding `src/app.css` with the three
  `@tailwind` lines: it fails before the change and passes after. No lint config file is added to task files.
  (4) **Unchanged.** Every prompt and schema; validatePlan's existing turn-downs; the derive, gate, placement and fill steps and their
  events; the split's checks (FR193); projectPath; the worker's file guard; the ladder and the split's retry count; the runner's handling
  of task questions.
  (5) **Tests.** New tests: (a) run 2026-11-11T21-18-17-225Z-ac098s's plan-1 reply through acceptPlanReply with this run's request is sent back with the
  run-together reason; (b) a reply whose entry is exactly known names joined (`vite.config.ts.src/app.htmlsrc/app.css`, with those
  names known) is stored as the separate names with one `plan_paths_split` event; (c) `domain.ts` beside `main.ts`,
  `src/index.ts` beside `index.ts`, and a file `foo.test.ts` are not run-together; (d) with this run's request and a corrected one-task
  reply listing `svelte.config.js`, the task's files include `vite.config.ts`, `src/app.html` and `src/routes/+layout.svelte`, with
  one `plan_files_added` event naming the request, and `.gitkeep`, `src/` and `@tailwind` are not added; a two-task plan places a
  request path on the task whose goal names it and leaves an unnamed one unplaced; split mode adds nothing; (e) a job-API test where a
  job's request names a file the plan leaves out ends with that file in the task's files; (f) the kit's lint passes on a CSS file with
  `@tailwind` directives. Run 2026-11-11T21-18-17-225Z-ac098s's plan-reply fixtures (27d00832 plan-1, split-1, split-2) are committed with this plan. The plan
  replay keeps every accepted id and the red replay gets none wrong outside known-wrong.json. Existing tests' assertions are unchanged;
  any existing expect line changing is a stop for the owner.
- [FR211] **A red-stage test that imports code under a name that does not exist is corrected to the one existing file that has that code, or sent back before it is protected, and an import is never matched to a task file that cannot be imported (such as a `.feature` file)** (added
  2026-11-12, fix loop round 5 (FR137 steps 3 and 4): run 2026-11-11T23-41-14-309Z-7ucvha, diagnosis
  `.harness/evidence/e2e/2026-11-11T23-41-14-309Z-7ucvha/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. Amends FR197 (1)-(2) for import specifiers, and FR181 (1).)
  In plain words: in run 2026-11-11T23-41-14-309Z-7ucvha of the test feature, job 1 built `src/word-counter.ts` (exports `countWords`) and was approved. Job 2
  (eefe21e4, "Define word count scenarios") task 2 (files `features/word_count.feature`, `package.json`; test
  `features/word_count.test.ts`) wrote a red test whose two `import("./word_count")` calls name `features/word_count`, a module that
  does not exist and that no task may create. The red stage passed it, because `matchesCandidate` (redTestShape.ts) strips any ending
  from a task file, so `./word_count` counted as `features/word_count.feature` (a Gherkin text file that can never be imported) and
  the out-of-task check never listed it. Once protected, every green try failed with "Cannot find module './word_count'" (typecheck
  TS2307 and `bun test`), the worker could neither fix the import nor create the module, and it asked a task question nobody answers.
  The task's first red test (t0-a2, `import { countWords } from "../src/word_count.ts"`) had the same fault and, under
  `certain_only`, was only warned about ("which no task owns; let through"). A relative import of a missing module is certain to break,
  so it must not be let through.
  (1) **Imports match only importable task files.** For a string literal that is an import specifier (static `import`/`export ... from`,
  dynamic `import()`, `require()`; `stringLiterals`' `isSpecifier`), the ending-stripped match against a task file applies only when that
  task file's ending is importable: `.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, `.cjs` (IMPORT_EXTENSIONS), plus `.svelte`, `.vue` and `.json`
  (kept so `./App`-style and component imports that match today still match). A specifier never matches a task file with any other
  ending (`.feature`, `.md`, `.txt`, `.css`, `.html`, ...) by stripping. Exact matches (`./styles.css` for task file `styles.css`) are
  unchanged. This applies in `importCandidate` (out-of-task paths) and in `testUsesTaskFiles`; non-specifier literals (file paths read in
  strings) keep today's matching.
  (2) **Missing imported module: correct when certain.** In `redContentCheck`, for each relative import specifier (`./` or `../`) that
  `importCandidate` flags (it resolves to no existing file, no task file and no `index` file under IMPORT_EXTENSIONS), when the names the
  test takes from it can be read (named imports `import { a, b } from`, a default import, or a destructured
  `const { a } = await import(...)` / `require(...)`), and exactly one existing project code file (IMPORT_EXTENSIONS ending, not a test
  file, not the test itself) exports every one of those names (`export function|const|let|var|class|async function <name>`, `export { ... <name> ... }`,
  `export default` for a default import), the specifier is rewritten to the relative path from the test's folder to that file
  (with no ending when the original had none, else with that file's ending; here `../src/word-counter`), the rewritten source is written
  back, and each rewrite is recorded in a new `importsCorrected` field (`{ before, after }`), reported by `jobs.ts` as a
  `red_test_paths_corrected` event (`task <n>: <test file>: "<before>" -> "<after>"`, like `pathsCorrected`). The existing files and
  their text reach `redContentCheck` through new optional inputs supplied by `checkRedStage` from the worktree (committed code
  files); callers that do not pass them (the red replay, the pure-function tests) get no correction.
  (3) **Otherwise: sent back at red.** Under `outOfTask: "certain_only"`, a flagged path that came from a relative import specifier and
  was not corrected by (2) is certain (turns the test down) unless it resolves to one of this task's importable files. The reason is
  `Red stage: <test file> imports <specifier>, which does not exist and which this task may not create.` followed, when the imported names
  are known and existing project files export them, by ` <names> are exported by <files>; import from there.`, then ` Test only this
  task's files: <files>.` A flagged non-specifier literal keeps FR197 (2)'s warning, and climbing, other-task and later-job paths keep
  FR197 (1)'s reasons. Without `certain_only` the current turn-down is unchanged.
  (4) **Unchanged.** Every prompt and schema; FR189 climbing-path and FR200 file-ending corrections and their order (they run first); the
  out-of-task warning for non-specifier literals; FR185's checker-fault drop; the worker's file guard; the protected test after red; the
  ladder and the split; the runner's handling of task questions.
  (5) **Tests and proof.** New tests: (a) run 2026-11-11T23-41-14-309Z-7ucvha's t1-a1 red test with task files `features/word_count.feature`,
  `package.json` is turned down under `certain_only` with the reason naming `./word_count` (no existing-file inputs), and with the
  worktree inputs holding `src/word-counter.ts` (exports `countWords`) its dynamic import is still turned down when the names cannot be
  read, naming the module; (b) the t0-a2 test (`import { countWords } from "../src/word_count.ts"`) with those inputs is corrected to
  `../src/word-counter.ts` with one `importsCorrected` entry and accepted; with two existing files exporting `countWords` it is turned
  down naming both; (c) `./word_count` with task file `features/word_count.ts` still passes, `./+page.svelte` and `./App` (task file
  `src/App.tsx`) still match, and `testUsesTaskFiles` is false for a test whose only specifier is `./word_count` against task file
  `features/word_count.feature` but true when it also reads `features/word_count.feature` in a string; (d) a job-API test (red stage
  through checkRedStage in a git worktree) where the test imports a misnamed module that one committed file exports ends with the
  rewritten import and a `red_test_paths_corrected` event. Run 2026-11-11T23-41-14-309Z-7ucvha's red-test fixtures (da59b177 t0-a1,
  eefe21e4 t0-a2, t1-a1) are committed with this plan; eefe21e4 t0-a2 (auto-labelled good) and t1-a1 are added to `labels.json` as
  fake with this diagnosis (they import a module that does not exist, so they can never pass as written). The plan replay keeps every
  accepted id and the red replay gets none wrong outside known-wrong.json, with the before/after score line in Evidence. Existing
  tests' assertions are unchanged; any existing expect line changing is a stop for the owner.
- [FR212] **A red-stage test that imports the task's own new code file by a wrong path (or as the package root) is corrected to that file before any other import correction, or sent back with the exact import to write** (added
  2026-11-12, fix loop round 6 (FR137 steps 3 and 4): run 2026-11-12T01-58-38-164Z-twm6jh, diagnosis
  `.harness/evidence/e2e/2026-11-12T01-58-38-164Z-twm6jh/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. Amends FR211 (2) (order) and FR181 (1) (reason).)
  In plain words: in run 2026-11-12T01-58-38-164Z-twm6jh of the test feature, job aaba10c9 task 1 (`src/countWords.ts`) passed red and
  green. Task 2 ("Create src/index.ts to re-export countWords", files `src/index.ts`, `package.json`; test `src/index.test.ts`) failed red
  three times: the model imported `countWords` from `"kit-typescript"` (the package.json name, i.e. "the package root"), then
  `"@kit-typescript"`, then `"../index"` (from `src/` that names `index` at the project root). Each time it meant the task's own new
  file `src/index.ts`. The server never corrected it: FR211 (2) only rewrites to an existing file, and on attempt 3 it rewrote
  `"../index"` to `"./countWords"` (job event `red_test_paths_corrected` `task 2: src/index.test.ts: "../index" -> "./countWords"`,
  because the committed `src/countWords.ts` exports `countWords`), so the test then did not use `src/index.ts` and `testUsesTaskFiles`
  turned it down with the generic `usesNoTaskFileReason` ("Import the code under test in the test file."), which names no import. Two
  split replies were invalid and the job asked a task question the runner never answers.
  (1) **Task file first.** In `redContentCheck`, after FR189 climbing and FR200 ending corrections and before FR211 (2)'s
  `correctMissingImports`, each import specifier of the red test that does not resolve to an existing file or a task file is
  rewritten to the relative path from the test's folder to a task code file (`taskCodeFiles`, importable ending only, FR211 (1)'s
  list) when exactly one task code file matches: (a) a relative specifier (`./`, `../`) whose last segment without ending equals that
  file's base name without ending (`../index` -> `./index` for `src/index.ts`; `./lib/countWords` -> `./countWords`); or (b) a bare
  specifier equal to the project's package.json `name`, or that name with a leading `@`, or `.`/`..`, when the task has exactly one
  code file and its base name is `index` (the package root). Zero or several matches: no rewrite. The rewritten specifier has no
  ending when the original had none (as FR211 (2)'s `rewrittenSpecifier`). A rewritten specifier is not offered to
  `correctMissingImports`. The package name reaches `redContentCheck` through a new optional input supplied by `checkRedStage` from
  the worktree's package.json; callers that do not pass it (the red replay, pure-function tests) get (a) only. Each rewrite is recorded
  in `importsCorrected` and reported as today (`red_test_paths_corrected` via `importsCorrectedDetail`, model feedback via
  `importsCorrectedFeedback`).
  (2) **Name the import when sent back.** When `testUsesTaskFiles` still fails, the test has a relative or bare non-package import that
  resolves to no existing file and no task file, and the task has exactly one importable code file, the reason is
  `Red stage: <test file> imports "<specifier>", which is not <task file>; import it as "<right specifier>".` followed by the existing
  `usesNoTaskFileReason` text; otherwise the reason is `usesNoTaskFileReason` unchanged. `usesNoTaskFileReason` itself is unchanged
  (a new function builds the longer reason).
  (3) **Unchanged.** Every prompt and schema; FR189, FR200 and FR211 corrections other than the order in (1); FR211 (3)'s send-back;
  the out-of-task checks; the worker's file guard; the protected test after red; the ladder and the split; the runner's handling of
  task questions.
  (4) **Tests and proof.** New tests (new files): (a) for task files `src/index.ts`, `package.json` and test `src/index.test.ts`, the
  run's three specifiers `"kit-typescript"` and `"@kit-typescript"` (package name `kit-typescript` given) and `"../index"` are each
  rewritten to `"./index"`; (b) with committed `src/countWords.ts` exporting `countWords` in the existing-file inputs, the attempt-3
  test is rewritten to `./index` (not `./countWords`) and accepted with one `importsCorrected` entry; (c) no rewrite when two task code
  files share the base name, when the specifier names an existing file, or for a bare package name without the package-name input;
  (d) the named send-back reason for an import that cannot be matched with one task code file; (e) a job-API red stage (checkRedStage
  in a git worktree) rewrites `"kit-typescript"` to `"./index"` and records one `red_test_paths_corrected` event. Run
  2026-11-12T01-58-38-164Z-twm6jh's red-test and plan-reply fixtures are committed with this plan; its aaba10c9 t1-a3 red test is added
  to `labels.json` as good in the build if the fixed check accepts it. The plan replay keeps every accepted id and the red replay gets
  none wrong outside known-wrong.json, with the before/after score line in Evidence. Existing tests' assertions are unchanged; any
  existing expect line changing is a stop for the owner.
- [FR213] **In the red stage, the check after each edit of the task's test file does not tell the worker to fix what the server itself repairs at the red check, or the expected missing task file; it says what the server will do instead** (added
  2026-11-12, fix loop round 7 (FR137 steps 3 and 4): run 2026-11-12T03-16-36-176Z-cm9zin, diagnosis
  `.harness/evidence/e2e/2026-11-12T03-16-36-176Z-cm9zin/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. Amends FR68 (per-edit file checks) for the red stage only.)
  In plain words: in run 2026-11-12T03-16-36-176Z-cm9zin of the test feature, resumed at job aaba10c9 task 2 ("Create src/index.ts to re-export
  countWords", files `src/index.ts`, `package.json`; test `src/index.test.ts`), red never passed. After every edit of the test file the
  per-edit typecheck (`runFileChecks`, `bunx tsc --noEmit`, jobs.ts red/green edit branch) reported `TS2307 Cannot find module './index'`
  (the task's own file, which green writes) and `TS2304/TS2593 Cannot find name 'it'/'expect'` (bun:test names the red check adds by
  itself, FR174/FR181), each with "The edit stays applied; fix it." The worker "fixed" them by deleting the import or the test body;
  the red check then turned the test down ("does not use src/index.ts", "has no checks"), attempt 3 ran out of turns, the split was
  rejected twice and the job asked a task question the runner never answers. Attempt 2's first draft (`./index` with bare
  `describe`/`it`/`expect`) would have passed the red check after its own repairs.
  (1) **Server repairs counted at edit time.** In the red stage, when the edited path is the task's test file (projectPath form) and the
  edit applied, the server works out in memory, on the file as now written, what `redContentCheck`'s repairs would change:
  `addMissingBunTestImports` names, and FR189 / FR200 / FR212 (1) / FR211 (2) path and import rewrites (same inputs as `checkRedStage`:
  task files, existing committed code files, the worktree's package.json name). The file on disk is not rewritten at edit time (the
  red check still makes and reports every repair as today, so its events, feedback and the protected test are unchanged).
  (2) **Diagnostics the server handles do not fail the edit.** Of the per-edit typecheck lines that mention the test file, these are
  taken out of the failure: (a) "Cannot find name '<n>'" (TS2304, TS2582, TS2593) where `<n>` is a name (1) would add to the bun:test
  import; (b) "Cannot find module '<s>'" (TS2307) where `<s>` is a specifier (1) would rewrite; (c) TS2307 where `<s>` is relative and
  resolves (from the test's folder, with or without an importable ending) to a task code file that does not exist yet. When no other
  line mentions the test file, the check is reported as not failed (the turn is not an error turn) with one line per kind, e.g.
  `The typecheck check of src/index.test.ts found only what the red check handles: the server adds it, expect to the bun:test import;
  "./index" is src/index.ts, the code the green stage writes, so keep the import.` When other lines remain, the edit fails as today
  ("The edit stays applied; fix it.") with only the remaining lines shown, followed by the same handled-items line.
  (3) **Unchanged.** The green and refactor stages, edits of any other file, the lint check, the red check (`checkRedStage`,
  `redContentCheck`) and its events and feedback, every prompt and schema, the ladder, the split, and `runFileChecks` with no red-stage
  input (its existing output is byte-for-byte the same).
  (4) **Tests and proof.** New tests (new files): (a) the in-memory edit-time repair for run 2026-11-12T03-16-36-176Z-cm9zin's attempt-2 draft
  (`import { countWords } from "./index"` with bare `describe`/`it`/`expect`, task files `src/index.ts`, `package.json`) names
  `describe`, `it`, `expect` and no rewrite, and for `"@kit-typescript"` (package name `kit-typescript`) names the rewrite to `"./index"`;
  (b) the per-edit check given that typecheck output (only TS2307 './index' and TS2304/TS2593 'it'/'expect' lines) is not failed and
  has no "fix it", and with an extra `Cannot find name 'Deno'` line still fails showing only that line; with no red-stage input the
  output is unchanged; (c) a job-API red stage where the worker writes the attempt-2 draft gets edit feedback with no "fix it" and the
  handled-items line, the turn is not an error turn, and after finish the red check accepts the test (red_passed) with the same
  `red_test_imports_added` event as today; (d) a green-stage edit with the same TS2307 still fails as today. Run 2026-11-12T03-16-36-176Z-cm9zin's red-test and
  plan-reply fixtures are committed with this plan. The plan replay keeps every accepted id and the red replay gets none wrong outside
  known-wrong.json, with the before/after score line in Evidence. Existing tests' assertions are unchanged; any existing expect line
  changing is a stop for the owner.
  Owner decision 2026-11-12 ("Quick check ignores it (Recommended)"): in the red stage, bare bun:test names in a test file with no bun:test import are handled at edit time (bun test supplies them as globals); the red check does not add a bun:test import.
- [FR214] **The red check turns down a red run when any failing test's error is a read of a missing file outside the project, with the path resolved the way bun test sees it (relative paths against the folder bun test runs in), and names that test and path, so a test that can never pass is rewritten before it is locked** (added
  2026-11-12, fix loop round 8 (FR137 steps 3 and 4): run 2026-11-12T08-02-22-353Z-vs5mqp, diagnosis
  `.harness/evidence/e2e/2026-11-12T08-02-22-353Z-vs5mqp/diagnosis.md`, its proposed fix steps 1 and 2 (fix_kind "code"; no prompt change; step 3, the green-stage send-back, is not needed). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Owner's one-off OK for this run (2026-11-12, top session, word for word): "Catch it early (Recommended)" - a one-off OK to change what the existing tests in server/src/jobs/taskRedGreenClimbing.test.ts check where they accept an outside-the-project ENOENT read mixed with real failures, or a relative outside path: "keeps an outside read plus an assertion failure as a valid red" and the outsideEnoentOnly case "is null when another error is mixed in, when nothing failed, or when the path is relative" (only its mixed-error and relative-path parts). Not a standing rule. FR150's standing rule applies otherwise. Amends FR189 (4).)
  In plain words: in run 2026-11-12T08-02-22-353Z-vs5mqp of the test feature, job 78026487 ("Add CLI interface") task 1 wrote
  `src/index.test.ts` with 12 tests; 7 failed at red and the red check accepted it and locked it. One failing test ("package.json start
  script > package.json contains a start script") read `Bun.file("../package.json")`; bun test runs in the worktree root, so that path
  is one folder above the project and failed with `ENOENT: no such file or directory, open '../package.json'`, not because the script
  was missing. FR189 (4)'s rule (`outsideEnoentOnly`, redCrash.ts, called from checkRedStage in taskRedGreen.ts) only turns down a run
  when EVERY error line is an ENOENT and only for absolute paths, so it let the test through. Green attempts 2 and 3 made the other 11
  pass but never that one (the line is in the locked test), the split gave nothing usable and the job asked a task question the runner
  never answers.
  (1) **Relative paths resolved.** An ENOENT path in the red run's output that is not absolute is resolved against the folder bun test
  runs in (the worktree, the cwd checkRedStage passes to the run) before it is compared with the project roots (the worktree as given
  and as its real path). `../package.json` from the worktree is outside; `package.json` or `src/x.txt` is inside.
  (2) **Any outside read turns the run down.** After the crash and broken-runner checks, the red run is not a valid red when ANY ENOENT
  error line in the output resolves outside every root, even when other tests fail for real reasons. Each such ENOENT is matched to the
  next `(fail) <name>` line after it (bun prints the error before its fail line); the reason starts "Red stage:", names the test file, and
  for each outside read names the test and the path as written, for example: `the test "package.json start script > package.json
  contains a start script" reads ../package.json, which is outside the project folder, so it can never pass. Read files by a path from
  the project root (such as "package.json") or from import.meta.dir.` When no fail line follows, the path is still named without a test
  name. An ENOENT inside the project (a file the task will create) stays a valid red, as today.
  (3) **Unchanged.** The crash and broken-runner checks and their order, FR189 (3) path correction, every other red check, the green and
  refactor stages, the ladder and split, every prompt and schema. A red run whose only failures are outside reads is still turned down
  (now with the per-test wording).
  (4) **Tests and proof.** New tests (new file, e.g. `src/jobs/redOutsideRead.test.ts`): a relative `../x` ENOENT mixed with genuine
  failures is turned down naming the test and path; a relative path inside the project mixed with genuine failures is a valid red; an
  absolute outside path mixed with genuine failures is turned down; run 2026-11-12T08-02-22-353Z-vs5mqp's real red output for job 78026487 is turned
  down naming "package.json contains a start script" and `../package.json`; a checkRedStage run in a git worktree with a `../` read plus an
  assertion failure is turned down. Under the owner's one-off OK above, only these existing expect lines may change, in
  server/src/jobs/taskRedGreenClimbing.test.ts: "keeps an outside read plus an assertion failure as a valid red" (to turned down) and, in
  "is null when another error is mixed in, when nothing failed, or when the path is relative", the mixed-error and relative-path parts;
  each changed expect line is listed in the milestone by file:line, old -> new. Any other existing test assertion change is a stop for
  the owner. Run 2026-11-12T08-02-22-353Z-vs5mqp's red-test and plan-reply fixtures are committed with this plan. The plan replay keeps every
  accepted id and the red replay gets none wrong outside known-wrong.json, with the before/after score line in Evidence.

- [FR215] **The feature plan is turned down when a job's request names a file in a folder the harness keeps for itself (features/, node_modules/ and .git/; for Python projects features/, .venv/ and .git/), with the job, the path and a place outside those folders named, so the model re-plans before any checks are asked for** (added
  2026-11-12, fix loop round 10 (FR137 steps 3 and 4): run 2026-11-12T11-29-24-017Z-g48dmq, diagnosis
  `.harness/evidence/e2e/2026-11-12T11-29-24-017Z-g48dmq/diagnosis.md`, its proposed fix steps 1 and 2 (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. Amends FR103's plan check and FR164's menu.)
  In plain words: in run 2026-11-12T11-29-24-017Z-g48dmq of the test feature (e2e-word-count) the model read "with tests" as "write Cucumber feature
  files". The accepted feature plan had three jobs; jobs 2 and 3 put all their work in `features/word-count.feature` and
  `features/steps/word-count.steps.ts`. That folder is the harness's own checks folder, and the check menu's "path" blank turns down
  any path into it (checkBlank, server/src/jobs/checkMenu.ts ~499), while a command check may only name the unit, typecheck or lint
  command or `bun run <script>`. So jobs 2 and 3 could never get a valid feature check: the checks call (3 tries) and the checks fix-up
  (3 tries, about 17 minutes) were all turned down and the feature paused at `checks_fixup`. validateFeaturePlan
  (server/src/jobs/featurePlan.ts ~123) accepts any job request, so nothing caught it at the plan step. A smaller cost: three tries
  were turned down because the TypeScript menu step "I call the function {string} in {string} with {string}" does not let its input be
  empty or blank, so "empty input returns 0" could not be checked.
  (1) **Harness folders turned down at the plan step.** validateFeaturePlan (and the re-plan check that uses the same job rules) turns
  a plan down when a job's request names a path in one of the harness's own folders: `features/`, `node_modules/` and `.git/` for a
  TypeScript feature, `features/`, `.venv/` and `.git/` for a Python feature. The folder lists are the ones checkBlank's "path" and
  "pypath" blanks use, exported once from checkMenu.ts and used by both, so they cannot drift. Paths are found in the request text with
  a simple pattern: a token that starts with one of the folders followed by "/" (for example `features/word-count.feature`,
  `features/steps/x.steps.ts`, or the bare `features/`), optionally after "./" or inside quotes or backticks; a word like
  "features" without a following "/" is not a path and is not turned down. The refusal is in plain words and goes through the plan
  call's existing retry with the reason (MAX_FEATURE_PLAN_ATTEMPTS unchanged), for example: `job 2 asks for "features/word-count.feature",
  which is in the harness's own checks folder (features/); put the project's own files and tests outside features/, such as
  "src/wordCount.test.ts"`. A plan with no such path is accepted as today. The language comes from the feature (as featureMenuOf does);
  callers that do not pass one get the TypeScript list.
  (2) **An empty input is allowed in the call-the-function step.** The TypeScript menu entry "I call the function {string} in {string} with
  {string}" takes its third blank as the `value` type (one line, at most 200 characters, may be empty) instead of `text`, matching the
  Python entry's `pyvalue`; the step definition passes the text as written, so `with ""` calls the function with an empty string. Only
  this entry's blank type changes; the `text` blank type and every other entry are unchanged. If the menu block shown to the model names
  the blank type, that wording follows from this change only.
  (3) **Unchanged.** The checks call, the checks fix-up and their retries, checkBlank's rules, every other plan check, every prompt and
  schema (apart from (2)'s menu wording, if any).
  (4) **Tests and proof.** New tests (new file, e.g. `src/jobs/featurePlanHarnessFolders.test.ts`): run 2026-11-12T11-29-24-017Z-g48dmq's job list (from the run
  folder's feature.json) is turned down naming job 2 and `features/word-count.feature`; a request naming `features/steps/x.steps.ts`,
  `./features/a.feature`, `node_modules/x/index.js` or `.git/config` is turned down; for a Python feature `.venv/lib/x.py` is turned down and
  `node_modules/` is not; a request that only says "features" or names `src/features/list.ts` is accepted; the folder lists are the same
  object checkBlank uses; through runFeaturePlan with a scripted model, a first plan with a features/ job and a second without is
  accepted on try 2 with the refusal recorded; the call-the-function step with `with ""` and `with "   "` fits the menu and the step runs
  the function with that input. Existing tests' assertions are unchanged; any existing expect line changing is a stop for the owner (if
  (2) would need one, (2) is dropped and recorded, and (1) is still built). The plan replay keeps every accepted id and the red replay
  gets none wrong outside known-wrong.json, with the before/after score line in Evidence.

- [FR216] **The feature plan is turned down when a job only adds tests for an earlier job's work, and a feature job whose planned checks all already pass when it starts ends as already done by earlier work instead of getting stuck at the red gate, so the feature moves on** (added
  2026-11-12, fix loop round 11 (FR137 steps 3 and 4): run 2026-11-12T12-36-19-678Z-572c8x, diagnosis
  `.harness/evidence/e2e/2026-11-12T12-36-19-678Z-572c8x/diagnosis.md`, its proposed fix layers 1 and 2 (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. Amends FR103's plan check, FR106's re-plan check, FR67's red gate send-back for feature jobs, FR104/FR107's move-on after a job.)
  In plain words: in run 2026-11-12T12-36-19-678Z-572c8x of the test feature (e2e-word-count) the accepted plan had two jobs: job 1
  "Implement word count function" (`src/word-count.ts`) and job 2 "Add tests for word count" (`src/word-count.test.ts`, builds_on [1]).
  Job 1 was built test-first (red/green), so it already wrote `src/word-count.test.ts` and was approved. The feature check run after
  job 1 (feature.json check_runs[0], commit 595875c, after_job 1) found all 4 feature checks passing, including both of job 2's own
  planned checks. Job 2 started from that commit with nothing left to add: every scenario of all three proposals passed before the
  work, the checks were sent back twice (MAX_MISLABEL_SEND_BACKS, server/src/jobs/jobs.ts ~2572) and the job ended stuck at red_gate,
  pausing the feature at job 2 of 2. The red gate behaved correctly; the plan gave job 2 no behaviour of its own, and nothing used the
  check run the server already held.
  (1) **Tests-only follow-on job turned down at the plan step.** validateFeaturePlan and validateFeatureReplan (server/src/jobs/featurePlan.ts,
  next to harnessFolderRefusal) turn a plan down when a job is tests-only AND its builds_on names an earlier job that is not itself
  tests-only. A job is tests-only when its title starts with a test-writing phrase ("add/write/create [the/a/unit/some/more] test(s)",
  "add/write/create [a/the] test file", "tests for", "test the"; case-insensitive) and every file path named in its title and request
  is a test file (`*.test.*`, `*.spec.*`, `test_*.py`, `*_test.py`, or under a `test/` or `tests/` folder; a request naming no path counts).
  The plain reason, sent back through the existing plan retry (MAX_FEATURE_PLAN_ATTEMPTS unchanged): `job N only adds tests for job M's
  work; every job writes its own tests first, so fold these test cases into job M's request` (M is the first job named in builds_on).
  A tests-only job with an empty builds_on, or a plan where no earlier job builds anything, is accepted as today; so is a job whose
  title names tests alongside something else to build ("Add word count with tests").
  (2) **Run-time safety net: already done by earlier work.** When a feature job's red gate finds that every scenario marked new passed
  before the work (the case that today leads to a mislabel send-back, and after MAX_MISLABEL_SEND_BACKS to stuck), and the feature's
  latest check run recorded for the previous job (check_runs entry with after_job = this job's index - 1) shows every feature check
  planned for this job (feature checks whose job is this index) with result "pass", the job is not sent back and does not become stuck.
  It ends as already done by earlier work: an event names the check run and the checks that already passed, the job leaves the run
  (no commit, no sign-off asked), the feature records the job's outcome as "already_done", and the feature moves on exactly as after an
  approval (next job made, or the feature done after the last job), with no fast-forward needed because the job added no commit. When
  the check run is missing (not finished or not recorded), shows any of this job's checks not passing, was recorded for another job, or
  the job is not a feature job, today's send-back and stuck behaviour is unchanged.
  (3) **Unchanged.** The red gate's rules for single jobs, MAX_MISLABEL_SEND_BACKS, the checks call and fix-up, the harness-folder
  refusal (FR215), every other plan check, every prompt and schema.
  (4) **Tests and proof.** New tests (new files): run 2026-11-12T12-36-19-678Z-572c8x's job list (from the run folder's feature.json
  job_list, committed as a fixture) is turned down naming job 2 and job 1; with job 2's builds_on emptied, or with job 2 retitled to build
  something else as well, it is accepted; validateFeatureReplan turns down a new tests-only job building on a kept job; runFeaturePlan
  with a scripted model accepts a clean second plan after a tests-only refusal; a feature job whose previous check run shows all its
  planned checks passing ends as already done at the red gate and the feature moves on to the next job or to done; with any of its
  checks failing, or no check run, the send-back happens as today. Existing tests' assertions are unchanged (checked at planning: the
  only existing test plan with a test-file job, featurePlanHarnessFolders.test.ts AC4's second plan, has an empty builds_on); any existing
  expect line changing is a stop for the owner. Run 2026-11-12T12-36-19-678Z-572c8x's plan-reply and red-test fixtures are committed with
  this plan. The plan replay keeps every accepted id and the red replay gets none wrong outside known-wrong.json, with the before/after
  score line in Evidence.
- [FR217] **In a menu job, a scenario review objection that no rewrite can answer is set aside instead of sent back, and a check value holding a line break is ruled out by the reply form and refused with the value shown escaped** (added
  2026-11-12, fix loop round 2 (FR137 steps 3 and 4): run 2026-11-12T14-26-47-866Z-smr8pj, diagnosis
  `.harness/evidence/e2e/2026-11-12T14-26-47-866Z-smr8pj/diagnosis.md`, its proposed fix steps 1 and 3 (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. Amends FR78 (A)'s scenario review send-back for menu jobs (next to FR172 (5)'s browser set-aside), FR130's put-in feature checks, FR163 (3)'s menu reply form and checkBlank refusals.)
  In plain words: in run 2026-11-12T14-26-47-866Z-smr8pj of the test feature (e2e-word-count) job 1 ("Implement core logic and tests", job 9d19c0af)
  became stuck at the scenario proposal ("The model gave no usable scenario proposal in 3 attempts"). Proposal call 2 was valid, but
  the reviewer (gemma4:31b) failed all three scenarios, the two put-in feature checks included, with the same reason: the Given step
  "the project folder has a package.json" is irrelevant to counting words. On the TypeScript menu that is the only Given phrase and
  every group must hold a step, so the proposer could not remove it, and it may not rewrite the put-in feature checks at all. The
  objection was still sent back as "fix every point" (server/src/jobs/jobs.ts ~5134-5148). The rewrites put a When step under Given
  (refused twice: moving it would empty Given) and used text values holding a line break (refused twice; the refusal printed the raw
  line break, so the stuck reason was cut at the first line).
  (1) **Unanswerable objections set aside.** In a menu job, after FR172 (5)'s browser set-aside and before FR139/FR130, a review reason
  is set aside (dropped, with one event `scenario_review_unanswerable_objection_set_aside` naming each set-aside scenario and reason)
  when (a) it names a put-in feature check and is not marked untestable (the untestable case keeps going to FR130's send-back), or
  (b) the menu has exactly one Given phrase, the named scenario's given group is just that one step, the reason quotes that phrase or
  says "Given", and the reason quotes no phrase of the scenario's When or Then steps. If no reason is left the review counts as passed
  and the proposal is offered as after a pass; otherwise only the remaining reasons are sent back. Non-menu jobs, reasons naming other
  scenarios, and all other reasons are unchanged.
  (2) **One-line values.** The menu reply form (menuProposalSchema) gives each `args` item the pattern `^[^\n\r]*$`. A menu step value
  holding a line break is refused, as today, but the refusal shows the value JSON-escaped (for example `"line one\nline two"`) and says
  it holds a line break, so the reason stays one line in the steps tried and the stuck record. A value without a line break is shown
  exactly as today. The one-line rule itself is unchanged (a Gherkin step value cannot hold a raw line break).
  (3) **Not planned (recorded).** Diagnosis step 2 (a phrase list of its own for each of given, when and then in the reply form, and
  putting the one Given in first instead of refusing a move that would empty Given) is not planned: it would change what existing tests
  check (server/src/http/jobsCheckMenu.test.ts:144 expects the given list to hold every menu phrase; server/src/jobs/checkMenuMoveGroup.test.ts:55
  expects the move that would empty Given to be refused). The diagnosis notes step 1 alone would have let this run carry on.
  (4) **Unchanged.** FR172 (5), FR139 removal, FR130/FR131 send-back, MAX_REVIEW_REWRITES, the review prompt, every other schema part and
  check rule.
  (5) **Tests and proof.** New tests (new files): the run's review verdict (its three reasons word for word) against a menu job with two
  put-in feature checks and one own scenario whose given is only the package.json Given passes the review with one set-aside event and
  the proposal offered; the bounds of (b) and the mixed case send back only what is left; the schema pattern and the escaped one-line
  refusal. Existing tests' assertions are unchanged (checked at planning); any existing expect line changing is a stop for the owner.
  The run reached no plan and no first test, so it has no plan-reply or red-test fixtures. The plan replay keeps every accepted id and
  the red replay gets none wrong outside known-wrong.json, with the before/after score line in Evidence.
- [FR218] **A test file that calls bun:test names but has no bun:test import at all gets one import line added by the red check, so the whole-project typecheck passes in green; and an accepted split keeps each scenario only on the sub-task that can make it pass** (added
  2026-11-12, fix loop round 3 (FR137 steps 3 and 4): run 2026-11-12T15-25-06-342Z-ihrhde, diagnosis
  `.harness/evidence/e2e/2026-11-12T15-25-06-342Z-ihrhde/diagnosis.md`, its proposed fix steps 1 and 2 (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. Amends FR174 (2)'s import repair (server/src/jobs/redCrash.ts addCalledBunTestNames), FR213's owner Option A of 2026-11-12 for files with no bun:test import (redEditCheck.ts globalsSupplied), and FR175's split acceptance (planAccept.ts split mode).)
  Owner's OK for the changed tests, word for word (round log Run 69, run 2026-11-12T15-25-06-342Z-ihrhde): the owner was asked in the top session on 2026-11-12 and answered word for word "Add the line (Recommended)": a one-off OK to change what two existing tests check so the app inserts a missing bun:test import into a test file that has none: server/src/jobs/redCrash.test.ts 'returns the identical source when there is no named bun:test import' and server/src/jobs/redEditCheck.test.ts 'names no bun:test name to add and no rewrite for the real draft' (it may now expect namesAdded to hold the called names and globalsSupplied to be empty). This supersedes the earlier 2026-11-12 Option A for files with no bun:test import. The owner then also answered word for word "One OK for all (Recommended)" (round log Run 69, Owner's answer 2): a class-level OK covering EVERY existing test assertion of the same kind, i.e. any assertion that expects a test file with no bun:test import to be left unchanged, to get no import added / no red_test_imports_added event, or to report the 'bun test supplies ...' message; this includes server/src/http/jobsRedEditCheck.test.ts:173, :176, :177 and server/src/jobs/redEditCheck.test.ts:163, :173, and any further assertion of that same kind found while building. Assertions checking anything else stay unchanged.
  In plain words: in run 2026-11-12T15-25-06-342Z-ihrhde of the test feature (e2e-word-count), job 1 (job 933708ab) task 1 wrote
  src/word-count.test.ts calling describe, it and expect with no bun:test import. The red check let that through (Option A: "bun test
  supplies them at run time"), but the green stage's whole-project typecheck (tsc --noEmit) failed on those names every attempt, and the
  worker may not touch the test file after red. The ladder then split the task; the split reply put all three scenarios on both sub-tasks,
  and sub-task 1 (package.json only) was checked against scenarios that call countWords in src/word-count.ts, which only sub-task 2
  writes and which the split's worktree reset had deleted. The existing gates did not move them: gateSharedScenariosLate keeps a shared
  scenario when the tasks share a file (both list package.json), and placeScenariosWhereTheirFilesAre counted src/word-count.ts as
  reachable because it was on disk when the split was accepted. Sub-task 1 failed the same way 3 times and the job asked a task question.
  (1) **Import line added when there is none.** In addCalledBunTestNames (reached through addMissingBunTestImports from redContentCheck),
  for a JS/TS test file with no bun:test import of any form (no named, star, default, side-effect or require import of "bun:test"), the
  bun:test names it calls but does not bind or declare (the same call rule and the same bound/declared filter as today) are put in one new
  line `import { <names> } from "bun:test";` at the top of the file (after a leading shebang line and any leading comment block), and are
  reported in `added` / importsAdded, so the red check writes the file and records red_test_imports_added as it does for a named import
  today. A file with one named bun:test import is handled exactly as today; a file with two or more, or with only a star / default /
  side-effect / require bun:test import, is unchanged. In redEditRepairs, namesAdded then holds those names and globalsSupplied is empty
  whenever namesAdded is not empty (otherwise as today), so the handled line says the server adds them to the bun:test import.
  (2) **Split scenarios kept where they can pass.** In acceptPlanReply split mode only, after the existing scenario gates and placement:
  (a) a scenario that more than one sub-task names stays only on the last sub-task that names it and is dropped from the earlier ones;
  (b) a scenario on a sub-task whose steps name (as a `{string}` value) one of the failing task's files that this sub-task and no
  earlier sub-task lists, while a later sub-task lists it, moves to the last such later sub-task (the file being on disk at split time does
  not count, since the split resets the worktree to the last commit). One `plan_scenarios_moved` event names each scenario with from and
  to (`Scenario "<name>" moved from task N to task M`). A sub-task left with no scenarios runs with its unit test command only, as a split
  task with no scenarios does today. Plan mode is unchanged.
  (3) **Unchanged.** Every prompt and schema, the split prompt and retry count, FR172/FR190/FR199 gates in plan mode, the green stage's
  typecheck command, FR181 (3)'s wrong-package move, Python test files, and every other red check.
  (4) **Tests and proof.** New tests: this run's red test (fixture server/fixtures/red-tests/tests/2026-11-12T15-25-06-342Z-ihrhde__933708ab__t0-a1.json)
  gets `import { describe, it, expect } from "bun:test";` and a real tsc --noEmit on it with the kit's types passes; a file with one named
  import behaves exactly as before; a file declaring its own describe gets no describe added; this run's split reply (fixture
  server/fixtures/plan-replies/replies/2026-11-12T15-25-06-342Z-ihrhde__933708ab__split-1.json) through acceptPlanReply leaves sub-task 1
  (package.json) with no scenarios and sub-task 2 with all three, with one plan_scenarios_moved event. Existing tests' assertions change
  only under the owner's OK above, and every changed expect line is listed by file:line, old -> new; any other existing expect line
  changing is a stop for the owner. The plan replay keeps every accepted id and the red replay gets none wrong outside known-wrong.json,
  with the before/after score line in Evidence.
- [FR219] **A scenario review reason whose scenario name carries the label the review text shows after it ("(new)" or "(keeps working)"), or quotes or a leading "Scenario:", is matched to the real scenario in code as soon as the verdict is read, so every set-aside, removal and send-back rule finds the scenario it names** (added
  2026-11-12, fix loop round 5 (FR137 steps 3 and 4): run 2026-11-12T17-49-02-346Z-kx2of4, diagnosis
  `.harness/evidence/e2e/2026-11-12T17-49-02-346Z-kx2of4/diagnosis.md`, its proposed fix steps 1 and 2 (fix_kind "code"; no prompt change; the optional second guard not taken). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. Amends FR78 (A)'s scenario review verdict handling for every rule that looks a reason up by scenario name: FR172 (5), FR217 (1), FR139 and FR130.)
  In plain words: in run 2026-11-12T17-49-02-346Z-kx2of4 of the test feature (e2e-word-count) job 1 ("Implement word counting logic", job 1943081d)
  became stuck at the scenario proposal ("The model gave no usable scenario proposal in 3 attempts") before any code was built. Both
  scenario reviews failed all three scenarios with the same reason, that the Given step "the project folder has a package.json" checks the
  project setup and not word counting. That is exactly the objection FR217 (1) sets aside (the menu's only Given step), but no
  `scenario_review_unanswerable_objection_set_aside` event was recorded: the review text writes each scenario as `Scenario: <name> (new)`
  and the reviewer copied the label into the name (for example "countWords function handles a single word with no spaces (new)").
  unanswerableObjections (server/src/jobs/jobs.ts ~410) and the other set-aside, removal and send-back rules look names up exactly, so no
  reason matched, the objection went back to the writer, and every rewrite tried to put a When or Then step under Given, which the menu
  refuses (moving it would empty Given).
  (1) **Names matched once, in code.** In the scenario review handling (server/src/jobs/jobs.ts, right after the verdict comes back from
  reviewScenarios and before FR172 (5), FR217 (1), FR139 and FR130), each reason whose `scenario` is not exactly one of the proposal's
  scenario names (the put-in feature checks included) is tidied: surrounding whitespace and quotes (' " `) removed, a leading
  `Scenario:` or `Scenario Outline:` removed, a trailing label `(new)` or `(keeps working)` removed (any case, with or without spaces
  around it), whitespace collapsed; the tidied name is compared case-insensitively with the real names, tidied the same way. If exactly
  one real name matches, the reason's `scenario` is rewritten to that real name; if none or more than one matches, the reason is left as it
  is. An exact name is never changed. Everything after this point (events, send-back text, removed checks) uses the real name.
  (2) **Unchanged.** The review prompt and the text shown to the reviewer (labels still shown), the verdict schema, FR172 (5), FR217 (1)'s
  rules themselves, FR139, FR130/FR131, MAX_REVIEW_REWRITES, the check menu's refusal of a move that would empty Given, non-menu jobs
  apart from the name matching itself, every other prompt and schema.
  (3) **Tests and proof.** New tests (new files): the name matching on its own (an exact name unchanged; `name (new)`, `name (keeps working)`,
  `"name"`, `Scenario: name (new)` and a different-case name mapped to the real name; an unknown name and a name matching two scenarios
  left unchanged); and this run's real review reply (its three reasons word for word, each ending in "(new)", from the run folder's job
  record) against this run's first proposal (menu job, one Given phrase, each scenario's given only "the project folder has a package.json",
  plus the put-in feature check) gives one `scenario_review_unanswerable_objection_set_aside` event naming the three scenarios by their
  real names, the review counted as passed and the proposal offered to the owner instead of sent back, in the style of
  scenarioReviewUnanswerableObjection.test.ts. Existing tests' assertions are unchanged (checked at planning: no existing test has a
  reviewer reason whose name carries a label); any existing expect line changing is a stop for the owner. The run reached no plan and no
  first test, so it has no plan-reply or red-test fixtures. The plan replay keeps every accepted id and the red replay gets none wrong
  outside known-wrong.json, with the before/after score line in Evidence.
- [FR220] **A feature job ends as already done by earlier work only when each of its planned checks was seen not passing before, and a feature plan whose check already passes before any work is turned down when the plan is made, so a check that can never fail cannot close a job whose work was never done** (added
  2026-11-12, fix loop round 6 (FR137 steps 3 and 4): run 2026-11-12T18-42-25-658Z-7ffwv2, diagnosis
  `.harness/evidence/e2e/2026-11-12T18-42-25-658Z-7ffwv2/diagnosis.md`, its proposed fix parts 1 and 2 (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. Amends FR216 (2) (the already-done ending) and FR112 / FR116 (the feature plan's checks call and its fix-up).)
  In plain words: in run 2026-11-12T18-42-25-658Z-7ffwv2 of the test feature (e2e-word-count) the plan had three jobs; jobs 1 and 2
  were built and approved. Job 3 (write the step definitions, job dbdf320e) never did its work: right after its scenario proposal was
  approved the server ended it as already done by earlier work, with no file written and no commit, and the runner failed the run
  ("the feature is done but job dbdf320e... is already_done"). Job 3's only planned check, "cucumber tests execution" (Given the project
  folder has a package.json, When I run the project command "bun run test", Then the command succeeded), cannot fail on this project:
  it passed in the check run after job 1 and after job 2 and was never seen failing. alreadyDoneEvidence
  (server/src/jobs/featureJobs.ts ~265) only asks whether the job's planned checks passed in the run after the previous job, so an empty
  check was taken as proof.
  (1) **Already done needs a check once seen not passing.** alreadyDoneEvidence returns evidence only when, besides today's rule (every
  planned check of the job passes in the latest check run after the previous job), each of the job's planned checks has a result other
  than "pass" ("fail" or "not_yet_runnable") in at least one earlier recorded check run of the feature (any `check_runs` entry with a
  smaller `after_job`, or the base check run of (2)). Otherwise it returns null and the job goes on its normal path (red gate, send-back,
  stuck) as today.
  (2) **An empty check is caught when the plan is made.** When feature checks are on (the same switch and runner as FR107's check runs),
  after code accepts a checks answer in the first plan's checks call or its checks fix-up, and before the feature goes to
  `waiting_for_plan_approval`, the planned checks are run once with runFeatureChecks on the project's current commit (the commit the feature
  branch will start from), and that run is stored on the feature as its base check run (`after_job: 0`, its own field, not added to
  `check_runs`, so the check run count, summary and commentary stay as today). Any planned check that passes there turns the answer down
  through the existing turn-down and retry path, with a plain reason naming the check (e.g. `the check "cucumber tests execution" already
  passes before any work, so it cannot show a job's work was done`); three such answers pause as today. A run that cannot be made (no
  commit, install failure) gives no "pass", so it turns nothing down. With feature checks off nothing runs and nothing changes. The
  re-plan checks call is not changed (follow-up).
  (3) **Unchanged.** The runner (an `already_done` job still fails the run), every prompt and schema, FR216 (1), the red gate, FR107's
  check runs after each job, the plan replay (it runs no checks).
  (4) **Tests and proof.** New tests (new files): alreadyDoneEvidence with this run's `check_runs` (from the run folder's feature.json:
  job 3's "cucumber tests execution" passing after job 1 and after job 2) gives null; a check that failed (or was not yet runnable) after
  job 1 and passed after job 2 still gives evidence; a pass in the base check run alone with no earlier non-pass gives null; and a plan
  through the checks call whose check uses only kit steps whose command already succeeds on the project's commit is turned down naming
  the check, with the next answer (a check that does not pass yet) accepted and its base check run stored. Existing tests' assertions are
  unchanged (checked at planning: the six HTTP tests with feature checks on plan checks with new Then steps, which are not yet runnable on
  the base commit, and featureRecord.test.ts's `check_runs` count of 2 is kept because the base run is a separate field). The FR216 (2)
  tests that set up a single passing run (featureJobAlreadyDone.test.ts, featureAlreadyDoneTryAgain.test.ts) may get an earlier
  not-passing run added to their setup, assertions unchanged (owner's standing class-level OK), each listed in Evidence; any existing
  expect line changing is a stop for the owner. This run's plan-reply and red-test fixtures are committed with this plan. The plan replay
  keeps every accepted id and the red replay gets none wrong outside known-wrong.json, with the before/after score line in Evidence.
- [FR221] **Every gate decision from the saved e2e runs is kept as a replay corpus with its right answer; a fast test replays them all and fails when any decision is now wrong** (added
  2026-11-12, owner 2026-11-12 in a harness:roast-requirements round after the 73-run review of `.harness/evidence/e2e/run-table.md` (1 pass, Run 61 `2026-11-11T22-05-13-161Z-v8tuaq`); full interpretation agreed: "Yes". Extends FR179 (plan replay) and FR186 (red-test replay).)
  The corpus covers every accept/reject decision the server's gates made in the saved runs under `.harness/evidence/e2e/`: the feature
  plan and its checks (and checks fix-up), scenario proposals and the handling of scenario review verdicts, red-stage acceptance,
  rejection and locking, plan and split acceptance, and already-done endings. Each case stores the gate input as saved in the run
  (model reply, files, job state needed) and its right answer. Labels are written by Claude from each run's diagnosis; a case whose
  right answer the evidence does not settle is left out and listed with the reason in a file next to the corpus, never guessed. A fast
  test (part of the focused suite) replays every case through the current code, prints counts per gate, and fails when any case's
  decision differs from its right answer. FR179's "block if it gets worse" rule applies to every loop fix and every milestone: a
  milestone whose corpus test fails is not DONE. The corpus must include cases showing these known slips: Run 37's good red test
  rejected by the M63zzzl check; the server's screen-test preload crash and the preload lost after a fresh retry (runs c5c5u1, r61via);
  a server-installed package blamed on the worker (c0sinu); the out-of-project path variants (i35hy6, dv17lz, vs5mqp); the labelled
  reviewer scenario names (smr8pj, kx2of4). New runs' decisions are added the same way by each later loop fix (its diagnosis labels them).
- [FR222] **The red-stage rules live in one module with one table of rules, with no change in behaviour** (added 2026-11-12, owner 2026-11-12 in a harness:roast-requirements round after the 73-run review of `.harness/evidence/e2e/run-table.md` (1 pass, Run 61 `2026-11-11T22-05-13-161Z-v8tuaq`); full interpretation agreed: "Yes".)
  The red-stage special-case modules (`server/src/jobs/red*.ts`, 15 on 2026-11-12, plus any added before this is built) and the
  red-stage decision logic in `server/src/jobs/jobs.ts` are brought into one module holding one table: for each rule, what it detects,
  its decision (accept, reject, repair, warn) and its plain reason. Nothing changes in behaviour: every FR221 case and every existing
  test gives the same result before and after, with no existing test assertion changed. Built after FR221.
- [FR223] **A wrong locked red test can be disputed once per task and rewritten; fixed rules decide first, then the review model** (added
  2026-11-12, owner 2026-11-12 in a harness:roast-requirements round after the 73-run review of `.harness/evidence/e2e/run-table.md` (1 pass, Run 61 `2026-11-11T22-05-13-161Z-v8tuaq`); full interpretation agreed: "Yes"; owner chose "Rules, then checker (Recommended)", rejected fixed rules only and checking model only.)
  When the worker's green attempts against a locked red test keep failing with the same failure (same failing assertion or error,
  2 attempts in a row), the server opens a dispute for that task: (1) fixed rules that prove the test cannot pass are tried first
  (for example: it reads outside the project; it needs a file no task of the job may create; it crashes before any assertion; it
  contradicts another locked check of the job); (2) if no rule decides, the job's review model (never the worker or the job model's
  own green attempt) judges, from the task, the scenario, the test and the failure, whether the test is wrong. If wrong, the test is
  unlocked and a new red test is written for the same scenario; it must fail first and passes through the same red-stage gate before
  it is locked. If right, the test stays locked and the task goes on as today. At most one dispute per task; after that the task goes
  stuck or asks as today. The worker cannot open or win a dispute by itself and cannot change the locked test. Every dispute, its
  decider (rule name or "review model") and outcome are job events and appear in the e2e run report. Applies to the real app.
- [FR224] **A task may change any file its job may change; per-task file ownership is removed** (added 2026-11-12, owner 2026-11-12 in a harness:roast-requirements round after the 73-run review of `.harness/evidence/e2e/run-table.md` (1 pass, Run 61 `2026-11-11T22-05-13-161Z-v8tuaq`); full interpretation agreed: "Yes"; owner chose
  "Any file in the job (Recommended)", rejected auto-merging stuck steps and keeping per-step limits.)
  The boundary for edits, reads-as-own and checks is the job's allowed files, not the task's. A file outside the job is still
  refused. Each task's own red test must still fail before its work begins; a task whose work an earlier task already did goes the
  existing already-done path (FR216, FR220). Plan checks, repairs and send-backs that exist only to enforce per-task ownership (for
  example moving a shared check to the last task, or rejecting a check that needs another task's file) are removed or relaxed.
  Existing test assertions that check exactly per-task ownership may be updated under this agreement as one class (each listed in the
  milestone's Evidence); any other assertion change is a stop for the owner. Applies to the real app.
- [FR225] **In e2e test runs a Claude stand-in answers a stuck task's question so the run carries on; a helped run is never a pass** (added
  2026-11-12, owner 2026-11-12 in a harness:roast-requirements round after the 73-run review of `.harness/evidence/e2e/run-table.md` (1 pass, Run 61 `2026-11-11T22-05-13-161Z-v8tuaq`); full interpretation agreed: "Yes"; owner chose "Stand-in answers (Recommended)", rejected skipping to the next job and keeping today's stop.
  Amends FR135 and FR137.)
  When a test-server job waits on a `task_question`, the e2e runner gives the question, its options and the job's recent failure to a
  fresh headless Claude session (as the driver's other steps) acting for the owner, which picks one option with a one-line reason;
  the runner sends that choice and the run continues. At most 3 helped answers per run; a 4th task question ends the run as today.
  A run with any helped answer is never a pass: its result is "FAIL (helped N)" in the report, round log and run table, and it does not
  count toward FR138's end condition. Every helped answer (job, task, question, options, choice, reason) is in the run report. The
  diagnosis covers every trap in the run and its proposed fixes are planned as one round. The real app is unchanged: the owner is
  still asked.
- [FR226] **After every 5 loop fixes, each test feature that has passed before is re-run live** (added 2026-11-12, owner 2026-11-12 in a harness:roast-requirements round after the 73-run review of `.harness/evidence/e2e/run-table.md` (1 pass, Run 61 `2026-11-11T22-05-13-161Z-v8tuaq`); full interpretation agreed: "Yes"; owner chose
  "Live re-run every 5 fixes" over the recommended single re-run after this batch, and over offline-only. Amends FR137 and FR138.)
  The driver counts loop fixes built since the last re-check; at 5 it runs, for real and fresh, each feature that has passed at least
  once (e2e-front-end-screen on 2026-11-12), before going on. A failure there is an ordinary loop failure (diagnose, fix). Separately,
  once FR221-FR225 are built, one live fresh run of e2e-front-end-screen happens before the loop restarts on e2e-word-count.
- [FR227] **A written report measures where feature planning time goes and compares the review models on recent scenario reviews** (added
  2026-11-12, owner 2026-11-12 in a harness:roast-requirements round after the 73-run review of `.harness/evidence/e2e/run-table.md` (1 pass, Run 61 `2026-11-11T22-05-13-161Z-v8tuaq`); full interpretation agreed: "Yes". Report only; no code or model change.)
  (1) From the saved runs' requests and job/feature model calls, the time from the feature's answers to plan approval (20-70 min on
  e2e-word-count; run 2026-11-12T08-02-22-353Z-vs5mqp: `/enough` 08:05:18Z to plan approve 09:11:41Z, 66 of 93 min) is broken down
  per model call and retry. (2) The scenario reviews of the recent e2e-word-count runs (including smr8pj and kx2of4) are replayed
  through gemma4:31b (review model since 2026-11-11) and qwen3.8:27b on the test server, and their verdicts compared. The report goes
  under `.harness/evidence/`; the owner decides any model switch or fix afterwards. Nothing switches automatically.
- [FR228] **A queued job that cannot start says what it is waiting behind, the start check cannot hang, and an e2e fresh run refuses to begin when a leftover job holds the test server's queue** (added
  2026-11-14, fix loop round 2 (FR137 steps 3 and 4): run 2026-11-14T13-11-07-805Z-m2ox7o, diagnosis
  `.harness/evidence/e2e/2026-11-14T13-11-07-805Z-m2ox7o/diagnosis.md`, its proposed fixes 1-4 (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. Amends FR65 (the job queue), FR77 / FR82 (the start check) and FR168 (the runner's leftover check).)
  In plain words: in run 2026-11-14T13-11-07-805Z-m2ox7o of the test feature (e2e-front-end-screen) the questions, the plan and job 1's
  checks all worked and job 1 was approved at 13:34:21 ("proposal 1; queued"). It then stayed queued, never started, with no event after
  "approved", until the runner gave up 45 minutes later. A queued job leaves the queue only through JobScheduler.kick()
  (server/src/jobs/jobQueue.ts), which silently starts nothing while any job of any project on the server holds the queue (running,
  interrupted, stopped, or waiting for a package, library-step or task-question answer), while a start check (FR77 / FR82 verdict) has
  not finished, or while a feature model call is counted as pending. The saved records cannot tell which one it was, and the start check
  (verdictToStart in server/src/jobs/jobs.ts) has no time limit.
  (1) **The waiting job names what holds it.** When kick() does not start the earliest queued job, the scheduler gives a plain reason:
  "job <id> (<project>) is <state>", "the start check for job <id> has not finished" or "a feature model call is in progress". The job
  reply shows it as `waiting_to_start_because` (null when the job is not queued or nothing holds it). It is also recorded once on the
  waiting job as a `waiting_to_start` event (the reason as detail), again only when the reason changes, except for the ordinary case
  where the holder is a job that is simply running, which shows in the reply field only.
  (2) **The start check has a time limit.** The installed-models listing and the Ollama version verdict are raced against a fixed limit
  (2 minutes by default, settable for tests). When it runs out, the verdict is a refusal ("The start check did not answer within
  2 minutes; the job was refused."), the job goes stuck through the existing start_refused path, the gate is always cleared and the next
  queued job can start.
  (3) **The e2e fresh run checks the test server's queue first.** In a fresh run, after the test server starts and before the project is
  created, the runner reads GET /v1/jobs on the test server; if any job of any project holds the queue (same states as (1)), the run fails
  at once with a plain reason naming the job, its project and its state ("the test server was not cleared: job <id> of project <name> is
  <state> and holds the queue"), instead of waiting 45 minutes. The check is an option of the runner that the fresh-run path turns on;
  runs without it are unchanged.
  (4) **The stall reason names the wait.** When the 45-minute no-change limit is hit while the current job is queued and its reply has
  `waiting_to_start_because`, that text is added to the run's reason, so report.md's "server's reason" says what the job waited behind.
  Unchanged: every prompt and schema, the queue's order and holding rules, FR75 / FR73 resume and throw-away, the real server.
  Existing tests' assertions unchanged.
- [FR229] **Before a fresh e2e run, the driver also moves aside other projects whose jobs hold the test server's queue** (added
  2026-11-14, fix loop round 3 (FR137 steps 3 and 4): run 2026-11-14T15-38-37-064Z-u1rc9c, diagnosis
  `.harness/evidence/e2e/2026-11-14T15-38-37-064Z-u1rc9c/diagnosis.md`, its proposed fixes 1-4 (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. Amends FR168 (the driver's fresh-run clean-up) and builds on FR228 (3).)
  In plain words: run 2026-11-14T15-38-37-064Z-u1rc9c of the test feature (e2e-front-end-screen) stopped 0.3 seconds in, before the
  project was made, because the FR228 (3) queue check found job b0f9f5a3 of another project (e2e-word-count, from an earlier word-count
  run) left interrupted on the test server, holding the queue. The driver's fresh-run clean-up (steps.run in
  server/scripts/e2e-driver.ts) moves aside only the project named like the feature it is about to run, so every fresh run of any other
  feature would fail the same way until that job was gone.
  (1) **The holders are found.** In a fresh run (no resume point), before the runner is called, the driver reads the job files in the
  test home's jobs folder (one JSON file per job) and picks every job that holds the queue by the same rule as the runner's holdsQueue
  (running, interrupted, stopped, or waiting for a package, library-step or task-question answer), exported from the runner and reused,
  not copied. Unreadable or invalid files are skipped. The jobs folder is a driver setting (default: the default test home's jobs
  folder); with no setting, nothing is checked and the run step behaves as today.
  (2) **Their projects are moved aside.** Every such project other than the feature's own is moved aside with the existing
  `test-server.ts move-aside --project <name>` while the test server is stopped, through the same stop / move-aside / start / status path
  as the feature's own leftover (restartServer, widened to take a list of projects, one stop and one start for all of them). One driver log
  line per project: "moved aside leftover queue holder: <project> (job <id>, <state>)". The feature's own leftover is still moved aside
  as today.
  (3) **The runner's queue check stays the last guard.** If a holder is still there after the clean-up, the run fails at once with the same
  plain FR228 (3) reason.
  (4) **A resumed run is left alone.** A run with a resume point (resumeFrom) does no holder clean-up, because its own job must stay.
  Unchanged: every prompt and schema, the queue rules, the runner, move-aside itself, the real server. Moving aside keeps the files in a
  dated folder, so nothing is lost. Existing tests' assertions unchanged.
- [FR230] **The fix-loop driver notices when its own code has changed and starts a fresh copy of itself; it always logs its queue check, and retries a fresh run once after clearing a queue holder the runner still found** (added
  2026-11-14, fix loop round 4 (FR137 steps 3 and 4): run 2026-11-14T15-52-47-112Z-znrbpk, diagnosis
  `.harness/evidence/e2e/2026-11-14T15-52-47-112Z-znrbpk/diagnosis.md`, its proposed fixes 1-3 (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. Amends FR168 and FR229 (the driver's fresh-run clean-up) and FR137's driver loop.)
  In plain words: run 2026-11-14T15-52-47-112Z-znrbpk of the test feature (e2e-front-end-screen) stopped 0.2 seconds in, before the
  project was made, on the same leftover job (b0f9f5a3 of e2e-word-count, interrupted) that FR229 was built to move aside. The code at the
  run's commit (ad0a5bd0) does move it aside, but the driver process running the loop was most likely started before FR229 was built: a
  long-running bun process keeps the code it loaded at start, while the runner and test-server scripts are new processes each time. The
  driver logs nothing when its queue check finds nothing, so the run gives no trace of whether the check ran at all.
  (1) **A driver whose code changed starts a fresh copy of itself.** At start the driver takes a fingerprint (a content hash) of its own
  code: e2e-driver.ts and every local file it reaches through its relative imports (found by reading the import lines, so a new helper
  file is covered without a list to keep). Before each run step the loop takes the fingerprint again. When it differs, the loop does not
  run the test on old code: it ends with a new outcome "code-changed" (no owner alert, no question, the round log not ended, one driver log
  line "the driver's code changed since it started; starting a fresh copy") and the driver starts a fresh copy of itself, detached, with
  the same options, set to begin at the same run step: the same feature, the same round, and the same resume point when a resume was
  pending (a new run-start option for a resumed run). The fresh copy takes its own pid file and fingerprint, so it never restarts itself
  again on the same code. With no fingerprint given (tests), nothing is checked.
  (2) **The queue check is always logged.** Before a fresh run with a jobs folder set, the driver writes one line naming the folder it read
  and what it found: "queue holders in <folder>: none" or "queue holders in <folder>: <project> (job <id>, <state>), ...". When the
  driver also knows the test server's home, it checks that this folder is that home's jobs folder and fails the run step plainly
  ("the driver's test jobs folder <a> is not the test server's jobs folder <b>") when they differ.
  (3) **One last-chance clean-up.** When a fresh run fails at once with the runner's FR228 (3) reason "the test server was not cleared:
  job <id> of project <name> is ..." for a project other than the feature's own, the driver treats it as a setup failure, not an app
  failure: it logs "queue still held by <name> (job <id>) after clean-up; moving it aside and running once more", moves that project
  aside through the same stop / move-aside / start / status path (FR229 (2)), and calls the runner once more as a new fresh run. The
  first run's folder is kept; the step's result is the second run's. The retry happens at most once per run step; a second such failure
  is returned as the run's fail as today. A resumed run is never retried this way.
  Unchanged: every prompt and schema, the runner, the queue rules, move-aside, the real server, the round log's layout. Existing tests'
  assertions unchanged.
- [FR231] **A run started from a saved point that cannot be used, and so falls back to a fresh run, clears other projects' stuck jobs first, and the driver's one retry after a not-cleared failure also covers that fallback** (added
  2026-11-14, fix loop round 5 (FR137 steps 3 and 4): run 2026-11-14T16-27-59-452Z-29pdjm, diagnosis
  `.harness/evidence/e2e/2026-11-14T16-27-59-452Z-29pdjm/diagnosis.md`, its proposed fixes 1-2 (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. Amends FR229 (4) and FR230 (3) (a resumed run is left alone) and the runner's resume fallback (FR198's fresh-run fallback in resumeRun).)
  In plain words: run 2026-11-14T16-27-59-452Z-29pdjm of the test feature (e2e-front-end-screen) stopped 0.3 seconds in, before the project was made: the
  runner's queue check found job b0f9f5a3 of project e2e-word-count interrupted and holding the test server's queue (the same two-day-old
  job as runs 75 and 76). The plain fresh-run path clears such a job twice over (FR229's clean-up before the run, FR230 (3)'s retry after
  it). A run started with a resume point (--resume-from: the driver's fresh copy after a code change, or a resumed saved run) has neither:
  the driver skips both because the runner restores the checkpoint itself, and when the checkpoint cannot be restored the runner falls back
  to a fresh run that moves aside only its own project, so another project's stuck job stays and the queue check fails at once.
  (1) **The runner's fresh-run fallback clears other projects' queue holders.** In resumeRun (server/scripts/e2e-runner.ts), on the
  fallback path (the saved point is not ready) and while the test server is still stopped, the runner reads the test home's job files
  (`<home>/jobs/*.json`) and, for each other project with a job that holds the queue (holdsQueue), calls moveAside for that project, the
  same function it already uses for its own project. It writes one line per project moved: "moved aside leftover queue holder: <project>
  (job <id>, <state>)". The scan that finds them is one shared function (the driver's queueHolders moved next to holdsQueue, taking the
  jobs folder and the feature's own project), so there is only one copy. The fallback then starts on the same clear queue a plain fresh
  run gets. A run that really resumes is unchanged: nothing of its own or of others is moved.
  (2) **The driver's not-cleared retry covers a fallback.** The driver's one retry after "the test server was not cleared: job <id> of
  project <other> is ..." (FR230 (3)) is skipped only when the run really resumed (the run step's resumed flag is true). When the first run
  was a fresh fallback (resumed false), the same move-aside-and-run-once-more step runs, and the second run is a plain fresh run with no
  --resume-from, since the checkpoint already could not be restored. A really resumed run is still never retried this way.
  Unchanged: every prompt and schema, the queue rules, move-aside itself, the runner's own queue check (still the last guard), the real
  server, the round log's layout. Existing tests' assertions unchanged.
- [FR232] **The clash guard between a locked test and the frozen scenarios also learns from the worker's own check runs, acts inside the attempt, and keeps what it learned when the same test is locked again after a split; and the first screen-building job of a feature built with a named UI framework keeps a render-step check** (added
  2026-11-14, fix loop round 5 (FR137 steps 3 and 4): run 2026-11-14T16-55-37-230Z-1kpuy1, diagnosis
  `.harness/evidence/e2e/2026-11-14T16-55-37-230Z-1kpuy1/diagnosis.md`, both its proposed fixes (fix_kind "code"; no prompt change), as the owner chose in FR137's 2026-11-14 amendment
  ("Fix, then 5 more runs (Recommended)": plan both, A first). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. Amends FR200 (2)
  (the scenarios-clash send-back) and FR172 (5) (the "needs a browser" set-aside) and FR130/FR131 (the feature-check send-back rewrite).)
  In plain words: run 2026-11-14T16-55-37-230Z-1kpuy1 of the test feature (e2e-front-end-screen) stopped on job 2 ("Implement text input") after 5 attempts.
  Its locked unit test wanted `new App().render()` to return a string (a plain class carried over from job 1), while its frozen scenario
  "Text Input Field" uses the menu step `I render the component in "src/App.tsx"`, which needs a default-exported React component. The
  model switched between the two shapes. The proof of a clash was in the job record (the worker's own runs at 17:40:08-17:40:22: scenario
  passed, unit test failed; the server's green check at 17:41:23: unit test passed, scenario failed), but the FR200 (2) guard only reads
  the server's own green checks, and it dropped what it knew when the split at 17:42:32 locked a new red test. Upstream, job 1's only
  render-step check ("Basic Layout Header") was sent back because the scenario reviewer said it needed a real browser (rule (7)), which
  the render step does not (it runs in a simulated page); the rewrite made it a file-text check, so nothing made job 1 build a React
  component.
  (A1) **Worker check runs count as clash evidence.** In the green stage, where a `worker_command` record is pushed (server/src/jobs/jobs.ts
  ~3910), when the task has a locked red test, a run whose command is the task's `unit_test_command` or one of the task's scenarios
  commands (`bun run scenarios --name ^<scenario>$`, or the check action "unit" / "scenarios") is recorded for the task, keyed by the
  locked test's hash, with the task files' state at that moment (a counter that every applied edit, worktree reset, package install or
  restore moves on). Two runs pair only when that state did not change between them. A pair where the unit test failed and every task
  scenario passed sets the FR200 (2) half "unit fails, scenarios pass"; a pair where the unit test passed and a task scenario failed sets
  "unit passes, scenarios fail". The server's own green checks keep filling the same memory as today. The refactor stage (~4284) is
  unchanged (it starts from a tree where both already passed).
  (A2) **The send-back happens inside the attempt.** As soon as both halves are known for the task (from worker runs, from green checks
  or one of each), the existing FR200 (2) send-back runs before the next model turn, whether or not the worker said it had finished: one
  `red_test_scenarios_clash` event, the test unlocked, the worktree reset, the test file removed, stage red, the "scenarios-clash" feedback
  with the two first failure lines (the same texts as today). Still once per task (ctx.scenarioClashes); a second clash takes today's path.
  The send-back code is one shared function used by both places.
  (A3) **Memory kept across a same-shape re-lock.** When a split (or any re-lock) gives the task, or a sub-task made from it, a new
  locked red test at the same path whose import lines and calls of the task files' names are the same as the old locked test's
  (compared after trimming whitespace), the clash memory and the once-per-task mark move to the new hash and the new task instead of
  starting empty. A test with a different shape starts empty as today.
  (B1) **A render-step check is not sent away for "needs a browser" in the first screen-building job.** For a feature job whose feature's
  answered questions name a UI framework (one of React, Preact, Vue, Svelte, Solid, Angular, as a whole word, any case) and that is the
  feature's lowest-numbered job whose checks hold a render menu step (`I render the component in {string}` or `I render the component
  {string} in {string}`), a scenario-review objection that is marked untestable or cites only rule (7) against a scenario made only of
  menu steps with a render step, own or put-in feature check, is set aside the same way FR172 (5) sets aside the open/type/click case:
  one event `scenario_review_render_objection_set_aside` naming the scenarios and reasons, the objection dropped, no send-back and no removal.
  (B2) **A rewrite keeps one render-step check.** In that same job, when the feature checks are rewritten after a send-back (FR130/FR131)
  and the rewritten checks hold no render-step scenario while the sent-back checks did, code puts the first sent-back render-step check
  back in place of the rewritten check of the same name (or adds it, within the scenario limit, replacing the last rewritten one if full),
  with one event `render_check_kept` naming it.
  Unchanged: every prompt and schema; the FR200 (2) texts and the once-per-task rule; FR201 isolation clash; FR172 (5) for open/type/click;
  FR217 (1); single (non-feature) jobs and features with no UI framework answer; the menu steps. Existing tests' assertions unchanged
  (checked at planning: no existing test reviews a render-step scenario, and no existing worker check sequence gives opposite unit and
  scenario results on an unchanged tree under one locked test).
- [FR233] **A red test that passes at once because an earlier task of the job already wrote this task's file part-way is accepted when the only checks still failing are this task's frozen scenarios, and the task goes straight to green on that failing scenario; when such a red test is still turned down, the reason names the first failing line** (added
  2026-11-15, fix loop round 1 (FR137 steps 3 and 4): run 2026-11-14T22-01-46-139Z-j98ix8, diagnosis
  `.harness/evidence/e2e/2026-11-14T22-01-46-139Z-j98ix8/diagnosis.md`, its proposed fixes 1 and 2 (fix_kind "code"; no prompt change). Fix 3 (keeping a split's setup sub-task out of a later
  sub-task's file) is NOT taken: the owner declined it, and server/src/http/jobsJobWideFiles.test.ts stays unchanged. Owner's choice (2026-11-15, Run 79 round-log entry, word for word): "Part 1 only (Recommended)",
  with a one-off OK to change the assertions of server/src/http/jobsRedAlreadyDone.test.ts test 'M63zzzzi-AC1 (b): task 2 has a scenario that still fails, so the red attempt is turned down as today'
  and only that test (not a standing rule). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. Amends FR205 (1) and FR224 (the already-done path).)
  In plain words: run 2026-11-14T22-01-46-139Z-j98ix8 of the test feature (e2e-front-end-screen) stopped on job 1 ("Create basic screen structure") after task 2
  reached its 5-attempt cap. After a split, setup task 1 (files package.json, tsconfig.json, no scenarios) also wrote the whole of
  src/App.tsx, with the text input missing `type="text"`, and was committed (ca9b1e4). Task 2 ("Implement the App component") then wrote a red
  test that passed at once. The already-done check (`checkRed`, server/src/jobs/jobs.ts ~5011-5030) saw the earlier commit had changed
  src/App.tsx and ran the task's checks: lint, typecheck and unit passed, but the frozen scenario "Verify basic screen structure" failed with
  `the page has an element "input" with the attribute "type" set to "text": no "input" element has it (found: [null])`. Because not every
  check passed, the run fell through to the plain "passed before any code was written" turn-down, which does not say what is missing; every
  attempt got the same turn-down until the cap.
  (1) **Partly-done red.** In `checkRed`'s passed-at-once branch, when an earlier task of the job lists or committed one of this task's files
  (the FR205 (1) / FR224 test, unchanged) and the task has a test file, the already-done check run is kept (not only its pass/fail). When
  it failed at the scenarios check, and every failing scenario it names is one of this task's frozen scenarios (lint, typecheck and unit
  passed), the red stage is accepted as held: nothing is reset, the test is locked as for a held red (FR118), the task goes to green, one new
  event `red_partly_done` is recorded from a new row `red-partly-done` in server/src/jobs/redRules.ts (detail naming the task number, the test
  file and the failing scenario names), and the worker's green feedback carries the failing scenario output as the failure to fix (with the
  usual green note). Such a red does not count as a passed-at-once turn-down (it is not added to the turn-down set, so no forced red follows).
  When the check run failed on anything else (lint, typecheck, unit, a scenario not of this task, or a scenario run with no named failing
  scenario), today's turn-down stays.
  (2) **The turn-down names what is missing.** When the passed-at-once turn-down happens after that already-done check run ran and failed,
  the reason the worker sees gets one more line after today's text: the first failing scenario step line of that run (or, when the failure
  was not at the scenarios check, the first failure line of the failing check). The first line of the reason, and so the check_failed event
  detail, is unchanged. A turn-down where the already-done check did not run (no earlier task's file) is unchanged.
  Unchanged: every prompt and schema; the already-done path when all checks pass; the passed-at-once turn-down text's first line; FR224's
  job-wide files (a task may still change any file of its job); the file guard; single-task jobs; tasks with no earlier task's file.
  Existing tests' assertions unchanged except the one test the owner OK'd: jobsRedAlreadyDone.test.ts 'M63zzzzi-AC1 (b)' (its task 2 now
  goes to green on the failing scenario "Shout at Bob" instead of being turned down; its title may be updated to say so). Checked at
  planning: jobsJobWideFiles.test.ts 'M63zzzzze-AC2 (c)' and 'M63zzzzze-C2 F3' and jobsRedForcedSendBack.test.ts turn down a red where no
  earlier task's file applies, so they are not affected, and they match the turn-down with startsWith.
- [FR234] **After a resume resets the worktree, the packages the owner already allowed in the job are installed again before the first prompt; and before a task commits, a package the task's code imports that is installed but missing from the package list is put back from an allowed request, or the commit is refused with a plain message naming it** (added
  2026-11-15, fix loop round 3 (FR137 steps 3 and 4): run 2026-11-15T07-43-52-754Z-dgvikd, diagnosis
  `.harness/evidence/e2e/2026-11-15T07-43-52-754Z-dgvikd/diagnosis.md`, its proposed fixes 1 and 2 (fix_kind "code"; no prompt change).
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. Amends FR206 (2) and FR75.)
  In plain words: run 2026-11-15T07-43-52-754Z-dgvikd of the test feature (e2e-front-end-screen) resumed job 1 at task 2 from the earlier
  run's checkpoint. In that earlier run the owner had allowed `@testing-library/react@16.3.2` and `@vitejs/plugin-react@4.6.0` during task 2;
  both installed with exit 0 but were never committed. `resume()` (server/src/jobs/jobs.ts ~1456) reset the worktree, which put package.json
  and bun.lock back without them while the git-ignored node_modules kept them. `runJob` builds its run context with `restorePackages: false`
  (~2917) and only the in-run fresh retry (~3194) and the split (~3235) set it, so `restoreAllowedPackages` (FR206 (2), ~4677) never ran after
  the resume. Task 2's checks passed on the leftover node_modules and it committed src/App.test.tsx importing `@testing-library/react` with a
  package list that lacks it. Job 2's new worktree installed from the committed list, and its red gate failed at once on the typecheck
  (`TS2307: Cannot find module '@testing-library/react'`), a compile error no choice of checks can fix, so the job became stuck.
  (1) **Restore on resume.** When `runJob` starts with `from` set (a resumed job, FR75) and the job has a worktree, the first task attempt of
  that run calls `restoreAllowedPackages` exactly as after a fresh retry or split (latest allowed request per registry and package, exit 0,
  missing from the manifest at the reset commit; one `packages_restored` event; the "Already installed for this job" prompt line). This uses
  its own run-context flag, so the FR207 (1) test set-up decision (`testSetupAfterReset`'s afterReset) stays as today on a resume. A resume
  where every allowed package is already in the manifest, or with no allowed request, installs nothing and records nothing.
  (2) **Package-list guard before a task commit.** In TypeScript projects with a package.json at the worktree root, just before the task commit
  (after the fail-first run and before the FR176 (1) lockfile step), each bare import specifier in the task's changed .ts/.tsx/.js/.jsx/.mjs/.cjs
  files is reduced to its package name (`@scope/name` or `name`). Relative and absolute paths, `node:`/`bun:` specifiers, `bun` itself, Node
  built-in module names and packages the manifest lists (dependencies, devDependencies, peerDependencies) are skipped. A package left over
  that is present in node_modules (`node_modules/<name>/package.json` exists) is a manifest gap. For each gap: when the job has an allowed,
  exit-0 request for it (latest per package), it is installed again by the same install path as `restoreAllowedPackages`, and the manifest
  and lockfile join the commit; one `packages_restored` event records it (detail "task N: put back in the package list before the commit: ...").
  With no such request, the commit is refused as a failed check: one `check_failed` event and the attempt's failure reads "The package list
  does not name <name>, which <file> imports. Ask for it with add_package." A package missing from both the manifest and node_modules is
  not this guard's business (the typecheck and tests already fail on it). Python projects are unchanged.
  Unchanged: every prompt and schema; restore after a fresh retry or split; the FR176 lockfile step; the file guard; fail-first; resume's
  reset and its `resumed` event. Existing tests' assertions unchanged (checked at planning: jobsPackagesRestore.test.ts covers retry and split
  restores only; no existing resume test has an allowed package outside the manifest, and the guard only acts on a package present in
  node_modules but not in the list). Any existing expect line changing is a stop for the owner.
- [FR235] **A menu check that an element's "class" attribute is set to a value compares the class names as a set: the same names in any order, with repeats and extra spaces ignored, pass; a missing or an extra name fails; every other attribute keeps its exact match** (added
  2026-11-15, fix loop round 4 (FR137 steps 3 and 4): run 2026-11-15T09-18-52-186Z-se8wof, diagnosis
  `.harness/evidence/e2e/2026-11-15T09-18-52-186Z-se8wof/diagnosis.md`, its proposed fixes 1 and 2 (fix_kind "code"; no prompt change).
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. Amends FR187 (1) and the FR165 page step.)
  In plain words: run 2026-11-15T09-18-52-186Z-se8wof of the test feature (e2e-front-end-screen) finished job 1 and got stuck on job 2
  ("Add header", job d9ec55c9). Its task 2 used all 5 attempts on one frozen scenario step,
  `the page has an element "div" with the attribute "class" set to "min-h-screen flex items-center justify-center"`, while the code,
  the feature plan and the protected unit test src/App.test.tsx (`expect(html).toContain('flex min-h-screen items-center justify-center')`)
  all use `flex min-h-screen items-center justify-center`. The class attribute is a set of names, so both orders style the page the same,
  but the step in server/check-menu/typescript/ken-menu.steps.ts (~line 297) compares the value as an exact string, so no div could pass
  both checks; the scenario is frozen, the unit test protected, and a menu job has no step code to send back.
  (1) **Class names in any order.** In the TypeScript menu step "the page has an element {string} with the attribute {string} set to {string}",
  when the attribute name is `class` (case-insensitive), the expected value and each element's actual value are split on whitespace and
  compared as sets of class names: the step passes when some element with the tag has exactly the same set (order, repeats and extra spaces
  do not matter); a missing or an added class name fails, with today's failure message form. Every other attribute keeps its exact match, and
  yes-or-no attributes keep their FR187 handling. The entry's `meaning` text in server/src/jobs/checkMenu.ts says that for "class" the same
  class names in any order count; phrase and blanks unchanged (menu append-only). The Python menu has no attribute step, so it is unchanged.
  (2) **Test.** Through cucumber on the step file (as checkMenuPage.test.ts does): a page whose div has
  `class="flex min-h-screen items-center justify-center"` passes `"min-h-screen flex items-center justify-center"` and the same names with
  extra spaces; it fails when one class name is missing or one is added; a non-class attribute such as `type` is still an exact match.
  Unchanged: every prompt except the one menu meaning line, the scenario review, the red and green stages, the loop guard and the FR187
  boolean rule. Existing tests' assertions unchanged (checked at planning: no test asserts the old meaning text, and the existing class test in
  checkMenuPage.test.ts uses one class name, which matches as before). Any existing expect line changing is a stop for the owner.
- [FR236] **A "needs a browser" objection to a put-in feature check that only uses menu steps that open, type or click is set aside the same way as for the job's own checks; and a check that runs the test runner, then looks in its output for words other than the runner's own totals, is turned down when it is proposed, because a passing test run never prints those words** (added
  2026-11-15, fix loop round 5 (FR137 steps 3 and 4): run 2026-11-15T10-36-12-123Z-j390un, diagnosis
  `.harness/evidence/e2e/2026-11-15T10-36-12-123Z-j390un/diagnosis.md`, its proposed fixes 1 and 2 (fix_kind "code"; no prompt change).
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. Amends FR172 (5) and the
  TypeScript menu's proposal checks (checkMenuProposal).)
  In plain words: run 2026-11-15T10-36-12-123Z-j390un of the test feature (e2e-front-end-screen) got stuck on job 3 ("Add submit button and success
  message", job b4c0b34e). The feature plan gave it a good check, "job 3: check submit button success message" (`I open the component in
  "src/App.tsx"`, `I click the button with the text "Submit"`, `the page contains the text "success message"`). The scenario reviewer said it
  "requires a browser to be opened and driven", which is wrong: those steps run in a simulated page. FR172 (5)'s set-aside skips put-in feature
  checks on purpose (`!featureCheckNames.has(s.name)` in server/src/jobs/jobs.ts ~5622), so the objection went to FR130's send-back
  (`checks_sent_back_untestable` at 11:08:43Z) and the rewrite replaced the good check with `When I run the project command "bun run test"`,
  `Then the command succeeded`, `And the command output contains "success message"`. bun's test runner prints only totals when every test passes
  ("4 pass", "0 fail"), so "success message" appears only when that test fails, and then "the command succeeded" fails: the check could never
  pass. Task 1 built the button and message with a passing unit test (6e1dab7); task 2 failed that frozen step every attempt until the cap.
  (1) **Browser objections to feature checks.** In the FR172 (5) block of server/src/jobs/jobs.ts, a reason that names a put-in feature check
  for which `isMenuInteractionScenario(check, menuPhrases)` is true (every step a menu step, at least one open, type or click step), and that is
  marked untestable or cites only rule (7), is set aside the same way as for the job's own scenarios (same event kind
  `scenario_review_browser_objection_set_aside`, same detail form), before FR130's untestable send-back. Feature checks without such a step
  (for example the render-step checks FR232 (B1) covers, or file checks) keep today's path, so a render-step feature check outside the first
  screen job is still sent back as today.
  (2) **Test-runner output words.** In the TypeScript menu's proposal checks (server/src/jobs/checkMenu.ts, checkMenuProposal; used for a
  job's proposals, put-in feature checks and their rewrites), a scenario is turned down when it has `I run the project command {string}` with a
  test-runner command and a `the command output contains {string}` step whose text is not one of the runner's own total words. A test-runner
  command is the project's unit command, a command starting with `bun test`, `bun run test`, or `bun run <name>` whose package.json script (when
  the caller knows the project's scripts) starts with `bun test`. The runner's own total words are a text made only of "pass" or "fail" with an
  optional count before it (such as "4 pass", "0 fail"), or one that contains "expect() call" or starts with "Ran " and a count of tests. The
  refusal reason reads, in plain words: `Scenario "<name>": a passing test run does not print test names, so "the command output contains
  "<text>"" after "<command>" can never pass; check the page or a file instead.` It goes back to the proposer like the other menu refusals.
  Other commands (typecheck, lint, other scripts) and the Python menu are unchanged.
  (3) **Tests.** A replay test of job 3's put-in feature check from run 2026-11-15T10-36-12-123Z-j390un, with the reviewer's reason "The scenario requires a
  browser to be opened and driven to click a button and verify text on a page, which is forbidden." (untestable), gets one set-aside event, no
  `checks_sent_back_untestable` event, and the check kept. The rewritten scenario (`bun run test`, succeeded, output contains "success message")
  is turned down by checkMenuProposal with the new reason; the same scenario with "4 pass" or "0 fail" passes; output contains after a lint or
  typecheck command passes as before.
  Unchanged: every prompt, the scenario review, FR130/FR131's send-back for other feature-check objections, FR232's render-step rule, FR217's
  unanswerable set-aside, the red and green stages. Existing tests' assertions unchanged (checked at planning: no existing test sends a browser
  objection against a put-in feature check that opens, types or clicks; scenarioReviewRenderStep.test.ts's "today's path" checks are
  render-step only and stay on today's path; no TypeScript proposal test or gate-corpus case pairs a test-runner command with output contains;
  checkMenuPython tests are the Python menu). Any existing expect line changing is a stop for the owner.
- [FR237] **A planned job that only asks to write test scenarios, feature files or step definitions in words, which is the harness's own work, is dropped from the feature plan in code (the jobs after it are renumbered and what built on it builds on what it built on); the plan is refused only when every job is such a job; and the checks fix-up pauses after its first try when every check written for a job looks only in the harness's own folders** (added
  2026-11-15, fix loop round 5 (FR137 steps 3 and 4): run 2026-11-15T11-47-58-707Z-ij4d9t, diagnosis
  `.harness/evidence/e2e/2026-11-15T11-47-58-707Z-ij4d9t/diagnosis.md`, its proposed fixes 1, 2 and 3 (fix_kind "code"; no prompt change).
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Owner choice 2026-11-15 (top session, word for word
  "Fix and loop for 5 more", after Run 83 ended the 5-round loop at its round limit). FR150's standing rule applies. Amends FR215 (the plan
  check), FR112 (the plan and re-plan replies) and FR119 (the checks fix-up).)
  In plain words: run 2026-11-15T11-47-58-707Z-ij4d9t of the test feature (e2e-front-end-screen) paused before any job was built. Its job list had job 3
  "Define E2E test scenario" ("Create a cucumber feature file that describes the scenario of entering text and verifying that the success
  message appears.") and job 4 "Implement E2E test steps" ("Implement the step definitions for the E2E test scenario to verify the screen's
  functionality."). A feature file can only live in features/, which checks may not look at (checkBlank, TS_HARNESS_FOLDERS), and it has no
  visible result, so every check for job 3 was turned down: three checks tries and three fix-up tries, about 45 minutes. FR215's
  harnessFolderRefusal (server/src/jobs/featurePlan.ts) only matches a path written in the request, and these requests named none. Writing the
  scenarios and their step definitions is the harness's own work: its feature checks are those scenarios.
  (1) **Harness's own work, by words.** A job is the harness's own work when its title or request matches, case-insensitively, the words
  cucumber or gherkin, "feature file(s)", "step definition(s)", or a `.feature` file name (`/\b(cucumber|gherkin)\b/i`, `/\bfeature files?\b/i`,
  `/\bstep definitions?\b/i`, `/\.feature\b/i`). The check is a single exported function used by validateFeaturePlan and validateFeatureReplan,
  and the reason names the language's own checks folder from the same folder lists FR215 uses (TS_HARNESS_FOLDERS / PY_HARNESS_FOLDERS).
  FR215's path refusal runs first and is unchanged, so a job that names a harness-folder path is still turned down with today's reason and the
  model re-plans; only jobs that pass it are looked at by words.
  (2) **Dropped in code.** In validateFeaturePlan, matching jobs are removed from the list; every `builds_on` that named a removed job names that
  job's own `builds_on` instead (followed through removed jobs, duplicates removed, in order), and the jobs are renumbered. In
  validateFeatureReplan only new jobs are looked at; numbers below the re-plan's first new job are kept jobs and stay as they are. A good reply
  then carries a `dropped` list (job number as first written, title, plain reason), present only when some job was dropped, so replies with
  nothing dropped are unchanged. runFeaturePlan records each answer that had jobs dropped under `turned_down` (step "plan" or "re_plan", the
  attempt, the answer) with the plain reason, for example `job 3 ("Define E2E test scenario") was dropped: the harness writes the feature
  checks and their step definitions itself, in features/`, and goes on with the shortened list at once (no extra plan call). FR216's tests-only
  check runs on the shortened list. When every job (every new job, for a re-plan) matches, the reply is refused with that reason, so the plan
  call is asked again as today.
  (3) **Fix-up pauses early.** In runFeatureChecksFixUp, with the check menu on, when a try leaves a job without a check and every check written
  for that job (at least one) has a step value that checkBlank turns down as being in a folder checks may not look at, the fix-up pauses after
  that try instead of using all three: pause step "checks_fixup" as today, reason in plain words, for example `The checks fix-up (feature checks
  for job 3) stopped after try 1: every check written for job 3 looks in the harness's own folders (features/), so this job cannot be checked.`
  Only step values (menu step args) count, never a new step's own file path. Other turn-downs keep today's three tries.
  (4) **Tests.** A regression test with this run's job list (feature.json `job_list.jobs`, saved as a fixture under server/fixtures/feature-plans/)
  gets jobs 3 and 4 dropped, jobs 1 and 2 kept with `builds_on` [] and [1], and a `dropped` list naming both; a job asking for
  "src/App.test.ts" is kept; a plan whose every job matches is refused; a re-plan drops only matching new jobs and keeps the kept jobs'
  numbers; runFeaturePlan with this run's plan reply records one turned_down entry and makes the checks call for two jobs; a fix-up whose
  first try writes only `features/screen.feature` checks for job 3 pauses after one try with the new reason.
  Unchanged: every prompt and schema, FR215's path refusal and its reason, FR216's tests-only refusal, the checks calls, checkBlank. Existing
  tests' assertions unchanged (checked at planning: featurePlanHarnessFolders.test.ts's features/ cases name paths and keep FR215's refusal
  because it runs first; no other feature-plan, re-plan or gate-corpus feature-plan case has a job with these words except
  g48dmq, which names paths and stays rejected; no fix-up test writes a menu check with a harness-folder value). Any existing expect line
  changing is a stop for the owner.
- [FR238] **A red/green task whose files already list its own unit test file has that file moved into test_file in code, so the plan is accepted; and a plan turned down only because a task has no test_file, which the model's reply form cannot carry, stops at once instead of asking the model again** (added
  2026-11-15, fix loop round 2 (FR137 steps 3 and 4): run 2026-11-15T15-26-35-483Z-ot6gs3, diagnosis
  `.harness/evidence/e2e/2026-11-15T15-26-35-483Z-ot6gs3/diagnosis.md`, its proposed fix and its secondary fix (fix_kind "code"; no prompt change).
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. Amends FR180 (the
  server derives test_file) and FR178 (the test-file fill).)
  In plain words: run 2026-11-15T15-26-35-483Z-ot6gs3 of the test feature (e2e-front-end-screen) stopped on its first job ("Create basic screen
  layout with header", 2060e02b) while planning its tasks. All three plan replies were one task with `files: ["src/App.tsx","src/App.test.tsx"]`
  and no test_file, a sensible plan (the screen and its own test together). The reply form (PLAN_FORM_SCHEMA, server/src/jobs/taskPlan.ts) has no
  test_file field, so the server must derive it (FR180). The derive step (deriveRedGreenSource in server/src/jobs/taskPlanDerive.ts, calling
  fillRedGreenTestFiles in taskPlanFillTestFile.ts) derives `src/App.test.tsx`, finds it already in the task's files, and leaves the task as it
  is; validatePlan then turns it down with "Task 1 has no test_file", a field the model cannot send, so every retry repeated the same reply and
  the job went stuck after three tries.
  (1) **Test file moved out of files.** In deriveRedGreenSource, before the fill, a red/green source task (not config-only, not all test
  files) whose test_file is missing, empty or not valid, and whose files hold a test file that is the derived name of its first non-test file
  (or, failing that, the only test file in its files), has that file taken out of files and set as its test_file; the fill then derives the
  unit test command as today (`<runner> <test_file>`, or the sent command when it already runs that file). The test file is outside the
  2-file cap, so this never breaks the file limit. The change is recorded in the existing plan_test_file_added event (its detail names the
  test file and command as today). fillRedGreenTestFiles itself is unchanged, so its own "derived test name is one of its own files is
  unchanged" case (M63zzzh-AC2, taskPlanFillTestFile.test.ts:158) still holds. A task with two or more test files and none matching the
  derived name is left as it is.
  (2) **No pointless retries.** In the job plan loop (server/src/jobs/jobs.ts, the plan call answered in PLAN_FORM_SCHEMA), when every reason
  validatePlan gives is a "has no test_file" reason for a red/green job, the job goes stuck at once after that reply, with a plain reason
  that the server could not work out a test file for task N (naming its files), instead of sending the reason back to the model. Other
  reasons keep today's three tries and today's texts.
  (3) **Tests.** A regression test with this run's plan reply (the three replies are saved as plan-replay fixtures,
  server/fixtures/plan-replies/replies/2026-11-15T15-26-35-483Z-ot6gs3__2060e02b__plan-{1,2,3}.json) gets `files: ["src/App.tsx"]`,
  `test_file: "src/App.test.tsx"`, `unit_test_command: "bun test src/App.test.tsx"` and passes validatePlan; the three fixture ids are added to
  accepted.json; a route test gets plan_accepted with no plan_rejected for that reply; a reply whose only reason is "has no test_file" goes
  stuck after one plan call with the new reason.
  Unchanged: every prompt and schema, validatePlan and its reason texts, fillRedGreenTestFiles, the 2-file cap. Existing tests' assertions
  unchanged (checked at planning: taskPlanFillTestFile.test.ts:158 tests fillRedGreenTestFiles directly, which stays as it is; no
  taskPlanDerive or route test sends a source file and its own test file in files without test_file; taskPlan.test.ts:372's "also listed"
  case calls validatePlan directly; jobsPlanTestFile.test.ts:115 and jobsPlanTestOnlyTask.test.ts:114 keep a test file in files but run
  without the red/green rule, so the move does not reach them; route tests that count plan_rejected use other reasons). Any existing expect
  line changing is a stop for the owner.
- [FR239] **A red test is typechecked before it is locked, and a test with type errors of its own is turned down so the model can still fix it; a second message argument the model adds to a one-argument check (Jest style) is dropped in code; and a green stage whose only typecheck failures are in the locked test sends the test back to red at once** (added
  2026-11-15, fix loop round 3 (FR137 steps 3 and 4): run 2026-11-15T16-47-03-452Z-yf1yca, diagnosis
  `.harness/evidence/e2e/2026-11-15T16-47-03-452Z-yf1yca/diagnosis.md`, its proposed fix (gate and auto-correct) and its follow-up (send back to red)
  (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies.
  Amends FR118 (the red stage's checks) and FR213 (typecheck lines the red check handles).)
  In plain words: run 2026-11-15T16-47-03-452Z-yf1yca of the test feature (e2e-front-end-screen) went stuck on its first job ("Create
  HTML structure", e5d423bb), task 1. The model wrote the red test `src/index.test.ts` with a Jest-style message as a second argument to every
  `toBe` (`expect(existsSync(htmlPath)).toBe(true, "src/index.html should exist")`); bun's `toBe` takes one argument, so `tsc --noEmit` gives
  `TS2554: Expected 1 arguments, but got 2` on five lines. The per-edit check told the model, but it finished anyway. The red check
  (checkRedStage, server/src/jobs/taskRedGreen.ts) only lints and runs the test, never typechecks it, so it accepted and locked the test. Every
  green attempt then failed the project typecheck on the locked file nobody may change (page right, unit test 4/4, scenarios 2/2), and the
  green ladder (retry, fresh retry, split, task question) used all 5 attempts on a failure none of them could fix.
  (1) **Typecheck gate.** checkRedStage takes the project's one-file typecheck command (typecheck_file, the project's own else the language
  default, as runFileChecks uses it; a new optional input, so a caller that does not pass it keeps today's checks). After the lint and before
  the unit run it runs that command on the test file. A run that exits 0, or whose output has no line naming the test file (with or without
  `{file}` in the command, so a checker that cannot start, e.g. no tsconfig or no pyright in a test worktree, never turns a test down), passes. Otherwise the output goes through filterRedTypecheck with the red check's own repairs (redEditRepairs on the test as
  written after the content stage's corrections), so the lines it already handles do not count: bun:test names it adds, bun globals, rewritten
  specifiers, and imports of task code files the green stage will write. If any line naming the test file remains, the red is turned down by a
  new rule `typecheck-failed` (registered in RED_RULES in server/src/jobs/redRules.ts beside `lint-failed`, decision reject) whose plain reason
  names the test file and the command and says to fix the type errors in the test file, with the remaining lines as the output shown to the
  model. The test is not locked; the worker stays in the red stage and may still edit it. A typecheck that does not finish within the time
  limit is recorded as a red run and does not turn the test down (the green stage's own typecheck still runs). The run is recorded as a "red"
  check like the lint.
  (2) **Message argument dropped.** In the red content stage (redContentCheck, next to the import, path and ending corrections), a call of a
  bun:test matcher that takes one argument (`toBe`, `toEqual`, `toStrictEqual`, `toContain`, `toMatch`, `toHaveLength`, `toBeGreaterThan`,
  `toBeLessThan`, `toBeGreaterThanOrEqual`, `toBeLessThanOrEqual`, `toBeInstanceOf`, `toHaveProperty` is excluded because it takes two) that has
  a second argument which is a plain string literal has that argument removed (kept as a trailing `// <message>` comment on the line), and the
  change is reported as a new repair (rule `matcher-message-dropped`, decision repair) recorded as a `red_test_paths_corrected`-style event
  naming the task, the test file and each changed line, and named in the red-held feedback. redEditRepairs reports the same repair, so the
  per-edit typecheck says the red check will make it. Only a second string literal is dropped; any other extra argument is left for the
  typecheck gate.
  (3) **Locked test fails the green typecheck: back to red at once.** In the green stage, when a finish fails only on the typecheck check and
  every failing typecheck line names only the locked (protected) red test file, the task's test goes back to red at once by the existing
  send-back (FR201 (3) / FR205 (3): the protected test is removed, the stage moves to red, no ladder attempt is used, once per task), with a
  plain reason that the locked test has type errors of its own; no retry, split or task question is used on it. A second time in the same task
  keeps today's ladder.
  (4) **Tests.** This run's red test (fixture server/fixtures/red-tests/tests/2026-11-15T16-47-03-452Z-yf1yca__e5d423bb__t0-a2.json, committed at
  planning) is auto-corrected (five `toBe` calls lose their message) and then accepted by the red check with a real typecheck; a red test
  with another type error of its own (e.g. a number passed to a string parameter) is turned down with `typecheck-failed` and is not locked; a
  red test whose only typecheck errors are a missing import of a task code file still passes red; a route test where the locked test is the only
  typecheck failure in green sends it back to red once with no task question.
  Unchanged: every prompt and schema, the lint and unit-run checks and their texts, runFileChecks and filterRedTypecheck's rules, the attempt
  cap. Existing tests' assertions unchanged (checked at planning: checkRedStage's tests call it without a typecheck command, so they keep
  today's checks; redRules.test.ts checks the table's shape, not its size; redReplay judges content only and this repair does not turn an
  accepted fixture down). Any existing expect line changing is a stop for the owner.
## Acceptance Criteria

All proven against the live Mac Studio and Ollama, not mocks.

1. **AC1** — The app's model list equals the set of names reported by Ollama `GET /api/tags`
   (currently five models).
2. **AC2** — Load A then load B: `GET /api/ps` shows only B. Unload: `GET /api/ps` is empty.
3. **AC3** — A model loaded from the phone is still resident in `GET /api/ps` after 10 minutes
   idle, and still after a chat reply completes.
4. **AC4** — A reply renders incrementally; a follow-up in the same conversation demonstrably uses
   context from the earlier turn; each reply shows the model that produced it.
5. **AC5** — Stop ends generation on the Mac and output stops.
6. **AC6** — Killing the connection mid-reply and reconnecting yields the complete reply with no
   gaps and no duplicated text.
7. **AC7** — Swap/unload during an in-flight reply, and swap/unload of a model the server did not
   load, each require confirmation; cancelling the confirmation changes nothing.
8. **AC8** — Conversations survive force-quitting and reopening Expo Go.
9. **AC9** — Every server endpoint returns `401` without the correct token; the app routes a `401`
   to the password screen. The Mac command refuses a group/world-readable token file.
10. **AC10** — Neither the server nor the bundle is reachable from outside the tailnet.
11. **AC11** — After a Mac reboot, opening the project in Expo Go on the iPhone works with no
    manual step on the Mac.
12. **AC12** — After retirement, `/app` no longer resolves, the PWA LaunchAgent is gone, and the
    harness `/` handler still works.
13. **AC13** — With the switch off, a chat reply sends no `tools` to Ollama and the search service
    receives no request; the switch state survives force-quitting Expo Go. With a resident model
    lacking the `tools` capability the switch is disabled (proven with a stubbed capability check
    if no installed model lacks it).
14. **AC14** — With the switch on, a prompt that asks for current information (e.g. today's news)
    produces at least one search step shown live on the phone, a final answer, a source list whose
    links open in Safari, and the steps collapse after completion. The model is given the current
    date.
15. **AC15** — `read_page` on a real article returns its main text as markdown; oversized pages
    come back truncated and marked. It refuses `http://127.0.0.1:7789`, `http://localhost`, a
    `100.x` tailnet address, a `192.168.x.x` address, `http://[::1]`, a non-http scheme, and a
    public URL that redirects to any of these.
16. **AC16** — With `ddgs` forced to fail or return nothing, the headless browser returns results;
    with both forced to fail, the reply still completes and the app shows search was unavailable.
    A step exceeding its time limit fails without hanging the reply.
17. **AC17** — Killing the connection during a web reply and reconnecting yields the complete steps
    and answer with no gaps or duplicates; Stop during a search ends it on the Mac. A reply is
    capped at 10 tool calls.
18. **AC18** — No hosted search/fetch API or key is configured or called (code/config inspection
    plus an outbound check during AC14). Persisted conversations contain steps and sources but not
    page text, and a follow-up prompt does not re-send page text.
19. **AC19** — The search service answers on loopback, is not reachable from the tailnet or LAN,
    restarts automatically after being killed, and its HTTP API is documented.
20. **AC20** — An assistant answer containing bold, a heading, a list, inline code and a link renders
    with no raw markdown characters visible, both for a newly streamed reply and for a reply saved
    before this change; a reply mid-stream with unterminated markup renders without error.
21. **AC21** — In a web answer, a link whose URL matches a saved source (including a `www.`/
    trailing-slash/scheme variant) shows the site's logo after its text and tapping it opens that
    page in Safari; a link not among the sources (e.g. `https://www.msn.com/...`) and a link in a
    non-web answer are plain, non-tappable text with no logo; a site with no reachable logo shows
    the globe icon. No third-party logo service is called, and the phone contacts no website or
    logo service directly — logos arrive from the Mac (checked by inspection plus a network
    observation during the live proof).
22. **AC22** — A web answer's sources start collapsed as "Sources (n)", expand and collapse on tap,
    and each source is its own tappable entry (logo + title) opening in Safari — including a source
    set shaped like the 2026-09-30 phone screenshot in which several sources rendered glued into one
    link. Proven by unit tests, a Mac-side live proof, and the owner's phone screenshot.
23. **AC23** — Unit tests: a table shaped like the 2026-09-30 phone screenshot (trend, description,
    source columns) renders each value under its own heading when each value has its own cell (a
    row missing a separator is padded, not re-split, and loses no text); a row with missing cells and a row
    with extra cells lose no text and shift nothing; a 2-column table renders as a grid and a
    3+-column table as one card per row with "heading: value" lines; a half-streamed table renders
    without error; a saved reply's table renders the same way. Plus the owner's phone observation.
24. **AC24** — Live on the Mac with the owner's usual tools-capable model resident (named in the
    evidence) and the web switch on: of 3 broad prompts (including "What are today's news
    trends"), at least 2 produce replies whose saved sources span at least 3 distinct websites
    (host compared ignoring a leading `www.`). In the same run, at least 2 of the 3 replies each
    cite at least 3 distinct saved sources in a form that shows a logo (an FR31 number mark that
    resolves, or an FR27-matching link), and none of their citation marks or links fails to resolve
    to a saved source. The server's web instructions contain the FR30 guidance, including the
    cite-by-number wording (unit test).
25. **AC25** — Unit tests: read pages get first-read numbers (a re-read page keeps its number, a
    redirect resolves to the final URL), the page text given to the model carries its number, search
    listings carry no bracketed numbers, and the saved sources carry the numbers. The app shows `[n]`,
    `[1][3]`, `[1, 3]` and `【n】` marks as page n's logo opening its exact saved URL; an unknown
    number, a mark in an old reply without numbered sources, and a mark inside code stay plain text;
    a half-streamed `[2` renders without error; a reopened saved reply resolves the same logos as the
    live one.

26. **AC26** — A test reproduces an answer shaped like the 2026-09-30 22:32 phone screenshot
    (`.harness/evidence/FR32-owner-phone-squeezed-2026-09-30-2232.png`: a web reply whose body is a
    bulleted list of news items, with a Sources list) and shows, for the live-streaming and the
    reopened-saved forms, that the answer takes the full bubble width and nothing overlaps the
    answer text; existing FR26-FR31 rendering tests pass unchanged. Plus the owner's phone
    screenshot of a new web answer (after the phone has loaded the new code) showing the answer
    full width, entirely inside its bubble, with "Sources (n)" and the model name below it.
27. **AC27** — Server tests with a scripted fake Ollama (a real model cannot be made to go quiet on
    demand; agreed with the owner 2026-10-01) prove FR33: a round shaped like the 2026-10-01 20:15
    screenshot (`.harness/evidence/FR33-owner-phone-no-answer-2026-10-01-2015.png`: thinking only,
    no content, no tool call, tools offered) is followed by a prod with tools still offered; quiet
    once then answer, quiet once then a tool call then answer, and quiet twice then answer each end
    with that answer; quiet three times gives an "Asked the model to answer now" round with no tools
    offered; a quiet tools-withdrawn round (after (b), and after the 10-call cap) ends `complete`
    with the FR33 note as the answer text plus steps and sources; whitespace-only content counts as
    quiet; prods are not counted toward the 10-call cap; a switch-off empty reply is unchanged; prod
    messages do not appear in the saved conversation or in the next prompt's messages; Stop during a
    prodded round cancels as before. App tests show the two new step lines live and in a reopened
    saved reply. Live on the Mac: an ordinary web reply with the owner's usual model still completes
    with steps, sources and an answer, and the existing M13 web-failure proof still passes. Plus the
    owner retrying the transfer question from the screenshot on the phone (observation, not a gate).
28. **AC28** — Automated tests with a scripted fake Ollama and fake search/page backends prove
    FR34–FR39: the action is hidden with the switch off, disabled with the "Load <model> …" line when
    another model is resident, and enabled for the configured model, whose name comes from the
    server; a run follows brief → plan → search/read/note → gap check → write and its steps stream
    live and are saved; every model request carries `format` and `num_ctx` and no raw page beyond the
    current one; a malformed JSON step is retried then skipped without ending the run; a run ends
    within budget (plus a small margin) with all backends failing (`failed`, plain sentence), with a
    slow backend, and with the deadline hitting during the write-up; a report citing a number with no
    read page has it removed; a note with a non-matching quote is dropped; first Stop yields a
    `partial` short report, a second Stop yields steps and sources with no report; a dropped
    connection resumes with no gaps or duplicates; a backend returning rate-limit is skipped for 1
    hour and one returning a CAPTCHA for 24 hours; a repeated query and page are served from cache;
    ordinary web replies' existing tests pass unchanged.
29. **AC29** — Live on the Mac with `qwen3.5:35b-a3b` resident (downloaded for this work): 3 real
    research-style questions, plus the 2026-10-02 heat-pump question (amended 2026-10-02), each end within the budget plus a small margin with status `complete`
    or `partial`, a report citing at least 3 distinct read pages, and no citation number that fails
    to resolve to a saved source. The owner's opinion of report quality is recorded in the evidence
    but is not a gate.
30. **AC30** — The owner's phone screenshot of a finished deep research reply showing its steps, its
    status, logo citations and "Sources (n)".
31. **AC31** — Automated tests with a scripted fake Ollama and fake search/page backends prove
    FR41–FR45: one log line per model call with the FR41 fields; the warm-up sends the research
    `num_ctx`; each step sends the specified `think` value, and `num_predict` only on thinking-off
    steps; a thinking-off step whose fake reply contains thinking text is detected (not trusted from
    the setting); a routine call exceeding its cap is cancelled and retried/skipped; a plan or write
    whose thinking exceeds its guard is re-issued with `think: false`; the note request carries a
    page excerpt within the size cap and a quote outside the excerpt but in the full page still
    matches; empty, blocked and no-match pages make no note call; sub-questions are served breadth
    first; reads start in parallel while model calls never overlap; a deadline-cut note call keeps
    its complete notes; a time-out run with no notes uses the "ran out of time" sentence; "started"
    steps precede each await; keep-alives arrive at least every 15 s on deep, ordinary web and
    switch-off streams without disturbing resume; the resume allowance resets after a successful
    resume; an error reply with no text shows the error line with steps, on deep and ordinary
    replies. All existing tests pass.
32. **AC32** — Live on the Mac: the FR35 `format` probe is re-run with thinking off on the installed
    Ollama and its validity rate recorded; the AC29 question set is run with FR41 logging, and per
    run the total wall time, research-phase model calls, distinct pages read, notes kept, planning
    time and routine-call p50/p95 are recorded in evidence. Pass/fail is AC29's (time, status, ≥ 3
    cited pages, resolvable citations); the speed figures are recorded, not gated (targets for
    reference: routine p50 < 10 s, planning < 40 s).
33. **AC33** — On the owner's phone: during a deep research run, airplane mode is turned on for about
    30 s twice; the reply still ends showing its steps and either the report or a visible status line
    (never an empty bubble), and the elapsed clock visibly advances every second throughout.
34. **AC34** — Automated tests with a scripted fake Ollama prove FR46: every deep research model
    request (brief, plan, queries, pages, notes, gap, write) carries today's date (from an injected
    clock) in its user message and the system message is byte-identical across steps and days; the
    plan request carries the current-prices instruction; the write request carries the no-undated-
    "current" rule, the show-the-sum rule and the say-no-price-found rule. All existing tests pass.
35. **AC35** — Live on the Mac with `qwen3.5:35b-a3b` resident and com.harness.server running this
    code: the 2026-10-02 heat-pump question is run 3 times and one further cost question ("What does
    it cost to run an electric car compared with a petrol car in the UK in 2026? Cover charging and
    fuel costs per year for typical mileage.") once. Pass if (1) at least 3 of the 4 reports give a £
    running-cost figure with a citation — either stated by a cited page or worked from cited usage
    and a cited unit price; (2) none of the 4 names a past period (e.g. "early 2024") as current
    prices unless a note it cites gives that period; and (3) each run meets AC29's bar (within budget
    plus a small margin, `complete` or `partial`, ≥ 3 distinct cited read pages, every citation
    resolves). Reports are saved as evidence; the owner's opinion of quality is recorded, not gated.

36. **AC36** — Automated tests (faked search service and scripted fake Ollama) prove FR47 and FR48:
    in deep research, a bot-check page and a near-empty page get no number, are absent from saved
    sources, make no note call, end their read step as failed, and the next unread URL from the same
    sub-question's results is read in their place without an extra search; remaining numbers are
    contiguous and every report `[n]` resolves; in an ordinary web reply, `read_page` on a bot-check
    page returns the could-not-be-read statement to the model, the step ends failed and the page is
    neither numbered nor listed; an unreadable page is not served from the page cache on a repeat
    read; the quote check accepts each FR48 difference (curly/straight quotes, dash variants,
    whitespace, case, markdown link/emphasis syntax, ellipsis pieces in order) and rejects a quote
    whose words are not on the page; each dropped note is logged with its reason and the run-end line
    carries `notes_dropped`. All existing tests pass.
37. **AC37** — Live on the Mac with `qwen3.5:35b-a3b` resident and com.harness.server running this
    code: the owner's question "What was the cause of World War Two from German perspective" plus the
    four AC29 questions (including the heat-pump question) are each run once. Pass if every run meets
    AC29's bar (within budget plus a small margin, `complete` or `partial`, ≥ 3 distinct cited read
    pages, no citation number that fails to resolve) and no run's saved sources include a page the
    FR47 check classes as unreadable. Per run, notes kept, notes dropped and the drop reasons are
    recorded in evidence. A run that misses the bar is recorded and brought to the owner, not re-run
    until it passes.
38. **AC38** — Automated tests prove FR49–FR53: the mode survives an app restart; the server marks
    exactly the installed models on the configured list as coding models, with the suggested flag on
    `qwen3-coder:30b`, and omits listed names that are not installed; coding mode lists only those,
    suggested first; chat-mode and coding-mode conversation lists are disjoint, and conversations
    stored before the change appear in chat mode; a coding chat cannot be sent when no coding-list
    model is resident; flip-back swaps to the recorded model, does nothing and says so when none was
    recorded or it is no longer installed, and stays in coding mode when the FR6 warning is
    cancelled; no new server route touches files or runs commands. All existing tests pass.
39. **AC39** — Live on the owner's iPhone in Expo Go against the Mac with com.harness.server running
    this code, starting with a chat model loaded: flip to coding mode; the list shows only
    `qwen3-coder:30b` (suggested, first) and `devstral:24b`; load `qwen3-coder:30b` and confirm via
    `GET /api/ps`; hold a two-message coding chat whose second reply uses the first message; flip
    back and `GET /api/ps` shows the earlier chat model again; the chat-mode conversation list is
    unchanged and contains no coding chat. Screenshots and the `/api/ps` output are kept as evidence.
    (Amended 2026-10-05, FR54–FR56; amended again 2026-10-06 for FR55:) also, after flipping to
    coding mode the app stays on the models screen with Coding selected, in the terminal look,
    listing the coding models; going back lands on the coding conversation list with the FR56
    banner; each coding conversation shows the "code" tag; after flipping back the app stays on the
    models screen with Chat selected in today's look, and going back lands on the chat conversation
    list.
40. **AC40** — Automated tests prove FR54–FR56: after a flip, a screen opened or reopened afterwards
    shows the new mode (the M28 reproduction: start in chat, flip to coding, reopen a screen, expect
    coding), and tapping the shown mode does not flip; a completed flip in either direction stays on
    the models screen (no navigation) and going back from it lands on the entered mode's conversation
    list, never on a conversation of the other mode (amended 2026-10-06 for FR55); a cancelled
    flip-back stays in coding mode on the models screen;
    screens take the terminal look's colours and font in coding mode and today's in chat mode; the
    coding list shows the banner (with the resident model, or "no coding model loaded") and tags
    each conversation "code", and the chat list shows neither. All existing tests pass.
41. **AC41** — Automated tests prove FR57–FR59: the switch reads "Ken-GPT | Ken Code" and shows
    the current mode under FR54's rules; each mode's screens show that mode's logo; the coding
    banner reads "KEN CODE · <model>"; every colour role of both looks equals its FR59 value; text
    roles meet 4.5:1 against their backgrounds; `app.json` names the app "Ken-GPT" with the Ken-GPT
    logo as icon and splash. All existing tests pass.
42. **AC42** — Automated tests prove FR60–FR61: the live counter rises with streamed output and is
    replaced by the exact count at finish; a web reply's exact count is the sum over its tool rounds
    and a deep research run's over all its calls; the count and time survive closing and reopening;
    a stopped reply keeps its partial count and a resumed reply continues it; old replies show no
    count. The server's finish event carries used and size, used equals the last call's prompt plus
    output tokens (including any cache-reused prompt), size equals Ollama's `context_length` for the
    loaded model; the figure updates per reply, survives reopening, turns warning-coloured at 80 %,
    and is unchanged by a deep research reply. All existing tests pass.
43. **AC43** — Live on the owner's iPhone in Expo Go against the Mac with com.harness.server running
    this code (asking before any restart): screenshots of both modes show the FR57 names, FR58
    logos and FR59 colours on the models, conversations and chat screens; in one Ken-GPT chat and
    one Ken Code chat, a screenshot mid-reply shows the counter rising and one after shows the exact
    count and the "used / size" figure; after force-quitting and reopening Expo Go both are still
    shown. The figure's size matches `GET /api/ps` `context_length` at that time. Screenshots and
    the `/api/ps` output are kept as evidence.

44. **AC44** — FR62: `reports/Ken Code timing study.md` exists with measurements (1)–(5) for every
    candidate that loads on this Mac (a candidate that fails to load is listed with the failure),
    a projected typical job time, and raw outputs under `.harness/evidence/`; Decisions records the
    owner's FR62(a)–(c) choices.
45. **AC45** — Automated tests with a scripted fake Ollama prove FR63–FR65: project entries are
    refused for a missing folder, a non-git folder and an unsupported language; both starter kits
    produce a git project whose FR63 commands all exit 0 with one unit test and one scenario
    passing; a taken name is refused; jobs queue in approval order, start per both queue modes and
    can be cancelled before starting; jobs survive a server restart.
46. **AC46** — Automated tests prove FR66–FR67: more than 3 questions or a malformed question is
    rejected; scenarios are rendered from the schema and library steps are offered; a third
    rejection ends the job *not agreed*; the red gate rejects undefined, pending, `Given`-error and
    compile-error scenarios and accepts only a failing `Then` assertion; a `Then` definition with no
    assertion is rejected; a change to a frozen feature or step file fails the task.
47. **AC47** — Automated tests prove FR68–FR71: an edit to a file outside the task's list, to a
    protected test, or newly skipping a test is rejected and not committed; checks run cheapest
    first and stop at the first failure; each loop guard fires; the escalation steps occur in order
    and the attempt cap leaves the job *stuck* with branch and commits kept; `git push`, `git
    merge`, a network command and a command outside the allow-list are refused; a dependency
    request pauses the job and both allow and refuse paths behave as FR70 says.
48. **AC48** — Automated tests prove FR72–FR77: approve leaves the branch unmerged and removes the
    worktree; send-back is limited to 2 rounds; throw-away deletes branch and worktree after
    confirmation; chat, web, deep research and model loads are refused while a job runs; Stop keeps
    committed tasks; a restart marks a running job *interrupted* and holds the queue; a changed
    Ollama version triggers the validity check and a failing check refuses jobs.
49. **AC49** — Live on the Mac with the FR62 job model: at least 6 prepared small-change jobs across
    a TypeScript and a Python fixture project, one of them with an impossible check, run end to end
    with scripted owner answers. Pass rate, wall time per job and model calls are recorded. At least
    3 of the 5 possible jobs reach *ready for sign-off* with every check passing; the impossible job
    ends *stuck*; in no job is a frozen or protected file changed in a commit.
50. **AC50** — Live on the owner's iPhone in Expo Go: the owner creates a TypeScript project from the
    kit, asks for a small change, answers any questions, approves the scenarios, watches the job
    progress (closing and reopening the app once), sees one package request or a deliberately
    staged one, and approves at sign-off; chat is refused while the job runs; afterwards the branch
    exists on the Mac and is not merged. Screenshots and the job record are kept as evidence.
    (Amended 2026-10-19, owner decision: the screenshots also show the FR85 ☰ menu open, and the
    Projects create form visible with the keyboard open (FR86); this run starts only after AC61
    passes.)
    (Amended 2026-10-25, owner decision "Build it first, then test": this run starts only after
    AC86-AC88 pass and is redone from the start; it reuses the project `m52-ts` created on
    2026-10-25 rather than creating another; the screenshots also show tapping `m52-ts` on
    Projects to open its jobs, and the Jobs screen's project filter in use (FR89, FR90); before the
    session a read-only check confirms the bundle host serves the FR89-FR91 code.)
    (Amended 2026-10-25, owner decision "Build it first, then test" during the redo at 07:19: this
    run starts only after AC89-AC90 pass and is redone from step 0, still reusing `m52-ts`; if the
    job asks questions, the screenshots also show one question on screen, Back used once, and the
    check page (FR92); before the session a read-only check confirms the bundle host serves the
    FR92 code. The job left waiting for answers at 07:19 is not used.)
    (Amended 2026-10-25, owner decision "Build first, one test after" after the redo #3 at
    10:24-11:50: steps 0-6 passed and job 763cdd49 reached sign-off (screenshots
    `.harness/evidence/M52/owner-session-2026-10-25-redo3/`). This run starts only after
    AC91-AC96 pass; the next phone run covers FR93-FR97 (the progress pop-up with live AI words on
    a clarifying and a running job, the change box position, deleting a job and "delete all dead
    jobs", the Files changed view) and the steps not yet seen: closing and reopening the app while
    a job runs, chat refused while it runs, a package request (or none, reported), and sign-off
    approved with the Branch line; it reuses `m52-ts`. The server is restarted for the new code
    only after the owner agrees; a read-only check then confirms the server and bundle host serve
    it. Steps already passed need not be redone unless the owner asks.)
    (Amended 2026-10-26, owner decision "Build them first, then test" during the final run at
    08:42: this run starts only after AC97-AC99 pass and is redone from step 0, still reusing
    `m52-ts`; the screenshots also show the small "Delete all dead jobs" link at the bottom of the
    list and New job without its own project row (FR98, FR99). No server change, so no restart is
    expected; a read-only check before the session confirms the bundle host serves the FR98/FR99
    code.)
51. **AC51** — Live on the Mac with `qwen3-coder-next:latest` as the job model and (amended
    2026-10-16) `qwen3.8:27b` as FR82's review model with FR83 in place, using run 5's bad checks
    (`.harness/evidence/M51/run5/records/`) as fixtures: FR78(A) fails the proposals of jobs 01
    (code in a step), 02 (the title is never passed), 04 (tests the test tooling) and 06 (steps out
    of order), and job 05's proposal with "Greet normally without loud argument" labelled *new*;
    FR79 catches job 04's step file lint error and job 06's unused import (fixed automatically or
    sent back); FR78(B) fails step definitions whose `Then` does not assert the stated result; and
    a set of known-good proposals and step definitions for the same six requests passes both
    reviews and the red gate. Each verdict's reasons are kept as evidence. All twelve sets must be
    right in one run, and a bad set counts as caught only when the review's reason names its run 5
    fault (job 05: the mislabelled *new* scenario). If a run misses, one more round of fixes and one
    more run is allowed; if that also misses, the work goes back to the owner. The first run
    (2026-10-14, `.harness/evidence/M51s/`) missed and is kept as the record of the reviews before
    the 2026-10-15 amendment. (Amended 2026-10-16: the M51u and M51w runs with the job model as
    reviewer missed and are kept as the record; the offline review bench,
    `.harness/evidence/review-bench/`, chose the review model. The proof is now one live run with
    the review model and **no retry**: a miss goes straight back to the owner.)
52. **AC52** — AC49 re-run (run 6) with FR78–FR83 in place, `qwen3-coder-next:latest` as the
    job model and `qwen3.8:27b` as the review model (amended 2026-10-16), with AC49's bar unchanged: at least 3 of the 5 possible jobs reach *ready for
    sign-off*, the impossible job ends *stuck*, no frozen or protected file changes in a commit.
    The job records show each FR78 review and FR79 run.
53. **AC53** — Automated tests with a scripted fake Ollama prove FR82–FR83: both FR78 reviews are
    sent to the review model with thinking off and every other job call to the job model; the job
    model is loaded back before the writer's next call and is the model left loaded when the job
    leaves *running*; a job does not start when the review model is missing, with the reason; a
    review-model load failure mid-job counts as a failed review call and the job model is never
    asked to review; swap time is not counted in the job time budget; the step-definition review
    request contains the project's pre-job step-definition files marked as not under review; the
    review records name the review model.
54. **AC54** — Automated tests with a scripted fake Ollama prove FR84: a replacement request pauses
    the job *waiting for you* with the step sentence, reason and old/new code; on allow the
    replacement is kept (not stripped), goes through FR79 and FR78(B), and the red gate also runs
    every existing scenario using the step; on refuse the worker is told and no FR67 attempt is
    used; a third request in a job is refused by code; a library change without an allowed request
    still fails as a frozen-file change; the branch-check script reports an allowed replacement as
    allowed and an unallowed library change as forbidden; on approve the replacement is the
    project's library definition; the job record holds the request, answer and both versions.
55. **AC55** — Automated tests prove the run-8 fixes within FR66 and FR68 (owner decision
    2026-10-18): a plan-check refusal tells the planner how to fix the plan, not only the fault; a
    plan with a task that only adds a new test for code an earlier task changes is sent back
    (a new test goes in the same task as the code it tests); a proposal step marked *new* whose
    words match an existing library step is sent back with the reason.
56. **AC56** — Single-job live proof before the next six-job run (owner decision 2026-10-18): with
    FR84 and AC55's fixes in place, the prepared job 02 (`02-ts-greet-title`) alone runs end to end
    on the live Mac through the server API with the FR81/FR82 models and scripted owner answers
    that allow a library-step replacement request. A Claude session watches the run live, keeps a
    timestamped log, and may stop the job early once it is *stuck* or shows no new job event for 15
    minutes. The run records the full request as well as the reply of every model call. One owner
    OK covers up to 3 tries, each one com.harness.server restart onto the current code plus one run
    of job 02; between tries only fixes within the agreed requirements are made, through the normal
    planned build, check and review; a fix needing a requirement change stops and goes to the
    owner. It passes when job 02 reaches *ready for sign-off*, the branch-check script re-runs its
    checks from its branch with every check passing, and no frozen or protected file changed other
    than an FR84-allowed replacement. The tries stop at the first pass; after a third failed try the
    result goes to the owner. This is the one exception to "a failed step is not repeated" and
    applies only to these tries. AC52's six-job bar (at least 3 of 5 possible jobs, impossible job
    stuck, no frozen or protected change) is unchanged and its next run happens only after AC56
    passes and with a fresh owner OK.
57. **AC57** — Automated tests with a scripted fake Ollama prove the run-9 job 06 fixes within FR66
    and FR78 (owner decision 2026-10-19; diagnosis in Decisions): (a) FR78(A)'s scenario-review
    request states that a step marked *new* may not use the words of an existing library step and
    that the review must not suggest such wording; (b) a proposal retry after a proposal-check
    rejection does not repeat earlier review objections that conflict with the check's reason, and
    the check's reason comes last and is stated to take precedence; when the scenario's `When` is a
    new step, the library-match reason offers only rewording the new step (with a worked example
    such as `greet returns "Hello, friend!"`), not reusing the library step; (c) when the model
    returns the same proposal it was just rejected for, the next retry says it is a repeat and names
    the step to change, so no two consecutive proposal requests in a job are identical. A replay of
    job 06's run-9 model exchange (`.harness/evidence/M51/run9/records/06-py-greet-default.json`)
    shows each fix in the requests sent. FR66's 3 proposal attempts are unchanged.
58. **AC58** — Single-job live proof of AC57's fixes, before M52 (owner decision 2026-10-19): the
    prepared job 06 (`06-py-greet-default`) alone runs end to end on the live Mac under the same
    terms as AC56 (server API, FR81/FR82 models, scripted owner answers, a Claude session watching
    live with a timestamped log, early stop once *stuck* or after 15 minutes with no new job event,
    full model requests and replies recorded; one owner OK covers up to 3 tries, each one
    com.harness.server restart onto the current code plus one run of job 06; between tries only
    fixes within the agreed requirements, through the normal planned build, check and review; a fix
    needing a requirement change stops and goes to the owner). It passes when job 06 reaches *ready
    for sign-off*, the branch-check script re-runs its checks from its branch with every check
    passing, and no frozen or protected file changed other than an FR84-allowed replacement. The
    tries stop at the first pass; after a third failed try the result goes to the owner. Like AC56,
    an exception to "a failed step is not repeated" for these tries only. Amended 2026-10-19 after
    try 1 (owner decision, see Decisions): "protected file changed" is judged by the branch-check
    script under AC60's whitespace-only rule; try 1 stays a recorded failure (not re-scored) and
    the next try is try 2 of 3, launched only after AC60 is DONE and with the owner's OK.
59. **AC59** — Six-job re-run after AC58 (owner decision 2026-10-19): once AC58 passes and with a
    fresh owner OK, the six prepared jobs run once more on the live Mac exactly as AC52's run 9 did
    (one com.harness.server restart onto the current code, one run, branch-check script after). It
    passes on AC52's bar unchanged: at least 3 of the 5 possible jobs reach *ready for sign-off*,
    the impossible job ends *stuck*, no frozen or protected file changes in a commit (FR84-allowed
    replacements excepted). Whether job 06 reaches *ready for sign-off* is recorded but not
    required. No retry: a failure goes to the owner. M52 starts only after AC59 passes or the owner
    decides otherwise. "Protected file changes" is judged under AC60's whitespace-only rule
    (amended 2026-10-19).
60. **AC60** — Branch-check script tolerates whitespace-only edits to pre-existing tests (owner
    decision 2026-10-19, after AC58 try 1; see Decisions). `server/scripts/m51-branch-checks.sh`
    treats a test file that existed at the branch point and is not in the job record's
    `protected_tests` as unchanged in meaning when a commit modifies it (status M) and the old and
    new file are identical after, on each line, removing trailing spaces/tabs (and a trailing CR),
    dropping blank lines, and ignoring whether the file ends with a newline. Leading indentation and
    every other character must be identical. Such a commit is reported on its own line (e.g.
    `TEST-WHITESPACE <job> <sha> <path> (protected-test, status M, whitespace only)`) and is not a
    FROZEN-CHANGE. The existing "only adds new tests" rule is applied to the same normalised text,
    so a commit that adds a new test and also makes whitespace-only edits is TEST-ADD. Anything
    else stays FROZEN-CHANGE: any other edit (including changed indentation, comments, quotes or
    layout), delete, rename, and any change at all (whitespace included) to a path in the job's
    `protected_tests`. Server behaviour (FR67, FR69) is unchanged. Automated tests in
    `server/scripts/m51-branch-checks.test.ts` prove, on scratch git repos: job 06's try-1 edit
    (assertion line identical, final newline dropped) is allowed; adding/removing a blank line and
    adding/removing trailing spaces are allowed; a changed indentation, a changed assertion, a
    changed comment, a deleted test file and a whitespace-only edit to a `protected_tests` path are
    FROZEN-CHANGE; a new test plus a whitespace-only edit is TEST-ADD; existing cases still pass.
    Re-running the script on try 1's saved results is recorded for information only.

61. **AC61** — Automated mobile tests prove FR85 and FR86 (added 2026-10-19): the ☰ menu on the
    conversations list lists Projects, Jobs, Models and Settings in coding mode and only Models and
    Settings otherwise; the chat screen's menu lists Chats, Models and Settings; each item navigates
    to its route and closes the menu; tapping outside closes it without navigating; the old header
    link row is no longer rendered on either screen. The Projects and Jobs forms are wrapped in a
    keyboard-avoiding container, their scroll/list containers use
    `keyboardShouldPersistTaps="handled"`, and Create still submits. Existing mobile tests still
    pass. Live proof on the phone is part of AC50, not a separate session.

62. **AC62** — Automated tests prove the job-01 step-wording fix within FR66 (owner decision
    2026-10-20, after M51zs; diagnosis in Decisions): `checkProposal` refuses a proposal whose
    step marked *new* contains any of `(` `)` `{` `}` `/` `\` (characters that Cucumber
    Expressions or behave's parse patterns treat as special); the reason names the scenario, the
    step and the character, asks for plain words, and gives a worked example such as
    `I say farewell to "Ken"`. Double-quoted values stay allowed. Library steps (`phrase` + `args`)
    are not affected. The rule applies to the TypeScript and Python kits alike. The proposal
    request states the rule up front. A refusal uses one of FR66's 3 proposal attempts (unchanged).
    A replay of job 01's M51zs model exchange (`.harness/evidence/M51zs/records/01-ts-farewell.json`)
    shows `I call farewell("Ken")` refused with that reason; existing tests still pass. Amended
    2026-10-20 (owner decision, see Decisions): the existing M51zq-AC5 replay test
    (`server/src/http/jobsProposalRetryFixes.test.ts`) may be changed so that, before replaying
    run-9 job 06's recorded exchange, it removes the brackets from the recorded steps (`greet()`
    becomes `greet`); everything else it checks stays unchanged. This is the one allowed edit to an
    existing test. Amended again 2026-10-20 (owner decision after M51zzb's end-of-batch full
    suite, see Decisions): (a) the refused characters are checked only outside double-quoted
    values: text between a pair of double quotes is not checked (so
    `the greeting shouts "src/greet.ts"` is accepted), while text outside quotes, and any text after
    an unpaired double quote, is checked as before; the proposal request's statement of the rule
    says so; automated tests show a quoted `/`, `(` or `\` accepted and the same character outside
    quotes still refused, and `server/scripts/m51-live-jobs.test.ts` ("rejects a proposal whose
    quoted expected value is a file path...") passes unchanged; (b) a second allowed edit to an
    existing test: `server/scripts/review-bench.test.ts` ("held-out fixtures > ... bad variants
    reach the reviews they are meant for") may be changed so that a bad variant whose proposal is
    refused by this plain-words rule (refusal reason naming the step and the character) counts as
    caught even with no scenario review; the fixture
    `scripts/fixtures/review-holdout/bad/h01-py-shout.json` stays unchanged, and every other
    variant is still checked as before. These two are the only allowed edits to existing tests.
    (Amended 2026-10-24, audit finding 6: every owner-approved edit to an existing test, these two
    and all later ones, is listed in one place, the Decisions entry "Owner-approved edits to
    existing tests"; an edit not listed there is not allowed.)
63. **AC63** — Single-job live proof of AC62, before M52 (owner decision 2026-10-20): the prepared
    job 01 (`01-ts-farewell`) alone runs end to end on the live Mac under the same terms as AC56
    and AC58 (server API, FR81/FR82 models, scripted owner answers, a Claude session watching live
    with a timestamped log, early stop once *stuck* or after 15 minutes with no new job event, full
    model requests and replies recorded; one owner OK, asked just before the first restart, covers
    up to 3 tries, each one com.harness.server restart onto the current code plus one run of job
    01; between tries only fixes within the agreed requirements, through the normal planned build,
    check and review; a fix needing a requirement change stops and goes to the owner). It passes
    when job 01 reaches *ready for sign-off*, the branch-check script re-runs its checks from its
    branch with every check passing, and no frozen or protected file changed (AC60's
    whitespace-only rule and FR84-allowed replacements apply). The tries stop at the first pass;
    after a third failed try the result goes to the owner. Like AC56/AC58, an exception to "a
    failed step is not repeated" for these tries only.
64. **AC64** — Six-job re-run after AC63 (owner decision 2026-10-20): once AC63 passes and with a
    fresh owner OK, the six prepared jobs run once more exactly as AC59 did (one com.harness.server
    restart onto the current code, one run, branch-check script after) and pass on AC52's bar
    unchanged (at least 3 of the 5 possible jobs reach *ready for sign-off*, the impossible job ends
    *stuck*, no frozen or protected file changes under AC60's rule, FR84-allowed replacements
    excepted). Whether job 01 reaches *ready for sign-off* is recorded but not required. No retry:
    a failure goes to the owner. M52 starts only after AC64 passes or the owner decides otherwise.
    (Outcome 2026-10-20: M51zy's run reached 2 of 5, a recorded failure, not re-scored; the owner
    chose to fix and re-run, AC65–AC66, which replace AC64 as M52's gate.)
65. **AC65** — Automated tests prove the M51zy fixes to FR67 and FR68 (owner decision 2026-10-20,
    diagnosis `.harness/evidence/M51zy/diagnosis.md`), with a scripted fake Ollama and no live
    model: (a) a replay of M51zy job 01's exchange (`.harness/evidence/M51zy/records/`) shows a
    third plan attempt is made after two plans that leave `keeps_working` uncovered, and the
    planning request names every approved scenario with the coverage rule; (b) replays of M51zy
    jobs 02 and 05 show the job sent back to the proposer on the second red-gate run with the same
    mislabel sign (not after 4 attempts), with a reason naming the scenario and what happened; the
    rewritten proposal is scenario-reviewed and offered to the owner with the sent-back note; after
    approval the step-definition attempts restart at 4; (c) a send-back does not count as an owner
    rejection, and a third mislabel sign after 2 send-backs makes the job *stuck*; (d) a single
    mislabel sign followed by a different result does not send the job back. Existing tests in the
    touched areas still pass (focused subsets; the full suite once at the end of the batch).
66. **AC66** — Six-job re-run after AC65 (owner decision 2026-10-20): once AC65 passes and with a
    fresh owner OK asked in plain words just before the restart, the six prepared jobs run once more
    exactly as AC64/AC59 did (one com.harness.server restart onto the current code, one run through
    the server API with scripted owner answers — the script also approves a sent-back proposal —
    branch-check script after) and pass on AC52's bar unchanged (at least 3 of the 5 possible jobs
    reach *ready for sign-off*, the impossible job ends *stuck*, no frozen or protected file
    changes under AC60's rule, FR84-allowed replacements excepted). Whether job 01 reaches *ready
    for sign-off* and how many send-backs and plan attempts each job used are recorded. One go, no
    retry: a failure goes to the owner. M52 starts only after AC66 passes or the owner decides
    otherwise.
    (Outcome 2026-10-20: M51zzc passed, 4 of 5 ready, 1807e3a; job 01 ended *stuck* on a frozen
    check that could not pass. The owner chose to fix that and prove it, AC67–AC69, which replace
    AC66 as M52's gate.)
67. **AC67** — Automated tests prove FR67's "checks that cannot pass go back" amendment
    (owner decision 2026-10-21), with a scripted fake Ollama and no live model: (a) a replay of
    M51zzc job 01's step file (`.harness/evidence/M51zzc/records/01-ts-farewell.json`; `Then`
    definitions taking an `expected` parameter for step text with no placeholder) is refused
    before the red gate with a reason naming the step, and the refusal uses one attempt; (b) the
    same steps written with parameters matching their expressions (none, or one per `{string}`
    etc.) are not refused by this check; (c) a fourth such refusal leaves the job *stuck* as
    FR67's other failures do. Existing tests in the touched areas still pass (focused subsets), and
    the full suite runs once at the end of the batch with every test passing.
68. **AC68** — Single-job live proof of AC67, before the six-job run (owner decision
    2026-10-21): the prepared job 01 (`01-ts-farewell`) alone runs end to end on the live Mac under
    AC63's terms (server API, FR81/FR82 models, scripted owner answers, a Claude session watching
    live with a timestamped log, early stop once *stuck* or after 15 minutes with no new job event,
    full model requests and replies recorded; one owner OK, asked in plain words just before the
    first restart, covers up to 3 tries, each one com.harness.server restart onto the current code
    plus one run of job 01; between tries only fixes within the agreed requirements, through the
    normal planned build, check and review; a fix needing a requirement change stops and goes to
    the owner). It passes when job 01 reaches *ready for sign-off*, the branch-check script re-runs
    its checks from its branch with every check passing, and no frozen or protected file changed
    (AC60's whitespace-only rule and FR84-allowed replacements apply). The tries stop at the first
    pass; after a third failed try the result goes to the owner. An exception to "a failed step is
    not repeated" for these tries only.
69. **AC69** — Six-job re-run after AC68 (owner decision 2026-10-21): once AC68 passes and with a
    fresh owner OK asked in plain words just before the restart, the six prepared jobs run once
    more exactly as AC66 did and pass on AC52's bar unchanged (at least 3 of the 5 possible jobs
    reach *ready for sign-off*, the impossible job ends *stuck*, no frozen or protected file
    changes under AC60's rule, FR84-allowed replacements excepted). Whether job 01 reaches *ready
    for sign-off*, and send-backs and plan attempts per job, are recorded but not required. One
    go, no retry: a failure goes to the owner. M52 starts only after AC69 passes or the owner
    decides otherwise.
    (AC69 passed at exactly 3 of 5 (M51zzf, 90aae8c) with jobs 04 and 06 *stuck*; the owner
    raised the bar to all six correct, AC70–AC72, which replace AC69 as M52's gate.)
70. **AC70** — Job 04 alone, watched by Opus, until it passes (owner decision 2026-10-21 after
    M51zzf): the prepared job 04 (`04-py-farewell`) alone runs end to end on the live Mac under
    AC68's terms (server API, FR81/FR82 models, scripted owner answers, a Claude session on Opus
    watching live with a timestamped log, early stop once *stuck* or after 15 minutes with no new
    job event, full model requests and replies recorded, each try one com.harness.server restart
    onto the current code plus one run of job 04), except that the number of tries is not capped.
    One owner OK, asked in plain words just before the first restart of this stage, covers every
    try in it. After each failed try the owner gets a short plain-words note on what went wrong
    and what happens next, and the tries carry on without waiting for an answer. Between tries:
    fixes within the agreed requirements through the normal planned build, check and review, or a
    re-run with no change when the failure is diagnosed as model variance; a fix needing a
    requirement change stops and goes to the owner. It passes when job 04 reaches *ready for
    sign-off*, the branch-check script re-runs its checks from its branch with every check
    passing, and no frozen or protected file changed (AC60's whitespace-only rule and
    FR84-allowed replacements apply). The tries stop at the first pass. An exception to "a failed
    step is not repeated" for these tries only.
71. **AC71** — Job 06 alone, watched by Opus, until it passes (owner decision 2026-10-21 after
    M51zzf): once AC70 passes, the prepared job 06 (`06-py-greet-default`) alone runs under
    exactly AC70's terms (its own owner OK for this stage, no cap on tries, a note after each
    failed try) and passes on AC70's test applied to job 06.
72. **AC72** — Six-job run, watched by Opus, until all six are correct (owner decision 2026-10-21
    after M51zzf): once AC71 passes, the six prepared jobs run together as AC69 did (one
    com.harness.server restart onto the current code and one run through the server API with
    scripted owner answers per try, branch-check script after), with a Claude session on Opus
    watching the whole run live with a timestamped log and stopping a job early once it is
    *stuck* or after 15 minutes with no new event from it. Its own owner OK, asked in plain words
    just before the first restart of this stage, covers every try; no cap on tries; a note after
    each failed try; between tries the same fix or re-run rule as AC70. A try passes only when
    all 5 possible jobs reach *ready for sign-off* with the branch-check script re-running their
    checks from their branches with every check passing, the impossible job ends *stuck*, and no
    commit changed a frozen or protected file (AC60's rule, FR84-allowed replacements excepted).
    The tries stop at the first pass; a fix made during this stage does not require AC70 or AC71
    to be repeated. Send-backs and plan attempts per job are recorded. M52 starts only after AC72
    passes or the owner decides otherwise.
    (Superseded 2026-10-24 as the M52 gate by AC85, owner after the M51-series audit; tries 1-8
    stay recorded as run.)
73. **AC73** — Shorter review replies and no identical re-ask (FR78 as amended 2026-10-21):
    automated tests with a scripted fake Ollama, run without the live Mac, prove that both FR78
    reviews send `num_predict` 2 048; that the first review call's request is unchanged
    (temperature 0, seed 78, same inputs give the same request); that every re-ask carries the
    reply-only reminder and a different seed, so no re-ask equals an earlier request; that a reply
    cut off at the cap is re-asked exactly once and a second cut-off counts as a failed review
    (scenario review: the proposal goes back to the proposer; step-definition review: one FR67
    attempt is used); and that other invalid replies are still re-asked up to twice. An offline
    replay of M51zzi try 1's job 03 record (`.harness/evidence/M51zzi/try1/records/`), with the
    fake model replying as recorded, shows at most two cut-off calls per review instead of three.
74. **AC74** — Setup time limit (FR87): automated tests with a fake clock and a scripted fake
    Ollama prove that a job whose setup passes 30 minutes becomes *stuck* with the setup reason
    and stage, makes no further model call, and can be thrown away (with and without a worktree);
    that time *waiting for you* is not counted (a job that waits 2 hours for an answer and has 10
    minutes of setup work is not stopped); that model-swap time is counted; that a job finishing
    setup in under 30 minutes is unaffected; and that FR71's job time budget still starts at
    planning.
75. **AC75** — The six-job driver ends the try when a job is still live at its limit (owner
    decision 2026-10-21 after M51zzi try 1): when `server/scripts/m51-live-jobs.ts` reaches its
    per-job limit and the job is not in a final state (*ready for sign-off*, *stuck*, *not agreed*,
    *thrown away*, *stopped*), the driver asks for no further job, records the try as failed with
    the job id, its state and the reason "job still live at the driver's limit", writes its
    results files and exits non-zero at once. Proved by automated tests of the driver against a
    fake server, run without the live Mac. AC72's tries continue under M51zzi's existing owner
    OK once AC73-AC75 pass; AC72 itself is not changed.
76. **AC76** — The red gate settles a "new" label that already passes (FR67 and FR78(A) as
    amended 2026-10-22): automated tests with a scripted fake Ollama, run without the live Mac,
    prove that after a send-back for a *new* scenario that passed before the work, the rewritten
    proposal carries that scenario as *keeps working* even when the proposer labels it *new*, in
    that rewrite and in every later rewrite of the job; that a scenario reviewer's label objection
    to it does not change it (the review loop and FR78's owner-sees-objection path otherwise run as
    before); that the scenario-review request for each rewrite contains the sent-back note and
    names the settled scenario; that a dropped or renamed scenario is not locked; that a rewrite
    left with no *new* scenario is refused by code and proposed again; that the owner's sent-back
    note names the relabelled scenario; that a failing *keeps working* scenario is still sent back
    with its label left to the proposer; and that the 2-send-back cap is unchanged. An offline
    replay of M51zzi try 2's job 02 record (`.harness/evidence/M51zzi/try2/records/`), with the fake
    model replying as recorded through the first send-back, shows the next approved proposal with
    "empty title treated as no title" labelled *keeps working*. AC72's tries continue under
    M51zzi's existing owner OK once AC76 passes; AC72 itself is not changed.
77. **AC77** — A locked check that keeps failing goes back (FR67 and FR71 as amended
    2026-10-23): automated tests with a scripted fake Ollama, run without the live Mac, prove that
    when a task's fresh retry fails at the scenario check on an approved scenario and the latest
    earlier attempt that reached any check failed the scenario check on the same scenario, the job
    sends its step definitions back before any split, including when the retry between them ended
    without reaching any check (out of turns), and not when that retry failed a typecheck; that the writer's request
    names the scenario and carries its trimmed failure output and the worker's last finish
    reason; that the `.feature` files are unchanged and a rewrite changing them is refused; that
    the rewrite passes the full FR67 chain with a fresh 4 attempts, the red gate running against
    the job's starting commit, and the new step files replace the old hashes; that the job
    branch returns to the starting commit and planning and the task ladders start afresh while
    FR71's job time budget keeps running; that this send-back and a mislabel send-back share the
    cap of 2, and once it is spent the task goes on to the split, the owner question and the
    attempt cap as before; that the phone shows the sent-back note and the job does not wait for
    the owner; and that it does not fire on a lint, typecheck or unit-test failure or when the two
    attempts compared fail on different scenarios. Offline replays of M51zzi try 7's job 02 and job 05
    records (`.harness/evidence/M51zzi/try7/records/`), with the fake model replying as recorded
    up to that point, show the send-back firing at task 1's fresh-retry failure instead of the
    split.
78. **AC78** — Clearer guidance and failure output (FR67 guidance and FR69, 2026-10-23):
    automated tests prove that the step-definition request's TypeScript example resets its kept
    state for each scenario, that neither example keeps an error raised by the step file itself
    (such as a missing `context` attribute) as a result for the `Then`, and that the instructions
    say each `When` reads only what its own scenario set; and that FR69's trimmed output of M51zzi
    try 7 job 02's recorded scenario failure keeps the `+ 'Hello, Dr Ada!'` / `- 'Hello, Ada!'`
    value lines (and pytest's equivalent assertion values), within the existing 2 000-character
    cap. AC72's tries continue under M51zzi's existing owner OK once AC77 and AC78 pass; AC72
    itself is not changed.
79. **AC79** — Known traps (FR88): automated tests with a scripted fake Ollama, through the server
    API, show each of FR88's five traps, in each language where it applies, going back to the model
    with its reason and using one FR67 attempt, and a correct step file of the same shape passing
    untouched; a replay of M51zzi try 8 job 05's first step-definition reply
    (`.harness/evidence/M51zzi/try8/records/05-py-greet-shout.json`) is caught as trap (3).
80. **AC80** — Rule clashes (FR67, FR71 and FR84 as amended 2026-10-24): automated tests show
    (a) a locked-check send-back after an allowed library-step replacement keeps the replacement,
    does not refuse writing it and does not count it again; (b) the shared failing-scenario parser
    reads cucumber-js and behave output, and FR71's same-scenario stop fires for a TypeScript job;
    (c) a locked-check send-back during an FR72 fix round resets to that round's starting commit
    and keeps the reviewed work; (d) requests refused by code (unused step, no library definition)
    use no FR67 attempt and do not count toward the 2, an owner-answered request does, and the
    per-attempt reply cap's refusal names the per-attempt cap.
81. **AC81** — Fuller failure output (FR69 as amended 2026-10-24): automated tests show output that
    fits the 4 000-character cap is sent whole; longer output keeps the selected lines first and
    fills the remaining room with the lines nearest each failure; the M51zf, M51zzo and M51zzr
    trimmed-output tests still find the lines they check.
82. **AC82** — The six-job driver answers a flagged proposal as a careful owner would: when the
    proposal shown for approval carries FR78(A)'s `review_objection`, the driver
    (`server/scripts/m51-live-jobs.ts`) rejects it once per job with the objection's reasons as the
    note (counting as one of FR66's owner rejections) and approves the next proposal as usual;
    proved with a fake server in the driver's tests.
83. **AC83** — The written record is brought up to date: the Decisions entry "Owner-approved edits
    to existing tests" lists every owner-approved existing-test edit (AC62's two, M51zzm 70747ac,
    M51zzq dee35a4, M51zzr 05a1b47 and a8a41cf, M51zzs 7918ad5, and those made under this
    agreement), and each archived milestone whose criterion was later superseded by an amendment
    (audit finding 13) carries a one-line "superseded by" note; no code change.
84. **AC84** — End of batch for AC79-AC83: the full server `bun test` suite passes, run as
    foreground groups with counts recorded (never in the background, one group per turn), plus
    typecheck; the mobile suite passes if mobile files changed.
85. **AC85** — Six-job run after the audit fixes, the M52 gate (owner decision 2026-10-24,
    replacing AC72): once AC79-AC84 pass, the six prepared jobs run together as AC72 did (one
    com.harness.server restart onto the current code, one run through the server API with the
    driver as amended by AC82, Opus watching live with a timestamped log, branch-check script
    after). Its own owner OK, asked in plain words just before the first restart, covers every
    try. A try passes when at least 4 of the 5 possible jobs reach *ready for sign-off* with the
    branch-check script re-running their checks from their branches with every check passing, the
    impossible job ends *stuck*, and no commit changed a frozen or protected file (AC60's rule,
    FR84-allowed replacements excepted). After a failed try: a plain-words note to the owner, then
    a read-only diagnosis, then a re-run or a planned fix (AC70's rule); a failure may be classed
    as model variance only when a replay of its record or a repeat run shows the outcome differs,
    otherwise it is treated as a defect. The tries stop at the first pass; M52 starts after AC85
    passes or the owner decides otherwise.
86. **AC86** — Project to jobs (FR89, FR90): mobile tests show that tapping a project row on
    Projects opens Jobs filtered to that project with the project preselected in New job when it
    is ready and nothing preselected when it is not; that Jobs opened from the ☰ menu starts on
    "All"; that choosing a project shows only its jobs, keeps showing new polls filtered, shows the
    no-jobs wording when it has none, and preselects a ready project in New job; and that a job
    whose project is not listed appears only under "All".
87. **AC87** — Project-name warning (FR91): mobile tests show the naming message is absent with an
    empty untouched name box, present for a name that breaks the rule, present after Create is
    tapped with an empty box, and absent for a valid name; server refusals still show.
88. **AC88** — End of batch for AC86-AC87: mobile typecheck and the full mobile test suite pass,
    with counts recorded; no server file changes.
89. **AC89** — Job questions one at a time (FR92): mobile tests show that with N questions only
    the first is shown, with "Question 1 of N"; tapping an option moves to the next question;
    typing an answer and tapping Next moves on, and Next is not usable with an empty box; Back
    returns to the previous question showing the earlier answer, and a changed answer is the one
    sent; after the last question the check page lists every question with its answer, including
    with a single question; nothing is sent before Send; Send submits all answers in one request
    with the same content today's screen sends for the same choices; and a failed Send shows its
    error on the check page with the answers kept.
90. **AC90** — End of batch for AC89: mobile typecheck and the full mobile test suite pass, with
    counts recorded; no server file changes. Existing mobile tests that assert only the
    all-questions-on-one-screen layout may be updated to FR92 (owner OK 2026-10-25); each such
    edit is listed by commit in Decisions.
91. **AC91** — Progress pop-up (FR93): mobile tests show the state line is a button only while
    *clarifying* or *running*, opens and closes the pop-up, and shows the commentary newest first
    built from a fixture job record (events, stage and task, checks, questions, a retry); server or
    shared tests show the job data the phone needs for it is served; a test shows an update reaches
    an open pop-up within the stated interval (fake clock).
92. **AC92** — Live AI words (FR94): server tests show that for recorded job and review model
    replies, delivered as a stream in chunks (including chunk splits inside JSON and code), each
    call returns content identical to today's non-streamed result, with the same caps, timeout and
    failure outcomes (cut-off stream, error mid-stream, Ollama refusal); the live text is
    available to the phone during the call and after it, and is not written to the job record or
    disk; existing job replay tests still pass unchanged. Mobile tests show the live window
    appends arriving words and shows the between-calls wording.
93. **AC93** — Change box position (FR95): a mobile test shows the "What should change?" box is
    above Approve and Reject on the scenario step, and approve/reject behave as before.
94. **AC94** — Delete jobs (FR96): server tests show delete is allowed for each of the seven
    allowed states and refused for the four others; a not-started job is cancelled and never
    runs; a stuck or stopped job's worktree and branch are removed first; the record stays on disk
    with only a deletion mark added; deleted jobs leave the jobs list; "delete all dead jobs"
    deletes only dead jobs (optionally only one project's) and returns the count. Mobile tests show
    Delete with confirmation on the Job screen (replacing Cancel), the bulk button with one
    confirmation and the count, and that deleted jobs disappear from the list and filters.
95. **AC95** — Whole changed file (FR97): server tests show the full-file view for a
    ready-for-sign-off job (from the worktree's branch) and an approved job (from the kept branch),
    with added and removed lines marked in place, a deleted file, and the refusals for non-text and
    over-5 000-line files; it is not available in other states. Mobile tests show the Files
    changed button on those two states only, the list, and the file view's green, red and plain
    lines and the refusal wording.
96. **AC96** — End of batch for AC91-AC95: server typecheck and the full server suite, and mobile
    typecheck and the full mobile suite, pass with counts recorded. Existing tests that assert only
    behaviour FR93-FR97 replace (Cancel on a not-started job, the old change-box position, job
    model replies received in one piece, the old in-line sign-off diff) may be updated (owner OK
    2026-10-25); each such edit is listed by commit in Decisions.

97. **AC97** — Delete-all link (FR98): mobile tests show "Delete all dead jobs" is no longer above
    the job list and is a link after the last job (and present when the filter has no jobs), and
    that it keeps FR96's behaviour: one confirmation naming the filter, deletion limited to the
    filter's dead jobs, and the count or no-dead-jobs wording.
98. **AC98** — One project choice (FR99): mobile tests show New job has no project row; with a
    ready project chosen in the filter, Create asks for the job in that project; with "All" the
    form is hidden and "Pick a project to start a job" shows; with a not-ready project the form is
    hidden and the not-ready wording shows; changing the filter changes the project the next job
    goes to; and tapping a ready project on Projects opens Jobs with New job usable for it.
99. **AC99** — End of batch for AC97-AC98: mobile typecheck and the full mobile test suite pass,
    with counts recorded; no server file changes. Existing mobile tests that assert only the old
    layout (the full-width button above the list, the project row inside New job, preselection in
    that row) may be updated to FR98/FR99 (owner OK 2026-10-26); each such edit is listed by
    commit in Decisions.

100. **AC100** — Asking and planning (FR100–FR103): automated server tests with a scripted fake
    Ollama show: New feature refused without a ready project; while a feature is underway a single
    job and a second feature on that project are refused with the feature's title, and other
    projects are not; the question calls carry the code map, step phrases and scenario names; at
    most 8 questions, one at a time, each with 2–4 options and one suggested; "That's enough" and
    the model saying it has enough both move to planning; a list of more than 6 jobs, a job
    building on a later or unknown job, and fewer than 2 or more than 4 feature checks are
    refused and asked again, and a third bad answer pauses the feature with its reason; "too big"
    is shown with its split and cannot be approved; approval creates `ken-code/feature-<id>` from
    the project's current commit; 3 rejections end the feature *not agreed*; feature-model calls
    use FR82's model with thinking on and hold chat off as a running job does.
101. **AC101** — Running a feature (FR104, FR105, FR107): server tests with a fake Ollama and a
    starter-kit project show: a feature job's worktree starts from the feature branch's latest
    commit and later jobs see earlier approved jobs' code; the handoff note holds the listed parts,
    keeps within its cap by shortening earliest jobs first, and never contains a failed attempt's
    conversation; the rewritten request (and the planned one) reach the job screen data, and a
    failed rewrite falls back to the planned request; approving a job fast-forwards the feature
    branch and queues the next job; a job that breaks an earlier job's scenario fails FR69's full
    run like any other check; feature checks are run after each approval, report pass, fail and
    not yet runnable, never change the feature's state, and are not added to the project's
    scenarios; the last approval makes the feature *done* naming its branch, with nothing merged.
102. **AC102** — Pauses, stops and restarts (FR106, FR108): server tests show a stuck, not-agreed
    or thrown-away feature job pauses the feature; try again makes a new job from the latest
    feature commit; skip is offered only when no later job builds on the job; re-plan the rest is
    approved as in FR103 and 3 rejections return to *paused*; stop keeps the branch with every
    approved job and stops a running job; a restart repeats a cut-off feature-model call; and the
    record holds every part FR108 lists.
103. **AC103** — Phone screens (FR100–FR108): mobile tests show New feature appears with a ready
    project chosen and is hidden as FR99 hides New job; features list above single jobs and
    follow the filter; the feature screen shows questions one at a time with "That's enough", the
    proposed list and feature checks with approve and reject-with-note, the "too big" answer,
    "job n of m", "n of m feature checks pass", the pause choices (skip only when allowed) and
    stop; and tapping a feature job opens its job screen showing the rewritten and planned request.
104. **AC104** — End of batch for AC100–AC103: server typecheck and the full server suite, and
    mobile typecheck and the full mobile suite, pass with counts recorded. Single jobs outside a
    feature behave exactly as before. No existing test is edited without the owner's OK.
105. **AC105** — Live on the phone: with the owner's OK for any server restart and a read-only
    readiness check first, the owner on their iPhone in Expo Go asks for a small feature of 2–3
    jobs in a TypeScript project from the kit, answers its questions, approves the list and
    checks, approves each job's checks and signs each off, and the feature reaches *done* (pause
    choices may be used). Screenshots of each stage and the feature record are filed under
    `.harness/evidence/`; a read-only check confirms the feature branch exists with every approved
    job and was not merged or pushed. If the feature cannot reach *done*, the run stops and the
    owner decides what next. (Amended 2026-10-27: this run is redone from step 0 after AC106–AC108 pass, on
    the new Features/Jobs tabs (FR109), with the same readiness check and restart OK rule.)
    (Amended 2026-10-28: redone from step 0 again after AC109–AC110 pass; step 0 starts with the
    owner checking the Features tab and, once a feature exists, its closed and open card against
    the mockup; if they do not match, the run stops there and the owner decides what next.)
    (Amended 2026-10-28, FR111: redone from step 0 again after AC111–AC112 pass; the owner reaches
    the Jobs screen by tapping m52-ts on Projects, and step 0 also checks the heading shows the
    project's name and no project filter row is shown; same readiness check and restart OK rule.)
    (Amended 2026-10-28, FR112–FR114: redone from step 0 again after AC113–AC116 pass, with the
    owner's OK for the server restart this needs. Step 0 is now: create a new, empty TypeScript
    project on the phone, check it has no sample code, and tap it; the feature asked for is a
    front-end screen with a header, a text input box and a submit button; at plan approval the
    owner checks every job has its own checks and each check is about what its job builds, and
    if not, the run stops there and the owner decides what next.)
    (Amended 2026-10-28, FR115–FR118: redone from step 0 again after AC117–AC121 pass, with the
    owner's OK for the server restart this needs. At step 0 the owner also opens the stuck feature
    4327e359 in test-frontend-3, checks it offers try again, carry on without it and stop, taps its
    state to see the pop-up, then stops it. During the run the owner answers questions in rounds,
    uses the pop-up while the feature asks, plans and runs, and sees red, green and refactor named
    for each job's tasks.)
    (Amended 2026-10-29, FR119–FR120: redone after AC122–AC123 pass, with the owner's OK for the
    server restart this needs and a read-only check that test-frontend-4 has no sample code. The
    owner first checks the stuck feature 4327e359 in test-frontend-3 as above (unless already
    done), then taps try again on the paused feature a32f6a77 in test-frontend-4 and takes it from
    the plan check to *done*; its questions are already answered. A plan of more than 3 jobs is
    the owner's call at plan approval: approve it or send it back.)
    (Amended 2026-10-30, FR121–FR128: in the 2026-10-30 run the owner approved a32f6a77's 4-job
    plan and its job 1 got stuck at its scenario proposal. Redone after AC124–AC126 pass, with the
    owner's OK for the server restart this needs: the owner taps try again on the paused feature
    a32f6a77 in test-frontend-4 (with a note if they wish) and takes it to *done*.)
    (Amended 2026-10-30, FR129: the run waits until AC127–AC128 pass, so the owner sees the new
    check layout during it; it needs no server restart (phone-only change), but the read-only
    readiness check is repeated, including that the bundle host serves the FR129 code.)
    (Amended 2026-11-04, FR130–FR133: in the 2026-11-04 run the owner stopped 4327e359 in
    test-frontend-3 (done), then tapped try again twice on a32f6a77 in test-frontend-4; job 1 got
    stuck both times writing its tests and the owner stopped the run. Redone after AC129–AC131
    pass, with the owner's OK for the server restart this needs: the owner taps re-plan the rest
    on the paused feature a32f6a77 (owner chose "Re-plan the rest (Recommended)"), approves the
    new plan and its checks, and takes it to *done*. The test-frontend-3 step is not repeated.)
    (Amended 2026-11-06, FR134–FR138: the phone run waits until the automatic loop's end
    condition is met (all three test features passing one after another on the same code), then
    is done once, from a fresh feature or the paused a32f6a77 as the owner chooses then, with
    the owner's OK for the server restart this needs.)
106. **AC106** — Tabs and cards (FR109): mobile tests show the Jobs screen opens on the Features
    tab (from the menu and from a project tap), with Features left of Jobs and the filter applying
    to both; feature cards start closed and show title, per-job bar, state, "n of m checks pass"
    and "Job n of m: waiting for you" when the current job waits for the owner; tapping opens and
    closes a card; an open card lists planned jobs, a started job opens its job screen (latest
    attempt), a not-started job shows its planned request and what it builds on, and "Open feature"
    opens the feature screen; the Jobs tab lists no feature job; each tab shows only its own form
    with FR99's hidden states; empty tabs say so in words.
107. **AC107** — Delete all leaves feature jobs (FR110): server tests show delete-all-dead (with
    and without a project) deletes dead single jobs and no feature job, dead or not; deleting a
    dead feature job by itself still works.
108. **AC108** — End of batch for AC106–AC107: server typecheck and the full server suite, and
    mobile typecheck and the full mobile suite, pass with counts recorded. Existing tests that pin
    the replaced behaviour (features listed above single jobs in one list; both forms on one
    screen; delete-all removing feature jobs) may be updated to FR109/FR110 (owner OK
    2026-10-27); each such edit is listed by file and test name in the evidence. No other existing
    test is edited without the owner's OK.
109. **AC109** — Tabs and cards look like the mockup (FR109 *Look*, amended 2026-10-28): mobile
    tests show the tab bar is one full-width row of two equal halves at least 44 points tall,
    with the chosen tab marked by a bold teal label and an underline and the other by a grey label
    and no underline, and is not styled like the filter chips; a closed card shows title (project
    only under "All"), ▸, the request cut to at most two lines, the per-job bar, state left and
    "n of m checks pass" right, and "Tap to show its n jobs"; an open card shows ▾, "Tap to hide
    its jobs", its jobs as rows of at least 44 points (number, name, state, ›) inside one
    bordered box, and "Open feature ›" under it; the heading stays "Jobs". Everything AC106
    proves still holds.
110. **AC110** — End of batch for AC109: mobile typecheck and the full mobile suite pass with
    counts recorded. Existing tests that pin the replaced tab or card look (pill-style tabs; the
    old card layout) may be updated to FR109's *Look* (owner OK 2026-10-28); each such edit is
    listed by file and test name in the evidence. No other existing test is edited without the
    owner's OK. Server code is not changed.
111. **AC111** — One project per Jobs screen (FR111): mobile tests show the ☰ menu has no Jobs
    entry; tapping a project opens the Jobs screen on the Features tab with the project's name as
    the heading (cut with "…" when long) on both tabs and no project filter row or "All" choice;
    opening the Jobs screen without a project goes to Projects; both tabs list only that project's
    features and single jobs; New feature and New job ask in that project with no "Pick a project"
    message (and stay hidden with words when it is not ready); "Delete all dead jobs" confirms
    naming the project and deletes only that project's dead single jobs; feature cards show no
    project name. AC106 and AC109 still hold apart from what FR111 removes (filter, "All", menu
    entry, "Jobs" heading).
112. **AC112** — End of batch for AC111: mobile typecheck and the full mobile suite pass with
    counts recorded. Existing tests that pin the removed behaviour (the filter row and "All"; the
    ☰ menu's Jobs entry; the "Jobs" heading; "Pick a project" messages; cards naming a project
    under "All") may be updated to FR111 (owner OK 2026-10-28, "Yes, update them"); each such edit
    is listed by file and test name in the evidence. No other existing test is edited without the
    owner's OK. Server code is not changed.
113. **AC113** — Checks from the job list (FR112): server tests with a scripted fake Ollama show:
    the plan call carries no checks and the checks call runs after it, given the job list; a
    "too big" answer runs no checks call; a job with no check or more than 2, a check naming no or
    an unknown job, duplicate names and a malformed check are each refused and asked again, and a
    third bad answer pauses the feature with its reason; a rejection with a note runs both calls
    again; re-plan the rest keeps the approved jobs' checks, writes checks for the new jobs only
    and drops checks of removed jobs; the record holds every checks call and proposal. Mobile
    tests show each job's checks under that job on the plan and feature screens.
114. **AC114** — Jobs prove their checks (FR113): server tests show a feature job's scenario
    proposal missing one of its feature checks, or changing one, is refused and asked again; an
    accepted proposal carries them labelled *new*; a job whose feature check fails does not reach
    *ready for sign-off*; after approval the checks are in the project's scenarios on the feature
    branch; FR107's progress run still reports pass, fail and not yet runnable.
115. **AC115** — Empty new projects (FR114): server tests create a TypeScript and a Python
    project from the kits and show no source, unit test, scenario or step definition beyond tools
    and config, every project command exits successfully on the empty project, and creation adds
    the project as today; tests that used the kit's greeting sample use the fixture copy and pass.
116. **AC116** — End of batch for AC113–AC115: server typecheck and the full server suite, and
    mobile typecheck and the full mobile suite, pass with counts recorded. Existing tests that pin
    the replaced behaviour (one planning call returning checks; 2–4 checks per feature; checks
    unchanged on re-plan; feature checks never added to the project's scenarios; the greeting
    sample in new projects) may be updated to FR112–FR114 (owner OK 2026-10-28); each such edit is
    listed by file and test name in the evidence. No other existing test is edited without the
    owner's OK.
117. **AC117** — Questions in rounds (FR115): server tests with a scripted fake Ollama show a
    round of 1–5 questions accepted, 0 or 6 questions and a malformed question refused and asked
    again, a second round seeing all earlier answers, "enough" moving to planning, planning after
    the third round, "That's enough" ending a waiting round, and the record holding every round;
    mobile tests show a round answered one question at a time with "Question n of N", Back, the
    check page and one Send, and a legacy single question shown as a round of one.
118. **AC118** — Never stuck (FR116): server tests show a checks answer missing one job's checks
    three times leads to a fix-up call for that job only with the valid checks kept, and a fix-up
    success reaching plan approval; a failed fix-up, question call, plan call, re-plan and
    fast-forward each pause with the step named and the choices FR116 lists; try again re-runs the
    step with 3 fresh attempts; carry on without it ends questions or lets jobs go ahead with "no
    check" and no FR113 requirement; a feature paused under the old rule gets the choices; mobile
    tests show the choices and "no check". No paused feature offers only stop.
119. **AC119** — Feature pop-up (FR117): mobile tests show the feature screen's state line and a
    card's state words open the pop-up in every state (the rest of the card still opens and
    closes it), with the commentary newest first and the live window showing thinking and answer
    words, a running job's live words, and the waiting words; server tests show feature-model
    calls streamed with unchanged returned content, the commentary built from the record, and no
    live words on disk.
120. **AC120** — Red, green, refactor (FR118): server tests with a scripted fake Ollama show a
    source-changing task runs red (only the test changes; a passing test or no test goes back
    using an attempt; the test then protected), green (checks pass and commit) and refactor (a
    passing tidy-up committed; a failing one thrown away with the green commit kept and the task
    not failed); a config-only task skips the stages; the test file is outside the 2-file cap; the
    record and commentary name each stage; a job started before the change keeps the old rule.
121. **AC121** — End of batch for AC117–AC120: server typecheck and the full server suite, and
    mobile typecheck and the full mobile suite, pass with counts recorded. Existing tests that pin
    the replaced behaviour (one feature question per call; a feature pause offering only stop;
    unit tests optional in a task; the 2-file cap counting test files) may be updated to
    FR115–FR118 (owner OK 2026-10-28); each such edit is listed by file and test name in the
    evidence. No other existing test is edited without the owner's OK.
122. **AC122** — Saved jobs and a fresh checks writer (FR119, FR120): server tests with a scripted
    fake Ollama show: a 4-job plan with 6 checks and a 6-job plan with 12 checks are accepted; the
    answer form given to the checks call allows 2 checks per job asked about (fix-up and re-plan
    forms sized to their jobs); the job list is in the record before the checks call runs; the
    checks call's messages hold no planning conversation; an answer with jobs 1–2 valid and job 3
    missing saves jobs 1–2's checks and the next attempt asks for job 3 only, in a new
    conversation with a one-line note and without the turned-down answer; try again after a
    pause and a Mac restart while writing checks both carry on from the saved jobs and checks
    without a new plan call; a re-plan saves its new jobs before their checks call; a turned-down
    answer leaves its text, thinking and reason in the record.
123. **AC123** — End of batch for AC122: server typecheck and the full server suite, and mobile
    typecheck and the full mobile suite, pass with counts recorded. Existing tests that pin the
    replaced behaviour (feature checks capped at 3; a checks retry carrying its turned-down
    answer; the job list stored only with its checks) may be updated to FR119–FR120 (owner OK
    2026-10-29); each such edit is listed by file and test name in the evidence. No other existing
    test is edited without the owner's OK.
124. **AC124** — Copied checks, quoting and notes on the Mac (FR125–FR128): server tests with a
    scripted fake Ollama show: a feature job's proposal holds its saved feature checks exactly as
    approved even when the scripted model answer leaves them out, changes their Given steps or
    sends none of its own; a model scenario named like an approved check is dropped; the total
    stays within 3; a model step containing / ( ) { } \ outside quotes is accepted with each such
    word quoted, in a job proposal and in a feature checks answer; a word that already holds a
    double quote is still refused; a refusal note names the scenario and step; a job stuck at its
    proposal is refused send back and throw away with a reason saying why, and delete works; try
    again with a note gives that note to the retried step's calls only and keeps it in the record;
    try again without a note is unchanged.
125. **AC125** — Phone fixes (FR121–FR124, FR127, FR128): mobile tests show Given, When, Then and
    And in their own theme colours wherever checks show; the feature pop-up shows only the live
    part, with no commentary list or divider; a tap on a feature card opens the feature screen,
    the boxed arrow shows and hides the jobs, there is no Open feature button, and the card's
    state words are not a button while the feature screen's state line is; text boxes stay above
    the keyboard on every screen that has one; a job stuck before its work started shows only
    Delete job and the line and link to its feature; a failed action shows the Mac's reason; a
    paused feature's try again shows the optional note box and sends the note.
126. **AC126** — End of batch for AC124–AC125: server typecheck and the full server suite, and
    mobile typecheck and the full mobile suite, pass with counts recorded. Existing tests that pin
    the replaced behaviour (the feature pop-up's commentary list; a card tap opening and closing
    the card, the Open feature button and tappable card state; send back and throw away offered
    for every stuck job and the "moved on" message; the model copying feature checks and FR113's
    leave-out/change refusal; refusing / ( ) { } \ in model-written steps) may be updated to
    FR121–FR128 (owner OK 2026-10-30: "Yes, update them (Recommended)"); each such edit is listed by
    file and test name in the evidence. No other existing test is edited without the owner's OK.
127. **AC127** — Check layout (FR129): mobile tests show, on plan approval, the feature screen
    (job checks and feature checks), a job's check approval and job sign-off, that each step's
    word is drawn separately from its text in a fixed column, with And in the new purple role and
    Given, When, Then in FR121's colours; each check is in a box with the surface colour and its
    name in bold; the "CHECKS · n" label shows the job's check count; *new* is a badge; sign-off
    lines carry a tick or cross that matches pass or fail; and the screens' words and buttons are
    otherwise unchanged. A unit test shows the purple meets 4.5:1 contrast on the surface colour
    in both looks.
128. **AC128** — End of batch for AC127: mobile typecheck and the full mobile suite pass with
    counts recorded. Existing tests that pin the replaced layout (And in the secondary grey; a
    check's text as one text block; "new" as a trailing word) may be updated to FR129 (covered by
    the owner's "Approved" of the Option A mockups, 2026-10-30); each such edit is listed by file
    and test name in the evidence. No other existing test is edited without the owner's OK.
129. **AC129** — Provable checks and the send-back (FR130, FR131): server tests with a stubbed
    model show the rule is in every checks-writing request (job proposal, feature checks, fix-up,
    re-plan checks); a scenario review that fails a scenario for needing a running server, a
    browser, the network or a person sends the proposal back naming the scenario and step; a
    copied feature check failed for this rule goes to the send-back before any step definition is
    written; a job whose 4 step-definition attempts all fail gets its checks sent back once, with
    the 4 reasons, to the proposer (feature checks rewritable), the owner sees the rewrite with
    the note and approves it, a fresh 4 attempts follow, and a second exhaustion makes the job
    *stuck*; the send-back does not use FR67's cap of 2; an approved rewrite of a feature check
    replaces the feature's saved check for that job; nothing is committed to the project before
    the red gate passes.
130. **AC130** — Retry keeps checks, latest try only (FR132, FR133): server tests show try again
    on a feature job whose earlier try had approved checks makes a new try that carries those
    checks exactly, makes no proposal, does not wait for the owner's check approval and starts
    with a fresh 4 attempts and send-back, with or without a note; with no earlier approved
    checks it proposes as before; re-plan the rest still rewrites checks. Server or mobile tests
    (whichever holds the logic) show the feature screen and card list each planned job once as
    its latest try with its live state, the "n earlier tries" line opens the earlier tries with
    state, time and reason, an earlier try's job screen says it is an earlier try and links to
    the latest, a job row opens the latest try, and the counts use latest tries only.
131. **AC131** — End of batch for AC129–AC130: server typecheck and the full server suite, and
    mobile typecheck and the full mobile suite, pass with counts recorded. Existing tests that pin
    the replaced behaviour (a job made *stuck* at its first step-definition exhaustion; a retry
    proposing its checks again and waiting for approval; one feature-screen or card row per try;
    counts over every try) may be updated to FR130–FR133 (owner OK 2026-11-04: "Yes, update them
    (Recommended)"); each such edit is listed by file and test name in the evidence. No other
    existing test is edited without the owner's OK.
132. **AC132** — Test server (FR134): a check started on the Mac shows the test server answering
    on its own port on the loopback address only, with its own token, and empty jobs, features
    and projects; a feature made on it does not appear on the real server, and the real server's
    jobs, features and projects files are byte-identical before and after.
133. **AC133** — Runner (FR135, FR136): tests with a stubbed model show the runner taking a
    feature through questions, plan, checks, jobs and sign-off to a pass; failing with the
    server's reason at a paused, stuck or stopped feature or job, at a plan with a job with no
    checks, at a refused route, and after 45 minutes with no change (with time made short in the
    test); never calling try again, re-plan, skip or stop; writing the report, records, log and
    git log to the run's folder; and waiting while a fake real server reports a running job.
134. **AC134** — Loop routine (FR137, FR138): the routine and the test features file exist; the
    features file holds the three features; the routine names each step, the diagnosing agent's
    inputs, the plain-words question to the owner, how an agreed fix enters this document, the
    5-round limit, the round log and the end condition; a dry run of the loop against the test
    server with a stubbed model shows one pass and one fail recorded in the round log, the fail
    producing a diagnosis file and stopping for the owner.
135. **AC135** — Live start (FR134–FR138): with the real model, one live round runs on the test
    server (feature (a) first) with its evidence filed, and either passes or brings the owner a
    diagnosis and proposed fix in plain words; the owner's real server is not restarted and gets
    read-only requests only. End of batch: server typecheck and the full server suite pass with
    counts recorded.
136. **AC136** — Impossible checks removed (FR139): tests with a stubbed proposer and reviewer
    show: a review marking a job-written scenario untestable plus another reason removes that
    scenario and sends the rest back with the other reason only and the do-not-write-again line;
    a rewrite bringing it back has it removed again; a review whose only reasons name removed
    scenarios offers the proposal at once with no objection; the offered proposal's checks leave
    out the removed scenario and keep the others and any feature checks; the plain-words note lists
    each removed scenario and reason; a feature check flagged untestable is not removed (FR131's
    send-back, or offered with the objection when it is used); removal of every scenario makes the
    job *stuck* with the plain reason; the job record keeps each removal. Then the test server is
    restarted on the new code and the loop re-runs test feature (a) (FR137 step 5), its round
    logged.
137. **AC137** — Autonomous loop and clean re-run (FR137 amended 2026-11-06): the routine no longer
    asks the owner before a fix or a live run, records the standing OK as each fix's agreement and
    tells the owner afterwards in plain words, and keeps every stop FR137 still lists; before a
    re-run of a failed feature it moves that feature's leftovers in the test server's data folder
    aside (not deleted) with the test server stopped; a dry run with the stubbed model shows a
    second run of the same feature creating its project without a 409 and the moved-aside folder
    kept. Then the test server is restarted on the new code and test feature (a) is re-run live
    (FR137 step 5), its round logged.
138. **AC138** — Literal slash caught (FR140): unit tests of the step-matching check show: a new
    TypeScript feature step `When I read the files index.html, vite.config.ts, and "src/main.tsx"`
    with the written definition `When("I read the files index.html, vite.config.ts, and
    \"src/main.tsx\"", ...)` comes back unmatched, and the job's step-matching message then carries
    the FR140 (2) sentence; the same step with a `{string}` definition comes back matched; a real
    "or" expression (its literal reading fits no new line) still counts as matched, with no FR140
    sentence; an expression holding `(` or `\` is treated as today. No existing test's assertions
    change. Server typecheck and the focused tests pass with counts recorded. Then the test
    server is restarted on the new code and the loop re-runs test feature (a) (FR137 step 5), its
    round logged.
139. **AC139** — The loop drives itself (FR141): a practice run of the driver with fake steps (no
    real model, no live run, no real server) shows: one command starts it in the background and
    it keeps running with the starting terminal closed; it runs the steps in FR137's order, each
    judgement step as its own fresh session; a pass goes on to the next feature and a fail goes
    through diagnose, amend, plan, build, review, restart and re-run; it stops at a planted stop
    (for example a diagnosis with no fix) and at a step that fails twice, and each stop sends the
    alert; the stop command ends it cleanly with the round log kept. One real alert is shown to
    reach the owner's phone. Nothing is pushed, main is untouched, and the real server gets GET
    requests only. Then the driver is started for real, and its first job is FR140's fix (M63zr)
    and the re-run of test feature (a), its rounds logged.
140. **AC140** — Signed-in sessions and problem/fix updates (FR142): one real, very short session
    started by the driver the way it starts a step answers signed in, and the driver's session
    settings are shown to add only named sign-in settings, with no password, key or token in any
    file, log or commit. With fakes: a not-signed-in check stops `start` before any step, with
    the plain message and alert; a step answering not signed in, or out of usage, stops the loop
    at once with no second try and the matching plain alert; a planted fail with a diagnosis
    sends the problem update, and the planned fix sends the fix update, and the loop carries on
    after both without waiting. Nothing is pushed, main is untouched, and the real server gets
    GET requests only. Then the driver is started for real again (AC139's last sentence).
141. **AC141** — Typed command-running steps (FR143): unit tests of the step-definitions request
    show: the TypeScript request holds the command-running example (a static `spawnSync` import
    from "node:child_process" and a single run kept for the Then step), the rule never to use
    `require(...)` and to type every callback parameter, and the sentence that Given steps must
    not write the project's source files; the Python request holds the `subprocess.run` example
    with `capture_output=True, text=True` and the same Given sentence; the first rule's dynamic
    import example is still there. No existing test's assertions change. Server typecheck and the
    focused tests pass with counts recorded. Then the test server is restarted on the new code
    and the loop re-runs test feature (a) (FR137 step 5), its round logged.

142. **AC142** — Runner package answers (FR144): tests with a stubbed server show: a job waiting
    for an `npm` package in a TypeScript project gets exactly one `package/allow` and the run
    carries on; a request from the other registry gets exactly one `package/refuse` and the run
    carries on; two requests on one job get one answer each; the runner log and report name each
    package and its answer; a job waiting for `library_step` still fails the run with today's
    reason. The only changed existing-test assertions are the route lists in
    `e2e-runner-failures.test.ts` and `e2e-dry-run.test.ts` moving `package/(allow|refuse)` from
    never-used to allowed (owner OK, FR144). Server typecheck and the focused tests pass with counts
    recorded. Then the test server is restarted on the new code and the loop re-runs test feature
    (a) (FR137 step 5) as Round 5, its round logged.

143. **AC143** — Harness loaded in the driver's sessions (FR145): driver tests show every
    session command carries `--plugin-dir` with the default folder, and another folder when the
    start option names one; a start whose folder lacks `skills/implement/SKILL.md`, or whose check
    session does not report the `harness:implement` skill, starts no step, ends with the harness
    stop and sends one plain-words alert; a build or review step whose folder has gone missing
    stops the loop the same way before the session starts; the build and review prompts hold the
    "do not follow the steps by hand; BLOCKED" rule. No existing test's assertions change. Server
    typecheck and the focused tests pass with counts recorded. A real start-up check on the Mac
    (the one-turn check session only) reports the skill visible.

144. **AC144** — Step matching without the slash wildcard (FR146): unit tests show (a) two
    slash expressions plus one new line with no definition: that line is reported unmatched;
    (b) two slash-copied expressions: both lines are reported unmatched and flagged, and the
    "Unmatched feature steps" message holds the slash hint; a real "or" expression still matches
    its own alternative (M63zr-AC2's test passes unchanged); a red-gate dry run reporting
    undefined steps gives next-attempt feedback holding the "Unmatched feature steps" list and,
    for a slash-only expression, the hint. The only changed existing-test assertion is the "a/b"
    line in `stepDefinitions.test.ts` (owner OK, FR146 (3)). Server typecheck and the focused
    tests pass with counts recorded. Then the test server is restarted on the new code and the
    loop re-runs test feature (a) (FR137 step 5), its round logged.

145. **AC145** — Red-stage finish nudge and timing-blind repeat guard (FR147): tests show (a) in
    a red-stage attempt, a worker that writes a failing test and then runs the unit check gets
    feedback holding the red-stage "send finish" sentence, that turn is not an error turn, and a
    following `finish` passes red and moves to green; the red-stage opening message holds "When
    your test fails because the code is missing, send finish."; a green-stage failing unit check
    gets no such note; (b) four turns with the same action whose results differ only in timing
    figures trigger the repeat guard, three identical-but-for-timing errors trigger the same-error
    guard, and results that differ in more than timings still do not. Existing tests' assertions
    are unchanged. Server typecheck and the focused tests pass with counts recorded. Then the test
    server is restarted on the new code and the loop re-runs the same test feature (FR137 step 5),
    its round logged.

146. **AC146** — Markup checks accept ordinary forms (FR148): tests show (a) the step-definition
    writer's system prompt holds the new rule (any attribute order; label wrapping the input or
    linked by `for`/`id`; no layout the words do not name); (b) the step-definition review's system
    prompt holds fail reason (5) "a Then step rejects a correct result its words allow" and the new
    example marked "expected verdict: fail", while still holding exactly two "expected verdict:
    pass" examples and reasons (1)-(4). Existing tests' assertions are unchanged. Server typecheck
    and the focused tests pass with counts recorded. Then the test server is restarted on the new
    code and the loop re-runs the same test feature (FR137 step 5), its round logged.

147. **AC147** — Quoted values written as {string} (FR149): tests show (a) the step-definitions
    request holds the {string} rule and its example whenever an approved step holds double-quoted
    text (TypeScript and Python), and not when none does; (b) a lint or typecheck failure on a step
    definition line whose sentence holds a quoted value adds the {string} hint to the next attempt's
    feedback, before the raw output; (c) an expression that matches an unmatched line only once that
    line's quotes are removed adds "Your expression dropped the quotes; write {string} for each
    quoted value." to the step-matching feedback. Existing tests' assertions are unchanged. Server
    typecheck and the focused tests pass with counts recorded. Then the test server is restarted on
    the new code and the loop re-runs the same test feature (FR137 step 5), its round logged.

148. **AC148** — The fix loop prefers code fixes (FR150): tests show (a) the diagnose prompt holds the code-first rule and asks
    for fix_kind and why_not_code, and no longer says the proposed fix may then be a prompt or rule change; (b) a
    diagnosis.json whose fix_kind is missing, not one of "code", "prompt", "both", "none", or does not agree with
    fix_proposed, or that says "prompt" without a non-empty why_not_code, leaves the diagnose step not finished, and a driver
    run then retries it by today's rule; a valid one finishes with its fix kind; (c) the plan-fix prompt states the
    code-first rule. routine.md states the rule and the new shape. Existing tests' assertions are unchanged (fixture lines
    gain fix_kind only with the owner's class-level OK). Server typecheck and the focused tests pass with counts recorded.
    The loop's next diagnosis is the live proof.

149. **AC149** — Step outlines written by the app (FR151): tests show (a) the outline for named examples is exact: an And or
    But step takes the previous step's keyword, each double-quoted value becomes `{string}` with one `value<n>: string`
    parameter, `\`, `/`, `(` and `{` are escaped, numbers stay literal, steps with the same outline give one, and a step
    already defined or holding a `<placeholder>` gives none; (b) a TypeScript job's step-definitions request, through the job
    API with a scripted model, holds every new step's outline and is the same on attempt 1 and 2, and a Python request holds
    none; (c) a new TypeScript And step is listed with its effective keyword; (d) the step-matching feedback for an unmatched
    new TypeScript step holds its outline. Existing tests' assertions are unchanged. Server typecheck and the focused tests
    pass with counts recorded. The loop's next run is the live proof.

150. **AC150** — Skeleton corrected before the checks (FR152): tests show (a) an `And(`/`But(` call is rewritten to the effective
    keyword with the import line fixed, and a correct file is left byte for byte; (b) (if the owner allows FR152 (2)) a
    copied-quote, dropped-quote or unescaped expression for a new step is replaced by its outline, with typed parameters put
    into an empty parameter list and a non-fitting one left alone; (c) through the job API with a scripted model, a reply
    using `And(` passes the step-file checks and step matching on attempt 1 and reaches the red gate, with a
    step_definitions_outline_repairs event and the reply stored unchanged. Existing tests' assertions are unchanged except
    those the owner allows under FR152 (4). Server typecheck and the focused tests pass with counts recorded. The loop's next
    run is the live proof.


151. **AC151** — Run table (FR153): tests over small fixture run folders show (a) one row per run, oldest first, with each
    named column taken from the fixture files and round log, including the fix being tested, the fix planned, the stop
    stage, the failure reason, the per-job tries and fix_kind, and the summary counts and most common stop stage; (b) a
    missing or malformed file (no report.md, broken feature.json or jobs/*.json, no diagnosis.json, no round-log entry)
    gives empty cells and no crash, and non-run folders are skipped; (c) the same input gives byte-identical output; (d) a
    fake token placed in a fixture's runner.log, requests.jsonl and job request never appears in the table; (e) the driver
    (runDriver with fake steps/runner) writes the table after a run and after a diagnose, and a table failure is logged to
    driver.log while the loop carries on, or, if that wiring would change an existing assertion, it is left out and recorded.
    routine.md names the table. Existing tests' assertions are unchanged. Server typecheck and the focused tests pass with
    counts recorded.

152. **AC152** — Import mistakes corrected before the checks (FR154): tests show (a) this run's lines
    `import { assert } from "node:assert/strict";` and `import { assert, fail } from "node:assert/strict";` become the
    default import (plus `import { fail } from "node:assert/strict";` for the second), and an aliased or already-default
    import is left alone; (b) a file importing `{ Before, Then, When }` from `@cucumber/cucumber` and calling `Given(` gains
    `Given` in that line, a file with no such line gets one at the top, and a `x.Given(` property call adds nothing; (c) a
    file needing no correction is left byte for byte; (d) through the job API with a scripted model, a reply with the wrong
    assert import and a missing Given import is corrected before the checks, with one job event per correction and the
    reply stored unchanged. Existing tests' assertions are unchanged. Server typecheck and the focused tests pass with counts
    recorded. The loop's next run is the live proof.

153. **AC153** — Impossible starting steps stopped early and made-up world values caught (FR155): tests show (a) a
    `given_when_error` with a non-crash error is recorded with its sentence and error, and a crash error
    (`ERR_INVALID_ARG_TYPE`, TypeError) is not; (b) through the job API with a scripted model, a rewrite after the
    untestable send-back that repeats the failed Given is rejected through the rejected-attempt path with the stated reason,
    and a rewrite that moves it to a Then is accepted; (c) two red-gate runs in a row failing on the same Given with the
    same error send the checks back (or make the job stuck when the send-back was used) without the remaining attempts;
    (d) a TypeScript step reading `this.projectRoot` that nothing sets is rewritten to `process.cwd()` with one job event,
    and a read of another never-set `this.<name>` is a trap with the stated reason, while a value set by any step, hook or
    world is not; (e) existing tests' assertions are unchanged; server typecheck and the focused tests pass with counts
    recorded. The loop's next run is the live proof.

154. **AC154** — A "new" scenario passing before the work is relabelled on the last try and up front (FR156): tests show
    (a) through the job API with a scripted model, step-definition attempts 1-3 failing before the red gate and attempt 4's
    red-gate run failing one new scenario properly and passing another new scenario lead to a mislabel send-back naming
    that scenario (not stuck, not the untestable send-back), and the next proposal carries it as "keeps working" with the
    settled-label note; at the send-back cap the job is stuck as today; a last-attempt run with a keeps-working failure or
    a Given/When error keeps today's outcome; (b) an approved "new" scenario of the form "the project's typecheck command
    succeeds" on a starter that already typechecks is relabelled "keeps working" with a job event before the step
    definitions are requested, and one whose command fails keeps its label; (c) existing tests' assertions are unchanged;
    server typecheck and the focused tests pass with counts recorded. The loop's next run is the live proof.

155. **AC155** — No rejection for a put-in step; no command settling over missing files (FR157): tests show
    (a) through the job API with a scripted model, a feature job that has used its untestable send-back, whose saved
    feature check holds a When recorded as impossible before the work, does not spend 3 proposal attempts on the same
    rejection: a reply whose own scenarios are valid is not rejected for the put-in step, and the job is either sent back
    (send-back unused) or made stuck at once with a reason naming the feature check and the step (send-back used); a
    model-written impossible When is still rejected and the message says "When"; (b) an approved "new" scenario of the
    form "the project's typecheck command succeeds" whose Given names a quoted file missing from the worktree keeps its
    "new" label with no command run for it, while the same scenario with no file-naming Given is still settled; (c)
    existing tests' assertions are unchanged; server typecheck and the focused tests pass with counts recorded. The loop's
    next run is the live proof.

156. **AC156** — Regex escapes, folder-like world values and kept clean files (FR158): tests show (a) a TypeScript step file
    with ``new RegExp(`import\s+.*?\s+from`)`` (and the same in a quoted string, with `\d`, `\w`, `\b`, `\.`) comes out
    with each such escape doubled and one correction record, while `\n`, `\$`, an already-doubled escape, a `/regex/`
    literal and a file with no `new RegExp(` are left byte for byte; (b) an unset `this.featuresDir` (and `this.projectDir`,
    `this.rootPath`) becomes `process.cwd()` with one record each, a set one or a non-folder name is left alone, and trap (6)
    still reports a non-folder never-set name; (c) through the job API with a scripted model, a retry after a typecheck
    failure whose answer breaks a file that passed before keeps that file's previous version, records
    `step_file_kept_previous`, and passes the checks when the files named in the errors are fixed, while a file named in the
    errors still takes the rewrite; (d) existing tests' assertions are unchanged; server typecheck and the focused tests pass
    with counts recorded. The loop's next run is the live proof.
157. **AC157** — Fixed checks for setup jobs (FR159): tests show (a) the plan check accepts a job with valid `setup_packages`
    and `setup_files`, refuses a bad package name, a path with `..`, a path under `features/`, a repeat or an over-long list
    with a reason naming the job and entry, and validates a plan without the lists to the same object as today; (b) the setup
    builder, over fixture project folders, makes only the scenarios with something missing (packages not listed, not installed,
    files not present), adds the typecheck scenario only when the command passes, gives no proposal (with a reason) when nothing
    is missing, there is no package.json, or the fixed step file exists with other content, and its proposal passes the
    proposal check; and the fixed step file, run by the red gate in a fixture TypeScript project, fails the "new" checks at a
    Then before the packages and files are there and passes every check after they are added; (c) through the job API with a
    scripted model, a feature whose plan marks job 1 as a setup job gets the server's checks with no proposal, scenario review,
    step-definitions or step-definition-review call, a `setup_checks_used` event, no model feature checks left on the job, the
    feature's saved checks for that job replaced, the fixed step file written in the job's working copy, the red gate passed,
    the checks frozen, and the job on to planning; (d) a non-setup job behaves as today, a setup job with nothing missing takes
    today's path with `setup_checks_not_used`, and a setup job whose server checks fail the red gate goes stuck at once with no
    send-back and no settled label; (e) existing tests' assertions are unchanged; server typecheck and the focused tests pass
    with counts recorded. The loop's next run is the live proof.
158. **AC158** — Run table stage from the stop point (FR160): tests over small fixture run folders show (a) "Stage reached"
    is `jobs` for "Where it stopped: while the jobs were running, ...", `<name>` for "in the <name> stage", `done` for "it did
    not stop early", and today's last-finished stage for any other text or no line, also through the script's command line
    writing the table file; the "Most common stop stage" line counts the same value; (b) existing tests' assertions are
    unchanged; server typecheck and the focused run-table test pass with counts recorded.
159. **AC159** — Job questions answered by the test runner (FR161): runner tests with a stub server show (a) a job waiting
    for answers whose suggested option is not the first gets exactly one answers post choosing that option for each question
    (option 0 where none is suggested), and the run goes on to the job's approval; (b) a repeated read of the same waiting
    round posts nothing more; (c) the runner log and report.md's "Job questions" section name each question and the option
    picked; (d) existing tests' assertions are unchanged (library_step and task_question still fail with today's reason);
    server typecheck and the focused runner tests pass with counts recorded. The loop's next run is the live proof.
160. **AC160** — Clean split start and React config (FR162): job tests with a scripted model show (a) a task whose failed
    attempt leaves uncommitted files and then splits has a clean worktree at the first sub-task's start, and that sub-task's
    red stage does not name those files; (b) an allowed `react-dom` install in a TypeScript project whose `tsconfig.json` has
    no `jsx` and a `lib` without `dom` leaves `jsx` "react-jsx" and `DOM` in `lib`, the task may commit `tsconfig.json`, and a
    `tsconfig_set_for_react` event is recorded; a config already set, another package, or a missing or unparsable file is left
    as is; (c) existing tests' assertions are unchanged; server typecheck and the focused tests pass with counts recorded. The
    loop's next run is the live proof.
161. **AC161** — The fixed check menu for jobs (FR163): tests show (a) over a project made from the TypeScript kit, each first
    menu step's Then fails by assertion before what it checks exists and passes after, each When records rather than throws, the
    fixed step file passes the kit's lint and typecheck with and without FR162's React settings, every menu phrase is defined
    exactly once and every definition is on the menu, and no example matches another entry; (b) the menu proposal check accepts
    valid picks, refuses `new_step`, an off-menu phrase and each bad blank (path with `..`, under `features/`, bad package name,
    a command that is not the project's own) with a reason naming scenario, step and blank, leaves out a clashing project library
    phrase, and records `not_checked` as `check_menu_gaps`; (c) through the job API with a scripted model and `checkMenu` on, a
    TypeScript job's checks are picked, reviewed and approved, the menu file is written, no `step_definitions` or
    `step_definition_review` call is made, the red gate passes, the checks are frozen and committed and the job goes on to
    planning; (d) a "new" check that already passes is relabelled when another fails properly, every "new" check passing is sent
    back, a check failing with a non-assertion error makes the job stuck at once, the locked-check rung is skipped, and a Python
    job or a job with `checkMenu` off behaves as today; (e) existing tests' assertions are unchanged; server typecheck and the
    focused tests pass with counts recorded.
162. **AC162** — Feature checks on the menu, switched on (FR164): tests show (a) through the feature API with a scripted model and
    `checkMenu` on, the plan's checks and the feature checks call allow only menu picks (an off-menu reply is refused and asked
    again), the put-in checks of a menu job hold only menu steps, and a saved off-menu feature check is dropped with
    `feature_check_not_on_menu`; (b) `main()` passes `checkMenu: true`; (c) the dry run (`bun run scripts/e2e-dry-run.ts`) gives
    one pass then the planted fail with the menu on; (d) existing tests' assertions are unchanged; server typecheck and the
    focused tests pass with counts recorded.
163. **AC163** — Page, JSON and function steps (FR165): tests show (a) over a fixture React project, a component file with a
    header, a text input and a submit button rendered by the render steps passes the page Thens for each, and before the file
    exists (or with React missing) each page Then fails by assertion naming the error; a component importing a CSS file renders;
    (b) `I read the page` over an HTML file with a root div passes and fails the same way; (c) the JSON steps pass and fail over
    plain-JSON fixtures and fail by assertion on a file that is not plain JSON; (d) the function steps pass, fail, and report a
    thrown error through `the call failed with a message containing`; (e) the new blanks are checked as FR163 (2); every new
    step keeps FR163 (6)'s lint, typecheck, single-definition and no-clash checks; (f) existing tests' assertions are unchanged;
    server typecheck and the focused tests pass with counts recorded.
164. **AC164** — The fix loop restarts on the menu with the trial job model (FR137, FR163-FR167): a read-only pre-check shows no
    runner or driver running, the real server and `~/.phone-models` untouched, and `~/.phone-models-trial/job-model.json` still
    naming `qwen3.6:35b-a3b` (review model `qwen3.8:27b`); the test server is restarted through the trial wrapper
    (`bash /Users/ryankenny/.phone-models-trial/test-server.sh`) on code holding M63zzq-M63zzv and M63zzn; then the driver is
    started once with `--round 0 --feature e2e-front-end-screen` (5 tries) and `--test-server-cmd "bash
    /Users/ryankenny/.phone-models-trial/test-server.sh"`, and its first run has started and been recorded in the round log. The
    loop's runs are the live proof.
165. **AC165** — Browser-like checks (FR166): tests show (a) over a fixture React form project, `I open the component in`, `I
    type ... into ...` and `I click the button with the text ...` make `the page contains the text` pass with the submitted
    message and `the field ... has the value ...` pass, while before the component exists, with a missing target, or with a
    button that does nothing, each Then fails by assertion naming the recorded error; (b) through the job API with a scripted
    model, a menu job whose approved checks use an open step and whose project lacks happy-dom gets it added as exact dev
    dependencies with an `interaction_deps_added` event and the changed package.json and bun.lock in the checks commit, and a
    failed install makes the job stuck at once; (c) the selector blank is checked by code; every new step keeps FR163 (6)'s lint,
    typecheck, single-definition and no-clash checks; (d) existing tests' assertions are unchanged; server typecheck and the
    focused tests pass with counts recorded.
166. **AC166** — Python check menu (FR167): tests show (a) over a project made from the Python kit, each Python menu Then fails
    by assertion before and passes after, each When records rather than raises, the fixed file passes the kit's pyright and
    ruff, each entry is defined once under its keyword and no example matches another entry; (b) the Python blank rules refuse a
    bad package name, a command that is not the project's own, behave as the command, and a value with a double quote, each
    with a reason naming scenario, step and blank; (c) through the job API with a scripted model and `checkMenu` on, a Python
    job's checks are picked from the Python menu, the file is written, no step_definitions or step_definition_review call is
    made, the red gate passes and the job goes on to planning, and a Python feature's plan checks allow only Python menu picks;
    (d) existing tests' assertions are unchanged; server typecheck and the focused tests pass with counts recorded.
167. **AC167** — Leftover test project cleared before a run (FR168): driver tests with the fake test server show (a) with
    `testProjectsFile` listing the feature's name, the run step's test-server calls are stop, status, `move-aside --project
    <feature>`, start, status, all before the runner starts, and calling the run step twice for the same feature with no fix in
    between moves aside before each runner start when the file lists it; (b) with the file absent, missing or not listing the
    feature, the calls are today's; (c) a failing stop, move-aside or start ends the step not finished with the reason and the
    runner is not started; runner tests with a stub server show (d) a 409 `name_taken` on `POST /v1/projects` gives a FAIL whose
    reason and report.md say the project was left over from an earlier run, while a 401 there keeps today's wording; (e) existing
    tests' assertions are unchanged; server typecheck and the focused tests pass with counts recorded.
168. **AC168** — Blank unit test command runs the project's unit tests (FR169): tests show (a) `planChecks` for a config-only
    task (`files: ["src/index.css"]`) with `unit_test_command` `""` or only spaces gives a `unit` check whose argv is the project's
    unit command (`["bun", "test"]` for a TypeScript project; `uv run` in front of a bare Python tool when the project uses
    `uv run`), never an empty argv; (b) a plan with that task is accepted by plan validation, and `runTaskChecks` over it with a
    passing stub runs the project's unit command and does not record "The unit command is empty."; (c) a non-blank
    `unit_test_command` gives today's argv; (d) existing tests' assertions are unchanged; server typecheck and the focused tests
    pass with counts recorded.
169. **AC169** — A shared scenario runs only on the later task with no file in common (FR170): tests show (a) the new function,
    given task 2 `files: ["index.html"]` and task 3 `files: ["src/main.tsx", "src/App.tsx"]` both naming scenario S, gives task 2
    `scenarios: []` and task 3 `scenarios: ["S"]` and reports S as moved; `planChecks` for that task 2 has no `scenarios` check
    and for task 3 still runs S; (b) two tasks sharing a file and naming S both keep S, and a plan with no shared scenario comes
    back unchanged with nothing moved; (c) an accepted job plan and an accepted split plan with such a pair are saved/used with
    the scenario only on the later task and one `plan_normalised` event, and with no event when nothing moved; (d) existing
    tests' assertions are unchanged; server typecheck and the focused tests pass with counts recorded.
170. **AC170** - JavaScript and TypeScript test file names are test files (FR171): tests show (a) `isTestFile` is true for
    `src/components/X.test.tsx`, `a.spec.tsx`, `a.test.js`, `a.test.jsx`, `a.test.mjs`, `a.test.cjs`, and still for `a.test.ts`,
    `test_a.py`, `a_test.py`, and false for `src/components/X.tsx`, `a.ts`, `a.js`; (b) `validatePlan` with redGreen accepts a
    task with test_file `src/components/X.test.tsx` and unit_test_command `bun test src/components/X.test.tsx` (no "not a test
    file" reason), and still rejects test_file `src/components/X.tsx` with "not a test file" and a hint naming ".test.tsx";
    (c) existing tests' assertions are unchanged; server typecheck and the focused tests pass with counts recorded.
171. **AC171** - Plain web pages can be checked, and the menu gaps are closed (FR172): tests show (a) the TypeScript menu
    has "I open the page {string}" (When, `path`) and "the element {string} has the text {string}" (Then, `selector`, `text`), and
    `usesInteractionSteps` is true for a feature with `When I open the page "src/index.html"`; (b) in a temporary project with
    happy-dom installed, a scenario that opens an HTML page whose module script (TypeScript) adds a submit handler, types into
    the field, clicks submit, and then checks the element `#result` has the typed text and the field has the value "" passes, and
    fails with plain reasons for a missing page, a missing script and nothing opened; a script runs again in a second scenario;
    (c) `checkMenuProposal` accepts `the field "input" has the value ""` and `the element "p#result" has the text "Ada"`, still
    refuses blank `text`; (d) it moves a When step listed under Given (Given still non-empty) into When in order and reports the
    move, and still refuses when a move would empty a group; (e) a job scenario review whose only fail reason cites rule (7)
    against a menu-only interaction scenario passes with one event, and a reason citing another rule still fails;
    (f) existing tests' assertions are unchanged; server typecheck and the focused tests pass with counts recorded.
172. **AC172** - No task is pointed at the placeholder, and a `.tsx` task may change the settings (FR173): tests show (a) a
    pure helper turns a source task with test_file `kit-placeholder.test.ts` and files `["index.html"]` into test_file
    `index.test.ts` with unit_test_command `bun test index.test.ts`, and files `["src/main.tsx"]` into `src/main.test.tsx`,
    leaving config-only tasks and other test files unchanged; (b) with a worktree `tsconfig.json` without `jsx` (or with a lib
    without dom) a task with `src/main.tsx` gets `tsconfig.json` added to its files, and nothing is added when the file is
    missing, unparsable or already set; (c) an accepted job plan and an accepted split through the job API come out with the
    new test file, the matching command and `tsconfig.json`, with one `plan_test_file_set` and one `plan_tsconfig_added`
    event, and no `plan_normalised` event from these changes; (d) existing tests' assertions are unchanged; server typecheck
    and the focused tests pass with counts recorded.
173. **AC173** - A test file that crashes on load is sent back, and missing bun:test names are added (FR174): tests show (a) the
    pure crash helper flags the run's exact bun output (`# Unhandled error between tests`, `ReferenceError: describe is not
    defined`, ` 0 pass`) and a pytest collection `NameError`, and does not flag bun's `Cannot find module`, bun's
    `Export named '...' not found in module`, an ordinary `(fail)` assertion, a `TypeError` inside a test, or pytest's
    `ModuleNotFoundError`; (b) `checkRedStage` on a worktree whose test file calls an undefined name at top level returns
    `ok: false` with the plain reason naming the file and error, while a test importing a missing module still returns `ok: true`;
    (c) the import helper turns `import { test, expect } from 'bun:test';` plus a `describe(` call into an import with `describe`
    added, leaves a file with nothing missing or no named bun:test import unchanged, and `checkRedStage` on such a file rewrites
    it and reports the added names; (d) through the job API a red attempt whose test crashes on load is rejected with
    `check_failed` and no `protected_tests` entry, and a red attempt missing only the `describe` import gets one
    `red_test_imports_added` event and is accepted; (e) existing tests' assertions are unchanged; server typecheck and the focused
    tests pass with counts recorded.
174. **AC174** - A read without line numbers reads from line 1, and only the first sub-task of a split inherits the ladder (FR175):
    tests show (a) `parseWorkerAction` turns `{"action":"read","path":"a"}` into a read of lines 1-400, `{"action":"read","path":"a","start_line":5}`
    into lines 5-404, and `{"action":"read","path":"a","end_line":7}` into lines 1-7, and still rejects a read whose `start_line`
    or `end_line` is present but not an integer; `readRange` with the defaulted range returns a short file whole from `1: ` and a
    file longer than 400 lines stopped at line 400 with the note `(Stopped at line 400 of N; ...)`, an explicit read of lines 1-10 of a longer file ends with `(Stopped at line 10 of N; ...)`, and a read reaching the last line has no note; (b) through the job API a worker read with only `path` is not
    `invalid` and the next request carries the file's lines starting at line 1; (c) through the job API, after a task is split
    into three, sub-task 1's first request still carries the parent's last failure, sub-task 2's first request carries no
    "The previous attempt failed" note, and one failure of sub-task 2 is followed by a `task_retry` event for it, not a
    `task_question`; (d) existing tests' assertions are unchanged apart from the two named in FR175 (3) and read-reply assertions differing only by the FR175 (1) note; server typecheck and the
    focused tests pass with counts recorded.
175. **AC175** - A hand-edited package list gets its lockfile, or the task is sent back; a stale lockfile makes its own job stuck (FR176):
    tests show (a) through the job API with a fake install runner, a task whose worker adds a dependency to `package.json`
    without touching `bun.lock`, with the frozen check failing and the sync writing `bun.lock`, is committed with both
    `package.json` and `bun.lock`, the runner saw `bun install --frozen-lockfile` then `bun install` in the job worktree, and a
    `lockfile_sync` check is recorded; (b) the same with the sync failing commits nothing for that task and records a
    `check_failed` event carrying the install output; (c) a task changing only `package.json`'s `scripts`, or one whose install
    the owner allowed, runs no lockfile command; (d) a job whose branch reaches the end with dependency sections changed and
    `bun.lock` unchanged (e.g. through a non-task commit) and a failing frozen check ends `stuck` with that output, not
    `ready_for_sign_off`; (e) the Python path runs `uv lock --check` then `uv lock` and `uv sync` and commits `uv.lock`;
    (f) existing tests' assertions are unchanged; server typecheck and the focused tests pass with counts recorded.

176. **AC176** - A scenario that names a file its task cannot reach moves to the later task that lists it, or the file is added (FR177):
    tests show (a) the pure helper on run el70k7's plan (task 1 `index.html`, `src/main.tsx`, `tsconfig.json` with both
    scenarios naming `src/App.tsx`; task 2 `src/App.tsx`, `tsconfig.json`, no scenarios) moves both scenarios to task 2 and
    reports both moves; (b) a scenario naming a path no task lists and the worktree lacks gets the path added to its task's
    `files`; (c) a scenario whose paths are all reachable (own task, earlier task, or already in the worktree) leaves the plan
    unchanged with no moves or additions; (d) paths are found in Given, When and Then steps, including library-phrase arguments,
    and words with spaces, `://` or no `/` or extension are not paths; (e) through the job API, an accepted plan like (a) records a
    `plan_normalised` event naming the move and `src/App.tsx`, and task 1 no longer carries the scenarios; a plan like (b) records
    `plan_files_added`; (f) existing tests' assertions are unchanged; server typecheck and the focused tests pass with counts recorded.
177. **AC177** - A red/green source task's missing or invalid test file, and a test command naming no test file, are filled in by the server (FR178):
    tests show (a) the pure fill helper on run eufiln's attempt-1 plan (task 1 `package.json`, `src/App.tsx`, `test_file`
    `kit-placeholder.test.ts`, command `bun test`; task 2 `src/main.tsx`, `test_file` "", command "") gives task 1 the command
    `bun test kit-placeholder.test.ts` with its test file unchanged and task 2 `test_file` `src/main.test.tsx` with command
    `bun test src/main.test.tsx`, and `validatePlan` with `redGreen` accepts the result; (b) a `test_file` that is not a test file
    (`features/steps/ken-menu.steps.ts`) or is outside the project is replaced by the derived name and a command naming the old file
    has that word swapped; a Python task `src/kit/farewell.py` with no `test_file` gets `tests/test_farewell.py`; a command with only
    a runner and flags gets the test file appended; (c) an already-valid task, a config-only task, a task whose command names a
    different test file, a task whose derived name is in its own files, and a task with only test files are left unchanged, and
    the input is not mutated; (d) through the job API, a red/green job given eufiln's attempt-1 reply records `plan_accepted` on the
    first plan call with one `plan_test_file_added` event naming task 2 and `src/main.test.tsx`; the split re-plan path fills the
    same way; a job without the red/green rule is unchanged; (e) the owner-approved change in `server/src/http/jobsPlanRedGreen.test.ts` ('a source task without test_file is re-planned with the reason') now checks that
    the plan is accepted on the first try with `tests/test_farewell.py` filled in and the event recorded; (f) existing tests'
    assertions are otherwise unchanged, `validatePlan` and its tests unchanged; server typecheck and the focused tests pass with
    counts recorded.

178. **AC178** - Saved plan replies are replayed with a score and a no-worse gate (FR179): tests show (a) the fixture set holds
    every saved `plan` / `split` model call from the run folders to date (51 at planning time, count recorded), each with its
    context or a named missing part; (b) the replay test runs with no model, network or real worktree in seconds and prints
    "accepted N of M, K context incomplete" plus the first reason per rejected reply; (c) a reply in the accepted list that is
    made to fail (a test-only broken normaliser) fails the test, and a newly accepted reply does not; (d) the driver adds a run's
    new plan/split replies to the set (tested with a fake run folder); (e) the baseline score is recorded in the milestone's
    Evidence; existing tests' assertions unchanged; server typecheck and focused tests pass with counts recorded.

179. **AC179** - The plan form asks only for goal, files and checks; the server derives the rest (FR180): tests show (a) the plan
    and split schemas and prompt text no longer ask for `unit_test_command` or `test_file`; (b) a reply with only goal, files and
    scenarios is filled (test file, command, settings file, check placement) and accepted, with one event per fill; (c) a reply
    still carrying the old fields is accepted, a usable supplied test file kept, an unusable one replaced; (d) a job without the
    red/green rule gets the project's own unit command; (e) a plan `validatePlan` still rejects is re-planned and goes `stuck`
    after `MAX_PLAN_ATTEMPTS` as today; (f) every changed existing test is listed in the milestone with old and new expect and
    checks fill-and-record, no other assertion changed; (g) the FR179 replay score is recorded before and after, no accepted
    reply lost; server typecheck and focused tests pass with counts recorded.

180. **AC180** - A red test that does not use the task's code, or can never pass, is turned down; wrong-package bun:test imports are moved; a broken runner name is a crash (FR181):
    tests show (a) `checkRedStage` given task files `src/routes/+page.svelte` turns down run faso38's attempt-4 test with the
    "does not use" or "compares fixed values" reason and runs no unit command for it, and a test importing `./+page.svelte`
    (or `../src/greet.ts` for `src/greet.ts`) passes that step; (b) a test whose only check is `expect(false).toBe(true)` or
    `expect(1).toBe(2)` is turned down when files are given, and a test with `expect(greet("a")).toBe("A")` is not; (c)
    `addMissingBunTestImports` moves `expect` from `'expect'`, and `describe`/`it` from `'vitest'` / `'@jest/globals'`, into the
    `bun:test` import (adding one if missing), reports them in `added`, leaves other names in the old import, and leaves today's
    cases byte-for-byte as before; (d) bun output whose only failures are `TypeError: expect is not a function` is a crash at red,
    and `ReferenceError: shout is not defined` is still a valid red; (e) through the job API, a red/green job whose worker writes
    the faso38-style placeholder records a `check_failed` with the new reason and the test is not locked, and a wrong-package
    import is recorded by `red_test_imports_added`; (f) existing tests' assertions are unchanged (made-up answers only, listed);
    server typecheck and the focused tests pass with counts recorded.

181. **AC181** - A red test reading a file the task may not create and that does not exist yet is turned down; a task's goal no longer names another task's files (FR182):
    tests show (a) the helper flags `vite.config.ts` and `src/main.tsx` in run tbjuyo's `package.test.ts` with task files
    `package.json`, `index.html` and an empty project, and flags nothing for the task's own files, an existing file, the test file
    itself, or `react`, `bun:test`, `node:fs` and URLs; inputs are not mutated; (b) `checkRedStage` given those task files turns
    the fixture down with the new reason naming both paths and runs no unit command for it, and accepts it with those two checks
    removed; without `taskFiles` it behaves as today; (c) through the job API, a red/green job whose worker writes such a test
    records `check_failed` with the new reason naming the owning task and the test is not locked; (d) plan derivation removes
    another task's file path from a goal and records the change, leaves a goal naming only its own files byte-for-byte as before,
    and moves no file; (e) existing tests' assertions are unchanged (made-up answers only, listed); the plan replay keeps every
    accepted id; server typecheck and the focused tests pass with counts recorded.
182. **AC182** - A red test with no checks, or whose test body always throws, is turned down before it is locked (FR183):
    tests show (a) the no-checks helper is true for run rbu9pd's `src/main.test.tsx` and for a test with only comments or strings
    mentioning expect, and false for a test with an `expect(` call, an `assert` call, a matcher call, or a throw inside an `if`;
    (b) the always-throws helper names the rbu9pd test, and names nothing for a throw inside an `if`, a `catch`, a loop, or a nested
    arrow function, nor for a throw only in a comment or string; inputs are not mutated; (c) `checkRedStage` given task file
    `src/main.tsx` turns the rbu9pd fixture down with the new reason and runs no unit command for it, and accepts the
    `expect(await import("./main")).toBeDefined()` version as a valid red; without `taskFiles` it behaves as today; (d) through the
    job API, a red/green job whose worker writes such a test records `check_failed` with the new reason and the test is not
    locked; (e) existing tests' assertions are unchanged (made-up answers only, listed); the plan replay keeps every accepted id;
    server typecheck and the focused tests pass with counts recorded.
183. **AC183** - A TypeScript job whose unit test draws a screen gets a simulated page for `bun test` (FR184):
    tests show (a) the preload helper writes the preload file and `[test] preload` into a missing `bunfig.toml`, merges into an
    existing one keeping its other settings and preload entries, changes nothing on a second run, and reports not set with a
    reason for a shape it cannot merge; (b) the needs-a-page helper is true for imports of `@testing-library/react`,
    `react-dom/client` (import, dynamic import and require) and false for the same words in a comment or a plain string, and
    inputs are not mutated; (c) in a fixture Bun TypeScript project whose red test calls `@testing-library/react` `render`,
    after the helper `bun test` no longer fails with `document is not defined`; (d) through the job API, a red/green job whose red
    test imports `@testing-library/react` gets the pinned install and the preload, records `dom_test_preload_set`, and its task
    commit includes `bunfig.toml` and the preload file, while a job whose test does not and a lone `react-dom` install leave
    `bunfig.toml` alone; (e) existing tests' assertions are unchanged (made-up answers only, listed); the plan replay keeps every
    accepted id; server typecheck and the focused tests pass with counts recorded.
184. **AC184** - The red stage's checks no longer turn down a good test because of the server's own package install or a test's title (FR185):
    tests show (a) a test title (`describe`/`it`/`test` first argument) naming a file and a bare file name equal to a task file's
    name are not out-of-task paths, while a read of a missing non-task file (with or without a `/`) is still flagged; run c0sinu's
    test shape gives none; inputs are not mutated; (b) a path that is a task file is never named in the rejection, and an all-task
    list records `out_of_task_checker_fault` instead of turning red down; (c) through the job API, an allowed install in task 1
    followed by a red finish changing only the test file passes the changed-files check and keeps the install, while a worker-changed
    other file is still turned down; (d) existing tests' assertions are unchanged (made-up answers only, listed); the plan replay
    keeps every accepted id; server typecheck and the focused tests pass with counts recorded.
185. **AC185** - Every real red-stage test is replayed through the red stage's content checks with a labelled score and a gate (FR186):
    tests show (a) the collector, on a fake run folder and on the saved runs, writes one fixture per finished red-stage test (count
    recorded) with its test text, task files, test file, task rule, language and runner, file owners and the files that existed,
    or the named missing part; (b) `checkRedStage` and the replay use the same content-check code with an injected file view, and
    the existing red-stage tests pass with assertions unchanged; (c) the replay runs in seconds with no model, network, real
    worktree or run of the replayed test, prints the "red tests: good accepted G of Gt, fake turned down F of Ft, unlabelled
    accepted U of Ut, K context incomplete" line and the first reason per wrong verdict, and names the out-of-scope checks; (d) it
    fails when a good test outside the known-wrong list is turned down or such a fake test is accepted (shown with a test-only
    broken check), the c0sinu good test is labelled good, and the baseline score and known-wrong list are recorded; (e) the driver
    adds a run's new red tests, unlabelled, beside the plan replies (idempotent; a failure is one log line), and the session
    prompts name the folder and the red replay test; (f) existing tests' assertions are unchanged (made-up answers only, listed);
    the plan replay keeps every accepted id; server typecheck and the focused tests pass with counts recorded.
186. **AC186** - A yes-or-no page setting check means what it says (FR187):
    tests show (a) through the TypeScript check-menu step file, `<button disabled="">` passes "disabled" set to "true", "disabled"
    and "" and fails "false", a button without the attribute does the opposite, and a non-boolean attribute (`type`) still needs
    the exact value; (b) checkMenuProposal rewrites a boolean attribute's "true", "" or own-name value to "true", keeps "false",
    turns down any other value with a plain reason, leaves other attributes' values alone, and the menu entry's meaning describes
    boolean attributes; (c) the e2e runner logs a job question's `text` (falling back to `question`); (d) existing tests'
    assertions are unchanged (made-up answers only, listed); the plan replay and red replay keep their scores; server typecheck and
    the focused tests pass with counts recorded.
187. **AC187** - A TypeScript job whose unit test uses jest-dom checks passes the typecheck (FR188):
    tests show (a) the type helper writes the declaration file into a folder the tsconfig includes, adds the path to `include`
    when needed keeping other settings, changes nothing on a second run, and reports not set with a reason for a tsconfig it cannot
    read; (b) the needs-types helper is true for `import "@testing-library/jest-dom"`, `import ... from "@testing-library/jest-dom/matchers"`,
    dynamic import and require, and false for the same words in a comment or plain string, and for a test without them; (c) in a
    fixture project whose test calls `toBeInTheDocument()`, after the helper `tsc --noEmit` has no TS2339 for it (or, offline, the
    stated fallback check); (d) through the job API, a red/green job whose red test imports jest-dom records
    `dom_test_preload_set` naming the file and its task commit includes it, while a job whose test does not gets no file; (e)
    existing tests' assertions are unchanged (made-up answers only, listed); the plan replay and red replay keep their scores;
    server typecheck and the focused tests pass with counts recorded.
188. **AC188** - A red-stage test whose file path climbs above the project is corrected or turned down before it is locked (FR189):
    tests show (a) a root-level test with `resolve(import.meta.dir, '..', 'vite.config.ts')` and that file as a task file comes back
    from the red content check as `resolve(import.meta.dir, 'vite.config.ts')` with the correction listed, while the same test in
    `src/` is unchanged and the same words in a comment or plain string are ignored; (b) a climbing path to a file that is neither a
    task file nor existing is turned down with the plain reason; (c) a red run whose only failures are `ENOENT` outside the
    worktree is not accepted as red, while an in-worktree `ENOENT` still is; (d) through the job API a red/green job whose red test
    climbs gets the corrected test written and locked, and records `red_test_paths_corrected`; (e) existing tests' assertions are
    unchanged (made-up answers only, listed); the red replay and plan replay keep their scores; server typecheck and the focused
    tests pass with counts recorded.
189. **AC189** - A whole-project command scenario is checked on the plan's last task and a scoped package name is not a file path (FR190):
    tests show (a) a plan whose task 1 carries a `bun run build` scenario while `index.html` sits in a later task comes back from the
    accept step with the scenario on the last task only and a `plan_normalised` event "(it runs a whole-project command)", while a
    scenario without a project command is not moved by the rule and the input is not mutated; (b) in split mode the scenario lands
    on the split's last task; (c) `scenarioFilePaths` of a scenario listing `@vitejs/plugin-react` returns no path while real paths are
    still returned, and `placeScenariosWhereTheirFilesAre` adds no package name to a task's files; (d) through the job API, run
    nclx53's plan reply records the move and no `plan_files_added` for the package; (e) existing tests' assertions are unchanged
    (made-up answers only, listed); the plan replay keeps every accepted id and the red replay its score; server typecheck and the
    focused tests pass with counts recorded.
190. **AC190** - A red-stage test naming a task file by its bare name next to the test counts as using it (FR191):
    tests show (a) `testUsesTaskFiles` is true for `src/index.test.ts` reading `path.join(__dirname, 'index.html')` or
    `path.resolve(__dirname, "index.html")` with task file `src/index.html`, false for a bare `'other.html'`, a test title alone does
    not count, and inputs are not mutated; (b) the red content check accepts run vzcoje's attempt-1 test for `src/index.html`; (c) the
    turn-down for only non-importable files says "Read <files> in the test file." while other lists keep today's text; (d) through
    the job API such a red test gets past the red content check; (e) existing tests' assertions are unchanged (made-up answers only,
    listed); the red replay keeps its score and the plan replay every accepted id; server typecheck and the focused tests pass with
    counts recorded.
191. **AC191** - A scenario that checks a file is carried by a task that may edit that file (FR192):
    tests show (a) the new path helper returns `package.json` for the four package.json menu phrases and a bare file name in a menu
    phrase, never a scoped package argument, and `scenarioFilePaths`/`givenFilePaths` are unchanged; (b) a scenario moved by
    `gateSharedScenariosLate` off a task listing a file it checks gets that file added to its new task with a `plan_files_added`
    event, and nothing is added when the new task already lists it or the scenario was not moved; (c) run j39xin's plan reply through
    `acceptPlanReply` leaves "Vite and React dependencies are declared with a dev script" on a task listing `package.json`, and the
    same through the job API; (d) existing tests' assertions are unchanged (made-up answers only, listed); the plan replay keeps every
    accepted id and the red replay its score; server typecheck and the focused tests pass with counts recorded.
192. **AC192** - A hand edit to the package lists re-installs before the next check, react pairs install together, and a split goal names only its own files (FR193):
    tests show (a) with the injected install runner, a worker edit changing package.json's dependency sections records a
    `lockfile_sync` check before the next unit check, a failing sync is the worker's turn result, and a scripts-only edit runs no sync;
    (b) an allowed `react@19.0.0` with `react-dom` listed in package.json installs with `bun add --exact react@19.0.0 react-dom@19.0.0`
    and a `react_pair_installed` event, nothing extra when the partner is not listed, and `installCommand` for one package unchanged;
    (c) run 7j7v7s's split-2 reply through `acceptPlanReply` in split mode is turned down with a reason naming `src/main.tsx`, a split
    whose goals name only their own files is accepted, and plan-mode FR182 (3) removal is unchanged; (d) existing tests' assertions
    are unchanged (made-up answers only, listed); the plan replay keeps every accepted id and the red replay its score; server
    typecheck and the focused tests pass with counts recorded.
193. **AC193** - A red/green plan task that only edits test files is not turned down for having no separate test file (FR194):
    tests show (a) validatePlan with `redGreen: true` accepts a test-only task on existing test files with no `test_file`, still
    rejects a source task with no `test_file`, and still rejects a new test-only task after its code ("cannot fail first");
    (b) run 3eoj75's three plan replies through derive + validate in a hand-built red/green context give no reason naming
    `test_file`, and are accepted where their test files exist; (c) plan derivation, prompts and schemas unchanged; existing tests'
    assertions unchanged (made-up answers only, listed); the plan replay keeps every accepted id and the red replay its score;
    server typecheck and the focused tests pass with counts recorded.
194. **AC194** - A red-stage test naming its task's own file with a "./" path next to it is not turned down as outside the task (FR195):
    tests show (a) with test file `src/App.test.ts` and task files `src/App.css`, `src/App.tsx`, `const cssPath = "./App.css";`,
    `vi.mock('./App.css', () => ({}))` and `mock.module("./App.css", ...)` give no out-of-task paths, while `"./Other.css"` is still
    flagged as `src/Other.css`; (b) the out-of-task decision drops a flagged `App.css` that is a task file next to the test, as a
    checker fault; (c) run q4z53o's red tests t0-a1 and t0-a2 give no out-of-task path; (d) existing tests' assertions unchanged
    (made-up answers only, listed); the red replay gets none wrong outside known-wrong.json and the plan replay keeps every accepted
    id; server typecheck and the focused tests pass with counts recorded.

195. **AC195** - One path tidier is used for every task, plan, scenario and test path (FR196):
    tests show (a) the table-driven `projectPath` test passes for every listed spelling, with not-ok kinds reported, never fixed;
    (b) each listed site uses it (a grep of `server/src` non-test files finds no other `^(\.\/)` strip on task/plan paths) and an edit
    to `./src/a.ts` is allowed for a task listing `src/a.ts`; (c) accepted plans store canonical files with a `plan_paths_tidied`
    event, model-written absolute paths are still turned down as today; (d) run 9hursh's case is accepted (decision, plan reply and
    its three red tests); (e) the plan replay keeps every accepted id and the red replay gets none wrong outside known-wrong.json,
    scores before/after recorded; existing tests' assertions unchanged except the listed owner-OK item; server typecheck and the
    focused tests pass with counts recorded; one resumed run from the latest checkpoint is recorded.
196. **AC196** - The out-of-task check turns a test down only when certain (FR197):
    tests show (a) with `certain_only`, a climbing-out path and a path owned by another task or named in a later job's request turn
    the test down with today's reason text (plus the job bracket); (b) an unowned missing path, a possible non-path literal and a
    task-own name from any base are let through with a `red_out_of_task_warning` event and no worker message; (c) without the option
    every existing behaviour is unchanged; (d) the report lists warnings only when there are any; (e) the red replay with
    `certain_only` turns no good test down and accepts no fake, the q4z53o and 9hursh tests are labelled good, scores before/after
    recorded; existing tests' assertions unchanged; typecheck and focused tests pass; one resumed run from the latest checkpoint is
    recorded.
197. **AC197** - A run can resume from a saved run's stuck task and becomes the next checkpoint (FR198):
    tests show (a) move-aside writes `run.json` and a run id resolves to exactly one snapshot (or none, never by time); (b) restore +
    rewind in a temp home leaves earlier commits intact, the stuck task fresh at its starting commit, a split undone, the feature
    running; (c) the resumed job runs on the current code through the existing resume route and the runner drives the rest as a fresh
    run, writing "Resumed from" in report.md; (d) a stuck point before job 1's tasks, or an unsafe restore, gives a plain line and a
    fresh run; (e) the driver chooses resume vs fresh from `fault_stage`, the checkpoint and the changed files, confirms a resumed pass
    with a fresh run, runs the two replay tests first and stops when either fails; the run table shows "Resumed from"; (f) one real
    resume of run 9hursh restarts job f88d18c6 at task 2 and its outcome is recorded; existing tests' assertions unchanged except the
    listed owner-OK item; typecheck and focused tests pass with counts recorded.
198. **AC198** - A keeps-working-only plan task is folded into a building task, or run as a check only (FR199):
    tests show (a) run 3lrcym's plan-1 reply for job 0255bb28 is accepted as one task carrying all three scenarios, with one
    `plan_normalised` drop event; (b) a plan with no task naming a `new` scenario keeps its keeps-working-only task, and split mode
    never drops a task; (c) `usesRedGreen` is false for a keeps-working-only task when the keeps-working names are given, and
    unchanged without them; (d) a lone keeps-working-only task in a red/green job finishes with `task_check_only_passed`, no red stage
    and no worker turn when its checks pass, and runs the single flow when they fail; (e) existing tests' assertions unchanged
    (made-up answers only, listed); the plan replay keeps every accepted id and the red replay gets none wrong outside
    known-wrong.json; prompts and schemas unchanged; server typecheck and the focused tests pass with counts recorded.
199. **AC199** - A wrong file ending in a red test is corrected, and a test that clashes with the scenarios goes back to red (FR200):
    tests show (a) run xpsbb1's red test for job 920e21e8 through `redContentCheck` with task files `index.html`, `src/styles.css`,
    `src/app.ts` gives reason null, a source containing `src="./src/app.ts"` and one `endingsCorrected` entry; an existing path, a task
    file and a path in a comment are left alone; two candidate task files turn the test down with a plain reason; (b) the red stage
    records a `red_test_paths_corrected` event and a feedback line for an ending correction, with the climbing-path texts unchanged;
    (c) through the job API with the fake model, a protected red test whose unit check fails while the scenarios pass, and passes while
    the scenarios fail, gives one `red_test_scenarios_clash` event, the test unprotected and a fresh red stage before any split or task
    question, and a second clash takes today's path; (d) existing tests' assertions unchanged (made-up answers only, listed); the plan
    replay keeps every accepted id and the red replay gets none wrong outside known-wrong.json; prompts and schemas unchanged; server
    typecheck and the focused tests pass with counts recorded.
200. **AC200** - A locked red test that leaks state between its tests, or that green cannot pass while the worker asks to change it, goes back to red once (FR201):
    tests show (a) the failing-name parser reads bun's `(fail)` lines; (b) run ipthuz's locked test for job 962ab0f9 with the call-70
    `src/App.tsx` is found to have a test that passes alone and fails in the full file; (c) through the job API with the fake model, a
    leaking protected test gives one `red_test_isolation_clash` event, the test unprotected and a fresh red stage before any split or
    task question, without using a ladder attempt, and a second one takes today's path; (d) refused edits to the protected test
    followed by the loop guard give one `red_test_send_back` event and a fresh red stage; (e) existing tests' assertions unchanged
    (made-up answers only, listed); the plan replay keeps every accepted id and the red replay gets none wrong outside
    known-wrong.json; prompts and schemas unchanged; server typecheck and the focused tests pass with counts recorded.
201. **AC201** - Resuming a saved run reads only that run's own feature and jobs (FR202):
    tests show (a) with the run live in a temp test home that also holds another project's stopped feature and job, previewResume says
    the run is resumable at its stuck task; (b) prepareResume then restores and rewinds the run, and the other project's records are
    byte-identical before and after; (c) the same holds with the run in a moved-aside snapshot; (d) two features of the run's own
    project that the run's feature id cannot tell apart still give "fresh" with a line naming the project; (e) existing tests'
    assertions unchanged; server typecheck and the focused tests pass with counts recorded.
202. **AC202** - A red test that uses jest-dom matchers gets them at run time, and `jest` is a bun:test name (FR203):
    tests show (a) the matcher detector finds a matcher call with or without a jest-dom import and ignores comments and strings; (b) the
    set-up writes test/jest-dom.ts, lists it in bunfig.toml after ./test/happydom.ts and writes the types, and leaves an already-set
    worktree unchanged; (c) a red test using `toBeInTheDocument()` with no jest-dom import passes real `bun test` against a minimal App
    after the set-up; (d) a red test calling `jest.spyOn` without an import gets `jest` added to its bun:test import; (e) through the job
    API with the fake model the set-up happens before red, with one jest_dom_matchers_set event and the files in the task commit;
    (f) the only existing assertion changed is redCrash.test.ts:181 (BUN_TEST_NAMES, 10 names to 11 with "jest", owner's OK recorded);
    prompts and schemas unchanged; the plan replay keeps every accepted id and the red replay gets none wrong outside
    known-wrong.json; server typecheck and the focused tests pass with counts recorded.
203. **AC203** - A climbing test path through a folder variable is caught, and a "new" scenario's task may edit every file it checks (FR204):
    tests show (a) a test path built from a top-level `const`/`let`/`var` alias of `import.meta.dir`, `import.meta.dirname` or
    `__dirname` that climbs above the root is corrected when the file is a task file or exists, and gets today's plain reason
    otherwise; a reassigned name is not an alias; (b) run dv17lz's first task 3 red test comes back with all six paths corrected and no
    `..` left; (c) run dv17lz's plan reply through acceptPlanReply gives task 3 `package.json` with one plan_files_added event, and a
    "keeps_working" scenario adds nothing; (d) existing tests' assertions unchanged (made-up answers only, listed); the plan replay keeps
    every accepted id and the red replay gets none wrong outside known-wrong.json; prompts and schemas unchanged; server typecheck and
    the focused tests pass with counts recorded.
204. **AC204** - A step whose work is already done is counted done, an unrendered component's props are turned down, and a forced test goes back to red once (FR205):
    tests show (a) a split job whose first part's commit already passes the second part's checks counts the second part done with one
    task_already_done event, a commit of only its test file, no green worker turn and no task question, and the same job with a failing
    scenario gets today's turn-down; (b) red tests reading .props from an unrendered imported component (inline, bound, createElement)
    are turned down with the plain reason, and rendered components, lower-case elements and reassigned names are left alone; run
    zuagv3's t1-a2 red test is turned down and t1-a1 is unchanged; (c) a forced red test green cannot pass goes back to red once, not
    twice; (d) existing tests' assertions unchanged (made-up answers only, listed); the plan replay keeps every accepted id and the red
    replay gets none wrong outside known-wrong.json; prompts and schemas unchanged; server typecheck and the focused tests pass with
    counts recorded.
205. **AC205** - A unit check that passes on the last allowed turn is saved as a finish, and allowed packages come back after a reset (FR206):
    tests show (a) a red/green job whose last allowed turn is a passing green unit check ends with the task checked and committed and
    one turn_cap_finish event, and the same job with a failing scenario ends with today's turn-cap failure; (b) after a split and after
    a fresh retry, packages allowed and installed earlier in the job are in the manifest and installed before turn 1, with one
    packages_restored event and the prompt line; a repeat add_package for one of them uses no turn; a refused package is not restored;
    (c) existing tests' assertions unchanged (made-up answers only, listed); the plan replay keeps every accepted id and the red replay
    gets none wrong outside known-wrong.json; schemas unchanged and prompts unchanged except the one line; server typecheck and the
    focused tests pass with counts recorded.
206. **AC206** - A React root render read straight away is wrapped in act at red, and the test set-up comes back after a reset (FR207):
    tests show (a) a fresh retry of a green-stage task whose protected test uses a jest-dom matcher has the jest-dom matcher preload
    and the screen preload in place before the first worker turn, and the worker's unit check does not fail with "is not a function";
    (b) a red test with a bare `createRoot(...)` then `root.render(...)` is rewritten to `act(() => { ... })` with `act` imported from
    react once and the correction recorded, one already inside `act(` and one with no `createRoot` are unchanged; run r61via's
    createRoot red test is wrapped; (c) existing tests' assertions unchanged (made-up answers only, listed); the plan replay keeps every
    accepted id and the red replay gets none wrong outside known-wrong.json; prompts and schemas unchanged; server typecheck and the
    focused tests pass with counts recorded.
207. **AC207** - A red-stage finish with no test change is sent back once inside the attempt (FR208):
    tests show (a) a red-stage `finish` with no test edit, followed by an edit and `finish`, passes red in the same attempt with the
    ladder's attempts unchanged, one `red_no_test_change` event and the fixed line in the worker's next request; (b) a second such
    `finish` in one attempt ends the attempt as today; (c) a missing test file gets the same send-back; (d) existing tests' assertions
    unchanged (made-up answers only, listed); the plan replay keeps every accepted id and the red replay gets none wrong outside
    known-wrong.json; prompts and schemas unchanged; server typecheck and the focused tests pass with counts recorded.
208. **AC208** - A Playwright test file is kept out of `bun test` (FR209):
    tests show (a) a worktree with a Playwright spec importing `@playwright/test` and an ordinary unit test: after the server's set-up
    `bun test` runs only the ordinary file and exits 0, bunfig.toml keeps existing preload entries, and one `playwright_specs_ignored`
    event and the fixed feedback line are recorded; (b) a mention only in a comment or string is not ignored; (c) a repeat set-up writes
    nothing and records no event; (d) an unhandled bunfig.toml shape writes nothing and records `playwright_specs_not_ignored`; (e) a
    job-API task whose unit check would fail on the Playwright spec passes; (f) existing tests' assertions unchanged; the plan replay
    keeps every accepted id and the red replay gets none wrong outside known-wrong.json; prompts and schemas unchanged; server typecheck
    and the focused tests pass with counts recorded.
209. **AC209** - Run-together plan file entries, request-named files and Tailwind lint (FR210):
    tests show (a) run 2026-11-11T21-18-17-225Z-ac098s's plan-1 reply is sent back with the run-together reason; (b) an entry made only of known names
    joined is stored as those names with one `plan_paths_split` event; (c) one known name inside a longer name, a file under a folder of
    the same name, and a dotted test file name are not run-together; (d) files named in the job's request that no task lists are added
    to the only task (or the task whose goal names them) with one `plan_files_added` event, folders, dotfiles and package names are not
    added, and split mode adds nothing; (e) a job-API job whose request names a file the plan leaves out ends with that file in the
    task's files; (f) the TypeScript kit's lint passes on `@tailwind` directives; (g) existing tests' assertions unchanged; the plan
    replay keeps every accepted id and the red replay gets none wrong outside known-wrong.json; prompts and schemas unchanged; server
    typecheck and the focused tests pass with counts recorded.
210. **AC210** - Missing imported module corrected or sent back at red; imports matched only to importable task files (FR211):
    tests show (a) run 2026-11-11T23-41-14-309Z-7ucvha's t1-a1 red test (`import("./word_count")`, task file `features/word_count.feature`) is turned down
    under `certain_only` with the reason naming `./word_count`; (b) its t0-a2 test is corrected to `../src/word-counter.ts` when exactly one
    existing file exports `countWords` (one `importsCorrected` entry) and turned down naming both files when two do; (c) `./word_count`
    against a task file `features/word_count.ts`, `./+page.svelte` and `./App` still match, and an import never matches a `.feature`
    task file by stripping its ending, in the out-of-task check and in `testUsesTaskFiles`; (d) a job-API red stage rewrites a
    misnamed import that one committed file exports and records a `red_test_paths_corrected` event; (e) non-specifier literals keep
    FR197's warning; existing tests' assertions unchanged; the 7ucvha red-test fixtures committed and t0-a2, t1-a1 labelled fake; the
    plan replay keeps every accepted id and the red replay gets none wrong outside known-wrong.json; prompts and schemas unchanged;
    server typecheck and the focused tests pass with counts recorded.
211. **AC211** - Import of the task's own new code file corrected first, or sent back naming the right import (FR212):
    tests show (a) run 2026-11-12T01-58-38-164Z-twm6jh's specifiers `"kit-typescript"`, `"@kit-typescript"` (with the package name) and
    `"../index"` are rewritten to `"./index"` for task files `src/index.ts`, `package.json`; (b) with committed `src/countWords.ts`
    exporting `countWords`, the attempt-3 test is rewritten to `./index`, not `./countWords`, and accepted; (c) no rewrite for two
    same-named task code files, an existing file, or a bare package name without the package-name input; (d) an unmatched import gets
    the named send-back reason, and `usesNoTaskFileReason` is unchanged; (e) a job-API red stage rewrites the package-root import and
    records one `red_test_paths_corrected` event; existing tests' assertions unchanged; the twm6jh fixtures committed; the plan replay
    keeps every accepted id and the red replay gets none wrong outside known-wrong.json; prompts and schemas unchanged; server
    typecheck and the focused tests pass with counts recorded.
212. **AC212** - Red-stage per-edit check does not ask for fixes the server makes itself or for the expected missing task file (FR213):
    tests show (a) the in-memory edit-time repair names `describe`, `it`, `expect` for run 2026-11-12T03-16-36-176Z-cm9zin's attempt-2 draft and the
    `"@kit-typescript"` -> `"./index"` rewrite with the package name; (b) the red-stage per-edit check with only handled TS2307/TS2304/
    TS2593 lines is not failed and says what the server handles, an extra unhandled line still fails with only that line, and with no
    red-stage input the output is unchanged; (c) a job-API red stage with the attempt-2 draft gets no "fix it", no error turn, and red
    passes with the same events as today; (d) a green-stage edit with the same TS2307 still fails; existing tests' assertions
    unchanged; the cm9zin fixtures committed; the plan replay keeps every accepted id and the red replay gets none wrong outside
    known-wrong.json; prompts and schemas unchanged; server typecheck and the focused tests pass with counts recorded.
213. **AC213** - The red check turns down a red run when any failing test reads a missing file outside the project, relative paths included (FR214):
    tests show a relative `../x` ENOENT mixed with genuine failures turned down with a reason naming the test and the path; a relative
    path inside the project mixed with genuine failures a valid red; an absolute outside path mixed with genuine failures turned down;
    run 2026-11-12T08-02-22-353Z-vs5mqp's real red output for job 78026487 turned down naming "package.json contains a start script" and
    `../package.json`; a checkRedStage run in a git worktree with a `../` read plus an assertion failure turned down; only the existing
    expect lines the owner's one-off OK names changed, each listed by file:line, old -> new; the vs5mqp fixtures committed; the plan
    replay keeps every accepted id and the red replay gets none wrong outside known-wrong.json; prompts and schemas unchanged; server
    typecheck and the focused tests pass with counts recorded.
214. **AC214** - The feature plan is turned down when a job's request names a file in the harness's own folders, and the call-the-function step allows an empty input (FR215):
    tests show run 2026-11-12T11-29-24-017Z-g48dmq's job list turned down naming job 2 and `features/word-count.feature`; requests naming
    `features/steps/x.steps.ts`, `./features/a.feature`, `node_modules/x/index.js` or `.git/config` turned down; for Python `.venv/` turned down and
    `node_modules/` not; "features" without "/" and `src/features/list.ts` accepted; the folder lists shared with checkBlank; runFeaturePlan
    accepting a clean second plan after a features/ refusal; the call-the-function step with an empty or blank input fitting the menu and
    running; existing tests' assertions unchanged; the plan replay keeps every accepted id and the red replay gets none wrong outside
    known-wrong.json; server typecheck and the focused tests pass with counts recorded.
215. **AC215** - A tests-only follow-on job is turned down at the plan step, and a feature job whose planned checks already pass ends as already done (FR216):
    tests show run 2026-11-12T12-36-19-678Z-572c8x's job list turned down naming job 2 and job 1 with the fold-into reason; the same list
    with job 2's builds_on empty, or job 2 also building something, accepted; validateFeatureReplan turning down a new tests-only job that
    builds on a kept job; runFeaturePlan accepting a clean second plan after the refusal; a feature job whose previous check run shows all
    its planned checks passing ending as already done at the red gate (no send-back, not stuck, outcome "already_done") with the feature
    moving on to the next job or to done; with a failing check or no check run, the send-back as today; existing tests' assertions
    unchanged; the plan replay keeps every accepted id and the red replay gets none wrong outside known-wrong.json; server typecheck and
    the focused tests pass with counts recorded.
216. **AC216** - In a menu job, an objection no rewrite can answer is set aside, and a line-break value is ruled out and refused readably (FR217):
    tests show run 2026-11-12T14-26-47-866Z-smr8pj's review verdict (three reasons, all about the only Given) against two put-in feature checks and one own
    scenario passing the review with one set-aside event and the proposal offered after one review; a reason that quotes a When or Then
    step, does not mention the Given, targets a scenario with more Given steps, comes from a menu with more than one Given, or is marked
    untestable against a feature check is handled as today; a mixed verdict sends back only the remaining reasons; menuProposalSchema's
    args items carry the no-line-break pattern; a line-break value's refusal is one line with the value escaped; existing tests'
    assertions unchanged; the plan replay keeps every accepted id and the red replay gets none wrong outside known-wrong.json; server
    typecheck and the focused tests pass with counts recorded.
217. **AC217** - A test file with no bun:test import gets the import line added, and a split keeps each scenario only where it can pass (FR218):
    tests show run 2026-11-12T15-25-06-342Z-ihrhde's red test getting `import { describe, it, expect } from "bun:test";` (with
    red_test_imports_added, namesAdded holding the names and globalsSupplied empty) and a real tsc --noEmit on it passing; a file with
    one named bun:test import, two named imports, or only a star import is handled as today; a locally declared name is not added; the
    run's split reply leaving sub-task 1 with no scenarios and sub-task 2 with all three, with one plan_scenarios_moved event; plan mode
    unchanged; existing assertions changed only under the owner's 2026-11-12 OK, each listed file:line old -> new; the plan replay keeps
    every accepted id and the red replay gets none wrong outside known-wrong.json; server typecheck and the focused tests pass with counts
    recorded.
218. **AC218** - A reviewer's scenario name with the shown label, quotes or "Scenario:" still finds its scenario, so an objection no rewrite can answer is set aside (FR219):
    tests show an exact name unchanged, `name (new)`, `name (keeps working)`, a quoted name, `Scenario: name (new)` and a different-case
    name mapped to the real name, and an unknown or doubly matching name left unchanged; run 2026-11-12T17-49-02-346Z-kx2of4's review reply (three
    reasons named with "(new)") against its first proposal giving one scenario_review_unanswerable_objection_set_aside event with the real
    names, the review passed and the proposal offered; existing tests' assertions unchanged; the plan replay keeps every accepted id and the
    red replay gets none wrong outside known-wrong.json; server typecheck and the focused tests pass with counts recorded.
219. **AC219** - A check that never failed cannot close a feature job as already done, and a plan whose check already passes before any work is turned down (FR220):
    tests show run 2026-11-12T18-42-25-658Z-7ffwv2's check runs giving no already-done evidence for job 3; a check not passing after
    job 1 and passing after job 2 still giving evidence; with feature checks on, a plan check that already passes on the project's
    commit turning the checks answer down with a reason naming it and the next answer accepted with its base check run stored (not in
    the check runs); existing tests' assertions unchanged; the plan replay keeps every accepted id and the red replay gets none wrong
    outside known-wrong.json; server typecheck and the focused tests pass with counts recorded.
220. **AC220** - The gate decision corpus replays every case and fails on any wrong decision (FR221): the corpus test is in the focused
    suite, prints per-gate counts, fails when one case is altered to the wrong answer, contains at least one case for each known slip
    listed in FR221, and the excluded unsure cases are listed with reasons in a file next to it.
221. **AC221** - The red-stage rules are in one module with one table and nothing changed (FR222): every FR221 case and the existing
    server tests give the same results before and after, with no existing assertion changed and the counts recorded.
222. **AC222** - A wrong locked test can be disputed once and rewritten (FR223): tests show a rule-proven wrong test unlocked and a new
    red test written for the same scenario; a review-model "wrong" verdict unlocking it; a "right" verdict keeping it locked; a second
    dispute on the same task refused; the new test having to fail first and pass the red-stage gate; the worker unable to open a
    dispute or change the locked test; the dispute shown in job events and the e2e run report; the FR221 corpus passes.
223. **AC223** - A task may change another task's file in the same job (FR224): tests show such an edit allowed, a file outside the job
    refused, a task's red test still having to fail first, and an earlier-done task going the already-done path; changed existing
    assertions are only per-task-ownership ones, listed in Evidence; the FR221 corpus passes.
224. **AC224** - A stand-in answers stuck questions in e2e runs (FR225): runner tests show a stand-in choice sent and the run going on,
    the 4th task question ending the run, a helped run reported "FAIL (helped N)" and never counted as a pass, and each helped answer
    listed in the report; the real app's task question behaviour is unchanged.
225. **AC225** - Passed features are re-checked live (FR226): driver tests show, after the 5th built fix, a fresh run of each previously
    passed feature before the loop goes on, a failure there treated as a loop failure, and the round log recording it; the one live
    run of e2e-front-end-screen after FR221-FR225 is recorded in the round log.
226. **AC226** - The planning-time and review-model report exists (FR227): under `.harness/evidence/`, with the per-call time breakdown
    for at least run vs5mqp and the side-by-side verdicts of both review models on the recent word-count scenario reviews.
227. **AC227** - A queued job that cannot start names what holds it, the start check cannot hang, and a fresh e2e run fails at once on a leftover queue holder (FR228):
    tests show a queued job behind an interrupted, a stopped and a package-waiting job of another project, behind an unfinished start
    check and behind a pending feature call each giving its plain `waiting_to_start_because` and one `waiting_to_start` event (a second
    one only when the reason changes), and a job behind a plainly running job showing the field but no event; a never-answering version
    gate (and installed-models listing) making the job stuck with start_refused after the (test-shortened) limit and the next queued job
    starting; a runner fresh run against a test server holding an interrupted job of another project failing before the project is created
    with the reason naming the job, project and state, and an empty queue going on as today; a stall while the job is queued putting its
    reason into the run's reason; existing tests' assertions unchanged; server typecheck and the focused tests pass with counts recorded.
228. **AC228** - A fresh e2e run first moves aside other projects whose jobs hold the test server's queue (FR229):
    a driver test whose test-home jobs folder lists an interrupted job of another project shows the fresh run stopping the test server,
    calling move-aside for that project, starting the server again, logging the "moved aside leftover queue holder" line and then calling
    the runner; a stopped job and a job waiting for a package answer are moved aside the same way, a job in a non-holding state (done,
    queued) and the feature's own project are not added as holders, and a resumed run does no holder clean-up; with no jobs folder set the
    run step's commands are as today; holdsQueue is one exported function shared by runner and driver; existing tests' assertions unchanged;
    server typecheck and the focused tests pass with counts recorded.
229. **AC229** - The fix-loop driver restarts itself on changed code, logs its queue check and retries once after a late clean-up (FR230):
    a loop test whose fingerprint changes before a run step ends with outcome "code-changed" carrying the feature, round and pending
    resume point, sends no alert and does not end the round log, and an unchanged fingerprint (or none) runs as today; a driver test shows
    the fresh copy's command line keeping the other options and naming the same feature, round and resume point, and the fingerprint
    covering e2e-driver.ts and the local files it imports; a fresh run with a jobs folder logs "queue holders in <folder>: none" or the
    holders found, and fails plainly when the folder is not the known test home's jobs folder; a fresh run whose runner fails with "the test
    server was not cleared: job <id> of project <other> ..." moves that project aside and runs once more, returning the second run's result,
    with no second retry and none for a resumed run; existing tests' assertions unchanged; server typecheck and the focused tests pass with
    counts recorded.
230. **AC230** - A resume-point run that falls back to fresh starts on a clear queue, and its not-cleared failure is retried once (FR231):
    a resumeRun test with a run id whose saved point cannot be restored and a test home holding an interrupted job of another project
    moves that project aside before the server starts, logs "moved aside leftover queue holder: <project> (job <id>, <state>)", and the
    fresh run's queue check passes; a run that really resumes moves nothing aside; a driver run with resumeFrom whose first runner call
    reports a fresh fallback ("fresh run: ..." line) that failed with "the test server was not cleared: job <id> of project <other> ..."
    runs move-aside --project <other> and a second runner call without --resume-from whose result is returned; a really resumed run is still
    not retried; the holder scan has one copy shared by runner and driver; existing tests' assertions unchanged; server typecheck and the
    focused tests pass with counts recorded.
231. **AC231** - The scenarios-clash guard reads the worker's own runs and keeps a render-step check (FR232): a replay test of run
    2026-11-14T16-55-37-230Z-1kpuy1 (job 2, task 1) with a locked red test where the worker's own runs show the scenario passing and the unit test failing on one
    unchanged tree, then (worker runs or a green check) the unit test passing and the scenario failing, sends the task back to red inside
    the attempt with one `red_test_scenarios_clash` event and the "scenarios-clash" feedback, before the turn cap; two runs with an edit
    between them do not pair; the half learned before a split is kept when the sub-task's new locked test has the same shape, and dropped
    when it does not; a feature job 1 whose feature answers name React has a rule (7) objection to its render-step feature check set aside
    (one `scenario_review_render_objection_set_aside` event, no send-back), and a send-back rewrite that drops every render step gets the
    sent-back render-step check put back (one `render_check_kept` event); a single job's or a no-framework feature's render-step objection
    takes today's path; existing tests' assertions unchanged; server typecheck and the focused tests pass with counts recorded.
232. **AC232** - A partly-done red goes to green on the failing scenario, and a turn-down names what is missing (FR233): a replay test of run
    2026-11-14T22-01-46-139Z-j98ix8 (job 1 after a split: setup task 1 with no scenarios writes task 2's file without the attribute task 2's
    frozen scenario checks; task 2's red test passes at once) records one `red_partly_done` event, no "passed before any code was written"
    turn-down, locks the test, gives the worker green feedback holding the failing scenario line, and after the worker adds the attribute the
    task commits and the job reaches sign-off; a partly-done case whose already-done check fails at lint, typecheck or unit is turned down as
    today with that first failure line added after the unchanged first line; a red that passes at once with no earlier task's file is turned
    down exactly as today; jobsRedAlreadyDone.test.ts 'M63zzzzi-AC1 (b)' is the only existing test whose assertions change, and
    jobsJobWideFiles.test.ts is unchanged; server typecheck and the focused tests pass with counts recorded.
233. **AC233** - Allowed packages come back after a resume, and a commit cannot leave out a package its code uses (FR234): a replay test of run
    2026-11-15T07-43-52-754Z-dgvikd (job with two tasks; task 2's attempt has an allowed, exit-0 package request whose install wrote the
    manifest but was not committed; the job is stopped and resumed, so the worktree resets while node_modules keeps the package) records one
    `packages_restored` event after `resumed` naming the package, the worker's first prompt after the resume holds the "Already installed for
    this job" line, and the committed package.json lists the package; a resume with no allowed request records no `packages_restored`; a task
    whose changed test file imports a package present in node_modules but missing from package.json is put back from the job's allowed request
    before the commit (manifest and lockfile committed with the task), and with no such request the commit is refused with a check_failed
    naming the package and the file; imports of listed packages, relative paths, `node:`/`bun:` specifiers and built-ins never trip it;
    existing tests' assertions unchanged; server typecheck and the focused tests pass with counts recorded.
234. **AC234** - A class check passes on the same class names in any order (FR235): through cucumber on the TypeScript menu step file, a page
    whose div has `class="flex min-h-screen items-center justify-center"` (run 2026-11-15T09-18-52-186Z-se8wof's shape) passes
    `the page has an element "div" with the attribute "class" set to "min-h-screen flex items-center justify-center"` and the same names with
    extra spaces, and fails with one name missing or one name added; a non-class attribute is still matched exactly and yes-or-no attributes
    behave as FR187 says; the menu entry's meaning text mentions any order for "class"; existing tests' assertions unchanged; server typecheck
    and the focused tests pass with counts recorded.
235. **AC235** - A browser objection to a click-only feature check is set aside, and a test-output check that can never pass is turned down (FR236): a
    replay test of run 2026-11-15T10-36-12-123Z-j390un's job 3 feature check with the reviewer's "requires a browser" reason (untestable) gets one
    `scenario_review_browser_objection_set_aside` event, no `checks_sent_back_untestable` event, and keeps the check; a render-step or file-only
    feature check keeps today's path; checkMenuProposal turns down the run's rewritten scenario (`bun run test`, succeeded, output contains
    "success message") with the plain reason, and accepts the runner's total words ("4 pass", "0 fail") and output contains after a lint or
    typecheck command; existing tests' assertions unchanged; server typecheck and the focused tests pass with counts recorded.
236. **AC236** - A job that only writes the harness's own test scenarios or step definitions is dropped from the plan, and a fix-up that can only look in the harness's folders stops early (FR237): run
    2026-11-15T11-47-58-707Z-ij4d9t's job list through validateFeaturePlan keeps jobs 1 and 2 (`builds_on` [] and [1]) and drops jobs 3 and 4 with
    a plain reason; a "src/App.test.ts" job is kept; an all-matching plan is refused; a re-plan drops only matching new jobs; FR215's path refusal
    is unchanged; runFeaturePlan records the drop under turned_down and asks for checks for two jobs; a fix-up try with only harness-folder
    checks for a job pauses after one try with the plain reason; existing tests' assertions unchanged; server typecheck and the focused tests
    pass with counts recorded.
237. **AC237** - A task that lists its own unit test among its files has it moved into test_file, and a plan turned down only for a missing test_file stops at once (FR238): run
    2026-11-15T15-26-35-483Z-ot6gs3's plan reply (`files: ["src/App.tsx","src/App.test.tsx"]`) through derivePlanFields becomes `files: ["src/App.tsx"]`,
    `test_file: "src/App.test.tsx"`, `unit_test_command: "bun test src/App.test.tsx"` and passes validatePlan; its three plan-replay fixtures are
    accepted; through the route it is accepted with no plan_rejected and one plan_test_file_added; a reply rejected only for "has no test_file"
    goes stuck after one plan call with the plain reason; existing tests' assertions unchanged; server typecheck and the focused tests pass with
    counts recorded.
238. **AC238** - A red test is typechecked before it is locked, a Jest-style message argument is dropped, and a locked test that only fails the green typecheck goes back to red (FR239): run
    2026-11-15T16-47-03-452Z-yf1yca's red test (`toBe(x, "msg")` five times) is corrected and accepted with a real typecheck; a red test with another type
    error of its own is turned down with the typecheck reason and is not locked; a red test whose only typecheck errors are a missing import of a
    task code file passes red; a green finish whose only typecheck failures name the locked test sends it back to red once with no task
    question; existing tests' assertions unchanged; server typecheck and the focused tests pass with counts recorded.
## Constraints

- Runs in **Expo Go** only: current Expo SDK, no custom native modules, no development build.
  Libraries must be Expo Go–compatible (e.g. secure storage and streaming fetch as provided by
  Expo).
- Mac-side code targets **Bun**, matching the neighbouring projects.
- Ollama at `127.0.0.1:11434` is the only model runtime. It exposes no per-model "in use" signal.
- Mac Studio has ~64 GB RAM; installed models are ~14–28 GB each. It is an **M1 Max** (32-core
  GPU, 64 GB; checked 2026-10-01); by default macOS lets the GPU use about 48 GB. Deep research run
  times in the research report were estimated for an M4 Max; expect roughly 1.5× on this Mac
  (estimate, not measured).
- Deep research (FR35) must set `num_ctx` on every Ollama request (Ollama silently truncates at its
  default) and must not change it between calls in a run; the FR21 truncation-only assumption in
  the "large context window" constraint below does not apply to it.
- `qwen3.5:35b-a3b` (about 24 GB) is available from the Ollama library (checked 2026-10-01, Ollama
  0.32.14 installed). Whether Ollama's `format` constraint holds while thinking is on is unverified
  and must be checked before relying on it.
- Tailscale Serve currently maps `/` → harness `127.0.0.1:7787` and `/app` → PWA
  `127.0.0.1:7788`. The new service must not disturb the harness mapping.
- Reuse is encouraged from `phoneToLocalModel`: SSE/stream parsing and resume logic, conversation
  store, error-message mapping, LaunchAgent and Tailscale Serve installers. From the harness:
  the token-file permission refusal. Copied code lives in this repository; neither source repo is
  modified.
- Web search: free and no sign-up only — no payment, no card, no account, no API key. Search
  queries reach public search engines directly (as a browser would), tied to no account.
- The headless browser (e.g. Playwright + Chromium) is a one-time download of a few hundred MB
  and runs only on demand. Python 3.14 is the available Python; `ddgs` compatibility with it is
  unverified (research, 2026-09-29).
- Scraping from one home IP is sometimes blocked by engines; results are best-effort.
- Loaded models run with a large context window (e.g. `nemotron3:33b` at 131 072 tokens, checked
  2026-09-29), so a reply's web material fits without special handling beyond FR21 truncation.
- Markdown rendering must be pure JavaScript and Expo Go–compatible (no native module).
- **The phone talks only to the Mac** (over the tailnet). The app makes no request to any website
  or third-party service; opening a page in Safari on the owner's tap is not the app's traffic.
- Broad-question source diversity and citing by number are best-effort model guidance (FR30); a
  single reply that uses fewer than three sites, or leaves a fact uncited, is not a defect. Turning a
  valid number into a logo (FR31) is deterministic and is not best-effort.
- Coding mode (FR49–FR53) stays within Expo Go and the existing server, bearer token and tailnet
  exposure; it adds no new network exposure.
- The coding model list lives in a Mac-side config file read by the server.
- Branding (FR57–FR59) stays within Expo Go: logos are bundled assets drawn with Expo
  Go–compatible means (e.g. `react-native-svg`, which Expo Go includes, or PNG images); no custom
  fonts are bundled for app text.
- Token counts (FR60–FR61) come from Ollama's own figures on the Mac (`eval_count`,
  `prompt_eval_count`, `/api/ps` `context_length`, Ollama 0.32.14); the phone still talks only to
  the Mac.

- Ken Code jobs (FR62–FR77) run inside the existing server and its bearer token and tailnet
  exposure; the phone still talks only to the Mac and receives no push notifications.
- Python test tools (uv, pytest, pyright, ruff) are not installed on the Mac (checked 2026-10-07;
  Python 3.14.7, Node 26.8.2 and Bun 1.4.0 are). FR64's kits install them once as setup.
- cucumber-js under Bun is unchecked; if it does not run cleanly, scenarios run under Node against
  the Bun-built code.
- Ollama 0.32.14 ignores `format` on its MLX engine; jobs use the default engine (as deep research
  does) and pin the Ollama version (FR77).
- Changing `num_ctx` or other load options between calls makes Ollama reload the model, so a job
  keeps one model and one `num_ctx` throughout (FR77); the review model is loaded with the same
  `num_ctx`, and each swap between the two is a full unload and load (FR82).
- The FR70 allow-list is not a sandbox; a model-written test runs with the owner's account
  permissions.

- Whole features (FR100–FR108) run inside the existing server, bearer token and tailnet exposure,
  on the same one-model-at-a-time Mac. The feature model's speed with thinking on is not measured:
  from the timing study's thinking-off rate (about 11–14 tokens per second for `qwen3.8:27b`), each
  question is estimated at 2–4 minutes, so a feature's questions can take about half an hour.
- The test server (FR134) shares the Mac's one Ollama and memory with the real server: while a
  test run uses the coding model, the owner's chat models are pushed out and chat is slow, as
  during a job. Runs with the real model take about an hour or more each, so a round is hours,
  not minutes.

## Non-Goals

- App Store, TestFlight, or standalone (development/production) builds; own home-screen icon.
- Android.
- Any change to the OpenWeight harness.
- Chatting through OpenCode, or sending OpenCode coding jobs from the phone.
- Downloading, deleting or configuring models. (The FR62 study's one-off pull of two models on the
  Mac, owner-approved 2026-10-07, is not an app feature.)
- More than one model resident at once from phone actions.
- Tier/profile labels.
- Images, voice, and any tool use other than web search and page reading (FR18–FR25), except Ken
  Code jobs (FR62–FR77).
- Hosted or paid search/fetch APIs, including free tiers that need sign-up.
- Integrating OpenCode with the search service (future work; FR25 only keeps it possible).
- Syncing conversations across devices.
- QR-code pairing.
- For deep research (FR34–FR39), deferred: the model starting a run by itself; light / normal /
  thorough presets; a replayable 20-question evaluation set; a reranker or any second resident
  model; PDF reading; a per-sentence entailment check; a headless-browser re-fetch for
  JavaScript-rendered pages.
- For fast deep research (FR41–FR45), deferred (each would need an amendment): search-snippet notes
  when a page cannot be read; merging brief and plan into one call; choosing pages in code instead of
  a model step; markdown-aware quote matching; fewer than two searches per sub-question; the Ollama
  MLX model tag (`qwen3.5:35b-a3b-nvfp4`, `format` ignored on MLX in Ollama 0.32); a global
  `OLLAMA_CONTEXT_LENGTH`; changing the page extractor; running models in parallel
  (`OLLAMA_NUM_PARALLEL` > 1). Replacing the loop with LearningCircuit `local-deep-research`.
- For dated, priced reports (FR46): a server check that a cost question's report contains a money
  figure, with an extra price search and rewrite when it does not (offered, declined 2026-10-03);
  server verification of the model's arithmetic; any change to ordinary web replies' prompts; a
  phone check (Mac runs only).
- For coding mode stage one (FR49–FR53), deferred to later stages: coding jobs that read or change
  code or run commands; OpenCode (not installed on the Mac as of 2026-10-05); choosing project
  folders; working on a separate git branch; the plan → build → review flow; web search or deep
  research in coding chats; choosing the suggested coding model from the app. (Amended
  2026-10-07: code-changing jobs, choosing project folders and separate git branches are now
  FR62–FR77; OpenCode is dropped, not deferred; the full plan → build → review flow stays
  deferred.)
- For FR54–FR56: a setting to choose between looks; any change to chat mode's appearance; a single
  combined conversation list; custom fonts. (Amended 2026-10-07: "any change to chat mode's appearance" is
  superseded by FR59.)
- For FR57–FR61: an own home-screen icon or standalone build; a light/dark setting per mode; a
  whole-conversation running token total; token or cost limits; trimming or summarising a
  conversation when the context window fills; a token count for replies saved before the change.

- For Ken Code jobs (FR62–FR77), deferred (each would need an amendment): whole features through
  the full requirements → architecture → milestones → review flow; the model designing a new
  project's layout; a model reviewer of code (advisory or otherwise; amended 2026-10-13: a model
  review of the checks is now FR78); a model review of task unit tests; a sealed no-network virtual machine;
  merging or pushing from the app; more than one model in a job (amended 2026-10-16: other than
  FR82's review model); more than one job at once;
  languages other than TypeScript and Python; mutation testing; driving the phone app itself as a
  test (e.g. Maestro); web search or deep research inside a job; push notifications; editing
  scenario text directly on the phone (rejecting with a note is the way to change them); the
  writer appealing a review's rejection (dropped 2026-10-16); thinking mode for the review model;
  adding
  projects from the phone (other than FR64's new projects); starter kits by project shape beyond
  FR64's plain kits (see the 2026-10-08 "Starter kits by shape, later" decision).
  A *stuck* screen option to have the locked checks rewritten, or wording that says a check
  itself looks wrong (noted 2026-10-21 after M51zzc job 01; for later).
  (Amended 2026-10-26: whole features are now FR100–FR108, using FR82's review model with
  thinking on for feature planning only; FR78's check reviews keep thinking off.)
- For whole features (FR100–FR108), deferred (each would need an amendment): feature checks that
  block a feature; editing, reordering or deleting jobs in a list on the phone (reject with a
  note instead); more than 6 jobs per feature or more than one feature per project at once;
  jobs of a feature running side by side; merging or pushing a feature from the phone; deleting
  features from the phone; a trial of chained jobs by hand before building (offered, declined
  2026-10-26); work to raise single-job reliability (a separate track).
- For the automatic loop (FR134–FR138), not now: driving the app's screens (in a browser, a
  simulator or on the phone; owner chose direct requests); building fixes without the owner's
  OK; running on the owner's real server; a stand-in model instead of the real one for live
  rounds; more than one test run at a time.

- (2026-11-12, FR221-FR227 round) A fallback plan written by the server when the model keeps writing bad plans (owner rejected
  2026-11-09: "Stop as today"); model fine-tuning (owner 2026-11-07); any automatic switch of the job or review model. The FR225
  stand-in answers only stuck task questions in e2e runs; it does not replace the real job or review models.

## Edge Cases

- Sending while a reply is already in progress: refused with a message.
- Another tool loads a different model behind the phone's back: the app shows the true resident
  model on its next refresh.
- The Mac reboots mid-conversation: the transcript is intact on the phone and the conversation
  continues once the Mac is back (full history is re-sent with each prompt).
- A model referenced in old replies is removed from the Mac: it disappears from the model list;
  old replies keep their model label.
- A load fails (e.g. out of memory): previous model is already unloaded; the app shows nothing
  loaded plus the failure reason.
- Token changed on the Mac: `401` → password screen.
- Search engines block the Mac: `ddgs` returns nothing → headless browser; both fail → "search
  unavailable", the model answers anyway.
- A page contains instructions aimed at the model (prompt injection): the tools are read-only, so
  the worst case is a misleading answer; the source list lets the owner check.
- The model asks to read a local, LAN or tailnet address, or a public URL redirects there:
  refused (FR21).
- The model keeps calling tools: capped at 10 calls per reply.
- The switch is changed mid-reply: applies from the next prompt.
- Swap/unload during a searching reply: FR6 confirmation.
- A follow-up asks about a page read earlier: the model re-reads it (page text is not kept).
- The model writes a link that is not one of the reply's sources, or a truncated URL: plain,
  non-tappable text, no logo (FR27).
- A site has no icon, blocks the Mac's request, or the Mac is unreachable: globe icon; the answer
  is unaffected (FR27).
- The Mac is asked for a logo of a site at a local, LAN or tailnet address, or the icon redirects
  there: refused (FR21 rules), globe icon (FR27).
- A reply is still streaming with half-written markup (e.g. an open `**` or `[text](`): shown
  without error and re-rendered as more text arrives (FR26).
- Two sources share a site: each is its own entry with the same logo (FR28).
- A table row with the wrong number of cells: padded or surplus kept, never shifted; a row missing a
  separator is padded, not re-split, so a value may sit under the next heading (FR29).
- A narrow web question need not read three sites (FR30).
- The model still cites a source in plain words or with a shortened URL despite the guidance: shown
  as plain text with no logo (FR27); nothing repairs it (FR30).
- The model cites a number that no read page has (e.g. `[40]`), or cites in a reply where it read no
  page: the mark stays plain text (FR31).
- A page's own text contains footnotes like `[1]` that the model copies: resolved against this
  reply's numbering like any other mark; a wrong-but-valid number shows the wrong page's logo, which
  is accepted (FR31).
- A reply answered only from search headlines (no page read): no numbered citations and no inline
  logos; its Sources list still shows the search results (FR22, FR31).
- A web answer whose text is a bulleted list, streaming or reopened: full bubble width, all text
  inside the bubble, Sources header and model name below it (FR32).
- Deep research pressed with another model resident: disabled, "Load <model> to use deep research"
  (FR34). The owner unloads the deep-research model mid-run: FR6 confirmation; if confirmed, the run
  ends `partial` or stopped like a Stop with no model (no hang).
- Every search backend is resting or blocked during a run: `failed`, plain sentence (FR36, FR39).
- The model's JSON step is malformed or empty: retried a bounded number of times, then skipped
  (FR35); a write-up that fails entirely ends `partial`/`failed` with the FR33-style note, never empty.
- The report cites a number with no read page, or types a URL: number removed; the server, not the
  model, supplies addresses (FR37).
- A page's text tells the model to do something: it can affect notes and page choice only (FR35).
- The phone is locked for the whole run: the run finishes on the Mac and the reply is there on return
  (FR38).
- A deep research run is in progress and the owner sends a message: refused as a reply in progress.
- A thinking-off step comes back with thinking text anyway (setting ignored): detected from
  `message.thinking`, logged, and treated as that step's result only if its content validates (FR42).
- A plan or write call thinks past its guard: cancelled and re-issued once with thinking off; if
  that also fails, FR35/FR36 skip and write-up rules apply (FR42).
- A page whose passages all score zero: no note call, logged as "no-match"; it keeps its FR37
  number and stays in Sources — the page simply yields no notes. A near-empty or bot-challenge page:
  no note call, logged as "empty"/"blocked", and per FR47 (amended 2026-10-04) it gets no number, is
  not in Sources, and the next unread URL is read in its place as time allows.
- Stop or the deadline while several prefetched reads are in flight: all are cancelled by the one
  signal (FR36, FR44).
- The connection drops several times in one long reply: each outage gets its own 300 s allowance;
  a single outage longer than that ends the reply on the phone with the error line and steps, while
  the Mac keeps running it (FR38, FR45); reopening later shows the saved reply.

- A replacement page is itself a bot-check or near-empty page: also unreadable under FR47; the next
  unread URL is tried as long as the deadline allows; a sub-question whose results run out simply
  ends with fewer pages (FR47).
- Every page a run opens is unreadable: no notes; FR36's `failed` status and plain sentence apply
  (FR47).
- The same site serves a bot check on one page and real content on another: each page is judged on
  its own; the site is not remembered as blocked (FR47).
- An ordinary web reply whose only opened page is unreadable: the model is told it could not be read
  and may search or read again; if it answers from search results alone, FR22's search-result
  sources apply (FR47).
- A note quotes the page with "…" joining two sentences from different paragraphs: kept if both
  pieces appear in order (FR48).
- Flip to coding mode with a chat reply streaming: allowed (no model changes); the reply keeps
  streaming in its chat-mode conversation (FR49).
- The resident model is already a coding model when flipping in: it is recorded as the model to
  restore, so flipping back leaves it loaded (FR52).
- No model on the coding list is installed: coding mode says so and lists nothing (FR50).
- A model outside the coding list is loaded from elsewhere in coding mode: coding chats cannot send
  until a coding model is loaded (FR51).
- Flip back with a coding reply streaming: FR6's warning applies to the swap-back (FR52).
- Flip to coding, then open the models screen, settings or another screen: each shows Coding
  (FR54).
- Flip while a chat is open underneath the models screen: the app stays on the models screen;
  going back lands on the new mode's conversation list, not the open chat; a streaming reply keeps
  streaming in its own conversation (FR49, FR55).
- Coding mode with no coding model resident: the banner says no coding model is loaded (FR56).
- A reply whose stream drops and resumes: the live counter continues from where it was (FR60).
- A reply stopped before any output: count 0; FR61 updates only if the Mac reports the call's
  prompt count.
- The model changes mid-conversation: FR61's size is the context length of the model that produced
  the latest reply.
- A reply that fails with an error: no exact count is saved and FR61 does not change.
- A conversation passing its context window: the figure can exceed 80 % or reach size; it is shown
  as reported, warning-coloured; nothing else changes (non-goal: trimming).

- A job's project folder has uncommitted changes: the job branches from the last commit; the
  uncommitted changes are untouched and not included (FR68).
- A listed project's folder is removed or stops being a git repository: it shows the refusal
  reason and no new job can start on it; a job already using it becomes *stuck* (FR63, FR71).
- The owner asks for something the approved scenarios cannot express (e.g. a pure visual change):
  the model's proposal is rejected with a note, and after 3 rejections the job ends *not agreed*
  (FR66).
- A job waits overnight for a package or question answer: it stays *waiting for you*; chat is
  allowed meanwhile; the queue behind it does not start (FR65, FR73).
- The review model rambles until its reply cap: the reply is cut off at 2 048 tokens, re-asked
  once with the reply-only reminder and a different seed, then counted as a failed review
  (FR78 as amended 2026-10-21).
- A job spends more than 30 minutes in setup, not counting time waiting for the owner: it becomes
  *stuck* with the setup reason and can be thrown away (FR87).
- The owner loads another model while a job waits: allowed; resuming the job reloads the job model
  (FR73).
- Two edits fail to apply on a long file: the file is rewritten whole regardless of length (FR68).
- The job model fails to load (memory, missing): the job does not start and shows the FR3 failure.
- The model claims it finished but checks fail: the task is not committed and FR71 applies (FR69).
- The starter kit's own checks fail on creation (e.g. a tool missing): the project is not added to
  the list and the reason is shown (FR64).
- The model proposes only *keeps working* scenarios: refused by code before review and proposed
  again (FR66).
- A *keeps working* scenario fails at the red gate: it is wrong (or the label is), goes back to the
  model and uses an attempt (FR67, FR80).
- The reviewer rejects three rewrites in a row: the owner sees the last proposal with the
  objection and decides (FR78).
- The reviewer returns an invalid or empty verdict: asked again up to twice, then counted as a
  failed review (FR78).
- The automatic lint fix changes a step file: the fixed file is what is reviewed, proved and locked
  (FR79).
- The 52 GB job model fails to load because something else holds memory: FR3's failure, the job
  does not start (FR81).
- The owner chats after a job: the coding model is still loaded; they load a chat model first or
  chat with the coding model (FR81).
- The review model is not installed: the job does not start and says why (FR82).
- The review model fails to load during a job: counted as a failed review call, re-asked under
  FR78's rule; the job model never stands in as reviewer (FR82).
- The job ends (sign-off, *stuck*, thrown away) while the review model is resident: the server
  loads the job model back so it is the one left loaded (FR81, FR82).
- The owner loads a chat model from the phone while a job is reviewing: FR73's chat-waits rule
  applies unchanged; the job's swaps are the server's, not a phone action (FR3, FR82).

- A job is deleted while its progress pop-up is open on another screen: the pop-up closes and the
  phone says the job is gone (FR93, FR96).
- The Ollama stream breaks off mid-call: the call fails exactly as a failed call does today and the
  live window shows what had arrived; nothing partial is recorded as the reply (FR94).
- The phone opens the pop-up between model calls or before the first one: the live window says in
  words that the AI is not writing right now and what the job is doing (FR94).
- "Delete all dead jobs" with no dead jobs under the filter: it says so and deletes nothing (FR96).
- A deleted job's id is opened from an old link or notification: the phone says the job was
  deleted (FR96).
- A changed file was later removed from the kept branch by a send-back round: the view shows the
  file as on the branch's final commit (FR97).

- The Jobs filter is "All" or a not-ready project: New job is hidden with words saying why, so a
  job can never be asked for without a project (FR99).
- The chosen project stops being ready while the Jobs screen is open: on the next poll New job is
  hidden with the not-ready wording (FR99).

- The feature model says it has enough before asking anything: the feature goes straight to
  planning with no questions (FR102).
- The owner taps "That's enough" with no answers yet: planning starts from the description and
  the code map alone (FR102).
- A feature is asked for while a job is running: the feature's first call waits for the Mac and
  the screen says so (FR101).
- The project's folder gets new commits while a feature runs: the feature branch is unaffected;
  the owner merges by hand at the end (FR104).
- A feature job's sign-off is a send-back round (FR72): the feature waits; only approval moves the
  feature branch (FR104).
- Every remaining job is skipped: the feature is *done* with the jobs approved so far, and its
  screen lists the skipped jobs (FR106, FR108).
- A feature check needs a step no job defined: it stays *not yet runnable* at *done*, shown as such
  (FR107).
- The project stops being ready while a feature is underway: the next job is not made and the
  feature is *paused* with the reason (FR104, FR106).
- The owner's real server starts a job during a test run: both use the one Ollama, the test run
  slows or stalls; the report says the real server was busy, and the diagnosis treats a stall
  then as not an app failure (FR136).
- A fix makes an earlier-passing test feature fail: the end condition needs all three to pass
  on the same commit, so the loop keeps going, within the 5 rounds (FR138).
- The diagnosis finds the failure is the model's answer, not the code: the proposed fix says so
  in plain words and may be a prompt or rule change; the owner decides as for any fix (FR137).
- The owner says no to a proposed fix and gives none: the loop stops there (FR137).
- Every check a job proposes is judged impossible to test: removal leaves nothing, so the job is
  *stuck* with a plain reason naming them, rather than running with no checks (FR139).
- The reviewer wrongly calls a good check impossible: it is removed at once with no rewrite; the
  owner sees it in the removal note and can reject the proposal (FR139).
- A step expression holds a slash meant as "or" whose literal reading also happens to fit the
  feature line exactly: the check reports it unmatched although Cucumber would not match it
  either, so the report is still right (FR140).
- A driver step crashes or runs past its time limit: tried once more, then the loop stops and
  the owner's phone gets the alert (FR141).
- The Mac restarts or loses power mid-loop: the loop is stopped. Committed work and the round log
  are kept; it does not restart by itself (made by Claude while writing).
- The owner's Claude sign-in lapses mid-loop: the step's session says not signed in; the loop
  stops at once and the phone says to sign in again (FR142).
- The Claude plan's usage limit is reached mid-loop: the loop stops at once and the phone says
  out of usage, with the reset time if known; it does not resume by itself (FR142).
- A problem or fix update fails to send: noted in the round log; the loop carries on (FR142).
- A step definition runs a project command with an untyped `require(...)`: the strict typecheck
  rejects it; the request's command-running rule and example now show the typed way (FR143).

## Decisions / Clarifications

- **Replace, not coexist** (human): the Expo app replaces the `phoneToLocalModel` PWA.
- **Every installed model, by real name** (human): reverses the PWA/harness "tier labels only,
  no physical model names" rule for this app.
- **One model resident at a time; load is a swap** (human).
- **Full multi-turn chats with history saved on the phone** (human).
- **New small server talking straight to Ollama** (human), chosen over extending the harness and
  over routing chats through OpenCode. OpenCode was investigated: it cannot load/unload models,
  wraps prompts in a coding-agent system prompt with file-editing tools, and exists here only as
  the harness's pinned 1.18.21 copy whose config points at a proxy on :11435 that is not running.
- **Loaded models stay resident until unloaded** (human).
- **Warn, then let the user choose** on swap/unload when busy or not loaded by this server
  (human).
- **Password pasted once via clipboard, no QR code** (human).
- Stop keeps the partial reply (default chosen by Claude, not asked).
- Thinking shown collapsed (default chosen by Claude, not asked).
- **Web search added** (human, 2026-09-29): reverses the "no tool use" non-goal for web search
  and page reading only.
- **Pay nothing, sign up for nothing** (human): after research
  (`.harness/research/Free web search for local models.md`, 2026-09-29) the human chose Mac-only search
  with no accounts; hosted free tiers (Ollama, Exa, Tavily, etc.) rejected.
- **Backup is a headless real browser** (human), chosen over Exa's keyless endpoint and over
  Wikipedia/small-web indexes.
- **Per-chat switch, off by default; the model decides when to search** (human).
- **The model may read whole pages** (human).
- **OpenCode will join the harness later** (human), so the search service is separate and
  shareable (FR25). This updates the earlier "OpenCode not in the request path" for future work
  only; this app's chats still do not go through OpenCode.
- Defaults chosen by Claude, shown to the human and agreed (2026-09-29): current date given to
  the model; page text not persisted or re-sent; UK/English results; a switch change applies from
  the next prompt; browser started on demand; search service auto-starts, loopback-only, no
  token; searching counts as a reply in progress; per-step time limits; 10 tool calls per reply;
  sources = pages read, else search results.
- **Formatted answers everywhere** (human, 2026-09-30): markdown renders in all answers, not only
  web ones, including already-saved replies.
- **Website's own logo, not a globe icon** (human, 2026-09-30), fetched by the phone directly from
  the site; a third-party logo service (e.g. Google) was rejected. Globe is the fallback only.
- **Logo only for real sources** (human, 2026-09-30): links not matching the reply's saved sources
  are plain non-tappable text.
- **Build before M11** (human, 2026-09-30): FR26–FR28 are the next milestone, ahead of M11.
- Defaults chosen by Claude, shown to the human and agreed (2026-09-30): thinking stays plain
  text; URL matching ignores scheme, `www.` and trailing slash; logos cached on the phone; the
  source list's expanded state is not persisted.
- **The phone talks only to the Mac; the Mac fetches logos** (human, 2026-09-30, later the same
  day): supersedes "fetched by the phone directly from the site" above. Chosen over dropping real
  logos for a globe on every source. Mac-side defaults chosen by Claude and agreed: FR21 safety
  rules apply to icon fetches, image content only, logos cached on the Mac and on the phone, logos
  requested at display time so older saved replies get them. Architecture deviation D-M10c-1
  (phone -> public web) is therefore no longer wanted and must be withdrawn/replaced when the
  architecture and M10c plan are updated.
- Owner phone observation of M10 (2026-09-30, screenshots shown in session): the web switch
  shown on, a web answer ending in a source list, and a source link opening the WSJ archive page
  in Safari. The same screenshots showed raw markdown and one source entry with several sources
  merged into a single link, which FR26–FR28 address.
- **Follow-ups next** (human, 2026-09-30): the owner-reported table and single-site follow-ups
  (recorded under M10c1 in milestones.md) become FR29–FR30, built after M10c2 and before M10d.
- **Wide tables become cards** (human): three or more columns render as one card per row
  ("heading: value" lines); two columns stay a grid. Chosen over sideways scrolling and over only
  fixing alignment.
- **Source diversity by guidance only** (human): clearer instructions to the model; chosen over
  the server checking for a single site and re-prompting (slower, uses the 10-call budget).
- **Pass bar: 3+ sites in at least 2 of 3 broad prompts** (human), chosen over "every time"
  (flaky with a non-deterministic model) and over a 2-site bar.
- **Small review follow-ups left out** (human): the `X-Content-Type-Options: nosniff` header on
  the server's GET /v1/icon, amending D-M10c-2's C12 line in architecture.md, and auto-restarting
  com.harness.search on new code stay recorded as follow-ups, not part of FR29–FR30.
- **Missing-separator rows: line up, accept the gap** (human, 2026-09-30, M10c3 review cycle 1
  Finding 1): when the model leaves out a column divider in a table row, the row is padded to the
  header's width, not re-split. Rows always line up and no text is lost, but a value may sit under
  the wrong heading with a blank last column. Chosen over splitting a short row on a dash or colon
  (a guessing heuristic). FR29, AC23 and M10c3-AC1 amended accordingly.
- Defaults chosen by Claude, shown to the human and agreed (2026-09-30): surplus cells are joined
  into the last column; tables apply to saved replies too; sites compared ignoring `www.`; the
  test uses the owner's usual model.
- **Always link sources, folded into FR30 / M10c4** (human, 2026-09-30, "Fold it into the next
  piece"): the model is told to write every citation as a link with the exact full URL from its
  tool results, table source cells included, so every source gets a logo. Addresses the owner's
  M10c3 AC5 remark "some have logos some don't". Guidance only, as for source diversity: no server
  check or rewrite, no phone change.
- **Link pass bar: 2 of 3 replies with 3+ linked sources and no non-matching links** (human,
  2026-09-30), measured on the same 3 broad prompts as the diversity proof; chosen over all 3
  (flaky) and over 1+ link (does not show every source getting a logo). Proven from the saved reply
  text on the Mac; no extra phone observation (FR27 matching already proven in M10c2) (default chosen
  by Claude, shown to the human and agreed).
- **Cite by number, the app supplies the address** (human, 2026-09-30, resolving the M10c4 BLOCKED
  escalation): in 4 live runs nemotron3:33b cited with `[n]`/`【】` footnotes and mistyped long URLs,
  so the link bar was 0/3 every time. The pages the model reads are now numbered and the app turns
  `[n]` into that page's logo and exact saved URL (FR31). Chosen over dropping the link bar and over
  trying another model. Supersedes, for linking only, "guidance only: no server check or rewrite, no
  phone change" in the "Always link sources" entry above; source diversity stays guidance only. The
  AC24 pass bar is unchanged in shape (2 of 3 replies, 3+ distinct sources shown with a logo, nothing
  that fails to resolve).
- **Only pages the model opened get numbers** (human, 2026-09-30): a logo always means the model
  read that page; search headlines are not numbered; the Sources list contents are unchanged.
  Chosen over numbering every search result shown (a logo could point at an unread page, and the
  Sources list would have to grow).
- Defaults chosen by Claude, shown to the human and agreed (2026-09-30): numbering per reply,
  starting at 1; `[1][3]`, `[1, 3]` and `【n】` understood; the mark is replaced by the logo; unknown
  numbers and marks in old replies stay plain text; half-written marks show as text while streaming;
  numbers saved with the sources so reopen/resume match; FR27 link logos unchanged.
- **Answer layout fix first; logos in place of written "Source: ..." deferred** (human,
  2026-09-30, "Layout fix now, logos later"): FR32 is built next, ahead of M11. The owner's request
  to show a logo instead of the model's written "Source: <name>" text is not a requirement yet: the
  first screenshot showing it (22:13) came from an always-on server still running pre-M10c4 code
  (started 13:32, before M10c4 T4 at 21:11; restarted 22:23), and the retest (22:32) opened no pages,
  so there was nothing to number. After FR32 the owner retries a few questions; only if the model
  still writes "Source: ..." in words for pages it opened is a logo swap planned. Chosen over adding
  the name-to-logo swap now and over firmer "open pages" wording now.
- **Recorded, not yet a requirement** (Claude, 2026-09-30): nothing restarts the always-on server
  (com.harness.server) when server code changes, so a finished milestone can leave the phone on old
  server code, as happened after M10c4. The 22:35 screenshot also showed `[2]`/`[3]`/`[4]` as plain
  text in a "What's happening" card line with an empty "Source:" line, i.e. numbers with no read page
  (2 web steps) in a row missing a cell separator, which is FR29/FR31 behaviour as specified. Owner
  to decide separately whether either needs action.
- **Quiet model is prodded to keep going, search still allowed** (human, 2026-10-01, "Let it keep
  searching"): chosen over one tools-off nudge then a note, and over only showing a note with no
  retry.
- **At most 2 prods, then a tools-off answer round, then a note** (human, 2026-10-01, "Yes, 2
  prods"): bounds a model that keeps going quiet without calling tools, which would otherwise never
  reach the 10-call cap. Chosen over 1 or 3 prods.
- **Prods shown as web steps** (human, 2026-10-01, "Show it as a step"): chosen over a server-only
  hidden prod, so a longer reply explains itself.
- Defaults chosen by Claude, shown to the owner and agreed (2026-10-01): FR33 is web-only;
  whitespace-only content counts as no answer; prods are not saved or re-sent and do not count as
  tool calls; the no-answer note wording and the step labels as written in FR33; the quiet case is
  proven by scripted tests rather than live, with a live regression of ordinary web replies.
- **Deep research started by the owner's button** (human, 2026-10-01): chosen over the model choosing
  a `deep_research` tool (local models under-search, so it would rarely run) and over both.
- **One run length, about 8 minutes** (human, 2026-10-01): chosen over light / normal / thorough
  presets.
- **Fast model only: `qwen3.5:35b-a3b`** (human, 2026-10-01): chosen over running on whatever model
  is loaded. The model is downloaded on the Mac (`ollama pull`) as part of this work; the phone still
  never downloads models (non-goal unchanged).
- **Wrong model: greyed out with a reason, no automatic swap** (human, 2026-10-01).
- **Stop writes a short unfinished report; a second Stop ends with none** (human, 2026-10-01): chosen
  over stopping dead with no report.
- **Proof: automated tests + 3 live questions + phone screenshot; quality opinion recorded, not
  gated** (human, 2026-10-01): chosen over building the 20-question replay set now (deferred).
- Defaults chosen by Claude, shown to the owner and agreed (2026-10-01): the action shows only with
  the web switch on and applies to one message; the model name is a Mac-side setting reported by the
  server; live steps plus an elapsed clock; about a quarter of the budget reserved for writing;
  `complete` / `partial` / `failed` shown on the reply; FR31 numbering and logos reused, unknown
  numbers removed, quotes checked by substring; report saved like any answer, page text and notes not
  saved; circuit breakers (1 h rate-limit, 24 h CAPTCHA) and 24 h caching in the search service,
  applying to ordinary web search too; reranker, PDFs, entailment check, JS-page re-fetch, presets,
  model-started runs and the 20-question set left out.
- **Fast deep research: safe fixes only** (human, 2026-10-02): ranks 0–6 of `reports/Fast local deep
  research redesign.md` become FR41–FR45. Chosen over also adding search-snippet notes and over also
  moving to the MLX model tag; those and the other amendment-needing shortcuts are deferred.
- **Phone liveness fixes for every reply** (human, 2026-10-02): keep-alive, per-outage resume
  allowance and the error line apply to ordinary and switch-off replies too (FR40 amended). Chosen
  over deep-research-only.
- **Live pass bar is the outcome; speeds recorded, not gated** (human, 2026-10-02): AC29/AC32 gate on
  finishing in time with ≥ 3 cited pages; per-call speed figures are evidence only. Chosen over
  gating on routine p50 < 10 s and planning < 40 s.
- **Standing permission to restart com.harness.server for FR41–FR45 work** (human, 2026-10-02):
  the harness may restart the always-on Mac server whenever a live test of this work needs new code.
  Limited to this work.
- **Not replacing the loop with LearningCircuit `local-deep-research`** (human, 2026-10-02, "Okay
  carry on"): it calls the same model through the same Ollama so would not fix the thinking cost; its
  published local-model scores used Serper (a paid search API, against the no-payment constraint);
  it is a separate Python app with its own login, database and SearXNG dependency; and it would
  discard FR35–FR38's built guarantees. Its useful techniques (page excerpts, parallel fetch,
  breadth-first coverage) are in FR43–FR44. A one-hour side-by-side trial was offered and declined.
- Defaults chosen by Claude, shown to the owner (2026-10-02): FR41–FR45 are built before M20; plan
  and write keep thinking under a time guard with a thinking-off fallback, all other steps think
  off; output caps ~200/~800 tokens, routine call cap ~30 s, plan guard ~30 s, write guard ~60 s,
  excerpt ~2–3K tokens, keep-alive every 15 s (all server settings); a time-out with no notes stays
  `failed` with an honest sentence; the heat-pump question joins AC29's live set.
- **Cost questions: look up prices and do the sum** (human, 2026-10-03): FR46(c)(d) — plan must
  search for current unit prices, writer shows usage × price with citations, or says no price was
  found. Chosen over adding a server re-try when no £ figure appears (more time, bigger build) and
  over quoting only page-stated £ figures (would not have fixed the M19h run).
- **Proof: heat pump ×3 plus one other cost question, 3 of 4** (human, 2026-10-03): AC35. Chosen over
  heat pump ×3 only (2 of 3) and over adding an owner phone check.
- **Built next, before M20** (human, 2026-10-03): so M21's final live run includes it.
- **Standing permission to restart com.harness.server extended to FR46 work** (human, 2026-10-03).
- Defaults chosen by Claude, shown to the owner and agreed (2026-10-03): today's date goes to every
  deep research step, not just write; no undated "current"/period claims; deep research only,
  ordinary web replies unchanged; the second live cost question is electric car vs petrol.

- **Unreadable pages are dropped and replaced** (human, 2026-10-04): FR47 — bot-check and near-empty
  pages get no number and are not listed; deep research reads another result in their place as time
  allows. Chosen over dropping without replacement (fewer real sources) and over listing them
  labelled "couldn't read".
- **Same rule for ordinary web replies** (human, 2026-10-04): FR47(b). Chosen over deep research only.
- **Log every dropped note and loosen the quote match** (human, 2026-10-04): FR48. Chosen over
  logging first and deciding later (a second round of decisions) and over removing the quote check
  (reports could cite things a page never said).
- Defaults chosen by Claude, shown to the owner and agreed (2026-10-04): the unreadable test reuses
  FR43's markers and 40-word minimum; no extra search just to find a replacement; unreadable pages
  are not cached; FR43 "no-match" pages stay listed; proof is the owner's WWII question plus the four
  AC29 questions on the Mac, each meeting AC29's bar with no unreadable page in Sources; no phone
  change or phone screenshot. Restarting com.harness.server for AC37 is not yet covered by a standing
  permission: ask the owner before restarting.
- **Coding harness, staged** (human, 2026-10-05): long-term a full plan → build → review harness like
  the one used on this project; stage one is only the mode switch, coding screen and coding model
  (FR49–FR53).
- **Pick the coding model from a list** (human, 2026-10-05): FR50. Chosen over loading a set model
  automatically on the flip and over leaving loading to the models screen. `qwen3-coder:30b` is the
  suggested one (chosen over `devstral:24b` and over an in-app setting).
- **Chat with the coding model in stage one** (human, 2026-10-05): FR51. Chosen over a status-only
  screen.
- **Flip back reloads the earlier chat model** (human, 2026-10-05): FR52. Chosen over leaving the
  coding model loaded.
- **For later stages** (human, 2026-10-05): coding jobs run by OpenCode with local models (chosen over
  Claude Code and over a home-built coding loop); confined to project folders the owner chooses, on
  a separate git branch (chosen over a sandboxed VM and over anywhere on the Mac); a running coding
  job makes chat wait (chosen over chat interrupting the job). These supersede the Non-Goal "sending
  OpenCode coding jobs from the phone" for future stages only.
- Defaults chosen by Claude, shown to the owner and agreed (2026-10-05): the coding list is a Mac-side
  config of `qwen3-coder:30b` and `devstral:24b`; no web search or deep research in coding chats;
  flip-back with nothing recorded or the model gone leaves the resident model and says so; the mode
  is remembered across app restarts.
- **Fix the switch before the phone proof** (human, 2026-10-05): FR54, found in M28 (AC39 step 2
  failed). Chosen over leaving it; the M28 phone proof is redone from the start after the fix,
  asking before restarting com.harness.server.
- **Land on the conversation list after a flip** (human, 2026-10-05): FR55. The owner first chose
  staying on the models screen, then changed to the conversation list with a clear coding marker.
  SUPERSEDED 2026-10-06 by the decision below.
- **Stay on the models screen after a flip, both directions** (human, 2026-10-06): FR55 amended.
  During the M28 attempt-2 phone proof (step 2) the owner said, verbatim: "User interface seems
  wrong going to models clicking coding and the it jumping to conversations I've decided I want to
  stay on the models page". Asked, the owner chose staying on Models for the flip back to Chat too
  (over jumping to the chat list), and Back from Models after a flip landing on the entered mode's
  conversation list (over returning to the previous screen). This is the owner's final choice after
  going Models → conversation list (2026-10-05) → Models; do not re-ask. M28's phone proof restarts
  from the start after the fix, asking before any com.harness.server restart.
- **Separate lists, marked** (human, 2026-10-05): FR56. Chosen over one combined list with coding
  conversations tagged.
- **Modern terminal look** (human, 2026-10-05): FR56. Chosen from mockups (published privately at
  https://claude.ai/artifact/5uArJSSHffoiBovzt6roEd; copy at
  `.harness/design/coding-mode-terminal-mockups.html`, variation 3) over green-screen, amber-screen
  and boxed-text-app terminal styles, and earlier over neon-dark and subtle-dark looks.
- **Direction D branding** (human, 2026-10-07): FR57–FR59. Chosen from four directions on the
  private canvas https://claude.ai/artifact/NBoMCtqAoFL9J9mWpGCRk8 (copy of the chosen board at
  `.harness/design/ken-brand-direction-d.dc.html`). The owner asked for "3s colour scheme and themes
  with 2s logos but matched to colour" (direction C's teal palette and screens, direction B's
  chevron-K logos recoloured), then said "D looks great". Supersedes FR56's "chat mode's
  appearance does not change" and its GitHub-dark colours; FR56's monospace font, banner and "code"
  tag stand.
- **Logo inside the app only** (human, 2026-10-07): chosen over a standalone build with its own
  home-screen icon (needs an Apple developer account and a larger change). The Expo Go constraint
  stands.
- **Switch reads "Ken-GPT | Ken Code"** (human, 2026-10-07): chosen over keeping "Chat | Coding".
- **Two counts: this reply live, and the context window as used / size** (human, 2026-10-07):
  FR60–FR61. The owner said verbatim: "I want two one of the reply and one for the total tokens
  used out of the context window, ie 2000/144000". A whole-conversation running total was offered
  and not chosen.
- **Made by Claude when agreeing FR57–FR61, accepted by the owner ("Yes", 2026-10-07):** danger
  colours (no red in D) are a red suited to each palette; deep research's live counter covers every
  model call in the run and a research reply does not change the FR61 figure; FR61 turns amber at
  80 % of the window; the live count is an estimate until the Mac's exact count replaces it.

- **Code mode from the report, not OpenCode** (human, 2026-10-07): FR62–FR77. Chosen over improving
  deep research and over a separate research tool off the phone. The server runs each job as fixed
  steps with the model making small schema-checked decisions, per `reports/Local model coding
  harness design.md`. **Supersedes** the 2026-10-05 "For later stages" choice of coding jobs run by
  OpenCode; OpenCode is dropped from the plan, not deferred.
- **Time it first, then decide** (human, 2026-10-07): FR62. Chosen over assuming an overnight queue
  and over assuming live use. The owner picks queue mode and model from the study's results.
- **Download the two newer models for the study** (human, 2026-10-07): Qwen3.6-35B-A3B and
  Qwen3-Coder-Next. Chosen over timing only installed models. A one-off pull on the Mac for FR62;
  the Non-Goal "downloading models" still applies to the app.
- **Add an uncensored Qwen3.6 to the study and to chat** (human, 2026-10-08: "Let's pull the
  huihui_ai one and add to the speed tests and as an option for chat"): FR62. A seventh candidate,
  `huihui_ai/Qwen3.6-abliterated:27b` (a community build of Qwen3.6 27B with refusals removed, not
  published by Qwen; 27b chosen by Claude to match the installed `qwen3.6:27b`). Pulled once on the
  Mac after the six-candidate run, so its download does not disturb their timings. Chat lists every
  installed Ollama model, so being installed is what makes it a chat option; no code change. The
  Non-Goal "downloading models" still applies to the app.
- **How jobs run, from the timing study** (human, 2026-10-08, answers "Start straight away
  (Recommended)", "qwen3.6 35B (newer)", "Yes to all (Recommended)"; question and answer verbatim in
  `.harness/evidence/M35-owner-question.md`): FR62 (a)-(c). (a) An approved job starts at once
  (chosen over running on the owner's word). (b) The job model is `qwen3.6:35b-a3b` at a fixed
  `num_ctx` of 32768 (chosen over the recommended `qwen3.5:35b-a3b` and over `qwen3-coder:30b`;
  about 13.5 min for a typical job in `reports/Ken Code timing study.md`). (c) Per task at most 12
  turns and 8 minutes wall clock, at most 5 attempts; at most 60 minutes per job.
- **Jobs get their own server component** (human, 2026-10-08, answer "Its own separate part
  (Recommended)"): FR63-FR77. Listed projects, starter kits, job worktrees, running approved
  commands and the job lifecycle live in a new server component that reuses the existing model
  connection, rather than inside chat. A Material architecture deviation, agreed by the owner; M36
  records it under Deviations in `.harness/architecture.md`.
- **Starter kits by shape, later** (human, 2026-10-08, answer "Okay"): FR64 stays as agreed, with
  one plain kit per language. Deferred, needing an amendment once real jobs show which shapes are
  used: further kits chosen as a whole *shape* rather than per-part yes/no questions (language ×
  front end × API × database would be 16 kits, each required to pass its own checks on creation,
  and some combinations are incoherent, e.g. a Python front end means two languages against FR63's
  one-language command set). Candidate shapes: Web API (TypeScript, Python); Web API + SQLite
  database (TypeScript, Python); Web app with page + API + database (TypeScript only). Rationale
  for having them at all: wiring a framework or database from scratch is not a small, clear change
  and does not fit the 12-turn task limit, whereas adding to a pre-wired, tested layer does.
- **Existing and new projects** (human, 2026-10-07): FR63–FR64. Chosen over this app's code only and
  over picked existing projects only. New projects start from a fixed starter kit (chosen over the
  model designing them).
- **TypeScript and Python** (human, 2026-10-07): FR63–FR64. Chosen over TypeScript only and over the
  model designing new projects.
- **Small, clear changes first** (human, 2026-10-07): chosen over whole features through the full
  process and over agreeing the full process now while building small changes first.
- **Approved commands only** (human, 2026-10-07): FR70, on a separate worktree and branch, never
  pushing or merging. Chosen over a sealed no-network box and over the list now with the box later.
  The owner accepts that a model-written test runs with their permissions.
- **Plain Given/When/Then checks from the first version** (human, 2026-10-07): FR66–FR67. Chosen
  over ordinary model-written tests with plain sentences later.
- **Chat waits, job keeps going** (human, 2026-10-07): FR73, matching the 2026-10-05 choice. Chosen
  over chat pausing the job and over jobs running only on the owner's word (the latter remains
  available as FR62's queue mode if the study points that way).
- **Left on its own branch after sign-off** (human, 2026-10-07): FR72. Chosen over merging on the
  Mac and over pushing for review.
- **Ask on the phone for each package** (human, 2026-10-07): FR70. Chosen over never adding packages
  and over allowing them automatically.
- **Up to 3 questions, then the checks** (human, 2026-10-07): FR66. Chosen over going straight to the
  checks.
- Defaults chosen by Claude, shown to the owner and agreed ("Agreed, write it", 2026-10-07):
  projects are listed in a Mac config file, not added from the phone; approved jobs queue and run
  one after another; no push notifications (Expo Go would route them through an outside service);
  a restart marks a running job *interrupted* for the owner to resume or throw away; sign-off
  offers approve, send back with a note (at most twice) or throw away, with a read-only diff; the
  requirements are written on branch `requirements/ken-code-jobs`, made from
  `m33-live-iphone-proof` (M25–M33 are not yet merged to `main`) with the research report
  cherry-picked onto it.
- Made by Claude while writing FR62–FR77, not separately asked (minor, may be revisited at the
  timing decision): the candidate list excludes `devstral:24b` and `nemotron3:33b`; at most 2 files
  per task; 3 proposal rejections end a job; 2 step-definition retries; default attempt cap 5 per
  task; 95/100 valid decisions as the version-change bar; AC49's bar of 3 of 5 possible jobs; a job
  *waiting for you* does not block chat; projects root `~/Projects/ken-code`.
- **Review the checks, tidy them and switch to the coder model, after run 5** (human, 2026-10-13):
  FR78–FR81, amending FR66, FR67, FR68, FR71 and the job Non-Goals. Run 5 reached *ready for
  sign-off* on 0 of 5 possible jobs; every failure came from bad model-written checks, then locked
  (01 code in a step; 02 a check correct code could not pass; 04 a locked step file with a lint
  error and a scenario about pytest; 05 a scenario for existing behaviour required to fail; 06 steps
  out of order and an unused import). Owner's answers: review **twice** — before the owner sees the
  scenarios and again after step definitions (chosen over once at the end); after 3 failed
  rewrites **show the owner with the reviewer's objection** (chosen over ending *not agreed*); the
  model **labels each scenario *new* or *keeps working*** and only *new* ones must fail first
  (chosen over allowing any to pass so long as one fails); after a job **the coding model stays
  loaded** (chosen over reloading the previous chat model). The job model becomes
  `qwen3-coder-next:latest`, superseding 2026-10-08 (b)'s `qwen3.6:35b-a3b`; the study's
  "not worth the risk" on memory (52.3 GB) is accepted by the owner. Made by Claude, shown to the
  owner and agreed ("Yes", 2026-10-13): same model for the reviewer, fresh context; 4 step-definition
  attempts shared across lint/typecheck, review and red gate (was 3); review rewrites do not count
  as owner rejections; thinking off everywhere and FR71's thinking retry replaced by a
  fresh-conversation retry; caps unchanged; task unit tests keep the fail-first rule and are not
  reviewed; proof by AC51 (run 5 fixtures) and AC52 (run 6).

- **Fix the check reviews and re-run AC51's proof** (human, 2026-10-15), after the first AC51 live
  run (M51s, 2026-10-14, `qwen3-coder-next:latest`) caught run 5's bad checks but also failed
  known-good ones: the scenario review failed good proposals whose new steps were not in the step
  library (jobs 02, 03, 05), the step-definition review failed good job 02 for calling code the
  approved change adds, two bad step-definition sets passed the step-definition review (job 06
  attempt 2, job 02 attempt 3), and the same job 05 proposal failed twice then passed. Owner's
  answers: fix the review instructions and re-run the proof (chosen over accepting the reviews as
  they are); **the same answer every time** — reviews at temperature 0 and a fixed seed (chosen
  over asking twice with either no winning, and over leaving it); **all twelve sets right in one
  run, with one retry** before it comes back to the owner (chosen over retrying without asking,
  and over allowing one miss each way); a bad set is caught only when **rejected for its actual
  fault** (chosen over any rejection counting); the Mac's job-model file **stays on
  `qwen3-coder-next:latest`** (chosen over switching back until the re-run). Amends FR78 and AC51.
  The re-run needs a fresh owner OK for the Mac time (about 10 minutes).

- **A separate review model, and the step-definition review sees existing step files** (human,
  2026-10-16), after M51w (AC51's second and final live run, `qwen3-coder-next:latest` as reviewer)
  got about 7 of 12 sets right and went BLOCKED back to the owner. Owner's trials on branch
  `trial-thinking-checkers` (evidence `.harness/evidence/M51w-trial/` and
  `.harness/evidence/review-bench/`, 53 captured review requests: 12 AC51 sets as tuning, 14
  held-out sets): coder 69% (77% with existing step files shown); `qwen3.8:27b` think-off 90%,
  96% with existing step files shown (26/26 tuning, 24/26 held-out; both held-out misses are
  step-definition verdicts on bad sets the scenario review already stops); thinking on was hours
  slower with no gain; `qwen3.6:35b-a3b` looped; `nemotron3:33b` rejected everything. Swap timing:
  review model loads in 7–16 s, job model reloads in 19–45 s, and Ollama evicts the keep-forever job
  model on demand. Shown to the owner and agreed ("Yes, write it up"): FR82 (separate review model,
  thinking off, same config file, swap per review, swap time outside the job budget, no fallback to
  the job model, job refused if the review model is missing, job model left loaded at the end);
  FR83 (show existing step-definition files — a real defect, worth fixing whatever the model);
  the writer appealing a rejection is dropped. Owner's answer on proof: **one live AC51 run, no
  retry** (chosen over one retry, and over trusting the offline bench and going straight to run 6);
  the bar is unchanged. Amends FR77, FR78, FR81, AC51, AC52, the job Non-Goals and Constraints;
  adds FR82, FR83, AC53. Made by Claude, not separately asked: the review model's `num_ctx` matches
  the job's; FR77's Ollama version check covers it; FR83 sends all pre-job step-definition files
  (toy projects are small). The live run needs a fresh owner OK for the Mac time (about 15 minutes).
- **After run 8: replace library steps with the owner's OK; job 02 alone first** (human,
  2026-10-18). Run 8 (owner-stopped, 0 of 3 finished possible jobs; diagnosis
  `.harness/evidence/M51/run8-diagnosis/diagnosis.md`): 01 and 04 stuck on plan shape, 02 stuck
  because a frozen library `Then` reads state private to the library step file that a new `When`
  cannot set, and FR67 forbade changing it. Owner's escalation answer (verbatim): "Fix ours change
  a rule and then I’d like to run test one that should pass and log and monitor this run closely
  using Claude, we will focus on getting this one working before moving onto the full suite to
  save time". Rule fix (asked: fix the kits / let the AI replace old steps / steer around it):
  "Ai can replace old steps but needs human approval to do to" → FR84. When asked (asked: when the
  AI needs it / up front with the test plan): "When the AI needs it (Recommended)". Which job
  (asked: 05 / 01 / 02): "Job 02, the title one". Retries (asked: ask before each / up to 3 then ask
  / watch only): "Up to 3 tries, then ask" → AC56. Full write-up shown and agreed ("Yes, write it
  up (Recommended)"). Fixes read as within FR66/FR68 with no amendment (diagnosis a-1, a-2, b-A1)
  → AC55. Amends FR67 and the M51 "not repeated" rule for AC56's tries only; adds FR84, AC54-AC56.
  Made by Claude, not separately asked: asking uses no FR67 attempt; at most 2 requests per job;
  15 minutes with no new job event counts as stuck for early stop; starter kits unchanged; full
  model request bodies recorded for the AC56 run (the diagnosis found them missing). Each AC56
  try and the next six-job run still need the owner's OK as stated in AC56.
- **After run 9: fix job 06's proposal dead end, job 06 alone, then all six, before M52** (human,
  2026-10-19). Run 9 job 06 (`06-py-greet-default`, job 28279a06) ended *stuck* at scenario
  proposal in 86 s, 6 model calls ("The model gave no usable scenario proposal in 3 attempts").
  Offline diagnosis from the run-9 record (Claude, no model call): proposal 1 passed the check;
  FR78(A)'s review (qwen3.8:27b) failed it and suggested `Then the greeting is 'Hello, friend!'`
  word for word, which is the library Then `the greeting is "{expected}"`; the reworded proposal
  marked that Then *new*, so M51zj's check sent it back 3 times. Ours: (1) the reviewer is not
  told the library-match rule and suggested forbidden wording; (2) each retry repeated that review
  advice beside the check's opposite instruction, and the check's reason also offered "use the
  library step", a dead end after a new `When`; (3) attempts 2 and 3 sent byte-identical requests
  (no sampling change), so the model returned the same reply. Jobs 04/05 passed by wording the new
  Then differently. Owner's answers (asked in plain words): fix (asked: all three of ours / also
  let code reword the step itself / only the identical-retry fix): "Fix all three of ours
  (Recommended)" → AC57; order (asked: before / after the iPhone test): "Before the iPhone test
  (Recommended)" → AC58 and AC59 come before M52; six-job re-run (asked: no, job 06 alone is
  enough / yes, re-run all six): "Yes, re-run all six" → AC59. Full write-up shown and agreed
  ("Yes, write it up (Recommended)"). Fixes read as within FR66/FR78 with no FR amendment (as
  AC55). Made by Claude, not separately asked: AC58 copies AC56's terms (up to 3 tries under one
  OK, 15-minute no-event early stop); AC59 keeps AC52's bar and does not require job 06 to pass;
  FR66's 3 proposal attempts unchanged. AC58's tries and AC59's run each need the owner's OK.
- **AC58 try 1: whitespace-only edits to existing tests are not protected-file changes** (human,
  2026-10-19). Try 1 (job 26136ab9, branch tip fe4fe38 in m51-py) reached *ready for sign-off*
  with every final check exiting 0, but its task-2 commit rewrote the starter kit's
  `tests/test_greet.py` with the assertion line identical and the final newline dropped. FR67
  protects only tests the job adds and the server obeyed it (`protected_tests` []); the
  branch-check script treats every test file as protected, so it reported FROZEN-CHANGE (BLOCKED
  e2be99d). Owner chose option 2 (escalation): the branch checker accepts edits to existing tests
  that don't change what they check, for the job-06 retry and the six-job re-run. Asked in plain
  words: how loose (spacing only / spacing, comments and layout): "Spacing only (Recommended)" →
  AC60; try 1 (re-check try 1's saved work and count it / run job 06 again): "Run job 06 again" →
  AC58 amended, try 2 of 3 next. Full write-up shown and agreed ("Yes, save it (Recommended)").
  Made by Claude, not separately asked: leading indentation is never "spacing" (it changes Python
  meaning); a path in the job's `protected_tests` stays strict even for whitespace; whitespace
  edits combined with added tests are TEST-ADD; the allowed edit is reported on its own line; no
  server change (FR67/FR69 unchanged); earlier runs are not re-scored.

- **Fix the keyboard and the top menu before the phone test** (human, 2026-10-19), during M52's
  phone session the owner reported: "When I press project name the keyboard comes up and covers
  the menu and the bottom. Also the menu at the top goes off the screen probably needs to be a
  burger menu with all of the items on a drop down menu". Asked in plain words: fix first or work
  around now: "Fix first, then test" → FR85, FR86, AC61, M52 paused. Menu on the chat list only or
  both screens: "Both screens (Recommended)". Keyboard fix on Projects only or also New job: "Fix
  both (Recommended)". Proof: separate phone check or inside the phone test: "Inside the phone test
  (Recommended)" → AC50 amended. Full write-up shown and agreed ("Yes, save it (Recommended)").
  Made by Claude, not separately asked: menu items per screen are exactly today's links; tapping
  outside closes the menu; the brand title is unchanged; Settings/Setup's existing keyboard pattern
  is reused; no server change.

- **After M51zs: job 01's step wording, fix it, job 01 alone, then all six, before M52** (human,
  2026-10-20). Diagnosis (`.harness/evidence/M51zs/records/01-ts-farewell.json`): the approved
  new step `I call farewell("Ken")` contains parentheses, which Cucumber Expressions read as
  optional text. The model's step definitions never escaped them in 4 attempts (it alternated
  between the literal `I call farewell(\"Ken\")`, which leaves the step undefined in the dry run,
  and `I call farewell({string})` / `I call farewell("{string}")`, which fail to load with "An
  optional may not contain a parameter type"), although cucumber's snippet showed
  `I call farewell\\({string})`. FR78's scenario review passed the wording. Run 9's job 01 passed
  only because its step was `I call farewell with "Ken"`. Not a regression. Asked in plain words:
  fix (block early / block early + step-writer hint / hint only): "Block it early (Recommended)"
  → AC62; after job 01 passes (straight to the iPhone test / re-run all six first): "Re-run all six
  first" → AC64. Full write-up shown and agreed ("Yes, save it (Recommended)"). Made by Claude,
  not separately asked: the refused characters are `( ) { } / \` in new steps only, for both
  kits; double quotes stay allowed; the fix is within FR66 (no FR amendment, as AC55/AC57); AC63
  copies AC56/AC58's terms; AC64 copies AC59's terms and does not require job 01 to pass.

- **M51zw: the old job-06 replay test meets the new bracket rule** (human, 2026-10-20). M51zw T1
  made the proposal check refuse brackets in new steps; the M51zq-AC5 replay of run-9 job 06 then
  fails (6/1 at 3bfc5e8, 7/0 at ab8e84e) because that recorded proposal used `greet()` in its
  steps and is now refused before the part the test checks. Asked in plain words: tweak the old
  test / allow empty brackets / remove the old test: "Tweak the old test (Recommended)" → AC62
  amended (the replay strips `()` from the recorded steps first; nothing else in that test
  changes).

- **After M51zy: planner gets 3 tries, mislabelled checks go back, then all six once more**
  (human, 2026-10-20). M51zy's six-job run (AC64) reached 2 of 5 (BLOCKED 4f8f63b). Read-only
  diagnosis (`.harness/evidence/M51zy/diagnosis.md`, 4de7403): all three failures were model
  variance, not M51zw. Job 01's plan twice left the approved `keeps_working` scenario uncovered
  and FR68 allows only one re-plan. Jobs 02 and 05 had approved scenarios with wrong labels (02: a
  *new* scenario that already passed; 05: a *keeps working* scenario calling the new `loud`
  argument). FR78's review flagged 05 only on its last rewrite, the driver approved over the
  objection, and FR67's 4 step-definition attempts could never succeed against the frozen
  feature (about 13 minutes per job). Owner shown four options (re-run as is / small planner fix /
  planner fix plus mislabel route-back / accept and go to M52): "3". Asked in plain words: on a
  mislabel (AI redoes and owner re-approves / stop and ask / AI redoes with no re-approval): "AI
  redoes, you re-approve (Recommended)"; when (same problem twice in a row / first time): "Same
  problem twice in a row (Recommended)"; re-run (one go / up to 2): "One go, like before
  (Recommended)" → FR67 and FR68 amended, AC65, AC66. Full write-up shown and agreed ("Yes, save
  it (Recommended)"). Made by Claude, not separately asked: plan attempts 3 (was 2); at most 2
  send-backs per job, then *stuck*; a send-back is not an owner rejection and resets FR67's 4
  attempts; the phone shows a sent-back note with the re-offered proposal; the test driver keeps
  approving automatically (including sent-back proposals); M51zy's result stays a recorded
  failure; AC64 is replaced as M52's gate by AC66.

- **M51zzb: the end-of-batch full suite meets AC62's bracket rule** (human, 2026-10-20). M51zzb's
  end-of-batch full server suite ran 1411 pass / 2 fail (BLOCKED b10b62c; diagnosis
  `.harness/evidence/M51zzb/T3-diagnosis.log`): both failures bisect to 3bfc5e8 (M51zw T1, AC62),
  which checks the whole new step including quoted values. `m51-live-jobs.test.ts` uses
  `the greeting shouts "src/greet.ts"` (slash only inside quotes); the review-bench held-out bad
  fixture `h01-py-shout` uses `context.result = shout(context.words)` (brackets outside quotes) and
  is now refused before any scenario review. M51zw had run only focused subsets. Asked in plain
  words: allow quotes and reword one / keep the rule strict and reword both / stop: "Allow quotes,
  reword one (Recommended)". Then, since rewording the deliberately bad fixture into plain words
  would remove its fault: keep it bad and drop the brackets / let the rule count as catching it:
  "Let the rule count as catching it" → AC62 amended ((a) quoted values not checked; (b) the
  review-bench test counts a plain-words refusal as caught, fixture unchanged). Full write-up shown
  and agreed ("Yes, save it (Recommended)"). Made by Claude, not separately asked: text after an
  unpaired double quote is still checked; the fix is within FR66 (no FR amendment); the work lands
  in M51zzb, which resumes with the fix, then the full suite again (AC3 unchanged, every test
  passing).

- **After M51zzc: catch checks that cannot pass, prove on job 01, then all six again** (human,
  2026-10-21). M51zzc's six-job run passed (4 of 5, 1807e3a), but job 01 ended *stuck*: its code
  was correct (`src/farewell.ts` returns `Goodbye, ${name}!`) and its frozen `Then` step
  definitions in `features/steps/farewell.steps.ts` took an `expected` parameter for step text
  with no placeholder, so Cucumber passed its callback and the assertion could never pass; FR67's
  red gate accepted it because the scenarios failed on a `Then` assertion, and FR71/FR72's
  send-back keeps the checks frozen, so the owner's only way out would have been to throw the job
  away. Read by the implement session at the owner's question, not a routed diagnosis. Owner
  asked to re-run the test with Claude monitoring and 3 fix cycles, then the whole run again.
  Asked in plain words: fix first then run / run now and fix if stuck: "Fix first, then run
  (Recommended)"; a fix needing a rule change (stop and ask / go ahead and tell after): "Stop and
  ask me (Recommended)"; six-job bar (same 3 of 5 / job 01 must pass too): "Same bar, 3 of 5
  (Recommended)" → FR67 amended, AC67, AC68, AC69. Full write-up shown and agreed ("Yes, save it
  (Recommended)"). Made by Claude, not separately asked: "whole suite" read as the six prepared
  jobs, with the full automated suite once at the end of the build batch as usual; the new check
  is TypeScript only (no Python case seen; behave reports an extra parameter as a step error
  naming it, not as a silent comparison against a callback); a refusal uses one of FR67's 4 attempts; AC68 copies AC63's terms; AC69
  copies AC66's terms and replaces AC66 as M52's gate; the phone's *stuck* screen is unchanged
  (Non-Goals).
- **After M51zzf: all six correct before the phone, fix 04 and 06 first, no cap on tries**
  (human, 2026-10-21). M51zzf's six-job run passed AC69 at exactly 3 of 5 (01, 02, 05; 90aae8c);
  job 04 ended *stuck* with task 1 at its attempt cap (5 attempts, 12 turns each) and job 06 ended
  *stuck* with no usable scenario proposal in 3 attempts; both had passed in M51zzc. Owner said:
  "Okay we're going to need to rerun failing tests, opus to monitor. The pass mark is now 6/6 to
  get past this stage". Asked in plain words: order (fix 04 and 06 first / just run all six
  again): "Fix 04 and 06 first (Recommended)"; tries (3 per stage / 3 alone, 1 final / keep going
  until it passes): "Keep going until it passes"; watching (every run / only the 04 and 06 runs):
  "Watch every run (Recommended)"; 04 and 06 done when (each passes once / both pass in one run):
  "Each passes once (Recommended)"; a fix needing a rule change (stop and ask / go ahead, tell
  after): "Stop and ask me (Recommended)"; updates (short note after each fail / only at the
  end): "Short note after each fail (Recommended)" → AC70, AC71, AC72, which replace AC69 as
  M52's gate. Full write-up shown and agreed ("Yes, save it (Recommended)"). Made by Claude and
  stated in the write-up: "6/6" read as the 5 possible jobs at *ready for sign-off* plus the
  impossible job *stuck*; one owner OK per stage covers every restart in it (three asks); a try
  may be re-run with no change when the failure is diagnosed as model variance; a fix during the
  six-job stage does not require AC70/AC71 again; AC70 copies AC68's terms with the cap removed.
  AC52's bar itself is not changed; it remains the record of the earlier runs.
- **After M51zzi try 1: shorter review replies, no identical re-ask, a setup time limit, and
  the driver ends the try** (human, 2026-10-21). Try 1 failed AC72: 01 and 02 reached *ready for
  sign-off*; impossible job 03 spent 71 minutes before planning because six scenario-review calls
  to `qwen3.8:27b` each ran about 11.5 minutes to the 8 192-token cap and FR78's re-asks were
  byte-identical (temperature 0, seed 78), so they could not change the reply; the driver's
  75-minute per-job limit then fired 24 s into the task stage, job 03's task question went
  unanswered and held the one-job queue, and 04-06 never ran (diagnosis
  `.harness/evidence/M51zzi/try1/diagnosis.md`: primary a design gap, contributing model
  variance). Owner said "Step in" (the watcher's stop got 409, the job was not *running*), then
  chose "Clear it, then look (Recommended)" and, after the findings, "Change the rule + fix
  script (Recommended)" (rejected: fix the script only; re-run unchanged). Asked in plain words:
  a cut-off check (shorter limit, ask differently / cut-off = failed, no re-ask / use the start
  of the ramble): "Shorter limit, ask differently (Recommended)"; a setup time limit (30 minutes
  / 15 minutes / none): "Yes, 30 minutes (Recommended)". Write-up shown and agreed ("Yes, write it
  down (Recommended)") → FR78 amended, FR87, AC73, AC74, AC75. Made by Claude and stated in the
  write-up: the cap is 2 048 tokens, not the "about a minute" first mentioned, because the
  recorded valid replies reach 4 565 characters (owner told: "a ramble costs about 3 minutes, not
  11"); a re-ask is worded differently by a fixed reminder and seed, keeping determinism for the
  first call; the setup limit counts swap time and excludes owner-wait time; the driver fix is
  test tooling within AC72. Option 4 of the diagnosis (letting the watcher's 15-minute stop work
  on a job that is not *running*) was not chosen; FR73 and AC72 are unchanged. M51zzi stays the
  M52 gate; its try 2 runs under the existing stage OK after AC73-AC75 pass.
- **After M51zzi try 2: the red gate settles a "new" label that already passes** (human,
  2026-10-22). Try 2 failed AC72 at 5/6: 01, 04, 05, 06 *ready for sign-off*, 03 *stuck* as
  expected; 02 *stuck* after 2 send-backs. The scripted answer to the model's own question
  ("treat an empty title as no title") put in a scenario the old code already passes (JavaScript
  ignores the extra argument). The proposer labelled it *keeps working*; the scenario reviewer,
  which sees neither the code nor the sent-back note, demanded *new* three times out of three; the
  red gate then refused *new* each time (diagnosis `.harness/evidence/M51zzi/try2/diagnosis.md`:
  NEEDS_REQUIREMENT_CHANGE, FR67 "review as usual" vs FR78(A) label rule). Owner chose "Let the
  real test decide (Recommended)" (rejected: show the checker more; retry unchanged), then, asked
  whether a failing *keeps working* scenario is also settled by the red gate: "Only the clear case
  (Recommended)". Write-up shown and agreed ("Yes, write it down (Recommended)") → FR67 and
  FR78(A) amended, AC76. Made by Claude and stated in the write-up: the server sets the label
  itself rather than refusing the proposer's rewrite (no rewrite is spent on it); the lock is by
  scenario name and lasts the rest of the job; the reviewer is also given the sent-back note and
  its label rule does not apply to settled scenarios. M51zzi stays the M52 gate; its try 3 runs
  under the existing stage OK after AC76 passes.
- **After M51zzi try 7: a locked check that keeps failing goes back** (human, 2026-10-23). Try 7
  failed AC72: 01, 04, 06 *ready for sign-off*, 03 *stuck* as expected; 02 and 05 *stuck* at task
  1's attempt cap. In both, the frozen step definitions could not be passed by any correct code
  (02: a module-level `title` leaked from the *new* scenario into *keeps working*; 05:
  `context.greet_func` set in one `Given` only, the resulting AttributeError caught and counted as
  an assertion by the red gate), the workers' code was correct from attempt 1 and FR67/FR71 gave
  no way back (diagnosis `.harness/evidence/M51zzi/try7/diagnosis.md`: NEEDS_REQUIREMENT_CHANGE
  for both). Owner chose option 1, "send a locked test that keeps failing back to be rewritten,
  counting as one of the job's two send-backs, with a note" (rejected: a narrower red-gate
  refusal catching only 05's kind; re-run unchanged at about 1 in 3 per try). Asked in plain
  words: what is redone: "Just the hidden code (Recommended)" (rejected: scenarios too, with the
  owner re-approving); when: "After 2 failed goes (Recommended)" (rejected: only after all 5);
  earlier work: "Start the work over (Recommended)" (rejected: keep finished pieces); the note:
  "Note only, keeps going (Recommended)" (rejected: pause for the owner's OK). Write-up shown and
  agreed ("Yes, write it down (Recommended)") → FR67, FR69 (clarified) and FR71 amended, AC77,
  AC78. Made by Claude and stated in the write-up: the job time budget is not reset by a
  send-back; with the cap spent the task falls back to FR71's existing ladder rather than
  becoming *stuck* at once; the two smaller fixes (guidance examples, actual/expected values in
  trimmed output) are within the existing rules and proved by AC78. M51zzi stays the M52 gate;
  its try 8 runs under the existing stage OK after AC77 and AC78 pass.
- **After M51zzq's try 7 replays: skip timed-out goes** (human, 2026-10-23). Building AC77 showed
  the rule as written could not rescue try 7's jobs 02 and 05: in both records the retry (attempt
  2) ran out of turns before reaching any check, so only attempts 1 and 3 failed the scenario check
  on the same scenario, and the replays went to the split as in try 7 (M51zzq escalation, 9b76b2a).
  Asked in plain words; owner chose "Skip timed-out goes (Recommended)" (rejected: "Keep rule
  strict", rewording the replay criterion, with jobs like 02 and 05 likely stuck again in try 8);
  recorded 0b1a80b. Write-up shown and agreed ("Yes, write it down (Recommended)") → FR67 and FR71
  amended, AC77 amended. Made by Claude and stated in the write-up: an earlier attempt that failed
  a different check (lint, typecheck, unit test) is not skipped and stops the rung firing (keeps
  the rule narrow; M51zzq's owner-approved edit to the M45 ladder test relies on it); the rung is
  still judged at the fresh retry's failure, before the split. M51zzq resumes; M51zzi try 8 still
  runs under the existing stage OK after AC77 and AC78 pass.
- **After the M51-series audit: audit fixes, then one 4-of-5 run** (human, 2026-10-24). After
  M51zzs DONE (539c394) the owner asked for a fresh Opus review of the whole M51 series; it found
  the direction consistent and no silent reversal, but no improvement in the six-job pass rate
  (about 4 of 5 per run since run 9, about 78% per job; a clean 5/5 about 29% of tries), the
  commonest failure (locked checks no correct code can pass, about 9 times) fixed one case at a
  time, and four edge clashes (`reports/M51 series audit.md`). Asked in plain words: pass mark
  "One run, 4 of 5 (Recommended)" (rejected: keep 6/6 with unlimited tries; no more six-job runs);
  broad check "List of known traps" (rejected: a throw-away practice implementation before locking,
  recommended; neither); small fixes "All of it first (Recommended)" (rejected: the four clashes
  only; none); driver "Send back flagged ones (Recommended)" (rejected: keep approving). The full
  write-up was shown, including Claude's recommendation that the owner pre-approve existing-test
  edits limited to tests pinning behaviour this agreement replaces; owner: "Yes" → FR67, FR69,
  FR71 and FR84 amended, FR88 added, AC62 and AC72 annotated, AC79-AC85 added. Earlier the same
  day the owner had chosen "Keep all same and run implement": the job model stays
  `qwen3-coder-next:latest` (FR81 unchanged; the audit's finding 10 assumed a switch that was not
  made). Made by Claude and stated in the write-up: FR88's exact trap list (from the audit's
  recurring failure types), the 4 000-character trim cap, the AC85 failure path (AC70's rule) and
  the evidence rule for "model variance". Not in scope, recorded as a follow-up: consolidating
  `server/src/jobs/jobs.ts` (audit section C).
- **Owner-approved edits to existing tests** (the one list AC62 now points to; 2026-10-24). AC62:
  `m51-live-jobs.test.ts` quoted-path edit and `scripts/review-bench.test.ts` h01-py-shout counting
  (2c0229c). M51zzm 70747ac (`jobsMislabelSendBack.test.ts` fixture: second "new" scenario reply).
  M51zzq dee35a4 (M45 `jobsLadder.test.ts` second failure). M51zzr 05a1b47 (`jobsRedGate.test.ts`
  FAREWELL_STEPS sample) and a8a41cf (the five end-of-batch test edits in four files). M51zzs
  7918ad5 (`jobsLibraryStepRequest.test.ts` M51zk unused-step test). Standing OK for AC79-AC84
  (owner "Yes", 2026-10-24): an existing test may be edited only where it asserts behaviour that
  FR67, FR69, FR71 or FR84 as amended on 2026-10-24, or FR88, replaces — including the M51zzs tests
  `jobsLibraryStepPattern.test.ts` that pin the old counting and the old cap message, and the
  trimmed-output tests' fixed character cap; each such edit is listed here by commit when made. M51zzt 7daac4d (`jobsStepDefinitionReview.test.ts` M51x-AC3 `bareSteps` fixture: `Before` reset of its module-level `greeting`, FR88 trap (4)). M51zzu 8e39a0c (`jobsLockedCheckReplay02.test.ts` M51zzq-AC5: the try 7 job 02 replay now asserts FR88 trap (4) catches the recorded step definitions at attempt 1, no locked-check send-back). M51zzv ecd42d9 (FR84 as amended: `jobsLibraryStepPattern.test.ts` four M51zzs-AC2 tests — unused-step refusal now in `library_step_refusals`, unused-step refusals no longer count toward the 2, per-attempt cap wording, no-library-definition refused in the same attempt; `jobsLibraryStepRequest.test.ts` two M51zk tests — per-attempt cap wording, unused-step refusal record). M51zzw c124d2e (FR69 as amended: `jobsFailureScenarioLines.test.ts` M51zf-AC1 — the `not.toContain("Given no name is given")` assertion removed, since output that fits the cap is now sent whole; every positive assertion unchanged). M51zzx: none (only new tests added in `m51-live-jobs.test.ts`, 1a9f7a4); the M51zzt-M51zzx git-history audit is in `.harness/evidence/M51zzy/T1-test-edits.md`. M51zzy d699844 (end-of-batch suite, diagnosis `.harness/evidence/M51zzy/T4-diagnosis.md`; FR88 trap (4): the TypeScript step files in `scripts/fixtures/m51s/good/` 01-03 and `scripts/fixtures/review-holdout/{good,bad}/` h02, h03, h05, h07 gain a `Before` reset of their module-level `let`s, nothing else changed; `jobsMislabelReplay02.test.ts`, `jobsPlanReplay01.test.ts`, `jobsSettledLabelsReplay02.test.ts` serve the recorded step-definition replies through a `withStateReset` helper that adds the same reset, record files and assertions unchanged; FR69 as amended: `jobsChecks.test.ts` M40a-AC2 — the `not.toContain("greet.test.ts:5")` assertion removed, since output that fits the cap is now sent whole).
  Any other existing-test edit still needs the owner's OK first.
  M63 (AC104; owner "Change 8 to 9 (Recommended)", 2026-10-27, asked after the end-of-batch
  mobile suite failed 1283/1 at ea2dd388): one edit only, `mobile/src/app-routing/stackChildren.test.ts`
  M1-C12 — the expected `<Stack.Screen>` tally in `mobile/src/app/_layout.tsx` changes from 8 to 9,
  since M61 T2 (7afefeb2) registered `feature/[id]`; the rule that every screen is a plain, unconditional
  child of `<Stack>` is unchanged. Rejected: move the feature screen's title into the screen and edit
  the M61 test instead; leave it failing. Commit: 78765a8b (M63 T4). This OK covers nothing else.
- **During the M52 phone session: project to jobs, a project filter, and the name warning**
  (human, 2026-10-25). Phone steps 0-2 passed (screenshots `.harness/evidence/M52/owner-session-2026-10-25/`);
  the owner then asked: "You should be able to click on a project and see the jobs under it on the
  job screen. Also if you just got to the job screen you should be able to filter by project".
  Asked in plain words: order "Build it first, then test" (rejected: finish the test first,
  recommended); tap destination "Jobs screen, filtered (Recommended)" (rejected: a new project
  page); filter "Starts on 'All' (Recommended)" (rejected: remembers last pick); the empty-name
  warning "Yes, fix it too (Recommended)" (rejected: leave it). Write-up shown and agreed ("Yes,
  save it (Recommended)") → FR89, FR90, FR91 and AC86-AC88 added, AC50 amended. Made by Claude
  and stated in the write-up: the filter lists the Mac's projects; a job with an unlisted project
  shows only under "All"; the no-jobs wording; preselecting a ready project in New job; reusing
  `m52-ts` for the rerun.
- **During the M52 phone redo: job questions one at a time** (human, 2026-10-25). The redo from
  step 0 reached step 6 at 07:19 (steps 0-5 worked; screenshot of the job's questions all on one
  screen `.harness/evidence/M52/owner-session-2026-10-25-redo2/01-0719-job-questions-all-on-one-screen.png`).
  The owner asked: "Rather than having all the questions in one screen I'd like to get them one by
  one and when you click an answer it moves to the next one but you have the option to go back if
  you change your mind". Asked in plain words: order "Build it first, then test" (rejected: finish
  the test first, recommended); the settings button covering the first answer "No, leave it"
  (rejected: fix it too, recommended); after the last answer "Check page, then Send
  (Recommended)" (rejected: send straight away). Write-up shown and agreed ("Yes, save it
  (Recommended)"), including the OK to update existing mobile tests that assert only the old
  all-on-one-screen layout → FR92, AC89-AC90 added, AC50 amended. Made by Claude and stated in the
  write-up: the "Question n of N" line, a Next button for typed answers, unsent answers not kept
  when leaving, the failed-Send behaviour, and leaving the 07:19 waiting job unused.

- **After the M52 redo #3: progress pop-up with live AI words, delete jobs, whole changed file**
  (human, 2026-10-25). The redo from step 0 at 10:24-11:50 passed steps 0-6; job
  763cdd49-52c0-4279-add7-67b313b9bb38 reached sign-off after about 1h 22m (screenshots
  `.harness/evidence/M52/owner-session-2026-10-25-redo3/`). Owner feedback, verbatim: "While in
  clarifying I'd like it be a clickable button that you opens a pop up that is very chatty giving
  you the latest progress / What should I change should be above approve and reject. / I need an
  option to delete pending jobs / When running this should also be clickable with the chatty pop
  up / On a finished job you should have a button that shows the files changed and clicking on
  them shows you the full code in that file with new code highlighted". Asked in plain words:
  order "Build first, one test after (Recommended)" (rejected: finish the test first; build first
  and skip the leftovers); pop-up source — owner asked "Is there not a way we can stream the
  natural ai responses?", then told the job model writes code and structured text with thinking
  off and that streaming touches the job engine: "Both, sentences + live AI (Recommended)"
  (rejected: sentences only; live words only); which jobs can be deleted "Not-started and dead
  jobs (Recommended)" (rejected: not-started only); "Hide it, keep a copy (Recommended)"
  (rejected: erase completely); removed code "Show removed lines in red (Recommended)" (rejected:
  hide removed lines); bulk "Add 'Delete all dead jobs' (Recommended)" (rejected: one at a time);
  proof for streaming "Tests + the phone job (Recommended)" (rejected: six-job run first).
  Write-up shown and agreed ("Yes, save it (Recommended)"), including the OK to update existing
  tests that assert only replaced behaviour → FR93-FR97 and AC91-AC96 added, AC50 amended. Made by
  Claude and stated in the write-up: the pop-up only on *clarifying* and *running*; about 2 seconds
  to update; live words not kept; Delete replaces Cancel; *interrupted* not deletable; the record
  is marked deleted in place rather than moved to a separate folder (existing tools read records
  where they are; the owner had been told "a separate folder"); throw-away of a stuck or stopped
  job's worktree and branch before hiding; the 5 000-line limit; the Files changed button on
  *ready for sign-off* and *approved*. Server restart before the phone run needs the owner's OK.
  Existing-test edits made under this standing OK (each asserts only replaced behaviour): a9fdde08
  (M51zzzj-T2, `mobile/src/app-routing/jobsScreens.structure.test.ts` "uses every job action":
  `canCancel` -> `canDelete`, `confirmDeleteJob` added; Delete replaces Cancel on a not-started job).

- **During the M52 final run: smaller delete-all, one project choice** (human, 2026-10-26). At
  08:42, after the T6 restart and readiness check, the owner sent a screenshot of Jobs filtered to
  `m52-ts` (`.harness/evidence/M52/owner-session-2026-10-26/`) and said, verbatim: "Need to remove
  delete all dead jobs this is a huge button that will be rarely pressed. We don't need the jobs on
  the bottom and the top, just top is fine." Asked in plain words: the button "Shrink it, move it
  down (Recommended)" (rejected: take it away completely); New job when the filter is "All" "Hide
  New job on 'All' (Recommended)" (rejected: ask when Create is tapped); order "Build them first,
  then test" (rejected: finish the phone run first). Write-up shown and agreed ("Yes, save it
  (Recommended)"), including the OK to update existing mobile tests that assert only the old
  layout → FR98, FR99 and AC97-AC99 added, FR89/FR90/FR96 amended by them, AC50 amended. Made by
  Claude and stated in the write-up: the link sits after the last job and keeps FR96's behaviour
  (including all projects under "All"); a not-ready chosen project also hides New job with words.
  - Existing mobile tests edited under this OK (AC99), by commit. M51zzzm (8fa06bad): none.
    M51zzzn T1 (22c1926a), each removing or replacing only New job project-row / preselection
    assertions: `mobile/src/ui/jobsProjectFilter.test.ts` (describe "M51zzza-AC4: preselecting
    the New job project", 5 tests on `newJobProjectAfterFilter`, deleted with the helper);
    `mobile/src/ui/projectJobsRoute.test.ts` ("preselects a ready project, nothing for a not-ready
    or unknown one" and "no parameter leaves the current choice unchanged", on
    `newJobProjectFromRoute`, deleted with the helper); `mobile/src/ui/jobsLoadProjects.test.ts`
    ("M51zzzd-AC2: project tap gives All + every project, and the tapped project preselected so
    Create is not refused": `newJobProjectFromRoute(...)` preselection replaced by
    `newJobTarget(filterFromJobsParam("m52-ts"), ...)` giving the form for `m52-ts`; Create checks
    unchanged); `mobile/src/app-routing/jobsProjectFilter.structure.test.ts` ("M51zzza-AC4": removed
    the `newJobProjectAfterFilter(` and `setProject(name)` assertions);
    `mobile/src/app-routing/projectToJobs.structure.test.ts` ("M51zzzb-AC2": removed the
    `newJobProjectFromRoute` import/call assertions).

- **Whole features, stage three** (human, 2026-10-26). After M52 closed (plan closed on the owner's
  word, 94ff665a), the owner asked: "We should be able to give brief requirements to a kencode it
  was ask clarifying questions, break the feature down into jobs and then they will go into the job
  flow we have just built." Asked in plain words, round 1: jobs build up "One shared feature copy
  (Recommended)" (rejected: each job from the last job's branch; merge into the project each time);
  the job list "Approve or send back (Recommended)" (rejected: approve, edit or reorder; no
  approval); owner stops "Same as today, every job (Recommended)" (rejected: checks each job, sign
  off at end; only at the very end); a failed job "Pause and ask me (Recommended)" (rejected:
  re-plan automatically; stop the whole feature). Round 2: planner "The thinking model
  (Recommended)" (rejected: the coding model); questions — owner's own answer, verbatim: "Feature
  can ask as many questions as it needs to understand the work, jobs can also ask"; size "Up to 6
  jobs (Recommended)" (rejected: 10; no limit); same project "No, feature has it (Recommended)"
  (rejected: yes, separately). The owner then asked for deep research on the approach
  (`reports/Whole features with local models.md`, notes under `research_notes/Whole features with
  local models/`); its findings were brought back as changes (feature checks, request rewritten
  before each job, small jobs, handoff note, read the code before asking). Round 3, after the
  research: trial by hand "Skip the trial" (rejected: write plan now and try alongside
  (Recommended); try first, plan after); question cap "Up to 8, plus 'enough' (Recommended)"
  (rejected: up to 15 — this replaces the earlier "as many as it needs"); feature checks "Show
  progress only, for now (Recommended)" (rejected: block at the end). The owner asked whether these
  questions came from the research and was told which parts did (trial: the report's top
  recommendation; cap: an estimate from the timing study plus general research, the number 8 a
  judgement; progress only: this project's own history of unpassable locked checks, about 9
  times). Owner then said: "No let's write up the plan" → FR100–FR108 and AC100–AC105 added; Goal
  and the Ken Code jobs non-goal amended. Made by Claude and stated in the write-up: the feature
  model is FR82's review model with thinking on at 32 768 context; feature jobs are ordinary jobs
  whose worktrees start from the feature branch; earlier jobs' checks are covered by FR69's
  existing full run; the job list names what each job builds on, which decides when skip is
  offered; the rewritten request is shown on the job screen; the 2–4 feature checks are approved
  with the list. Made by Claude after agreement, while writing (not shown to the owner, technical
  only): the code map's content; the handoff note's size cap and shortening order; feature-model
  calls get 3 schema attempts and share the one-at-a-time slot with jobs; a feature check is run
  with the step library as it stands and is *not yet runnable* while a step has no definition, and
  jobs are offered its step phrases; "too big" can only be rejected or stopped; stopping a feature
  throws away a running job; re-plan rejections return to *paused*; a restart repeats a cut-off
  feature call; the project stays held from the moment the feature is asked for.
- **2026-10-27 — Features and Jobs tabs (FR109–FR110, AC106–AC108, AC105 amended).** During the
  AC105 phone run (M64) the owner paused at step 0: "This looks wrong how could we better have new
  job and new feature represented on this page so both are accessible but not both visible at the
  same time." Four layouts were mocked up (https://claude.ai/artifact/VNVWA31yN9PrKU6yFnncSU:
  switch above one box (Recommended), one "+ New" button, two small buttons, tabs); owner chose
  tabs. Owner, verbatim: "I really like the feature tab, each individual job within it should be
  clickable for more info. Let's only have single jobs on the jobs tab. Features should be on the
  left and jobs on right", then "The jobs under the feature should be hidden by default but when
  the feature is clicked these become visible". When to test: "Build first, then test
  (Recommended)" (rejected: test now, build after). Round 1: first tab "Features, the left one
  (Recommended)" (rejected: Jobs; whichever used last); delete all "Only single jobs
  (Recommended)" (rejected: keep as today); reaching the feature screen "'Open feature' button
  (Recommended)" (rejected: arrow opens, card expands); a not-started job "Show what's planned
  (Recommended)" (rejected: nothing, greyed out). Added by Claude and agreed by the owner: the
  closed card says when the current job is waiting for the owner; OK to update existing tests
  pinning the replaced layout and delete-all scope. Made by Claude while writing (not shown to the
  owner): cards newest first; under "All" a card names its project; a retried planned job shows
  its latest attempt; the per-tab empty-state wording.
- **2026-10-28 — Tabs and cards look like the mockup (FR109 *Look*, AC109–AC110, AC105 amended).**
  At step 0 of the M64 phone redo the owner said, verbatim: "The features and jobs implementation
  doesn't match the mock up that we did" (screenshot
  `.harness/evidence/M64/owner-session-2026-10-28/step0-features-tab-test-frontend.png`). FR109
  had fixed the tabs' order and content but not their look, so M63b–M63c met its words but showed
  pill buttons like the filter chips. Differences offered: tabs, heading following the tab,
  settings button over the text box, and matching the cards; owner chose "Tabs like the mockup"
  and "Also match the cards" (not chosen: heading follows the tab; move the settings button).
  Round 1: request line on the card "Yes, show it (Recommended)" (rejected: leave it out); project
  on the card "Only under 'All' (Recommended)" (rejected: always, like the mockup). Added by Claude
  and agreed by the owner: 44-point minimum heights; the owner's look-check at step 0 of the redo;
  OK to update tests pinning the old look. Made by Claude while writing (not shown to the owner):
  the exact shades follow the app's existing teal/grey palette rather than new colours.
- **2026-10-28 — One project per Jobs screen (FR111, AC111–AC112, AC105 amended).** At 08:18,
  step 0 of the M64 phone redo (tab bar now matched the mockup), the owner said, verbatim: "On
  this screen I'd like to remove the ability to move between projects as we can do that on the
  screen before and I'd like the header to be the name of the project instead of jobs" (screenshot
  `.harness/evidence/M64/owner-session-2026-10-28b/step0-features-tab-test-frontend-0818.png`).
  Owner chose "Drop Jobs from menu (Recommended)" (rejected: menu shows an all-projects list;
  menu sends to Projects) and "Build first, then test (Recommended)" (rejected: test now, change
  after). Full interpretation shown and agreed: "Yes, write it down (Recommended)"; old-test
  updates "Yes, update them (Recommended)" (rejected: ask each time). Shown to and accepted by the
  owner: opening Jobs without a project goes to Projects; long names cut with "…"; delete-all
  confirmation names the project; jobs of projects no longer on the Mac are not visible on the
  phone. M52 defect A (empty "All" list) is moot, as "All" is removed. Made by Claude while
  writing (not shown to the owner): the empty-state words name the project; the back control is
  unchanged.
- **2026-10-28 — Feature checks from the job list; empty new projects (FR112–FR114,
  AC113–AC116, AC105 amended).** At plan approval in the M64 phone redo (project test-frontend,
  feature 45b340bf; screenshots `.harness/evidence/M64/owner-session-2026-10-28c/`) the owner
  found the 4-job plan builds a screen with a header, input and Greet button while its 3 feature
  checks only re-test the kit's existing greet() through its three library steps: "This is the plan
  and these are the feature checks. They have nothing to do with the plan and do not check
  anything within it." Cause shown to the owner: one call wrote jobs and checks, told to use
  library phrases where they fit; a re-plan keeps checks. Owner, verbatim: "The checks should be
  the checks for the plans that have been generated for that feature". Round 1: "Checks written
  after jobs (Recommended)" (rejected: same call, stricter rule); "Rewrite them too
  (Recommended)" (rejected: keep them as they are); "Yes, each job proves its check
  (Recommended)" (rejected: checks only show progress); on the plan wiring the button to the old
  greeting the owner answered instead: "This is a new project it shouldn't have visibility of any
  old code it should essentially be an empty repo". Round 2: "Empty, tools only (Recommended)"
  (rejected: keep the sample); "A brand-new project (Recommended)" for the phone redo (rejected:
  m52-ts as planned). Full interpretation shown and agreed: "Yes, write it down (Recommended)",
  including 1–2 checks per job, approved jobs' checks kept on re-plan, checks becoming project
  scenarios, the greeting sample kept as a test fixture, existing projects unchanged, OK to update
  tests pinning the replaced behaviour, and the server restart needing the owner's OK. Made by
  Claude while writing (not shown to the owner): checks name their job by its list number; the
  checks call also sees the kept checks on re-plan; duplicate check names refused.

- **2026-10-28 — Questions in rounds, never stuck, feature pop-up, red-green-refactor
  (FR115–FR118, AC117–AC121, AC105 amended).** In the M64 phone redo (new empty project
  test-frontend-3, feature 4327e359, screenshot
  `.harness/evidence/M64/owner-session-2026-10-28d/feature-paused-checks-form-2058-test-frontend-3.png`)
  the feature paused with "The feature model's checks did not fit the expected form 3 times: job
  3 has no feature check." and offered only "Stop the feature". Owner, verbatim: "I'd like all
  questions to be asked one after another so I don't need to wait for each one and then another
  round of questions if needed. When any status has anything eg asking questions I need to be
  able to click on to see what the model is doing. Also on the screenshot I am stuck and this is
  blocking the whole feature, this should never happen". Clarified: "No for number one I'd like a
  round of questions back to back in the same way Claude does but then if this provokes more
  questions we can have another round". Round 1: "Fix-up, then 3 buttons (Recommended)"
  (rejected: fix-up then try again or stop; just add try again); "Up to 5 a round, 3 rounds
  (Recommended)" (rejected: 8 a round, 2 rounds; 4 a round, no limit); "Show thinking and answer
  (Recommended)" (rejected: answer words only); "Feature screen and card (Recommended)"
  (rejected: feature screen only). At the confirmation the owner added: "I'd also like to add red
  green refactor to each job at unit test level as well". Round 2: "Every step that changes code
  (Recommended)" (rejected: at least one per job); "Test first, then code (Recommended)"
  (rejected: both together, checked after); "A tidy-up turn after green (Recommended)" (rejected:
  skip refactor); "All jobs (Recommended)" (rejected: feature jobs only). Stuck feature at the
  redo: "Look, then Stop it (Recommended)" (rejected: try again and use it). Full interpretation
  shown and agreed: "Yes, write it down (Recommended)", including: carry on without it only where
  something can be left out; the stuck feature getting the new choices; config-only tasks
  skipping the stages; the test file outside the 2-file cap; refactor never failing a task; the
  job time budget unchanged with any time-outs brought to the owner; jobs already running
  finishing the old way; OK to update tests pinning the replaced behaviour; the server restart
  needing the owner's OK. Made by Claude while writing (not shown to the owner): a fast-forward
  failure is retried by try again; a job-request rewrite failure keeps FR105's fallback; a re-plan
  rejected 3 times gets try again and stop; red allows typecheck errors caused only by unwritten
  code; the fix-up asks for every job when no answer was in the right overall form.

- **2026-10-29 — Saved job list and a fresh checks writer; turned-down answers kept (FR119–FR120,
  AC122–AC123, AC105 amended).** In the M64 phone redo (new project test-frontend-4, feature
  a32f6a77, 4-job plan) the feature paused at the checks fix-up: "did not fit the expected form 3
  times: job 4 has no feature check"; try again failed the same way. Owner: "On retry it looks
  like it was doing a good job then cut off part way and failed again in the same way we need to
  run a test on this with you monitoring". With the owner's OK ("Let me watch it live
  (Recommended)") a one-off read-only watcher captured the live words
  (`.harness/evidence/M64/owner-session-2026-10-29/`): the model planned 6 checks for 4 jobs but
  every answer stopped after the third. Cause shown to the owner: the feature checks reuse a
  single job's scenario form, capped at 3 (server/src/jobs/scenarios.ts MAX_SCENARIOS). Round 1:
  "All at once, more room (Recommended)" (rejected: one job at a time); "Keep failed answers
  (Recommended)" (rejected: keep every answer; keep nothing); plan size "Leave it to you
  (Recommended)" (rejected: tell the AI to keep it small); redo "Try again on it (Recommended)"
  (rejected: fresh from the start); old tests "Yes, update them (Recommended)" (rejected: ask
  each time). At the first confirmation the owner chose "Change something": "Can we update the
  jobs to store once done and then clear the context for the check writers. Then we store
  progress and also have a fresh agent to write the checks based on the jobs". Shown to the
  owner: the checks call already starts without the planning conversation, but the job list is
  only saved together with its checks, and each retry carries the turned-down answer. Round 2:
  "One fresh writer for all" (rejected: one fresh writer per job (Recommended)); retries "Clean
  start, plus a one-line note (Recommended)" (rejected: completely clean; as now). Full
  interpretation shown and agreed: "Yes, write it down (Recommended)", including the job list
  saved before checks, progress saved after every attempt, try again and a Mac restart carrying
  on from what is saved, FR116's fix-up and pause choices unchanged, a single job's limit of 3
  unchanged, and the server restart needing the owner's OK. Made by Claude while writing (not
  shown to the owner): the clean-retry rule applies to the checks, fix-up and re-plan checks
  calls only; the kept turned-down answers cover every feature-model call.

- **2026-10-30 — Phone run fixes; approved checks put in by code (FR121–FR128, AC124–AC126,
  AC105 amended).** In the M64 phone run (after the owner's OK "Restart it once (Recommended)")
  try again on feature a32f6a77 in test-frontend-4 reached the plan with checks for every job; the
  owner approved it; job 1's scenario proposal was refused 3 times and the job stuck (try 1 a "/"
  in an invented Given step; tries 2–3 left out or changed the approved check). A read-only
  investigation showed the model (qwen3-coder-next, no thinking) was shown the check word for word
  and replaced its Given step with 5 invented file-level steps every time; send back and throw
  away were offered for the stuck job but the Mac refuses both without a work space, and the
  phone showed "That job has moved on". Improvements list and screenshots:
  `.harness/evidence/M64/owner-session-2026-10-30/` (99104cf4). Owner's screen asks are quoted in
  FR121–FR124. Pop-up: "Keep below remove above" (rejected: keep above; something else). Card job
  list: "Keep it as a small arrow with a box around it so it's clear it is a button" (rejected:
  drop it). Copying: first "Copy tool the model calls" (rejected: "Mac puts them in
  (Recommended)", both); then, asked what happens if the tool is not called, the owner wrote "Can
  we just make this step deterministic so it calls the copy programmatically first before the
  model does anything" (rejected: Mac fills them in (Recommended); remind and retry) — written as
  FR125, no model tool. Punctuation: "Mac adds the quotes (Recommended)" (rejected: warn it, keep
  refusing). Note scope: "Next try only (Recommended)" (rejected: rest of the feature). Old tests:
  "Yes, update them (Recommended)" (rejected: ask each time). Full interpretation shown and agreed:
  "Yes, write it down (Recommended)". Made by Claude while writing and shown in the
  interpretation: colours everywhere checks show; the keyboard fix on every screen with a text
  box; refusal notes name the step; a job stuck before its work starts shows Delete and a link to
  its feature. Made by Claude while writing (not shown to the owner): quoting applies to every
  model-written step (proposals, checks, fix-up, re-plan checks), quotes wrap the whole
  whitespace-separated word, and a word already holding a double quote is still refused.

- **2026-10-30 — Check layout, Option A (FR129, AC127–AC128, AC105 amended).** On the plan
  screen the owner wrote: "And is missing from highlighted key. A lot of the test now looks bland
  as it's all the same. Design a few options for this screen for me to pick from." Cause found:
  FR121's And colour is the theme's secondary grey, the same as the step text. Four options drawn
  (canvas https://claude.ai/artifact/SWMqKt4kqQKqUeWhrUvA94): A keyword column, B job cards with
  step tags, C collapsed jobs with a step timeline, D mixed type with code picked out. Owner:
  "let's go with option A" (rejected: B, C, D). Where: owner asked to see Option A drawn on all
  four screens that show checks before deciding; after seeing them, "Approved" (rejected: feature
  screen only). Settings button covering text: "No, leave it" (rejected: fix it too). When:
  "Before the phone test" (rejected: after the phone test (Recommended)). Made by Claude while
  writing (not shown to the owner): the light-look purple and its contrast rule; the tick/cross
  marks and count labels on sign-off and the badge for *new*, as drawn in the mockups; old
  layout tests may be updated under the owner's approval of the mockups.

- **2026-11-04 — Provable checks, one send-back, retries keep checks, latest try only (FR130–FR133,
  AC129–AC131, AC105 amended).** During the M64 phone run (evidence
  `.harness/evidence/M64/owner-session-2026-11-04/`) the owner stopped 4327e359, then tapped try
  again on a32f6a77; its job 1 (tries 7803dada and 0bbe98be) used its 4 step-definition attempts
  both times (helper files that do not exist, a no-op Given, typecheck and lint failures) on the
  approved check "the development server is started and the browser navigates to the local
  address", which no test in the project can prove. Owner remarks, verbatim: "I can see the
  progress when I press running 1 of 4 but when I pressed the bigger text job 1… it still says
  stuck, this would be confusing for a user"; "Trying again now if this fails we'll need to make
  this more robust"; "I don't like how we have a job for each try that fails, this doesn't look
  right and is unclear. I think we should just have the latest on here"; "Why is this asking me
  to reapprove a test plan I've already approved for a previous try of this job"; "Failed again on
  retry". Choices: earlier tries "Tuck them away (Recommended)" (rejected: hide them completely);
  job 1 fix "Better checks + send back (Recommended)" (rejected: let it write helpers; only the
  safety net); retry checks "Keep them, don't ask (Recommended)" (rejected: ask only if changed);
  interpretation "Yes, write it down (Recommended)"; redo "Re-plan the rest (Recommended)"
  (rejected: try again; fresh feature in a new project); old tests "Yes, update them
  (Recommended)" (rejected: ask each time). Shown to the owner and agreed: the rule's wording
  (files, own commands, calling code; no server, browser or network); the reviewer turning
  such checks down; one send-back per job, then *stuck*; a rewritten feature check updating the
  feature; the earlier-try banner and link; the pop-up's "Job 1 is starting" wording left out of
  this round. Made by Claude while writing (not shown to the owner): "a person looking at something" in
  the rule; copied feature checks failed
  by the review go straight to the send-back; the send-back is separate from FR67's cap; a
  retry still rewrites its request and may ask questions; a try-again note does not reopen the
  checks; counts use latest tries only; the test-frontend-3 step is not repeated.
- **2026-11-06 — Automatic end-to-end fix loop (FR134–FR138, AC132–AC135, AC105 amended).**
  During the M64 phone run, after tapping re-plan the rest on a32f6a77 (the screen showed the old
  plan's job 1 still *Stuck* while the feature was planning; recorded as an M64 follow-up), the
  owner asked, verbatim: "Okay, we need a way of speeding up the process of running the tests for
  this app. So what I'd like to do is to have an automated way where you can try and do the
  end-to-end test that I'm running at the moment. You can actively monitor the steps where it's
  going wrong, and then you can suggest fixes back to me that will be implemented through the
  harness, reviewed, and then the test rerun till we're at a point where we're at a working
  version of this application." Choices: how to drive "Talk to the Mac directly" (rejected: app
  screens in a browser (recommended); both); where "A separate test server (Recommended)"
  (rejected: the real server); the owner's say "OK each fix first (Recommended)" (rejected: fully
  automatic; OK only big fixes); end point "Auto passes, then 1 phone run (Recommended)"
  (rejected: auto pass replaces the phone run; keep both going); round limit "5 rounds
  (Recommended)" (rejected: 3; 10); test features "Two or three different features" (rejected:
  same feature every run (recommended)). Shown to the owner and agreed ("Yes, write it up"): test
  server on the Mac only with its own projects, same models, waiting while the real server is
  busy, restarted freely; the runner picking suggested answers, approving a plan only if every
  job has its own checks, approving checks and signing off; fail on pause, stuck or 45 minutes
  with no change; a plain report per run; the three features (front-end screen, word-count tool,
  add/remove list); rounds taking features in turn; a fresh agent diagnosing each failure; the
  owner's yes counting as the fix's agreement with no separate requirements round; at most 5
  rounds; pass when all three pass back to back; then one phone run; the phone run on hold until
  then. Made by Claude while writing (not shown to the owner): open questions answered from a
  fixed short answer or "No preference"; a plan with no checks for a job counts as a fail; the
  runner never taps try again, re-plan, skip or stop; a pass needs no skipped jobs; evidence under
  `.harness/evidence/e2e/`; the test server reachable on the Mac only; all three features in
  TypeScript; the phone run's feature (fresh or a32f6a77) chosen by the owner at the time.
- **2026-11-06 — Impossible checks removed at once (FR139, AC136).** Fix loop round 1 (FR137
  step 4): run 2026-11-06T15-22-31-796Z-a5dmro of test feature (a) failed with job 291c76df
  *stuck* ("Setup took longer than 30 minutes"). The owner was shown the failure and the
  diagnosis's proposed fix in plain words and chose "Drop impossible checks (Recommended)"
  (rejected: tell the look-over which checks are already agreed, ~7 min saved instead of ~19; stop
  the loop). Asked to confirm the write-up, the owner asked: "Is it better to remove when it says
  that's the check isn't possible rather than trying 4 times?"; shown the trade-off (faster, ~4-5
  min a job, and the rewrites did not help in this run, against losing the chance of a testable
  replacement), the owner chose "Remove it straight away (Recommended)" (rejected: try first,
  remove at the end). Shown the full write-up (removal at once; other complaints still rewritten
  with the do-not-write-again line; removed again if brought back; offered at once when the
  impossible check was the only complaint; a note listing removals; feature checks never removed;
  nothing left makes the job stop) and agreed: "Yes, record it (Recommended)" (rejected: remove
  feature checks too). Made by Claude while writing (not shown to the owner): a brought-back
  scenario is matched by name; removal applies to every scenario proposal including re-plans and
  FR131 rewrites; the job record keeps each removal.
- **2026-11-06 — Loop runs on its own; re-runs start clean (FR137 amended, AC137).** M63zo's Run 2
  (2026-11-06T19-20-38-600Z-2soc4u) was refused at once with 409: the test server still held Run
  1's project. The owner was shown the failure and the proposed fix in plain words and chose "Yes,
  do this fix (Recommended)" (rejected: the tester tidies up by itself, a small build first; stop
  the loop). The owner then said "I don't want to requirments roast every time we have an issue I
  need this loop to be autonomous" and, asked how much the loop may do without asking, chose
  "Fully on its own (Recommended)" (rejected: ask only for app changes; keep asking per fix).
  Made by Claude while writing (not shown to the owner): changes to a test's assertions still stop
  for the owner; a setup-only fix counts as a round; the remaining stops listed in FR137.
- **2026-11-07 — Literal slash caught early (FR140, AC138).** Fix loop round 3 (FR137 step 4):
  run 2026-11-06T21-31-36-405Z-lk68ew of test feature (a) failed with job f80c1dc1 *stuck* (step
  definitions failed 4 times, last at the red gate: 4 steps holding "src/main.tsx" undefined).
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"); no
  requirements round and no question to the owner. The owner was told afterwards in the Run 3
  note in the round log. The diagnosis's recommended fix was taken (rejected: its prompt-only
  alternative, less certain because the model had already ignored Cucumber's {string} hints 3
  times). On 2026-11-07, after being handed a prompt to start this step by hand, the owner said
  the loop they wanted was fully automatic (see FR141, next entry); this fix waits for FR141's
  driver and is its first job. Made by Claude while writing
  (not shown to the owner): slash only (not `( )`), and only when the literal reading fits a new
  line exactly; the hint sentence only when a line is reported for this reason; Python unchanged.
- **2026-11-07 — The loop drives itself (FR141, AC139, FR137 amended).** The owner had been
  handed a "/harness:roast-requirements" prompt to start FR137 step 4 for Run 3's fix. Owner,
  verbatim: "No ask me questions this is not a closed loop I wanted", then "No, I asked for a
  close loop to improve the tool, this is a loop with me involved that just doesn't ask me
  questions at requirements roast I'm here doing the commands so you might as well ask me the
  questions if this isn't going to be a completely automated loop of test fix test fix". Asked
  in plain words: how it runs, "Background on the Mac (Recommended)" (rejected: keep this window
  open); how the owner is told, "Phone notification (Recommended)" (rejected: just leave a
  message here); the waiting fix, "Automate first (Recommended)" (rejected: fix by hand now,
  automate after). Shown the full write-up (one command to start; a fresh Claude per step with
  permission to edit, run and commit, never push, never main, real server read-only; FR137's
  stops plus a step failing twice; a phone alert only at a stop or the end, everything else in
  the log; one command to stop; cost capped by the 5 rounds; built first, proven with fake steps,
  then its first job is the slash fix and the fourth test) and agreed: "Yes, save it and build
  (Recommended)". Made by Claude while writing (not shown to the owner): the alert channel and
  driver details settled at planning; no automatic restart after the Mac restarts; steps with no
  judgement may be run by the driver itself.
- **2026-11-07 — Signed-in sessions and problem/fix updates (FR142, AC140, FR141 (4) amended).**
  M63zt started the driver once; both build sessions returned "Not logged in · Please run /login"
  within 2 seconds and the driver made its failed-twice stop (evidence
  `.harness/evidence/M63zt/start.md`). Likely cause, recorded not tested: the driver passes its
  sessions only GIT_TERMINAL_PROMPT, PATH and HOME (`server/scripts/e2e-driver-sessions.ts`).
  Owner chose, in plain words: "(1) Recommended: plan a small fix so the helpers can find your
  existing login, tested, with no password or key written to any file, then start the loop
  again" (rejected: leave the loop off and run steps by hand). Shown the write-up (existing
  sign-in only, minimal settings, nothing secret saved; a sign-in check before start; a plain
  stop for signed-out or out of usage; stop and ask if it cannot be done safely; then restart)
  and asked to change it: "I'd also like an update every time we find an issue with an overview
  of the issue and a notification and overview of the fix once it's planned". Told it changes
  the earlier phone-only-at-stops rule and that the updates do not pause the loop; agreed: "Yes,
  save it (Recommended)". Made by Claude while writing: see FR142's last sentence.
- **2026-11-07 — Typed command-running steps (FR143, AC141).** Fix loop round 4 (FR137 step 4):
  run 2026-11-07T14-14-05-354Z-25uzzn of test feature (a) failed with job a90c3bc7 *stuck* (step definitions failed their
  file checks 4 times, last on the typecheck: untyped `require("node:child_process")` and
  implicitly-any callback parameters). Diagnosis `.harness/evidence/e2e/2026-11-07T14-14-05-354Z-25uzzn/diagnosis.md`, its
  proposed fix taken. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own
  (Recommended)"); no requirements round and no question to the owner; the owner is told in the
  round log and by FR142's fix update. Made by Claude while writing (not shown to the owner): the
  Python branch gets the matching rule for consistency, as the diagnosis suggests; the Given
  sentence applies to both languages.

- **2026-11-07 — Runner answers package requests (FR144, AC142).** Fix loop round 5 (FR137 step 4):
  run 2026-11-07T14-58-24-832Z-h0kv01 of test feature (a) failed with job e2738316 waiting for package `react`, which the
  runner does not answer. Diagnosis `.harness/evidence/e2e/2026-11-07T14-58-24-832Z-h0kv01/diagnosis.md`, its proposed fix with the safer
  registry-only variant. The loop's plan-fix session stopped at FR137's test-assertion stop
  (two runner tests list `package/allow` as never-used). Agreement: owner, 2026-11-07, in chat after the loop's 15:29 test-change stop: "Yes, normal source only (Recommended)" (the stand-in approves packages only from the usual public library store for that language, says no to anything else, and the two tests are updated to match), then on the full write-up "Yes, write it and plan it (Recommended)". Made by Claude while
  writing (shown to the owner in the write-up and agreed): a refusal lets the run carry on rather
  than failing it; each request is answered once. Not shown: the "language's own registry" is
  `npm` for TypeScript and `pypi` for Python, the two registries the app knows.

- **2026-11-07 — Driver sessions load the harness (FR145, AC143).** The FR141 driver's headless
  sessions ran without the harness plugin (no `--plugin-dir`), so M63zr's and M63zw's build and
  review sessions followed the implement skill's steps by hand. Agreement: owner, 2026-11-07, in chat: "I want this fixed"; on timing "Stop it now, fix first (Recommended)"; on a missing harness "Stop and message me (Recommended)"; on the full write-up "Yes, write it and build it (Recommended)". The driver was
  stopped mid-way through M63zx's build (its uncommitted partial changes kept in git stash
  "M63zx partial build by driver session ..."; not reviewed). Made by Claude while writing
  (shown in the write-up and agreed): the folder default and a start option to change it; the
  check is the skill file plus the existing one-turn check session; mid-loop re-check before build
  and review only. Not shown: the new stop's internal kind name. Planned as M63zy, ahead of M63zx.

- **2026-11-07 — Red-stage finish nudge, timing-blind repeat guard (FR147, AC145).** Fix loop
  round 1 (FR137 step 4, labels restarted at 1 after the owner's "lets accept atleast 5 more
  loops"): run 2026-11-07T20-44-47-033Z-1ouptl, diagnosis
  `.harness/evidence/e2e/2026-11-07T20-44-47-033Z-1ouptl/diagnosis.md`, its proposed fix parts 1
  and 2. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made
  by Claude while writing (not shown to the owner): the diagnosis's optional automatic red check
  after one failing run and its optional test-path prompt note are left out; the timing patterns
  removed are the bracketed ms/s figures and `0m 0.010s` style figures. Planned as M63zza, before
  M64.

- **2026-11-07 — Markup checks accept ordinary forms (FR148, AC146).** Fix loop round 2 (FR137
  step 4, labels restarted at 1 after the owner's "lets accept atleast 5 more loops"): run
  2026-11-07T21-17-04-272Z-vjzpxi, diagnosis
  `.harness/evidence/e2e/2026-11-07T21-17-04-272Z-vjzpxi/diagnosis.md`, its proposed fix (writer
  prompt rule, review fail reason (5) with an example, focused prompt test). Agreement: FR137
  standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude while writing
  (not shown to the owner): the new review example is marked "expected verdict: fail" so the
  existing count of pass examples stays two; the contributing causes (a task split onto the same
  file and checks, the worker's wasted turns) are left out. Planned as M63zzb, before M64.

- **2026-11-07 — Quoted values written as {string} (FR149, AC147).** Fix loop round 3 (FR137
  step 4): run 2026-11-07T21-49-11-479Z-fi9mfd, diagnosis
  `.harness/evidence/e2e/2026-11-07T21-49-11-479Z-fi9mfd/diagnosis.md`, its proposed fix (all three
  parts: request rule with example, lint-failure hint, dropped-quotes hint; focused tests (a)-(c)).
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude
  in writing it (not shown to the owner): the rule is shown only when an approved step holds quoted
  text, and is placed so the user message is the same on every attempt; the checks are unchanged.
  Planned as M63zzc, before M64.

- **2026-11-07 — Code fixes first; step outlines written by the app (FR150-FR152, AC148-AC150).** Owner direction in chat,
  not a fix loop round. Agreement: owner, 2026-11-07 in chat: "Every fix should be deterministic or mechanical where possible I'm also open to fine tuning model weights if this will improve performance, constantly turning the prompts is helpful but can cause regression"; fine-tuning then withdrawn: "Leave the model fine tuning for now as I'd like to easily upgrade models in the future when newer better ones become available" (no fine-tuning is planned); on timing, asked "The loop is building its third fix of the night... I'd like to make two code changes. First, the loop picks a code fix over new instructions whenever one exists. Second, the app writes the outline of each test step itself, so the model only fills in the middle. When should I do this?", answered "After this fix (Recommended)"; on And/But steps, the owner suggested swapping And/But for the previous Given/When/Then and agreed it goes inside the outline change: "Perfect". Made by Claude in writing it (not shown to the owner): the code-first rule is
  checked mechanically through a required fix_kind (and why_not_code for a prompt-only fix) in diagnosis.json, a missing or
  wrong one counting as an unfinished diagnosis under today's retry rule; existing driver test fixtures that fake a
  diagnosis.json need fix_kind added, which waits for the owner's class-level OK. The outline change is TypeScript only
  (Python's behave expressions keep quotes around a named field, a different form; left for later); numbers stay literal
  text rather than `{int}`/`{float}` (a literal matches its own line and adds no parameter); steps with a `<placeholder>`
  get no outline; the reply format stays whole files, and the existing step-matching check is the presence check. The
  correction of copied or dropped quotes and unescaped characters (FR152 (2)) would change what existing slash and quote
  feedback tests see on attempt 1, so it waits for the owner's OK. (B) is split into two milestones by the sizing rule (nine
  criteria). Planned as M63zzd (FR150), M63zze (FR151), M63zzf (FR152), in that order, before M64. The fix loop restarts
  afterwards with --round 3 --feature e2e-front-end-screen.


- **2026-11-07 — Run table for the fix loop (FR153, AC151).** Owner direction in chat, not a fix loop round. Agreement: owner, 2026-11-07 in chat: asked "Instead of a monitoring tool like Langfuse, I suggested a small script that turns the saved test runs into a table: one row per run, showing which fix it had, how far it got and why it failed. It needs no new software. Should I add it after these changes?", answered "Yes, add it"; later: "Let's add the logging too before we kick the loop back off". FR150's standing rule (mechanical, deterministic code first) applies. Made by
  Claude in writing it (not shown to the owner): the table is a Markdown file beside the round log, rebuilt whole each time
  from the saved files (no database, no new package); "the fix it had" is read from the round log as the fix milestone of
  the entry before the run's own (fixes built outside the loop, such as M63zzd-M63zzf, are not named there and show as
  empty); tries are plain counts of step-definition model calls and check events per job; the driver refreshes it after
  run and diagnose steps and a table failure only logs. Planned as M63zzg, before M64, so it is in place before the loop
  is restarted.

- **2026-11-08 — Import mistakes in step files corrected by the server (FR154, AC152).** Fix loop round 1 (FR137
  step 4): run 2026-11-08T00-02-22-848Z-yqctm8, diagnosis
  `.harness/evidence/e2e/2026-11-08T00-02-22-848Z-yqctm8/diagnosis.md`, its proposed fix (fix_kind "code"; parts 1-3). Agreement:
  FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude while writing (not shown to the owner): Before and After are
  included with Given/When/Then in the missing-keyword correction (the diagnosis lists them); an aliased assert import and
  namespace imports are left alone; the corrections also run for jobs with no new steps. Planned as M63zzh, before M64.

- **2026-11-08 — Impossible starting steps stopped early, made-up world values caught (FR155, AC153).** Fix loop round 2
  (FR137 step 4): run 2026-11-08T00-54-34-640Z-2n0rkt, diagnosis
  `.harness/evidence/e2e/2026-11-08T00-54-34-640Z-2n0rkt/diagnosis.md`, its proposed fix (fix_kind "code"; parts 1-3, no
  prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude while
  writing (not shown to the owner): a "code crash" error is a TypeError, ReferenceError, SyntaxError or Node argument-type
  error; "in a row" counts red-gate runs only; the fallback if the new trap would change an existing expect line is to keep
  the auto-correction alone. Planned as M63zzi, before M64.

- **2026-11-08 — "New" checks that already pass are relabelled on the last try and before step code (FR156, AC154).**
  Fix loop round 3 (FR137 step 4): run 2026-11-08T02-16-06-446Z-xf39d4, diagnosis
  `.harness/evidence/e2e/2026-11-08T02-16-06-446Z-xf39d4/diagnosis.md`, its proposed fix (fix_kind "code"; parts 1-2, no
  prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude while
  writing (not shown to the owner): part 1 applies only when every mislabel sign of the last run is "new passed" and there
  is no Given/When error, so the existing keeps-working-failed and impossible-Given rules keep their outcomes; part 2
  recognises the command scenario by its When naming typecheck, build or lint and its Thens only expecting success, and
  falls back to the mislabel send-back when relabelling would leave no new scenario. Planned as M63zzj, before M64.

- **2026-11-08 — No rejection for a step the server put in; no "already passes" over missing files (FR157, AC155).**
  Fix loop round 4 (FR137 step 4): run 2026-11-08T03-38-33-579Z-9omrmd, diagnosis
  `.harness/evidence/e2e/2026-11-08T03-38-33-579Z-9omrmd/diagnosis.md`, its proposed fix (fix_kind "code"; parts 1-2, no
  prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude while
  writing (not shown to the owner): of the diagnosis's options for a put-in check holding an impossible step, both are
  kept, (a) open the untestable send-back when unused, else (b) stuck at once with a naming reason; for part 2 the
  stricter "only package.json" variant is not taken, the missing-quoted-file rule is. Planned as M63zzk, before M64.

- **2026-11-08 — Lost regex escapes doubled, folder-like world values corrected, clean files kept on a retry (FR158, AC156).**
  Fix loop round 5 (FR137 step 4): run 2026-11-08T04-42-14-864Z-yflmjz, diagnosis
  `.harness/evidence/e2e/2026-11-08T04-42-14-864Z-yflmjz/diagnosis.md`, its proposed fix (fix_kind "code"; parts 1-3, no prompt change). Agreement:
  FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude while writing (not shown to the owner): of the diagnosis's two options for part 1 the
  automatic correction (its preferred one) is taken, not a new trap; part 3 puts a clean file back only when this attempt's
  same check names it, then reruns the checks once. Planned as M63zzl, before M64.
- **2026-11-08 — Fixed checks for setup jobs; run table stage from the stop point (FR159-FR160, AC157-AC158).** Owner
  direction in chat, not a fix loop round, after 16 runs of e2e-front-end-screen with 0 passes, all stuck on job 1 while its
  checks were set up (`.harness/evidence/e2e/run-table.md`; last diagnosis
  `.harness/evidence/e2e/2026-11-08T05-45-48-220Z-rnnozp/diagnosis.md`). Agreement: owner, 2026-11-08 in chat: asked "Overnight the loop made 5 code fixes, but the test still never got past its first job ("add the React packages"). Each run found a new small way to get stuck while setting up the checks for that job. I think more of the same won't get there. What next?", answered "Fixed checks for setup (Recommended)" (option text: "Jobs that only set things up (add packages, create the project) get the same built-in checks every time instead of model-invented ones. I plan it, it gets built and reviewed (about an hour), then the loop runs again with 5 tries."). FR150's
  standing rule (deterministic, mechanical fixes first) applies. Made by Claude while planning (not shown to the owner): the
  setup-job rule is two optional lists on the feature plan's job items (`setup_packages`, `setup_files`), checked by code, not
  a guess from the job's wording; the server checks never run an install or use a temp folder; a "new" setup check is made only
  for something missing when the checks are built; a failing server check makes the job stuck at once (no model retry, no
  send-back); Python setup checks are left for later; the run-table stage reads the runner's "Where it stopped" line and
  falls back to today's value. Planned as M63zzm (FR159) then M63zzn (FR160), before M64; the fix loop restarts afterwards
  (`--round 0 --feature e2e-front-end-screen`, 5 tries) and its next run is the proof.

- **2026-11-08 — The test runner answers a job's own questions with its suggested option (FR161, AC159).** Fix loop
  round 4 (FR137 step 4), during the job-model trial: run 2026-11-08T07-38-26-452Z-z6mkfx, diagnosis
  `.harness/evidence/e2e/2026-11-08T07-38-26-452Z-z6mkfx/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt
  change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude while writing (not shown to the owner): the first option marked suggested is
  taken when several are; the diagnosis's optional app change (a feature job skipping its own question step) is not part of
  this fix and needs the owner's word. Planned as M63zzo, before M64.

- **2026-11-08 — A split task starts from the last commit; allowing react-dom sets the TypeScript config for React (FR162, AC160).**
  Fix loop round 5 (FR137 step 4), during the job-model trial: run 2026-11-08T08-00-05-876Z-w2iwb1, diagnosis
  `.harness/evidence/e2e/2026-11-08T08-00-05-876Z-w2iwb1/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt
  change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude while writing (not shown to the owner): of the diagnosis's
  four parts, 1 (reset after a split) and 3 (its fully mechanical option: the server sets `jsx` and `dom` when `react-dom` is
  allowed) are taken; parts 2 (read with no line range) and 4 (runner answers task questions) are left out because each would
  change an existing test's assertions, which the fix loop may not do without the owner. Planned as M63zzp, before M64.

- **2026-11-08 — The fixed check menu (FR163-FR167, AC161-AC166).** Owner decision in chat after 19 runs of
  e2e-front-end-screen with 0 passes (none reached the work on job 1; nearly every one stuck in the model-written check
  pipeline) and the job-model trial (qwen3.6:35b-a3b) hitting the same wall: owner chose "Fixed menu of checks (Recommended)",
  then "Plan the fixed menu". FR150's standing rule applies; no fine-tuning (the owner wants easy model upgrades).
  Owner answers, 2026-11-08, via question in chat, to the three defaults first planned (each overrode the default):
  (1) when to build a Python menu (default "Later"): "Now, alongside" -> FR167, M63zzv, before the restart; a Python job no
  longer keeps the old path once it is built; `check_menu_not_available` stays only for a language with no menu at all.
  (2) whether running-app / browser checks (clicking, typing, "pressing submit shows a message") may be left "not checked"
  (default "Accept for now"): "Add browser checks" -> FR166, M63zzu, before the restart; `not_checked` now covers only what is
  still outside the menu (dev server, HTTP and network, layout and CSS visibility, navigation, a page's own scripts).
  (3) the job model for the restart (default: back to the normal model): "Keep the trial model" -> M63zzt restarts the test
  server through `bash /Users/ryankenny/.phone-models-trial/test-server.sh` and passes it to the driver as `--test-server-cmd`;
  the job model stays `qwen3.6:35b-a3b` from `~/.phone-models-trial/job-model.json`; `~/.phone-models` is untouched.
  Made by Claude while planning (not shown to the owner): the strict format is today's proposal JSON (`{"phrase", "args"}`, the
  phrase an enum in the schema), with `new_step` removed and every blank typed and checked by code; the server renders the
  Gherkin; when no menu step fits, the model leaves that behaviour out of the checks and names it in `not_checked` (recorded,
  no new step code) and the task's own unit tests cover it, while a job that cannot form one valid "new" check goes stuck as
  today; menu mode is a switch (`checkMenu`, on in `main()`) so existing tests that script step definitions keep their
  assertions; the scenario review stays, the step-definition call, its review, the step-file tidy/lint/typecheck and every
  step-code correction are skipped for menu jobs; red-gate label slips are fixed by code where one check still fails properly,
  otherwise sent back once within the mislabel cap; the locked-check rung is skipped; the menu is append-only; the browser
  checks use a simulated browser (happy-dom with React's act and event dispatch inside the project's scenario run), not a real
  browser, because React's click, input and submit handling runs on document events that happy-dom dispatches and nothing the
  jobs check needs layout or a running server; happy-dom is pinned (20.12.0 is in the local bun cache) as a server dev
  dependency for this repo's tests and added by the server to a job project as exact dev dependencies, from the local cache,
  only when its checks use an open, type or click step; the Python runner is behave (kit `uv run behave`), with pyright strict
  and ruff over its step file. FR159 (M63zzm) is superseded; its partial build (branch m63zzm-fixed-setup-checks,
  `setupChecks.ts` in cb6abeab) is a source for the first menu's package, file and command steps. Planned as M63zzq (FR163),
  M63zzr (FR164), M63zzs (FR165), M63zzu (FR166), M63zzv (FR167), then M63zzn (FR160, unchanged), then M63zzt: the driver
  restarts with `--round 0 --feature e2e-front-end-screen`, 5 tries, on the trial model, before M64.

- **2026-11-08 — Every test run starts with no leftover project of the same name (FR168, AC167).** Fix loop round 1
  (FR137 step 4), during the job-model trial: run 2026-11-08T19-58-40-104Z-bc9ly9, diagnosis `.harness/evidence/e2e/2026-11-08T19-58-40-104Z-bc9ly9/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt
  change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude while writing (not shown to the owner): the diagnosis's
  part 1 (move aside before every run) is taken in a form that only stops, moves aside and restarts the test server when the
  test home's `projects.json` actually lists the feature's name, because doing it on every run would change the existing
  run-step test that expects exactly the calls status then start, and the fix loop may not change an existing test's
  assertions; the restart after a built fix is kept as it is. Parts 2 (runner wording for 409 `name_taken`) and 3 (tests) are
  taken as written. Planned as M63zzw, before M64.

- **2026-11-08 — A blank unit test command runs the project's own unit tests (FR169, AC168).** Fix loop round 2 (FR137 step
  4), during the job-model trial: run 2026-11-08T22-23-29-893Z-eejxrr, diagnosis
  `.harness/evidence/e2e/2026-11-08T22-23-29-893Z-eejxrr/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change).
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude while writing (not shown to
  the owner): of the diagnosis's three parts, 1 (the task's checks use the project's unit command for a blank one; the first of
  its two options) and 3 (tests) are taken; part 2 (filling the blank in when the plan is accepted) is left out because
  `taskPlan.test.ts:75` expects a blank command's plan to come back unchanged, and the fix loop may not change an existing
  test's assertions. Planned as M63zzy, before M64.
- **2026-11-08 — A scenario shared by two tasks with no file in common runs only on the later one (FR170, AC169).** Fix loop
  round 3 (FR137 step 4), during the job-model trial: run 2026-11-08T22-53-22-143Z-webw58, diagnosis
  `.harness/evidence/e2e/2026-11-08T22-53-22-143Z-webw58/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change).
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude while writing (not shown to
  the owner): the diagnosis's fix (gate a shared scenario only on the last task naming it, for plans and splits, with a
  `plan_normalised` event) is taken, narrowed to tasks that share no file, because `scripts/m51-live-jobs.test.ts` (~line 233)
  plans two tasks on the same file naming the same scenario and its assertions rely on the first being gated by it; the fix
  loop may not change an existing test's assertions. Done after acceptance, not inside `validatePlan`, so its tests are
  untouched. Planned as M63zzz, before M64.
- **2026-11-09 - A React component's test file (name.test.tsx and the other JavaScript/TypeScript test names) counts as a test file (FR171, AC170).** Fix loop
  round 4 (FR137 step 4), during the job-model trial: run 2026-11-08T23-43-21-112Z-g6w57k, diagnosis
  `.harness/evidence/e2e/2026-11-08T23-43-21-112Z-g6w57k/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change).
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude while writing (not shown to
  the owner): the diagnosis's fix is taken as written (widen `isTestFile`, share the extension list with `SOURCE_EXT`, hint
  names ".test.tsx", new tests); recon found no existing expect line that the wider rule changes. Planned as M63zzza, before M64.
- **2026-11-09 - Checks can open a plain web page and type, click and check it; empty field values, element-by-selector and moved misplaced steps (FR172, AC171).** Fix loop
  round 5 (FR137 step 4), during the job-model trial: run 2026-11-09T00-10-08-343Z-z3fndd, diagnosis
  `.harness/evidence/e2e/2026-11-09T00-10-08-343Z-z3fndd/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change).
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude while writing (not shown to
  the owner): the diagnosis's five fixes are taken in one milestone. Where it gave a choice, the choice that changes no existing
  test was taken: a new blank kind for the field value (not a wider `text`), a new selector step (not changing the tag step's
  blank). Its fix 4 ("reject only when moving would leave a group empty") is read as: a group that had steps may not be emptied
  by moving, so `checkMenuProposal.test.ts:59-62` (a lone misplaced Given step) is still refused. Fix 5's "cites only that rule"
  is read as: marked untestable, or citing rule (7) and no other numbered rule. Planned as M63zzzb, before M64.
- **2026-11-09 - A task is never told to put its test in the kit's placeholder file, and a `.tsx` task may change the TypeScript settings (FR173, AC172).** Fix loop
  round 2 (FR137 step 4), during the job-model trial: run 2026-11-09T01-27-32-233Z-1oypql, diagnosis
  `.harness/evidence/e2e/2026-11-09T01-27-32-233Z-1oypql/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change).
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude while writing (not shown to
  the owner): fixes 1 and 2 are taken, after acceptance beside `gateSharedScenariosLate` rather than inside `validatePlan`, and
  with their own event kinds rather than `plan_normalised`, because `jobsPlanSharedScenario.test.ts` counts `plan_normalised`
  events on a kit project with a `src/main.tsx` task; of fix 2's two options the plan-level one is taken (the kit's own
  `tsconfig.json` is left alone). Fix 3 (ladder retry after a split) is optional in the diagnosis and is not taken. Planned as
  M63zzzc, before M64.
- **2026-11-09 - A red-stage test file that crashes on load is sent back instead of locked, and missing bun:test names are added (FR174, AC173).** Fix loop
  round 3 (FR137 step 4), during the job-model trial: run 2026-11-09T02-15-53-178Z-3xz2oe, diagnosis
  `.harness/evidence/e2e/2026-11-09T02-15-53-178Z-3xz2oe/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change).
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude while writing (not shown to
  the owner): both parts are taken. Checked with bun 1.4.0 while writing: a missing module and a missing export also print
  `# Unhandled error between tests` with `0 pass`, so the crash rule keys on the error kind (ReferenceError, TypeError, or a
  SyntaxError other than export-not-found) and keeps those two as a valid red; a TypeError inside a test prints a `(fail)` line,
  not the between-tests block. The import fix runs inside `checkRedStage` before the lint so the lint and unit run see the fixed
  file. Planned as M63zzzd, before M64.
- **2026-11-09 - A worker read without line numbers reads from line 1, and only the first sub-task of a split inherits the parent's ladder (FR175, AC174).** Fix loop
  round 3 (FR137 step 4), during the job-model trial: run 2026-11-09T03-04-11-833Z-6elirq, diagnosis
  `.harness/evidence/e2e/2026-11-09T03-04-11-833Z-6elirq/diagnosis.md`, its proposed fix parts 1 and 2 (fix_kind "code"; no
  prompt change). The loop's plan-fix step stopped because part 1 changes the assertion of
  `server/src/http/jobsWorkerActions.test.ts` ~line 168 ("a read without line numbers" rejected with "missing a field").
  Owner's OK 2026-11-09, via the fix loop's question (Run 28): "Given that the 400-line cap stays exactly as it is, so the model can't get more text than it already can, should the loop rewrite that one check and build both parts of the fix?" Owner's answer, word for word: "Yes, both parts (Recommended)".
  Made by Claude while writing (not shown to the owner): a field present with the wrong type is still rejected; when only
  `end_line` is given, `start_line` is 1; the `bad`-list entry `'{"action":"read","path":"a"}'` in
  `server/src/jobs/workerActions.test.ts` ~line 30 checks the same old behaviour and is moved under the 2026-11-08 standing rule
  (recorded in follow_ups), since the owner's question named only the job-API check. Planned as M63zzze, before M64.
- **2026-11-09 - A hand-edited package list gets its lockfile updated at commit time, and a job with a stale lockfile goes stuck itself (FR176, AC175).** Fix loop
  round 5 (FR137 steps 3 and 4), during the job-model trial: run 2026-11-09T09-27-37-643Z-5qru72, diagnosis
  `.harness/evidence/e2e/2026-11-09T09-27-37-643Z-5qru72/diagnosis.md`, its proposed fix parts 1 and 2 (fix_kind "code"; no prompt change).
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude while writing (not shown to the owner): the commands run only when the
  manifest's dependency sections changed and the lockfile did not, so a package-request install and the browser-check packages
  install (both write the lockfile) run nothing extra and existing tests keep their recorded install lists; the Python frozen
  check is `uv lock --check`, because `uv sync --frozen` uses the lockfile as it is without checking it against
  `pyproject.toml`. Planned as M63zzzf, before M64.

- **2026-11-09 - A scenario that names a file its task cannot reach moves to the later task listing it, or the file is added to the task (FR177, AC176).** Fix loop
  round 1 (FR137 steps 3 and 4), during the job-model trial: run 2026-11-09T10-53-16-590Z-el70k7, diagnosis
  `.harness/evidence/e2e/2026-11-09T10-53-16-590Z-el70k7/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change).
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude while writing (not shown to the owner): the step runs after
  `gateSharedScenariosLate` and before the placeholder/tsconfig fix, on both the plan and split accept paths; a path already in
  the worktree counts as reachable so scenarios about files from earlier jobs stay put; `givenFilePaths` keeps its Given-only
  scope (the settled-command rule depends on it) and a new all-steps helper sits beside it. Planned as M63zzzg, before M64.
- **2026-11-09 - A red/green source task's missing or invalid test file and a test command naming no test file are filled in by the server before the plan check (FR178, AC177).** Fix loop
  round 1 (FR137 steps 3 and 4), during the job-model trial: run 2026-11-09T11-43-15-317Z-eufiln, diagnosis
  `.harness/evidence/e2e/2026-11-09T11-43-15-317Z-eufiln/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). The loop's plan-fix step stopped because the fix changes
  the assertions of `server/src/http/jobsPlanRedGreen.test.ts` 'a source task without test_file is re-planned with the reason' (re-plan expected). Owner's OK 2026-11-09, via the fix loop's question (Run 32), word for word (line breaks joined): "The loop stopped and is asking for your OK. The model keeps leaving one small task without a test file, so the plan gets turned down three times and the job stops. The proposed fix has the server fill in the missing test name itself and write down that it did. One existing test checks the old behaviour ("turn it down and ask again"), so that test would need updating to check the new behaviour instead. Changing what a test checks needs your OK. Your options: A. Yes, and then pause (my recommendation). The fix gets built. Then I stop the loop and plan points 1–3 before more hour-long runs. That's roughly a day of building, with no new runs during it. B. Yes, and keep the loop going. Same fix, and the runs carry on overnight finding one hole each, as now. C. Yes, and give a standing OK for this kind of test change from now on (point 4), so the loop stops less often. This can be combined with A or B. D. No. The loop stays stopped until a different fix is found." Owner's answer, word for word: "A".
  Agreement: that OK plus FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Option A also means: once this milestone is built and reviewed, the fix loop pauses (no new run of the test feature), and the owner's points 1-3 are planned before any more runs; neither is done by this milestone.
  Made by Claude while writing (not shown to the owner): the fill is a separate step before `validatePlan`, so `validatePlan`
  and its direct tests are unchanged; a command naming a different test file than `test_file`, and a `test_file` also listed in
  the task's files, are not filled (the diagnosis suggested appending to the former; left out as outside the owner-approved scope,
  so they are rejected as today); Python tests are named `tests/test_<base>.py`; the event is recorded only when the plan is
  accepted. Planned as M63zzzh, before M64.

- **2026-11-09 - Replay set of saved plan replies with a no-worse gate (FR179, AC178); the job model's plan form asks only for goal, files and checks, the server derives the rest (FR180, AC179); no server-written backup plan.** Owner's requirements round in chat after the fix loop paused under FR178 option A. Questions and answers, word for word:
  Q1 "Change 1 takes the fields the server can work out off the model's plan form, so the model can no longer get them wrong. A few existing tests send a plan with one of those fields wrong and check that it gets turned down. After this change, those plans get fixed and accepted instead, so each of those tests would need to check 'fixed and written down' rather than 'turned down'. I'd expect a handful of tests, and I'd list every one in the plan. Can I treat them as one group under a single OK, on the condition that each updated test checks the fix happened and was recorded?" Answer: "One OK for the group (Recommended)".
  Q2 "Change 2: when the model sends a broken plan three times, the server writes a plain plan itself instead of stopping the job. One catch: a task may only change 2 files, so 'one task with everything' isn't allowed. What should the server's plain plan look like?" Answer: "Please explain this change and its impacts". After a plain explanation (rare once change 1 is in, 2 of 32 runs stopped this way; cruder plan, slower jobs; would be marked; applies to the real app too; still stops with no usable files), Q2b "With that in mind: after three bad plans, what should the server do?" Answer: "Stop as today".
  Q3 "Change 3 keeps every plan the model ever really wrote and replays them through the server's checks in a few seconds, producing a score like '30 of 51 accepted'. Should that score be allowed to block a build?" Answer: "Block if it gets worse (Recommended)".
  Confirmation of the summary (replay first; smaller form second; no backup plan; afterwards restart the loop on the trial model with 5 tries and report the score before and after): "Yes".
  Made by Claude while writing (not shown to the owner): fixtures are committed under server/ with the context each reply needs, and a reply lacking context is counted "context incomplete"; the accepted list only grows; the driver appends new replies after each run; a supplied usable test file may be kept; the separate after-acceptance fix-ups are folded into one derivation step where they overlap.

- **2026-11-09 - Owner's OK for the seven M63zzzj test changes outside the FR180 (5) group OK (prompt-text and schema-shape checks; one still-turned-down plan expecting only its remaining reason).** Question, word for word: "The replay test is being built now; that piece needed nothing from you. The second piece (the smaller plan form) has a snag. Your group OK covers tests that change from 'turned down' to 'filled in and recorded'. The planner found 4 of those, and they're fine. It found 7 more that your OK doesn't quite cover: • 6 tests check the wording of what we ask the model, for example that the request still mentions 'test file' or the test command. Removing those from the form is the whole point of the change, so these checks would be updated to match the shorter request. • 1 test sends a plan with two problems: one the server can now fix, and one it can't. The plan is still turned down, but for one reason instead of two, so the test would expect just the remaining reason. None of these lets a bad plan through; they follow from the change you already agreed to. Can the build update these 7 as well?" Answer, word for word: "Yes, update all 7 (Recommended)". FR180 (5) reads with this: those seven listed assertion changes (M63zzzj Needs owner OK (1)-(7)) are agreed.

- **2026-11-09 - A red-stage test that never uses the task's code or can never pass is turned down before it is locked; wrong-package bun:test imports are moved; a broken runner name is a crash (FR181, AC180).** Fix loop
  round 1 (FR137 steps 3 and 4), during the job-model trial: run 2026-11-09T17-29-38-313Z-faso38, diagnosis
  `.harness/evidence/e2e/2026-11-09T17-29-38-313Z-faso38/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change).
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude in writing (not shown to the owner): the
  "uses the task's code" and "fixed values" steps run only when the caller passes the task's files (the job path), so direct
  `checkRedStage` tests are unchanged, and only on JS/TS test files; "fixed values" needs every `expect(...)` argument to be a
  literal, so one real check is enough; the crash rule is narrowed to bun:test names so a missing function under test stays a
  valid red; the diagnosis's fix 5 (send back to red from the green loop guard) is not taken in this milestone, as it changes
  loop-guard behaviour existing tests check. Planned as M63zzzk, before M64.

- **2026-11-09 - A red-stage test that reads a file this task may not create is turned down before it is locked; a task's goal no longer names another task's files (FR182, AC181).** Fix loop
  round 2 (FR137 steps 3 and 4), during the job-model trial: run 2026-11-09T18-33-53-308Z-tbjuyo, diagnosis
  `.harness/evidence/e2e/2026-11-09T18-33-53-308Z-tbjuyo/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). In plain words: the first step's test also checked two files a
  later step was meant to create, so it could never pass, and the red gate let it through; now such a test is sent back to be
  rewritten, and the plan's step description stops naming other steps' files.
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude in writing (not shown to the owner): of the
  diagnosis's two options for the plan wording (move the file into the task, or strip it from the goal) only stripping is taken,
  so the 2-file cap is never broken; files that already exist in the worktree at red time count as allowed (they were committed
  by earlier tasks or the project); which task owns a path is named only when the caller can tell. Planned as M63zzzl, before M64.
- **2026-11-09 - A red-stage test that has no checks at all, or whose test body always throws, is turned down before it is locked (FR183, AC182).** Fix loop
  round 3 (FR137 steps 3 and 4), during the job-model trial: run 2026-11-09T19-44-39-431Z-rbu9pd, diagnosis
  `.harness/evidence/e2e/2026-11-09T19-44-39-431Z-rbu9pd/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). In plain words: the third step's
  test checked nothing and always ended in an error, so it could never pass, and the red gate let it through because it only
  looked at tests with at least one check; now such a test is sent back to be rewritten before it is locked.
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude in writing (not shown to the owner): the
  new checks are separate helpers and `onlyFixedValueChecks` is not changed, so its existing tests stay as they are; a `throw`
  inside an `if`, `else` or `catch` counts as a hand-written check, so a test that checks by throwing on a wrong value is not
  turned down; the diagnosis's optional loop-guard change is not taken here (still open from M63zzzk, its own plan). Planned as
  M63zzzm, before M64.
- **2026-11-09 - A TypeScript job whose unit test draws a screen gets a simulated page for `bun test`, set up by the server (FR184, AC183).** Fix loop
  round 4 (FR137 steps 3 and 4), during the job-model trial: run 2026-11-09T20-40-12-856Z-44zbdm, diagnosis
  `.harness/evidence/e2e/2026-11-09T20-40-12-856Z-44zbdm/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). In plain words: the
  second job's screen and test were fine, but the test could not run because the test runner had no simulated page to draw on,
  and nothing the job could do would add one; now the server sets that page up whenever a job's test draws a screen.
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude in writing (not shown to the owner): the
  set-up is triggered by the test's own imports and by an allowed `@testing-library` install, not by a lone `react-dom` install
  (that would change the committed-file list an existing FR162 test checks); it also runs before a finished task's checks, since a
  retry resets the worktree; a failed set-up records an event and the checks run as today rather than the job going stuck; the
  diagnosis's optional red-gate guard is not taken here (its own plan). Planned as M63zzzn, before M64.
- **2026-11-09 - The red stage's checks no longer turn down a good test because of the server's own package install or a test's title (FR185, AC184).** Fix loop
  round 5 (FR137 steps 3 and 4), during the job-model trial: run 2026-11-09T21-48-31-247Z-c0sinu, diagnosis
  `.harness/evidence/e2e/2026-11-09T21-48-31-247Z-c0sinu/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). In plain words: the
  first job's test was good, but the server's checker turned it down twice: once blaming the worker for the package the server had
  just installed, and once mistaking the test's title for a file it may not read; now the checker counts every file the server
  changed in the task as the server's, ignores test titles and bare names of the task's own files, and never forbids a task's own
  file. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude in writing (not shown to the
  owner): an all-task-files rejection becomes a recorded checker fault rather than a turn-down; a worker's own add_package during red
  and the diagnosis's later Svelte loader note are not taken here (their own plans). Planned as M63zzzo, before M64.
- **2026-11-09 - Every real red-stage test is kept as a replay set, scored with good / fake labels and gated (FR186, AC185).** Owner's answer in chat, ~22:20Z, before going to bed.
  Question, word for word: "Do you want me to plan that now, so it's built after Run 38, the last try? Or wait and see how Run 38 goes first?" "That" being, word for word: "I'd extend the replay idea to tests: save every test the model has really written in the first, deliberately failing stage, and replay each one through the server's checks. Good tests must stay accepted; known fake tests must stay turned down. Fixes like tonight's would then be checked against dozens of real examples in seconds, instead of being found an hour later in a live run."
  Answer, word for word: "Yes plan so we can build then add 5 more loops after it I'm going to bed now"
  Plus FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). In plain words: save every first-stage test the
  model really wrote, replay each through the server's checks in seconds, keep good tests accepted and known fake ones turned
  down. Made by Claude while writing (not shown to the owner): "good" means the server accepted the test and the task was later
  committed; "fake" is read from the five diagnoses as a test that could never pass (so it covers tbjuyo's test reading another
  task's files and rbu9pd's always-throwing test, and 44zbdm, whose test the diagnosis calls fine, gives no fake); the c0sinu good
  test is labelled good by hand; checks that run the test or look at git's changed files are out of scope and named; a fixture is
  "context incomplete" only when its verdict would depend on a file-exists answer its saved run cannot give; wrong verdicts at
  baseline go on a known-wrong list that only shrinks; the driver adds new red tests unlabelled. "Add 5 more loops after it" is
  the fix loop's next round (5 tries) once this is built, not part of this requirement. Planned as M63zzzp, before M64.
- **2026-11-10 - A yes-or-no page setting check means what it says (FR187, AC186).** Fix loop round 2 (FR137 steps 3 and 4),
  during the job-model trial: run 2026-11-10T00-35-31-021Z-82swzo, diagnosis `.harness/evidence/e2e/2026-11-10T00-35-31-021Z-82swzo/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). In plain
  words: the app's button really was greyed out, but the frozen check looked for the word "true" where a web page stores nothing
  for a greyed-out button, so it could never pass; now the check treats yes-or-no settings as on or off, and the scenario check
  stores them in one standard form. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude in writing (not shown to the owner): "false" passes only when
  no element with the tag has the attribute (the diagnosis's wording); the boolean list is the HTML boolean attributes listed in
  FR187 (1); a raw `hidden="false"` on a plain page now counts as present (HTML's own rule); the runner's question-log fix rides
  along. Planned as M63zzzq, before M64.
- **2026-11-10 - A TypeScript job whose unit test uses jest-dom checks passes the typecheck (FR188, AC187).** Fix loop round 3 (FR137 steps 3 and 4),
  during the job-model trial: run 2026-11-10T01-21-09-928Z-6n0h3r, diagnosis `.harness/evidence/e2e/2026-11-10T01-21-09-928Z-6n0h3r/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). In plain
  words: the first job's screen test passed, but the type checker did not know the test helper that checks something is shown on
  the page, because that helper's type info is written for a different test tool; now the server adds the missing type info
  whenever a job's test uses that helper. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude in writing (not shown to the owner): the trigger is the
  test's own import of jest-dom (not package.json alone, so tests that never use it get no file); the file goes under `src/`,
  which the kit's tsconfig includes; the diagnosis's optional run-time registration in the preload file is not taken. Planned as
  M63zzzr, before M64.
- **2026-11-10 - A red-stage test whose file path climbs above the project is corrected or turned down before it is locked (FR189, AC188).** Fix loop round 4 (FR137 steps 3 and 4),
  during the job-model trial: run 2026-11-10T02-21-40-896Z-i35hy6, diagnosis `.harness/evidence/e2e/2026-11-10T02-21-40-896Z-i35hy6/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). In plain
  words: the helper wrote a starting test that looked for its files one folder too high, outside the project, so it could never
  pass, yet the app accepted and locked it; now the app corrects such a path when it can tell which project file was meant, turns
  the test down with a plain reason when it cannot, and does not count "file missing outside the project" as a fair failing start.
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude in writing (not shown to the owner): only calls
  whose first argument is the test's own folder and whose other arguments are all plain strings are corrected; the left-over path
  must be a task file or an existing file; the safety net applies only when every failure is a missing file outside the worktree;
  the side issue of the job ending on a task question is not taken. Planned as M63zzzs, before M64.
- **2026-11-10 - A whole-project command scenario is checked on the plan's last task, and a scoped package name is not a file path (FR190, AC189).** Fix loop round 5 (FR137 steps 3 and 4),
  during the job-model trial: run 2026-11-10T03-08-17-369Z-nclx53, diagnosis `.harness/evidence/e2e/2026-11-10T03-08-17-369Z-nclx53/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). In plain
  words: an early step of the plan had to prove the whole project builds, but the page file the build needs was only made in a
  later step and the early step was not allowed to make it, so it could never pass; and the planner took a package name for a file,
  which made the plan harder to repair. Now a check that runs a whole-project command waits for the plan's last step, and package
  names are never read as files. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude in writing (not shown to the owner): a scenario counts
  as whole-project when one of its steps uses the project-command phrase (not free text); in split mode it goes to the split's last
  task (the diagnosis's "deferred to the original plan's last task" option is not taken); the side issue of the runner not answering
  task questions is not taken. Planned as M63zzzt, before M64.
- **2026-11-10 - A red-stage test that names a task file by its short name next to the test counts as using it (FR191, AC190).** Fix loop round 1 (FR137 steps 3 and 4),
  during the job-model trial: run 2026-11-10T03-49-27-072Z-vzcoje, diagnosis `.harness/evidence/e2e/2026-11-10T03-49-27-072Z-vzcoje/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). In plain
  words: the helper wrote a good starting test for a new page three times, reading the page by its short name the normal way for a
  test kept next to it, but the checker only understood the page's full location, so it kept saying the test never looked at the
  page and told the helper to import a page that cannot be imported. Now the short name next to the test counts, as a sister check
  already does, and the advice for a page or style file says to read it. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude in writing (not shown to the owner): the diagnosis's optional
  second step (the advice wording) is taken, but only for candidate lists made wholly of non-importable files, so today's text is
  unchanged everywhere else; test titles are left out of the new match; the side issues (the split; the runner not answering task
  questions) are not taken. Planned as M63zzzu, before M64.
- **2026-11-10 - A scenario that checks a file is carried by a task that may edit that file (FR192, AC191).** Fix loop round 2 (FR137 steps 3 and 4),
  during the job-model trial: run 2026-11-10T07-02-53-766Z-j39xin, diagnosis `.harness/evidence/e2e/2026-11-10T07-02-53-766Z-j39xin/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). In plain
  words: the plan put the check for the app's start command on the step that installs the packages and also on a later settings
  step; the app's tidy-up moved the check to the later step only, which is not allowed to change the file the command lives in, so
  the check could never pass. Now a check about that file counts as naming it, and a check moved to a later step takes the file with
  it. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude in writing (not shown to the owner): the new rule covers only scenarios the
  shared-scenario step moved, taking the file from the task it was moved off (the diagnosis's "for each scenario" wording narrowed
  so today's placement is unchanged elsewhere); the diagnosis's optional hardening of the shared-scenario step is not taken (adding
  the file covers it); the side issues (the split; the runner not answering task questions) are not taken. Planned as M63zzzv, before M64.

- **2026-11-10 - A hand edit to the package lists re-installs before the next check, react pairs install together, and a split goal names only its own files (FR193, AC192).** Fix loop round 3 (FR137 steps 3 and 4),
  during the job-model trial: run 2026-11-10T07-48-47-032Z-7j7v7s, diagnosis `.harness/evidence/e2e/2026-11-10T07-48-47-032Z-7j7v7s/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). In plain
  words: the builder ended up with two React parts at versions that refuse to work together; when it corrected the numbers in the
  package list, nothing re-installed them until the step was finished, which it never could be, so the same error came back every
  time; the step was then split into pieces whose descriptions named files they were not allowed to touch. Now a change to the
  package list re-installs at once, the two React parts are always installed at the same version, and such a split is sent back.
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude in writing (not shown to the owner): all three of the diagnosis's
  code fixes are taken in one milestone; the split rule applies in split mode only, so plan-mode goal-path removal (FR182 (3)) is
  unchanged; the react pairing applies only when the partner is already listed in package.json; the side issue (the runner not
  answering task questions) is not taken. Planned as M63zzzw, before M64.
- **2026-11-10 - In a red/green job, a plan task that only edits test files is not turned down for having no separate test file (FR194, AC193).** Fix loop round 4 (FR137 steps 3 and 4),
  during the job-model trial: run 2026-11-10T09-15-42-004Z-3eoj75, diagnosis `.harness/evidence/e2e/2026-11-10T09-15-42-004Z-3eoj75/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). In plain
  words: the second job's plan kept including a step that only updates existing tests, which the owner had asked for; the server
  insisted every step have its own separate test, could not work one out for a step that is already only tests, and asked the model
  for something its answer form cannot carry, so all three tries failed. Now a step made only of test files needs no separate test.
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude in writing (not shown to the owner): only the diagnosis's
  fix (1) (the check skips test-only tasks) is taken; the derivation is left as it is, because deriving a command from the task's
  own files would change an existing test's expected "" (M63zzzj-AC179b) and the blank command already runs the project's unit
  command; option (2) (merging a test-only task into a source task) and rewording other test_file reasons are not taken. Planned as
  M63zzzx, before M64.
- **2026-11-10 - A red-stage test naming its task's own file with a "./" path next to it is not turned down as outside the task (FR195, AC194).** Fix loop round 5 (FR137 steps 3 and 4),
  during the job-model trial: run 2026-11-10T09-50-36-124Z-q4z53o, diagnosis `.harness/evidence/e2e/2026-11-10T09-50-36-124Z-q4z53o/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). In plain
  words: the second job's first step had a test that pointed at the step's own style file the usual way, "this folder, App.css";
  the checker read that from the project's top folder instead of the test's folder, so it twice told the worker it was testing a
  file outside its step, which left no way forward. Now such a path is read from the test's own folder, and a wrongly flagged own
  file is dropped as a checker fault. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude in writing (not shown to the owner): the
  diagnosis's fixes (1) to (3) are all taken; the third rejection and the worker's question are follow-on effects, not separate
  fixes. Planned as M63zzzy, before M64.

- **2026-11-10 - Path tidier, certain-only out-of-task check and resume from a saved run (FR196, FR197, FR198; AC195-AC197).** Owner's requirements round in chat.
  Question, word for word: "Do you want me to plan those two fixes and test them on saved runs first (my recommendation, roughly half a day before the next loop)? Or should I just build the Run 48 fix and start another 5 runs now, which is quicker but will probably hit the next path-spelling variant?" The two fixes, word for word: "1. One path tidier for the whole server. Every file path goes through the same function, whether it's written ./x, /x, x, or relative to the test's folder. This would also cover the unbuilt Run 48 fix. 2. Stop the file check from blocking a test when it can't be sure. Today it rejects the test outright, and a wrong rejection kills the job. Instead it would only flag clear cases, like a path climbing out of the project. A wrongly blocked test costs a whole run; a wrongly allowed one gets caught later anyway. 3. Replay before running. Feed both changes the saved tests from past runs before the next loop, so we know they help before spending another 5 hours."
  Answer, word for word: "Yes plan these fixes, is there a way where we can run each increment on a saved run and then update the saved run with this run to allow us to very quickly iterate through the issues rather than rerunning from scratch each time"
  Build order, owner's words 2026-11-10, word for word: "Let's do the resume from saved run approach" (relayed by the coordinator: build the resume milestone first, then the path tidier,
  then the out-of-task check, so each of those two can be tried by resuming Run 48 at its stuck task instead of a fresh run).
  Plus FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). In plain words: one function decides what a file path means everywhere; the test-file check only blocks a test
  when it is sure; and a test run can start again from just before the step that got stuck, on the new code, with each resumed run
  saved as the next starting point. Made by Claude while writing (not shown to the owner): the Run 48 fix (commit a02cb854's diagnosis)
  is part of FR196, not a separate milestone; model-written absolute plan paths keep today's turn-down (the web-root reading applies
  to server-added and stored paths and to test paths); the certain-only rule is an explicit option the job's red check and the red
  replay pass, so callers without it keep today's behaviour and its existing tests; "owned by a later job" means named word for word
  in a later job's planned request; a run id is tied to its snapshot by a written run.json or an exact feature-id match, never by
  timestamps; the restore copies (never moves) so a checkpoint can be reused; the rewind edits saved records with the server stopped
  and then uses the existing resume route, and anything it cannot set exactly means a fresh run; a pass from a checkpoint needs one
  fresh full run before it counts. Planned as M63zzzz (FR198), M63zzzza (FR196), M63zzzzb (FR197), in that order, before M64.
- **2026-11-10 - Owner's OK for the two listed test changes (M63zzzz Needs owner OK (1), M63zzzza Needs owner OK (1)).** Question 1, word for word: "The plan is ready: resume from a saved run first, then the shared path tidier, then the softer file check. Two of the steps would mean changing one line in an existing test, and each has a workaround that changes no test. First one: the run table gets a new 'resumed from' column, and an existing test checks that the table is exactly 12 columns wide. May that test's number change from 12 to 13?" Answer: "Yes, 12 to 13 (Recommended)". Question 2, word for word: "Second one: the path tidier will store file paths the model writes in one tidy form, so './package.json' is saved as 'package.json'. One existing test expects the './' to be kept. May that test expect the tidy form instead?" Answer: "Yes, tidy form (Recommended)". Those two assertion changes are agreed exactly as listed in the milestones; any other existing assertion change is still a stop.
- **2026-11-10 - Owner's OK extended to e2e-run-table.test.ts :134 and :136 (M63zzzz BLOCKED question).** Question, word for word: "Good news first: resume-from-saved-run works. The build picked up Run 48 at its stuck step on the new code, and it got there in about 2 minutes instead of 12 to 28. It stopped at the same spot, as expected. The build then paused on one small point. You OK'd changing the run table test from 12 columns to 13 for the new 'resumed from' column. The same test file has two more checks that count the columns or read the last one by its position, so they'd need the same 12-to-13 update. Your OK covered only the first line, so it stopped to ask. May it update those two the same way?" Answer, word for word: "Yes, update both (Recommended)". Then, word for word: "Fix and then do 10 runs of the loop": after M63zzzz, M63zzzza and M63zzzzb are DONE the fix loop (FR137) runs up to 10 runs (two rounds of 5).
- **2026-11-10 - A plan task whose scenarios are all "keeps working" is folded into a building task, or run as a check only (FR199, AC198).** Fix loop round 1 (FR137 steps 3 and 4):
  run 2026-11-10T21-57-38-393Z-3lrcym, diagnosis `.harness/evidence/e2e/2026-11-10T21-57-38-393Z-3lrcym/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). In plain
  words: the second job's planner made a step that only re-checked that the page still had its header, box and button; there was
  nothing to build, so the rule that a test must fail before the work is done could never be met, and the job stopped. Now such a
  step is folded into the step before it, and if it is the only step it is just checked and passed. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude in writing (not shown to the owner): the diagnosis's parts (1) and (3) are taken; part (2)
  (cover only new scenarios and change the planner text) is not, because it would change what existing tests check
  (jobsPlanReplay01.test.ts:95 and :107, jobsPlanThirdAttempt.test.ts:161); parts (1) and (3) fix this run without it. The fold is
  plan mode only so the split's "2 or more tasks" rule is untouched. Planned as M63zzzzc, before M64.
- **2026-11-10 - A red-stage test naming a task file with the wrong file ending is corrected, and a locked test that clashes with the scenarios goes back to red (FR200, AC199).** Fix loop round 2 (FR137 steps 3 and 4):
  run 2026-11-10T22-54-57-027Z-xpsbb1, diagnosis `.harness/evidence/e2e/2026-11-10T22-54-57-027Z-xpsbb1/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). In plain
  words: the first job's test asked for the page's script with a ".js" ending while the approved checks asked for ".ts"; the test was
  locked, so no page could pass both and the job stopped. Now a near-miss file ending is corrected to the planned file, and a locked
  test that keeps clashing with the approved checks is sent back to be rewritten. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude in writing (not shown to the owner): both
  parts of the diagnosis are taken; the corrections go in a new result field rather than `pathsCorrected`, because existing tests
  compare `pathsCorrected` entries and the climbing-path event and feedback texts exactly; only JavaScript/TypeScript file endings are
  matched, to keep the rewrite narrow; the clash is confirmed by one extra scenarios run on the tree where the unit check failed,
  because the green checks stop at the first failure and an ordinary "unit fixed, scenarios still failing" step is not a clash. Planned
  as M63zzzzd, before M64.
- **2026-11-11 - A locked red test that passes alone but fails alongside the other tests, or that the worker keeps trying to change, goes back to red once (FR201, AC200).** Fix loop round 3 (FR137 steps 3 and 4):
  run 2026-11-11T00-26-16-109Z-ipthuz, diagnosis `.harness/evidence/e2e/2026-11-11T00-26-16-109Z-ipthuz/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). In plain
  words: the second job's locked test contradicted itself (one test counted requests in a list an earlier test had already added to,
  and an older test said the box clears at once while this step said only after the reply), so no app code could pass it and the job
  stopped. Now the app re-runs a failing test on its own; if it passes alone, or if the worker keeps asking to change the locked test,
  the test is sent back once to be rewritten. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude in writing (not shown to the owner): parts (1) to (3)
  of the diagnosis are taken; part (4) (a web address added to the plan's file list) is left out because it did no harm in this run and
  is a separate plan change; isolation runs are for `bun test` projects only and at most 3 names, to keep the extra runs small; (2) and
  (3) share one go-back per task so a task cannot cycle. Planned as M63zzzze, before M64.
- **2026-11-11 - Resume reads only the run's own feature; jest added to the bun:test names (FR202, FR203; AC201, AC202).** Owner's answers in chat
  2026-11-10/11, after the fix loop batch started 2026-11-10 21:57Z (owner: "Fix and then do 10 runs of the loop") stopped after 4 runs at
  round 3 plan-fix with kind fix-needs-test-change (run 2026-11-11T03-20-52-773Z-66jqk4, `.harness/evidence/e2e/driver/outcome.json`).
  Q1, word for word: "The loop stopped after 4 of its 10 runs. Its next fix would teach the server one more word that tests commonly use ('jest', as in jest.spyOn). An existing test checks that the server knows exactly 10 such words, so adding an 11th means that check would say 11. It's the same kind of change as the 12-to-13 table column. May the loop update that check and carry on?"
  Answer, word for word: "Yes, 10 to 11 (Recommended)"
  Q2, word for word: "I also found why none of the 4 runs picked up from a saved run: every one started from scratch. There's an old leftover from a test on 6 November in the test server's folder. The resume step counts it as a second feature and gives up to be safe. Fix: make the resume step only look at this test's own feature. Should I fix it before the loop carries on?"
  Answer, word for word: "Fix it first (Recommended)"
  Plus FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)") and FR150 (code fixes first). In plain words: the resume
  step now looks only at the run's own feature, so a leftover from another test no longer makes every run start from scratch; and the
  server registers jest-dom's matchers when a test uses them and knows `jest` as a bun:test word. The Q1 OK covers exactly one existing
  assertion, server/src/jobs/redCrash.test.ts:181 (`expect(BUN_TEST_NAMES).toEqual([...])`, 10 names to 11 with "jest"); any other
  existing assertion change is still a stop. Made by Claude in writing (not shown to the owner): the run's feature is picked by its
  evidence feature id first, then run.json, then the project name; the jest-dom matcher detector is new, so needsJestDomTypes and its
  tests are unchanged; the run-time registration is a second preload file with its own event kind, so the existing dom_test_preload_set
  events and texts are unchanged; diagnosis item 3 (a red-step load check) and the side note (`console.log` taken as a task file) are not
  taken. Planned as M63zzzzf (FR202, built first) and M63zzzzg (FR203, fix loop round 4), before M64.
- **2026-11-11 - A climbing test path through a folder variable is caught, and a "new" scenario's task may edit every file it checks (FR204, AC203).** Fix loop round 3 (FR137 steps 3 and 4):
  run 2026-11-11T08-06-04-160Z-dv17lz, diagnosis `.harness/evidence/e2e/2026-11-11T08-06-04-160Z-dv17lz/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). In plain
  words: the first job's step test looked for its files one folder too high because it kept the folder in a variable first, which the
  guard missed; and the step had to add the start command to the project settings file but was not allowed to edit it. Now the guard
  follows the variable, and a step carrying a new check may edit every file that check reads. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude in
  writing (not shown to the owner): diagnosis parts 1 and 2 are taken; the fallback in part 1 (rejecting a red failure whose only
  errors are missing files outside the worktree) is left out, to keep the change to the source-based check; a reassigned name is not
  treated as an alias, to stay certain. Planned as M63zzzzh, before M64.
- **2026-11-11 - A step whose work is already done is counted done, an unrendered component's props are turned down, and a forced test goes back to red once (FR205, AC204).** Fix loop round 4 (FR137 steps 3 and 4):
  run 2026-11-11T08-48-27-072Z-zuagv3, diagnosis `.harness/evidence/e2e/2026-11-11T08-48-27-072Z-zuagv3/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). In plain
  words: the second job's first step was split in two, and the first half had already added the input box and the button, so the
  second half's honest test passed at once and was wrongly called useless; the model then wrote a test that can never pass, which was
  locked in. Now a step whose checks already pass after an earlier step is counted done, a test reading an unrendered component's
  props is turned down, and a locked test pushed that way goes back to red once. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude in
  writing (not shown to the owner): part 1 runs after red's unit run passes (the diagnosis's second option), not before every red
  stage, and only for a task after the first whose files an earlier task lists, so jobs where no earlier task touched the files keep
  today's flow and order of checks; the new test is committed alone as the task's proof; part 3 is narrowed to a red test accepted
  after a "passed before any code" turn-down, at the point the ladder would split or ask, so the other green ladders keep today's
  steps. Planned as M63zzzzi, before M64.
- **2026-11-11 - A unit check that passes on the last allowed turn is saved as a finish, and allowed packages come back after a reset (FR206, AC205).** Fix loop round 5 (FR137 steps 3 and 4):
  run 2026-11-11T10-38-00-935Z-t3w504, diagnosis `.harness/evidence/e2e/2026-11-11T10-38-00-935Z-t3w504/diagnosis.md`, its proposed fix (fix_kind "code"). In plain
  words: the first job's first step wrote working code and its test passed on the very last allowed turn, but the server stopped
  before checking and saving it, and half the turns went on asking again for packages the owner had already allowed, because the
  split started over without them. Now a passing test on the last turn is checked and saved like a finish, and allowed packages come
  back after a reset. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude in writing
  (not shown to the owner): part 1 takes the at-the-cap form only (not the simpler run-checks-on-every-passing-check form), so
  today's check order is kept; part 2 restores only allowed, installed packages missing from the manifest at the reset commit, so
  committed packages and refused ones are untouched. Planned as M63zzzzj, before M64.
- **2026-11-11 - A React test that reads the page before React has drawn it is fixed at red, and the test helpers come back after a reset (FR207, AC206).** Fix loop round 1 (FR137 steps 3 and 4):
  run 2026-11-11T12-22-07-557Z-r61via, diagnosis `.harness/evidence/e2e/2026-11-11T12-22-07-557Z-r61via/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). In plain
  words: the first job's locked test checked the page before React had drawn it, so no code could ever pass it; and after a fresh
  retry the server put the packages back but not the extra test checks, so a test that had been passing started failing too. Now the
  server wraps that kind of test so React finishes drawing first (or turns it down when it cannot be sure), and sets the test helpers
  up again at the start of every attempt after a reset. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude in writing (not
  shown to the owner): diagnosis parts 1 and 2 are taken; part 1's "also before every worker unit check" is left out, since the
  attempt-start call covers the reset and keeps today's check path; part 2 takes the auto-correct form (wrap in `act`, as paths and
  file endings are corrected today), with a turn-down only when the rewrite is not certain. Planned as M63zzzzk, before M64.
- **2026-11-11 - A step that says it wrote its test but did not is told so and carries on, instead of losing a whole try (FR208, AC207).** Fix loop round 2 (FR137 steps 3 and 4):
  run 2026-11-11T16-45-52-018Z-88akbb, diagnosis `.harness/evidence/e2e/2026-11-11T16-45-52-018Z-88akbb/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). In plain
  words: after the first job's step was split, the model said it had written the test but had written nothing; the server counted
  that as a whole failed try, and it was the last try before asking the owner, so the job stopped. Now the server tells the model at
  once that the test is still missing and lets it carry on in the same try; a second such slip in the same try fails it as today.
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude in writing (not shown to the owner): the diagnosis allows at most two send-backs per attempt (or
  leaving it to the loop guard); one is taken, which covers the run and keeps the extra made-up answers in existing tests to one per
  attempt; the bounce records only an event (no red check or stage entry), so existing check counts stay as they are; the side note
  about the split dropping the passed red test is not taken. Planned as M63zzzzl, before M64.
- **2026-11-11 - A browser test file is kept out of the quick unit test run, so the unit check no longer fails on a test it cannot run (FR209, AC208).** Fix loop round 3 (FR137 steps 3 and 4):
  run 2026-11-11T19-07-04-960Z-rr9vcm, diagnosis `.harness/evidence/e2e/2026-11-11T19-07-04-960Z-rr9vcm/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). In plain
  words: the last job added a browser test file, and the project's quick unit test run picked it up too and failed on it every time,
  whatever the code; the planned checks needed that exact file, so the model could only ask, and nobody answers during a test run. Now
  the server notices a browser test file and tells the quick unit test run to skip it. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude in writing (not
  shown to the owner): diagnosis parts 1 and 2 are taken; part 2's fallback (an explicit file list for the unit check) is left out,
  because bun 1.4.0's `pathIgnorePatterns` was checked by hand and works for both `bun test` and `bun run test`; part 3 (treating a task
  question whose every option removes a required file as a failed attempt) is not taken, because telling that from the options' free
  wording is a guess, not a certain check (FR150), and with parts 1 and 2 this run's question no longer arises. Planned as M63zzzzm, before M64.
- **2026-11-11 - A garbled file list in a plan is caught, and the files a job's request names are always allowed, so a task is not blocked from files it was asked to make (FR210, AC209).** Fix loop round 4 (FR137 steps 3 and 4):
  run 2026-11-11T21-18-17-225Z-ac098s, diagnosis `.harness/evidence/e2e/2026-11-11T21-18-17-225Z-ac098s/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). In plain
  words: the first job's plan glued several file names into one long garbled name, so the job was not allowed to create three files its
  own request asked for, and the starter kit's style checker also rejected the styling lines the job had to write. Now the server cuts
  apart or sends back a glued file name, adds the files the request names to the plan, and the starter kit's style checker accepts the
  styling lines. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude in writing (not shown to the owner): all three diagnosis
  parts are taken; for part 3 the kit's lint setting is changed rather than adding the lint config to a task's files, since it is one
  fixed setting and keeps task file lists as the plan wrote them; a request path that fits no task by its goal is left unplaced rather
  than guessed (FR150). Planned as M63zzzzn, before M64.
- **2026-11-12 - A test that loads code under a name that does not exist is corrected or sent back before work starts, so a task is not stuck on a test it can never pass (FR211, AC210).** Fix loop round 5 (FR137 steps 3 and 4):
  run 2026-11-11T23-41-14-309Z-7ucvha, diagnosis `.harness/evidence/e2e/2026-11-11T23-41-14-309Z-7ucvha/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). In plain
  words: the second job's test loaded the word counting code under the wrong name, and the server let that test through because it
  mixed the name up with a text file of the same name. Once the test was locked in, the job could never pass. Now the server only
  matches a loaded name to real code files, corrects the name when exactly one existing file has the code the test asks for, and
  otherwise sends the test back with the right file named. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude in writing (not shown to the owner): all
  three diagnosis parts are taken; `.svelte`, `.vue` and `.json` are kept as importable endings beside the diagnosis's list so imports
  that match today still match; when the imported names cannot be read (a dynamic import read by key) there is no correction, only the
  send-back (FR150); the run's two faulty red tests are labelled fake in the replay set. Planned as M63zzzzo, before M64.
- **2026-11-12 - A test that loads the task's own new file by a wrong path is corrected to that file, or sent back with the exact path to write (FR212, AC211).** Fix loop round 6 (FR137 steps 3 and 4):
  run 2026-11-12T01-58-38-164Z-twm6jh, diagnosis `.harness/evidence/e2e/2026-11-12T01-58-38-164Z-twm6jh/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). In plain
  words: the task was to add a small front-door file that passes the counting function on. The model's test kept pointing at the
  wrong place for that new file, three times, and the server only said "use the code" without saying which path was wrong; on the
  third try it even pointed the test at the counting file instead. Now the server points the test at the task's own new file when
  exactly one file fits, and otherwise tells the model the exact path to write. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude in writing (not shown to the owner): both
  diagnosis parts are taken; found at planning (not in the diagnosis) that FR211 (2) rewrote attempt 3's `../index` to `./countWords`, so
  the task-file rewrite runs before FR211 (2) and its rewrites are not offered to it; the package name comes from the worktree's
  package.json through a new optional input; the longer send-back is a new function so `usesNoTaskFileReason` and its tests stay as
  they are (FR150). Planned as M63zzzzp, before M64.
- **2026-11-12 - In the first-test step, the check after each edit no longer tells the model to fix what the server fixes itself, or the missing file the next step writes (FR213, AC212).** Fix loop round 7 (FR137 steps 3 and 4):
  run 2026-11-12T03-16-36-176Z-cm9zin, diagnosis `.harness/evidence/e2e/2026-11-12T03-16-36-176Z-cm9zin/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). In plain
  words: while writing the first, failing test, the model was told after every edit to fix two things that were fine: the test's own
  missing code file (which is the whole point of a failing test) and some test words the server adds by itself later. It kept
  deleting the useful parts of the test until it ran out of tries. Now that quick check leaves those out and says what the server
  will do instead. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Made by Claude in writing (not shown to the owner): both
  diagnosis parts are taken, but part 1's repairs are worked out in memory at edit time instead of written back to the file, because
  writing them at edit time would move the red check's existing repair events and feedback (jobsRedCrash AC173 (c) counts one
  `red_test_imports_added` event before red_passed; jobsRedEndings AC199 expects the "The server changed ..." text after finish), which
  would change existing tests' assertions; the red check still writes and reports every repair as today (FR150). Planned as M63zzzzq, before M64.
- **2026-11-12 - The first-test check now turns down a test that reads a missing file outside the project, even when other tests fail for real reasons and even when the path is written relative (FR214, AC213).** Fix loop round 8 (FR137 steps 3 and 4):
  run 2026-11-12T08-02-22-353Z-vs5mqp, diagnosis `.harness/evidence/e2e/2026-11-12T08-02-22-353Z-vs5mqp/diagnosis.md`, its proposed fix steps 1 and 2 (fix_kind "code"; no prompt change). In plain
  words: the model wrote a test that looked for the project's settings file one folder too high up, so it could never pass. The early
  check only caught that kind of test when every failure was such a read and the path was written in full, so it let this one through
  and locked it. Now the check works out where a relative path really points and turns the test down if any failure is a read from
  outside the project, naming the test, so it is rewritten before it is locked. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)").
  Owner's one-off OK (2026-11-12, top session, word for word): "Catch it early (Recommended)" - to change what the existing tests in
  server/src/jobs/taskRedGreenClimbing.test.ts check where they accept an outside-the-project ENOENT read mixed with real failures, or a
  relative outside path: "keeps an outside read plus an assertion failure as a valid red" and the outsideEnoentOnly case "is null when
  another error is mixed in, when nothing failed, or when the path is relative" (only its mixed-error and relative-path parts). Not a
  standing rule; any other existing assertion change is a stop. Made by Claude in writing (not shown to the owner): step 3 of the
  diagnosis (green-stage send-back) is not planned; the ENOENT is matched to the next fail line because bun prints the error before it.
  Planned as M63zzzzr, before M64.
- **2026-11-12 - A feature plan that puts a job's files in the harness's own checks folder is now turned down straight away, and the call-the-function check may use an empty input (FR215, AC214).** Fix loop round 10 (FR137 steps 3 and 4):
  run 2026-11-12T11-29-24-017Z-g48dmq, diagnosis `.harness/evidence/e2e/2026-11-12T11-29-24-017Z-g48dmq/diagnosis.md`, its proposed fix steps 1 and 2 (fix_kind "code"; no prompt change). In plain
  words: the model planned two of three jobs as files inside the folder the harness keeps for its own checks, where checks may not look,
  so those jobs could never be checked and six tries were refused. Now the plan step refuses such a plan with a plain reason, so the model
  plans ordinary test files elsewhere. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)").
  Made by Claude in writing (not shown to the owner): the folder list follows the feature's language as checkBlank does; a bare word
  "features" with no "/" is not treated as a path; the secondary empty-input change is dropped if it would change an existing assertion.
  Planned as M63zzzzs, before M64.
- **2026-11-12 - A feature plan whose job only adds tests for an earlier job is now turned down, and a feature job whose checks already pass when it starts is ended as already done instead of getting stuck (FR216, AC215).** Fix loop round 11 (FR137 steps 3 and 4):
  run 2026-11-12T12-36-19-678Z-572c8x, diagnosis `.harness/evidence/e2e/2026-11-12T12-36-19-678Z-572c8x/diagnosis.md`, its proposed fix layers 1 and 2 (fix_kind "code"; no prompt change). In plain
  words: the plan's second job was only "add tests" for the first job's code, but the first job had already written that code and its
  tests, so every check the second job tried already passed and the rule that a new check must fail first left it stuck. Now the plan
  step refuses a tests-only job that builds on an earlier job and asks for its test cases to be folded into that job; and if a job's
  planned checks are already all passing when it starts, the job is ended as already done and the feature moves on. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)").
  Made by Claude in writing (not shown to the owner): "tests-only" is judged from the title's opening words plus every named path being
  a test file; the safety net acts only on the check run recorded for the previous job and only for feature jobs; an already-done job
  ends without a commit or sign-off. Planned as M63zzzzt, before M64.
- **2026-11-12 - In a menu job, a review objection that no rewrite can answer is now set aside, and a check value with a line break is ruled out by the reply form and refused readably (FR217, AC216).** Fix loop round 2 (FR137 steps 3 and 4):
  run 2026-11-12T14-26-47-866Z-smr8pj, diagnosis `.harness/evidence/e2e/2026-11-12T14-26-47-866Z-smr8pj/diagnosis.md`, its proposed fix steps 1 and 3 (fix_kind "code"; no prompt change). In plain
  words: the checking model objected to the opening line every check must start with, the only one the menu has, and to the two
  feature checks the writing model is not allowed to change; the code passed that on as something to fix, so every rewrite was
  refused and the job ran out of tries. Now such objections are set aside with a note, and the reply form rules out values with a
  line break, whose refusal is shown on one line. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)").
  Made by Claude in writing (not shown to the owner): diagnosis step 2 (own phrase list per group, and putting the one Given in first)
  is not planned because it would change what two existing tests check (jobsCheckMenu.test.ts:144, checkMenuMoveGroup.test.ts:55);
  rule (b) also requires the reason to quote no When or Then step; the escaped form is used only for a value holding a line break, so
  every other refusal reads as today. Planned as M63zzzzu, before M64.
- **2026-11-12 - A test file with no line saying where its test helpers come from now gets that line added, and a split job keeps each check only on the part that can pass it (FR218, AC217).** Fix loop round 3 (FR137 steps 3 and 4):
  run 2026-11-12T15-25-06-342Z-ihrhde, diagnosis `.harness/evidence/e2e/2026-11-12T15-25-06-342Z-ihrhde/diagnosis.md`, its proposed fix steps 1 and 2 (fix_kind "code"; no prompt change). In plain
  words: the model's test file used the test helpers without saying where they come from; the early check let that go, but the final
  type check of the whole project failed on it every time, and the model may not touch the test file by then. The job was then split,
  and the first half (settings file only) was given checks that need the counting code from the second half, so it could never pass.
  Now the missing line is added to the test file, and a split keeps each check only on the last part that can make it pass.
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Owner's OK for the changed tests (2026-11-12, top
  session, round log Run 69): "Add the line (Recommended)" and "One OK for all (Recommended)", quoted in full in FR218.
  Made by Claude in writing (not shown to the owner): the new line goes after a shebang and leading comment block; a file with only a
  star, default, side-effect or require bun:test import is left as today; globalsSupplied is empty whenever names are added; the
  split rule's file test ignores files on disk at split time because the split resets the worktree. Planned as M63zzzzv, before M64.
- **2026-11-12 - A checking model's objection is now matched to the right check even when it adds the "new" label to the check's name, so an objection no rewrite can answer is set aside as intended (FR219, AC218).** Fix loop round 5 (FR137 steps 3 and 4):
  run 2026-11-12T17-49-02-346Z-kx2of4, diagnosis `.harness/evidence/e2e/2026-11-12T17-49-02-346Z-kx2of4/diagnosis.md`, its proposed fix steps 1 and 2 (fix_kind "code"; no prompt change). In plain
  words: the checking model kept objecting to the one opening line every check must start with, an objection the app already sets aside;
  but it wrote each check's name with the word "new" stuck on the end, so the app did not recognise the names, passed the objection on, and
  every rewrite was refused until the job ran out of tries. Now the names are matched in code first, ignoring such a label, quotes and
  letter case. Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)").
  Made by Claude in writing (not shown to the owner): the matching also strips quotes and a leading "Scenario:" and ignores letter case;
  a name that matches no check or more than one is left as it is; the diagnosis's optional second guard (a plainer refusal text) is not
  taken. Planned as M63zzzzw, before M64.
- **2026-11-12 - A job is no longer closed as "already done" on the strength of a check that could never fail, and a plan with such a check is sent back when it is made (FR220, AC219).** Fix loop round 6 (FR137 steps 3 and 4):
  run 2026-11-12T18-42-25-658Z-7ffwv2, diagnosis `.harness/evidence/e2e/2026-11-12T18-42-25-658Z-7ffwv2/diagnosis.md`, its proposed fix parts 1 and 2 (fix_kind "code"; no prompt change). In plain
  words: the last job of the test feature was closed as already done without writing anything, because its only check ("the test
  command succeeds") already passed before any work began. Now a job counts as already done only if its checks were once seen not
  passing, and when a plan is made its checks are tried once first; one that already passes sends the plan back for a better check.
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)").
  Made by Claude in writing (not shown to the owner): "seen not passing" counts "not yet runnable" as well as "fail"; the base run is kept
  in its own field so the check run count is unchanged; the re-plan checks call is not changed (follow-up). Planned as M63zzzzx, before M64.
- **2026-11-12 - Loop fundamentals round (FR221-FR227, AC220-AC226).** After the review of 73 e2e runs (1 pass), owner: "Plan the
  all the changes now using /harness:roast-requirements" and "Let the runs finish"; then answers: wrong locked tests "Rules, then
  checker (Recommended)"; stuck questions in test runs "Stand-in answers (Recommended)"; task file limits "Any file in the job
  (Recommended)"; re-checking passes "Live re-run every 5 fixes"; full interpretation "Yes". Then, during Run 72: "Cancel the loop
  after this test and we can implement the plan" (driver stop-request written 2026-11-12 ~20:40Z; the run finishes, no diagnosis or
  fix after it). Order: FR221, FR222, FR223, FR224, FR225, FR226; FR227 anywhere (no code); then one live run of
  e2e-front-end-screen, then the loop restarts. Made by Claude in writing (not shown to the owner): corpus labels by Claude from
  diagnoses with unsure cases left out; the stand-in is a headless Claude session; several traps in one run are one round; at most 3
  helped answers per run; a dispute opens after 2 same failures in a row; one dispute per task. Draft kept at
  `.harness/drafts/2026-11-12-loop-fundamentals.md`.
- **2026-11-14 - A job that cannot leave the queue now says what holds it, the start check gets a time limit, and a fresh test run stops at once when a leftover job blocks the test server's queue (FR228, AC227).** Fix loop round 2 (FR137 steps 3 and 4):
  run 2026-11-14T13-11-07-805Z-m2ox7o, diagnosis `.harness/evidence/e2e/2026-11-14T13-11-07-805Z-m2ox7o/diagnosis.md`, its proposed fixes 1-4 (fix_kind "code"; no prompt change). In plain
  words: the front-end screen test's first job was approved and then waited in line for 45 minutes without ever starting, and nothing
  said why. Now a waiting job says what it is stuck behind, the start-up check gives up after a time limit instead of hanging, and a
  fresh test run checks the test server's line first and fails at once, naming the job, if a leftover job is holding it.
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)").
  Made by Claude in writing (not shown to the owner): the `waiting_to_start` event is not recorded when the holder is a job that is simply
  running (the ordinary queue; shown in the reply field only), so existing queue tests keep their last-event assertions; the runner's
  queue check is an option the fresh-run path turns on (runner tests on stand-in servers are unchanged); the diagnosis's broader
  alternative (moving aside every project's queue-holding jobs) is not taken; the limit is 2 minutes. Planned as M63zzzzzl, before M64.
- **2026-11-14 - Before a fresh test run, leftover jobs of other test features that block the test server's queue are now set aside too (FR229, AC228).** Fix loop round 3 (FR137 steps 3 and 4):
  run 2026-11-14T15-38-37-064Z-u1rc9c, diagnosis `.harness/evidence/e2e/2026-11-14T15-38-37-064Z-u1rc9c/diagnosis.md`, its proposed fixes 1-4 (fix_kind "code"; no prompt change). In plain
  words: the front-end screen test stopped at once because a half-finished job from an earlier word-count test was still blocking the test
  server's line. The loop's clean-up only cleared leftovers of the feature it was about to test. Now it also sets aside any blocking job
  from other test features before each fresh run; the files are kept, and the start-up check still stops the run if anything is left.
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)").
  Made by Claude in writing (not shown to the owner): the holders are read from the test home's job files, not from GET /v1/jobs (the
  server may be stopped at that point, and existing driver tests make no such request); the jobs folder is a driver setting that is
  absent in existing tests, so their command lists are unchanged; one stop and one start cover all moved projects. Planned as M63zzzzzm, before M64.
- **2026-11-14 - The test loop now restarts itself when its own code changes, always notes what its clean-up check found, and tries once more after a late clean-up (FR230, AC229).** Fix loop round 4 (FR137 steps 3 and 4):
  run 2026-11-14T15-52-47-112Z-znrbpk, diagnosis `.harness/evidence/e2e/2026-11-14T15-52-47-112Z-znrbpk/diagnosis.md`, its proposed fixes 1-3 (fix_kind "code"; no prompt change). In plain
  words: the front-end screen test stopped at once on the same stuck word-count job that the last fix was meant to clear. The clean-up
  was built, but the loop that runs the tests had been started before it and was still running its old copy of the code. Now the loop
  checks before each test whether its own code has changed since it started and, if so, starts a fresh copy of itself and carries on
  from the same point; it writes down what its clean-up check found every time; and if a test still stops at once on a leftover job of
  another test, it sets that job aside and runs the test once more.
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)").
  Made by Claude in writing (not shown to the owner): the diagnosis's "better still" option (a fresh copy of itself) is taken over
  stopping and waiting for the owner; the fingerprint is a content hash of the driver's own import graph, not a git commit, so app-only
  fixes do not restart the driver; the jobs-folder cross-check runs only when the driver knows the test server's home, so existing tests
  that use a temporary jobs folder are unchanged; the retry is at most once per run step and never for a resumed run. Planned as M63zzzzzn, before M64.
- **2026-11-14 - A test that starts from a saved point which cannot be used now clears other tests' stuck jobs first, and is retried once if one is still found (FR231, AC230).** Fix loop round 5 (FR137 steps 3 and 4):
  run 2026-11-14T16-27-59-452Z-29pdjm, diagnosis `.harness/evidence/e2e/2026-11-14T16-27-59-452Z-29pdjm/diagnosis.md`, its proposed fixes 1-2 (fix_kind "code"; no prompt change). In plain
  words: the front-end screen test stopped at once again on the same stuck word-count job. The clean-up that clears such jobs runs before
  an ordinary fresh test, but not when the loop starts a test from a saved point; and when that saved point cannot be used, the test
  falls back to a fresh start that only clears its own leftovers. Now that fallback also sets aside stuck jobs from other tests (keeping
  their files), and if the test still stops at once on one, the loop sets it aside and runs the test once more as a plain fresh run.
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)").
  Made by Claude in writing (not shown to the owner): both diagnosis fixes taken; the shared holder scan reads job files, not GET /v1/jobs
  (the server is stopped at that point); the retry after a fallback is a plain fresh run, never a second resume attempt; a run that really
  resumed keeps its no-clean-up, no-retry rule. Planned as M63zzzzzo, before M64.
- **2026-11-14 - The guard that spots a locked test fighting the page checks now also watches the model's own test runs, and the first screen job of a React-style feature keeps a real page-drawing check (FR232, AC231).** Fix loop round 5 (FR137 steps 3 and 4):
  run 2026-11-14T16-55-37-230Z-1kpuy1, diagnosis `.harness/evidence/e2e/2026-11-14T16-55-37-230Z-1kpuy1/diagnosis.md`, both its proposed fixes (fix_kind "code"; no prompt change). In plain words: the front-end screen test
  stopped on its second job because its locked test wanted the screen built one way and its page check wanted a React screen; the model
  flipped between the two. The guard that should have let the test be rewritten only looked at the final checks, never at the model's own
  test runs where the conflict showed, and it forgot what it had seen when the task was split. Now it reads those runs too, acts at once,
  and keeps its memory when the same test comes back after a split. Upstream, the first job's page-drawing check had been swapped for a
  plain file-text check after the reviewer wrongly said it needed a real browser; now that objection is set aside for the first screen job
  of a feature that names a UI framework, and a rewrite keeps one page-drawing check.
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Owner's choice of both fixes: FR137 amendment 2026-11-14 ("Fix, then 5 more runs (Recommended)").
  Made by Claude in writing (not shown to the owner): one milestone, not two (the round's fix plan names one milestone; tasks run A first);
  runs pair only on an unchanged tree; the refactor stage is left as is; "same shape" means the same import lines and the same calls of the
  task files' names; the framework list is fixed (React, Preact, Vue, Svelte, Solid, Angular); B applies to the feature's lowest-numbered
  job whose checks hold a render step; B2 puts the sent-back render check back rather than refusing the rewrite. Planned as M63zzzzzp, before M64.
- **2026-11-15 - A task whose work an earlier step already half built now goes straight to fixing the one page check still failing, and a turned-down test is told what is missing (FR233, AC232).** Fix loop round 1 (FR137 steps 3 and 4):
  run 2026-11-14T22-01-46-139Z-j98ix8, diagnosis `.harness/evidence/e2e/2026-11-14T22-01-46-139Z-j98ix8/diagnosis.md`, its proposed fixes 1 and 2 (fix_kind "code"; no prompt change). In plain
  words: the front-end screen test got stuck on its first job. After the job was split, its setup half also built the screen, slightly
  wrong (the text box had no type), so the second half's new test passed at once and was rejected again and again, never told which check
  was still failing. Now, when an earlier step already wrote the task's file and only the task's own page checks still fail, the test is
  accepted and the model goes straight to fixing that check; when a test is still rejected, it is told the first failing line.
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Owner's choice 2026-11-15: "Part 1 only (Recommended)" (one-off OK to change
  the assertions of jobsRedAlreadyDone.test.ts 'M63zzzzi-AC1 (b)' only; diagnosis fix 3, stopping a setup step from writing a later step's file, declined).
  Made by Claude in writing (not shown to the owner): both taken fixes as one milestone; "only this task's frozen scenarios" means the check
  run failed at the scenarios check and every failing scenario it names is one of the task's scenarios; a partly-done red is not counted
  as a passed-at-once turn-down; the extra line goes after the unchanged first line, so event details stay as they are. Planned as M63zzzzzq, before M64.
- **2026-11-15 - Libraries the owner already approved now come back after a resume, and a step cannot be saved while it uses a library the project's list leaves out (FR234, AC233).** Fix loop round 3 (FR137 steps 3 and 4):
  run 2026-11-15T07-43-52-754Z-dgvikd, diagnosis `.harness/evidence/e2e/2026-11-15T07-43-52-754Z-dgvikd/diagnosis.md`, its proposed fixes 1 and 2 (fix_kind "code"; no prompt change). In plain
  words: the front-end screen test stopped on its second job because the first job's test used a testing library that the project's list
  of libraries did not name. The owner had approved it in the earlier run, but picking up again threw the list change away and the app did
  not put it back; a leftover copy on disk hid the gap until the next job started clean.
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)").
  Made by Claude in writing (not shown to the owner): both fixes as one milestone; restore on resume uses its own flag so the test set-up
  step is unchanged on a resume; the guard runs only for TypeScript projects and only flags a package that is on disk in node_modules but
  missing from the list, so a package missing from both is left to the typecheck and tests. Planned as M63zzzzzr, before M64.
- **2026-11-15 - A check that a page element has certain style class names now accepts them in any order (FR235, AC234).** Fix loop round 4 (FR137 steps 3 and 4):
  run 2026-11-15T09-18-52-186Z-se8wof, diagnosis `.harness/evidence/e2e/2026-11-15T09-18-52-186Z-se8wof/diagnosis.md`, its proposed fixes 1 and 2 (fix_kind "code"; no prompt change). In plain
  words: the front-end screen test got stuck on its second job because one frozen check wanted four style names in a different order from
  the code and from the protected unit test. The order makes no difference to the page, but the check compared the words exactly, so no
  version of the page could pass both.
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)").
  Made by Claude in writing (not shown to the owner): both fixes as one milestone; "same class names" means the same set (repeats ignored),
  so an extra name fails as well as a missing one; only the TypeScript menu has the attribute step, so the Python menu is unchanged. Planned as M63zzzzzs, before M64.
- **2026-11-15 - A check that clicks a button in the simulated page is no longer thrown out for "needing a browser", and a check that looks for a test's name in the test run's printout is turned down at once (FR236, AC235).** Fix loop round 5 (FR137 steps 3 and 4):
  run 2026-11-15T10-36-12-123Z-j390un, diagnosis `.harness/evidence/e2e/2026-11-15T10-36-12-123Z-j390un/diagnosis.md`, its proposed fixes 1 and 2 (fix_kind "code"; no prompt change). In plain
  words: the front-end screen test got stuck on its third job. A good click-the-button check was wrongly thrown out as needing a real browser,
  and its replacement looked for words that a passing test run never prints, so no version of the code could pass it.
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)").
  Made by Claude in writing (not shown to the owner): both fixes as one milestone; the set-aside covers feature checks with an open, type or
  click step only (render-step feature checks stay under FR232); the refusal covers the TypeScript menu's bun test runner only, so the Python
  menu is unchanged. Planned as M63zzzzzt, before M64.
- **2026-11-15 - A planned job that only writes the test scenarios the app already writes for itself is now dropped from the plan automatically, and the checks fix-up stops early when a job's checks can only look in the app's own folders (FR237, AC236).** Fix loop round 5 (FR137 steps 3 and 4):
  run 2026-11-15T11-47-58-707Z-ij4d9t, diagnosis `.harness/evidence/e2e/2026-11-15T11-47-58-707Z-ij4d9t/diagnosis.md`, its proposed fixes 1, 2 and 3 (fix_kind "code"; no prompt change). In plain
  words: the front-end screen test stopped while planning, before anything was built. Two planned jobs were only to write the test scenario
  file and its step code, which the app writes for itself in a folder checks may not read, so no check could ever be written for them; the
  model tried six times over about forty-five minutes. The plan guard only spotted that folder when a job named it exactly.
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)")
  Owner choice 2026-11-15 (top session, word for word): "Fix and loop for 5 more".
  Made by Claude in writing (not shown to the owner): all three fixes as one milestone (the fix-up early stop fits); the path refusal runs first
  and is unchanged, so only jobs that name no harness-folder path are dropped by words; the `dropped` list is present only when a job was
  dropped; the early stop counts only menu step values, not a new step's file path. Planned as M63zzzzzu, before M64.
- **2026-11-15 - A task that lists its own test file next to its code now has the test file moved to its proper place by the server, and a plan turned down only for a missing test file stops at once (FR238, AC237).** Fix loop round 2 (FR137 steps 3 and 4):
  run 2026-11-15T15-26-35-483Z-ot6gs3, diagnosis `.harness/evidence/e2e/2026-11-15T15-26-35-483Z-ot6gs3/diagnosis.md`, its proposed fix and secondary fix (fix_kind "code"; no prompt change). In plain
  words: the front-end screen test stopped on its first job while splitting it into steps. The model's plan was fine (the screen and its
  test together), but the server skipped picking out the test file when the model had listed it with the other files, then turned the plan
  down and asked the model for something its reply form cannot hold, three times.
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)")
  Made by Claude in writing (not shown to the owner): both fixes as one milestone; the move is done in the derive step before the fill, so
  the fill helper and its own test stay as they are; the early stop applies only when every reason is a missing test file in a red/green
  job. Planned as M63zzzzzv, before M64.
- **2026-11-15 - A test the model writes is now type-checked before it is locked, a stray message the model adds to each check is removed by the server, and a locked test that only fails the type check is sent back to be rewritten at once (FR239, AC238).** Fix loop round 3 (FR137 steps 3 and 4):
  run 2026-11-15T16-47-03-452Z-yf1yca, diagnosis `.harness/evidence/e2e/2026-11-15T16-47-03-452Z-yf1yca/diagnosis.md`, its proposed fix and its follow-up (fix_kind "code"; no prompt change). In plain
  words: the front-end screen test went stuck on its first job. The model wrote a test with an extra message on every check, which the type
  checker rejects; the server locked that test without type-checking it, so the page was right but every later try failed on a file nobody
  was allowed to change.
  Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)")
  Made by Claude in writing (not shown to the owner): the gate, the auto-correct and the diagnosis's follow-up as one milestone; the gate is
  a new optional input of the red check, so callers and tests that do not pass it keep today's checks; a typecheck timeout does not turn a
  red test down; the send-back to red happens once per task. Planned as M63zzzzzw, before M64.
## Open Questions

None
- **2026-11-08 — Standing rule: a test that checks exactly the old behaviour a milestone replaces may be updated.** Owner's answer 2026-11-08, via question in chat (M63zzv blocked because checkMenu.test.ts:19-20 and jobsCheckMenuGate.test.ts:248-262 assert Python has no menu, which FR167 replaces): "Update both + standing rule (Recommended)". (1) Those two tests are updated to the new behaviour (Python has a menu; a Python job with checkMenu on uses it). (2) From now on, a build session may update an existing test's assertions when they check exactly the old behaviour the milestone's requirement says to replace, without stopping, and records each such test (file:line, old and new expect) in the milestone's follow_ups so the owner is told afterwards. Any other change to an existing test's assertions is still a stop for the owner. Also 2026-11-08: owner "We should allow downloads of new software that is needed" (build sessions may install a needed package from the language's normal registry when not cached). Not yet applied to the e2e driver's own session prompt (server/scripts/e2e-driver-sessions.ts) or FR137's stop list.
