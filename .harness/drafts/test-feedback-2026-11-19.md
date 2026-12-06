# Test feedback, 2026-11-19 (for the next requirements roast)

Owner's notes from a manual test run. These are suggestions, not decisions; technical objections
are raised in the roast.

## 1. Auto-approve package requests

**Owner's words:** "The package accept or refuses at the start is too manual I'd like all of these
auto approved without human in the loop"

**Touches:** FR70 ("Adding a dependency pauses the job (*waiting for you*) ... on 'allow' the
server runs the install"). Related: the e2e stand-in already auto-answers packages, but only from
the normal public registry (agreed 2026-11-07, see `package/allow` / `package/refuse` near
requirements.md:1819-1833); FR242 screen-kit packages already count as allowed (no question).

**Points to discuss in the roast:**
- Risk: an installed package runs its own install scripts with the owner's account permissions
  (FR70 already notes "allow-list, not a sandbox"). Auto-approving removes the only human check
  on what code gets pulled in, including typo-named or look-alike packages.
- Options to weigh: (a) approve everything; (b) approve anything from the normal public registry
  (npm / PyPI), refuse other sources - same rule the test runner already uses; (c) (b) plus
  install with scripts turned off, and/or a simple name check against well-known packages.
- Should the phone still show a "these were added" notice after the fact (no pause)?
- Is there a per-project switch, or is it always on?

## 2. "Waiting for you" with nothing to do

**Owner's words:** "This is blocked with no action for me to do anything even thought it says
waiting for me"

**What the phone showed (21:50, screenshot):** job `test-frontend-react` (scaffold Vite + React +
Tailwind into a repo that already has package.json, tsconfig, biome, Cucumber), status
"Waiting for you", stage "Working", "task 1 of 9", last check line "worker_command failed"
(red), elapsed 11h 38m. No button, question or explanation on screen.

**Points to discuss in the roast:**
- Rule to add: a job must never show "waiting for you" unless the screen shows exactly what is
  wanted and a button/answer to give it. If the server can't name the action, it is a bug -
  the job should say what is wrong and offer at least "try again" / "stop".
- The red "worker_command failed" line reads like the reason for the stop, but it is only the
  last command the model ran (FR69 check record, `server/src/jobs/jobs.ts:4445`) - normal
  during work. Should the screen show the real reason for the pause instead?
- 11h 38m on task 1 with nobody told: should a long-stuck job notify the owner?
- Not yet diagnosed which `waiting_for` value this job is in (needs the live job record).

## Roast progress (2026-11-19)

- Note 1 DECIDED (owner): auto-allow packages whose registry is the normal public one (npm / PyPI);
  anything else still pauses and asks, the request marked "from outside the public store".
  Job page lists auto-allowed packages.
- Note 2 DIAGNOSED: live job f8b81ce1 (test-frontend-react) is `waiting_for_you` /
  `waiting_for: "task_question"` (FR71 owner question, asked 21:50:15Z: "Which Tailwind CSS
  version should be used for this scaffold?", 4 options incl. "Stop the job"). Server has the
  question and the answer route (`server/src/http/jobRoutes.ts:408` -> `answerTaskQuestion`,
  `server/src/jobs/jobs.ts:1671`), but the phone job screen (`mobile/src/app/job/[id].tsx`) only
  renders pendingPackage and pendingLibraryStep; no task_question card on any branch. Server on
  :7789 started 21:17 today, after latest commit a1713c55 - not an old-code issue. Gap dates
  from M45 (01bdb9e0).
- Owner asked for a prototype before approving the catch-all; published
  https://claude.ai/artifact/S63sYjYEKRkqNpAhTaVvKA (question card, catch-all with Carry on /
  Stop, outside-store package card).
