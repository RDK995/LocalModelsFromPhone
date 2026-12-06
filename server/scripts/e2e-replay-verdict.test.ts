/** FR244 (2) / AC243: when a gate refusal stops the run, the verdict names the refusal before the runner or scripted-model failure. */
import { describe, expect, test } from "bun:test";
import { replayVerdict } from "./e2e-replay";

describe("replayVerdict refusal precedence", () => {
  test("a refusal that stops the run is named before the runner failure", () => {
    const v = replayVerdict({
      runner: { pass: false, reason: "stopped at the first scripted-model failure: exhausted step worker turns" },
      featureState: "stuck",
      modelFailures: [{ kind: "exhausted", step: "worker turns", keys: "a,b" }],
      refusals: [{ gate: "check_failed", step: "worker turns", reason: "task 1: The unit check failed" }],
    });
    expect(v.pass).toBe(false);
    expect(v.reason).toContain("check_failed");
    expect(v.reason).toContain("worker turns");
    expect(v.reason).toContain("The unit check failed");
    expect(v.reason).not.toContain("the runner did not pass");
  });
});
