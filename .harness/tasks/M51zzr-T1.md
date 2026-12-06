TASK M51zzr-T1 — step-definition guidance: per-scenario reset, no swallowed step-file errors

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: prompt-text change in one production file plus a new API test with the existing fake-Ollama pattern; the wording must keep the red-gate rules consistent.

Goal:
Change the step-definition request's guidance (server/src/jobs/stepDefinitions.ts, NOT_WRITTEN_YET / PYTHON_EXAMPLE / TYPESCRIPT_EXAMPLE / notWrittenYet, lines ~450-520) so that it no longer teaches the two M51zzi try 7 traps, and prove it through the server API with a scripted fake Ollama.

Background (why):
In M51zzi try 7 (.harness/evidence/M51zzi/try7/diagnosis.md) the model copied the examples:
- job 02 (TypeScript): a module-level `let title` like the example's `let result` (stepDefinitions.ts:482) was never reset, so a value set in one scenario leaked into the next (*keeps working*) scenario, making it unpassable.
- job 05 (Python): `context.greet_func` was set in one Given only; reading it in the When inside the example's catch-all `try/except Exception` (stepDefinitions.ts:467-471) turned the step file's OWN AttributeError into a kept "result", so the Then failed as if it were a real assertion failure and the red gate accepted it.

Relevant Requirements:
- .harness/requirements.md FR67 (line 606 onward) and AC78 (lines 1468-1476): "the step-definition request's TypeScript example resets its kept state for each scenario, ... neither example keeps an error raised by the step file itself (such as a missing `context` attribute) as a result for the `Then`, and ... the instructions say each `When` reads only what its own scenario set".

Acceptance Criteria (M51zzr-AC1):
- Through the server API with a scripted fake Ollama, run without the live Mac: the step-definition request sent to the model
  (a) has a TypeScript example that resets its kept state for each scenario (e.g. a cucumber `Before(() => { result = undefined; })` hook, with `Before` added to the import; or an equivalent per-scenario reset);
  (b) in neither the TypeScript nor the Python example does an error raised by the step file itself (such as a missing `context` attribute, or reading a variable the scenario never set) become a kept result for the `Then`: the example reads what it needs from `context` / its own variables OUTSIDE the try, and the try/except (try/catch) wraps only the lookup/import of the not-yet-written code and the call to it, with the comment saying only the new code's error is kept;
  (c) the instructions (text, not only the examples) say each `When` reads only what its own scenario set (its own Given steps), never a value left over from an earlier scenario, and that an error from the step file itself must not be caught and kept for the Then.
- The test asserts on the request text actually captured by the fake Ollama for both a TypeScript job and a Python job (assert the specific new sentences/code lines exist AND that the old trap shapes are gone, e.g. the Python example no longer has `context.result = farewell(context.name)` inside the try; the TypeScript example contains the reset).
- Keep the existing guidance otherwise intact: the dynamic import of a path in a string variable (TypeScript), importlib.import_module + getattr (Python), "keep the result (or the error)" for the NOT-YET-WRITTEN code so the Then fails on an assertion, strict typecheck rules, unused-import rule (the Python example must still import only the names it uses; a TypeScript example importing `Before` must use it).
- The examples must stay valid code: the TypeScript example must pass `tsc --strict` shape (Before, When, Then all used; `result` typed `unknown`), the Python example must remain pyright-strict clean in shape (no unused imports, typed parameters).

Relevant Files:
- server/src/jobs/stepDefinitions.ts (lines 450-575)
- Precedent API tests inspecting the request sent to a fake Ollama: server/src/http/jobsLibraryStepRequest.test.ts (describe at line 101, its at 108-220), server/src/http/jobsMislabelSendBack.test.ts (fakeOllama at line 29), server/src/http/jobsRedGate.test.ts
- .harness/evidence/M51zzi/try7/diagnosis.md (background only)

Files Allowed To Change:
- server/src/jobs/stepDefinitions.ts
- server/src/http/jobsStepGuidance.test.ts (new)
- server/src/http/jobsRedGate.test.ts (ONLY the FAREWELL_STEPS constant, lines ~121-140, and its comment; owner OK 2026-10-23, see below)
- .harness/evidence/M51zzr-T1-worker.log

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour (do not change the red gate, the review, or any other request).
- Do not introduce dependencies. Do not weaken or edit existing tests, with ONE owner-approved exception (owner decision 2026-10-23, verbatim choice "Yes, update it (Recommended)" to "Can I update that old test?"): in server/src/http/jobsRedGate.test.ts, update the FAREWELL_STEPS constant (lines ~121-140, "the example the step-definition request shows for the TypeScript kit, copied verbatim") to be a verbatim copy of the NEW TypeScript example, and update its comment if needed. Nothing else in that file changes: the M51c-AC1 test must still assert `expect(first).toContain(FAREWELL_STEPS)` (the example is shown to the model) and still use FAREWELL_STEPS as the fake model's step-file reply, so it still proves the new example really passes the real tsc and cucumber-js red gate. No other existing test may be edited; if any other existing test fails, stop and return FAIL with its name.
- Resume from parked work: an earlier attempt's work is parked at .harness/evidence/M51zzr/T1-parked/ — `git apply .harness/evidence/M51zzr/T1-parked/stepDefinitions.patch` (from the repo root) and copy T1-parked/jobsStepGuidance.test.ts to server/src/http/jobsStepGuidance.test.ts. Read both and check they meet the acceptance criteria above before relying on them; fix them if not.
- The M51c-AC1 test is slow (real tsc + cucumber-js); one earlier filtered run (`-t M51c-AC1`) hit a 240 s timeout before reaching its assertion. Confirm it actually PASSES (not times out) in the packet's Tests run, and report its pass line and duration.
- Red -> Green -> Refactor (read /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/engineering-practices.md).
- Another worker is concurrently editing server/src/jobs/trimOutput.ts and its tests in the same tree: do not touch those files.
- Never run the full server suite (~16 min, over the shell cap). Never run anything in the background. No live Mac job, no server restart, do not touch .harness/evidence/M51zzi/.
- Commit nothing; do not stash/reset/checkout. The orchestrator commits.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsStepGuidance.test.ts src/http/jobsLibraryStepRequest.test.ts src/http/jobsRedGate.test.ts src/jobs/redGate.test.ts src/jobs/redGatePython.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
