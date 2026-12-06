# T3 handoff
Done: helper written at .harness/evidence/M63zzzzzj/replay-reviews.ts (13 reviews x 2 models = 26 replays; models gemma4:31b and qwen3.8:27b-q8_0, both installed). `--list` shows plan.
In flight: a backgrounded `bun ... replay-reviews.ts --max 2` (task bf3ppe8gi) started; nothing saved yet at handoff.
Next: run `bun .harness/evidence/M63zzzzzj/replay-reviews.ts --max 2` repeatedly (resumable) until `--list` shows all saved; then `--report`; then edit the SKIPPED_PLACEHOLDER line in review-models.md (skipped: g48dmq has no job files; 572c8x and vs5mqp only last review of each job; earlier runs and 7ucvha not replayed). Then run the Tests command (orchestrator updated the out-of-scope check to `git diff --name-only 8add64d0 -- . ':!.harness' | (! grep .)`).
Note: --report overwrites review-models.md, so apply the skipped-list edit after the final --report.
