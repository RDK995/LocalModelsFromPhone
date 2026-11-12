## Where it went wrong

The feature questions, the feature plan and the feature checks all finished. The run stopped in the first job ("Implement core logic and tests", job 9d19c0af) while it was writing the job's own checks (the scenario proposal). The job became stuck with "The model gave no usable scenario proposal in 3 attempts" and the feature paused. The owner's real server stayed idle the whole run, so this is not a busy-server stall.

The proposal calls, in order:

1. Proposal call 1 (coder): one extra scenario calling `countWords` with `"line one\nline two"`. The code refused it because a text value may not hold a line break (`checkBlank` "text", `server/src/jobs/checkMenu.ts:528`).
2. Proposal call 2: a valid proposal (`"one\ttwo   three"` → `"3"`). The plan was fine.
3. Scenario review (reviewer model): **fail**. It objected to all three scenarios, the two approved feature checks included, for the same thing: the Given step "the project folder has a package.json" is "irrelevant to the behaviour of counting words".
4. Proposal calls 3 and 4 (rewrite after the review): to drop that Given, the coder put the When step "I look at the project files" in the Given group. The code refused both times: "this is a When step, so it belongs in the When group, not Given". The move-to-its-own-group fix (FR172 (4), `checkMenu.ts:731-761`) won't move a step if that leaves Given empty.
5. Proposal call 5: went back to the package.json Given, but used the newline value again (`"first\tsecond\nthird"`). It was refused for the line break, and that was the third and last attempt.

## Why

The job's own work never had a fault. It got stuck because the code let an objection through that no rewrite could fix, then refused the only rewrites the model could make:

- **The menu has only one Given step.** On the TypeScript check menu (`TYPESCRIPT_MENU`, `checkMenu.ts:28`), "the project folder has a package.json" is the only Given phrase, and the menu proposal schema makes every group hold at least one step (`menuProposalSchema`, `checkMenu.ts:632`, `minItems: 1`). So every scenario has to start with that exact Given. The reviewer's complaint was about how the steps are written, which its own prompt tells it not to judge (`scenarioReviewRequest`, `jobs.ts:5441`). The reviewer model ignored that line. But the code handed the objection to the proposer as a "fix every point" send-back (`jobs.ts:5134-5148`), and the proposer cannot answer it. It cannot remove the only Given, and it may not touch the two approved feature checks at all; they are put in by code, and the proposer is told not to write them again.
- **The schema lets the model put any phrase in any group.** The structured-output schema uses one enum of all 37 phrases for given, when and then alike (`checkMenu.ts:628`). So the model could put a When phrase under Given, and the validator refused it after the fact. That cost two of the three attempts.
- **Newline values.** A word counter naturally wants to test line breaks, but a menu text value must be one line. Nothing in the menu says so, and the schema doesn't enforce it, so the model tried it twice. Each refusal message quotes the raw value with its line break inside it, so the reason line is cut short ("...": "line one") in the stuck record and in the steps-tried list.

The two models' answers were the trigger: the reviewer gave a wording-only objection, and the coder tried newlines and a When step under Given. But the failure class is in the code. It forwards an objection nothing can satisfy, and its schema allows replies it then refuses.

## Proposed fix

Code fixes, deterministic, in this order:

1. **Set aside review objections nothing can satisfy** (`jobs.ts`, next to the FR172 (5) browser set-aside at about line 5066). For a menu job, drop a reviewer reason (and log an event, as the browser set-aside does) when:
   (a) it names a put-in feature check and is not marked untestable. The proposer can't rewrite those, and the untestable case already goes to the FR130 send-back; or
   (b) the only thing it objects to is a step every scenario must have: the menu's only Given phrase, when the menu has exactly one Given. Detect this by code: the reason quotes that phrase or says "Given", and the scenario's given group is just that one step.
   If nothing is left, the review counts as passed. In this run, every reason falls under (a) or (b), so proposal call 2 would have been offered for approval.
2. **Give each group its own phrase list in the schema** (`menuProposalSchema`, `checkMenu.ts:624`). Build the given, when and then step schemas with an enum of only that keyword's phrases (plus library phrases for their keyword). A When phrase under Given then can't be produced at all, which removes the refusal at `checkMenu.ts:752`/`804` as a failure class. As a backstop in the validator: when moving a misplaced step would empty Given and the menu has one Given, put that Given in first instead of refusing.
3. **Make the one-line rule part of the schema** for text values, and show the value escaped in the refusal. Add a no-line-break `pattern` (`^[^\n\r]*$`) to `args` items in the menu schema where the model backend honours it. Either way, have the `checkBlank` refusals in `checkMenu.ts` print the value JSON-escaped (`JSON.stringify`) and say "it holds a line break". That way the reason no longer gets cut at the first line in steps_tried and the stuck record. The rule itself (one line) is kept, because a Gherkin step value can't hold a raw newline.

No prompt-only change is proposed. Fix 1 alone would have let this run carry on.
