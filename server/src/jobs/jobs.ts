/**
 * Job lifecycle (FR65-FR66, component C16): create a job, ask the job model for clarifying
 * questions in the background, accept the owner's answers. Scenario proposal and approval is
 * task M38-T3 and plugs into `proposeScenarios`.
 */

import type { OllamaChatClient } from "../generations/manager";
import type { OllamaChatRequest } from "../ollama/client";
import { JOB_MODEL, JOB_NUM_CTX } from "./jobModel";
import { QUESTIONS_SCHEMA, validateQuestions, type Question } from "./jobQuestions";
import { JobStore, type Job, type JobAnswer } from "./jobStore";

export const MAX_QUESTION_ATTEMPTS = 3;

export class JobError extends Error {
  constructor(
    readonly code: "wrong_state" | "invalid_answers",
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
    private readonly ollama: OllamaChatClient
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

  /** Hook for M38-T3: propose scenarios from the request and answers. Does nothing yet. */
  protected async proposeScenarios(_id: string): Promise<void> {}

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
    let content = "";
    for await (const chunk of this.ollama.chat(request)) {
      if (chunk.message?.content) content += chunk.message.content;
      if (chunk.done) break;
    }
    return content;
  }
}
