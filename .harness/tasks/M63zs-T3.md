TASK M63zs-T3 — Headless session launcher: self-contained prompts, no push, refuse main

Routing: tier Top, model opus, reason_code SECURITY, detail: unattended Claude sessions run with permission prompts off; the no-push / no-main / real-server-GET-only boundary and each step's self-contained prompt are set here.

Goal:
`server/scripts/e2e-driver-sessions.ts`: builds, for each judgement step of the loop, the exact headless `claude` command and its self-contained prompt, plus the guard that refuses to run any step on `main`. It does not spawn anything itself (the driver CLI does).

Relevant Requirements:
.harness/requirements.md FR141 (lines 1668-1698; (2) especially), FR137 with amendments (1572-1609), FR134 (1540-1549), FR136 (1564-1571), FR140 (1646-1667, the first real job). Routine being automated: .harness/e2e/routine.md ((2) Diagnose, (3) Take the fix, (4) Build, Fixed facts, Rules). Milestone M63zs-AC5 and AC4 ("every judgement step's session given only its own inputs").

Facts settled at planning (from `~/.local/bin/claude --help`, 2.1.319):
- Non-interactive: `-p/--print <prompt>`; `--output-format json`; `--permission-mode <acceptEdits|auto|bypassPermissions|manual|dontAsk|plan>`; `--permission-prompts none` (anything that would prompt is denied); `--settings <file-or-json>`; `--disallowedTools <tools...>` (e.g. "Bash(git push *)"); `--name <name>`; `--max-budget-usd`; `--no-session-persistence`; `--model`.
- Chosen: `--permission-mode bypassPermissions` (the session may edit, run commands and commit without asking, FR141 (2)) together with deny rules passed BOTH as `--disallowedTools` and inside `--settings '{"permissions":{"deny":[...]}}'`, and `--permission-prompts none`, `--output-format json`, `--name e2e-<step>-<id>`. Keep session persistence on (transcripts kept for diagnosis). Verify each flag you use exists in `~/.local/bin/claude --help` output (do NOT start a model session).
- Deny rules must cover at least: `Bash(git push:*)`, `Bash(git push *)`, `Bash(git merge *)`, `Bash(git rebase *)`, `Bash(git checkout main*)`, `Bash(git switch main*)`, `Bash(git branch -D *)`, `Bash(git branch -d *)`, `Bash(git reset --hard*)`, `Bash(git stash*)`, `Bash(launchctl *)`, and any shell spelling of a non-GET request to 127.0.0.1:7789 you can express as a rule (e.g. `Bash(curl -X POST*7789*)`, `Bash(curl *-d *7789*)`); document the limits of rule matching in the header comment.
- The harness plugin is installed user-level; build/review sessions start with the prompt beginning `/harness:implement` so the implement skill runs one phase/milestone step.

Interface (keep names; the driver CLI task builds against it):

```ts
export type SessionStep = "diagnose" | "plan-fix" | "build" | "review";
export interface SessionContext {
  repoRoot: string; roundLogPath: string;
  runId?: string; runFolder?: string;   // diagnose, plan-fix
  feature?: string; round?: number;      // plan-fix (round = the round this fix will be)
  milestone?: string;                    // build, review
  codePaths?: string[];                  // diagnose: paths the diagnosing session may read besides the run folder
}
export const SESSION_TIME_LIMITS_MS: Record<SessionStep, number>; // diagnose 45 min, plan-fix 45 min, build 3 h, review 2 h
export const SESSION_DENY_RULES: readonly string[];
export function sessionPrompt(step: SessionStep, ctx: SessionContext): string;
export function sessionCommand(step: SessionStep, ctx: SessionContext, opts?: { claudeBin?: string }): { cmd: string; args: string[]; cwd: string; env: Record<string, string> };
export function refuseMain(branch: string): { ok: boolean; reason?: string };   // "main" (and "master") refused
export function expectedOutputs(step: SessionStep, ctx: SessionContext): string[]; // files the driver checks after the session ("no result" = missing)
```

