import { describe, it, expect } from "bun:test";
import { join } from "path";
import type { RedTestFixture } from "../../scripts/red-test-collect";
import { gateWrong, labelOf, loadKnownWrong, loadRedFixtures, loadRedLabels, replayRedTests, type RedCheckFn } from "./redReplay";
import type { RedContentResult } from "./redContent";

const DIR = join(import.meta.dir, "../../fixtures/red-tests");
const fixtures = loadRedFixtures(join(DIR, "tests"));
const labels = loadRedLabels(join(DIR, "labels.json"));
const knownWrong = loadKnownWrong(join(DIR, "known-wrong.json"));

const NEW_GOOD = [
  "2026-11-10T09-50-36-124Z-q4z53o__0005d750__t0-a1",
  "2026-11-10T09-50-36-124Z-q4z53o__0005d750__t0-a2",
  "2026-11-10T10-31-13-818Z-9hursh__f88d18c6__t1-a1",
  "2026-11-10T10-31-13-818Z-9hursh__f88d18c6__t1-a2",
  "2026-11-10T10-31-13-818Z-9hursh__f88d18c6__t1-a3",
];
const TBJUYO = "2026-11-09T18-33-53-308Z-tbjuyo__ab1b6ec1__t0-a1";

describe("FR197 (4): red replay uses the certain-only out-of-task rule", () => {
  it("passes outOfTask: certain_only to the check", () => {
    const seen: Parameters<RedCheckFn>[0][] = [];
    const spy: RedCheckFn = (input) => {
      seen.push(input);
      return { reason: null, source: "", importsAdded: [] } as RedContentResult;
    };
    replayRedTests(fixtures.slice(0, 3), labels, spy);
    expect(seen.length).toBeGreaterThan(0);
    for (const i of seen) expect(i.outOfTask).toBe("certain_only");
  });

  it("labels the five new fixtures good", () => {
    for (const id of NEW_GOOD) {
      const f = fixtures.find((x) => x.id === id) as RedTestFixture;
      expect(f).toBeDefined();
      expect(labelOf(f, labels)).toBe("good");
    }
  });

  it("turns the tbjuyo fake down and accepts the q4z53o good fixtures", () => {
    const results = replayRedTests(fixtures, labels);
    expect(results.find((r) => r.id === TBJUYO)?.outcome).toBe("turned down");
    for (const id of NEW_GOOD.filter((i) => i.includes("q4z53o"))) {
      expect(results.find((r) => r.id === id)?.outcome).toBe("accepted");
    }
  });

  it("every wrong fixture with an empty known-wrong list is in known-wrong.json", () => {
    const wrong = gateWrong(replayRedTests(fixtures, labels), []);
    for (const id of wrong) expect(knownWrong).toContain(id);
  });
});
