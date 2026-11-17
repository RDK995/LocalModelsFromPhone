/** FR248: the length cap and time limit of every feature-model call, and the error a call that hits one throws. */

/** The most tokens a feature-model reply may have (thinking included); a reply that reaches it was cut off. */
export const FEATURE_NUM_PREDICT = 16384;

/** The time a feature-model call may take once it holds the model slot (slot waiting is not counted). */
export const FEATURE_CALL_WALL_MS = 30 * 60 * 1000;

export class FeatureCallLimitError extends Error {
  readonly kind: "timeout" | "length";
  constructor(kind: "timeout" | "length", wallMs: number = FEATURE_CALL_WALL_MS) {
    const minutes = wallMs / 60000;
    const span = Number.isInteger(minutes) ? `${minutes} minutes` : `${Math.max(1, Math.round(wallMs / 1000))} second(s)`;
    super(
      kind === "timeout"
        ? `The feature model's reply did not finish within ${span}.`
        : `The feature model's reply was cut off at the length limit (${FEATURE_NUM_PREDICT} tokens).`
    );
    this.name = "FeatureCallLimitError";
    this.kind = kind;
  }
}
