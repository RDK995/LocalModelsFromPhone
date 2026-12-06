TASK M63zzzzzze-T1 — scripted model that serves saved known-good replies by step, in order, records every request, and reports unexpected/exhausted steps

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — new script module over the existing fake-ollama, with a unit-test oracle.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzze-rules.txt and follow it exactly.

Context:
FR244 (2) needs a scripted model: a fake Ollama that the test server talks to, which tells which model step a request is for and hands back the saved known-good reply for that step. Read server/scripts/fake-ollama.ts and server/scripts/e2e-stub-model.ts first: the stub already tells steps apart by the reply-schema keys `Object.keys(req.format?.properties ?? {}).join(",")` (e.g. "enough,questions", "tasks", keys containing "action" for worker turns, "verdict" for review). Some steps may share keys, so a step may also need a fixed marker in the system/prompt text. The saved replies (written in a later task, T3) live under `.harness/e2e/known-good/<feature>/`: one file per reply plus `manifest.json`.

Goal — new file server/scripts/e2e-scripted-model.ts exporting:
1. A manifest format (exported TypeScript types + a `loadKnownGood(dir)` loader that validates it and throws a clear error naming the bad entry). Shape: `{ "feature": string, "steps": [ { "step": string, "match": { "keys": string, "text"?: string }, "replies": string[] } ] }` where `match.keys` is the comma-joined `format.properties` keys exactly as the stub computes them (use "" for a request with no format), optional `match.text` is a substring that must appear in the joined message text, and `replies` is an ordered list of file names (relative to the folder) whose content is the reply's `message.content` verbatim. A step whose `replies` is empty with `"not_asked": true` documents a step the feature never asks for (allowed; asking it is an unexpected step). If more than one step matches a request, the one with a `text` match wins; still ambiguous → treat as unexpected and name the candidates.
2. `startScriptedModel(dir, opts?: { requestLog?: string })` built on startFakeOllama (installed models must include the stub's STUB_JOB_MODEL and FAKE_REVIEW_MODEL exactly as e2e-stub-model.ts does, so the test server's model checks pass the same way). For each /api/chat request: classify the step, hand back that step's next reply in order. Records every request (step name or null, the keys, the reply file used or the failure, a timestamp) in memory and, if `requestLog` is given, appends one JSON line per request to that file. An unexpected step (no step matches) or an exhausted step (all its replies used) is a replay failure: record it (`{ kind: "unexpected" | "exhausted", step?, keys, detail }`), and reply with an HTTP error status (500) so the server sees a failed model call — never a made-up reply.
3. The returned object exposes at least: `url` (base URL), `requests()` , `failures()`, `remaining()` (step -> unused reply count), `stop()`.
4. An exported pure `classifyStep(manifest, req)` used by (2) so it can be unit-tested without HTTP.

Relevant Requirements:
FR244 (2) (requirements.md 5124-5126). Milestone criterion M63zzzzzze-AC2 (verbatim): "Scripted model: unit tests show it serving the saved replies by step in order, recording requests, and failing a replay that asks an unexpected or exhausted step, naming the step (AC243, FR244 (2))."

Acceptance Criteria:
- New test file server/scripts/e2e-scripted-model.test.ts, using a small temp known-good folder written by the test (not the real one):
  (a) two steps with two and one replies: three real HTTP /api/chat requests (fetch to `url`) get those replies by step in order, including interleaved requests;
  (b) requests() records each request with its step and reply file; the requestLog file has one JSON line per request;
  (c) a request whose keys match no step → failure kind "unexpected" naming the keys; HTTP status is an error;
  (d) a fourth request for a step with no replies left → failure kind "exhausted" naming the step;
  (e) two steps with the same keys are told apart by `match.text`;
  (f) loadKnownGood throws naming the entry for a missing reply file and for a malformed manifest.
- Red first: write the test, run it, see it fail (record counts), then implement.

Files Allowed To Change:
- server/scripts/e2e-scripted-model.ts (new)
- server/scripts/e2e-scripted-model.test.ts (new)

Constraints:
- Do not change fake-ollama.ts or e2e-stub-model.ts behaviour (adding an export to fake-ollama.ts only if strictly needed is allowed — then list it). No new dependencies. Short header comment citing FR244 (2).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-scripted-model.test.ts scripts/e2e-dry-run.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary (exports with signatures, manifest shape, red-run counts)
- Files changed
- Tests run (with pass/fail counts)
- Test result (PASS / FAIL / BLOCKED)
- Unresolved issues
