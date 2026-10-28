# M64-T11 readiness (2026-10-28): one owner-authorised restart of com.harness.server, then re-check

## Pre-check (read-only)
- `launchctl print gui/$(id -u)/com.harness.server | grep -E '^\s*(pid|runs|state) ='` -> `state = running`, `runs = 28`, `pid = 19459`.
- `ps -o lstart= -p 19459` -> `Wed 28 Oct 06:34:51 2026` (local clock is UTC).
- `git log -5 --format='%h %cI %s' -- server shared` newest first: `21b10765 2026-10-28T17:13:32Z` (M63l T4), `458d05b6 2026-10-28T15:18:22Z` (M63k T2), `8356ecc6 15:04:07Z` (M63k T1), `3f9ff8d9 14:38:05Z` (M63j T4), `07e25858 14:37:59Z` (M63j T5). Server process (06:34:51Z) started BEFORE the newest (17:13:32Z): stale, as expected.
- GET /v1/jobs -> jobs-T11-before.json: 60 jobs {waiting_for_you: 1, approved: 2, ready_for_sign_off: 57}; none running, queued or interrupted; 94f7e227-ab7a-488d-8fb9-4987fed36d7c waiting_for "approval".
- GET /v1/features -> features-T11-before.json: two features, both `waiting_for_plan_approval`: 45b340bf-72ef-42cb-b8ed-6846283d4507 (test-frontend) and afee12a6-2d50-466e-8230-ebae45248827 (test-frontend-2; not named in the packet, left alone). Nothing running, queued, interrupted or holding the queue.
- Token grep count in both before files: 0.

## Restart
- Command: `launchctl kickstart -k gui/$(id -u)/com.harness.server`, run once. Exit status 0. Time 2026-10-28T19:32:58Z.
- Old pid 19459 (runs 28) -> new pid 40011 (runs 29).
- Health: first (and only) GET /v1/state after the restart -> 200 (the harness hook refused `sleep`, so no wait loop was needed or used). No second kickstart; nothing else restarted.

