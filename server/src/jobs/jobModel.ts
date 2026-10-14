import { existsSync, readFileSync } from "fs";
import { homedir } from "os";
import { join } from "path";

/** FR76 / timing study: the one model jobs run on, with a fixed context window. */
export const JOB_MODEL = "qwen3.6:35b-a3b";
export const JOB_NUM_CTX = 32768;

/**
 * FR77: the Ollama version jobs are pinned to, the one the timing study ran on. Source: "reports/Ken Code timing
 * study.md" line 3 ("Ollama version 0.32.14 (the version FR77 pins)") and .harness/archive/M35.md. Any other
 * installed version makes the server re-run the study's JSON-validity check (jsonValidity.ts) before a job starts.
 */
export const PINNED_OLLAMA_VERSION = "0.32.14";

/** FR77: where the Mac keeps the job model config (override: PHONE_MODELS_JOB_MODEL_FILE). */
export const DEFAULT_JOB_MODEL_FILE = join(homedir(), ".phone-models", "job-model.json");

/** FR77: the job model and its num_ctx as read from the Mac config file, or why they could not be. */
export type JobModelConfigResult = { ok: true; model: string; numCtx: number } | { ok: false; reason: string };

/** FR77: read {"model": "...", "num_ctx": N} from `path`. Never throws; a bad file gives ok:false and a reason naming the path. */
export function readJobModelConfig(path: string): JobModelConfigResult {
  if (!existsSync(path)) {
    return { ok: false, reason: `The job model config file ${path} does not exist; it must give "model" and "num_ctx".` };
  }
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return { ok: false, reason: `The job model config file ${path} is not a valid JSON object.` };
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ok: false, reason: `The job model config file ${path} is not a valid JSON object.` };
  }
  const { model, num_ctx: numCtx } = raw as { model?: unknown; num_ctx?: unknown };
  if (typeof model !== "string" || model.trim() === "") {
    return { ok: false, reason: `The job model config file ${path} must give "model" as a non-blank model name.` };
  }
  if (typeof numCtx !== "number" || !Number.isInteger(numCtx) || numCtx <= 0) {
    return { ok: false, reason: `The job model config file ${path} must give "num_ctx" as a positive integer.` };
  }
  return { ok: true, model: model.trim(), numCtx };
}
/** Worker turns with thinking off cap their reply length (M40a). */
export const JOB_NUM_PREDICT = 4096;
/** M51h: worker turns with thinking on cap their reply at 8192 tokens (about 4 minutes at ~34 tokens/s, inside FR62(c)'s 8-minute task wall clock; 8192 + the largest logged worker prompt of 5,119 tokens fits num_ctx 32,768). A harness choice, not a recorded Decision. */
export const JOB_THINK_NUM_PREDICT = 8192;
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
  step: "plan" | "worker" | "proposal" | "scenario_review" | "step_definitions" | "step_definition_review";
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

/** M51g: the longest reply text kept on a `model_calls[]` entry; longer replies are cut and marked. */
export const MODEL_REPLY_CLIP_CHARS = 4000;

/** Filled as a model reply arrives, so the text survives a call that throws part-way. */
export interface ReplySink {
  content: string;
  thinkingChars: number;
  /** M51h: the final chunk's `done_reason`. */
  doneReason?: string;
  /** M51h: the final chunk's `eval_count`. */
  evalCount?: number;
  /** M51q: set by `chatLogged` when the call ends: the FR41 numbers it logged, for a `model_calls[]` entry to carry too. */
  fr41?: Fr41Numbers;
}

/** FR41's per-call numbers (null when Ollama did not return them). */
export interface Fr41Numbers {
  think: boolean | undefined;
  attempt: number;
  load_duration: number | null;
  prompt_eval_count: number | null;
  prompt_eval_duration: number | null;
  eval_count: number | null;
  eval_duration: number | null;
}

/** M51g: the reply fields recorded on a `model_calls[]` entry. */
export function replyRecord(
  content: string,
  thinkingChars: number,
): { reply: string; reply_chars: number; reply_clipped: boolean; thinking_chars: number } {
  const clipped = content.length > MODEL_REPLY_CLIP_CHARS;
  return {
    reply: clipped
      ? `${content.slice(0, MODEL_REPLY_CLIP_CHARS)}\n…[clipped: ${content.length - MODEL_REPLY_CLIP_CHARS} more characters]`
      : content,
    reply_chars: content.length,
    reply_clipped: clipped,
    thinking_chars: thinkingChars,
  };
}

/** Default logger: one JSON line on stdout. */
export function logJobCall(line: JobCallLog): void {
  console.log(JSON.stringify({ event: "job_model_call", ...line }));
}
