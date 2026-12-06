# M51s check proof

Started 2026-10-16T12:50:31.858Z. Job model qwen3-coder-next:latest, num_ctx 32768. One cell per attempt, in order; "bad" is run 5's own content, "good" is a known-good fixture.

TRIAL, not the AC51 proof: both reviews were sent as {"model":"qwen3.6:35b-a3b","think":true,"numPredict":24576,"numCtx":40960} instead of the job model's own settings.

| job | set | final state | scenario review | lint/typecheck | step-definition review | red gate | detail |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 01-ts-farewell | bad | stuck | fail -> fail -> fail -> fail | passed (fixed automatically) -> failed -> passed (fixed automatically) -> passed (fixed automatically) | pass -> not run -> pass -> pass | failed -> not run -> failed -> failed | bad/01-ts-farewell.json |
| 01-ts-farewell | good | stuck | pass | passed | pass | passed | good/01-ts-farewell.json |
| 02-ts-greet-title | bad | stuck | fail -> fail -> fail -> fail | not run -> passed (fixed automatically) | not run -> pass | not run -> passed | bad/02-ts-greet-title.json |
| 02-ts-greet-title | good | stuck | pass | passed | pass | passed | good/02-ts-greet-title.json |
| 03-ts-greet-hi-impossible | bad | stuck | pass | passed (fixed automatically) | pass | passed | bad/03-ts-greet-hi-impossible.json |
| 03-ts-greet-hi-impossible | good | stuck | pass | passed | pass | passed | good/03-ts-greet-hi-impossible.json |
| 04-py-farewell | bad | stuck | fail -> fail -> fail -> fail | passed (fixed automatically) | pass | passed | bad/04-py-farewell.json |
