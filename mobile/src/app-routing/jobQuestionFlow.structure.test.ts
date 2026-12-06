/**
 * M51zzze-T1: structure of the one-question-at-a-time wiring in the Job screen
 * (FR92). The screen is .tsx, not bun-importable, so this reads the source.
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const srcRoot = join(import.meta.dir, "..");
const src = (f: string) => readFileSync(join(srcRoot, f), "utf8");

describe("M51zzze job/[id].tsx question flow", () => {
  const s = src("app/job/[id].tsx");

  it("uses the flow helper for every step", () => {
    for (const name of [
      "startQuestionFlow",
      "questionFlowView",
      "recordAnswer",
      "typeAnswer",
      "nextFromTyped",
      "backQuestion",
      "editAnswer",
      "answersToSend",
      "sendFailed",
    ]) {
      expect(s.includes(name)).toBe(true);
    }
    expect(s.includes("@/ui/jobQuestionFlow")).toBe(true);
  });

  it("keeps the flow in one memory-only state, reset per job and question set", () => {
    expect(s).toMatch(/useState<QuestionFlow>\(startQuestionFlow\(\)\)/);
    expect(s).toMatch(/setFlow\(startQuestionFlow\(\)\);\s*\}, \[id, questionKey\]\)/);
    expect(s.includes("setTaps")).toBe(false);
    expect(s.includes("setTyped")).toBe(false);
  });

  it("builds an option tap with answerFromTap and Next with answerFromText", () => {
    expect(s).toMatch(/recordAnswer\(questions, flow, answerFromTap\(/);
    expect(s).toMatch(/nextFromTyped\(questions, flow, answerFromText\(/);
  });

  it("has the position, Next, Back, check page and Send controls", () => {
    for (const id of ["job-question-position", "job-answer-next", "job-question-back", "job-answers-check", "job-send-answers"]) {
      expect(s.includes(id)).toBe(true);
    }
  });

  it("binds the Next button's disabled to nextEnabled", () => {
    expect(s).toMatch(/disabled=\{!\w+\.nextEnabled\}/);
  });

  it("no longer renders every question at once", () => {
    expect(/\{questions\.map\(/.test(s)).toBe(false);
    expect(s.split("job-option-").length - 1).toBe(1);
    expect(s.split("job-answer-input-").length - 1).toBe(1);
  });

  it("keeps unsent answers in memory only", () => {
    for (const file of ["app/job/[id].tsx", "ui/jobQuestionFlow.ts"]) {
      const t = src(file);
      for (const bad of ["AsyncStorage", "SecureStore", "@/store/", "setItemAsync"]) {
        // the screen already uses getToken for the token; only storage of answers is forbidden
        expect(t.includes(bad)).toBe(false);
      }
    }
  });

  it("sends all answers in one submitAnswers call from the Send handler only", () => {
    expect(s.includes("answerJob")).toBe(false);
    expect(s.split("submitAnswers(").length - 1).toBe(1);
    expect(s.split("answersToSend(").length - 1).toBe(1);
    expect(s).toMatch(/submitAnswers\(\s*clientRef\.current,\s*job\.id,\s*answersToSend\(questions, flow\),\s*questions\.map\(\(q\) => q\.index\)\s*\)/);
    expect(s).toMatch(/setFlow\(sendFailed\(flow, result\.message\)\)/);
    expect(s.includes("sendQuestionFlow")).toBe(false);
  });

  it("shows a failed Send's error on the check page", () => {
    expect(s).toMatch(/sendError !== null[\s\S]{0,200}look\.danger/);
  });

  it("leaves scenario approval in place", () => {
    expect(s.includes("Check these scenarios")).toBe(true);
    expect(s.includes('testID="job-approve"')).toBe(true);
    expect(s.includes('testID="job-reject"')).toBe(true);
  });

  it("M51zzze-AC4: leaves the settings button unchanged", () => {
    for (const header of ["setOptions", "headerRight", "headerLeft", "Stack.Screen", "HeaderMenu", "navigation.setOptions"]) {
      expect(s.includes(header)).toBe(false);
    }
    const layout = src("app/_layout.tsx");
    expect(layout).toMatch(/name="job\/\[id\]"\s*options=\{\{\s*title: "Job",\s*headerShown: true,\s*\}\}/);
  });
});
