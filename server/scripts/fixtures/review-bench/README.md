# Review bench

A test bench for the two check reviews (scenario review, step-definition review): capture the exact requests the server
builds, turn them into labelled cases, then replay the cases against any model or prompt quickly, without running jobs.

1. **Capture** (`m51s-check-proof.ts --capture <dir>`): the proof runs the jobs through the real server; each forwarded
   review call is saved to `<dir>/<set>/<job>/<call>-<n>.json` (request as built, request as sent, reply, thinking,
   done_reason, eval_count, wall time). Run it once for the tuning sets and once for the held-out sets into the same dir.
2. **Build** (`review-bench-build.ts --capture <dir>`): one case per distinct request in
   `cases/<split>/<set>-<job>-<call>-<k>.json`, split `tuning` (the twelve M51s sets, labelled by `labels-tuning.json`) or
   `holdout` (labelled by `fixtures/review-holdout/*/<job>.json` `expected`).
3. **Bench** (`review-bench.ts --out <dir>`): asks each case once, scores the verdict, flags fault keywords in the
   reasons (a hint only), writes `summary.md` / `summary.json`. Try a fix with `--system-prompt-file [<call>=]<file>` or
   `--variant <name>` (a module in `scripts/review-bench-variants/` exporting `transform(request, case)`).

`labels-tuning.json`: written from AC51 and the run 5 content (see `fixtures/m51s/README.md`). Job 03's bad scenario
review is "unsure" (not scored): AC51 names no scenario fault for it, and whether its extra step `verify the greeting
starts with "Hi, "` breaks the "plain sentences" rule is a judgement call. Job 05's bad step definitions are labelled
pass from their content (the fault is the label in the proposal only).
