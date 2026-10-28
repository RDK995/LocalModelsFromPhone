# M63c-T4 diagnosis: flaky jobsSplitReplay04.test.ts (M51zzn-AC3)

Commit: 9897e29b (branch m63c-feature-cards)

## CAUSE=TEST_WAIT

## Symptom

`TypeError: undefined is not an object (evaluating 'splitCalls[0].outcome')` at
server/src/http/jobsSplitReplay04.test.ts:95 (pre-fix line). `splitCalls[0]` is undefined: the job snapshot the
test reads has no "split" model call at all (not a call missing its `outcome`). So the verifier's guess was close but
not exact - the entry is never half-written; the test's snapshot is simply older than the entry.

## Production side (behaves correctly, in a defined order)

server/src/jobs/jobs.ts, split loop (`for attempt ... MAX_SPLIT_ATTEMPTS`, lines ~2501-2556):
1. jobs.ts:2532 - `chatLogged(...)` sends split request 1 (the fake pushes it onto `requests`, test:23).
2. jobs.ts:2533-2549 - validatePlan refuses it; `outcome = "invalid"`.
3. jobs.ts:2552 - `job.model_calls.push({ step: "split", outcome, ... })`.
4. jobs.ts:2554 - `this.save(job)` -> jobStore.ts:313-317, synchronous `writeFileSync` + `renameSync` (atomic).
5. Next iteration: jobs.ts:2525 `await this.ensureJobModel`, then jobs.ts:2532 sends split request 2.

So the "split" entry (with `outcome`) is on disk strictly before split request 2 is sent. `GET /v1/jobs/{id}` reads
from disk (jobs.ts:754-756 `get` -> `store.load`). No unawaited write, no lost update, no ordering gap.

## Test side (the race)

`waitUntil` (test:41-52) fetches the job first (test:44) and only then evaluates the predicate (test:45). The
predicate used at test:84 ignores the job and checks the fake's `requests` array, which the server fills in-process.
While the test awaits the GET response / `.json()` (test:44), the event loop keeps running the job: it can record the
split call, save, and send split request 2. The predicate then sees 2 split requests and returns the snapshot taken
before step 3 above - which has no split call -> `splitCalls[0]` undefined at test:95.

## Proof

Temporary probe (removed, not left behind): `await Bun.sleep(300)` inserted between test:44 and test:45 (widening the
window between snapshot and check). With the original line 84: failed first run with the exact same TypeError at the
`splitCalls[0].outcome` line. With the fix applied and the probe still in: 2 pass / 0 fail. Probe then deleted
(`grep -c TEMP-PROBE` = 0; `git diff` shows only the fix).

## Fix (test only, waiting only)

test:84 now waits with the same `waitUntil` + predicate (its return value ignored), then does a fresh
`GET /v1/jobs/{id}` and reads that. Because the server saves the split entry before sending request 2, a read taken
after request 2 was seen always holds the entry. No assertion or expected value changed; timeouts unchanged.

Other tests in the file: the other `waitUntil` calls (test:77, test:80) use predicates on the snapshot itself, so they
do not share the race. Only this one test was edited.
