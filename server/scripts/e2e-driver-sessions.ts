/**
 * Headless session launcher for the fix-loop driver (FR141 (2), FR137 as amended; milestone M63zs-AC4, AC5). For each judgement step
 * of the loop (diagnose a failed run, plan the fix, build one phase, review one phase) it builds the exact headless `claude` command
 * and its self-contained prompt. It spawns nothing itself: the driver CLI runs the command, applies the step's time limit
 * (SESSION_TIME_LIMITS_MS) and afterwards checks expectedOutputs(); a missing file there means "no result".
 *
 * Every session is fresh and gets only its own inputs, named in its prompt from repository state (no chat, no earlier session).
 * The diagnosing session is given only the run folder and the code paths the driver names; it is not given the round log, earlier
 * diagnoses, the owner's chat or the routine (routine (2).2).
 *
 * Permissions. Nobody is at the keyboard, so the session runs with `--permission-mode bypassPermissions` (it may edit, run commands
 * and commit without asking, FR141 (2)) and `--permission-prompts none` (anything that would still prompt is denied). The boundary
 * is set twice:
 *   1. In the prompt: never push; never commit on, merge into or switch to main; never restart the owner's real server
 *      (com.harness.server) and send 127.0.0.1:7789 GET requests only; never `git stash`; never discard uncommitted work; no shell
 *      while/until polling; tokens never copied into any file.
 *   2. As deny rules (SESSION_DENY_RULES), passed both as `--disallowedTools` and inside `--settings {"permissions":{"deny":[...]}}`,
 *      so one being ignored in bypass mode does not drop them.
 * The driver also calls refuseMain() on the current branch before starting any step.
 *
 * Limits of rule matching (why the prompt rules matter too): deny rules match the text of a Bash command (Claude Code splits compound
 * commands on && ; | and checks each part). They do NOT catch the same act spelled another way: `sh -c "git push"`, `bash -lc ...`,
 * an alias or shell function, a script file that runs git or curl, `env FOO=1 git push`, `git -C <dir> push`, `command git push`,
 * a program that makes the HTTP request itself (`bun -e "fetch(...)"`, python, node, wget), a hostname spelling of the real server
 * (`localhost:7789`, `[::1]:7789`), or a POST written without -X/-d/--data/-F/--json (for example `curl --request=POST` is caught, a
 * config file passed with `curl -K` is not). The curl rules also refuse some harmless reads (for example an explicit `-X GET`, or a
 * URL path holding "-d"); GET is curl's default, so a read never needs those flags. Branch protection is likewise text-only:
 * `git checkout -B main`, `git update-ref` or `git branch -f main` are not all covered. The rules narrow mistakes; they are not a
 * sandbox.
 *
 * Environment: only PATH, HOME and USER are passed through (no tokens; USER is the account name that Claude's sign-in needs, see
 * SESSION_SIGN_IN_ENV), plus GIT_TERMINAL_PROMPT=0 so git never waits for a password.
 * Session persistence stays on (transcripts are kept for diagnosis).
 */
import { homedir, userInfo } from "node:os";
import { isAbsolute, join, resolve } from "node:path";

/** The stages of a run a diagnosis may name as holding the fault (FR198 (5)). */
export const FAULT_STAGES = ["questions", "scenarios", "feature_plan", "job_plan", "task", "final_checks", "other"] as const;

export type SessionStep = "diagnose" | "plan-fix" | "build" | "review" | "check";

export interface SessionContext {
  repoRoot: string;
  roundLogPath: string;
  runId?: string;
  runFolder?: string; // diagnose, plan-fix
  feature?: string;
  round?: number; // plan-fix (round = the round this fix will be)
  milestone?: string; // build, review
  codePaths?: string[]; // diagnose: paths the diagnosing session may read besides the run folder
  helped?: number; // diagnose, plan-fix: the run had this many helped (stand-in) answers (FR225)
  replay?: { refusals: Array<{ gate: string; step: string; reason: string }>; reason: string }; // diagnose, plan-fix: the loop failure was a refused known-good replay (FR244 (3)), not a live run
}

