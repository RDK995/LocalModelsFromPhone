/**
 * Job lifecycle (FR65-FR66, component C16): create a job, ask the job model for clarifying
 * questions in the background, accept the owner's answers. Scenario proposal and approval is
 * task M38-T3 and plugs into `proposeScenarios`.
 */

import { impossibleCheckOf, lockedFailureOf } from "./lockedFailure";
import { planNoTestFileStopReason } from "./planNoTestFileStop";
import { meansStop } from "./meansStop";
import { carriableTaskOptions } from "./taskQuestionOptions";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "fs";
import { dirname, join } from "path";
import type { OllamaChatClient } from "../generations/manager";
import type { OllamaChatRequest, OllamaChatResponse } from "../ollama/client";
import { TRY_AGAIN_NOTE_PREFIX, withTryAgainNote } from "./featureQuestions";
import { PROVABLE_CHECK_RULE } from "./provableCheckRule";
import { FEATURE_CALL_WALL_MS, FEATURE_NUM_PREDICT, FeatureCallLimitError } from "./featureCallLimit";
import { JOB_MODEL, JOB_NUM_CTX, JOB_NUM_PREDICT, MAX_JOB_MS, MAX_REFACTOR_TURNS, MAX_SETUP_MS, MAX_TASK_ATTEMPTS, MAX_TASK_TURNS, MAX_TASK_WALL_MS, logJobCall, replyRecord, requestRecord, REVIEW_REPLY_CLIP_CHARS, type JobCallLog, type ReplySink } from "./jobModel";
import { FeatureLiveWords, LiveWords, type FeatureLiveWordsView, type LiveWordsView } from "./liveWords";
import { QUESTIONS_SCHEMA, validateQuestions, type Question } from "./jobQuestions";
import { OllamaVersionGate, type StartVerdict } from "./jsonValidity";
import { DEFAULT_WORKTREES_DIR, JobStore, type FeatureJobRequestRecord, type Job, type JobAnswer, type JobProposal, type LibraryStepRequest, type MislabelSendBack, type MislabelSign, type PackageRequest, type TaskQuestion, type WaitingFor } from "./jobStore";
import { htmlOnlyTaskFile, setTsconfigDom, setTsconfigForReact, typecheckAsksForDom } from "./reactTsconfig";
import { interactionDepsArgv, interactionDepsLabel, browserPartOf, handoffAnswersNameUiFramework, holdsRenderStep, isMenuInteractionScenario, removedStillExpected, isRenderStepScenario, listsInteractionDeps, usesInteractionSteps } from "./interactionDeps";
import { DOM_TEST_PRELOAD_FILE, JEST_DOM_PRELOAD_FILE, JEST_DOM_TYPES_FILE, RTL_CLEANUP_PRELOAD_FILE, jestDomInstallArgv, jestDomLabel, listsJestDom, setDomTestPreload, setJestDomPreload, setJestDomTypes, setPlaywrightSpecsIgnored, setRtlCleanupPreload, testSetupAfterReset, testSetupPlan, type TestSetupPlan } from "./domTestPreload";
import { INSTALL_TIMEOUT_MS, MANIFEST_FILES, installCommand, reactPairPartner, runInstall, validatePackageRequest, type InstallRunner, type PackageRequestInput } from "./packageInstall";
import { DEFAULT_QUEUE_MODE, JobScheduler, type QueueMode } from "./jobQueue";
import { TYPESCRIPT_COMMANDS, PYTHON_COMMANDS, TYPESCRIPT_FILE_COMMANDS, PYTHON_FILE_COMMANDS } from "./createProject";
import type { ProjectCommands } from "./projects";
import { DEFAULT_GATE_TIMEOUT_MS, runRedGate, usesReplacedStep, givenWhenErrorOf, type GateFailure, type GateInput } from "./redGate";
import { lintThenAssertionsTs } from "./redGateTypescript";
import { lintThenAssertionsPy } from "./redGatePython";
import { collectImportedFiles, readPreJobStepFiles } from "./stepReview";
import { tidyAndCheckStepFiles } from "./stepFileChecks";
import type { OutlineRepair } from "./outlineRepairs";
import { correctStepFileImports, correctStepFileWorldValues, type ImportCorrection, type WorldValueCorrection } from "./importCorrections";
import { isLibraryStepRequest, validateLibraryStepRequest, type LibraryStepRequestInput } from "./libraryStepReplacement";
import { checkFiles, formatFailures, frozenStepFileChanges, hashChecks, readStepLibraryDefinitions, readStepLibraryFiles, removeStepFilesExcept, snapshotStepFiles, repairNewStepSkeletons, stepDefinitionsRequest, stepFilesOnDisk, unmatchedNewSteps, unmatchedStepsReason, LITERAL_SLASH_HINT, stepFileChecksReason, validateStepFiles, writtenSlashOnly, type StepFile } from "./stepDefinitions";
import { readFeatureTexts, stepParameterProblems, stepParameterReason } from "./stepParameters";
import { findStepTraps, stepTrapReason } from "./stepTraps";
import { runFailFirst } from "./taskFailFirst";
import { blockDecision, type BlockDecision } from "./offLimits";
import { KNOWN_REPAIRS, fixableTextFailures, scenarioTextsOf, type RepairContext } from "./knownRepairs";
import { attemptEndDisputeDetail, offLimitsAllowedFile, offLimitsDecisionDetail, offLimitsDecisionOpenedFor, parseOffLimitsVerdict, type OffLimitsVerdict } from "./offLimitsDecision";
import { alreadyDoneCheckFailedLine, alreadyDoneGuardRefusedLine, alreadyDoneStageDetail, earlierTaskListsFile, earlierTasksChangedFile, forcedRedSendBack, isolationLeaks, lockedTypecheckSendBack, redActionRunsUnit, refusedEditSendBack, reject, ruleFeedback, ruleReason, typecheckNamesOnly } from "./redRules";
import { checkRedStage, committedCodeFiles, isKeepsWorkingOnlyTask, packageNameOf, usesRedGreen, type RedResult } from "./taskRedGreen";
import { redEditRepairs } from "./redEditCheck";
import { findRedTestIdClash, scenarioTestIds } from "./redTestIds";
import { decideDispute, disputeDecidedDetail, disputeOpenedFor, disputeReviewDecidedDetail, parseDisputeVerdict, type DisputeReviewOutcome, lockRedTest, unlockRedTest, type DisputeInput } from "./redRules";
import { failureSignature, sameDisputedFailure } from "./redDispute";
import { discardTidyUp, refactorMessage } from "./taskRefactor";
import { hasScreenKit, isScreenKitPackage, SCREEN_KIT_CONTEXT_LINE, screenKitPackageVersion } from "./screenKitLay";
import { pathKey } from "./projectPath";
import { unitFailingFiles } from "./unitFailingFiles";
import { laterJobFileOwners } from "./redTestShape";
import { changedPaths, commitPaths, git, restoreAfterRejection, runGuard, sha256Of, violationText } from "./taskGuards";
import { importedPackages } from "./importedPackages";
import { dependencySectionsChanged, frozenCheckArgv, lockFiles, lockfileToCommit, manifestFile, syncArgvs } from "./lockfileSync";
import { failingScenarios } from "./failingScenarios";
import { planningClashOf, planningClashReason } from "./finalScenariosClash";
import { isBunTestRunner, isolationCheckRecord, leakCandidates, MAX_ISOLATION_NAMES, runIsolated } from "./redIsolation";
import { CHECK_TIMEOUT_MS, planChecks, run as runCommandOnce, runFinalChecks, runTaskChecks, scenariosExecuted, type CheckName } from "./taskChecks";
import { commandSettledCandidates, givenFilePaths, type SettledCommandName } from "./settledCommandScenarios";
import { allowedUnitTestCommands } from "./allowList";
import { acceptPlanReply, diskFilesView, type PlanAcceptEvent } from "./planAccept";
import { NEW_TEST_SAME_TASK_RULE, PLAN_FORM_SCHEMA, type PlannedTask } from "./taskPlan";
import { failureOutputForModel } from "./trimOutput";
import { WORKER_ACTION_SCHEMA, applyEdit, editFormNote, parseWorkerAction } from "./workerTurn";
import { canonicalAction, detectLoop, type TurnRecord } from "./loopGuards";
import { checkCommandInWorktree, readRange, runCheckAction, runCommandAction, runFileChecks, searchFiles } from "./workerActions";
import { captureSignOff, signOffView } from "./signOff";
import { listChangedFiles, resolveCommit, wholeFile, type ChangedFile, type FileLine } from "./changedFiles";
import { changedPathsBetween, commitsSince, createJobWorktree, deleteJobBranch, fileAtCommit, headCommitSync, removeJobWorktree, resetJobBranchTo, resetJobWorktree, undoLastCommit } from "./worktree";
import { addToStepLibrary, readServerStepLibrary } from "./stepLibrary";
import { proposalSchema, placeholderCount, NEW_STEP_EXAMPLE, NEW_STEP_PLACE, NEW_STEP_OWN_VALUES, NEW_STEP_PLAIN_WORDS_RULE, LIBRARY_WHEN_IGNORES_DETAIL, readStepLibrary, readStepLibraryEntries, renderFeature, renderPlainText, checkProposal, NO_NEW_SCENARIO_REASON, MAX_SCENARIOS, type Proposal, type ProposedScenario } from "./scenarios";
import { SCENARIO_REVIEW_EXAMPLES, STEP_DEFINITION_REVIEW_EXAMPLES } from "./reviewExamples";
import { carriedChecksOffMenu, checkMenuBlock, checkMenuProposal, movedStepsDetail, menuFor, menuProposalSchema, menuStepFilePath, menuStepFileContent, offeredPhrases, type MenuEntry, type MenuStepMove } from "./checkMenu";
import { handoffPromptBlock, featureCheckStepsBlock, featureChecksBlock } from "./featureHandoff";
import { putInFeatureChecks } from "./featureJobChecks";
import { MAX_SEND_BACKS, SETUP_LIMIT_REASON_PREFIX, jobActionRefusal, sendBackLimitRefusal, sendBackStateRefusal } from "./jobActions";

export const MAX_QUESTION_ATTEMPTS = 3;
export const MAX_PROPOSAL_ATTEMPTS = 3;
const ordinal = (n: number): string => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th"}`;
const sameJson = (text: string, value: unknown): boolean => {
  try {
    return JSON.stringify(JSON.parse(text)) === JSON.stringify(value);
  } catch {
    return false;
  }
};

/** M51zq: quotes of every kind to one form, and lower case, so wording in a review reason can be compared with a step. */
const normaliseWording = (text: string): string => text.replace(/[\u2018\u2019\u201c\u201d'"]/g, '"').toLowerCase();

/** M51zq: a review objection clashes with a library-match rejection when it quotes the rejected new step (values included) or the matched library step's fixed words around its placeholders. */
function reviewObjectionConflicts(reason: string, match: { step: string; pattern: string }): boolean {
  const text = normaliseWording(reason);
  if (text.includes(normaliseWording(match.step).trim())) return true;
  const fixed = normaliseWording(match.pattern)
    .split(/\{[^}]*\}/)
    .map((x) => x.trim())
    .filter((x) => /[a-z0-9]/.test(x));
  return fixed.length > 0 && fixed.every((x) => text.includes(x));
}
export const MAX_REJECTIONS = 3;
/** FR78 (A): a proposal that fails review goes back to the proposer at most this many times; these are not the owner's rejections. */
export const MAX_REVIEW_REWRITES = 3;
/** FR78: an invalid or empty verdict is re-asked up to twice, so 3 review calls at most. */
export const MAX_REVIEW_CALLS = 3;
/** FR78 (amended 2026-10-15): both reviews run with temperature 0 and a fixed seed, so the same inputs get the same verdict. */
export const REVIEW_SAMPLING = { temperature: 0, seed: 78 } as const;
/** FR78 (amended 2026-10-21): the output limit, in tokens, of a scenario or step-definition review call; about twice the longest valid review reply recorded (was 8,192). */
export const REVIEW_NUM_PREDICT = 2048;
export { FEATURE_NUM_PREDICT, FEATURE_CALL_WALL_MS };
/** FR78 (amended 2026-10-21): every re-ask of a review adds this fixed reminder as a last user message, so a re-ask is never a byte-identical request. */
export const REVIEW_REASK_REMINDER =
  "Your earlier reply was not a valid verdict. Reply with only the JSON verdict described above: no other text, and keep each reason short.";
/** FR78 (amended 2026-10-21): the fixed seeds of a review's re-asks (call 2 uses the first, call 3 the second); both differ from REVIEW_SAMPLING's seed. */
export const REVIEW_REASK_SEEDS = [79, 80] as const;

/** FR78 (amended 2026-10-21): the request for review call `call` (1-based): call 1 is the request as built; a re-ask adds the reminder and its own seed. */
function reviewCallRequest(request: OllamaChatRequest, call: number): OllamaChatRequest {
  if (call <= 1) return request;
  return {
    ...request,
    messages: [...request.messages, { role: "user", content: REVIEW_REASK_REMINDER }],
    options: { ...request.options, seed: REVIEW_REASK_SEEDS[call - 2] },
  };
}

/**
 * FR78 (amended 2026-10-21): the last review call allowed. A reply cut off at the cap is re-asked at most
 * once, so once any call was cut off the review ends one call later; otherwise the usual MAX_REVIEW_CALLS applies.
 */
function lastReviewCall(firstCutOffCall: number | null): number {
  return firstCutOffCall === null ? MAX_REVIEW_CALLS : Math.min(MAX_REVIEW_CALLS, firstCutOffCall + 1);
}

/** The reason a review that made `calls` calls without a valid verdict gives to the proposer or the writer. */
function failedReviewReason(calls: number, cutOff: boolean): string {
  return cutOff
    ? `The reviewer's reply was cut off at the length limit (${REVIEW_NUM_PREDICT} tokens) and the re-ask did not return a valid verdict (${calls} tries).`
    : `The reviewer did not return a valid verdict after ${calls} tries.`;
}

/** M51v: a message when a review reply stopped at its output limit (so it is never read as a verdict), else undefined. */
function reviewCutOff(sink: ReplySink): string | undefined {
  if (sink.doneReason !== "length" && sink.evalCount !== REVIEW_NUM_PREDICT) return undefined;
  return `The reviewer's reply was cut off at the length limit (${REVIEW_NUM_PREDICT} tokens) before it was finished.`;
}
/** 4 attempts in total, shared by lint/typecheck (FR79), the step-definition review (FR78, later) and the red gate (FR67 as amended 2026-10-13). */
export const MAX_STEP_DEFINITION_ATTEMPTS = 4;
/**
 * FR67 (amended 2026-10-20): approved checks may be sent back to the proposer for mislabelled scenarios at most this many times
 * in a job; the next mislabel streak makes the job stuck. Not FR72's sign-off send-backs (MAX_SEND_BACKS).
 */
export const MAX_MISLABEL_SEND_BACKS = 2;
/** FR67: what a mislabel sign means, in the words the owner and the proposer are shown. */
const MISLABEL_WORDS: Record<MislabelSign, { happened: string; still: string }> = {
  new_passed: { happened: "passed before the work although marked new", still: "passes before the work although marked new" },
  keeps_working_failed: { happened: "failed although marked keeps working", still: "fails although marked keeps working" },
};
/** FR84: replacement requests that may reach the owner in one job, and request replies the model may send within one step-definition attempt. */
export const MAX_LIBRARY_STEP_REQUESTS_PER_JOB = 2;
export const MAX_LIBRARY_STEP_REPLIES_PER_ATTEMPT = 3;
const LIBRARY_STEP_ATTEMPT_CAP_MESSAGE = `At most ${MAX_LIBRARY_STEP_REPLIES_PER_ATTEMPT} library-step replacement requests may be sent in one step-definition attempt, and this attempt has used them. Keep the library definition and reply with your step files without replacing it.`;
const LIBRARY_STEP_CAP_MESSAGE = `At most ${MAX_LIBRARY_STEP_REQUESTS_PER_JOB} library-step replacement requests are allowed in a job, and this job has used them. Keep the library definition and reply with your step files without replacing it.`;

/** One planning attempt plus up to two re-plans: 3 attempts in total (FR68, amended 2026-10-20). */
export const MAX_PLAN_ATTEMPTS = 3;
export { MAX_SEND_BACKS };
const MAX_PLAN_FILES_LISTED = 200;
/** FR71: a split and a task question each get one attempt plus one retry; then the ladder moves on. */
const MAX_SPLIT_ATTEMPTS = 2;
const MAX_TASK_QUESTION_ATTEMPTS = 2;
/** FR71: the same scenario failing in this many different tasks makes the job stuck. */
const SAME_SCENARIO_TASKS = 3;
/** FR71: the options used when the model gives no usable task question. */
export const FALLBACK_TASK_OPTIONS = ["Try once more", "Stop the job"];
const STOP_OPTION = "Stop the job";
/** FR257 (2): what a task-question wait resolves with when the owner carries on without answering; it is neither stop nor the widen option. */
export const NO_ANSWER_OPTION = "(no answer)";
/** FR247 (3): the fixed question's one option besides STOP_OPTION. */
const WIDEN_EARLIER_CHECK_OPTION = "Widen the earlier job's text check so it allows the new text";
const TASK_QUESTION_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    question: { type: "string" },
    options: { type: "array", items: { type: "string" }, minItems: 2, maxItems: 4 },
  },
  required: ["question", "options"],
  additionalProperties: false,
};

/** FR84: an allowed library-step replacement written into its library file; `expected` is that file's whole content right after the write. */
interface AppliedReplacement {
  where: string;
  pattern: string;
  step: string;
  new_code: string;
  expected: string;
}

/** FR84: the library-step requests of a job whose replacement the owner allowed and that was written (not later refused by code). */
function allowedLibraryRequests(job: Job): LibraryStepRequest[] {
  return (job.library_step_requests ?? []).filter((r) => r.decision?.kind === "allow");
}

/**
 * FR84: the project's other feature files that have a step line using a replaced library step, with the replaced patterns
 * (Python also carries the keyword of the replacement's decorator), so the red gate runs and judges those scenarios too.
 */
function existingScenarioInput(worktree: string, language: "typescript" | "python", featurePath: string, applied: readonly AppliedReplacement[]): NonNullable<GateInput["existing"]> {
  const patterns = applied.map((a) => ({
    pattern: a.pattern,
    ...(language === "python" ? { keyword: /^\s*@(given|when|then|step)\b/im.exec(a.new_code)?.[1]?.toLowerCase() } : {}),
  }));
  const featureFiles = checkFiles(worktree, language).filter((f) => {
    if (!f.endsWith(".feature") || f === featurePath) return false;
    let text: string;
    try {
      text = readFileSync(join(worktree, f), "utf8");
    } catch {
      return false;
    }
    return text.split("\n").some((line) => {
      const m = /^\s*(?:Given|When|Then|And|But|\*)\s+(.*?)\s*$/.exec(line);
      return m !== null && usesReplacedStep(m[1], undefined, patterns);
    });
  });
  return { featureFiles, patterns };
}

/** FR216 (2): how a feature job's red gate reads its already-done evidence and tells the feature it ended as already done. */
export interface FeatureAlreadyDoneHandlers {
  /** The previous job's check run and the job's planned checks when that run passed them all; null otherwise. */
  evidence: (job: Job) => { run: { after_job: number; commit: string }; checks: string[] } | null;
  /** Called, awaited, after the job was saved as ended already done. */
  ended: (job: Job) => Promise<void> | void;
}

/** FR67 (amended 2026-10-20): the red gate's mislabel signs: a *new* scenario that passed, or a *keeps working* scenario that failed. */
function mislabelSigns(failures: readonly GateFailure[]): Array<{ scenario: string; sign: MislabelSign }> {
  return failures.flatMap((f) =>
    f.scenario !== undefined && (f.kind === "passed" || f.kind === "keeps_working_failed")
      ? [{ scenario: f.scenario, sign: f.kind === "passed" ? ("new_passed" as const) : ("keeps_working_failed" as const) }]
      : []
  );
}

/** FR67 / FR132: the job's mislabel send-back notes in order: the one recorded on a carried try (no approved proposal to mark) comes first, as it precedes every proposal's. */
function mislabelSendBacks(job: Job): Array<MislabelSendBack & { at: string }> {
  return [...(job.carried_checks_mislabel_sent_back ? [job.carried_checks_mislabel_sent_back] : []), ...job.proposals.flatMap((p) => (p.checks_sent_back ? [p.checks_sent_back] : []))];
}

/**
 * FR67 (amended 2026-10-22): the scenario names the red gate has settled as "keeps working" - every *new* scenario that passed
 * before the work in a send-back of this job. Derived from the persisted send-back notes, so it survives a save and load.
 */
function settledKeepsWorking(job: Job): Set<string> {
  return new Set(
    mislabelSendBacks(job).flatMap((n) => n.reasons.filter((r) => r.sign === "new_passed").map((r) => r.scenario))
  );
}

/** FR199 (2): the names of the job's approved keeps-working scenarios. */
function keepsWorkingNames(job: Job): string[] {
  return (job.approved_scenarios?.proposal.scenarios ?? []).filter((s) => s.label === "keeps_working").map((s) => s.name);
}

/**
 * FR224 (first part): the job's allowed files, the union of every plan task's files. A task may change, and read as its own,
 * any of them; `ownFirst` puts that task's own files first so messages still name them first.
 */
function jobFiles(job: Job, ownFirst?: { files: readonly string[] }): string[] {
  return [...new Set([...(ownFirst?.files ?? []), ...job.plan!.tasks.flatMap((t) => t.files)])];
}

/** FR67 (amended 2026-10-22): why the server sets a settled scenario's label. */
const SETTLED_LABEL_WHY = "The server set its label to keeps working because it passed before the work.";

/** FR67 (amended 2026-10-22): the model's reply with every settled scenario (matched by exact name) set to keeps_working; returns the names it changed. */
function applySettledLabels(parsed: unknown, settled: ReadonlySet<string>): string[] {
  const changed: string[] = [];
  const list = (parsed as { scenarios?: unknown } | null | undefined)?.scenarios;
  if (settled.size === 0 || !Array.isArray(list)) return changed;
  for (const s of list) {
    if (s && typeof s === "object" && typeof (s as { name?: unknown }).name === "string" && settled.has((s as { name: string }).name) && (s as { label?: unknown }).label !== "keeps_working") {
      (s as { label: string }).label = "keeps_working";
      changed.push((s as { name: string }).name);
    }
  }
  return changed;
}

/**
 * The approved checks with the named scenarios set to the given labels: the proposal, the rendered feature and the plain text's
 * scenario headings (M63zzj FR156 part 2, FR163 (5)).
 */
function relabelApproved(approved: NonNullable<Job["approved_scenarios"]>, to: ReadonlyMap<string, "new" | "keeps_working">): void {
  for (const s of approved.proposal.scenarios) {
    const label = to.get(s.name);
    if (label !== undefined) s.label = label;
  }
  approved.feature = renderFeature(approved.proposal);
  approved.plain_text = {
    ...approved.plain_text,
    text: approved.plain_text.text.replace(/^(\s*Scenario(?: Outline)?: )(.*) \((new|keeps working)\)$/gm, (all, lead: string, name: string) => {
      const label = to.get(name);
      return label === undefined ? all : `${lead}${name} (${label === "new" ? "new" : "keeps working"})`;
    }),
  };
}

/** FR163 (5): the red-gate failure kinds no choice of menu checks can fix; the job is stuck at once. */
const MENU_UNFIXABLE = new Set<GateFailure["kind"]>(["compile_error", "no_assertion", "dry_run", "undefined", "pending", "ambiguous", "given_when_error", "then_not_assertion", "existing_scenario_failed"]);

/**
 * FR163 (5): what the red gate's failures on a menu job call for. `unfixable`: failures no pick can fix. `sendBack`: the scenario-choice
 * failures that go to the mislabel send-back (every new scenario passed, or a keeps_working scenario failed at a Given or When).
 * Otherwise `relabel`: new scenarios that passed while another new scenario failed properly, and keeps_working scenarios that failed at a
 * Then (an assertion, as far as the gate's report shows; the next run proves it).
 */
function menuGateDecision(
  failures: readonly GateFailure[],
  scenarios: readonly ProposedScenario[]
): { unfixable: GateFailure[]; sendBack: boolean; relabel: Map<string, "new" | "keeps_working"> } {
  const unfixable = failures.filter((f) => MENU_UNFIXABLE.has(f.kind) || f.scenario === undefined);
  const relabel = new Map<string, "new" | "keeps_working">();
  const failed = new Set(failures.map((f) => f.scenario));
  // A new scenario the gate reports nothing about failed at a Then by an assertion, as a new scenario should.
  const failedProperly = scenarios.filter((s) => s.label !== "keeps_working" && !failed.has(s.name));
  let sendBack = failedProperly.length === 0;
  for (const f of failures) {
    if (f.kind === "passed" && f.scenario !== undefined) relabel.set(f.scenario, "keeps_working");
    if (f.kind !== "keeps_working_failed" || f.scenario === undefined || f.step === undefined) continue;
    const sc = scenarios.find((s) => s.name === f.scenario);
    const thens = sc ? renderPlainText({ feature: "", scenarios: [sc] }).steps.slice(sc.given.length + sc.when.length).map((s) => s.text) : [];
    if (!thens.includes(f.step)) sendBack = true; // failed at a Given or When
    else if (!f.detail.includes(`step "${f.step}" failed:`)) unfixable.push(f); // ended undefined, pending, ambiguous or skipped
    else relabel.set(f.scenario, "new");
  }
  return { unfixable, sendBack, relabel };
}

/** FR71: why one attempt at a task failed. */
interface AttemptFailure {
  reason: string;
  /** The check whose failure was the attempt's last, or null when no check failed. */
  check: CheckName | null;
  /** Failing scenario names, when the scenarios check failed and they are known. */
  scenarios: string[];
  /** The raw failure output (the check's output, or the reason). */
  output: string;
  /** FR67 (amended 2026-10-23): the summary the worker gave in its last finish action of the attempt; absent when it never finished. */
  workerReason?: string;
  /** FR201 (3): the attempt ended at green with a refused edit to the protected test; the ladder sends the test back to red instead. */
  sendBack?: true;
}

/**
 * FR67 (amended 2026-10-23): a rewrite of locked step definitions: what the writer is told, the frozen hashes of the approved
 * .feature files (which must stay byte-identical), and the owner-wait time during the rewrite (kept out of FR71's job time budget).
 */
interface StepDefinitionRewrite {
  scenario: string;
  output: string;
  workerReason: string;
  replaced: Array<{ path: string; content: string }>;
  featureHashes: Map<string, string>;
  pausedMs: number;
  /**
   * FR67 (amended 2026-10-24): set during an FR72 fix round: the commit at which the round began. The rewrite is proven at the job's
   * starting commit; once it passes, the branch goes back to this commit and the frozen files are committed on top of it.
   */
  roundBase?: string;
}

/**
 * FR67 (amended 2026-10-24): the commit at which the job's current FR72 fix round began (the latest send-back with a note, from
 * sign-off or from stuck), or null outside a fix round (and for a send-back recorded before the round's start was kept).
 */
function fixRoundBase(job: Job): string | null {
  const last = [...job.decisions].reverse().find((d) => d.kind === "send_back");
  return last?.base_commit && last.base_commit !== job.worktree?.base_commit ? last.base_commit : null;
}

/** FR163 (3): the system message of a menu job's proposal request: steps come only from the check menu; the model writes no step code. */
const MENU_PROPOSAL_SYSTEM =
  "You propose 1 to 3 behaviour scenarios (Given/When/Then) for a coding job. Every step must be one of the steps of the check menu " +
  "(or one of the project's library steps) listed in the request, given as {\"phrase\": the phrase exactly as listed, \"args\": one value for each {string} in it, in order}. " +
  "There are no new steps: do not use new_step, do not invent a phrase, and do not write a Scenario Outline or an Examples table; give each scenario its own values. " +
  "Put each step in the group of its keyword (Given, When or Then). Label every scenario: \"new\" for behaviour this job adds (it must fail before the work is done) " +
  "or \"keeps_working\" for behaviour the project already has that must keep passing; at least one scenario must be \"new\". Fill every value with " +
  "concrete values taken from the owner's request and answers (a real file path, text, package, script or command), never parameter names such as \"name\" or \"value\". " +
  "If something the job should do cannot be checked with any menu step, leave it out and name it in the optional \"not_checked\" list (at most 5 short texts). " +
  PROVABLE_CHECK_RULE + " Reply with JSON only.";

/** FR67 / FR71 (amended 2026-10-23): send-backs used by the job, of both kinds; they share MAX_MISLABEL_SEND_BACKS. */
function sendBacksUsed(job: Job): number {
  return mislabelSendBacks(job).length + (job.locked_check_send_backs?.length ?? 0);
}

/** FR139: the plain-words note an owner sees on every proposal offered after a check was removed as impossible to test. */
const REMOVED_CHECKS_NOTE = "These checks were left out because the reviewer found that no test could prove them:";

/** FR139: the job's removed checks, one entry per scenario (the first reason kept). Pure. */
function removedChecksOf(job: Job): Array<{ scenario: string; reason: string }> {
  const seen = new Map<string, string>();
  for (const r of job.removed_checks ?? []) if (!seen.has(r.scenario)) seen.set(r.scenario, r.reason);
  return [...seen].map(([scenario, reason]) => ({ scenario, reason }));
}

/** FR139: the note carried by a proposal offered after a removal. Pure. */
function removedNote(job: Job): NonNullable<JobProposal["removed_checks_note"]> {
  const removed = removedChecksOf(job);
  return { note: `${REMOVED_CHECKS_NOTE}\n${removed.map((r) => `- ${r.scenario}: ${r.reason}`).join("\n")}`, removed };
}

/**
 * FR246 (1): the scenario review's "needs a browser" set-aside, sentence by sentence. A reason to one of `names` that is marked untestable or has a
 * browser sentence is set aside whole when nothing else is left in it; otherwise it stays as a live objection with only the other sentences
 * (and no untestable mark, so FR139 does not remove the scenario). `pieces` is the event text of what was set aside.
 */
function splitBrowserObjections(
  reasons: { scenario: string; reason: string; untestable?: true }[],
  names: ReadonlySet<string>,
): { reasons: { scenario: string; reason: string; untestable?: true }[]; pieces: string[]; changed: boolean } {
  const kept: { scenario: string; reason: string; untestable?: true }[] = [];
  const pieces: string[] = [];
  let changed = false;
  for (const r of reasons) {
    const part = names.has(r.scenario) ? browserPartOf(r.reason) : null;
    if (part === null || !(r.untestable === true || part.aside.length > 0)) {
      kept.push(r);
      continue;
    }
    changed = true;
    if (part.rest === "") {
      pieces.push(`"${r.scenario}": ${r.reason}`);
      continue;
    }
    if (part.aside.length > 0) pieces.push(`"${r.scenario}": ${part.aside.join(" ")}`);
    kept.push({ scenario: r.scenario, reason: part.rest });
  }
  return { reasons: kept, pieces, changed };
}

/** FR139: `proposal` without the scenarios named in `names`. */
function withoutScenarios(proposal: Proposal, names: ReadonlySet<string>): Proposal {
  return { ...proposal, scenarios: proposal.scenarios.filter((s) => !names.has(s.name)) };
}

/**
 * FR219 (1): a review reason whose `scenario` is not exactly a real name (`realNames`: the proposal's scenarios and put-in feature checks) but
 * reads as one once tidied (trimmed, surrounding quotes, a leading "Scenario:"/"Scenario Outline:" and a trailing "(new)"/"(keeps working)"
 * taken off, whitespace collapsed, lowercased) is rewritten to that real name, when exactly one real name tidies the same. Otherwise the reason
 * is left as it is. Pure: returns new objects, never touches its input.
 */
export function matchReviewScenarioNames<R extends { scenario: string }>(reasons: ReadonlyArray<R>, realNames: Iterable<string>): R[] {
  const tidy = (name: string): string => {
    let s = name;
    for (;;) {
      const next = s
        .trim()
        .replace(/^['"`]+|['"`]+$/g, "")
        .replace(/^scenario(\s+outline)?\s*:\s*/i, "")
        .replace(/\s*\(\s*(new|keeps working)\s*\)\s*$/i, "")
        .replace(/\s+/g, " ")
        .trim();
      if (next === s) return s.toLowerCase();
      s = next;
    }
  };
  const real = [...new Set(realNames)];
  const realSet = new Set(real);
  const tidied = real.map((n) => ({ name: n, key: tidy(n) }));
  return reasons.map((r) => {
    if (realSet.has(r.scenario)) return r;
    const key = tidy(r.scenario);
    const hits = tidied.filter((t) => t.key === key);
    return hits.length === 1 ? { ...r, scenario: hits[0]!.name } : r;
  });
}

/**
 * FR217 (1): the review reasons of a menu job that no rewrite can answer, which code sets aside. Pure.
 * (a) The reason names a put-in feature check (`featureCheckNames`) and is not marked untestable.
 * (b) The reason names one of the job's own scenarios, the menu has exactly one Given phrase, the scenario's given group is exactly that one
 *     step, the reason quotes that Given phrase or says "Given" as a whole word (/\bgiven\b/i), and it quotes no When or Then step of the scenario.
 * "Quotes": after both texts are lowercased, stripped of the characters ' " ` and have their whitespace collapsed, the reason contains the step
 * text. A step's text is tried filled in (each blank given its value, as it reads in the proposal) and as its phrase with the blanks removed.
 */
export function unanswerableObjections(
  reasons: ReadonlyArray<{ scenario: string; reason: string; untestable?: true }>,
  proposal: Proposal,
  menu: readonly MenuEntry[],
  featureCheckNames: ReadonlySet<string>
): Array<{ scenario: string; reason: string; untestable?: true }> {
  const norm = (t: string) => t.toLowerCase().replace(/['"`]/g, "").replace(/\s+/g, " ").trim();
  const quotes = (reason: string, text: string) => text !== "" && reason.includes(text);
  const stepTexts = (st: ProposedScenario["given"][number]): string[] => {
    if (!("phrase" in st)) return [norm(st.new_step)];
    let i = 0;
    return [norm(st.phrase.replace(/\{[a-z]+\}/g, () => st.args[i++] ?? "")), norm(st.phrase.replace(/\{[a-z]+\}/g, ""))];
  };
  const givens = menu.filter((e) => e.keyword === "Given");
  return reasons.filter((r) => {
    if (featureCheckNames.has(r.scenario)) return r.untestable !== true;
    const sc = proposal.scenarios.find((s) => s.name === r.scenario);
    if (!sc || givens.length !== 1) return false;
    const given = givens[0]!.phrase;
    if (sc.given.length !== 1 || !("phrase" in sc.given[0]!) || sc.given[0]!.phrase !== given) return false;
    const text = norm(r.reason);
    if (!quotes(text, norm(given)) && !/\bgiven\b/i.test(r.reason)) return false;
    return ![...sc.when, ...sc.then].some((st) => stepTexts(st).some((t) => quotes(text, t)));
  });
}

/** FR131: the plain-words note an owner sees on a proposal offered while the untestable send-back is open. */
const UNTESTABLE_NOTE = "These checks were sent back and rewritten because tests could not be written for them.";

/**
 * FR131: the untestable send-back is open when a proposal carries `untestable_sent_back` and no later proposal has been approved.
 * While it is open, a feature job's feature checks are rewritable and every proposal offered carries the note. Pure.
 */
function openUntestableSendBack(job: Job): { n: number; reasons: string[] } | null {
  for (let i = job.proposals.length - 1; i >= 0; i--) {
    const p = job.proposals[i];
    if (p.untestable_sent_back) return { n: p.n, reasons: p.untestable_sent_back.reasons };
    if (p.decision?.kind === "approved") return null;
  }
  // FR130: a scenario review that failed a put-in feature check for the provable-check rule opened it before any proposal was approved (n is 0).
  if (job.untestable_review_sent_back) return { n: 0, reasons: job.untestable_review_sent_back.reasons };
  // FR132: checks carried from an earlier try have no proposal to mark; their send-back is on the job (n is 0).
  return job.carried_checks_sent_back ? { n: 0, reasons: job.carried_checks_sent_back.reasons } : null;
}

/** FR131 / FR130: the job's one untestable send-back is used (after step-definition exhaustion, or by the scenario review of a feature check). */
function usedUntestableSendBack(job: Job): boolean {
  return job.proposals.some((p) => p.untestable_sent_back) || !!job.untestable_review_sent_back || !!job.carried_checks_sent_back;
}

/** The scenarios a scenario-check failure names: the stored record, else the shared parser over its output. */
function scenariosOf(failure: AttemptFailure, names: string[]): string[] {
  return failure.scenarios.length > 0 ? failure.scenarios : failingScenarios(failure.output, names);
}

/**
 * FR67 (amended 2026-10-23): the scenario the fresh retry (attempt 3) and the latest earlier attempt that reached any check both
 * failed on at the scenario check, or null. `earlier` is that attempt's failure (attempts that reached no check are skipped over).
 */
function sameLockedScenario(earlier: AttemptFailure | null, fresh: AttemptFailure, names: string[]): string | null {
  if (!earlier || earlier.check !== "scenarios" || fresh.check !== "scenarios") return null;
  const before = scenariosOf(earlier, names);
  return scenariosOf(fresh, names).find((name) => before.includes(name)) ?? null;
}

/** FR67 (amended 2026-10-23): the clearly labelled part of the step-definition writer's request for a rewrite. */
function rewriteSection(r: StepDefinitionRewrite): string {
  return [
    "REWRITE OF LOCKED STEP DEFINITIONS: the step definitions below were frozen, but the work failed again and again on one approved scenario, " +
      "so they were sent back to be rewritten. The approved feature stays exactly as it is: do not write or change any .feature file; reply with step-definition files only.",
    `The scenario that kept failing: "${r.scenario}"`,
    `Its failure output (trimmed):\n${r.output}`,
    r.workerReason.trim() !== "" ? `The worker's reason from its last finish: ${r.workerReason}` : "The worker gave no reason (it did not finish its last attempt).",
    `The step-definition files being replaced (they were removed; write their replacements):\n${r.replaced.map((f) => `--- ${f.path}\n${f.content}`).join("\n\n") || "(none)"}`,
  ].join("\n\n");
}

/** The .feature paths a step-definition reply tries to write. */
function featureWritesIn(parsed: unknown): string[] {
  const files = (parsed as { files?: unknown } | null | undefined)?.files;
  if (!Array.isArray(files)) return [];
  return files.flatMap((f) => (f && typeof f === "object" && typeof (f as { path?: unknown }).path === "string" && (f as { path: string }).path.trim().endsWith(".feature") ? [(f as { path: string }).path] : []));
}

/** FR71: where a task is on the ladder. Only the first sub-task of a split starts with a copy of its parent's; the others start fresh. */
interface Ladder {
  attempts: number;
  split: boolean;
  asked: boolean;
  failure: AttemptFailure | null;
  /** The latest failure of an attempt that reached a check (FR67's locked-check comparison skips attempts that reached none). */
  checked: AttemptFailure | null;
  /** The 1-based attempt number of `checked`, so the send-back reason can name the attempt it compared with. */
  checkedAttempt: number | null;
  /** FR262 (4): every earlier attempt of this task that failed the scenarios check, so the menu-job same-failure stop can compare with any of them. */
  scenarioFailures?: AttemptFailure[];
  chosen: string | null;
  /** FR223: the latest attempt's failed green unit check against the locked red test (its lock's sha256), for the dispute's same-failure comparison; unset otherwise. */
  greenFailure?: { attempt: number; sha256: string; output: string };
}

/**
 * FR200 (2): one task's clash evidence under one locked red test (its sha256): the two halves as first failure lines.
 * FR232 A1: `runs` holds the unit and scenarios runs seen on tree `tree` (ctx.tree), the only runs that pair into a half.
 */
interface ClashMemory {
  sha256: string;
  scenariosRun: boolean;
  unitPassScenariosFail?: string;
  unitFailScenariosPass?: string;
  runs?: { tree: number; unit?: { ok: boolean; line: string }; passed: Set<string>; failed?: string };
}

/**
 * FR232 A3: whether two versions of a test file have the same shape: the same import lines (the lines starting with `import`,
 * trimmed, in order) and the same calls of the task files' names (for each file's base name: `name(...)`, `new name(...)` and
 * the opening `<name` of a JSX element, white space removed, in order of appearance).
 */
function sameTestShape(before: string, after: string, files: readonly string[]): boolean {
  const names = [...new Set(files.map((f) => (f.split("/").pop() ?? "").replace(/\.[^.]*$/, "")).filter((n) => /^[A-Za-z_$][\w$]*$/.test(n)))];
  const shape = (text: string) => {
    const lines = text.split("\n").map((l) => l.trim());
    const imports = lines.filter((l) => l.startsWith("import"));
    const body = lines.filter((l) => !l.startsWith("import")).join("\n");
    const calls: Array<{ at: number; text: string }> = [];
    for (const name of names) {
      for (const m of body.matchAll(new RegExp(`(new\\s+)?(?<![\\w$.])${name.replace(/\$/g, "\\$")}(?![\\w$])`, "g"))) {
        const start = m.index!;
        let end = start + m[0].length;
        let next = end;
        while (/\s/.test(body[next] ?? "")) next++;
        if (body[next] === "(") {
          let depth = 1;
          for (end = next + 1; end < body.length && depth > 0; end++) depth += body[end] === "(" ? 1 : body[end] === ")" ? -1 : 0;
        } else if (m[1] !== undefined || body[start - 1] !== "<") continue; // neither a call nor the start of a JSX element
        calls.push({ at: start, text: body.slice(start, end).replace(/\s+/g, "") });
      }
    }
    return { imports, calls: calls.sort((a, b) => a.at - b.at).map((c) => c.text) };
  };
  const a = shape(before);
  const b = shape(after);
  return JSON.stringify(a) === JSON.stringify(b);
}

/** FR71: one run of the work loop: the job time budget, the ladders by task, and what was tried. */
interface RunContext {
  start: number;
  /** Owner-wait time, which does not count toward the job time budget. */
  paused: number;
  ladders: Map<PlannedTask, Ladder>;
  /** Scenario name → the different tasks with a failed attempt on it. */
  scenarioTasks: Map<string, Set<PlannedTask>>;
  last: AttemptFailure | null;
  steps: string[];
  /** FR118: the test file of a red/green task once its red stage passed, as written (restored after a reset; protected for the rest of the job). */
  redTests: Map<PlannedTask, { path: string; content: Buffer }>;
  /** FR232 A3: the task a split sub-task was made from (sub-task -> original). */
  splitParents: Map<PlannedTask, PlannedTask>;
  /** FR200 (2), FR232 A1: what the green checks and the worker's own runs showed about the protected red test in force and the frozen scenarios (reset when the test changes). */
  clashMemory: Map<PlannedTask, ClashMemory>;
  /** FR232 A1: the tree-state counter; it moves on with every applied edit, worktree reset and package install/restore, so runs pair only on an unchanged tree. */
  tree: number;
  /** FR200 (2): the tasks whose red test was already sent back to red once for a clash with the scenarios. */
  scenarioClashes: Set<PlannedTask>;
  /** FR201 (1): the protected-file hashes already isolation-checked in this task (once per hash). */
  isolationMemory: Map<PlannedTask, Set<string>>;
  /** FR201 (2): the tasks whose red test already went back to red once for leaking state (shared with the send-back backstop). */
  redGoBacks: Set<PlannedTask>;
  /** FR205 (1): the tasks whose red attempt was turned down because the new test passed at once (used by a later step; no behaviour yet). */
  passedAtOnceTurnDowns: Set<PlannedTask>;
  /** FR205 (3): the tasks whose accepted red test followed a passed-at-once turn-down (the test was forced; it may go back to red once if it alone keeps failing). */
  forcedRedTests: Set<PlannedTask>;
  /** FR206 (2): the worktree was just reset for a fresh retry or a split; the next attempt re-installs the packages the owner allowed (then clears this). */
  restorePackages: boolean;
  /** FR243 (5): the off-limits block events already recorded (task, check, files), so each shows once, at its first run. */
  offLimitsSeen: Set<string>;
  /** FR243 (4): per task, the latest green-stage block the known repairs did not clear; the attempt's failure handling takes it (read and delete) to open the review-model decision. */
  unclearedBlocks: Map<PlannedTask, { decision: BlockDecision; check: string; output: string }>;
  /** FR243 (3): the known repairs already tried (task, file, repair), so each runs at most once per task per file. */
  repairsTried: Set<string>;
  /** FR249 (2): the paths where a task's red test was locked over an earlier task's protected test (the same file). */
  sharedLockedTests: Set<string>;
  /** FR239 (3): the tasks whose locked red test already went back to red once for type errors of its own. */
  typecheckGoBacks: Set<PlannedTask>;
  /** FR240 (2): the tasks whose green typecheck failure for a missing browser type already got its one server-side look at tsconfig.json. */
  domSafetyNets: Set<PlannedTask>;
  /** FR234 (1): this run is a resume (the worktree was reset to its last commit); the first attempt re-installs the allowed packages, without changing the FR207 (1) test set-up decision. */
  restoreOnResume: boolean;
  /** FR241 (2): per task, the manifest and set-up files of installs the owner allowed in earlier attempts of it; an attempt that follows with no reset starts with them (a reset's restore supplies them instead). */
  allowedInstallFiles: Map<PlannedTask, Set<string>>;
}
const MAX_FILE_CHARS = 8000;

/** FR205 (3): true when the unit output names exactly one failing file and it is `testFile`; false for other files or output that cannot be read. */
function onlyFailingFile(output: string, testFile: string): boolean {
  const files = unitFailingFiles(output);
  return files.length > 0 && files.every((f) => pathKey(f) === pathKey(testFile));
}

/** FR228 (2): how long the start check may take before the job is refused. */
const START_CHECK_LIMIT_MS = 120000;

/** Per-task limits (FR62(c)); the defaults are the Decisions values, tests may shrink them or supply a clock (ms). */
export interface TaskLimits {
  /** FR248: the time limit of one feature-model call once it holds the slot; defaults to FEATURE_CALL_WALL_MS. Tests shrink it. */
  featureCallWallMs?: number;
  taskTurnCap?: number;
  taskWallMs?: number;
  /** FR228 (2): the time limit of the start check (installed-models listing plus version verdict); defaults to START_CHECK_LIMIT_MS. Tests shorten it. */
  startCheckLimitMs?: number;
  /** FR71: attempts per task before the job is stuck; defaults to MAX_TASK_ATTEMPTS. */
  taskAttemptCap?: number;
  /** FR71: the job time budget, measured from planning on, owner-wait time excluded; defaults to MAX_JOB_MS. */
  jobBudgetMs?: number;
  /** FR87: the setup time limit (job creation until planning starts), owner-wait time excluded, FR82 swap time included; defaults to MAX_SETUP_MS. */
  setupLimitMs?: number;
  clock?: () => number;
  /** FR70: time limit for each worker-requested command (either check form); defaults to CHECK_TIMEOUT_MS. */
  workerCommandTimeoutMs?: number;
  /** FR70: runs an install the owner allowed; defaults to runInstall (tests pass a fake so nothing touches the network). */
  installRunner?: InstallRunner;
  /** FR70: time limit for an allowed install; defaults to INSTALL_TIMEOUT_MS. */
  installTimeoutMs?: number;
  /** FR72: removes a thrown-away job's worktree; defaults to removeJobWorktree (tests wrap it to hold a throw-away there). */
  worktreeRemover?: (projectFolder: string, worktreePath: string) => Promise<void>;
  /** FR101: how often a feature-model call waiting for a running job looks again; defaults to FEATURE_WAIT_POLL_MS. */
  featureWaitPollMs?: number;
  /** FR118: when on, every job first made by the service carries `task_rule: "red_green"` and is planned with a test file per task; default off. */
  redGreen?: boolean;
  /** FR118 Refactor: when on, a red/green task gets one short tidy-up conversation after its green commit; default off. */
  refactor?: boolean;
  /** FR118 Refactor: model turns in the tidy-up conversation; defaults to MAX_REFACTOR_TURNS. */
  refactorTurnCap?: number;
}

/** FR101: a feature-model call waiting for a running job looks again this often (ms). */
const FEATURE_WAIT_POLL_MS = 500;

/** FR94: which job a model call belongs to and the step its live words are shown under (default: the call's own step). */
interface LiveCall {
  jobId: string;
  step?: string;
}

export type ProjectResolver = (name: string) => { folder: string; language: string; commands?: ProjectCommands } | null;

/** FR87: the plain-words setup stage a job was in when its setup time limit was passed (shown in its stuck view). */
const SETUP_STAGE = {
  questions: "the clarifying questions",
  proposal: "the scenario proposal",
  scenarioReview: "the scenario review",
  stepDefinitions: "the step definitions",
  stepDefinitionReview: "the step-definition review",
  redGate: "the red gate",
} as const;

/** FR73: a job becomes stopped: the state, the owner's stop decision and the stopped event with `detail` (stage and current task kept). */
function markStopped(job: Job, at: string, detail: string): void {
  job.state = "stopped";
  job.waiting_for = null;
  job.updated_at = at;
  job.decisions.push({ kind: "stop", at });
  job.events.push({ at, kind: "stopped", detail });
}

/** M51m: the one place a job becomes stuck: the state, the stuck event, and a `stuck` view whose reason is that event's detail. A richer view already set (failing check, output, steps tried) is kept. */
function markStuck(job: Job, at: string, detail: string): void {
  job.state = "stuck";
  job.events.push({ at, kind: "stuck", detail });
  job.stuck ??= { reason: detail, failing_check: null, output: "", steps_tried: [] };
}

/** M63zzi: the concrete text (arguments filled in, example rows substituted) of every Given and When step of the proposal, with its keyword. */
function givenWhenTexts(p: Proposal): Array<{ keyword: "Given" | "When"; text: string }> {
  const out: Array<{ keyword: "Given" | "When"; text: string }> = [];
  for (const sc of p.scenarios) {
    const texts = renderPlainText({ ...p, scenarios: [sc] }).steps.slice(0, sc.given.length + sc.when.length).map((s, i) => ({ keyword: (i < sc.given.length ? "Given" : "When") as "Given" | "When", text: s.text }));
    if (!sc.examples) out.push(...texts);
    else {
      for (const row of sc.examples.rows) {
        out.push(...texts.map((t) => ({ keyword: t.keyword, text: sc.examples!.header.reduce((acc, h, i) => acc.split(`<${h}>`).join(row[i] ?? ""), t.text) })));
      }
    }
  }
  return out;
}

/** M63zzi (FR155 part 1): the first recorded red-gate given_when_error whose step the proposal holds as a Given or When, or null. M63zzk (FR157 part 1): with the step's keyword. */
function impossibleGiven(p: Proposal, recorded: ReadonlyArray<{ step: string; error: string }>): { step: string; error: string; keyword: "Given" | "When" } | null {
  if (recorded.length === 0) return null;
  const texts = givenWhenTexts(p);
  for (const r of recorded) {
    const hit = texts.find((t) => t.text === r.step);
    if (hit) return { ...r, keyword: hit.keyword };
  }
  return null;
}

export class JobError extends Error {
  constructor(
    readonly code: "wrong_state" | "invalid_answers" | "invalid_note" | "confirmation_required" | "invalid_request" | "send_back_limit" | "not_plain_text" | "too_long" | "not_changed" | "feature_call_running",
    readonly reason: string
  ) {
    super(reason);
  }
}

/**
 * FR73 / FR3: how a job makes its model the resident model before a model call. Owned by C16; the server
 * builds it over the model manager (C5). Rejects with an Error whose message is the FR3 failure text.
 */
export interface JobModelPort {
  ensureLoaded(name: string, numCtx: number): Promise<void>;
}

/** C5/C6 facts a job needs: its model port (absent: model calls go straight to the client) and whether a chat reply is being written. */
export interface JobModelOptions {
  /** FR77: the job model and its num_ctx, from Mac config; absent means the FR62(b) constants. */
  config?: { model: string; numCtx: number; reviewModel?: string };
  /**
   * FR77: set (to the reason) when a job model config was given and is unusable. Then no job may make a model call:
   * a job the scheduler would start is refused (stuck, start_refused) and resume is refused, both with this reason.
   * Absent with `config` absent too means no config was given, and the FR62(b) constants are used.
   */
  configRefusal?: string;
  jobModel?: JobModelPort;
  /** FR78 (A): review every scenario proposal before the owner sees it. Default true; only tests that script proposal replies turn it off. */
  scenarioReview?: boolean;
  /** FR223 (second part): when no fixed dispute rule decides, the review model judges the locked red test. Default true; false leaves such a dispute undecided ("decided by none"). */
  disputeReview?: boolean;
  /** FR78 (B): review the new step definitions before the red gate. Default true; only tests that script step-definition replies turn it off. */
  stepDefinitionReview?: boolean;
  /** FR163 (3): menu mode; a job whose project language has a check menu is a menu job (see `isMenuJob`). Default off. */
  checkMenu?: boolean;
  /** FR255 (4), TEST-ONLY: a valid package request pauses the job for the owner as before, so the package/allow and package/refuse routes stay reachable. Production never sets it. */
  pausePackageRequestsForTests?: boolean;
  replyInProgress?: () => boolean;
  /**
   * FR77: reads the installed Ollama version before a job starts; a version other than the pinned one first re-runs
   * the JSON-validity check. Absent: jobs start with no version check (tests with chat-only fake Ollamas).
   */
  ollamaVersion?: () => Promise<string>;
  /**
   * FR82: the names of the models installed in Ollama, read before a job starts to check the review model is among
   * them. Absent: the review model is not checked for being installed (tests with fakes that list no models).
   */
  installedModels?: () => Promise<string[]>;
  /**
   * FR197 (5): the planned requests of a feature plan's jobs after job `index` (1-based; the next job's request first), so a red
   * test is turned down for a file a later job owns. Absent: no later-job files are known.
   */
  laterJobRequests?: (featureId: string, index: number) => string[];
}

/** FR6: an owner action would start a job while a chat reply is being written, and it was not confirmed. */
export class ReplyInProgressError extends Error {
  readonly reasons = ["reply_in_progress"] as const;
  constructor() {
    super("A reply is still being written, and starting the job will stop it. Send { \"confirm\": true } to go ahead.");
  }
}

const now = () => new Date().toISOString();

/** FR78: a reviewer's reply shape; each reason names what is wrong under `key` ("scenario" for part A, "step" for part B). */
const reviewSchema = (key: "scenario" | "step") => ({
  type: "object",
  properties: {
    verdict: { type: "string", enum: ["pass", "fail"] },
    reasons: {
      type: "array",
      items: {
        type: "object",
        // FR130: the scenario review (part A) may flag a reason as a failure of the provable-check rule; the step review (part B) may not.
        properties: { [key]: { type: "string" }, reason: { type: "string" }, ...(key === "scenario" ? { untestable: { type: "boolean" } } : {}) },
        required: [key, "reason"],
        additionalProperties: false,
      },
    },
  },
  required: ["verdict", "reasons"],
  additionalProperties: false,
});
const SCENARIO_REVIEW_SCHEMA = reviewSchema("scenario");
/** FR223 (second part): the review model's dispute verdict. */
const DISPUTE_REVIEW_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: { verdict: { type: "string", enum: ["wrong", "right"] }, reason: { type: "string" } },
  required: ["verdict", "reason"],
};
/** FR243 (4): the review model's off-limits decision. */
const OFF_LIMITS_DECISION_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: { verdict: { type: "string", enum: ["allow", "keep"] }, reason: { type: "string" } },
  required: ["verdict", "reason"],
};
const STEP_DEFINITION_REVIEW_SCHEMA = reviewSchema("step");

/** FR78: a verdict is valid when it parses, says pass or fail, and a fail has at least one non-empty reason. */
export function parseVerdict(content: string, key: "scenario" | "step"): { ok: true; value: { passed: boolean; reasons: Array<Record<string, string | true>> } } | { ok: false; reason: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    return { ok: false, reason: content.trim() === "" ? "The reply was empty." : "The reply was not JSON." };
  }
  const v = parsed as { verdict?: unknown; reasons?: unknown } | null;
  if (typeof v !== "object" || v === null || (v.verdict !== "pass" && v.verdict !== "fail")) return { ok: false, reason: 'The verdict was not "pass" or "fail".' };
  if (v.verdict === "pass") return { ok: true, value: { passed: true, reasons: [] } };
  const reasons = (Array.isArray(v.reasons) ? v.reasons : []).flatMap((r: unknown) => {
    const x = r as Record<string, unknown> | null;
    return typeof x === "object" && x !== null && typeof x.reason === "string" && x.reason.trim() !== ""
      ? [{ [key]: typeof x[key] === "string" ? (x[key] as string) : "", reason: x.reason.trim(), ...(key === "scenario" && x.untestable === true ? { untestable: true as const } : {}) }]
      : [];
  });
  return reasons.length > 0 ? { ok: true, value: { passed: false, reasons } } : { ok: false, reason: "A fail verdict gave no reason." };
}

export function checkVerdict(content: string): { ok: true; value: { passed: boolean; reasons: Array<{ scenario: string; reason: string; untestable?: true }> } } | { ok: false; reason: string } {
  return parseVerdict(content, "scenario") as ReturnType<typeof checkVerdict>;
}

export class JobService {
  private readonly store: JobStore;
  /** FR104: called after a feature job's sign-off approval is saved; the feature reacts, the job stays ordinary. */
  private featureChecksRewrittenListener: ((job: Job, checks: ProposedScenario[]) => void) | null = null;
  private signOffApprovedListener: ((job: Job) => Promise<void> | void) | null = null;
  /** FR106: called, never awaited, after a feature job is saved as stuck, not agreed or thrown away; the feature reacts (pauses). */
  private featureJobEndedListener: ((job: Job) => Promise<void> | void) | null = null;
  /** FR216 (2): reads a feature job's already-done evidence (the previous job's check run) and moves the feature on after such a job. */
  private featureAlreadyDone: FeatureAlreadyDoneHandlers | null = null;
  /** FR94: the live words of each job's current or last model call (memory only). */
  private readonly liveWordsOf = new LiveWords();
  /** FR128: each job's try-again note (null: none), read once from its record; a job's note never changes. */
  private readonly tryAgainNotes = new Map<string, string | null>();
  /** FR117: the thinking and answer words of each feature's current or last feature-model call (memory only). */
  private readonly featureLiveWordsOf = new FeatureLiveWords();
  /** Per-job chain so a job's background steps and answers never interleave. */
  private readonly chains = new Map<string, Promise<unknown>>();
  /** FR65: the single owner of when approved jobs start; one runs at a time. */
  private readonly scheduler: JobScheduler;
  /** Jobs a resume or throw-away is changing right now (their git work is awaited); a second such call is refused. */
  private readonly changing = new Set<string>();
  /**
   * FR73 / FR6: jobs a resume or throw-away is about to start, or release into a queued job's start. While any is
   * here `isRunning()` is true, so no chat reply can start in the wait for a stopped step and then be cut unconfirmed.
   */
  private readonly starting = new Set<string>();
  /**
   * FR6: holding jobs whose throw-away has made its last FR6 decision and is deleting their work; kick() follows. A job
   * approved, sent back or run meanwhile would start then, so those actions check FR6 as if these jobs had released the queue.
   */
  private readonly releasing = new Set<string>();
  /**
   * FR70: task loops paused on a package request, by job id. The answer mutates this very Job object (the
   * one the loop holds and saves), never a freshly loaded copy, then resolves the loop's wait.
   */
  private readonly packageWaiters = new Map<string, { job: Job; resolve: () => void }>();
  /** FR84: step-definition writing paused on a library-step replacement request, by job id; answered the same way as `packageWaiters`. */
  private readonly libraryStepWaiters = new Map<string, { job: Job; resolve: () => void }>();
  /** FR87: when each job's current stretch of setup work began (the service's clock); absent while setup is paused or over. */
  private readonly setupSince = new Map<string, number>();
  /** FR71: task loops paused on a task question, by job id; answered the same way as `packageWaiters`. */
  private readonly questionWaiters = new Map<string, { job: Job; resolve: (option: string) => void }>();
  /** FR73: one abort controller per run of a job (made in `startJob`); Stop aborts it. */
  private readonly runs = new Map<string, AbortController>();
  /**
   * FR82: jobs whose step-definition review has (or may have) swapped the review model in and not yet loaded the job model
   * back. While any is here `isRunning()` stays true, so a job stopped mid-review cannot have a chat reply cut by its swap back.
   */
  private readonly reviewSwapped = new Set<string>();
  /** FR77: the pinned-Ollama-version gate every start goes through; null when no version reader was given. */
  private readonly versionGate: OllamaVersionGate | null;
  /** FR77: the queued job the scheduler handed over that waits for the version verdict (it holds the queue). */
  private gating: string | null = null;
  /**
   * FR101: feature-model calls waiting for or holding the one-at-a-time slot. While any is here no queued job starts (the
   * scheduler is held) and a stopped or interrupted job is not resumed; feature calls take the slot one after another.
   */
  private featureCallsPending = 0;
  /** FR101 / FR73: true while a feature-model call holds the slot (model load to reply or error); `isRunning()` is true then. */
  private featureCallActive = false;
  /** FR101: settles when the last feature-model call to ask for the slot has released it; the next one waits for it. */
  private featureSlotTail: Promise<void> = Promise.resolve();

  /**
   * FR77: the Mac-config job model and num_ctx every job model call uses (default, when no config was given: the
   * FR62(b) constants). With an unusable config they throw rather than fall back: the routes and the start path refuse
   * first, so this is unreachable, and if a path were ever missed its model call fails instead of using another model.
   */
  /**
   * FR163 (3): the check menu a job picks its checks from, or undefined when it is not a menu job (menu mode off, or the
   * project's language has no menu). Read from the switch and the project's language at each stage, never stored.
   */
  private menuOf(job: Job): readonly MenuEntry[] | undefined {
    if (this.models.checkMenu !== true) return undefined;
    const language = this.resolveProject(job.project)?.language;
    return language === undefined ? undefined : menuFor(language);
  }

  /** FR163 (3): true when the job's checks come from the server's check menu (menu mode on and a menu for the project's language). */
  isMenuJob(job: Job): boolean {
    return this.menuOf(job) !== undefined;
  }

  private get jobModelName(): string {
    this.refuseUnusableConfig();
    return this.models.config?.model ?? JOB_MODEL;
  }
  private get jobNumCtx(): number {
    this.refuseUnusableConfig();
    return this.models.config?.numCtx ?? JOB_NUM_CTX;
  }
  /**
   * FR82: the model FR78's two reviews run on: the config's "review_model". A config without one never starts a job
   * (reviewModelRefusal), so the job model stands in only when no config was given at all (the FR62(b) defaults, tests).
   */
  private get reviewModelName(): string {
    return this.models.config?.reviewModel ?? this.jobModelName;
  }
  private refuseUnusableConfig(): void {
    if (this.models.configRefusal !== undefined) throw new Error(this.models.configRefusal);
  }

  constructor(
    private readonly jobsDir: string,
    private readonly ollama: OllamaChatClient,
    private readonly resolveProject: ProjectResolver = () => null,
    private readonly worktreesDir: string = DEFAULT_WORKTREES_DIR,
    /** FR41: receives one line per plan, worker, scenario-proposal or step-definition model request; defaults to `logJobCall`. */
    private readonly log: (line: JobCallLog) => void = logJobCall,
    /** FR62(a): when queued jobs start. */
    queueMode: QueueMode = DEFAULT_QUEUE_MODE,
    private readonly limits: TaskLimits = {},
    /** FR73 / FR6: the job-model port and the chat-reply check. */
    private readonly models: JobModelOptions = {}
  ) {
    this.store = new JobStore(jobsDir);
    // FR77: with an unusable job model config no job starts, so there is nothing to check the version for.
    this.versionGate = models.ollamaVersion && models.configRefusal === undefined ? new OllamaVersionGate(models.ollamaVersion, ollama, this.jobModelName, this.jobNumCtx, models.jobModel ? (name) => models.jobModel!.ensureLoaded(name, this.jobNumCtx) : undefined, models.config?.reviewModel) : null;
    this.scheduler = new JobScheduler(this.store, queueMode, (job) => this.beginJob(job), () => this.gating !== null || this.featureCallsPending > 0,
      () => (this.gating !== null ? { text: `the start check for job ${this.gating} has not finished`, gatedJob: this.gating } : this.featureCallsPending > 0 ? { text: "a feature model call is in progress", gatedJob: null } : null)
    );
    this.recover();
  }

  /** FR87: a stretch of setup work begins (job created, owner answered or approved, a library-step answer came in). */
  private resumeSetupClock(id: string): void {
    this.setupSince.set(id, (this.limits.clock ?? Date.now)());
  }

  /** FR87: the current stretch of setup work ends (the job waits for you, is stopped, is stuck, or planning starts); its time is added to `job.setup_ms`, which the caller saves. */
  private pauseSetupClock(job: Job): void {
    const since = this.setupSince.get(job.id);
    if (since === undefined) return;
    job.setup_ms = (job.setup_ms ?? 0) + (this.limits.clock ?? Date.now)() - since;
    this.setupSince.delete(job.id);
  }

  /** FR87: true when the job's setup work time (saved stretches plus the current one) has reached the limit. */
  private setupTimeUsedUp(job: Job): boolean {
    const since = this.setupSince.get(job.id);
    const usedMs = (job.setup_ms ?? 0) + (since === undefined ? 0 : (this.limits.clock ?? Date.now)() - since);
    return usedMs >= (this.limits.setupLimitMs ?? MAX_SETUP_MS);
  }

  /**
   * FR87: checked before each setup model call and when one returns. Once the setup work time has reached the limit, the job is made
   * stuck ("Setup took longer than N minutes", during `stage`) and saved, and true is returned: the caller makes no further model call
   * and returns. Its branch and worktree, if any, are kept.
   */
  private setupLimitPassed(job: Job, stage: string): boolean {
    if (!this.setupTimeUsedUp(job)) return false;
    const limitMs = this.limits.setupLimitMs ?? MAX_SETUP_MS;
    this.pauseSetupClock(job);
    const at = now();
    const reason = `${SETUP_LIMIT_REASON_PREFIX}${limitMs / 60000} minutes`;
    job.stuck = { reason, failing_check: null, output: `${reason}, during ${stage}.`, steps_tried: [] };
    markStuck(job, at, reason);
    job.waiting_for = null;
    job.updated_at = at;
    this.save(job);
    return true;
  }

  /**
   * Startup recovery (FR75), once, before any route is served: a job saved as "running" had its server
   * stop under it, so it becomes "interrupted". So does a job waiting for a package answer (FR70): its
   * task loop was in memory and is gone; its pending request is marked "unanswered". Its stage and current
   * task stay (they say where it stopped); its worktree, branch and commits are not touched. No other job
   * changes (a job waiting for answers or approval keeps waiting).
   */
  private recover(): void {
    for (const job of this.store.list()) {
      const waitingForPackage = job.state === "waiting_for_you" && job.waiting_for === "package";
      const waitingForLibraryStep = job.state === "waiting_for_you" && job.waiting_for === "library_step";
      const waitingForQuestion = job.state === "waiting_for_you" && job.waiting_for === "task_question";
      if (job.state !== "running" && !waitingForPackage && !waitingForLibraryStep && !waitingForQuestion) continue;
      const at = now();
      job.state = "interrupted";
      job.waiting_for = null;
      job.updated_at = at;
      if (waitingForPackage) {
        const pending = job.package_requests[job.package_requests.length - 1];
        if (pending && !pending.decision) pending.decision = { kind: "unanswered", at };
      }
      if (waitingForLibraryStep) {
        const pending = job.library_step_requests[job.library_step_requests.length - 1];
        if (pending && !pending.decision) pending.decision = { kind: "unanswered", at };
      }
      if (waitingForQuestion && job.task_question && !job.task_question.decision) job.task_question.decision = { kind: "unanswered", at };
      job.events.push({
        at,
        kind: "interrupted",
        detail: waitingForPackage
          ? "The server restarted while this job was waiting for a package answer."
          : waitingForLibraryStep
            ? "The server restarted while this job was waiting for an answer to a library-step replacement request."
          : waitingForQuestion
            ? "The server restarted while this job was waiting for an answer to a task question."
            : "The server restarted while this job was running.",
      });
      this.store.save(job);
    }
  }

  /**
   * Saves the record, except that a step finishing in the background never overwrites a job that was
   * cancelled or thrown away meanwhile. A copy that is not "interrupted" may not overwrite a job that is
   * interrupted on disk either: that copy belongs to a step from before a restart (FR75), so the step is
   * stopped by the throw. Throw-away may still save; resume moves the job to "running" in `startJob`.
   * The same holds for a job the owner stopped (FR73): a step's copy that is not "stopped" may not overwrite it.
   */
  private save(job: Job): void {
    const onDisk = this.store.load(job.id)?.state;
    if (job.state !== "thrown_away" && onDisk === "thrown_away") return;
    if (job.state !== "interrupted" && job.state !== "thrown_away" && onDisk === "interrupted") {
      throw new Error(`job ${job.id} was interrupted by a restart; this step no longer owns it`);
    }
    if (job.state !== "stopped" && job.state !== "thrown_away" && onDisk === "stopped") {
      throw new Error(`job ${job.id} was stopped; this step no longer owns it`);
    }
    this.store.save(job);
    if (
      job.feature &&
      this.featureJobEndedListener &&
      (job.state === "stuck" || job.state === "not_agreed" || job.state === "thrown_away") &&
      onDisk !== job.state
    ) {
      try {
        void Promise.resolve(this.featureJobEndedListener(job)).catch(() => {});
      } catch {}
    }
  }

  create(project: { name: string; language: string }, request: string,
    feature?: { id: string; index: number; total: number; branch: string; check_steps?: string[]; checks?: ProposedScenario[] },
    featureRequest?: FeatureJobRequestRecord,
    /** FR128: the owner's try-again note for a feature job remade by try again; given to every model call of this job. */
    tryAgainNote?: string,
    /** FR132: the approved checks an earlier try of the same planned job had; the job takes them instead of proposing. */
    carriedChecks?: { from_job: string; approved: NonNullable<Job["approved_scenarios"]> }
  ): Job {
    const job = this.newRecord(project, request, "clarifying", feature, tryAgainNote, carriedChecks);
    this.start(job, project.language, featureRequest);
    return job;
  }

  /**
   * FR263 (1): a feature job's record, made at once in state "getting_ready" while the feature model rewrites its request; nothing
   * runs for it until `startGettingReady`. Only feature jobs are made this way (a plain POST /v1/jobs job goes through `create`).
   */
  createGettingReady(project: { name: string; language: string }, request: string,
    feature: { id: string; index: number; total: number; branch: string; check_steps?: string[]; checks?: ProposedScenario[] },
    tryAgainNote?: string,
    carriedChecks?: { from_job: string; approved: NonNullable<Job["approved_scenarios"]> }
  ): Job {
    const job = this.newRecord(project, request, "getting_ready", feature, tryAgainNote, carriedChecks);
    this.save(job);
    return job;
  }

  /**
   * FR263 (2): the rewrite of a getting_ready feature job finished: the same record takes the rewritten (or planned) request and the
   * FR105 fields, and starts exactly as `create` starts a job. Throws, with words, when the record is gone or no longer getting ready.
   */
  startGettingReady(id: string, language: string, request: string, featureRequest: FeatureJobRequestRecord): Job {
    const job = this.store.load(id);
    if (!job) throw new Error("The job made for it can no longer be found.");
    if (job.state !== "getting_ready") throw new Error(`The job made for it is ${job.state}, no longer getting ready.`);
    job.state = "clarifying";
    job.request = request;
    this.start(job, language, featureRequest);
    return job;
  }

  /**
   * FR263 (6): the getting_ready feature job `id` could not be made after its record existed (its start, or the work before it, threw):
   * it ends stuck with `reason`, the way any job becomes stuck (state, stuck event, stuck view), so the feature's Try again makes a new
   * try. A job that is gone or no longer getting ready is left as it is.
   */
  stuckGettingReady(id: string, reason: string): void {
    const job = this.store.load(id);
    if (!job || job.state !== "getting_ready") return;
    const at = now();
    job.updated_at = at;
    markStuck(job, at, reason);
    this.save(job);
  }

  /**
   * FR263 (4), (7): the feature of the getting_ready job `id` was stopped or paused before the job started: it ends stopped with `reason`,
   * the way a stopped job is marked (state, stop decision, stopped event). It never ran a step and has no stage or worktree, so it does
   * not hold the queue (jobQueue `holdsQueue`). A job that is gone or no longer getting ready is left as it is.
   */
  stopGettingReady(id: string, reason: string): void {
    const job = this.store.load(id);
    if (!job || job.state !== "getting_ready") return;
    markStopped(job, now(), reason);
    this.save(job);
  }

  /** A new job record in `state`, not yet saved. */
  private newRecord(project: { name: string; language: string }, request: string, state: "clarifying" | "getting_ready",
    feature?: { id: string; index: number; total: number; branch: string; check_steps?: string[]; checks?: ProposedScenario[] },
    tryAgainNote?: string,
    carriedChecks?: { from_job: string; approved: NonNullable<Job["approved_scenarios"]> }
  ): Job {
    const at = now();
    return {
      id: crypto.randomUUID(),
      project: project.name,
      request,
      state,
      waiting_for: null,
      created_at: at,
      updated_at: at,
      questions: [],
      answers: [],
      proposals: [],
      approved_scenarios: null,
      worktree: null,
      frozen_checks: null,
      protected_tests: [],
      plan: null,
      earlier_plans: [],
      queued_at: null,
      stage: null,
      current_task: null,
      checks: [],
      sign_off: null,
      decisions: [],
      package_requests: [],
      library_step_requests: [],
      library_step_refusals: [],
      task_question: null,
      task_splits: [],
      stuck: null,
      model_calls: [],
      events: [{ at, kind: "created" }],
      ...(this.limits.redGreen ? { task_rule: "red_green" as const } : {}),
      ...(feature ? { feature: { id: feature.id, index: feature.index, total: feature.total, branch: feature.branch } } : {}),
      ...(feature?.check_steps?.length ? { feature_check_steps: [...feature.check_steps] } : {}),
      ...(feature?.checks?.length ? { feature_checks: structuredClone(feature.checks) } : {}),
      ...(tryAgainNote ? { try_again_note: tryAgainNote } : {}),
      ...(carriedChecks ? { carried_checks: structuredClone(carriedChecks) } : {}),
    };
  }

  /** Records the FR105 fields and event (when given), saves the job and starts its first step (its questions). */
  private start(job: Job, language: string, featureRequest?: FeatureJobRequestRecord): void {
    const at = now();
    if (featureRequest) {
      Object.assign(job, featureRequest);
      job.updated_at = at;
      const rewritten = featureRequest.request_rewrite.outcome === "rewritten";
      job.events.push({
        at,
        kind: rewritten ? "request_rewritten" : "request_rewrite_failed",
        ...(featureRequest.request_rewrite.outcome === "fell_back" ? { detail: featureRequest.request_rewrite.reason } : {}),
      });
    }
    this.save(job);
    this.resumeSetupClock(job.id);
    this.enqueue(job.id, () => this.askQuestions(job.id, language));
  }

  get(id: string): Job | null {
    return this.store.load(id);
  }

  /**
   * FR94: the words of the job's model call that have arrived so far (`in_flight`), or of its last call (kept until the next call
   * starts). Memory only. Null for an unknown job.
   */
  liveWords(id: string): LiveWordsView | null {
    return this.get(id) ? this.liveWordsOf.get(id) : null;
  }

  /**
   * FR117: the thinking and answer words of the feature's model call that have arrived so far (`in_flight`), or of its last call
   * (kept until the next call starts). Memory only. The empty view for a feature with no call yet.
   */
  featureLiveWords(featureId: string): FeatureLiveWordsView {
    return this.featureLiveWordsOf.get(featureId);
  }

  list(): Job[] {
    return this.store.list();
  }

  /**
   * FR73: true iff some job's state is "running", or a resume, throw-away or FR77 version verdict is about to start
   * one (synchronous; chat and model load/unload are refused meanwhile). FR77's JSON-validity check is the job's own
   * pre-start step on the job model, so it holds Ollama too: chat waits, and no reply is cut when the job then starts.
   */
  isRunning(): boolean {
    // FR101: a feature-model call holding the slot is refused against like a running job.
    return this.featureCallActive || this.jobHoldsModel();
  }

  /** FR73: `isRunning()` for jobs alone: some job is "running" or about to start running. A feature-model call waits while this is true. */
  private jobHoldsModel(): boolean {
    const aboutToStart = this.starting.size > 0 || this.gating !== null || this.reviewSwapped.size > 0;
    return aboutToStart || this.store.list().some((job) => job.state === "running");
  }

  /** @throws {JobError} wrong_state (409) or invalid_answers (400); null when there is no such job */
  answer(id: string, raw: Array<{ question: unknown; option?: unknown; text?: unknown }>): Job | null {
    const job = this.store.load(id);
    if (!job) return null;
    if (job.state !== "waiting_for_you" || job.waiting_for !== "answers") {
      throw new JobError("wrong_state", `The job is ${job.state}; it is not waiting for answers.`);
    }
    const at = now();
    const answers: JobAnswer[] = [];
    for (const a of raw) {
      const n = a.question;
      if (typeof n !== "number" || !Number.isInteger(n) || n < 0 || n >= job.questions.length || answers.some((x) => x.question === n)) {
        throw new JobError("invalid_answers", "Each answer must name a different shown question.");
      }
      if (typeof a.option === "number") {
        if (!Number.isInteger(a.option) || a.option < 0 || a.option >= job.questions[n].options.length) {
          throw new JobError("invalid_answers", `Question ${n} has no option ${a.option}.`);
        }
        answers.push({ question: n, option: a.option, at });
      } else if (typeof a.text === "string" && a.text.trim() !== "") {
        answers.push({ question: n, text: a.text.trim(), at });
      } else {
        throw new JobError("invalid_answers", `Question ${n} needs an option or non-empty text.`);
      }
    }
    if (answers.length !== job.questions.length) {
      throw new JobError("invalid_answers", `Answer all ${job.questions.length} questions, one each.`);
    }
    answers.sort((x, y) => x.question - y.question);
    job.answers = answers;
    job.state = "clarifying";
    job.waiting_for = null;
    job.updated_at = at;
    job.events.push({ at, kind: "answered" });
    this.save(job);
    this.resumeSetupClock(job.id);
    this.enqueue(job.id, () => this.proposeScenarios(job.id));
    return job;
  }

  /** The sign-off view, built from the record; null when there is no such job. @throws {JobError} wrong_state (409) */
  signOff(id: string): ReturnType<typeof signOffView> | null {
    const job = this.store.load(id);
    if (!job) return null;
    if (!job.sign_off) throw new JobError("wrong_state", `The job is ${job.state}; it is not ready for sign-off.`);
    return signOffView(job);
  }

  /**
   * Where a job's changed files can be read (FR97): the job branch's final commit, in the job's worktree while it is
   * ready for sign-off or in the project folder (the kept branch) once approved. Null when there is no such job.
   * @throws {JobError} wrong_state (409)
   */
  private async changedFilesSource(id: string): Promise<{ job: Job; cwd: string; base: string; head: string } | null> {
    const job = this.store.load(id);
    if (!job) return null;
    if (job.deleted_at) throw new JobError("wrong_state", "This job was deleted.");
    const signOff = job.sign_off;
    if ((job.state !== "ready_for_sign_off" && job.state !== "approved") || !signOff) {
      throw new JobError("wrong_state", `The job is ${job.state}; its changed files can be seen only when it is ready for sign-off or approved.`);
    }
    if (job.state === "ready_for_sign_off" && job.worktree) {
      return { job, cwd: job.worktree.path, base: signOff.base_commit, head: signOff.head_commit };
    }
    const gone = new JobError("wrong_state", "The job's branch is no longer there, so its files cannot be shown.");
    const folder = this.resolveProject(job.project)?.folder;
    if (!folder || job.state !== "approved") throw gone;
    const head = await resolveCommit(folder, `refs/heads/${signOff.branch}`);
    if (!head) throw gone;
    return { job, cwd: folder, base: signOff.base_commit, head };
  }

  /**
   * The files a ready_for_sign_off or approved job changed, with lines added and removed (FR97); null when there is no such job.
   * @throws {JobError} wrong_state (409)
   */
  async changedFiles(id: string): Promise<{ job_id: string; state: Job["state"]; branch: string; base_commit: string; head_commit: string; files: ChangedFile[] } | null> {
    const source = await this.changedFilesSource(id);
    if (!source) return null;
    const { job, cwd, base, head } = source;
    return { job_id: job.id, state: job.state, branch: job.sign_off!.branch, base_commit: base, head_commit: head, files: await listChangedFiles(cwd, base, head) };
  }

  /**
   * One changed file whole, every line marked added, removed or unchanged (FR97); null when there is no such job.
   * @throws {JobError} wrong_state (409), not_changed (404), not_plain_text or too_long (422)
   */
  async changedFile(id: string, path: string): Promise<{ job_id: string; path: string; status: ChangedFile["status"]; lines: FileLine[] } | null> {
    const source = await this.changedFilesSource(id);
    if (!source) return null;
    const result = await wholeFile(source.cwd, source.base, source.head, path);
    if ("refused" in result) throw new JobError(result.refused, result.reason);
    return { job_id: id, path: result.path, status: result.status, lines: result.lines };
  }

  /**
   * Send back with a note (FR72): one more round of planning, tasks, task checks and the final run on the
   * same worktree and branch, with the note in the planning call. Scenarios stay frozen; at most MAX_SEND_BACKS rounds.
   * A stuck job whose checks were never frozen (stuck at the red gate) cannot be sent back: its branch was never
   * set up for a planning round, so only throw away is possible.
   * @throws {JobError} wrong_state (409), invalid_request (400) or send_back_limit (409); null when there is no such job
   * @throws {ReplyInProgressError} FR6: the job would start at once during a chat reply and `confirm` is not true
   */
  sendBack(id: string, note: unknown, confirm?: unknown): Job | null {
    const job = this.store.load(id);
    if (!job) return null;
    const stateRefusal = sendBackStateRefusal(job);
    if (stateRefusal) throw new JobError(stateRefusal.code, stateRefusal.reason);
    if (typeof note !== "string" || note.trim() === "") {
      throw new JobError("invalid_request", "A send-back needs a note: { \"note\": \"what to change\" }.");
    }
    const limitRefusal = sendBackLimitRefusal(job);
    if (limitRefusal) throw new JobError(limitRefusal.code, limitRefusal.reason);
    // FR6: the send-back queues the job and may start it at once.
    if (this.scheduler.wouldStartAdded(this.releasing)) this.confirmPastReply(confirm);
    const at = now();
    if (job.plan) job.earlier_plans.push(job.plan);
    // FR67 (amended 2026-10-24): the round starts from the branch head the owner reviewed (sign-off) or the stuck job had reached.
    const roundBase = (job.state === "ready_for_sign_off" ? job.sign_off?.head_commit : undefined) ?? (job.worktree ? headCommitSync(job.worktree.path) : undefined);
    job.decisions.push({ kind: "send_back", at, note: note.trim(), ...(roundBase ? { base_commit: roundBase } : {}) });
    job.events.push({ at, kind: "sent_back", detail: note.trim() });
    job.sign_off = null;
    job.stuck = null;
    job.updated_at = at;
    this.scheduler.add(job);
    this.save(job);
    this.scheduler.kick();
    return this.store.load(id);
  }

  /** FR106: registers the one listener called (not awaited) when a job that belongs to a feature becomes stuck, not agreed or thrown away. */
  onFeatureJobEnded(listener: (job: Job) => Promise<void> | void): void {
    this.featureJobEndedListener = listener;
  }

  /**
   * FR216 (2): registers how a feature job's red gate learns that its planned checks already pass (`evidence`, the previous job's check
   * run; null when not) and the listener called, awaited, after such a job ended as already done by earlier work (`ended`).
   */
  onFeatureJobAlreadyDone(handlers: FeatureAlreadyDoneHandlers): void {
    this.featureAlreadyDone = handlers;
  }

  /** FR131: registers the one listener called (synchronously) when the owner approves a feature job's rewritten feature checks. */
  onFeatureChecksRewritten(listener: (job: Job, checks: ProposedScenario[]) => void): void {
    this.featureChecksRewrittenListener = listener;
  }

  /** FR104: registers the one listener called, awaited, after a job that belongs to a feature is approved at sign-off. */
  onSignOffApproved(listener: (job: Job) => Promise<void> | void): void {
    this.signOffApprovedListener = listener;
  }

  /**
   * Approve at sign-off (FR72): the job is approved, its worktree removed, its branch kept, and its new
   * steps join the project's step library, frozen. Nothing is merged or pushed.
   * @throws {JobError} wrong_state (409); null when there is no such job
   */
  async approveSignOff(id: string): Promise<Job | null> {
    const job = this.store.load(id);
    if (!job) return null;
    if (job.state !== "ready_for_sign_off" || !job.worktree) {
      throw new JobError("wrong_state", `The job is ${job.state}; it is not ready for sign-off.`);
    }
    const project = this.resolveProject(job.project);
    if (project) await removeJobWorktree(project.folder, job.worktree.path);
    const at = now();
    const files = (job.frozen_checks?.files ?? []).filter((f) => f.path.startsWith("features/steps/"));
    const phrases = new Set<string>();
    for (const scenario of job.approved_scenarios?.proposal.scenarios ?? []) {
      for (const step of [...scenario.given, ...scenario.when, ...scenario.then]) {
        if ("new_step" in step) phrases.add(step.new_step);
      }
    }
    if (phrases.size > 0) {
      addToStepLibrary(this.jobsDir, job.project, [...phrases].map((phrase) => ({ phrase, job: job.id, at, frozen: true as const, files })));
    }
    job.state = "approved";
    job.stage = null;
    job.waiting_for = null;
    job.updated_at = at;
    job.decisions.push({ kind: "approve", at });
    job.events.push({ at, kind: "approved", detail: `branch ${job.worktree.branch} kept as it is` });
    this.save(job);
    if (job.feature && this.signOffApprovedListener) {
      try {
        await this.signOffApprovedListener(job);
      } catch {
        // the approval stands; the feature's own code records why it could not go on
      }
    }
    return job;
  }

  /**
   * Throw away (FR72, FR71): after a confirmation the worktree and branch are deleted and the job is thrown away.
   * State is judged first, then the confirmation; without `confirm === true` nothing changes.
   * A holding (interrupted or stopped) job's throw-away lets a queued job start at once; during a chat reply that
   * needs `confirmReply === true` (FR6), separate from `confirm`, which is only the delete confirmation.
   * A job stuck on the setup limit (FR87) can be thrown away with or without a worktree, like a refused start (FR77).
   * @throws {JobError} wrong_state (409) or confirmation_required (400); null when there is no such job
   * @throws {ReplyInProgressError} FR6: a queued job would start at once during a chat reply
   */
  async throwAway(id: string, confirm: unknown, confirmReply?: unknown): Promise<Job | null> {
    const job = this.store.load(id);
    if (!job) return null;
    // FR75 / FR73: an interrupted or stopped job holds the queue, and may not have a worktree yet.
    const holding = job.state === "interrupted" || job.state === "stopped";
    const refusal = jobActionRefusal(job, "throw_away");
    if (refusal) throw new JobError(refusal.code, refusal.reason);
    if (confirm !== true) {
      throw new JobError("confirmation_required", "Throwing a job away deletes its work. Send { \"confirm\": true } to go ahead.");
    }
    if (holding && this.scheduler.wouldStartAfterRelease(job.id)) this.confirmPastReply(confirmReply);
    this.claim(job);
    // FR6: a queued job will start when this one is released; from now on no chat reply may start.
    if (holding && this.scheduler.wouldStartAfterRelease(job.id)) this.starting.add(job.id);
    try {
      // FR73: a stopped job's aborted step and worktree reset finish first.
      if (job.state === "stopped") await this.idle(job.id);
      if (holding) {
        // FR6: decided again after the wait, before anything is deleted: a job approved meanwhile queues behind
        // this one without a check, and a reply may have started while nothing was set to start.
        if (this.scheduler.wouldStartAfterRelease(job.id)) this.confirmPastReply(confirmReply);
        // From here to kick() the release is decided: no reply may start (refused for the deletion only, not the
        // wait above), and a job approved, sent back or run meanwhile needs FR6's confirmation as it will start then.
        this.starting.add(job.id);
        this.releasing.add(job.id);
      }
      const project = this.resolveProject(job.project);
      if (project && job.worktree) {
        await (this.limits.worktreeRemover ?? removeJobWorktree)(project.folder, job.worktree.path);
        await deleteJobBranch(project.folder, job.id, job.worktree.branch);
      }
      const at = now();
      job.state = "thrown_away";
      job.stage = null;
      job.waiting_for = null;
      job.updated_at = at;
      job.decisions.push({ kind: "throw_away", at });
      job.events.push({
        at,
        kind: "thrown_away",
        detail: job.worktree ? `worktree and branch ${job.worktree.branch} deleted` : "it had no worktree or branch yet",
      });
      // FR87: setup ends here (a job thrown away mid-setup).
      this.pauseSetupClock(job);
      this.save(job);
      // FR75 / FR73: an interrupted or stopped job held the queue; now it proceeds per its mode.
      if (holding) this.scheduler.kick();
    } finally {
      this.changing.delete(job.id);
      this.starting.delete(job.id);
      this.releasing.delete(job.id);
    }
    return job;
  }

  /**
   * Resume an interrupted (FR75) or stopped (FR73) job: its worktree goes back to its last commit (uncommitted
   * work of the interrupted task is discarded, committed tasks are kept) and it runs again at once, ahead of
   * queued jobs, from where it stopped: the interrupted task, or the stage it was in before tasks began.
   * @throws {JobError} wrong_state (409); null when there is no such job
   */
  async resume(id: string, confirm?: unknown): Promise<Job | null> {
    const job = this.store.load(id);
    if (!job) return null;
    const refusal = jobActionRefusal(job, "resume");
    if (refusal) throw new JobError(refusal.code, refusal.reason);
    this.refuseWhileFeatureCall();
    this.confirmPastReply(confirm);
    this.claim(job);
    // FR6: the job starts at the end of this call; from now on no chat reply may start (cleared once it is "running").
    this.starting.add(job.id);
    try {
      // FR73: a stopped job's aborted step and worktree reset finish first.
      if (job.state === "stopped") await this.idle(job.id);
      // FR77: the Ollama version verdict comes before the job runs again; refused, it stays as it was.
      const verdict = await this.verdictToStart();
      if (!verdict.ok) {
        job.events.push({ at: now(), kind: "start_refused", detail: verdict.reason });
        job.updated_at = now();
        this.save(job);
        return this.store.load(id);
      }
      if (verdict.detail) job.events.push({ at: now(), kind: "ollama_version_checked", detail: verdict.detail });
      if (job.worktree) await resetJobWorktree(job.worktree.path);
      const at = now();
      job.decisions.push({ kind: "resume", at });
      job.events.push({ at, kind: "resumed", detail: job.worktree ? `worktree reset to its last commit; ${job.stage ?? "start"} restarts` : `${job.stage ?? "start"} restarts` });
      this.startJob(job, true);
    } finally {
      this.changing.delete(job.id);
      this.starting.delete(job.id);
    }
    return this.store.load(id);
  }

  /**
   * Stop a running job (FR73): it becomes "stopped" at once (stage and current task kept) and its in-flight
   * step is aborted: its model call ends, and its next save, or a commit it was about to make, throws. Once
   * that step has settled (it is next on the job's chain) the worktree goes back to its last commit, so
   * the current task's uncommitted work is discarded and committed tasks are kept. Resume and throw-away
   * wait for that reset. A stopped job holds the queue until it is resumed or thrown away.
   * @throws {JobError} wrong_state (409); null when there is no such job
   */
  stop(id: string): Job | null {
    const job = this.store.load(id);
    if (!job) return null;
    const refusal = jobActionRefusal(job, "stop");
    if (refusal) throw new JobError(refusal.code, refusal.reason);
    const at = now();
    this.pauseSetupClock(job);
    markStopped(job, at, job.worktree ? `stopped by the owner; the worktree goes back to its last commit (${job.stage ?? "start"})` : `stopped by the owner (${job.stage ?? "start"})`);
    this.save(job);
    this.runs.get(id)?.abort();
    const worktree = job.worktree?.path;
    if (worktree) this.enqueue(id, () => resetJobWorktree(worktree));
    return job;
  }

  /** FR73: true when the job's current run was stopped. */
  private stopped(id: string): boolean {
    return this.runs.get(id)?.signal.aborted ?? false;
  }

  /**
   * A step's git commit, unless the job was stopped (FR73): refused before it starts, and taken back when
   * Stop came while it ran (the stop's reset then discards the changes). Throws in both cases, which ends the step.
   */
  private async commitUnlessStopped(id: string, worktree: string, paths: string[], message: string): Promise<string> {
    if (this.stopped(id)) throw new Error(`job ${id} was stopped; nothing is committed`);
    const sha = await commitPaths(worktree, paths, message);
    if (this.stopped(id)) {
      await undoLastCommit(worktree);
      throw new Error(`job ${id} was stopped; its commit was taken back`);
    }
    return sha;
  }

  /** FR101: a feature-model call waiting for or holding the slot goes first; a job does not go back to running meanwhile. @throws {JobError} feature_call_running (409) */
  private refuseWhileFeatureCall(): void {
    if (this.featureCallsPending > 0) {
      throw new JobError("feature_call_running", "The Mac is busy with a feature's model call — try again when it finishes.");
    }
  }

  private claim(job: Job): void {
    if (this.changing.has(job.id)) {
      throw new JobError("wrong_state", `The job is ${job.state} and is already being resumed or thrown away.`);
    }
    this.changing.add(job.id);
  }

  /** FR70: the owner allows the pending package request; the paused task runs the install and carries on. @throws {JobError} wrong_state (409); null when there is no such job */
  allowPackage(id: string, confirm?: unknown): Job | null {
    return this.answerPackage(id, "allow", confirm);
  }

  /** FR70: the owner refuses the pending package request; the paused task carries on without it. @throws {JobError} wrong_state (409); null when there is no such job */
  refusePackage(id: string, confirm?: unknown): Job | null {
    return this.answerPackage(id, "refuse", confirm);
  }

  private answerPackage(id: string, kind: "allow" | "refuse", confirm?: unknown): Job | null {
    const stored = this.store.load(id);
    if (!stored) return null;
    const waiter = this.packageWaiters.get(id);
    const job = waiter?.job;
    const pending = (job ? job.package_requests[job.package_requests.length - 1] : undefined);
    if (stored.state !== "waiting_for_you" || stored.waiting_for !== "package" || !waiter || !job || !pending || pending.decision) {
      throw new JobError("wrong_state", `The job is ${stored.state}; it is not waiting for a package answer.`);
    }
    this.refuseWhileFeatureCall();
    this.confirmPastReply(confirm);
    const at = now();
    pending.decision = { kind, at };
    job.state = "running";
    job.waiting_for = null;
    job.updated_at = at;
    job.events.push({ at, kind: kind === "allow" ? "package_allowed" : "package_refused", detail: `${pending.registry} ${pending.package}@${pending.version}` });
    this.save(job);
    this.packageWaiters.delete(id);
    waiter.resolve();
    return this.store.load(id);
  }

  /** FR84: the owner allows the pending library-step replacement request; the paused step-definition writing carries on. @throws {JobError} wrong_state (409); null when there is no such job */
  allowLibraryStep(id: string, confirm?: unknown): Job | null {
    return this.answerLibraryStep(id, "allow", confirm);
  }

  /** FR84: the owner refuses the pending library-step replacement request; the model is told and carries on. @throws {JobError} wrong_state (409); null when there is no such job */
  refuseLibraryStep(id: string, confirm?: unknown): Job | null {
    return this.answerLibraryStep(id, "refuse", confirm);
  }

  private answerLibraryStep(id: string, kind: "allow" | "refuse", confirm?: unknown): Job | null {
    const stored = this.store.load(id);
    if (!stored) return null;
    const waiter = this.libraryStepWaiters.get(id);
    const job = waiter?.job;
    const pending = job ? job.library_step_requests[job.library_step_requests.length - 1] : undefined;
    if (stored.state !== "waiting_for_you" || stored.waiting_for !== "library_step" || !waiter || !job || !pending || pending.decision) {
      throw new JobError("wrong_state", `The job is ${stored.state}; it is not waiting for a library-step replacement answer.`);
    }
    this.refuseWhileFeatureCall();
    this.confirmPastReply(confirm);
    const at = now();
    pending.decision = { kind, at };
    job.state = "running";
    job.waiting_for = null;
    job.updated_at = at;
    job.events.push({ at, kind: kind === "allow" ? "library_step_allowed" : "library_step_refused", detail: pending.step });
    this.save(job);
    this.libraryStepWaiters.delete(id);
    waiter.resolve();
    return this.store.load(id);
  }

  /**
   * FR71: the owner answers the question about a task that keeps failing with an option index; the job runs
   * again and the task's next attempt carries the chosen option.
   * @throws {JobError} wrong_state (409) or invalid_request (400); null when there is no such job
   */
  answerTaskQuestion(id: string, choice: unknown, confirm?: unknown): Job | null {
    const stored = this.store.load(id);
    if (!stored) return null;
    const waiter = this.questionWaiters.get(id);
    const job = waiter?.job;
    const pending = job?.task_question;
    if (stored.state !== "waiting_for_you" || stored.waiting_for !== "task_question" || !waiter || !job || !pending || pending.decision) {
      throw new JobError("wrong_state", `The job is ${stored.state}; it is not waiting for an answer to a task question.`);
    }
    if (typeof choice !== "number" || !Number.isInteger(choice) || choice < 0 || choice >= pending.options.length) {
      throw new JobError("invalid_request", `Send { "choice": <option index> } with an index from 0 to ${pending.options.length - 1}.`);
    }
    this.refuseWhileFeatureCall();
    this.confirmPastReply(confirm);
    const at = now();
    const option = pending.options[choice];
    pending.decision = { kind: "chosen", at, choice, option };
    job.state = "running";
    job.waiting_for = null;
    job.updated_at = at;
    job.events.push({ at, kind: "task_question_answered", detail: `task ${pending.task + 1}: ${option}` });
    this.save(job);
    this.questionWaiters.delete(id);
    waiter.resolve(option);
    return this.store.load(id);
  }

  /**
   * FR257 (2): the owner carries a waiting job on without answering: a package request, a library-step replacement request or a task
   * question gets the decision "no_answer" and the paused work resumes. "answers" and "approval" have their own screens.
   * @throws {JobError} wrong_state (409); null when there is no such job
   */
  carryOn(id: string, confirm?: unknown): Job | null {
    const stored = this.store.load(id);
    if (!stored) return null;
    if (stored.state !== "waiting_for_you" || stored.waiting_for === null) {
      throw new JobError("wrong_state", `The job is ${stored.state}; it is not waiting for anything it can carry on without.`);
    }
    const waitingFor: WaitingFor = stored.waiting_for;
    let waiter: { job: Job; resolve: (option: string) => void } | { job: Job; resolve: () => void } | undefined;
    let pending: { decision?: unknown } | undefined | null;
    let release: () => void;
    let setDecision: (at: string) => void;
    switch (waitingFor) {
      case "answers":
      case "approval":
        throw new JobError("wrong_state", "The questions and the plan approval have their own screens; they cannot be carried on without an answer.");
      case "package": {
        const w = this.packageWaiters.get(id);
        const p = w ? w.job.package_requests[w.job.package_requests.length - 1] : undefined;
        waiter = w;
        pending = p;
        setDecision = (at) => {
          p!.decision = { kind: "no_answer", at };
        };
        release = () => {
          this.packageWaiters.delete(id);
          w!.resolve();
        };
        break;
      }
      case "library_step": {
        const w = this.libraryStepWaiters.get(id);
        const p = w ? w.job.library_step_requests[w.job.library_step_requests.length - 1] : undefined;
        waiter = w;
        pending = p;
        setDecision = (at) => {
          p!.decision = { kind: "no_answer", at };
        };
        release = () => {
          this.libraryStepWaiters.delete(id);
          w!.resolve();
        };
        break;
      }
      case "task_question": {
        const w = this.questionWaiters.get(id);
        const p = w?.job.task_question;
        waiter = w;
        pending = p;
        setDecision = (at) => {
          p!.decision = { kind: "no_answer", at };
        };
        release = () => {
          this.questionWaiters.delete(id);
          w!.resolve(NO_ANSWER_OPTION);
        };
        break;
      }
      default: {
        const unhandled: never = waitingFor;
        throw new JobError("wrong_state", `The job is waiting for ${String(unhandled)}, which cannot be carried on without an answer.`);
      }
    }
    if (!waiter || !pending) {
      throw new JobError("wrong_state", "There is no live wait to carry on (for example after a server restart).");
    }
    if (pending.decision) {
      throw new JobError("wrong_state", "That question was already answered.");
    }
    const job = waiter.job;
    this.refuseWhileFeatureCall();
    this.confirmPastReply(confirm);
    const at = now();
    setDecision(at);
    job.state = "running";
    job.waiting_for = null;
    job.updated_at = at;
    job.events.push({ at, kind: "carried_on_without_answer", detail: waitingFor });
    this.save(job);
    release();
    return this.store.load(id);
  }

  /** Resolves when everything queued for the job so far has finished (for tests and shutdown). */
  idle(id: string): Promise<unknown> {
    return this.chains.get(id) ?? Promise.resolve();
  }

  /** @throws {JobError} wrong_state (409); null when there is no such job */
  approve(id: string, confirm?: unknown): Job | null {
    const job = this.store.load(id);
    if (!job) return null;
    const latest = this.awaitingApproval(job);
    if (this.scheduler.wouldStartAdded(this.releasing)) this.confirmPastReply(confirm);
    const at = now();
    // FR131: approving the rewrite while the untestable send-back is open replaces the job's feature checks (the first N scenarios).
    const rewritten = openUntestableSendBack(job) && job.feature && job.feature_checks?.length ? structuredClone(latest.proposal.scenarios.slice(0, job.feature_checks.length)) : null;
    latest.decision = { kind: "approved", at };
    job.approved_scenarios = { proposal: latest.proposal, feature: latest.feature, plain_text: latest.plain_text };
    job.updated_at = at;
    job.events.push({ at, kind: "approved", detail: `proposal ${latest.n}; queued` });
    if (rewritten) {
      job.feature_checks = rewritten;
      job.events.push({ at, kind: "feature_checks_rewritten", detail: `the feature checks were replaced by the approved rewrite in proposal ${latest.n}` });
    }
    this.scheduler.add(job);
    this.save(job);
    if (rewritten && this.featureChecksRewrittenListener) {
      try {
        this.featureChecksRewrittenListener(job, structuredClone(rewritten));
      } catch (error) {
        job.events.push({ at: now(), kind: "feature_checks_rewrite_failed", detail: `the feature's saved checks could not be replaced: ${error instanceof Error ? error.message : String(error)}` });
        this.save(job);
      }
    }
    this.scheduler.kick();
    return this.store.load(id);
  }

  /**
   * Cancel a job that has not started (FR65): clarifying, waiting for the owner, or queued. It is thrown
   * away and never runs. A job that has already run (it has a worktree) cannot be cancelled this way.
   * @throws {JobError} wrong_state (409); null when there is no such job
   */
  cancel(id: string): Job | null {
    const job = this.store.load(id);
    if (!job) return null;
    if (!["clarifying", "waiting_for_you", "queued"].includes(job.state) || job.worktree) {
      throw new JobError("wrong_state", `The job is ${job.state}; only a job that has not started can be cancelled.`);
    }
    const at = now();
    job.events.push({ at, kind: "cancelled", detail: `cancelled while ${job.state}` });
    job.state = "thrown_away";
    job.stage = null;
    job.waiting_for = null;
    job.updated_at = at;
    this.save(job);
    return job;
  }

  /**
   * Delete a job (FR96): allowed for a job that has not started (clarifying, waiting_for_you, queued) and for one that has
   * ended or stopped (stuck, stopped, thrown_away, not_agreed). A not-started job means one without a worktree; it is
   * cancelled first (FR65), so it never runs. A started job paused waiting for the owner, or queued for a send-back round,
   * has a worktree and is refused. A stopped job, or a stuck one with a worktree, is thrown away first (FR72: worktree and
   * branch removed, FR6's reply confirmation via `confirmReply`). Then the record gains `deleted_at` and nothing else; it
   * stays on disk.
   * @throws {JobError} wrong_state (409): running, ready_for_sign_off, approved, interrupted, a started job that is paused or queued, or already deleted; null when there is no such job
   * @throws {ReplyInProgressError} FR6: releasing a stopped job would start a queued job during a chat reply
   */
  async delete(id: string, confirmReply?: unknown): Promise<Job | null> {
    const first = this.store.load(id);
    if (!first) return null;
    const refusal = jobActionRefusal(first, "delete");
    if (refusal) throw new JobError(refusal.code, refusal.reason);
    if (first.state === "clarifying" || first.state === "waiting_for_you" || first.state === "queued") {
      this.cancel(id);
    } else if (first.state === "stopped" || (first.state === "stuck" && first.worktree)) {
      await this.throwAway(id, true, confirmReply);
    }
    const job = this.store.load(id);
    if (!job) return null;
    job.deleted_at = now();
    this.save(job);
    return job;
  }

  /**
   * "Delete all dead jobs" (FR96): deletes, through {@link delete}, every not-yet-deleted job that is stuck, stopped, thrown_away
   * or not_agreed, only those of `project` when it is not null. Feature jobs (a job with `feature` set) are never deleted by it
   * (FR110); they stay in their feature's record. Done one at a time, stopped jobs last (they release the queue).
   * A job that changed state meanwhile (delete refused it) is skipped and not counted. A ReplyInProgressError propagates;
   * the jobs already deleted stay deleted.
   * @throws {ReplyInProgressError} FR6: releasing a stopped job would start a queued job during a chat reply
   */
  async deleteDead(project: string | null, confirmReply?: unknown): Promise<{ deleted: number; ids: string[] }> {
    const dead = ["stuck", "stopped", "thrown_away", "not_agreed"];
    const found = this.store
      .list()
      .filter((j) => !j.deleted_at && !j.feature && dead.includes(j.state) && (project === null || j.project === project));
    const ordered = [...found.filter((j) => j.state !== "stopped"), ...found.filter((j) => j.state === "stopped")];
    const ids: string[] = [];
    for (const { id } of ordered) {
      try {
        if (await this.delete(id, confirmReply)) ids.push(id);
      } catch (error) {
        if (!(error instanceof JobError)) throw error;
      }
    }
    return { deleted: ids.length, ids };
  }

  /** FR228 (1): why queued job `id` has not started (what holds the queue), or null. Computed now, never stored. */
  waitingToStartBecause(id: string): string | null {
    return this.scheduler.waitingBecause(id);
  }

  /** The queue mode in force (FR62(a)). */
  get queueMode(): QueueMode {
    return this.scheduler.mode;
  }

  /** "Run queue" (FR62(a)): the started job's id (null if one is already running or none is queued) and the ids still queued. */
  runQueue(confirm?: unknown): { started: string | null; queued: string[] } {
    if (this.scheduler.wouldStartOnRun(this.releasing)) this.confirmPastReply(confirm);
    const started = this.scheduler.runQueue();
    return { started, queued: this.scheduler.queued().map((j) => j.id) };
  }

  /**
   * Called by the scheduler only. Without a version gate (and with a usable job model config) the job starts at once.
   * With one (FR77), or with an unusable job model config, the job stays
   * "queued", holding the queue, until the Ollama version verdict: then it starts, or it is refused (stuck, with
   * the reason as its stuck view) and the scheduler moves on. No model call for the job is made before the verdict.
   * The verdict runs on the job's chain, so a background step of the job never overlaps it.
   */
  private beginJob(job: Job): void {
    // FR77: an unusable job model config refuses the job through the same verdict path (no version check is run).
    // FR82: a given config (the review model is checked at every start) goes through the verdict too.
    if (!this.versionGate && this.models.configRefusal === undefined && !this.models.config) {
      this.startJob(job);
      return;
    }
    this.gating = job.id;
    this.enqueue(job.id, () => this.startAfterVerdict(job.id));
  }

  private async startAfterVerdict(id: string): Promise<void> {
    let verdict: StartVerdict;
    try {
      verdict = await this.verdictToStart();
    } finally {
      this.gating = null;
    }
    const job = this.store.load(id);
    // A job cancelled meanwhile is not started; the queue moves on.
    if (job?.state === "queued") {
      if (verdict.ok) {
        if (verdict.detail) job.events.push({ at: now(), kind: "ollama_version_checked", detail: verdict.detail });
        this.startJob(job);
        return;
      }
      const at = now();
      job.state = "stuck";
      job.stage = null;
      job.current_task = null;
      job.waiting_for = null;
      job.updated_at = at;
      job.stuck = { reason: verdict.reason, failing_check: null, output: "", steps_tried: [] };
      job.events.push({ at, kind: "start_refused", detail: verdict.reason });
      this.save(job);
    }
    this.scheduler.kick();
  }

  /**
   * FR82: why a job may not start for want of a review model, or undefined. With a job model config given, the config
   * must name a review model (there is no default) and Ollama must have it installed. No config given: nothing to check.
   */
  private async reviewModelRefusal(): Promise<string | undefined> {
    const config = this.models.config;
    if (!config) return undefined;
    if (!config.reviewModel) {
      return 'The job model config names no review model; add "review_model" (an installed Ollama model) to it. Jobs are refused until it does.';
    }
    if (!this.models.installedModels) return undefined;
    let installed: string[];
    try {
      installed = await this.models.installedModels();
    } catch (error) {
      return `The installed Ollama models could not be listed (${error instanceof Error ? error.message : String(error)}), so the review model ${config.reviewModel} cannot be checked; jobs are refused.`;
    }
    return installed.includes(config.reviewModel)
      ? undefined
      : `The review model ${config.reviewModel} is not installed in Ollama; pull it or name another "review_model" in the job model config. Jobs are refused until then.`;
  }

  /**
   * FR77: whether a job may start: never with an unusable job model config (its reason); otherwise on the installed
   * Ollama (always, without a version gate). Never throws.
   */
  private async verdictToStart(): Promise<StartVerdict> {
    if (this.models.configRefusal !== undefined) return { ok: false, reason: this.models.configRefusal };
    // FR228 (2): a check that never answers must not hold the queue forever; past the limit the job is refused.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timedOut = new Promise<StartVerdict>((resolve) => {
      timer = setTimeout(
        () => resolve({ ok: false, reason: "The start check did not answer within 2 minutes; the job was refused." }),
        this.limits.startCheckLimitMs ?? START_CHECK_LIMIT_MS
      );
    });
    const check = (async (): Promise<StartVerdict> => {
      try {
        const review = await this.reviewModelRefusal();
        if (review) return { ok: false, reason: review };
        if (!this.versionGate) return { ok: true };
        return await this.versionGate.verdict();
      } catch (error) {
        return { ok: false, reason: `The Ollama version check failed: ${error instanceof Error ? error.message : String(error)}; jobs are refused.` };
      }
    })();
    try {
      return await Promise.race([check, timedOut]);
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * The job becomes "running" now and runs its pipeline in the background —
   * worktree and red gate (stage "checking") for a newly approved job, planning onwards for a sent-back one.
   * When it leaves "running" the scheduler is asked for the next job.
   *
   * Also called by `resume` (FR75) for an interrupted job, which carries on from where it stopped: before
   * the checks were frozen, the stage restarts from its beginning (re-using a worktree that already
   * exists); during tasks, the interrupted task (`current_task`) restarts and earlier, committed tasks are
   * skipped; during the final checks, those run again. Planning restarts with a new plan.
   */
  private startJob(job: Job, resumed = false): void {
    const fresh = !job.frozen_checks;
    let step: () => Promise<void>;
    // FR67 (amended 2026-10-23): checks unfrozen after a locked-check send-back mean the rewrite was under way; it restarts as a rewrite.
    const rewriting = fresh && resumed && job.worktree !== null && (job.locked_check_send_backs?.length ?? 0) > 0;
    if (fresh) {
      job.stage = "checking";
      job.current_task = null;
      // FR87: setup work goes on (it was paused while the job waited for approval, was queued, stopped or interrupted). A rewrite is not setup.
      if (!rewriting) this.resumeSetupClock(job.id);
      step = rewriting ? () => this.resumeRewrite(job.id) : resumed && job.worktree ? () => this.writeAndProveChecks(job.id) : () => this.createWorktree(job.id);
    } else if (resumed && job.plan && (job.stage === "working" || job.stage === "tasks_checked" || job.stage === "final_checks")) {
      const from = job.stage === "working" ? (job.current_task ?? 0) : job.plan.tasks.length;
      step = () => this.runJob(job.id, from);
    } else {
      job.stage = "planning";
      job.current_task = null;
      step = () => this.runJob(job.id);
    }
    job.state = "running";
    job.waiting_for = null;
    job.updated_at = now();
    // FR73: this run's abort controller, for Stop.
    this.runs.set(job.id, new AbortController());
    // Not `save`: this is the one write that may move an interrupted or stopped job (on disk) back to "running".
    this.store.save(job);
    this.enqueue(job.id, async () => {
      let failure: string | null = null;
      try {
        await step();
      } catch (error) {
        failure = error instanceof Error ? error.message : String(error);
      } finally {
        const after = this.store.load(job.id);
        if (after?.state === "running") {
          // Never leave a job "running" with nothing behind it: that would hold the queue forever.
          const doneAt = now();
          markStuck(after, doneAt, failure ? `The job failed: ${failure}` : "The job stopped before it finished.");
          after.updated_at = doneAt;
          this.save(after);
        }
        this.scheduler.kick();
      }
    });
  }

  /** @throws {JobError} wrong_state (409) or invalid_note (400); null when there is no such job */
  reject(id: string, note: unknown): Job | null {
    const job = this.store.load(id);
    if (!job) return null;
    const latest = this.awaitingApproval(job);
    if (typeof note !== "string" || note.trim() === "") {
      throw new JobError("invalid_note", "Say what to change: the note must not be empty.");
    }
    const at = now();
    latest.decision = { kind: "rejected", at, note: note.trim() };
    job.updated_at = at;
    job.waiting_for = null;
    job.events.push({ at, kind: "rejected", detail: note.trim() });
    if (job.proposals.filter((p) => p.decision?.kind === "rejected").length >= MAX_REJECTIONS) {
      job.state = "not_agreed";
      job.events.push({ at, kind: "not_agreed", detail: `${MAX_REJECTIONS} proposals were rejected.` });
      // FR87: setup ends here.
      this.pauseSetupClock(job);
      this.save(job);
    } else {
      job.state = "clarifying";
      this.save(job);
      this.resumeSetupClock(job.id);
      this.enqueue(job.id, () => this.proposeScenarios(job.id));
    }
    return job;
  }

  /** Background step after approval: the job's own worktree and branch (FR67), then the checks. */
  private async createWorktree(id: string): Promise<void> {
    const job = this.store.load(id);
    if (!job) return;
    const stuck = (detail: string) => {
      const at = now();
      // FR87: setup ends here.
      this.pauseSetupClock(job);
      markStuck(job, at, detail);
      job.waiting_for = null;
      job.updated_at = at;
      this.save(job);
    };
    const project = this.resolveProject(job.project);
    const language = project?.language;
    if (!project || (language !== "typescript" && language !== "python")) {
      stuck(`Project "${job.project}" can no longer be found.`);
      return;
    }
    try {
      job.worktree = await createJobWorktree(project.folder, language, id, this.worktreesDir, job.feature?.branch);
    } catch (error) {
      stuck(`Could not create the job's worktree: ${error instanceof Error ? error.message : String(error)}`);
      return;
    }
    const at = now();
    job.updated_at = at;
    job.events.push({ at, kind: "worktree_created", detail: `${job.worktree.branch} at ${job.worktree.base_commit}` });
    this.save(job);
    await this.writeAndProveChecks(id);
  }

  /**
   * Write the approved feature into the worktree, get step definitions from the model, prove them with the red gate, freeze the checks.
   * With `rewrite` (FR67, amended 2026-10-23) the locked step definitions are being rewritten: the writer is told why, a reply writing a
   * .feature file is refused, a mislabel streak is an ordinary failure, setup time is not counted, and once frozen it returns instead of planning.
   */
  private async writeAndProveChecks(id: string, rewrite?: StepDefinitionRewrite): Promise<void> {
    const first = this.store.load(id);
    if (!first?.worktree || !first.approved_scenarios) return;
    const worktree = first.worktree.path;
    const language = this.resolveProject(first.project)?.language ?? "";
    const stuck = (job: Job, detail: string) => {
      const at = now();
      // FR87: setup ends here.
      this.pauseSetupClock(job);
      markStuck(job, at, detail);
      job.waiting_for = null;
      job.updated_at = at;
      this.save(job);
    };
    if (language !== "typescript" && language !== "python") {
      stuck(first, `Project "${first.project}" can no longer be found.`);
      return;
    }
    // M63zzj (FR156 part 2): before the step definitions are first requested (not in a rewrite), a new scenario that only runs a project
    // command that already passes is settled by code. A send-back ends this stage.
    if (!rewrite && (await this.settleScenariosByCommand(first, worktree, language))) return;
    const featurePath = `features/job-${id}.feature`;
    try {
      mkdirSync(join(worktree, "features"), { recursive: true });
      writeFileSync(join(worktree, featurePath), first.approved_scenarios.feature);
    } catch (error) {
      stuck(first, `Could not write the feature file: ${error instanceof Error ? error.message : String(error)}`);
      return;
    }
    if (rewrite) {
      const changed = [...rewrite.featureHashes].filter(([path, hash]) => !existsSync(join(worktree, path)) || sha256Of(join(worktree, path)) !== hash).map(([path]) => path);
      if (changed.length > 0) {
        stuck(first, `The approved feature files are not as they were frozen (${changed.join(", ")}), so the step definitions cannot be rewritten.`);
        return;
      }
    }
    first.events.push({ at: now(), kind: "feature_written", detail: featurePath });
    this.save(first);
    // FR163 (4): a menu job writes no step code; the fixed menu step file goes in and the red gate runs straight away.
    if (!rewrite && this.isMenuJob(first)) {
      await this.writeAndProveMenuChecks(id, worktree, language, featurePath);
      return;
    }

    // Step files present before the first attempt: only these are refused; every retry starts from this state.
    const preJob = new Set(stepFilesOnDisk(worktree));
    let stepLibrary = readStepLibraryFiles(worktree, language, preJob);
    // M51e: behave matches a step only under its own keyword, so the Python comparison is on (keyword, pattern) pairs.
    let stepLibraryKeyed = language === "python" ? readStepLibraryDefinitions(worktree, language, preJob) : undefined;
    // FR84: the library files as they were, and the replacements the owner allowed (kept for the rest of this stage).
    const libraryAtStart = snapshotStepFiles(worktree, preJob);
    const applied: AppliedReplacement[] = [];
    // FR67 (amended 2026-10-24): a rewrite after a locked-check send-back re-applies the replacements the owner already allowed in this job.
    // They are not asked again and are not new requests, so they do not count toward the 2 per job.
    if (rewrite) {
      for (const r of allowedLibraryRequests(first)) {
        const failed = this.applyLibraryReplacement(first, worktree, r, applied);
        first.events.push(
          failed === null
            ? { at: now(), kind: "library_step_reapplied", detail: `${r.step} in ${r.where}` }
            : { at: now(), kind: "library_step_reapply_failed", detail: `${r.step}: ${failed}` }
        );
      }
      if (applied.length > 0) {
        this.save(first);
        stepLibrary = readStepLibraryFiles(worktree, language, preJob);
        stepLibraryKeyed = language === "python" ? readStepLibraryDefinitions(worktree, language, preJob) : undefined;
      }
    }
    let previous: string | null = null;
    let previousReply: string | null = null;
    const commands = this.resolveProject(first.project)?.commands ?? (language === "python" ? PYTHON_COMMANDS : TYPESCRIPT_COMMANDS);
    // Which check failed last, for the stuck record (FR71).
    let lastFailure: { failing_check: "red_gate" | "step_file_checks" | "step_definition_review"; name: string } = { failing_check: "red_gate", name: "red gate" };
    // M51a/FR71: one short line per attempt, for the stuck view.
    const stepsTried: string[] = [];
    // FR67 (amended 2026-10-20): the mislabel signs of the last red-gate run, keyed "<sign> <scenario>". A red-gate run is an
    // attempt in which the red gate actually ran. An attempt that failed earlier in the chain (an unusable reply, FR79's lint and
    // typecheck, the frozen-file or step matching check, FR78 (B)'s review, the replacement assertion lint, or a gate that could
    // not run) is not a red-gate run: it neither breaks nor extends a streak. A red-gate run without a given sign ends its streak.
    let lastSigns = new Set<string>();
    // M63zzi (FR155 part 2): the non-crash given_when_errors of the last red-gate run, keyed by step and error. Same rules as lastSigns:
    // an attempt that did not reach the red gate neither breaks nor extends a streak; a red-gate run without one ends it.
    let lastGivenErrors = new Set<string>();
    // M63zzl (FR158 part 3): the last attempt's lint or typecheck failure (check, output, the post-tidy content of each file it wrote);
    // null unless the previous attempt that reached the checks failed them, so the rule only applies to back-to-back failures.
    let lastCheckFailure: { check: string; output: string; contents: Map<string, string> } | null = null;
    for (let attempt = 1; attempt <= MAX_STEP_DEFINITION_ATTEMPTS; attempt++) {
      const job = this.store.load(id);
      if (!job) return;
      if (attempt > 1) removeStepFilesExcept(worktree, preJob);
      // M63zzl (FR158 part 3): only the attempt directly before this one counts; an attempt that does not reach the checks clears it.
      const priorCheckFailure = lastCheckFailure;
      lastCheckFailure = null;
      // Set when this attempt's red-gate run repeats a mislabel sign of the last red-gate run for the same scenario.
      let mislabelled: { signs: Array<{ scenario: string; sign: MislabelSign }>; output: string; lastRun?: boolean } | null = null;
      // Set when this attempt's red-gate run failed a Given/When the same way as the last red-gate run (M63zzi).
      let repeatedGiven: { step: string; error: string } | null = null;
      await this.ensureJobModel(id);
      let startedAt = Date.now();
      let outcome: "ok" | "invalid" | "error" = "error";
      let detail: string | undefined;
      let files: StepFile[] | null = null;
      let removedRedefinitions: Array<{ pattern: string; where: string }> = [];
      let removedUnusedImports: Array<{ path: string; name: string }> = [];
      let outlineRepairs: OutlineRepair[] = [];
      let importCorrections: ImportCorrection[] = [];
      let worldValueCorrections: WorldValueCorrection[] = [];
      let replyText: string | null = null;
      let sink: ReplySink = { content: "", thinkingChars: 0 };
      // FR87: set when the setup time limit was passed by the time a step-definition call returned.
      let setupOver = false;
      try {
        // FR84: the model may instead ask to replace a library step; the owner's answer is told to it within this same attempt.
        let askPrevious = previous;
        let askPreviousReply = previousReply;
        let requestReplies = 0;
        for (;;) {
          if (!rewrite && this.setupLimitPassed(job, SETUP_STAGE.stepDefinitions)) return;
          const request = stepDefinitionsRequest(job, language, worktree, featurePath, askPrevious, { model: this.jobModelName, numCtx: this.jobNumCtx }, preJob, askPreviousReply);
          if (rewrite) request.messages[1] = { ...request.messages[1], content: `${request.messages[1].content}\n\n${rewriteSection(rewrite)}` };
          const content = await this.chatLogged(request, "step_definitions", attempt, this.signalFor(id), sink, { jobId: id });
          replyText = content;
          if (!rewrite && this.setupTimeUsedUp(job)) {
            setupOver = true;
            outcome = "ok";
            break;
          }
          let parsed: unknown;
          try {
            parsed = JSON.parse(content);
          } catch {
            parsed = undefined;
          }
          // FR67 (amended 2026-10-23): a rewrite may not touch the approved feature files.
          const featureWrites = rewrite ? featureWritesIn(parsed) : [];
          if (featureWrites.length > 0) {
            outcome = "invalid";
            detail = `A rewrite may not write or change a .feature file (${featureWrites.join(", ")}): the approved feature files stay exactly as approved. Reply with step-definition files only.`;
            break;
          }
          if (isLibraryStepRequest(parsed)) {
            if (++requestReplies > MAX_LIBRARY_STEP_REPLIES_PER_ATTEMPT) {
              outcome = "invalid";
              detail = LIBRARY_STEP_ATTEMPT_CAP_MESSAGE;
              break;
            }
            const asked = validateLibraryStepRequest(parsed, { language, worktree, preJob, steps: job.approved_scenarios?.plain_text.steps ?? [] });
            if (!asked.ok && asked.malformed) {
              outcome = "invalid";
              detail = asked.error;
              break;
            }
            // The request reply is one more model call of this attempt.
            const askedAt = now();
            job.model_calls.push({ at: askedAt, step: "step_definitions", model: this.jobModelName, duration_ms: Date.now() - startedAt, outcome: "ok", ...requestRecord(sink), ...replyRecord(sink.content, sink.thinkingChars) });
            job.updated_at = askedAt;
            if (!asked.ok) {
              // FR84 (amended 2026-10-24): a step no approved scenario uses, or one with no library definition, is refused by code with
              // the true reason. The worker carries on within this attempt (no FR67 attempt used); it is not an owner request and does
              // not count toward the 2 per job, so it is recorded in library_step_refusals.
              const body = (parsed as { replace_library_step?: { step?: unknown; reason?: unknown } }).replace_library_step;
              const text = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
              job.library_step_refusals.push({
                n: job.library_step_refusals.length + 1,
                at: askedAt,
                attempt,
                kind: asked.unused ? "unused_step" : "no_library_definition",
                step: text(body?.step),
                reason: text(body?.reason),
                refusal: asked.error,
              });
              job.events.push({ at: askedAt, kind: "library_step_refused_by_code", detail: `${text(body?.step)}: ${asked.error}` });
              this.save(job);
              askPrevious = asked.error;
              askPreviousReply = content;
              startedAt = Date.now();
              sink = { content: "", thinkingChars: 0 };
              continue;
            }
            // Requests that reached the owner count toward the 2 (an allowed one whose old definition was not found also reached the
            // owner); per-job cap refusals do not. Code refusals are in library_step_refusals.
            const sent = job.library_step_requests.filter((r) => r.decision?.kind !== "refused_by_code" || r.decision.reason !== LIBRARY_STEP_CAP_MESSAGE).length;
            if (sent < MAX_LIBRARY_STEP_REQUESTS_PER_JOB) {
              const waitStart = (this.limits.clock ?? Date.now)();
              const answered = await this.waitForLibraryStepAnswer(job, attempt, asked.request);
              if (rewrite) rewrite.pausedMs += (this.limits.clock ?? Date.now)() - waitStart;
              else this.resumeSetupClock(id);
              const kept = answered.decision?.kind === "allow" ? this.applyLibraryReplacement(job, worktree, asked.request, applied) : null;
              if (kept !== null) {
                // The old definition could not be found to replace: the job never silently diverges from what the owner allowed.
                answered.decision = { kind: "refused_by_code", at: now(), reason: kept };
                job.events.push({ at: now(), kind: "library_step_refused_by_code", detail: `${asked.request.step}: ${kept}` });
                this.save(job);
              } else if (answered.decision?.kind === "allow") {
                stepLibrary = readStepLibraryFiles(worktree, language, preJob);
                stepLibraryKeyed = language === "python" ? readStepLibraryDefinitions(worktree, language, preJob) : undefined;
              }
              askPrevious =
                answered.decision?.kind === "allow"
                  ? `The owner allowed replacing the library step "${asked.request.step}". Its replacement is now in ${asked.request.where} in place of the old definition; do not define that step again in your files. Reply with your step files.`
                  : kept !== null
                    ? `The library step "${asked.request.step}" could not be replaced: ${kept} Keep the library definition and reply with your step files without replacing it.`
                    : answered.decision?.kind === "no_answer"
                      ? `The owner gave no answer about replacing the library step "${asked.request.step}", so it was not replaced. Keep the library definition and reply with your step files without replacing it.`
                      : `The owner refused replacing the library step "${asked.request.step}". Keep the library definition and reply with your step files without replacing it.`;
            } else {
              const entry: LibraryStepRequest = {
                n: job.library_step_requests.length + 1,
                at: askedAt,
                attempt,
                ...asked.request,
                decision: { kind: "refused_by_code", at: askedAt, reason: LIBRARY_STEP_CAP_MESSAGE },
              };
              job.library_step_requests.push(entry);
              job.events.push({ at: askedAt, kind: "library_step_refused_by_code", detail: `${asked.request.step}: ${LIBRARY_STEP_CAP_MESSAGE}` });
              this.save(job);
              askPrevious = LIBRARY_STEP_CAP_MESSAGE;
            }
            askPreviousReply = content;
            startedAt = Date.now();
            sink = { content: "", thinkingChars: 0 };
            continue;
          }
          const checked = validateStepFiles(parsed, language, preJob, stepLibrary, stepLibraryKeyed);
          if ("files" in checked) {
            // M63zzf (FR152): the files written and checked are the skeleton-corrected ones; the reply as stored stays the model's.
            const repaired = repairNewStepSkeletons(job, language, worktree, preJob, checked.files);
            files = repaired.files;
            outlineRepairs = repaired.repairs;
            // M63zzh (FR154): TypeScript import mistakes are corrected too; Python files are left alone.
            if (language === "typescript") {
              const imports = correctStepFileImports(repaired.files);
              files = imports.files;
              importCorrections = imports.corrections;
              // M63zzi (FR155): this.projectRoot / this.parameters?.paths?.[0] that nothing sets become process.cwd().
              const world = correctStepFileWorldValues(files, [...libraryAtStart].map(([path, text]) => ({ path, text })));
              files = world.files;
              worldValueCorrections = world.corrections;
            }
            removedRedefinitions = checked.removed ?? [];
            removedUnusedImports = checked.unusedImports ?? [];
            outcome = "ok";
          } else {
            outcome = "invalid";
            detail = checked.error;
          }
          break;
        }
      } catch (error) {
        detail = error instanceof Error ? error.message : String(error);
      }
      let at = now();
      job.model_calls.push({
        at,
        step: "step_definitions",
        model: this.jobModelName,
        duration_ms: Date.now() - startedAt,
        outcome,
        ...requestRecord(sink), ...replyRecord(sink.content, sink.thinkingChars),
        ...(detail === undefined ? {} : { detail }),
      });
      job.updated_at = at;
      if (!rewrite && setupOver && this.setupLimitPassed(job, SETUP_STAGE.stepDefinitions)) return;
      // M51d: a redefinition of a library step is removed from the reply; say which ones.
      for (const r of removedRedefinitions) {
        job.events.push({ at, kind: "step_definitions_redefinitions_removed", detail: `attempt ${attempt}: removed "${r.pattern}" (already defined in ${r.where})` });
      }
      // M51k: an unused Python import is removed from the reply; say which ones.
      for (const r of removedUnusedImports) {
        job.events.push({ at, kind: "step_definitions_unused_imports_removed", detail: `attempt ${attempt}: removed unused import "${r.name}" from ${r.path}` });
      }
      for (const r of outlineRepairs) {
        job.events.push({ at, kind: "step_definitions_outline_repairs", detail: `attempt ${attempt}: ${r.file}: ${r.kind} "${r.step}"` });
      }
      for (const c of importCorrections) {
        job.events.push({ at, kind: "step_definitions_import_corrections", detail: `attempt ${attempt}: ${c.file}: ${c.kind} (${c.detail})` });
      }
      for (const c of worldValueCorrections) {
        job.events.push({ at, kind: "step_definitions_world_value_corrections", detail: `attempt ${attempt}: ${c.file}: ${c.kind} (${c.detail})` });
      }
      previousReply = replyText;
      let passed = false;
      if (files) {
        const written: string[] = [];
        try {
          for (const f of files) {
            mkdirSync(dirname(join(worktree, f.path)), { recursive: true });
            writeFileSync(join(worktree, f.path), f.content);
            written.push(f.path);
          }
          // FR79: safe fixes, then lint and typecheck, on just these files; the red gate then proves the fixed files. FR78 (B): then a fresh-context review of the step definitions, before the red gate.
          const replacedFiles = [...new Set(applied.map((a) => a.where))];
          const runChecks = () => tidyAndCheckStepFiles({ folder: worktree, language, commands, stepFiles: written, ...(replacedFiles.length > 0 ? { checkOnlyFiles: replacedFiles } : {}) });
          let tidy = await runChecks();
          at = now();
          // M63zzl (FR158 part 3): a file that passed the previous attempt's check, was changed by this answer and is now named in the
          // same check's errors is put back to the previous version; the checks run once more and the attempt is judged on that run.
          if (!tidy.ok && priorCheckFailure && priorCheckFailure.check === tidy.check) {
            const prior = priorCheckFailure;
            const failedOutput = tidy.output;
            const putBack = written.filter((p) => {
              const was = prior.contents.get(p);
              return was !== undefined && !prior.output.includes(p) && failedOutput.includes(p) && readFileSync(join(worktree, p), "utf8") !== was;
            });
            if (putBack.length > 0) {
              for (const p of putBack) {
                writeFileSync(join(worktree, p), prior.contents.get(p) as string);
                job.events.push({ at, kind: "step_file_kept_previous", detail: `attempt ${attempt}: kept the previous version of ${p} (it passed the ${prior.check} and this answer broke it)` });
              }
              tidy = await runChecks();
              at = now();
            }
          }
          lastCheckFailure = tidy.ok
            ? null
            : { check: tidy.check, output: tidy.output, contents: new Map(written.map((p) => [p, readFileSync(join(worktree, p), "utf8")] as const)) };
          if (!tidy.ok) {
            const firstLine = tidy.output.split("\n")[0];
            // M63zzc (FR149 (2)): a quoted-value hint goes before the raw output when the named line is such a step call.
            previous = stepFileChecksReason(
              tidy.check,
              tidy.output,
              written.map((p) => ({ path: p, text: readFileSync(join(worktree, p), "utf8") })),
              (job.approved_scenarios?.plain_text.steps ?? []).map((s) => s.text),
              language
            );
            lastFailure = { failing_check: "step_file_checks", name: tidy.check };
            stepsTried.push(`attempt ${attempt}: ${tidy.check} failed - ${firstLine}`);
            job.events.push({ at, kind: "step_file_checks", detail: `attempt ${attempt}: failed (${tidy.check})\n${tidy.output}` });
          } else {
            job.events.push({
              at,
              kind: "step_file_checks",
              detail: `attempt ${attempt}: passed${tidy.fixed.length > 0 ? `; safe fixes changed ${tidy.fixed.join(", ")}` : ""}${tidy.resolved.map((r) => `; safe fixes resolved ${r.rule} in ${r.file}`).join("")}`,
            });
            // FR84 / FR67: a library step file may change only by an allowed replacement; anything else fails the attempt.
            const allowedContent = new Map(applied.map((a) => [a.where, a.expected] as const));
            const frozen = frozenStepFileChanges(worktree, libraryAtStart, allowedContent);
            if (frozen.length > 0) {
              previous = frozen
                .map((p) => `Frozen-file change: ${p} is a library step file and was changed. Library step files may not be changed; to replace a library step, ask with replace_library_step.`)
                .join(" ");
              for (const p of frozen) {
                const content = allowedContent.get(p) ?? libraryAtStart.get(p);
                if (content !== undefined) writeFileSync(join(worktree, p), content);
              }
              lastFailure = { failing_check: "step_file_checks", name: "frozen-file check" };
              stepsTried.push(`attempt ${attempt}: frozen-file check failed - ${frozen[0]} was changed`);
              job.events.push({ at, kind: "step_files_frozen_change", detail: `attempt ${attempt}: ${frozen.join(", ")}` });
            } else {
            // M51za: every new feature step must be matched by a written definition before the review and the red gate; feedback only.
            const match = unmatchedNewSteps(job, language, worktree, preJob, written.map((p) => readFileSync(join(worktree, p), "utf8")));
            // M51zzd: a TypeScript step function with more parameters than its expression supplies can never pass; feedback only.
            const paramProblems =
              match.unmatched.length > 0
                ? []
                : stepParameterProblems(written.map((p) => readFileSync(join(worktree, p), "utf8")), language, readFeatureTexts(join(worktree, "features")), written);
            // M51zzt (FR88): the known-trap check, after the checks above and before the review and the red gate; feedback only.
            const traps =
              match.unmatched.length > 0 || paramProblems.length > 0
                ? []
                : findStepTraps({
                    language,
                    files: written.map((p) => ({ path: p, text: readFileSync(join(worktree, p), "utf8") })),
                    featureTexts: existsSync(join(worktree, featurePath)) ? [readFileSync(join(worktree, featurePath), "utf8")] : [],
                    environmentText: existsSync(join(worktree, "features", "environment.py")) ? readFileSync(join(worktree, "features", "environment.py"), "utf8") : "",
                    libraryFiles: [...libraryAtStart].map(([path, text]) => ({ path, text })),
                  });
            if (match.unmatched.length > 0) {
              previous = unmatchedStepsReason(match);
              lastFailure = { failing_check: "red_gate", name: "step matching check" };
              stepsTried.push(`attempt ${attempt}: step matching check failed - no definition matches ${match.unmatched[0]}`);
              job.events.push({ at, kind: "step_match_check", detail: `attempt ${attempt}: failed\n${previous}` });
            } else if (paramProblems.length > 0) {
              previous = stepParameterReason(paramProblems);
              lastFailure = { failing_check: "red_gate", name: "step parameter check" };
              stepsTried.push(`attempt ${attempt}: step parameter check failed - ${paramProblems[0].keyword}("${paramProblems[0].pattern}") declares ${paramProblems[0].declared} parameter(s), its expression supplies ${paramProblems[0].supplied}`);
              job.events.push({ at, kind: "step_parameter_check", detail: `attempt ${attempt}: failed\n${previous}` });
            } else if (traps.length > 0) {
              previous = stepTrapReason(traps);
              lastFailure = { failing_check: "red_gate", name: "known-trap check" };
              stepsTried.push(`attempt ${attempt}: known-trap check failed - trap (${traps[0].trap}) in ${traps[0].file}: ${traps[0].step}`);
              job.events.push({ at, kind: "step_trap_check", detail: `attempt ${attempt}: failed\n${previous}` });
            } else {
            let reviewFailure: string | null = null;
            if (this.models.stepDefinitionReview !== false) {
              this.save(job);
              const review = await this.reviewStepDefinitions(id, language, worktree, featurePath, written, attempt, applied);
              if (review === null) return;
              // Carry on with the job as saved by the review (its model calls and events).
              const fresh = this.store.load(id);
              if (!fresh || fresh.state === "thrown_away") return;
              Object.assign(job, fresh);
              at = now();
              if (!review.passed) reviewFailure = review.reasons.map((r) => `- ${r.step}: ${r.reason}`).join("\n");
            }
            if (reviewFailure !== null) {
              previous = `A reviewer read your step definitions and sent them back. Fix every point and answer again:\n${reviewFailure}`;
              lastFailure = { failing_check: "step_definition_review", name: "step-definition review" };
              stepsTried.push(`attempt ${attempt}: step-definition review failed - ${reviewFailure.split("\n")[0].replace(/^- /, "")}`);
            } else {
            // FR67: a replacement counts as new code, so its Then steps need an assertion too (the gate itself lints only the new files).
            const noAssertion = await this.replacementsWithoutAssertion(applied, language, worktree);
            const gate = noAssertion.length > 0
              ? { ok: false as const, failures: noAssertion, output: "" }
              : await runRedGate({
                  folder: worktree,
                  language,
                  featureFiles: [featurePath],
                  stepFiles: written,
                  ...(applied.length > 0 ? { existing: existingScenarioInput(worktree, language, featurePath, applied) } : {}),
                });
            at = now();
            if (gate.ok) {
              passed = true;
              job.events.push({ at, kind: "red_gate", detail: `attempt ${attempt}: passed` });
            } else {
              previous = formatFailures(gate.failures, gate.output, 4000);
              // M63zz (FR146 (2), (4)): name the steps the gate found undefined, and hint at a copied slash; appended after the truncation.
              const undefinedSteps = [
                ...new Set(
                  gate.failures
                    .filter((f) => f.step && (f.kind === "undefined" || (f.kind === "dry_run" && /undefined/i.test(f.detail))))
                    .map((f) => f.step as string)
                ),
              ];
              if (undefinedSteps.length > 0) {
                previous += `\nUnmatched feature steps:\n${undefinedSteps.map((u) => `- ${u}`).join("\n")}`;
                if (writtenSlashOnly(written.map((p) => readFileSync(join(worktree, p), "utf8")), language)) previous += `\n${LITERAL_SLASH_HINT}`;
              }
              lastFailure = { failing_check: "red_gate", name: "red gate" };
              stepsTried.push(`attempt ${attempt}: red gate failed - ${formatFailures(gate.failures, "", 2000).split("\n")[0].replace(/^- /, "")}`);
              job.events.push({
                at,
                kind: "red_gate",
                detail: `attempt ${attempt}: failed\n${formatFailures(gate.failures, "", 2000)}`,
              });
              if (noAssertion.length === 0) {
                const signs = mislabelSigns(gate.failures);
                const key = (x: { scenario: string; sign: MislabelSign }) => `${x.sign} ${x.scenario}`;
                const repeated = signs.filter((x) => lastSigns.has(key(x)));
                lastSigns = new Set(signs.map(key));
                if (repeated.length > 0) mislabelled = { signs: repeated, output: previous.slice(0, 4000) };
                // M63zzj (FR156 part 1): on the final attempt (not a rewrite) a red-gate run whose only failures are new scenarios that passed
                // before the work (every other new scenario failed properly, so no other failure kind) is sent back at once; there is no later run to repeat it.
                else if (
                  attempt === MAX_STEP_DEFINITION_ATTEMPTS &&
                  !rewrite &&
                  signs.length > 0 &&
                  gate.failures.every((f) => f.kind === "passed" && f.scenario !== undefined) &&
                  sendBacksUsed(job) < MAX_MISLABEL_SEND_BACKS
                )
                  mislabelled = { signs, output: previous.slice(0, 4000), lastRun: true };
                // M63zzi (FR155 parts 1, 2): record the Givens that failed with a non-crash error; the same one twice in a row stops the attempts.
                const givenErrors = gate.failures.map(givenWhenErrorOf).filter((x): x is { step: string; error: string } => x !== null);
                const givenKey = (x: { step: string; error: string }) => JSON.stringify([x.step, x.error]);
                for (const g of givenErrors) {
                  job.red_gate_given_errors ??= [];
                  if (!job.red_gate_given_errors.some((r) => givenKey(r) === givenKey(g))) job.red_gate_given_errors.push(g);
                }
                repeatedGiven = givenErrors.find((g) => lastGivenErrors.has(givenKey(g))) ?? null;
                lastGivenErrors = new Set(givenErrors.map(givenKey));
              }
            }
            }
            }
            }
          }
        } catch (error) {
          at = now();
          previous = `The red gate could not run: ${error instanceof Error ? error.message : String(error)}`;
          lastFailure = { failing_check: "red_gate", name: "red gate" };
          stepsTried.push(`attempt ${attempt}: red gate could not run - ${previous.split("\n")[0]}`);
          job.events.push({ at, kind: "red_gate", detail: `attempt ${attempt}: failed\n${previous}` });
        }
        if (!passed) for (const p of written) rmSync(join(worktree, p), { force: true });
      } else {
        previous = detail ?? "The reply was not usable.";
        lastFailure = { failing_check: "red_gate", name: "reply being rejected" };
        stepsTried.push(`attempt ${attempt}: reply rejected - ${previous.split("\n")[0]}`);
        job.events.push({ at, kind: "step_definitions_rejected", detail: `attempt ${attempt}: ${previous}` });
      }
      job.updated_at = at;
      if (passed) {
        // FR87: the red gate is setup work with no model call in flight; if the limit was passed meanwhile, do not go on to planning.
        if (!rewrite && this.setupLimitPassed(job, SETUP_STAGE.redGate)) return;
        job.frozen_checks = hashChecks(worktree, language, at);
        try {
          let paths = job.frozen_checks.files.map((f) => f.path);
          if (rewrite?.roundBase) {
            // FR67 (amended 2026-10-24): proven at the job's starting commit, the rewritten files go onto the fix round's start,
            // keeping the reviewed work; replaced files the rewrite did not write again are removed.
            const proven = paths.map((path) => ({ path, content: readFileSync(join(worktree, path)) }));
            await resetJobBranchTo(worktree, rewrite.roundBase);
            const removed = rewrite.replaced.map((r) => r.path).filter((p) => !paths.includes(p));
            for (const p of removed) rmSync(join(worktree, p), { force: true });
            for (const f of proven) {
              mkdirSync(dirname(join(worktree, f.path)), { recursive: true });
              writeFileSync(join(worktree, f.path), f.content);
            }
            job.frozen_checks = hashChecks(worktree, language, at);
            paths = [...job.frozen_checks.files.map((f) => f.path), ...removed];
            // Protected tests of the kept, reviewed commits stay protected while unchanged.
            job.protected_tests = (job.protected_tests ?? []).filter((t) => existsSync(join(worktree, t.path)) && sha256Of(join(worktree, t.path)) === t.sha256);
          }
          // Commit the frozen checks first so each later task commit holds only that task's work.
          job.frozen_checks.commit = await this.commitUnlessStopped(id, worktree, paths, "ken-code: checks frozen");
        } catch (error) {
          stuck(job, `Could not commit the frozen checks: ${error instanceof Error ? error.message : String(error)}`);
          return;
        }
        job.state = "running";
        job.stage = "planning";
        job.waiting_for = null;
        // FR87: setup is over.
        this.pauseSetupClock(job);
        job.events.push({ at, kind: "checks_frozen", detail: `${job.frozen_checks.files.length} file(s)${rewrite ? "; rewritten step definitions, the work starts over" : ""}` });
        this.save(job);
        if (rewrite) return;
        await this.runJob(id);
        return;
      }
      // FR67 (amended 2026-10-23): during a rewrite the approved features may not change, so a mislabel streak is an ordinary failure.
      if (mislabelled && !rewrite) {
        await this.sendBackMislabelled(job, mislabelled, stepsTried);
        return;
      }
      // M63zzi (FR155 part 2): the same Given/When failed the red gate the same way twice in a row before the work; more attempts will not help.
      if (repeatedGiven && !rewrite) {
        if (!usedUntestableSendBack(job)) {
          await this.sendBackUntestable(job, stepsTried);
          return;
        }
        const reason = `The step "${repeatedGiven.step}" failed the same way twice before the work (${repeatedGiven.error}); what the job creates cannot be a Given.`;
        job.stuck = { reason, failing_check: "red_gate", output: (previous ?? "").slice(0, 4000), steps_tried: stepsTried };
        stuck(job, reason);
        return;
      }
      if (attempt === MAX_STEP_DEFINITION_ATTEMPTS && !rewrite && !usedUntestableSendBack(job)) {
        // FR131: the first time all the attempts fail, the checks go back once to the scenario proposer instead of the job being stuck.
        await this.sendBackUntestable(job, stepsTried);
        return;
      }
      if (attempt === MAX_STEP_DEFINITION_ATTEMPTS) {
        const reason = `The step definitions failed their checks ${MAX_STEP_DEFINITION_ATTEMPTS} times; the last failure was the ${lastFailure.name}.`;
        job.stuck = { reason, failing_check: lastFailure.failing_check, output: (previous ?? "").slice(0, 4000), steps_tried: stepsTried };
        stuck(job, reason);
        return;
      }
      this.save(job);
    }
  }

  /**
   * FR163 (4): the menu job's checks. The approved feature file is already written; the server's menu step file is written when it is
   * missing or differs, then the red gate runs with no model call (no step definitions, no review, no FR84 replacement, no FR79 tidy,
   * lint or typecheck, no FR152 / FR154 / FR158 corrections, no step matching, parameter or trap checks). On a pass the checks are
   * frozen and committed and planning follows. A failure is decided by code (FR163 (5), `menuGateDecision`): one that no pick can fix
   * makes the job stuck at once with no model call; a new scenario that passed while another failed properly, or a keeps_working one
   * that failed at a Then, is relabelled (`checks_relabelled`) and the gate runs once more; any other scenario-choice failure, or a
   * failure after the relabel, goes back through the mislabel send-back with the gate's reason (within its cap).
   */
  private async writeAndProveMenuChecks(id: string, worktree: string, language: "typescript" | "python", featurePath: string): Promise<void> {
    const job = this.store.load(id);
    if (!job || job.state === "thrown_away") return;
    const stuck = (detail: string, output = "", stepsTried: string[] = []) => {
      const at = now();
      job.stuck = { reason: detail, failing_check: "red_gate", output: output.slice(0, 4000), steps_tried: stepsTried };
      this.pauseSetupClock(job); // FR87: setup ends here
      markStuck(job, at, detail);
      job.waiting_for = null;
      job.updated_at = at;
      this.save(job);
    };
    const content = menuStepFileContent(language);
    if (content === undefined) {
      stuck(`The check menu has no step file for ${language}.`);
      return;
    }
    const menuStepFile = menuStepFilePath(language) ?? "";
    const menuPath = join(worktree, menuStepFile);
    let wrote = false;
    try {
      if (!existsSync(menuPath) || readFileSync(menuPath, "utf8") !== content) {
        mkdirSync(dirname(menuPath), { recursive: true });
        writeFileSync(menuPath, content);
        wrote = true;
      }
    } catch (error) {
      stuck(`Could not write the check menu step file: ${error instanceof Error ? error.message : String(error)}`);
      return;
    }
    job.events.push({ at: now(), kind: "check_menu_written", detail: wrote ? menuStepFile : `${menuStepFile} (already the server's copy)` });
    this.save(job);
    // M63zzu (FR166 (2), (6)): checks that open, type or click need happy-dom in the project; added before the red gate.
    let addedDeps = false;
    let featureText = "";
    try {
      featureText = readFileSync(join(worktree, featurePath), "utf8");
    } catch {}
    if (language === "typescript" && usesInteractionSteps(featureText)) {
      let packageText = "";
      try {
        packageText = readFileSync(join(worktree, "package.json"), "utf8");
      } catch {}
      if (!listsInteractionDeps(packageText) && !hasScreenKit(worktree)) { // FR242 (4): the kit has its simulated page already
        const label = interactionDepsLabel();
        let result: { exit_status: number; output: string; timed_out: boolean };
        try {
          result = await (this.limits.installRunner ?? runInstall)(worktree, interactionDepsArgv(), DEFAULT_GATE_TIMEOUT_MS);
        } catch (error) {
          result = { exit_status: 1, output: `The install could not run: ${error instanceof Error ? error.message : String(error)}`, timed_out: false };
        }
        if (result.exit_status !== 0 || result.timed_out) {
          const first = result.output.split("\n").find((l) => l.trim()) ?? (result.timed_out ? "the install timed out" : `exit ${result.exit_status}`);
          stuck(`Could not add the browser-check packages ${label}: ${first}`, result.output);
          return;
        }
        addedDeps = true;
        job.events.push({ at: now(), kind: "interaction_deps_added", detail: `Added ${label} (the checks open, type or click in a simulated page)` });
        this.save(job);
      }
    }
    // FR240 (1) (a): checks that open, type or click run in a simulated page, so tsconfig.json lib gets "DOM" (listed deps or not).
    let addedTsconfigDom = false;
    if (language === "typescript" && usesInteractionSteps(featureText) && !hasScreenKit(worktree)) { // FR242 (4): a kit project's tsconfig.json has DOM already
      const dom = setTsconfigDom(worktree);
      if (dom.kind === "set") {
        addedTsconfigDom = true;
        job.events.push({ at: now(), kind: "tsconfig_dom_added", detail: `Added "DOM" to tsconfig.json lib (the checks open, type or click in a simulated page)` });
        this.save(job);
      } else if (dom.kind === "not_set") {
        job.events.push({ at: now(), kind: "tsconfig_not_set", detail: `tsconfig.json was not given "DOM" for the browser checks: ${dom.reason}` });
        this.save(job);
      }
    }
    let at = now();
    const stepsTried: string[] = [];
    // FR163 (5): one relabel round at most; after it the gate runs once more and any failure is decided without relabelling.
    for (let round = 1; ; round++) {
      let gate: Awaited<ReturnType<typeof runRedGate>>;
      try {
        gate = await runRedGate({ folder: worktree, language, featureFiles: [featurePath], stepFiles: wrote ? [menuStepFile] : [] });
      } catch (error) {
        const reason = `The red gate could not run: ${error instanceof Error ? error.message : String(error)}`;
        job.events.push({ at: now(), kind: "red_gate", detail: `menu checks: failed\n${reason}` });
        stepsTried.push(`menu checks: red gate could not run - ${reason.split("\n")[0]}`);
        stuck(reason, reason, stepsTried);
        return;
      }
      at = now();
      const fresh = this.store.load(id);
      if (!fresh || fresh.state === "thrown_away") return;
      Object.assign(job, fresh);
      if (gate.ok) break;
      const failures = formatFailures(gate.failures, "", 2000);
      const output = formatFailures(gate.failures, gate.output, 4000);
      job.events.push({ at, kind: "red_gate", detail: `menu checks: failed\n${failures}` });
      stepsTried.push(`menu checks: red gate failed - ${failures.split("\n")[0].replace(/^- /, "")}`);
      const approved = job.approved_scenarios;
      const decision = menuGateDecision(gate.failures, approved?.proposal.scenarios ?? []);
      if (decision.unfixable.length > 0 || !approved) {
        const first = formatFailures(decision.unfixable.length > 0 ? decision.unfixable : gate.failures, "", 2000).split("\n")[0].replace(/^- /, "");
        stuck(`The menu checks failed the red gate in a way no choice of checks can fix: ${first}`, output, stepsTried);
        return;
      }
      if (decision.sendBack || round > 1 || decision.relabel.size === 0) {
        const signs = mislabelSigns(gate.failures);
        const reasonOf = new Map(gate.failures.map((f) => [f.scenario, f.detail]));
        await this.sendBackMislabelled(job, { signs, output: output.slice(0, 4000), reasonFor: (scenario) => reasonOf.get(scenario) ?? "" }, stepsTried);
        return;
      }
      relabelApproved(approved, decision.relabel);
      try {
        writeFileSync(join(worktree, featurePath), approved.feature);
      } catch (error) {
        stuck(`Could not write the feature file: ${error instanceof Error ? error.message : String(error)}`, "", stepsTried);
        return;
      }
      const why = (name: string, label: "new" | "keeps_working") =>
        label === "keeps_working"
          ? `"${name}" set to keeps_working: it passed before the work while another new scenario failed at a Then as it should. ${SETTLED_LABEL_WHY}`
          : `"${name}" set to new: it is labelled keeps_working but failed at a Then with an assertion before the work.`;
      job.events.push({ at, kind: "checks_relabelled", detail: [...decision.relabel].map(([name, label]) => why(name, label)).join(" ") });
      stepsTried.push(`menu checks: relabelled ${[...decision.relabel.keys()].map((n) => `"${n}"`).join(", ")}; the red gate runs again`);
      job.updated_at = at;
      this.save(job);
    }
    job.events.push({ at, kind: "red_gate", detail: "menu checks: passed" });
    job.updated_at = at;
    // FR87: the red gate is setup work with no model call in flight; if the limit was passed meanwhile, do not go on to planning.
    if (this.setupLimitPassed(job, SETUP_STAGE.redGate)) return;
    job.frozen_checks = hashChecks(worktree, language, at);
    try {
      // Commit the frozen checks first so each later task commit holds only that task's work.
      job.frozen_checks.commit = await this.commitUnlessStopped(id, worktree, [...job.frozen_checks.files.map((f) => f.path), ...(addedDeps ? ["package.json", "bun.lock"].filter((f) => existsSync(join(worktree, f))) : []), ...(addedTsconfigDom && existsSync(join(worktree, "tsconfig.json")) ? ["tsconfig.json"] : [])], "ken-code: checks frozen");
    } catch (error) {
      stuck(`Could not commit the frozen checks: ${error instanceof Error ? error.message : String(error)}`);
      return;
    }
    job.state = "running";
    job.stage = "planning";
    job.waiting_for = null;
    // FR87: setup is over.
    this.pauseSetupClock(job);
    job.events.push({ at, kind: "checks_frozen", detail: `${job.frozen_checks.files.length} file(s); menu checks` });
    this.save(job);
    await this.runJob(id);
  }

  /**
   * M63zzj (FR156 part 2): each approved scenario labelled new whose When names the project's typecheck / build / lint command and whose
   * Then only expects success is checked by running that command once on the untouched worktree. A pass sets the scenario to
   * keeps_working (the approved checks and their feature text, with a job event); if no new scenario would be left, the checks go back
   * as a mislabel instead (within MAX_MISLABEL_SEND_BACKS; at the cap the label stays). A failing, unrunnable or unconfigured command
   * leaves the label. Returns true when the job was sent back (or ended), so the caller stops.
   */
  private async settleScenariosByCommand(job: Job, worktree: string, language: string): Promise<boolean> {
    const approved = job.approved_scenarios;
    if (!approved) return false;
    // M63zzk (FR157 part 2): a scenario whose Given names a quoted project file missing from the untouched worktree keeps its label.
    const byName = new Map(approved.proposal.scenarios.map((s) => [s.name, s]));
    const candidates = commandSettledCandidates(approved.proposal.scenarios).filter((c) => {
      const scenario = byName.get(c.name);
      return !scenario || givenFilePaths(scenario).every((p) => existsSync(join(worktree, p)));
    });
    if (candidates.length === 0) return false;
    const project = this.resolveProject(job.project);
    const commands = project?.commands ?? (language === "python" ? PYTHON_COMMANDS : TYPESCRIPT_COMMANDS);
    const configured = commands as unknown as Partial<Record<SettledCommandName, string>>;
    const ran = new Map<SettledCommandName, { command: string; output: string } | null>();
    for (const { command: name } of candidates) {
      if (ran.has(name)) continue;
      const command = (configured[name] ?? "").trim();
      if (command === "") {
        ran.set(name, null);
        continue;
      }
      const result = await runCommandOnce(command.split(/\s+/), worktree, CHECK_TIMEOUT_MS);
      ran.set(name, result.code === 0 && !result.timedOut ? { command, output: result.output } : null);
    }
    const settled = candidates.filter((c) => ran.get(c.command) !== null);
    if (settled.length === 0) return false;
    const names = new Set(settled.map((c) => c.name));
    const left = approved.proposal.scenarios.filter((s) => s.label === "new" && !names.has(s.name));
    if (left.length === 0) {
      // FR216 (2): every new scenario already succeeds and the previous job's check run passed this job's planned checks: already done.
      if (await this.endIfAlreadyDone(job, settled.map((c) => ({ scenario: c.name, sign: "new_passed" as MislabelSign })))) return true;
      if (sendBacksUsed(job) >= MAX_MISLABEL_SEND_BACKS) return false;
      const commandOf = (scenario: string) => ran.get(settled.find((c) => c.name === scenario)!.command)!.command;
      await this.sendBackMislabelled(
        job,
        {
          signs: settled.map((c) => ({ scenario: c.name, sign: "new_passed" as MislabelSign })),
          output: settled.map((c) => `${commandOf(c.name)}: exited 0 before the work`).join("\n"),
          reasonFor: (scenario) => `Scenario "${scenario}" only runs the project's ${settled.find((c) => c.name === scenario)!.command} command ("${commandOf(scenario)}"), which already succeeds before the work, so it is not new.`,
        },
        []
      );
      return true;
    }
    const at = now();
    relabelApproved(approved, new Map([...names].map((n) => [n, "keeps_working" as const])));
    for (const c of settled) {
      job.events.push({ at, kind: "checks_settled_by_command", detail: `"${c.name}" set to keeps_working: the project's ${c.command} command ("${ran.get(c.command)!.command}") already succeeds before the work. ${SETTLED_LABEL_WHY}` });
    }
    job.updated_at = at;
    this.save(job);
    return false;
  }

  /**
   * FR216 (2): when `signs` say every scenario of the approved checks labelled new passed before the work (and nothing else), the job is a
   * feature job and the feature's check run after the previous job passed every one of its planned checks, the job ends as already done
   * by earlier work: its worktree is removed (the branch is kept, with no commit added), it becomes "approved" with an `already_done`
   * event naming the check run and the checks (no sign-off is asked, no owner decision recorded), and the feature moves on. Returns true
   * when it ended the job; false leaves today's send-back and stuck behaviour to the caller.
   */
  private async endIfAlreadyDone(job: Job, signs: ReadonlyArray<{ scenario: string; sign: MislabelSign }>): Promise<boolean> {
    const handlers = this.featureAlreadyDone;
    const approved = job.approved_scenarios;
    if (!job.feature || !handlers || !approved) return false;
    const newNames = approved.proposal.scenarios.filter((s) => s.label === "new").map((s) => s.name);
    if (newNames.length === 0 || signs.length === 0 || signs.some((x) => x.sign !== "new_passed")) return false;
    const passed = new Set(signs.map((x) => x.scenario));
    if (!newNames.every((name) => passed.has(name))) return false;
    let evidence: ReturnType<FeatureAlreadyDoneHandlers["evidence"]>;
    try {
      evidence = handlers.evidence(job);
    } catch {
      return false;
    }
    if (!evidence) return false;
    const project = this.resolveProject(job.project);
    if (project && job.worktree) {
      try {
        await (this.limits.worktreeRemover ?? removeJobWorktree)(project.folder, job.worktree.path);
      } catch {
        return false;
      }
    }
    const at = now();
    // FR87: setup ends here.
    this.pauseSetupClock(job);
    job.state = "approved";
    job.stage = null;
    job.current_task = null;
    job.waiting_for = null;
    job.updated_at = at;
    const checks = evidence.checks.map((c) => `"${c}"`).join(", ");
    job.events.push({
      at,
      kind: "already_done",
      detail: `Already done by earlier work: the feature check run after job ${evidence.run.after_job} (commit ${evidence.run.commit}) passed this job's planned checks ${checks}, and every new scenario passed before the work. No commit was made and no sign-off is asked.`,
    });
    this.save(job);
    try {
      await handlers.ended(job);
    } catch {
      // the job's end stands; the feature's own code records why it could not go on
    }
    return true;
  }

  /**
   * FR67 (amended 2026-10-20): the same scenario showed the same mislabel sign on two red-gate runs in a row. Within
   * MAX_MISLABEL_SEND_BACKS the step-definition attempts stop and the job goes back to the scenario proposer: the approved
   * proposal is marked `checks_sent_back` (its decision stays "approved"; it is not an owner rejection) and the next proposal is
   * offered with a `sent_back` note. Nothing was committed (checks are committed only once the red gate passes); this stage's
   * worktree and branch are deleted, so the next approval starts the checks afresh in a new worktree. One more such streak after that makes the job stuck.
   */
  private async sendBackMislabelled(
    job: Job,
    found: { signs: Array<{ scenario: string; sign: MislabelSign }>; output: string; lastRun?: boolean; reasonFor?: (scenario: string) => string },
    stepsTried: string[]
  ): Promise<void> {
    // FR216 (2): a feature job whose every new scenario passed before the work, and whose planned checks the previous job's check run
    // already passed, is neither sent back nor stuck: it ends as already done by earlier work.
    if (await this.endIfAlreadyDone(job, found.signs)) return;
    const at = now();
    // FR67 / FR71 (amended 2026-10-23): locked-check send-backs share the cap.
    const sentBefore = sendBacksUsed(job);
    if (sentBefore >= MAX_MISLABEL_SEND_BACKS) {
      const still = found.signs.map((x) => `scenario "${x.scenario}" still ${MISLABEL_WORDS[x.sign].still}`).join("; ");
      const reason = `The checks were sent back ${sentBefore} times for mislabelled scenarios and ${still}.`;
      job.stuck = { reason, failing_check: "red_gate", output: found.output, steps_tried: stepsTried };
      // FR87: setup ends here.
      this.pauseSetupClock(job);
      markStuck(job, at, reason);
      job.waiting_for = null;
      job.updated_at = at;
      this.save(job);
      return;
    }
    const approved = [...job.proposals].reverse().find((p) => p.decision?.kind === "approved" && !p.checks_sent_back);
    const note: MislabelSendBack = {
      reasons: found.signs.map((x) => ({ scenario: x.scenario, sign: x.sign, reason: found.reasonFor
        ? found.reasonFor(x.scenario)
        : found.lastRun
          ? `Scenario "${x.scenario}" passed before the work on the last red-gate run, so it is not new.`
          : `Scenario "${x.scenario}" ${MISLABEL_WORDS[x.sign].happened}, on 2 red-gate runs in a row.` })),
      output: found.output,
    };
    // The job goes back to a job that has not started: its worktree and branch are deleted (as in a throw-away), so
    // cancel and reject treat it as unstarted and the next approval creates a fresh worktree from the project's base.
    const project = this.resolveProject(job.project);
    if (project && job.worktree) {
      try {
        await (this.limits.worktreeRemover ?? removeJobWorktree)(project.folder, job.worktree.path);
        await deleteJobBranch(project.folder, job.id, job.worktree.branch);
      } catch (error) {
        const reason = `Could not remove the job's worktree for the send-back: ${error instanceof Error ? error.message : String(error)}`;
        // FR87: setup ends here.
        this.pauseSetupClock(job);
        markStuck(job, at, reason);
        job.waiting_for = null;
        job.updated_at = at;
        this.save(job);
        return;
      }
    }
    job.worktree = null;
    if (approved) approved.checks_sent_back = { at, ...note };
    // FR132: checks carried from an earlier try were approved without a proposal of this job; the send-back is recorded on the job.
    else job.carried_checks_mislabel_sent_back = { at, ...note };
    job.approved_scenarios = null;
    job.state = "clarifying";
    job.stage = null;
    job.current_task = null;
    job.waiting_for = null;
    job.updated_at = at;
    job.events.push({ at, kind: "checks_sent_back", detail: `The checks were sent back to be proposed again: ${note.reasons.map((r) => r.reason).join(" ")}` });
    this.save(job);
    this.enqueue(job.id, () => this.proposeScenarios(job.id));
  }

  /**
   * FR131: all MAX_STEP_DEFINITION_ATTEMPTS step-definition attempts failed and the job has not been sent back this way before. The
   * approved proposal is marked `untestable_sent_back` (its decision stays "approved"; it is not an owner rejection and does not use
   * MAX_MISLABEL_SEND_BACKS) and the job goes back to the scenario proposer; the worktree and branch are deleted as in
   * sendBackMislabelled. Nothing was committed (checks are committed only once the red gate passes). A second exhaustion makes the job stuck.
   */
  private async sendBackUntestable(job: Job, stepsTried: string[]): Promise<void> {
    const at = now();
    const project = this.resolveProject(job.project);
    if (project && job.worktree) {
      try {
        await (this.limits.worktreeRemover ?? removeJobWorktree)(project.folder, job.worktree.path);
        await deleteJobBranch(project.folder, job.id, job.worktree.branch);
      } catch (error) {
        const reason = `Could not remove the job's worktree for the send-back: ${error instanceof Error ? error.message : String(error)}`;
        // FR87: setup ends here.
        this.pauseSetupClock(job);
        markStuck(job, at, reason);
        job.waiting_for = null;
        job.updated_at = at;
        this.save(job);
        return;
      }
    }
    job.worktree = null;
    const approved = [...job.proposals].reverse().find((p) => p.decision?.kind === "approved" && !p.checks_sent_back && !p.untestable_sent_back);
    const reasons = [...stepsTried];
    const sent = { at, reasons, ...(job.feature_checks?.length ? { feature_checks: structuredClone(job.feature_checks) } : {}) };
    if (approved) approved.untestable_sent_back = sent;
    // FR132: checks carried from an earlier try were approved without a proposal of this job; the send-back is recorded on the job.
    else job.carried_checks_sent_back = sent;
    job.approved_scenarios = null;
    job.state = "clarifying";
    job.stage = null;
    job.current_task = null;
    job.waiting_for = null;
    job.updated_at = at;
    job.events.push({ at, kind: "checks_sent_back_untestable", detail: `The checks were sent back to be rewritten because tests could not be written for them: ${reasons.join("; ")}` });
    this.save(job);
    this.enqueue(job.id, () => this.proposeScenarios(job.id));
  }

  /**
   * The work loop (FR68): plan the job into tasks, then work each task with schema-checked worker turns.
   * With `from` (a resumed job, FR75) the accepted plan is kept and tasks before `from`, already committed, are skipped.
   */
  private async runJob(id: string, from?: number, carry?: { start: number; paused: number }): Promise<void> {
    const job = this.store.load(id);
    if (!job?.worktree || !job.approved_scenarios) return;
    const worktree = job.worktree.path;
    const stuck = (detail: string) => {
      const at = now();
      markStuck(job, at, detail);
      job.waiting_for = null;
      job.updated_at = at;
      this.save(job);
    };
    // FR71: the job time budget runs from here (planning included), owner-wait time excluded.
    // FR67 (amended 2026-10-23): a start-over after a locked-check send-back carries the budget's start and paused time.
    const ctx: RunContext = { start: carry?.start ?? (this.limits.clock ?? Date.now)(), paused: carry?.paused ?? 0, ladders: new Map(), scenarioTasks: new Map(), last: null, steps: [], redTests: new Map(), offLimitsSeen: new Set(), unclearedBlocks: new Map(), repairsTried: new Set(), sharedLockedTests: new Set(), splitParents: new Map(), clashMemory: new Map(), tree: 0, scenarioClashes: new Set(), isolationMemory: new Map(), redGoBacks: new Set(), passedAtOnceTurnDowns: new Set(), forcedRedTests: new Set(), typecheckGoBacks: new Set(), domSafetyNets: new Set(), restorePackages: false, restoreOnResume: from !== undefined, allowedInstallFiles: new Map() };
    const plan = from !== undefined && job.plan ? job.plan : await this.planTasks(job, worktree, stuck);
    if (!plan) return;
    // A split (FR71) replaces a task in plan.tasks in place, so the length is read on every pass.
    for (let i = from ?? 0; i < plan.tasks.length; i++) {
      job.current_task = i;
      job.stage = "working";
      job.updated_at = now();
      this.save(job);
      const climbed = await this.climbLadder(job, i, worktree, ctx, stuck);
      if (climbed === false) return;
      if (climbed !== true) {
        // FR67 (amended 2026-10-23): the step definitions were rewritten and frozen; the work starts over, the job time budget running on.
        await this.runJob(id, undefined, { start: ctx.start, paused: ctx.paused + climbed.restartPausedMs });
        return;
      }
    }
    const at = now();
    job.stage = "tasks_checked";
    job.updated_at = at;
    job.events.push({ at, kind: "tasks_checked", detail: `${plan.tasks.length} task(s)` });
    job.stage = "final_checks";
    this.save(job);
    const project = this.resolveProject(job.project);
    const commands = project?.commands ?? (project?.language === "python" ? PYTHON_COMMANDS : project ? TYPESCRIPT_COMMANDS : null);
    if (!commands) {
      stuck(`Project "${job.project}" can no longer be found, so the final checks cannot run.`);
      return;
    }
    const runFinal = () =>
      runFinalChecks({ worktree, commands }, (record) => {
        job.checks.push(record);
        this.save(job);
      });
    let final = await runFinal();
    if (!final.ok) {
      // FR243 (3): known repairs first; a cleared block goes on with the re-run's result
      // FR243 (4): the job's final checks have no task, so an uncleared block here opens no review-model decision (that decision is per task)
      const repaired = await this.knownRepairsFirst(job, ctx, null, "final", this.offLimitsBlock(job, ctx, null, "final", final.output), final.output, {}, runFinal);
      if (repaired) final = repaired.result;
    }
    if (!final.ok) {
      // FR254 (2): a feature job whose final scenarios fail only on an earlier job's frozen "is absent" file step on a file its own tasks changed is a planning clash
      const failed = job.checks[job.checks.length - 1];
      const clashes =
        job.feature && failed?.check === "final_scenarios"
          ? planningClashOf(final.output, job.id, plan.tasks.flatMap((t) => [...t.files, ...(t.test_file ? [t.test_file] : [])]))
          : undefined;
      stuck(clashes ? planningClashReason(clashes, final.output) : final.output);
      return;
    }
    // FR176 (2): a branch that changed the package list without its lockfile, and whose frozen check fails, is stuck, not ready.
    try {
      const language = project?.language === "python" ? "python" : "typescript";
      const manifest = manifestFile(language);
      const names = await git(worktree, ["diff", "--name-only", job.worktree.base_commit, "HEAD"]);
      if (names.code !== 0) throw new Error(names.err.trim() || `git diff exited ${names.code}`);
      const changedNames = names.out.split("\n").map((n) => n.trim()).filter(Boolean);
      if (changedNames.includes(manifest) && !lockFiles(language).some((f) => changedNames.includes(f))) {
        const showAt = async (ref: string) => {
          const shown = await git(worktree, ["show", `${ref}:${manifest}`]);
          return shown.code === 0 ? shown.out : null;
        };
        if (dependencySectionsChanged(language, await showAt(job.worktree.base_commit), await showAt("HEAD"))) {
          const argv = frozenCheckArgv(language);
          let result: { exit_status: number; output: string; timed_out: boolean };
          try {
            result = await (this.limits.installRunner ?? runInstall)(worktree, argv, this.limits.installTimeoutMs ?? INSTALL_TIMEOUT_MS);
          } catch (error) {
            result = { exit_status: 1, output: `The command could not run: ${error instanceof Error ? error.message : String(error)}`, timed_out: false };
          }
          job.checks.push({ at: now(), task: null, check: "lockfile_sync", command: argv.join(" "), exit_status: result.exit_status, output: result.output });
          this.save(job);
          if (result.exit_status !== 0 || result.timed_out) {
            stuck(`The job's branch changed the package list (${manifest}) without its lockfile, and the frozen lockfile check failed.\n${argv.join(" ")}:\n${result.output}`);
            return;
          }
        }
      }
    } catch (error) {
      stuck(`Could not check the lockfile before sign-off: ${error instanceof Error ? error.message : String(error)}`);
      return;
    }
    try {
      job.sign_off = await captureSignOff(job.worktree);
    } catch (error) {
      stuck(`Could not record the changes for sign-off: ${error instanceof Error ? error.message : String(error)}`);
      return;
    }
    const doneAt = now();
    job.state = "ready_for_sign_off";
    job.stage = "ready_for_sign_off";
    job.waiting_for = null;
    job.updated_at = doneAt;
    job.events.push({ at: doneAt, kind: "ready_for_sign_off", detail: `${plan.tasks.length} task(s)` });
    this.save(job);
  }

  /** The unit-test-command check for plan validation, and the sentence naming the allowed commands (M51l). */
  private unitCommandRules(job: Job, worktree: string) {
    const project = this.resolveProject(job.project);
    const commands = project?.commands ?? (project?.language === "python" ? PYTHON_COMMANDS : TYPESCRIPT_COMMANDS);
    const language = project?.language === "python" ? "python" : "typescript";
    return {
      check: (argv: string[]) => checkCommandInWorktree(worktree, argv, commands, language),
      runner: allowedUnitTestCommands(commands, language)[0],
      sentence: ` The unit test command must start with one of these allowed commands (a test file or flags may follow): ${allowedUnitTestCommands(commands, language).join(", ")}.`,
    };
  }

  private async planTasks(job: Job, worktree: string, stuck: (detail: string) => void) {
    const names = job.approved_scenarios!.proposal.scenarios.map((s) => s.name);
    let listing = "";
    try {
      const proc = Bun.spawn(["git", "ls-files"], { cwd: worktree, stdout: "pipe", stderr: "ignore", stdin: "ignore" });
      listing = (await new Response(proc.stdout).text()).split("\n").filter(Boolean).slice(0, MAX_PLAN_FILES_LISTED).join("\n");
    } catch {
      listing = "(the file list is not available)";
    }
    const unitRules = this.unitCommandRules(job, worktree);
    const scenarioList = job.approved_scenarios!.proposal.scenarios
      .map((s) => `- "${s.name}" (${s.label === "keeps_working" ? "keeps working" : "new"})`)
      .join("\n");
    let reasons: string[] = [];
    for (let attempt = 1; attempt <= MAX_PLAN_ATTEMPTS; attempt++) {
      const parts = [
        `The owner's request:\n${job.request}`,
        `The approved scenarios (the feature file):\n${job.approved_scenarios!.feature}`,
        `Every approved scenario, with its label:\n${scenarioList}\nEach one, the "keeps working" scenarios included, must be listed under at least one task, using its exact name.`,
        `The files in the project:\n${listing}`,
      ];
      // FR242 (3): a project with the screen kit set up says so, once, in the plan request.
      if (hasScreenKit(worktree)) parts.push(SCREEN_KIT_CONTEXT_LINE);
      const notes = job.decisions.filter((d) => d.kind === "send_back").map((d) => d.note);
      if (notes.length > 0) {
        parts.push(`The owner sent the work back. Their notes, oldest first (plan the further changes they ask for):\n- ${notes.join("\n- ")}`);
      }
      if (reasons.length > 0) {
        parts.push(`Your previous plan was rejected for these reasons; plan again and fix every one:\n- ${reasons.join("\n- ")}`);
      }
      const request: OllamaChatRequest = {
        model: this.jobModelName,
        messages: [
          {
            role: "system",
            content:
              "You split a coding job into tasks. Each task has a goal, 1 or 2 files to change (relative paths inside the project, " +
              "no .., new files allowed) and the names of the approved scenarios it " +
              "delivers. Every approved scenario must be named by at least one task, using its exact name." +
              " " + NEW_TEST_SAME_TASK_RULE + " Reply with JSON only.",
          },
          { role: "user", content: parts.join("\n\n") },
        ],
        format: PLAN_FORM_SCHEMA,
        options: { num_ctx: this.jobNumCtx },
        think: false,
      };
      await this.ensureJobModel(job.id);
      const startedAt = Date.now();
      let outcome: "ok" | "invalid" | "error" = "error";
      let detail: string | undefined;
      let accepted: { tasks: PlannedTask[]; count: number; events: PlanAcceptEvent[] } | null = null;
      const sink: ReplySink = { content: "", thinkingChars: 0 };
      try {
        const content = await this.chatLogged(request, "plan", attempt, this.signalFor(job.id), sink, { jobId: job.id });
        const checked = acceptPlanReply(content, {
          mode: "plan",
          redGreen: job.task_rule === "red_green",
          runner: unitRules.runner,
          approvedScenarioNames: names,
          approvedScenarios: job.approved_scenarios?.proposal.scenarios ?? [],
          checkUnitCommand: unitRules.check,
          files: diskFilesView(worktree),
          request: job.request,
        });
        if (checked.ok) {
          accepted = { tasks: checked.tasks, count: checked.acceptedCount, events: checked.events };
          outcome = "ok";
        } else {
          outcome = "invalid";
          reasons = checked.reasons;
          detail = checked.reasons.join("\n");
        }
      } catch (error) {
        detail = error instanceof Error ? error.message : String(error);
        reasons = [`The model call failed: ${detail}`];
      }
      const at = now();
      job.model_calls.push({
        at,
        step: "plan",
        model: this.jobModelName,
        duration_ms: Date.now() - startedAt,
        outcome,
        ...requestRecord(sink), ...replyRecord(sink.content, sink.thinkingChars),
        ...(detail === undefined ? {} : { detail }),
      });
      job.updated_at = at;
      if (accepted) {
        job.plan = { at, tasks: accepted.tasks };
        job.events.push({ at, kind: "plan_accepted", detail: `${accepted.count} task(s)` });
        for (const e of accepted.events) job.events.push({ at, kind: e.kind as Job["events"][number]["kind"], detail: e.detail });
        this.save(job);
        return job.plan;
      }
      job.events.push({ at, kind: "plan_rejected", detail: `attempt ${attempt}: ${detail}` });
      // FR238 (2): a red/green plan turned down only for a missing test_file is not sent back; the form cannot carry one
      const noTestFile = outcome === "invalid" && job.task_rule === "red_green" ? planNoTestFileStopReason(reasons, sink.content) : null;
      if (noTestFile !== null) {
        stuck(noTestFile);
        return null;
      }
      if (attempt === MAX_PLAN_ATTEMPTS) {
        stuck(`The plan was rejected ${MAX_PLAN_ATTEMPTS} times: ${reasons.join(" ")}`);
        return null;
      }
      this.save(job);
    }
    return null;
  }

  /**
   * FR71: works the task at `index` attempt by attempt until it passes (true) or the job is stuck (false).
   * After a failed attempt: 1 → retry with the failure output; 2 → retry from the last commit (worktree reset) in a fresh conversation; then, once, a
   * planner split (the subtasks inherit the ladder, so the first subtask's first run is the next attempt);
   * then, once, a multiple-choice question to the owner; after that, retries with the failure output. The attempt
   * cap, the job time budget, the same scenario failing in SAME_SCENARIO_TASKS different tasks, or the
   * owner choosing "Stop the job" make the job stuck with a stuck view.
   */
  private async climbLadder(job: Job, index: number, worktree: string, ctx: RunContext, stuck: (detail: string) => void): Promise<boolean | { restartPausedMs: number }> {
    const cap = this.limits.taskAttemptCap ?? MAX_TASK_ATTEMPTS;
    for (;;) {
      const task = job.plan!.tasks[index];
      const label = `Task ${index + 1} ("${task.goal}")`;
      const ladder = ctx.ladders.get(task) ?? { attempts: 0, split: false, asked: false, failure: null, checked: null, checkedAttempt: null, chosen: null };
      ctx.ladders.set(task, ladder);
      // FR199 (2): a keeps-working-only task of a red/green job has nothing to build; its checks run once before any worker turn.
      if (ladder.attempts === 0 && job.task_rule === "red_green" && isKeepsWorkingOnlyTask(task, keepsWorkingNames(job)) && (await this.checkOnlyTaskPasses(job, index))) {
        job.events.push({ at: now(), kind: "task_check_only_passed", detail: `task ${index + 1}: its keeps-working scenarios pass already; nothing to build` });
        job.updated_at = now();
        this.save(job);
        return true;
      }
      // FR240 (1) (b): a TypeScript task that writes an .html page (and no .tsx) gets "DOM" in tsconfig.json before its first worker turn,
      // committed on its own so the task's commit holds only its files.
      const htmlFile = ladder.attempts === 0 && this.testSetupLanguage(job) === "typescript" && !hasScreenKit(worktree) ? htmlOnlyTaskFile(task.files) : null; // FR242 (4): nothing to set on a kit project
      if (htmlFile) {
        const dom = setTsconfigDom(worktree);
        if (dom.kind === "set") {
          job.events.push({ at: now(), kind: "tsconfig_dom_added", detail: `task ${index + 1}: added "DOM" to tsconfig.json lib (the task writes ${htmlFile})` });
          this.save(job);
          try {
            await this.commitUnlessStopped(job.id, worktree, ["tsconfig.json"], "ken-code: tsconfig DOM");
          } catch (error) {
            stuck(`Could not commit the tsconfig.json change: ${error instanceof Error ? error.message : String(error)}`);
            return false;
          }
        } else if (dom.kind === "not_set") {
          job.events.push({ at: now(), kind: "tsconfig_not_set", detail: `task ${index + 1}: tsconfig.json was not given "DOM": ${dom.reason}` });
          this.save(job);
        }
      }
      ladder.attempts += 1;
      const n = ladder.attempts;
      ctx.unclearedBlocks.delete(task); // FR243 (4): only this attempt's check runs count for its decision
      const result = await this.workTask(job, index, worktree, ctx, { failure: ladder.failure, chosen: ladder.chosen });
      if (result === true) return true;
      if (result === "budget") {
        const budget = this.limits.jobBudgetMs ?? MAX_JOB_MS;
        this.stuckWithView(job, ctx, task, `The job reached its ${budget / 60000} minute time budget during ${label}.`, stuck);
        return false;
      }
      if (result.sendBack && task.test_file) {
        await this.sendRedTestBack(job, index, worktree, ctx, ladder, task.test_file, result.output);
        continue;
      }
      // The latest earlier failure that reached a check, kept for FR67's locked-check comparison.
      const prior = ladder.checked;
      const priorAttempt = ladder.checkedAttempt;
      const earlierScenarioFailures = ladder.scenarioFailures ?? [];
      if (result.check === "scenarios") ladder.scenarioFailures = [...earlierScenarioFailures, result];
      if (result.check !== null) {
        ladder.checked = result;
        ladder.checkedAttempt = n;
      }
      ladder.failure = result;
      ladder.chosen = null;
      ctx.last = result;
      ctx.steps.push(`${label}, attempt ${n}: ${result.reason}`);
      for (const name of result.scenarios) {
        const tasks = ctx.scenarioTasks.get(name) ?? new Set<PlannedTask>();
        tasks.add(task);
        ctx.scenarioTasks.set(name, tasks);
        if (tasks.size >= SAME_SCENARIO_TASKS) {
          this.stuckWithView(job, ctx, task, `The scenario "${name}" failed in ${tasks.size} different tasks.`, stuck);
          return false;
        }
      }
      // FR259 (3): in a menu job an approved scenario failed at a step whose message says the check itself cannot run: no change to the
      // code can pass it, so the job becomes stuck after this one attempt (before the red send-back rules, dispute, cap, retries, split, question).
      if (result.check === "scenarios" && this.isMenuJob(job)) {
        const impossible = scenariosOf(result, task.scenarios).length > 0 ? impossibleCheckOf(result.output) : null;
        if (impossible) {
          const name = scenariosOf(result, task.scenarios)[0]!;
          const reason = `The approved check "${name}" failed at step "${impossible.step}" with "${impossible.message}": this check cannot run in this order, so it cannot be passed by changing the code.`;
          job.events.push({ at: now(), kind: "task_locked_check_impossible", detail: `task ${index + 1}: ${reason}` });
          job.updated_at = now();
          this.save(job);
          this.stuckWithView(job, ctx, task, reason, stuck);
          return false;
        }
      }
      // FR223: the red-test dispute sits here, after the attempt is recorded and before the cap and every rung (fresh retry,
      // locked-check send-back, forced send-back, split, question), so it follows the 2nd same green failure at once, also on
      // the attempt that reaches the cap: a test found wrong goes back to red with no attempt used, like the refused-edit
      // send-back above, which is handled first and so takes precedence. When no dispute qualifies, or no rule decides, nothing
      // below changes (only the two dispute events are added).
      // FR243 (4): an uncleared green block gets one review-model decision first (shared once-per-task budget with the dispute). Allow on
      // the locked red test is FR223's "wrong" path (back to red, the rewrite must fail first and pass the red gate; no attempt used);
      // allow on another file makes it this task's from the next attempt on (taskFiles reads it from the event); keep and unreadable change nothing.
      // An attempt that ended with the locked red test failing on its answer tries FR223's fixed rules first (attemptEndFixedRules).
      if (await this.attemptEndFixedRules(job, index, worktree, ctx, ladder, n)) continue;
      const offLimits = await this.decideOffLimits(job, index, worktree, ctx);
      if (offLimits?.redTest && offLimits.outcome !== "unreadable" && offLimits.outcome.verdict === "allow") {
        const unit = offLimits.output.split("\n").slice(0, 20).join("\n");
        await this.returnTestToRed(job, worktree, ctx, ladder, task, offLimits.file, ruleFeedback("dispute-review-model", offLimits.file, "review model", offLimits.outcome.reason), unit);
        continue;
      }
      if (await this.disputeRedTest(job, index, worktree, ctx, ladder, n, result)) continue;
      if (n >= cap) {
        this.stuckWithView(job, ctx, task, `${label} reached its attempt cap (${n} attempt${n === 1 ? "" : "s"}). The last failure: ${result.reason}`, stuck);
        return false;
      }
      const step = (kind: string, text: string) => {
        ctx.steps.push(`${label}: ${text}`);
        job.events.push({ at: now(), kind, detail: `task ${index + 1}: ${text}` });
        job.updated_at = now();
        this.save(job);
      };
      if (n === 1) {
        step("task_retry", "retried with the failure output");
        continue;
      }
      if (n === 2) {
        await resetJobWorktree(worktree);
        ctx.tree++;
        ctx.restorePackages = true;
        step("task_retry_fresh", "retried from the last commit in a fresh conversation with the failure output");
        continue;
      }
      // FR71's rung (FR67, amended 2026-10-23): the fresh retry and the latest earlier attempt that reached a check failed at the scenario check on the same scenario.
      const locked = n === 3 ? sameLockedScenario(prior, result, task.scenarios) : null;
      if (locked !== null && priorAttempt !== null && sendBacksUsed(job) < MAX_MISLABEL_SEND_BACKS && this.isMenuJob(job)) {
        // FR163 (5): a menu job has no step code to rewrite, so the locked-check rung is skipped and the ladder goes on to the split.
        step("task_locked_checks_skipped", `the locked-check send-back for scenario "${locked}" was skipped: a menu job has no step code to rewrite`);
      } else if (locked !== null && priorAttempt !== null && sendBacksUsed(job) < MAX_MISLABEL_SEND_BACKS) {
        const pausedMs = await this.sendBackLockedChecks(job, index, worktree, ctx, locked, result, priorAttempt, label, stuck);
        return pausedMs === null ? false : { restartPausedMs: pausedMs };
      }
      // FR205 (3): a red test that was forced (the first red attempt passed at once) and is the only failing file goes back to red once before the split or the question.
      if (
        forcedRedSendBack({
          ladderOpen: !ladder.split || !ladder.asked,
          testFile: task.test_file,
          forced: ctx.forcedRedTests.has(task),
          wentBack: ctx.redGoBacks.has(task),
          check: result.check,
          onlyFailingFile: (testFile) => onlyFailingFile(result.output, testFile),
        }) &&
        task.test_file
      ) {
        await this.sendRedTestBack(job, index, worktree, ctx, ladder, task.test_file, result.output);
        continue;
      }
      if (!ladder.split) {
        ladder.split = true;
        const into = await this.splitTask(job, index, worktree, result);
        if (into) {
          const at = now();
          job.task_splits.push({ at, task: index, original: task, into });
          job.plan!.tasks.splice(index, 1, ...into);
          // FR175 (2): only the first sub-task inherits the parent's ladder; the others start fresh (split: true, so a sub-task is never split again)
          into.forEach((sub, i) => ctx.ladders.set(sub, i === 0 ? { ...ladder } : { attempts: 0, split: true, asked: false, failure: null, checked: null, checkedAttempt: null, chosen: null }));
          ctx.ladders.delete(task);
          for (const sub of into) ctx.splitParents.set(sub, task);
          await resetJobWorktree(worktree); // FR162: the first sub-task starts from the last commit, not from files the failed attempt left behind
          ctx.tree++;
          ctx.restorePackages = true;
          // FR162: the reset deleted the failed task's uncommitted red test, so only protected tests still intact at the last commit stay protected
          job.protected_tests = (job.protected_tests ?? []).filter((t) => existsSync(join(worktree, t.path)) && sha256Of(join(worktree, t.path)) === t.sha256);
          step("task_split", `split into ${into.length} smaller tasks: ${into.map((t) => t.goal).join("; ")}`);
          continue;
        }
        step("task_split_skipped", `the planner gave no usable split in ${MAX_SPLIT_ATTEMPTS} tries, so the split was skipped`);
      }
      // FR246 (3): in a menu job the last two attempts that reached a check failed the same approved scenario at the same step with the same
      // message: no change to the code can pass that check, so no task question is asked and the job becomes stuck.
      if (!ladder.asked && this.isMenuJob(job)) {
        const same = sameLockedScenario(prior, result, task.scenarios);
        const before = same !== null && prior ? lockedFailureOf(prior.output) : null;
        const fresh = same !== null ? lockedFailureOf(result.output) : null;
        let reason: string | null = null;
        if (same !== null && before && fresh && before.step === fresh.step && before.message === fresh.message) {
          reason = `The approved check "${same}" failed twice at the same step "${fresh.step}" with the same message "${fresh.message}"; it cannot be passed by changing the code.`;
        } else {
          // FR262 (4): the same failure on ANY two attempts, not only the last two that reached a check
          const latest = result.check === "scenarios" ? lockedFailureOf(result.output) : null;
          for (const earlier of latest ? earlierScenarioFailures : []) {
            const name = sameLockedScenario(earlier, result, task.scenarios);
            const was = name !== null ? lockedFailureOf(earlier.output) : null;
            if (name !== null && was && latest && was.step === latest.step && was.message === latest.message) {
              reason = `The approved check "${name}" failed at the same step "${latest.step}" with the same message "${latest.message}" on two attempts, and the screen check still sees the same result after the app's own tests passed, so the check, not the code, looks at fault; it cannot be passed by changing the code.`;
              break;
            }
          }
        }
        if (reason !== null) {
          job.events.push({ at: now(), kind: "task_locked_check_same_failure", detail: `task ${index + 1}: ${reason}` });
          job.updated_at = now();
          this.save(job);
          this.stuckWithView(job, ctx, task, reason, stuck);
          return false;
        }
      }
      if (!ladder.asked) {
        ladder.asked = true;
        // FR247 (3): an earlier job's locked exact container text check is the only failure and the known repair did not clear it:
        // the server's own question, no model call
        const widen = await this.containerTextWidenOffer(job, index, ctx, result);
        const asked = widen ? await this.waitForTaskAnswer(job, index, ctx, widen.question, [WIDEN_EARLIER_CHECK_OPTION, STOP_OPTION]) : await this.askTaskQuestion(job, index, result, ctx);
        ctx.steps.push(`${label}: asked the owner "${asked.question}"; they chose "${asked.option}"`);
        if (asked.option === STOP_OPTION || meansStop(asked.option)) {
          this.stuckWithView(job, ctx, task, `The owner chose "${asked.option}" for ${label}.`, stuck);
          return false;
        }
        if (widen && asked.option === WIDEN_EARLIER_CHECK_OPTION) {
          const widened = await this.widenEarlierCheck(job, index, ctx, widen, result);
          if (widened !== null) {
            this.stuckWithView(job, ctx, task, widened, stuck);
            return false;
          }
          continue;
        }
        ladder.chosen = asked.option;
        continue;
      }
      step("task_retry", "retried with the failure output");
    }
  }

  /**
   * FR201 (3) / FR205 (3): the protected test goes back to red once; no ladder attempt is used. The test file is removed, the worktree
   * returns to the last commit and the next run is the red stage again, with the last unit failure as feedback.
   */
  private async sendRedTestBack(job: Job, index: number, worktree: string, ctx: RunContext, ladder: Ladder, testFile: string, output: string): Promise<void> {
    const task = job.plan!.tasks[index];
    const unit = output.split("\n").slice(0, 20).join("\n");
    job.events.push({ at: now(), kind: "red_test_send_back", detail: reject("refused-edit-send-back", index + 1, testFile) });
    ctx.redGoBacks.add(task);
    await this.returnTestToRed(job, worktree, ctx, ladder, task, testFile, ruleFeedback("refused-edit-send-back", testFile, unit), unit);
  }

  /**
   * FR201 (3) / FR205 (3) / FR223: the mechanics of a locked test going back to red: its lock is dropped, the worktree returns to
   * the last commit, the test file is removed and the next run is the red stage again with `reason` as feedback; no attempt is used.
   */
  private async returnTestToRed(job: Job, worktree: string, ctx: RunContext, ladder: Ladder, task: PlannedTask, testFile: string, reason: string, output: string): Promise<void> {
    job.protected_tests = unlockRedTest(job.protected_tests, testFile);
    await resetJobWorktree(worktree);
    ctx.tree++;
    rmSync(join(worktree, testFile), { force: true });
    ctx.redTests.delete(task);
    ctx.clashMemory.delete(task);
    ladder.attempts -= 1;
    ladder.greenFailure = undefined;
    ladder.failure = { reason, check: null, scenarios: [], output };
    ladder.chosen = null;
    job.updated_at = now();
    this.save(job);
  }

  /**
   * FR243 (2), (3), (4) / FR223, owner decision 2026-11-16: when green attempt `n` ENDED with the locked red test still failing on an
   * assertion mismatch (the remembered attempt-end block holds an assertion pointer at the locked test) and the task has no decision or
   * dispute yet, FR223's fixed rules (decideDispute) run first, as a known fix. A rule that decides opens and decides the dispute as
   * today (red_test_dispute + red_test_dispute_decided; wrong goes back to red, the rewrite must fail first; no attempt used) and true is
   * returned. When no rule decides, false is returned with the block still remembered, so decideOffLimits opens the one review-model
   * decision; with disputeReview off the dispute is recorded as decided by none and the block dropped (the test stays locked).
   */
  private async attemptEndFixedRules(job: Job, index: number, worktree: string, ctx: RunContext, ladder: Ladder, n: number): Promise<boolean> {
    const task = job.plan!.tasks[index];
    const block = ctx.unclearedBlocks.get(task);
    const red = ctx.redTests.get(task);
    if (!block || !red || !block.decision.files.includes(red.path)) return false;
    if (!block.decision.pointers.some((p) => p.kind === "assertion" && p.file === red.path)) return false;
    if (!(job.protected_tests ?? []).some((t) => t.path === red.path) || offLimitsDecisionOpenedFor(job.events, index + 1)) return false;
    const decision = decideDispute({
      testFile: red.path,
      testContent: red.content.toString("utf-8"),
      projectRoot: worktree,
      jobFiles: this.taskFiles(job, task),
      output: block.output,
      otherLockedTests: (job.protected_tests ?? [])
        .filter((t) => t.path !== red.path && existsSync(join(worktree, t.path)))
        .map((t) => ({ path: t.path, content: readFileSync(join(worktree, t.path), "utf-8") })),
    });
    if (decision === null && this.models.disputeReview !== false) return false;
    ctx.unclearedBlocks.delete(task);
    job.events.push({ at: now(), kind: "red_test_dispute", detail: attemptEndDisputeDetail(index + 1, n, red.path, failureSignature(block.output)) });
    job.events.push({ at: now(), kind: "red_test_dispute_decided", detail: disputeDecidedDetail(index + 1, red.path, decision) });
    job.updated_at = now();
    this.save(job);
    if (decision === null) return false;
    const unit = block.output.split("\n").slice(0, 20).join("\n");
    await this.returnTestToRed(job, worktree, ctx, ladder, task, red.path, ruleFeedback(decision.rule, red.path, decision.rule, decision.reason), unit);
    return true;
  }

  /**
   * FR223: the red-test dispute, run by the ladder after a failed attempt (the worker cannot open one). Since the owner decision of
   * 2026-11-16 a locked-test assertion mismatch at an attempt's end is handled at that first attempt end (attemptEndFixedRules, then
   * decideOffLimits), which uses the task's one decision, so this two-in-a-row path no longer fires for it; it stays for the same
   * failures that are not such a block (a failure that also points at a file the task may change or at no file). It opens when this attempt
   * and the one just before were both failed green unit checks against the same locked test (same sha256) with the same failure
   * (sameDisputedFailure), and the job has no dispute of this task and test yet (FR223: at most one per task). The key is the 1-based task
   * number plus the test path, matched against the dispute-same-failure row's detail in the job's persisted events, so a resumed run
   * opens no second one while a later task sharing the test file can open its own. For split sub-tasks (spliced in at the parent's
   * index, only the first inheriting the parent's ladder, FR175 (2)) the first keeps the parent's number and inherits its dispute;
   * later sub-tasks are their own tasks. The four fixed rules decide: a test found wrong goes back to red for
   * the same scenario (the new test must fail first and pass the red gate before it is locked again) and true is returned; when no rule decides,
   * the review model judges (unless disputeReview is false): wrong goes back to red as above and true is returned; right or
   * unreadable keeps the test locked and false is returned. The dispute uses neither go-back budget (redGoBacks, scenarioClashes).
   */
  private async disputeRedTest(job: Job, index: number, worktree: string, ctx: RunContext, ladder: Ladder, n: number, result: AttemptFailure): Promise<boolean> {
    const task = job.plan!.tasks[index];
    const red = ctx.redTests.get(task);
    const lock = red ? (job.protected_tests ?? []).find((t) => t.path === red.path) : undefined;
    const before = ladder.greenFailure;
    ladder.greenFailure = red && lock && result.check === "unit" ? { attempt: n, sha256: lock.sha256, output: result.output } : undefined;
    const current = ladder.greenFailure;
    if (!red || !current || !before || before.attempt !== n - 1 || before.sha256 !== current.sha256) return false;
    const signature = failureSignature(current.output);
    if (signature === null || !sameDisputedFailure(before.output, current.output) || disputeOpenedFor(job.events, index + 1, red.path)) return false;
    // FR243 (4): one decision per task, shared with FR223: a task that already has an off-limits decision opens no dispute
    if (job.events.some((e) => e.kind === "off_limits_decision" && (e.detail ?? "").startsWith(`task ${index + 1}: `))) return false;
    job.events.push({ at: now(), kind: "red_test_dispute", detail: ruleReason("dispute-same-failure", index + 1, before.attempt, n, red.path, signature) });
    const input: DisputeInput = {
      testFile: red.path,
      testContent: red.content.toString("utf-8"),
      projectRoot: worktree,
      jobFiles: this.taskFiles(job, task),
      output: current.output,
      otherLockedTests: (job.protected_tests ?? [])
        .filter((t) => t.path !== red.path && existsSync(join(worktree, t.path)))
        .map((t) => ({ path: t.path, content: readFileSync(join(worktree, t.path), "utf-8") })),
    };
    const decision = decideDispute(input);
    const unit = current.output.split("\n").slice(0, 20).join("\n");
    if (decision === null && this.models.disputeReview !== false) {
      // FR223 (second part): no fixed rule decided, so the review model judges (never the worker, never the green attempt's conversation).
      const outcome = await this.judgeDispute(job, task, red, current.output);
      job.events.push({ at: now(), kind: "red_test_dispute_decided", detail: disputeReviewDecidedDetail(index + 1, red.path, outcome) });
      job.updated_at = now();
      this.save(job);
      if (outcome === "unreadable" || outcome.verdict === "right") return false;
      await this.returnTestToRed(job, worktree, ctx, ladder, task, red.path, ruleFeedback("dispute-review-model", red.path, "review model", outcome.reason), unit);
      return true;
    }
    job.events.push({ at: now(), kind: "red_test_dispute_decided", detail: disputeDecidedDetail(index + 1, red.path, decision) });
    job.updated_at = now();
    this.save(job);
    if (decision === null) return false;
    await this.returnTestToRed(job, worktree, ctx, ladder, task, red.path, ruleFeedback(decision.rule, red.path, decision.rule, decision.reason), unit);
    return true;
  }

  /**
   * FR223 (second part): one fresh review-model call (a new messages array) that judges whether the locked red test is wrong. The review
   * model is loaded first and the job model goes back in afterwards (as for FR78's reviews). A reply that cannot be read, or a call
   * that fails, is "unreadable" (the test stays locked); a stop of the job propagates.
   */
  private async judgeDispute(job: Job, task: PlannedTask, red: { path: string; content: Buffer }, failureOutput: string): Promise<DisputeReviewOutcome> {
    let outcome: DisputeReviewOutcome = "unreadable";
    const startedAt = Date.now();
    let callOutcome: "ok" | "invalid" | "error" = "error";
    let detail: string | undefined;
    const sink: ReplySink = { content: "", thinkingChars: 0 };
    try {
      await this.ensureReviewModel(job.id);
      const content = await this.chatLogged(this.disputeReviewRequest(job, task, red, failureOutput), "red_test_dispute_review", 1, this.signalFor(job.id), sink, { jobId: job.id });
      const verdict = parseDisputeVerdict(content);
      if (verdict !== null) outcome = verdict;
      callOutcome = verdict === null ? "invalid" : "ok";
      if (verdict === null) detail = "the reply is not a readable verdict";
    } catch (error) {
      if (this.stopped(job.id)) throw error;
      detail = error instanceof Error ? error.message : String(error);
    } finally {
      await this.restoreJobModel(job.id);
    }
    // Recorded in `model_calls` the way FR78's scenario review is: the judgement went to the review model.
    job.model_calls.push({
      at: now(),
      step: "red_test_dispute_review",
      model: this.reviewModelName,
      duration_ms: Date.now() - startedAt,
      outcome: callOutcome,
      ...requestRecord(sink), ...replyRecord(sink.content, sink.thinkingChars, REVIEW_REPLY_CLIP_CHARS),
      ...(detail === undefined ? {} : { detail }),
    });
    return outcome;
  }

  /** FR223 (second part): a new messages array, the judge's system prompt and one user message; none of the worker's conversation. */
  private disputeReviewRequest(job: Job, task: PlannedTask, red: { path: string; content: Buffer }, failureOutput: string): OllamaChatRequest {
    const proposal = job.approved_scenarios?.proposal;
    const scenarios = task.scenarios.map((name) => {
      const sc = proposal?.scenarios.find((c) => c.name === name);
      return sc && proposal ? renderPlainText({ ...proposal, scenarios: [sc] }).text.split("\n").slice(1).join("\n").trim() : `Scenario: ${name}`;
    });
    const failure = failureOutput.split("\n").slice(0, 40).join("\n");
    const user = [
      `The task's goal: ${task.goal}`,
      `The task's files: ${task.files.join(", ")}`,
      `The scenario${scenarios.length === 1 ? "" : "s"} the task covers:\n${scenarios.join("\n\n")}`,
      `The locked test ${red.path}:\n${red.content.toString("utf-8")}`,
      `The failure of the green attempts against it (trimmed):\n${failure}`,
    ].join("\n\n");
    return {
      model: this.reviewModelName,
      messages: [
        {
          role: "system",
          content:
            "You judge one locked unit test of a coding job. Two attempts to write the task's code both failed the same way against it. You did not write the test or the code. " +
            "Decide from the task, the scenario, the test and the failure whether the TEST is wrong: it asks for something the scenario does not ask for, can never pass, or contradicts the task. " +
            "If the failure is the code's fault and a correct implementation could pass the test, the test is right. " +
            "Reply with JSON only: {\"verdict\": \"wrong\" or \"right\", \"reason\": one plain sentence saying why}.",
        },
        { role: "user", content: user },
      ],
      format: DISPUTE_REVIEW_SCHEMA,
      options: { num_ctx: this.jobNumCtx, num_predict: REVIEW_NUM_PREDICT, ...REVIEW_SAMPLING },
      think: false,
    };
  }

  /**
   * FR243 (4): the files `task` may change: the job's files (jobFiles, own first) plus the one off-limits file the review model allowed
   * for this task (from its off_limits_decision event, so a resume keeps it), or none. Other tasks are unaffected.
   */
  private taskFiles(job: Job, task: PlannedTask): string[] {
    const files = jobFiles(job, task);
    const allowed = this.offLimitsAllowedFor(job, task);
    return allowed === null || files.includes(allowed) ? files : [...files, allowed];
  }

  /** FR243 (4): the off-limits file the review model allowed `task` to change, or null (never its own red test). */
  private offLimitsAllowedFor(job: Job, task: PlannedTask): string | null {
    const index = job.plan?.tasks.indexOf(task) ?? -1;
    return index < 0 ? null : offLimitsAllowedFile(job.events, index + 1, task.test_file);
  }

  /**
   * FR243 (4): remembers the latest check run of `task` in this attempt (red or green stage): a blocked, uncleared run is kept for the
   * attempt-end decision; any run that is not blocked (it passed, a known fix cleared it, or a failure points at a changeable file;
   * pass null) forgets an earlier one, so only the attempt's latest check run counts.
   */
  private rememberUnclearedBlock(ctx: RunContext, task: PlannedTask, decision: BlockDecision | null, check: string, output: string): void {
    if (decision?.blocked) ctx.unclearedBlocks.set(task, { decision, check, output });
    else ctx.unclearedBlocks.delete(task);
  }

  /**
   * FR243 (4): the server (never the worker) asks the job's review model once whether the off-limits file of the task's uncleared green
   * block should be changed. Takes the remembered block (read and delete). No decision when the task already has one or an FR223 dispute
   * (once per task), or when disputeReview is off. The decision is recorded as an off_limits_decision event and a model call and returned
   * (null when none was made) with the file decided on, whether that file is the task's locked red test, and the blocked run's output;
   * the caller acts on allow (FR243 (4)). A stop of the job propagates.
   */
  private async decideOffLimits(job: Job, index: number, worktree: string, ctx: RunContext): Promise<{ outcome: OffLimitsVerdict | "unreadable"; file: string; redTest: boolean; output: string } | null> {
    const task = job.plan!.tasks[index];
    const block = ctx.unclearedBlocks.get(task);
    ctx.unclearedBlocks.delete(task);
    if (!block || this.models.disputeReview === false || offLimitsDecisionOpenedFor(job.events, index + 1)) return null;
    const locked = ctx.redTests.get(task)?.path;
    const file = locked !== undefined && block.decision.files.includes(locked) ? locked : block.decision.files[0];
    if (file === undefined) return null;
    let outcome: OffLimitsVerdict | "unreadable" = "unreadable";
    let why = "the reply is not a readable verdict";
    const startedAt = Date.now();
    let callOutcome: "ok" | "invalid" | "error" = "error";
    let detail: string | undefined;
    const sink: ReplySink = { content: "", thinkingChars: 0 };
    try {
      await this.ensureReviewModel(job.id);
      const request = await this.offLimitsDecisionRequest(job, task, worktree, file, block.output);
      const content = await this.chatLogged(request, "off_limits_decision", 1, this.signalFor(job.id), sink, { jobId: job.id });
      const verdict = parseOffLimitsVerdict(content);
      if (verdict !== null) outcome = verdict;
      callOutcome = verdict === null ? "invalid" : "ok";
      if (verdict === null) detail = why;
    } catch (error) {
      if (this.stopped(job.id)) throw error;
      why = error instanceof Error ? error.message : String(error);
      detail = why;
    } finally {
      await this.restoreJobModel(job.id);
    }
    job.model_calls.push({
      at: now(),
      step: "off_limits_decision",
      model: this.reviewModelName,
      duration_ms: Date.now() - startedAt,
      outcome: callOutcome,
      ...requestRecord(sink), ...replyRecord(sink.content, sink.thinkingChars, REVIEW_REPLY_CLIP_CHARS),
      ...(detail === undefined ? {} : { detail }),
    });
    job.events.push({ at: now(), kind: "off_limits_decision", detail: offLimitsDecisionDetail(index + 1, file, block.check, outcome, why) });
    job.updated_at = now();
    this.save(job);
    return { outcome, file, redTest: file === locked, output: block.output };
  }

  /** FR243 (4): a new messages array: the decider's system prompt and one user message (task, scenario, file, failure, the task's diff so far). */
  private async offLimitsDecisionRequest(job: Job, task: PlannedTask, worktree: string, file: string, failureOutput: string): Promise<OllamaChatRequest> {
    const proposal = job.approved_scenarios?.proposal;
    const scenarios = task.scenarios.map((name) => {
      const sc = proposal?.scenarios.find((c) => c.name === name);
      return sc && proposal ? renderPlainText({ ...proposal, scenarios: [sc] }).text.split("\n").slice(1).join("\n").trim() : `Scenario: ${name}`;
    });
    let content = "(the file cannot be read)";
    try {
      content = readFileSync(join(worktree, file), "utf-8").split("\n").slice(0, 200).join("\n");
    } catch {}
    // the task's changes so far: tracked changes against HEAD (the task's commit comes only when it passes) and the files it added
    const diff = await git(worktree, ["diff", "HEAD"]);
    const added = await git(worktree, ["ls-files", "--others", "--exclude-standard"]);
    const addedFiles = added.code === 0 ? added.out.split("\n").filter((f) => f.trim() !== "") : [];
    const parts = [diff.code === 0 ? diff.out.trim() : "", ...addedFiles.map((f) => `New file ${f}:\n${(() => { try { return readFileSync(join(worktree, f), "utf-8"); } catch { return ""; } })()}`)].filter((p) => p !== "");
    const taskDiff = parts.length === 0 ? "(no changes yet)" : parts.join("\n").split("\n").slice(0, 200).join("\n");
    const failure = failureOutput.split("\n").slice(0, 40).join("\n");
    const user = [
      `The task's goal: ${task.goal}`,
      `The task's files: ${task.files.join(", ")}`,
      `The scenario${scenarios.length === 1 ? "" : "s"} the task covers:\n${scenarios.join("\n\n")}`,
      `The off-limits file ${file} (the task may not change it):\n${content}`,
      `The failure of the task's check (trimmed):\n${failure}`,
      `The task's changes so far:\n${taskDiff}`,
    ].join("\n\n");
    return {
      model: this.reviewModelName,
      messages: [
        {
          role: "system",
          content:
            "You decide for one coding task whether a file the task may not change should be changed. The task's check keeps failing and every failure points at that off-limits file, so the task's own code cannot fix it. You did not write the file or the code. " +
            "Decide from the task, the scenario, the file, the failure and the task's changes so far whether the FILE is what is wrong. " +
            "Answer allow if the file is wrong or needs changing for the check to pass. Answer keep if the task's code is at fault or the file is fine as it is. " +
            "Reply with JSON only: {\"verdict\": \"allow\" or \"keep\", \"reason\": one plain sentence saying why}.",
        },
        { role: "user", content: user },
      ],
      format: OFF_LIMITS_DECISION_SCHEMA,
      options: { num_ctx: this.jobNumCtx, num_predict: REVIEW_NUM_PREDICT, ...REVIEW_SAMPLING },
      think: false,
    };
  }

  /** FR71: the job becomes stuck with a stuck view: the failing check, its trimmed output, the steps tried. */
  private stuckWithView(job: Job, ctx: RunContext, task: PlannedTask, reason: string, stuck: (detail: string) => void): void {
    const failure = ctx.ladders.get(task)?.failure ?? ctx.last;
    job.stuck = {
      reason,
      failing_check: failure?.check ?? null,
      output: failure ? failureOutputForModel(failure.output, task.files) : "",
      steps_tried: [...ctx.steps],
    };
    stuck(reason);
  }

  /**
   * FR71's rung (FR67, amended 2026-10-23): the task's locked step definitions are sent back. The send-back is recorded (scenario,
   * why, trimmed output, the worker's last finish reason, the replaced files and the discarded task commits), the job branch and
   * worktree return to the job's starting commit, and the step definitions are rewritten through the whole FR67 chain with a fresh
   * MAX_STEP_DEFINITION_ATTEMPTS. Resolves with the owner-wait time of the rewrite once the new checks are frozen, else null (the
   * job is stuck, or was stopped or thrown away).
   */
  private async sendBackLockedChecks(
    job: Job,
    index: number,
    worktree: string,
    ctx: RunContext,
    scenario: string,
    failure: AttemptFailure,
    earlierAttempt: number,
    label: string,
    stuck: (detail: string) => void
  ): Promise<number | null> {
    const task = job.plan!.tasks[index];
    const frozen = job.frozen_checks;
    const base = job.worktree!.base_commit;
    // FR67 (amended 2026-10-24): during a fix round the reviewed work stays: only commits after the round's start are discarded.
    const roundBase = fixRoundBase(job);
    const at = now();
    const reason = `Scenario "${scenario}" kept failing on task ${index + 1} (attempts ${earlierAttempt} and 3), so its step definitions were sent back to be rewritten.`;
    let rewrite: StepDefinitionRewrite;
    try {
      if (!frozen) throw new Error("the job has no frozen checks");
      // Back to the last commit first, so the replaced files are read as frozen.
      await resetJobWorktree(worktree);
      ctx.tree++;
      // FR67 (amended 2026-10-24): a library file the owner allowed a replacement in (FR84) is re-applied in the reset branch, not rewritten.
      const allowedLibraryFiles = new Set(allowedLibraryRequests(job).map((r) => r.where));
      const replacedFiles = (frozen.commit ? await changedPathsBetween(worktree, base, frozen.commit) : frozen.files.map((f) => f.path)).filter((p) => !p.endsWith(".feature") && !allowedLibraryFiles.has(p));
      const replaced = replacedFiles.map((path) => ({ path, content: existsSync(join(worktree, path)) ? readFileSync(join(worktree, path), "utf8") : "" }));
      const discarded = (await commitsSince(worktree, roundBase ?? base)).filter((c) => c.sha !== frozen.commit);
      const output = failureOutputForModel(failure.output, task.files);
      const workerReason = failure.workerReason ?? "";
      job.locked_check_send_backs = [
        ...(job.locked_check_send_backs ?? []),
        { at, task: index, scenario, reason, output, worker_reason: workerReason, replaced_files: replacedFiles, discarded_commits: discarded, ...(frozen.commit ? { frozen_commit: frozen.commit } : {}), ...(roundBase ? { round_base: roundBase } : {}) },
      ];
      ctx.steps.push(`${label}: ${reason}`);
      job.events.push({ at, kind: "step_definitions_sent_back", detail: reason });
      // The rewrite is proven against the job's starting commit (in a fix round too; its files then go onto the round's start).
      await resetJobBranchTo(worktree, base);
      rewrite = {
        scenario,
        output,
        workerReason,
        replaced,
        featureHashes: new Map(frozen.files.filter((f) => f.path.endsWith(".feature")).map((f) => [f.path, f.sha256] as const)),
        pausedMs: 0,
        ...(roundBase ? { roundBase } : {}),
      };
    } catch (error) {
      this.stuckWithView(job, ctx, task, `Could not send the step definitions back: ${error instanceof Error ? error.message : String(error)}`, stuck);
      return null;
    }
    // The checks are unfrozen until the rewrite passes; protected tests came from the discarded task commits. In a fix round those
    // of the kept, reviewed commits stay; they are re-checked once the rewrite is on the round's start.
    job.frozen_checks = null;
    if (!roundBase) job.protected_tests = [];
    job.stage = "checking";
    job.current_task = null;
    job.waiting_for = null;
    job.updated_at = now();
    this.save(job);
    await this.writeAndProveChecks(job.id, rewrite);
    await this.keepRoundIfStuck(job.id, worktree, roundBase ?? undefined);
    const after = this.store.load(job.id);
    return after?.state === "running" && after.frozen_checks ? rewrite.pausedMs : null;
  }

  /**
   * FR67 (amended 2026-10-24): a rewrite in a fix round that ended stuck leaves the branch at the job's starting commit; it goes back
   * to the round's start, so the work the owner already reviewed stays on the branch (FR71 keeps the branch and commits).
   */
  private async keepRoundIfStuck(id: string, worktree: string, roundBase: string | undefined): Promise<void> {
    if (!roundBase) return;
    const job = this.store.load(id);
    if (job?.state !== "stuck") return;
    try {
      await resetJobBranchTo(worktree, roundBase);
      job.events.push({ at: now(), kind: "fix_round_restored", detail: `the branch went back to ${roundBase.slice(0, 7)}, where the fix round began` });
      job.updated_at = now();
      this.save(job);
    } catch (error) {
      job.events.push({ at: now(), kind: "fix_round_restore_failed", detail: error instanceof Error ? error.message : String(error) });
      this.save(job);
    }
  }

  /**
   * FR75 / FR73: a job interrupted or stopped while its locked step definitions were being rewritten restarts the rewrite (the
   * worktree is already at the starting commit), then the work starts over. The replaced files are read back from git.
   * In a fix round (FR67, amended 2026-10-24) the rewrite restarts at the job's starting commit too (the branch may have just gone
   * to the round's start when it was interrupted) and its files go onto the round's start, as recorded in the send-back.
   */
  private async resumeRewrite(id: string): Promise<void> {
    const job = this.store.load(id);
    const last = job?.locked_check_send_backs?.[job.locked_check_send_backs.length - 1];
    if (!job?.worktree || !job.approved_scenarios || !last) return;
    const worktree = job.worktree.path;
    if (last.round_base) await resetJobBranchTo(worktree, job.worktree.base_commit);
    // The first discarded task commit's parent holds the replaced files as they were frozen.
    const from = last.discarded_commits[0]?.sha;
    const replaced: Array<{ path: string; content: string }> = [];
    for (const path of last.replaced_files) {
      let content = "(its earlier content is not available after the restart)";
      for (const ref of [last.frozen_commit, from ? `${from}^` : undefined]) {
        if (!ref) continue;
        try {
          content = await fileAtCommit(worktree, ref, path);
          break;
        } catch {
          // try the next source, else keep the note
        }
      }
      replaced.push({ path, content });
    }
    const featurePath = `features/job-${id}.feature`;
    const featureHash = new Bun.CryptoHasher("sha256").update(job.approved_scenarios.feature).digest("hex");
    const rewrite: StepDefinitionRewrite = {
      scenario: last.scenario,
      output: last.output,
      workerReason: last.worker_reason,
      replaced,
      featureHashes: new Map([[featurePath, featureHash]]),
      pausedMs: 0,
      ...(last.round_base ? { roundBase: last.round_base } : {}),
    };
    await this.writeAndProveChecks(id, rewrite);
    await this.keepRoundIfStuck(id, worktree, last.round_base);
    const after = this.store.load(id);
    if (after?.state === "running" && after.frozen_checks) await this.runJob(id);
  }

  /**
   * FR71: one planner call (thinking off; one retry) to split a failing task into 2 or more smaller tasks
   * whose files are among its files and whose scenarios are among its scenarios (all of them covered).
   * The reply is checked as a plan is. Null when no usable split came back.
   */
  private async splitTask(job: Job, index: number, worktree: string, failure: AttemptFailure): Promise<PlannedTask[] | null> {
    const task = job.plan!.tasks[index];
    const unitRules = this.unitCommandRules(job, worktree);
    // A test file counts as existing only when tracked at the last commit: FR71 retries start from there (M51zzn).
    let trackedFiles: ReadonlySet<string> | undefined;
    try {
      const proc = Bun.spawn(["git", "ls-tree", "-r", "--name-only", "HEAD"], { cwd: worktree, stdout: "pipe", stderr: "ignore", stdin: "ignore" });
      const text = await new Response(proc.stdout).text();
      if ((await proc.exited) === 0) trackedFiles = new Set(text.split("\n").filter(Boolean));
    } catch {
      trackedFiles = undefined;
    }
    let reasons: string[] = [];
    for (let attempt = 1; attempt <= MAX_SPLIT_ATTEMPTS; attempt++) {
      const parts = [
        `The owner's request:\n${job.request}`,
        `The task that keeps failing:\n${JSON.stringify(task, null, 2)}`,
        `Its last failure: ${failure.reason}\n${failureOutputForModel(failure.output, task.files)}`,
      ];
      // FR242 (3): the split request carries the screen kit line too.
      if (hasScreenKit(worktree)) parts.push(SCREEN_KIT_CONTEXT_LINE);
      if (reasons.length > 0) parts.push(`Your previous split was rejected for these reasons; split again and fix every one:\n- ${reasons.join("\n- ")}`);
      const request: OllamaChatRequest = {
        model: this.jobModelName,
        messages: [
          {
            role: "system",
            content:
              "A task of a coding job keeps failing. Split it into 2 or more smaller tasks, in the order to do them. Each smaller task " +
              "has a goal, files to change chosen only from the failing task's files, and scenario " +
              "names chosen only from the failing task's scenarios; together they must name every one of its scenarios." +
              " " + NEW_TEST_SAME_TASK_RULE + " Reply with JSON only.",
          },
          { role: "user", content: parts.join("\n\n") },
        ],
        format: PLAN_FORM_SCHEMA,
        options: { num_ctx: this.jobNumCtx },
        think: false,
      };
      await this.ensureJobModel(job.id);
      const startedAt = Date.now();
      let outcome: "ok" | "invalid" | "error" = "error";
      let detail: string | undefined;
      let into: PlannedTask[] | null = null;
      let intoEvents: PlanAcceptEvent[] = [];
      const sink: ReplySink = { content: "", thinkingChars: 0 };
      try {
        const content = await this.chatLogged(request, "plan", attempt, this.signalFor(job.id), sink, { jobId: job.id, step: "split" });
        const checked = acceptPlanReply(content, {
          mode: "split",
          redGreen: job.task_rule === "red_green",
          runner: unitRules.runner,
          approvedScenarioNames: task.scenarios,
          approvedScenarios: job.approved_scenarios?.proposal.scenarios ?? [],
          checkUnitCommand: unitRules.check,
          ...(trackedFiles === undefined ? {} : { trackedFiles }),
          files: diskFilesView(worktree),
          parentTaskFiles: task.files,
          // FR224: the split replaces the failing task, so the job's files are the other tasks' (the sub-tasks' own are added by the check)
          jobFiles: [...new Set(job.plan!.tasks.flatMap((t, i) => (i === index ? [] : t.files)))],
        });
        if (checked.ok) {
          reasons = [];
          into = checked.tasks;
          intoEvents = checked.events;
          outcome = "ok";
          // FR253 (3): in a feature's later job (feature.index is 1-based) a sub-task whose checks already pass at HEAD was built by
          // an earlier job: it is left out, and a split with fewer than 2 sub-tasks left is refused so the planner is asked again.
          if (job.feature && job.feature.index > 1) {
            const left: PlannedTask[] = [];
            const done: string[] = [];
            for (const sub of checked.tasks) {
              const run = await this.runOnlyTaskChecks(job, index, sub);
              if (run?.ok === true) {
                done.push(sub.goal);
                job.events.push({ at: now(), kind: "task_split", detail: `split sub-task "${sub.goal}" left out: its checks already pass, earlier jobs built it` });
              } else left.push(sub);
            }
            if (done.length > 0 && left.length < 2) {
              reasons = done.map((goal) => `Sub-task "${goal}" is already done: its checks already pass, because earlier jobs built it. Leave it out and split only the work that is left.`);
              into = null;
              intoEvents = [];
              outcome = "invalid";
              detail = reasons.join("\n");
            } else if (done.length > 0) into = left;
          }
        } else {
          reasons = checked.reasons;
          outcome = "invalid";
          detail = reasons.join("\n");
        }
      } catch (error) {
        detail = error instanceof Error ? error.message : String(error);
        reasons = [`The model call failed: ${detail}`];
      }
      job.model_calls.push({ at: now(), step: "split", model: this.jobModelName, duration_ms: Date.now() - startedAt, outcome, ...requestRecord(sink), ...replyRecord(sink.content, sink.thinkingChars), ...(detail === undefined ? {} : { detail }) });
      job.updated_at = now();
      if (into) {
        for (const e of intoEvents) job.events.push({ at: now(), kind: e.kind as Job["events"][number]["kind"], detail: e.detail });
      }
      this.save(job);
      if (into) return into;
    }
    return null;
  }

  /**
   * FR247 (3): the repair context knownRepairsFirst builds for `file` and `output`, kept in one place so the question path decides
   * "the container-text-widened pattern holds" with the same conditions.
   */
  private async repairContext(job: Job, ctx: RunContext, taskIndex: number | null, output: string, opts: { lockedRedTest?: string; serverFiles?: readonly string[] }): Promise<RepairContext> {
    const worktree = job.worktree!.path;
    const task = taskIndex === null ? undefined : job.plan!.tasks[taskIndex];
    const serverFiles = [...new Set(["bunfig.toml", DOM_TEST_PRELOAD_FILE, JEST_DOM_PRELOAD_FILE, RTL_CLEANUP_PRELOAD_FILE, JEST_DOM_TYPES_FILE, ...(opts.serverFiles ?? [])])];
    const status = await git(worktree, ["status", "--porcelain", "--untracked-files=all"]);
    const changedFiles = status.code === 0 ? status.out.split("\n").filter((l) => l.length > 3).map((l) => l.slice(3).trim()) : [];
    const lockedRedBase = await this.lockedRedBase(job, ctx, opts.lockedRedTest);
    return { worktree, output, lockedRedTest: opts.lockedRedTest, serverFiles, changedFiles, taskFiles: task ? this.taskFiles(job, task) : [], screenKit: hasScreenKit(worktree), protectedTests: (job.protected_tests ?? []).map((t) => t.path), scenarioTexts: scenarioTextsOf(job.approved_scenarios?.plain_text.steps ?? []), ...(lockedRedBase === undefined ? {} : { lockedRedBase }) };
  }

  /**
   * FR249 (2): when the locked red test was locked over an earlier task's protected test at the same path, the earlier content: the
   * file as last committed (the task's red test is committed only with the task). Undefined otherwise.
   */
  private async lockedRedBase(job: Job, ctx: RunContext, lockedRedTest: string | undefined): Promise<string | undefined> {
    if (!job.worktree || lockedRedTest === undefined || !ctx.sharedLockedTests.has(lockedRedTest)) return undefined;
    const head = await git(job.worktree.path, ["show", `HEAD:${lockedRedTest}`]);
    return head.code === 0 ? head.out : undefined;
  }

  /**
   * FR247 (3): at the ladder's question point, the file of an earlier job's protected test whose failure in `failure` is the
   * container-text-widened pattern (the known repair's own applies(), the same context), with the fixed question for it; else null.
   */
  private async containerTextWidenOffer(job: Job, index: number, ctx: RunContext, failure: AttemptFailure): Promise<{ file: string; question: string; rctx: RepairContext; decision: BlockDecision } | null> {
    if (!job.plan || !job.worktree || failure.check === null) return null;
    const repair = KNOWN_REPAIRS.find((r) => r.name === "container-text-widened");
    if (!repair) return null;
    try {
      const task = job.plan.tasks[index];
      const opts = { lockedRedTest: ctx.redTests.get(task)?.path };
      // FR249 (2): a red test locked over an earlier task's protected test is not skipped; its failures count at the attempt's end
      const shared = opts.lockedRedTest !== undefined && ctx.sharedLockedTests.has(opts.lockedRedTest);
      let decision = this.offLimitsBlock(job, ctx, index, failure.check, failure.output, opts);
      if (!decision?.blocked && shared) decision = this.offLimitsBlock(job, ctx, index, failure.check, failure.output, { ...opts, attemptEnd: true });
      if (!decision?.blocked) return null;
      const rctx = await this.repairContext(job, ctx, index, failure.output, opts);
      for (const file of decision.files) {
        if ((file === opts.lockedRedTest && !shared) || !repair.applies(file, decision, rctx)) continue;
        const source = readFileSync(join(job.worktree.path, file), "utf-8");
        const first = fixableTextFailures(file, decision, rctx, source)?.[0];
        if (!first) continue;
        const extra = first.received.replace(first.expected, "").trim();
        return { file, rctx, decision, question: `Task ${index + 1} ("${task.goal}") fails only because an earlier job's locked check expects the exact text "${first.expected}", and the item now also shows "${extra}". How should I go on?` };
      }
    } catch {
      return null;
    }
    return null;
  }

  /**
   * FR247 (4): the owner chose to widen the earlier job's text check: the container-text-widened rewrite (the same scope as the known
   * repair), committed, with the protected hash and stored red test kept in step. Null when done (the ladder checks again); otherwise why not.
   */
  private async widenEarlierCheck(job: Job, index: number, ctx: RunContext, offer: { file: string; rctx: RepairContext; decision: BlockDecision }, failure: AttemptFailure): Promise<string | null> {
    const repair = KNOWN_REPAIRS.find((r) => r.name === "container-text-widened")!;
    const worktree = job.worktree!.path;
    const ran = await repair.run(offer.file, offer.decision, await this.repairContext(job, ctx, index, failure.output, { lockedRedTest: offer.rctx.lockedRedTest }));
    if (ran.outcome === "unchanged") return `The owner chose to widen the earlier check in ${offer.file}, but it had nothing to widen.`;
    if (ran.commit?.length) {
      try {
        await this.commitUnlessStopped(job.id, worktree, ran.commit, `ken-code: known repair container-text-widened (owner)`);
      } catch (error) {
        if (this.stopped(job.id)) throw error;
        return `The owner chose to widen the earlier check in ${offer.file}, but the commit failed: ${error instanceof Error ? error.message : String(error)}`;
      }
    }
    this.keepProtectedFileInStep(job, ctx, offer.file, offer.rctx.lockedRedTest);
    job.events.push({ at: now(), kind: "container_text_widened_by_owner", detail: `task ${index + 1}: widened the exact container text checks of ${offer.file} (the owner chose it)` });
    job.updated_at = now();
    this.save(job);
    return null;
  }

  /**
   * FR247 (2): a repaired protected test of an earlier task keeps its protected hash and stored red test in step with the file.
   * `redBefore` collects each stored red test's earlier content so a failed repair can put it back.
   */
  private keepProtectedFileInStep(job: Job, ctx: RunContext, file: string, lockedRedTest?: string, redBefore?: Map<{ path: string; content: Buffer }, Buffer>): void {
    const worktree = job.worktree!.path;
    // FR249 (2): the same-file case (the locked red test was locked over an earlier task's protected test) is kept in step too
    const sharedFile = file === lockedRedTest && ctx.sharedLockedTests.has(file);
    if (!(job.protected_tests ?? []).some((t) => t.path === file) || (file === lockedRedTest && !sharedFile) || !existsSync(join(worktree, file))) return;
    job.protected_tests = lockRedTest(job.protected_tests, file, sha256Of(join(worktree, file)));
    for (const red of ctx.redTests.values()) {
      if (red.path !== file) continue;
      if (redBefore && !redBefore.has(red)) redBefore.set(red, red.content);
      red.content = readFileSync(join(worktree, file));
    }
  }

  /**
   * FR71: one model call (one retry) for a multiple-choice question about the failing task, else the fixed
   * options; the job then waits for you until `answerTaskQuestion`. Waiting time does not count toward the
   * job time budget. Resolves with the question and the chosen option.
   */
  private async askTaskQuestion(job: Job, index: number, failure: AttemptFailure, ctx: RunContext): Promise<{ question: string; option: string }> {
    const task = job.plan!.tasks[index];
    let asked: { question: string; options: string[] } | null = null;
    for (let attempt = 1; attempt <= MAX_TASK_QUESTION_ATTEMPTS && !asked; attempt++) {
      const request: OllamaChatRequest = {
        model: this.jobModelName,
        messages: [
          {
            role: "system",
            content:
              "A task of a coding job keeps failing after retries. Ask the owner one short multiple-choice question about how to proceed " +
              "with this task, with 2 to 4 options in plain words. Reply with JSON only.",
          },
          { role: "user", content: `The owner's request:\n${job.request}\n\nThe task:\n${JSON.stringify(task, null, 2)}\n\nIts last failure: ${failure.reason}\n${failureOutputForModel(failure.output, task.files)}` },
        ],
        format: TASK_QUESTION_SCHEMA,
        options: { num_ctx: this.jobNumCtx },
        think: false,
      };
      await this.ensureJobModel(job.id);
      const startedAt = Date.now();
      let outcome: "ok" | "invalid" | "error" = "error";
      let detail: string | undefined;
      const sink: ReplySink = { content: "", thinkingChars: 0 };
      try {
        const content = await this.chat(request, this.signalFor(job.id), sink, { jobId: job.id, step: "task_question" });
        let parsed: { question?: unknown; options?: unknown } | null = null;
        try {
          parsed = JSON.parse(content);
        } catch {
          parsed = null;
        }
        const q = parsed?.question;
        const o = parsed?.options;
        if (
          typeof q === "string" && q.trim() !== "" &&
          Array.isArray(o) && o.length >= 2 && o.length <= 4 && o.every((x) => typeof x === "string" && x.trim() !== "")
        ) {
          // FR245 (3): no model-written stop option is stored; at most three model options, then "Stop the job" last. When none is left, the fixed options are used.
          // FR249 (3): nor an option the server cannot carry out (a raised turn, attempt or time limit; a split of a task that was already split).
          const alreadySplit = ctx.splitParents.has(task) || job.task_splits.some((s) => s.into.some((sub) => sub === task || sub.goal === task.goal));
          const kept = carriableTaskOptions((o as string[]).map((x) => x.trim()).filter((x) => !meansStop(x)), alreadySplit).slice(0, 3);
          asked = { question: q.trim(), options: kept.length > 0 ? [...kept, STOP_OPTION] : [...FALLBACK_TASK_OPTIONS] };
          outcome = "ok";
        } else {
          outcome = "invalid";
          detail = "The reply was not a question with 2 to 4 options.";
        }
      } catch (error) {
        detail = error instanceof Error ? error.message : String(error);
      }
      job.model_calls.push({ at: now(), step: "task_question", model: this.jobModelName, duration_ms: Date.now() - startedAt, outcome, ...requestRecord(sink), ...replyRecord(sink.content, sink.thinkingChars), ...(detail === undefined ? {} : { detail }) });
    }
    const { question, options } = asked ?? { question: `Task ${index + 1} ("${task.goal}") keeps failing. How should I go on?`, options: [...FALLBACK_TASK_OPTIONS] };
    return this.waitForTaskAnswer(job, index, ctx, question, options);
  }

  /** The tail of every task question: the job waits for the owner's answer (`answerTaskQuestion`) and the waiting time is not counted. */
  private async waitForTaskAnswer(job: Job, index: number, ctx: RunContext, question: string, options: string[]): Promise<{ question: string; option: string }> {
    const at = now();
    const pending: TaskQuestion = { at, task: index, question, options, decision: null };
    job.task_question = pending;
    job.state = "waiting_for_you";
    job.waiting_for = "task_question";
    job.updated_at = at;
    job.events.push({ at, kind: "task_question", detail: `task ${index + 1}: ${question}` });
    this.save(job);
    const clock = this.limits.clock ?? Date.now;
    const pausedAt = clock();
    const option = await new Promise<string>((resolve) => this.questionWaiters.set(job.id, { job, resolve }));
    ctx.paused += clock() - pausedAt;
    return { question, option };
  }

  /**
   * One attempt (FR71) at one task: a fresh conversation of worker turns. True when the task passed its
   * checks; "budget" when the job time budget ran out; otherwise why the attempt failed (turn cap, task
   * wall-clock limit, loop guard). `failure` and `chosen` are the previous attempt's failure and the
   * owner's answer to a task question. Every worker call runs with thinking off (FR81).
   */
  private async workTask(
    job: Job,
    index: number,
    worktree: string,
    ctx: RunContext,
    attempt: { failure: AttemptFailure | null; chosen: string | null }
  ): Promise<true | "budget" | AttemptFailure> {
    const task = job.plan!.tasks[index];
    const label = `Task ${index + 1} ("${task.goal}")`;
    // FR118: a red/green task works in a red stage (only its test file, the test must fail), then a green stage; others keep the single flow.
    const redGreen = usesRedGreen(job.task_rule, task, keepsWorkingNames(job));
    const testFile = task.test_file ?? "";
    let redTest = redGreen ? ctx.redTests.get(task) ?? null : null;
    if (redTest) {
      // a reset to the last commit removed or reverted the uncommitted protected test file: put it back as written
      mkdirSync(dirname(join(worktree, redTest.path)), { recursive: true });
      writeFileSync(join(worktree, redTest.path), redTest.content);
    }
    // FR232 A1: an attempt starts on a tree that may have been reset, restored or had packages put back since the last run
    ctx.tree++;
    let stage: "single" | "red" | "green" = !redGreen ? "single" : redTest ? "green" : "red";
    /** FR208 (2): set once this attempt has sent a red-stage finish with no test change back to the worker; a second one fails the attempt. */
    let noTestChangeBounced = false;
    // FR71: a retry starts a fresh conversation that carries the previous failure and the owner's choice.
    const previous = attempt.failure;
    // FR206 (2): after a reset for a fresh retry or a split, the packages the owner allowed come back before the first prompt is built.
    const afterReset = ctx.restorePackages;
    // FR234 (1): a resume reset the worktree too, so its first attempt restores the same way (the test set-up decision keeps reading `afterReset` alone).
    const resetBeforeAttempt = afterReset || ctx.restoreOnResume;
    const restored = resetBeforeAttempt ? await this.restoreAllowedPackages(job, index, worktree) : { specs: [], files: [] };
    ctx.restorePackages = false;
    ctx.restoreOnResume = false;
    // FR207 (1): the reset also removed the test set-up the server made for the red test (screen preload, jest-dom matchers and types); it comes back before the first prompt.
    const testSetup = await this.writeTestSetup(
      job,
      index,
      worktree,
      testFile,
      testSetupAfterReset({ language: this.testSetupLanguage(job), redTestRestored: redTest !== null, afterReset, testSource: this.readTestSource(worktree, testFile) })
    );
    const ladderNotes =
      (previous
        ? `\n\nThe previous attempt failed: ${previous.reason}${previous.check ? `\n${failureOutputForModel(previous.output, task.files)}` : ""}`
        : "") +
      (attempt.chosen === NO_ANSWER_OPTION
        ? `\n\nThe owner gave no answer to the question about this task. Choose the way you judge best.`
        : attempt.chosen
          ? `\n\nThe owner chose: ${attempt.chosen}`
          : "") +
      (restored.specs.length > 0 ? `\n\nAlready installed for this job: ${restored.specs.join(", ")}. Do not ask for them again.` : "");
    const contentsOf = (files: string[]) =>
      files.map((f) => {
        const full = join(worktree, f);
        const text = existsSync(full) ? readFileSync(full, "utf-8").slice(0, MAX_FILE_CHARS) : "(new file, does not exist yet)";
        return `--- ${f}\n${text}`;
      });
    const contents = contentsOf(task.files);
    /** The files the worker's edits may touch in the current stage. */
    // FR224: red writes only the task's test file (red first); green and single-stage work may change any of the job's files.
    const allowed = this.taskFiles(job, task);
    // FR243 (4): an off-limits file the review model allowed this task is changeable in the red stage too (a red-stage block it caused can be fixed)
    const allowedOffLimits = this.offLimitsAllowedFor(job, task);
    const editable = () => (stage === "red" ? (allowedOffLimits !== null && allowedOffLimits !== testFile ? [testFile, allowedOffLimits] : [testFile]) : allowed);
    const greenNote = (): string =>
      `This is the green stage. The test file ${testFile} was written in the red stage and is protected: you may not change it. Make the test pass by changing only this job's files.\nFiles you may change (this job's files): ${allowed.join(", ")}\nEdit form per file:\n${allowed.map((f) => editFormNote(worktree, f, 0)).join("\n")}\n\nThe protected test file (read-only):\n${contentsOf([testFile]).join("\n\n")}\n\nThe task's files:\n${contents.join("\n\n")}`;
    // FR242 (3): the task context says the screen kit is set up, once, when the worktree holds it.
    const screenKitNote = hasScreenKit(worktree) ? `\n\n${SCREEN_KIT_CONTEXT_LINE}` : "";
    const messages: OllamaChatRequest["messages"] = [
      {
        role: "system",
        content:
          "You change code in a project, one action per turn. Reply with JSON only, exactly one action: " +
          '{"action":"read","path","start_line","end_line"} shows those lines of a file; ' +
          '{"action":"search","query","path"?} finds a text in the project (or only in `path`); ' +
          '{"action":"edit","path","search","replace"} replaces the text `search` in one of the task\'s files with `replace` ' +
          "(copy `search` from the file; small whitespace differences are forgiven, and it must match one place only); " +
          '{"action":"edit","path","content"} writes the whole new file text, and is the only edit form for a new or short file ' +
          "or one whose search/replace edits failed twice (the first message says which form each file takes). After each edit its file is linted and typechecked and you see the result; " +
          '{"action":"check","check":"lint"|"typecheck"|"unit"|"scenarios"} runs that one check and shows the result; ' +
          '{"action":"check","command"} runs one test, typecheck, lint or format command by its text (no shell) and shows the result; ' +
          "only the project's own commands and its language's tools are allowed, git and network commands are refused; " +
          '{"action":"add_package","registry":"npm"|"pypi","package","version","reason"} asks the owner to add one dependency at one exact version ' +
          '(npm for TypeScript, pypi for Python); the job waits for their answer, and you are told whether it was installed or refused; ' +
          '{"action":"finish","summary"} says the task is done; the checks decide whether it is. Paths are relative to the project folder.',
      },
      {
        role: "user",
        content:
          stage === "red"
            ? `This is the red stage. Goal: ${task.goal}\nUnit tests: ${task.unit_test_command}\nScenarios: ${task.scenarios.join("; ")}\nWrite or extend only the task's test file ${testFile}. You may not change any other file in this stage. The test must fail because the code is not written yet; a test that passes now is rejected. When your test fails because the code is missing, send finish.\nEdit form: ${editFormNote(worktree, testFile, 0)}\n\nThe test file:\n${contentsOf([testFile]).join("\n\n")}\n\nThe task's files (read-only now, you change them in the green stage):\n${contents.join("\n\n")}${ladderNotes}${screenKitNote}`
            : stage === "green"
              ? `Goal: ${task.goal}\nUnit tests: ${task.unit_test_command}\nScenarios: ${task.scenarios.join("; ")}\n${greenNote()}${ladderNotes}${screenKitNote}`
              : `Goal: ${task.goal}\nUnit tests: ${task.unit_test_command}\nScenarios: ${task.scenarios.join("; ")}\nFiles you may change (this job's files): ${allowed.join(", ")}\nEdit form per file:\n${allowed.map((f) => editFormNote(worktree, f, 0)).join("\n")}\n\n${contents.join("\n\n")}${ladderNotes}${screenKitNote}`,
      },
    ];
    const turnCap = this.limits.taskTurnCap ?? MAX_TASK_TURNS;
    const wallMs = this.limits.taskWallMs ?? MAX_TASK_WALL_MS;
    const clock = this.limits.clock ?? Date.now;
    const attemptStart = clock();
    /** FR70: time spent waiting for the owner's package answer does not count against the wall-clock limit. */
    let pausedMs = 0;
    /** FR70: manifest files an allowed, successful install changed; the file guard accepts them for this task only. */
    // FR241 (2): with no reset the files of an install the owner allowed in an earlier attempt of this task are still changed; after a reset the restore above supplied them.
    if (resetBeforeAttempt) ctx.allowedInstallFiles.delete(task);
    const carriedInstallFiles = ctx.allowedInstallFiles.get(task) ?? new Set<string>();
    ctx.allowedInstallFiles.set(task, carriedInstallFiles);
    const manifestFiles: string[] = [...new Set([...restored.files, ...testSetup.files, ...carriedInstallFiles])];
    /** FR193 (1): the attempt's last failed edit-time lockfile sync; the commit-time sync reuses it at most once, for the same manifest text. */
    let failedEditSync: { manifestText: string | null; failure: string } | null = null;
    const failedApplies = new Map<string, number>();
    const history: TurnRecord[] = [];
    const budgetMs = this.limits.jobBudgetMs ?? MAX_JOB_MS;
    /** FR71: the attempt's last check failure, if any. */
    let lastCheck: { check: CheckName; scenarios: string[]; output: string } | null = null;
    /** FR67 (amended 2026-10-23): the summary of the worker's last finish action in this attempt. */
    let lastFinish: string | undefined;
    /** FR201 (3): a worker edit to the protected test file was refused during this attempt. */
    let refusedTestEdit = false;
    /** FR206 (1): the worker's last action in this attempt was a passing named `unit` check. */
    let lastActionPassedUnit = false;
    /** FR249 (2): the output of the worker's last action when it was a failing run of the unit check or the task's unit test command. */
    let lastUnitFailure: string | null = null;
    /** FR206 (2): the packages whose repeat request was already answered for free in this attempt (a further repeat uses a turn). */
    const freeRepeats = new Set<string>();
    /** The success ending shared by a finish and a cap finish: record green, mark the task checked, refactor. */
    const completeTask = async (guarded: { sha: string }): Promise<true> => {
      if (redTest) this.recordStage(job, index, ctx, "green", "passed", guarded.sha.slice(0, 7));
      job.events.push({ at: now(), kind: "task_checked", detail: `task ${index + 1}` });
      this.save(job);
      if (redTest && this.limits.refactor) await this.refactorTask(job, index, worktree, ctx);
      return true;
    };
    const failed = (reason: string, loopGuard = false): AttemptFailure => {
      // FR243 (2): a green attempt ends with the task still failing: a mismatch in the locked red test now counts as off limits
      // No known repair fixes an assertion mismatch, so there is nothing to run before the attempt ends
      if (stage === "green" && lastCheck && lastCheck.check !== "red") {
        // FR243 (4), owner decision 2026-11-16 ("Use it more widely"): the block is remembered, so the attempt-end decision opens at the
        // FIRST attempt that ends this way (FR223's fixed rules first, then the one review-model decision); this replaces FR223's
        // "same failure 2 attempts in a row" trigger. Within the attempt a mismatch stayed ordinary red-green (not blocked).
        const block = this.offLimitsBlock(job, ctx, index, "green", lastCheck.output, { lockedRedTest: redTest?.path, serverFiles: manifestFiles, attemptEnd: true });
        if (block?.blocked) this.rememberUnclearedBlock(ctx, task, block, "green", lastCheck.output);
      }
      return failedBase(reason, loopGuard);
    };
    const failedBase = (reason: string, loopGuard = false): AttemptFailure => ({
      ...(refusedEditSendBack({
        redHeld: redTest !== null,
        green: stage === "green",
        refusedTestEdit,
        wentBack: ctx.redGoBacks.has(task),
        scenariosClash: ctx.scenarioClashes.has(task),
        loopGuard,
        attempts: ctx.ladders.get(task)?.attempts ?? 0,
      })
        ? { sendBack: true as const }
        : {}),
      ...(lastCheck ? { reason, check: lastCheck.check, scenarios: lastCheck.scenarios, output: lastCheck.output } : { reason, check: null, scenarios: [], output: reason }),
      ...(lastFinish === undefined ? {} : { workerReason: lastFinish }),
    });
    for (let turn = 1; turn <= turnCap; turn++) {
      if (clock() - ctx.start - ctx.paused >= budgetMs) return "budget";
      if (clock() - attemptStart - pausedMs >= wallMs) {
        return failed(`${label} reached its ${wallMs === MAX_TASK_WALL_MS ? "8" : String(wallMs / 60000)} minute time limit.`);
      }
      const request: OllamaChatRequest = {
        model: this.jobModelName,
        messages: [...messages],
        format: WORKER_ACTION_SCHEMA,
        options: { num_ctx: this.jobNumCtx, num_predict: JOB_NUM_PREDICT },
        think: false,
        keep_alive: -1,
      };
      await this.ensureJobModel(job.id);
      const startedAt = Date.now();
      let outcome: "ok" | "invalid" | "error" = "error";
      let detail: string | undefined;
      let content = "";
      let feedback = "";
      let finished = false;
      let action: string | null = null;
      let isError = false;
      /** M63zza / FR147: a unit check that fails in the red stage is the wanted outcome, not an error turn. */
      let redUnitFailure = false;
      lastActionPassedUnit = false;
      lastUnitFailure = null;
      let callMs: number | undefined;
      let cutOff = false;
      const sink: ReplySink = { content: "", thinkingChars: 0 };
      try {
        content = await this.chatLogged(request, "worker", turn, this.signalFor(job.id), sink, { jobId: job.id });
        callMs = Date.now() - startedAt;
        const parsed = parseWorkerAction(content);
        if (!("error" in parsed)) action = canonicalAction(parsed.action);
        if ("error" in parsed) {
          outcome = "invalid";
          detail = parsed.error;
          feedback = parsed.error;
          const cap = request.options?.num_predict;
          if (sink.doneReason === "length" || (sink.evalCount !== undefined && sink.evalCount === cap)) {
            cutOff = true;
            detail = `Your reply was cut off at the length limit (${cap} tokens) before it gave an action. Reply with one JSON action only, and keep any thinking short.`;
            feedback = detail;
            job.events.push({
              at: now(),
              kind: "worker_reply_cut_off",
              detail: `task ${index + 1} turn ${turn}: stopped at ${sink.evalCount ?? "?"} of ${cap} tokens (done_reason ${sink.doneReason ?? "none"})`,
            });
          }
        } else if (parsed.action.action === "edit") {
          const manifestBefore = this.manifestTextBefore(job, worktree, parsed.action.path);
          const result = applyEdit(worktree, editable(), parsed.action, failedApplies);
          outcome = result.ok ? "ok" : "invalid";
          if (!result.ok) detail = result.text;
          if (!result.ok && stage === "green" && testFile !== "" && parsed.action.path.replace(/^\.\//, "") === testFile.replace(/^\.\//, "")) refusedTestEdit = true;
          feedback = result.text;
          if (result.ok) {
            ctx.tree++; // FR232 A1: an applied edit moves the tree on
            // FR193 (1): a dependency edit to the manifest re-installs at once, so node_modules and the lockfile follow it
            const resync = manifestBefore ? await this.syncAfterManifestEdit(job, index, worktree, manifestBefore) : null;
            if (resync) {
              feedback += `\n${resync.text}`;
              if (resync.ok) manifestFiles.push(...MANIFEST_FILES[resync.registry]);
              else isError = true;
              failedEditSync = resync.ok ? null : { manifestText: resync.manifestText, failure: resync.text };
            }
            const project = this.resolveProject(job.project);
            if (project) {
              const defaults = project.language === "python" ? PYTHON_FILE_COMMANDS : TYPESCRIPT_FILE_COMMANDS;
              const fileCommands = { lint_file: project.commands?.lint_file ?? defaults.lint_file, typecheck_file: project.commands?.typecheck_file ?? defaults.typecheck_file };
              // FR213 (2), (3): in the red stage an edit of the test file is checked knowing what the red check repairs or accepts itself
              const red = stage === "red" && testFile !== "" && pathKey(parsed.action.path) === pathKey(testFile) ? await this.redEditHandled(job, index, worktree, testFile) : undefined;
              const fileChecks = await runFileChecks(worktree, fileCommands, parsed.action.path, undefined, red);
              feedback += `\n${fileChecks}`;
              if (/check of .* (failed \(|did not finish)/.test(fileChecks)) isError = true;
            }
          }
        } else if (parsed.action.action === "read" || parsed.action.action === "search") {
          const result = parsed.action.action === "read" ? readRange(worktree, parsed.action) : searchFiles(worktree, parsed.action);
          outcome = result.ok ? "ok" : "invalid";
          if (!result.ok) detail = result.text;
          feedback = result.text;
        } else if (parsed.action.action === "check") {
          const project = this.resolveProject(job.project);
          const commands = project?.commands ?? (project?.language === "python" ? PYTHON_COMMANDS : project ? TYPESCRIPT_COMMANDS : null);
          const language = project?.language === "python" ? "python" : "typescript";
          const timeoutMs = this.limits.workerCommandTimeoutMs ?? CHECK_TIMEOUT_MS;
          // FR209 (3): a Playwright spec is kept out of bun test before the worker's own check too.
          const playwright = language === "typescript" ? this.ignorePlaywrightSpecs(job, index, worktree) : { files: [] as string[], feedback: "" };
          manifestFiles.push(...playwright.files);
          const result = !commands
            ? { ok: false, failed: false, text: `Project "${job.project}" can no longer be found, so the check cannot run.` }
            : "command" in parsed.action
              ? await runCommandAction(worktree, commands, language, task, parsed.action.command, timeoutMs)
              : await runCheckAction(worktree, commands, language, task, parsed.action.check, timeoutMs);
          outcome = result.ok ? "ok" : "invalid";
          if (!result.ok) detail = result.text;
          feedback = playwright.feedback ? `${result.text}\n${playwright.feedback}` : result.text;
          if (result.failed) isError = true;
          if (stage === "green" && "check" in parsed.action && parsed.action.check === "unit" && result.ok && !result.failed) lastActionPassedUnit = true;
          if (stage === "green" && result.failed && redActionRunsUnit(task.unit_test_command, parsed.action)) lastUnitFailure = "ran" in result && result.ran ? result.ran.output : result.text;
          if (stage === "red" && result.failed) {
            // M63zza / FR147: tell the worker a failing test is what red wants, and do not count the turn as an error
            if (redActionRunsUnit(task.unit_test_command, parsed.action)) {
              redUnitFailure = true;
              isError = false;
              feedback += `\n${ruleFeedback("red-unit-failure-wanted")}`;
            }
          }
          // FR69: every command the worker had run is kept in the job record; a refused one was not run.
          if ("ran" in result && result.ran) {
            job.checks.push({ at: now(), task: index, check: "worker_command", ...result.ran });
            // FR232 A1, A2: under a locked red test the worker's own unit and scenarios runs feed the FR200 (2) clash guard; a completed clash goes back to red before the next turn
            const clash = stage === "green" && redTest && commands ? this.workerRunClash(job, index, ctx, redTest.path, commands, parsed.action, result.ran, result.text) : null;
            if (clash) {
              feedback = await this.sendBackScenariosClash(job, index, worktree, ctx, testFile, clash);
              redTest = null;
              stage = "red";
            }
          }
        } else if (parsed.action.action === "add_package") {
          const language = this.resolveProject(job.project)?.language === "python" ? "python" : "typescript";
          const checked = validatePackageRequest(parsed.action, language);
          if (!checked.ok) {
            // An invalid request does not pause the job: it is an invalid turn like any other.
            outcome = "invalid";
            detail = checked.error;
            feedback = checked.error;
          } else if (checked.request.registry === "npm" && isScreenKitPackage(checked.request.package) && hasScreenKit(worktree)) {
            // FR242 (3): on a screen kit project the kit's packages count as allowed: answered at once, no question, no install; the first such answer per package costs no turn.
            const name = checked.request.package;
            const kitVersion = screenKitPackageVersion(name);
            outcome = "ok";
            feedback = `${name} is part of the screen kit and already installed${kitVersion ? ` (version ${kitVersion})` : name === "happy-dom" ? " (it comes with @happy-dom/global-registrator)" : ""}; use it as it is.`;
            const spec = `${checked.request.registry}:${name}`;
            if (!freeRepeats.has(spec)) {
              freeRepeats.add(spec);
              turn--;
            }
          } else if (this.alreadyInstalled(job, worktree, checked.request)) {
            // FR206 (2): the owner already allowed this exact package and it is in the manifest, so the answer is at once; the first such repeat per package costs no turn.
            outcome = "ok";
            feedback = `${checked.request.package}@${checked.request.version} is already installed`;
            const spec = `${checked.request.registry}:${checked.request.package}`;
            if (!freeRepeats.has(spec)) {
              freeRepeats.add(spec);
              turn--;
            }
          } else {
            const pausedAt = clock();
            const answered = await this.waitForPackageAnswer(job, index, checked.request);
            pausedMs += clock() - pausedAt;
            ctx.paused += clock() - pausedAt;
            outcome = "ok";
            const spec = `${answered.package}@${answered.version}`;
            if (answered.decision?.kind === "allow" || answered.decision?.kind === "auto_allowed") {
              const installed = await this.installPackage(job, index, worktree, answered);
              ctx.tree++; // FR232 A1: an install changes the tree
              feedback = installed.text;
              if (installed.ok) {
                manifestFiles.push(...MANIFEST_FILES[answered.registry]);
                for (const f of MANIFEST_FILES[answered.registry]) carriedInstallFiles.add(f);
              } else isError = true;
              if (installed.ok) {
                const setUp = await this.setUpAfterInstall(job, index, worktree, answered, language);
                manifestFiles.push(...setUp.files);
                for (const f of setUp.files) carriedInstallFiles.add(f);
                feedback += setUp.feedback;
              }
            } else if (answered.decision?.kind === "no_answer") {
              feedback = `The owner gave no answer about ${answered.registry} package ${spec}, so it was not added. Continue the task without it.`;
            } else {
              feedback = `The owner refused ${answered.registry} package ${spec}. Continue the task without it.`;
            }
          }
        } else {
          outcome = "ok";
          finished = true;
          lastFinish = parsed.action.action === "finish" ? parsed.action.summary : undefined;
        }
      } catch (error) {
        detail = error instanceof Error ? error.message : String(error);
        feedback = `The model call failed: ${detail}`;
      }
      if (outcome !== "ok" && !redUnitFailure) isError = true;
      const at = now();
      job.model_calls.push({
        at,
        step: "worker",
        model: this.jobModelName,
        duration_ms: callMs ?? Date.now() - startedAt,
        outcome,
        ...requestRecord(sink), ...replyRecord(sink.content, sink.thinkingChars),
        ...(detail === undefined ? {} : { detail }),
        ...(cutOff ? { cut_off: true } : {}),
      });
      job.updated_at = at;
      if (content) messages.push({ role: "assistant", content });
      if (finished && stage === "red") {
        // FR184 (3): a test that draws a screen gets the simulated page before its red check; the server's files do not count as the worker's changes.
        const redSetup = await this.domPreloadForTest(job, index, worktree, testFile);
        manifestFiles.push(...redSetup.files);
        const red = await this.checkRed(job, index, worktree, ctx, [...new Set(manifestFiles)], !noTestChangeBounced);
        {
          // FR243 (5): a red-stage run whose every failure is in a file the task may not change; the red test itself is still the worker's to fix here
          const failing = [...red.runs].reverse().find((r) => r.exit_status !== 0);
          const redCheck = failing && /error TS\d+/.test(failing.output) ? "typecheck" : "red";
          const block = failing ? this.offLimitsBlock(job, ctx, index, redCheck, failing.output, { serverFiles: manifestFiles, redStage: true }) : null;
          // FR243 (2), (4): checkRed already ran the known fixes, so a block still here is uncleared: it is remembered for the decision at
          // the end of this red attempt (the same once-per-task decision as at green); a red that held or a run not blocked forgets it
          this.rememberUnclearedBlock(ctx, task, red.ok ? null : block, redCheck, failing?.output ?? "");
        }
        // FR249 (4): a held red test with a test id the approved scenarios do not name, though it starts like one, goes back once (the red go-back budget)
        const idClash = red.ok && !red.alreadyDone && !ctx.redGoBacks.has(task) ? findRedTestIdClash(readFileSync(join(worktree, testFile), "utf-8"), scenarioTestIds(job.approved_scenarios?.proposal.scenarios ?? [])) : null;
        if (red.alreadyDone) {
          this.recordStage(job, index, ctx, "red", "passed", alreadyDoneStageDetail(testFile));
          return true;
        }
        if (!red.ok && red.noTestChange && !noTestChangeBounced) {
          // FR208 (2): the first no-test-change finish of an attempt is sent back inside the attempt; no ladder step, no stage or check entry
          noTestChangeBounced = true;
          job.events.push({ at: now(), kind: "red_no_test_change", detail: reject("no-test-change-bounce", index + 1, testFile) });
          feedback = ruleFeedback("no-test-change-bounce", red.reason, testFile, editFormNote(worktree, testFile, 0));
          isError = true;
        } else if (idClash) {
          job.events.push({ at: now(), kind: "red_test_send_back", detail: reject("red-test-id-send-back", index + 1, testFile, idClash.scenarioId) });
          ctx.redGoBacks.add(task);
          await resetJobWorktree(worktree);
          ctx.tree++;
          rmSync(join(worktree, testFile), { force: true });
          ctx.clashMemory.delete(task);
          feedback = ruleFeedback("red-test-id-send-back", testFile, idClash.scenarioId, idClash.used);
          isError = true;
        } else if (!red.ok) {
          this.recordStage(job, index, ctx, "red", "failed", red.reason);
          lastCheck = red.output ? { check: "red", scenarios: [], output: red.output } : null;
          return failed(red.reason);
        } else {
          // red held: the test file is protected from now on, and the worker goes on to green
          const full = join(worktree, testFile);
          redTest = { path: testFile, content: readFileSync(full) };
          this.carryClashMemory(ctx, task, redTest, sha256Of(full), task.files);
          ctx.redTests.set(task, redTest);
          // FR249 (2): the red test is locked over an earlier task's protected test at the same path
          if ((job.protected_tests ?? []).some((t) => t.path === testFile)) ctx.sharedLockedTests.add(testFile);
          job.protected_tests = lockRedTest(job.protected_tests, testFile, sha256Of(full));
          // FR233 (1): a partly-done red is not a passed-at-once turn-down, so no forced red follows it
          if (!red.partlyDone && ctx.passedAtOnceTurnDowns.has(task)) ctx.forcedRedTests.add(task);
          stage = "green";
          let held: string;
          if (red.partlyDone) {
            const detail = ruleReason("red-partly-done", index + 1, testFile, red.partlyDone.scenarios);
            this.recordStage(job, index, ctx, "red", "passed", detail);
            job.events.push({ at: now(), kind: "red_partly_done", detail });
            held = `${ruleFeedback("red-partly-done", testFile, red.partlyDone.scenarios)}\n${red.partlyDone.output}`;
          } else {
            this.recordStage(job, index, ctx, "red", "passed", ruleReason("red-held", testFile));
            job.events.push({ at: now(), kind: "red_passed", detail: `task ${index + 1}: ${ruleReason("red-held", testFile)}` });
            held = ruleFeedback("red-held", testFile);
          }
          feedback = `${held}\n${greenNote()}${redSetup.feedback ? `\n${redSetup.feedback}` : ""}${red.pathsCorrected?.length ? `\n${ruleFeedback("climbing-path-corrected", testFile, red.pathsCorrected)}` : ""}${red.endingsCorrected?.length ? `\n${ruleFeedback("file-endings-corrected", testFile, red.endingsCorrected)}` : ""}${red.importsCorrected?.length ? `\n${ruleFeedback("missing-import-corrected", testFile, red.importsCorrected)}` : ""}${red.rootRendersWrapped?.length ? `\n${ruleFeedback("root-render-wrapped")}` : ""}${red.userEventsAwaited?.length ? `\n${ruleFeedback("user-event-awaited")}` : ""}${red.messagesDropped?.length ? `\n${ruleFeedback("matcher-message-dropped", testFile, red.messagesDropped)}` : ""}${red.textWidened?.length ? `\n${ruleFeedback("container-text-widened", testFile, red.textWidened)}` : ""}`;
        }
      } else if (finished) {
        // FR184 (3): the same set-up before the green checks (a reset or an earlier turn-down may have removed it).
        const greenSetup = await this.domPreloadForTest(job, index, worktree, testFile);
        manifestFiles.push(...greenSetup.files);
        let check = await this.checkTaskWithDomNet(job, index, worktree, ctx);
        if (!check.ok) {
          // FR243 (3): a blocked run gets the server's known repairs first; a cleared block takes the re-run's ordinary path, no attempt used
          const blockOpts = { lockedRedTest: redTest?.path, serverFiles: manifestFiles };
          const block = this.offLimitsBlock(job, ctx, index, "green", check.output, blockOpts);
          const repaired = await this.knownRepairsFirst(job, ctx, index, "green", block, check.output, blockOpts, () => this.checkTaskWithDomNet(job, index, worktree, ctx));
          // FR243 (4): an uncleared block is remembered; a repaired run (cleared) is not blocked, so it forgets an earlier one
          this.rememberUnclearedBlock(ctx, task, repaired ? null : block, "green", check.output);
          if (repaired) {
            check = repaired.result;
            if (redTest && repaired.lockedTestContent !== undefined) redTest.content = Buffer.from(repaired.lockedTestContent);
          }
        } else this.rememberUnclearedBlock(ctx, task, null, "green", ""); // FR243 (4): a passing run is not blocked
        if (check.ok) {
          const handedEditSync = failedEditSync;
          failedEditSync = null; // single use: a later finish runs the sync again
          const guarded = await this.guardAndCommit(job, index, manifestFiles, redTest?.path, handedEditSync);
          if (guarded.ok) return completeTask(guarded);
          if (redTest) this.recordStage(job, index, ctx, "green", "failed", guarded.output);
          if (redTest && guarded.output.includes(`${testFile} was changed but is not one of this task's files`)) refusedTestEdit = true;
          feedback = guarded.output + (greenSetup.feedback ? `\n${greenSetup.feedback}` : "");
          lastCheck = { check: guarded.output.startsWith("Fail-first") ? "fail_first" : "guard", scenarios: [], output: guarded.output };
        } else {
          if (redTest) this.recordStage(job, index, ctx, "green", "failed", check.output);
          feedback = check.output + (greenSetup.feedback ? `\n${greenSetup.feedback}` : "");
          lastCheck = check.check ? { check: check.check, scenarios: check.failing_scenarios ?? [], output: check.output } : null;
          // FR200 (2): a protected test and the frozen scenarios that cannot both pass send the test back to red, inside this attempt
          const clash = redTest ? await this.scenariosClash(job, index, ctx, redTest.path, check) : null;
          if (clash) {
            feedback = await this.sendBackScenariosClash(job, index, worktree, ctx, testFile, clash);
            redTest = null;
            stage = "red";
          } else if (redTest && lockedTypecheckSendBack({ redHeld: true, check: check.check ?? null, wentBack: ctx.typecheckGoBacks.has(task), namesOnlyTest: typecheckNamesOnly(check.output, redTest.path) })) {
            // FR239 (3): the locked test's own type errors go back to red at once, inside this attempt; no retry, split or question is used
            const typecheck = check.output.split("\n").slice(0, 20).join("\n");
            job.events.push({ at: now(), kind: "red_test_send_back", detail: reject("locked-typecheck-send-back", index + 1, testFile) });
            ctx.typecheckGoBacks.add(task);
            job.protected_tests = unlockRedTest(job.protected_tests, testFile);
            await resetJobWorktree(worktree);
            ctx.tree++;
            rmSync(join(worktree, testFile), { force: true });
            ctx.redTests.delete(task);
            ctx.clashMemory.delete(task);
            redTest = null;
            stage = "red";
            feedback = ruleFeedback("locked-typecheck-send-back", testFile, typecheck);
          } else {
            // FR201 (1), (2): a test that passes alone but fails after the others leaks state; it goes back to red once.
            // FR250 (3): a failure that came only from the whole-project run stays at green with the whole-suite output.
            const leak = redTest && !check.whole_suite ? await this.isolationClash(job, index, ctx, redTest.path, check) : null;
            if (leak) {
              job.events.push({ at: now(), kind: "red_test_isolation_clash", detail: reject("isolation-clash", index + 1, testFile, leak.names) });
              job.protected_tests = unlockRedTest(job.protected_tests, testFile);
              await resetJobWorktree(worktree);
              ctx.tree++;
              rmSync(join(worktree, testFile), { force: true });
              ctx.redTests.delete(task);
              ctx.clashMemory.delete(task);
              redTest = null;
              stage = "red";
              feedback = ruleFeedback("isolation-clash", testFile, leak.names, leak.unit, editFormNote(worktree, testFile, 0));
            }
          }
        }
        isError = true;
        // FR118: a rejected green attempt keeps the protected test file exactly as written in red
        if (redTest) {
          mkdirSync(dirname(join(worktree, redTest.path)), { recursive: true });
          writeFileSync(join(worktree, redTest.path), redTest.content);
        }
      }
      history.push({ action, result: feedback, error: isError });
      const loop = detectLoop(history);
      if (loop) {
        job.events.push({ at: now(), kind: "loop_guard", detail: `${loop.guard}: ${loop.detail}` });
        this.save(job);
        return failed(`${label} was stopped: ${loop.detail}`, true);
      }
      this.save(job);
      messages.push({ role: "user", content: feedback });
    }
    if (stage === "green" && redTest !== null && lastActionPassedUnit) {
      // FR206 (1): the last allowed turn's unit check passed, so the task's checks run once as a finish
      job.events.push({ at: now(), kind: "turn_cap_finish", detail: `task ${index + 1}: the last turn's unit check passed; running the task's checks as a finish` });
      this.save(job);
      const capSetup = await this.domPreloadForTest(job, index, worktree, testFile);
      manifestFiles.push(...capSetup.files);
      let check = await this.checkTaskWithDomNet(job, index, worktree, ctx);
      if (!check.ok) {
        // FR243 (3): known repairs first, as at a finish
        const blockOpts = { lockedRedTest: redTest.path, serverFiles: manifestFiles };
        const block = this.offLimitsBlock(job, ctx, index, "green", check.output, blockOpts);
        const repaired = await this.knownRepairsFirst(job, ctx, index, "green", block, check.output, blockOpts, () => this.checkTaskWithDomNet(job, index, worktree, ctx));
        // FR243 (4): as at a finish, only the latest check run counts
        this.rememberUnclearedBlock(ctx, task, repaired ? null : block, "green", check.output);
        if (repaired) {
          check = repaired.result;
          if (repaired.lockedTestContent !== undefined) redTest.content = Buffer.from(repaired.lockedTestContent);
        }
      } else this.rememberUnclearedBlock(ctx, task, null, "green", "");
      if (check.ok) {
        const handedEditSync = failedEditSync;
        failedEditSync = null;
        const guarded = await this.guardAndCommit(job, index, manifestFiles, redTest.path, handedEditSync);
        if (guarded.ok) return completeTask(guarded);
        this.recordStage(job, index, ctx, "green", "failed", guarded.output);
        lastCheck = { check: guarded.output.startsWith("Fail-first") ? "fail_first" : "guard", scenarios: [], output: guarded.output };
      } else {
        this.recordStage(job, index, ctx, "green", "failed", check.output);
        lastCheck = check.check ? { check: check.check, scenarios: check.failing_scenarios ?? [], output: check.output } : null;
      }
    }
    if (stage === "green" && redTest !== null && lastUnitFailure !== null) {
      // FR249 (2): the last allowed turn's unit run failed: that run is the attempt's failure (check "unit"), and known repairs run on it
      // first, as at a finish; a cleared block runs the task's checks once as a finish
      const failure = lastUnitFailure;
      lastCheck = { check: "unit", scenarios: [], output: failure };
      const blockOpts = { lockedRedTest: redTest.path, serverFiles: manifestFiles, attemptEnd: true };
      const block = this.offLimitsBlock(job, ctx, index, "green", failure, blockOpts);
      const repaired = await this.knownRepairsFirst(job, ctx, index, "green", block, failure, blockOpts, () => this.checkTaskWithDomNet(job, index, worktree, ctx));
      if (repaired) {
        if (repaired.lockedTestContent !== undefined) redTest.content = Buffer.from(repaired.lockedTestContent);
        const check = repaired.result;
        if (check.ok) {
          this.rememberUnclearedBlock(ctx, task, null, "green", "");
          const handedEditSync = failedEditSync;
          failedEditSync = null;
          const guarded = await this.guardAndCommit(job, index, manifestFiles, redTest.path, handedEditSync);
          if (guarded.ok) return completeTask(guarded);
          this.recordStage(job, index, ctx, "green", "failed", guarded.output);
          lastCheck = { check: guarded.output.startsWith("Fail-first") ? "fail_first" : "guard", scenarios: [], output: guarded.output };
        } else {
          this.recordStage(job, index, ctx, "green", "failed", check.output);
          lastCheck = check.check ? { check: check.check, scenarios: check.failing_scenarios ?? [], output: check.output } : lastCheck;
        }
      }
    }
    return failed(`${label} did not pass its checks within ${turnCap} turns.`);
  }

  /**
   * FR200 (2), FR232 A2: the scenarios-clash send-back, shared by the green-check path and the worker-run path. The test's lock
   * is dropped, the worktree returns to the last commit (red wants only the test file changed: the green edits and the removed
   * test go back), the test file is removed and its clash memory forgotten. Returns the red-stage feedback; the caller clears its
   * protected test and moves its stage to red. No attempt is used.
   */
  private async sendBackScenariosClash(job: Job, index: number, worktree: string, ctx: RunContext, testFile: string, clash: { unit: string; scenarios: string }): Promise<string> {
    const task = job.plan!.tasks[index];
    job.events.push({ at: now(), kind: "red_test_scenarios_clash", detail: reject("scenarios-clash", index + 1, testFile) });
    job.protected_tests = unlockRedTest(job.protected_tests, testFile);
    await resetJobWorktree(worktree);
    ctx.tree++;
    rmSync(join(worktree, testFile), { force: true });
    ctx.redTests.delete(task);
    ctx.clashMemory.delete(task);
    return ruleFeedback("scenarios-clash", testFile, clash.unit, clash.scenarios, editFormNote(worktree, testFile, 0));
  }

  /**
   * FR232 A3: a new red test is locked for `task`. When the task's own or its split parent's previously locked test at the same path
   * has the same shape, that clash memory (re-keyed to the new sha256, its learned halves only) and the once-per-task mark move to
   * `task`; otherwise (and for any other task) `task` starts with no memory.
   */
  private carryClashMemory(ctx: RunContext, task: PlannedTask, locked: { path: string; content: Buffer }, sha256: string, files: readonly string[]): void {
    const parent = ctx.splitParents.get(task);
    const source = [task, parent].find((t): t is PlannedTask => !!t && ctx.redTests.get(t)?.path === locked.path);
    if (!source) return;
    if (!sameTestShape(ctx.redTests.get(source)!.content.toString("utf-8"), locked.content.toString("utf-8"), files)) return;
    const memory = ctx.clashMemory.get(source);
    if (memory) {
      ctx.clashMemory.set(task, { sha256, scenariosRun: memory.scenariosRun, unitPassScenariosFail: memory.unitPassScenariosFail, unitFailScenariosPass: memory.unitFailScenariosPass });
      if (source !== task) ctx.clashMemory.delete(source);
    }
    if (source !== task && ctx.scenarioClashes.delete(source)) ctx.scenarioClashes.add(task);
  }

  /** FR200 (2): the task's clash memory under the locked red test at `testPath` (a new entry when the lock changed); null when nothing is locked or the task already had its clash. */
  private clashMemoryFor(job: Job, task: PlannedTask, ctx: RunContext, testPath: string): ClashMemory | null {
    const locked = (job.protected_tests ?? []).find((t) => t.path === testPath);
    if (!locked || ctx.scenarioClashes.has(task)) return null;
    const known = ctx.clashMemory.get(task);
    const memory = known && known.sha256 === locked.sha256 ? known : { sha256: locked.sha256, scenariosRun: false };
    ctx.clashMemory.set(task, memory);
    return memory;
  }

  /**
   * FR232 A1: records one unit or scenarios run on the current tree (ctx.tree). Runs pair only with runs on the same tree: a
   * unit failure with every task scenario passing sets unitFailScenariosPass, a unit pass with a scenario failing sets
   * unitPassScenariosFail (each the first failure line).
   */
  private recordClashRun(
    task: PlannedTask,
    ctx: RunContext,
    memory: ClashMemory,
    run: { check: "unit"; ok: boolean; line: string } | { check: "scenarios"; ok: boolean; line: string; names: readonly string[] }
  ): void {
    const runs = memory.runs && memory.runs.tree === ctx.tree ? memory.runs : { tree: ctx.tree, passed: new Set<string>() };
    memory.runs = runs;
    if (run.check === "unit") runs.unit = { ok: run.ok, line: run.line };
    else if (run.ok) for (const name of run.names) runs.passed.add(name);
    else runs.failed = run.line;
    if (runs.unit && !runs.unit.ok && task.scenarios.length > 0 && task.scenarios.every((n) => runs.passed.has(n))) memory.unitFailScenariosPass = runs.unit.line;
    if (runs.unit?.ok && runs.failed !== undefined) memory.unitPassScenariosFail = runs.failed;
  }

  /** FR200 (2): the two failure lines the first time both halves of a clash are known for the task (marking it), otherwise null. */
  private clashIfComplete(task: PlannedTask, ctx: RunContext, memory: ClashMemory): { unit: string; scenarios: string } | null {
    if (memory.unitPassScenariosFail === undefined || memory.unitFailScenariosPass === undefined) return null;
    ctx.scenarioClashes.add(task);
    return { unit: memory.unitFailScenariosPass, scenarios: memory.unitPassScenariosFail };
  }

  /**
   * FR232 A1: a command the worker ran itself in the green stage, under the locked red test at `testPath`. The task's unit
   * test command (or check "unit") is a unit run; `<scenarios> --name ^<name>$` for one of the task's scenarios (or the task's
   * whole scenarios command, or check "scenarios") is a scenarios run; anything else, or a run stopped at its time limit, is
   * ignored. Returns the two failure lines when this run completes a clash, otherwise null.
   */
  private workerRunClash(
    job: Job,
    index: number,
    ctx: RunContext,
    testPath: string,
    commands: ProjectCommands,
    action: { command: string } | { check: string },
    ran: { command: string; exit_status: number; output: string },
    text: string
  ): { unit: string; scenarios: string } | null {
    const task = job.plan!.tasks[index];
    if (ran.output.startsWith("did not finish within")) return null;
    const words = (command: string) => command.trim().split(/\s+/).join(" ");
    const planned = (t: PlannedTask, check: CheckName) => planChecks(commands, t).find((c) => c.check === check)?.argv.join(" ");
    const given = "command" in action ? words(action.command) : null;
    const line = text.split("\n")[0];
    const ok = ran.exit_status === 0;
    let run: Parameters<typeof this.recordClashRun>[3] | null = null;
    if ("check" in action ? action.check === "unit" : given === words(task.unit_test_command) || given === planned(task, "unit")) {
      run = { check: "unit", ok, line };
    } else if ("check" in action ? action.check === "scenarios" : task.scenarios.length > 0 && given === planned(task, "scenarios")) {
      run = { check: "scenarios", ok: ok && scenariosExecuted(ran.output) !== 0, line, names: task.scenarios };
    } else if (given !== null) {
      const base = words(commands.scenarios);
      const name = task.scenarios.find((n) => given === `${base} --name ^${n}$` || given === planned({ ...task, scenarios: [n] }, "scenarios"));
      if (name !== undefined) run = { check: "scenarios", ok: ok && scenariosExecuted(ran.output) !== 0, line, names: [name] };
    }
    if (!run) return null;
    const memory = this.clashMemoryFor(job, task, ctx, testPath);
    if (!memory) return null;
    this.recordClashRun(task, ctx, memory, run);
    return this.clashIfComplete(task, ctx, memory);
  }

  /**
   * FR200 (2): after a failed green check, remembers what it showed about the protected red test and the frozen scenarios.
   * The scenarios are run once on the current tree (not a failed check, no event) when a unit failure could complete a clash.
   * FR232 A1: the check's runs are also recorded on the current tree, so they pair with the worker's own runs on an unchanged tree.
   * Returns the two failure lines the first time both halves of a clash are known for this task, otherwise null.
   */
  private async scenariosClash(
    job: Job,
    index: number,
    ctx: RunContext,
    testPath: string,
    check: { ok: false; output: string; check?: CheckName }
  ): Promise<{ unit: string; scenarios: string } | null> {
    const task = job.plan!.tasks[index];
    const memory = this.clashMemoryFor(job, task, ctx, testPath);
    if (!memory) return null;
    const firstLine = (text: string) => text.split("\n")[0];
    if (check.check === "scenarios") {
      memory.scenariosRun = true;
      memory.unitPassScenariosFail = firstLine(check.output);
      this.recordClashRun(task, ctx, memory, { check: "unit", ok: true, line: "" });
      this.recordClashRun(task, ctx, memory, { check: "scenarios", ok: false, line: firstLine(check.output), names: task.scenarios });
    } else if (check.check === "unit") {
      this.recordClashRun(task, ctx, memory, { check: "unit", ok: false, line: firstLine(check.output) });
      if (task.scenarios.length > 0 && (memory.unitPassScenariosFail !== undefined || !memory.scenariosRun)) {
        const project = this.resolveProject(job.project);
        const commands = project?.commands ?? (project?.language === "python" ? PYTHON_COMMANDS : project ? TYPESCRIPT_COMMANDS : null);
        if (commands) {
          const result = await runTaskChecks(
            { worktree: job.worktree!.path, commands, language: project?.language === "python" ? "python" : "typescript", task, taskIndex: index, only: "scenarios" },
            (record) => {
              job.checks.push(record);
              this.save(job);
            }
          );
          memory.scenariosRun = true;
          if (result.ok) {
            memory.unitFailScenariosPass = firstLine(check.output);
            this.recordClashRun(task, ctx, memory, { check: "scenarios", ok: true, line: "", names: task.scenarios });
          }
        }
      }
    }
    return this.clashIfComplete(task, ctx, memory);
  }

  /**
   * FR201 (1): after a failed green unit check under a protected `bun test` red test, runs each failing test alone (at most
   * MAX_ISOLATION_NAMES, once per protected-file hash per task). Returns the tests that pass alone (the file leaks state)
   * with the unit failure lines, once per task; otherwise null.
   */
  private async isolationClash(
    job: Job,
    index: number,
    ctx: RunContext,
    testPath: string,
    check: { ok: false; output: string; check?: CheckName }
  ): Promise<{ names: string[]; unit: string } | null> {
    const task = job.plan!.tasks[index];
    const locked = (job.protected_tests ?? []).find((t) => t.path === testPath);
    if (check.check !== "unit" || !locked || ctx.redGoBacks.has(task) || ctx.scenarioClashes.has(task)) return null;
    const project = this.resolveProject(job.project);
    const commands = project?.commands ?? (project?.language === "python" ? PYTHON_COMMANDS : TYPESCRIPT_COMMANDS);
    const unitCommand = task.unit_test_command.trim() === "" ? commands.unit : task.unit_test_command;
    if (!isBunTestRunner(unitCommand)) return null;
    const done = ctx.isolationMemory.get(task) ?? new Set<string>();
    if (done.has(locked.sha256)) return null;
    done.add(locked.sha256);
    ctx.isolationMemory.set(task, done);
    const ran: { name: string; ok: boolean }[] = [];
    // FR201 (1): only a failing test with another test result before it can have been harmed by shared state
    for (const name of leakCandidates(check.output).slice(0, MAX_ISOLATION_NAMES)) {
      const result = await runIsolated({ worktree: job.worktree!.path, testFile: testPath, name, unitCommand, timeoutMs: CHECK_TIMEOUT_MS });
      job.checks.push(isolationCheckRecord({ task: index, result }));
      this.save(job);
      ran.push({ name, ok: result.ok });
    }
    // Row isolation-clash: the tests that passed alone leak state.
    const leaking = isolationLeaks(ran);
    if (leaking.length === 0) return null;
    ctx.redGoBacks.add(task);
    return { names: leaking, unit: check.output.split("\n").slice(0, 20).join("\n") };
  }

  /** FR118: one line in the job record for a stage's result; `detail` is cut to its first line. */
  private recordStage(job: Job, index: number, ctx: RunContext, stage: "red" | "green" | "refactor", result: "passed" | "failed" | "kept" | "thrown_away" | "unchanged", detail: string): void {
    const task = job.plan!.tasks[index];
    const attempt = ctx.ladders.get(task)?.attempts ?? 1;
    job.task_stages = [...(job.task_stages ?? []), { at: now(), task: index, attempt, stage, result, detail: detail.split("\n")[0] }];
  }

  /**
   * FR118 Refactor: after a red/green task's green commit, one short tidy-up conversation of the task's files (at most
   * `refactorTurnCap` model turns, the job budget still applies). A tidy-up that passes FR69's checks and the file guard
   * is committed; any other is thrown away and HEAD stays the green commit. It never fails or retries the task.
   */
  private async refactorTask(job: Job, index: number, worktree: string, ctx: RunContext): Promise<void> {
    const task = job.plan!.tasks[index];
    const testFile = task.test_file ?? "";
    const n = index + 1;
    const clock = this.limits.clock ?? Date.now;
    const budgetMs = this.limits.jobBudgetMs ?? MAX_JOB_MS;
    const overBudget = () => clock() - ctx.start - ctx.paused >= budgetMs;
    const outcome = (kind: string, detail: string) => {
      job.events.push({ at: now(), kind, detail });
      this.recordStage(job, index, ctx, "refactor", kind === "refactor_kept" ? "kept" : kind === "refactor_unchanged" ? "unchanged" : "thrown_away", detail.replace(/^task \d+: ?/, ""));
      this.save(job);
    };
    const thrownAway = async (why: string) => {
      await discardTidyUp(worktree, await changedPaths(worktree));
      outcome("refactor_thrown_away", `task ${n}: ${why.split("\n")[0]}`);
    };
    try {
      const allFiles = this.taskFiles(job, task);
      const contents = allFiles.map((f) => {
        const full = join(worktree, f);
        return `--- ${f}\n${existsSync(full) ? readFileSync(full, "utf-8").slice(0, MAX_FILE_CHARS) : "(new file, does not exist yet)"}`;
      });
      const messages: OllamaChatRequest["messages"] = [
        {
          role: "system",
          content:
            "You change code in a project, one action per turn. Reply with JSON only, exactly one action: " +
            '{"action":"read","path","start_line","end_line"} shows those lines of a file; ' +
            '{"action":"search","query","path"?} finds a text in the project (or only in `path`); ' +
            '{"action":"edit","path","search","replace"} replaces the text `search` in one of this job\'s files with `replace` ' +
            "(copy `search` from the file; small whitespace differences are forgiven, and it must match one place only); " +
            '{"action":"edit","path","content"} writes the whole new file text, and is the only edit form for a new or short file ' +
            "or one whose search/replace edits failed twice (the first message says which form each file takes). After each edit its file is linted and typechecked and you see the result; " +
            '{"action":"check","check":"lint"|"typecheck"|"unit"|"scenarios"} runs that one check and shows the result; ' +
            '{"action":"check","command"} runs one test, typecheck, lint or format command by its text (no shell) and shows the result; ' +
            "only the project's own commands and its language's tools are allowed, git and network commands are refused; " +
            '{"action":"add_package","registry":"npm"|"pypi","package","version","reason"} asks the owner to add one dependency at one exact version ' +
            '(npm for TypeScript, pypi for Python); the job waits for their answer, and you are told whether it was installed or refused; ' +
            '{"action":"finish","summary"} says the task is done; the checks decide whether it is. Paths are relative to the project folder.',
        },
        { role: "user", content: refactorMessage({ goal: task.goal, files: allFiles, testFile, forms: allFiles.map((f) => editFormNote(worktree, f, 0)), contents }) + (hasScreenKit(worktree) ? `\n\n${SCREEN_KIT_CONTEXT_LINE}` : "") }, // FR242 (3)
      ];
      const turnCap = this.limits.refactorTurnCap ?? MAX_REFACTOR_TURNS;
      const failedApplies = new Map<string, number>();
      for (let turn = 1; turn <= turnCap; turn++) {
        if (overBudget() || this.stopped(job.id)) break;
        const request: OllamaChatRequest = {
          model: this.jobModelName,
          messages: [...messages],
          format: WORKER_ACTION_SCHEMA,
          options: { num_ctx: this.jobNumCtx, num_predict: JOB_NUM_PREDICT },
          think: false,
          keep_alive: -1,
        };
        await this.ensureJobModel(job.id);
        const startedAt = Date.now();
        let outcomeOf: "ok" | "invalid" | "error" = "error";
        let detail: string | undefined;
        let content = "";
        let feedback = "";
        let finished = false;
        let callMs: number | undefined;
        const sink: ReplySink = { content: "", thinkingChars: 0 };
        try {
          content = await this.chatLogged(request, "worker", turn, this.signalFor(job.id), sink, { jobId: job.id });
          callMs = Date.now() - startedAt;
          const parsed = parseWorkerAction(content);
          if ("error" in parsed) {
            outcomeOf = "invalid";
            detail = parsed.error;
            feedback = parsed.error;
          } else if (parsed.action.action === "edit") {
            const manifestBefore = this.manifestTextBefore(job, worktree, parsed.action.path);
            const result = applyEdit(worktree, this.taskFiles(job, task), parsed.action, failedApplies);
            outcomeOf = result.ok ? "ok" : "invalid";
            if (!result.ok) detail = result.text;
            feedback = result.text;
            // FR193 (1): the refactor loop has no error-turn marker, so the sync's text is only appended to the feedback
            const resync = result.ok && manifestBefore ? await this.syncAfterManifestEdit(job, index, worktree, manifestBefore) : null;
            if (resync) feedback += `\n${resync.text}`;
            const project = this.resolveProject(job.project);
            if (result.ok && project) {
              const defaults = project.language === "python" ? PYTHON_FILE_COMMANDS : TYPESCRIPT_FILE_COMMANDS;
              const fileCommands = { lint_file: project.commands?.lint_file ?? defaults.lint_file, typecheck_file: project.commands?.typecheck_file ?? defaults.typecheck_file };
              feedback += `\n${await runFileChecks(worktree, fileCommands, parsed.action.path)}`;
            }
          } else if (parsed.action.action === "read" || parsed.action.action === "search") {
            const result = parsed.action.action === "read" ? readRange(worktree, parsed.action) : searchFiles(worktree, parsed.action);
            outcomeOf = result.ok ? "ok" : "invalid";
            if (!result.ok) detail = result.text;
            feedback = result.text;
          } else if (parsed.action.action === "check") {
            const project = this.resolveProject(job.project);
            const commands = project?.commands ?? (project?.language === "python" ? PYTHON_COMMANDS : project ? TYPESCRIPT_COMMANDS : null);
            const language = project?.language === "python" ? "python" : "typescript";
            const timeoutMs = this.limits.workerCommandTimeoutMs ?? CHECK_TIMEOUT_MS;
            const result = !commands
              ? { ok: false, failed: false, text: `Project "${job.project}" can no longer be found, so the check cannot run.` }
              : "command" in parsed.action
                ? await runCommandAction(worktree, commands, language, task, parsed.action.command, timeoutMs)
                : await runCheckAction(worktree, commands, language, task, parsed.action.check, timeoutMs);
            outcomeOf = result.ok ? "ok" : "invalid";
            if (!result.ok) detail = result.text;
            feedback = result.text;
            if ("ran" in result && result.ran) job.checks.push({ at: now(), task: index, check: "worker_command", ...result.ran });
          } else if (parsed.action.action === "add_package") {
            outcomeOf = "ok";
            feedback = "No package can be added in the refactor stage. Tidy the task's files without a new package.";
          } else {
            outcomeOf = "ok";
            finished = true;
          }
        } catch (error) {
          detail = error instanceof Error ? error.message : String(error);
          feedback = `The model call failed: ${detail}`;
        }
        const at = now();
        job.model_calls.push({
          at,
          step: "worker",
          model: this.jobModelName,
          duration_ms: callMs ?? Date.now() - startedAt,
          outcome: outcomeOf,
          ...requestRecord(sink), ...replyRecord(sink.content, sink.thinkingChars),
          ...(detail === undefined ? {} : { detail }),
        });
        job.updated_at = at;
        this.save(job);
        if (finished) break;
        if (content) messages.push({ role: "assistant", content });
        messages.push({ role: "user", content: feedback });
      }
      if (this.stopped(job.id)) return;
      const changed = await changedPaths(worktree);
      if (changed.length === 0) {
        outcome("refactor_unchanged", `task ${n}`);
        return;
      }
      if (overBudget()) return await thrownAway("the job time budget ran out");
      const check = await this.checkTask(job, index);
      if (!check.ok) return await thrownAway(check.output);
      const guardInput = {
        worktree,
        taskFiles: [...new Set([...this.taskFiles(job, task), testFile])],
        frozen: job.frozen_checks?.files ?? [],
        protectedTests: job.protected_tests ?? [],
      };
      const guard = await runGuard(guardInput);
      job.checks.push({ at: now(), task: index, check: "guard", command: "file guard", exit_status: guard.ok ? 0 : 1, output: guard.ok ? "" : violationText(guard.violations) });
      this.save(job);
      if (!guard.ok) return await thrownAway(guard.violations[0]);
      const sha = await this.commitUnlessStopped(job.id, worktree, guard.changed, `ken-code: task ${n} refactor: ${task.goal}`);
      outcome("refactor_kept", `task ${n}: ${sha.slice(0, 7)}`);
    } catch (error) {
      // a stop ends the step as it does today; any other trouble throws the tidy-up away and leaves the green commit
      if (this.stopped(job.id)) return;
      try {
        await thrownAway(error instanceof Error ? error.message : String(error));
      } catch {
        // the green commit stands; nothing more to do
      }
    }
  }

  /**
   * FR255: a valid package request is recorded as auto_allowed and returned at once (the test-only pause below keeps FR70's wait). The request is recorded, the job waits for you (which
   * holds the queue), and this resolves with the request once the owner answered through
   * `allowPackage`/`refusePackage`, which mutate this same Job object and move it back to "running".
   */
  private waitForPackageAnswer(job: Job, task: number, request: PackageRequestInput): Promise<PackageRequest> {
    const at = now();
    if (this.models.pausePackageRequestsForTests !== true) {
      // FR255 (1): a valid request is allowed at once; no pause, no waiter.
      const allowed: PackageRequest = { n: job.package_requests.length + 1, at, task, ...request, decision: { kind: "auto_allowed", at }, install: null };
      job.package_requests.push(allowed);
      job.updated_at = at;
      job.events.push({ at, kind: "package_auto_allowed", detail: `${allowed.registry} ${allowed.package}@${allowed.version}` });
      this.save(job);
      return Promise.resolve(allowed);
    }
    const entry: PackageRequest = { n: job.package_requests.length + 1, at, task, ...request, decision: null, install: null };
    job.package_requests.push(entry);
    job.state = "waiting_for_you";
    job.waiting_for = "package";
    job.updated_at = at;
    job.events.push({ at, kind: "package_requested", detail: `${entry.registry} ${entry.package}@${entry.version}: ${entry.reason}` });
    this.save(job);
    return new Promise((resolve) => this.packageWaiters.set(job.id, { job, resolve: () => resolve(entry) }));
  }

  /**
   * FR84: writes the allowed replacement into its library file: the request's `old_code` (the definition text read from this same
   * file) becomes `new_code`, and the result is recorded in `applied`. Returns null, or a plain reason when nothing could be written.
   */
  private applyLibraryReplacement(job: Job, worktree: string, request: LibraryStepRequestInput, applied: AppliedReplacement[]): string | null {
    const file = join(worktree, request.where);
    let source: string;
    try {
      source = readFileSync(file, "utf8");
    } catch {
      return `The library file ${request.where} could not be read.`;
    }
    const at = source.indexOf(request.old_code);
    if (at < 0) return `The old definition of the step was not found in ${request.where}.`;
    const expected = source.slice(0, at) + request.new_code + source.slice(at + request.old_code.length);
    try {
      writeFileSync(file, expected);
    } catch {
      return `The library file ${request.where} could not be written.`;
    }
    applied.push({ where: request.where, pattern: request.pattern, step: request.step, new_code: request.new_code, expected });
    job.events.push({ at: now(), kind: "library_step_replaced", detail: `${request.step} in ${request.where}` });
    this.save(job);
    return null;
  }

  /** FR67: the Then steps of the applied replacements that hold no assertion, as red-gate failures. */
  private async replacementsWithoutAssertion(applied: readonly AppliedReplacement[], language: "typescript" | "python", worktree: string): Promise<GateFailure[]> {
    const out: GateFailure[] = [];
    for (const r of applied) {
      const missing = language === "typescript" ? lintThenAssertionsTs(r.new_code) : await lintThenAssertionsPy(r.new_code, worktree);
      for (const step of missing) out.push({ kind: "no_assertion", file: r.where, step, detail: `The Then step "${step}" in ${r.where} has no assertion.` });
    }
    return out;
  }

  /**
   * FR84: a valid library-step replacement request pauses step-definition writing. The request is recorded, the job waits for
   * you, and this resolves once the owner answered through `allowLibraryStep`/`refuseLibraryStep`, which mutate this same Job
   * object and move it back to "running".
   */
  private waitForLibraryStepAnswer(job: Job, attempt: number, request: LibraryStepRequestInput): Promise<LibraryStepRequest> {
    const at = now();
    const entry: LibraryStepRequest = { n: job.library_step_requests.length + 1, at, attempt, ...request, decision: null };
    job.library_step_requests.push(entry);
    job.state = "waiting_for_you";
    job.waiting_for = "library_step";
    job.updated_at = at;
    this.pauseSetupClock(job);
    job.events.push({ at, kind: "library_step_requested", detail: `${entry.step}: ${entry.reason}` });
    this.save(job);
    return new Promise((resolve) => this.libraryStepWaiters.set(job.id, { job, resolve: () => resolve(entry) }));
  }

  /**
   * After an allowed install that worked: react-dom sets tsconfig.json up for React (FR162 (2)); a Testing Library package sets the
   * simulated page up (FR184 (4)). Returns the files the task commit may take and the text to add to the worker's feedback.
   */
  private async setUpAfterInstall(job: Job, index: number, worktree: string, entry: PackageRequest, language: "python" | "typescript"): Promise<{ files: string[]; feedback: string }> {
    const files: string[] = [];
    let feedback = "";
    if (entry.registry === "npm" && entry.package === "react-dom" && language === "typescript" && !hasScreenKit(worktree)) { // FR242 (4): a kit project is set up for React already
      // FR162 (2): react-dom means React code, so the server sets tsconfig.json up for it and lets the task commit it.
      const tsconfig = setTsconfigForReact(worktree);
      if (tsconfig.kind === "set") {
        files.push("tsconfig.json");
        job.events.push({ at: now(), kind: "tsconfig_set_for_react", detail: `task ${index + 1}: set ${tsconfig.set.join(", ")} in tsconfig.json for react-dom` });
        feedback += `\nThe server set ${tsconfig.set.join(", ")} in tsconfig.json for React.`;
        this.save(job);
      } else if (tsconfig.kind === "not_set") {
        job.events.push({ at: now(), kind: "tsconfig_not_set", detail: `task ${index + 1}: tsconfig.json was not set for react-dom: ${tsconfig.reason}` });
        this.save(job);
      }
    }
    if (entry.registry === "npm" && /^@testing-library\/[^/]+$/.test(entry.package) && language === "typescript") {
      // FR184 (4): a Testing Library package means tests that draw a screen, so the server sets the simulated page up for it.
      const dom = await this.setUpDomTestPreload(job, index, worktree, `allowed npm ${entry.package}`);
      files.push(...dom.files);
      if (dom.feedback) feedback += `\n${dom.feedback}`;
    }
    if (language === "typescript") {
      // FR209 (3): after an install, a Playwright spec is kept out of bun test too.
      const playwright = this.ignorePlaywrightSpecs(job, index, worktree);
      files.push(...playwright.files);
      if (playwright.feedback) feedback += `\n${playwright.feedback}`;
    }
    return { files, feedback };
  }

  /** FR206 (2): true when the manifest at the worktree lists the package (npm: package.json dependency sections; pypi: pyproject.toml or requirements.txt). */
  private packageInManifest(worktree: string, registry: "npm" | "pypi", name: string): boolean {
    const read = (file: string): string => {
      try {
        return readFileSync(join(worktree, file), "utf-8");
      } catch {
        return "";
      }
    };
    if (registry === "npm") {
      try {
        const manifest = JSON.parse(read("package.json")) as Record<string, unknown>;
        return ["dependencies", "devDependencies", "peerDependencies"].some((k) => {
          const section = manifest[k];
          return typeof section === "object" && section !== null && Object.prototype.hasOwnProperty.call(section, name);
        });
      } catch {
        return false;
      }
    }
    const norm = (text: string) => text.toLowerCase().replace(/[-_.]+/g, "-");
    const wanted = norm(name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|["'\\s])${wanted}(?=[\\s\\[<>=!~;,"']|$)`, "m").test(norm(read("pyproject.toml"))) || new RegExp(`^\\s*${wanted}(?=[\\s\\[<>=!~;#]|$)`, "m").test(norm(read("requirements.txt")));
  }

  /** FR206 (2): the job already has an allowed, exit-0 install of exactly this package and version, and it is in the manifest now. */
  private alreadyInstalled(job: Job, worktree: string, request: PackageRequestInput): boolean {
    return (
      job.package_requests.some(
        (r) => r.registry === request.registry && r.package === request.package && r.version === request.version && (r.decision?.kind === "allow" || r.decision?.kind === "auto_allowed") && r.install?.exit_status === 0 && !r.install.timed_out
      ) && this.packageInManifest(worktree, request.registry, request.package)
    );
  }

  /**
   * FR206 (2): after a reset for a fresh retry or a split, installs again the packages the owner allowed earlier in the job (latest request
   * per registry and package, exit 0) that the manifest at the reset commit lacks. Records one `packages_restored` event.
   */
  private async restoreAllowedPackages(job: Job, index: number, worktree: string): Promise<{ specs: string[]; files: string[] }> {
    const latest = new Map<string, PackageRequest>();
    for (const r of job.package_requests) latest.set(`${r.registry}:${r.package}`, r);
    const language = this.resolveProject(job.project)?.language === "python" ? "python" : "typescript";
    const specs: string[] = [];
    const files: string[] = [];
    const failed: string[] = [];
    for (const r of latest.values()) {
      if ((r.decision?.kind !== "allow" && r.decision?.kind !== "auto_allowed") || r.install?.exit_status !== 0 || r.install.timed_out) continue;
      if (this.packageInManifest(worktree, r.registry, r.package)) continue;
      const copy: PackageRequest = { ...r, install: null };
      const installed = await this.installPackage(job, index, worktree, copy);
      const spec = `${r.package}@${r.version}`;
      if (!installed.ok) {
        failed.push(`${spec} (exit ${copy.install?.exit_status ?? 1})`);
        continue;
      }
      specs.push(spec);
      files.push(...MANIFEST_FILES[r.registry], ...(await this.setUpAfterInstall(job, index, worktree, copy, language)).files);
    }
    if (specs.length > 0) {
      job.events.push({ at: now(), kind: "packages_restored", detail: `task ${index + 1}: re-installed after the reset: ${specs.join(", ")}${failed.length > 0 ? `; not restored: ${failed.join(", ")}` : ""}` });
      job.updated_at = now();
      this.save(job);
    }
    return { specs, files };
  }

  /**
   * FR234 (2): the package-list guard just before a task commit (TypeScript projects with a root package.json only). A package that a
   * changed code file imports, that the manifest does not list and that node_modules holds, is a gap. A gap with the job's latest
   * allowed, exit-0 request (the restoreAllowedPackages rule) is installed again the same way, and the changed manifest and lockfile
   * files are returned for the commit, with one `packages_restored` event; any other gap refuses the commit with one line per gap.
   */
  private async packageListGuard(job: Job, index: number, worktree: string, changed: string[], language: "python" | "typescript"): Promise<{ ok: true; files: string[] } | { ok: false; output: string }> {
    if (language !== "typescript" || !existsSync(join(worktree, "package.json"))) return { ok: true, files: [] };
    const kit = hasScreenKit(worktree);
    const gaps = new Map<string, string>();
    for (const file of changed) {
      if (!/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(file)) continue;
      let source: string;
      try {
        source = readFileSync(join(worktree, file), "utf-8");
      } catch {
        continue; // a deleted file imports nothing
      }
      for (const name of importedPackages(source)) {
        if (gaps.has(name) || this.packageInManifest(worktree, "npm", name)) continue;
        if (kit && isScreenKitPackage(name)) continue; // FR242 (3): the kit's packages count as allowed
        if (existsSync(join(worktree, "node_modules", name, "package.json"))) gaps.set(name, file);
      }
    }
    if (gaps.size === 0) return { ok: true, files: [] };
    const latest = new Map<string, PackageRequest>();
    for (const r of job.package_requests) if (r.registry === "npm") latest.set(r.package, r);
    const specs: string[] = [];
    const candidates: string[] = [];
    const refused: string[] = [];
    for (const [name, file] of gaps) {
      const r = latest.get(name);
      const line = `The package list does not name ${name}, which ${file} imports. Ask for it with add_package.`;
      if (!r || (r.decision?.kind !== "allow" && r.decision?.kind !== "auto_allowed") || r.install?.exit_status !== 0 || r.install.timed_out) {
        refused.push(line);
        continue;
      }
      const copy: PackageRequest = { ...r, install: null };
      const installed = await this.installPackage(job, index, worktree, copy);
      const spec = `${r.package}@${r.version}`;
      if (!installed.ok || !this.packageInManifest(worktree, "npm", name)) {
        refused.push(`${line}\nThe server tried to put ${spec} back from the allowed request, but the install did not add it (exit ${copy.install?.exit_status ?? 1}).`);
        continue;
      }
      specs.push(spec);
      candidates.push(...MANIFEST_FILES.npm, ...(await this.setUpAfterInstall(job, index, worktree, copy, language)).files);
    }
    if (specs.length > 0) {
      job.events.push({ at: now(), kind: "packages_restored", detail: `task ${index + 1}: put back in the package list before the commit: ${specs.join(", ")}` });
      job.updated_at = now();
      this.save(job);
    }
    if (refused.length > 0) return { ok: false, output: refused.join("\n") };
    const nowChanged = new Set(await changedPaths(worktree));
    return { ok: true, files: [...new Set(candidates)].filter((f) => nowChanged.has(f)) };
  }

  /**
   * FR70: runs the install the owner allowed, in the worktree, with a time limit. This is the only command
   * a job runs with network access. The result is kept on the request and as a "package_install" check.
   */
  private async installPackage(job: Job, task: number, worktree: string, entry: PackageRequest): Promise<{ ok: boolean; text: string }> {
    const argv = installCommand(worktree, entry);
    let partner: string | null = null;
    if (entry.registry === "npm") {
      let manifest: string | null = null;
      try {
        manifest = readFileSync(join(worktree, "package.json"), "utf-8");
      } catch {}
      partner = reactPairPartner(entry.package, manifest);
      if (partner) argv.push(`${partner}@${entry.version}`);
    }
    const command = argv.join(" ");
    const timeoutMs = this.limits.installTimeoutMs ?? INSTALL_TIMEOUT_MS;
    let result: { exit_status: number; output: string; timed_out: boolean };
    try {
      result = await (this.limits.installRunner ?? runInstall)(worktree, argv, timeoutMs);
    } catch (error) {
      result = { exit_status: 1, output: `The install could not run: ${error instanceof Error ? error.message : String(error)}`, timed_out: false };
    }
    entry.install = { command, exit_status: result.exit_status, output: result.output, timed_out: result.timed_out };
    job.checks.push({ at: now(), task, check: "package_install", command, exit_status: result.exit_status, output: result.output });
    this.save(job);
    const spec = `${entry.package}@${entry.version}`;
    if (result.timed_out) {
      return { ok: false, text: `The owner allowed ${spec}, but the install did not finish within ${Math.round(timeoutMs / 1000)} seconds and was stopped (exit ${result.exit_status}):\n${result.output}` };
    }
    let pairNote = "";
    if (partner && result.exit_status === 0) {
      job.events.push({ at: now(), kind: "react_pair_installed", detail: `task ${task + 1}: ${partner}@${entry.version} installed with ${spec}` });
      this.save(job);
      pairNote = `\nThe server also installed ${partner}@${entry.version}, the same version, so the pair matches.`;
    }
    return { ok: result.exit_status === 0, text: `The owner allowed ${spec}; install exit ${result.exit_status}:${pairNote}\n${result.output}` };
  }

  /**
   * FR184 (3): when the task's test file imports react-dom or Testing Library, sets the simulated page up (TypeScript only).
   * Returns nothing to do for any other test file.
   */
  private async domPreloadForTest(job: Job, index: number, worktree: string, testFile: string): Promise<{ files: string[]; feedback: string }> {
    return this.writeTestSetup(job, index, worktree, testFile, testSetupPlan({ language: this.testSetupLanguage(job), testSource: this.readTestSource(worktree, testFile) }));
  }

  /** The project language as the test set-up decision sees it: python, or typescript for anything else. */
  private testSetupLanguage(job: Job): "python" | "typescript" {
    return this.resolveProject(job.project)?.language === "python" ? "python" : "typescript";
  }

  /** The task's test file text, or null when there is no test file or it cannot be read. */
  private readTestSource(worktree: string, testFile: string): string | null {
    if (!testFile) return null;
    try {
      return readFileSync(join(worktree, testFile), "utf-8");
    } catch {
      return null;
    }
  }

  /** Writes the test set-up `plan` asks for (testSetupPlan / testSetupAfterReset). Returns the files the task commit may take and the worker's feedback. */
  private async writeTestSetup(job: Job, index: number, worktree: string, testFile: string, plan: TestSetupPlan): Promise<{ files: string[]; feedback: string }> {
    if (!plan.ignorePlaywright) return { files: [], feedback: "" };
    // FR209 (1)-(3): a Playwright spec stays out of bun test, whether or not the task has a test file that draws a screen.
    const playwright = this.ignorePlaywrightSpecs(job, index, worktree);
    const withPlaywright = (r: { files: string[]; feedback: string }): { files: string[]; feedback: string } => ({
      files: [...new Set([...r.files, ...playwright.files])],
      feedback: [r.feedback, playwright.feedback].filter(Boolean).join("\n"),
    });
    if (!plan.domPreload && !plan.jestDomTypes && !plan.jestDomMatchers) return withPlaywright({ files: [], feedback: "" });
    const page = plan.domPreload
      ? await this.setUpDomTestPreload(job, index, worktree, `${testFile} imports a library that draws a screen`, testFile)
      : { files: [] as string[], feedback: "" };
    const first = plan.jestDomTypes ? await this.setUpJestDomTypesForImport(job, index, worktree, testFile, page) : page;
    if (!plan.jestDomMatchers) return withPlaywright(first);
    const matchers = await this.setUpJestDomMatchers(job, index, worktree, testFile, plan.matcherTypes);
    return withPlaywright({
      files: [...new Set([...first.files, ...matchers.files])],
      feedback: [first.feedback, matchers.feedback].filter(Boolean).join("\n"),
    });
  }

  /**
   * FR209 (1)-(3): lists the worktree's Playwright specs in bunfig.toml's [test] pathIgnorePatterns so bun test leaves them to Playwright
   * (TypeScript only). Returns the files the task commit may take and the text for the worker's feedback. Never blocks the job.
   */
  private ignorePlaywrightSpecs(job: Job, index: number, worktree: string): { files: string[]; feedback: string } {
    if (this.resolveProject(job.project)?.language === "python") return { files: [], feedback: "" };
    const n = index + 1;
    const result = setPlaywrightSpecsIgnored(worktree);
    if (result.kind === "none") return { files: [], feedback: "" };
    if (result.kind === "unchanged") return { files: ["bunfig.toml"], feedback: "" };
    if (result.kind === "not_set") {
      const detail = `task ${n}: ${result.reason}`;
      // the checks run again and again; the same reason is recorded once
      if (!job.events.some((e) => e.kind === "playwright_specs_not_ignored" && e.detail === detail)) {
        job.events.push({ at: now(), kind: "playwright_specs_not_ignored", detail });
        this.save(job);
      }
      return { files: [], feedback: "" };
    }
    const paths = result.paths.join(", ");
    job.events.push({ at: now(), kind: "playwright_specs_ignored", detail: `task ${n}: kept ${paths} out of bun test; set bunfig.toml` });
    this.save(job);
    return {
      files: ["bunfig.toml"],
      feedback: `The server kept ${paths} out of bun test (pathIgnorePatterns in bunfig.toml), because it imports @playwright/test and only runs under Playwright's own runner.`,
    };
  }

  /** FR188 (3): the jest-dom matcher types for bun:test, so the typecheck accepts toBeInTheDocument() and the other checks. */
  private async setUpJestDomTypesForImport(job: Job, index: number, worktree: string, testFile: string, page: { files: string[]; feedback: string }): Promise<{ files: string[]; feedback: string }> {
    const n = index + 1;
    const types = setJestDomTypes(worktree);
    const files = [...page.files];
    if (types.kind === "not_set") {
      job.events.push({ at: now(), kind: "dom_test_preload_not_set", detail: `task ${n}: jest-dom types: ${types.reason}` });
      this.save(job);
      return { files, feedback: page.feedback };
    }
    files.push(JEST_DOM_TYPES_FILE);
    if (types.kind === "unchanged") return { files, feedback: page.feedback };
    if (types.set.includes("tsconfig.json")) files.push("tsconfig.json");
    job.events.push({ at: now(), kind: "dom_test_preload_set", detail: `task ${n}: ${testFile} imports @testing-library/jest-dom; set ${types.set.join(", ")}` });
    this.save(job);
    const note = `The server set up the jest-dom matcher types for bun:test (${JEST_DOM_TYPES_FILE}), so expect(...).toBeInTheDocument() and the other jest-dom checks typecheck.`;
    return { files, feedback: page.feedback ? `${page.feedback}\n${note}` : note };
  }

  /**
   * FR203 (1) (a)-(c): registers jest-dom's matchers for bun test before the test runs: installs the pinned package when
   * package.json does not list it, then the preload and (when the test does not import jest-dom) the types. Never blocks the job.
   */
  private async setUpJestDomMatchers(job: Job, index: number, worktree: string, testFile: string, withTypes: boolean): Promise<{ files: string[]; feedback: string }> {
    const n = index + 1;
    let packageText = "";
    try {
      packageText = readFileSync(join(worktree, "package.json"), "utf-8");
    } catch {}
    const files: string[] = [];
    const changed: string[] = [];
    if (!listsJestDom(packageText)) {
      const argv = jestDomInstallArgv();
      let result: { exit_status: number; output: string; timed_out: boolean };
      try {
        result = await (this.limits.installRunner ?? runInstall)(worktree, argv, this.limits.installTimeoutMs ?? INSTALL_TIMEOUT_MS);
      } catch (error) {
        result = { exit_status: 1, output: `The install could not run: ${error instanceof Error ? error.message : String(error)}`, timed_out: false };
      }
      job.checks.push({ at: now(), task: index, check: "package_install", command: argv.join(" "), exit_status: result.exit_status, output: result.output });
      if (result.exit_status !== 0 || result.timed_out) {
        const firstLine = result.output.split("\n").find((l) => l.trim()) ?? (result.timed_out ? "the install timed out" : `exit ${result.exit_status}`);
        const detail = `task ${n}: could not add ${jestDomLabel()}: ${firstLine}`;
        // the green stage tries again; the same failure is recorded once
        if (!job.events.some((e) => e.kind === "jest_dom_matchers_not_set" && e.detail === detail)) job.events.push({ at: now(), kind: "jest_dom_matchers_not_set", detail });
        this.save(job);
        return { files: [], feedback: "" };
      }
      files.push(...MANIFEST_FILES.npm);
      changed.push(jestDomLabel());
    }
    const preload = setJestDomPreload(worktree);
    if (preload.kind === "not_set") {
      job.events.push({ at: now(), kind: "jest_dom_matchers_not_set", detail: `task ${n}: ${preload.reason}` });
    } else {
      files.push("bunfig.toml", JEST_DOM_PRELOAD_FILE);
      if (preload.kind === "set") changed.push(...preload.set);
    }
    if (withTypes) {
      const types = setJestDomTypes(worktree);
      if (types.kind === "not_set") {
        job.events.push({ at: now(), kind: "jest_dom_matchers_not_set", detail: `task ${n}: jest-dom types: ${types.reason}` });
      } else {
        files.push(JEST_DOM_TYPES_FILE);
        if (types.kind === "set") {
          if (types.set.includes("tsconfig.json")) files.push("tsconfig.json");
          changed.push(...types.set);
        }
      }
    }
    this.save(job);
    if (changed.length === 0) return { files, feedback: "" };
    job.events.push({ at: now(), kind: "jest_dom_matchers_set", detail: `task ${n}: ${testFile} uses jest-dom matchers; set ${changed.join(", ")}` });
    this.save(job);
    const feedback = preload.kind === "not_set" ? "" : `The server registered jest-dom's matchers for bun test (preloaded from ./${JEST_DOM_PRELOAD_FILE} in bunfig.toml), so expect(...).toBeInTheDocument() and the other jest-dom checks work without importing jest-dom.`;
    return { files, feedback };
  }

  /**
   * FR250 (1): Testing Library's cleanup preload, when @testing-library/react is listed in package.json or the task's test imports it.
   * Pushes the files it owns into `files` and the paths it set into `changed`. Never blocks the job: a refusal is recorded as an event.
   */
  private setUpRtlCleanup(job: Job, index: number, worktree: string, testFile: string | undefined, files: string[], changed: string[], emitEvent: boolean): void {
    let listed = false;
    try {
      const pkg = JSON.parse(readFileSync(join(worktree, "package.json"), "utf-8"));
      listed = Boolean(pkg?.dependencies?.["@testing-library/react"] ?? pkg?.devDependencies?.["@testing-library/react"]);
    } catch {}
    let imported = false;
    if (!listed && testFile) {
      try {
        imported = /["']@testing-library\/react["']/.test(readFileSync(join(worktree, testFile), "utf-8"));
      } catch {}
    }
    if (!listed && !imported) return;
    const cleanup = setRtlCleanupPreload(worktree);
    if (cleanup.kind === "not_set") {
      job.events.push({ at: now(), kind: "dom_test_preload_not_set", detail: `task ${index + 1}: cleanup preload: ${cleanup.reason}` });
      this.save(job);
      return;
    }
    files.push("bunfig.toml", RTL_CLEANUP_PRELOAD_FILE);
    if (cleanup.kind !== "set") return;
    changed.push(...cleanup.set);
    if (emitEvent) {
      job.events.push({ at: now(), kind: "dom_test_preload_set", detail: `task ${index + 1}: set ${cleanup.set.join(", ")} for the Testing Library cleanup` });
      this.save(job);
    }
  }

  /**
   * FR184 (3), (4), (5): installs happy-dom (pinned, through the install runner) when package.json does not list it, then
   * sets the bun test preload. Never blocks the job: a failure is recorded as an event and the checks run as before.
   * Returns the files the server changed or owns, so the task's commit and the red stage's file check accept them.
   */
  private async setUpDomTestPreload(job: Job, index: number, worktree: string, why: string, testFile?: string): Promise<{ files: string[]; feedback: string }> {
    if (this.resolveProject(job.project)?.language === "python") return { files: [], feedback: "" };
    if (hasScreenKit(worktree)) { // FR242 (4): the kit's simulated page is set up already; no install, no preload write
      // FR250 (1): a kit laid before the cleanup existed gets it too (only a kit that really laid its simulated page: marker-only trees are left alone)
      const kitFiles: string[] = [];
      if (existsSync(join(worktree, DOM_TEST_PRELOAD_FILE))) this.setUpRtlCleanup(job, index, worktree, testFile, kitFiles, [], true);
      return { files: kitFiles, feedback: "" };
    }
    const n = index + 1;
    let packageText = "";
    try {
      packageText = readFileSync(join(worktree, "package.json"), "utf-8");
    } catch {}
    const files: string[] = [];
    const changed: string[] = [];
    if (!listsInteractionDeps(packageText)) {
      const argv = interactionDepsArgv();
      let result: { exit_status: number; output: string; timed_out: boolean };
      try {
        result = await (this.limits.installRunner ?? runInstall)(worktree, argv, this.limits.installTimeoutMs ?? INSTALL_TIMEOUT_MS);
      } catch (error) {
        result = { exit_status: 1, output: `The install could not run: ${error instanceof Error ? error.message : String(error)}`, timed_out: false };
      }
      job.checks.push({ at: now(), task: index, check: "package_install", command: argv.join(" "), exit_status: result.exit_status, output: result.output });
      if (result.exit_status !== 0 || result.timed_out) {
        const first = result.output.split("\n").find((l) => l.trim()) ?? (result.timed_out ? "the install timed out" : `exit ${result.exit_status}`);
        job.events.push({ at: now(), kind: "dom_test_preload_not_set", detail: `task ${n}: could not add ${interactionDepsLabel()}: ${first}` });
        this.save(job);
        return { files: [], feedback: "" };
      }
      files.push(...MANIFEST_FILES.npm);
      changed.push(interactionDepsLabel());
    }
    const preload = setDomTestPreload(worktree);
    if (preload.kind === "not_set") {
      job.events.push({ at: now(), kind: "dom_test_preload_not_set", detail: `task ${n}: ${preload.reason}` });
    } else {
      files.push("bunfig.toml", DOM_TEST_PRELOAD_FILE);
      if (preload.kind === "set") changed.push(...preload.set);
    }
    if (preload.kind !== "not_set") this.setUpRtlCleanup(job, index, worktree, testFile, files, changed, false);
    this.save(job);
    if (changed.length === 0) return { files, feedback: "" };
    job.events.push({ at: now(), kind: "dom_test_preload_set", detail: `task ${n}: ${why}; set ${changed.join(", ")}` });
    this.save(job);
    if (preload.kind === "not_set") return { files, feedback: "" };
    return {
      files,
      feedback: `The server set up a simulated page for bun test (happy-dom, preloaded from ./${DOM_TEST_PRELOAD_FILE} in bunfig.toml), so tests that render can use document and window.`,
    };
  }

  /**
   * FR213 (1): what the red check would repair or accept in the test file as it is on disk now, worked out in memory from the same
   * inputs checkRedStage gives redContentCheck (owner Option A 2026-11-12 for the bun:test globals). Writes nothing.
   */
  private async redEditHandled(job: Job, taskIndex: number, worktree: string, testFile: string) {
    const task = job.plan!.tasks[taskIndex];
    let source: string;
    try {
      source = readFileSync(join(worktree, testFile), "utf8");
    } catch {
      return undefined;
    }
    // FR224: the job's files count as the task's own; only later jobs' files stay outside it
    return redEditRepairs({
      testFile,
      source,
      taskFiles: this.taskFiles(job, task),
      outOfTask: "certain_only",
      ...(job.feature && this.models.laterJobRequests
        ? { laterJobFiles: laterJobFileOwners(this.models.laterJobRequests(job.feature.id, job.feature.index), job.feature.index + 1) }
        : {}),
      existingFiles: await committedCodeFiles(worktree, testFile),
      packageName: packageNameOf(worktree),
      exists: (p) => existsSync(join(worktree, p)),
    });
  }

  /**
   * FR243 (1), (2), (5): after a check run, the decision whether every failure in its output points at a file the task may not
   * change. When blocked, one off_limits_block event is recorded at the first such run (each task, check and file set once).
   * Observation only: the caller's control flow is unchanged; the decision is returned for the step that acts on it.
   * `taskIndex` null is the job's final checks.
   */
  private offLimitsBlock(
    job: Job,
    ctx: RunContext,
    taskIndex: number | null,
    check: string,
    output: string,
    opts: { lockedRedTest?: string; serverFiles?: readonly string[]; attemptEnd?: boolean; redStage?: boolean } = {}
  ): BlockDecision | null {
    if (!job.plan || !job.worktree) return null;
    try {
      const task = taskIndex === null ? undefined : job.plan.tasks[taskIndex];
      const locked = opts.redStage ? undefined : opts.lockedRedTest ?? ctx.redTests.get(task as PlannedTask)?.path;
      const own = opts.redStage && task?.test_file ? [task.test_file] : [];
      const lockedChecks = [...new Set([...(job.protected_tests ?? []).map((t) => t.path), ...(job.frozen_checks?.files ?? []).map((t) => t.path)])].filter((f) => f !== locked);
      const decision = blockDecision({
        output,
        ctx: {
          lockedRedTest: locked,
          lockedChecks,
          jobFiles: [...(task ? this.taskFiles(job, task) : jobFiles(job)), ...own], // FR243 (4): a file the review model allowed is the task's own
          serverFiles: [...new Set(["bunfig.toml", DOM_TEST_PRELOAD_FILE, JEST_DOM_PRELOAD_FILE, RTL_CLEANUP_PRELOAD_FILE, JEST_DOM_TYPES_FILE, ...(opts.serverFiles ?? [])])],
        },
        attemptEnd: opts.attemptEnd === true,
        projectRoot: job.worktree.path,
      });
      if (!decision.blocked) return decision;
      const key = `${taskIndex ?? "job"}|${check}|${[...decision.files].sort().join(",")}`;
      if (ctx.offLimitsSeen.has(key)) return decision;
      ctx.offLimitsSeen.add(key);
      const who = taskIndex === null ? "the job" : `task ${taskIndex + 1}`;
      job.events.push({ at: now(), kind: "off_limits_block", detail: `${who}: the ${check} check is blocked: every failure is in ${decision.files.join(", ")}, which the task may not change` });
      this.save(job);
      return decision;
    } catch {
      return null;
    }
  }

  /**
   * FR243 (3), (5): known fixes first. For a blocked check run, each KNOWN_REPAIRS entry (in list order) that applies to a blocked
   * file runs, at most once per task, file and repair. A changed file is committed the way the server commits its own changes and a
   * rewritten locked red test is kept in step (ctx.redTests, protected_tests); then the same check runs again (`rerun`). The block
   * is cleared when the re-run passes or a failure in it points at a file the task may change; the re-run's result is returned
   * for the caller's ordinary path. Otherwise null: the caller uses the original result exactly as today. Every repair tried is
   * one off_limits_repair event. Only the server calls this; nothing here touches ladder.attempts, so no attempt is used.
   */
  private async knownRepairsFirst<R extends { ok: boolean; output?: string }>(
    job: Job,
    ctx: RunContext,
    taskIndex: number | null,
    check: string,
    decision: BlockDecision | null,
    output: string,
    opts: { lockedRedTest?: string; serverFiles?: readonly string[]; redStage?: boolean; attemptEnd?: boolean },
    rerun: () => Promise<R>
  ): Promise<{ result: R; lockedTestContent?: string } | null> {
    if (!decision?.blocked || !job.plan || !job.worktree) return null;
    const lockedRedBase = opts.redStage ? undefined : await this.lockedRedBase(job, ctx, opts.lockedRedTest);
    const worktree = job.worktree.path;
    const task = taskIndex === null ? undefined : job.plan.tasks[taskIndex];
    const who = taskIndex === null ? "the job" : `task ${taskIndex + 1}`;
    const serverFiles = [...new Set(["bunfig.toml", DOM_TEST_PRELOAD_FILE, JEST_DOM_PRELOAD_FILE, RTL_CLEANUP_PRELOAD_FILE, JEST_DOM_TYPES_FILE, ...(opts.serverFiles ?? [])])];
    let current = decision;
    let currentOutput = output;
    let lockedTestContent: string | undefined;
    // FR243 (3): a repair is kept only when the block clears; otherwise everything a repair touched goes back (rollBack)
    const head = await git(worktree, ["rev-parse", "HEAD"]);
    const preHead = head.code === 0 ? head.out.trim() : null;
    const snapshots = new Map<string, Buffer | null>();
    const stored = task ? ctx.redTests.get(task) : undefined;
    const storedBefore = stored?.content;
    const protectedBefore = job.protected_tests;
    const redBefore = new Map<{ path: string; content: Buffer }, Buffer>();
    let touched = false;
    const rollBack = async (): Promise<null> => {
      if (!touched) return null;
      if (preHead) {
        const at = await git(worktree, ["rev-parse", "HEAD"]);
        if (at.code === 0 && at.out.trim() !== preHead) await git(worktree, ["reset", "-q", "--soft", preHead]);
      }
      for (const [path, content] of snapshots) {
        const full = join(worktree, path);
        if (content === null) rmSync(full, { force: true });
        else writeFileSync(full, content);
      }
      // the index entries of those files go back to the pre-repair commit (one path at a time: an unknown path fails on its own)
      if (preHead) for (const path of snapshots.keys()) await git(worktree, ["reset", "-q", preHead, "--", path]);
      // the stored red test goes back last: in the FR249 (2) same-file case redBefore saw it only after the repair had changed it
      for (const [red, content] of redBefore) red.content = content;
      if (stored && storedBefore !== undefined) stored.content = storedBefore;
      job.protected_tests = protectedBefore;
      this.save(job);
      return null;
    };
    for (const repair of KNOWN_REPAIRS) {
      for (const file of current.files) {
        const key = `${taskIndex ?? "job"}|${file}|${repair.name}`;
        if (ctx.repairsTried.has(key)) continue;
        const status = await git(worktree, ["status", "--porcelain", "--untracked-files=all"]);
        const changedFiles = status.code === 0 ? status.out.split("\n").filter((l) => l.length > 3).map((l) => l.slice(3).trim()) : [];
        const rctx = { worktree, output: currentOutput, lockedRedTest: opts.lockedRedTest, serverFiles, changedFiles, taskFiles: task ? this.taskFiles(job, task) : [], screenKit: hasScreenKit(worktree), protectedTests: (job.protected_tests ?? []).map((t) => t.path), scenarioTexts: scenarioTextsOf(job.approved_scenarios?.plain_text.steps ?? []), ...(lockedRedBase === undefined ? {} : { lockedRedBase }) };
        if (!repair.applies(file, current, rctx)) continue;
        ctx.repairsTried.add(key);
        const event = (outcome: string) => {
          job.events.push({ at: now(), kind: "off_limits_repair", detail: `${who}: repair ${repair.name} on ${file} (${check} check): ${outcome}` });
          this.save(job);
        };
        // a repair writes tsconfig.json, the blocked file or the locked red test: their content before the first repair is kept
        for (const path of new Set(["tsconfig.json", file, ...(opts.lockedRedTest ? [opts.lockedRedTest] : [])])) {
          if (!snapshots.has(path)) snapshots.set(path, existsSync(join(worktree, path)) ? readFileSync(join(worktree, path)) : null);
        }
        touched = true;
        const ran = await repair.run(file, current, rctx);
        if (ran.outcome === "unchanged") {
          event("changed nothing");
          continue;
        }
        if (ran.commit?.length) {
          try {
            await this.commitUnlessStopped(job.id, worktree, ran.commit, `ken-code: known repair ${repair.name}`);
          } catch (error) {
            if (this.stopped(job.id)) throw error;
            event(`not cleared (the commit failed: ${error instanceof Error ? error.message : String(error)})`);
            return rollBack();
          }
        }
        if (ran.lockedTestContent !== undefined && opts.lockedRedTest && task) {
          lockedTestContent = ran.lockedTestContent;
          if (stored) stored.content = Buffer.from(ran.lockedTestContent);
          job.protected_tests = lockRedTest(job.protected_tests, opts.lockedRedTest, sha256Of(join(worktree, opts.lockedRedTest)));
        }
        // FR247 (2): a repaired protected test of an earlier task keeps its protected hash and stored red test in step with the file
        this.keepProtectedFileInStep(job, ctx, file, opts.lockedRedTest, redBefore);
        const result = await rerun();
        const after = result.ok ? null : this.offLimitsBlock(job, ctx, taskIndex, check, result.output ?? "", opts);
        if (result.ok || (after !== null && !after.blocked)) {
          event("cleared");
          return { result, ...(lockedTestContent === undefined ? {} : { lockedTestContent }) };
        }
        event("not cleared");
        if (after?.blocked) {
          current = after;
          currentOutput = result.output ?? "";
        }
      }
    }
    return rollBack();
  }

  /**
   * FR118: the red stage's checks for a finished red attempt (see taskRedGreen.ts). Every run is recorded as a "red" check.
   * A rejection is recorded as a check_failed event and the worktree goes back to the last commit (nothing else is
   * uncommitted while red is worked), so the next attempt starts clean.
   */
  private async checkRed(job: Job, taskIndex: number, worktree: string, ctx: RunContext, serverFiles?: readonly string[], noTestChangeBounce?: boolean): Promise<RedResult & { alreadyDone?: true; partlyDone?: { scenarios: string[]; output: string } }> {
    const task = job.plan!.tasks[taskIndex];
    const project = this.resolveProject(job.project);
    const commands = project?.commands ?? (project?.language === "python" ? PYTHON_COMMANDS : project ? TYPESCRIPT_COMMANDS : null);
    const language = project?.language === "python" ? "python" : "typescript";
    const defaults = language === "python" ? PYTHON_FILE_COMMANDS : TYPESCRIPT_FILE_COMMANDS;
    // FR243 (4): an off-limits file the review model allowed this task may change alongside the red test (not an "other file changed")
    const allowedOffLimits = this.offLimitsAllowedFor(job, task);
    const redServerFiles = [...(serverFiles ?? []), ...(allowedOffLimits !== null && allowedOffLimits !== task.test_file ? [allowedOffLimits] : [])];
    const redRun = (commands: ProjectCommands) =>
      checkRedStage({
          worktree,
          testFile: task.test_file ?? "",
          unitTestCommand: task.unit_test_command,
          commands,
          language,
          lintFile: project?.commands?.lint_file ?? defaults.lint_file,
          typecheckFile: project?.commands?.typecheck_file ?? defaults.typecheck_file,
          // FR224: every file of the job counts as this task's own (no other task of the job owns a file); later jobs' files stay outside
          taskFiles: this.taskFiles(job, task),
          outOfTask: "certain_only",
          ...(job.feature && this.models.laterJobRequests
            ? { laterJobFiles: laterJobFileOwners(this.models.laterJobRequests(job.feature.id, job.feature.index), job.feature.index + 1) }
            : {}),
          ...(redServerFiles.length > 0 ? { serverFiles: redServerFiles } : {}),
        });
    let result: RedResult = !commands ? { ok: false, runs: [], reason: reject("project-missing", job.project) } : await redRun(commands);
    const recordRed = (result: RedResult): void => {
      for (const r of result.runs) job.checks.push({ at: now(), task: taskIndex, check: "red", ...r });
      if (result.importsAdded?.length) {
        job.events.push({ at: now(), kind: "red_test_imports_added", detail: ruleReason("bun-test-imports-added", taskIndex + 1, task.test_file ?? "", result.importsAdded) });
      }
      if (result.pathsCorrected?.length) {
        job.events.push({ at: now(), kind: "red_test_paths_corrected", detail: ruleReason("climbing-path-corrected", taskIndex + 1, task.test_file ?? "", result.pathsCorrected) });
      }
      if (result.endingsCorrected?.length) {
        job.events.push({ at: now(), kind: "red_test_paths_corrected", detail: ruleReason("file-endings-corrected", taskIndex + 1, task.test_file ?? "", result.endingsCorrected) });
      }
      if (result.importsCorrected?.length) {
        job.events.push({ at: now(), kind: "red_test_paths_corrected", detail: ruleReason("missing-import-corrected", taskIndex + 1, task.test_file ?? "", result.importsCorrected) });
      }
      if (result.rootRendersWrapped?.length) {
        job.events.push({ at: now(), kind: "red_test_paths_corrected", detail: ruleReason("root-render-wrapped", taskIndex + 1, task.test_file ?? "", result.rootRendersWrapped) });
      }
      if (result.userEventsAwaited?.length) {
        job.events.push({ at: now(), kind: "red_test_paths_corrected", detail: ruleReason("user-event-awaited", taskIndex + 1, task.test_file ?? "", result.userEventsAwaited) });
      }
      if (result.messagesDropped?.length) {
        job.events.push({ at: now(), kind: "red_test_paths_corrected", detail: ruleReason("matcher-message-dropped", taskIndex + 1, task.test_file ?? "", result.messagesDropped) });
      }
      if (result.textWidened?.length) {
        job.events.push({ at: now(), kind: "red_test_paths_corrected", detail: ruleReason("container-text-widened", taskIndex + 1, task.test_file ?? "", result.textWidened) });
      }
      if (result.outOfTaskCheckerFault?.length) {
        job.events.push({ at: now(), kind: "out_of_task_checker_fault", detail: ruleReason("out-of-task-checker-fault", taskIndex + 1, result.outOfTaskCheckerFault) });
      }
      if (result.outOfTaskWarnings?.length) {
        job.events.push({ at: now(), kind: "red_out_of_task_warning", detail: ruleReason("out-of-task-uncertain", taskIndex + 1, task.test_file ?? "", result.outOfTaskWarnings) });
      }
    };
    recordRed(result);
    if (commands && !result.ok && !result.noTestChange) {
      // FR243 (2), (3): a red-stage run blocked only by off-limits files gets the known repairs first, before the rejection's reset;
      // a cleared block goes on with the re-run's result (red held, or today's rejection of a changeable-file failure), no attempt used
      const failing = (r: RedResult) => [...r.runs].reverse().find((x) => x.exit_status !== 0);
      const first = failing(result);
      if (first) {
        const check = /error TS\d+/.test(first.output) ? "typecheck" : "red";
        const blockOpts = { serverFiles: serverFiles ?? [], redStage: true };
        const repaired = await this.knownRepairsFirst(job, ctx, taskIndex, check, this.offLimitsBlock(job, ctx, taskIndex, check, first.output, blockOpts), first.output, blockOpts, async () => {
          const red = await redRun(commands);
          recordRed(red);
          return { ok: red.ok, output: failing(red)?.output ?? "", red };
        });
        if (repaired) result = repaired.result.red;
      }
    }
    if (!result.ok && result.passedAtOnce) {
      // FR205 (1): the test passes at once and an earlier task of this job already lists one of this task's files: if the task's
      // checks pass too, there is nothing to build. This runs before the reset, with the new test file in place.
      // FR224: also when an earlier task's commit in this round changed one of this task's files without listing it (committed changes only).
      let earlier = earlierTaskListsFile(job.plan!.tasks, taskIndex);
      if (!earlier && taskIndex > 0 && job.worktree) {
        const diff = await git(worktree, ["diff", "--name-only", fixRoundBase(job) ?? job.worktree.base_commit, "HEAD"]);
        if (diff.code === 0) earlier = earlierTasksChangedFile(diff.out.split("\n").map((n) => n.trim()).filter(Boolean), task.files);
      }
      // FR253 (2): in a feature's later job (feature.index is 1-based) a task file already in the base commit was built by an earlier job
      if (!earlier && job.feature && job.feature.index > 1 && job.worktree && task.files.length > 0) {
        const listed = await git(worktree, ["ls-tree", "--name-only", "-r", job.worktree.base_commit, "--", ...task.files]);
        if (listed.code === 0 && listed.out.split("\n").some((n) => task.files.includes(n.trim()))) earlier = true;
      }
      const testFile = task.test_file ?? "";
      const run = earlier && testFile !== "" ? await this.runOnlyTaskChecks(job, taskIndex) : null;
      if (run?.ok) {
        // FR251 (1): when an earlier task already locked this same test file, the lock moves to the new file's hash before the guard runs,
        // so the guard does not call the task's own addition a change; a refusal puts the exact previous locks back.
        const previousLocks = job.protected_tests;
        if ((job.protected_tests ?? []).some((t) => t.path === testFile)) {
          job.protected_tests = lockRedTest(job.protected_tests, testFile, sha256Of(join(worktree, testFile)));
        }
        const guarded = await this.guardAndCommit(job, taskIndex, [...(serverFiles ?? [])], testFile);
        if (guarded.ok) {
          job.events.push({ at: now(), kind: "task_already_done", detail: ruleReason("already-done", taskIndex + 1) });
          this.save(job);
          return { ...result, alreadyDone: true };
        }
        job.protected_tests = previousLocks;
        this.save(job);
        // FR251 (2): the turn-down reason names the guard's refusal after the passed-at-once reason
        result = { ...result, reason: `${result.reason}\n${alreadyDoneGuardRefusedLine(guarded.output)}` };
      } else if (run) {
        // FR233 (1): the earlier task wrote this task's file part-way and only this task's frozen scenarios still fail: red is held
        // as is (no reset, no check_failed event) and the task goes to green on those scenarios; it is not a passed-at-once turn-down.
        if (run.check === "scenarios" && run.failing_scenarios.length > 0 && run.failing_scenarios.every((n) => task.scenarios.includes(n))) {
          this.save(job);
          return { ...result, ok: true, partlyDone: { scenarios: run.failing_scenarios, output: run.output } };
        }
        // FR233 (2): any other failure of that run keeps today's turn-down, with one more line naming the first failing line
        result = { ...result, reason: `${result.reason}\n${alreadyDoneCheckFailedLine(run.output, run.check)}` };
      }
      ctx.passedAtOnceTurnDowns.add(task);
    }
    if (!result.ok && result.noTestChange && noTestChangeBounce) {
      // FR208 (2): a first no-test-change finish is sent back inside the attempt: nothing is reset and no check_failed event is recorded
      this.save(job);
      return result;
    }
    if (!result.ok) {
      await resetJobWorktree(worktree);
      ctx.tree++;
      job.events.push({ at: now(), kind: "check_failed", detail: `task ${taskIndex + 1}: ${result.reason.split("\n")[0]}` });
    }
    this.save(job);
    return result;
  }

  /**
   * FR240 (2): the green finish checks of a task. When the typecheck fails asking for the browser types ("DOM" missing from
   * tsconfig.json lib), the server adds it once per task, commits tsconfig.json on its own and runs the checks again; the finish
   * is judged on that rerun. No attempt is used. Any other failure, or a second one in the same task, is returned as it is.
   */
  private async checkTaskWithDomNet(job: Job, index: number, worktree: string, ctx: RunContext): Promise<{ ok: true } | { ok: false; output: string; check?: CheckName; failing_scenarios?: string[]; whole_suite?: true }> {
    const check = await this.checkTask(job, index);
    const task = job.plan!.tasks[index];
    if (check.ok || check.check !== "typecheck" || ctx.domSafetyNets.has(task) || !typecheckAsksForDom(check.output)) return check;
    if (hasScreenKit(worktree)) return check; // FR242 (4): a kit project's tsconfig.json has DOM already; nothing to add, no rerun
    ctx.domSafetyNets.add(task);
    const dom = setTsconfigDom(worktree);
    if (dom.kind !== "set") return check;
    job.events.push({ at: now(), kind: "tsconfig_dom_added", detail: `task ${index + 1}: added "DOM" to tsconfig.json lib (the typecheck asked for DOM)` });
    this.save(job);
    try {
      await this.commitUnlessStopped(job.id, worktree, ["tsconfig.json"], "ken-code: tsconfig DOM");
    } catch (error) {
      if (this.stopped(job.id)) throw error;
      return { ok: false, output: `Could not commit the tsconfig.json change: ${error instanceof Error ? error.message : String(error)}` };
    }
    return this.checkTask(job, index);
  }

  /**
   * The ordered checks for a finished task (FR69): lint, typecheck, unit, scenarios in the worktree,
   * stopping at the first failure. The worker's own summary is never success.
   */
  private async checkTask(job: Job, taskIndex: number): Promise<{ ok: true } | { ok: false; output: string; check?: CheckName; failing_scenarios?: string[]; whole_suite?: true }> {
    const project = this.resolveProject(job.project);
    const commands = project?.commands ?? (project?.language === "python" ? PYTHON_COMMANDS : project ? TYPESCRIPT_COMMANDS : null);
    const message = (output: string) => {
      job.events.push({ at: now(), kind: "check_failed", detail: `task ${taskIndex + 1}: ${output.split("\n")[0]}` });
      this.save(job);
      return { ok: false as const, output };
    };
    if (!commands) return message(`Project "${job.project}" can no longer be found, so the checks cannot run.`);
    const result = await runTaskChecks(
      { worktree: job.worktree!.path, commands, language: project?.language === "python" ? "python" : "typescript", task: job.plan!.tasks[taskIndex], taskIndex },
      (record) => {
        job.checks.push(record);
        this.save(job);
      }
    );
    return result.ok ? result : { ...message(result.output), check: result.check, failing_scenarios: result.failing_scenarios, whole_suite: result.whole_suite };
  }

  /**
   * FR199 (2): the task's checks run once on the worktree as it is, for a keeps-working-only task before any worker turn.
   * True when they all pass (nothing to build). A failure is not recorded as a failed check: the task then runs today's single flow.
   */
  private async checkOnlyTaskPasses(job: Job, taskIndex: number): Promise<boolean> {
    return (await this.runOnlyTaskChecks(job, taskIndex))?.ok === true;
  }

  /**
   * FR233 (1): the same single run of the task's checks as checkOnlyTaskPasses, keeping its result (null when the project
   * cannot be found). A failure is not recorded as a failed check.
   */
  private async runOnlyTaskChecks(job: Job, taskIndex: number, subTask?: PlannedTask): Promise<Awaited<ReturnType<typeof runTaskChecks>> | null> {
    const project = this.resolveProject(job.project);
    const commands = project?.commands ?? (project?.language === "python" ? PYTHON_COMMANDS : project ? TYPESCRIPT_COMMANDS : null);
    if (!commands) return null;
    return runTaskChecks(
      { worktree: job.worktree!.path, commands, language: project?.language === "python" ? "python" : "typescript", task: subTask ?? job.plan!.tasks[taskIndex], taskIndex },
      (record) => {
        // FR253 (3): a split sub-task's look-ahead run is not a recorded check of any task of the plan
        if (subTask) return;
        job.checks.push(record);
        this.save(job);
      }
    );
  }

  /**
   * The file guard (FR69) after the checks pass: only the task's files changed, frozen and protected
   * files are intact, nothing newly skipped. A pass commits the task as one commit on the job branch;
   * a rejection commits nothing, is recorded, and restores what the worker may not touch.
   * `manifestFiles` (FR70) are the manifest files of an install the owner allowed in this task and that
   * succeeded: they count as the task's files for the guard, the restore after a rejection, and the commit.
   * `failedEditSync` (FR193 (1)) is the attempt's last failed edit-time lockfile sync: when the manifest still has the
   * text it failed on, the commit-time sync reports that failure instead of running the same commands again (at most once:
   * the caller clears it after handing it over).
   */
  private async guardAndCommit(
    job: Job,
    taskIndex: number,
    manifestFiles: string[] = [],
    redTestFile?: string,
    failedEditSync?: { manifestText: string | null; failure: string } | null
  ): Promise<{ ok: true; sha: string } | { ok: false; output: string }> {
    const worktree = job.worktree!.path;
    const task = job.plan!.tasks[taskIndex];
    const input = {
      worktree,
      taskFiles: [...new Set([...this.taskFiles(job, task), ...manifestFiles, ...(redTestFile ? [redTestFile] : [])])],
      frozen: job.frozen_checks?.files ?? [],
      protectedTests: job.protected_tests ?? [],
    };
    const at = now();
    const record = (exit_status: number, output: string) => {
      job.checks.push({ at, task: taskIndex, check: "guard", command: "file guard", exit_status, output });
      this.save(job);
    };
    try {
      const result = await runGuard(input);
      if (!result.ok) {
        const output = violationText(result.violations);
        record(1, output);
        await restoreAfterRejection({ ...input, changed: result.changed });
        job.events.push({ at: now(), kind: "check_failed", detail: `task ${taskIndex + 1}: ${output.split("\n")[0]}` });
        this.save(job);
        return { ok: false, output };
      }
      const project = this.resolveProject(job.project);
      const commands = project?.commands ?? (project?.language === "python" ? PYTHON_COMMANDS : TYPESCRIPT_COMMANDS);
      const language = project?.language === "python" ? "python" : "typescript";
      // FR118: a task whose red stage passed already proved its test fails first, so the fail-first run is not repeated.
      const ff: Awaited<ReturnType<typeof runFailFirst>> = redTestFile
        ? { newTests: [], rejected: false, output: "" }
        : await runFailFirst({ worktree, changed: result.changed, unitTestCommand: task.unit_test_command, taskFiles: task.files, commands, language });
      if (ff.command !== undefined) {
        job.checks.push({ at: now(), task: taskIndex, check: "fail_first", command: ff.command, exit_status: ff.exitStatus ?? 1, output: ff.output });
        this.save(job);
      }
      if (ff.rejected) {
        const output = `Fail-first rejected the task and nothing was committed.\n${ff.output}`;
        job.events.push({ at: now(), kind: "check_failed", detail: `task ${taskIndex + 1}: ${output.split("\n")[0]}` });
        this.save(job);
        return { ok: false, output };
      }
      // FR234 (2): a package the task's code imports that is installed but missing from the package list is put back, or the commit is refused
      const listGuard = await this.packageListGuard(job, taskIndex, worktree, result.changed, language);
      if (!listGuard.ok) {
        job.events.push({ at: now(), kind: "check_failed", detail: `task ${taskIndex + 1}: ${listGuard.output.split("\n")[0]}` });
        this.save(job);
        return { ok: false, output: listGuard.output };
      }
      // FR176 (1): a package list changed without its lockfile gets the lockfile brought up to date and committed with it.
      const manifest = manifestFile(language);
      let toCommit = result.changed;
      if (manifestFiles.length === 0 && result.changed.includes(manifest) && !lockFiles(language).some((f) => result.changed.includes(f))) {
        const headCopy = await git(worktree, ["show", `HEAD:${manifest}`]);
        const worktreeCopy = existsSync(join(worktree, manifest)) ? readFileSync(join(worktree, manifest), "utf-8") : null;
        if (dependencySectionsChanged(language, headCopy.code === 0 ? headCopy.out : null, worktreeCopy)) {
          // FR193 (1): the same manifest already failed its sync at edit time in this attempt, so the failure is not run again
          const failure = failedEditSync && failedEditSync.manifestText === worktreeCopy
            ? failedEditSync.failure
            : await this.syncLockfile(job, taskIndex, worktree, language);
          if (failure) {
            job.events.push({ at: now(), kind: "check_failed", detail: `task ${taskIndex + 1}: ${failure.split("\n")[0]} ${failure.split("\n")[1] ?? ""} ${(failure.split("\n").slice(2).find((l) => l.trim()) ?? "").trim().slice(0, 200)}`.trimEnd() });
            this.save(job);
            return { ok: false, output: failure };
          }
          toCommit = [...new Set([...result.changed, lockfileToCommit(language)])];
        }
      }
      if (listGuard.files.length > 0) toCommit = [...new Set([...toCommit, ...listGuard.files])];
      const sha = await this.commitUnlessStopped(job.id, worktree, toCommit, `ken-code: task ${taskIndex + 1}: ${task.goal}`);
      for (const p of ff.newTests) {
        const entry = { path: p, sha256: sha256Of(join(worktree, p)) };
        job.protected_tests = [...(job.protected_tests ?? []).filter((t) => t.path !== p), entry];
      }
      record(0, "");
      // FR243 (4): the off-limits file the review model allowed this task is shown when its commit includes it
      const allowedFile = this.offLimitsAllowedFor(job, task);
      if (allowedFile !== null && toCommit.some((f) => f === allowedFile)) {
        job.events.push({ at: now(), kind: "off_limits_file_changed", detail: `task ${taskIndex + 1}: changed ${allowedFile}, allowed by the review model's decision` });
      }
      job.events.push({ at: now(), kind: "task_committed", detail: `task ${taskIndex + 1}: ${sha.slice(0, 7)}` });
      this.save(job);
      return { ok: true, sha };
    } catch (error) {
      const output = `The file guard could not run: ${error instanceof Error ? error.message : String(error)}`;
      record(1, output);
      job.events.push({ at: now(), kind: "check_failed", detail: `task ${taskIndex + 1}: ${output}` });
      this.save(job);
      return { ok: false, output };
    }
  }

  /**
   * FR193 (1): when `editPath` is the project's manifest (package.json / pyproject.toml), its text in the worktree
   * before the edit is applied (null when absent), wrapped with the language; otherwise null.
   */
  private manifestTextBefore(job: Job, worktree: string, editPath: string): { language: "typescript" | "python"; text: string | null } | null {
    const project = this.resolveProject(job.project);
    if (!project) return null;
    const language = project.language === "python" ? "python" : "typescript";
    const manifest = manifestFile(language);
    if (pathKey(editPath.trim()) !== manifest) return null;
    return { language, text: existsSync(join(worktree, manifest)) ? readFileSync(join(worktree, manifest), "utf-8") : null };
  }

  /**
   * FR193 (1): after a successful manifest edit, runs the lockfile sync at once when the dependency sections changed.
   * Returns null when nothing changed (nothing ran), otherwise whether it worked, the line or failure text for the worker,
   * and the manifest text the sync ran against.
   */
  private async syncAfterManifestEdit(
    job: Job,
    taskIndex: number,
    worktree: string,
    before: { language: "typescript" | "python"; text: string | null }
  ): Promise<{ ok: boolean; text: string; registry: "npm" | "pypi"; manifestText: string | null } | null> {
    const manifest = manifestFile(before.language);
    const after = existsSync(join(worktree, manifest)) ? readFileSync(join(worktree, manifest), "utf-8") : null;
    if (!dependencySectionsChanged(before.language, before.text, after)) return null;
    const registry = before.language === "python" ? "pypi" : "npm";
    const checksBefore = job.checks.length;
    const failure = await this.syncLockfile(job, taskIndex, worktree, before.language);
    if (failure) return { ok: false, text: failure, registry, manifestText: after };
    const lockfile = lockfileToCommit(before.language);
    // only the frozen check ran: the lockfile already matched the edited package list
    const text = job.checks.length - checksBefore <= 1
      ? `The edited ${manifest} and ${lockfile} are already in step; no package install was needed.`
      : `The server ran the package install so node_modules and ${lockfile} match the edited ${manifest}.`;
    return { ok: true, text, registry, manifestText: after };
  }

  /**
   * FR176 (1): runs the frozen lockfile check in the worktree and, when it fails, the sync commands in order.
   * Every run is recorded as a "lockfile_sync" check. Returns null when the lockfile is in step (or was brought
   * up to date), otherwise the text that explains the failure, with the failed command and its install output.
   */
  private async syncLockfile(job: Job, taskIndex: number, worktree: string, language: "typescript" | "python"): Promise<string | null> {
    const timeoutMs = this.limits.installTimeoutMs ?? INSTALL_TIMEOUT_MS;
    const run = async (argv: string[]): Promise<{ ok: boolean; output: string }> => {
      let result: { exit_status: number; output: string; timed_out: boolean };
      try {
        result = await (this.limits.installRunner ?? runInstall)(worktree, argv, timeoutMs);
      } catch (error) {
        result = { exit_status: 1, output: `The command could not run: ${error instanceof Error ? error.message : String(error)}`, timed_out: false };
      }
      job.checks.push({ at: now(), task: taskIndex, check: "lockfile_sync",
        command: argv.join(" "), exit_status: result.exit_status, output: result.output });
      this.save(job);
      return { ok: result.exit_status === 0 && !result.timed_out, output: result.output };
    };
    if ((await run(frozenCheckArgv(language))).ok) return null;
    for (const argv of syncArgvs(language)) {
      const step = await run(argv);
      if (!step.ok) return `The package list changed without its lockfile, and bringing the lockfile up to date failed, so nothing was committed.\n${argv.join(" ")}:\n${step.output}`;
    }
    return null;
  }

  private awaitingApproval(job: Job): Job["proposals"][number] {
    const latest = job.proposals[job.proposals.length - 1];
    if (job.state !== "waiting_for_you" || job.waiting_for !== "approval" || !latest || latest.decision) {
      throw new JobError("wrong_state", `The job is ${job.state}; it is not waiting for approval.`);
    }
    return latest;
  }

  /** Ask the job model for a scenario proposal (read-only on the project folder); 3 invalid replies make the job stuck. */
  private async proposeScenarios(id: string): Promise<void> {
    const first = this.store.load(id);
    if (!first || first.state === "thrown_away") return;
    const project = this.resolveProject(first.project);
    const language = project?.language;
    if (!project || (language !== "typescript" && language !== "python")) {
      markStuck(first, now(), `Project "${first.project}" can no longer be found.`);
      first.waiting_for = null;
      this.save(first);
      return;
    }
    // FR132: a job remade by try again takes the checks an earlier try had approved, exactly, and is queued as an approval queues it:
    // no proposal, no review, no waiting for the owner. Taken once: a later send-back proposes afresh.
    // Fix 2026-11-24 (FR132 with FR163): carried checks a menu job cannot run (new steps approved before menu mode, whose code a menu job
    // never writes) are not carried; the new try proposes from the menu, and the event says why.
    const carriedMenu = first.carried_checks ? this.menuOf(first) : undefined;
    if (first.carried_checks && carriedMenu) {
      const carriedLibrary = [...new Set([...(await readStepLibrary(project.folder, language)), ...readServerStepLibrary(this.jobsDir, first.project).map((e) => e.phrase)])];
      const offMenu = carriedChecksOffMenu(first.carried_checks.approved.proposal, {
        menu: carriedMenu,
        library: carriedLibrary,
        commands: project.commands ?? (language === "python" ? PYTHON_COMMANDS : TYPESCRIPT_COMMANDS),
      });
      if (offMenu !== undefined) {
        const at = now();
        const from = first.carried_checks.from_job;
        delete first.carried_checks;
        first.updated_at = at;
        first.events.push({ at, kind: "checks_not_carried", detail: `the approved checks of job ${from} (an earlier try of this planned job) do not fit the check menu, so new checks are proposed: ${offMenu}` });
        this.save(first);
      }
    }
    if (first.carried_checks) {
      const at = now();
      const carried = first.carried_checks;
      delete first.carried_checks;
      first.approved_scenarios = structuredClone(carried.approved);
      first.updated_at = at;
      first.events.push({ at, kind: "checks_carried", detail: `the approved checks of job ${carried.from_job} (an earlier try of this planned job) were kept; queued` });
      // FR87: setup ends here, as it does when the owner approves.
      this.pauseSetupClock(first);
      this.scheduler.add(first);
      this.save(first);
      this.scheduler.kick();
      return;
    }
    const serverPhrases = readServerStepLibrary(this.jobsDir, first.project).map((e) => e.phrase);
    const library = [...new Set([...(await readStepLibrary(project.folder, language)), ...serverPhrases])];
    // M51e: for Python a library phrase used under a keyword it is not defined under is a new step; store phrases carry no keyword.
    const keyedLibrary =
      language === "python"
        ? [...(await readStepLibraryEntries(project.folder, language)), ...serverPhrases.map((pattern) => ({ keyword: "any" as const, pattern }))]
        : undefined;
    // FR163 (3): a menu job picks only menu phrases and the library phrases that do not clash with the menu.
    const menu = this.menuOf(first);
    const menuOffer = menu ? { menu, offered: offeredPhrases(menu, library) } : undefined;
    // FR164 (1): a saved feature check that is not on the menu (saved before the switch) is not put into a menu job: it is dropped once,
    // with an event naming it, so every later reader of the job's feature checks agrees.
    if (menuOffer && first.feature && first.feature_checks?.length) {
      const kept: NonNullable<Job["feature_checks"]> = [];
      const dropped: Array<{ name: string; reason: string }> = [];
      const movedSteps: MenuStepMove[] = [];
      for (const c of first.feature_checks) {
        const verdict = checkMenuProposal({ feature: "Feature checks", scenarios: [c] }, { menu: menuOffer.menu, library, commands: project.commands ?? (language === "python" ? PYTHON_COMMANDS : TYPESCRIPT_COMMANDS), maxScenarios: 1, minScenarios: 1, keyedLibrary });
        if (verdict.ok) {
          // FR172 (4): a saved check with a menu step under the wrong group is kept with the step moved to its own group.
          kept.push(verdict.moved ? verdict.value.scenarios[0]! : c);
          if (verdict.moved) movedSteps.push(...verdict.moved);
        } else dropped.push({ name: c.name, reason: verdict.reason });
      }
      if (movedSteps.length > 0) {
        first.feature_checks = kept;
        first.events.push({ at: now(), kind: "checks_menu_steps_moved", detail: movedStepsDetail(movedSteps) });
        this.save(first);
      }
      if (dropped.length > 0) {
        if (kept.length > 0) first.feature_checks = kept;
        else delete first.feature_checks;
        for (const d of dropped) first.events.push({ at: now(), kind: "feature_check_not_on_menu", detail: `The saved feature check "${d.name}" is not on the check menu, so it was left out: ${d.reason}` });
        this.save(first);
      }
    }
    // FR163 (7): menu mode is on but the project's language has no menu (FR167: Python has one now): today's path, said once.
    if (this.models.checkMenu === true && !menu && !first.events.some((e) => e.kind === "check_menu_not_available")) {
      first.events.push({ at: now(), kind: "check_menu_not_available", detail: `No check menu for ${language} projects; the checks are written as before.` });
      this.save(first);
    }
    // FR71: what the give-up shows: the last reply (or rejection note) and one line per unusable attempt.
    let lastOutput = "";
    let rejectedAttempt: { reply: string; reason: string } | null = null;
    let repeats = 0; // M51zq: how many times in a row the model sent back the reply it was just rejected for
    // M51zzp: every check rejection of this proposal round, in order; it starts over where a reviewer sends the proposal back.
    let roundRejections: Array<{ attempt: number; reply: string; reason: string; step: string | undefined }> = [];
    const stepsTried: string[] = [];
    // FR78 (A): the reviewer's reasons on the last failed review (fed back to the proposer), and how many reviews were made.
    let reviewNote = "";
    let reviewReasons: Array<{ scenario: string; reason: string }> = [];
    let reviews = 0;
    for (let round = 0; round <= MAX_REVIEW_REWRITES; round++) {
      let rewrite = false;
      for (let attempt = 1; attempt <= MAX_PROPOSAL_ATTEMPTS && !rewrite; attempt++) {
        const job = this.store.load(id);
        if (!job || job.state === "thrown_away") return;
        if (this.setupLimitPassed(job, SETUP_STAGE.proposal)) return;
        const startedAt = Date.now();
        let outcome: "ok" | "invalid" | "error" = "error";
        let detail: string | undefined;
        let proposal: Proposal | null = null;
        let libraryMatch: { step: string; pattern: string } | undefined;
        let relabelled: string[] = [];
        let earlierRepeat = ""; // M51zzp: set when the reply equals an earlier (not the previous) rejected reply of the round
        let notChecked: string[] = []; // FR163 (3): what a menu reply says no menu step can check
        const sink: ReplySink = { content: "", thinkingChars: 0 };
        // M63zzk (FR157 part 1): a put-in feature check that itself holds a recorded impossible Given or When cannot be fixed by the model, so no attempt is spent on it.
        if (job.feature && job.feature_checks?.length && !openUntestableSendBack(job) && (job.red_gate_given_errors ?? []).length > 0) {
          let badCheck: { name: string; step: string; error: string; keyword: "Given" | "When" } | null = null;
          for (const c of job.feature_checks) {
            const hit = impossibleGiven({ feature: "", scenarios: [c] } as Proposal, job.red_gate_given_errors!);
            if (hit) {
              badCheck = { name: c.name, ...hit };
              break;
            }
          }
          if (badCheck) {
            const sentAt = now();
            if (!usedUntestableSendBack(job)) {
              const reasons = [`${badCheck.name}: The ${badCheck.keyword} step "${badCheck.step}" failed before the work in the red gate (${badCheck.error}), so no test can start from it.`];
              job.untestable_review_sent_back = { at: sentAt, reasons, feature_checks: structuredClone(job.feature_checks) };
              job.events.push({ at: sentAt, kind: "checks_sent_back_untestable", detail: `The feature checks were sent back to be rewritten because a feature check holds a step that cannot work before the work: ${reasons.join("; ")}` });
              job.updated_at = sentAt;
              this.save(job);
              rejectedAttempt = null;
              roundRejections = [];
              round = -1; // the rewrite starts the proposal rounds afresh
              rewrite = true;
              continue;
            }
            const reason = `The feature check "${badCheck.name}" holds the step "${badCheck.step}", which failed before the work in the red gate (${badCheck.error}); the checks were already sent back once, so the job cannot go on.`;
            job.stuck = { reason, failing_check: "scenario_proposal", output: "", steps_tried: stepsTried };
            this.pauseSetupClock(job); // FR87: setup ends here
            markStuck(job, sentAt, reason);
            job.waiting_for = null;
            job.updated_at = sentAt;
            this.save(job);
            return;
          }
        }
        try {
          const content = await this.chatLogged(this.proposalRequest(job, language, library, rejectedAttempt, menuOffer), "proposal", attempt, undefined, sink, { jobId: job.id });
          lastOutput = content;
          let parsed: unknown;
          try {
            parsed = JSON.parse(content);
          } catch {
            parsed = undefined;
            detail = "The reply was not JSON.";
          }
          if (parsed !== undefined) {
            // FR125: a feature job's saved feature checks are put into the proposal by code, exactly as approved, before it is checked.
            // FR131: while the untestable send-back is open the feature checks are rewritable: the reply's first N scenarios are their rewrites, labelled new by code.
            const rewritable = openUntestableSendBack(job) && job.feature && job.feature_checks?.length ? job.feature_checks.length : 0;
            if (rewritable > 0) {
              const own = typeof parsed === "object" && parsed !== null ? (parsed as { scenarios?: unknown }).scenarios : undefined;
              if (!Array.isArray(own) || own.length < rewritable) {
                detail = `The answer must start with the ${rewritable} rewritten feature check${rewritable === 1 ? "" : "s"}, in the same order.`;
                parsed = undefined;
              } else {
                (own as Array<Record<string, unknown>>).slice(0, rewritable).forEach((s) => {
                  if (typeof s === "object" && s !== null) s.label = "new";
                });
              }
            } else if (job.feature && job.feature_checks?.length && !openUntestableSendBack(job)) parsed = putInFeatureChecks(parsed, job.feature_checks, MAX_SCENARIOS);
          }
          if (parsed !== undefined) {
            // FR67 (amended 2026-10-22): a scenario the red gate settled as keeps working is set so by code, whatever the proposer wrote.
            relabelled = applySettledLabels(parsed, settledKeepsWorking(job));
            const checked: { ok: true; value: Proposal; notChecked?: string[]; moved?: MenuStepMove[] } | { ok: false; reason: string; libraryMatch?: { step: string; pattern: string } } = menu
              ? checkMenuProposal(parsed, { menu, library, commands: project.commands ?? (language === "python" ? PYTHON_COMMANDS : TYPESCRIPT_COMMANDS), keyedLibrary })
              : checkProposal(parsed, library, keyedLibrary, true);
            if (checked.ok) {
              notChecked = checked.notChecked ?? [];
              // FR172 (4): menu steps moved to their own group are recorded as one event.
              if (checked.moved) job.events.push({ at: now(), kind: "checks_menu_steps_moved", detail: movedStepsDetail(checked.moved) });
              // M63zzi (FR155 part 1): a Given or When the red gate already found impossible before the work is rejected like any invalid proposal.
              // M63zzk (FR157 part 1): the feature checks put in by code come first and the model cannot change them; only the model's own scenarios are checked.
              const putIn = job.feature && job.feature_checks?.length && !openUntestableSendBack(job) ? job.feature_checks.length : 0;
              const impossible = impossibleGiven(putIn > 0 ? { ...checked.value, scenarios: checked.value.scenarios.slice(putIn) } : checked.value, job.red_gate_given_errors ?? []);
              if (impossible) detail = `The step "${impossible.step}" failed before the work in the red gate (${impossible.error}). What the job creates cannot be a ${impossible.keyword}; check it in a Then step instead.`;
              else {
                proposal = checked.value;
                // FR232 (B2): a send-back rewrite of the first screen job's feature checks that drops every render-step check gets the first sent-back one put back.
                const sentBackChecks = openUntestableSendBack(job) && job.feature && menu ? job.untestable_review_sent_back?.feature_checks ?? [] : [];
                const sentBackRender = sentBackChecks.find((c) => isRenderStepScenario(c, new Set(menu!.map((e) => e.phrase))));
                const rewrittenCount = openUntestableSendBack(job) && job.feature && job.feature_checks?.length ? job.feature_checks.length : 0;
                if (sentBackRender && rewrittenCount > 0 && !holdsRenderStep(proposal.scenarios.slice(0, rewrittenCount)) && this.isFirstRenderJob(job, sentBackChecks)) {
                  const keep = { ...structuredClone(sentBackRender), label: "new" as const };
                  const list = [...proposal.scenarios];
                  const same = list.findIndex((s, i) => i < rewrittenCount && s.name === keep.name);
                  if (same >= 0) list[same] = keep;
                  else if (list.length < MAX_SCENARIOS) list.splice(rewrittenCount, 0, keep);
                  else list[rewrittenCount - 1] = keep;
                  proposal = { ...proposal, scenarios: list };
                  if (!job.events.some((e) => e.kind === "render_check_kept")) job.events.push({ at: now(), kind: "render_check_kept", detail: `The feature check "${keep.name}" renders the component, so it was kept in place of a rewrite that left no render step.` });
                }
              }
            } else {
              detail =
                checked.reason === NO_NEW_SCENARIO_REASON && relabelled.length > 0
                  ? `${checked.reason} The server set ${relabelled.map((n) => `"${n}"`).join(", ")} to keeps_working because ${relabelled.length === 1 ? "it" : "they"} passed before the work, so ${relabelled.length === 1 ? "it" : "they"} cannot be new. Make a different scenario new.`
                  : checked.reason;
              libraryMatch = checked.libraryMatch;
            }
          }
          outcome = proposal ? "ok" : "invalid";
          if (!proposal) {
            // M51zq: review advice that clashes with the check's reason is dropped, and the check's reason comes last and wins.
            const checkReason = detail ?? "The reply was not a valid scenario proposal.";
            const kept = reviewReasons.filter((r) => !(libraryMatch && reviewObjectionConflicts(r.reason, libraryMatch)));
            // M51zq: when a review objected but every objection was dropped, the precedence sentence is still sent, without the dropped objections.
            const precedence = "This check takes precedence over any earlier reviewer advice:\n";
            const objection = reviewReasons.length === 0 ? "" : kept.length === 0 ? precedence : `A reviewer also objected to your earlier version:\n${kept.map((r) => `- ${r.scenario}: ${r.reason}`).join("\n")}\n\n${precedence}`;
            // M51zq: the same reply as the one just rejected is called out, naming the step to change, so the next request is never identical.
            const previous: string | undefined = (rejectedAttempt as { reply: string; reason: string } | null)?.reply;
            const same: boolean = previous !== undefined && (previous === content || (parsed !== undefined && sameJson(previous, parsed)));
            repeats = same ? repeats + 1 : 0;
            const step = libraryMatch?.step ?? /"([^"]+)"/.exec(checkReason)?.[1];
            // M51zzp: a reply equal to any earlier rejected reply of the round (not only the previous one) is a repeat too.
            const earlier = same ? undefined : roundRejections.find((r) => r.reply === content || (parsed !== undefined && sameJson(r.reply, parsed)));
            let repeatNote: string = same
              ? `Your answer is the same as the one just rejected${repeats > 1 ? ` (${ordinal(repeats + 1)} time)` : ""}. ${step ? `Change the step "${step}".` : "Change the proposal."}\n`
              : "";
            if (earlier) {
              const earlierStep = earlier.step ?? step;
              earlierRepeat = `Your answer is the same as the one rejected at attempt ${earlier.attempt}. ${earlierStep ? `Change the step "${earlierStep}".` : "Change the proposal."}`;
              repeatNote = `${earlierRepeat}\n`;
            }
            // M51zzp: every earlier check reason of the round is carried, in order; the latest reason, below them, takes precedence.
            const earlierReasons =
              roundRejections.length === 0
                ? ""
                : `Earlier answers in this round were also rejected for:\n${roundRejections.map((r) => `- attempt ${r.attempt}: ${r.reason}`).join("\n")}\n\nThe latest reason, below, takes precedence over the earlier ones:\n`;
            roundRejections.push({ attempt, reply: content, reason: checkReason, step });
            rejectedAttempt = { reply: content, reason: earlierReasons + repeatNote + objection + checkReason };
          }
        } catch (error) {
          detail = error instanceof Error ? error.message : String(error);
          lastOutput = detail;
        }
        const at = now();
        job.model_calls.push({
          at,
          step: "proposal",
          model: this.jobModelName,
          duration_ms: Date.now() - startedAt,
          outcome,
          ...requestRecord(sink), ...replyRecord(sink.content, sink.thinkingChars),
          ...(detail === undefined ? {} : { detail }),
        });
        job.updated_at = at;
        if (this.setupLimitPassed(job, SETUP_STAGE.proposal)) return;
        if (proposal) {
          // FR163 (3): a menu reply's not_checked list is recorded and changes nothing else.
          if (notChecked.length > 0) job.events.push({ at, kind: "check_menu_gaps", detail: `What no menu step can check yet:\n${notChecked.map((t) => `- ${t}`).join("\n")}` });
          // FR139: a scenario removed earlier as impossible to test is removed again by code if a rewrite brings it back (same name), so it is never reviewed or offered.
          const removedBefore = new Map(removedChecksOf(job).map((r) => [r.scenario, r.reason]));
          const featureCheckNames = new Set((job.feature_checks ?? []).map((c) => c.name));
          const cameBack = proposal.scenarios.filter((s) => removedBefore.has(s.name) && !featureCheckNames.has(s.name));
          if (cameBack.length > 0) {
            proposal = withoutScenarios(proposal, new Set(cameBack.map((s) => s.name)));
            job.removed_checks ??= [];
            for (const s of cameBack) {
              job.removed_checks.push({ scenario: s.name, reason: removedBefore.get(s.name)!, review: reviews + 1 });
              job.events.push({ at, kind: "checks_removed_untestable", detail: `"${s.name}" came back in a rewrite and was removed again: ${removedBefore.get(s.name)}` });
            }
            if (proposal.scenarios.length === 0) {
              this.stuckAllRemoved(job, at);
              return;
            }
          }
          let plainText = renderPlainText(proposal, keyedLibrary);
          let objection: JobProposal["review_objection"];
          if (this.models.scenarioReview !== false) {
            this.save(job);
            reviews++;
            // FR246 (2): a menu scenario of the job's own that removes the one item it typed and still expects it fails the review by code, without asking the review model.
            const hits = menu
              ? proposal.scenarios.filter((s) => !featureCheckNames.has(s.name)).flatMap((s) => {
                  const step = removedStillExpected(s);
                  return step === null ? [] : [{ scenario: s.name, step }];
                })
              : [];
            let verdict: { passed: boolean; reasons: Array<{ scenario: string; reason: string; untestable?: true }> } | null;
            if (hits.length > 0) {
              const fresh = this.store.load(id);
              if (!fresh || fresh.state === "thrown_away") return;
              Object.assign(job, fresh);
              const hitAt = now();
              job.events.push({ at: hitAt, kind: "scenario_removed_item_still_expected", detail: hits.map((h) => `"${h.scenario}" removes the item it typed and still expects it: ${h.step}`).join("; ") });
              job.updated_at = hitAt;
              this.save(job);
              verdict = { passed: false, reasons: hits.map((h) => ({ scenario: h.scenario, reason: `asserts the removed item is still present: ${h.step}` })) };
            } else {
              verdict = await this.reviewScenarios(id, language, library, plainText.text, reviews);
            }
            if (verdict === null) return;
            // FR219 (1): a reason's scenario name that carries the shown label, quotes, other case etc. is rewritten to the real name first.
            verdict.reasons = matchReviewScenarioNames(verdict.reasons, [...proposal.scenarios.map((s) => s.name), ...featureCheckNames]);
            let failedReasons = verdict.passed ? [] : verdict.reasons;
            let failed = !verdict.passed;
            if (failed && menu) {
              // FR172 (5): a "needs a browser" objection (untestable, or rule (7) alone) to one of the job's own menu-only scenarios that opens, types or clicks is set aside.
              // FR236 (1) extends it to a put-in feature check of the same kind.
              const menuPhrases = new Set(menu.map((e) => e.phrase));
              const asideNames = new Set(proposal.scenarios.filter((s) => isMenuInteractionScenario(s, menuPhrases)).map((s) => s.name));
              const split = splitBrowserObjections(verdict.reasons, asideNames);
              if (split.changed) {
                const fresh = this.store.load(id);
                if (!fresh || fresh.state === "thrown_away") return;
                Object.assign(job, fresh);
                const asideAt = now();
                if (split.pieces.length > 0) job.events.push({ at: asideAt, kind: "scenario_review_browser_objection_set_aside", detail: `The reviewer's objection that a browser is needed was set aside, because the check only uses menu steps that open, type or click: ${split.pieces.join("; ")}` });
                job.updated_at = asideAt;
                this.save(job);
                verdict.reasons = split.reasons;
                failedReasons = verdict.reasons;
                failed = failedReasons.length > 0;
              }
            }
            if (failed && menu && job.feature) {
              // FR232 (B1): in the feature's first screen-building job (a UI framework named in its answers), an objection that a render-step
              // menu scenario (own or put-in feature check) needs a browser is set aside: the render step runs in a simulated page.
              const menuPhrases = new Set(menu.map((e) => e.phrase));
              const renderNames = new Set(proposal.scenarios.filter((s) => isRenderStepScenario(s, menuPhrases)).map((s) => s.name));
              const renderSplit = renderNames.size === 0 ? null : splitBrowserObjections(verdict.reasons, renderNames);
              if (renderSplit !== null && renderSplit.changed && this.isFirstRenderJob(job, proposal.scenarios)) {
                const fresh = this.store.load(id);
                if (!fresh || fresh.state === "thrown_away") return;
                Object.assign(job, fresh);
                const asideAt = now();
                if (renderSplit.pieces.length > 0) job.events.push({ at: asideAt, kind: "scenario_review_render_objection_set_aside", detail: `The reviewer's objection that a browser is needed was set aside, because the check renders the component in a simulated page and needs no browser: ${renderSplit.pieces.join("; ")}` });
                job.updated_at = asideAt;
                this.save(job);
                verdict.reasons = renderSplit.reasons;
                failedReasons = verdict.reasons;
                failed = failedReasons.length > 0;
              }
            }
            if (failed && menu) {
              // FR217 (1): an objection no rewrite can answer (a put-in feature check, or the menu's only Given step) is set aside.
              const unanswerable = unanswerableObjections(verdict.reasons, proposal, menu, featureCheckNames);
              if (unanswerable.length > 0) {
                const fresh = this.store.load(id);
                if (!fresh || fresh.state === "thrown_away") return;
                Object.assign(job, fresh);
                const asideAt = now();
                job.events.push({ at: asideAt, kind: "scenario_review_unanswerable_objection_set_aside", detail: `The reviewer's objections that no rewrite can answer were set aside (a put-in feature check cannot be rewritten here; the menu's only Given step cannot be removed): ${unanswerable.map((r) => `"${r.scenario}": ${r.reason}`).join("; ")}` });
                job.updated_at = asideAt;
                this.save(job);
                verdict.reasons = verdict.reasons.filter((r) => !unanswerable.includes(r));
                failedReasons = verdict.reasons;
                failed = failedReasons.length > 0;
              }
            }
            if (failed) {
              // FR139: a reason marked untestable that names one of the job's own scenarios (not a feature check put in by code) removes that scenario at once.
              const ownNames = new Set(proposal.scenarios.map((s) => s.name).filter((n) => !featureCheckNames.has(n)));
              const removing = new Map<string, string>();
              for (const r of verdict.reasons) if (r.untestable === true && ownNames.has(r.scenario) && !removing.has(r.scenario)) removing.set(r.scenario, r.reason);
              if (removing.size > 0) {
                const fresh = this.store.load(id);
                if (!fresh || fresh.state === "thrown_away") return;
                Object.assign(job, fresh);
                const removedAt = now();
                proposal = withoutScenarios(proposal, new Set(removing.keys()));
                job.removed_checks ??= [];
                for (const [scenario, reason] of removing) {
                  job.removed_checks.push({ scenario, reason, review: reviews });
                  job.events.push({ at: removedAt, kind: "checks_removed_untestable", detail: `"${scenario}" was removed because the reviewer found no test could prove it: ${reason}` });
                }
                job.updated_at = removedAt;
                if (proposal.scenarios.length === 0) {
                  this.stuckAllRemoved(job, removedAt);
                  return;
                }
                plainText = renderPlainText(proposal, keyedLibrary);
                failedReasons = verdict.reasons.filter((r) => !removing.has(r.scenario));
                failed = failedReasons.length > 0; // every reason named a removed scenario: the rest passes this review
                this.save(job);
              }
            }
            if (failed) {
              // FR130: a put-in feature check the review fails for the provable-check rule cannot be rewritten by the proposer in this loop;
              // it goes straight to FR131's send-back (the feature checks rewritable), and the rewrite gets the full review rewrites.
              const checkNames = new Set((job.feature_checks ?? []).map((c) => c.name));
              if (
                job.feature && job.feature_checks?.length && !openUntestableSendBack(job) && !usedUntestableSendBack(job) &&
                failedReasons.some((r) => r.untestable === true && checkNames.has(r.scenario))
              ) {
                const fresh = this.store.load(id);
                if (!fresh || fresh.state === "thrown_away") return;
                Object.assign(job, fresh);
                const sentAt = now();
                const reasons = failedReasons.map((r) => `${r.scenario}: ${r.reason}`);
                job.untestable_review_sent_back = { at: sentAt, reasons, feature_checks: structuredClone(job.feature_checks!) };
                job.events.push({ at: sentAt, kind: "checks_sent_back_untestable", detail: `The feature checks were sent back to be rewritten because the reviewer found a test could not prove them: ${reasons.join("; ")}` });
                job.updated_at = sentAt;
                this.save(job);
                rejectedAttempt = null;
                reviewReasons = [];
                reviewNote = "";
                roundRejections = [];
                round = -1; // the rewrite starts the proposal rounds afresh
                rewrite = true;
                continue;
              }
              if (round < MAX_REVIEW_REWRITES) {
                // Back to the proposer with the reasons; this is not an owner rejection and is not kept in job.proposals.
                reviewReasons = failedReasons;
                reviewNote = failedReasons.map((r) => `- ${r.scenario}: ${r.reason}`).join("\n");
                // FR139: the removed scenarios are listed with the line that they must not be written again.
                const removedList = removedChecksOf(job);
                const removedText = removedList.length === 0 ? "" : `\n\nThese scenarios were removed because no test could prove them. They must not be written again:\n${removedList.map((r) => `- ${r.scenario}: ${r.reason}`).join("\n")}`;
                rejectedAttempt = {
                  reply: lastOutput,
                  reason: `A reviewer read your proposal and sent it back. Fix every point and answer again:\n${reviewNote}${removedText}`,
                };
                roundRejections = []; // M51zzp: the next proposal round starts fresh
                rewrite = true;
                continue;
              }
              objection = { reasons: failedReasons };
            }
            // Carry on with the job as saved by the review (its model calls and events).
            const fresh = this.store.load(id);
            if (!fresh || fresh.state === "thrown_away") return;
            Object.assign(job, fresh);
          }
          const n = job.proposals.length + 1;
          // FR67: the first proposal after a mislabel send-back is offered with the sent-back note.
          const sentBack = job.proposals[job.proposals.length - 1]?.checks_sent_back ?? (job.proposals.length === 0 ? job.carried_checks_mislabel_sent_back : undefined);
          job.proposals.push({
            n,
            at,
            proposal,
            feature: renderFeature(proposal),
            plain_text: plainText,
            decision: null,
            ...(objection ? { review_objection: objection } : {}),
            ...(removedChecksOf(job).length > 0 ? { removed_checks_note: removedNote(job) } : {}),
            ...(openUntestableSendBack(job) ? { untestable_note: { note: UNTESTABLE_NOTE, reasons: openUntestableSendBack(job)!.reasons } } : {}),
            ...(sentBack
              ? {
                  sent_back: {
                    // FR67 (amended 2026-10-22): the owner is told which scenarios' labels the server set, and why.
                    reasons: sentBack.reasons.map((r) => (r.sign === "new_passed" && relabelled.includes(r.scenario) ? { ...r, reason: `${r.reason} ${SETTLED_LABEL_WHY}` } : r)),
                    output: sentBack.output,
                  },
                }
              : {}),
          });
          job.state = "waiting_for_you";
          job.waiting_for = "approval";
          this.pauseSetupClock(job);
          job.events.push({ at, kind: "proposed", detail: `proposal ${n}` });
          this.save(job);
          return;
        }
        if (outcome === "invalid") job.events.push({ at, kind: "proposal_rejected", detail: `attempt ${attempt}: ${detail}${earlierRepeat ? `\n${earlierRepeat}` : ""}` });
        stepsTried.push(`attempt ${attempt}: ${outcome === "error" ? "model call failed" : "reply rejected"} - ${(detail ?? "").split("\n")[0]}`);
        if (attempt === MAX_PROPOSAL_ATTEMPTS) {
          const reason = `The model gave no usable scenario proposal in ${MAX_PROPOSAL_ATTEMPTS} attempts.`;
          job.stuck = { reason, failing_check: "scenario_proposal", output: lastOutput.slice(0, 4000), steps_tried: stepsTried };
          // FR87: setup ends here.
          this.pauseSetupClock(job);
          markStuck(job, at, reason);
          job.waiting_for = null;
        }
        this.save(job);
      }
      if (!rewrite) return;
    }
  }

  /**
   * FR232 (B1, B2): true for a feature job whose feature's answers name a UI framework and that is the feature's lowest-numbered job whose
   * checks hold a render step: no other job of the feature with a lower number has a render step in its checks. `own` are this job's checks.
   */
  private isFirstRenderJob(job: Job, own: ReadonlyArray<Parameters<typeof holdsRenderStep>[0][number]>): boolean {
    if (!job.feature || !job.handoff_note || !handoffAnswersNameUiFramework(job.handoff_note) || !holdsRenderStep(own)) return false;
    const feature = job.feature;
    return !this.store.list().some(
      (j) =>
        j.id !== job.id &&
        j.feature?.id === feature.id &&
        j.feature.index < feature.index &&
        holdsRenderStep([...(j.feature_checks ?? []), ...(j.untestable_review_sent_back?.feature_checks ?? []), ...(j.approved_scenarios?.proposal.scenarios ?? [])])
    );
  }

  /** FR139 (5): every scenario of the proposal was removed as impossible to test: the job is stuck, with a plain reason naming them. */
  private stuckAllRemoved(job: Job, at: string): void {
    const names = removedChecksOf(job).map((r) => `"${r.scenario}"`).join(", ");
    this.pauseSetupClock(job); // FR87: setup ends here
    markStuck(job, at, `Every check the model proposed was judged impossible to test: ${names}. Nothing is left to prove.`);
    job.waiting_for = null;
    job.updated_at = at;
    this.save(job);
  }

  /**
   * FR78 (A): a fresh-context review of one proposal (none of the proposer's conversation). Up to MAX_REVIEW_CALLS calls: an invalid
   * or empty verdict is asked again, and after the last one the review counts as failed. Every call is logged (FR41) and recorded in
   * `model_calls`; the review is one event. Returns null when the job was thrown away meanwhile.
   */
  private async reviewScenarios(
    id: string,
    language: string,
    library: string[],
    proposalText: string,
    reviewNo: number
  ): Promise<{ passed: boolean; reasons: Array<{ scenario: string; reason: string; untestable?: true }> } | null> {
    let verdict: { passed: boolean; reasons: Array<{ scenario: string; reason: string; untestable?: true }> } | null = null;
    let firstCutOffCall: number | null = null;
    let calls = 0;
    for (let attempt = 1; attempt <= lastReviewCall(firstCutOffCall) && !verdict; attempt++) {
      calls = attempt;
      const job = this.store.load(id);
      if (!job || job.state === "thrown_away") return null;
      if (this.setupLimitPassed(job, SETUP_STAGE.scenarioReview)) return null;
      const startedAt = Date.now();
      let outcome: "ok" | "invalid" | "error" = "error";
      let detail: string | undefined;
      let cutOff = false;
      const sink: ReplySink = { content: "", thinkingChars: 0 };
      try {
        const content = await this.chatLogged(reviewCallRequest(this.scenarioReviewRequest(job, language, library, proposalText), attempt), "scenario_review", attempt, undefined, sink, { jobId: job.id });
        const cutOffAt = reviewCutOff(sink);
        const checked = cutOffAt === undefined ? checkVerdict(content) : { ok: false as const, reason: cutOffAt };
        if (cutOffAt !== undefined) {
          cutOff = true;
          firstCutOffCall ??= attempt;
        }
        if (checked.ok) verdict = checked.value;
        else detail = checked.reason;
        outcome = checked.ok ? "ok" : "invalid";
      } catch (error) {
        detail = error instanceof Error ? error.message : String(error);
      }
      const at = now();
      job.model_calls.push({
        at,
        step: "scenario_review",
        model: this.reviewModelName,
        duration_ms: Date.now() - startedAt,
        outcome,
        ...requestRecord(sink), ...replyRecord(sink.content, sink.thinkingChars, REVIEW_REPLY_CLIP_CHARS),
        ...(detail === undefined ? {} : { detail }),
        ...(cutOff ? { cut_off: true } : {}),
      });
      job.updated_at = at;
      if (this.setupLimitPassed(job, SETUP_STAGE.scenarioReview)) return null;
      this.save(job);
    }
    const result = verdict ?? {
      passed: false,
      reasons: [{ scenario: "(the whole proposal)", reason: failedReviewReason(calls, firstCutOffCall !== null) }],
    };
    const job = this.store.load(id);
    if (!job || job.state === "thrown_away") return null;
    const at = now();
    const summary = verdict === null ? "no valid verdict" : result.passed ? "passed" : `failed\n${result.reasons.map((r) => `${r.scenario}: ${r.reason}`).join("\n")}`;
    job.events.push({ at, kind: "scenario_review", detail: `review ${reviewNo}: ${summary}` });
    job.updated_at = at;
    this.save(job);
    return result;
  }

  /**
   * FR78 (B): a fresh-context review of the step definitions just written (none of the writer's conversation), after lint and
   * typecheck and before the red gate. Up to MAX_REVIEW_CALLS calls: an invalid or empty verdict is asked again, and after the last
   * one the review counts as failed. Every call is logged (FR41) and recorded in `model_calls`; the review is one event.
   * Returns null when the job was thrown away meanwhile.
   */
  private async reviewStepDefinitions(
    id: string,
    language: "typescript" | "python",
    worktree: string,
    featurePath: string,
    written: string[],
    writerAttempt: number,
    replacements: readonly AppliedReplacement[] = []
  ): Promise<{ passed: boolean; reasons: Array<{ step: string; reason: string }> } | null> {
    let verdict: { passed: boolean; reasons: Array<{ step: string; reason: string }> } | null = null;
    let firstCutOffCall: number | null = null;
    let calls = 0;
    try {
    for (let attempt = 1; attempt <= lastReviewCall(firstCutOffCall) && !verdict; attempt++) {
      calls = attempt;
      const job = this.store.load(id);
      if (!job || job.state === "thrown_away") return null;
      // FR87: checked before the FR82 swap, after it (its time counts) and when the review call returns; the finally below restores the job model.
      if (this.setupLimitPassed(job, SETUP_STAGE.stepDefinitionReview)) return null;
      const startedAt = Date.now();
      let outcome: "ok" | "invalid" | "error" = "error";
      let detail: string | undefined;
      let cutOff = false;
      const sink: ReplySink = { content: "", thinkingChars: 0 };
      try {
        // FR82: the review model is loaded first; a failed load is this call failing (no request is sent to any model).
        await this.ensureReviewModel(id);
        if (this.setupLimitPassed(job, SETUP_STAGE.stepDefinitionReview)) return null;
        const content = await this.chatLogged(reviewCallRequest(this.stepDefinitionReviewRequest(job, language, worktree, featurePath, written, replacements), attempt), "step_definition_review", attempt, this.signalFor(id), sink, { jobId: id });
        const cutOffAt = reviewCutOff(sink);
        const checked = cutOffAt === undefined ? parseVerdict(content, "step") : { ok: false as const, reason: cutOffAt };
        if (cutOffAt !== undefined) {
          cutOff = true;
          firstCutOffCall ??= attempt;
        }
        if (checked.ok) verdict = checked.value as { passed: boolean; reasons: Array<{ step: string; reason: string }> };
        else detail = checked.reason;
        outcome = checked.ok ? "ok" : "invalid";
      } catch (error) {
        detail = error instanceof Error ? error.message : String(error);
      }
      const at = now();
      job.model_calls.push({
        at,
        step: "step_definition_review",
        model: this.reviewModelName,
        duration_ms: Date.now() - startedAt,
        outcome,
        ...requestRecord(sink), ...replyRecord(sink.content, sink.thinkingChars, REVIEW_REPLY_CLIP_CHARS),
        ...(sink.fr41 ?? {}),
        ...(detail === undefined ? {} : { detail }),
        ...(cutOff ? { cut_off: true } : {}),
      });
      job.updated_at = at;
      if (this.setupLimitPassed(job, SETUP_STAGE.stepDefinitionReview)) return null;
      this.save(job);
    }
    } finally {
      // FR82 / FR81: the job model goes back in before anything else happens to the job: the writer's next call, or its
      // leaving running (stuck, stopped, ready for sign-off), all of which come after this review.
      await this.restoreJobModel(id);
    }
    const result = verdict ?? {
      passed: false,
      reasons: [{ step: "(the whole step definitions)", reason: failedReviewReason(calls, firstCutOffCall !== null) }],
    };
    const job = this.store.load(id);
    if (!job || job.state === "thrown_away") return null;
    const at = now();
    const summary = verdict === null ? "no valid verdict" : result.passed ? "passed" : `failed\n${result.reasons.map((r) => `${r.step}: ${r.reason}`).join("\n")}`;
    job.events.push({ at, kind: "step_definition_review", detail: `attempt ${writerAttempt}: review: ${summary}` });
    job.updated_at = at;
    this.save(job);
    return result;
  }

  /** FR78 (B): a new messages array - the writer's system prompt, turns and rejected-reply feedback are not in it. */
  private stepDefinitionReviewRequest(job: Job, language: "typescript" | "python", worktree: string, featurePath: string, written: string[], replacements: readonly AppliedReplacement[] = []): OllamaChatRequest {
    const parts = this.requestParts(job, language);
    parts.push(`The approved feature (${featurePath}):\n${job.approved_scenarios?.feature ?? ""}`);
    const stepFiles = written.map((path) => ({ path, content: readFileSync(join(worktree, path), "utf8") }));
    // FR83: the step library's code as it was before the job (read from the base commit), kept apart from the new files under review.
    const existing = job.worktree ? readPreJobStepFiles(worktree, language, job.worktree.base_commit) : [];
    parts.push(
      existing.length > 0
        ? `The project's existing step-definition files (already in the project, as they were before this job; the step library's code, not under review):\n${existing.map((f) => `--- ${f.path}\n${f.content}`).join("\n\n")}`
        : "The project has no existing step-definition files."
    );
    parts.push(`The new step definitions to review (these are the files under review):\n${stepFiles.map((f) => `--- ${f.path}\n${f.content}`).join("\n\n")}`);
    // FR84 / FR78 (B): an approved replacement of a library step is new code, so it is under review too.
    for (const r of replacements) {
      parts.push(`The approved replacement of a library step, under review as new code (it replaces the library definition of "${r.pattern}" in ${r.where}):\n${r.new_code}`);
    }
    const imported = collectImportedFiles(worktree, language, stepFiles);
    parts.push(
      imported.length > 0
        ? `Project files the step definitions import (read-only, for reference):\n${imported.map((f) => `--- ${f.path}\n${f.content}`).join("\n\n")}`
        : "The step definitions import no project files."
    );
    return {
      model: this.reviewModelName,
      messages: [
        {
          role: "system",
          content:
            "You review the step definitions written for a behaviour-driven coding job, before the red gate runs them. " +
            "You did not write them. The new behaviour is not implemented yet, so a new scenario is expected to fail on an assertion for now. " +
            "Fail the step definitions if any of these is true: " +
            "(1) a step definition does not do what its step's words say; " +
            "(2) a Then step does not assert the result its words state; " +
            "(3) the code depends on something the approved change will not provide (a file, function or value that neither exists in the project nor is part of the change); " +
            "(4) a new step definition defines again a step that the existing step-definition files already define; " +
            // M63zzb / FR148: a Then step must not reject a correct result its words allow.
            "(5) a Then step rejects a correct result its words allow (for example it depends on attribute order or accepts only one of several ordinary forms). " +
            "The existing step-definition files, when shown, are the step library's code: they are already in the project and are not under review. " +
            "Calling code the approved change will write (for example a new argument the request adds) is expected and is not a reason to fail. " +
            "The red gate requires each new scenario to fail before the change is made, so a Then whose assertion fails until the change is made is expected and is not a reason to fail. " +
            STEP_DEFINITION_REVIEW_EXAMPLES + " " +
            "Otherwise pass them. Reply with JSON only: {\"verdict\": \"pass\" or \"fail\", \"reasons\": [{\"step\": the step's words, \"reason\": what is wrong}]}. " +
            "A fail needs at least one reason; a pass needs none.",
        },
        { role: "user", content: parts.join("\n\n") },
      ],
      format: STEP_DEFINITION_REVIEW_SCHEMA,
      options: { num_ctx: this.jobNumCtx, num_predict: REVIEW_NUM_PREDICT, ...REVIEW_SAMPLING },
      think: false,
    };
  }

  /** The owner's request, the questions and answers, as the proposer and the reviewer both read them. */
  private requestParts(job: Job, language: string): string[] {
    const qa = job.questions.map((q, i) => {
      const a = job.answers.find((x) => x.question === i);
      const answer = a ? (a.option !== undefined ? q.options[a.option]?.label : a.text) : "(no answer)";
      return `Q: ${q.text}\nA: ${answer}`;
    });
    const parts = [`Project: ${job.project}\nLanguage: ${language}\n\nThe owner's request:\n${job.request}`];
    if (qa.length > 0) parts.push(`Clarifying questions and the owner's answers:\n${qa.join("\n\n")}`);
    return parts;
  }

  /** FR78 (A): a new messages array - the proposer's system prompt, turns and rejected-reply feedback are not in it. */
  private scenarioReviewRequest(job: Job, language: string, library: string[], proposalText: string): OllamaChatRequest {
    const parts = this.requestParts(job, language);
    parts.push(`The proposal to review (each scenario shows its label, "(new)" or "(keeps working)"; a step marked "(new)" is a step that does not exist yet):\n${proposalText}`);
    parts.push(library.length > 0 ? `The project's existing step library:\n${library.map((phrase) => `- "${phrase}"`).join("\n")}` : "The project's existing step library is empty.");
    // FR163 (3): a menu job's checks are picked from the server's fixed check menu.
    const menu = this.menuOf(job);
    if (menu) {
      parts.push(
        `These checks can use only the menu steps listed below (the server's fixed check menu, with every quoted value filled in) and the project's library steps, so judge whether they check what the job builds, not how the steps are written:\n${menu.map((e) => `- ${e.keyword} "${e.phrase}"`).join("\n")}`
      );
    }
    // FR78 (A) (amended 2026-10-22): after a send-back the review is given the sent-back note and the labels the red gate has settled.
    const sentBack = mislabelSendBacks(job);
    if (sentBack.length > 0) {
      const settled = [...settledKeepsWorking(job)];
      parts.push(
        `This proposal is a rewrite after the approved checks were sent back because the red gate saw labels that did not match:\n${sentBack.flatMap((n) => n.reasons.map((r) => `- ${r.reason}`)).join("\n")}\nThe trimmed red-gate output:\n${sentBack[sentBack.length - 1].output}` +
          (settled.length > 0
            ? `\n\nThe red gate has settled the label of these scenarios as "keeps_working" (they passed before the work): ${settled.map((n) => `"${n}"`).join(", ")}. Rule (6) does not apply to them: do not fail the proposal for the label of these scenarios.`
            : "")
      );
    }
    return {
      model: this.reviewModelName,
      messages: [
        {
          role: "system",
          content:
            "You review a proposed set of behaviour scenarios (Given/When/Then) for a coding job before the owner sees it. " +
            "You did not write it. Fail the proposal if any of these is true: " +
            "(1) the scenarios do not match the owner's request and answers; " +
            "(2) correct code could not pass them (for example a When that never passes the new value the Then depends on); " +
            "(3) a step holds code or implementation detail; " +
            "(4) the steps are not in Given, When, Then order or do not read as plain sentences; " +
            "(5) a scenario tests the test tooling rather than behaviour (for example \"the test file exists\" or \"pytest passes\"); " +
            "(6) a label is wrong: \"new\" is behaviour this job adds (it must fail before the work is done), \"keeps_working\" is behaviour the project already has; " +
            // FR130: a scenario that needs a running server, a browser, the network or a person fails the review; the reason is flagged for the caller.
            "(7) a scenario cannot be proven by a test run on its own inside the project: " + PROVABLE_CHECK_RULE + " " +
            "For a fail under (7), name the scenario, say in the reason which step needs it, and set \"untestable\": true on that reason. " +
            "A step that is not yet in the project's step library is expected: the library shows which steps exist, and a new step is never a reason to fail on its own. " +
            "A step marked \"(new)\" may not use the words of an existing library step, so never suggest wording for a new step that matches a library step; suggest a different wording instead. " +
            SCENARIO_REVIEW_EXAMPLES + " " +
            "Otherwise pass it. Reply with JSON only: {\"verdict\": \"pass\" or \"fail\", \"reasons\": [{\"scenario\": the scenario's name, \"reason\": what is wrong, \"untestable\": true (optional, only for a fail under (7))}]}. " +
            "A fail needs at least one reason; a pass needs none.",
        },
        { role: "user", content: parts.join("\n\n") },
      ],
      format: SCENARIO_REVIEW_SCHEMA,
      options: { num_ctx: this.jobNumCtx, num_predict: REVIEW_NUM_PREDICT, ...REVIEW_SAMPLING },
      think: false,
    };
  }

  private proposalRequest(
    job: Job,
    language: string,
    library: string[],
    rejected: { reply: string; reason: string } | null = null,
    /** FR163 (3): set for a menu job; the request lists the menu and the schema allows only the offered phrases. */
    menuOffer?: { menu: readonly MenuEntry[]; offered: { menu: string[]; library: string[] } }
  ): OllamaChatRequest {
    const notes = job.proposals.flatMap((p) =>
      p.decision?.kind === "rejected" ? [`Proposal ${p.n} was rejected. The owner's note: ${p.decision.note}`] : []
    );
    const parts = this.requestParts(job, language);
    if (job.handoff_note) parts.push(handoffPromptBlock(job.handoff_note));
    if (job.feature && job.feature_check_steps?.length && !this.isMenuJob(job)) parts.push(featureCheckStepsBlock(job.feature_check_steps));
    // FR131: while the untestable send-back is open the feature checks are offered as rewritable instead of as fixed.
    const untestable = openUntestableSendBack(job);
    const rewritable = untestable && job.feature && job.feature_checks?.length ? job.feature_checks : null;
    if (job.feature && job.feature_checks?.length && !rewritable) parts.push(featureChecksBlock(job.feature_checks));
    if (notes.length > 0) {
      parts.push(`Earlier proposals the owner rejected (propose again, taking every note into account):\n${notes.join("\n")}`);
    }
    // FR67 (amended 2026-10-20): approved proposals whose checks were sent back because a scenario's label did not match what the red gate saw.
    const sentBack = job.proposals.flatMap((p) =>
      p.checks_sent_back
        ? [
            `Proposal ${p.n} was approved, but its checks were sent back because a scenario's label did not match what the red gate saw:\n` +
              `${p.checks_sent_back.reasons.map((r) => `- ${r.reason}`).join("\n")}\nThe trimmed red-gate output:\n${p.checks_sent_back.output}`,
          ]
        : []
    );
    // FR132: the same for checks carried from an earlier try, which have no proposal of this job to carry the note.
    const carriedBack = job.carried_checks_mislabel_sent_back;
    if (carriedBack) {
      sentBack.unshift(
        `The carried checks were approved, but they were sent back because a scenario's label did not match what the red gate saw:\n` +
          `${carriedBack.reasons.map((r) => `- ${r.reason}`).join("\n")}\nThe trimmed red-gate output:\n${carriedBack.output}`
      );
    }
    if (untestable) {
      parts.push(
        untestable.n === 0
          ? `The reviewer found that the feature checks below cannot be proven by a test run inside the project, so they were sent back to be rewritten. The reviewer's reasons:\n` +
              `${untestable.reasons.map((r) => `- ${r}`).join("\n")}\nRewrite the checks so that a test can prove each one.`
          : `Proposal ${untestable.n} was approved, but its checks were sent back because tests could not be written for them. The attempts failed like this:\n` +
              `${untestable.reasons.map((r) => `- ${r}`).join("\n")}\nRewrite the checks so that a test can prove each one.`
      );
      if (rewritable) {
        const gherkin = renderFeature({ feature: "Feature checks", scenarios: rewritable.map((c) => ({ ...c, label: "new" as const })) });
        parts.push(
          `The feature checks for this job are below. For this rewrite only they may be changed or replaced. The first ${rewritable.length} scenario${rewritable.length === 1 ? "" : "s"} of your answer must be the rewritten version${rewritable.length === 1 ? "" : "s"} of them, in this order.\n` +
            gherkin.split("\n").filter((l) => l.trim() !== "").join("\n")
        );
      }
    }
    if (sentBack.length > 0) {
      parts.push(
        `Checks sent back (propose again: label a scenario "new" only if it fails before the work, "keeps_working" only if the project already does it, ` +
          `or rewrite the scenario so its label is right):\n${sentBack.join("\n\n")}`
      );
      const settled = [...settledKeepsWorking(job)];
      if (settled.length > 0) {
        parts.push(
          `The red gate has settled these scenarios as "keeps_working" because they passed before the work; the server labels them so by name whatever you write: ` +
            `${settled.map((n) => `"${n}"`).join(", ")}. Make sure at least one other scenario is "new".`
        );
      }
    }
    if (menuOffer) parts.push(checkMenuBlock(menuOffer.menu, menuOffer.offered.library));
    else if (library.length > 0) {
      const lines = library.map((phrase) => {
        const n = placeholderCount(phrase);
        return n === 0 ? `- "${phrase}" - takes no values (args: [])` : `- "${phrase}" - takes ${n} value${n === 1 ? "" : "s"} (args: ${n} string${n === 1 ? "" : "s"})`;
      });
      parts.push(`Existing library step phrases (use a phrase exactly, with exactly this many values in args):\n${lines.join("\n")}`);
    }
    return {
      model: this.jobModelName,
      messages: [
        {
          role: "system",
          content: menuOffer ? MENU_PROPOSAL_SYSTEM :
            "You propose 1 to 3 behaviour scenarios (Given/When/Then) for a coding job. Use the existing step phrases " +
            "for steps that already exist. The proposal MUST include at least one new step (new_step) that checks the " +
            "behaviour the job asks for. A new step looks like this, as one entry in a steps list: " + NEW_STEP_EXAMPLE + ". " + NEW_STEP_PLACE + " " +
            NEW_STEP_OWN_VALUES + " " + NEW_STEP_PLAIN_WORDS_RULE + " " + LIBRARY_WHEN_IGNORES_DETAIL + " Label every scenario: \"new\" for behaviour this job adds (it must fail before the work is done) " +
            "or \"keeps_working\" for behaviour the project already has that must keep passing; at least one scenario must be \"new\". Fill every quoted value in a step with " +
            "concrete example values taken from the owner's request and answers (for example \"Ken\" or \"Goodbye, Ken!\"). " +
            "Do not use parameter names such as \"name\", \"expected\" or \"value\". " + PROVABLE_CHECK_RULE + " Reply with JSON only.",
        },
        { role: "user", content: parts.join("\n\n") },
        ...(rejected
          ? [
              { role: "assistant" as const, content: rejected.reply },
              { role: "user" as const, content: `Your previous answer was rejected. What went wrong:\n${rejected.reason}\n\nFix it and answer again.` },
            ]
          : []),
      ],
      // FR125: a feature job's put-in feature checks leave room for 0 to (3 - n) scenarios of the model's own.
      format: menuOffer
        ? job.feature && job.feature_checks?.length && !untestable
          ? menuProposalSchema([...menuOffer.offered.menu, ...menuOffer.offered.library], Math.max(0, MAX_SCENARIOS - job.feature_checks.length), 0)
          : menuProposalSchema([...menuOffer.offered.menu, ...menuOffer.offered.library])
        : job.feature && job.feature_checks?.length && !untestable ? proposalSchema(library, Math.max(0, MAX_SCENARIOS - job.feature_checks.length), 0) : proposalSchema(library),
      options: { num_ctx: this.jobNumCtx },
      think: false,
    };
  }

  private enqueue(id: string, step: () => Promise<void>): void {
    const next = (this.chains.get(id) ?? Promise.resolve()).then(step).catch(() => {});
    this.chains.set(id, next);
  }

  private async askQuestions(id: string, language: string): Promise<void> {
    for (let attempt = 1; attempt <= MAX_QUESTION_ATTEMPTS; attempt++) {
      const job = this.store.load(id);
      if (!job || job.state === "thrown_away") return;
      if (this.setupLimitPassed(job, SETUP_STAGE.questions)) return;
      const startedAt = Date.now();
      let outcome: "ok" | "invalid" | "error" = "error";
      let detail: string | undefined;
      let questions: Question[] | null = null;
      const sink: ReplySink = { content: "", thinkingChars: 0 };
      try {
        const content = await this.callModel(job, language, sink);
        let parsed: unknown;
        try {
          parsed = JSON.parse(content);
        } catch {
          parsed = undefined;
        }
        questions = validateQuestions(parsed);
        outcome = questions ? "ok" : "invalid";
        if (!questions) detail = "The reply was not valid clarifying questions.";
      } catch (error) {
        detail = error instanceof Error ? error.message : String(error);
      }
      const at = now();
      job.model_calls.push({
        at,
        step: "questions",
        model: this.jobModelName,
        duration_ms: Date.now() - startedAt,
        outcome,
        ...requestRecord(sink), ...replyRecord(sink.content, sink.thinkingChars),
        ...(detail === undefined ? {} : { detail }),
      });
      job.updated_at = at;
      if (this.setupLimitPassed(job, SETUP_STAGE.questions)) return;
      if (questions && questions.length > 0) {
        job.questions = questions;
        job.state = "waiting_for_you";
        job.waiting_for = "answers";
        this.pauseSetupClock(job);
        job.events.push({ at, kind: "questions_asked", detail: `${questions.length} question(s)` });
        this.save(job);
        return;
      }
      if (questions) {
        job.events.push({ at, kind: "no_questions" });
        this.save(job);
        await this.proposeScenarios(id);
        return;
      }
      if (attempt === MAX_QUESTION_ATTEMPTS) {
        // FR87: setup ends here.
        this.pauseSetupClock(job);
        markStuck(job, at, `The model gave no usable questions in ${MAX_QUESTION_ATTEMPTS} attempts.`);
        job.waiting_for = null;
      }
      this.save(job);
    }
  }

  private async callModel(job: Job, language: string, sink: ReplySink): Promise<string> {
    const request: OllamaChatRequest = {
      model: this.jobModelName,
      messages: [
        {
          role: "system",
          content:
            "You help plan a coding job. Ask at most 3 multiple-choice questions, and only if they are genuinely needed " +
            "to understand the request; otherwise ask none. Each question has 2 to 4 options and exactly one option " +
            'marked "suggested": true. Reply with JSON only.',
        },
        {
          role: "user",
          content:
            `Project: ${job.project}\nLanguage: ${language}\n\nThe owner's request:\n${job.request}` +
            (job.handoff_note ? `\n\n${handoffPromptBlock(job.handoff_note)}` : ""),
        },
      ],
      format: QUESTIONS_SCHEMA as unknown as Record<string, unknown>,
      options: { num_ctx: this.jobNumCtx },
      think: false,
    };
    return this.chat(request, undefined, sink, { jobId: job.id, step: "questions" });
  }

  /**
   * FR6: an owner action that makes a job "running" at once while a chat reply is being written needs
   * `confirm === true` (the job's model load then stops the reply). @throws {ReplyInProgressError}
   */
  private confirmPastReply(confirm: unknown): void {
    if (confirm !== true && this.models.replyInProgress?.()) throw new ReplyInProgressError();
  }

  /**
   * FR73 / FR3: before each model call a running job makes, the job model becomes the resident model
   * through the model manager (nothing is sent when it already is). A failed load throws, which ends the
   * step: the job becomes stuck with the FR3 failure text, and no task attempt is counted.
   */
  private async ensureJobModel(id: string): Promise<void> {
    if (this.stopped(id)) throw new Error("The job was stopped.");
    const port = this.models.jobModel;
    if (!port) return;
    try {
      await port.ensureLoaded(this.jobModelName, this.jobNumCtx);
    } catch (error) {
      throw new Error(`The job model ${this.jobModelName} could not be loaded: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * FR82: before each step-definition review call (the job is running), the review model becomes the resident model through
   * the model manager, at the job's num_ctx; the job is marked swapped first, as a failed load may already have unloaded the
   * job model. Throws (the review call then counts as failed) when the job was stopped or the load fails.
   */
  private async ensureReviewModel(id: string): Promise<void> {
    if (this.stopped(id)) throw new Error("The job was stopped.");
    const port = this.models.jobModel;
    if (!port) return;
    this.reviewSwapped.add(id);
    try {
      await port.ensureLoaded(this.reviewModelName, this.jobNumCtx);
    } catch (error) {
      throw new Error(`The review model ${this.reviewModelName} could not be loaded: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * FR101 / FR102: one feature-model call. The review model (FR82's) becomes the resident model through the model manager
   * (which unloads the job model), the request is sent with thinking on at the job num_ctx, and one FR41 line is written.
   * Throws (the caller pauses the feature) when the config is unusable or the load or the call fails.
   *
   * FR101 / FR73: the call takes the one-at-a-time slot a running job uses. It waits for earlier feature calls and while a job
   * is running or about to start, then holds the slot (chat, web, deep research and model load/unload are refused as for a
   * running job) until its reply or error; then queued jobs may start. `onWait(true)` is called when it has to wait (the Mac is
   * busy) and `onWait(false)` once it takes the slot after waiting.
   */
  async featureModelChat(
    messages: Array<{ role: "system" | "user" | "assistant"; content: string }>,
    format: Record<string, unknown>,
    attempt: number,
    step: "feature_question" | "feature_plan" | "feature_checks" | "feature_rewrite" = "feature_question",
    onWait?: (waiting: boolean) => void,
    onLog?: (line: Record<string, unknown>) => void,
    featureId?: string,
    onThinking?: (thinking: string) => void
  ): Promise<string> {
    let waited = false;
    const signalWait = (): void => {
      if (waited) return;
      waited = true;
      onWait?.(true);
    };
    const mustWaitForFeature = this.featureCallsPending > 0;
    this.featureCallsPending++;
    const previous = this.featureSlotTail;
    let release: () => void = () => {};
    this.featureSlotTail = new Promise<void>((resolve) => (release = resolve));
    try {
      if (mustWaitForFeature || this.jobHoldsModel()) signalWait();
      await previous;
      while (this.jobHoldsModel()) {
        signalWait();
        await new Promise((resolve) => setTimeout(resolve, this.limits.featureWaitPollMs ?? FEATURE_WAIT_POLL_MS));
      }
      this.featureCallActive = true;
      if (waited) onWait?.(false);
      const model = this.reviewModelName;
      const numCtx = this.jobNumCtx;
      const port = this.models.jobModel;
      if (port) {
        try {
          await port.ensureLoaded(model, numCtx);
        } catch (error) {
          throw new Error(`The feature model ${model} could not be loaded: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
      const request: OllamaChatRequest = { model, messages, format, options: { num_ctx: numCtx, num_predict: FEATURE_NUM_PREDICT }, think: true };
      // FR248: the time limit starts here, once the call holds the slot, so slot waiting is not counted.
      const wallMs = this.limits.featureCallWallMs ?? FEATURE_CALL_WALL_MS;
      return await this.chatLogged(request, step as JobCallLog["step"], attempt, undefined, undefined, undefined, onLog, featureId, onThinking, { signal: AbortSignal.timeout(wallMs), wallMs });
    } finally {
      this.featureCallActive = false;
      this.featureCallsPending--;
      release();
      // FR101: queued jobs start as they would have once no feature call holds or waits for the slot.
      this.scheduler.kick();
    }
  }

  /**
   * FR82 / FR81: after a review that swapped the review model in, the job model is loaded back at its num_ctx, also when the
   * job was stopped meanwhile (it is the model left loaded). A failed load throws, which ends the step (the job is stuck).
   */
  private async restoreJobModel(id: string): Promise<void> {
    const port = this.models.jobModel;
    if (!port || !this.reviewSwapped.has(id)) return;
    try {
      await port.ensureLoaded(this.jobModelName, this.jobNumCtx);
    } catch (error) {
      throw new Error(`The job model ${this.jobModelName} could not be loaded: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      this.reviewSwapped.delete(id);
    }
  }

  /** FR73: the abort signal of the job's current run, if it has one. */
  private signalFor(id: string): AbortSignal | undefined {
    return this.runs.get(id)?.signal;
  }

  /**
   * The model's reply chunks, up to and including the one marked done. With a signal (FR73) the request is
   * sent with it and the wait for each chunk also ends, with an error, as soon as the signal aborts, even
   * when the client does not honour the signal.
   */
  private async *replyChunks(request: OllamaChatRequest, signal?: AbortSignal): AsyncGenerator<OllamaChatResponse> {
    if (!signal) {
      for await (const chunk of this.ollama.chat(request)) {
        yield chunk;
        if (chunk.done) return;
      }
      return;
    }
    const stoppedError = () => new Error("The job was stopped.");
    if (signal.aborted) throw stoppedError();
    let onAbort = () => {};
    const aborted = new Promise<never>((_, reject) => {
      onAbort = () => reject(stoppedError());
      signal.addEventListener("abort", onAbort, { once: true });
    });
    aborted.catch(() => {});
    const stream = this.ollama.chat(request, signal);
    try {
      for (;;) {
        const next = await Promise.race([stream.next(), aborted]);
        if (next.done) return;
        yield next.value;
        if (next.value.done) return;
      }
    } finally {
      signal.removeEventListener("abort", onAbort);
      // Not awaited: an aborted call may still be waiting for its next chunk.
      stream.return(undefined).catch(() => {});
    }
  }

  /**
   * FR128: every job model call passes through `chatLogged` or `chat` with its job (`live`); a job remade by try again with a note
   * has the note added to the last user message of each of its requests. Without a note (or a job) the request is unchanged.
   */
  private withJobNote(request: OllamaChatRequest, live?: LiveCall): OllamaChatRequest {
    if (!live) return request;
    let note = this.tryAgainNotes.get(live.jobId);
    if (note === undefined) {
      note = this.store.load(live.jobId)?.try_again_note ?? null;
      this.tryAgainNotes.set(live.jobId, note);
    }
    if (!note) return request;
    const last = request.messages.map((m) => m.role).lastIndexOf("user");
    if (last < 0) return { ...request, messages: [...request.messages, { role: "user", content: `${TRY_AGAIN_NOTE_PREFIX}${note}` }] };
    return { ...request, messages: request.messages.map((m, i) => (i === last ? { ...m, content: withTryAgainNote(m.content, note) } : m)) };
  }

  /** `chat` that also writes the FR41 log line for the request. */
  private async chatLogged(request: OllamaChatRequest, step: JobCallLog["step"], attempt: number, signal?: AbortSignal, sink?: ReplySink, live?: LiveCall, onLog?: (line: Record<string, unknown>) => void, featureId?: string, onThinking?: (thinking: string) => void, featureLimit?: { signal: AbortSignal; wallMs: number }): Promise<string> {
    const startedAt = Date.now();
    let content = "";
    let thinking = "";
    let thinkingChars = 0;
    let last: Partial<OllamaChatResponse> | undefined;
    let outcome: JobCallLog["outcome"] = "error";
    const callerSignal = signal;
    if (featureLimit) signal = signal ? AbortSignal.any([signal, featureLimit.signal]) : featureLimit.signal;
    request = this.withJobNote(request, live);
    if (sink) sink.request = structuredClone(request);
    // FR94: the words so far are kept in memory for the job (never on the record or disk).
    if (live) this.liveWordsOf.start(live.jobId, live.step ?? step);
    // FR117: the same for a feature-model call, thinking and answer both, kept per feature.
    if (featureId) this.featureLiveWordsOf.start(featureId, step);
    try {
      for await (const chunk of this.replyChunks(request, signal)) {
        if (chunk.message?.content) {
          content += chunk.message.content;
          if (sink) sink.content = content;
          if (live) this.liveWordsOf.update(live.jobId, content);
        }
        if (chunk.message?.thinking) {
          thinking += chunk.message.thinking;
          thinkingChars += chunk.message.thinking.length;
          if (sink) sink.thinkingChars = thinkingChars;
        }
        if (featureId && (chunk.message?.content || chunk.message?.thinking)) this.featureLiveWordsOf.update(featureId, thinking, content);
        if (chunk.done) {
          last = chunk;
          if (sink) {
            sink.doneReason = chunk.done_reason;
            sink.evalCount = chunk.eval_count;
          }
        }
      }
      if (featureLimit && (last?.done_reason === "length" || last?.eval_count === FEATURE_NUM_PREDICT)) {
        outcome = "length";
        throw new FeatureCallLimitError("length", featureLimit.wallMs);
      }
      outcome = "ok";
      onThinking?.(thinking);
      return content;
    } catch (error) {
      if (featureLimit?.signal.aborted && !callerSignal?.aborted && !(error instanceof FeatureCallLimitError)) {
        outcome = "timeout";
        throw new FeatureCallLimitError("timeout", featureLimit.wallMs);
      }
      throw error;
    } finally {
      if (live) this.liveWordsOf.finish(live.jobId);
      if (featureId) this.featureLiveWordsOf.finish(featureId);
      if (sink) {
        sink.fr41 = {
          think: request.think,
          attempt,
          load_duration: last?.load_duration ?? null,
          prompt_eval_count: last?.prompt_eval_count ?? null,
          prompt_eval_duration: last?.prompt_eval_duration ?? null,
          eval_count: last?.eval_count ?? null,
          eval_duration: last?.eval_duration ?? null,
        };
      }
      const line: JobCallLog = {
        step,
        model: request.model,
        think: request.think,
        attempt,
        wall_ms: Date.now() - startedAt,
        load_duration: last?.load_duration ?? null,
        prompt_eval_count: last?.prompt_eval_count ?? null,
        prompt_eval_duration: last?.prompt_eval_duration ?? null,
        eval_count: last?.eval_count ?? null,
        eval_duration: last?.eval_duration ?? null,
        thinking_chars: thinkingChars,
        outcome,
      };
      this.log(line);
      onLog?.(line as unknown as Record<string, unknown>);
    }
  }

  private async chat(request: OllamaChatRequest, signal?: AbortSignal, sink?: ReplySink, live?: Required<LiveCall>): Promise<string> {
    let content = "";
    request = this.withJobNote(request, live);
    if (sink) sink.request = structuredClone(request);
    if (live) this.liveWordsOf.start(live.jobId, live.step);
    try {
      for await (const chunk of this.replyChunks(request, signal)) {
        if (chunk.message?.content) {
          content += chunk.message.content;
          if (sink) sink.content = content;
          if (live) this.liveWordsOf.update(live.jobId, content);
        }
        if (chunk.message?.thinking && sink) sink.thinkingChars += chunk.message.thinking.length;
        if (chunk.done && sink) {
          sink.doneReason = chunk.done_reason;
          sink.evalCount = chunk.eval_count;
        }
      }
      return content;
    } finally {
      if (live) this.liveWordsOf.finish(live.jobId);
    }
  }
}
