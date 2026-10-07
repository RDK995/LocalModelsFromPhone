/**
 * M34 timing-study command (FR62 measurements 1-5). Talks to Ollama's HTTP API for ONE model tag,
 * writes every raw request+response and a summary under an evidence folder, and restores the models
 * that were resident before it started.
 *
 * Usage (from server/):
 *   bun run scripts/timing-study.ts --model <tag> --out-dir <folder> [--ollama http://127.0.0.1:11434] [--measure 1,2,3,4,5]
 * Exit: 0 every requested measurement ran (a failed individual call is recorded, not fatal),
 *       1 a measurement itself threw (recorded in summary.errors), 2 tool error (bad args, MLX tag, Ollama unreachable).
 *
 * Every /api/chat call: stream false, think false, keep_alive -1, options { num_ctx: STUDY_NUM_CTX, num_predict, temperature 0 },
 * so the model never reloads because of options. MLX tags (/mlx|nvfp4/i) are refused: Ollama 0.32.14 ignores `format`
 * on its MLX engine, jobs use the default engine.
 *
 * Output: <out-dir>/raw/<NNN>-<label>.json for every HTTP call { label, endpoint, request, response, status, wall_ms, started_at };
 *         <out-dir>/summary.json with the computed figures.
 *
 * Measurements (each is one function in MEASUREMENTS, keyed by its FR62 number):
 *   1 speed  prompts of ~4K, ~16K, ~32K tokens, each cold (after an unload) and warm (a different prompt of the same size);
 *            prefill_tok_s = prompt_eval_count / (prompt_eval_duration/1e9), decode_tok_s = eval_count / (eval_duration/1e9),
 *            null when the duration is 0 or missing.
 *   2 cache  one ~16K prefix + suffix A, then the same prefix + suffix B, model warm; both calls' prompt_eval_count/duration/wall.
 *   3 load   unload, one small cold call: load_duration (ms) and the model's /api/ps entry (size, size_vram, context_length).
 *   4 decisions  100 worker-style decisions with `format: DECISION_SCHEMA` (num_predict DECISION_NUM_PREDICT); each reply is classified by
 *            classifyDecision as valid / invalid (no parse or fails the schema) / empty / thinking_leaked (<think> text in the content
 *            or a non-empty `thinking` field although think is false). A failed HTTP call counts as invalid, its error is the reason.
 *   5 edits  the 20 fixed small edits stored in scripts/timing-study-edits/<NN>-<slug>/{before.ts,after.ts,instruction.txt}, each asked
 *            for as (a) search/replace blocks (applied in order with the forgiving applier of FR68) and (b) a whole-file rewrite (one
 *            surrounding code fence stripped). Scored applied_and_correct / applied_but_wrong / failed_to_apply (no block, a rejected
 *            block, an empty reply or a failed HTTP call). Correct = equal to the expected file after normalising CRLF to LF and
 *            removing whitespace at the very end of the file (scoreEdit); nothing else is forgiven. num_predict EDIT_NUM_PREDICT, no `format`.
 * Restore: /api/ps is recorded first; at the end any previously resident model that is gone (or at another context length)
 *   is reloaded with its previous num_ctx, and the study model is unloaded unless it was resident at the start.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { applySearchReplace } from "../src/edits/forgivingApplier";

export const STUDY_NUM_CTX = 40960;
const NUM_PREDICT = 128;
const SIZE_TOLERANCE = 0.15;
const CALIBRATION_LINES = [100, 300] as const;
/** Used only when calibration fails (a warning is recorded). */
const FALLBACK_CALIBRATION = { tokens_per_line: 20, wrapper_tokens: 0 };
const UNLOAD_DEADLINE_MS = 30_000;
const UNLOAD_POLL_MS = 100;
const MLX_TAG = /mlx|nvfp4/i;

export class ToolError extends Error {}

export interface StudyOptions {
  model: string;
  outDir: string;
  ollamaUrl: string;
  measures: number[];
  /** Number of decisions in measurement 4; tests only, the study always uses 100. */
  decisionCount?: number;
  log?: (s: string) => void;
}