const MIN = 60 * 1000;
export const SESSION_TIME_LIMITS_MS: Record<SessionStep, number> = {
  diagnose: 45 * MIN,
  "plan-fix": 45 * MIN,
  build: 3 * 60 * MIN,
  review: 2 * 60 * MIN,
  check: 2 * MIN,
};

/** Extra environment names a session gets when set: Claude's sign-in finds the existing login by user name; no secret is passed. */
export const SESSION_SIGN_IN_ENV: readonly string[] = Object.freeze(["USER"]);

/** Bash commands the session may never run (see the header for what text rules can and cannot catch). */
export const SESSION_DENY_RULES: readonly string[] = Object.freeze([
  // Publishing and history rewriting.
  "Bash(git push:*)",
  "Bash(git push *)",
  "Bash(git merge *)",
  "Bash(git rebase *)",
  // Main.
  "Bash(git checkout main*)",
  "Bash(git switch main*)",
  "Bash(git branch -D *)",
  "Bash(git branch -d *)",
  // Discarding uncommitted work in the shared tree.
  "Bash(git reset --hard*)",
  "Bash(git stash*)",
  "Bash(git checkout -- *)",
  "Bash(git restore *)",
  "Bash(git clean *)",
  // The owner's real server is a launchd service; the loop never restarts it.
  "Bash(launchctl *)",
  // Non-GET requests to the owner's real server (127.0.0.1:7789), flag before or after the URL.
  "Bash(curl *-X*7789*)",
  "Bash(curl *7789*-X*)",
  "Bash(curl *--request*7789*)",
  "Bash(curl *7789*--request*)",
  "Bash(curl *-d *7789*)",
  "Bash(curl *7789*-d *)",
  "Bash(curl *--data*7789*)",
  "Bash(curl *7789*--data*)",
  "Bash(curl *-F *7789*)",
  "Bash(curl *7789*-F *)",
  "Bash(curl *--form*7789*)",
  "Bash(curl *7789*--form*)",
  "Bash(curl *--json*7789*)",
  "Bash(curl *7789*--json*)",
  "Bash(curl *-T *7789*)",
  "Bash(curl *7789*-T *)",
  "Bash(wget *--post*7789*)",
  "Bash(wget *7789*--post*)",
  "Bash(wget *--method*7789*)",
  "Bash(wget *7789*--method*)",
]);

const STANDING_OK = 'FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)")';
const CHECK_STATE =
  "python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json --milestones .harness/milestones.md --requirements .harness/requirements.md";

function need<K extends keyof SessionContext>(step: SessionStep, ctx: SessionContext, key: K): NonNullable<SessionContext[K]> {
  const v = ctx[key];
  if (v === undefined || v === null || v === "") throw new Error(`${step} session needs ${String(key)}`);
  return v as NonNullable<SessionContext[K]>;
}

/** A run folder as written in prompts: relative to the repo root as given, always ending in "/". */
function folder(runFolder: string): string {
  return runFolder.endsWith("/") ? runFolder : `${runFolder}/`;
}

function abs(repoRoot: string, p: string): string {
  return isAbsolute(p) ? p : resolve(repoRoot, p);
}

function commonRules(ctx: SessionContext, ownBranch = false): string {
  const where = ownBranch
    ? "on the branch checked out now or the milestone's own work branch (see the commit rule below)"
    : "on the branch that is checked out now";
  const commitRule = ownBranch
    ? "Commit only on the milestone's own work branch (the one the implement skill creates, such as `m<n>-<slug>`, with `git checkout -b`): you may create it and switch to it, and then commit only on that branch."
    : "Commit only on the branch that is checked out now.";
  return [
    `Repository root: ${ctx.repoRoot}. Work only in this repository, ${where}.`,
    "",
    "There is no person at the keyboard. Do not ask any question and do not wait for an answer: nobody will reply. If you cannot go on, say so in your final message and stop.",
    "",
    "Rules (always, with no exception):",
    "- Never push.",
    `- Never commit on, merge into or switch to main (or master). ${commitRule}`,
    "- Never restart the owner's real server `com.harness.server` (never use launchctl), and send 127.0.0.1:7789 GET requests only. The test server on 127.0.0.1:7799 is not the owner's.",
    "- Never run `git stash`.",
    "- Never discard uncommitted work (no `git reset --hard`, `git checkout -- <path>`, `git restore`, `git clean`). Others' uncommitted changes in the tree are left alone; stage only the files you changed.",
    "- No shell polling: never write a shell while or until loop, and never sleep-and-check in a loop. Run long commands once in the foreground with a timeout.",
    "- Tokens are never copied into any file, commit, log or message.",
  ].join("\n");
}

