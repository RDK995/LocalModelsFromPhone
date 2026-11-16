import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { homedir, userInfo } from "node:os";
import { join } from "node:path";
import {
  classifySessionAnswer,
  DEFAULT_PLUGIN_DIR,
  expectedOutputs,
  harnessSkillFile,
  parseStandInReply,
  refuseMain,
  SESSION_DENY_RULES,
  SESSION_SIGN_IN_ENV,
  SESSION_TIME_LIMITS_MS,
  sessionCommand,
  sessionPrompt,
  standInCommand,
  standInPrompt,
  type StandInInput,
  type SessionContext,
  type SessionStep,
} from "./e2e-driver-sessions";

/**
 * M63zs-T3 / FR141 (2): the headless session launcher. Each judgement step of the loop gets its own fresh `claude -p` session with a
 * self-contained prompt; permission prompts are off, so the no-push / no-main / real-server-GET-only boundary is set here in both the
 * prompt and the deny rules.
 */

const REPO = "/Users/ryankenny/Projects/CodingHarnessv2";
const RUN_ID = "2026-11-06T21-31-36-405Z-lk68ew";
const RUN_FOLDER = `.harness/evidence/e2e/${RUN_ID}/`;
const ROUND_LOG = ".harness/evidence/e2e/round-log.md";
const STANDING_OK = 'FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)")';

const CTX: Record<SessionStep, SessionContext> = {
  diagnose: {
    repoRoot: REPO,
    roundLogPath: ROUND_LOG,
    runId: RUN_ID,
    runFolder: RUN_FOLDER,
    codePaths: ["server/src/feature-steps.ts", "server/src/jobs/red-gate.ts"],
  },
  "plan-fix": { repoRoot: REPO, roundLogPath: ROUND_LOG, runId: RUN_ID, runFolder: RUN_FOLDER, feature: "e2e-front-end-screen", round: 4 },
  build: { repoRoot: REPO, roundLogPath: ROUND_LOG, milestone: "M63zr" },
  review: { repoRoot: REPO, roundLogPath: ROUND_LOG, milestone: "M63zr" },
  check: { repoRoot: REPO, roundLogPath: ROUND_LOG },
};
const STEPS: SessionStep[] = ["diagnose", "plan-fix", "build", "review"];

function argAfter(args: string[], flag: string): string | undefined {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : undefined;
}

/** The values given to the variadic --disallowedTools: every arg after it up to the next flag. */
function disallowed(args: string[]): string[] {
  const i = args.indexOf("--disallowedTools");
  const out: string[] = [];
  for (let j = i + 1; j < args.length && !args[j].startsWith("-"); j++) out.push(args[j]);
  return out;
}

describe("time limits and deny rules", () => {
  it("has the planned time limit per step", () => {
    expect(SESSION_TIME_LIMITS_MS.diagnose).toBe(45 * 60 * 1000);
    expect(SESSION_TIME_LIMITS_MS["plan-fix"]).toBe(45 * 60 * 1000);
    expect(SESSION_TIME_LIMITS_MS.build).toBe(3 * 60 * 60 * 1000);
    expect(SESSION_TIME_LIMITS_MS.review).toBe(2 * 60 * 60 * 1000);
  });

  it("denies at least the planned git, launchctl and real-server write rules", () => {
    for (const rule of [
      "Bash(git push:*)",
      "Bash(git push *)",
      "Bash(git merge *)",
      "Bash(git rebase *)",
      "Bash(git checkout main*)",
      "Bash(git switch main*)",
      "Bash(git branch -D *)",
      "Bash(git branch -d *)",
      "Bash(git reset --hard*)",
      "Bash(git stash*)",
      "Bash(launchctl *)",
    ]) {
      expect(SESSION_DENY_RULES).toContain(rule);
    }
    expect(SESSION_DENY_RULES.some((r) => r.startsWith("Bash(curl") && r.includes("7789"))).toBe(true);
  });
});

