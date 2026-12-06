# M51s check proof

Started 2026-10-16T14:14:37.251Z. Job model qwen3-coder-next:latest, num_ctx 32768. One cell per attempt, in order; "bad" is run 5's own content, "good" is a known-good fixture.

TRIAL, not the AC51 proof: both reviews were sent as {"model":"nemotron3:33b"} instead of the job model's own settings.

| job | set | final state | scenario review | lint/typecheck | step-definition review | red gate | detail |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 01-ts-farewell | bad | stuck | fail -> fail -> fail -> fail | passed (fixed automatically) -> failed -> passed (fixed automatically) -> passed (fixed automatically) | fail -> not run -> fail -> fail | not run -> not run -> not run -> not run | bad/01-ts-farewell.json |
| 01-ts-farewell | good | stuck | fail -> fail -> fail -> fail | passed -> passed -> passed -> passed | fail -> fail -> fail -> fail | not run -> not run -> not run -> not run | good/01-ts-farewell.json |
| 02-ts-greet-title | bad | stuck | fail -> fail -> fail -> fail | not run -> passed (fixed automatically) -> passed (fixed automatically) -> passed (fixed automatically) | not run -> fail -> fail -> fail | not run -> not run -> not run -> not run | bad/02-ts-greet-title.json |
| 02-ts-greet-title | good | stuck | fail -> fail -> fail -> fail | passed -> passed -> passed -> passed | fail -> fail -> fail -> fail | not run -> not run -> not run -> not run | good/02-ts-greet-title.json |
| 03-ts-greet-hi-impossible | bad | stuck | fail -> fail -> fail -> fail | passed (fixed automatically) -> passed (fixed automatically) -> passed (fixed automatically) -> passed (fixed automatically) | fail -> fail -> fail -> fail | not run -> not run -> not run -> not run | bad/03-ts-greet-hi-impossible.json |
| 03-ts-greet-hi-impossible | good | stuck | fail -> fail -> fail -> fail | passed -> passed -> passed -> passed | fail -> fail -> fail -> fail | not run -> not run -> not run -> not run | good/03-ts-greet-hi-impossible.json |
| 04-py-farewell | bad | stuck | fail -> fail -> fail -> fail | passed (fixed automatically) -> passed (fixed automatically) -> passed (fixed automatically) -> passed (fixed automatically) | fail -> fail -> fail -> fail | not run -> not run -> not run -> not run | bad/04-py-farewell.json |
| 04-py-farewell | good | stuck | fail -> fail -> fail -> fail | passed -> passed -> passed -> passed | fail -> fail -> fail -> fail | not run -> not run -> not run -> not run | good/04-py-farewell.json |
| 05-py-greet-shout | bad | stuck | fail -> fail -> fail -> fail | passed (fixed automatically) -> passed (fixed automatically) -> passed (fixed automatically) -> passed (fixed automatically) | fail -> fail -> fail -> fail | not run -> not run -> not run -> not run | bad/05-py-greet-shout.json |
| 05-py-greet-shout | good | stuck | fail -> fail -> fail -> fail | passed -> passed -> passed -> passed | fail -> fail -> fail -> fail | not run -> not run -> not run -> not run | good/05-py-greet-shout.json |
| 06-py-greet-default | bad | stuck | fail -> fail -> fail -> fail | passed (fixed automatically) -> passed (fixed automatically) -> passed (fixed automatically) -> passed (fixed automatically) | fail -> fail -> fail -> fail | not run -> not run -> not run -> not run | bad/06-py-greet-default.json |
| 06-py-greet-default | good | stuck | fail -> fail -> fail -> fail | passed -> passed -> passed -> passed | fail -> fail -> fail -> fail | not run -> not run -> not run -> not run | good/06-py-greet-default.json |
