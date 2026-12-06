TASK M63zy-T1 — driver sessions load the harness plugin; start and build/review check it; prompts carry the BLOCKED rule

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — ordinary implementation across three cooperating driver files in one subsystem (C9); fully testable with the existing fakeClaude stubs.

Goal:
Every headless Claude session the e2e driver starts gets `--plugin-dir <folder>`; the driver refuses to run the loop (new stop kind `harness-missing`, one plain-words alert) when the folder lacks `skills/implement/SKILL.md` or the one-turn check session does not report `harness:implement`; before every build or review step it re-checks the folder and stops the same way before spawning any session; the build and review prompts carry the "do not follow the steps by hand; set BLOCKED" rule.

Relevant Requirements:
- FR145 (1)-(5) in .harness/requirements.md (around line 1771) and AC143 (around line 2898). FR142: no secret written anywhere.

Acceptance Criteria (milestone M63zy, all four except the live check, which is a later task):
- M63zy-AC1: driver session tests show every session command (diagnose, plan-fix, build, review, check) carries `--plugin-dir` with /Users/ryankenny/Tools/AgenticCodingHarness by default, and the other folder when the start option names one.
- M63zy-AC2: driver tests with a stubbed claude show a start whose folder lacks `skills/implement/SKILL.md`, or whose check session does not report `harness:implement`, runs no step, ends with the harness-missing stop and sends exactly one plain-words alert; and a build or review step whose folder has gone missing stops the loop the same way before any session starts.
- M63zy-AC3: tests show the build and review prompts hold the rule not to follow the implement steps by hand when the skill is unavailable, but to set the milestone BLOCKED saying the harness was not loaded.
- M63zy-AC4 (test part): no existing test's `expect(...)` lines change; server typecheck passes.

Design (decided; follow it):
1. server/scripts/e2e-driver-sessions.ts
   - `export const DEFAULT_PLUGIN_DIR = "/Users/ryankenny/Tools/AgenticCodingHarness";`
   - `sessionCommand(step, ctx, opts: { claudeBin?: string; pluginDir?: string } = {})` pushes `"--plugin-dir", opts.pluginDir ?? DEFAULT_PLUGIN_DIR` for EVERY step (place it before `--name` or after; keep `--disallowedTools ...` followed by another flag so the list still ends).
   - Check prompt becomes: reply with the single word `ok` if a skill named `harness:implement` is available in this session, otherwise the single word `missing`; use no tools. Keep `--max-turns 1` for check.
   - `implementPrompt` (build and review) gains a line: if the `/harness:implement` skill is not available in this session, do not follow its steps by hand; set the milestone BLOCKED (Human Escalation Contract) saying the harness was not loaded, and return.
   - Export a small helper, e.g. `harnessSkillFile(pluginDir) => join(pluginDir, "skills", "implement", "SKILL.md")`.
2. server/scripts/e2e-driver-core.ts
   - Add `"harness-missing"` to `StopKind`, and to the `hardStop.kind` union on StepResult, so a step returning `hardStop: { kind: "harness-missing" }` ends the loop through the existing StopSignal path (one alert, round log ended) exactly as signed-out does today.
   - `alertText("harness-missing", ...)`: two short plain-words sentences for the owner's phone, no file names/identifiers/acronyms, e.g. "The test loop stopped because Claude could not find the harness it needs to build and review. Nothing was built. Can you check the harness folder and start the loop again?"
3. server/scripts/e2e-driver.ts
   - New start/run/check value option `--plugin-dir <folder>` (add to the value-flag list near line 455; default DEFAULT_PLUGIN_DIR; carried in the steps config, e.g. `cfg.pluginDir`). Pass it to every `sessionCommand(...)` call (steps diagnose/plan-fix/build/review and `signInCheck`). Update the header comment's options list.
   - `signInCheck` takes `pluginDir`; before spawning, if the SKILL.md file is absent return `{ ok: false, kind: "harness-missing", message: alertText("harness-missing", {}) }` without starting a session. After the session, when signed in, read the JSON `result` text; if it does not say `ok` (trim, case-insensitive; anything else including `missing`) return the same harness-missing result. Signed-out / out-of-usage / failed keep today's behaviour and precedence.
   - `start`: on a harness-missing check: print the message, send exactly one alert (existing sendAlert path, honours `--alert-to-file`), write `outcome.json` in the state dir as `{"kind":"harness-missing","reason":...}`, write no driver.pid, spawn no loop, return 1. Other check failures unchanged.
   - `check` command: on success print `signed in; harness:implement visible` (or similar containing both); on failure the message.
   - build and review steps (createSteps): before spawning, if the SKILL.md file under the configured plugin folder is absent, return a StepResult with `hardStop: { kind: "harness-missing" }` and a reason, spawning nothing.
4. .harness/e2e/routine.md: add `--plugin-dir <folder>` to the start-options paragraph (around line 25-27) in one plain sentence (default folder named).

Relevant Files:
- server/scripts/e2e-driver-sessions.ts (sessionCommand ~244-279, implementPrompt ~207-227, sessionPrompt check case ~238)
- server/scripts/e2e-driver.ts (createSteps, signInCheck ~400-450, option list ~455, start ~515-545, run ~585-635, check ~637-642)
- server/scripts/e2e-driver-core.ts (StopKind ~68-80, StepResult.hardStop ~14, alertText ~136, runLoop hardStop handling ~189-200)
- server/scripts/e2e-driver-sessions.test.ts, e2e-driver.test.ts (fakeClaude helper ~63; start tests ~510-600 use signed-in stubs that echo `"result":"ok"`), e2e-driver-core.test.ts

Files Allowed To Change:
- server/scripts/e2e-driver-sessions.ts
- server/scripts/e2e-driver.ts
- server/scripts/e2e-driver-core.ts
- server/scripts/e2e-driver-sessions.test.ts
- server/scripts/e2e-driver.test.ts
- server/scripts/e2e-driver-core.test.ts
- .harness/e2e/routine.md

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- NO existing `expect(...)` line may change or be removed. Test setup in existing tests (e.g. a fakeClaude body, or passing `--plugin-dir <tmp folder with skills/implement/SKILL.md>` into an existing test's options) may change if needed to keep existing tests passing, as long as their expect lines are byte-identical. If an existing assertion would genuinely need to change, stop and return BLOCKED naming the test.
- New tests must not depend on the real /Users/ryankenny/Tools/AgenticCodingHarness folder existing except the one asserting the default value appears in the args; use temp folders for present/missing cases.
- Red -> Green -> Refactor: write the new failing tests first.
- No secret, token or credential written to any file, log or test (FR142).
- Do not run a real claude session, do not start the driver, do not touch 127.0.0.1:7789. Do not run the full server suite. Never background a command; never write shell while/until loops.
- Do not touch git stash, and do not stage/commit anything; do not modify files under .harness/evidence/.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-driver-sessions.test.ts scripts/e2e-driver.test.ts scripts/e2e-driver-core.test.ts scripts/e2e-driver-practice.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts)
- Unresolved issues
