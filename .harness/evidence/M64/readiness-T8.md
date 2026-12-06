# M64-T8 readiness after M63f/M63g (read-only; nothing restarted)

No restart, kickstart, kill, unload or reload was done. Only GET requests, read-only git, launchctl print, ps, tailscale status. Token never printed.

## Server
- `git log -3 --format='%h %cI %s' -- server shared`: 0ccba4b9 2026-10-28T05:16:26Z (test-only, newest), c815700c 2026-10-27T21:23:19Z (M63a FR110), c7e51923 2026-10-27T15:11:00Z. No server/shared commit after 0ccba4b9 (M63f/M63g changed mobile/ only; AC112 holds).
- `launchctl print gui/$(id -u)/com.harness.server | grep -E '^\s*(pid|runs|state) ='` -> `state = running`, `runs = 28`, `pid = 19459` (unchanged from T7).
- `ps -o lstart= -p 19459` -> Wed 28 Oct 06:34:51 2026 (06:34:51Z): after 0ccba4b9 (05:16:26Z) and c815700c. It runs the last server/shared code.
- `M51_JOB_MODEL=qwen3-coder-next:latest bash server/scripts/m51-readiness.sh` -> exit 1 (readiness-T8-server.exit = 1), `failures: 1`; log readiness-T8-server.log. The only failure: `FAIL started-after-head: process start 1793169291 not after HEAD commit time 1793178139`. HEAD (89d03569) is a later .harness/mobile commit, so this line is expected; judged by server/shared commit times above. Other lines OK: launchd running pid=19459, server-reply GET /v1/state -> 200, job-model-config qwen3-coder-next:latest num_ctx=32768, ollama 0.32.14, model installed.
- Authenticated GET: /v1/features -> 200, /v1/jobs -> 200, /v1/projects -> 200.

## Jobs and features
- jobs-T8.json and features-T8.json saved; token occurrences 0 in each (also 0 in the projects response).
- GET /v1/features -> `{"features":[]}`.
- Job counts: T8 60 jobs `{waiting_for_you: 1, approved: 2, ready_for_sign_off: 57}`; T7 identical; `cmp jobs-T7.json jobs-T8.json` -> byte-identical. None running, queued or interrupted; nothing holds the queue.
- Job 94f7e227-ab7a-488d-8fb9-4987fed36d7c: state `waiting_for_you`, waiting_for `approval`, unchanged.
- GET /v1/projects names: m51-ts, m51-py, m52-ts, test-frontend (m52-ts present).

## Bundle host
- `launchctl print gui/$(id -u)/com.harness.bundle-host | grep -E '^\s*(pid|runs) ='` -> `runs = 2`, `pid = 39863` (unchanged, not restarted).
- `git log -1 --format='%h %cI' -- mobile` -> d38f0755 2026-10-28T08:50:08Z (as expected).
- Manifest GET -> 200 (createdAt 2026-10-28T09:03:59Z); bundle GET (curl --max-time 180) -> 200, 4162892 bytes. Full counts in bundle-check-T8.log.
- NEW M63f/M63g markers (absent from non-test mobile/src at d0755b08), counts in served bundle: `projectFromJobsParam` 4; `Delete all dead jobs in ${project}` 1; `Jobs is only ever opened for one project` 1; `maxWidth: 220` 1; `FR111 (M63f)` 1 (all >= 1). (`headerTitle: () =>` is also 3 but existed before in other screens, so not counted as new.) The served bundle is not minified, so identifiers and comments appear.
- REMOVED markers (git grep at aa2c2083, non-test mobile/src files = 0 for each), bundle count 0 for each: `filterRow`, `NEW_JOB_PICK_PROJECT_MESSAGE`, `NEW_FEATURE_PICK_PROJECT_MESSAGE`, `Pick a project to start a feature`, `Pick a project to start a job`, `JOBS_ITEM`, `jobs-entry`, `feature-card-project-`, `projectLabel`, `No features yet.`, `No single jobs yet.`.
- T7 M63d/M63e markers all still in source and served: jobs-tab-bar 1, feature-card-arrow- 1, feature-card-hint- 1, feature-card-request- 1, feature-card-status-row- 1, "Tap to hide its jobs" 1, "Tap to show its" 2. None removed by M63f/M63g.
- Conclusion: the bundle host serves M63f/M63g phone code.

## Phone
- `/usr/local/bin/tailscale status | grep -i iphone` -> `100.107.223.61  iphone-15-pro      ryandkenny1@  iOS    -` (not marked offline).

## Project m52-ts
- `git -C /Users/ryankenny/Projects/ken-code/m52-ts status --short` -> empty; current branch `main`.
- Branches: main, ken-code/763cdd49-52c0-4279-add7-67b313b9bb38, ken-code/d87a1ed7-19ae-4312-9dcd-dac33f1c4e37. No ken-code/feature-*.

## Ollama
- GET /api/ps: `aratan/qwen3.7-abliterated-35b-q4:latest` loaded (23734538729 bytes). Recorded only.

