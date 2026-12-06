/**
 * Behavioural tests for the plain-words reason a listed project cannot be
 * used (FR63): each refusal reason maps to its own fixed sentence.
 */

import { describe, it, expect } from "bun:test";
import { projectRefusalMessage } from "./projectMessages";

describe("projectRefusalMessage", () => {
  it("maps unsupported_language to the language sentence", () => {
    expect(projectRefusalMessage("unsupported_language")).toBe(
      "Not ready: its language isn't TypeScript or Python"
    );
  });

  it("maps folder_missing to the folder-not-on-the-Mac sentence", () => {
    expect(projectRefusalMessage("folder_missing")).toBe(
      "Not ready: its folder isn't on the Mac"
    );
  });

  it("maps not_git_repository to the not-a-git-repository sentence", () => {
    expect(projectRefusalMessage("not_git_repository")).toBe(
      "Not ready: its folder isn't a git repository"
    );
  });
});
