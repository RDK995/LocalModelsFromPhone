/**
 * FR221 / AC220 (M63zzzzy): replays every gate corpus case (server/fixtures/gate-corpus/cases/*.json) through the current
 * server code with no model, network, worktree or run of a replayed test, prints counts per gate and per decision kind,
 * and fails naming the case when a replayed decision differs from its right answer (outside known-wrong.json).
 * A gate family is one replay adapter below plus its cases; a later family adds an adapter and its cases only.
 */
import { describe, expect, it } from "bun:test";
import { beforeAll } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { replayRedTests, type RedTestFixture } from "./redReplay";
import { redContentCheck } from "./redContent";
import { brokenRunnerNameOnly, crashBeforeTests, outsideEnoentReads } from "./redCrash";
import { testSetupAfterReset } from "./domTestPreload";
import { alreadyDoneEvidence } from "./featureJobs";
import type { Feature } from "./featureStore";
import { lockRedTest } from "./redLock";
import { replayAll, type PlanReplyFixture } from "./planReplay";
import { validateFeatureChecks, validateFeaturePlan } from "./featurePlan";
import { checkMenuProposal, menuFor } from "./checkMenu";
import { putInFeatureChecks } from "./featureJobChecks";
import { MAX_SCENARIOS, type Proposal } from "./scenarios";
import { checkVerdict, matchReviewScenarioNames, unanswerableObjections } from "./jobs";
import { PYTHON_COMMANDS, TYPESCRIPT_COMMANDS } from "./createProject";
import { checkRedStage } from "./taskRedGreen";
import { git } from "./taskGuards";
import type { ProjectCommands } from "./projects";

const ROOT = join(import.meta.dir, "../../..");
const CORPUS = join(import.meta.dir, "../../fixtures/gate-corpus");
const RED_TESTS = join(import.meta.dir, "../../fixtures/red-tests/tests");
const FIXTURES = join(import.meta.dir, "../../fixtures");

interface GateCase {
  id: string;
  gate: string;
  kind: string;
  run_id: string;
  replay: string;
  input: Record<string, any>;
  right_answer: { outcomes: string[]; [k: string]: unknown };
  label_source: Record<string, unknown>;
}
/** One replayed decision: `outcome` is compared with right_answer.outcomes; `detail` with any other right_answer field. */
interface Replayed {
  outcome: string;
  detail?: Record<string, unknown>;
}
type Adapter = (c: GateCase) => Replayed | Promise<Replayed>;

const fixtureOf = (input: Record<string, any>): RedTestFixture =>
  input.red_fixture !== undefined ? (JSON.parse(readFileSync(join(RED_TESTS, `${input.red_fixture}.json`), "utf8")) as RedTestFixture) : (input.fixture as RedTestFixture);

/** Red content check, exactly as redReplay replays it; an accepted test the check rewrote is "accepted after repair". */
const content: Adapter = (c) => {
  const f = fixtureOf(c.input);
  const [r] = replayRedTests([f], { fake: [], good: [] });
  if (r.outcome !== "accepted") return { outcome: r.outcome };
  const known = new Set(f.files);
  const res = redContentCheck({ testFile: f.test_file, source: f.text!, taskFiles: f.task_files, fileOwners: new Map(Object.entries(f.file_owners ?? {})), outOfTask: "certain_only", exists: (p) => known.has(p) });
  const detail = { imports_added: res.importsAdded, paths_corrected: [...(res.pathsCorrected ?? []), ...(res.endingsCorrected ?? []), ...(res.importsCorrected ?? [])] };
  const repaired = res.importsAdded.length > 0 || detail.paths_corrected.length > 0 || (res.rootRendersWrapped ?? []).length > 0;
  return { outcome: repaired ? "accepted after repair" : "accepted", detail };
};

/** The red run-output checks in checkRedStage's order: crash before tests, broken runner name, reads outside the project. */
const runOutput: Adapter = (c) => {
  const output: string = c.input.red_output_file !== undefined ? readFileSync(join(ROOT, c.input.red_output_file), "utf8") : c.input.output;
  if (crashBeforeTests(output) !== null) return { outcome: "crash" };
  if (brokenRunnerNameOnly(output) !== null) return { outcome: "broken runner name" };
  if (outsideEnoentReads(output, c.input.roots, c.input.cwd) !== null) return { outcome: "outside read" };
  return { outcome: "valid red" };
};