function diagnosePrompt(ctx: SessionContext): string {
  const rf = folder(need("diagnose", ctx, "runFolder"));
  const code = ctx.codePaths ?? [];
  const replay = ctx.replay;
  return [
    "Step: diagnose one failed end-to-end test run (fix loop, FR137 step 2).",
    "",
    commonRules(ctx),
    "",
    "Your inputs, and nothing else:",
    replay
      ? `- The run folder ${rf} : replay.json, replay.md, model-requests.jsonl and model-messages.jsonl (from the replay, not a live run).`
      : `- The run folder ${rf} : report.md, feature.json, jobs/, requests.jsonl, git-log.txt, runner.log and real-server.jsonl.`,
    code.length
      ? `- These code paths, which you may read: ${code.map((c) => `\`${c}\``).join(", ")}.`
      : "- No code paths were named for you; read only the run folder.",
    "You are not given the round log, earlier diagnoses, the owner's chat or the loop's routine. Do not look for them and read no other file.",
    "",
    ...(ctx.helped && ctx.helped > 0
      ? [
          `This run had ${ctx.helped} helped answers: a stand-in answered ${ctx.helped} task questions for the owner (listed under \`## Helped answers\` in report.md). A helped run is never a pass, and every helped question is a trap to diagnose.`,
          "diagnosis.md must cover every trap in the run: the failure that ended the run (if any) and each helped answer's question, naming each one, with a proposed fix for each trap under `## Proposed fix`. Set fix_proposed true when any trap has a proposed fix.",
          "",
        ]
      : []),
    ...(replay
      ? [
          "This failure is a known-good replay (FR244), not a live run: no live run was spent. The run folder holds the replay's files named above instead of report.md.",
          ...(replay.refusals.length
            ? [
                "The replay refused these steps (one line each):",
                ...replay.refusals.map(
                  (r) => `- gate ${r.gate} | step ${r.step} | reason ${r.reason.replace(/\r?\n/g, " / ")}`,
                ),
                `The replay's reason: ${replay.reason}`,
                "Decide, for each refusal, whether it is a wrong refusal by the server's own rules (a fix in the server code), or an out-of-date saved reply because a step's format or order changed (the fix rewrites that reply under .harness/e2e/known-good/<feature>/).",
              ]
            : [
                "The replay recorded no refusal, so this is a replay failure. The replay's reason: " + replay.reason,
                "Decide from that reason and the replay's files what made the replay fail, and whether the fault is a server code fault or an out-of-date saved reply (which the fix rewrites under .harness/e2e/known-good/<feature>/).",
              ]),
          "",
        ]
      : []),
    "Busy real server: if report.md says the owner's real server became busy during the run, a stall in that run is not an app failure. Then say so and propose no app fix for the stall.",
    "",
    "Outputs (write exactly these two files):",
    `1. ${rf}diagnosis.md in plain words, with exactly these three headed parts:`,
    "   ## Where it went wrong",
    "   ## Why",
    "   ## Proposed fix",
    "   If the cause is the model's answer rather than the code, say so under Why. If you propose no fix, say so under Proposed fix.",
    "   Code first: prefer a deterministic code fix (generate, validate, auto-correct, or remove the failure class in code) over prompt or instruction wording. Propose a prompt-only fix only when no mechanical fix exists, and then say why under Proposed fix.",
    `2. ${rf}diagnosis.json containing {"fix_proposed": boolean, "real_server_busy": boolean, "phone_update": "<text>"}: phone_update is two to four plain sentences for the owner's phone on what went wrong and the likely cause, with no file names, identifiers, acronyms or questions (it asks nothing; no questions); fix_proposed is true only when diagnosis.md proposes a fix; real_server_busy is true when the report says the real server became busy and the failure is a stall in that run.`,
    `   diagnosis.json also holds "fix_kind" ("code" | "prompt" | "both" | "none"; "none" exactly when fix_proposed is false) and "why_not_code" (a non-empty string, required when fix_kind is "prompt": why no mechanical code fix exists).`,
    `   diagnosis.json also holds "fault_stage": one of ${FAULT_STAGES.map((s) => `"${s}"`).join(", ")}: the stage of the run where the fault that stopped it lives.`,
    "",
    "Do not edit any code or any other file. You may commit those two files (and only them) on the current branch; nothing else is committed.",
  ].join("\n");
}

