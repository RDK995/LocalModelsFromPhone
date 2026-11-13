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

## Feature plan, checks and checks fix-up decisions left out

Written by `bun fixtures/gate-corpus/collect-feature.ts` (from server/). 183 decisions.

| run | decision | reason |
|---|---|---|
| 2026-11-06T15-22-31-796Z-a5dmro | feature db893b7a checks attempt 1 accepted at 2026-11-06T14:51:03.441Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the answer was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-06T15-22-31-796Z-a5dmro | feature db893b7a plan accepted (job_list at 2026-11-06T14:48:30.326Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-06T21-31-36-405Z-lk68ew | feature 79478229 checks attempt 1 turned down at 2026-11-06T21:10:53.961Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the answer was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-06T21-31-36-405Z-lk68ew | feature 79478229 checks attempt 2 accepted at 2026-11-06T21:14:08.407Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the answer was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-06T21-31-36-405Z-lk68ew | feature 79478229 plan accepted (job_list at 2026-11-06T21:07:17.709Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T14-14-05-354Z-25uzzn | feature 6ed38d9e checks attempt 1 accepted at 2026-11-07T14:21:27.799Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the answer was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T14-14-05-354Z-25uzzn | feature 6ed38d9e plan accepted (job_list at 2026-11-07T14:18:55.435Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T14-58-24-832Z-h0kv01 | feature 95d502f3 checks attempt 1 accepted at 2026-11-07T15:06:46.113Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the answer was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T14-58-24-832Z-h0kv01 | feature 95d502f3 plan accepted (job_list at 2026-11-07T15:02:56.232Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T18-03-48-040Z-ye4s3b | feature da922d5b checks attempt 1 turned down at 2026-11-07T18:11:43.596Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the answer was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T18-03-48-040Z-ye4s3b | feature da922d5b checks attempt 2 accepted at 2026-11-07T18:14:02.343Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the answer was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T18-03-48-040Z-ye4s3b | feature da922d5b plan accepted (job_list at 2026-11-07T18:08:37.172Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T19-36-53-905Z-0yexq1 | feature d6385b59 checks attempt 1 accepted at 2026-11-07T19:44:52.294Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the answer was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T19-36-53-905Z-0yexq1 | feature d6385b59 plan accepted (job_list at 2026-11-07T19:41:24.672Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T20-44-47-033Z-1ouptl | feature 9c1d0154 checks attempt 1 accepted at 2026-11-07T20:52:00.024Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the answer was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T20-44-47-033Z-1ouptl | feature 9c1d0154 plan accepted (job_list at 2026-11-07T20:49:24.691Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T21-17-04-272Z-vjzpxi | feature a50e90aa checks attempt 1 accepted at 2026-11-07T21:25:24.314Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the answer was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T21-17-04-272Z-vjzpxi | feature a50e90aa plan accepted (job_list at 2026-11-07T21:21:22.545Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T21-49-11-479Z-fi9mfd | feature 18bc7a46 checks attempt 1 accepted at 2026-11-07T21:58:00.628Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the answer was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T21-49-11-479Z-fi9mfd | feature 18bc7a46 plan accepted (job_list at 2026-11-07T21:54:32.437Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T00-02-22-848Z-yqctm8 | feature f5e285bc checks attempt 1 accepted at 2026-11-08T00:10:30.602Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the answer was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T00-02-22-848Z-yqctm8 | feature f5e285bc plan accepted (job_list at 2026-11-08T00:07:24.212Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T00-54-34-640Z-2n0rkt | feature df22d625 checks attempt 1 accepted at 2026-11-08T01:06:49.797Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the answer was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T00-54-34-640Z-2n0rkt | feature df22d625 plan accepted (job_list at 2026-11-08T01:01:46.879Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T02-16-06-446Z-xf39d4 | feature d02d5920 checks attempt 1 accepted at 2026-11-08T02:23:45.933Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the answer was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T02-16-06-446Z-xf39d4 | feature d02d5920 plan accepted (job_list at 2026-11-08T02:21:08.768Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T03-38-33-579Z-9omrmd | feature 0d4d6c33 checks attempt 1 accepted at 2026-11-08T03:46:02.376Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the answer was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T03-38-33-579Z-9omrmd | feature 0d4d6c33 plan accepted (job_list at 2026-11-08T03:42:33.073Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T04-42-14-864Z-yflmjz | feature ed58c96b checks attempt 1 accepted at 2026-11-08T04:49:55.093Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the answer was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T04-42-14-864Z-yflmjz | feature ed58c96b plan accepted (job_list at 2026-11-08T04:47:06.563Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T05-45-48-220Z-rnnozp | feature 9e5f2feb checks attempt 1 accepted at 2026-11-08T05:53:47.051Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the answer was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T05-45-48-220Z-rnnozp | feature 9e5f2feb plan accepted (job_list at 2026-11-08T05:50:32.237Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T07-38-26-452Z-z6mkfx | feature 901bd2be checks attempt 1 turned down at 2026-11-08T07:46:03.393Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the answer was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T07-38-26-452Z-z6mkfx | feature 901bd2be checks attempt 2 accepted at 2026-11-08T07:48:39.213Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the answer was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T07-38-26-452Z-z6mkfx | feature 901bd2be plan accepted (job_list at 2026-11-08T07:43:33.197Z) | unlabelled: the diagnosis says the feature part "went through cleanly" (a statement about the run's steps), but jobs 2 and 3 of the plan write into the harness's features/ folder, which current code turns down (FR215) and a later diagnosis (g48dmq) says the plan step must; so "accepted" is not settled today |
| 2026-11-08T08-00-05-876Z-w2iwb1 | feature eab60710 checks attempt 1 accepted at 2026-11-08T08:06:33.542Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the answer was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T08-00-05-876Z-w2iwb1 | feature eab60710 plan accepted (job_list at 2026-11-08T08:03:45.742Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T09-05-02-457Z-0rzj0n | feature c5859bd9 checks attempt 1 turned down at 2026-11-08T09:11:43.107Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the answer was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T09-05-02-457Z-0rzj0n | feature c5859bd9 checks attempt 2 accepted at 2026-11-08T09:14:18.897Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the answer was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T09-05-02-457Z-0rzj0n | feature c5859bd9 plan accepted (job_list at 2026-11-08T09:09:10.730Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T22-23-29-893Z-eejxrr | feature cd03ef65 checks attempt 1 turned down at 2026-11-08T22:34:32.602Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: the feature checks do not fit the scenario form: Scenario "Submitting displays a confirmat) |
| 2026-11-08T22-23-29-893Z-eejxrr | feature cd03ef65 checks attempt 2 accepted at 2026-11-08T22:37:26.678Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T22-23-29-893Z-eejxrr | feature cd03ef65 plan accepted (job_list at 2026-11-08T22:28:55.195Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T22-53-22-143Z-webw58 | feature 6c3fc006 checks attempt 1 turned down at 2026-11-08T23:03:08.473Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: the feature checks do not fit the scenario form: Scenario "Submitting a value shows a conf) |
| 2026-11-08T22-53-22-143Z-webw58 | feature 6c3fc006 checks attempt 2 turned down at 2026-11-08T23:06:05.598Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: the feature checks do not fit the scenario form: Scenario "Submitting a value shows the co) |
| 2026-11-08T22-53-22-143Z-webw58 | feature 6c3fc006 checks attempt 3 accepted at 2026-11-08T23:09:12.338Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T22-53-22-143Z-webw58 | feature 6c3fc006 plan accepted (job_list at 2026-11-08T22:57:50.217Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T23-43-21-112Z-g6w57k | feature c6aae87f checks attempt 1 accepted at 2026-11-08T23:55:47.124Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T23-43-21-112Z-g6w57k | feature c6aae87f plan accepted (job_list at 2026-11-08T23:48:15.892Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T00-10-08-343Z-z3fndd | feature b06d65bb checks attempt 1 accepted at 2026-11-09T00:18:12.555Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T00-10-08-343Z-z3fndd | feature b06d65bb plan accepted (job_list at 2026-11-09T00:13:41.774Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T01-05-07-306Z-nsusu1 | feature 6f775111 checks attempt 1 turned down at 2026-11-09T01:12:57.519Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: the feature checks do not fit the scenario form: Scenario "Cucumber feature file and Playw) |
| 2026-11-09T01-05-07-306Z-nsusu1 | feature 6f775111 checks attempt 2 accepted at 2026-11-09T01:16:21.414Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T01-05-07-306Z-nsusu1 | feature 6f775111 plan accepted (job_list at 2026-11-09T01:09:39.429Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T01-27-32-233Z-1oypql | feature 4bd54300 checks attempt 1 accepted at 2026-11-09T01:43:19.780Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T01-27-32-233Z-1oypql | feature 4bd54300 plan accepted (job_list at 2026-11-09T01:32:17.294Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T02-15-53-178Z-3xz2oe | feature 12f27867 checks attempt 1 accepted at 2026-11-09T02:26:58.792Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T02-15-53-178Z-3xz2oe | feature 12f27867 plan accepted (job_list at 2026-11-09T02:20:37.720Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T03-04-11-833Z-6elirq | feature 3f76c5fa checks attempt 1 accepted at 2026-11-09T03:14:05.602Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T03-04-11-833Z-6elirq | feature 3f76c5fa plan accepted (job_list at 2026-11-09T03:07:44.206Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T09-27-37-643Z-5qru72 | feature fed6e1d9 checks attempt 1 turned down at 2026-11-09T09:39:38.516Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: job 3 has 3 feature checks, more than 2) |
| 2026-11-09T09-27-37-643Z-5qru72 | feature fed6e1d9 checks attempt 2 accepted at 2026-11-09T09:43:59.960Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T09-27-37-643Z-5qru72 | feature fed6e1d9 plan accepted (job_list at 2026-11-09T09:35:13.156Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T10-26-08-252Z-gyltly | feature c2f59823 checks attempt 1 accepted at 2026-11-09T10:34:51.488Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T10-26-08-252Z-gyltly | feature c2f59823 plan accepted (job_list at 2026-11-09T10:29:45.158Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T10-53-16-590Z-el70k7 | feature 997281f0 checks attempt 1 turned down at 2026-11-09T11:05:07.902Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: job 2 has 3 feature checks, more than 2) |
| 2026-11-09T10-53-16-590Z-el70k7 | feature 997281f0 checks attempt 2 accepted at 2026-11-09T11:10:51.084Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T10-53-16-590Z-el70k7 | feature 997281f0 plan accepted (job_list at 2026-11-09T10:58:01.672Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T11-43-15-317Z-eufiln | feature 8da3f7a2 checks attempt 1 accepted at 2026-11-09T11:52:48.894Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T11-43-15-317Z-eufiln | feature 8da3f7a2 plan accepted (job_list at 2026-11-09T11:47:48.446Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T17-29-38-313Z-faso38 | feature 2a14a089 checks attempt 1 accepted at 2026-11-09T17:44:27.658Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T17-29-38-313Z-faso38 | feature 2a14a089 plan accepted (job_list at 2026-11-09T17:34:24.190Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T18-33-53-308Z-tbjuyo | feature a454019d checks attempt 1 turned down at 2026-11-09T18:46:48.140Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: the feature checks do not fit the scenario form: Scenario "Cucumber feature and step files) |
| 2026-11-09T18-33-53-308Z-tbjuyo | feature a454019d checks attempt 2 accepted at 2026-11-09T18:50:08.169Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T18-33-53-308Z-tbjuyo | feature a454019d plan accepted (job_list at 2026-11-09T18:39:27.574Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T19-44-39-431Z-rbu9pd | feature 53b09008 checks attempt 1 accepted at 2026-11-09T19:53:38.691Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T19-44-39-431Z-rbu9pd | feature 53b09008 plan accepted (job_list at 2026-11-09T19:49:08.061Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T20-40-12-856Z-44zbdm | feature b8f3a95e checks attempt 1 accepted at 2026-11-09T20:47:37.960Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T20-40-12-856Z-44zbdm | feature b8f3a95e plan accepted (job_list at 2026-11-09T20:43:29.312Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T21-48-31-247Z-c0sinu | feature ce2326ac checks attempt 1 turned down at 2026-11-09T21:56:33.472Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: the feature checks do not fit the scenario form: Scenario "Cucumber feature file contains ) |
| 2026-11-09T21-48-31-247Z-c0sinu | feature ce2326ac checks attempt 2 accepted at 2026-11-09T22:04:19.770Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T21-48-31-247Z-c0sinu | feature ce2326ac plan accepted (job_list at 2026-11-09T21:52:55.225Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T23-20-02-277Z-9nwcru | feature a6ca9e71 checks attempt 1 accepted at 2026-11-09T23:28:35.831Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T23-20-02-277Z-9nwcru | feature a6ca9e71 plan accepted (job_list at 2026-11-09T23:24:44.461Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T00-35-31-021Z-82swzo | feature 4760ef59 checks attempt 1 accepted at 2026-11-10T00:49:19.309Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T00-35-31-021Z-82swzo | feature 4760ef59 plan accepted (job_list at 2026-11-10T00:41:17.190Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T01-21-09-928Z-6n0h3r | feature a91ea446 checks attempt 1 turned down at 2026-11-10T01:33:27.803Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: the feature checks do not fit the scenario form: Scenario "Cucumber feature file defines t) |
| 2026-11-10T01-21-09-928Z-6n0h3r | feature a91ea446 checks attempt 2 accepted at 2026-11-10T01:40:04.709Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T01-21-09-928Z-6n0h3r | feature a91ea446 plan accepted (job_list at 2026-11-10T01:26:31.419Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T02-21-40-896Z-i35hy6 | feature efc6b8c4 checks attempt 1 accepted at 2026-11-10T02:32:00.080Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T02-21-40-896Z-i35hy6 | feature efc6b8c4 plan accepted (job_list at 2026-11-10T02:25:43.431Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T03-08-17-369Z-nclx53 | feature 50374324 checks attempt 1 accepted at 2026-11-10T03:16:10.747Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T03-08-17-369Z-nclx53 | feature 50374324 plan accepted (job_list at 2026-11-10T03:12:45.453Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T03-49-27-072Z-vzcoje | feature 5bd2ad88 checks attempt 1 accepted at 2026-11-10T04:01:11.713Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T03-49-27-072Z-vzcoje | feature 5bd2ad88 plan accepted (job_list at 2026-11-10T03:53:42.059Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T07-02-53-766Z-j39xin | feature 96185699 checks attempt 1 accepted at 2026-11-10T07:16:38.542Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T07-02-53-766Z-j39xin | feature 96185699 plan accepted (job_list at 2026-11-10T07:07:17.556Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T07-48-47-032Z-7j7v7s | feature 1e1ac7a7 checks attempt 1 accepted at 2026-11-10T07:59:09.293Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T07-48-47-032Z-7j7v7s | feature 1e1ac7a7 plan accepted (job_list at 2026-11-10T07:52:36.240Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T09-15-42-004Z-3eoj75 | feature 69dcfcbe checks attempt 1 accepted at 2026-11-10T09:28:23.356Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T09-15-42-004Z-3eoj75 | feature 69dcfcbe plan accepted (job_list at 2026-11-10T09:21:14.500Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T09-50-36-124Z-q4z53o | feature d8022f0c checks attempt 1 accepted at 2026-11-10T10:02:36.893Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T09-50-36-124Z-q4z53o | feature d8022f0c plan accepted (job_list at 2026-11-10T09:54:51.220Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T10-31-13-818Z-9hursh | feature 58f011b2 checks attempt 1 accepted at 2026-11-10T10:40:08.905Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T10-31-13-818Z-9hursh | feature 58f011b2 plan accepted (job_list at 2026-11-10T10:35:44.445Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T16-56-56-580Z-6dqbvh | feature 58f011b2 checks attempt 1 accepted at 2026-11-10T10:40:08.905Z | same decision as run 2026-11-10T10-31-13-818Z-9hursh (the feature record was carried into this resumed run) |
| 2026-11-10T16-56-56-580Z-6dqbvh | feature 58f011b2 plan accepted (job_list at 2026-11-10T10:35:44.445Z) | same decision as run 2026-11-10T10-31-13-818Z-9hursh (the feature record was carried into this resumed run) |
| 2026-11-10T20-36-09-686Z-62e7n2 | feature 58f011b2 checks attempt 1 accepted at 2026-11-10T10:40:08.905Z | same decision as run 2026-11-10T10-31-13-818Z-9hursh (the feature record was carried into this resumed run) |
| 2026-11-10T20-36-09-686Z-62e7n2 | feature 58f011b2 plan accepted (job_list at 2026-11-10T10:35:44.445Z) | same decision as run 2026-11-10T10-31-13-818Z-9hursh (the feature record was carried into this resumed run) |
| 2026-11-10T21-30-44-813Z-yuiirl | feature 58f011b2 checks attempt 1 accepted at 2026-11-10T10:40:08.905Z | same decision as run 2026-11-10T10-31-13-818Z-9hursh (the feature record was carried into this resumed run) |
| 2026-11-10T21-30-44-813Z-yuiirl | feature 58f011b2 plan accepted (job_list at 2026-11-10T10:35:44.445Z) | same decision as run 2026-11-10T10-31-13-818Z-9hursh (the feature record was carried into this resumed run) |
| 2026-11-10T21-57-38-393Z-3lrcym | feature 5be448b6 checks attempt 1 accepted at 2026-11-10T22:10:19.257Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T21-57-38-393Z-3lrcym | feature 5be448b6 plan accepted (job_list at 2026-11-10T22:03:00.865Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T22-54-57-027Z-xpsbb1 | feature ac4bd2aa checks attempt 1 accepted at 2026-11-10T23:02:58.955Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T22-54-57-027Z-xpsbb1 | feature ac4bd2aa plan accepted (job_list at 2026-11-10T22:58:49.412Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T00-26-16-109Z-ipthuz | feature 568aafd1 checks attempt 1 turned down at 2026-11-11T00:40:10.798Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: the feature checks do not fit the scenario form: Scenario "Cucumber feature file defines a) |
| 2026-11-11T00-26-16-109Z-ipthuz | feature 568aafd1 checks attempt 2 accepted at 2026-11-11T00:44:54.434Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T00-26-16-109Z-ipthuz | feature 568aafd1 plan accepted (job_list at 2026-11-11T00:31:01.013Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T03-20-52-773Z-66jqk4 | feature c9f2b81e checks attempt 1 accepted at 2026-11-11T03:30:33.926Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T07-47-25-097Z-c5c5u1 | feature 687feb93 checks attempt 1 accepted at 2026-11-11T07:58:51.104Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T07-47-25-097Z-c5c5u1 | feature 687feb93 plan accepted (job_list at 2026-11-11T07:52:14.976Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T08-06-04-160Z-dv17lz | feature 59f6167a checks attempt 1 accepted at 2026-11-11T08:19:13.945Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T08-06-04-160Z-dv17lz | feature 59f6167a plan accepted (job_list at 2026-11-11T08:11:39.333Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T08-48-27-072Z-zuagv3 | feature 91e245eb checks attempt 1 accepted at 2026-11-11T08:58:34.092Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T08-48-27-072Z-zuagv3 | feature 91e245eb plan accepted (job_list at 2026-11-11T08:54:22.956Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T10-38-00-935Z-t3w504 | feature 2c376449 checks attempt 1 turned down at 2026-11-11T10:49:46.308Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: the feature checks do not fit the scenario form: Scenario "Feature file and step definitio) |
| 2026-11-11T10-38-00-935Z-t3w504 | feature 2c376449 checks attempt 2 accepted at 2026-11-11T10:53:47.889Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T10-38-00-935Z-t3w504 | feature 2c376449 plan accepted (job_list at 2026-11-11T10:43:42.646Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T12-22-07-557Z-r61via | feature 2c376449 checks attempt 1 turned down at 2026-11-11T10:49:46.308Z | same decision as run 2026-11-11T10-38-00-935Z-t3w504 (the feature record was carried into this resumed run) |
| 2026-11-11T12-22-07-557Z-r61via | feature 2c376449 checks attempt 2 accepted at 2026-11-11T10:53:47.889Z | same decision as run 2026-11-11T10-38-00-935Z-t3w504 (the feature record was carried into this resumed run) |
| 2026-11-11T12-22-07-557Z-r61via | feature 2c376449 plan accepted (job_list at 2026-11-11T10:43:42.646Z) | same decision as run 2026-11-11T10-38-00-935Z-t3w504 (the feature record was carried into this resumed run) |
| 2026-11-11T16-45-52-018Z-88akbb | feature 2f4a857b checks attempt 1 accepted at 2026-11-11T16:57:11.041Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T16-45-52-018Z-88akbb | feature 2f4a857b plan accepted (job_list at 2026-11-11T16:50:32.041Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | feature 8b08c006 checks attempt 1 accepted at 2026-11-11T19:26:47.604Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | feature 8b08c006 plan accepted (job_list at 2026-11-11T19:15:34.149Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T21-18-17-225Z-ac098s | feature 903f9e5f checks attempt 1 accepted at 2026-11-11T21:28:49.094Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T21-18-17-225Z-ac098s | feature 903f9e5f plan accepted (job_list at 2026-11-11T21:22:37.008Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T22-05-13-161Z-v8tuaq | feature af4847ca checks attempt 1 accepted at 2026-11-11T22:22:49.550Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | feature af4847ca plan accepted (job_list at 2026-11-11T22:12:11.864Z) | unlabelled: the run has no diagnosis.md |
| 2026-11-11T23-41-14-309Z-7ucvha | feature b029822d checks attempt 1 turned down at 2026-11-11T23:55:35.852Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: the feature checks do not fit the scenario form: Scenario "Count words in an empty string") |
| 2026-11-11T23-41-14-309Z-7ucvha | feature b029822d checks attempt 2 turned down at 2026-11-12T00:09:48.219Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: the feature checks do not fit the scenario form: Scenario "Count words in a string of spac) |
| 2026-11-11T23-41-14-309Z-7ucvha | feature b029822d checks attempt 3 turned down at 2026-11-12T00:22:49.178Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: the feature checks do not fit the scenario form: Scenario "Count words in an empty string") |
| 2026-11-11T23-41-14-309Z-7ucvha | feature b029822d fix-up attempt 1 turned down at 2026-11-12T00:30:22.176Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: the feature checks do not fit the scenario form: Scenario "verify feature file content", s) |
| 2026-11-11T23-41-14-309Z-7ucvha | feature b029822d fix-up attempt 2 accepted at 2026-11-12T00:39:06.213Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T23-41-14-309Z-7ucvha | feature b029822d plan accepted (job_list at 2026-11-11T23:46:56.180Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T01-58-38-164Z-twm6jh | feature fa854c19 checks attempt 1 turned down at 2026-11-12T02:07:27.109Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: the feature checks do not fit the scenario form: Scenario "Cucumber feature file contains ) |
| 2026-11-12T01-58-38-164Z-twm6jh | feature fa854c19 checks attempt 2 turned down at 2026-11-12T02:13:01.899Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: the feature checks do not fit the scenario form: Scenario "Cucumber finds the word-count f) |
| 2026-11-12T01-58-38-164Z-twm6jh | feature fa854c19 checks attempt 3 turned down at 2026-11-12T02:16:38.284Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: the feature checks do not fit the scenario form: Scenario "Feature file exists with Gherki) |
| 2026-11-12T01-58-38-164Z-twm6jh | feature fa854c19 fix-up attempt 1 turned down at 2026-11-12T02:22:42.615Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: the feature checks do not fit the scenario form: Scenario "Feature file defines the word-c) |
| 2026-11-12T01-58-38-164Z-twm6jh | feature fa854c19 fix-up attempt 2 accepted at 2026-11-12T02:28:38.371Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T01-58-38-164Z-twm6jh | feature fa854c19 plan accepted (job_list at 2026-11-12T02:03:05.731Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T03-16-36-176Z-cm9zin | feature fa854c19 checks attempt 1 turned down at 2026-11-12T02:07:27.109Z | same decision as run 2026-11-12T01-58-38-164Z-twm6jh (the feature record was carried into this resumed run) |
| 2026-11-12T03-16-36-176Z-cm9zin | feature fa854c19 checks attempt 2 turned down at 2026-11-12T02:13:01.899Z | same decision as run 2026-11-12T01-58-38-164Z-twm6jh (the feature record was carried into this resumed run) |
| 2026-11-12T03-16-36-176Z-cm9zin | feature fa854c19 checks attempt 3 turned down at 2026-11-12T02:16:38.284Z | same decision as run 2026-11-12T01-58-38-164Z-twm6jh (the feature record was carried into this resumed run) |
| 2026-11-12T03-16-36-176Z-cm9zin | feature fa854c19 fix-up attempt 1 turned down at 2026-11-12T02:22:42.615Z | same decision as run 2026-11-12T01-58-38-164Z-twm6jh (the feature record was carried into this resumed run) |
| 2026-11-12T03-16-36-176Z-cm9zin | feature fa854c19 fix-up attempt 2 accepted at 2026-11-12T02:28:38.371Z | same decision as run 2026-11-12T01-58-38-164Z-twm6jh (the feature record was carried into this resumed run) |
| 2026-11-12T03-16-36-176Z-cm9zin | feature fa854c19 plan accepted (job_list at 2026-11-12T02:03:05.731Z) | same decision as run 2026-11-12T01-58-38-164Z-twm6jh (the feature record was carried into this resumed run) |
| 2026-11-12T08-02-22-353Z-vs5mqp | feature 5b98e9d5 checks attempt 1 turned down at 2026-11-12T08:19:17.535Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: the feature checks do not fit the scenario form: Scenario "CLI word count output", step "W) |
| 2026-11-12T08-02-22-353Z-vs5mqp | feature 5b98e9d5 checks attempt 2 turned down at 2026-11-12T08:31:04.800Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: the feature checks do not fit the scenario form: Scenario "CLI word count output", step "W) |
| 2026-11-12T08-02-22-353Z-vs5mqp | feature 5b98e9d5 checks attempt 3 turned down at 2026-11-12T08:42:34.275Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: the feature checks do not fit the scenario form: Scenario "BDD tests implementation", step) |
| 2026-11-12T08-02-22-353Z-vs5mqp | feature 5b98e9d5 fix-up attempt 1 turned down at 2026-11-12T08:55:14.723Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: the feature checks do not fit the scenario form: Scenario "BDD test execution", step "When) |
| 2026-11-12T08-02-22-353Z-vs5mqp | feature 5b98e9d5 fix-up attempt 2 turned down at 2026-11-12T09:03:25.031Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: the feature checks do not fit the scenario form: Scenario "BDD test files existence", step) |
| 2026-11-12T08-02-22-353Z-vs5mqp | feature 5b98e9d5 fix-up attempt 3 accepted at 2026-11-12T09:11:39.886Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T08-02-22-353Z-vs5mqp | feature 5b98e9d5 plan accepted (job_list at 2026-11-12T08:07:01.393Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T11-29-24-017Z-g48dmq | feature a3e897fe checks attempt 1 turned down at 2026-11-12T11:39:34.664Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: the feature checks do not fit the scenario form: Scenario "wordCount returns 0 for empty i) |
| 2026-11-12T11-29-24-017Z-g48dmq | feature a3e897fe checks attempt 2 turned down at 2026-11-12T11:44:08.171Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: the feature checks do not fit the scenario form: Scenario "wordCount returns 0 for whitesp) |
| 2026-11-12T11-29-24-017Z-g48dmq | feature a3e897fe fix-up attempt 1 turned down at 2026-11-12T11:53:00.241Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: the feature checks do not fit the scenario form: Scenario "wordCount returns zero for an e) |
| 2026-11-12T12-36-19-678Z-572c8x | feature 39c9550e checks attempt 1 accepted at 2026-11-12T12:54:50.162Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T14-26-47-866Z-smr8pj | feature 1cbd9b74 checks attempt 1 turned down at 2026-11-12T14:46:47.571Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: the feature checks do not fit the scenario form: Scenario "End-to-end word count via CLI",) |
| 2026-11-12T14-26-47-866Z-smr8pj | feature 1cbd9b74 plan attempt 1 turned down at 2026-11-12T14:30:51.027Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: job 3 only adds tests for job 1's work; every job writes its own tests first, so fold thes) |
| 2026-11-12T15-25-06-342Z-ihrhde | feature 6f230ae8 checks attempt 1 accepted at 2026-11-12T15:47:27.270Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T15-25-06-342Z-ihrhde | feature 6f230ae8 plan attempt 1 turned down at 2026-11-12T15:31:39.535Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: job 2 asks for "features/word-count.feature", which is in the harness's own checks folder ) |
| 2026-11-12T17-49-02-346Z-kx2of4 | feature d1077059 checks attempt 1 turned down at 2026-11-12T18:05:11.355Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: the feature checks do not fit the scenario form: Scenario "CLI tool prints the word count ) |
| 2026-11-12T17-49-02-346Z-kx2of4 | feature d1077059 checks attempt 2 accepted at 2026-11-12T18:13:05.091Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T17-49-02-346Z-kx2of4 | feature d1077059 plan accepted (job_list at 2026-11-12T17:55:56.074Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T17-49-02-346Z-kx2of4 | feature d1077059 plan attempt 1 turned down at 2026-11-12T17:53:55.176Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: job 3 asks for "features/steps/word_count.steps.ts", which is in the harness's own checks ) |
| 2026-11-12T18-42-25-658Z-7ffwv2 | feature cadb3ce8 checks attempt 1 accepted at 2026-11-12T19:02:50.090Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T18-42-25-658Z-7ffwv2 | feature cadb3ce8 plan accepted (job_list at 2026-11-12T18:52:06.635Z) | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T18-42-25-658Z-7ffwv2 | feature cadb3ce8 plan attempt 1 turned down at 2026-11-12T18:49:09.138Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: job 2 asks for "features/word_count.feature", which is in the harness's own checks folder ) |
| 2026-11-12T20-02-04-832Z-wjb23c | feature 5c9a58a0 checks attempt 1 turned down at 2026-11-12T20:22:52.583Z | unlabelled: the run has no diagnosis.md (saved reason: the feature checks do not fit the scenario form: Scenario "Word count CLI prints correct c) |
| 2026-11-12T20-02-04-832Z-wjb23c | feature 5c9a58a0 checks attempt 2 accepted at 2026-11-12T20:39:20.239Z | unlabelled: the run has no diagnosis.md |
| 2026-11-12T20-02-04-832Z-wjb23c | feature 5c9a58a0 plan accepted (job_list at 2026-11-12T20:15:36.577Z) | unlabelled: the run has no diagnosis.md |
| 2026-11-12T20-02-04-832Z-wjb23c | feature 5c9a58a0 plan attempt 1 turned down at 2026-11-12T20:10:53.944Z | unlabelled: the run has no diagnosis.md (saved reason: job 2 asks for "features/word_count.feature", which is in the harness's own checks folder ) |