/**
 * The test set-up written back before the first prompt after a reset (FR206 (2), FR207 (1)): testSetupAfterReset, the decision workTask
 * acts on, on the saved test text (`red_fixture`) with `language`, `red_test_restored` and `after_reset` (a fresh retry or a split).
 * Outcome: what is written ("dom preload", "jest-dom types", "jest-dom matchers", joined by " + "), or "none".
 */
const setUpAfterReset: Adapter = (c) => {
  const plan = testSetupAfterReset({ language: c.input.language, redTestRestored: c.input.red_test_restored, afterReset: c.input.after_reset, testSource: fixtureOf(c.input).text ?? null });
  const parts = [plan.domPreload ? "dom preload" : null, plan.jestDomTypes ? "jest-dom types" : null, plan.jestDomMatchers ? "jest-dom matchers" : null].filter((p) => p !== null);
  return { outcome: parts.length === 0 ? "none" : parts.join(" + "), detail: { plan } };
};

/** The already-done ending (FR216, FR220): alreadyDoneEvidence on the saved feature (plan, check_runs, base_check_run) at the job's index. */
const alreadyDone: Adapter = (c) => {
  const feature = JSON.parse(readFileSync(join(FIXTURES, c.input.feature_fixture), "utf8")) as Feature;
  return { outcome: alreadyDoneEvidence(feature, c.input.index) === null ? "not already done" : "already done" };
};

/** Red-stage locking (FR221): lockRedTest on the saved locks and the red test; "locked" when the test holds exactly one lock and every other lock is kept. */
const lock: Adapter = (c) => {
  const before = c.input.protected_before as { path: string; sha256: string }[];
  const after = lockRedTest(before, c.input.test_file, c.input.sha256);
  const mine = after.filter((t) => t.path === c.input.test_file);
  const others = after.filter((t) => t.path !== c.input.test_file);
  const kept = JSON.stringify(others) === JSON.stringify(before.filter((t) => t.path !== c.input.test_file));
  return { outcome: mine.length === 1 && kept ? "locked" : "not locked", detail: { locked: mine[0] } };
};

/** Plan and split acceptance (FR179, FR221): the saved reply (`plan_reply_fixture`, an FR179 fixture, referenced) through contextFor + acceptPlanReply exactly as planReplay's replayAll does. */
const planAccept: Adapter = (c) => {
  const f = JSON.parse(readFileSync(join(FIXTURES, "plan-replies/replies", `${c.input.plan_reply_fixture}.json`), "utf8")) as PlanReplyFixture;
  const [r] = replayAll([f]);
  return { outcome: r.verdict, detail: { reason: r.reason } };
};

/** Feature plan acceptance (FR112-FR216): validateFeaturePlan on the saved plan (`plan`, the job_list as saved) with the feature's language; "accepted" or "rejected". */
const featurePlan: Adapter = (c) => {
  const r = validateFeaturePlan(c.input.plan, undefined, c.input.language);
  return { outcome: r.ok ? "accepted" : "rejected", detail: { reason: r.ok ? null : r.detail } };
};

/**
 * Feature checks and checks fix-up acceptance (FR112, FR116, FR119, FR164): validateFeatureChecks on the saved answer and job list, with the check
 * menu for the feature's language when `menu` is set, the saved `library`, and for a later attempt or a fix-up the jobs asked (`asked_jobs`) and the
 * names of the checks already kept (`kept_names`). "accepted" or "rejected".
 */
const featureChecks: Adapter = (c) => {
  const python = c.input.language === "python";
  const menu = c.input.menu === true ? { menu: menuFor(python ? "python" : "typescript")!, commands: python ? PYTHON_COMMANDS : TYPESCRIPT_COMMANDS } : undefined;
  const fixup = c.input.asked_jobs !== undefined ? { onlyJobs: c.input.asked_jobs as number[], keptNames: c.input.kept_names as string[] } : undefined;
  const r = validateFeatureChecks(c.input.answer, c.input.jobs, c.input.library, undefined, undefined, fixup, menu);
  return { outcome: r.ok ? "accepted" : "rejected", detail: { reason: r.ok ? null : r.detail } };
};

/**
 * The scenario proposal as workTask's proposal loop checks it for a menu job (FR125, FR163): the saved reply with the job's feature checks put in by code
 * (putInFeatureChecks), then checkMenuProposal with the check menu for the language and the saved library. Null `proposal` when it is turned down.
 */
