TASK M63zl-T1 — the owner-editable test features file, and the runner takes a feature from it by name (FR138, AC134)

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new data file plus a small CLI option on the runner with new tests; clear oracle".

Goal:
One JSON file the owner can edit holds the loop's three test features. The e2e runner (server/scripts/e2e-runner.ts) can be told `--features <file> --name <name>` and runs the feature of that name from the file. The existing `--feature <feature.json>` option keeps working unchanged.

Relevant Requirements:
- .harness/requirements.md lines 1550-1563 (FR135: "for an open question, the fixed short answer written with the feature, else 'No preference'") and 1586-1595 (FR138). Read them.
- FR138: "There are three test features, each with its language, fixed request and fixed answers written in one file the owner can edit: (a) TypeScript, "Front end screen with a header a text input field and a submit button" (the M64 feature); (b) TypeScript, a small word-count tool with no screen (counts words in a text given to it, with tests); (c) TypeScript, a list screen where items can be added and removed."

Acceptance Criteria:
- M63zl-AC1: One test features file the owner can edit holds the three features (a), (b) and (c) each with its language (TypeScript), fixed request and fixed answers as FR138 states them, and tests show the runner takes a feature from it by name (FR138, AC134).

Decisions already taken (follow them):
- File: /Users/ryankenny/Projects/CodingHarnessv2/.harness/e2e/test-features.json (new; the loop's routine will live beside it). Shape: {"features": [FeatureDefinition, FeatureDefinition, FeatureDefinition]}, each entry exactly the existing FeatureDefinition shape in e2e-runner.ts (name, language, request, answer) — the "fixed answers" are the runner's existing rule (first offered option for an option question; `answer` for an open question). Pretty-printed with 2 spaces so the owner can edit it.
- Entries, in this order (the order is the order the loop takes them in turn):
  1. name "e2e-front-end-screen", language "typescript", request exactly "Front end screen with a header a text input field and a submit button", answer "Keep it simple".
  2. name "e2e-word-count", language "typescript", request "A small word-count tool with no screen: it counts the words in a text given to it, with tests", answer "Keep it simple".
  3. name "e2e-list-screen", language "typescript", request "A list screen where items can be added and removed", answer "Keep it simple".
  Names must be valid project names for the server's POST /v1/projects (letters, digits and dashes — check the server's rule).
- Runner: add an exported function (e.g. `featureFromFile(path: string, name: string): FeatureDefinition`) that reads the file, validates it (a features array; each entry has name, language typescript|python, non-empty request) and returns the entry with that name; an unknown name throws an Error whose message names the name asked for and lists the names in the file. CLI: `--features <file> --name <name>` as an alternative to `--feature <file>`; exactly one of the two forms is required (update the usage string and the header comment). The printed result line is unchanged in shape ("PASS <name> ..." / "FAIL <name>: ...") and must carry the chosen feature's name.

Relevant Files:
- server/scripts/e2e-runner.ts (read in full)
- server/scripts/e2e-runner.test.ts, e2e-runner-failures.test.ts (read; DO NOT EDIT) — for how CLI tests spawn the runner.
- server/src/http/ project routes (find the project-name rule; read only)

Files Allowed To Change:
- .harness/e2e/test-features.json (new)
- server/scripts/e2e-runner.ts
- server/scripts/e2e-runner-features.test.ts (new)

New tests (in the new file):
- The repo's .harness/e2e/test-features.json (path resolved from the test file's location) holds exactly three features, names as above, each language "typescript", feature (a)'s request exactly the FR138 text, (b)'s request mentions counting words and no screen, (c)'s mentions adding and removing items; each passes the server's project-name rule.
- featureFromFile returns each of the three by name; an unknown name throws naming it and listing the three.
- CLI: spawning the runner with `--features <repo file> --name e2e-word-count` against an unreachable base URL (a free loopback port with nothing listening) and `--out-dir <temp dir>` exits 1 and prints one line starting "FAIL e2e-word-count" — showing the feature was taken from the file by name; with `--name nope` it exits 1 and prints a FAIL line naming "nope". Neither may contact 127.0.0.1:7789. Pass a temp token via --token.

Constraints:
- Follow existing patterns. Do not change any other runner behaviour.
- No new dependencies. NO existing test file may be edited (owner's standing rule); if one must change, stop and return BLOCKED naming it and why.
- Red, green, refactor: write the new tests first, run them and save the failing output to .harness/evidence/M63zl-T1-red.log, then implement, then tidy.
- Never contact 127.0.0.1:7789, never read ~/.phone-models/token, never restart com.harness.server.
- Focused tests only: never run the whole server suite. Foreground only.
- Do not run git commit, git stash or git add.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-runner-features.test.ts scripts/e2e-runner.test.ts && bun run typecheck

Return:
- Summary, Files changed, Tests run, Test result
- For M63zl-AC1: the test name(s) and line numbers that assert it
- Unresolved issues
