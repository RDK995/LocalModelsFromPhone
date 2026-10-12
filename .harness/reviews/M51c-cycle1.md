# M51c review, cycle 1

Scope: full milestone, `git diff 9814fe5 HEAD` on m51c-python-red-gate-request (HEAD 613525d).

Validation re-run by the reviewer at 613525d: `cd server && bun test && bun run typecheck` gave 1007 pass, 0 fail across 91 files (494.8s), and tsc --noEmit exited 0. Full output is in .harness/evidence/M51c-review.log.

Architecture: the change stays inside server/src/jobs (stepDefinitions.ts, the C4 job component) and its API tests. The red gate and kits/ are unchanged. No drift found.

## Acceptance criteria

Acceptance Criterion:
M51c-AC1: Through the server API with a scripted fake Ollama, for both the TypeScript and the Python kit, the step-definition request tells the model that the code the new steps exercise does not exist yet (or does not yet have the new behaviour), that the kit's typecheck is strict (for Python: pyright strict, so no unused imports), and shows how a step definition reaches not-yet-written code so that the typecheck passes and the scenario fails on a Then assertion rather than at import or in a Given/When step; a test asserts this on the captured request.

Implementation Evidence:
server/src/jobs/stepDefinitions.ts: `NOT_WRITTEN_YET`, `PYTHON_EXAMPLE`, `TYPESCRIPT_EXAMPLE` and `notWrittenYet(language)`, pushed into the user message by `stepDefinitionsRequest` (`parts.push(notWrittenYet(language))`).

Test Evidence:
server/src/http/jobsRedGate.test.ts "M51c-AC1" (TypeScript: the captured request contains the not-written-yet text, "tsc in strict mode", the dynamic import, try/catch, "fail on a Then assertion", the verbatim example, and no "pyright"; the example passes the real tsc/cucumber gate on attempt 1 while src/farewell.ts is absent). server/src/http/jobsRedGatePython.test.ts "M51c-AC1" (Python: "pyright in strict mode", "an unused import", importlib.import_module, try/except Exception, the verbatim example, and no "tsc"). Both pass in the reviewer's run.

Result:
PASS

Acceptance Criterion:
M51c-AC2: Through the API with a scripted fake Ollama on a project created from the Python kit, using the kit's real `uv run pyright` and behave, a step-definition answer for a new `farewell` function that reaches `kit.farewell` the way the request shows passes the red gate (typecheck clean, every scenario fails on a Then assertion) and the job goes on to planning.

Implementation Evidence:
The `PYTHON_EXAMPLE` in stepDefinitions.ts. The red gate itself is unchanged.

Test Evidence:
server/src/http/jobsRedGatePython.test.ts "M51c-AC2": gate "attempt 1: passed", src/kit/farewell.py absent, the step file is in frozen_checks, `job.stage === "planning"`, and a model call with step "plan" was made. It passes in the reviewer's run.

Result:
PASS

Acceptance Criterion:
M51c-AC3: In the same setting, a step-definition answer with a top-level `from kit.farewell import farewell` (the rerun's job 04 shape) still fails the red gate as compile_error, and the next step-definition request carries the pyright error text back to the model; `cd server && bun test && bun run typecheck` exits 0.

Implementation Evidence:
The existing red gate and retry path, unchanged. No production change was needed.

Test Evidence:
server/src/http/jobsRedGatePython.test.ts "M51c-AC3": compile_error on attempt 1; the second step-definition request contains "kit.farewell" and "could not be resolved"; attempt 2 passes. The reviewer's full-suite and typecheck run exited 0 (1007 pass).

Result:
PASS

## Findings

Severity:
IMPORTANT

Problem:
The Python step-definition request now gives the model two instructions that contradict each other. The new M51c text says: "leave out of the behave import line any of given/when/then that your file does not use". The request still also carries the M51a lines "Pattern to follow (... copy its import line exactly ...)" and "Use exactly this import: from behave import given, then, when  # pyright: ignore[...]". The system message adds "Use the decorators/functions exactly as the pattern file imports them". A step file that defines only When and Then steps (the usual shape, and the shape of the example the request itself shows) cannot follow both. If the model copies the import "exactly", pyright strict rejects the file with `Import "given" is not accessed (reportUnusedImport)`. That is the same class of error as the rerun's job 06 failure (`Import "then" is not accessed`), which this milestone's Outcome names as one of the failures it fixes. The contradiction was noticed during T1 and written down as a follow-up for "a later change", but no milestone owns that change, so it would go into M51's third live run as it stands.

Evidence:
server/src/jobs/stepDefinitions.ts, `stepDefinitionsRequest`: the `Pattern to follow ... copy its import line exactly` and `Use exactly this import: ${l}` parts, and the system message ("Use the decorators/functions exactly as the pattern file imports them"). Compare `notWrittenYet("python")` ("leave out of the behave import line any of given/when/then that your file does not use"). The test server/src/http/jobsRedGatePython.test.ts "M51c-AC1" asserts that both texts are present (`expect(first).toContain("Use exactly this import: from behave import given, then, when")`). milestones.md M51c Follow-ups, the T1 (worker) bullet.

Why it matters:
The milestone exists to stop the live job model failing the red gate on typecheck errors before a third six-job run, which needs a fresh owner OK and real time. A small local model given "use exactly this import" next to "leave out unused names" may well follow the first one, and then fail the same way job 06 did. That would use up the third run on a failure this milestone set out to remove, even though fixing it now is a few lines of request wording.

Suggested correction:
Make the request say one consistent thing. For Python, reword the M51a import line, for example: "Import the step decorators from this line, keeping only the ones your file uses (pyright strict rejects unused imports): from behave import given, then, when  # pyright: ignore[reportUnknownVariableType]". Change "copy its import line exactly" in the Pattern line, and the system message's "exactly as the pattern file imports them", to say the names, module and case must match the pattern but unused names are left out. The TypeScript wording can stay, or get the same change for consistency, because tsc strict does not flag unused imports here. Update the M51a/M51c assertions in jobsRedGatePython.test.ts (and jobsRedGate.test.ts if the shared wording changes) to match. Add one assertion that the Python request no longer tells the model to copy the import line unchanged. Then remove the T1 follow-up bullet.
