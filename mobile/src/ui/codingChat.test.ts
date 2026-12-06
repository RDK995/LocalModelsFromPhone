/** Web search switch / Deep research visibility by conversation mode (FR51). */

import { describe, it, expect } from "bun:test";
import { showsDeepResearch, showsWebSwitch } from "./codingChat";

describe("coding chat controls (FR51)", () => {
  it("hides the web switch and Deep research for a coding conversation", () => {
    expect(showsWebSwitch({ mode: "coding" })).toBe(false);
    expect(showsDeepResearch({ mode: "coding" })).toBe(false);
  });

  it("leaves chat conversations (explicit, legacy, or not yet loaded) unchanged", () => {
    for (const c of [{ mode: "chat" as const }, {}, null, undefined]) {
      expect(showsWebSwitch(c)).toBe(true);
      expect(showsDeepResearch(c)).toBe(true);
    }
  });
});
