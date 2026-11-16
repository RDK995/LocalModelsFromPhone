import { describe, it, expect } from "bun:test";
import { featureCommentary } from "./featureCommentary";
import type { Feature } from "./featureStore";
import { SCREEN_KIT_FRAMEWORK_ANSWER, SCREEN_KIT_FRAMEWORK_QUESTION } from "./screenKit";

/** M63zzzzzzba T1b / FR242 (3), AC241: the server-recorded screen kit framework entry is never shown to the owner as a question they answered. */

const at = (hhmmss: string) => `2026-11-16T${hhmmss}.000Z`;
const base = (): Feature => ({
  id: "f1",
  project: "demo",
  language: "typescript",
  description: "Add a screen for the greeting",
  title: "Add a screen for the greeting",
  state: "waiting_for_you",
  created_at: at("10:00:00"),
  updated_at: at("10:05:00"),
});

describe("feature commentary skips the server-recorded screen kit answer (FR242 (3), AC241)", () => {
  it("shows the owner question and the owner answer, and not the server-recorded framework entry", () => {
    const feature: Feature = {
      ...base(),
      questions: [
        { question: "Who is the greeting for?", options: [{ label: "Send", suggested: true }], answer: "Send", round: 1 },
        {
          question: SCREEN_KIT_FRAMEWORK_QUESTION,
          options: [{ label: SCREEN_KIT_FRAMEWORK_ANSWER, suggested: true }],
          answer: SCREEN_KIT_FRAMEWORK_ANSWER,
          server_answer: true,
          round: 1,
        },
      ],
      question_rounds: [{ round: 1, at: at("10:01:00"), call: null, answered_at: at("10:02:00") }],
    };
    const lines = featureCommentary(feature);
    const text = lines.join("\n");
    expect(text).toContain("Who is the greeting for?");
    expect(text).toContain('You answered "Send".');
    expect(text).not.toContain(SCREEN_KIT_FRAMEWORK_QUESTION);
    expect(text).not.toContain(`You answered "${SCREEN_KIT_FRAMEWORK_ANSWER}"`);
  });
});