function planFixPrompt(ctx: SessionContext): string {
  const rf = folder(need("plan-fix", ctx, "runFolder"));
  const runId = need("plan-fix", ctx, "runId");
  const round = need("plan-fix", ctx, "round");
  const feature = ctx.feature ?? "(see the run folder's report.md)";
  const helper = `cd server && bun run scripts/e2e-round-log.ts set --log ${abs(ctx.repoRoot, ctx.roundLogPath)} --run ${runId}`;
  const failed = ctx.replay ? `refused known-good replay ${runId}` : `failed run ${runId}`;
  return [
    `Step: write and plan the fix for ${failed} of test feature ${feature} (fix loop round ${round}, FR137 steps 3 and 4).`,
    ...(ctx.replay ? ["This was a replay (FR244), not a live run: no live run was spent."] : []),
    "",
    commonRules(ctx),
    "",
    "Inputs: the diagnosis " + `${rf}diagnosis.md` + " and its run folder, `.harness/requirements.md`, `.harness/milestones.md`, `.harness/state.json`, and the code the fix touches.",
    "The diagnosis's proposed fix is taken as agreed under the owner's standing OK. Do not ask anyone.",
    `A diagnosis whose diagnosis.json fix_kind is "code" or "both" is planned as the code change (any wording change may only accompany it, never replace it); one whose fix_kind is "prompt" quotes the diagnosis's why_not_code in the requirements amendment.`,
    "Known-good replies (FR244): when the diagnosis says a saved reply under `.harness/e2e/known-good/<feature>/` is out of date because a step's format or order changed (not a wrong refusal), the fix rewrites that reply, and the note in step 4 says which reply was rewritten and why.",
    "",
    ...(ctx.helped && ctx.helped > 0
      ? [
          "The diagnosis covers several traps from one helped run: plan every proposed fix in it together as the ONE milestone of this round (do not leave any trap's fix for a later round).",
          "",
        ]
      : []),
    "First: if the fix would need an existing test's assertions changed (what a test checks, not only how it is written), do not plan it.",
    `Write ${rf}fix-plan.json as {"milestone": null, "stop": "<plain reason>"} with a plain-words reason, change nothing else, and stop.`,
    "",
    "Otherwise:",
    `1. Write the fix into .harness/requirements.md as a dated amendment (today's date), using the next free FR and AC numbers or amending an existing item the way earlier amendments in that file do. State the fix in plain words, name the run (${runId}), the diagnosis path and fix loop round ${round}, and quote exactly this as its agreement: ${STANDING_OK}`,
    "2. Plan the fix as ONE milestone. Its id is the next M63 suffix not used by any existing milestone (look at every M63 id in .harness/milestones.md and .harness/state.json), placed before M64. Never renumber an existing milestone. Add it to .harness/milestones.md and .harness/state.json the same way the existing M63 milestones are recorded (same fields and layout).",
    `3. Validate: ${CHECK_STATE} (from the repository root). It must pass; fix your entries until it does.`,
    "4. Record on the round log entry of this run, from the repository root:",
    `   ${helper} --milestone <id> --agreement '${STANDING_OK}' --note '<note>'`,
    "   The note is for the owner, in plain words: what failed, the fix being made, that it is built as its own piece of work, and that the same test runs again once it is done. No file names, identifiers or acronyms in the note. It asks nothing.",
    "5. Commit your changes (requirements, milestones, state, round log, any new files under server/fixtures/plan-replies/ and server/fixtures/red-tests/, and any rewritten files under .harness/e2e/known-good/) on the current branch.",
    `6. Write ${rf}fix-plan.json as {"milestone": "<id>"} with the new milestone's id, plus a phone update: {"milestone": "<id>", "phone_update": "<two to four plain sentences: what will change and what it should solve>"}. The phone_update is for the owner's phone: two to four plain sentences, no file names, identifiers or acronyms, and no questions (it asks nothing).`,
  ].join("\n");
}