## Phone labels
Paths relative to mobile/src.
- Projects -> Jobs: each project row is a TouchableOpacity (testID `project-row-<name>`) whose onPress is `router.push(jobsRouteForProject(item.name))` (app/projects.tsx:136-138); it returns `{ pathname: "/jobs", params: { project: name } }` (ui/projectJobsRoute.ts:10-12). The row shows the project name and a meta line (app/projects.tsx:140+).
- ☰ menu entries now: "Projects", "Models", "Settings" (ui/headerMenu.ts:23-25, list at :31). No "Jobs" entry (JOBS_ITEM and testID jobs-entry gone). Chat screen: "Chats", "Models", "Settings" (:30). Without projects entry mode: "Models", "Settings" (:32).
- Jobs screen heading for m52-ts: "m52-ts". Set by `<Stack.Screen options={{ title: project, headerTitle: () => <Text numberOfLines={1} ellipsizeMode="tail" ...>{project}</Text> }}/>` (app/jobs.tsx:236-245), where `project = projectFromJobsParam(projectParam)` (app/jobs.tsx:96, ui/projectJobsRoute.ts:24). The static "Jobs" title in app/_layout.tsx:96 is overridden; the headerTitle style is fontSize 17, weight 600, maxWidth 220 (app/jobs.tsx:~550). No param -> `<Redirect href="/projects" />` (app/jobs.tsx:217).
- No project filter row / "All" chip rendered: the ListHeaderComponent (app/jobs.tsx:265-) starts directly with the tab bar (:267); the filterRow View and choice chips were deleted, and `filter` is just the route's project (app/jobs.tsx:97 `const filter: ProjectFilter = project`). (Unused helper projectFilterChoices/ALL_PROJECTS_LABEL still exist in ui/jobsProjectFilter.ts:20-24 but jobs.tsx no longer imports them; the bundle has no filterRow.)
- Tabs: "Features" (LEFT, ui/jobsTabs.ts:20) and "Jobs" (RIGHT, :21), rendered in that order by `JOBS_TABS.map` (app/jobs.tsx:268-282); opens on Features (ui/jobsTabs.ts:16). The tab bar (testID jobs-tab-bar, app/jobs.tsx:267) is the first thing in the list header, directly under the header title (heading), above the feature cards.
- New feature form (Features tab): heading "New feature" (app/jobs.tsx:446); placeholder "What feature do you want?" (:461); button "Ask for feature" (:477). New job form (Jobs tab): "New job" (:491). For ready m52-ts the form shows; if a project is not ready: "<project> is not ready for features yet." (ui/jobsTabs.ts newFeatureFormTarget). No "Pick a project" message exists any more.
- Empty Features text for m52-ts: "No features for m52-ts yet." (ui/jobsTabs.ts:38-40; shown app/jobs.tsx:384-386, testID features-empty). Empty Jobs tab: "No single jobs for m52-ts yet." (ui/jobsTabs.ts:44-46). The old "No features yet." text is gone.
- Closed card (app/jobs.tsx:~285-340): arrow "▸" (ui/featureCards.ts:140, rendered app/jobs.tsx:299); checks line "<passed> of <total> checks pass" (ui/featureCards.ts:128, rendered :330-334, only when a check run exists); hint "Tap to show its <n> jobs" / "Tap to show its 1 job" (ui/featureCards.ts:145-146, rendered :336-338). The card never shows a project name (projectLabel removed from ui/featureCards.ts and the project Text removed from app/jobs.tsx). Request text limited to 2 lines (REQUEST_MAX_LINES = 2, ui/featureCards.ts:136; numberOfLines app/jobs.tsx:303, ellipsizeMode "tail").
- Open card (app/jobs.tsx:340-380): arrow "▾" (ui/featureCards.ts:140); hint "Tap to hide its jobs" (ui/featureCards.ts:145); job row = "<number>." (app/jobs.tsx:356), job title (:357), state words e.g. "Not started" (:358), chevron "›" (:359; JOB_ROW_CHEVRON ui/featureCards.ts:153); a not-started job tap shows its planned request and builds-on line (:361-366); button text "Open feature ›" (app/jobs.tsx:377).
- Feature screen (app/feature/[id].tsx): "Feature done" (:334); branch line "Feature branch: <branch|unknown>" (ui/featureFinish.ts:77, shown :344-346); "Nothing was merged or pushed." (ui/featureFinish.ts:78, shown :347-349); pause choices "Try again (suggested)" (ui/featureFinish.ts:48), "Skip this job" (:49), "Re-plan the rest" (:50), rendered as c.label (app/feature/[id].tsx:325).
- Jobs tab delete link: text "Delete all dead jobs" (app/jobs.tsx:418, testID jobs-delete-dead, only on the Jobs tab, in the list footer). Tapping calls `confirmDeleteDead(askWithAlert("Delete"), client, project)` (app/jobs.tsx:~208). Native alert for m52-ts: title (the prompt) "Delete all dead jobs in m52-ts? They will disappear from the phone. The Mac keeps their records." (ui/jobDelete.ts:78-79), no message body (ui/confirmAlert.ts:12-14), buttons "Cancel" (cancel style) and "Delete" (destructive) (ui/confirmAlert.ts:16-17). After success a note from deleteDeadMessage(count) (ui/jobDelete.ts, testID jobs-delete-dead-message).
- Tab-bar look as built (unchanged by M63f/M63g; ui/jobsTabs.ts not touched in those lines): full width (alignSelf "stretch", row, 1px divider line under the bar - ui/jobsTabs.ts:59-66); two equal halves (flex: 1, min height 44 - jobsTabs.ts:69-73, TAB_MIN_HEIGHT :50); chosen half has a 2px underline (TAB_UNDERLINE_HEIGHT = 2, :53) in accent teal (#0F766E light, #5EEAD4 dark; ui/look.ts:85,130), transparent on the other half; chosen label accent teal bold "700", other label textSecondary grey (#4F6461 light, #7A9592 dark; look.ts:77,122) weight "400" (jobsTabs.ts:81-86).

Verdict: READY