function checkedProposal(input: Record<string, any>): { ok: true; value: Proposal } | { ok: false; reason: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(input.reply);
  } catch {
    return { ok: false, reason: "The reply was not JSON." };
  }
  if (input.feature_checks.length > 0) parsed = putInFeatureChecks(parsed, input.feature_checks, MAX_SCENARIOS);
  const python = input.language === "python";
  return checkMenuProposal(parsed, { menu: menuFor(python ? "python" : "typescript")!, library: input.library, commands: python ? PYTHON_COMMANDS : TYPESCRIPT_COMMANDS });
}

/** Scenario proposal acceptance (FR112, FR125, FR163, FR172): "accepted" or "rejected". */
const scenarioProposal: Adapter = (c) => {
  const r = checkedProposal(c.input);
  return { outcome: r.ok ? "accepted" : "rejected", detail: { reason: r.ok ? null : r.reason } };
};

/**
 * Scenario review verdict handling (FR78, FR217 (1), FR219 (1)): the reviewer's saved reply through checkVerdict, its scenario names matched to the real
 * ones (matchReviewScenarioNames) and the objections no rewrite can answer set aside (unanswerableObjections), against the proposal it reviewed
 * (`proposal_reply`, put through checkedProposal). Outcome: "unusable verdict", "passed", "all objections set aside" or "sent back" (`sent_back`: the
 * scenarios named by the objections left). The browser set-aside and the untestable removal are not replayed.
 */
const reviewVerdict: Adapter = (c) => {
  const v = checkVerdict(c.input.reply);
  if (!v.ok) return { outcome: "unusable verdict", detail: { reason: v.reason } };
  if (v.value.passed) return { outcome: "passed", detail: { sent_back: [] } };
  const proposal = checkedProposal({ ...c.input, reply: c.input.proposal_reply });
  if (!proposal.ok) return { outcome: "context incomplete" };
  const python = c.input.language === "python";
  const featureCheckNames = new Set<string>(c.input.feature_checks.map((f: { name: string }) => f.name));
  const reasons = matchReviewScenarioNames(v.value.reasons, [...proposal.value.scenarios.map((s) => s.name), ...featureCheckNames]);
  const aside = unanswerableObjections(reasons, proposal.value, menuFor(python ? "python" : "typescript")!, featureCheckNames);
  const left = reasons.filter((r) => !aside.includes(r));
  return { outcome: left.length === 0 ? "all objections set aside" : "sent back", detail: { sent_back: left.map((r) => r.scenario) } };
};

/**
 * The red stage's "only the test file may change" check (FR184 (3)), the first check of checkRedStage: the saved changed files other than the test
 * (`changed_besides_test`) and the files the server itself set up or installed that the check is told about (`server_files`) go through checkRedStage
 * on a scratch git repo in the temp directory (no model, no network, no worktree of the run). The test file is left unchanged there on purpose, so a
 * check that lets the changes pass stops at the next check ("there was no test change") and nothing is linted or run. Outcome: "other files counted"
 * (turned down: the reason is the "only the test file ... may change" one) or "server files not counted".
 */
const redChangedFiles: Adapter = async (c) => {
  const dir = mkdtempSync(join(tmpdir(), "gate-corpus-red-"));
  try {
    const sh = (...args: string[]) => git(dir, ["-c", "user.name=corpus", "-c", "user.email=corpus@example.invalid", "-c", "commit.gpgsign=false", ...args]);
    await sh("init", "-q");
    const put = (path: string, text: string) => {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), text);
    };
    for (const p of [c.input.test_file, ...c.input.changed_besides_test]) put(p, "before\n");
    await sh("add", "-A");
    await sh("commit", "-q", "-m", "base");
    for (const p of c.input.changed_besides_test) put(p, "after\n");
    const r = await checkRedStage({ worktree: dir, testFile: c.input.test_file, unitTestCommand: "", commands: {} as ProjectCommands, language: "typescript", lintFile: "", serverFiles: c.input.server_files });
    return { outcome: r.reason.startsWith(`Red stage: only the test file ${c.input.test_file} may change`) ? "other files counted" : "server files not counted", detail: { reason: r.reason } };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

const ADAPTERS: Record<string, Adapter> = { red_changed_files: redChangedFiles, content, run_output: runOutput, set_up_after_reset: setUpAfterReset, already_done: alreadyDone, lock, plan_accept: planAccept, feature_plan: featurePlan, feature_checks: featureChecks, scenario_proposal: scenarioProposal, review_verdict: reviewVerdict };

