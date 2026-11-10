# Diagnosis: e2e run 2026-11-10T01-21-09-928Z-6n0h3r

## Where it went wrong

The job (920d06e4-fd57-4f02-ac30-4d128bfe3284) got through planning and the red stage of task 1
(build `src/App.tsx`). In the green stage the unit test itself passed (`bun test src/App.test.tsx`:
2 pass, 0 fail), and lint passed, but `bun run typecheck` failed three times in a row with the same
four errors:

    src/App.test.tsx(11,55): error TS2339: Property 'toBeInTheDocument' does not exist on type 'Matchers<HTMLElement>'.

After a retry, a fresh-conversation retry, two package requests (`@types/jest-dom@6.0.0`, which does
not exist on npm and 404'd, then `@testing-library/jest-dom@6.1.5`) and a skipped task split, the
worker raised a task question ("How should the test file be fixed?") at 01:49:22. The runner does not
answer task questions, so the run stopped there. The owner's real server stayed idle the whole run;
this was not a busy-server stall.

## Why

This is a code gap, not a bad model answer. The protected red-stage test does
`import '@testing-library/jest-dom';` and uses `expect(...).toBeInTheDocument()`. At run time that
works under bun (the import extends the global `expect`), which is why the test passes. But the type
declarations that ship with `@testing-library/jest-dom` extend Jest's / Vitest's matcher types, not
`bun:test`'s `Matchers<T>`. So `tsc --noEmit` sees `toBeInTheDocument` as unknown.

The worker could not fix this within its rules: the test file is frozen (protected test, sha256
recorded), the task's file list was only `src/App.tsx` and `tsconfig.json`, and no package on npm
provides the bun augmentation. The fix needed is a small declaration file
(`declare module "bun:test" { interface Matchers<T> extends TestingLibraryMatchers<...> {} }`), which
the model never found; reinstalling jest-dom changed nothing.

The server's DOM test setup (`server/src/jobs/domTestPreload.ts` `setDomTestPreload`, called from
`server/src/jobs/jobs.ts` around line 3850-3890) already handles the run-time side for screen tests
(happy-dom preload in `bunfig.toml` + `test/happydom.ts`), but it does nothing for the type side of
Testing Library's jest-dom matchers. Any TypeScript job whose tests use jest-dom matchers will hit this
same wall.

## Proposed fix

Code fix, in the DOM test setup (`domTestPreload.ts` + its call site in `jobs.ts`):

1. When a task's test source imports `@testing-library/jest-dom` (same tokenizer as
   `needsDomTestPreload`, new helper e.g. `needsJestDomTypes`), or the project's package.json lists
   `@testing-library/jest-dom`, the server writes a declaration file when missing, inside a folder the
   kit's tsconfig already includes (it includes `src/**/*`), e.g. `src/jest-dom.d.ts`:

       import type { TestingLibraryMatchers } from "@testing-library/jest-dom/matchers";
       declare module "bun:test" {
         interface Matchers<T = unknown> extends TestingLibraryMatchers<unknown, T> {}
       }

   (If the tsconfig `include` does not cover the chosen path, add the path to `include` the same way
   the plan already adds `tsconfig.json` to task files.) Add the file to the task's allowed files, log
   it in the `dom_test_preload_set` event, and add one sentence to the feedback telling the worker the
   types are set up.
2. Optionally also register the matchers in `test/happydom.ts` (`import * as matchers from
   "@testing-library/jest-dom/matchers"; expect.extend(matchers);`) so run time and types agree even
   when a test does not import jest-dom itself.
3. Tests: a fixture worktree with a test that imports `@testing-library/jest-dom` and calls
   `toBeInTheDocument()` gets the declaration file written, a second call leaves it unchanged, and
   `tsc --noEmit` passes on the fixture; a test without the import gets no file.

This removes the whole failure class in code; no prompt wording change is needed.
