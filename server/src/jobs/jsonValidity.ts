/**
 * FR62 measurement (4), the JSON-validity check (component C16): worker-style decisions sent with
 * `format: DECISION_SCHEMA` and classified by classifyDecision. The timing study (server/scripts/timing-study.ts)
 * and the server's FR77 check before a job starts on a non-pinned Ollama both use these same pieces.
 */

import type { OllamaChatClient } from "../generations/manager";
import { PINNED_OLLAMA_VERSION } from "./jobModel";

export type DecisionClass = "valid" | "invalid" | "empty" | "thinking_leaked";

export const DECISION_COUNT = 100;
export const DECISION_NUM_PREDICT = 256;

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

export function classifyDetail(m: { content?: string; thinking?: string }): { cls: DecisionClass; reason?: string } {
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
export function decisionPrompt(i: number): string {
  const sc = SCENARIOS[i % SCENARIOS.length]!;
  const variant = Math.floor(i / SCENARIOS.length);
  return (
    `You are a coding worker. Task ${i + 1}: ${sc.task} (variant ${variant}).\n` +
    `File ${sc.file} (line ${variant + 1} onward):\n${sc.code}\n` +
    `Reply with exactly one action as JSON: one of read_file, search, edit, run_check, finish, with its fields.`
  );
}

/** FR77: on a non-pinned Ollama, jobs run only when at least this many of DECISION_COUNT decisions are valid. */
export const DECISION_VALID_NEEDED = 95;

/**
 * FR77: measurement (4) as the server runs it: DECISION_COUNT decisions on `model` with the given num_ctx (so the
 * check never reloads the job model at another size), `format: DECISION_SCHEMA`, think off, temperature 0, as the
 * study sent them. Returns how many classifyDecision judged valid, and how many calls failed in transport and got no
 * answer at all (`unanswered`; those are not counted as valid, and are not a verdict on the model's JSON).
 */
export async function runJsonValidityCheck(
  ollama: Pick<OllamaChatClient, "chat">,
  model: string,
  numCtx: number
): Promise<{ valid: number; unanswered: number }> {
  let valid = 0;
  let unanswered = 0;
  for (let i = 0; i < DECISION_COUNT; i++) {
    let content = "";
    let thinking = "";
    try {
      const stream = ollama.chat({
        model,
        messages: [{ role: "user", content: decisionPrompt(i) }],
        format: DECISION_SCHEMA as unknown as Record<string, unknown>,
        think: false,
        options: { num_ctx: numCtx, num_predict: DECISION_NUM_PREDICT, temperature: 0 },
      });
      for await (const chunk of stream) {
        if (chunk.message?.content) content += chunk.message.content;
        if (chunk.message?.thinking) thinking += chunk.message.thinking;
        if (chunk.done) break;
      }
    } catch {
      unanswered += 1;
      continue;
    }
    if (classifyDecision({ content, thinking }) === "valid") valid += 1;
  }
  return { valid, unanswered };
}

/** FR77: whether a job may start on the installed Ollama; `detail` says why when a check had to run. */
export type StartVerdict = { ok: true; detail?: string } | { ok: false; reason: string };

/**
 * FR77: the verdict on the installed Ollama version before a job starts. The pinned version passes with no model
 * call. Any other version runs the JSON-validity check once: its verdict is kept per version for the life of the
 * process, a caller arriving while it runs shares it, and checks never run two at once. The job model is loaded
 * through `warmUp` first. A version that cannot be read, a job model that cannot be loaded, or a check in which
 * any decision call got no answer is refused (not kept: the next start tries again). A verdict is kept only when
 * all DECISION_COUNT calls got an answer.
 */
export class OllamaVersionGate {
  private readonly verdicts = new Map<string, Promise<StartVerdict>>();
  /** Checks run one after another. */
  private last: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly readVersion: () => Promise<string>,
    private readonly ollama: Pick<OllamaChatClient, "chat">,
    private readonly model: string,
    private readonly numCtx: number,
    /** Loads a model (at the job's num_ctx) through the model manager before its first decision; absent: no warm-up. */
    private readonly warmUp?: (model: string) => Promise<void>,
    /** FR82: the review model, checked the same way before the job model (so the job model is the one left loaded); absent: not checked. */
    private readonly reviewModel?: string
  ) {}

  async verdict(): Promise<StartVerdict> {
    let version: string;
    try {
      version = await this.readVersion();
    } catch (error) {
      const why = error instanceof Error ? error.message : String(error);
      return { ok: false, reason: `The Ollama version could not be read (${why}), so it cannot be compared with the pinned ${PINNED_OLLAMA_VERSION}; jobs are refused.` };
    }
    if (version === PINNED_OLLAMA_VERSION) return { ok: true };
    let pending = this.verdicts.get(version);
    if (!pending) {
      pending = this.last.then(() => this.check(version));
      this.verdicts.set(version, pending);
      this.last = pending.catch(() => {});
    }
    return pending;
  }

  private async check(version: string): Promise<StartVerdict> {
    // The review model first, the job model last: the job model is the one left loaded for the job's first call.
    const details: string[] = [];
    const targets = [...(this.reviewModel ? [{ name: this.reviewModel, role: "review model", what: "review-model" }] : []), { name: this.model, role: "job model", what: "job-model" }];
    for (const { name, role, what } of targets) {
      const verdict = await this.checkModel(version, name, role, what);
      if (!verdict.ok) return verdict;
      if (verdict.detail) details.push(verdict.detail);
    }
    return { ok: true, detail: details.join(" ") };
  }

  private async checkModel(version: string, model: string, role: string, what: string): Promise<StartVerdict> {
    if (this.warmUp) {
      try {
        await this.warmUp(model);
      } catch (error) {
        // Not kept: the next start tries the load again.
        this.verdicts.delete(version);
        const why = error instanceof Error ? error.message : String(error);
        return { ok: false, reason: `Ollama is ${version}, not the pinned ${PINNED_OLLAMA_VERSION}, and the ${role} ${model} could not be loaded for the JSON-validity check (${why}); jobs are refused.` };
      }
    }
    const { valid, unanswered } = await runJsonValidityCheck(this.ollama, model, this.numCtx);
    if (unanswered > 0) {
      // Not kept: the check did not get its answers, so the next start runs it again.
      this.verdicts.delete(version);
      return { ok: false, reason: `Ollama is ${version}, not the pinned ${PINNED_OLLAMA_VERSION}, and the JSON-validity check could not reach the ${role} ${model} (${unanswered} of ${DECISION_COUNT} calls got no answer); jobs are refused.` };
    }
    const counted = `${valid} of ${DECISION_COUNT} ${what} decisions were valid JSON (${DECISION_VALID_NEEDED} needed)`;
    return valid >= DECISION_VALID_NEEDED
      ? { ok: true, detail: `Ollama is ${version}, not the pinned ${PINNED_OLLAMA_VERSION}; ${counted} for ${model}, so jobs may run.` }
      : { ok: false, reason: `Ollama is ${version}, not the pinned ${PINNED_OLLAMA_VERSION}, and only ${counted} for the ${role} ${model}; jobs are refused.` };
  }
}
