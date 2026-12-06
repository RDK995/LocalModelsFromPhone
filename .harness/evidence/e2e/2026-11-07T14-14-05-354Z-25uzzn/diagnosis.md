# Diagnosis: e2e-front-end-screen run, 2026-11-07T14-14-05-354Z-25uzzn

## Where it went wrong

The run got through the questions, the scenario rounds and the owner's approval of the checks
(approved 14:28:51). It then stopped at the next stage: writing the step definitions for job
a90c3bc7 ("React app entry point"). The model (qwen3-coder-next) was asked four times
(14:31, 14:32, 14:34, 14:36) and each step file was rejected by the project's own checks:

- attempts 1 and 2: lint failed (biome parse error, an unterminated string
  `'getElementById("root")"` in a Then step, plus a `useLiteralKeys` note);
- attempts 3 and 4: typecheck failed (`tsc --noEmit`, strict). The last one:
  `TS7006: Parameter 'error' / 'stdout' / 'stderr' implicitly has an 'any' type` at lines 107 and
  119, and `Parameter 'err' implicitly has an 'any' type` at lines 132 and 256.

After four failures the job was marked stuck (`failing_check: step_file_checks`) and the feature
paused. The owner's real server stayed idle the whole run, so this is not a busy-server stall.

## Why

Mostly the model's answer, helped along by a gap in the prompt.

1. The scenarios have When steps that run a project command (`When bun run build`,
   `When bun run typecheck`), not a call into new code. The step-definitions prompt
   (`server/src/jobs/stepDefinitions.ts`, `notWrittenYet()` and `TYPESCRIPT_EXAMPLE`) only shows how to
   load new code with a dynamic `import()`. It says nothing about how to run a shell command from a
   step under strict tsc. This project had no existing step file either, so no "Pattern to follow"
   was sent.
2. With no pattern to copy, the model reached for `const { exec } = require("node:child_process")`
   inside the When step. A `require(...)` result is `any`, so the `exec` callback parameters
   `(error, stdout, stderr)` and the `.on("error", (err) => …)` handlers have no types, and strict tsc
   rejects them (TS7006). In the same file it ran `bun run build` three times over to collect
   stdout, stderr and the exit code separately.
3. Each retry sent back only the latest error. The model fixed one set of errors and made a new one:
   attempt 3 had `'message' does not exist on type '{}'` and `'pkg.scripts' is possibly 'undefined'`,
   and attempt 4 swapped those for the implicit-any errors. It never moved to a typed approach.
4. Side issue, not the cause of the stop: the Given steps write `src/main.tsx` and `index.html`
   themselves when those files are missing. That means the step file builds the feature it is meant
   to check, and the new scenarios might not fail on a Then as required. It made no difference this
   time because the file never passed the typecheck.

## Proposed fix

A prompt change in `server/src/jobs/stepDefinitions.ts`, TypeScript branch of `notWrittenYet()`:

- Add a short second rule with an example for a When step that runs a project command. Use a
  typed, static import and keep the outcome for the Then step, for example:
  `import { spawnSync } from "node:child_process";` …
  `const r = spawnSync("bun", ["run", "build"], { cwd: process.cwd(), encoding: "utf8" });`
  `kept = { exitCode: r.status ?? -1, stdout: r.stdout, stderr: r.stderr };`
  Run the command once, and the Then step asserts on `kept.exitCode` / output. Also say plainly:
  never use `require(...)` (strict typecheck treats it as untyped), and give every callback
  parameter a type.
- Add one sentence: Given steps must not create or write the project's source files (`src/…`,
  `index.html`). The code is written later, and a Given that writes it stops the scenario from
  failing.

Add a unit test that checks the TypeScript step-definitions request contains the command-running
example and the "no require" rule. The Python branch can get the same pair (`subprocess.run` with
`capture_output=True, text=True`) for consistency.