export interface CallFigures {
  label: string;
  wall_ms: number;
  error?: string;
  prompt_eval_count: number | null;
  prompt_eval_duration: number | null;
  eval_count: number | null;
  eval_duration: number | null;
  load_duration: number | null;
  total_duration: number | null;
  prefill_tok_s: number | null;
  decode_tok_s: number | null;
  /** Sized prompts only: the intended prompt size and prompt_eval_count / target_tokens. */
  target_tokens?: number;
  size_ratio?: number | null;
}
export interface Calibration {
  /** Tokens one filler line costs on this model's tokenizer (slope between two calibration sizes). */
  tokens_per_line: number;
  /** Tokens of the fixed wrapper (chat template, header) around the lines. */
  wrapper_tokens: number;
  calls: CallFigures[];
}
export interface PsEntry {
  name: string;
  size: number | null;
  size_vram: number | null;
  context_length: number | null;
}
export interface ResidentModel {
  name: string;
  context_length: number | null;
}
export interface StudySummary {
  model: string;
  ollama_url: string;
  started_at: string;
  num_ctx: number;
  show: { format: string | null; quantization_level: string | null };
  calibration?: Calibration;
  speed: { size_label: string; target_tokens: number; cold: CallFigures; warm: CallFigures }[];
  cache?: {
    prefix_target_tokens: number;
    first: CallFigures;
    second: CallFigures;
    ratio_prompt_eval_count: number | null;
    ratio_prompt_eval_duration: number | null;
    ratio_wall_ms: number | null;
  };
  load?: { load_duration_ms: number | null; call: CallFigures; ps: PsEntry | null };
  decisions?: DecisionFigures;
  edits?: EditFigures;
  errors: string[];
  restore: { before: ResidentModel[]; after: ResidentModel[]; restored: boolean; detail: string };
}

export type DecisionClass = "valid" | "invalid" | "empty" | "thinking_leaked";
export interface DecisionFigures {
  requested: number;
  valid: number;
  invalid: number;
  empty: number;
  thinking_leaked: number;
  per_call: { index: number; class: DecisionClass; reason?: string; wall_ms: number }[];
}

export type EditMode = "search_replace" | "whole_file";
export type EditScore = "applied_and_correct" | "applied_but_wrong" | "failed_to_apply";
export type EditCounts = Record<EditScore, number>;
export interface EditFigures {
  search_replace: EditCounts;
  whole_file: EditCounts;
  per_edit: { id: string; mode: EditMode; score: EditScore; reason?: string; wall_ms: number }[];
}
export interface EditCase {
  id: string;
  instruction: string;
  before: string;
  after: string;
}

const EDIT_NUM_PREDICT = 2048;
const EDITS_DIR = join(import.meta.dir, "timing-study-edits");

/** The stored edits, sorted by folder name (<NN>-<slug>). */
export function loadEdits(dir: string = EDITS_DIR): EditCase[] {
  return readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort()
    .map((id) => ({
      id,
      instruction: readFileSync(join(dir, id, "instruction.txt"), "utf8").trim(),
      before: readFileSync(join(dir, id, "before.ts"), "utf8"),
      after: readFileSync(join(dir, id, "after.ts"), "utf8"),
    }));
}

/** Blocks `<<<<<<< SEARCH\n..\n=======\n..\n>>>>>>> REPLACE` in order; CRLF accepted, REPLACE part may be empty. */
export function parseSearchReplaceBlocks(text: string): { search: string; replace: string }[] {
  const re = /<<<<<<< SEARCH\r?\n([\s\S]*?)\r?\n=======\r?\n([\s\S]*?)\r?\n?>>>>>>> REPLACE/g;
  return [...text.matchAll(re)].map((m) => ({ search: m[1]!, replace: m[2]! }));
}

/** Removes one surrounding ``` fence (with optional language) and returns the body with exactly one final newline; unfenced text is returned as is. */
export function stripCodeFence(text: string): string {
  const m = /^\s*```[^\n]*\n([\s\S]*)```\s*$/.exec(text);
  if (!m) return text;
  const body = m[1]!.replace(/\n*$/, "");
  return body === "" ? "" : body + "\n";
}

const normaliseEnd = (s: string): string => s.replace(/\r\n/g, "\n").replace(/\s+$/, "");