## Server
- `M51_JOB_MODEL=qwen3-coder-next:latest bash server/scripts/m51-readiness.sh` -> exit 0 (readiness-T11-server.exit = 0), `failures: 0`; log readiness-T11-server.log. Lines: `OK launchd: state=running pid=40011`; `OK process-start: Wed 28 Oct 19:32:58 2026 (epoch 1793215978)`; `OK started-after-head: process start 1793215978 > HEAD commit time 1793215905`; `OK server-reply: GET /v1/state -> 200`; `OK job-model-config ... model=qwen3-coder-next:latest num_ctx=32768`; `OK ollama-version: 0.32.14`; `OK model-installed`.
- `launchctl print`: `state = running`, `runs = 29`, `pid = 40011`. `ps -o lstart= -p 40011` -> `Wed 28 Oct 19:32:58 2026`.
- Newest server/shared commit 21b10765 = 2026-10-28T17:13:32Z (epoch 1793207612); process start epoch 1793215978 is later (by 8366 s). The new server runs the M63h-M63l code. (Here the script's started-after-head line also passes, HEAD being 238a9e2f at 19:31:45Z.)

## Routes and jobs/features
- Authenticated GET /v1/features -> 200; /v1/jobs -> 200; /v1/projects -> 200. Saved jobs-T11-after.json and features-T11-after.json (token grep count 0 in each).
- Jobs after: 60 jobs {waiting_for_you: 1, approved: 2, ready_for_sign_off: 57}, identical to before; id+state lists of before and after compared identical (`jobs-id-state-identical`); nothing interrupted. 94f7e227 still waiting_for_you / waiting_for "approval".
- Features after: 45b340bf (test-frontend) and afee12a6 (test-frontend-2), both still `waiting_for_plan_approval`, unchanged.

## FR114 kit
- `launchctl print gui/$(id -u)/com.harness.server | grep -n KEN_CODE` -> no output; `grep -c KEN_CODE_KITS_DIR ~/Library/LaunchAgents/com.harness.server.plist` -> 0. The server is not pointed at the test greeting kits.
- `git ls-tree -r --name-only HEAD kits/typescript` -> .gitignore, README.md, biome.json, cucumber.json, features/steps/.gitkeep, kit-placeholder.test.ts, package.json, src/.gitkeep, tsconfig.json. No greet.ts, greet.feature or greet.steps.ts.
- `git status --short kits` -> empty. No project created.

## Bundle host
- `launchctl print gui/$(id -u)/com.harness.bundle-host`: `runs = 2`, `pid = 39863` (unchanged, not restarted). Last mobile/ commit `abe31553 2026-10-28T16:28:16Z`.
- Manifest GET http://127.0.0.1:8081/ (expo-platform: ios) -> 200 (createdAt 2026-10-28T19:33:34Z); bundle GET (curl --max-time 180) -> 200, 4169695 bytes. Full counts in bundle-check-T11.log.
- NEW M63l markers (old count at aa2c2083 = 0 in non-test mobile/src; bundle count): `featureJobChecks` 3; `planJobChecks` 3; `feature-plan-job-${j.number}-check-` 1; `feature-job-${r.number}-check-` 1; `check_jobs` 8 (all >= 1). (RESULT_WORDS and "Feature checks" existed before, listed for information only.)
- T8 markers still in source, re-counted in bundle: projectFromJobsParam 3; `Delete all dead jobs in ${project}` 1; `Jobs is only ever opened for one project` 1; `maxWidth: 220` 1; `FR111 (M63f)` 1; jobs-tab-bar 1; feature-card-arrow- 1; feature-card-hint- 1; `Tap to hide its jobs` 1.
- Conclusion: the bundle host serves the M63l phone code without a restart.

## Phone
- `/usr/local/bin/tailscale status | grep -i iphone-15-pro` -> `100.107.223.61  iphone-15-pro      ryandkenny1@  iOS    -` (not marked offline).

## Ollama
- GET /api/ps: `qwen3.8:27b` loaded (18251209767 bytes, context_length 32768). Recorded only.

## Phone labels
Paths relative to mobile/src. Quotes are verbatim from source; helper return values resolved.

### Creating a project on the phone
- Reach it: ☰ menu entry "Projects" (ui/headerMenu.ts:23, listed first at :31, coding mode only) opens the Projects screen, header title "Projects" (app/_layout.tsx:88-91). In Ken-GPT mode the screen only says "Projects are in Ken Code." (app/projects.tsx:104).
- The create form sits at the bottom of Projects (app/projects.tsx:159-218). Name field placeholder: "project-name" (app/projects.tsx:172; testID project-name-input). Language choice: two side-by-side options "TypeScript" and "Python" (ui/projectsScreen.ts:19-20, rendered app/projects.tsx:179-203); TypeScript is chosen at first (app/projects.tsx:49-51). Button: "Create" (app/projects.tsx:216, testID project-create).
- While it is created: no text; the button is disabled (`disabled={isCreating}`, app/projects.tsx:213). After success: no message; the name box is cleared and the list reloads (app/projects.tsx:89-92). The new project shows as a row in the Projects list (app/projects.tsx:122-156) with its name, its language ("TypeScript" or "Python", ui/projectsScreen.ts:34-36) and its status "ready" (ui/projectsScreen.ts:41), in the order the server lists it.
- Failure text (red, under the name box, testID project-create-error, app/projects.tsx:205-209): name taken "There's already a project with that name. Pick another name." (api/errorMessages.ts:31-32); folder exists "A folder with that name is already on the Mac. Pick another name." (:34-35); create failed "The Mac couldn't create the project. Try again." (:50-51); unsupported language "Pick TypeScript or Python." (:40-41).
- Name rule shown to the user: "Use only letters, numbers and dashes in the name (up to 64)." (api/errorMessages.ts:37-38). Checked by `/^[A-Za-z0-9-]{1,64}$/` (ui/projectsScreen.ts:55). It shows under the name box once the box holds a breaking name, or when Create is tapped with an empty box (ui/projectsScreen.ts:65-74, app/projects.tsx:78-82).

### Projects -> Jobs, ☰ menu, Jobs heading and tabs
- Tap a project row (TouchableOpacity, testID `project-row-<name>`): `router.push(jobsRouteForProject(item.name))` (app/projects.tsx:136-139); it returns `{ pathname: "/jobs", params: { project: name } }` (ui/projectJobsRoute.ts:10-12).
- ☰ menu entries: "Projects", "Models", "Settings" (ui/headerMenu.ts:23-25, list :31); no "Jobs" entry. Chat screen: "Chats", "Models", "Settings" (:30); without projects entry: "Models", "Settings" (:32).
- Jobs screen heading = project name, e.g. "m52-ts": `headerTitle` Text with `{project}` (app/jobs.tsx:240-244), `project = projectFromJobsParam(projectParam)` (app/jobs.tsx:96); style fontSize 17, weight 600, maxWidth 220 (:550). No param -> `<Redirect href="/projects" />` (:217).
- No project filter row: the list header starts directly with the tab bar (app/jobs.tsx:267); no filterRow or "All" chip is rendered (none in the served bundle: filterRow count 0 in bundle-check-T8.log; app/jobs.tsx unchanged since d38f0755).
- Tabs: "Features" (LEFT, ui/jobsTabs.ts:20) and "Jobs" (RIGHT, :21), rendered in that order by `JOBS_TABS.map` (app/jobs.tsx:268); opens on Features (ui/jobsTabs.ts:16). The bar (testID jobs-tab-bar, app/jobs.tsx:267) is the first item of the list header, directly under the header title and above the feature cards.
- Tab-bar look as built (ui/jobsTabs.ts, unchanged since d38f0755): full width (alignSelf "stretch", row, 1px divider under the bar, :59-66); two equal halves (flex: 1, min height 44, :69-73, TAB_MIN_HEIGHT :50); chosen half has a 2px underline (TAB_UNDERLINE_HEIGHT = 2, :53) in accent teal (#0F766E light, #5EEAD4 dark; ui/look.ts:85,130), transparent on the other; chosen label accent teal bold "700", other label textSecondary grey weight "400" (:81-86).

### New feature form (Features tab)
- Heading "New feature" (app/jobs.tsx:446); placeholder "What feature do you want?" (:461); button "Ask for feature" (:477). New job form (Jobs tab): "New job" (:491). Project not ready: "<project> is not ready for features yet." (ui/jobsTabs.ts:33).
- Empty Features text: "No features for <project> yet." (ui/jobsTabs.ts:38-40; shown app/jobs.tsx:384-386, testID features-empty). Empty Jobs tab: "No single jobs for <project> yet." (ui/jobsTabs.ts:44-46).

### Feature questions (app/feature/[id].tsx)
- Question text is the heading (:167); each option is a tappable choice showing its label, with " (suggested)" added on the suggested one (:178-180); tapping sends that label as the answer (:170). Free typing: placeholder "Or type your own answer" (:192); button "Send answer" (:206); button "That's enough, write the plan" (:214).

### The plan screen (app/feature/[id].tsx)
- Heading "The plan" (:224). Each job: "<number>. <title>" (:228), then the job's request line (:230), then its builds-on line if any (:231-233).
- That job's checks (M63l): a line "Checks:" (:235) shown only when the job has at least one check, then one Text per check (:237-245, testID `feature-plan-job-<n>-check-<i>`). A check line is text from scenarioText (ui/featureJobChecks.ts:39-58): the check's name on the first line, then one line per step starting "Given", "When" or "Then" for the first step of that group and "And" for the rest (e.g. `Given ...` / `And ...` / `When ...` / `Then ...`); step text from the phrase with {string} args in double quotes (:25-36). On a plan screen no result words are added (planJobChecks, :82-96). During a waiting re-plan, earlier jobs keep plan checks and later jobs show the proposed ones (:92-94).
- Old single checks block: heading "Feature checks" (:248-251) and the plain-text checks `plan.checksText` (:253-255), shown ONLY when `jobChecks === null`, i.e. the plan has no `check_jobs` (a plan made before FR112) or it is not a plan waiting for approval (ui/featureJobChecks.ts:83,85).
- Approve button "Approve" (:261, testID feature-plan-approve). Send-back field placeholder "What should change?" (:281); its button "Send back with this note" (:297, disabled while the note is empty; empty note message "Write what should change before sending the plan back.", ui/featurePlan.ts:68). Too-big plan: "Too big: <reason>" (:266) and "Suggested split:" (:267) with lines "- <text>" (:269).

### Closed and open feature card (app/jobs.tsx, ui/featureCards.ts)
- Closed: arrow "▸" (ui/featureCards.ts:140, rendered app/jobs.tsx:299); request limited to 2 lines (REQUEST_MAX_LINES = 2, ui/featureCards.ts:136; numberOfLines app/jobs.tsx:303, ellipsizeMode "tail"); checks line "<passed> of <total> checks pass" (ui/featureCards.ts:128, rendered app/jobs.tsx:330-334, only when a check run exists); hint "Tap to show its <n> jobs" / "Tap to show its 1 job" (ui/featureCards.ts:145-146, rendered :336-338). The card shows no project name.
- Open: arrow "▾" (ui/featureCards.ts:140); hint "Tap to hide its jobs" (:145); job row = "<number>." (app/jobs.tsx:356), job title (:357), state words e.g. "Not started" (:358), chevron "›" (:359; ui/featureCards.ts:153); tapping a not-started job shows its planned request and builds-on line (:361-366); button "Open feature ›" (app/jobs.tsx:377).

### Feature screen (app/feature/[id].tsx)
- Jobs section heading "Jobs" (:384); job row text `Job <n>: <title> — <state>` (ui/featurePlan.ts:64; state words "Approved", "Stuck", "Not agreed", "Thrown away" for a finished job, "In progress" otherwise, :46-51, :63), rendered :397.
- Checks under each job (M63l): a line "Checks:" (:400) when that job has checks, then one Text per check (:402-410, testID `feature-job-<n>-check-<i>`). Format (ui/featureJobChecks.ts:105-114, 121-129): first line `<check name>: <result words>` plus ` — <detail>` when the run gave a detail, then the Given/When/Then/And lines as on the plan screen. Result words from the latest check run (ui/featureFinish.ts:18-22): pass = "Passes", fail = "Fails", not_yet_runnable = "Not yet runnable". With no check run yet the first line is the bare check name (no colon, no words). Not shown while the plan still waits for approval or for plans without `check_jobs`.
- Done: "Feature done" (:353); summary `done.checksText` = the latest run's summary or "No feature checks were run" (ui/featureFinish.ts:76); "Feature branch: <branch|unknown>" (ui/featureFinish.ts:77, shown :363-365); "Nothing was merged or pushed." (ui/featureFinish.ts:78, shown :366-368). Stop button "Stop the feature" (:378); confirm title "Stop this feature?" (ui/featureFinish.ts:65).
- Pause choices, rendered as c.label (:344): "Try again (suggested)" (ui/featureFinish.ts:48), "Skip this job" (:49), "Re-plan the rest" (:50).

### Job screen (app/job/[id].tsx)
- Scenario check: heading "Check these scenarios" (:522); "Approve" button (:571, testID job-approve); reject button "Reject" (:582, testID job-reject).
- Package request: heading "Package request" (:589); line `<package> <version> (<registry>)` then the reason; buttons "Allow" (:599, testID job-package-allow) and "Refuse" (:606, testID job-package-refuse). Library step request uses the same words: "Allow" (:643), "Refuse" (:650).
- Sign-off: heading "Ready for sign-off" (:678); "Approve" button (:736, onPress handleApproveSignOff); after approval the line `Branch: <branch>` (:743, testID job-branch).

Verdict: READY
