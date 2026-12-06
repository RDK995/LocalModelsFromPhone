# Diagnosis: run 2026-11-15T20-42-38-436Z-9qym6j (e2e-front-end-screen, FAIL)

## Where it went wrong

Job 1 ("Create static UI layout") got stuck on its second task: "Implement the React component in src/App.tsx with header, input, and button, and add a test". The real failure was on that task's attempt 2 (21:11:21 to 21:11:23 in the job file). Every attempt after that was wasted.

What happened, in order:

1. The first plan had one task. It failed three times (it ran out of its 12 turns each time), so the server split it into "set up dependencies and tsconfig" plus "implement the component and its test".
2. The set-up task (task 1) also wrote `src/App.tsx`. Its scenario check passed at 21:08:11 (`bun --bun cucumber-js`, 1 scenario passed), and that scenario renders `src/App.tsx`. It was committed as 26f8e07. Under FR224, every file in the job counts as each task's own file, so the set-up task was allowed to do this.
3. Task 2, attempt 2, red stage: the worker wrote `src/App.test.tsx`. The test imports react-dom, so the server set up the simulated page itself (`dom_test_preload_set` at 21:11:21). It installed `happy-dom` and `@happy-dom/global-registrator`, which changed `bun.lock` and `package.json`, and it wrote `bunfig.toml` and `test/happydom.ts`.
4. The red test passed straight away, because the component already existed. The server's "already done" path (FR205/FR224) worked correctly at first: lint, typecheck, unit and scenarios all passed (21:11:22).
5. Then the file guard rejected the commit at 21:11:23: "bun.lock was changed but is not one of this task's files … bunfig.toml … test/happydom.ts …". Those are the files the server had just written itself. The changes were undone, nothing was committed, and the task was turned down as "the new test passed before any code was written".
6. After that the task never recovered:
   - The fresh retry failed.
   - On attempt 4, the red stage was turned down because `bun.lock` and `package.json` had changed. Those changes came from packages that were installed and allowed in attempt 3.
   - On attempt 5, the model finally wrote a test that fails (it looks for `button.button[type='submit']`). Red passed at 21:14:40, but only a few turns were left, and the green stage ran out of turns (stuck at 21:14:56). The cap was 5 attempts.

The owner's real server stayed idle for the whole run, so this was not caused by a busy server.

## Why

This is a bug in the server code, not a bad answer from the model. In the "already done" path in `checkRed` (`server/src/jobs/jobs.ts:5155`), the commit is made like this:

```ts
const guarded = await this.guardAndCommit(job, taskIndex, [], testFile);
```

It passes an empty list of extra files. The red check just above it (`checkRedStage`, line 5116) is given `serverFiles`: these are the manifest files from installs plus the files from `domPreloadForTest` / `setUpDomTestPreload`. Those files are accepted there. The guarded commit is not given them. So when the server sets up the simulated page during the red stage, the "already done" commit always fails on the server's own `bun.lock`, `bunfig.toml` and `test/happydom.ts`.

Here, the work really was already done and every check had passed. The task should have been committed and marked done at 21:11:23.

There is a smaller, second gap that came up in attempt 4. Package changes the owner allowed in an earlier attempt of the same task are left uncommitted in the tree (`bun.lock`, `package.json`). If there was no reset in between, the next attempt's red check counts them as the worker's own edits. That attempt's `manifestFiles` starts empty, and it only collects installs made in that attempt. `restoreAllowedPackages` only runs after a reset.

The model's part was not the cause. Its early tests were reasonable, and they passed because the code was already there.

## Proposed fix

These are code fixes. No prompt change is needed.

1. **Main fix:** in `checkRed`'s already-done path (`server/src/jobs/jobs.ts:5155`), pass the server-owned files to the guarded commit:
   `this.guardAndCommit(job, taskIndex, [...(serverFiles ?? [])], testFile)`.
   The test-setup files and the install manifest files that the red check already accepts then also count for the already-done commit.
   - Route test: the set-up task commits `src/App.tsx`, and the component task's red test imports react-dom and passes at once. The server sets the happy-dom preload. Expected: a `task_already_done` event and a commit that includes `bunfig.toml`, `test/happydom.ts` and `bun.lock`, with no guard rejection.
2. **Second fix:** when a red check runs, also count the language's manifest files (`MANIFEST_FILES[registry]`) as server files when this job has allowed package requests and the uncommitted changes to those manifest files come from those allowed installs. This covers packages left over from an earlier attempt of the same task. A simpler way: carry the manifest files of allowed installs over from attempt to attempt in `ctx`, the same way `restorePackages` carries the packages over.
   - Test: an install is allowed in attempt N, attempt N+1 starts with no reset, and the worker edits only the test file. Expected: the red check does not complain about `bun.lock` or `package.json`.