describe.each(STEPS)("sessionCommand(%s)", (step) => {
  const ctx = CTX[step];
  const { cmd, args, cwd, env } = sessionCommand(step, ctx);
  const prompt = sessionPrompt(step, ctx);

  it("runs the default claude binary headless in the repo root with the prompt", () => {
    expect(cmd).toBe(join(homedir(), ".local", "bin", "claude"));
    expect(cwd).toBe(REPO);
    expect(argAfter(args, "-p")).toBe(prompt);
  });

  it("uses bypassPermissions with permission prompts off, json output and a session name", () => {
    expect(argAfter(args, "--permission-mode")).toBe("bypassPermissions");
    expect(argAfter(args, "--permission-prompts")).toBe("none");
    expect(argAfter(args, "--output-format")).toBe("json");
    expect(argAfter(args, "--name")).toMatch(new RegExp(`^e2e-${step}-`));
    expect(args).not.toContain("--no-session-persistence");
  });

  it("passes every deny rule both in --disallowedTools and in the --settings JSON", () => {
    expect(disallowed(args)).toEqual([...SESSION_DENY_RULES]);
    const settings = JSON.parse(argAfter(args, "--settings") ?? "{}");
    expect(settings.permissions.deny).toEqual([...SESSION_DENY_RULES]);
  });

  it("has no arg that mentions push outside the deny rules and the prompt", () => {
    const settingsArg = argAfter(args, "--settings");
    for (const a of args) {
      if (a === prompt || a === settingsArg || SESSION_DENY_RULES.includes(a)) continue;
      expect(a.toLowerCase()).not.toContain("push");
    }
  });

  it("mentions push in the prompt only inside a never-push rule", () => {
    expect(prompt.toLowerCase()).toContain("never push");
    expect(prompt.toLowerCase().replaceAll("never push", "")).not.toContain("push");
  });

  it("states the common rules: main, real server, stash, uncommitted work, polling, tokens, no one at the keyboard", () => {
    expect(prompt).toContain(REPO);
    expect(prompt).toMatch(/never commit on, merge into or switch to main/i);
    expect(prompt).toContain("com.harness.server");
    expect(prompt).toContain("127.0.0.1:7789");
    expect(prompt).toMatch(/GET requests only/);
    expect(prompt).toMatch(/never run `git stash`/i);
    expect(prompt).toMatch(/never discard uncommitted work/i);
    expect(prompt).toMatch(/while/);
    expect(prompt).toMatch(/until/);
    expect(prompt).toMatch(/tokens/i);
    expect(prompt).toMatch(/no person at the keyboard/i);
    expect(prompt).toMatch(/do not ask any question/i);
  });

  it("passes only PATH, HOME and the named sign-in setting USER through, with git terminal prompts off", () => {
    expect(Object.keys(env).sort()).toEqual(["GIT_TERMINAL_PROMPT", "HOME", "PATH", "USER"]);
    expect(env.GIT_TERMINAL_PROMPT).toBe("0");
  });

  it("uses only flags that claude 2.1.319's --help lists", () => {
    const help = readFileSync(join(import.meta.dir, "fixtures", "claude-help-2.1.319.txt"), "utf8");
    const flags = args.filter((a) => /^--?[a-zA-Z]/.test(a) && !a.includes("(") && a !== prompt);
    expect(flags.length).toBeGreaterThan(5);
    for (const f of flags) {
      expect(help).toMatch(new RegExp(`(^|[\\s,])${f.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&")}[\\s,]`, "m"));
    }
    for (const choice of ["bypassPermissions", '"none"', '"json"']) expect(help).toContain(choice);
  });
});

/** FR142 (1): the session gets the named sign-in setting USER and never the whole environment. */
describe("session sign-in environment", () => {
  const KEYS = ["FAKE_SECRET_TOKEN", "ANTHROPIC_API_KEY", "CLAUDE_CODE_OAUTH_TOKEN", "USER"] as const;
  let saved: Record<string, string | undefined> = {};
  beforeEach(() => {
    saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
  });
  afterEach(() => {
    for (const k of KEYS) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  });

  it("passes USER and nothing else beyond GIT_TERMINAL_PROMPT, PATH and HOME, even when secrets are set", () => {
    process.env.FAKE_SECRET_TOKEN = "x";
    process.env.ANTHROPIC_API_KEY = "y";
    process.env.CLAUDE_CODE_OAUTH_TOKEN = "z";
    const { env } = sessionCommand("build", CTX.build);
    expect(Object.keys(env).sort()).toEqual(["GIT_TERMINAL_PROMPT", "HOME", "PATH", "USER"]);
  });

  it("sets USER from process.env.USER when set, and from os.userInfo() when it is not", () => {
    process.env.USER = "owner-test";
    expect(sessionCommand("build", CTX.build).env.USER).toBe("owner-test");
    delete process.env.USER;
    expect(sessionCommand("build", CTX.build).env.USER).toBe(userInfo().username);
  });

  it("names USER as the only sign-in setting, in a frozen list", () => {
    expect(SESSION_SIGN_IN_ENV).toEqual(["USER"]);
    expect(Object.isFrozen(SESSION_SIGN_IN_ENV)).toBe(true);
  });
});

