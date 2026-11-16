// FR243 (4): the review model's allow/keep decision for an off-limits block the known repairs did not clear. Pure helpers: reading the
// reply, the event detail, and the once-per-task budget shared with FR223's dispute.

export type OffLimitsVerdict = { verdict: "allow" | "keep"; reason: string };

/** FR243 (4): reads the reply: JSON {"verdict": "allow" | "keep", "reason": non-empty string}, optionally inside a ``` fence; null when unreadable. */
export function parseOffLimitsVerdict(content: string): OffLimitsVerdict | null {
  let text = content.trim();
  const fenced = /^```[a-zA-Z]*\s*\n([\s\S]*?)\n?```$/.exec(text);
  if (fenced) text = fenced[1].trim();
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const { verdict, reason } = value as { verdict?: unknown; reason?: unknown };
  if (typeof verdict !== "string") return null;
  const v = verdict.trim().toLowerCase();
  if (v !== "allow" && v !== "keep") return null;
  if (typeof reason !== "string" || reason.trim() === "") return null;
  return { verdict: v, reason: reason.trim() };
}

/** FR243 (4): event detail for off_limits_decision. taskNumber is 1-based; `why` is the cause of an unreadable answer. */
export function offLimitsDecisionDetail(taskNumber: number, file: string, check: string, outcome: OffLimitsVerdict | "unreadable", why = "the reply is not a readable verdict"): string {
  const head = `task ${taskNumber}: decided by the review model on ${file} (${check} check): `;
  return outcome === "unreadable" ? `${head}keep (unreadable answer): ${why}` : `${head}${outcome.verdict}: ${outcome.reason}`;
}

/**
 * FR243 (4), FR223: true when the job's events already hold an off-limits decision or an FR223 dispute for task `taskNumber` (1-based):
 * at most one of the two per task. Both details start `task N: `.
 */
export function offLimitsDecisionOpenedFor(events: readonly { kind: string; detail?: string }[], taskNumber: number): boolean {
  return events.some((e) => (e.kind === "off_limits_decision" || e.kind === "red_test_dispute") && (e.detail ?? "").startsWith(`task ${taskNumber}: `));
}

/**
 * FR243 (4): the one off-limits file task `taskNumber` (1-based) may change, read from its off_limits_decision event (so it survives a
 * resume): the file of an allow decision, or null for keep, an unreadable answer, no decision, or an allow on `lockedRedTest` (that
 * test goes back to red instead, FR223's path). The detail format is offLimitsDecisionDetail's.
 */
export function offLimitsAllowedFile(events: readonly { kind: string; detail?: string }[], taskNumber: number, lockedRedTest?: string): string | null {
  const head = `task ${taskNumber}: decided by the review model on `;
  for (const e of events) {
    if (e.kind !== "off_limits_decision" || !(e.detail ?? "").startsWith(head)) continue;
    const m = /^(.+?) \([^()]+ check\): allow: /.exec((e.detail ?? "").slice(head.length));
    return m && m[1] !== lockedRedTest ? m[1] : null;
  }
  return null;
}

/**
 * FR243 (2), (4) / FR223 (owner decision 2026-11-16): the red_test_dispute detail when a green attempt ENDS with the locked red test
 * still failing on an assertion mismatch (the trigger that replaces FR223's "same failure 2 attempts in a row"). taskNumber is 1-based.
 * Like the dispute-same-failure detail it starts `task N: ` and holds ` against the locked test PATH: `, so disputeOpenedFor and
 * offLimitsDecisionOpenedFor (the once-per-task budget) read it the same way.
 */
export function attemptEndDisputeDetail(taskNumber: number, attempt: number, testFile: string, signature: string | null): string {
  return `task ${taskNumber}: green attempt ${attempt} ended still failing on an assertion against the locked test ${testFile}: ${signature ?? "an assertion mismatch"}`;
}