function implementPrompt(step: "build" | "review", ctx: SessionContext): string {
  const m = need(step, ctx, "milestone");
  const what =
    step === "build"
      ? `Step: build milestone ${m} (fix loop, FR137 step 4).`
      : `Step: review milestone ${m} (fix loop, FR137 step 4: independent review).`;
  return [
    `/harness:implement ${m}`,
    "",
    what,
    `Run exactly one phase of milestone ${m} as the implement skill directs, then return. Work on no other milestone.`,
    `Your only input is milestone ${m}, as recorded in .harness/milestones.md and .harness/state.json.`,
    "Expected output: none beyond the milestone's Status in .harness/state.json, which the driver reads after this session.",
    "",
    commonRules(ctx, true),
    "",
    "If the /harness:implement skill is not available in this session, do not follow its steps by hand; set the milestone BLOCKED (Human Escalation Contract) saying the harness was not loaded, and return.",
    "The owner is not asked anything. Anything the skill would ask the owner becomes BLOCKED with the Human Escalation Contract, written where the skill records it; then return.",
    "Tests: focused tests for the milestone and the server typecheck (`cd server && bun run typecheck`) only. If the full server suite is needed, run it only in foreground groups of about 8 files, never in the background. Always include the plan replay test among them: `cd server && bun test src/jobs/planReplay.test.ts`, and the red replay test: `cd server && bun test src/jobs/redReplay.test.ts`.",
    "Keep existing tests' assertions unchanged. A test edit that keeps the assertions unchanged is fine; a fix that needs an existing test's assertions changed is BLOCKED.",
  ].join("\n");
}

/** The self-contained prompt for one step's fresh session. Throws when the context lacks what the step needs. */
export function sessionPrompt(step: SessionStep, ctx: SessionContext): string {
  switch (step) {
    case "diagnose":
      return diagnosePrompt(ctx);
    case "plan-fix":
      return planFixPrompt(ctx);
    case "build":
    case "review":
      return implementPrompt(step, ctx);
    case "check":
      return "Reply with the single word ok if a skill named harness:implement is available in this session, otherwise the single word missing. Use no tools.";
  }
}

/** The harness plugin folder every session loads (`--plugin-dir`) unless the start option names another. */
export const DEFAULT_PLUGIN_DIR = "/Users/ryankenny/Tools/AgenticCodingHarness";

/** The file whose presence shows the harness plugin folder holds the implement skill. */
export function harnessSkillFile(pluginDir: string): string {
  return join(pluginDir, "skills", "implement", "SKILL.md");
}

/** The headless claude command for one step; the driver spawns it with this cwd and env and applies the step's time limit. */
export function sessionCommand(
  step: SessionStep,
  ctx: SessionContext,
  opts: { claudeBin?: string; pluginDir?: string } = {},
): { cmd: string; args: string[]; cwd: string; env: Record<string, string> } {
  const prompt = sessionPrompt(step, ctx);
  const id = (step === "build" || step === "review" ? ctx.milestone : ctx.runId) ?? "session";
  const deny = [...SESSION_DENY_RULES];
  const args = [
    "-p",
    prompt,
    "--output-format",
    "json",
    "--permission-mode",
    "bypassPermissions",
    "--permission-prompts",
    "none",
    // --disallowedTools takes several values; it is followed by another flag so the list ends there.
    "--disallowedTools",
    ...deny,
    "--plugin-dir",
    opts.pluginDir ?? DEFAULT_PLUGIN_DIR,
    "--settings",
    JSON.stringify({ permissions: { deny } }),
    "--name",
    `e2e-${step}-${id}`,
  ];
  // The sign-in check is one short turn (FR142 (2)); the rest of the command is the same as every step's.
  if (step === "check") args.push("--max-turns", "1");
  const env: Record<string, string> = { GIT_TERMINAL_PROMPT: "0" };
  if (process.env.PATH !== undefined) env.PATH = process.env.PATH;
  env.HOME = process.env.HOME ?? homedir();
  for (const name of SESSION_SIGN_IN_ENV) {
    if (process.env[name] !== undefined) env[name] = process.env[name];
  }
  env.USER ??= userInfo().username;
  return { cmd: opts.claudeBin ?? join(homedir(), ".local", "bin", "claude"), args, cwd: ctx.repoRoot, env };
}

