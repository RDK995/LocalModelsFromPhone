# M28 cycle 1 review - CHANGES REQUIRED (SUBSTANTIVE: live proof incomplete; no code defect)
Validation: boot-readiness-check PASS; /api/ps now qwen3.8:27b (log .harness/evidence/M28-review.log).

| AC | Result | Evidence |
|---|---|---|
| AC1 | PASS | Owner "Do it" verbatim in M28-T8.md and milestones; M28-T8-readiness.log, M28-a4-apips-0-start.json (qwen3.5:35b-a3b, non-coding); readiness script PASS now; HEAD = 5e86404 + .harness only. |
| AC2 | FAIL | No /api/ps capture at the qwen3-coder load (checkpoint 1 missed); run started from qwen3.8:27b, not the AC1 chat model. Flip list and 2-message chat shown in screenshots. |
| AC3 | FAIL | /api/ps only taken 21 min later (qwen3.8:27b) and the "earlier chat model" is not the AC1 model; chat list top-12 rows same before/after, no coding chat (partial). |
| AC4 | FAIL | Models/Coding/terminal look, banner, older chat 'code' tag shown (AC4-2b), but no screenshot of the new coding chat's 'code' tag; "each coding conversation" unproven. |
| AC5 | PASS | AC5-7 (Models, Chat, today's look) and AC5-8 (chat list) screenshots. |

## Finding 1
Severity: BLOCKER
Problem: AC2 not demonstrated as written: no /api/ps at the load, wrong starting model.
Evidence: .harness/evidence/M28-a4-apips-* (only start and 12:48 after-run); ollama log excerpt.
Why it matters: criterion requires /api/ps confirmation; screenshots/app label are not that.
Suggested correction: re-run the phone steps (M28-T11 packet) holding checkpoints, starting from the checked model; or owner amends the criteria explicitly.

## Finding 2
Severity: BLOCKER
Problem: AC3 /api/ps check not made at flip-back; earlier model differs from AC1 model.
Evidence: M28-a4-apips-3-after-run-1248.json.
Why it matters: criterion unproven.
Suggested correction: same re-run with checkpoint 2.

## Finding 3
Severity: IMPORTANT
Problem: AC4 new coding chat 'code' tag has no screenshot.
Evidence: M28-a4-AC2-5*.png, AC4-2b (only older chat).
Why it matters: criterion says each coding conversation shows the tag.
Suggested correction: capture coding list after the chat in the re-run.