/** Compares a produced file with the expected one: only CRLF and whitespace at the very end of the file are forgiven. */
export function scoreEdit(expectedAfter: string, produced: string): { score: EditScore; reason?: string } {
  return normaliseEnd(produced) === normaliseEnd(expectedAfter)
    ? { score: "applied_and_correct" }
    : { score: "applied_but_wrong", reason: "result differs from the expected file" };
}

/** Applies a search/replace reply to `before` with the forgiving applier and scores it. */
export function scoreSearchReplaceReply(edit: EditCase, reply: string): { score: EditScore; reason?: string } {
  const blocks = parseSearchReplaceBlocks(reply);
  if (blocks.length === 0) return { score: "failed_to_apply", reason: "no search/replace block in the reply" };
  let content = edit.before;
  for (const [i, b] of blocks.entries()) {
    const r = applySearchReplace(content, b.search, b.replace);
    if (!r.ok) return { score: "failed_to_apply", reason: `block ${i + 1} rejected: ${r.reason}: ${r.detail}` };
    content = r.content;
  }
  return scoreEdit(edit.after, content);
}

/** Scores a whole-file reply. */
export function scoreWholeFileReply(edit: EditCase, reply: string): { score: EditScore; reason?: string } {
  const file = stripCodeFence(reply);
  if (file.trim() === "") return { score: "failed_to_apply", reason: "empty reply" };
  return scoreEdit(edit.after, file);
}

const searchReplacePrompt = (e: EditCase): string =>
  `Edit the file below. Instruction: ${e.instruction}\n\n` +
  `Reply with one or more search/replace blocks and nothing else, in exactly this format:\n` +
  `<<<<<<< SEARCH\n(lines copied exactly from the file)\n=======\n(the new lines)\n>>>>>>> REPLACE\n\n` +
  `File:\n${e.before}`;
const wholeFilePrompt = (e: EditCase): string =>
  `Rewrite the file below. Instruction: ${e.instruction}\n\n` +
  `Reply with the complete new file content and nothing else.\n\nFile:\n${e.before}`;

const DECISION_COUNT = 100;
const DECISION_NUM_PREDICT = 256;

/** The small JSON-schema subset DECISION_SCHEMA uses; the same object is sent as `format` and used by classifyDecision. */
interface JsonSchema {
  type?: "object" | "string" | "integer";
  enum?: readonly string[];
  properties?: Record<string, JsonSchema>;
  required?: readonly string[];
  additionalProperties?: boolean;
  anyOf?: readonly JsonSchema[];
}

/** One alternative of the decision schema: `action` is exactly `name`, the listed fields are required, nothing else is allowed. */
const actionSchema = (name: string, fields: Record<string, "string" | "integer">): JsonSchema => ({
  type: "object",
  properties: {
    action: { type: "string", enum: [name] },
    ...Object.fromEntries(Object.entries(fields).map(([k, type]) => [k, { type }])),
  },
  required: ["action", ...Object.keys(fields)],
  additionalProperties: false,
});

/** The worker's one action per turn (FR68): one object per action with exactly the fields it needs. */
export const DECISION_SCHEMA: JsonSchema = {
  anyOf: [
    actionSchema("read_file", { path: "string", start_line: "integer", end_line: "integer" }),
    actionSchema("search", { query: "string" }),
    actionSchema("edit", { path: "string", search: "string", replace: "string" }),
    actionSchema("run_check", { check: "string" }),
    actionSchema("finish", { summary: "string" }),
  ],
};

/** Why `v` fails `schema` (first problem, with its path), or null when it conforms. */
function schemaErrors(schema: JsonSchema, v: unknown, path = "reply"): string | null {
  if (schema.anyOf) {
    const errs = schema.anyOf.map((alt) => schemaErrors(alt, v, path));
    if (errs.some((e) => e === null)) return null;
    // an alternative whose `action` matched explains the failure best; otherwise the action itself is the problem
    return (errs as string[]).find((e) => !e.includes("not in enum")) ?? `unknown action ${JSON.stringify((v as any)?.action)}`;
  }
  if (schema.type === "string" && typeof v !== "string") return `${path} is not a string`;
  if (schema.type === "integer" && !Number.isInteger(v)) return `${path} is not an integer`;
  if (schema.enum && !schema.enum.includes(v as string)) return `${path} ${JSON.stringify(v)} not in enum`;
  if (schema.type === "object") {
    if (typeof v !== "object" || v === null || Array.isArray(v)) return "not a JSON object";
    const o = v as Record<string, unknown>;
    const props = schema.properties ?? {};
    for (const [k, def] of Object.entries(props)) {
      if (o[k] === undefined) continue;
      const e = schemaErrors(def, o[k], k);
      if (e) return e;
    }
    for (const k of schema.required ?? []) if (o[k] === undefined) return `field ${k} missing`;
    if (schema.additionalProperties === false) {
      const extra = Object.keys(o).find((k) => !(k in props));
      if (extra !== undefined) return `field ${extra} not allowed`;
    }
  }
  return null;
}

