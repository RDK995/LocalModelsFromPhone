/**
 * FR61: the context window figure of a reply. `used` is the whole prompt of the
 * reply's last model call plus that call's output. Ollama's prompt_eval_count
 * should already be the whole prompt; an Ollama version that leaves out tokens
 * reused from its cache would report only the new ones, so the whole prompt is
 * rebuilt from the previous call to the same model when this call's messages
 * strictly extend that call's messages.
 */

export interface UsageMessage {
  role: string;
  content: string;
  tool_calls?: unknown;
  tool_name?: string;
}

/** What is remembered about a model's previous call. */
export interface CallMemory {
  messages: UsageMessage[];
  /** That call's whole prompt plus its output tokens. */
  total: number;
}

function sameMessage(a: UsageMessage, b: UsageMessage): boolean {
  return (
    a.role === b.role &&
    a.content === b.content &&
    a.tool_name === b.tool_name &&
    JSON.stringify(a.tool_calls ?? null) === JSON.stringify(b.tool_calls ?? null)
  );
}

export function startsWith(messages: UsageMessage[], prefix: UsageMessage[]): boolean {
  if (prefix.length > messages.length) return false;
  return prefix.every((m, i) => sameMessage(m, messages[i]!));
}

/** The whole prompt of a call, given its reported prompt_eval_count. */
export function wholePrompt(previous: CallMemory | undefined, messages: UsageMessage[], reported: number): number {
  // A continuation always adds messages; an identical list is a fresh call (for
  // example the same first prompt in a new conversation), whose count is whole.
  if (
    previous &&
    reported < previous.total &&
    messages.length > previous.messages.length &&
    startsWith(messages, previous.messages)
  ) {
    return previous.total + reported;
  }
  return reported;
}

/** Per-model memory of the previous model call. */
export class ContextUsageMemory {
  private byModel = new Map<string, CallMemory>();

  /**
   * Record a finished call and return its whole prompt + output.
   * `messages` is a copy of the list the call was sent.
   */
  record(model: string, messages: UsageMessage[], reported: number, evalCount: number): number {
    const whole = wholePrompt(this.byModel.get(model), messages, reported);
    const used = whole + evalCount;
    this.byModel.set(model, { messages: JSON.parse(JSON.stringify(messages)), total: used });
    return used;
  }
}