/** FR225: what a fresh stand-in session is given about one task question of a test-server job. */
export interface StandInInput {
  jobId: string;
  /** The task's number, 1-based. */
  task: number;
  question: string;
  options: string[];
  /** The job's recent failure (the failing check and its trimmed output), already bounded in length. */
  recentFailure: string;
}

/** FR225: the prompt for the stand-in session: it acts for the owner, picks one option and gives a one-line reason, as one JSON object. */
export function standInPrompt(input: StandInInput): string {
  return [
    "You are acting for the owner of a coding app during an automated end-to-end test run. A job has stopped and is asking the owner a multiple-choice question about a task that keeps failing. Pick the one option the owner would most likely pick.",
    "",
    `Job: ${input.jobId}, task ${input.task}`,
    `Question: ${input.question}`,
    "Options:",
    ...input.options.map((option, n) => `${n}: ${option}`),
    "",
    "The job's recent failure:",
    input.recentFailure === "" ? "(none recorded)" : input.recentFailure,
    "",
    'Reply with exactly one JSON object and nothing else: {"choice": <the option number>, "reason": "<one line saying why>"}. Use no tools.',
  ].join("\n");
}

/** FR225: the headless claude command for one stand-in answer: the same shape, env, deny rules and plugin folder as sessionCommand, one turn. */
export function standInCommand(
  input: StandInInput,
  opts: { claudeBin?: string; pluginDir?: string; repoRoot?: string } = {},
): { cmd: string; args: string[]; cwd: string; env: Record<string, string> } {
  const deny = [...SESSION_DENY_RULES];
  const args = [
    "-p",
    standInPrompt(input),
    "--output-format",
    "json",
    "--permission-mode",
    "bypassPermissions",
    "--permission-prompts",
    "none",
    "--disallowedTools",
    ...deny,
    "--plugin-dir",
    opts.pluginDir ?? DEFAULT_PLUGIN_DIR,
    "--settings",
    JSON.stringify({ permissions: { deny } }),
    "--name",
    `e2e-stand-in-${input.jobId}`,
    "--max-turns",
    "1",
  ];
  const env: Record<string, string> = { GIT_TERMINAL_PROMPT: "0" };
  if (process.env.PATH !== undefined) env.PATH = process.env.PATH;
  env.HOME = process.env.HOME ?? homedir();
  for (const name of SESSION_SIGN_IN_ENV) {
    if (process.env[name] !== undefined) env[name] = process.env[name];
  }
  env.USER ??= userInfo().username;
  return { cmd: opts.claudeBin ?? join(homedir(), ".local", "bin", "claude"), args, cwd: opts.repoRoot ?? process.cwd(), env };
}

/**
 * FR225: the stand-in's choice from claude's `--output-format json` output (or the bare reply). Returns undefined for an unusable
 * reply: not JSON, no object with a choice and reason, a choice that is not a whole number inside the options, or an empty reason.
 * The reason is collapsed to one line.
 */
export function parseStandInReply(output: string, optionCount: number): { choice: number; reason: string } | undefined {
  const objectIn = (text: string): any => {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start < 0 || end < start) return undefined;
    try {
      return JSON.parse(text.slice(start, end + 1));
    } catch {
      return undefined;
    }
  };
  let reply = objectIn(output);
  if (reply && typeof reply.result === "string" && reply.choice === undefined) reply = objectIn(reply.result);
  if (!reply || typeof reply !== "object") return undefined;
  const { choice, reason } = reply as { choice: unknown; reason: unknown };
  if (typeof choice !== "number" || !Number.isInteger(choice) || choice < 0 || choice >= optionCount) return undefined;
  if (typeof reason !== "string") return undefined;
  const oneLine = reason.replace(/\s+/g, " ").trim();
  return oneLine === "" ? undefined : { choice, reason: oneLine };
}

