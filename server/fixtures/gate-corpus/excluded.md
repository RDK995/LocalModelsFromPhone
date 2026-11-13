# Gate corpus: red-stage decisions left out

Written by `bun fixtures/gate-corpus/collect.ts` (from server/). Each line is a red-stage decision in the saved runs that is not a case, with the reason. FR221: a decision whose right answer the evidence does not settle is listed here, never guessed.

170 decisions.

| run | decision | reason |
|---|---|---|
| 2026-11-07T21-17-04-272Z-vjzpxi | job 72660f04 task 0 attempt 1 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-07T21-17-04-272Z-vjzpxi | job 72660f04 task 0 attempt 2 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-07T21-17-04-272Z-vjzpxi | job 72660f04 task 0 attempt 3 acceptance | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-07T21-17-04-272Z-vjzpxi | job 72660f04 task 0 locking (red_passed at 2026-11-07T21:36:16.108Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-08T08-00-05-876Z-w2iwb1 | job 92eec110 task 1 attempt 1 acceptance | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-08T08-00-05-876Z-w2iwb1 | job 92eec110 task 1 attempt 4 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-08T08-00-05-876Z-w2iwb1 | job 92eec110 task 1 locking (red_passed at 2026-11-08T08:18:35.082Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-08T22-23-29-893Z-eejxrr | job 7ea0bf07 task 0 attempt 1 acceptance | FR186 known-wrong fixture 2026-11-08T22-23-29-893Z-eejxrr__7ea0bf07__t0-a1 (server/fixtures/red-tests/known-wrong.json): excluded from the gate as redReplay does |
| 2026-11-08T22-23-29-893Z-eejxrr | job 7ea0bf07 task 0 locking (red_passed at 2026-11-08T22:39:17.049Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-08T22-53-22-143Z-webw58 | job 38c43666 task 1 attempt 1 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-08T22-53-22-143Z-webw58 | job 38c43666 task 1 attempt 2 acceptance | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-08T22-53-22-143Z-webw58 | job 38c43666 task 1 locking (red_passed at 2026-11-08T23:13:26.271Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-09T00-10-08-343Z-z3fndd | job 3b96e7b2 task 0 attempt 1 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-09T00-10-08-343Z-z3fndd | job 3b96e7b2 task 0 locking (red_passed at 2026-11-09T00:24:45.399Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-09T01-05-07-306Z-nsusu1 | job 815d6033 task 0 attempt 1 acceptance | FR186 known-wrong fixture 2026-11-09T01-05-07-306Z-nsusu1__815d6033__t0-a1 (server/fixtures/red-tests/known-wrong.json): excluded from the gate as redReplay does |
| 2026-11-09T01-05-07-306Z-nsusu1 | job 815d6033 task 0 locking (red_passed at 2026-11-09T01:20:55.621Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-09T01-05-07-306Z-nsusu1 | job 815d6033 task 1 attempt 1 acceptance | FR186 known-wrong fixture 2026-11-09T01-05-07-306Z-nsusu1__815d6033__t1-a1 (server/fixtures/red-tests/known-wrong.json): excluded from the gate as redReplay does |
| 2026-11-09T01-05-07-306Z-nsusu1 | job 815d6033 task 1 locking (red_passed at 2026-11-09T01:21:13.632Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-09T01-27-32-233Z-1oypql | job 80e9e0f0 task 0 attempt 2 acceptance | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-09T01-27-32-233Z-1oypql | job 80e9e0f0 task 0 attempt 4 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-09T01-27-32-233Z-1oypql | job 80e9e0f0 task 0 locking (red_passed at 2026-11-09T01:47:25.416Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-09T02-15-53-178Z-3xz2oe | job 4f8ed6f5 task 0 attempt 2 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-09T02-15-53-178Z-3xz2oe | job 4f8ed6f5 task 0 attempt 3 acceptance | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-09T02-15-53-178Z-3xz2oe | job 4f8ed6f5 task 0 attempt 4 acceptance | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-09T02-15-53-178Z-3xz2oe | job 4f8ed6f5 task 0 locking (red_passed at 2026-11-09T02:31:54.441Z) | the diagnosis settles which test was locked, but the run does not save what was locked at this pass: the job's protected_tests holds only the last lock of each path, and this path was locked again later or dropped |
| 2026-11-09T02-15-53-178Z-3xz2oe | job 4f8ed6f5 task 0 locking (red_passed at 2026-11-09T02:32:56.672Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-09T03-04-11-833Z-6elirq | job 93b68fe4 task 1 attempt 1 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-09T03-04-11-833Z-6elirq | job 93b68fe4 task 1 attempt 2 acceptance | FR186 known-wrong fixture 2026-11-09T03-04-11-833Z-6elirq__93b68fe4__t1-a2 (server/fixtures/red-tests/known-wrong.json): excluded from the gate as redReplay does |
| 2026-11-09T03-04-11-833Z-6elirq | job 93b68fe4 task 1 locking (red_passed at 2026-11-09T03:17:50.714Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-09T03-04-11-833Z-6elirq | job 93b68fe4 task 2 locking (red_passed at 2026-11-09T03:19:23.819Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-09T03-04-11-833Z-6elirq | job ca89142f task 0 attempt 1 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-09T03-04-11-833Z-6elirq | job ca89142f task 0 attempt 2 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-09T03-04-11-833Z-6elirq | job ca89142f task 0 attempt 3 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-09T03-04-11-833Z-6elirq | job ca89142f task 0 locking (red_passed at 2026-11-09T03:27:43.652Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-09T10-26-08-252Z-gyltly | job ebf09be7 task 0 attempt 1 acceptance | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-09T10-26-08-252Z-gyltly | job ebf09be7 task 0 locking (red_passed at 2026-11-09T10:45:34.411Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-09T10-26-08-252Z-gyltly | job f6aeb2e7 task 0 locking (red_passed at 2026-11-09T10:39:17.643Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-09T10-53-16-590Z-el70k7 | job 24ce62b3 task 0 attempt 1 acceptance | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-09T10-53-16-590Z-el70k7 | job 24ce62b3 task 0 locking (red_passed at 2026-11-09T11:15:34.724Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-09T17-29-38-313Z-faso38 | job 3fd82fa7 task 0 attempt 1 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-09T17-29-38-313Z-faso38 | job 3fd82fa7 task 0 attempt 2 acceptance | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-09T17-29-38-313Z-faso38 | job 3fd82fa7 task 0 locking (red_passed at 2026-11-09T17:48:16.576Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-09T19-44-39-431Z-rbu9pd | job 30a7f91b task 1 attempt 1 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-09T19-44-39-431Z-rbu9pd | job 30a7f91b task 1 locking (red_passed at 2026-11-09T19:56:43.309Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-09T20-40-12-856Z-44zbdm | job 4b3f4261 task 0 attempt 1 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-09T20-40-12-856Z-44zbdm | job 4b3f4261 task 0 locking (red_passed at 2026-11-09T20:53:20.173Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-09T20-40-12-856Z-44zbdm | job 4b3f4261 task 1 locking (red_passed at 2026-11-09T20:53:40.535Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-09T20-40-12-856Z-44zbdm | job eaf552a4 task 0 attempt 1 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-09T20-40-12-856Z-44zbdm | job eaf552a4 task 0 attempt 3 acceptance | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-09T21-48-31-247Z-c0sinu | job 93fdfa37 task 0 attempt 1 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-09T23-20-02-277Z-9nwcru | job 6ad305b1 task 0 attempt 1 acceptance | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-09T23-20-02-277Z-9nwcru | job 6ad305b1 task 0 attempt 4 acceptance | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-09T23-20-02-277Z-9nwcru | job 6ad305b1 task 0 locking (red_passed at 2026-11-09T23:36:46.427Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-09T23-20-02-277Z-9nwcru | job 89cb680a task 0 attempt 1 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-09T23-20-02-277Z-9nwcru | job 89cb680a task 0 locking (red_passed at 2026-11-09T23:33:51.707Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-10T00-35-31-021Z-82swzo | job 88393fd8 task 0 locking (red_passed at 2026-11-10T00:51:53.033Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-10T00-35-31-021Z-82swzo | job b554f8ee task 0 attempt 1 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-10T00-35-31-021Z-82swzo | job b554f8ee task 0 attempt 2 acceptance | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-10T00-35-31-021Z-82swzo | job b554f8ee task 0 locking (red_passed at 2026-11-10T00:56:38.119Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-10T01-21-09-928Z-6n0h3r | job 920d06e4 task 0 attempt 1 acceptance | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-10T03-08-17-369Z-nclx53 | job 11d616ef task 1 attempt 1 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-10T03-08-17-369Z-nclx53 | job 11d616ef task 1 attempt 2 acceptance | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-10T03-08-17-369Z-nclx53 | job 11d616ef task 1 locking (red_passed at 2026-11-10T03:23:52.155Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-10T03-49-27-072Z-vzcoje | job 85a2fabe task 0 attempt 1 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-10T03-49-27-072Z-vzcoje | job 85a2fabe task 0 attempt 2 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-10T03-49-27-072Z-vzcoje | job 85a2fabe task 0 attempt 3 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-10T07-48-47-032Z-7j7v7s | job 346442f3 task 0 attempt 1 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-10T07-48-47-032Z-7j7v7s | job 346442f3 task 0 attempt 2 acceptance | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-10T07-48-47-032Z-7j7v7s | job 346442f3 task 0 locking (red_passed at 2026-11-10T08:02:38.556Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-10T09-15-42-004Z-3eoj75 | job a8596e68 task 0 locking (red_passed at 2026-11-10T09:33:01.281Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-10T09-15-42-004Z-3eoj75 | job a8596e68 task 1 attempt 1 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-10T09-15-42-004Z-3eoj75 | job a8596e68 task 1 locking (red_passed at 2026-11-10T09:33:43.872Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-10T09-50-36-124Z-q4z53o | job 0005d750 task 0 attempt 3 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-10T09-50-36-124Z-q4z53o | job ffb8f642 task 0 locking (red_passed at 2026-11-10T10:07:07.497Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-10T09-50-36-124Z-q4z53o | job ffb8f642 task 1 attempt 1 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-10T09-50-36-124Z-q4z53o | job ffb8f642 task 1 locking (red_passed at 2026-11-10T10:08:06.994Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-10T10-31-13-818Z-9hursh | job f88d18c6 task 1 repair red_test_imports_added at 2026-11-10T10:42:41.697Z | no labelled red finish within 5 s of the repair event, so which saved test text was repaired is not settled |
| 2026-11-10T16-56-56-580Z-6dqbvh | job f88d18c6 task 1 attempt 1 rejection | same decision as 2026-11-10T10-31-13-818Z-9hursh__f88d18c6__t1-a1 (the job file was carried into this resumed run) |
| 2026-11-10T16-56-56-580Z-6dqbvh | job f88d18c6 task 1 attempt 1 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-10T16-56-56-580Z-6dqbvh | job f88d18c6 task 1 attempt 2 acceptance | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-10T16-56-56-580Z-6dqbvh | job f88d18c6 task 1 attempt 2 rejection | same decision as 2026-11-10T10-31-13-818Z-9hursh__f88d18c6__t1-a2 (the job file was carried into this resumed run) |
| 2026-11-10T16-56-56-580Z-6dqbvh | job f88d18c6 task 1 attempt 3 rejection | same decision as 2026-11-10T10-31-13-818Z-9hursh__f88d18c6__t1-a3 (the job file was carried into this resumed run) |
| 2026-11-10T16-56-56-580Z-6dqbvh | job f88d18c6 task 1 locking (red_passed at 2026-11-10T16:55:31.829Z) | the run has no diagnosis.md, so nothing settles which test was locked at this red pass |
| 2026-11-10T20-36-09-686Z-62e7n2 | job f88d18c6 task 1 attempt 1 acceptance | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-10T20-36-09-686Z-62e7n2 | job f88d18c6 task 1 attempt 1 rejection | same decision as 2026-11-10T10-31-13-818Z-9hursh__f88d18c6__t1-a1 (the job file was carried into this resumed run) |
| 2026-11-10T20-36-09-686Z-62e7n2 | job f88d18c6 task 1 attempt 2 rejection | same decision as 2026-11-10T10-31-13-818Z-9hursh__f88d18c6__t1-a2 (the job file was carried into this resumed run) |
| 2026-11-10T20-36-09-686Z-62e7n2 | job f88d18c6 task 1 attempt 3 rejection | same decision as 2026-11-10T10-31-13-818Z-9hursh__f88d18c6__t1-a3 (the job file was carried into this resumed run) |
| 2026-11-10T20-36-09-686Z-62e7n2 | job f88d18c6 task 1 locking (red_passed at 2026-11-10T20:34:15.371Z) | the run has no diagnosis.md, so nothing settles which test was locked at this red pass |
| 2026-11-10T21-30-44-813Z-yuiirl | job f88d18c6 task 1 attempt 1 rejection | same decision as 2026-11-10T10-31-13-818Z-9hursh__f88d18c6__t1-a1 (the job file was carried into this resumed run) |
| 2026-11-10T21-30-44-813Z-yuiirl | job f88d18c6 task 1 attempt 2 rejection | same decision as 2026-11-10T10-31-13-818Z-9hursh__f88d18c6__t1-a2 (the job file was carried into this resumed run) |
| 2026-11-10T21-30-44-813Z-yuiirl | job f88d18c6 task 1 attempt 3 rejection | same decision as 2026-11-10T10-31-13-818Z-9hursh__f88d18c6__t1-a3 (the job file was carried into this resumed run) |
| 2026-11-10T21-30-44-813Z-yuiirl | job f88d18c6 task 1 locking (red_passed at 2026-11-10T21:27:58.388Z) | the run has no diagnosis.md, so nothing settles which test was locked at this red pass |
| 2026-11-10T21-57-38-393Z-3lrcym | job 0255bb28 task 1 attempt 1 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-10T21-57-38-393Z-3lrcym | job 0255bb28 task 1 attempt 2 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-10T21-57-38-393Z-3lrcym | job 0255bb28 task 1 attempt 3 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-10T21-57-38-393Z-3lrcym | job f128be5b task 0 locking (red_passed at 2026-11-10T22:15:03.153Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-10T22-54-57-027Z-xpsbb1 | job 920e21e8 task 0 attempt 1 acceptance | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-11T00-26-16-109Z-ipthuz | job 962ab0f9 task 0 attempt 2 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-11T00-26-16-109Z-ipthuz | job 962ab0f9 task 0 attempt 3 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-11T00-26-16-109Z-ipthuz | job 962ab0f9 task 0 locking (red_passed at 2026-11-11T00:58:40.453Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-11T00-26-16-109Z-ipthuz | job 962ab0f9 task 1 attempt 1 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-11T00-26-16-109Z-ipthuz | job 962ab0f9 task 1 attempt 2 acceptance | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-11T00-26-16-109Z-ipthuz | job 9cac240a task 0 locking (red_passed at 2026-11-11T00:48:14.845Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-11T03-20-52-773Z-66jqk4 | job f85b01c3 task 0 attempt 1 acceptance | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-11T03-20-52-773Z-66jqk4 | job f85b01c3 task 0 attempt 4 acceptance | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-11T03-20-52-773Z-66jqk4 | job f85b01c3 task 0 locking (red_passed at 2026-11-11T03:35:06.336Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-11T03-20-52-773Z-66jqk4 | job f85b01c3 task 0 repair red_test_imports_added at 2026-11-11T03:35:06.334Z | no labelled red finish within 5 s of the repair event, so which saved test text was repaired is not settled |
| 2026-11-11T07-47-25-097Z-c5c5u1 | job a25adaaa task 0 attempt 1 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-11T07-47-25-097Z-c5c5u1 | job a25adaaa task 0 attempt 2 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-11T07-47-25-097Z-c5c5u1 | job a25adaaa task 0 attempt 3 acceptance | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-11T07-47-25-097Z-c5c5u1 | job a25adaaa task 0 locking (red_passed at 2026-11-11T08:02:44.919Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-11T08-06-04-160Z-dv17lz | job 7b19b353 task 2 attempt 4 acceptance | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-11T08-06-04-160Z-dv17lz | job 7b19b353 task 2 locking (red_passed at 2026-11-11T08:21:57.860Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-11T08-06-04-160Z-dv17lz | job 7b19b353 task 2 locking (red_passed at 2026-11-11T08:24:18.032Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-11T08-48-27-072Z-zuagv3 | job 49a94db8 task 0 locking (red_passed at 2026-11-11T09:07:29.611Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-11T08-48-27-072Z-zuagv3 | job 49a94db8 task 1 attempt 1 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-11T08-48-27-072Z-zuagv3 | job 49a94db8 task 1 attempt 2 acceptance | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-11T08-48-27-072Z-zuagv3 | job 9542ee89 task 0 attempt 1 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-11T08-48-27-072Z-zuagv3 | job 9542ee89 task 0 locking (red_passed at 2026-11-11T09:02:49.429Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-11T08-48-27-072Z-zuagv3 | job 9542ee89 task 0 repair red_test_imports_added at 2026-11-11T09:02:16.257Z | no labelled red finish within 5 s of the repair event, so which saved test text was repaired is not settled |
| 2026-11-11T08-48-27-072Z-zuagv3 | job 9542ee89 task 1 locking (red_passed at 2026-11-11T09:03:31.384Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-11T10-38-00-935Z-t3w504 | job 1c44f603 task 0 attempt 1 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-11T10-38-00-935Z-t3w504 | job 1c44f603 task 0 attempt 2 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-11T10-38-00-935Z-t3w504 | job 1c44f603 task 0 attempt 3 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-11T10-38-00-935Z-t3w504 | job 1c44f603 task 0 attempt 4 acceptance | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-11T12-22-07-557Z-r61via | job 1c44f603 task 0 attempt 1 rejection | same decision as 2026-11-11T10-38-00-935Z-t3w504__1c44f603__t0-a1 (the job file was carried into this resumed run) |
| 2026-11-11T12-22-07-557Z-r61via | job 1c44f603 task 0 attempt 1 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-11T12-22-07-557Z-r61via | job 1c44f603 task 0 attempt 2 acceptance | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-11T12-22-07-557Z-r61via | job 1c44f603 task 0 attempt 2 rejection | same decision as 2026-11-11T10-38-00-935Z-t3w504__1c44f603__t0-a2 (the job file was carried into this resumed run) |
| 2026-11-11T12-22-07-557Z-r61via | job 1c44f603 task 0 attempt 3 rejection | same decision as 2026-11-11T10-38-00-935Z-t3w504__1c44f603__t0-a3 (the job file was carried into this resumed run) |
| 2026-11-11T12-22-07-557Z-r61via | job 1c44f603 task 0 attempt 4 acceptance | same decision as 2026-11-11T10-38-00-935Z-t3w504__1c44f603__t0-a4 (the job file was carried into this resumed run) |
| 2026-11-11T16-45-52-018Z-88akbb | job 2c0c29e2 task 0 attempt 1 acceptance | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-11T16-45-52-018Z-88akbb | job 2c0c29e2 task 0 attempt 4 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-11T16-45-52-018Z-88akbb | job 2c0c29e2 task 0 locking (red_passed at 2026-11-11T17:07:34.297Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-11T16-45-52-018Z-88akbb | job 2c0c29e2 task 0: set-up put back after task_retry_fresh (17:10:15) and task_split (17:11:58) | unlabelled: the diagnosis does not say which test set-up the reset had to put back |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 1db307f8 task 0 locking (red_passed at 2026-11-11T20:30:08.059Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 1db307f8 task 1: set-up put back after task_retry_fresh (20:38:58) and task_split (20:41:53) | unlabelled: the diagnosis does not say which test set-up the reset had to put back |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 7963075c task 0 locking (red_passed at 2026-11-11T19:57:01.390Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 8a7fb6a9 task 0 locking (red_passed at 2026-11-11T19:41:55.601Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-11T19-07-04-960Z-rr9vcm | job db6d1baf task 0 locking (red_passed at 2026-11-11T20:12:49.999Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-11T21-18-17-225Z-ac098s | job 27d00832 task 0: set-up put back after task_retry_fresh (21:34:14) | unlabelled: the diagnosis does not say which test set-up the reset had to put back |
| 2026-11-11T22-05-13-161Z-v8tuaq | job 37ee6953 task 0 locking (red_passed at 2026-11-11T22:35:32.920Z) | the run has no diagnosis.md, so nothing settles which test was locked at this red pass |
| 2026-11-11T22-05-13-161Z-v8tuaq | job 37ee6953 task 0: set-up put back after task_retry_fresh (22:36:50) and task_split (22:39:05) | unlabelled: the diagnosis does not say which test set-up the reset had to put back |
| 2026-11-11T22-05-13-161Z-v8tuaq | job 37ee6953 task 1 locking (red_passed at 2026-11-11T22:40:17.747Z) | the run has no diagnosis.md, so nothing settles which test was locked at this red pass |
| 2026-11-11T22-05-13-161Z-v8tuaq | job 7c22cb48 task 1 locking (red_passed at 2026-11-11T23:05:41.539Z) | the run has no diagnosis.md, so nothing settles which test was locked at this red pass |
| 2026-11-11T22-05-13-161Z-v8tuaq | job cb130003 task 0 locking (red_passed at 2026-11-11T22:53:35.679Z) | the run has no diagnosis.md, so nothing settles which test was locked at this red pass |
| 2026-11-11T23-41-14-309Z-7ucvha | job da59b177 task 0 locking (red_passed at 2026-11-12T00:53:00.806Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-11T23-41-14-309Z-7ucvha | job eefe21e4 task 0 locking (red_passed at 2026-11-12T01:08:43.735Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-12T01-58-38-164Z-twm6jh | job aaba10c9 task 0 locking (red_passed at 2026-11-12T02:34:55.404Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-12T01-58-38-164Z-twm6jh | job aaba10c9 task 1 attempt 1 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-12T01-58-38-164Z-twm6jh | job aaba10c9 task 1 attempt 2 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-12T01-58-38-164Z-twm6jh | job aaba10c9 task 1 attempt 3 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-12T01-58-38-164Z-twm6jh | job aaba10c9 task 1 repair red_test_paths_corrected at 2026-11-12T02:35:50.941Z | no labelled red finish within 5 s of the repair event, so which saved test text was repaired is not settled |
| 2026-11-12T03-16-36-176Z-cm9zin | job aaba10c9 task 0 attempt 1 acceptance | same decision as 2026-11-12T01-58-38-164Z-twm6jh__aaba10c9__t0-a1 (the job file was carried into this resumed run) |
| 2026-11-12T03-16-36-176Z-cm9zin | job aaba10c9 task 1 attempt 1 rejection | same decision as 2026-11-12T01-58-38-164Z-twm6jh__aaba10c9__t1-a1 (the job file was carried into this resumed run) |
| 2026-11-12T03-16-36-176Z-cm9zin | job aaba10c9 task 1 attempt 1 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-12T03-16-36-176Z-cm9zin | job aaba10c9 task 1 attempt 2 rejection | same decision as 2026-11-12T01-58-38-164Z-twm6jh__aaba10c9__t1-a2 (the job file was carried into this resumed run) |
| 2026-11-12T03-16-36-176Z-cm9zin | job aaba10c9 task 1 attempt 2 rejection | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-12T03-16-36-176Z-cm9zin | job aaba10c9 task 1 attempt 3 rejection | same decision as 2026-11-12T01-58-38-164Z-twm6jh__aaba10c9__t1-a3 (the job file was carried into this resumed run) |
| 2026-11-12T08-02-22-353Z-vs5mqp | job 373d08a4 task 0 locking (red_passed at 2026-11-12T09:19:49.657Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-12T08-02-22-353Z-vs5mqp | job 78026487 task 0 attempt 1 acceptance | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-12T15-25-06-342Z-ihrhde | job 933708ab task 0 attempt 1 acceptance | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-12T15-25-06-342Z-ihrhde | job 933708ab task 0 locking (red_passed at 2026-11-12T15:51:35.770Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-12T18-42-25-658Z-7ffwv2 | job 87718d9f task 0 locking (red_passed at 2026-11-12T19:06:15.388Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-12T18-42-25-658Z-7ffwv2 | job c853b1f7 task 0 locking (red_passed at 2026-11-12T19:10:44.896Z) | the run's diagnosis.md does not say which test was locked at this red pass |
| 2026-11-12T20-02-04-832Z-wjb23c | job b0f9f5a3 task 0 attempt 1 acceptance | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-12T20-02-04-832Z-wjb23c | job b0f9f5a3 task 0 attempt 4 acceptance | unlabelled: no labels.json entry, not auto-labelled good, and no diagnosis quote settles it |
| 2026-11-12T20-02-04-832Z-wjb23c | job b0f9f5a3 task 0 locking (red_passed at 2026-11-12T20:44:41.192Z) | the run has no diagnosis.md, so nothing settles which test was locked at this red pass |
| 2026-11-12T20-02-04-832Z-wjb23c | job b0f9f5a3 task 0 locking (red_passed at 2026-11-12T20:48:32.223Z) | the run has no diagnosis.md, so nothing settles which test was locked at this red pass |
| 2026-11-12T20-02-04-832Z-wjb23c | job b0f9f5a3 task 0 repair red_test_paths_corrected at 2026-11-12T20:48:32.219Z | no labelled red finish within 5 s of the repair event, so which saved test text was repaired is not settled |

## Already-done decisions left out

Written by `bun fixtures/gate-corpus/collect-already-done.ts` (from server/). 22 decisions.

| run | decision | reason |
|---|---|---|
| 2026-11-08T22-23-29-893Z-eejxrr | 2 job start(s): alreadyDoneEvidence, 1 check run(s) saved | no job ended already done (outcomes approved/none) and its diagnosis.md does not settle whether the check was evaluated and refused; the saved data does not record a refusal |
| 2026-11-09T00-10-08-343Z-z3fndd | 3 job start(s): alreadyDoneEvidence, 2 check run(s) saved | no job ended already done (outcomes approved/stuck) and its diagnosis.md does not settle whether the check was evaluated and refused; the saved data does not record a refusal |
| 2026-11-09T01-05-07-306Z-nsusu1 | 2 job start(s): alreadyDoneEvidence, 1 check run(s) saved | no job ended already done (outcomes approved/stuck) and its diagnosis.md does not settle whether the check was evaluated and refused; the saved data does not record a refusal |
| 2026-11-09T03-04-11-833Z-6elirq | 2 job start(s): alreadyDoneEvidence, 1 check run(s) saved | no job ended already done (outcomes approved/none) and its diagnosis.md does not settle whether the check was evaluated and refused; the saved data does not record a refusal |
| 2026-11-09T09-27-37-643Z-5qru72 | 2 job start(s): alreadyDoneEvidence, 1 check run(s) saved | no job ended already done (outcomes approved/stuck) and its diagnosis.md does not settle whether the check was evaluated and refused; the saved data does not record a refusal |
| 2026-11-09T10-26-08-252Z-gyltly | 2 job start(s): alreadyDoneEvidence, 1 check run(s) saved | no job ended already done (outcomes approved/none) and its diagnosis.md does not settle whether the check was evaluated and refused; the saved data does not record a refusal |
| 2026-11-09T20-40-12-856Z-44zbdm | 2 job start(s): alreadyDoneEvidence, 1 check run(s) saved | no job ended already done (outcomes approved/none) and its diagnosis.md does not settle whether the check was evaluated and refused; the saved data does not record a refusal |
| 2026-11-09T23-20-02-277Z-9nwcru | 2 job start(s): alreadyDoneEvidence, 1 check run(s) saved | no job ended already done (outcomes approved/none) and its diagnosis.md does not settle whether the check was evaluated and refused; the saved data does not record a refusal |
| 2026-11-10T00-35-31-021Z-82swzo | 2 job start(s): alreadyDoneEvidence, 1 check run(s) saved | no job ended already done (outcomes approved/none) and its diagnosis.md does not settle whether the check was evaluated and refused; the saved data does not record a refusal |
| 2026-11-10T09-15-42-004Z-3eoj75 | 2 job start(s): alreadyDoneEvidence, 1 check run(s) saved | no job ended already done (outcomes approved/stuck) and its diagnosis.md does not settle whether the check was evaluated and refused; the saved data does not record a refusal |
| 2026-11-10T09-50-36-124Z-q4z53o | 2 job start(s): alreadyDoneEvidence, 1 check run(s) saved | no job ended already done (outcomes approved/none) and its diagnosis.md does not settle whether the check was evaluated and refused; the saved data does not record a refusal |
| 2026-11-10T21-30-44-813Z-yuiirl | 2 job start(s): alreadyDoneEvidence, 1 check run(s) saved | no job ended already done (outcomes approved/stuck) and no diagnosis.md does not settle whether the check was evaluated and refused; the saved data does not record a refusal |
| 2026-11-10T21-57-38-393Z-3lrcym | 2 job start(s): alreadyDoneEvidence, 1 check run(s) saved | no job ended already done (outcomes approved/none) and its diagnosis.md does not settle whether the check was evaluated and refused; the saved data does not record a refusal |
| 2026-11-11T00-26-16-109Z-ipthuz | 2 job start(s): alreadyDoneEvidence, 1 check run(s) saved | no job ended already done (outcomes approved/none) and its diagnosis.md does not settle whether the check was evaluated and refused; the saved data does not record a refusal |
| 2026-11-11T08-48-27-072Z-zuagv3 | 2 job start(s): alreadyDoneEvidence, 1 check run(s) saved | no job ended already done (outcomes approved/none) and its diagnosis.md does not settle whether the check was evaluated and refused; the saved data does not record a refusal |
| 2026-11-11T19-07-04-960Z-rr9vcm | 4 job start(s): alreadyDoneEvidence, 3 check run(s) saved | no job ended already done (outcomes approved/none) and its diagnosis.md does not settle whether the check was evaluated and refused; the saved data does not record a refusal |
| 2026-11-11T22-05-13-161Z-v8tuaq | 4 job start(s): alreadyDoneEvidence, 4 check run(s) saved | no job ended already done (outcomes approved) and no diagnosis.md does not settle whether the check was evaluated and refused; the saved data does not record a refusal |
| 2026-11-11T23-41-14-309Z-7ucvha | 2 job start(s): alreadyDoneEvidence, 1 check run(s) saved | no job ended already done (outcomes approved/none) and its diagnosis.md does not settle whether the check was evaluated and refused; the saved data does not record a refusal |
| 2026-11-12T08-02-22-353Z-vs5mqp | 2 job start(s): alreadyDoneEvidence, 1 check run(s) saved | no job ended already done (outcomes approved/none) and its diagnosis.md does not settle whether the check was evaluated and refused; the saved data does not record a refusal |
| 2026-11-12T12-36-19-678Z-572c8x | 2 job start(s): alreadyDoneEvidence, 1 check run(s) saved | no job ended already done (outcomes approved/stuck) and its diagnosis.md does not settle whether the check was evaluated and refused; the saved data does not record a refusal |
| 2026-11-12T20-02-04-832Z-wjb23c | 1 job start(s): alreadyDoneEvidence (a base_check_run is saved), 0 check run(s) saved | no job ended already done (outcomes none) and no diagnosis.md does not settle whether the check was evaluated and refused; the saved data does not record a refusal |
| (all runs) | first-plan base-check refusal (FR220 2: a planned check that already passes on the project's commit turns the plan down) | baseGate in server/src/jobs/featurePlan.ts is not exported and runs the real feature checks on a worktree; only the reason text (alreadyPassesReason) is a pure function, and server source may not change in M63zzzzy |

## Plan and split acceptance decisions left out

Written by `bun fixtures/gate-corpus/collect-plan.ts` (from server/). 118 decisions.

| run | decision | reason |
|---|---|---|
| 2026-11-07T14-58-24-832Z-h0kv01 | job e2738316 plan 1 (saved invalid; replays rejected) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-08T08-00-05-876Z-w2iwb1 | job 92eec110 split 1 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-08T08-00-05-876Z-w2iwb1 | job 92eec110 split 2 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-08T22-23-29-893Z-eejxrr | job 20ac251e split 1 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-08T22-23-29-893Z-eejxrr | job 20ac251e split 2 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-08T22-53-22-143Z-webw58 | job 38c43666 split 1 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-08T22-53-22-143Z-webw58 | job 38c43666 split 2 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-09T00-10-08-343Z-z3fndd | job 8197af01 plan 1 (saved invalid; replays rejected) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-09T02-15-53-178Z-3xz2oe | job 4f8ed6f5 split 1 (saved invalid; replays rejected) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-09T17-29-38-313Z-faso38 | job 3fd82fa7 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-09T17-29-38-313Z-faso38 | job 3fd82fa7 split 1 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-09T17-29-38-313Z-faso38 | job 3fd82fa7 split 2 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-09T18-33-53-308Z-tbjuyo | job ab1b6ec1 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-09T19-44-39-431Z-rbu9pd | job 30a7f91b plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-09T19-44-39-431Z-rbu9pd | job 30a7f91b split 1 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-09T19-44-39-431Z-rbu9pd | job 30a7f91b split 2 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-09T20-40-12-856Z-44zbdm | job 4b3f4261 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-09T20-40-12-856Z-44zbdm | job eaf552a4 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-09T21-48-31-247Z-c0sinu | job 93fdfa37 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-09T21-48-31-247Z-c0sinu | job 93fdfa37 split 1 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-09T21-48-31-247Z-c0sinu | job 93fdfa37 split 2 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-09T23-20-02-277Z-9nwcru | job 6ad305b1 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-09T23-20-02-277Z-9nwcru | job 6ad305b1 split 1 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-09T23-20-02-277Z-9nwcru | job 6ad305b1 split 2 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-09T23-20-02-277Z-9nwcru | job 89cb680a plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-10T00-35-31-021Z-82swzo | job 88393fd8 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-10T00-35-31-021Z-82swzo | job b554f8ee plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-10T01-21-09-928Z-6n0h3r | job 920d06e4 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-10T01-21-09-928Z-6n0h3r | job 920d06e4 split 1 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-10T01-21-09-928Z-6n0h3r | job 920d06e4 split 2 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-10T02-21-40-896Z-i35hy6 | job 16812996 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-10T02-21-40-896Z-i35hy6 | job 16812996 split 1 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-10T02-21-40-896Z-i35hy6 | job 16812996 split 2 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-10T03-08-17-369Z-nclx53 | job 11d616ef plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-10T03-08-17-369Z-nclx53 | job 11d616ef split 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-10T03-49-27-072Z-vzcoje | job 85a2fabe plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-10T07-02-53-766Z-j39xin | job e090e5e9 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-10T07-02-53-766Z-j39xin | job e090e5e9 split 1 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-10T07-02-53-766Z-j39xin | job e090e5e9 split 2 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-10T07-48-47-032Z-7j7v7s | job 346442f3 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-10T09-15-42-004Z-3eoj75 | job 253197be plan 1 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-10T09-15-42-004Z-3eoj75 | job 253197be plan 2 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-10T09-15-42-004Z-3eoj75 | job 253197be plan 3 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-10T09-15-42-004Z-3eoj75 | job a8596e68 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-10T09-50-36-124Z-q4z53o | job 0005d750 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-10T09-50-36-124Z-q4z53o | job ffb8f642 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-10T10-31-13-818Z-9hursh | job f88d18c6 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-10T21-57-38-393Z-3lrcym | job 0255bb28 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-10T21-57-38-393Z-3lrcym | job 0255bb28 split 1 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-10T21-57-38-393Z-3lrcym | job 0255bb28 split 2 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-10T21-57-38-393Z-3lrcym | job f128be5b plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-10T22-54-57-027Z-xpsbb1 | job 920e21e8 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-10T22-54-57-027Z-xpsbb1 | job 920e21e8 split 1 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-10T22-54-57-027Z-xpsbb1 | job 920e21e8 split 2 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T00-26-16-109Z-ipthuz | job 962ab0f9 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T00-26-16-109Z-ipthuz | job 962ab0f9 split 1 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T00-26-16-109Z-ipthuz | job 962ab0f9 split 2 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T00-26-16-109Z-ipthuz | job 9cac240a plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T03-20-52-773Z-66jqk4 | job f85b01c3 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T03-20-52-773Z-66jqk4 | job f85b01c3 split 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T07-47-25-097Z-c5c5u1 | job a25adaaa plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T08-06-04-160Z-dv17lz | job 7b19b353 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T08-06-04-160Z-dv17lz | job 7b19b353 split 1 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T08-06-04-160Z-dv17lz | job 7b19b353 split 2 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T08-48-27-072Z-zuagv3 | job 49a94db8 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T08-48-27-072Z-zuagv3 | job 49a94db8 split 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T08-48-27-072Z-zuagv3 | job 9542ee89 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T10-38-00-935Z-t3w504 | job 1c44f603 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T10-38-00-935Z-t3w504 | job 1c44f603 split 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T12-22-07-557Z-r61via | job 1c44f603 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T12-22-07-557Z-r61via | job 1c44f603 split 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T16-45-52-018Z-88akbb | job 2c0c29e2 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T16-45-52-018Z-88akbb | job 2c0c29e2 split 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 1db307f8 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 1db307f8 split 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 7963075c plan 1 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 7963075c plan 2 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 8a7fb6a9 plan 1 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 8a7fb6a9 plan 2 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T19-07-04-960Z-rr9vcm | job db6d1baf plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T21-18-17-225Z-ac098s | job 27d00832 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T21-18-17-225Z-ac098s | job 27d00832 split 1 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T21-18-17-225Z-ac098s | job 27d00832 split 2 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T22-05-13-161Z-v8tuaq | job 37ee6953 plan 1 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job 37ee6953 plan 2 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job 37ee6953 split 1 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job 37ee6953 split 2 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job 7c22cb48 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job cb130003 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job eda4c99f plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and the run has no diagnosis.md |
| 2026-11-11T23-41-14-309Z-7ucvha | job da59b177 plan 1 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T23-41-14-309Z-7ucvha | job da59b177 plan 2 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T23-41-14-309Z-7ucvha | job eefe21e4 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T23-41-14-309Z-7ucvha | job eefe21e4 split 1 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-11T23-41-14-309Z-7ucvha | job eefe21e4 split 2 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-12T01-58-38-164Z-twm6jh | job aaba10c9 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-12T01-58-38-164Z-twm6jh | job aaba10c9 split 1 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-12T01-58-38-164Z-twm6jh | job aaba10c9 split 2 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-12T03-16-36-176Z-cm9zin | job aaba10c9 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-12T03-16-36-176Z-cm9zin | job aaba10c9 split 1 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-12T03-16-36-176Z-cm9zin | job aaba10c9 split 2 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-12T03-16-36-176Z-cm9zin | job aaba10c9 split 3 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-12T03-16-36-176Z-cm9zin | job aaba10c9 split 4 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-12T08-02-22-353Z-vs5mqp | job 373d08a4 plan 1 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-12T08-02-22-353Z-vs5mqp | job 373d08a4 plan 2 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-12T08-02-22-353Z-vs5mqp | job 78026487 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-12T12-36-19-678Z-572c8x | job 9b33a055 plan 1 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-12T12-36-19-678Z-572c8x | job 9b33a055 plan 2 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-12T12-36-19-678Z-572c8x | job 9b33a055 plan 3 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-12T15-25-06-342Z-ihrhde | job 933708ab plan 1 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-12T15-25-06-342Z-ihrhde | job 933708ab plan 2 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-12T15-25-06-342Z-ihrhde | job 933708ab plan 3 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-12T15-25-06-342Z-ihrhde | job 933708ab split 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-12T18-42-25-658Z-7ffwv2 | job 87718d9f plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-12T18-42-25-658Z-7ffwv2 | job c853b1f7 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and its diagnosis.md does not settle it |
| 2026-11-12T20-02-04-832Z-wjb23c | job b0f9f5a3 plan 1 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and the run has no diagnosis.md |
| 2026-11-12T20-02-04-832Z-wjb23c | job b0f9f5a3 split 1 (saved invalid; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and the run has no diagnosis.md |
| 2026-11-12T20-02-04-832Z-wjb23c | job b0f9f5a3 split 2 (saved ok; replays context incomplete) | unlabelled: not on plan-replies/accepted.json and the run has no diagnosis.md |
