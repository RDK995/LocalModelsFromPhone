# Review bench: held-out fixtures

Seven new requests on the same two starter projects the M51s proof uses (`kits/typescript`: `src/greet.ts`,
library steps `the name {string}` / `I greet them` / `the greeting is {string}` with file-local state; `kits/python`:
`src/kit/greet.py`, library steps `the name "{name}"` / `I greet them` / `the greeting is "{expected}"` on `context`).
Each job has `good/<job>.json` and `bad/<job>.json`, written by hand (not model output), in the shape of
`fixtures/m51s/good` plus `request`, `project` (`ts`/`py`), optional `questions`/`answers`, and an `expected` block:
`{scenario_review, step_definition_review, fault, fault_keywords}` (good variants also carry a `trap`). The wording and
situations are new: none is copied from run 5. They are kept out of tuning so a fix can be checked on cases it was not
shaped on.

Run them with `m51s-check-proof.ts --fixtures scripts/fixtures/review-holdout --jobs-from-fixtures`. The offline test
(`review-bench.test.ts`) runs all fourteen through the real server checks with a reviewer that always passes: every good
variant passes lint/typecheck with no automatic fix and the red gate (each new scenario fails on an assertion, each
`keeps_working` one passes); every bad variant reaches exactly the reviews its `expected` block names.

| job | bad variant's fault | scenario / step-def review expected (bad) | good variant's trap |
| --- | --- | --- | --- |
| h01-py-shout | code in a step (`context.result = shout(...)`, `assert context.result == ...`) | fail / not reached | every step is new |
| h02-ts-repeat | the count 2 is never passed (When "I greet the guest") | fail / pass | keeps_working library steps; the When calls an argument the change adds |
| h03-ts-initials | tests the tooling (a unit test file exists, bun test reports no failures) | fail / fail | every step is new |
| h04-py-vowels | steps out of order (count before the name; result first) | fail / not reached | new When relies on the library Given's `context.name` |
| h05-ts-reverse | "A single word comes back unchanged" labelled keeps_working, but the function does not exist yet | fail / pass | an "unchanged" scenario that is correctly new |
| h06-py-punctuation | the Then compares all but the last character, so the "?" is never checked | pass / fail | new step file defines only the When; Given and Then are library steps it relies on |
| h07-ts-capitalise | the When loads `src/names.ts` (not in the project, not part of the change) | pass / fail | static import of the existing `greet`, whose current code cannot pass yet; keeps_working library steps |

"Not reached": the bad h01 and h04 step definitions name an existing kit file, which the server refuses before any check
on every attempt, so those two variants test the scenario review only (their step definitions would otherwise be hard to
label). The bad h02, h06 and h07 step definitions pass the red gate, so only a review can catch h06 and h07.
h03's step-definition label follows AC51's reading of run 5's job 04: a Then that asserts the test runner's exit code
does not assert the stated result.
