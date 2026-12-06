import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const s = readFileSync(join(import.meta.dir, "..", "app/feature/[id].tsx"), "utf8");

describe("M63z-AC3: feature/[id].tsx try again note", () => {
  it("M63z-AC3: renders the note box only when pause choices include try_again", () => {
    expect(s.includes('testID="feature-try-again-note"')).toBe(true);
    expect(s).toMatch(/pauseChoices\.some\(\(c\) => c\.choice === "try_again"\)\s*&&/);
    expect(s).toMatch(/placeholder=\{TRY_AGAIN_NOTE_LABEL\}/);
  });
  it("M63z-AC3: try again passes tryAgainNote(...) to sendTryAgain", () => {
    expect(s).toMatch(/const note = tryAgainNote\(tryAgainText\)/);
    expect(s).toMatch(
      /note === undefined\s*\?\s*await sendTryAgain\(clientRef\.current, feature\.id\)\s*:\s*await sendTryAgain\(clientRef\.current, feature\.id, note\)/
    );
  });
});
