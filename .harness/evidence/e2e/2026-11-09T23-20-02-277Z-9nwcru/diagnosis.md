# Diagnosis: run 2026-11-09T23-20-02-277Z-9nwcru (e2e-front-end-screen)

The owner's real server stayed idle for the whole run, so this is not a busy-server stall.

## Where it went wrong

The second job (6ad305b1…, "add a text input and Submit button in src/components/MessageForm.tsx") stopped at
23:39:00 in the working stage, task 1. It was waiting for `task_question`, which the runner does not answer:
"How should the MessageForm component be exported to fix the typecheck error?"

What happened before that, from the job's `checks` and `events`:

1. The approved, frozen scenario "MessageForm renders a text input and a Submit button" uses the menu step
   `When I render the component "MessageForm" in "src/components/MessageForm.tsx"`. That step renders the
   **named** export `MessageForm`.
2. After the task split, the red stage accepted `src/components/MessageForm.test.tsx` (23:38:20, `red_passed`),
   and that file became a protected test. Line 3 imports the component as the **default** export
   (`import MessageForm from './MessageForm'`). The typecheck at 23:38:54 shows this: TS2613 "has no default export.
   Did you mean to use `import { MessageForm } …`".
3. Green attempt 1 (23:38:31) and attempt 2 (23:38:46): the worker used a default export. Lint, typecheck and the
   unit test passed, but the scenario failed: `"src/components/MessageForm.tsx" has no export named "MessageForm"
   that is a component function`.
4. Green attempt 3 (23:38:52–54): the worker switched to a named export. The scenario then passed, but
   `bun run typecheck` failed on the protected test's default import (TS2613).
5. The worker cannot edit the protected test or the frozen scenario. So it asked the owner which export to use,
   and the job waited.

## Why

Two things the job had already locked asked for different shapes of the same file. The frozen scenario needs a
named export called `MessageForm`. The protected red-stage test needs a default export. With only one of them,
one check always fails. (Exporting both would have worked, but the worker did not find that.)

The first cause is the model's answer: the scenario writer picked the named-component step, and the test writer
used a default import. But the code let these two disagree. Nothing at the red stage compares the test file's
import of a task file with the way the frozen scenarios render that same file. So the test got protected while
it already contradicted a frozen check, and the green stage had no clean way out.

A side issue that did not cause the failure: the runner's log and report show the job's own questions as
`"undefined"`. In `server/scripts/e2e-runner.ts` (`answerJobQuestions`, about line 420), the runner reads
`q.question`, but the job stores each question's text in `q.text`.

## Proposed fix

This is a code fix. It checks and auto-corrects in code and does not change any prompt wording.

1. **Check the red test against the frozen scenarios, and correct its import (main fix).** In the red stage, the
   server already looks at a test's shape (`server/src/jobs/redTestShape.ts`, called from the red gate in
   `server/src/jobs/taskRedGreen.ts`). Add a pure helper next to those checks, for example
   `scenarioExportMismatches(testFile, source, frozenFeatureText)`. For each frozen
   `I render|open the component "X" in "F"` step whose file F is one of the task's files, it finds the test's
   import of F (resolved the same way `testUsesTaskFiles` resolves imports):
   - If the scenario needs the named export `X` and the test only imports F by default
     (`import X from './F'`), rewrite that one import line to `import { X } from './F'` before the test is checked
     and protected, and record an event (for example `red_import_aligned`).
   - If the scenario uses the default-export step (`I render the component in "F"`) and the test only uses a named
     import, rewrite it the other way.
   - If the import cannot be rewritten mechanically (for example, a namespace import or a mixed import), turn the
     red test down. Give the worker a reason that names the import form the frozen scenario needs, so the
     next red attempt writes it correctly. The test must never be protected while it contradicts a frozen check.

   Tests: (a) a default import of a file that a named-render scenario uses gets rewritten to a named import, and
   the red gate passes. (b) The reverse case. (c) A test whose import already matches is left exactly as it was.
   (d) An import that cannot be rewritten is turned down with the reason above. (e) Replay of this run's red
   reply (MessageForm), which must come out with `import { MessageForm }`.

2. **Backstop at the green stage.** When typecheck fails with TS2613 or TS2614 (missing default or named export)
   on a protected test, and a frozen scenario needs the other export form for the same file, give the worker a
   fixed retry hint before it can ask a task question: "export the component both as named `X` and as default".
   That one change satisfies both checks.

3. **Runner side fix (cosmetic).** In `server/scripts/e2e-runner.ts`, `answerJobQuestions` should read the
   question text from `q.text` (and fall back to `q.question`), so reports show the real question instead of
   `"undefined"`. Update `server/scripts/e2e-runner-job-questions.test.ts` so its fixture uses the server's
   `text` field.
