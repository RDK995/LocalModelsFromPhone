/**
 * Job lifecycle (FR65-FR66, component C16): create a job, ask the job model for clarifying
 * questions in the background, accept the owner's answers. Scenario proposal and approval is
 * task M38-T3 and plugs into `proposeScenarios`.
 */

import { mkdirSync, rmSync, writeFileSync } from "fs";
import { dirname, join } from "path";
import type { OllamaChatClient } from "../generations/manager";
import type { OllamaChatRequest } from "../ollama/client";
import { JOB_MODEL, JOB_NUM_CTX } from "./jobModel";
import { QUESTIONS_SCHEMA, validateQuestions, type Question } from "./jobQuestions";
import { DEFAULT_WORKTREES_DIR, JobStore, type Job, type JobAnswer } from "./jobStore";
import { runRedGate } from "./redGate";
import { formatFailures, hashChecks, stepDefinitionsRequest, validateStepFiles, type StepFile } from "./stepDefinitions";
import { createJobWorktree } from "./worktree";
import { proposalSchema, readStepLibrary, renderFeature, renderPlainText, validateProposal, type Proposal } from "./scenarios";

export const MAX_QUESTION_ATTEMPTS = 3;
export const MAX_PROPOSAL_ATTEMPTS = 3;
export const MAX_REJECTIONS = 3;
/** One attempt plus two retries (FR67). */
export const MAX_STEP_DEFINITION_ATTEMPTS = 3;

export type ProjectResolver = (name: string) => { folder: string; language: string } | null;

export class JobError extends Error {
  constructor(
    readonly code: "wrong_state" | "invalid_answers" | "invalid_note",
    readonly reason: string
  ) {
    super(reason);
  }
}

const now = () => new Date().toISOString();

export class JobService {
  private readonly store: JobStore;
  /** Per-job chain so a job's background steps and answers never interleave. */
  private readonly chains = new Map<string, Promise<unknown>>();

  constructor(
    jobsDir: string,
    private readonly ollama: OllamaChatClient,
    private readonly resolveProject: ProjectResolver = () => null,
    private readonly worktreesDir: string = DEFAULT_WORKTREES_DIR
  ) {
    this.store = new JobStore(jobsDir);
  }

  create(project: { name: string; language: string }, request: string): Job {
    const at = now();
    const job: Job = {
      id: crypto.randomUUID(),
      project: project.name,
      request,
      state: "clarifying",
      waiting_for: null,
      created_at: at,
      updated_at: at,
      questions: [],
      answers: [],
      proposals: [],
      approved_scenarios: null,
      worktree: null,
      frozen_checks: null,
      model_calls: [],
      events: [{ at, kind: "created" }],
    };
    this.store.save(job);
    this.enqueue(job.id, () => this.askQuestions(job.id, project.language));
    return job;
  }

  get(id: string): Job | null {
    return this.store.load(id);
  }

  list(): Job[] {
    return this.store.list();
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
    this.store.save(job);
    this.enqueue(job.id, () => this.proposeScenarios(job.id));
    return job;
  }

  /** Resolves when everything queued for the job so far has finished (for tests and shutdown). */
  idle(id: string): Promise<unknown> {
    return this.chains.get(id) ?? Promise.resolve();
  }

