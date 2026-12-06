# Diagnosis: e2e-front-end-screen run 2026-11-10T03-49-27-072Z-vzcoje

## Where it went wrong

The feature's first job (85a2fabe-8324-4009-bc12-ce8f227cd54e, "create src/index.html") never got past
the red stage of its only task. The plan was fine: one task, files `src/index.html`, test file
`src/index.test.ts`. The worker wrote a sensible red test three times; each time the test ran and failed
for the right reason (`ENOENT ... src/index.html`, i.e. the page is not there yet). But each time the
server rejected the red stage with:

> Red stage: src/index.test.ts does not use src/index.html, so it cannot fail because that code is missing.
> Import the code under test in the test file.

After the two retries the split step was tried (the planner gave no valid split in 2 tries, which is a
side issue), and then the job asked a `task_question` ("How should we handle the red stage failure
regarding the missing dependency?"), which the unattended runner does not answer. The run stopped there.
The owner's real server stayed idle; this is not a busy-server stall.

## Why

This is a code fault in the red-stage shape check, not a bad model answer. All three test files read the
page the normal way for a test sitting next to it:

```ts
const htmlPath = path.join(__dirname, 'index.html');   // attempts 1 and 3
const htmlPath = path.resolve(__dirname, "index.html"); // attempt 2
```

`testUsesTaskFiles` in `server/src/jobs/redTestShape.ts` (called from `server/src/jobs/redContent.ts:44`)
looks at every string literal and resolves it with `resolveSpecifier`. A literal that does not start with
`./` or `../` is taken as a path from the project root, so `'index.html'` becomes `index.html`, which does
not match the task file `src/index.html`. No literal matched, so the check said the test "does not use"
the task's file. An HTML page also cannot be imported, so the advice "import the code under test" gave the
worker nothing it could do; it kept writing the same (correct) kind of test.

The sibling check `literalCandidate` (FR185 (2), same file) already treats a bare file name as living next
to the test file (`resolveSpecifier(testFile, "./" + literal)`) and also accepts a bare name equal to a task
file's base name. `testUsesTaskFiles` never got that same rule, so the two checks disagree about the same
literal.

## Proposed fix

Code fix, in `server/src/jobs/redTestShape.ts`, `testUsesTaskFiles`: for a string literal with no `/`
(a bare file name), also resolve it next to the test file (`resolveSpecifier(testFile, "./" + literal)`)
and count it as using a task file when that matches a candidate (keep the existing root-relative match too).
This mirrors the FR185 (2) rule `literalCandidate` already uses, so both checks read `'index.html'` in
`src/index.test.ts` as `src/index.html`. Leave describe/it/test titles out, as `outOfTaskPaths` does.

Add a unit test in `server/src/jobs/redTestShape.test.ts`: test file `src/index.test.ts`, task files
`["src/index.html"]`, source containing `path.join(__dirname, 'index.html')` -> `testUsesTaskFiles` is
true; and a negative case where the bare name names a different file (`'other.html'`) -> still false.

Optional second step (also code): when the only candidates are files that cannot be imported (such as
`.html`, `.css`, `.json`), change the rejection text so it says "read src/index.html in the test" instead
of "import the code under test", so a real miss gives advice the worker can follow.
