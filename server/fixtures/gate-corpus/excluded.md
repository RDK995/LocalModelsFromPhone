# Gate corpus: red-stage decisions left out

Written by `bun fixtures/gate-corpus/collect.ts` (from server/). Each line is a red-stage decision in the saved runs that is not a case, with the reason. FR221: a decision whose right answer the evidence does not settle is listed here, never guessed.

169 decisions.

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

Written by `bun fixtures/gate-corpus/collect-plan.ts` (from server/). 131 decisions.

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
| 2026-11-10T16-56-56-580Z-6dqbvh | job f88d18c6 plan 1 (saved accepted) at 2026-11-10T10:41:36.627Z | same decision as 2026-11-10T10-31-13-818Z-9hursh__f88d18c6__plan-1 (the job file was carried into this resumed run) |
| 2026-11-10T16-56-56-580Z-6dqbvh | job f88d18c6 split 1 (saved invalid) at 2026-11-10T10:42:46.809Z | same decision as 2026-11-10T10-31-13-818Z-9hursh__f88d18c6__split-1 (the job file was carried into this resumed run) |
| 2026-11-10T16-56-56-580Z-6dqbvh | job f88d18c6 split 2 (saved invalid) at 2026-11-10T10:42:50.878Z | same decision as 2026-11-10T10-31-13-818Z-9hursh__f88d18c6__split-2 (the job file was carried into this resumed run) |
| 2026-11-10T16-56-56-580Z-6dqbvh | job f88d18c6 split 3 (saved invalid) at 2026-11-10T16:56:41.677Z | unlabelled: the run has no diagnosis.md |
| 2026-11-10T16-56-56-580Z-6dqbvh | job f88d18c6 split 4 (saved invalid) at 2026-11-10T16:56:52.412Z | unlabelled: the run has no diagnosis.md |
| 2026-11-10T20-36-09-686Z-62e7n2 | job f88d18c6 plan 1 (saved accepted) at 2026-11-10T10:41:36.627Z | same decision as 2026-11-10T10-31-13-818Z-9hursh__f88d18c6__plan-1 (the job file was carried into this resumed run) |
| 2026-11-10T20-36-09-686Z-62e7n2 | job f88d18c6 split 1 (saved invalid) at 2026-11-10T10:42:46.809Z | same decision as 2026-11-10T10-31-13-818Z-9hursh__f88d18c6__split-1 (the job file was carried into this resumed run) |
| 2026-11-10T20-36-09-686Z-62e7n2 | job f88d18c6 split 2 (saved invalid) at 2026-11-10T10:42:50.878Z | same decision as 2026-11-10T10-31-13-818Z-9hursh__f88d18c6__split-2 (the job file was carried into this resumed run) |
| 2026-11-10T20-36-09-686Z-62e7n2 | job f88d18c6 split 3 (saved invalid) at 2026-11-10T20:35:56.420Z | unlabelled: the run has no diagnosis.md |
| 2026-11-10T20-36-09-686Z-62e7n2 | job f88d18c6 split 4 (saved invalid) at 2026-11-10T20:36:04.768Z | unlabelled: the run has no diagnosis.md |
| 2026-11-10T21-30-44-813Z-yuiirl | job f88d18c6 plan 1 (saved accepted) at 2026-11-10T10:41:36.627Z | same decision as 2026-11-10T10-31-13-818Z-9hursh__f88d18c6__plan-1 (the job file was carried into this resumed run) |
| 2026-11-10T21-30-44-813Z-yuiirl | job f88d18c6 split 1 (saved invalid) at 2026-11-10T10:42:46.809Z | same decision as 2026-11-10T10-31-13-818Z-9hursh__f88d18c6__split-1 (the job file was carried into this resumed run) |
| 2026-11-10T21-30-44-813Z-yuiirl | job f88d18c6 split 2 (saved invalid) at 2026-11-10T10:42:50.878Z | same decision as 2026-11-10T10-31-13-818Z-9hursh__f88d18c6__split-2 (the job file was carried into this resumed run) |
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

## Scenario proposal and review verdict decisions left out

Written by `bun fixtures/gate-corpus/collect-scenarios.ts` (from server/). 736 decisions.