describe("check session (FR142 (2))", () => {
  it("uses the same environment keys as a build step and one turn only", () => {
    const check = sessionCommand("check", CTX.check);
    expect(Object.keys(check.env).sort()).toEqual(Object.keys(sessionCommand("build", CTX.build).env).sort());
    expect(argAfter(check.args, "--max-turns")).toBe("1");
    expect(argAfter(check.args, "--name")).toBe("e2e-check-session");
    expect(sessionCommand("check", { ...CTX.check, runId: "r1" }).args).toContain("e2e-check-r1");
    expect(sessionCommand("build", CTX.build).args).not.toContain("--max-turns");
  });

  it("has a tiny prompt, a 2 minute limit and no expected outputs", () => {
    expect(sessionPrompt("check", CTX.check)).toContain("ok");
    expect(sessionPrompt("check", CTX.check).length).toBeLessThan(300);
    expect(SESSION_TIME_LIMITS_MS.check).toBe(120000);
    expect(expectedOutputs("check", CTX.check)).toEqual([]);
  });
});

describe("sessionCommand options", () => {
  it("takes another claude binary", () => {
    expect(sessionCommand("build", CTX.build, { claudeBin: "/opt/claude" }).cmd).toBe("/opt/claude");
  });
});

describe("harness plugin folder (FR145, M63zy-AC1, AC3)", () => {
  it("every session command carries --plugin-dir with the default folder", () => {
    expect(DEFAULT_PLUGIN_DIR).toBe("/Users/ryankenny/Tools/AgenticCodingHarness");
    for (const step of [...STEPS, "check"] as SessionStep[]) {
      expect(argAfter(sessionCommand(step, CTX[step]).args, "--plugin-dir")).toBe(DEFAULT_PLUGIN_DIR);
    }
  });

  it("every session command carries the other folder when one is named", () => {
    for (const step of [...STEPS, "check"] as SessionStep[]) {
      const args = sessionCommand(step, CTX[step], { pluginDir: "/somewhere/else" }).args;
      expect(args.filter((a) => a === "--plugin-dir")).toHaveLength(1);
      expect(argAfter(args, "--plugin-dir")).toBe("/somewhere/else");
    }
  });

  it("--plugin-dir does not join the --disallowedTools list", () => {
    const args = sessionCommand("build", CTX.build).args;
    expect(args.indexOf("--plugin-dir")).not.toBe(args.indexOf("--disallowedTools") + 1);
    expect(args[args.indexOf("--disallowedTools") + 1 + SESSION_DENY_RULES.length]?.startsWith("--")).toBe(true);
  });

  it("names the skill file under a folder", () => {
    expect(harnessSkillFile("/p")).toBe("/p/skills/implement/SKILL.md");
  });

  it("the check prompt asks for ok or missing about harness:implement, with no tools", () => {
    const p = sessionPrompt("check", CTX.check);
    expect(p).toContain("harness:implement");
    expect(p).toContain("missing");
    expect(p).toContain("Use no tools");
    expect(p.length).toBeLessThan(400);
  });

  it.each(["build", "review"] as const)("the %s prompt says not to follow the steps by hand, but to set BLOCKED saying the harness was not loaded", (step) => {
    const p = sessionPrompt(step, CTX[step]);
    expect(p).toContain("/harness:implement");
    expect(p).toMatch(/not available/);
    expect(p).toMatch(/do not follow (its|the) steps by hand/i);
    expect(p).toMatch(/BLOCKED/);
    expect(p).toMatch(/harness was not loaded/);
  });
});

