import { describe, expect, it } from "bun:test";
import { parseArgs } from "./e2e-driver";

describe("--max-rounds", () => {
  it("is read as a value option, next to --round", () => {
    const { values } = parseArgs(["--round", "0", "--max-rounds", "10", "--feature", "x"]);
    expect(values.get("--max-rounds")).toBe("10");
    expect(values.get("--round")).toBe("0");
    expect(values.get("--feature")).toBe("x");
  });
});