| run | decision | reason |
|---|---|---|
| 2026-11-06T15-22-31-796Z-a5dmro | job 291c76df proposal call 1 (saved accepted) at 2026-11-06T14:52:57.147Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-06T15-22-31-796Z-a5dmro | job 291c76df proposal call 2 (saved accepted) at 2026-11-06T14:54:10.253Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-06T15-22-31-796Z-a5dmro | job 291c76df proposal call 3 (saved accepted) at 2026-11-06T14:55:49.663Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-06T15-22-31-796Z-a5dmro | job 291c76df proposal call 4 (saved accepted) at 2026-11-06T14:57:22.498Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-06T15-22-31-796Z-a5dmro | job 291c76df proposal call 5 (saved accepted) at 2026-11-06T15:12:07.703Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-06T15-22-31-796Z-a5dmro | job 291c76df proposal call 6 (saved accepted) at 2026-11-06T15:13:37.344Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-06T15-22-31-796Z-a5dmro | job 291c76df proposal call 7 (saved accepted) at 2026-11-06T15:14:55.805Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-06T15-22-31-796Z-a5dmro | job 291c76df proposal call 8 (saved accepted) at 2026-11-06T15:16:15.497Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-06T15-22-31-796Z-a5dmro | job 291c76df scenario review 1 at 2026-11-06T14:53:34.623Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-06T15-22-31-796Z-a5dmro | job 291c76df scenario review 2 at 2026-11-06T14:55:15.698Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-06T15-22-31-796Z-a5dmro | job 291c76df scenario review 3 at 2026-11-06T14:56:44.690Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-06T15-22-31-796Z-a5dmro | job 291c76df scenario review 4 at 2026-11-06T14:57:54.982Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-06T15-22-31-796Z-a5dmro | job 291c76df scenario review 5 at 2026-11-06T15:12:56.285Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-06T15-22-31-796Z-a5dmro | job 291c76df scenario review 6 at 2026-11-06T15:14:13.797Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-06T15-22-31-796Z-a5dmro | job 291c76df scenario review 7 at 2026-11-06T15:15:31.328Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-06T15-22-31-796Z-a5dmro | job 291c76df scenario review 8 at 2026-11-06T15:17:07.596Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-06T21-31-36-405Z-lk68ew | job f80c1dc1 proposal call 1 (saved accepted) at 2026-11-06T21:15:41.476Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-06T21-31-36-405Z-lk68ew | job f80c1dc1 proposal call 2 (saved accepted) at 2026-11-06T21:23:13.571Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-06T21-31-36-405Z-lk68ew | job f80c1dc1 scenario review 1 at 2026-11-06T21:16:09.483Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-06T21-31-36-405Z-lk68ew | job f80c1dc1 scenario review 2 at 2026-11-06T21:23:37.922Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T14-14-05-354Z-25uzzn | job a90c3bc7 proposal call 1 (saved accepted) at 2026-11-07T14:22:52.019Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T14-14-05-354Z-25uzzn | job a90c3bc7 proposal call 2 (saved accepted) at 2026-11-07T14:24:17.158Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T14-14-05-354Z-25uzzn | job a90c3bc7 proposal call 3 (saved invalid) at 2026-11-07T14:25:23.762Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T14-14-05-354Z-25uzzn | job a90c3bc7 proposal call 4 (saved accepted) at 2026-11-07T14:25:43.005Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T14-14-05-354Z-25uzzn | job a90c3bc7 proposal call 5 (saved accepted) at 2026-11-07T14:26:56.948Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T14-14-05-354Z-25uzzn | job a90c3bc7 proposal call 6 (saved accepted) at 2026-11-07T14:28:06.047Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T14-14-05-354Z-25uzzn | job a90c3bc7 scenario review 1 at 2026-11-07T14:23:43.622Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T14-14-05-354Z-25uzzn | job a90c3bc7 scenario review 2 at 2026-11-07T14:24:46.900Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T14-14-05-354Z-25uzzn | job a90c3bc7 scenario review 3 at 2026-11-07T14:26:23.079Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T14-14-05-354Z-25uzzn | job a90c3bc7 scenario review 4 at 2026-11-07T14:27:29.305Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T14-14-05-354Z-25uzzn | job a90c3bc7 scenario review 5 at 2026-11-07T14:28:51.283Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T14-58-24-832Z-h0kv01 | job e2738316 proposal call 1 (saved accepted) at 2026-11-07T15:08:16.345Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T14-58-24-832Z-h0kv01 | job e2738316 proposal call 2 (saved accepted) at 2026-11-07T15:09:13.483Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T14-58-24-832Z-h0kv01 | job e2738316 proposal call 3 (saved accepted) at 2026-11-07T15:10:24.241Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T14-58-24-832Z-h0kv01 | job e2738316 proposal call 4 (saved accepted) at 2026-11-07T15:11:34.575Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T14-58-24-832Z-h0kv01 | job e2738316 proposal call 5 (saved accepted) at 2026-11-07T15:21:13.521Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T14-58-24-832Z-h0kv01 | job e2738316 scenario review 1 at 2026-11-07T15:08:45.407Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T14-58-24-832Z-h0kv01 | job e2738316 scenario review 2 at 2026-11-07T15:09:57.640Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T14-58-24-832Z-h0kv01 | job e2738316 scenario review 3 at 2026-11-07T15:11:08.577Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T14-58-24-832Z-h0kv01 | job e2738316 scenario review 4 at 2026-11-07T15:12:18.665Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T14-58-24-832Z-h0kv01 | job e2738316 scenario review 5 at 2026-11-07T15:21:40.810Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T18-03-48-040Z-ye4s3b | job 4a11af9c proposal call 1 (saved accepted) at 2026-11-07T18:15:14.704Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T18-03-48-040Z-ye4s3b | job 4a11af9c proposal call 2 (saved accepted) at 2026-11-07T18:16:49.752Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T18-03-48-040Z-ye4s3b | job 4a11af9c proposal call 3 (saved accepted) at 2026-11-07T18:18:00.171Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T18-03-48-040Z-ye4s3b | job 4a11af9c proposal call 4 (saved accepted) at 2026-11-07T18:19:41.285Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T18-03-48-040Z-ye4s3b | job 4a11af9c proposal call 5 (saved accepted) at 2026-11-07T18:30:14.122Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T18-03-48-040Z-ye4s3b | job 4a11af9c proposal call 6 (saved accepted) at 2026-11-07T18:31:37.380Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T18-03-48-040Z-ye4s3b | job 4a11af9c proposal call 7 (saved accepted) at 2026-11-07T18:32:47.844Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T18-03-48-040Z-ye4s3b | job 4a11af9c proposal call 8 (saved accepted) at 2026-11-07T18:34:14.663Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T18-03-48-040Z-ye4s3b | job 4a11af9c scenario review 1 at 2026-11-07T18:16:22.355Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T18-03-48-040Z-ye4s3b | job 4a11af9c scenario review 2 at 2026-11-07T18:17:34.062Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T18-03-48-040Z-ye4s3b | job 4a11af9c scenario review 3 at 2026-11-07T18:19:07.392Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T18-03-48-040Z-ye4s3b | job 4a11af9c scenario review 4 at 2026-11-07T18:21:19.914Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T18-03-48-040Z-ye4s3b | job 4a11af9c scenario review 5 at 2026-11-07T18:30:57.731Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T18-03-48-040Z-ye4s3b | job 4a11af9c scenario review 6 at 2026-11-07T18:32:09.425Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T18-03-48-040Z-ye4s3b | job 4a11af9c scenario review 7 at 2026-11-07T18:33:34.578Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T18-03-48-040Z-ye4s3b | job 4a11af9c scenario review 8 at 2026-11-07T18:35:32.451Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T19-36-53-905Z-0yexq1 | job 0785f607 proposal call 1 (saved accepted) at 2026-11-07T19:46:34.813Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T19-36-53-905Z-0yexq1 | job 0785f607 proposal call 2 (saved accepted) at 2026-11-07T19:47:38.534Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T19-36-53-905Z-0yexq1 | job 0785f607 proposal call 3 (saved accepted) at 2026-11-07T19:48:41.320Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T19-36-53-905Z-0yexq1 | job 0785f607 proposal call 4 (saved accepted) at 2026-11-07T19:56:14.487Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T19-36-53-905Z-0yexq1 | job 0785f607 proposal call 5 (saved accepted) at 2026-11-07T19:57:29.830Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T19-36-53-905Z-0yexq1 | job 0785f607 proposal call 6 (saved accepted) at 2026-11-07T19:58:42.556Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T19-36-53-905Z-0yexq1 | job 0785f607 proposal call 7 (saved accepted) at 2026-11-07T19:59:53.516Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T19-36-53-905Z-0yexq1 | job 0785f607 scenario review 1 at 2026-11-07T19:47:09.640Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T19-36-53-905Z-0yexq1 | job 0785f607 scenario review 2 at 2026-11-07T19:48:13.320Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T19-36-53-905Z-0yexq1 | job 0785f607 scenario review 3 at 2026-11-07T19:49:07.445Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T19-36-53-905Z-0yexq1 | job 0785f607 scenario review 4 at 2026-11-07T19:56:56.231Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T19-36-53-905Z-0yexq1 | job 0785f607 scenario review 5 at 2026-11-07T19:58:07.527Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T19-36-53-905Z-0yexq1 | job 0785f607 scenario review 6 at 2026-11-07T19:59:16.916Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T19-36-53-905Z-0yexq1 | job 0785f607 scenario review 7 at 2026-11-07T20:00:37.084Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T20-44-47-033Z-1ouptl | job ccb172d3 proposal call 1 (saved accepted) at 2026-11-07T20:53:04.816Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T20-44-47-033Z-1ouptl | job ccb172d3 proposal call 2 (saved accepted) at 2026-11-07T20:53:59.428Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T20-44-47-033Z-1ouptl | job ccb172d3 proposal call 3 (saved accepted) at 2026-11-07T20:55:12.834Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T20-44-47-033Z-1ouptl | job ccb172d3 proposal call 4 (saved accepted) at 2026-11-07T20:55:59.293Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T20-44-47-033Z-1ouptl | job ccb172d3 scenario review 1 at 2026-11-07T20:53:32.805Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T20-44-47-033Z-1ouptl | job ccb172d3 scenario review 2 at 2026-11-07T20:54:47.402Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T20-44-47-033Z-1ouptl | job ccb172d3 scenario review 3 at 2026-11-07T20:55:34.480Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T20-44-47-033Z-1ouptl | job ccb172d3 scenario review 4 at 2026-11-07T20:56:20.937Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T21-17-04-272Z-vjzpxi | job 72660f04 proposal call 1 (saved accepted) at 2026-11-07T21:26:41.240Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T21-17-04-272Z-vjzpxi | job 72660f04 scenario review 1 at 2026-11-07T21:27:04.688Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T21-49-11-479Z-fi9mfd | job f356819d proposal call 1 (saved accepted) at 2026-11-07T21:59:45.185Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T21-49-11-479Z-fi9mfd | job f356819d proposal call 2 (saved accepted) at 2026-11-07T22:01:13.223Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T21-49-11-479Z-fi9mfd | job f356819d proposal call 3 (saved accepted) at 2026-11-07T22:02:29.894Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T21-49-11-479Z-fi9mfd | job f356819d proposal call 4 (saved accepted) at 2026-11-07T22:07:19.477Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-07T21-49-11-479Z-fi9mfd | job f356819d scenario review 1 at 2026-11-07T22:00:32.260Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T21-49-11-479Z-fi9mfd | job f356819d scenario review 2 at 2026-11-07T22:02:02.876Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T21-49-11-479Z-fi9mfd | job f356819d scenario review 3 at 2026-11-07T22:02:54.120Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-07T21-49-11-479Z-fi9mfd | job f356819d scenario review 4 at 2026-11-07T22:07:51.897Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T00-02-22-848Z-yqctm8 | job 67170a4c proposal call 1 (saved accepted) at 2026-11-08T00:12:31.253Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T00-02-22-848Z-yqctm8 | job 67170a4c proposal call 2 (saved invalid) at 2026-11-08T00:13:37.866Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T00-02-22-848Z-yqctm8 | job 67170a4c proposal call 3 (saved accepted) at 2026-11-08T00:13:50.973Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T00-02-22-848Z-yqctm8 | job 67170a4c proposal call 4 (saved accepted) at 2026-11-08T00:14:54.713Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T00-02-22-848Z-yqctm8 | job 67170a4c proposal call 5 (saved invalid) at 2026-11-08T00:16:21.123Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T00-02-22-848Z-yqctm8 | job 67170a4c proposal call 6 (saved accepted) at 2026-11-08T00:16:36.210Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T00-02-22-848Z-yqctm8 | job 67170a4c proposal call 7 (saved accepted) at 2026-11-08T00:17:43.926Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T00-02-22-848Z-yqctm8 | job 67170a4c proposal call 8 (saved accepted) at 2026-11-08T00:19:30.237Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T00-02-22-848Z-yqctm8 | job 67170a4c scenario review 1 at 2026-11-08T00:13:04.919Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T00-02-22-848Z-yqctm8 | job 67170a4c scenario review 2 at 2026-11-08T00:14:28.879Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T00-02-22-848Z-yqctm8 | job 67170a4c scenario review 3 at 2026-11-08T00:15:45.721Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T00-02-22-848Z-yqctm8 | job 67170a4c scenario review 4 at 2026-11-08T00:17:07.154Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T00-02-22-848Z-yqctm8 | job 67170a4c scenario review 5 at 2026-11-08T00:18:51.718Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T00-02-22-848Z-yqctm8 | job 67170a4c scenario review 6 at 2026-11-08T00:19:49.820Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T00-54-34-640Z-2n0rkt | job f7c84f44 proposal call 1 (saved accepted) at 2026-11-08T01:08:14.493Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T00-54-34-640Z-2n0rkt | job f7c84f44 proposal call 2 (saved accepted) at 2026-11-08T01:09:11.175Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T00-54-34-640Z-2n0rkt | job f7c84f44 proposal call 3 (saved accepted) at 2026-11-08T01:10:05.837Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T00-54-34-640Z-2n0rkt | job f7c84f44 proposal call 4 (saved accepted) at 2026-11-08T01:15:41.547Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T00-54-34-640Z-2n0rkt | job f7c84f44 scenario review 1 at 2026-11-08T01:08:46.511Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T00-54-34-640Z-2n0rkt | job f7c84f44 scenario review 2 at 2026-11-08T01:09:40.889Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T00-54-34-640Z-2n0rkt | job f7c84f44 scenario review 3 at 2026-11-08T01:10:24.357Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T00-54-34-640Z-2n0rkt | job f7c84f44 scenario review 4 at 2026-11-08T01:16:00.505Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T02-16-06-446Z-xf39d4 | job 450a6b80 proposal call 1 (saved accepted) at 2026-11-08T02:25:30.221Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T02-16-06-446Z-xf39d4 | job 450a6b80 proposal call 2 (saved accepted) at 2026-11-08T02:26:37.476Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T02-16-06-446Z-xf39d4 | job 450a6b80 proposal call 3 (saved accepted) at 2026-11-08T02:27:46.194Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T02-16-06-446Z-xf39d4 | job 450a6b80 proposal call 4 (saved accepted) at 2026-11-08T02:28:51.996Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T02-16-06-446Z-xf39d4 | job 450a6b80 proposal call 5 (saved accepted) at 2026-11-08T02:29:48.246Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T02-16-06-446Z-xf39d4 | job 450a6b80 scenario review 1 at 2026-11-08T02:26:00.683Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T02-16-06-446Z-xf39d4 | job 450a6b80 scenario review 2 at 2026-11-08T02:27:12.183Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T02-16-06-446Z-xf39d4 | job 450a6b80 scenario review 3 at 2026-11-08T02:28:20.050Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T02-16-06-446Z-xf39d4 | job 450a6b80 scenario review 4 at 2026-11-08T02:29:17.865Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T02-16-06-446Z-xf39d4 | job 450a6b80 scenario review 5 at 2026-11-08T02:30:06.007Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T03-38-33-579Z-9omrmd | job ec20072c proposal call 1 (saved accepted) at 2026-11-08T03:47:24.616Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T03-38-33-579Z-9omrmd | job ec20072c proposal call 2 (saved invalid) at 2026-11-08T03:54:58.067Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T03-38-33-579Z-9omrmd | job ec20072c proposal call 3 (saved accepted) at 2026-11-08T03:55:14.125Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T03-38-33-579Z-9omrmd | job ec20072c proposal call 4 (saved accepted) at 2026-11-08T04:05:41.178Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T03-38-33-579Z-9omrmd | job ec20072c proposal call 5 (saved invalid) at 2026-11-08T04:11:38.308Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T03-38-33-579Z-9omrmd | job ec20072c proposal call 6 (saved invalid) at 2026-11-08T04:11:48.820Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T03-38-33-579Z-9omrmd | job ec20072c proposal call 7 (saved invalid) at 2026-11-08T04:11:59.831Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T03-38-33-579Z-9omrmd | job ec20072c scenario review 1 at 2026-11-08T03:48:05.409Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T03-38-33-579Z-9omrmd | job ec20072c scenario review 2 at 2026-11-08T03:55:41.058Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T03-38-33-579Z-9omrmd | job ec20072c scenario review 3 at 2026-11-08T04:06:06.169Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T04-42-14-864Z-yflmjz | job 21735ef0 proposal call 1 (saved accepted) at 2026-11-08T04:51:11.362Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T04-42-14-864Z-yflmjz | job 21735ef0 proposal call 2 (saved accepted) at 2026-11-08T04:53:11.138Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T04-42-14-864Z-yflmjz | job 21735ef0 proposal call 3 (saved accepted) at 2026-11-08T04:54:42.594Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T04-42-14-864Z-yflmjz | job 21735ef0 proposal call 4 (saved accepted) at 2026-11-08T04:56:02.982Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T04-42-14-864Z-yflmjz | job 21735ef0 proposal call 5 (saved accepted) at 2026-11-08T05:06:33.891Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T04-42-14-864Z-yflmjz | job 21735ef0 proposal call 6 (saved accepted) at 2026-11-08T05:07:44.963Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T04-42-14-864Z-yflmjz | job 21735ef0 scenario review 1 at 2026-11-08T04:52:43.720Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T04-42-14-864Z-yflmjz | job 21735ef0 scenario review 2 at 2026-11-08T04:54:15.874Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T04-42-14-864Z-yflmjz | job 21735ef0 scenario review 3 at 2026-11-08T04:55:36.117Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T04-42-14-864Z-yflmjz | job 21735ef0 scenario review 4 at 2026-11-08T04:56:57.788Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T04-42-14-864Z-yflmjz | job 21735ef0 scenario review 5 at 2026-11-08T05:07:06.298Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T04-42-14-864Z-yflmjz | job 21735ef0 scenario review 6 at 2026-11-08T05:08:04.033Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T05-45-48-220Z-rnnozp | job 5e1093c4 proposal call 1 (saved accepted) at 2026-11-08T05:54:49.276Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T05-45-48-220Z-rnnozp | job 5e1093c4 proposal call 10 (saved invalid) at 2026-11-08T06:16:31.173Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T05-45-48-220Z-rnnozp | job 5e1093c4 proposal call 2 (saved accepted) at 2026-11-08T05:55:46.324Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T05-45-48-220Z-rnnozp | job 5e1093c4 proposal call 3 (saved accepted) at 2026-11-08T06:03:12.259Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T05-45-48-220Z-rnnozp | job 5e1093c4 proposal call 4 (saved invalid) at 2026-11-08T06:04:21.213Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T05-45-48-220Z-rnnozp | job 5e1093c4 proposal call 5 (saved accepted) at 2026-11-08T06:04:35.704Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T05-45-48-220Z-rnnozp | job 5e1093c4 proposal call 6 (saved accepted) at 2026-11-08T06:05:42.345Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T05-45-48-220Z-rnnozp | job 5e1093c4 proposal call 7 (saved accepted) at 2026-11-08T06:08:20.413Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T05-45-48-220Z-rnnozp | job 5e1093c4 proposal call 8 (saved invalid) at 2026-11-08T06:16:19.944Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T05-45-48-220Z-rnnozp | job 5e1093c4 proposal call 9 (saved invalid) at 2026-11-08T06:16:25.383Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T05-45-48-220Z-rnnozp | job 5e1093c4 scenario review 1 at 2026-11-08T05:55:20.168Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T05-45-48-220Z-rnnozp | job 5e1093c4 scenario review 2 at 2026-11-08T05:56:04.691Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T05-45-48-220Z-rnnozp | job 5e1093c4 scenario review 3 at 2026-11-08T06:03:51.803Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T05-45-48-220Z-rnnozp | job 5e1093c4 scenario review 4 at 2026-11-08T06:05:12.287Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T05-45-48-220Z-rnnozp | job 5e1093c4 scenario review 5 at 2026-11-08T06:07:45.244Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T05-45-48-220Z-rnnozp | job 5e1093c4 scenario review 6 at 2026-11-08T06:08:38.233Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T08-00-05-876Z-w2iwb1 | job 92eec110 proposal call 1 (saved accepted) at 2026-11-08T08:07:50.765Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T08-00-05-876Z-w2iwb1 | job 92eec110 proposal call 2 (saved accepted) at 2026-11-08T08:08:26.664Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T08-00-05-876Z-w2iwb1 | job 92eec110 proposal call 3 (saved accepted) at 2026-11-08T08:13:42.369Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T08-00-05-876Z-w2iwb1 | job 92eec110 proposal call 4 (saved accepted) at 2026-11-08T08:14:26.202Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T08-00-05-876Z-w2iwb1 | job 92eec110 proposal call 5 (saved accepted) at 2026-11-08T08:14:51.535Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T08-00-05-876Z-w2iwb1 | job 92eec110 proposal call 6 (saved accepted) at 2026-11-08T08:15:25.191Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T08-00-05-876Z-w2iwb1 | job 92eec110 scenario review 1 at 2026-11-08T08:08:21.350Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T08-00-05-876Z-w2iwb1 | job 92eec110 scenario review 2 at 2026-11-08T08:08:38.728Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T08-00-05-876Z-w2iwb1 | job 92eec110 scenario review 3 at 2026-11-08T08:14:15.082Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T08-00-05-876Z-w2iwb1 | job 92eec110 scenario review 4 at 2026-11-08T08:14:41.068Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T08-00-05-876Z-w2iwb1 | job 92eec110 scenario review 5 at 2026-11-08T08:15:14.687Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T08-00-05-876Z-w2iwb1 | job 92eec110 scenario review 6 at 2026-11-08T08:15:59.537Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T09-05-02-457Z-0rzj0n | job c5150c2a proposal call 1 (saved accepted) at 2026-11-08T09:15:31.823Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T09-05-02-457Z-0rzj0n | job c5150c2a proposal call 2 (saved accepted) at 2026-11-08T09:17:39.891Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T09-05-02-457Z-0rzj0n | job c5150c2a proposal call 3 (saved accepted) at 2026-11-08T09:19:20.337Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T09-05-02-457Z-0rzj0n | job c5150c2a proposal call 4 (saved accepted) at 2026-11-08T09:20:17.700Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T09-05-02-457Z-0rzj0n | job c5150c2a proposal call 5 (saved accepted) at 2026-11-08T09:23:59.388Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T09-05-02-457Z-0rzj0n | job c5150c2a proposal call 6 (saved accepted) at 2026-11-08T09:24:56.257Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T09-05-02-457Z-0rzj0n | job c5150c2a proposal call 7 (saved accepted) at 2026-11-08T09:25:39.611Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T09-05-02-457Z-0rzj0n | job c5150c2a proposal call 8 (saved accepted) at 2026-11-08T09:26:22.363Z | ran before the check menu was switched on (9872f3f3, 2026-11-08 13:33): the proposal was checked against the project's step library, which the run does not save, so the replay input is incomplete |
| 2026-11-08T09-05-02-457Z-0rzj0n | job c5150c2a scenario review 1 at 2026-11-08T09:17:22.264Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T09-05-02-457Z-0rzj0n | job c5150c2a scenario review 2 at 2026-11-08T09:18:52.440Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T09-05-02-457Z-0rzj0n | job c5150c2a scenario review 3 at 2026-11-08T09:20:00.907Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T09-05-02-457Z-0rzj0n | job c5150c2a scenario review 4 at 2026-11-08T09:20:51.330Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T09-05-02-457Z-0rzj0n | job c5150c2a scenario review 5 at 2026-11-08T09:24:37.432Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T09-05-02-457Z-0rzj0n | job c5150c2a scenario review 6 at 2026-11-08T09:25:27.025Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T09-05-02-457Z-0rzj0n | job c5150c2a scenario review 7 at 2026-11-08T09:26:07.740Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T09-05-02-457Z-0rzj0n | job c5150c2a scenario review 8 at 2026-11-08T09:27:08.223Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T22-23-29-893Z-eejxrr | job 20ac251e proposal call 1 (saved accepted) at 2026-11-08T22:40:54.667Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T22-23-29-893Z-eejxrr | job 20ac251e scenario review 1 at 2026-11-08T22:41:12.852Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T22-23-29-893Z-eejxrr | job 7ea0bf07 proposal call 1 (saved accepted) at 2026-11-08T22:38:24.226Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T22-23-29-893Z-eejxrr | job 7ea0bf07 scenario review 1 at 2026-11-08T22:38:41.769Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T22-53-22-143Z-webw58 | job 38c43666 proposal call 1 (saved invalid) at 2026-11-08T23:10:29.946Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: The proposal needs a non-empty "feature" title.) |
| 2026-11-08T22-53-22-143Z-webw58 | job 38c43666 proposal call 2 (saved invalid) at 2026-11-08T23:10:36.583Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "Vite config has React plugin", step "Given I read the project's package.json": t) |
| 2026-11-08T22-53-22-143Z-webw58 | job 38c43666 proposal call 3 (saved accepted) at 2026-11-08T23:10:47.867Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T22-53-22-143Z-webw58 | job 38c43666 proposal call 4 (saved invalid) at 2026-11-08T23:11:42.457Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "Dev server starts and renders blank page", step "Given I read the project's pack) |
| 2026-11-08T22-53-22-143Z-webw58 | job 38c43666 proposal call 5 (saved accepted) at 2026-11-08T23:11:54.721Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T22-53-22-143Z-webw58 | job 38c43666 scenario review 1 at 2026-11-08T23:11:26.234Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T22-53-22-143Z-webw58 | job 38c43666 scenario review 2 at 2026-11-08T23:12:19.070Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T23-43-21-112Z-g6w57k | job 224121eb proposal call 1 (saved accepted) at 2026-11-08T23:56:46.807Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T23-43-21-112Z-g6w57k | job 224121eb proposal call 2 (saved accepted) at 2026-11-08T23:57:26.753Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T23-43-21-112Z-g6w57k | job 224121eb proposal call 3 (saved invalid) at 2026-11-08T23:58:31.474Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "Component renders header, input field, and submit button", step "Given I read th) |
| 2026-11-08T23-43-21-112Z-g6w57k | job 224121eb proposal call 4 (saved accepted) at 2026-11-08T23:58:47.362Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T23-43-21-112Z-g6w57k | job 224121eb proposal call 5 (saved accepted) at 2026-11-08T23:59:41.306Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T23-43-21-112Z-g6w57k | job 224121eb proposal call 6 (saved accepted) at 2026-11-09T00:00:33.870Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T23-43-21-112Z-g6w57k | job 224121eb proposal call 7 (saved accepted) at 2026-11-09T00:01:22.936Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T23-43-21-112Z-g6w57k | job 224121eb scenario review 1 at 2026-11-08T23:57:12.816Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T23-43-21-112Z-g6w57k | job 224121eb scenario review 2 at 2026-11-08T23:58:04.485Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T23-43-21-112Z-g6w57k | job 224121eb scenario review 3 at 2026-11-08T23:59:19.002Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T23-43-21-112Z-g6w57k | job 224121eb scenario review 4 at 2026-11-09T00:00:09.600Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T23-43-21-112Z-g6w57k | job 224121eb scenario review 5 at 2026-11-09T00:01:02.163Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-08T23-43-21-112Z-g6w57k | job 224121eb scenario review 6 at 2026-11-09T00:01:59.662Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T00-10-08-343Z-z3fndd | job 3b96e7b2 proposal call 1 (saved invalid) at 2026-11-09T00:21:39.395Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: The proposal needs a non-empty "feature" title.) |
| 2026-11-09T00-10-08-343Z-z3fndd | job 3b96e7b2 proposal call 2 (saved accepted) at 2026-11-09T00:21:46.612Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T00-10-08-343Z-z3fndd | job 3b96e7b2 proposal call 3 (saved accepted) at 2026-11-09T00:22:25.681Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T00-10-08-343Z-z3fndd | job 3b96e7b2 proposal call 4 (saved accepted) at 2026-11-09T00:23:04.885Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T00-10-08-343Z-z3fndd | job 3b96e7b2 proposal call 5 (saved accepted) at 2026-11-09T00:23:44.608Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T00-10-08-343Z-z3fndd | job 3b96e7b2 scenario review 1 at 2026-11-09T00:22:09.902Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T00-10-08-343Z-z3fndd | job 3b96e7b2 scenario review 2 at 2026-11-09T00:22:48.983Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T00-10-08-343Z-z3fndd | job 3b96e7b2 scenario review 3 at 2026-11-09T00:23:28.182Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T00-10-08-343Z-z3fndd | job 3b96e7b2 scenario review 4 at 2026-11-09T00:24:07.878Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T00-10-08-343Z-z3fndd | job 6a08a167 proposal call 1 (saved invalid) at 2026-11-09T00:26:45.381Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "HTML links to the correct module script path", step "Given I read the page {stri) |
| 2026-11-09T00-10-08-343Z-z3fndd | job 6a08a167 proposal call 2 (saved invalid) at 2026-11-09T00:26:52.113Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "HTML links to the correct module script path", step "Given I look at the project) |
| 2026-11-09T00-10-08-343Z-z3fndd | job 6a08a167 proposal call 3 (saved accepted) at 2026-11-09T00:26:58.823Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T00-10-08-343Z-z3fndd | job 6a08a167 proposal call 4 (saved invalid) at 2026-11-09T00:28:02.641Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "Input value shows up in result area after submit", step "Then the page has an el) |
| 2026-11-09T00-10-08-343Z-z3fndd | job 6a08a167 proposal call 5 (saved accepted) at 2026-11-09T00:28:14.980Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T00-10-08-343Z-z3fndd | job 6a08a167 proposal call 6 (saved accepted) at 2026-11-09T00:29:07.418Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T00-10-08-343Z-z3fndd | job 6a08a167 proposal call 7 (saved invalid) at 2026-11-09T00:30:04.649Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "Submit form displays value in result paragraph", step "Given I read the project') |
| 2026-11-09T00-10-08-343Z-z3fndd | job 6a08a167 proposal call 8 (saved invalid) at 2026-11-09T00:30:18.238Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "Submitting form displays value in result and clears input", step "Then the page ) |
| 2026-11-09T00-10-08-343Z-z3fndd | job 6a08a167 proposal call 9 (saved invalid) at 2026-11-09T00:30:31.409Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "Submitting form displays value in result area and clears input", step "Then the ) |
| 2026-11-09T00-10-08-343Z-z3fndd | job 6a08a167 scenario review 1 at 2026-11-09T00:27:47.397Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T00-10-08-343Z-z3fndd | job 6a08a167 scenario review 2 at 2026-11-09T00:28:51.329Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T00-10-08-343Z-z3fndd | job 6a08a167 scenario review 3 at 2026-11-09T00:29:48.915Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T00-10-08-343Z-z3fndd | job 8197af01 proposal call 1 (saved accepted) at 2026-11-09T00:19:20.575Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T00-10-08-343Z-z3fndd | job 8197af01 scenario review 1 at 2026-11-09T00:19:37.375Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T01-05-07-306Z-nsusu1 | job 815d6033 proposal call 1 (saved accepted) at 2026-11-09T01:17:39.807Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T01-05-07-306Z-nsusu1 | job 815d6033 proposal call 2 (saved invalid) at 2026-11-09T01:18:26.944Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "Vite dev server starts successfully", step "When I run the project command {stri) |
| 2026-11-09T01-05-07-306Z-nsusu1 | job 815d6033 proposal call 3 (saved accepted) at 2026-11-09T01:18:37.313Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T01-05-07-306Z-nsusu1 | job 815d6033 proposal call 4 (saved invalid) at 2026-11-09T01:19:47.189Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "Vite dev server starts successfully", step "When I run the project command {stri) |
| 2026-11-09T01-05-07-306Z-nsusu1 | job 815d6033 proposal call 5 (saved accepted) at 2026-11-09T01:19:59.992Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T01-05-07-306Z-nsusu1 | job 815d6033 scenario review 1 at 2026-11-09T01:18:11.761Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T01-05-07-306Z-nsusu1 | job 815d6033 scenario review 2 at 2026-11-09T01:19:31.878Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T01-05-07-306Z-nsusu1 | job 815d6033 scenario review 3 at 2026-11-09T01:20:24.047Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T01-05-07-306Z-nsusu1 | job d2c33180 proposal call 1 (saved invalid) at 2026-11-09T01:24:13.600Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "main.tsx renders App into root div", step "Given I look at the project files": t) |
| 2026-11-09T01-05-07-306Z-nsusu1 | job d2c33180 proposal call 2 (saved accepted) at 2026-11-09T01:24:19.472Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T01-05-07-306Z-nsusu1 | job d2c33180 proposal call 3 (saved accepted) at 2026-11-09T01:25:14.319Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T01-05-07-306Z-nsusu1 | job d2c33180 scenario review 1 at 2026-11-09T01:24:58.076Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T01-05-07-306Z-nsusu1 | job d2c33180 scenario review 2 at 2026-11-09T01:25:32.276Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T01-27-32-233Z-1oypql | job 80e9e0f0 proposal call 1 (saved accepted) at 2026-11-09T01:44:28.498Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T01-27-32-233Z-1oypql | job 80e9e0f0 proposal call 2 (saved accepted) at 2026-11-09T01:45:18.210Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T01-27-32-233Z-1oypql | job 80e9e0f0 scenario review 1 at 2026-11-09T01:45:03.797Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T01-27-32-233Z-1oypql | job 80e9e0f0 scenario review 2 at 2026-11-09T01:46:03.985Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T02-15-53-178Z-3xz2oe | job 4f8ed6f5 proposal call 1 (saved accepted) at 2026-11-09T02:27:57.983Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T02-15-53-178Z-3xz2oe | job 4f8ed6f5 scenario review 1 at 2026-11-09T02:28:16.876Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T03-04-11-833Z-6elirq | job 93b68fe4 proposal call 1 (saved accepted) at 2026-11-09T03:15:21.176Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T03-04-11-833Z-6elirq | job 93b68fe4 proposal call 2 (saved accepted) at 2026-11-09T03:16:10.776Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T03-04-11-833Z-6elirq | job 93b68fe4 scenario review 1 at 2026-11-09T03:15:54.762Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T03-04-11-833Z-6elirq | job 93b68fe4 scenario review 2 at 2026-11-09T03:16:29.010Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T03-04-11-833Z-6elirq | job ca89142f proposal call 1 (saved accepted) at 2026-11-09T03:21:17.317Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T03-04-11-833Z-6elirq | job ca89142f proposal call 2 (saved accepted) at 2026-11-09T03:22:17.393Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T03-04-11-833Z-6elirq | job ca89142f proposal call 3 (saved accepted) at 2026-11-09T03:23:31.499Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T03-04-11-833Z-6elirq | job ca89142f proposal call 4 (saved accepted) at 2026-11-09T03:24:45.656Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T03-04-11-833Z-6elirq | job ca89142f scenario review 1 at 2026-11-09T03:22:00.165Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T03-04-11-833Z-6elirq | job ca89142f scenario review 2 at 2026-11-09T03:23:15.130Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T03-04-11-833Z-6elirq | job ca89142f scenario review 3 at 2026-11-09T03:24:25.146Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T03-04-11-833Z-6elirq | job ca89142f scenario review 4 at 2026-11-09T03:25:49.705Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T09-27-37-643Z-5qru72 | job 7f64b023 proposal call 1 (saved accepted) at 2026-11-09T09:47:16.890Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T09-27-37-643Z-5qru72 | job 7f64b023 proposal call 2 (saved accepted) at 2026-11-09T09:48:17.106Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T09-27-37-643Z-5qru72 | job 7f64b023 scenario review 1 at 2026-11-09T09:48:01.205Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T09-27-37-643Z-5qru72 | job 7f64b023 scenario review 2 at 2026-11-09T09:48:47.746Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T09-27-37-643Z-5qru72 | job 8a3eaaa7 proposal call 1 (saved accepted) at 2026-11-09T09:45:05.563Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T09-27-37-643Z-5qru72 | job 8a3eaaa7 scenario review 1 at 2026-11-09T09:45:29.466Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T10-26-08-252Z-gyltly | job ebf09be7 proposal call 1 (saved accepted) at 2026-11-09T10:41:38.782Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T10-26-08-252Z-gyltly | job ebf09be7 proposal call 2 (saved accepted) at 2026-11-09T10:42:31.935Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T10-26-08-252Z-gyltly | job ebf09be7 proposal call 3 (saved accepted) at 2026-11-09T10:43:41.273Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T10-26-08-252Z-gyltly | job ebf09be7 proposal call 4 (saved accepted) at 2026-11-09T10:44:32.304Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T10-26-08-252Z-gyltly | job ebf09be7 scenario review 1 at 2026-11-09T10:42:15.779Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T10-26-08-252Z-gyltly | job ebf09be7 scenario review 2 at 2026-11-09T10:43:24.297Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T10-26-08-252Z-gyltly | job ebf09be7 scenario review 3 at 2026-11-09T10:44:17.757Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T10-26-08-252Z-gyltly | job ebf09be7 scenario review 4 at 2026-11-09T10:45:08.452Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T10-26-08-252Z-gyltly | job f6aeb2e7 proposal call 1 (saved accepted) at 2026-11-09T10:36:14.736Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T10-26-08-252Z-gyltly | job f6aeb2e7 proposal call 2 (saved accepted) at 2026-11-09T10:36:56.707Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T10-26-08-252Z-gyltly | job f6aeb2e7 proposal call 3 (saved accepted) at 2026-11-09T10:37:38.712Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T10-26-08-252Z-gyltly | job f6aeb2e7 proposal call 4 (saved accepted) at 2026-11-09T10:38:20.837Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T10-26-08-252Z-gyltly | job f6aeb2e7 scenario review 1 at 2026-11-09T10:36:41.377Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T10-26-08-252Z-gyltly | job f6aeb2e7 scenario review 2 at 2026-11-09T10:37:23.347Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T10-26-08-252Z-gyltly | job f6aeb2e7 scenario review 3 at 2026-11-09T10:38:05.424Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T10-26-08-252Z-gyltly | job f6aeb2e7 scenario review 4 at 2026-11-09T10:38:47.521Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T10-53-16-590Z-el70k7 | job 24ce62b3 proposal call 1 (saved accepted) at 2026-11-09T11:12:23.834Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T10-53-16-590Z-el70k7 | job 24ce62b3 proposal call 2 (saved accepted) at 2026-11-09T11:13:06.963Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T10-53-16-590Z-el70k7 | job 24ce62b3 proposal call 3 (saved accepted) at 2026-11-09T11:13:48.797Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T10-53-16-590Z-el70k7 | job 24ce62b3 proposal call 4 (saved accepted) at 2026-11-09T11:14:30.009Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T10-53-16-590Z-el70k7 | job 24ce62b3 scenario review 1 at 2026-11-09T11:12:52.687Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T10-53-16-590Z-el70k7 | job 24ce62b3 scenario review 2 at 2026-11-09T11:13:35.814Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T10-53-16-590Z-el70k7 | job 24ce62b3 scenario review 3 at 2026-11-09T11:14:17.617Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T10-53-16-590Z-el70k7 | job 24ce62b3 scenario review 4 at 2026-11-09T11:14:58.847Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T11-43-15-317Z-eufiln | job 8325a1f9 proposal call 1 (saved accepted) at 2026-11-09T11:54:04.583Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T11-43-15-317Z-eufiln | job 8325a1f9 scenario review 1 at 2026-11-09T11:54:26.770Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T17-29-38-313Z-faso38 | job 3fd82fa7 proposal call 1 (saved accepted) at 2026-11-09T17:45:26.267Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T17-29-38-313Z-faso38 | job 3fd82fa7 proposal call 2 (saved accepted) at 2026-11-09T17:46:28.647Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T17-29-38-313Z-faso38 | job 3fd82fa7 scenario review 1 at 2026-11-09T17:46:10.833Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T17-29-38-313Z-faso38 | job 3fd82fa7 scenario review 2 at 2026-11-09T17:46:53.396Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T18-33-53-308Z-tbjuyo | job ab1b6ec1 proposal call 1 (saved accepted) at 2026-11-09T18:51:19.107Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T18-33-53-308Z-tbjuyo | job ab1b6ec1 proposal call 2 (saved accepted) at 2026-11-09T18:52:09.326Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T18-33-53-308Z-tbjuyo | job ab1b6ec1 proposal call 3 (saved accepted) at 2026-11-09T18:52:58.630Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T18-33-53-308Z-tbjuyo | job ab1b6ec1 scenario review 1 at 2026-11-09T18:51:54.792Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T18-33-53-308Z-tbjuyo | job ab1b6ec1 scenario review 2 at 2026-11-09T18:52:45.299Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T18-33-53-308Z-tbjuyo | job ab1b6ec1 scenario review 3 at 2026-11-09T18:53:23.833Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T19-44-39-431Z-rbu9pd | job 30a7f91b proposal call 1 (saved accepted) at 2026-11-09T19:55:14.931Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T19-44-39-431Z-rbu9pd | job 30a7f91b scenario review 1 at 2026-11-09T19:55:34.416Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T20-40-12-856Z-44zbdm | job 4b3f4261 proposal call 1 (saved accepted) at 2026-11-09T20:48:40.114Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T20-40-12-856Z-44zbdm | job 4b3f4261 proposal call 2 (saved invalid) at 2026-11-09T20:49:33.520Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "Vite build succeeds producing an index.html", step "When I run the project comma) |
| 2026-11-09T20-40-12-856Z-44zbdm | job 4b3f4261 proposal call 3 (saved accepted) at 2026-11-09T20:49:50.412Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T20-40-12-856Z-44zbdm | job 4b3f4261 proposal call 4 (saved invalid) at 2026-11-09T20:50:50.630Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "Vite dev server starts successfully with the new entry point", step "When I run ) |
| 2026-11-09T20-40-12-856Z-44zbdm | job 4b3f4261 proposal call 5 (saved accepted) at 2026-11-09T20:51:01.774Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T20-40-12-856Z-44zbdm | job 4b3f4261 proposal call 6 (saved invalid) at 2026-11-09T20:52:02.997Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "App renders a blank page", Then step "the page contains the text {string}": this) |
| 2026-11-09T20-40-12-856Z-44zbdm | job 4b3f4261 proposal call 7 (saved invalid) at 2026-11-09T20:52:14.674Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "App renders a blank page", step "Then the page has an element {string} with the ) |
| 2026-11-09T20-40-12-856Z-44zbdm | job 4b3f4261 proposal call 8 (saved accepted) at 2026-11-09T20:52:22.579Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T20-40-12-856Z-44zbdm | job 4b3f4261 scenario review 1 at 2026-11-09T20:49:15.874Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T20-40-12-856Z-44zbdm | job 4b3f4261 scenario review 2 at 2026-11-09T20:50:35.182Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T20-40-12-856Z-44zbdm | job 4b3f4261 scenario review 3 at 2026-11-09T20:51:47.407Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T20-40-12-856Z-44zbdm | job 4b3f4261 scenario review 4 at 2026-11-09T20:52:51.089Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T20-40-12-856Z-44zbdm | job eaf552a4 proposal call 1 (saved accepted) at 2026-11-09T20:55:46.244Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T20-40-12-856Z-44zbdm | job eaf552a4 proposal call 2 (saved accepted) at 2026-11-09T20:56:39.262Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T20-40-12-856Z-44zbdm | job eaf552a4 proposal call 3 (saved accepted) at 2026-11-09T20:57:43.876Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T20-40-12-856Z-44zbdm | job eaf552a4 proposal call 4 (saved accepted) at 2026-11-09T20:59:30.443Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T20-40-12-856Z-44zbdm | job eaf552a4 proposal call 5 (saved accepted) at 2026-11-09T21:00:31.346Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T20-40-12-856Z-44zbdm | job eaf552a4 proposal call 6 (saved accepted) at 2026-11-09T21:02:06.373Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T20-40-12-856Z-44zbdm | job eaf552a4 scenario review 1 at 2026-11-09T20:56:22.512Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T20-40-12-856Z-44zbdm | job eaf552a4 scenario review 2 at 2026-11-09T20:57:07.902Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T20-40-12-856Z-44zbdm | job eaf552a4 scenario review 3 at 2026-11-09T20:58:51.884Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T20-40-12-856Z-44zbdm | job eaf552a4 scenario review 4 at 2026-11-09T21:00:04.550Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T20-40-12-856Z-44zbdm | job eaf552a4 scenario review 5 at 2026-11-09T21:01:40.830Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T20-40-12-856Z-44zbdm | job eaf552a4 scenario review 6 at 2026-11-09T21:02:41.472Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T21-48-31-247Z-c0sinu | job 93fdfa37 proposal call 1 (saved accepted) at 2026-11-09T22:05:36.189Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T21-48-31-247Z-c0sinu | job 93fdfa37 proposal call 2 (saved accepted) at 2026-11-09T22:06:31.173Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T21-48-31-247Z-c0sinu | job 93fdfa37 proposal call 3 (saved accepted) at 2026-11-09T22:07:29.564Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T21-48-31-247Z-c0sinu | job 93fdfa37 proposal call 4 (saved accepted) at 2026-11-09T22:08:23.003Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T21-48-31-247Z-c0sinu | job 93fdfa37 scenario review 1 at 2026-11-09T22:06:15.045Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T21-48-31-247Z-c0sinu | job 93fdfa37 scenario review 2 at 2026-11-09T22:07:13.934Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T21-48-31-247Z-c0sinu | job 93fdfa37 scenario review 3 at 2026-11-09T22:08:07.476Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T21-48-31-247Z-c0sinu | job 93fdfa37 scenario review 4 at 2026-11-09T22:09:07.430Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T23-20-02-277Z-9nwcru | job 6ad305b1 proposal call 1 (saved accepted) at 2026-11-09T23:36:10.605Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T23-20-02-277Z-9nwcru | job 6ad305b1 scenario review 1 at 2026-11-09T23:36:27.844Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T23-20-02-277Z-9nwcru | job 89cb680a proposal call 1 (saved accepted) at 2026-11-09T23:31:09.337Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T23-20-02-277Z-9nwcru | job 89cb680a proposal call 2 (saved accepted) at 2026-11-09T23:32:08.401Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T23-20-02-277Z-9nwcru | job 89cb680a proposal call 3 (saved accepted) at 2026-11-09T23:32:37.846Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T23-20-02-277Z-9nwcru | job 89cb680a proposal call 4 (saved accepted) at 2026-11-09T23:33:03.593Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T23-20-02-277Z-9nwcru | job 89cb680a scenario review 1 at 2026-11-09T23:31:52.811Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T23-20-02-277Z-9nwcru | job 89cb680a scenario review 2 at 2026-11-09T23:32:34.613Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T23-20-02-277Z-9nwcru | job 89cb680a scenario review 3 at 2026-11-09T23:32:57.958Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-09T23-20-02-277Z-9nwcru | job 89cb680a scenario review 4 at 2026-11-09T23:33:10.722Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T00-35-31-021Z-82swzo | job 88393fd8 proposal call 1 (saved accepted) at 2026-11-10T00:50:13.619Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T00-35-31-021Z-82swzo | job 88393fd8 proposal call 2 (saved accepted) at 2026-11-10T00:50:59.942Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T00-35-31-021Z-82swzo | job 88393fd8 scenario review 1 at 2026-11-10T00:50:45.952Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T00-35-31-021Z-82swzo | job 88393fd8 scenario review 2 at 2026-11-10T00:51:25.664Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T00-35-31-021Z-82swzo | job b554f8ee proposal call 1 (saved invalid) at 2026-11-10T00:53:39.178Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "App mounts into root div via main.tsx", step "Given the file {string} exists": t) |
| 2026-11-10T00-35-31-021Z-82swzo | job b554f8ee proposal call 2 (saved accepted) at 2026-11-10T00:53:48.092Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T00-35-31-021Z-82swzo | job b554f8ee proposal call 3 (saved accepted) at 2026-11-10T00:54:51.418Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T00-35-31-021Z-82swzo | job b554f8ee scenario review 1 at 2026-11-10T00:54:42.709Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T00-35-31-021Z-82swzo | job b554f8ee scenario review 2 at 2026-11-10T00:55:01.194Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T01-21-09-928Z-6n0h3r | job 920d06e4 proposal call 1 (saved accepted) at 2026-11-10T01:41:14.611Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T01-21-09-928Z-6n0h3r | job 920d06e4 proposal call 2 (saved accepted) at 2026-11-10T01:42:28.609Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T01-21-09-928Z-6n0h3r | job 920d06e4 proposal call 3 (saved accepted) at 2026-11-10T01:43:20.026Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T01-21-09-928Z-6n0h3r | job 920d06e4 proposal call 4 (saved accepted) at 2026-11-10T01:44:11.640Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T01-21-09-928Z-6n0h3r | job 920d06e4 proposal call 5 (saved accepted) at 2026-11-10T01:44:50.872Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T01-21-09-928Z-6n0h3r | job 920d06e4 proposal call 6 (saved accepted) at 2026-11-10T01:45:32.553Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T01-21-09-928Z-6n0h3r | job 920d06e4 scenario review 1 at 2026-11-10T01:42:10.072Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T01-21-09-928Z-6n0h3r | job 920d06e4 scenario review 2 at 2026-11-10T01:43:01.240Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T01-21-09-928Z-6n0h3r | job 920d06e4 scenario review 3 at 2026-11-10T01:43:54.884Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T01-21-09-928Z-6n0h3r | job 920d06e4 scenario review 4 at 2026-11-10T01:44:33.592Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T01-21-09-928Z-6n0h3r | job 920d06e4 scenario review 5 at 2026-11-10T01:45:15.044Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T01-21-09-928Z-6n0h3r | job 920d06e4 scenario review 6 at 2026-11-10T01:45:54.451Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T02-21-40-896Z-i35hy6 | job 16812996 proposal call 1 (saved accepted) at 2026-11-10T02:33:10.056Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T02-21-40-896Z-i35hy6 | job 16812996 proposal call 2 (saved accepted) at 2026-11-10T02:33:56.821Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T02-21-40-896Z-i35hy6 | job 16812996 proposal call 3 (saved invalid) at 2026-11-10T02:34:23.494Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "dev server starts successfully", step "When I run the project command {string}":) |
| 2026-11-10T02-21-40-896Z-i35hy6 | job 16812996 proposal call 4 (saved accepted) at 2026-11-10T02:34:31.083Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T02-21-40-896Z-i35hy6 | job 16812996 scenario review 1 at 2026-11-10T02:33:45.705Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T02-21-40-896Z-i35hy6 | job 16812996 scenario review 2 at 2026-11-10T02:34:15.798Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T02-21-40-896Z-i35hy6 | job 16812996 scenario review 3 at 2026-11-10T02:34:53.043Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T03-08-17-369Z-nclx53 | job 11d616ef proposal call 1 (saved accepted) at 2026-11-10T03:17:24.200Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T03-08-17-369Z-nclx53 | job 11d616ef proposal call 2 (saved accepted) at 2026-11-10T03:18:40.059Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T03-08-17-369Z-nclx53 | job 11d616ef proposal call 3 (saved accepted) at 2026-11-10T03:19:37.631Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T03-08-17-369Z-nclx53 | job 11d616ef proposal call 4 (saved accepted) at 2026-11-10T03:20:16.532Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T03-08-17-369Z-nclx53 | job 11d616ef scenario review 1 at 2026-11-10T03:18:25.625Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T03-08-17-369Z-nclx53 | job 11d616ef scenario review 2 at 2026-11-10T03:19:30.110Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T03-08-17-369Z-nclx53 | job 11d616ef scenario review 3 at 2026-11-10T03:20:09.387Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T03-08-17-369Z-nclx53 | job 11d616ef scenario review 4 at 2026-11-10T03:20:34.917Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T03-49-27-072Z-vzcoje | job 85a2fabe proposal call 1 (saved accepted) at 2026-11-10T04:02:18.929Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T03-49-27-072Z-vzcoje | job 85a2fabe scenario review 1 at 2026-11-10T04:02:36.755Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T07-02-53-766Z-j39xin | job e090e5e9 proposal call 1 (saved invalid) at 2026-11-10T07:18:29.607Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "Vite config exports correctly for React/TSX support", step "Then the file {strin) |
| 2026-11-10T07-02-53-766Z-j39xin | job e090e5e9 proposal call 2 (saved accepted) at 2026-11-10T07:18:37.011Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T07-02-53-766Z-j39xin | job e090e5e9 proposal call 3 (saved accepted) at 2026-11-10T07:19:37.195Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T07-02-53-766Z-j39xin | job e090e5e9 proposal call 4 (saved accepted) at 2026-11-10T07:20:23.673Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T07-02-53-766Z-j39xin | job e090e5e9 scenario review 1 at 2026-11-10T07:19:23.118Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T07-02-53-766Z-j39xin | job e090e5e9 scenario review 2 at 2026-11-10T07:20:17.880Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T07-02-53-766Z-j39xin | job e090e5e9 scenario review 3 at 2026-11-10T07:20:49.028Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T07-48-47-032Z-7j7v7s | job 346442f3 proposal call 1 (saved accepted) at 2026-11-10T08:00:03.620Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T07-48-47-032Z-7j7v7s | job 346442f3 proposal call 2 (saved accepted) at 2026-11-10T08:00:54.059Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T07-48-47-032Z-7j7v7s | job 346442f3 proposal call 3 (saved accepted) at 2026-11-10T08:01:18.731Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T07-48-47-032Z-7j7v7s | job 346442f3 proposal call 4 (saved accepted) at 2026-11-10T08:01:45.376Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T07-48-47-032Z-7j7v7s | job 346442f3 scenario review 1 at 2026-11-10T08:00:40.409Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T07-48-47-032Z-7j7v7s | job 346442f3 scenario review 2 at 2026-11-10T08:01:14.643Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T07-48-47-032Z-7j7v7s | job 346442f3 scenario review 3 at 2026-11-10T08:01:39.308Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T07-48-47-032Z-7j7v7s | job 346442f3 scenario review 4 at 2026-11-10T08:02:05.974Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T09-15-42-004Z-3eoj75 | job 253197be proposal call 1 (saved accepted) at 2026-11-10T09:35:54.079Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T09-15-42-004Z-3eoj75 | job 253197be scenario review 1 at 2026-11-10T09:36:10.989Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T09-15-42-004Z-3eoj75 | job a8596e68 proposal call 1 (saved accepted) at 2026-11-10T09:29:21.865Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T09-15-42-004Z-3eoj75 | job a8596e68 proposal call 2 (saved accepted) at 2026-11-10T09:30:24.392Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T09-15-42-004Z-3eoj75 | job a8596e68 proposal call 3 (saved accepted) at 2026-11-10T09:31:21.343Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T09-15-42-004Z-3eoj75 | job a8596e68 proposal call 4 (saved accepted) at 2026-11-10T09:31:59.492Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T09-15-42-004Z-3eoj75 | job a8596e68 scenario review 1 at 2026-11-10T09:30:08.227Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T09-15-42-004Z-3eoj75 | job a8596e68 scenario review 2 at 2026-11-10T09:31:09.104Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T09-15-42-004Z-3eoj75 | job a8596e68 scenario review 3 at 2026-11-10T09:31:52.830Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T09-15-42-004Z-3eoj75 | job a8596e68 scenario review 4 at 2026-11-10T09:32:31.013Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T09-50-36-124Z-q4z53o | job 0005d750 proposal call 1 (saved accepted) at 2026-11-10T10:10:37.662Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T09-50-36-124Z-q4z53o | job 0005d750 proposal call 2 (saved accepted) at 2026-11-10T10:11:47.476Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T09-50-36-124Z-q4z53o | job 0005d750 proposal call 3 (saved accepted) at 2026-11-10T10:13:13.394Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T09-50-36-124Z-q4z53o | job 0005d750 proposal call 4 (saved accepted) at 2026-11-10T10:13:44.564Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T09-50-36-124Z-q4z53o | job 0005d750 scenario review 1 at 2026-11-10T10:11:38.012Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T09-50-36-124Z-q4z53o | job 0005d750 scenario review 2 at 2026-11-10T10:13:03.572Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T09-50-36-124Z-q4z53o | job 0005d750 scenario review 3 at 2026-11-10T10:13:36.155Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T09-50-36-124Z-q4z53o | job 0005d750 scenario review 4 at 2026-11-10T10:13:58.242Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T09-50-36-124Z-q4z53o | job ffb8f642 proposal call 1 (saved accepted) at 2026-11-10T10:03:39.439Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T09-50-36-124Z-q4z53o | job ffb8f642 proposal call 2 (saved invalid) at 2026-11-10T10:04:30.342Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "Vite builds successfully producing output files", step "When I run the project c) |
| 2026-11-10T09-50-36-124Z-q4z53o | job ffb8f642 proposal call 3 (saved accepted) at 2026-11-10T10:04:39.031Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T09-50-36-124Z-q4z53o | job ffb8f642 proposal call 4 (saved accepted) at 2026-11-10T10:05:30.642Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T09-50-36-124Z-q4z53o | job ffb8f642 proposal call 5 (saved accepted) at 2026-11-10T10:06:16.174Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T09-50-36-124Z-q4z53o | job ffb8f642 scenario review 1 at 2026-11-10T10:04:16.774Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T09-50-36-124Z-q4z53o | job ffb8f642 scenario review 2 at 2026-11-10T10:05:22.995Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T09-50-36-124Z-q4z53o | job ffb8f642 scenario review 3 at 2026-11-10T10:06:08.939Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T09-50-36-124Z-q4z53o | job ffb8f642 scenario review 4 at 2026-11-10T10:06:46.265Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T10-31-13-818Z-9hursh | job f88d18c6 proposal call 1 (saved accepted) at 2026-11-10T10:41:08.989Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T10-31-13-818Z-9hursh | job f88d18c6 scenario review 1 at 2026-11-10T10:41:26.981Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T16-56-56-580Z-6dqbvh | job f88d18c6 proposal call 1 (saved accepted) at 2026-11-10T10:41:08.989Z | same decision as run 2026-11-10T10-31-13-818Z-9hursh (the job record was carried into this resumed run) |
| 2026-11-10T16-56-56-580Z-6dqbvh | job f88d18c6 scenario review 1 at 2026-11-10T10:41:26.981Z | same decision as run 2026-11-10T10-31-13-818Z-9hursh (the job record was carried into this resumed run) |
| 2026-11-10T20-36-09-686Z-62e7n2 | job f88d18c6 proposal call 1 (saved accepted) at 2026-11-10T10:41:08.989Z | same decision as run 2026-11-10T10-31-13-818Z-9hursh (the job record was carried into this resumed run) |
| 2026-11-10T20-36-09-686Z-62e7n2 | job f88d18c6 scenario review 1 at 2026-11-10T10:41:26.981Z | same decision as run 2026-11-10T10-31-13-818Z-9hursh (the job record was carried into this resumed run) |
| 2026-11-10T21-30-44-813Z-yuiirl | job 40824ad5 proposal call 1 (saved accepted) at 2026-11-10T21:30:19.903Z | unlabelled: the run has no diagnosis.md |
| 2026-11-10T21-30-44-813Z-yuiirl | job 40824ad5 scenario review 1 at 2026-11-10T21:30:41.254Z | unlabelled: the run has no diagnosis.md |
| 2026-11-10T21-30-44-813Z-yuiirl | job f88d18c6 proposal call 1 (saved accepted) at 2026-11-10T10:41:08.989Z | same decision as run 2026-11-10T10-31-13-818Z-9hursh (the job record was carried into this resumed run) |
| 2026-11-10T21-30-44-813Z-yuiirl | job f88d18c6 scenario review 1 at 2026-11-10T10:41:26.981Z | same decision as run 2026-11-10T10-31-13-818Z-9hursh (the job record was carried into this resumed run) |
| 2026-11-10T21-57-38-393Z-3lrcym | job 0255bb28 proposal call 1 (saved accepted) at 2026-11-10T22:17:32.742Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T21-57-38-393Z-3lrcym | job 0255bb28 proposal call 2 (saved accepted) at 2026-11-10T22:18:19.235Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T21-57-38-393Z-3lrcym | job 0255bb28 proposal call 3 (saved accepted) at 2026-11-10T22:19:11.778Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T21-57-38-393Z-3lrcym | job 0255bb28 proposal call 4 (saved accepted) at 2026-11-10T22:19:56.128Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T21-57-38-393Z-3lrcym | job 0255bb28 scenario review 1 at 2026-11-10T22:18:04.672Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T21-57-38-393Z-3lrcym | job 0255bb28 scenario review 2 at 2026-11-10T22:19:02.856Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T21-57-38-393Z-3lrcym | job 0255bb28 scenario review 3 at 2026-11-10T22:19:47.936Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T21-57-38-393Z-3lrcym | job 0255bb28 scenario review 4 at 2026-11-10T22:21:04.681Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T21-57-38-393Z-3lrcym | job f128be5b proposal call 1 (saved accepted) at 2026-11-10T22:12:41.656Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T21-57-38-393Z-3lrcym | job f128be5b proposal call 2 (saved accepted) at 2026-11-10T22:13:23.638Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T21-57-38-393Z-3lrcym | job f128be5b proposal call 3 (saved accepted) at 2026-11-10T22:13:49.884Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T21-57-38-393Z-3lrcym | job f128be5b proposal call 4 (saved accepted) at 2026-11-10T22:14:16.205Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T21-57-38-393Z-3lrcym | job f128be5b scenario review 1 at 2026-11-10T22:13:16.701Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T21-57-38-393Z-3lrcym | job f128be5b scenario review 2 at 2026-11-10T22:13:43.791Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T21-57-38-393Z-3lrcym | job f128be5b scenario review 3 at 2026-11-10T22:14:10.041Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T21-57-38-393Z-3lrcym | job f128be5b scenario review 4 at 2026-11-10T22:14:36.356Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T22-54-57-027Z-xpsbb1 | job 920e21e8 proposal call 1 (saved accepted) at 2026-11-10T23:03:58.400Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-10T22-54-57-027Z-xpsbb1 | job 920e21e8 scenario review 1 at 2026-11-10T23:04:13.889Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T00-26-16-109Z-ipthuz | job 962ab0f9 proposal call 1 (saved accepted) at 2026-11-11T00:50:26.267Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T00-26-16-109Z-ipthuz | job 962ab0f9 proposal call 2 (saved accepted) at 2026-11-11T00:51:29.172Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T00-26-16-109Z-ipthuz | job 962ab0f9 proposal call 3 (saved accepted) at 2026-11-11T00:52:18.872Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T00-26-16-109Z-ipthuz | job 962ab0f9 proposal call 4 (saved accepted) at 2026-11-11T00:52:53.243Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T00-26-16-109Z-ipthuz | job 962ab0f9 scenario review 1 at 2026-11-11T00:51:22.731Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T00-26-16-109Z-ipthuz | job 962ab0f9 scenario review 2 at 2026-11-11T00:52:09.655Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T00-26-16-109Z-ipthuz | job 962ab0f9 scenario review 3 at 2026-11-11T00:52:46.926Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T00-26-16-109Z-ipthuz | job 962ab0f9 scenario review 4 at 2026-11-11T00:53:22.621Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T00-26-16-109Z-ipthuz | job 9cac240a proposal call 1 (saved accepted) at 2026-11-11T00:46:27.482Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T00-26-16-109Z-ipthuz | job 9cac240a proposal call 2 (saved accepted) at 2026-11-11T00:46:56.281Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T00-26-16-109Z-ipthuz | job 9cac240a proposal call 3 (saved accepted) at 2026-11-11T00:47:16.424Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T00-26-16-109Z-ipthuz | job 9cac240a proposal call 4 (saved accepted) at 2026-11-11T00:47:36.578Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T00-26-16-109Z-ipthuz | job 9cac240a scenario review 1 at 2026-11-11T00:46:54.803Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T00-26-16-109Z-ipthuz | job 9cac240a scenario review 2 at 2026-11-11T00:47:08.440Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T00-26-16-109Z-ipthuz | job 9cac240a scenario review 3 at 2026-11-11T00:47:28.569Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T00-26-16-109Z-ipthuz | job 9cac240a scenario review 4 at 2026-11-11T00:47:48.732Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T03-20-52-773Z-66jqk4 | job f85b01c3 proposal call 1 (saved accepted) at 2026-11-11T03:31:50.542Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T03-20-52-773Z-66jqk4 | job f85b01c3 proposal call 2 (saved accepted) at 2026-11-11T03:32:44.842Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T03-20-52-773Z-66jqk4 | job f85b01c3 proposal call 3 (saved accepted) at 2026-11-11T03:33:39.615Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T03-20-52-773Z-66jqk4 | job f85b01c3 proposal call 4 (saved accepted) at 2026-11-11T03:34:15.638Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T03-20-52-773Z-66jqk4 | job f85b01c3 scenario review 1 at 2026-11-11T03:32:33.880Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T03-20-52-773Z-66jqk4 | job f85b01c3 scenario review 2 at 2026-11-11T03:33:28.226Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T03-20-52-773Z-66jqk4 | job f85b01c3 scenario review 3 at 2026-11-11T03:34:05.374Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T03-20-52-773Z-66jqk4 | job f85b01c3 scenario review 4 at 2026-11-11T03:34:41.726Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T07-47-25-097Z-c5c5u1 | job a25adaaa proposal call 1 (saved accepted) at 2026-11-11T08:00:00.700Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T07-47-25-097Z-c5c5u1 | job a25adaaa scenario review 1 at 2026-11-11T08:00:17.737Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T08-06-04-160Z-dv17lz | job 7b19b353 proposal call 1 (saved accepted) at 2026-11-11T08:20:29.808Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T08-06-04-160Z-dv17lz | job 7b19b353 proposal call 2 (saved accepted) at 2026-11-11T08:21:00.710Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T08-06-04-160Z-dv17lz | job 7b19b353 scenario review 1 at 2026-11-11T08:20:54.476Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T08-06-04-160Z-dv17lz | job 7b19b353 scenario review 2 at 2026-11-11T08:21:10.828Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T08-48-27-072Z-zuagv3 | job 49a94db8 proposal call 1 (saved invalid) at 2026-11-11T09:05:09.551Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: The proposal needs a non-empty "feature" title.) |
| 2026-11-11T08-48-27-072Z-zuagv3 | job 49a94db8 proposal call 2 (saved accepted) at 2026-11-11T09:05:16.958Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T08-48-27-072Z-zuagv3 | job 49a94db8 proposal call 3 (saved accepted) at 2026-11-11T09:05:50.583Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T08-48-27-072Z-zuagv3 | job 49a94db8 proposal call 4 (saved accepted) at 2026-11-11T09:06:18.556Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T08-48-27-072Z-zuagv3 | job 49a94db8 proposal call 5 (saved accepted) at 2026-11-11T09:06:47.686Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T08-48-27-072Z-zuagv3 | job 49a94db8 scenario review 1 at 2026-11-11T09:05:44.708Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T08-48-27-072Z-zuagv3 | job 49a94db8 scenario review 2 at 2026-11-11T09:06:12.722Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T08-48-27-072Z-zuagv3 | job 49a94db8 scenario review 3 at 2026-11-11T09:06:42.056Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T08-48-27-072Z-zuagv3 | job 49a94db8 scenario review 4 at 2026-11-11T09:07:07.309Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T08-48-27-072Z-zuagv3 | job 9542ee89 proposal call 1 (saved accepted) at 2026-11-11T08:59:46.368Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T08-48-27-072Z-zuagv3 | job 9542ee89 proposal call 2 (saved accepted) at 2026-11-11T09:00:26.218Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T08-48-27-072Z-zuagv3 | job 9542ee89 proposal call 3 (saved accepted) at 2026-11-11T09:00:56.098Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T08-48-27-072Z-zuagv3 | job 9542ee89 proposal call 4 (saved accepted) at 2026-11-11T09:01:29.722Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T08-48-27-072Z-zuagv3 | job 9542ee89 scenario review 1 at 2026-11-11T09:00:20.359Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T08-48-27-072Z-zuagv3 | job 9542ee89 scenario review 2 at 2026-11-11T09:00:50.570Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T08-48-27-072Z-zuagv3 | job 9542ee89 scenario review 3 at 2026-11-11T09:01:24.031Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T08-48-27-072Z-zuagv3 | job 9542ee89 scenario review 4 at 2026-11-11T09:01:54.662Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T10-38-00-935Z-t3w504 | job 1c44f603 proposal call 1 (saved accepted) at 2026-11-11T10:56:07.058Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T10-38-00-935Z-t3w504 | job 1c44f603 proposal call 2 (saved accepted) at 2026-11-11T10:57:22.196Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T10-38-00-935Z-t3w504 | job 1c44f603 proposal call 3 (saved accepted) at 2026-11-11T10:59:56.451Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T10-38-00-935Z-t3w504 | job 1c44f603 proposal call 4 (saved accepted) at 2026-11-11T11:01:09.371Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T10-38-00-935Z-t3w504 | job 1c44f603 scenario review 1 at 2026-11-11T10:56:51.939Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T10-38-00-935Z-t3w504 | job 1c44f603 scenario review 2 at 2026-11-11T10:59:25.582Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T10-38-00-935Z-t3w504 | job 1c44f603 scenario review 3 at 2026-11-11T11:00:40.052Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T10-38-00-935Z-t3w504 | job 1c44f603 scenario review 4 at 2026-11-11T11:03:12.518Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T12-22-07-557Z-r61via | job 1c44f603 proposal call 1 (saved accepted) at 2026-11-11T10:56:07.058Z | same decision as run 2026-11-11T10-38-00-935Z-t3w504 (the job record was carried into this resumed run) |
| 2026-11-11T12-22-07-557Z-r61via | job 1c44f603 proposal call 2 (saved accepted) at 2026-11-11T10:57:22.196Z | same decision as run 2026-11-11T10-38-00-935Z-t3w504 (the job record was carried into this resumed run) |
| 2026-11-11T12-22-07-557Z-r61via | job 1c44f603 proposal call 3 (saved accepted) at 2026-11-11T10:59:56.451Z | same decision as run 2026-11-11T10-38-00-935Z-t3w504 (the job record was carried into this resumed run) |
| 2026-11-11T12-22-07-557Z-r61via | job 1c44f603 proposal call 4 (saved accepted) at 2026-11-11T11:01:09.371Z | same decision as run 2026-11-11T10-38-00-935Z-t3w504 (the job record was carried into this resumed run) |
| 2026-11-11T12-22-07-557Z-r61via | job 1c44f603 scenario review 1 at 2026-11-11T10:56:51.939Z | same decision as run 2026-11-11T10-38-00-935Z-t3w504 (the job record was carried into this resumed run) |
| 2026-11-11T12-22-07-557Z-r61via | job 1c44f603 scenario review 2 at 2026-11-11T10:59:25.582Z | same decision as run 2026-11-11T10-38-00-935Z-t3w504 (the job record was carried into this resumed run) |
| 2026-11-11T12-22-07-557Z-r61via | job 1c44f603 scenario review 3 at 2026-11-11T11:00:40.052Z | same decision as run 2026-11-11T10-38-00-935Z-t3w504 (the job record was carried into this resumed run) |
| 2026-11-11T12-22-07-557Z-r61via | job 1c44f603 scenario review 4 at 2026-11-11T11:03:12.518Z | same decision as run 2026-11-11T10-38-00-935Z-t3w504 (the job record was carried into this resumed run) |
| 2026-11-11T16-45-52-018Z-88akbb | job 2c0c29e2 proposal call 1 (saved accepted) at 2026-11-11T16:59:00.591Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T16-45-52-018Z-88akbb | job 2c0c29e2 proposal call 2 (saved accepted) at 2026-11-11T17:00:39.632Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T16-45-52-018Z-88akbb | job 2c0c29e2 proposal call 3 (saved accepted) at 2026-11-11T17:02:18.172Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T16-45-52-018Z-88akbb | job 2c0c29e2 proposal call 4 (saved invalid) at 2026-11-11T17:04:02.803Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "Screen has a header", step "When I run the project command {string}": "bunx vite) |
| 2026-11-11T16-45-52-018Z-88akbb | job 2c0c29e2 proposal call 5 (saved accepted) at 2026-11-11T17:04:25.034Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T16-45-52-018Z-88akbb | job 2c0c29e2 proposal call 6 (saved accepted) at 2026-11-11T17:05:51.160Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T16-45-52-018Z-88akbb | job 2c0c29e2 scenario review 1 at 2026-11-11T16:59:38.468Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T16-45-52-018Z-88akbb | job 2c0c29e2 scenario review 2 at 2026-11-11T17:01:29.750Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T16-45-52-018Z-88akbb | job 2c0c29e2 scenario review 3 at 2026-11-11T17:02:58.587Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T16-45-52-018Z-88akbb | job 2c0c29e2 scenario review 4 at 2026-11-11T17:05:04.171Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T16-45-52-018Z-88akbb | job 2c0c29e2 scenario review 5 at 2026-11-11T17:06:30.043Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 1db307f8 proposal call 1 (saved accepted) at 2026-11-11T20:18:28.219Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 1db307f8 proposal call 2 (saved accepted) at 2026-11-11T20:20:52.741Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 1db307f8 proposal call 3 (saved accepted) at 2026-11-11T20:22:36.496Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 1db307f8 proposal call 4 (saved accepted) at 2026-11-11T20:24:53.234Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 1db307f8 scenario review 1 at 2026-11-11T20:19:34.045Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 1db307f8 scenario review 2 at 2026-11-11T20:21:44.643Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 1db307f8 scenario review 3 at 2026-11-11T20:23:25.459Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 1db307f8 scenario review 4 at 2026-11-11T20:25:44.693Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 7963075c proposal call 1 (saved invalid) at 2026-11-11T19:47:00.473Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: The proposal needs a non-empty "feature" title.) |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 7963075c proposal call 2 (saved accepted) at 2026-11-11T19:47:48.558Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 7963075c proposal call 3 (saved accepted) at 2026-11-11T19:49:28.024Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 7963075c proposal call 4 (saved accepted) at 2026-11-11T19:51:13.645Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 7963075c proposal call 5 (saved accepted) at 2026-11-11T19:53:25.787Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 7963075c scenario review 1 at 2026-11-11T19:48:48.030Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 7963075c scenario review 2 at 2026-11-11T19:50:12.073Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 7963075c scenario review 3 at 2026-11-11T19:51:54.095Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 7963075c scenario review 4 at 2026-11-11T19:54:23.131Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 8a7fb6a9 proposal call 1 (saved invalid) at 2026-11-11T19:28:58.209Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "Verify header uses Tailwind classes for a dark background", step "Given I look a) |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 8a7fb6a9 proposal call 2 (saved accepted) at 2026-11-11T19:29:39.965Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 8a7fb6a9 proposal call 3 (saved invalid) at 2026-11-11T19:31:35.410Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "Verify header uses Tailwind classes for a dark background", step "Given I look a) |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 8a7fb6a9 proposal call 4 (saved accepted) at 2026-11-11T19:32:20.848Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 8a7fb6a9 proposal call 5 (saved invalid) at 2026-11-11T19:34:32.442Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "Verify header uses Tailwind classes for a dark background", step "Given I look a) |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 8a7fb6a9 proposal call 6 (saved accepted) at 2026-11-11T19:35:17.846Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 8a7fb6a9 proposal call 7 (saved invalid) at 2026-11-11T19:37:29.711Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "Verify header uses Tailwind classes for a dark background", step "Given I render) |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 8a7fb6a9 proposal call 8 (saved accepted) at 2026-11-11T19:38:15.117Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 8a7fb6a9 scenario review 1 at 2026-11-11T19:30:20.040Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 8a7fb6a9 scenario review 2 at 2026-11-11T19:33:16.917Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 8a7fb6a9 scenario review 3 at 2026-11-11T19:36:13.969Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job 8a7fb6a9 scenario review 4 at 2026-11-11T19:39:09.260Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job db6d1baf proposal call 1 (saved accepted) at 2026-11-11T20:00:28.866Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job db6d1baf proposal call 2 (saved accepted) at 2026-11-11T20:02:42.358Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job db6d1baf proposal call 3 (saved accepted) at 2026-11-11T20:04:54.399Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job db6d1baf proposal call 4 (saved accepted) at 2026-11-11T20:07:10.666Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job db6d1baf proposal call 5 (saved accepted) at 2026-11-11T20:09:06.379Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job db6d1baf scenario review 1 at 2026-11-11T20:01:22.962Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job db6d1baf scenario review 2 at 2026-11-11T20:03:30.616Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job db6d1baf scenario review 3 at 2026-11-11T20:05:39.560Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job db6d1baf scenario review 4 at 2026-11-11T20:07:56.915Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T19-07-04-960Z-rr9vcm | job db6d1baf scenario review 5 at 2026-11-11T20:09:49.698Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T21-18-17-225Z-ac098s | job 27d00832 proposal call 1 (saved accepted) at 2026-11-11T21:31:17.738Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T21-18-17-225Z-ac098s | job 27d00832 scenario review 1 at 2026-11-11T21:31:39.903Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T22-05-13-161Z-v8tuaq | job 37ee6953 proposal call 1 (saved accepted) at 2026-11-11T22:24:58.417Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job 37ee6953 proposal call 2 (saved accepted) at 2026-11-11T22:26:35.226Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job 37ee6953 proposal call 3 (saved accepted) at 2026-11-11T22:28:32.012Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job 37ee6953 proposal call 4 (saved accepted) at 2026-11-11T22:30:15.746Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job 37ee6953 proposal call 5 (saved accepted) at 2026-11-11T22:31:58.020Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job 37ee6953 scenario review 1 at 2026-11-11T22:25:30.766Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job 37ee6953 scenario review 2 at 2026-11-11T22:27:27.393Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job 37ee6953 scenario review 3 at 2026-11-11T22:29:12.140Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job 37ee6953 scenario review 4 at 2026-11-11T22:30:54.272Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job 37ee6953 scenario review 5 at 2026-11-11T22:32:35.439Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job 7c22cb48 proposal call 1 (saved invalid) at 2026-11-11T22:56:15.695Z | unlabelled: the run has no diagnosis.md (saved reason: Scenario "keeps_working: Render App with Tailwind classes", step "Given I look at the proj) |
| 2026-11-11T22-05-13-161Z-v8tuaq | job 7c22cb48 proposal call 2 (saved accepted) at 2026-11-11T22:56:39.162Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job 7c22cb48 proposal call 3 (saved accepted) at 2026-11-11T22:58:39.818Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job 7c22cb48 proposal call 4 (saved accepted) at 2026-11-11T23:00:23.849Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job 7c22cb48 proposal call 5 (saved accepted) at 2026-11-11T23:02:06.783Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job 7c22cb48 scenario review 1 at 2026-11-11T22:57:30.704Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job 7c22cb48 scenario review 2 at 2026-11-11T22:59:30.559Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job 7c22cb48 scenario review 3 at 2026-11-11T23:01:08.062Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job 7c22cb48 scenario review 4 at 2026-11-11T23:02:50.177Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job cb130003 proposal call 1 (saved accepted) at 2026-11-11T22:44:28.886Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job cb130003 proposal call 2 (saved accepted) at 2026-11-11T22:46:44.895Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job cb130003 proposal call 3 (saved accepted) at 2026-11-11T22:48:38.560Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job cb130003 proposal call 4 (saved accepted) at 2026-11-11T22:50:25.334Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job cb130003 scenario review 1 at 2026-11-11T22:45:22.613Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job cb130003 scenario review 2 at 2026-11-11T22:47:38.317Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job cb130003 scenario review 3 at 2026-11-11T22:49:23.126Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job cb130003 scenario review 4 at 2026-11-11T22:51:04.134Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job eda4c99f proposal call 1 (saved accepted) at 2026-11-11T23:10:20.774Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job eda4c99f proposal call 10 (saved accepted) at 2026-11-11T23:25:53.361Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job eda4c99f proposal call 11 (saved invalid) at 2026-11-11T23:27:49.878Z | unlabelled: the run has no diagnosis.md (saved reason: Scenario "Verify Playwright E2E test file exists with alert assertion", step "Given I look) |
| 2026-11-11T22-05-13-161Z-v8tuaq | job eda4c99f proposal call 12 (saved accepted) at 2026-11-11T23:28:12.091Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job eda4c99f proposal call 13 (saved invalid) at 2026-11-11T23:29:46.529Z | unlabelled: the run has no diagnosis.md (saved reason: Every scenario is labelled keeps_working. At least one scenario must be labelled new: a be) |
| 2026-11-11T22-05-13-161Z-v8tuaq | job eda4c99f proposal call 14 (saved invalid) at 2026-11-11T23:30:35.006Z | unlabelled: the run has no diagnosis.md (saved reason: Scenario "Verify user flow with typed input and alert", step "Given I open the component i) |
| 2026-11-11T22-05-13-161Z-v8tuaq | job eda4c99f proposal call 15 (saved accepted) at 2026-11-11T23:31:35.429Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job eda4c99f proposal call 16 (saved accepted) at 2026-11-11T23:33:36.107Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job eda4c99f proposal call 17 (saved invalid) at 2026-11-11T23:35:06.858Z | unlabelled: the run has no diagnosis.md (saved reason: Every scenario is labelled keeps_working. At least one scenario must be labelled new: a be) |
| 2026-11-11T22-05-13-161Z-v8tuaq | job eda4c99f proposal call 18 (saved accepted) at 2026-11-11T23:36:06.677Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job eda4c99f proposal call 2 (saved accepted) at 2026-11-11T23:12:04.014Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job eda4c99f proposal call 3 (saved accepted) at 2026-11-11T23:13:28.189Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job eda4c99f proposal call 4 (saved accepted) at 2026-11-11T23:15:23.275Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job eda4c99f proposal call 5 (saved invalid) at 2026-11-11T23:17:39.353Z | unlabelled: the run has no diagnosis.md (saved reason: Scenario "Verify E2E test file exists and contains interaction", step "Given I look at the) |
| 2026-11-11T22-05-13-161Z-v8tuaq | job eda4c99f proposal call 6 (saved accepted) at 2026-11-11T23:18:22.131Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job eda4c99f proposal call 7 (saved invalid) at 2026-11-11T23:20:43.950Z | unlabelled: the run has no diagnosis.md (saved reason: Every scenario is labelled keeps_working. At least one scenario must be labelled new: a be) |
| 2026-11-11T22-05-13-161Z-v8tuaq | job eda4c99f proposal call 8 (saved accepted) at 2026-11-11T23:21:42.895Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job eda4c99f proposal call 9 (saved accepted) at 2026-11-11T23:23:49.117Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job eda4c99f scenario review 1 at 2026-11-11T23:11:18.670Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job eda4c99f scenario review 10 at 2026-11-11T23:32:33.640Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job eda4c99f scenario review 11 at 2026-11-11T23:34:22.698Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job eda4c99f scenario review 12 at 2026-11-11T23:37:06.125Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job eda4c99f scenario review 2 at 2026-11-11T23:12:45.866Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job eda4c99f scenario review 3 at 2026-11-11T23:14:06.792Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job eda4c99f scenario review 4 at 2026-11-11T23:16:17.501Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job eda4c99f scenario review 5 at 2026-11-11T23:19:15.385Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job eda4c99f scenario review 6 at 2026-11-11T23:22:36.039Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job eda4c99f scenario review 7 at 2026-11-11T23:24:44.477Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job eda4c99f scenario review 8 at 2026-11-11T23:26:45.856Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T22-05-13-161Z-v8tuaq | job eda4c99f scenario review 9 at 2026-11-11T23:29:02.456Z | unlabelled: the run has no diagnosis.md |
| 2026-11-11T23-41-14-309Z-7ucvha | job da59b177 proposal call 1 (saved invalid) at 2026-11-12T00:41:10.560Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "new": two scenarios have this name. Give every scenario its own name.) |
| 2026-11-11T23-41-14-309Z-7ucvha | job da59b177 proposal call 2 (saved invalid) at 2026-11-12T00:41:52.255Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "verify empty string count", step "When I call the function {string} in {string} ) |
| 2026-11-11T23-41-14-309Z-7ucvha | job da59b177 proposal call 3 (saved accepted) at 2026-11-12T00:42:47.503Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T23-41-14-309Z-7ucvha | job da59b177 proposal call 4 (saved accepted) at 2026-11-12T00:44:45.847Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T23-41-14-309Z-7ucvha | job da59b177 proposal call 5 (saved invalid) at 2026-11-12T00:46:49.409Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "verify whitespace normalization", step "Given I look at the project files": this) |
| 2026-11-11T23-41-14-309Z-7ucvha | job da59b177 proposal call 6 (saved accepted) at 2026-11-12T00:47:33.176Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T23-41-14-309Z-7ucvha | job da59b177 proposal call 7 (saved invalid) at 2026-11-12T00:49:35.758Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "verify whitespace normalization", step "Given I look at the project files": this) |
| 2026-11-11T23-41-14-309Z-7ucvha | job da59b177 proposal call 8 (saved accepted) at 2026-11-12T00:50:19.457Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T23-41-14-309Z-7ucvha | job da59b177 scenario review 1 at 2026-11-12T00:43:31.814Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T23-41-14-309Z-7ucvha | job da59b177 scenario review 2 at 2026-11-12T00:45:35.235Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T23-41-14-309Z-7ucvha | job da59b177 scenario review 3 at 2026-11-12T00:48:21.598Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T23-41-14-309Z-7ucvha | job da59b177 scenario review 4 at 2026-11-12T00:51:06.725Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T23-41-14-309Z-7ucvha | job eefe21e4 proposal call 1 (saved invalid) at 2026-11-12T00:56:48.260Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "verify feature file structure", step "Given I look at the project files": this i) |
| 2026-11-11T23-41-14-309Z-7ucvha | job eefe21e4 proposal call 2 (saved invalid) at 2026-11-12T00:57:40.044Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "verify feature file structure", step "Then the file {string} exists": "features/) |
| 2026-11-11T23-41-14-309Z-7ucvha | job eefe21e4 proposal call 3 (saved accepted) at 2026-11-12T00:57:56.419Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T23-41-14-309Z-7ucvha | job eefe21e4 proposal call 4 (saved invalid) at 2026-11-12T00:59:43.484Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "verify empty string returns zero", step "When I call the function {string} in {s) |
| 2026-11-11T23-41-14-309Z-7ucvha | job eefe21e4 proposal call 5 (saved accepted) at 2026-11-12T00:59:59.484Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T23-41-14-309Z-7ucvha | job eefe21e4 proposal call 6 (saved invalid) at 2026-11-12T01:02:02.650Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "keeps_working: count empty string", step "Given I call the function {string} in ) |
| 2026-11-11T23-41-14-309Z-7ucvha | job eefe21e4 proposal call 7 (saved invalid) at 2026-11-12T01:02:53.282Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "keeps_working: count empty string", step "When I call the function {string} in {) |
| 2026-11-11T23-41-14-309Z-7ucvha | job eefe21e4 proposal call 8 (saved accepted) at 2026-11-12T01:03:27.845Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T23-41-14-309Z-7ucvha | job eefe21e4 proposal call 9 (saved accepted) at 2026-11-12T01:05:28.746Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T23-41-14-309Z-7ucvha | job eefe21e4 scenario review 1 at 2026-11-12T00:58:27.604Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T23-41-14-309Z-7ucvha | job eefe21e4 scenario review 2 at 2026-11-12T01:00:39.383Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T23-41-14-309Z-7ucvha | job eefe21e4 scenario review 3 at 2026-11-12T01:04:07.572Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-11T23-41-14-309Z-7ucvha | job eefe21e4 scenario review 4 at 2026-11-12T01:06:18.238Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T01-58-38-164Z-twm6jh | job aaba10c9 proposal call 1 (saved accepted) at 2026-11-12T02:30:33.609Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T01-58-38-164Z-twm6jh | job aaba10c9 proposal call 2 (saved accepted) at 2026-11-12T02:31:32.221Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T01-58-38-164Z-twm6jh | job aaba10c9 proposal call 3 (saved accepted) at 2026-11-12T02:32:29.981Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T01-58-38-164Z-twm6jh | job aaba10c9 proposal call 4 (saved accepted) at 2026-11-12T02:33:27.703Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T01-58-38-164Z-twm6jh | job aaba10c9 scenario review 1 at 2026-11-12T02:31:02.606Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T01-58-38-164Z-twm6jh | job aaba10c9 scenario review 2 at 2026-11-12T02:32:00.818Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T01-58-38-164Z-twm6jh | job aaba10c9 scenario review 3 at 2026-11-12T02:32:58.789Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T01-58-38-164Z-twm6jh | job aaba10c9 scenario review 4 at 2026-11-12T02:33:56.189Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T03-16-36-176Z-cm9zin | job aaba10c9 proposal call 1 (saved accepted) at 2026-11-12T02:30:33.609Z | same decision as run 2026-11-12T01-58-38-164Z-twm6jh (the job record was carried into this resumed run) |
| 2026-11-12T03-16-36-176Z-cm9zin | job aaba10c9 proposal call 2 (saved accepted) at 2026-11-12T02:31:32.221Z | same decision as run 2026-11-12T01-58-38-164Z-twm6jh (the job record was carried into this resumed run) |
| 2026-11-12T03-16-36-176Z-cm9zin | job aaba10c9 proposal call 3 (saved accepted) at 2026-11-12T02:32:29.981Z | same decision as run 2026-11-12T01-58-38-164Z-twm6jh (the job record was carried into this resumed run) |
| 2026-11-12T03-16-36-176Z-cm9zin | job aaba10c9 proposal call 4 (saved accepted) at 2026-11-12T02:33:27.703Z | same decision as run 2026-11-12T01-58-38-164Z-twm6jh (the job record was carried into this resumed run) |
| 2026-11-12T03-16-36-176Z-cm9zin | job aaba10c9 scenario review 1 at 2026-11-12T02:31:02.606Z | same decision as run 2026-11-12T01-58-38-164Z-twm6jh (the job record was carried into this resumed run) |
| 2026-11-12T03-16-36-176Z-cm9zin | job aaba10c9 scenario review 2 at 2026-11-12T02:32:00.818Z | same decision as run 2026-11-12T01-58-38-164Z-twm6jh (the job record was carried into this resumed run) |
| 2026-11-12T03-16-36-176Z-cm9zin | job aaba10c9 scenario review 3 at 2026-11-12T02:32:58.789Z | same decision as run 2026-11-12T01-58-38-164Z-twm6jh (the job record was carried into this resumed run) |
| 2026-11-12T03-16-36-176Z-cm9zin | job aaba10c9 scenario review 4 at 2026-11-12T02:33:56.189Z | same decision as run 2026-11-12T01-58-38-164Z-twm6jh (the job record was carried into this resumed run) |
| 2026-11-12T08-02-22-353Z-vs5mqp | job 373d08a4 proposal call 1 (saved accepted) at 2026-11-12T09:13:31.961Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T08-02-22-353Z-vs5mqp | job 373d08a4 proposal call 2 (saved accepted) at 2026-11-12T09:14:41.157Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T08-02-22-353Z-vs5mqp | job 373d08a4 proposal call 3 (saved accepted) at 2026-11-12T09:15:55.361Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T08-02-22-353Z-vs5mqp | job 373d08a4 proposal call 4 (saved invalid) at 2026-11-12T09:17:27.961Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "counts words separated by spaces", step "Given I look at the project files": thi) |
| 2026-11-12T08-02-22-353Z-vs5mqp | job 373d08a4 proposal call 5 (saved accepted) at 2026-11-12T09:17:53.585Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T08-02-22-353Z-vs5mqp | job 373d08a4 scenario review 1 at 2026-11-12T09:14:06.400Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T08-02-22-353Z-vs5mqp | job 373d08a4 scenario review 2 at 2026-11-12T09:15:20.688Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T08-02-22-353Z-vs5mqp | job 373d08a4 scenario review 3 at 2026-11-12T09:16:35.771Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T08-02-22-353Z-vs5mqp | job 373d08a4 scenario review 4 at 2026-11-12T09:18:35.959Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T08-02-22-353Z-vs5mqp | job 78026487 proposal call 1 (saved accepted) at 2026-11-12T09:22:05.815Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T08-02-22-353Z-vs5mqp | job 78026487 proposal call 2 (saved invalid) at 2026-11-12T09:23:45.952Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "new", step "When I run the project command {string}": "node src/index.ts 'hello ) |
| 2026-11-12T08-02-22-353Z-vs5mqp | job 78026487 proposal call 3 (saved accepted) at 2026-11-12T09:23:57.226Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T08-02-22-353Z-vs5mqp | job 78026487 proposal call 4 (saved invalid) at 2026-11-12T09:25:20.702Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Scenario "prints word count for text passed as argument", step "When I run the project com) |
| 2026-11-12T08-02-22-353Z-vs5mqp | job 78026487 proposal call 5 (saved accepted) at 2026-11-12T09:25:28.655Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T08-02-22-353Z-vs5mqp | job 78026487 proposal call 6 (saved accepted) at 2026-11-12T09:26:59.305Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T08-02-22-353Z-vs5mqp | job 78026487 scenario review 1 at 2026-11-12T09:22:39.877Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T08-02-22-353Z-vs5mqp | job 78026487 scenario review 2 at 2026-11-12T09:24:27.369Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T08-02-22-353Z-vs5mqp | job 78026487 scenario review 3 at 2026-11-12T09:26:07.461Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T08-02-22-353Z-vs5mqp | job 78026487 scenario review 4 at 2026-11-12T09:27:36.749Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T12-36-19-678Z-572c8x | job 9b33a055 proposal call 1 (saved accepted) at 2026-11-12T12:56:27.681Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T12-36-19-678Z-572c8x | job 9b33a055 proposal call 2 (saved accepted) at 2026-11-12T12:57:40.356Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T12-36-19-678Z-572c8x | job 9b33a055 proposal call 3 (saved accepted) at 2026-11-12T12:59:19.726Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T12-36-19-678Z-572c8x | job 9b33a055 proposal call 4 (saved accepted) at 2026-11-12T13:00:58.520Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T12-36-19-678Z-572c8x | job 9b33a055 scenario review 1 at 2026-11-12T12:57:05.363Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T12-36-19-678Z-572c8x | job 9b33a055 scenario review 2 at 2026-11-12T12:58:26.760Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T12-36-19-678Z-572c8x | job 9b33a055 scenario review 3 at 2026-11-12T13:00:04.430Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T12-36-19-678Z-572c8x | job 9b33a055 scenario review 4 at 2026-11-12T13:01:42.412Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T12-36-19-678Z-572c8x | job a4f008b6 proposal call 1 (saved accepted) at 2026-11-12T13:06:00.338Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T12-36-19-678Z-572c8x | job a4f008b6 proposal call 10 (saved invalid) at 2026-11-12T13:20:49.598Z | unlabelled: its diagnosis.md does not say whether this decision was right (saved reason: Every scenario is labelled keeps_working. At least one scenario must be labelled new: a be) |
| 2026-11-12T12-36-19-678Z-572c8x | job a4f008b6 proposal call 11 (saved accepted) at 2026-11-12T13:21:13.796Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T12-36-19-678Z-572c8x | job a4f008b6 proposal call 12 (saved accepted) at 2026-11-12T13:22:56.847Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T12-36-19-678Z-572c8x | job a4f008b6 proposal call 13 (saved accepted) at 2026-11-12T13:24:39.636Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T12-36-19-678Z-572c8x | job a4f008b6 proposal call 2 (saved accepted) at 2026-11-12T13:07:30.370Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T12-36-19-678Z-572c8x | job a4f008b6 proposal call 3 (saved accepted) at 2026-11-12T13:09:06.409Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T12-36-19-678Z-572c8x | job a4f008b6 proposal call 4 (saved accepted) at 2026-11-12T13:10:49.122Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T12-36-19-678Z-572c8x | job a4f008b6 proposal call 5 (saved accepted) at 2026-11-12T13:12:26.125Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T12-36-19-678Z-572c8x | job a4f008b6 proposal call 6 (saved accepted) at 2026-11-12T13:14:09.702Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T12-36-19-678Z-572c8x | job a4f008b6 proposal call 7 (saved accepted) at 2026-11-12T13:15:51.578Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T12-36-19-678Z-572c8x | job a4f008b6 proposal call 8 (saved accepted) at 2026-11-12T13:17:34.040Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T12-36-19-678Z-572c8x | job a4f008b6 proposal call 9 (saved accepted) at 2026-11-12T13:19:18.837Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T12-36-19-678Z-572c8x | job a4f008b6 scenario review 1 at 2026-11-12T13:06:49.347Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T12-36-19-678Z-572c8x | job a4f008b6 scenario review 10 at 2026-11-12T13:21:57.025Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T12-36-19-678Z-572c8x | job a4f008b6 scenario review 11 at 2026-11-12T13:23:39.797Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T12-36-19-678Z-572c8x | job a4f008b6 scenario review 12 at 2026-11-12T13:25:23.561Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T12-36-19-678Z-572c8x | job a4f008b6 scenario review 2 at 2026-11-12T13:08:12.249Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T12-36-19-678Z-572c8x | job a4f008b6 scenario review 3 at 2026-11-12T13:09:53.055Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T12-36-19-678Z-572c8x | job a4f008b6 scenario review 4 at 2026-11-12T13:11:28.073Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T12-36-19-678Z-572c8x | job a4f008b6 scenario review 5 at 2026-11-12T13:13:12.214Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T12-36-19-678Z-572c8x | job a4f008b6 scenario review 6 at 2026-11-12T13:14:54.169Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T12-36-19-678Z-572c8x | job a4f008b6 scenario review 7 at 2026-11-12T13:16:36.625Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T12-36-19-678Z-572c8x | job a4f008b6 scenario review 8 at 2026-11-12T13:18:19.536Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T12-36-19-678Z-572c8x | job a4f008b6 scenario review 9 at 2026-11-12T13:20:07.473Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T15-25-06-342Z-ihrhde | job 933708ab proposal call 1 (saved accepted) at 2026-11-12T15:49:20.084Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T15-25-06-342Z-ihrhde | job 933708ab scenario review 1 at 2026-11-12T15:50:01.167Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T18-42-25-658Z-7ffwv2 | job 87718d9f proposal call 1 (saved accepted) at 2026-11-12T19:04:27.688Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T18-42-25-658Z-7ffwv2 | job 87718d9f scenario review 1 at 2026-11-12T19:05:10.376Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T18-42-25-658Z-7ffwv2 | job c853b1f7 proposal call 1 (saved accepted) at 2026-11-12T19:08:32.388Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T18-42-25-658Z-7ffwv2 | job c853b1f7 scenario review 1 at 2026-11-12T19:09:13.319Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T18-42-25-658Z-7ffwv2 | job dbdf320e proposal call 1 (saved accepted) at 2026-11-12T19:14:34.186Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T18-42-25-658Z-7ffwv2 | job dbdf320e proposal call 2 (saved accepted) at 2026-11-12T19:16:02.776Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T18-42-25-658Z-7ffwv2 | job dbdf320e scenario review 1 at 2026-11-12T19:15:23.917Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T18-42-25-658Z-7ffwv2 | job dbdf320e scenario review 2 at 2026-11-12T19:16:42.192Z | unlabelled: its diagnosis.md does not say whether this decision was right |
| 2026-11-12T20-02-04-832Z-wjb23c | job b0f9f5a3 proposal call 1 (saved accepted) at 2026-11-12T20:41:10.475Z | unlabelled: the run has no diagnosis.md |
| 2026-11-12T20-02-04-832Z-wjb23c | job b0f9f5a3 scenario review 1 at 2026-11-12T20:41:45.287Z | unlabelled: the run has no diagnosis.md |