const cases: GateCase[] = readdirSync(join(CORPUS, "cases"))
  .filter((f) => f.endsWith(".json"))
  .sort()
  .map((f) => JSON.parse(readFileSync(join(CORPUS, "cases", f), "utf8")) as GateCase);
const knownWrong = JSON.parse(readFileSync(join(CORPUS, "known-wrong.json"), "utf8")) as { id: string; reason: string }[];
const contextIncomplete = JSON.parse(readFileSync(join(CORPUS, "context-incomplete.json"), "utf8")) as { id: string; reason: string }[];
const excludedText = readFileSync(join(CORPUS, "excluded.md"), "utf8");

/** Null when the replayed decision matches the right answer, else what differs. */
function mismatch(c: GateCase, r: Replayed): string | null {
  if (r.outcome === "context incomplete") return contextIncomplete.some((k) => k.id === c.id) ? null : `replayed "context incomplete" and is not listed in context-incomplete.json`;
  if (!c.right_answer.outcomes.includes(r.outcome)) return `replayed "${r.outcome}", right answer one of ${JSON.stringify(c.right_answer.outcomes)}`;
  for (const [k, want] of Object.entries(c.right_answer)) {
    if (k === "outcomes") continue;
    const got = r.detail?.[k];
    if (JSON.stringify(got) !== JSON.stringify(want)) return `replayed ${k} ${JSON.stringify(got)}, right answer ${JSON.stringify(want)}`;
  }
  return null;
}

/** Every case replayed once (some adapters are async); filled by beforeAll before any test below runs. */
let results: { c: GateCase; r: Replayed; wrong: string | null }[] = [];
beforeAll(async () => {
  results = await Promise.all(
    cases.map(async (c) => {
      const adapter = ADAPTERS[c.replay];
      const r: Replayed = adapter === undefined ? { outcome: `no adapter "${c.replay}"` } : await adapter(c);
      return { c, r, wrong: adapter === undefined ? `no replay adapter "${c.replay}"` : mismatch(c, r) };
    }),
  );
});

/** The eight gates FR221 names; each must have cases and gets a count line. */
const GATES = ["feature-plan", "checks", "checks-fixup", "scenario-proposal", "review-verdict", "red", "plan-accept", "already-done"];
/** The known slips FR221 lists: the slip's name and the text its cases' `slip` field holds. Each must match at least one case. */
const KNOWN_SLIPS: { name: string; match: string }[] = [
  { name: "Run 37 (good red test turned down by the FR182 out-of-task read check)", match: "Run 37:" },
  { name: "c5c5u1 (server-written screen-test preload crash blamed on the test file)", match: "screen-test (jest-dom) preload written by the server crashed" },
  { name: "r61via (jest-dom matcher preload lost after a fresh retry)", match: "jest-dom matcher preload lost" },
  { name: "c0sinu (server-installed package blamed on the worker)", match: "server-installed package" },
  { name: "i35hy6 (out-of-project path, import.meta.dir and '..')", match: "out-of-project path (import.meta.dir" },
  { name: "dv17lz (out-of-project path through a variable)", match: "out-of-project path through a variable" },
  { name: "vs5mqp (out-of-project relative read among genuine failures)", match: "out-of-project relative read" },
  { name: "smr8pj (labelled reviewer scenario names)", match: "smr8pj:" },
  { name: "kx2of4 (labelled reviewer scenario names)", match: "kx2of4:" },
];