function classifyDetail(m: { content?: string; thinking?: string }): { cls: DecisionClass; reason?: string } {
  const content = m.content ?? "";
  if (typeof m.thinking === "string" && m.thinking.trim() !== "") return { cls: "thinking_leaked", reason: "non-empty thinking field" };
  if (/<\/?think>/i.test(content)) return { cls: "thinking_leaked", reason: "think tag in content" };
  if (content.trim() === "") return { cls: "empty" };
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    return { cls: "invalid", reason: "does not parse as JSON" };
  }
  const problem = schemaErrors(DECISION_SCHEMA, parsed);
  return problem ? { cls: "invalid", reason: problem } : { cls: "valid" };
}

/** Classifies one /api/chat reply message for measurement 4. */
export function classifyDecision(message: { content?: string; thinking?: string }): DecisionClass {
  return classifyDetail(message).cls;
}

interface HttpResult {
  status: number;
  response: any;
  wall_ms: number;
}

/**
 * Deterministic code-like filler: a short header carrying `seed`, then `lines` body lines. Every body line has the same
 * shape and a fixed-width number (`offset` + line index), so the token density does not depend on the seed or on how
 * many lines there are; a different `offset` or seed gives different text of the same size.
 */
export function filler(seed: string, lines: number, offset = 0): string {
  let out = `// ${seed}\n`;
  for (let i = 0; i < lines; i++) {
    const n = String(offset + i).padStart(6, "0");
    out += `function f${n}(a, b) { return a * ${n} + b; }\n`;
  }
  return out;
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const rate = (count: number | null, durationNs: number | null): number | null =>
  count !== null && durationNs !== null && durationNs > 0 ? count / (durationNs / 1e9) : null;
const ratio = (a: number | null, b: number | null): number | null => (a !== null && b !== null && b !== 0 ? a / b : null);

class Study {
  private seq = 0;
  readonly summary: StudySummary;
  constructor(readonly opts: StudyOptions) {
    this.summary = {
      model: opts.model,
      ollama_url: opts.ollamaUrl,
      started_at: new Date().toISOString(),
      num_ctx: STUDY_NUM_CTX,
      show: { format: null, quantization_level: null },
      speed: [],
      errors: [],
      restore: { before: [], after: [], restored: false, detail: "" },
    };
  }
  log(s: string): void {
    this.opts.log?.(s);
  }

  /** One HTTP call to Ollama, always written to raw/. A network failure yields status 0. */
  async http(label: string, method: "GET" | "POST", endpoint: string, request?: unknown): Promise<HttpResult> {
    const started_at = new Date().toISOString();
    const t0 = performance.now();
    let status = 0;
    let response: any;
    try {
      const res = await fetch(this.opts.ollamaUrl + endpoint, {
        method,
        headers: request === undefined ? undefined : { "content-type": "application/json" },
        body: request === undefined ? undefined : JSON.stringify(request),
      });
      status = res.status;
      const text = await res.text();
      try {
        response = JSON.parse(text);
      } catch {
        response = text;
      }
    } catch (e) {
      response = { error: String(e) };
    }
    const wall_ms = Math.round(performance.now() - t0);
    this.seq += 1;
    const n = String(this.seq).padStart(3, "0");
    const file = join(this.opts.outDir, "raw", `${n}-${label.replace(/[^a-zA-Z0-9_.-]/g, "_")}.json`);
    writeFileSync(file, JSON.stringify({ label, endpoint, request: request ?? null, response, status, wall_ms, started_at }, null, 2));
    return { status, response, wall_ms };
  }

  async ps(label: string): Promise<{ result: HttpResult; models: PsEntry[] }> {
    const result = await this.http(label, "GET", "/api/ps");
    const raw: any[] = Array.isArray(result.response?.models) ? result.response.models : [];
    const models = raw.map((m) => ({
      name: String(m.name ?? m.model),
      size: num(m.size),
      size_vram: num(m.size_vram),
      context_length: num(m.context_length),
    }));
    return { result, models };
  }

  /** Unloads the study model and waits (bounded) until /api/ps no longer lists it. */
  async unload(label: string): Promise<void> {
    await this.http(`${label}-unload`, "POST", "/api/generate", { model: this.opts.model, keep_alive: 0 });
    const deadline = Date.now() + UNLOAD_DEADLINE_MS;
    for (let poll = 0; ; poll++) {
      const { models } = await this.ps(`${label}-ps-after-unload-${poll}`);
      if (!models.some((m) => m.name === this.opts.model)) return;
      if (Date.now() >= deadline) {
        this.summary.errors.push(`${label}: model still resident after ${UNLOAD_DEADLINE_MS} ms`);
        return;
      }
      await Bun.sleep(UNLOAD_POLL_MS);
    }
  }

  /** The request body shared by the plain chat calls (no `format`). */
  private chatRequest(prompt: string, numPredict: number) {
    return {
      model: this.opts.model,
      messages: [{ role: "user", content: prompt }],
      stream: false,
      think: false,
      keep_alive: -1,
      options: { num_ctx: STUDY_NUM_CTX, num_predict: numPredict, temperature: 0 },
    };
  }

  async chat(label: string, prompt: string, numPredict = NUM_PREDICT): Promise<CallFigures> {
    const request = this.chatRequest(prompt, numPredict);
    const r = await this.http(label, "POST", "/api/chat", request);
    const b = r.status === 200 && r.response && typeof r.response === "object" ? r.response : {};
    const figures: CallFigures = {
      label,
      wall_ms: r.wall_ms,
      prompt_eval_count: num(b.prompt_eval_count),
      prompt_eval_duration: num(b.prompt_eval_duration),
      eval_count: num(b.eval_count),
      eval_duration: num(b.eval_duration),
      load_duration: num(b.load_duration),
      total_duration: num(b.total_duration),
      prefill_tok_s: null,
      decode_tok_s: null,
    };
    figures.prefill_tok_s = rate(figures.prompt_eval_count, figures.prompt_eval_duration);
    figures.decode_tok_s = rate(figures.eval_count, figures.eval_duration);
    if (r.status !== 200) figures.error = `HTTP ${r.status}: ${JSON.stringify(r.response).slice(0, 200)}`;
    return figures;
  }

  /**
   * Measures the real tokenizer once per run: two filler sizes (CALIBRATION_LINES, num_predict 1, raw-logged like every call);
   * the slope of prompt_eval_count over lines is tokens per line, the intercept the fixed wrapper. Falls back with a warning.
   */
  async calibrate(): Promise<Calibration> {
    if (this.summary.calibration) return this.summary.calibration;
    const calls: CallFigures[] = [];
    for (const [k, lines] of CALIBRATION_LINES.entries()) {
      calls.push(await this.chat(`calibrate-${lines}`, filler(`calibration_${k}`, lines, k * 1_000_000), 1));
    }
    const [c1, c2] = calls;
    const slope =
      c1!.prompt_eval_count !== null && c2!.prompt_eval_count !== null
        ? (c2!.prompt_eval_count - c1!.prompt_eval_count) / (CALIBRATION_LINES[1] - CALIBRATION_LINES[0])
        : 0;
    let cal: Calibration;
    if (slope > 0) {
      cal = { tokens_per_line: slope, wrapper_tokens: Math.max(0, c1!.prompt_eval_count! - slope * CALIBRATION_LINES[0]), calls };
    } else {
      cal = { ...FALLBACK_CALIBRATION, calls };
      this.summary.errors.push(`size warning: calibration failed (no usable prompt_eval_count slope), using ${FALLBACK_CALIBRATION.tokens_per_line} tokens per line`);
    }
    this.summary.calibration = cal;
    return cal;
  }

  /** Filler line count that should come to `tokens` prompt tokens. */
  async linesFor(tokens: number): Promise<number> {
    const cal = await this.calibrate();
    return Math.max(1, Math.round((tokens - cal.wrapper_tokens) / cal.tokens_per_line));
  }

  /** Records target and size_ratio on a sized call; a ratio outside SIZE_TOLERANCE is a warning in errors. */
  sized(call: CallFigures, target: number): CallFigures {
    call.target_tokens = target;
    call.size_ratio = call.prompt_eval_count === null ? null : call.prompt_eval_count / target;
    if (call.size_ratio !== null && Math.abs(call.size_ratio - 1) > SIZE_TOLERANCE) {
      this.summary.errors.push(`size warning: ${call.label} prompt_eval_count ${call.prompt_eval_count} is ${call.size_ratio.toFixed(2)}x its target ${target}`);
    }
    return call;
  }

  /** One edit call (measurement 5): the reply text, or the error when the HTTP call failed. */
  async editCall(label: string, prompt: string): Promise<{ content: string; error?: string; wall_ms: number }> {
    const r = await this.http(label, "POST", "/api/chat", this.chatRequest(prompt, EDIT_NUM_PREDICT));
    if (r.status !== 200) return { content: "", error: `HTTP ${r.status}: ${JSON.stringify(r.response).slice(0, 200)}`, wall_ms: r.wall_ms };
    const content = r.response?.message?.content;
    return { content: typeof content === "string" ? content : "", wall_ms: r.wall_ms };
  }

  /** One worker-style decision call with a `format` schema; a failed HTTP call is invalid with the error as reason. */
  async decide(label: string, prompt: string): Promise<{ cls: DecisionClass; reason?: string; wall_ms: number }> {
    const request = {
      model: this.opts.model,
      messages: [{ role: "user", content: prompt }],
      stream: false,
      think: false,
      keep_alive: -1,
      format: DECISION_SCHEMA,
      options: { num_ctx: STUDY_NUM_CTX, num_predict: DECISION_NUM_PREDICT, temperature: 0 },
    };
    const r = await this.http(label, "POST", "/api/chat", request);
    if (r.status !== 200) return { cls: "invalid", reason: `HTTP ${r.status}: ${JSON.stringify(r.response).slice(0, 200)}`, wall_ms: r.wall_ms };
    const { cls, reason } = classifyDetail(r.response?.message ?? {});
    return { cls, reason, wall_ms: r.wall_ms };
  }
}

const SCENARIOS: { task: string; file: string; code: string }[] = [
  { task: "Fix the off-by-one in the loop", file: "src/loop.ts", code: "for (let i = 0; i <= items.length; i++) total += items[i];" },
  { task: "Rename the function parse to parseConfig", file: "src/config.ts", code: "export function parse(text: string) { return JSON.parse(text); }" },
  { task: "Find where the retry limit is defined", file: "src/net.ts", code: "const attempts = 3;\nasync function get(url) { /* retries */ }" },
  { task: "Add a null check before reading the name", file: "src/user.ts", code: "function label(u) { return u.name.toUpperCase(); }" },
  { task: "Run the unit tests for the parser", file: "src/parser.ts", code: "export const parse = (s: string) => s.split(',');" },
  { task: "Make the timeout 5000 ms instead of 1000", file: "src/timeout.ts", code: "export const TIMEOUT_MS = 1000;" },
  { task: "Check which files import the logger", file: "src/logger.ts", code: "export const log = (m: string) => console.log(m);" },
  { task: "Report that the work is finished", file: "src/done.ts", code: "export const done = true;" },
  { task: "Read the first 40 lines of the router", file: "src/router.ts", code: "export function route(path: string) { return handlers[path]; }" },
  { task: "Replace the deprecated call with fetchJson", file: "src/api.ts", code: "const data = await legacyFetch(url);" },
];

/** Deterministic, varied worker-style prompt number `i`. */
function decisionPrompt(i: number): string {
  const sc = SCENARIOS[i % SCENARIOS.length]!;
  const variant = Math.floor(i / SCENARIOS.length);
  return (
    `You are a coding worker. Task ${i + 1}: ${sc.task} (variant ${variant}).\n` +
    `File ${sc.file} (line ${variant + 1} onward):\n${sc.code}\n` +
    `Reply with exactly one action as JSON: one of read_file, search, edit, run_check, finish, with its fields.`
  );
}

const SIZES: { label: string; tokens: number }[] = [
  { label: "4k", tokens: 4096 },
  { label: "16k", tokens: 16384 },
  { label: "32k", tokens: 32768 },
];
const CACHE_PREFIX_TOKENS = 16384;

type Measurement = (s: Study) => Promise<void>;

/** FR62 (1): prefill and decode speed, cold and warm, at three prompt sizes. */
const measureSpeed: Measurement = async (s) => {
  for (const size of SIZES) {
    const lines = await s.linesFor(size.tokens);
    await s.unload(`speed-${size.label}`);
    const cold = s.sized(await s.chat(`speed-${size.label}-cold`, filler(`cold_${size.label}`, lines)), size.tokens);
    const warm = s.sized(await s.chat(`speed-${size.label}-warm`, filler(`warm_${size.label}`, lines, 500_000)), size.tokens);
    s.summary.speed.push({ size_label: size.label, target_tokens: size.tokens, cold, warm });
  }
};

/** FR62 (2): the same long prefix twice with a new suffix. */
const measureCache: Measurement = async (s) => {
  const prefix = filler("cache_prefix", await s.linesFor(CACHE_PREFIX_TOKENS));
  const first = s.sized(await s.chat("cache-first", `${prefix}\nQuestion A: summarise the first function.`), CACHE_PREFIX_TOKENS);
  const second = await s.chat("cache-second", `${prefix}\nQuestion B: list every function name.`);
  s.summary.cache = {
    prefix_target_tokens: CACHE_PREFIX_TOKENS,
    first,
    second,
    ratio_prompt_eval_count: ratio(second.prompt_eval_count, first.prompt_eval_count),
    ratio_prompt_eval_duration: ratio(second.prompt_eval_duration, first.prompt_eval_duration),
    ratio_wall_ms: ratio(second.wall_ms, first.wall_ms),
  };
};

/** FR62 (3): load_duration after an unload, and the resident entry from /api/ps. */
const measureLoad: Measurement = async (s) => {
  await s.unload("load");
  const call = await s.chat("load-cold", filler("load_probe", 12));
  const { models } = await s.ps("load-ps");
  s.summary.load = {
    load_duration_ms: call.load_duration === null ? null : call.load_duration / 1e6,
    call,
    ps: models.find((m) => m.name === s.opts.model) ?? null,
  };
};

/** FR62 (4): JSON decision validity over worker-style decisions. */
const measureDecisions: Measurement = async (s) => {
  const requested = s.opts.decisionCount ?? DECISION_COUNT;
  const d: DecisionFigures = { requested, valid: 0, invalid: 0, empty: 0, thinking_leaked: 0, per_call: [] };
  s.summary.decisions = d;
  for (let index = 0; index < requested; index++) {
    const r = await s.decide(`decision-${String(index).padStart(3, "0")}`, decisionPrompt(index));
    d[r.cls] += 1;
    d.per_call.push({ index, class: r.cls, ...(r.reason ? { reason: r.reason } : {}), wall_ms: r.wall_ms });
  }
};

/** FR62 (5): the stored edits as search/replace and as whole-file rewrites. */
const measureEdits: Measurement = async (s) => {
  const zero = (): EditCounts => ({ applied_and_correct: 0, applied_but_wrong: 0, failed_to_apply: 0 });
  const e: EditFigures = { search_replace: zero(), whole_file: zero(), per_edit: [] };
  s.summary.edits = e;
  for (const edit of loadEdits()) {
    const modes: [EditMode, string, (x: EditCase, reply: string) => { score: EditScore; reason?: string }][] = [
      ["search_replace", searchReplacePrompt(edit), scoreSearchReplaceReply],
      ["whole_file", wholeFilePrompt(edit), scoreWholeFileReply],
    ];
    for (const [mode, prompt, scorer] of modes) {
      const call = await s.editCall(`edit-${mode}-${edit.id}`, prompt);
      const { score, reason } = call.error ? { score: "failed_to_apply" as const, reason: call.error } : scorer(edit, call.content);
      e[mode][score] += 1;
      e.per_edit.push({ id: edit.id, mode, score, ...(reason ? { reason } : {}), wall_ms: call.wall_ms });
    }
  }
};

/** A measurement is one function added here, keyed by its FR62 number. */
const MEASUREMENTS: Record<number, Measurement> = { 1: measureSpeed, 2: measureCache, 3: measureLoad, 4: measureDecisions, 5: measureEdits };

async function restore(s: Study, before: ResidentModel[]): Promise<void> {
  const r = s.summary.restore;
  r.before = before;
  try {
    let { models } = await s.ps("restore-ps-1");
    const wasResident = before.some((m) => m.name === s.opts.model);
    const details: string[] = [];
    if (!wasResident && models.some((m) => m.name === s.opts.model)) {
      await s.unload("restore");
      details.push(`unloaded ${s.opts.model}`);
    }
    for (const b of before) {
      const now = models.find((m) => m.name === b.name);
      if (now && now.context_length === b.context_length) continue;
      const options = b.context_length === null ? undefined : { num_ctx: b.context_length };
      await s.http(`restore-load-${b.name}`, "POST", "/api/generate", { model: b.name, keep_alive: -1, options });
      details.push(`reloaded ${b.name} at ${b.context_length}`);
    }
    models = (await s.ps("restore-ps-2")).models;
    r.after = models.map((m) => ({ name: m.name, context_length: m.context_length }));
    r.restored = before.every((b) => r.after.some((a) => a.name === b.name && a.context_length === b.context_length));
    r.detail = details.length ? details.join("; ") : "nothing to restore";
  } catch (e) {
    r.detail = `restore failed: ${String(e)}`;
  }
}

export async function runStudy(opts: StudyOptions): Promise<StudySummary> {
  if (MLX_TAG.test(opts.model)) throw new ToolError(`refusing MLX tag "${opts.model}": jobs use the default engine`);
  for (const n of opts.measures) if (!MEASUREMENTS[n]) throw new ToolError(`unknown measurement ${n}`);
  mkdirSync(join(opts.outDir, "raw"), { recursive: true });
  const s = new Study(opts);

  const start = await s.ps("start-ps");
  if (start.result.status !== 200) {
    throw new ToolError(`Ollama unreachable or /api/ps failed at ${opts.ollamaUrl} (status ${start.result.status})`);
  }
  const before = start.models.map((m) => ({ name: m.name, context_length: m.context_length }));
  const show = await s.http("show", "POST", "/api/show", { model: opts.model });
  s.summary.show = {
    format: show.response?.details?.format ?? null,
    quantization_level: show.response?.details?.quantization_level ?? null,
  };

  try {
    for (const n of opts.measures) {
      try {
        s.log(`measurement ${n}: start`);
        await MEASUREMENTS[n]!(s);
        s.log(`measurement ${n}: done`);
      } catch (e) {
        s.summary.errors.push(`measurement ${n}: ${String(e)}`);
      }
    }
  } finally {
    await restore(s, before);
    writeFileSync(join(opts.outDir, "summary.json"), JSON.stringify(s.summary, null, 2));
  }
  return s.summary;
}

function parseArgs(argv: string[]): StudyOptions {
  const get = (name: string): string | undefined => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const model = get("--model");
  const outDir = get("--out-dir");
  if (!model || !outDir) throw new ToolError("usage: timing-study.ts --model <tag> --out-dir <folder> [--ollama <url>] [--measure 1,2,3,4,5]");
  const measures = (get("--measure") ?? "1,2,3,4,5").split(",").map((x) => Number(x.trim()));
  if (measures.some((n) => !Number.isInteger(n))) throw new ToolError("--measure must be a comma-separated list of numbers");
  return { model, outDir, ollamaUrl: (get("--ollama") ?? "http://127.0.0.1:11434").replace(/\/$/, ""), measures, log: (m) => console.log(m) };
}

if (import.meta.main) {
  try {
    const summary = await runStudy(parseArgs(process.argv.slice(2)));
    console.log(`summary written; restore: ${summary.restore.detail}`);
    process.exit(summary.errors.length ? 1 : 0);
  } catch (e) {
    console.error(e instanceof ToolError ? e.message : String(e));
    process.exit(2);
  }
}
