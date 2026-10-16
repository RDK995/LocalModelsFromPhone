/**
 * Shared pieces of the review bench (m51s-check-proof.ts --capture, review-bench-build.ts, review-bench.ts). Experiment tooling
 * only: nothing here is used by the server.
 */

export type ReviewCall = "scenario_review" | "step_definition_review";
export const REVIEW_CALLS: readonly ReviewCall[] = ["scenario_review", "step_definition_review"];

/** What an Ollama /api/chat reply stream adds up to. */
export interface ChatStreamResult {
  status: number | null;
  content: string;
  thinking: string;
  done_reason: string | null;
  eval_count: number | null;
  prompt_eval_count: number | null;
  wall_ms: number;
  error: string | null;
}

/** Reads an Ollama /api/chat reply (NDJSON lines, or one JSON object) to its end. Never throws: a broken stream is reported in `error` with what arrived. */
export async function readChatStream(stream: ReadableStream<Uint8Array>, status: number | null, t0: number): Promise<ChatStreamResult> {
  const out: ChatStreamResult = { status, content: "", thinking: "", done_reason: null, eval_count: null, prompt_eval_count: null, wall_ms: 0, error: null };
  const decoder = new TextDecoder();
  let buffer = "";
  const take = (line: string) => {
    if (!line.trim()) return;
    let chunk: any;
    try {
      chunk = JSON.parse(line);
    } catch {
      out.error = out.error ?? "a reply line was not JSON";
      return;
    }
    if (typeof chunk.message?.content === "string") out.content += chunk.message.content;
    if (typeof chunk.message?.thinking === "string") out.thinking += chunk.message.thinking;
    if (typeof chunk.error === "string") out.error = chunk.error;
    if (chunk.done) {
      out.done_reason = chunk.done_reason ?? null;
      out.eval_count = chunk.eval_count ?? null;
      out.prompt_eval_count = chunk.prompt_eval_count ?? null;
    }
  };
  try {
    const reader = stream.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const l of lines) take(l);
    }
    take(buffer);
  } catch (e) {
    out.error = `the reply stream broke: ${(e as Error).message}`;
  }
  out.wall_ms = Date.now() - t0;
  return out;
}

/** JSON with object keys sorted at every level, so equal requests give equal text. */
export function stableStringify(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(",")}]`;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o)
      .filter((k) => o[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stableStringify(o[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(v);
}

export type Verdict = { verdict: "pass" | "fail"; reasons: Array<{ about: string; reason: string }> } | { verdict: "invalid"; problem: string };

/**
 * A review reply read the way the server reads it (jobs.ts parseVerdict): JSON with verdict "pass", or "fail" with at least one
 * non-empty reason. `key` is the reason's subject field ("scenario" or "step").
 */
export function parseReviewVerdict(content: string, call: ReviewCall): Verdict {
  const key = call === "scenario_review" ? "scenario" : "step";
  let parsed: any;
  try {
    parsed = JSON.parse(content);
  } catch {
    return { verdict: "invalid", problem: content.trim() === "" ? "The reply was empty." : "The reply was not JSON." };
  }
  if (typeof parsed !== "object" || parsed === null || (parsed.verdict !== "pass" && parsed.verdict !== "fail")) return { verdict: "invalid", problem: 'The verdict was not "pass" or "fail".' };
  if (parsed.verdict === "pass") return { verdict: "pass", reasons: [] };
  const reasons = (Array.isArray(parsed.reasons) ? parsed.reasons : []).flatMap((r: any) =>
    r && typeof r === "object" && typeof r.reason === "string" && r.reason.trim() !== "" ? [{ about: typeof r[key] === "string" ? r[key] : "", reason: r.reason.trim() }] : []
  );
  return reasons.length > 0 ? { verdict: "fail", reasons } : { verdict: "invalid", problem: "A fail verdict gave no reason." };
}

/** The bench's expected verdict for a case. "unsure" and "not_reached" are not scored. */
export type ExpectedVerdict = "pass" | "fail" | "unsure" | "not_reached";

export interface BenchCase {
  id: string;
  split: string;
  set: string;
  job: string;
  call: ReviewCall;
  /** 1-based index of this distinct request among the set + job + call's distinct requests, in capture order. */
  k: number;
  language: "typescript" | "python" | "unknown";
  expected: { verdict: ExpectedVerdict; fault: string | null; fault_keywords: string[]; source: string; note?: string };
  /** Every captured call this case stands for (identical requests are one case). */
  occurrences: Array<{ capture: string; n: number; replay: { proposal: number; step_definitions: number } }>;
  /** What the model said in the captured run, for reference (not used for scoring). */
  captured: Array<{ n: number; model: string | null; think: unknown; verdict: string; done_reason: string | null; eval_count: number | null; wall_ms: number }>;
  /** The /api/chat body exactly as the server built it. */
  request: any;
}

/** The language a review request is about, from its user message ("Language: python"). */
export function requestLanguage(request: any): BenchCase["language"] {
  const user = (request?.messages ?? []).find((m: any) => m.role === "user")?.content ?? "";
  const m = /^Language: (typescript|python)$/m.exec(user);
  return m ? (m[1] as "typescript" | "python") : "unknown";
}
