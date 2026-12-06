# Diagnosis: e2e-front-end-screen, job 1 "Add React dependencies" stuck

## Where it went wrong

The owner's real server stayed idle for the whole run, so this is not a busy-server stall.

The first job of the feature ("add the React dependencies") never got to the coding work. It got stuck while choosing its checks: the last three scenario proposals (model calls 28-30, 06:16:19-06:16:31) were all rejected with "Every scenario is labelled keeps_working", and the job went to `stuck` with `failing_check: scenario_proposal`. The feature then paused.

The run got there like this:

1. Proposal 1 was approved. Its step files failed typecheck, then review, then the red gate, then a reply that named the same file twice. Those four failures used up the job's one "untestable" send-back (06:02:54), so the feature checks were rewritten once.
2. Proposal 2 (06:08:20) replaced the job's feature checks with two scenarios: "React dependencies are declared in package.json" and "React dependencies are installed and usable". Their step file makes a **new empty temp folder** in `Before`, writes its own `package.json` there, and then runs `bun add react react-dom` / `bun install` **inside that temp folder**. They never look at the project. So they pass before any work is done.
3. The red gate saw both pass on two runs in a row (06:10:56, 06:16:10), and the checks were sent back as mislabelled. The server then treats both names as settled `keeps_working`.
4. But these two are the job's **feature checks**. Code puts them into every later proposal and the model cannot change them (`putInFeatureChecks`, FR125/FR157). The untestable send-back that would allow a rewrite was already used, so there was no way left to replace them.
5. In each of the three final attempts the model sent back one scenario. It was actually a good check: it reads the real project's `package.json`, so it would fail before the work. But it reused the name "React dependencies are declared in package.json" and the model labelled it `keeps_working` itself. `putInFeatureChecks` (`server/src/jobs/featureJobChecks.ts:17-18`) quietly **drops** any model scenario whose name matches a put-in feature check, so the model's scenario disappeared. That left only the two put-in checks, `applySettledLabels` (`server/src/jobs/jobs.ts:235`) set both to `keeps_working`, and `checkProposal` rejected the result. The rejection message said "make a different scenario new". It never said the model's own scenario had been thrown away because of its name. So the model sent the same reply three times and ran out of attempts.

## Why

There are two causes. One is in the model's answer. The other is in the code, and the code one is what made the job impossible to recover.

- **Model's answer:** in proposal 2 the model wrote feature checks that do the job's own work (run `bun add`) inside a scratch folder. Checks like that pass before any work, so they prove nothing about the project. In the last attempts it also labelled its only new scenario `keeps_working`, and gave it the same name as a locked check.
- **Code (the dead end):** once the red gate proves that a *put-in feature check* passes before the work, the server keeps it as a locked `keeps_working` check and lets nobody rewrite it, because the one rewrite is already used. Every later proposal then starts with two checks that can never be `new`. On top of that, `putInFeatureChecks` matches by name alone and silently drops any model scenario with a clashing name, even when its steps are different. `applySettledLabels` also matches by name alone. The model never learns that its scenario was removed, so the same reply comes back each time until the attempts run out. A feature check that passes before the work, with no way to replace it, is a state the job cannot get out of. That is a code gap, not just a bad answer.

## Proposed fix

Code fixes, in this order:

1. **Reopen a feature check the red gate settled as passing-before-the-work.** When a mislabel send-back (`new_passed`) names a scenario that code put in as a feature check, open those feature checks for rewrite through the same path the untestable send-back uses (the FR131 "rewritable" branch in the proposal step, `server/src/jobs/jobs.ts` around 3757 and the prompt builder around 4286). Do this even if the job's one untestable send-back is already used. Say in the prompt that the check passed before the work, so it must check the project itself and not a scratch folder. A feature check that already passes cannot be this job's proof, so keeping it locked can only end in "stuck". Test: a feature job whose put-in checks both come back `new_passed` gets a proposal request with them marked rewritable, and a reply that rewrites them is accepted.
2. **Stop dropping a clashing model scenario without saying so.** In `putInFeatureChecks`, a model scenario with the same name as a put-in check but different steps should not be removed quietly. Either rename it on the way in (for example add " (2)") and keep it, or reject the reply with a specific message: "your scenario '<name>' has the same name as a fixed feature check and was removed; give it a different name". Match `applySettledLabels` on name *and* steps, so a rewritten scenario that only shares a name is not forced to `keeps_working`. Test: the reply from model call 28 (one scenario that reads the real package.json, same name as a put-in check) is no longer cut down to only the two put-in checks.
3. (Optional, also code.) Before the red gate runs, flag step definitions where `Before` creates a fresh `mkdtemp` folder and a `When` step runs a package-install command (`bun add`, `npm install`, `bun install`) in that folder. A scenario built like that does the job's own work and always passes before the work. The red gate already catches this. A check at proposal or step-file time would just save the extra attempts.

A prompt-only fix is not proposed. The code fixes above handle the failure no matter how the model words its answer.
