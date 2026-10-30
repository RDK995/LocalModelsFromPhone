/**
 * FR127: when the Mac refuses a job action with `wrong_state` or
 * `send_back_limit`, the phone shows the Mac's own reason when it sent one,
 * and a plain fallback sentence when it did not.
 */

import { describe, it, expect } from "bun:test";
import { ServerError } from "./client";
import { describeError, JOB_WRONG_STATE_MESSAGE } from "./errorMessages";

describe("describeError for job refusals with the Mac's own reason (FR127)", () => {
  it("wrong_state shows the Mac's own reason when it sent one", () => {
    expect(
      describeError(
        new ServerError(
          "wrong_state",
          "This job got stuck before its work space was made, so there is no work to send back.",
        ),
      ),
    ).toBe("This job got stuck before its work space was made, so there is no work to send back.");
  });

  it("wrong_state with no message falls back to the new wrong-state sentence", () => {
    const text = describeError(new ServerError("wrong_state"));
    expect(text).toBe(JOB_WRONG_STATE_MESSAGE);
    expect(text).not.toContain("moved on");
  });

  it("send_back_limit shows the Mac's own reason when it sent one", () => {
    expect(describeError(new ServerError("send_back_limit", "This job has already been sent back twice."))).toBe(
      "This job has already been sent back twice.",
    );
  });

  it("send_back_limit with no message falls back to its own sentence", () => {
    const text = describeError(new ServerError("send_back_limit"));
    expect(text).toBe("This job can't be sent back any more.");
    expect(text).not.toContain("moved on");
  });
});
