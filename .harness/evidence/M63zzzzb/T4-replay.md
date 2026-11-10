# M63zzzzb T4 replay evidence

## Before (bun test src/jobs/redReplay.test.ts, before any change)
```
red tests: good accepted 13 of 17, fake turned down 4 of 4, unlabelled accepted 23 of 37, 2 context incomplete
2026-11-08T22-23-29-893Z-eejxrr__7ea0bf07__t0-a1: Red stage: kit-placeholder.test.ts does not use index.html, so it cannot fail because that code is missing. Read index.html in the test file.
2026-11-09T01-05-07-306Z-nsusu1__815d6033__t0-a1: Red stage: kit-placeholder.test.ts reads src/main.tsx, which this task may not create (they belong to task 2). Test only this task's files: index.html.
2026-11-09T01-05-07-306Z-nsusu1__815d6033__t1-a1: Red stage: kit-placeholder.test.ts does not use src/main.tsx, so it cannot fail because that code is missing. Import the code under test in the test file.
2026-11-09T03-04-11-833Z-6elirq__93b68fe4__t1-a2: Red stage: src/App.test.tsx has no checks, so it can never pass. Check what the task's code does with expect(...).
Not replayed (out of scope): lint, unit exit code, timeout, crash before tests, broken runner name; only the test file, no test change, server-installed files.
```

## Change
- server/src/jobs/redReplay.ts runCheck passes outOfTask: "certain_only".
- labels.json good: appended the five ids (q4z53o 0005d750 t0-a1, t0-a2; 9hursh f88d18c6 t1-a1..a3).
- New server/src/jobs/redReplayCertain.test.ts; red run first: 2 pass, 2 fail (option undefined; five ids unlabelled).

## After
```
red tests: good accepted 18 of 22, fake turned down 4 of 4, unlabelled accepted 22 of 34, 0 context incomplete
2026-11-08T22-23-29-893Z-eejxrr__7ea0bf07__t0-a1: Red stage: kit-placeholder.test.ts does not use index.html, so it cannot fail because that code is missing. Read index.html in the test file.
2026-11-09T01-05-07-306Z-nsusu1__815d6033__t0-a1: Red stage: kit-placeholder.test.ts reads src/main.tsx, which this task may not create (they belong to task 2). Test only this task's files: index.html.
2026-11-09T01-05-07-306Z-nsusu1__815d6033__t1-a1: Red stage: kit-placeholder.test.ts does not use src/main.tsx, so it cannot fail because that code is missing. Import the code under test in the test file.
2026-11-09T03-04-11-833Z-6elirq__93b68fe4__t1-a2: Red stage: src/App.test.tsx has no checks, so it can never pass. Check what the task's code does with expect(...).
Not replayed (out of scope): lint, unit exit code, timeout, crash before tests, broken runner name; only the test file, no test change, server-installed files.
```

## known-wrong removed
None. All four ids are still turned down under certain_only (they stay excused); known-wrong.json is unchanged.

## Per-fixture outcomes
```
2026-11-09T18-33-53-308Z-tbjuyo__ab1b6ec1__t0-a1 fake turned down Red stage: package.test.ts reads vite.config.ts, src/main.tsx, which this task may not create (they belong to task 2, task 3). Test only this task's files: package.json, index.html.
2026-11-10T09-50-36-124Z-q4z53o__0005d750__t0-a1 good accepted 
2026-11-10T09-50-36-124Z-q4z53o__0005d750__t0-a2 good accepted 
2026-11-10T09-50-36-124Z-q4z53o__0005d750__t0-a3 unlabelled turned down Red stage: every check in src/App.test.ts compares fixed values, so it can never pass. Check what the task's code does.
2026-11-10T10-31-13-818Z-9hursh__f88d18c6__t1-a1 good accepted 
2026-11-10T10-31-13-818Z-9hursh__f88d18c6__t1-a2 good accepted 
2026-11-10T10-31-13-818Z-9hursh__f88d18c6__t1-a3 good accepted 
```
tbjuyo ab1b6ec1 t0-a1 stays turned down through its file_owners. No 9hursh fixture is context incomplete after the change (before: 2 context incomplete, now 0).
Note: q4z53o t0-a1 body ends with expect(false).toBe(true) in a second describe; labelled good per the packet (diagnosis blames the checker for the rejection reason) and the replay accepts it.

## Tests
- cd server && bun test src/jobs/redReplayCertain.test.ts src/jobs/redReplay.test.ts src/jobs/planReplay.test.ts scripts/red-test-collect.test.ts -> exit 0; 30 pass, 0 fail
- cd server && bun run typecheck -> exit 0