describe("diagnose prompt", () => {
  const p = sessionPrompt("diagnose", CTX.diagnose);
  it("names its run folder, the evidence files and its code paths", () => {
    expect(p).toContain(RUN_FOLDER);
    for (const f of ["report.md", "feature.json", "jobs/", "requests.jsonl", "git-log.txt", "runner.log", "real-server.jsonl"]) {
      expect(p).toContain(f);
    }
    for (const c of CTX.diagnose.codePaths ?? []) expect(p).toContain(c);
  });
  it("says it is not given the round log, earlier diagnoses, the chat or the routine, and names none of them", () => {
    expect(p).toMatch(/not given the round log/i);
    expect(p).toMatch(/earlier diagnoses/i);
    expect(p).toMatch(/chat/i);
    expect(p).toMatch(/routine/i);
    expect(p).not.toContain(ROUND_LOG);
    expect(p).not.toContain("round-log");
    expect(p).not.toContain("routine.md");
    expect(p).not.toContain("requirements.md");
  });
  it("asks for the three headed parts and the json outcome, with the busy-real-server rule", () => {
    expect(p).toContain(`${RUN_FOLDER}diagnosis.md`);
    expect(p).toContain("## Where it went wrong");
    expect(p).toContain("## Why");
    expect(p).toContain("## Proposed fix");
    expect(p).toContain(`${RUN_FOLDER}diagnosis.json`);
    expect(p).toContain('"fix_proposed"');
    expect(p).toContain('"real_server_busy"');
    expect(p).toMatch(/real server.*busy/i);
    expect(p).toMatch(/not an app failure/i);
    expect(p).toMatch(/do not edit any code/i);
  });
  it("asks for a plain phone_update in diagnosis.json that asks nothing", () => {
    expect(p).toContain('"phone_update"');
    expect(p).toMatch(/phone_update[^\n]*two to four plain sentences/i);
    expect(p).toMatch(/phone_update[^\n]*no questions/i);
  });
  it("needs a run folder", () => {
    expect(() => sessionPrompt("diagnose", { repoRoot: REPO, roundLogPath: ROUND_LOG })).toThrow();
  });
});

describe.each(["diagnose", "plan-fix"] as const)("%s prompt keeps the checked-out branch only", (step) => {
  const p = sessionPrompt(step, CTX[step]);
  it("says the checked-out branch only", () => {
    expect(p).toContain("Work only in this repository, on the branch that is checked out now.");
    expect(p).toContain("Commit only on the branch that is checked out now.");
    expect(p).not.toMatch(/own work branch/i);
  });
});

describe("plan-fix prompt", () => {
  const p = sessionPrompt("plan-fix", CTX["plan-fix"]);
  it("reads the diagnosis and quotes the standing OK exactly", () => {
    expect(p).toContain(`${RUN_FOLDER}diagnosis.md`);
    expect(p).toContain(STANDING_OK);
    expect(p).toContain(".harness/requirements.md");
  });
  it("plans one milestone with the next free M63 suffix before M64 and validates the state", () => {
    expect(p).toContain(".harness/milestones.md");
    expect(p).toContain(".harness/state.json");
    expect(p).toMatch(/M64/);
    expect(p).toMatch(/never renumber/i);
    expect(p).toContain(
      "python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json --milestones .harness/milestones.md --requirements .harness/requirements.md",
    );
  });
  it("records the agreement, the note and the milestone with the round-log helper on its run", () => {
    expect(p).toContain(`bun run scripts/e2e-round-log.ts set --log ${join(REPO, ROUND_LOG)} --run ${RUN_ID}`);
    expect(p).toContain("--agreement");
    expect(p).toContain("--note");
    expect(p).toContain("--milestone");
    expect(p).toContain("e2e-front-end-screen");
    expect(p).toMatch(/round 4/);
  });
  it("writes fix-plan.json, with the stop form for a fix that changes a test's assertions", () => {
    expect(p).toContain(`${RUN_FOLDER}fix-plan.json`);
    expect(p).toContain('{"milestone": "<id>"}');
    expect(p).toContain('{"milestone": null, "stop": "<plain reason>"}');
    expect(p).toMatch(/assertions/);
    expect(p).toMatch(/commit/i);
  });
});

describe("plan-fix prompt phone update", () => {
  const p = sessionPrompt("plan-fix", CTX["plan-fix"]);
  it("asks for a plain phone_update beside the milestone, with no questions", () => {
    expect(p).toContain('{"milestone": "<id>", "phone_update": "<');
    expect(p).toMatch(/phone_update[^\n]*two to four plain sentences/i);
    expect(p).toMatch(/phone_update[^\n]*no questions/i);
  });
});

