/** FR76 / timing study: the one model jobs run on, with a fixed context window. */
export const JOB_MODEL = "qwen3.6:35b-a3b";
export const JOB_NUM_CTX = 32768;
/** Worker turns cap their reply length (M40a). */
export const JOB_NUM_PREDICT = 4096;
/** FR68 short-file threshold in lines: a file this short is rewritten whole. Chosen by the harness at M43; no Decision fixes it. */
export const SHORT_FILE_LINES = 100;
/** FR62(c), as recorded in requirements.md Decisions: per task at most 12 turns. */
export const MAX_TASK_TURNS = 12;
/** FR62(c), as recorded in requirements.md Decisions: per task at most 8 minutes wall clock. */
export const MAX_TASK_WALL_MS = 8 * 60 * 1000;
/** FR62(c) / FR71, as recorded in requirements.md Decisions: per task at most 5 attempts. */
export const MAX_TASK_ATTEMPTS = 5;
/** FR62(c) / FR71, as recorded in requirements.md Decisions: per job at most 60 minutes. */
export const MAX_JOB_MS = 60 * 60 * 1000;

/** FR41: one job model request (one attempt of one step). Same fields as deep research's log line. */
export interface JobCallLog {
  step: "plan" | "worker";
  think: boolean | undefined;
  /** The attempt number; for worker calls, the turn number within the task. */
  attempt: number;
  wall_ms: number;
  load_duration: number | null;
  prompt_eval_count: number | null;
  prompt_eval_duration: number | null;
  eval_count: number | null;
  eval_duration: number | null;
  thinking_chars: number;
  outcome: "ok" | "error";
}

/** Default logger: one JSON line on stdout. */
export function logJobCall(line: JobCallLog): void {
  console.log(JSON.stringify({ event: "job_model_call", ...line }));
}