export type SessionAnswer = { kind: "ok" } | { kind: "signed-out" } | { kind: "out-of-usage"; resetAt?: string };

const SIGNED_OUT_PATTERNS = [/not logged in/i, /please run \/login/i, /invalid api key/i, /oauth token has expired/i, /authentication_error/i];

/** Claude's `--output-format json` answer in the output: the whole output, or else the last line that is a JSON object (stderr shares the file). */
function sessionJson(output: string): { result?: unknown; is_error?: unknown } | undefined {
  const tryParse = (t: string) => {
    try {
      const v: unknown = JSON.parse(t);
      return v && typeof v === "object" && !Array.isArray(v) ? (v as { result?: unknown; is_error?: unknown }) : undefined;
    } catch {
      return undefined;
    }
  };
  const whole = tryParse(output);
  if (whole) return whole;
  const lines = output.split("\n").map((l) => l.trim());
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i];
    if (!line?.startsWith("{")) continue;
    const v = tryParse(line);
    if (v) return v;
  }
  return undefined;
}

/**
 * Reads a session's raw output (normally Claude's `--output-format json` object, whose `result` string holds the message; plain text
 * works too) and says whether it reports "not signed in" or "usage limit reached" (FR142 (3)). Signed-out wins when both match.
 * Only a failure answer counts: JSON with `is_error: true`, a non-zero (or missing) exitCode when one is given, or output that is
 * not JSON at all. A JSON answer that is not an error from a process that did not fail is "ok" whatever its text says, so a session
 * that merely writes about these messages never stops the loop.
 */
export function classifySessionAnswer(output: string, opts?: { exitCode?: number | null }): SessionAnswer {
  const json = sessionJson(output);
  const exitFailed = opts !== undefined && "exitCode" in opts && opts.exitCode !== 0;
  if (json && json.is_error !== true && !exitFailed) return { kind: "ok" };
  const text = json && typeof json.result === "string" ? json.result : output;
  if (SIGNED_OUT_PATTERNS.some((re) => re.test(text))) return { kind: "signed-out" };
  const outOfUsage = /usage limit reached|hit your limit/i.test(text) || (/limit reached/i.test(text) && /reset/i.test(text));
  if (!outOfUsage) return { kind: "ok" };
  const unix = /limit reached\|(\d{9,})/i.exec(text);
  if (unix) {
    const d = new Date(Number(unix[1]) * 1000);
    if (!Number.isNaN(d.getTime())) return { kind: "out-of-usage", resetAt: d.toISOString() };
  }
  const said = /\bresets?\s+(.+?)(?:\.\s|\.?$)/im.exec(text);
  const resetAt = said?.[1]?.trim();
  return resetAt ? { kind: "out-of-usage", resetAt } : { kind: "out-of-usage" };
}

/** The driver refuses to run any step on main (or master), or with no branch checked out. */
export function refuseMain(branch: string): { ok: boolean; reason?: string } {
  const b = branch.trim().replace(/^refs\/heads\//, "");
  if (b === "main" || b === "master") return { ok: false, reason: `refusing to run a loop step on ${b}: switch to a work branch first` };
  if (b === "" || b === "HEAD") return { ok: false, reason: "refusing to run a loop step with no branch checked out" };
  return { ok: true };
}

/** Files the driver checks for after the session; a missing one means the step gave no result. */
export function expectedOutputs(step: SessionStep, ctx: SessionContext): string[] {
  switch (step) {
    case "diagnose": {
      const rf = abs(ctx.repoRoot, need(step, ctx, "runFolder"));
      return [join(rf, "diagnosis.md"), join(rf, "diagnosis.json")];
    }
    case "plan-fix":
      return [join(abs(ctx.repoRoot, need(step, ctx, "runFolder")), "fix-plan.json")];
    case "build":
    case "review":
    case "check":
      return [];
  }
}
