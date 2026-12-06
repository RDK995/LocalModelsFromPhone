TASK

Tier: Cheap (haiku). Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK — detail: run fixed commands (mobile typecheck, full mobile suite, a git diff, two read-only HTTP GETs with grep counts) and record their output; no source change.

Goal:
Close milestone M51zzzd with recorded evidence for its last two criteria. The fix (commit on branch m51zzzd-jobs-token-before-projects after Baseline 0594f48a48db97767b30f6c065f04c08219b8528) makes the Jobs screen call `loadProjectsWithToken(client, getToken)` (mobile/src/ui/jobsScreen.ts) instead of a bare `client.listProjects().then(...)` in mobile/src/app/jobs.tsx. You change NO source or test file; you only run commands and write evidence files.

Relevant Requirements (verbatim):
- M51zzzd-AC3: `cd mobile && bun run typecheck` exits 0 and the full mobile `bun test` suite passes, with counts recorded; `git diff <Baseline> HEAD -- server shared` is empty; no existing FR89-FR91 test is edited unless the owner said OK first (recorded).
- M51zzzd-AC4: A read-only check (GET only, no restart; any restart of the bundle host is asked first) shows the bundle host serves the fixed project-loading code, with the commands, exit statuses and matching lines recorded under .harness/evidence/M51zzzd/, ready for M52's redone phone session.

Steps:
1. AC3 — run each in the foreground (never background; each Bash call is capped at 10 minutes, the mobile suite has ~1070 tests and takes well under that):
   a. `cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun run typecheck; echo "exit=$?"` -> save output to .harness/evidence/M51zzzd/T2-typecheck.log
   b. `cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test 2>&1 | tail -40; echo "exit=${PIPESTATUS[0]}"` (or save the whole output) -> .harness/evidence/M51zzzd/T2-mobile-suite.log; it must show the pass/fail counts line and the exit status.
   c. `cd /Users/ryankenny/Projects/CodingHarnessv2 && git diff --stat 0594f48a48db97767b30f6c065f04c08219b8528 HEAD -- server shared; echo "exit=$?"` and `git diff --name-only 0594f48a48db97767b30f6c065f04c08219b8528 HEAD` -> .harness/evidence/M51zzzd/T2-diff.log (the first must print nothing; the second lists every file the milestone changed — note whether any EXISTING test file (one present at the Baseline: `git cat-file -e 0594f48a:<path>`) appears among changed *.test.ts files).
2. AC4 — read-only, GET only. Do NOT restart, reload, kill or launchctl anything. If the bundle host does not answer, STOP and return BLOCKED saying so (the owner must be asked before any restart).
   a. `curl -sS --max-time 180 -H 'expo-platform: ios' -o .harness/evidence/M51zzzd/T2-manifest.json -w 'http=%{http_code}\n' http://127.0.0.1:8081/; echo "curl_exit=$?"` ; then read the manifest's `createdAt` and `launchAsset.url` (python3 -c json parse).
   b. Fetch the launchAsset url to a scratch file OUTSIDE the repo (e.g. /tmp/claude-m51zzzd-bundle.js), `-w 'http=%{http_code} size=%{size_download}\n'`, record curl exit. Do not save the bundle in the repo.
   c. In the bundle count with `grep -o ... | wc -l`: `loadProjectsWithToken` (expect >= 1), `.listProjects().then` (expect 0 — before the fix it was 1), `Pick a project first` (expect 1), `jobs-filter-all` (expect >= 1). Then print ~300 characters of context around the first `loadProjectsWithToken` occurrence that sits near `poller.start()` (e.g. `grep -o '.\{0,300\}loadProjectsWithToken.\{0,200\}' bundle | head -3`), to show the served Jobs focus effect calls the helper.
   d. Also record `git log -1 --format='%H %cI' -- mobile` and compare it with the manifest createdAt (the manifest must be created after the fix commit for the served code to include it; the bundle host builds from disk on request).
   Save all of step 2's commands, exit statuses, counts and matching lines to .harness/evidence/M51zzzd/T2-bundle-check.log.
3. Delete the scratch bundle file afterwards.

Relevant Files:
- mobile/src/app/jobs.tsx, mobile/src/ui/jobsScreen.ts (read only)
- .harness/evidence/M52/redo-bundle-check.log (read only: how the same check was done before the fix)

Files Allowed To Change:
- .harness/evidence/M51zzzd/T2-typecheck.log, T2-mobile-suite.log, T2-diff.log, T2-manifest.json, T2-bundle-check.log (new, under .harness/evidence/M51zzzd/)

Constraints:
- No source, test, config, server or shared file changes. No restart of anything. GET requests only. Never git stash, never commit.
- Do not weaken tests. Report counts exactly as printed.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun run typecheck && bun test

Return:
- Summary (typecheck exit; suite pass/fail counts and exit; server/shared diff empty or not; any existing test file changed; manifest createdAt vs fix commit time; the four bundle counts)
- Files changed
- Tests run
- Test result
- Unresolved issues