  /** @throws {JobError} wrong_state (409); null when there is no such job */
  approve(id: string): Job | null {
    const job = this.store.load(id);
    if (!job) return null;
    const latest = this.awaitingApproval(job);
    const at = now();
    latest.decision = { kind: "approved", at };
    job.approved_scenarios = { proposal: latest.proposal, feature: latest.feature, plain_text: latest.plain_text };
    job.state = "checking";
    job.waiting_for = null;
    job.updated_at = at;
    job.events.push({ at, kind: "approved", detail: `proposal ${latest.n}` });
    this.store.save(job);
    this.enqueue(job.id, () => this.createWorktree(job.id));
    return job;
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
      this.store.save(job);
    } else {
      job.state = "clarifying";
      this.store.save(job);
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
      job.state = "stuck";
      job.waiting_for = null;
      job.updated_at = at;
      job.events.push({ at, kind: "stuck", detail });
      this.store.save(job);
    };
    const project = this.resolveProject(job.project);
    const language = project?.language;
    if (!project || (language !== "typescript" && language !== "python")) {
      stuck(`Project "${job.project}" can no longer be found.`);
      return;
    }
    try {
      job.worktree = await createJobWorktree(project.folder, language, id, this.worktreesDir);
    } catch (error) {
      stuck(`Could not create the job's worktree: ${error instanceof Error ? error.message : String(error)}`);
      return;
    }
    const at = now();
    job.updated_at = at;
    job.events.push({ at, kind: "worktree_created", detail: `${job.worktree.branch} at ${job.worktree.base_commit}` });
    this.store.save(job);
    await this.writeAndProveChecks(id);
  }

  /** Write the approved feature into the worktree, get step definitions from the model, prove them with the red gate, freeze the checks. */
  private async writeAndProveChecks(id: string): Promise<void> {
    const first = this.store.load(id);
    if (!first?.worktree || !first.approved_scenarios) return;
    const worktree = first.worktree.path;
    const language = this.resolveProject(first.project)?.language ?? "";
    const stuck = (job: Job, detail: string) => {
      const at = now();
      job.state = "stuck";
      job.waiting_for = null;
      job.updated_at = at;
      job.events.push({ at, kind: "stuck", detail });
      this.store.save(job);
    };
    if (language !== "typescript" && language !== "python") {
      stuck(first, `Project "${first.project}" can no longer be found.`);
      return;
    }
    const featurePath = `features/job-${id}.feature`;
    try {
      mkdirSync(join(worktree, "features"), { recursive: true });
      writeFileSync(join(worktree, featurePath), first.approved_scenarios.feature);
    } catch (error) {
      stuck(first, `Could not write the feature file: ${error instanceof Error ? error.message : String(error)}`);
      return;
    }
    first.events.push({ at: now(), kind: "feature_written", detail: featurePath });
    this.store.save(first);

    let previous: string | null = null;
    for (let attempt = 1; attempt <= MAX_STEP_DEFINITION_ATTEMPTS; attempt++) {
      const job = this.store.load(id);
      if (!job) return;
      const startedAt = Date.now();
      let outcome: "ok" | "invalid" | "error" = "error";
      let detail: string | undefined;
      let files: StepFile[] | null = null;
      try {
        const content = await this.chat(stepDefinitionsRequest(job, language, worktree, featurePath, previous));
        let parsed: unknown;
        try {
          parsed = JSON.parse(content);
        } catch {
          parsed = undefined;
        }
        const checked = validateStepFiles(parsed, language, worktree);
        if ("files" in checked) {
          files = checked.files;
          outcome = "ok";
        } else {
          outcome = "invalid";
          detail = checked.error;
        }
      } catch (error) {
        detail = error instanceof Error ? error.message : String(error);
      }
      let at = now();
      job.model_calls.push({
        at,
        step: "step_definitions",
        model: JOB_MODEL,
        duration_ms: Date.now() - startedAt,
        outcome,
        ...(detail === undefined ? {} : { detail }),
      });
      job.updated_at = at;
      let passed = false;
      if (files) {
        const written: string[] = [];
        try {
          for (const f of files) {
            mkdirSync(dirname(join(worktree, f.path)), { recursive: true });
            writeFileSync(join(worktree, f.path), f.content);
            written.push(f.path);
          }
          const gate = await runRedGate({ folder: worktree, language, featureFiles: [featurePath], stepFiles: written });
          at = now();
          if (gate.ok) {
            passed = true;
            job.events.push({ at, kind: "red_gate", detail: `attempt ${attempt}: passed` });
          } else {
            previous = formatFailures(gate.failures, gate.output, 4000);
            job.events.push({
              at,
              kind: "red_gate",
              detail: `attempt ${attempt}: failed\n${formatFailures(gate.failures, "", 2000)}`,
            });
          }
        } catch (error) {
          at = now();
          previous = `The red gate could not run: ${error instanceof Error ? error.message : String(error)}`;
          job.events.push({ at, kind: "red_gate", detail: `attempt ${attempt}: failed\n${previous}` });
        }
        if (!passed) for (const p of written) rmSync(join(worktree, p), { force: true });
      } else {
        previous = detail ?? "The reply was not usable.";
        job.events.push({ at, kind: "step_definitions_rejected", detail: `attempt ${attempt}: ${previous}` });
      }
      job.updated_at = at;
      if (passed) {
        job.frozen_checks = hashChecks(worktree, language, at);
        job.state = "queued";
        job.waiting_for = null;
        job.events.push({ at, kind: "checks_frozen", detail: `${job.frozen_checks.files.length} file(s)` });
        this.store.save(job);
        return;
      }
      if (attempt === MAX_STEP_DEFINITION_ATTEMPTS) {
        stuck(job, `The step definitions failed the red gate ${MAX_STEP_DEFINITION_ATTEMPTS} times.`);
        return;
      }
      this.store.save(job);
    }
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
    if (!first) return;
    const project = this.resolveProject(first.project);
    const language = project?.language;
    if (!project || (language !== "typescript" && language !== "python")) {
      first.state = "stuck";
      first.waiting_for = null;
      first.events.push({ at: now(), kind: "stuck", detail: `Project "${first.project}" can no longer be found.` });
      this.store.save(first);
      return;
    }
    const library = await readStepLibrary(project.folder, language);
    for (let attempt = 1; attempt <= MAX_PROPOSAL_ATTEMPTS; attempt++) {
      const job = this.store.load(id);
      if (!job) return;
      const startedAt = Date.now();
      let outcome: "ok" | "invalid" | "error" = "error";
      let detail: string | undefined;
      let proposal: Proposal | null = null;
      try {
        const content = await this.chat(this.proposalRequest(job, language, library));
        let parsed: unknown;
        try {
          parsed = JSON.parse(content);
        } catch {
          parsed = undefined;
        }
        proposal = validateProposal(parsed, library);
        outcome = proposal ? "ok" : "invalid";
        if (!proposal) detail = "The reply was not a valid scenario proposal.";
      } catch (error) {
        detail = error instanceof Error ? error.message : String(error);
      }
      const at = now();
      job.model_calls.push({
        at,
        step: "proposal",
        model: JOB_MODEL,
        duration_ms: Date.now() - startedAt,
        outcome,
        ...(detail === undefined ? {} : { detail }),
      });
      job.updated_at = at;
      if (proposal) {
        const n = job.proposals.length + 1;
        job.proposals.push({
          n,
          at,
          proposal,
          feature: renderFeature(proposal),
          plain_text: renderPlainText(proposal),
          decision: null,
        });
        job.state = "waiting_for_you";
        job.waiting_for = "approval";
        job.events.push({ at, kind: "proposed", detail: `proposal ${n}` });
        this.store.save(job);
        return;
      }
      if (attempt === MAX_PROPOSAL_ATTEMPTS) {
        job.state = "stuck";
        job.waiting_for = null;
        job.events.push({
          at,
          kind: "stuck",
          detail: `The model gave no usable scenario proposal in ${MAX_PROPOSAL_ATTEMPTS} attempts.`,
        });
      }
      this.store.save(job);
    }
  }

  private proposalRequest(job: Job, language: string, library: string[]): OllamaChatRequest {
    const qa = job.questions.map((q, i) => {
      const a = job.answers.find((x) => x.question === i);
      const answer = a ? (a.option !== undefined ? q.options[a.option]?.label : a.text) : "(no answer)";
      return `Q: ${q.text}\nA: ${answer}`;
    });
    const notes = job.proposals.flatMap((p) =>
      p.decision?.kind === "rejected" ? [`Proposal ${p.n} was rejected. The owner's note: ${p.decision.note}`] : []
    );
    const parts = [`Project: ${job.project}\nLanguage: ${language}\n\nThe owner's request:\n${job.request}`];
    if (qa.length > 0) parts.push(`Clarifying questions and the owner's answers:\n${qa.join("\n\n")}`);
    if (notes.length > 0) {
      parts.push(`Earlier proposals the owner rejected (propose again, taking every note into account):\n${notes.join("\n")}`);
    }
    return {
      model: JOB_MODEL,
      messages: [
        {
          role: "system",
          content:
            "You propose 1 to 3 behaviour scenarios (Given/When/Then) for a coding job. Reuse the existing step phrases " +
            "wherever possible; only when none fits, give a step as new_step. Reply with JSON only.",
        },
        { role: "user", content: parts.join("\n\n") },
      ],
      format: proposalSchema(library),
      options: { num_ctx: JOB_NUM_CTX },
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
      if (!job) return;
      const startedAt = Date.now();
      let outcome: "ok" | "invalid" | "error" = "error";
      let detail: string | undefined;
      let questions: Question[] | null = null;
      try {
        const content = await this.callModel(job, language);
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
        model: JOB_MODEL,
        duration_ms: Date.now() - startedAt,
        outcome,
        ...(detail === undefined ? {} : { detail }),
      });
      job.updated_at = at;
      if (questions && questions.length > 0) {
        job.questions = questions;
        job.state = "waiting_for_you";
        job.waiting_for = "answers";
        job.events.push({ at, kind: "questions_asked", detail: `${questions.length} question(s)` });
        this.store.save(job);
        return;
      }
      if (questions) {
        job.events.push({ at, kind: "no_questions" });
        this.store.save(job);
        await this.proposeScenarios(id);
        return;
      }
      if (attempt === MAX_QUESTION_ATTEMPTS) {
        job.state = "stuck";
        job.waiting_for = null;
        job.events.push({
          at,
          kind: "stuck",
          detail: `The model gave no usable questions in ${MAX_QUESTION_ATTEMPTS} attempts.`,
        });
      }
      this.store.save(job);
    }
  }

  private async callModel(job: Job, language: string): Promise<string> {
    const request: OllamaChatRequest = {
      model: JOB_MODEL,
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
          content: `Project: ${job.project}\nLanguage: ${language}\n\nThe owner's request:\n${job.request}`,
        },
      ],
      format: QUESTIONS_SCHEMA as unknown as Record<string, unknown>,
      options: { num_ctx: JOB_NUM_CTX },
      think: false,
    };
    return this.chat(request);
  }

  private async chat(request: OllamaChatRequest): Promise<string> {
    let content = "";
    for await (const chunk of this.ollama.chat(request)) {
      if (chunk.message?.content) content += chunk.message.content;
      if (chunk.done) break;
    }
    return content;
  }
}
