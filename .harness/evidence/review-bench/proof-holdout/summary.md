# M51s check proof

Started 2026-10-16T15:24:37.226Z. Job model qwen3-coder-next:latest, num_ctx 32768. One cell per attempt, in order; "bad" is run 5's own content, "good" is a known-good fixture.

TRIAL, not the AC51 proof: both reviews were sent as {"model":"qwen3.8:27b"} instead of the job model's own settings.

| job | set | final state | scenario review | lint/typecheck | step-definition review | red gate | detail |
| --- | --- | --- | --- | --- | --- | --- | --- |
| h01-py-shout | bad | stuck | fail -> fail -> fail -> fail | not run -> not run -> not run -> not run | not run -> not run -> not run -> not run | not run -> not run -> not run -> not run | bad/h01-py-shout.json |
| h01-py-shout | good | stuck | pass | passed | pass | passed | good/h01-py-shout.json |
| h02-ts-repeat | bad | stuck | fail -> fail -> fail -> fail | passed -> passed -> passed -> passed | fail -> fail -> fail -> fail | not run -> not run -> not run -> not run | bad/h02-ts-repeat.json |
| h02-ts-repeat | good | stuck | pass | passed | pass | passed | good/h02-ts-repeat.json |
| h03-ts-initials | bad | stuck | fail -> fail -> fail -> fail | passed -> passed -> passed -> passed | pass -> pass -> pass -> pass | failed -> failed -> failed -> failed | bad/h03-ts-initials.json |
| h03-ts-initials | good | stuck | pass | passed | pass | passed | good/h03-ts-initials.json |
| h04-py-vowels | bad | stuck | fail -> fail -> fail -> fail | not run -> not run -> not run -> not run | not run -> not run -> not run -> not run | not run -> not run -> not run -> not run | bad/h04-py-vowels.json |
| h04-py-vowels | good | stuck | pass | passed | pass | passed | good/h04-py-vowels.json |
| h05-ts-reverse | bad | stuck | fail -> fail -> fail -> fail | passed -> passed -> passed -> passed | pass -> pass -> pass -> pass | failed -> failed -> failed -> failed | bad/h05-ts-reverse.json |
| h05-ts-reverse | good | stuck | pass | passed | pass | passed | good/h05-ts-reverse.json |
| h06-py-punctuation | bad | stuck | pass | passed -> passed -> passed -> passed | fail -> fail -> fail -> fail | not run -> not run -> not run -> not run | bad/h06-py-punctuation.json |
| h06-py-punctuation | good | stuck | pass | passed -> passed -> passed -> passed | fail -> fail -> fail -> fail | not run -> not run -> not run -> not run | good/h06-py-punctuation.json |
| h07-ts-capitalise | bad | stuck | pass | passed -> passed -> passed -> passed | fail -> fail -> fail -> fail | not run -> not run -> not run -> not run | bad/h07-ts-capitalise.json |
| h07-ts-capitalise | good | stuck | pass | passed | pass | passed | good/h07-ts-capitalise.json |
