# End-to-end run: e2e-front-end-screen

- Feature: e2e-front-end-screen (feature 6f775111-4ab7-4010-aa88-d32f40560601)
- Code commit: 14ae637c2148131f748aa7886f0324440fa689f0
- Result: FAIL
- Where it stopped: while the jobs were running, at job d2c33180-288d-4cb4-8267-01b1c72cfda4, with the feature in state "paused"
- The server's reason: job d2c33180-288d-4cb4-8267-01b1c72cfda4 became stuck: Could not create the job's worktree: bun install --frozen-lockfile failed (exit 1): error: lockfile had changes, but lockfile is frozen
note: try re-running without --frozen-lockfile and commit the updated lockfile; the feature became paused: Job 2 (Add the screen layout and CSS) is stuck: Could not create the job's worktree: bun install --frozen-lockfile failed (exit 1): error: lockfile had changes, but lockfile is frozen
note: try re-running without --frozen-lockfile and commit the updated lockfile
- The owner's real server: stayed idle during the run
- Summary: job d2c33180-288d-4cb4-8267-01b1c72cfda4 became stuck: Could not create the job's worktree: bun install --frozen-lockfile failed (exit 1): error: lockfile had changes, but lockfile is frozen
note: try re-running without --frozen-lockfile and commit the updated lockfile; the feature became paused: Job 2 (Add the screen layout and CSS) is stuck: Could not create the job's worktree: bun install --frozen-lockfile failed (exit 1): error: lockfile had changes, but lockfile is frozen
note: try re-running without --frozen-lockfile and commit the updated lockfile

## How long each stage took

- project: 0.3 s
- questions: 675.6 s
- plan: 2.1 s
- job 815d6033-8123-4f7a-a0a1-a8ba40bc467a: 389.1 s
- total: 1228.8 s

## Package requests

- job 815d6033-8123-4f7a-a0a1-a8ba40bc467a, request 1: npm react@18.2.0 (Required for React and ReactDOM types in src/main.tsx): allowed
- job 815d6033-8123-4f7a-a0a1-a8ba40bc467a, request 2: npm react-dom@18.2.0 (Required for ReactDOM.createRoot in src/main.tsx): allowed
- job 815d6033-8123-4f7a-a0a1-a8ba40bc467a, request 3: npm @types/react-dom@18.2.0 (Required for TypeScript types for react-dom/client in src/main.tsx): allowed
- job 815d6033-8123-4f7a-a0a1-a8ba40bc467a, request 4: npm @types/react@18.2.0 (Required for TypeScript types for JSX in src/main.tsx): allowed

## Job questions

- none

## Jobs

- 815d6033-8123-4f7a-a0a1-a8ba40bc467a
- d2c33180-288d-4cb4-8267-01b1c72cfda4
