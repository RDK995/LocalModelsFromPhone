# Diagnosis: e2e-word-count, run 2026-11-06T12-43-11-873Z-cyc9ta

## What failed

The runner's reason (report.md): "job 332ac26e-d36c-44ae-b650-3296d4f561e1 became stuck: The model gave no usable scenario proposal in 3 attempts.; the feature became paused: Job 1 (Job 1) is stuck: The model gave no usable scenario proposal in 3 attempts."

Everything before job 1 passed (project, question rounds, plan, plan approval, the request rewrite). Job 1 was stuck at its scenario-proposal step, with failing_check "scenario_proposal".

## Where

- server/src/jobs/jobs.ts:57 `MAX_PROPOSAL_ATTEMPTS = 3`; the retry loop at jobs.ts:3463; the stuck message built at jobs.ts:3644-3645.
- server/src/jobs/scenarios.ts:368 `checkProposal` rejects a reply with no non-empty "feature" ("The proposal needs a non-empty \"feature\" title.").
- server/scripts/e2e-stub-model.ts:76-77: for a `feature,scenarios` request, `if (planted) return "{}";` (the model stand-in).
- server/scripts/e2e-dry-run.ts:26-28: the PLAN marks the second feature (index 1, this one) as `planted: true`; line 94 calls `stub.begin(step.planted)`.

## Why

The model stand-in (`job-model:test`) answered every proposal request with the literal text `{}`. In the job file, the three `proposal` model calls each have `outcome: "invalid"`, `reply: "{}"`, `reply_chars: 2`. The server checked each reply, found no "feature" title, and recorded `steps_tried`: "attempt 1/2/3: reply rejected - The proposal needs a non-empty \"feature\" title." After the third attempt it set the job stuck (`stuck.output: "{}"`), which paused the feature (`pause_reason`, choices try_again/skip/replan/stop).

The earlier calls in this run were normal: the `questions` call replied `{"questions":[]}` (ok), and the feature-level calls (`fake-review:latest`) were all ok. Only the job-level proposal call was bad, and the stub's own header comment and code show that this is deliberate: it is the planted failure, not a fault that arose by itself. The run's requests.jsonl shows the HTTP side was healthy throughout (all 200/201), and the stuck state was reached 0.4 s into the run, so there is no timing or environment cause.

## Proposed fix

The fault is in the model stand-in, not the product. The product did what it should: it rejected an empty reply, retried 3 times, marked the job stuck with a clear reason, and paused the feature with sensible choices.

If the goal is to get this feature to pass: change the stub so the planted flag is not set for this feature, or make the planted reply valid. In server/scripts/e2e-stub-model.ts line 77, replace `if (planted) return "{}";` with the normal branch (`proposalOf(ANN_REWRITTEN)`), or call `stub.begin(false)` for index 1 in server/scripts/e2e-dry-run.ts:27. Clearing the plant for this feature would turn the dry run into two passes, so this should be done only if the loop's routine is meant to test a real repair.

If the goal is to test the loop's diagnosing and repair routine: nothing is broken. This is the intended planted failure, and the right outcome of the diagnosis is "the stand-in returns `{}` on purpose".

What the product could still do better (optional, not needed for this failure): the stuck message does not say what the model actually replied. The reason text shows only "no usable scenario proposal", and the reply `{}` is only visible in `stuck.output` and `model_calls`. Putting a short excerpt of the last reply into the owner-facing reason would make a real failure easier to read.

## Confidence and what would confirm it

High confidence (about 95 percent) that the cause is the stub's planted `{}` reply. The evidence is direct: three `invalid` proposal calls with `reply: "{}"` in the job file, matching the stub's `if (planted) return "{}"` and the `planted: true` entry for feature index 1.

What would confirm it: re-running this feature with `stub.begin(false)` (or with the planted line removed) should give a valid proposal on the first attempt (the stub replies `proposalOf(checkFor(...))`, then the rewritten Ann scenario on the second call) and the job should move past scenario_proposal. I did not run anything; this is from reading only.

## Inputs read

- /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/dry-run/2026-11-06T12-43-11-873Z-cyc9ta/report.md
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/dry-run/2026-11-06T12-43-11-873Z-cyc9ta/runner.log
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/dry-run/2026-11-06T12-43-11-873Z-cyc9ta/feature.json
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/dry-run/2026-11-06T12-43-11-873Z-cyc9ta/git-log.txt
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/dry-run/2026-11-06T12-43-11-873Z-cyc9ta/requests.jsonl (printed truncated per line)
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/dry-run/2026-11-06T12-43-11-873Z-cyc9ta/jobs/332ac26e-d36c-44ae-b650-3296d4f561e1.json
- /Users/ryankenny/Projects/CodingHarnessv2/server/scripts/e2e-stub-model.ts (lines 1-12, 56-80, 95-106)
- /Users/ryankenny/Projects/CodingHarnessv2/server/scripts/e2e-dry-run.ts (grep of "plant" lines only)
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/scenarios.ts (lines 360-370)
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/jobs.ts (grep matches only, lines 57, 3463, 3644-3645)
