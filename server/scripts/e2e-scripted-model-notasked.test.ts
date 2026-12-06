import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { classifyStep, startScriptedModel, type KnownGoodManifest, type ScriptedModel } from "./e2e-scripted-model";

const running: ScriptedModel[] = [];
afterEach(() => {
  for (const m of running.splice(0)) m.stop();
});

function folder(manifest: unknown, files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), "scripted-model-notasked-"));
  writeFileSync(join(dir, "manifest.json"), JSON.stringify(manifest));
  for (const [name, content] of Object.entries(files)) writeFileSync(join(dir, name), content);
  return dir;
}
const props = (...keys: string[]) => ({ type: "object", properties: Object.fromEntries(keys.map((k) => [k, {}])) });
const TURNED_DOWN = "The last answer was turned down";

// An asked step on the same keys as a not_asked step that carries a text marker (the feature-checks pair).
const manifest: KnownGoodManifest = {
  feature: "f",
  steps: [
    { step: "checks", match: { keys: "feature,scenarios" }, replies: ["c.json"] },
    { step: "checks rewrite", match: { keys: "feature,scenarios", text: TURNED_DOWN }, replies: [], not_asked: true },
  ],
};

describe("scripted model: a not_asked text-marked step is unexpected, not the same-keys asked step (M63zzzzzze C1)", () => {
  test("classifyStep: texted request for the not_asked step is unexpected and names it", () => {
    const c = classifyStep(manifest, { format: props("feature", "scenarios"), messages: [{ role: "user", content: `${TURNED_DOWN}. Rewrite it.` }] });
    expect(c.step).toBeNull();
    expect(c.detail).toContain("unexpected");
    expect(c.detail).toContain("checks rewrite");
  });

  test("classifyStep: the same keys without the marker still serve the asked step", () => {
    const c = classifyStep(manifest, { format: props("feature", "scenarios"), messages: [{ role: "user", content: "plain request" }] });
    expect(c.step).toBe("checks");
  });

  test("startScriptedModel: the texted request gets HTTP 500 and one unexpected failure naming the step", async () => {
    const dir = folder(manifest, { "c.json": "CHECKS" });
    const m = startScriptedModel(dir);
    running.push(m);
    const r = await fetch(`${m.url}/api/chat`, {
      method: "POST",
      body: JSON.stringify({ model: "m", stream: false, format: props("feature", "scenarios"), messages: [{ role: "user", content: TURNED_DOWN }] }),
    });
    expect(r.status).toBe(500);
    const f = m.failures();
    expect(f.length).toBe(1);
    expect(f[0]!.kind).toBe("unexpected");
    expect(f[0]!.detail).toContain("checks rewrite");
    expect(f[0]!.detail).not.toContain("exhausted");
    expect(m.requests()[0]!.step).toBeNull();
  });
});
