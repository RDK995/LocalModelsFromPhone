import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { FeatureStore, FEATURE_ENDING_STATES, standInFeatureTitle } from "./featureStore";

const dir = mkdtempSync(join(tmpdir(), "features-store-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("standInFeatureTitle", () => {
  it("leaves a short description unchanged", () => {
    expect(standInFeatureTitle("Add a dark mode")).toBe("Add a dark mode");
  });
  it("cuts a long description at a word boundary with an ellipsis", () => {
    const t = standInFeatureTitle("Add a dark mode switch to the settings page so that the owner can read at night comfortably");
    expect(t.endsWith("…")).toBe(true);
    expect(t.length).toBeLessThanOrEqual(60);
    expect(t).toBe("Add a dark mode switch to the settings page so that the…");
  });
  it("uses the first non-empty line and collapses whitespace", () => {
    expect(standInFeatureTitle("\n  \n  Add   dark\tmode \nsecond line")).toBe("Add dark mode");
  });
});

describe("FeatureStore", () => {
  it("creates, gets, lists newest first and updates", async () => {
    const store = new FeatureStore(join(dir, "f"));
    const a = store.create({ name: "demo", language: "typescript" }, "  first  ");
    await Bun.sleep(3);
    const b = store.create({ name: "demo", language: "typescript" }, "second");
    expect(a.description).toBe("first");
    expect(a.state).toBe("asking");
    expect(store.list().map((f) => f.id)).toEqual([b.id, a.id]);
    expect(store.update(a.id, { state: "planning" })?.state).toBe("planning");
    expect(new FeatureStore(join(dir, "f")).get(a.id)?.state).toBe("planning");
    expect(store.get("nope")).toBeNull();
    expect(store.update("nope", { state: "done" })).toBeNull();
  });
  it("names the three ending states", () => {
    expect([...FEATURE_ENDING_STATES]).toEqual(["done", "stopped", "not_agreed"]);
  });
});
