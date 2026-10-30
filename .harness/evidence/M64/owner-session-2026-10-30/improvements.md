# M64 owner phone run 2026-10-30 — improvements list

Running list of improvements the owner asked for during the 2026-10-30 phone run
(test-frontend-4, feature a32f6a77). Recorded, not built: each needs a
roast-requirements round before it is implemented.

1. **Colour-code Given / When / Then in checks** (07:04, plan-0704-test-frontend-4.png).
   Owner, verbatim: "Given when and then should be colour coded but in keeping with the theme
   to make them clear". Seen on the plan screen ("Waiting for plan approval"), job 1's
   "Checks:" block: the check name and its Given / When / Then lines are all the same grey
   monospace text, so where one line ends and the next begins is hard to see. Ask: give each
   keyword (Given, When, Then, And) its own colour from the app's existing theme.

2. **Pop-up: drop the split screen, remove the top part** (07:07, popup-0707-test-frontend-4.png).
   Owner, verbatim: "This split screen needs to go, the bottom part is useful the top isn't,
   let's remove the top". Feature pop-up (FR117) while waiting for plan approval: top part =
   step-by-step commentary ("The checks fix-up was accepted.", "...wrote the feature c[hecks]
   (try 2) and that worked.", the long refusal about "/" in a Given step), newest first; a
   divider; bottom part = "Waiting for you" (live model words).
   Owner confirmed 2026-10-30, choosing from keep-below / keep-above / other: "Keep below remove above".
   Ask: the pop-up shows only the live part (what the model is doing now); the step-by-step
   commentary list goes from the phone (it stays saved on the Mac). One part, no divider.

3. **One tap on a feature card opens the feature; the state word on the card is not tappable**
   (07:08, features-tab-0708-test-frontend-4.png).
   Owner, verbatim: "This double click to get into a feature is clunky. I want to click the
   feature to open it, remove the click on the 'waiting plan for approval' on this screen as it
   can be clicked by accident and only have it clickable from the feature screen".
   Seen on the project's Features tab: the card has a title, request, state "Waiting for plan
   approval" (tappable, opens the pop-up), "Tap to hide its jobs" (expand/collapse), a divider,
   then an "Open feature ›" button. Ask: tapping anywhere on the card opens the feature screen
   (no separate "Open feature" step); the state on the card becomes plain text; the state stays
   tappable (opens the pop-up) only on the feature screen.
   Owner decided 2026-10-30, choosing from drop-it / small-arrow: "Keep it as a small arrow with
   a box around it so it's clear it is a button". So show/hide of the card's jobs moves to a
   small arrow in the card's corner with a visible box (bordered button); the arrow toggles the
   jobs, a tap anywhere else on the card opens the feature; the "Tap to hide its jobs" line goes.

4. **Keyboard covers the text box on the Job screen** (07:15, job-keyboard-0715-test-frontend-4.png).
   Owner, verbatim: "The text box blocks the input field on this screen". Seen on a job's screen
   in test-frontend-4 (job showing "what was tried", attempts 1-3 rejected): with the keyboard up,
   the box being typed into is hidden behind it, so the owner can't see what they type. Ask: when
   the keyboard opens, the screen moves up so the text box being typed into stays visible above it.
   [Also seen on this screenshot, not raised by the owner: attempt 1 was turned down for a "/" in
   a Given step ("@vitejs/plugin-react" outside quotes); attempts 2-3 then for leaving out or
   changing the feature check. Same "/" rule tripped the feature checks at 07:07.]

5. **Job 1 failed after 3 turned-down check answers** (07:15-07:16, job-keyboard-0715-*.png,
   job-failed-sendback-error-0716-*.png). Owner, verbatim: "This has failed, please investigate
   why". After plan approval, job 1 (scaffold) in feature a32f6a77: attempt 1 turned down for "/"
   in a Given step (package names outside quotes); attempt 2 left out the agreed feature check
   "Scaffolded project boots and renders a blank page"; attempt 3 changed its steps. Investigation
   dispatched read-only 2026-10-30. Findings (read-only investigation; files and GETs only):
   - Job 86c0f29e-5106-47d2-876e-fe99652a077a, state stuck, failing_check scenario_proposal,
     worktree null, frozen_checks null. Feature paused, pause_step job, choices try_again /
     replan / stop.
   - Step: the job's own proposal call (jobs.ts:3356-3420, MAX_PROPOSAL_ATTEMPTS=3 jobs.ts:54),
     model qwen3-coder-next:latest, no thinking, ~7-8 s per try. Each reply checked by
     checkProposal (plain-words rule, scenarios.ts:275-280) then checkFeatureChecks
     (featureJobChecks.ts:15-25).
   - The agreed check is copyable: its Given/When/Then contain none of ( ) { } / \. The prompt
     showed it word for word (featureHandoff.ts:35) and stated the "/" rule.
   - The model replaced the one Given step with 5 invented file-level steps every time (taken
     from the file and package names in the rewritten job request) and named the scenario "new"
     in tries 1-2. When/Then were copied exactly. The try-1 rejection mentioned only "/"; the
     try-3 note said only "(steps)" without naming or re-quoting the step.
   - Root cause: relies on the model to copy a fixed check; the local coder model does not.
     Fix direction: the server inserts the job's agreed checks itself (or names the differing
     step and re-quotes it), instead of trusting the model to copy them.

6. **"Send back" with a note fails: "That job has moved on, so this can't be done now."**
   (07:16, job-failed-sendback-error-0716-*.png). Owner, verbatim: "I can't add something to
   change and send back as it just errors like this screenshot". The job screen offers "What
   should change?", "Send back", "Throw away", "Delete job", but Send back errors. Against FR116
   (never stuck): buttons offered must work, or not be offered.
   Findings: the phone shows Send back and Throw away for every stuck job (mobile/src/ui/
   jobsScreen.ts:443-448, rendered mobile/src/app/job/[id].tsx:747); the server allows Send back
   only with a worktree and frozen checks (jobs.ts:921-929) and Throw away only with a worktree
   (jobs.ts:1010-1024). This job stuck before either existed, so both return wrong_state (409).
   The phone turns every wrong_state into the generic "That job has moved on..." message
   (mobile/src/api/errorMessages.ts:57, :132-133), hiding the server's real reason. Delete job
   would work but does not move the feature on. The way forward is on the feature screen (paused:
   Try again / Re-plan the rest / Stop). Fix direction: phone offers only buttons the server will
   accept for this job, and shows the server's reason when one fails.

7. **No way to add a note when trying a paused feature again** (found by the investigation, not
   yet raised by the owner). The only working "What should change?" box is at plan approval; the
   feature's Try again after a job gets stuck takes no note, so the owner cannot steer the retry.

Owner direction on item 5, 2026-10-30, verbatim: "I'd like to try and resolve this, if we're
asking a model to copy and paste can we give it a deterministic tool for it to call to do this".
(Options put to the owner: a copy tool the model calls, vs the server inserting the agreed checks
itself so the model only writes any extra checks.)
Owner decision 2026-10-30, choosing from "Mac puts them in (Recommended)" / "Copy tool the model
calls" / "Both": "Copy tool the model calls". Open for the requirements round: what happens if
the model does not call the tool (retry note naming the tool, or a fallback).

Feature a32f6a77 left paused (pause_step job; Try again / Re-plan the rest / Stop offered) and
job 86c0f29e left stuck, untouched. Next: roast-requirements on this list in a fresh session.