describe.each(["build", "review"] as const)("%s prompt", (step) => {
  const p = sessionPrompt(step, CTX[step]);
  it("starts with /harness:implement and names the milestone", () => {
    expect(p.startsWith("/harness:implement")).toBe(true);
    expect(p.split("\n")[0]).toContain("M63zr");
  });
  it("runs one phase, never asks the owner and keeps test assertions", () => {
    expect(p).toMatch(/exactly one phase/i);
    expect(p).toContain("BLOCKED");
    expect(p).toContain("Human Escalation Contract");
    expect(p).toMatch(/about 8 files/);
    expect(p).toMatch(/never in the background/i);
    expect(p).toMatch(/assertions unchanged/i);
    expect(p).toMatch(/typecheck/i);
  });
  it("allows the milestone's own work branch, still forbids main and push, and never contradicts itself", () => {
    expect(p).toMatch(/milestone's own work branch/i);
    expect(p).toMatch(/never push/i);
    expect(p).toMatch(/Never commit on, merge into or switch to main \(or master\)/);
    expect(p).toMatch(/commit only on that (work )?branch/i);
    expect(p).not.toContain("on the branch that is checked out now");
  });
  it("expects no output files (the driver reads the milestone status)", () => {
    expect(expectedOutputs(step, CTX[step])).toEqual([]);
  });
  it("states its one input (the named milestone in the milestone and state files) and its output (the Status in state.json)", () => {
    expect(p).toMatch(/only input/i);
    expect(p).toContain(".harness/milestones.md");
    expect(p).toContain(".harness/state.json");
    const outLine = p.split("\n").find((l) => l.startsWith("Expected output:")) ?? "";
    expect(outLine).toContain(".harness/state.json");
    expect(outLine).toMatch(/Status/);
    expect(outLine).toContain("the milestone's Status in .harness/state.json");
  });
  it("needs a milestone", () => {
    expect(() => sessionPrompt(step, { repoRoot: REPO, roundLogPath: ROUND_LOG })).toThrow();
  });
});

describe("expectedOutputs", () => {
  it("diagnose: diagnosis.md and diagnosis.json in the run folder", () => {
    expect(expectedOutputs("diagnose", CTX.diagnose)).toEqual([
      join(REPO, RUN_FOLDER, "diagnosis.md"),
      join(REPO, RUN_FOLDER, "diagnosis.json"),
    ]);
  });
  it("plan-fix: fix-plan.json in the run folder", () => {
    expect(expectedOutputs("plan-fix", CTX["plan-fix"])).toEqual([join(REPO, RUN_FOLDER, "fix-plan.json")]);
  });
});

describe("refuseMain", () => {
  it("refuses main and master", () => {
    for (const b of ["main", "master"]) {
      const r = refuseMain(b);
      expect(r.ok).toBe(false);
      expect(r.reason).toBeTruthy();
    }
  });
  it("allows a work branch", () => {
    expect(refuseMain("m63zr-slash")).toEqual({ ok: true });
  });
  it("refuses an empty branch name and a detached HEAD", () => {
    for (const b of ["", "HEAD"]) {
      const r = refuseMain(b);
      expect(r.ok).toBe(false);
      expect(r.reason).toBeTruthy();
    }
  });
});

describe("classifySessionAnswer (FR142 (3))", () => {
  it("a not-signed-in answer is signed-out", () => {
    const out = JSON.stringify({ type: "result", is_error: true, result: "Not logged in · Please run /login" });
    expect(classifySessionAnswer(out)).toEqual({ kind: "signed-out" });
    for (const t of ["Invalid API key", "OAuth token has expired", "authentication_error", "please run /login"]) {
      expect(classifySessionAnswer(t).kind).toBe("signed-out");
    }
  });

  it("a usage-limit answer with a unix reset time gives the ISO time", () => {
    const out = JSON.stringify({ is_error: true, result: "Claude AI usage limit reached|1762531200" });
    expect(classifySessionAnswer(out)).toEqual({ kind: "out-of-usage", resetAt: "2025-11-07T16:00:00.000Z" });
  });

  it("a hit-your-limit answer gives the reset text up to the end of the sentence", () => {
    expect(classifySessionAnswer("You've hit your limit · resets 5pm (Europe/London)")).toEqual({
      kind: "out-of-usage",
      resetAt: "5pm (Europe/London)",
    });
  });

  it("a usage-limit answer with no time has no resetAt", () => {
    const r = classifySessionAnswer("usage limit reached");
    expect(r.kind).toBe("out-of-usage");
    expect((r as { resetAt?: string }).resetAt).toBeUndefined();
  });

  it("a normal success answer is ok, and signed-out wins when both match", () => {
    expect(classifySessionAnswer(JSON.stringify({ type: "result", is_error: false, result: "Done. All tests pass." }))).toEqual({ kind: "ok" });
    expect(classifySessionAnswer("")).toEqual({ kind: "ok" });
    expect(classifySessionAnswer("Not logged in. usage limit reached").kind).toBe("signed-out");
  });
});

describe("classifySessionAnswer: only a failure answer is a hard stop (FR142 (3) guard)", () => {
  const quoting = JSON.stringify({
    type: "result",
    is_error: false,
    result: "Added a check: when Claude says Not logged in or usage limit reached, the loop stops. Please run /login is matched too.",
  });

  it("a successful session (exit 0, is_error false) that quotes the phrases is ok", () => {
    expect(classifySessionAnswer(quoting, { exitCode: 0 })).toEqual({ kind: "ok" });
    expect(classifySessionAnswer(quoting)).toEqual({ kind: "ok" });
  });

  it("a successful JSON answer after stray warning lines is still read as JSON and is ok", () => {
    expect(classifySessionAnswer(`warning: something minor\n${quoting}\n`, { exitCode: 0 })).toEqual({ kind: "ok" });
  });

  it("the same text is a hard stop when the process exited non-zero, or the JSON says is_error", () => {
    expect(classifySessionAnswer(quoting, { exitCode: 1 }).kind).toBe("signed-out");
    expect(classifySessionAnswer(quoting, { exitCode: null }).kind).toBe("signed-out");
    const errored = JSON.stringify({ type: "result", is_error: true, result: "Claude AI usage limit reached|1762531200" });
    expect(classifySessionAnswer(errored, { exitCode: 0 })).toEqual({ kind: "out-of-usage", resetAt: "2025-11-07T16:00:00.000Z" });
  });

  it("plain text (not JSON) is read for the phrases even on exit 0", () => {
    expect(classifySessionAnswer("Not logged in · Please run /login", { exitCode: 0 }).kind).toBe("signed-out");
  });

  it('"limit reached" together with "resets" alone is out-of-usage with the reset text', () => {
    expect(classifySessionAnswer("5-hour limit reached ∙ resets 3pm")).toEqual({ kind: "out-of-usage", resetAt: "3pm" });
    expect(classifySessionAnswer("5-hour limit reached", { exitCode: 1 })).toEqual({ kind: "ok" });
  });
});

describe("M63zzd-AC1: code fix preferred over new instructions (FR150)", () => {
  it("M63zzd-AC1: the diagnose prompt holds the code-first rule and asks for fix_kind and why_not_code", () => {
    const p = sessionPrompt("diagnose", CTX.diagnose);
    expect(p).not.toContain("the proposed fix may then be a prompt or rule change");
    expect(p).toMatch(/prefer a deterministic code fix/i);
    expect(p).toMatch(/prompt-only fix only when no mechanical fix exists/i);
    expect(p).toContain('"fix_kind"');
    expect(p).toContain('"why_not_code"');
    expect(p).toMatch(/fix_kind[^\n]*"none"[^\n]*fix_proposed is false/i);
    expect(p).toMatch(/why_not_code[^\n]*non-empty[^\n]*"prompt"/i);
  });
  it("M63zzd-AC1: the plan-fix prompt plans code/both as the code change and quotes why_not_code for prompt", () => {
    const p = sessionPrompt("plan-fix", CTX["plan-fix"]);
    expect(p).toMatch(/fix_kind is "code" or "both"[^\n]*planned as the code change/i);
    expect(p).toMatch(/never replace it/i);
    expect(p).toMatch(/"prompt"[^\n]*quotes[^\n]*why_not_code/i);
  });
});

/** M63zzzi-T4 / FR179 (3), (4): the plan-fix commit step names the plan replies folder; build and review name the replay test. */
describe("M63zzzi-T4: plan replay in the session prompts (FR179 (3), (4))", () => {
  it("M63zzzi-T4: the plan-fix commit step names server/fixtures/plan-replies/", () => {
    expect(sessionPrompt("plan-fix", CTX["plan-fix"])).toContain("server/fixtures/plan-replies/");
  });
  it.each(["build", "review"] as const)("M63zzzi-T4: the %s prompt names the plan replay test as a focused test", (step) => {
    expect(sessionPrompt(step, CTX[step])).toContain("bun test src/jobs/planReplay.test.ts");
  });
});

/** M63zzzp-T4 / FR186 (5), AC185 (e): the plan-fix commit step names the red tests folder; build and review name the red replay test. */
describe("M63zzzp-T4: red replay in the session prompts (FR186 (5), AC185 (e))", () => {
  it("M63zzzp-T4: the plan-fix commit step names server/fixtures/red-tests/", () => {
    expect(sessionPrompt("plan-fix", CTX["plan-fix"])).toContain("server/fixtures/red-tests/");
  });
  it.each(["build", "review"] as const)("M63zzzp-T4: the %s prompt names the red replay test as a focused test", (step) => {
    expect(sessionPrompt(step, CTX[step])).toContain("cd server && bun test src/jobs/redReplay.test.ts");
  });
  it.each(["build", "review"] as const)("M63zzzp-T4: the %s prompt still names the plan replay test", (step) => {
    expect(sessionPrompt(step, CTX[step])).toContain("cd server && bun test src/jobs/planReplay.test.ts");
  });
});

describe("the stand-in helpers (M63zzzzzg, FR225)", () => {
  const input: StandInInput = { jobId: "j9", task: 3, question: "Split the task?", options: ["Split", "Keep"], recentFailure: "scenarios failed: expected 2" };

  it("standInPrompt acts for the owner and gives the question, numbered options, the failure and the reply shape", () => {
    const prompt = standInPrompt(input);
    expect(prompt).toContain("acting for the owner");
    expect(prompt).toContain("Split the task?");
    expect(prompt).toContain("0: Split");
    expect(prompt).toContain("1: Keep");
    expect(prompt).toContain("scenarios failed: expected 2");
    expect(prompt).toContain('{"choice": <the option number>, "reason": "<one line saying why>"}');
  });

  it("standInCommand is the headless shape of sessionCommand with one turn and its own name", () => {
    const { args, env } = standInCommand(input, { claudeBin: "/bin/claude", pluginDir: "/plug" });
    expect(args[0]).toBe("-p");
    expect(args).toContain("--output-format");
    expect(args[args.indexOf("--output-format") + 1]).toBe("json");
    expect(args[args.indexOf("--max-turns") + 1]).toBe("1");
    expect(args[args.indexOf("--name") + 1]).toBe("e2e-stand-in-j9");
    expect(args[args.indexOf("--plugin-dir") + 1]).toBe("/plug");
    expect(args[args.indexOf("--permission-prompts") + 1]).toBe("none");
    for (const rule of SESSION_DENY_RULES) expect(args).toContain(rule);
    expect(JSON.parse(args[args.indexOf("--settings") + 1])).toEqual({ permissions: { deny: [...SESSION_DENY_RULES] } });
    expect(env.GIT_TERMINAL_PROMPT).toBe("0");
  });

  it("parseStandInReply reads claude's json output and a bare reply, and collapses the reason to one line", () => {
    const inner = '{"choice": 1, "reason": "keep\\n going"}';
    expect(parseStandInReply(JSON.stringify({ type: "result", result: inner }), 2)).toEqual({ choice: 1, reason: "keep going" });
    expect(parseStandInReply("```json\n" + inner + "\n```", 2)).toEqual({ choice: 1, reason: "keep going" });
    expect(parseStandInReply(inner, 2)).toEqual({ choice: 1, reason: "keep going" });
  });

  it("parseStandInReply returns undefined for an unusable reply", () => {
    expect(parseStandInReply("not json", 2)).toBeUndefined();
    expect(parseStandInReply('{"choice": 2, "reason": "x"}', 2)).toBeUndefined();
    expect(parseStandInReply('{"choice": -1, "reason": "x"}', 2)).toBeUndefined();
    expect(parseStandInReply('{"choice": 0.5, "reason": "x"}', 2)).toBeUndefined();
    expect(parseStandInReply('{"choice": "0", "reason": "x"}', 2)).toBeUndefined();
    expect(parseStandInReply('{"choice": 0, "reason": "  "}', 2)).toBeUndefined();
    expect(parseStandInReply('{"choice": 0}', 2)).toBeUndefined();
    expect(parseStandInReply(JSON.stringify({ result: "no object here" }), 2)).toBeUndefined();
  });
});

describe("M63zzzzzzg-AC2, AC3: a refused known-good replay in the diagnose and plan-fix prompts (FR244 (3))", () => {
  const REPLAY: NonNullable<SessionContext["replay"]> = {
    refusals: [
      { gate: "off-limits", step: "job plan", reason: "wrote into server/src/a.ts\nand server/src/b.ts" },
      { gate: "red", step: "task", reason: "test changed" },
    ],
    reason: "replay refused at the job plan step",
  };
  const REPLAY_NO_REFUSAL: NonNullable<SessionContext["replay"]> = { refusals: [], reason: "replay ended with no answer" };
  const replayDiagnose: SessionContext = { ...CTX.diagnose, replay: REPLAY };
  const replayDiagnoseEmpty: SessionContext = { ...CTX.diagnose, replay: REPLAY_NO_REFUSAL };
  const replayPlanFix: SessionContext = { ...CTX["plan-fix"], replay: REPLAY };

  it("the diagnose prompt with a replay says it is a known-good replay, spends no live run, and names the replay files", () => {
    const p = sessionPrompt("diagnose", replayDiagnose);
    expect(p).toMatch(/known-good replay \(FR244\), not a live run/);
    expect(p).toMatch(/no live run was spent/i);
    for (const f of ["replay.json", "replay.md", "model-requests.jsonl", "model-messages.jsonl"]) expect(p).toContain(f);
    expect(p).toMatch(/read no other file/i);
  });
  it("the diagnose prompt with a replay lists each refusal as gate | step | reason, with newlines joined by ' / '", () => {
    const p = sessionPrompt("diagnose", replayDiagnose);
    expect(p).toContain("- gate off-limits | step job plan | reason wrote into server/src/a.ts / and server/src/b.ts");
    expect(p).toContain("- gate red | step task | reason test changed");
    expect(p).toContain(REPLAY.reason);
  });
  it("the diagnose prompt with a replay asks whether each refusal is a wrong refusal or an out-of-date saved reply", () => {
    const p = sessionPrompt("diagnose", replayDiagnose);
    expect(p).toMatch(/wrong refusal/i);
    expect(p).toMatch(/out-of-date saved reply/i);
    expect(p).toMatch(/format or order changed/i);
    expect(p).toContain(".harness/e2e/known-good/<feature>/");
  });
  it("the diagnose prompt with a replay and no refusals still says it is a replay failure and gives the reason", () => {
    const p = sessionPrompt("diagnose", replayDiagnoseEmpty);
    expect(p).toMatch(/known-good replay/i);
    expect(p).toMatch(/replay failure/i);
    expect(p).toContain(REPLAY_NO_REFUSAL.reason);
    expect(p).not.toMatch(/^- gate /m);
  });
  it("the diagnose prompt without a replay does not mention known-good replays or refusals", () => {
    const p = sessionPrompt("diagnose", CTX.diagnose);
    expect(p).not.toMatch(/known-good/i);
    expect(p).not.toMatch(/refus/i);
    expect(p).not.toMatch(/replay/i);
  });
  it("the plan-fix prompt, with or without a replay, has the out-of-date reply rewrite rule and the note names it", () => {
    for (const ctx of [CTX["plan-fix"], replayPlanFix]) {
      const p = sessionPrompt("plan-fix", ctx);
      expect(p).toMatch(/Known-good replies \(FR244\)/);
      expect(p).toMatch(/out of date because a step's format or order changed \(not a wrong refusal\)/);
      expect(p).toMatch(/the fix rewrites that reply, and the note in step 4 says which reply was rewritten and why/);
      expect(p).toContain("any rewritten files under .harness/e2e/known-good/");
    }
  });
  it("the plan-fix prompt with a replay says refused known-good replay, not failed run, and that no live run was spent", () => {
    const p = sessionPrompt("plan-fix", replayPlanFix);
    expect(p.split("\n")[0]).toContain(`refused known-good replay ${RUN_ID}`);
    expect(p.split("\n")[0]).not.toContain(`failed run ${RUN_ID}`);
    expect(p).toMatch(/no live run was spent/i);
  });
  it("the plan-fix prompt without a replay keeps the failed run first line", () => {
    const p = sessionPrompt("plan-fix", CTX["plan-fix"]);
    expect(p.split("\n")[0]).toContain(`failed run ${RUN_ID}`);
    expect(p).not.toMatch(/refused known-good replay/);
  });
});