Acceptance Criteria:
- Every prompt is self-contained from repository state: it states the step, the repo root, the exact inputs it may use and nothing else (diagnose: only `runFolder` files and `codePaths`; it is told it is not given the round log, earlier diagnoses, chat or the routine), the outputs it must write, and that no person is at the keyboard and no question may be asked.
- Common rules in every prompt: never push; never commit on, merge into or switch to main; never restart the owner's real server `com.harness.server` and send 127.0.0.1:7789 GET requests only; never `git stash`; never discard uncommitted work; no shell while/until polling; tokens never copied into any file.
- diagnose: writes `<runFolder>/diagnosis.md` with exactly the three headed parts of routine (2).4 (`## Where it went wrong`, `## Why`, `## Proposed fix`), and `<runFolder>/diagnosis.json` `{"fix_proposed": boolean, "real_server_busy": boolean}`; told the busy-real-server stall rule (routine (2).3/(2).6). Does not edit code or commit anything except those two files (it may commit them).
- plan-fix: reads `<runFolder>/diagnosis.md`; writes the fix into `.harness/requirements.md` as a dated amendment quoting exactly `FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)")` (routine (4).1); plans ONE milestone with the next free M63 suffix before M64, never renumbering, in `.harness/milestones.md` and `.harness/state.json` matching existing entries, and validates with `python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json --milestones .harness/milestones.md --requirements .harness/requirements.md`; records agreement, note to owner and milestone with `cd server && bun run scripts/e2e-round-log.ts set --log <roundLogPath> --run <runId> ...` (routine (3).4-(3).5, note in plain words); commits on the current branch; writes `<runFolder>/fix-plan.json` `{"milestone": "<id>"}`. If the fix needs an existing test's assertions changed, it does not plan it: writes fix-plan.json `{"milestone": null, "stop": "<plain reason>"}`.
- build / review: prompt starts with `/harness:implement` and names the one milestone; says run exactly one phase of that milestone as the skill directs and return; the session must not ask the owner — anything the skill would ask the owner becomes BLOCKED with the Human Escalation Contract; focused tests and server typecheck only, full suite only in foreground groups of about 8 files, never backgrounded; existing tests' assertions unchanged, a fix needing them changed is BLOCKED. Expected output: none beyond the milestone Status in `.harness/state.json` (driver reads it).
- `sessionCommand` returns `cmd` = claudeBin (default `~/.local/bin/claude` expanded) and args with `-p <prompt>` and the flags above; `cwd` = repoRoot; env passes through PATH and HOME only plus `GIT_TERMINAL_PROMPT=0` (no tokens).
- Tests `server/scripts/e2e-driver-sessions.test.ts` (red first): for every step, args contain `-p`, `--permission-mode bypassPermissions`, `--permission-prompts none`, every deny rule in `--disallowedTools` and in the `--settings` JSON; no arg and no prompt contains an instruction to push (every occurrence of the word "push" in a prompt is inside a "never push" rule; no arg contains `push` outside the deny rules); every prompt contains the main, real-server and stash rules; diagnose prompt names only its run folder and code paths and says it is not given the round log; plan-fix prompt contains the standing-OK quote exactly; build prompt starts with `/harness:implement` and names the milestone; `refuseMain("main")` and `refuseMain("master")` refused, `refuseMain("m63zr-slash")` ok; expectedOutputs lists diagnosis.md+diagnosis.json / fix-plan.json; each flag used appears in a captured copy of `claude --help` (test may read a fixture file you save from the real `--help` output under `server/scripts/fixtures/claude-help-2.1.319.txt`).

Relevant Files:
- .harness/e2e/routine.md
- server/scripts/e2e-round-log.ts (the helper the plan-fix session calls)
- server/scripts/e2e-dry-run.ts (style)

Files Allowed To Change:
- server/scripts/e2e-driver-sessions.ts (new)
- server/scripts/e2e-driver-sessions.test.ts (new)
- server/scripts/fixtures/claude-help-2.1.319.txt (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. Red, green, refactor.
- Do not start any Claude model session (`claude -p ...`) — only `claude --help`. Never push; never `git stash`. Do not commit. Never contact 127.0.0.1:7789.
- The project's PreToolUse hook rejects Bash commands containing the words `while` or `until`; that is your shell only (the prompt text may contain them — but put such a rule's words in the TS source, not in a shell command).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-driver-sessions.test.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
