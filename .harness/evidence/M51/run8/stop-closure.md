# M51 run 8 stop closure (T43, read-only)

(a) `pgrep -fl m51-live-jobs`: empty output, exit 1 (no driver running).
(b) `test -e .harness/evidence/M51/run8/live-run.exit`: exit 1 (absent, as expected).
(c) results.json / results.md list jobs 01-ts-farewell, 02-ts-greet-title, 03-ts-greet-hi-impossible, 04-py-farewell. `records/` holds 01-ts-farewell.json, 02-ts-greet-title.json, 03-ts-greet-hi-impossible.json, 04-py-farewell.json. No 05 or 06 record.
(d) Last 15 lines of live-run.log (verbatim):

```
2026-10-18T16:55:37.828Z 04-py-farewell: running/-/working/task 0
2026-10-18T16:55:47.845Z 04-py-farewell: running/-/working/task 1
2026-10-18T16:57:58.649Z 04-py-farewell: waiting_for_you/task_question/working/task 1
2026-10-18T16:57:58.658Z 04-py-farewell: task question answered with option 0: Create both files and re-run the test
2026-10-18T16:58:00.662Z 04-py-farewell: running/-/working/task 1
2026-10-18T16:58:14.279Z 04-py-farewell: waiting_for_you/package/working/task 1
2026-10-18T16:58:14.291Z 04-py-farewell: package request src@0.0.0: refuse
2026-10-18T16:58:16.297Z 04-py-farewell: running/-/working/task 1
2026-10-18T16:58:57.905Z 04-py-farewell: stuck/-/working/task 1
2026-10-18T16:58:57.907Z 04-py-farewell: ended stuck in 398.7s, 74 model calls, branch ken-code/f786e7c0-c1a0-413b-b1aa-aff8bc6367a8
2026-10-18T16:58:57.915Z 05-py-greet-shout: job 14ec0a41-2e2c-4481-bcdd-2f40344455a0 asked for
2026-10-18T16:58:57.917Z 05-py-greet-shout: clarifying/-/-/task -
2026-10-18T16:59:01.924Z 05-py-greet-shout: waiting_for_you/answers/-/task -
2026-10-18T16:59:01.935Z 05-py-greet-shout: answered 1 question(s)
2026-10-18T16:59:03.938Z 05-py-greet-shout: clarifying/-/-/task -
```

(e) GET /v1/jobs saved as `server-jobs-at-close.json` (queue_mode `start_at_once`); GET of job 14ec0a41-... saved as `05-at-close.json`.

Jobs per state at close (53 total): stuck 48, thrown_away 3, waiting_for_you 1, ready_for_sign_off 1.
(The one ready_for_sign_off job is 5a0bb434-dec2-4978-80f4-22274740ff0d, m51-py, not from run 8.)

Job 05 (14ec0a41-2e2c-4481-bcdd-2f40344455a0) at close:
- "state": "waiting_for_you"
- "waiting_for": "approval"
- "stage": null
- "questions": 1 question, "What is the current implementation of the `greet` function in `src/kit/greet.py`?" (options A, B, C suggested, D)
- "answers": [{"question": 0, "option": 2, "at": "2026-10-18T16:59:01.926Z"}]
- "proposals": 1 proposal ("n": 1, "at": "2026-10-18T17:05:13.022Z", feature "greet function with optional loud keyword argument", scenarios new_loud_true (new) and existing_default_greeting (keeps_working))
- "current_task": null; "stuck": null

Does 05 hold the one-job queue? `server/src/jobs/jobQueue.ts` line 21-22:
```
const holdsQueue = (j: Job): boolean =>
  j.state === "running" || j.state === "interrupted" || j.state === "stopped" || (j.state === "waiting_for_you" && (j.waiting_for === "package" || j.waiting_for === "task_question"));
```
05 is waiting_for_you with waiting_for "approval", which is not "package" or "task_question", so it does NOT hold the queue.