describe("FR221: gate decision corpus", () => {
  it("prints counts per gate and per decision kind", () => {
    // excluded.md: the red decisions, then (from its "Already-done" heading) the already-done ones, then (from its "Plan and split" heading) the plan-accept ones,
    // then (from its "Feature plan, checks and checks fix-up" heading) the feature-plan, checks and checks-fixup ones (one part for the three gates; its lines name the step).
    const [redPart, afterRed = ""] = excludedText.split("## Already-done decisions left out");
    const [alreadyDonePart, afterDone = ""] = afterRed.split("## Plan and split acceptance decisions left out");
    const [planPart, afterPlan = ""] = afterDone.split("## Feature plan, checks and checks fix-up decisions left out");
    // then (from its "Scenario proposal and review verdict" heading) the scenario-proposal and review-verdict ones (one part for the two gates; its lines name the step).
    const [featurePart, scenariosPart = ""] = afterPlan.split("## Scenario proposal and review verdict decisions left out");
    const scenarioLines = scenariosPart.split("\n").filter((l) => /^\| 2026-/.test(l));
    const featureLines = featurePart.split("\n").filter((l) => /^\| 2026-/.test(l));
    const featureOf = (gate: string) => featureLines.filter((l) => (gate === "feature-plan" ? / plan /.test(l.split("|")[2]) : gate === "checks-fixup" ? / fix-up /.test(l.split("|")[2]) : / checks /.test(l.split("|")[2]))).length;
    const excludedOf = (gate: string) =>
      gate === "scenario-proposal" || gate === "review-verdict"
        ? scenarioLines.filter((l) => (gate === "scenario-proposal" ? / proposal call /.test(l.split("|")[2]) : / scenario review /.test(l.split("|")[2]))).length
        : gate === "feature-plan" || gate === "checks" || gate === "checks-fixup"
        ? featureOf(gate)
        : (gate === "already-done" ? alreadyDonePart : gate === "plan-accept" ? planPart : redPart).split("\n").filter((l) => /^\| (2026-|\(all runs\))/.test(l)).length;
    for (const gate of GATES) {
      const of = results.filter((x) => x.c.gate === gate);
      const line = (rs: typeof of) => {
        const w = rs.filter((x) => x.wrong !== null);
        const k = w.filter((x) => knownWrong.some((kw) => kw.id === x.c.id)).length;
        const inc = rs.filter((x) => x.r.outcome === "context incomplete").length;
        return `${rs.length} cases, ${rs.length - w.length - inc} right, ${w.length} wrong (${k} known-wrong), ${inc} context incomplete`;
      };
      console.log(`${gate}: ${line(of)}, ${excludedOf(gate)} excluded (excluded.md)`);
      for (const kind of [...new Set(of.map((x) => x.c.kind))].sort()) console.log(`  ${gate} ${kind}: ${line(of.filter((x) => x.c.kind === kind))}`);
      expect({ gate, cases: of.length > 0 ? "some" : 0 }).toEqual({ gate, cases: "some" });
    }
    expect([...new Set(cases.map((c) => c.gate))].filter((g) => !GATES.includes(g))).toEqual([]);
    for (const x of results) if (x.wrong !== null) console.log(`  wrong: ${x.c.id}: ${x.wrong}${knownWrong.some((k) => k.id === x.c.id) ? " (known-wrong)" : ""}`);
    expect(cases.length).toBeGreaterThan(0);
  });

  it("every case has a label source and a known gate, and ids are unique", () => {
    expect(new Set(cases.map((c) => c.id)).size).toBe(cases.length);
    for (const c of cases) expect({ id: c.id, labelled: Object.keys(c.label_source ?? {}).length > 0, adapter: c.replay in ADAPTERS }).toEqual({ id: c.id, labelled: true, adapter: true });
  });

  it("every known FR221 slip has at least one case (by the case's slip field)", () => {
    for (const s of KNOWN_SLIPS) {
      const ids = cases.filter((c) => typeof (c as any).slip === "string" && (c as any).slip.includes(s.match)).map((c) => c.id);
      console.log(`slip ${s.name}: ${ids.length} case(s)`);
      expect({ slip: s.name, cases: ids.length > 0 ? "some" : 0 }).toEqual({ slip: s.name, cases: "some" });
    }
  });

  it("known-wrong.json names only cases that are still wrong (the list only shrinks)", () => {
    for (const k of knownWrong) {
      const x = results.find((y) => y.c.id === k.id);
      expect({ id: k.id, exists: x !== undefined, stillWrong: x?.wrong !== null }).toEqual({ id: k.id, exists: true, stillWrong: true });
    }
  });

  it("context-incomplete.json names only cases that still replay context incomplete", () => {
    for (const k of contextIncomplete) {
      const x = results.find((y) => y.c.id === k.id);
      expect({ id: k.id, exists: x !== undefined, stillIncomplete: x?.r.outcome === "context incomplete" }).toEqual({ id: k.id, exists: true, stillIncomplete: true });
    }
  });

  for (const c of cases) {
    it(`case ${c.id} replays to its right answer`, () => {
      if (knownWrong.some((k) => k.id === c.id)) return;
      const x: { c: GateCase; wrong: string | null } = results.find((y) => y.c.id === c.id) ?? { c, wrong: "not replayed" };
      expect({ case: x.c.id, wrong: x.wrong }).toEqual({ case: x.c.id, wrong: null });
    });
  }
});
